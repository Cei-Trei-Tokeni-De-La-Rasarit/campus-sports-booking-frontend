import {useCallback, useEffect, useState} from 'react';
import {Link, useParams} from 'react-router';

import {
  cancelMaintenance,
  getFacility,
  listActiveMaintenance,
  listSlots,
  scheduleMaintenance,
} from '../api/facilityApi.js';
import {ActiveMaintenanceList} from '../components/ActiveMaintenanceList.jsx';
import {CalendarViewControls} from '../components/CalendarViewControls.jsx';
import {MaintenanceForm} from '../components/MaintenanceForm.jsx';
import {WeekCalendar} from '../components/WeekCalendar.jsx';
import {useCalendarView} from '../hooks/useCalendarView.js';
import {useWeekSlots} from '../hooks/useWeekSlots.js';
import {
  EMPTY_MAINTENANCE,
  countAffectedBookings,
  savedMessage,
  slotPeriod,
  toMaintenanceData,
  unblockedMessage,
  validateMaintenance,
} from '../utils/maintenance.js';
import {formatDayMonth, formatRange, weekdayName} from '../utils/week.js';

// Id-urile sunt numere întregi pozitive.
const VALID_ID = /^[1-9]\d{0,9}$/;

/**
 * Câte rezervări ar anula mentenanța sau null dacă nu se poate afla (de
 * exemplu, calendarul se poate cere pe cel mult 31 de zile). Serverul
 * anulează oricum toate rezervările din perioadă.
 * @param {number} facilityId
 * @param {Object} values
 * @return {Promise<?number>}
 */
async function loadAffectedCount(facilityId, values) {
  try {
    const slots = await listSlots(facilityId, values.startDate, values.endDate);
    return countAffectedBookings(slots, toMaintenanceData(values));
  } catch {
    return null;
  }
}

/**
 * Blocările active ale sălii, cu reîncărcare după fiecare schimbare.
 * @param {number} facilityId
 * @return {Object}
 */
function useActiveMaintenance(facilityId) {
  const [state, setState] = useState({
    items: [],
    isLoading: true,
    error: '',
  });
  const [busyId, setBusyId] = useState(null);
  const [outcome, setOutcome] = useState({message: '', unblockError: ''});
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    listActiveMaintenance(facilityId)
      .then(
        (items) => isCurrent && setState({items, isLoading: false, error: ''}),
      )
      .catch(
        (error) =>
          isCurrent &&
          setState({items: [], isLoading: false, error: error.message}),
      );
    return () => {
      isCurrent = false;
    };
  }, [facilityId, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const setResult = useCallback(
    (message, unblockError) => setOutcome({message, unblockError}),
    [],
  );

  return {...state, ...outcome, busyId, setBusyId, setResult, reload};
}

/**
 * Calendarul sălii și formularul de mentenanță, unul lângă altul.
 * @param {Object} props
 * @param {Object} props.facility
 */
