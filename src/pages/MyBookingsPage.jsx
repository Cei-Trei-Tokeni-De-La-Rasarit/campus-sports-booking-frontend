import {useCallback, useEffect, useState} from 'react';
import {Link, useLocation} from 'react-router';

import {cancelBooking, listMyBookings} from '../api/bookingApi.js';
import {getFacility, getRegulation} from '../api/facilityApi.js';
import {createFeedback, listMyFeedback} from '../api/feedbackApi.js';
import {
  confirmWaitlistOffer,
  leaveWaitlist,
  listMyWaitlist,
} from '../api/waitlistApi.js';
import {FeedbackForm} from '../components/FeedbackForm.jsx';
import {
  CANCELLATION_NOTICE_HOURS,
  canBeCancelled,
  formatDayMonth,
  formatTime,
  fromIsoDate,
  weekdayName,
} from '../utils/week.js';
import {hasOffer, offerMinutesLeft} from '../utils/waitlist.js';

// Cât de des se actualizează minutele rămase pentru o ofertă.
const OFFER_REFRESH_MS = 30_000;
// Cât de des se recitește lista de așteptare, ca o ofertă nouă să apară fără
// reîncărcarea paginii.
const WAITLIST_REFRESH_MS = 60_000;
// Erorile după care înscrierea s-a schimbat pe server (ofertă expirată,
// înscriere ștearsă), deci lista trebuie recitită.
const STALE_ENTRY_STATUSES = [404, 409];

// Eticheta și culoarea fiecărei stări primite de la API.
const STATUS_BADGES = {
  confirmata: {label: 'Confirmată', className: 'availability-free'},
  finalizata: {label: 'Finalizată', className: 'availability-done'},
  anulata: {label: 'Anulată', className: 'availability-busy'},
};

/**
 * Încarcă rezervările, lista de așteptare, numele sălilor lor și recenziile
 * utilizatorului. O rezervare sau o înscriere are doar id-ul sălii, așa că
 * cerem o singură dată fiecare sală. Recenziile nu sunt esențiale: dacă nu se
 * pot citi, butonul de recenzie apare ca pentru o sală fără recenzie
 * (serverul păstrează oricum una). Dacă lista de așteptare nu se poate citi,
 * rezervările se afișează oricum, iar secțiunea listei arată eroarea.
 * @return {Promise<{bookings: Array<Object>, waitlist: ?Array<Object>,
 *     facilities: Map, reviews: Map}>}
 */
async function loadBookings() {
  const [bookings, waitlist, reviews] = await Promise.all([
    listMyBookings(),
    listMyWaitlist().catch(() => null),
    listMyFeedback().catch(() => []),
  ]);
  const ids = [
    ...new Set(
      [...bookings, ...(waitlist ?? [])].map((item) => item.slot.facilitate_id),
    ),
  ];
  const facilities = await Promise.all(ids.map((id) => getFacility(id)));
  return {
    bookings,
    waitlist,
    facilities: new Map(facilities.map((facility) => [facility.id, facility])),
    reviews: new Map(reviews.map((review) => [review.facilitate_id, review])),
  };
}

/**
 * Sala, ziua și intervalul unui slot, ca în lista rezervărilor.
 * @param {Object} props
 * @param {Object} props.slot
 * @param {?Object} props.facility
 */
function SlotText({slot, facility}) {
  const day = fromIsoDate(slot.data);
  return (
    <span className="my-booking-text">
      <Link to={`/facilitati/${slot.facilitate_id}/calendar`}>
        {facility?.nume ?? 'Sală'}
      </Link>
      <span className="my-booking-when">
        {weekdayName(day)}, {formatDayMonth(day)} · {formatTime(slot.ora_start)}{' '}
        – {formatTime(slot.ora_sfarsit)}
      </span>
    </span>
  );
}

