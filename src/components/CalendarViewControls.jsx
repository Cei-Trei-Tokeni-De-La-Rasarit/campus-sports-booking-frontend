import {addDays} from '../utils/week.js';
import {WeekNavigation} from './WeekNavigation.jsx';

/**
 * Comutatorul „Săptămână / Zi” și butoanele de navigare ale vederii active.
 * @param {Object} props
 * @param {Object} props.view Rezultatul lui useCalendarView.
 * @param {function(): void} props.onPreviousWeek
 * @param {function(): void} props.onNextWeek
 */
export function CalendarViewControls({view, onPreviousWeek, onNextWeek}) {
  const {isDayView, day, showDay, showWeekView, showDayView} = view;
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
    </div>
  );
}
