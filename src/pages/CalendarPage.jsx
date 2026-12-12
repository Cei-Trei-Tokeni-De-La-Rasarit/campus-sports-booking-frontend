import {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router';

import {getFacility, getSchedule} from '../api/facilityApi.js';
import {FacilityReviews} from '../components/FacilityReviews.jsx';
import {WeekCalendar} from '../components/WeekCalendar.jsx';
import {WeekNavigation} from '../components/WeekNavigation.jsx';
import {useWeekSlots} from '../hooks/useWeekSlots.js';
import {describeSchedule} from '../utils/schedule.js';
import {
  addDays,
  formatDayMonth,
  formatRange,
  startOfWeek,
  toIsoDate,
  weekdayName,
} from '../utils/week.js';

// Un id de facilitate e un număr întreg pozitiv; altfel nu trimitem cererea.
const VALID_ID = /^[1-9]\d{0,9}$/;
const NOT_FOUND_MESSAGE = 'Facilitatea nu există.';
// Cât de des se cer din nou sloturile, ca rezervările altora să apară fără
// reîncărcarea paginii (KAN-146).
const REFRESH_MS = 30_000;

// Pe ecranele mai înguste de atât, tabelul săptămânii nu încape, deci
// calendarul se deschide pe vederea pe zi (KAN-147).
const NARROW_SCREEN = '(max-width: 767px)';
const WEEK_VIEW = 'week';
const DAY_VIEW = 'day';

/**
 * Vederea cu care se deschide calendarul: pe zi pe telefon, altfel pe
 * săptămână.
 * @return {string}
 */
function initialView() {
  return window.matchMedia(NARROW_SCREEN).matches ? DAY_VIEW : WEEK_VIEW;
}

/**
 * Ziua de azi, la ora 00:00.
 * @return {Date}
 */
function today() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Ora și minutul, de exemplu „13:05”.
 * @param {Date} date
 * @return {string}
 */
function formatClock(date) {
  return date.toLocaleTimeString('ro-RO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Pagina Calendar: sloturile unei facilități, pe săptămâni. */
export function CalendarPage() {
  const {id} = useParams();
  const [facility, setFacility] = useState({id: null});
  // Programul sălii, împreună cu id-ul pentru care a venit.
  const [schedule, setSchedule] = useState({id: null});
  const isValidId = VALID_ID.test(id);
  const {
    days,
    slots,
    isLoading,
    error,
    refreshError,
    updatedAt,
    previousWeek,
    nextWeek,
    showWeekOf,
  } = useWeekSlots(isValidId ? id : null, undefined, REFRESH_MS);
  const [view, setView] = useState(initialView);
  // Ziua afișată în vederea pe zi.
  const [day, setDay] = useState(today);

  useEffect(() => {
    if (!isValidId) {
      return undefined;
    }
    let isCurrent = true;
    getFacility(id)
      .then((data) => isCurrent && setFacility({id, data}))
      .catch((loadError) => isCurrent && setFacility({id, error: loadError}));
    return () => {
      isCurrent = false;
    };
  }, [id, isValidId]);

  // Programul e doar informativ: dacă nu se încarcă, calendarul merge mai
  // departe, fără el.
  useEffect(() => {
    if (!isValidId) {
      return undefined;
    }
    let isCurrent = true;
    getSchedule(id)
      .then((data) => isCurrent && setSchedule({id, data}))
      .catch(() => isCurrent && setSchedule({id, data: null}));
    return () => {
      isCurrent = false;
    };
  }, [id, isValidId]);

  /**
   * Afișează ziua dată în vederea pe zi; dacă e în altă săptămână, se
   * încarcă săptămâna ei.
   * @param {Date} newDay
   */
  function showDay(newDay) {
    setDay(newDay);
    showWeekOf(newDay);
  }

  /** Trece pe vederea pe zi, cu o zi din săptămâna afișată. */
  function switchToDayView() {
    const weekStart = startOfWeek(days[0]);
    const current = today();
    const isCurrentWeek =
      toIsoDate(startOfWeek(current)) === toIsoDate(weekStart);
    setDay(isCurrentWeek ? current : weekStart);
    setView(DAY_VIEW);
  }

  const isDayView = view === DAY_VIEW;
  const dayIso = toIsoDate(day);
  const shownSlots = isDayView
    ? slots.filter((slot) => slot.data === dayIso)
    : slots;
  const emptyMessage = isDayView
    ? 'Nu există intervale în această zi.'
    : 'Nu există intervale în această săptămână.';

  const isFacilityLoading = facility.id !== id;
  if (!isValidId || (!isFacilityLoading && facility.error)) {
    return (
      <main className="calendar-page">
        <p className="alert alert-error" role="alert">
          {isValidId ? facility.error.message : NOT_FOUND_MESSAGE}
        </p>
        <Link to="/catalog">Înapoi la catalog</Link>
      </main>
    );
  }

  return (
    <main className="calendar-page">
      <div className="calendar-title">
        <h1>
          {isFacilityLoading ? '' : `${facility.data.nume} – `}Calendar
          disponibilitate
        </h1>
        {!isFacilityLoading && facility.data.descriere && (
          <p className="calendar-description">{facility.data.descriere}</p>
        )}
        {schedule.id === id && schedule.data && (
          <p className="calendar-schedule">
            Program: {describeSchedule(schedule.data)}
          </p>
        )}
        {updatedAt && (
          <p className="calendar-updated">
            Actualizat la {formatClock(updatedAt)}
          </p>
        )}
        <div className="calendar-subtitle">
          <p>
            {isDayView
              ? `${weekdayName(day)}, ${formatDayMonth(day)}`
              : `Săptămâna ${formatRange(days[0], days[days.length - 1])}`}{' '}
            · apasă pe un interval liber ca să îl rezervi.
          </p>
          <div className="calendar-controls">
            <div
              className="calendar-view-switch"
              role="group"
              aria-label="Vedere"
            >
              <button
                type="button"
                className="button button-secondary"
                aria-pressed={!isDayView}
                onClick={() => setView(WEEK_VIEW)}
              >
                Săptămână
              </button>
              <button
                type="button"
                className="button button-secondary"
                aria-pressed={isDayView}
                onClick={() => !isDayView && switchToDayView()}
              >
                Zi
              </button>
            </div>
            {isDayView ? (
              <div className="calendar-week-nav">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => showDay(addDays(day, -1))}
                >
                  ← Ziua anterioară
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => showDay(addDays(day, 1))}
                >
                  Ziua următoare →
                </button>
              </div>
            ) : (
              <WeekNavigation onPrevious={previousWeek} onNext={nextWeek} />
            )}
          </div>
        </div>
      </div>

      <div className="calendar-legend">
        Legendă:
        <span className="availability availability-free">Liber</span>
        <span className="availability availability-busy">Ocupat</span>
        <span className="availability availability-blocked">
          Blocat (mentenanță)
        </span>
      </div>

      {isLoading && <p className="empty-state">Se încarcă intervalele…</p>}

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      {refreshError && !error && (
        <p className="alert alert-warning" role="status">
          Calendarul nu s-a putut actualiza: {refreshError} Încercăm din nou în
          curând.
        </p>
      )}

      {!isLoading && !error && shownSlots.length === 0 && (
        <p className="empty-state">{emptyMessage}</p>
      )}

      {!isLoading && shownSlots.length > 0 && (
        <div className={isDayView ? 'calendar-day-view' : undefined}>
          <WeekCalendar
            days={isDayView ? [day] : days}
            slots={shownSlots}
            now={new Date()}
          />
        </div>
      )}

      <p className="calendar-note">
        Intervalele ocupate sau blocate pentru mentenanță nu pot fi rezervate.
      </p>

      <FacilityReviews facilityId={id} />
    </main>
  );
}