/**
 * Regulamentul sălii pentru o ofertă din lista de așteptare (KAN-140), restrâns
 * sub „Regulamentul sălii”, și bifa de acceptare. Regulamentul lipsă (404) nu e
 * o eroare: unele săli nu au regulament publicat.
 * @param {Object} props
 * @param {number} props.facilityId
 * @param {boolean} props.accepted
 * @param {function(boolean): void} props.onAcceptedChange
 * @param {boolean} props.disabled
 */
function OfferRules({facilityId, accepted, onAcceptedChange, disabled}) {
  // Textul, împreună cu sala pentru care a venit; undefined cât se încarcă.
  const [loaded, setLoaded] = useState({facilityId: null});
  const isLoaded = loaded.facilityId === facilityId;
  const rules = isLoaded ? loaded.rules : undefined;

  useEffect(() => {
    let isCurrent = true;
    getRegulation(facilityId)
      .then((regulation) => ({rules: regulation.text}))
      .catch((error) =>
        error.status === 404
          ? {rules: null}
          : {rules: null, error: error.message},
      )
      .then((data) => isCurrent && setLoaded({facilityId, ...data}));
    return () => {
      isCurrent = false;
    };
  }, [facilityId]);

  let text;
  if (isLoaded && loaded.error) {
    text = (
      <p className="my-booking-error" role="alert">
        Regulamentul nu s-a putut încărca ({loaded.error}).
      </p>
    );
  } else if (rules === undefined) {
    text = <p className="empty-state">Se încarcă regulamentul…</p>;
  } else if (rules === null) {
    text = <p className="empty-state">Sala nu are un regulament publicat.</p>;
  } else {
    text = (
      <div className="booking-rules">
        {rules
          .split('\n')
          .filter((line) => line.trim())
          .map((line, index) => (
            <p key={index}>{line}</p>
          ))}
      </div>
    );
  }

  return (
    <div className="waitlist-rules">
      <details>
        <summary>Regulamentul sălii</summary>
        {text}
      </details>
      <label className="booking-accept">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => onAcceptedChange(event.target.checked)}
          disabled={disabled}
        />
        Am citit și sunt de acord cu regulamentul sălii
      </label>
    </div>
  );
}

/**
 * O înscriere pe lista de așteptare (KAN-139). Cât așteaptă: locul la rând și
 * „Ieși de pe listă”, cu confirmare. Când intervalul i se oferă: minutele
 * rămase, regulamentul sălii de acceptat (KAN-140) și „Preia intervalul”.
 * @param {Object} props
 * @param {Object} props.entry
 * @param {?Object} props.facility
 * @param {function(number): Promise<void>} props.onLeave
 * @param {function(number, boolean): Promise<void>} props.onConfirm
 */