function MaintenancePlanner({facility}) {
  const {
    days,
    slots,
    isLoading,
    error,
    previousWeek,
    nextWeek,
    showWeekOf,
    reload,
  } = useWeekSlots(String(facility.id));
  const calendarView = useCalendarView(days, showWeekOf);
  const {isDayView, day, dayIso} = calendarView;
  const [values, setValues] = useState(EMPTY_MAINTENANCE);
  const [errors, setErrors] = useState({});
  const [confirmation, setConfirmation] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [message, setMessage] = useState('');
  const active = useActiveMaintenance(facility.id);

  async function handleUnblock(maintenanceId) {
    active.setBusyId(maintenanceId);
    active.setResult('', '');
    try {
      const result = await cancelMaintenance(facility.id, maintenanceId);
      active.setResult(unblockedMessage(result.intervale_deblocate), '');
      reload();
    } catch (unblockError) {
      active.setResult('', unblockError.message);
    } finally {
      active.setBusyId(null);
      active.reload();
    }
  }

  // Orice schimbare cere o confirmare nouă: numărul rezervărilor afectate e
  // valabil doar pentru perioada pentru care a fost calculat.
  function changeValues(changes) {
    setValues((current) => ({...current, ...changes}));
    setErrors({});
    setConfirmation(null);
    setSaveError('');
    setMessage('');
  }

  function handleSelect(slot) {
    // Cât timp o cerere este în curs, perioada nu se schimbă.
    if (!isBusy) {
      changeValues(slotPeriod(slot));
    }
  }

  async function handleSubmit() {
    setSaveError('');
    setMessage('');
    const newErrors = validateMaintenance(values, new Date());
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      return;
    }
    setIsBusy(true);
    const count = await loadAffectedCount(facility.id, values);
    setConfirmation({count});
    setIsBusy(false);
  }

  async function handleConfirm() {
    setIsBusy(true);
    setSaveError('');
    try {
      const saved = await scheduleMaintenance(
        facility.id,
        toMaintenanceData(values),
      );
      setValues(EMPTY_MAINTENANCE);
      setMessage(savedMessage(saved.rezervari_anulate));
      reload();
      active.reload();
    } catch (confirmError) {
      setSaveError(confirmError.message);
    } finally {
      setConfirmation(null);
      setIsBusy(false);
    }
  }

  // Intervalul din calendar care are exact perioada din formular.
  const selected = slots.find((slot) =>
    Object.entries(slotPeriod(slot)).every(
      ([name, value]) => values[name] === value,
    ),
  );

  const shownSlots = isDayView
    ? slots.filter((slot) => slot.data === dayIso)
    : slots;

  return (
    <main className="calendar-page">
      <div className="calendar-title">
        <h1>Blochează un interval pentru mentenanță</h1>
        <p className="calendar-schedule">{facility.nume}</p>
      </div>

      <div className="maintenance-grid">
        <section className="maintenance-calendar" aria-label="Calendarul sălii">
          <div className="calendar-subtitle">
            <p>
              {isDayView
                ? `${weekdayName(day)}, ${formatDayMonth(day)}`
                : `Săptămâna ${formatRange(days[0], days[days.length - 1])}`}
            </p>
            <CalendarViewControls
              view={calendarView}
              onPreviousWeek={previousWeek}
              onNextWeek={nextWeek}
            />
          </div>

          {isLoading && <p className="empty-state">Se încarcă intervalele…</p>}

          {error && (
            <p className="alert alert-error" role="alert">
              {error}
            </p>
          )}

          {!isLoading && !error && shownSlots.length === 0 && (
            <p className="empty-state">
              {isDayView
                ? 'Nu există intervale în această zi.'
                : 'Nu există intervale în această săptămână.'}
            </p>
          )}

          {!isLoading && shownSlots.length > 0 && (
            <div className={isDayView ? 'calendar-day-view' : undefined}>
              <WeekCalendar
                days={isDayView ? [day] : days}
                slots={shownSlots}
                now={new Date()}
                onSelect={handleSelect}
                canSelectBusy
                selectedSlotId={selected?.id ?? null}
              />
            </div>
          )}

          <p className="calendar-note">
            Selectează în calendar intervalul de blocat sau completează
            formularul.
          </p>
        </section>

        <div className="maintenance-side">
          <MaintenanceForm
            values={values}
            errors={errors}
            confirmation={confirmation}
            isBusy={isBusy}
            onChange={(name, value) => changeValues({[name]: value})}
            onSubmit={handleSubmit}
            onConfirm={handleConfirm}
            onCancelConfirm={() => setConfirmation(null)}
          >
            {saveError && (
              <p className="alert alert-error" role="alert">
                {saveError}
              </p>
            )}
            {message && (
              <p className="alert alert-success" role="status">
                {message}{' '}
                <Link to={`/facilitati/${facility.id}/calendar`}>
                  Vezi calendarul sălii
                </Link>
              </p>
            )}
          </MaintenanceForm>

          <ActiveMaintenanceList
            items={active.items}
            isLoading={active.isLoading}
            error={active.error}
            busyId={active.busyId}
            message={active.message}
            unblockError={active.unblockError}
            onUnblock={handleUnblock}
          />
        </div>
      </div>
    </main>
  );
}

/** Pagina în care managerul sau administratorul programează o mentenanță. */
export function MaintenancePage() {
  const {id} = useParams();
  const isValidId = VALID_ID.test(id);
  const [result, setResult] = useState({id: null});

  useEffect(() => {
    if (!isValidId) {
      return undefined;
    }
    let isCurrent = true;
    getFacility(id)
      .then((facility) => isCurrent && setResult({id, facility}))
      .catch((error) => isCurrent && setResult({id, error: error.message}));
    return () => {
      isCurrent = false;
    };
  }, [id, isValidId]);

  if (!isValidId || (result.id === id && result.error)) {
    return (
      <main className="calendar-page">
        <p className="alert alert-error" role="alert">
          {isValidId ? result.error : 'Facilitatea nu există.'}
        </p>
        <Link to="/facilitati">Înapoi la facilități</Link>
      </main>
    );
  }
  if (result.id !== id) {
    return (
      <main className="calendar-page">
        <p className="empty-state">Se încarcă sala…</p>
      </main>
    );
  }
  return <MaintenancePlanner key={id} facility={result.facility} />;
}
