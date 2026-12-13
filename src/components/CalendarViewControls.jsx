import {today} from '../hooks/useCalendarView.js';
import {addDays, formatSpokenDate, toIsoDate} from '../utils/week.js';
import {WeekNavigation} from './WeekNavigation.jsx';

// Câte zile are banda de sub vederea pe zi (KAN-156).
const STRIP_DAYS = 7;
const SHORT_WEEKDAY = new Intl.DateTimeFormat('ro-RO', {weekday: 'short'});

/**
 * Banda cu următoarele 7 zile, de la azi, în vederea pe zi: o zi se alege
 * cu o singură apăsare.
 * @param {Object} props
 * @param {Date} props.day Ziua afișată.
 * @param {function(Date): void} props.onSelect
 */
function DayStrip({day, onSelect}) {
  const first = today();
  const shownIso = toIsoDate(day);
  const stripDays = Array.from({length: STRIP_DAYS}, (_, i) =>
    addDays(first, i),
  );
  return (
    <div className="calendar-day-strip" role="group" aria-label="Zilele">
      {stripDays.map((stripDay) => {
        const iso = toIsoDate(stripDay);
        return (
          <button
            key={iso}
            type="button"
            className="calendar-day-strip-button"
            aria-pressed={iso === shownIso}
            aria-label={formatSpokenDate(iso)}
            onClick={() => onSelect(stripDay)}
          >
            <span className="calendar-day-strip-weekday">
              {SHORT_WEEKDAY.format(stripDay).replace('.', '')}
            </span>
            {stripDay.getDate()}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Comutatorul „Săptămână / Zi”, butonul „Azi” și butoanele de navigare ale
 * vederii active.
 * @param {Object} props
 * @param {Object} props.view Rezultatul lui useCalendarView.
 * @param {function(): void} props.onPreviousWeek
 * @param {function(): void} props.onNextWeek
 */
export function CalendarViewControls({view, onPreviousWeek, onNextWeek}) {
  const {isDayView, day, showDay, showToday, showWeekView, showDayView} = view;
  return (
    <div className="calendar-controls">
      <div className="calendar-view-switch" role="group" aria-label="Vedere">
        <button
          type="button"
          className="button button-secondary"
          aria-pressed={!isDayView}
          onClick={showWeekView}
        >
          Săptămână
        </button>
        <button
          type="button"
          className="button button-secondary"
          aria-pressed={isDayView}
          onClick={() => !isDayView && showDayView()}
        >
          Zi
        </button>
      </div>
      <button
        type="button"
        className="button button-secondary"
        onClick={showToday}
      >
        Azi
      </button>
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
        <WeekNavigation onPrevious={onPreviousWeek} onNext={onNextWeek} />
      )}
      {isDayView && <DayStrip day={day} onSelect={showDay} />}
    </div>
  );
}
