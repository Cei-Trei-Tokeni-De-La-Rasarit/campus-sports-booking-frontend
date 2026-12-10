import {useEffect, useState} from 'react';
import {Link, useParams, useSearchParams} from 'react-router';

import {getFacility, listSlots} from '../api/facilityApi.js';
import {joinWaitlist} from '../api/waitlistApi.js';
import {
  formatDayMonth,
  formatTime,
  fromIsoDate,
  hasStarted,
  weekdayName,
} from '../utils/week.js';

// Id-urile sunt numere întregi pozitive, iar data are forma AAAA-LL-ZZ.
const VALID_ID = /^[1-9]\d{0,9}$/;
const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Încarcă sala și sloturile zilei: slotul ales și celelalte intervale.
 * @param {string} facilityId
 * @param {string} slotId
 * @param {string} date
 * @return {Promise<{facility: Object, slot: ?Object, slots: Array<Object>}>}
 */
async function loadWaitlist(facilityId, slotId, date) {
  const [facility, slots] = await Promise.all([
    getFacility(facilityId),
    listSlots(facilityId, date, date),
  ]);
  const slot = slots.find((item) => String(item.id) === slotId) ?? null;
  return {facility, slot, slots};
}

/**
 * Intervalul în forma „12:00 – 13:00”.
 * @param {Object} slot
 * @return {string}
 */
function formatInterval(slot) {
  return `${formatTime(slot.ora_start)} – ${formatTime(slot.ora_sfarsit)}`;
}

/**
 * Pagina „Intervalul nu mai este disponibil” (ecranul
 * 2-slot-ocupat-lista-asteptare): înscrierea pe lista de așteptare a unui
 * interval ocupat, cu alte intervale libere din aceeași zi.
 */
export function WaitlistPage() {
  const {id, slotId} = useParams();
  const [searchParams] = useSearchParams();
  const date = searchParams.get('data') ?? '';
  const isValid =
    VALID_ID.test(id) && VALID_ID.test(slotId) && VALID_DATE.test(date);
  const query = `${id}|${slotId}|${date}`;

  const [result, setResult] = useState({query: null});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [entry, setEntry] = useState(null);

  useEffect(() => {
    if (!isValid) {
      return undefined;
    }
    let isCurrent = true;
    const [facilityId, slot, day] = query.split('|');
    loadWaitlist(facilityId, slot, day)
      .then((data) => isCurrent && setResult({query, ...data}))
      .catch((error) => isCurrent && setResult({query, error: error.message}));
    return () => {
      isCurrent = false;
    };
  }, [query, isValid]);

  async function handleJoin() {
    setIsSubmitting(true);
    setSubmitError('');
    try {
      setEntry(await joinWaitlist(Number(slotId)));
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  const calendarLink = `/facilitati/${id}/calendar`;

  if (!isValid || (result.query === query && !result.error && !result.slot)) {
    return (
      <main className="booking-page">
        <p className="alert alert-error" role="alert">
          Intervalul nu există.
        </p>
        <Link to="/catalog">Înapoi la catalog</Link>
      </main>
    );
  }
  if (result.query !== query) {
    return (
      <main className="booking-page">
        <p className="empty-state">Se încarcă intervalul…</p>
      </main>
    );
  }
  if (result.error) {
    return (
      <main className="booking-page">
        <p className="alert alert-error" role="alert">
          {result.error}
        </p>
        <Link to={calendarLink}>Înapoi la calendar</Link>
      </main>
    );
  }

  const {facility, slot, slots} = result;
  const now = new Date();
  const day = fromIsoDate(slot.data);
  const heading = `${facility.nume} · ${weekdayName(day)}, ${formatDayMonth(day)} · ${formatInterval(slot)}`;
  const otherFreeSlots = slots.filter(
    (item) =>
      item.id !== slot.id && item.stare === 'liber' && !hasStarted(item, now),
  );

  if (entry) {
    return (
      <main className="booking-page">
        <div className="booking-title">
          <h1>Ești pe lista de așteptare</h1>
          <p>
            {heading}. Ești pe locul {entry.pozitie}. Dacă intervalul se
            eliberează și ești primul pe listă, primești o notificare și ai 30
            de minute să îl preiei din „Rezervările mele”.
          </p>
        </div>
        <div className="booking-actions">
          <Link to="/rezervari" className="button button-primary">
            Vezi rezervările mele
          </Link>
          <Link to={calendarLink} className="button booking-back">
            Înapoi la calendar
          </Link>
        </div>
      </main>
    );
  }

  // Lista de așteptare are sens doar pentru un interval ocupat, neînceput.
  // Dacă s-a eliberat între timp, se poate rezerva direct.
  const isFree = slot.stare === 'liber' && !hasStarted(slot, now);
  const canJoin = slot.stare === 'rezervat' && !hasStarted(slot, now);

  return (
    <main className="booking-page">
      <div className="booking-title">
        <h1>
          {isFree
            ? 'Intervalul este liber'
            : 'Intervalul nu mai este disponibil'}
        </h1>
      </div>

      <div className="booking-grid">
        <section className="booking-card" aria-labelledby="waitlist-title">
          <h2 id="waitlist-title">{heading}</h2>
          {isFree && (
            <p className="waitlist-text">
              Intervalul s-a eliberat între timp: îl poți rezerva direct.
            </p>
          )}
          {canJoin && (
            <>
              <p className="waitlist-text">
                Intervalul ales a fost rezervat de altcineva.
              </p>
              <p className="waitlist-text">
                Te poți înscrie pe lista de așteptare: dacă locul se eliberează,
                primești o notificare și ai 30 de minute să confirmi rezervarea.
              </p>
            </>
          )}
          {!isFree && !canJoin && (
            <p className="waitlist-text">
              Intervalul a început sau este blocat și nu are listă de așteptare.
            </p>
          )}

          {submitError && (
            <p className="alert alert-error" role="alert">
              {submitError}
            </p>
          )}

          <div className="booking-actions waitlist-actions">
            {isFree && (
              <Link
                to={`/facilitati/${id}/rezervare/${slot.id}?data=${slot.data}`}
                className="button button-primary"
              >
                Rezervă intervalul
              </Link>
            )}
            {canJoin && (
              <button
                type="button"
                className="button button-primary"
                disabled={isSubmitting}
                onClick={handleJoin}
              >
                {isSubmitting ? 'Se înscrie…' : 'Intră pe lista de așteptare'}
              </button>
            )}
            <Link to={calendarLink} className="button booking-back">
              Alege alt interval
            </Link>
          </div>
        </section>

        <section className="booking-card" aria-labelledby="free-title">
          <h2 id="free-title">Alte intervale libere în aceeași zi</h2>
          {otherFreeSlots.length === 0 ? (
            <p className="empty-state">
              Nu mai sunt intervale libere în ziua asta.
            </p>
          ) : (
            <ul className="waitlist-free-list">
              {otherFreeSlots.map((item) => (
                <li key={item.id} className="waitlist-free-item">
                  <span>{formatInterval(item)}</span>
                  <Link
                    to={`/facilitati/${id}/rezervare/${item.id}?data=${item.data}`}
                    className="button booking-back"
                    aria-label={`Alege intervalul ${formatInterval(item)}`}
                  >
                    Alege
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
