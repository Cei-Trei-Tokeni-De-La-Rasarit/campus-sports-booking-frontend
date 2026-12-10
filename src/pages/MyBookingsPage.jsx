import {useCallback, useEffect, useState} from 'react';
import {Link, useLocation} from 'react-router';

import {cancelBooking, listMyBookings} from '../api/bookingApi.js';
import {getFacility} from '../api/facilityApi.js';
import {createFeedback} from '../api/feedbackApi.js';
import {FeedbackForm} from '../components/FeedbackForm.jsx';
import {
  CANCELLATION_NOTICE_HOURS,
  canBeCancelled,
  formatDayMonth,
  formatTime,
  fromIsoDate,
  weekdayName,
} from '../utils/week.js';

// Eticheta și culoarea fiecărei stări primite de la API.
const STATUS_BADGES = {
  confirmata: {label: 'Confirmată', className: 'availability-free'},
  finalizata: {label: 'Finalizată', className: 'availability-done'},
  anulata: {label: 'Anulată', className: 'availability-busy'},
};

/**
 * Încarcă rezervările și numele sălilor lor. O rezervare are doar id-ul
 * sălii, așa că cerem o singură dată fiecare sală.
 * @return {Promise<{bookings: Array<Object>, facilities: Map}>}
 */
async function loadBookings() {
  const bookings = await listMyBookings();
  const ids = [
    ...new Set(bookings.map((booking) => booking.slot.facilitate_id)),
  ];
  const facilities = await Promise.all(ids.map((id) => getFacility(id)));
  return {
    bookings,
    facilities: new Map(facilities.map((facility) => [facility.id, facility])),
  };
}

/**
 * Butoanele unei rezervări viitoare: „Reprogramează” și „Anulează”, cu
 * confirmarea anulării. Ambele se pot face doar cu cel puțin 24 de ore
 * înainte; altfel rămâne doar un text explicativ.
 * @param {Object} props
 * @param {Object} props.booking
 * @param {function(number): Promise<void>} props.onCancel
 */
