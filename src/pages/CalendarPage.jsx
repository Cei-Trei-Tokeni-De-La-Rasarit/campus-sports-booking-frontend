import {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router';

import {getFacility, getSchedule} from '../api/facilityApi.js';
import {CalendarViewControls} from '../components/CalendarViewControls.jsx';
import {FacilityReviews} from '../components/FacilityReviews.jsx';
import {WeekCalendar} from '../components/WeekCalendar.jsx';
import {useCalendarView} from '../hooks/useCalendarView.js';
import {useFirstFreeDay} from '../hooks/useFirstFreeDay.js';
import {useWeekSlots} from '../hooks/useWeekSlots.js';
import {describeSchedule} from '../utils/schedule.js';
import {
  formatDayMonth,
  formatRange,
  toIsoDate,
  weekdayName,
} from '../utils/week.js';

// Un id de facilitate e un număr întreg pozitiv; altfel nu trimitem cererea.
const VALID_ID = /^[1-9]\d{0,9}$/;
const NOT_FOUND_MESSAGE = 'Facilitatea nu există.';
// Cât de des se cer din nou sloturile, ca rezervările altora să apară fără
// reîncărcarea paginii (KAN-146).
const REFRESH_MS = 30_000;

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
  const calendarView = useCalendarView(days, showWeekOf);
  const {isDayView, day, dayIso} = calendarView;
  const firstFreeDay = useFirstFreeDay(isValidId ? id : null);
  // Ziua pe care s-a deschis deja calendarul, ca saltul să se facă o
  // singură dată pentru fiecare sală.
  const [openedOn, setOpenedOn] = useState(null);
  const firstFreeIso = firstFreeDay ? toIsoDate(firstFreeDay) : null;

  // Calendarul se deschide pe prima zi cu un interval liber (KAN-156): seara,
  // după ultimul interval, se vede direct ziua următoare. Starea se schimbă
  // în timpul randării (modelul recomandat de React pentru ajustări după
  // date noi), o singură dată pentru fiecare sală.
  const openKey = `${id}|${firstFreeIso}`;
  if (firstFreeIso && openedOn !== openKey) {
    setOpenedOn(openKey);
    if (firstFreeIso !== toIsoDate(new Date())) {
      calendarView.showDay(firstFreeDay);
    }
  }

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
        <Link to="/catalog" className="back-link">
          ← Catalog
        </Link>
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
          <CalendarViewControls
            view={calendarView}
            onPreviousWeek={previousWeek}
            onNextWeek={nextWeek}
          />
        </div>
      </div>

      <div className="calendar-legend">
        Legendă:
        <span className="availability availability-free">Liber</span>
        <span className="availability availability-busy">
          Ocupat (intră pe lista de așteptare)
        </span>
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
        Pentru un interval ocupat care nu a început, te poți înscrie pe lista de
        așteptare. Intervalele blocate pentru mentenanță nu pot fi rezervate.
      </p>

      <FacilityReviews facilityId={id} />
    </main>
  );
}