function WaitlistItem({entry, facility, onLeave, onConfirm}) {
  const [isConfirmingLeave, setIsConfirmingLeave] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const isOffered = hasOffer(entry);

  // Minutele rămase se recalculează periodic, cât timp oferta e deschisă.
  useEffect(() => {
    if (!isOffered) {
      return undefined;
    }
    const timer = setInterval(() => setNow(new Date()), OFFER_REFRESH_MS);
    return () => clearInterval(timer);
  }, [isOffered]);

  /**
   * Rulează acțiunea; la eroare, mesajul serverului rămâne lângă butoane.
   * @param {function(number): Promise<void>} action
   */
  async function run(action) {
    setIsBusy(true);
    setError(null);
    try {
      await action(entry.id);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      // Înscrierea poate rămâne în listă (de exemplu, la limita de 3
      // rezervări active), deci butoanele trebuie să redevină active.
      setIsBusy(false);
      setIsConfirmingLeave(false);
    }
  }

  const minutesLeft = isOffered ? offerMinutesLeft(entry, now) : 0;

  return (
    <li className="my-booking">
      <div className="my-booking-row">
        <SlotText slot={entry.slot} facility={facility} />
        {isOffered ? (
          <span className="availability availability-free">
            Intervalul s-a eliberat
          </span>
        ) : (
          <span className="availability availability-done">
            Locul {entry.pozitie} pe listă
          </span>
        )}
      </div>
      {isOffered && (
        <p className="my-booking-hint">
          {minutesLeft > 0
            ? `Mai ai ${minutesLeft} min să preiei intervalul.`
            : 'Timpul de confirmare a expirat.'}
        </p>
      )}
      {isOffered && minutesLeft > 0 && !isConfirmingLeave && (
        <OfferRules
          facilityId={entry.slot.facilitate_id}
          accepted={accepted}
          onAcceptedChange={setAccepted}
          disabled={isBusy}
        />
      )}
      {isConfirmingLeave ? (
        <div className="my-booking-actions">
          <span className="my-booking-question">Sigur ieși de pe listă?</span>
          <button
            type="button"
            className="button button-danger"
            disabled={isBusy}
            onClick={() => run(onLeave)}
          >
            {isBusy ? 'Se iese…' : 'Da, ieși'}
          </button>
          <button
            type="button"
            className="button booking-back"
            disabled={isBusy}
            onClick={() => setIsConfirmingLeave(false)}
          >
            Renunță
          </button>
        </div>
      ) : (
        <div className="my-booking-actions">
          {isOffered && minutesLeft > 0 && (
            <button
              type="button"
              className="button button-primary"
              disabled={isBusy || !accepted}
              onClick={() => run((id) => onConfirm(id, accepted))}
            >
              {isBusy ? 'Se preia…' : 'Preia intervalul'}
            </button>
          )}
          <button
            type="button"
            className="button booking-back"
            disabled={isBusy}
            onClick={() => setIsConfirmingLeave(true)}
          >
            Ieși de pe listă
          </button>
        </div>
      )}
      {error && (
        <p className="my-booking-error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

/**
 * Secțiunea „Lista de așteptare”: înscrierile, un mesaj când e goală sau
 * eroarea, dacă lista nu s-a putut citi.
 * @param {Object} props
 * @param {?Array<Object>} props.entries Null dacă lista nu s-a putut citi.
 * @param {Map} props.facilities
 * @param {function(number): Promise<void>} props.onLeave
 * @param {function(number): Promise<void>} props.onConfirm
 */
function WaitlistSection({entries, facilities, onLeave, onConfirm}) {
  let content;
  if (entries === null) {
    content = (
      <p className="alert alert-error" role="alert">
        Lista de așteptare nu s-a putut încărca. Reîncarcă pagina.
      </p>
    );
  } else if (entries.length === 0) {
    content = (
      <p className="empty-state">
        Nu ești pe nicio listă de așteptare. Te poți înscrie din calendar, pe un
        interval ocupat.
      </p>
    );
  } else {
    content = (
      <ul className="my-booking-list">
        {entries.map((entry) => (
          <WaitlistItem
            key={entry.id}
            entry={entry}
            facility={facilities.get(entry.slot.facilitate_id)}
            onLeave={onLeave}
            onConfirm={onConfirm}
          />
        ))}
      </ul>
    );
  }
  return (
    <section className="my-bookings-section" aria-label="Lista de așteptare">
      <h2>Lista de așteptare</h2>
      {content}
    </section>
  );
}

/**
 * Rezervările care primesc butonul de recenzie: cea mai recentă rezervare
 * finalizată la fiecare sală, ca o sală să apară o singură dată.
 * @param {Array<Object>} history Istoricul, cele mai noi primele.
 * @return {Set<number>} Id-urile rezervărilor.
 */
function reviewableBookings(history) {
  const seenFacilities = new Set();
  const ids = new Set();
  for (const booking of history) {
    const facilityId = booking.slot.facilitate_id;
    if (booking.stare === 'finalizata' && !seenFacilities.has(facilityId)) {
      seenFacilities.add(facilityId);
      ids.add(booking.id);
    }
  }
  return ids;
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
        Nu mai poate fi anulată sau reprogramată: începe în mai puțin de{' '}
        {CANCELLATION_NOTICE_HOURS} de ore.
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
 * Recenzia pentru sala unei rezervări finalizate (KAN-66). Utilizatorul are
 * o singură recenzie per sală: fără recenzie, butonul e „Lasă o recenzie”;
 * cu recenzie, „Modifică recenzia” deschide formularul cu valorile ei.
 * @param {Object} props
 * @param {Object} props.booking
 * @param {?Object} props.initialReview Recenzia existentă pentru sală.
 */
function FeedbackActions({booking, initialReview}) {
  const [review, setReview] = useState(initialReview);
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  async function handleSubmit(data) {
    setIsSaving(true);
    setError(null);
    try {
      const saved = await createFeedback({
        facilitate_id: booking.slot.facilitate_id,
        ...data,
      });
      setMessage(
        review
          ? 'Recenzia a fost actualizată.'
          : 'Mulțumim pentru recenzie! Apare acum pe pagina sălii.',
      );
      setReview(saved);
      setIsOpen(false);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      {isOpen ? (
        <FeedbackForm
          idPrefix={`feedback-${booking.id}`}
          review={review}
          isSaving={isSaving}
          onSubmit={handleSubmit}
          onCancel={() => setIsOpen(false)}
        />
      ) : (
        <div className="my-booking-actions">
          {review && (
            <span
              className="my-booking-hint"
              aria-label={`Recenzia ta: nota ${review.nota} din 5`}
            >
              Recenzia ta: {'★'.repeat(review.nota)}
              {'☆'.repeat(5 - review.nota)}
            </span>
          )}
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setMessage(null);
              setIsOpen(true);
            }}
          >
            {review ? 'Modifică recenzia' : 'Lasă o recenzie'}
          </button>
        </div>
      )}
      {message && (
        <p className="my-booking-hint" role="status">
          {message}
        </p>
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
 * (cea mai recentă la fiecare sală) butonul de recenzie.
 * @param {Object} props
 * @param {Object} props.booking
 * @param {?Object} props.facility
 * @param {?function(number): Promise<void>} props.onCancel
 * @param {?{review: ?Object}} props.feedback Doar pentru rezervarea care
 *     primește butonul de recenzie: recenzia existentă a sălii sau null.
 */
function BookingItem({booking, facility, onCancel, feedback}) {
  const badge = STATUS_BADGES[booking.stare];
  return (
    <li className="my-booking">
      <div className="my-booking-row">
        <SlotText slot={booking.slot} facility={facility} />
        <span className={`availability ${badge.className}`}>{badge.label}</span>
      </div>
      {onCancel && <BookingActions booking={booking} onCancel={onCancel} />}
      {feedback && (
        <FeedbackActions booking={booking} initialReview={feedback.review} />
      )}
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
 * @param {?Set<number>} props.reviewable Rezervările cu butonul de recenzie.
 * @param {?Map} props.reviews Recenziile utilizatorului, după id-ul sălii.
 */
function BookingSection({
  title,
  bookings,
  facilities,
  empty,
  onCancel,
  reviewable,
  reviews,
}) {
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
              feedback={
                reviewable?.has(booking.id)
                  ? {review: reviews.get(booking.slot.facilitate_id) ?? null}
                  : null
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Reîncarcă datele paginii. Dacă pagina avea deja date, la eroare le
 * păstrează și adaugă un avertisment, ca mesajul de confirmare al acțiunii
 * reușite să rămână vizibil.
 * @param {function(Object): void} setResult
 */
async function reload(setResult) {
  try {
    setResult(await loadBookings());
  } catch (error) {
    setResult((previous) =>
      previous && !previous.error
        ? {...previous, reloadError: error.message}
        : {error: error.message},
    );
  }
}

/**
 * Pagina „Rezervările mele”: rezervările viitoare, lista de așteptare și
 * istoricul.
 */
export function MyBookingsPage() {
  const location = useLocation();
  const [result, setResult] = useState(null);
  // Mesajul paginii care a trimis aici (de exemplu, după o reprogramare).
  const [notice, setNotice] = useState(() => location.state?.message ?? null);
  // Eroarea unei acțiuni pe lista de așteptare după care lista s-a recitit.
  const [actionError, setActionError] = useState(null);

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
    await reload(setResult);
  }, []);

  // După ieșirea de pe listă sau preluarea intervalului, pagina se
  // reîncarcă: preluarea mută intervalul în „Rezervări viitoare”. Mesajul
  // apare după reîncărcare, ca să nu se vadă lângă oferta veche.
  // La 404 sau 409 (oferta a expirat, înscrierea nu mai există), lista se
  // recitește și eroarea apare sus, pentru că înscrierea poate dispărea.
  // Celelalte erori rămân lângă butoane.
  const runWaitlistAction = useCallback(async (action, successMessage) => {
    try {
      await action();
    } catch (error) {
      if (!STALE_ENTRY_STATUSES.includes(error.status)) {
        throw error;
      }
      await reload(setResult);
      setNotice(null);
      setActionError(error.message);
      return;
    }
    await reload(setResult);
    setActionError(null);
    setNotice(successMessage);
  }, []);

  const handleLeave = useCallback(
    (entryId) =>
      runWaitlistAction(
        () => leaveWaitlist(entryId),
        'Ai ieșit de pe lista de așteptare.',
      ),
    [runWaitlistAction],
  );

  const handleConfirmOffer = useCallback(
    (entryId, rulesAccepted) =>
      runWaitlistAction(
        () => confirmWaitlistOffer(entryId, rulesAccepted),
        'Ai preluat intervalul. Rezervarea apare în „Rezervări viitoare”.',
      ),
    [runWaitlistAction],
  );

  // Lista de așteptare se recitește periodic și când utilizatorul revine în
  // tab: oferta pentru un interval eliberat apare fără reîncărcare.
  useEffect(() => {
    function refreshWaitlist() {
      if (document.visibilityState !== 'visible') {
        return;
      }
      listMyWaitlist({quiet: true})
        .then((waitlist) =>
          setResult((previous) =>
            previous && !previous.error ? {...previous, waitlist} : previous,
          ),
        )
        // Recitirea din fundal nu e esențială; lista rămâne cea afișată.
        .catch(() => {});
    }
    const timer = setInterval(refreshWaitlist, WAITLIST_REFRESH_MS);
    document.addEventListener('visibilitychange', refreshWaitlist);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWaitlist);
    };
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

  // Doar ofertele încă deschise: una expirată arată deja, mai jos, că
  // timpul a trecut.
  const now = new Date();
  const offers = (result.waitlist ?? []).filter(
    (entry) => hasOffer(entry) && offerMinutesLeft(entry, now) > 0,
  ).length;

  return (
    <main className="my-bookings-page">
      <h1>Rezervările mele</h1>
      {notice && (
        <p className="alert alert-success" role="status">
          {notice}
        </p>
      )}
      {actionError && (
        <p className="alert alert-error" role="alert">
          {actionError}
        </p>
      )}
      {result.reloadError && (
        <p className="alert alert-warning" role="alert">
          Lista nu s-a putut reîncărca ({result.reloadError}). Reîncarcă pagina.
        </p>
      )}
      {offers > 0 && (
        <p className="alert alert-info" role="status">
          Un interval de pe lista ta de așteptare s-a eliberat. Preia-l din
          secțiunea „Lista de așteptare” înainte să expire oferta.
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
      <WaitlistSection
        entries={result.waitlist}
        facilities={result.facilities}
        onLeave={handleLeave}
        onConfirm={handleConfirmOffer}
      />
      <BookingSection
        title="Istoric rezervări"
        bookings={history}
        facilities={result.facilities}
        reviewable={reviewableBookings(history)}
        reviews={result.reviews}
        empty="Nu ai încă rezervări încheiate sau anulate."
      />
    </main>
  );
}