function BookingActions({booking, onCancel}) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [error, setError] = useState(null);

  if (!canBeCancelled(booking.slot, new Date())) {
    return (
      <p className="my-booking-hint">
        Se poate anula sau reprograma până cu {CANCELLATION_NOTICE_HOURS} de ore
        înainte.
      </p>
    );
  }

  /** Trimite anularea; la eroare, mesajul serverului rămâne lângă butoane. */
  async function handleConfirm() {
    setIsCancelling(true);
    setError(null);
    try {
      await onCancel(booking.id);
    } catch (cancelError) {
      setError(cancelError.message);
      setIsCancelling(false);
      setIsConfirming(false);
    }
  }

  return (
    <>
      {isConfirming ? (
        <div className="my-booking-actions">
          <span className="my-booking-question">Sigur anulezi rezervarea?</span>
          <button
            type="button"
            className="button button-danger"
            disabled={isCancelling}
            onClick={handleConfirm}
          >
            {isCancelling ? 'Se anulează…' : 'Da, anulează'}
          </button>
          <button
            type="button"
            className="button booking-back"
            disabled={isCancelling}
            onClick={() => setIsConfirming(false)}
          >
            Renunță
          </button>
        </div>
      ) : (
        <div className="my-booking-actions">
          <Link
            to={`/rezervari/${booking.id}/reprogramare`}
            className="button button-primary"
          >
            Reprogramează
          </Link>
          <button
            type="button"
            className="button booking-back"
            onClick={() => setIsConfirming(true)}
          >
            Anulează (min. {CANCELLATION_NOTICE_HOURS} h înainte)
          </button>
        </div>
      )}
      {error && (
        <p className="my-booking-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/**
 * Recenzia pentru o rezervare finalizată (KAN-66): butonul „Lasă o recenzie”
 * deschide formularul; după trimitere rămâne un mesaj de mulțumire.
 * @param {Object} props
 * @param {Object} props.booking
 */
function FeedbackActions({booking}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(data) {
    setIsSaving(true);
    setError(null);
    try {
      await createFeedback({
        facilitate_id: booking.slot.facilitate_id,
        ...data,
      });
      setIsSent(true);
      setIsOpen(false);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSaving(false);
    }
  }

  if (isSent) {
    return (
      <p className="my-booking-hint" role="status">
        Mulțumim pentru recenzie! Apare acum pe pagina sălii.
      </p>
    );
  }
  return (
    <>
      {isOpen ? (
        <FeedbackForm
          idPrefix={`feedback-${booking.id}`}
          isSaving={isSaving}
          onSubmit={handleSubmit}
          onCancel={() => setIsOpen(false)}
        />
      ) : (
        <div className="my-booking-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setIsOpen(true)}
          >
            Lasă o recenzie
          </button>
        </div>
      )}
      {error && (
        <p className="my-booking-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/**
 * O rezervare din listă: sala, ziua, intervalul și starea; rezervările
 * viitoare au și butoanele de reprogramare și anulare, iar cele finalizate
 * butonul de recenzie.
 * @param {Object} props
 * @param {Object} props.booking
 * @param {?Object} props.facility
 * @param {?function(number): Promise<void>} props.onCancel
 */
function BookingItem({booking, facility, onCancel}) {
  const {slot} = booking;
  const day = fromIsoDate(slot.data);
  const badge = STATUS_BADGES[booking.stare];
  return (
    <li className="my-booking">
      <div className="my-booking-row">
        <span className="my-booking-text">
          <Link to={`/facilitati/${slot.facilitate_id}/calendar`}>
            {facility?.nume ?? 'Sală'}
          </Link>
          {'  |  '}
          {weekdayName(day)}, {formatDayMonth(day)}
          {'  |  '}
          {formatTime(slot.ora_start)} – {formatTime(slot.ora_sfarsit)}
        </span>
        <span className={`availability ${badge.className}`}>{badge.label}</span>
      </div>
      {onCancel && <BookingActions booking={booking} onCancel={onCancel} />}
      {booking.stare === 'finalizata' && <FeedbackActions booking={booking} />}
    </li>
  );
}

/**
 * O secțiune a paginii, cu lista ei de rezervări sau un mesaj când e goală.
 * @param {Object} props
 * @param {string} props.title
 * @param {Array<Object>} props.bookings
 * @param {Map} props.facilities
 * @param {React.ReactNode} props.empty
 * @param {?function(number): Promise<void>} props.onCancel Doar pentru
 *     rezervările care se pot anula.
 */
function BookingSection({title, bookings, facilities, empty, onCancel}) {
  return (
    <section className="my-bookings-section" aria-label={title}>
      <h2>{title}</h2>
      {bookings.length === 0 ? (
        <p className="empty-state">{empty}</p>
      ) : (
        <ul className="my-booking-list">
          {bookings.map((booking) => (
            <BookingItem
              key={booking.id}
              booking={booking}
              facility={facilities.get(booking.slot.facilitate_id)}
              onCancel={onCancel}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Pagina „Rezervările mele”: rezervările viitoare și istoricul. */
export function MyBookingsPage() {
  const location = useLocation();
  const [result, setResult] = useState(null);
  // Mesajul paginii care a trimis aici (de exemplu, după o reprogramare).
  const [notice, setNotice] = useState(() => location.state?.message ?? null);

  useEffect(() => {
    let isCurrent = true;
    loadBookings()
      .then((data) => isCurrent && setResult(data))
      .catch((error) => isCurrent && setResult({error: error.message}));
    return () => {
      isCurrent = false;
    };
  }, []);

  // După anulare, lista se reîncarcă de la server: rezervarea trece în
  // istoric cu starea „Anulată”.
  const handleCancel = useCallback(async (bookingId) => {
    try {
      await cancelBooking(bookingId);
      setNotice('Rezervarea a fost anulată. Intervalul este din nou liber.');
    } catch (error) {
      // 409: rezervarea fusese deja anulată (de exemplu, din alt tab), deci
      // doar reîncărcăm lista. Celelalte erori rămân lângă butoane.
      if (error.status !== 409) {
        throw error;
      }
      setNotice('Rezervarea fusese deja anulată.');
    }
    try {
      setResult(await loadBookings());
    } catch (error) {
      setResult({error: error.message});
    }
  }, []);

  if (!result) {
    return (
      <main className="my-bookings-page">
        <h1>Rezervările mele</h1>
        <p className="empty-state">Se încarcă rezervările…</p>
      </main>
    );
  }
  if (result.error) {
    return (
      <main className="my-bookings-page">
        <h1>Rezervările mele</h1>
        <p className="alert alert-error" role="alert">
          {result.error}
        </p>
      </main>
    );
  }

  const upcoming = result.bookings.filter(
    (booking) => booking.stare === 'confirmata',
  );
  // Istoricul începe cu cele mai recente rezervări.
  const history = result.bookings
    .filter((booking) => booking.stare !== 'confirmata')
    .reverse();

  return (
    <main className="my-bookings-page">
      <h1>Rezervările mele</h1>
      {notice && (
        <p className="alert alert-success" role="status">
          {notice}
        </p>
      )}
      <BookingSection
        title="Rezervări viitoare"
        bookings={upcoming}
        facilities={result.facilities}
        onCancel={handleCancel}
        empty={
          <>
            Nu ai rezervări viitoare.{' '}
            <Link to="/catalog">Alege o sală din catalog</Link>.
          </>
        }
      />
      <BookingSection
        title="Istoric rezervări"
        bookings={history}
        facilities={result.facilities}
        empty="Nu ai încă rezervări încheiate sau anulate."
      />
    </main>
  );
}
