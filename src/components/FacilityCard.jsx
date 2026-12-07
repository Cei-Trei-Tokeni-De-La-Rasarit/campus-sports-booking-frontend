import {Link} from 'react-router';

import {formatSchedule} from '../utils/schedule.js';

const STATUS_LABELS = {
  activa: 'Activă',
  mentenanta: 'În mentenanță',
  inactiva: 'Inactivă',
};

/**
 * Cardul unei facilități din listă, cu butoanele de editare și ștergere și
 * linkurile către regulamentul și mentenanța ei.
 * @param {Object} props
 * @param {Object} props.facility
 * @param {Object=} props.schedule Programul din API; lipsește dacă nu a
 *     putut fi încărcat.
 * @param {boolean} props.disabled Dacă butoanele sunt blocate (cerere în curs).
 * @param {function(Object): void} props.onEdit
 * @param {?function(Object): void} props.onDelete Fără ea (null), butonul
 *     „Șterge” nu apare (de exemplu, pentru manager).
 */
export function FacilityCard({facility, schedule, disabled, onEdit, onDelete}) {
  const scheduleLines = schedule ? formatSchedule(schedule) : [];

  return (
    <article className="card facility-card">
      <div className="facility-card-header">
        <h3>{facility.nume}</h3>
        <span className={`status status-${facility.status}`}>
          {STATUS_LABELS[facility.status]}
        </span>
      </div>

      <dl className="facility-details">
        <dt>Sport</dt>
        <dd>{facility.sport}</dd>
        <dt>Locație</dt>
        <dd>{facility.locatie}</dd>
        <dt>Capacitate</dt>
        <dd>{facility.capacitate} persoane</dd>
        <dt>Program</dt>
        <dd>
          {!schedule && '—'}
          {schedule && scheduleLines.length === 0 && 'Nestabilit'}
          {scheduleLines.map((line) => (
            <span key={line} className="schedule-line">
              {line}
            </span>
          ))}
        </dd>
      </dl>

      <div className="facility-card-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => onEdit(facility)}
          disabled={disabled}
        >
          Editează
        </button>
        <Link
          to={`/facilitati/${facility.id}/regulament`}
          className="button button-secondary"
        >
          Regulament
        </Link>
        <Link
          to={`/facilitati/${facility.id}/mentenanta`}
          className="button button-secondary"
        >
          Mentenanță
        </Link>
        {onDelete && (
          <button
            type="button"
            className="button button-danger"
            onClick={() => onDelete(facility)}
            disabled={disabled}
          >
            Șterge
          </button>
        )}
      </div>
    </article>
  );
}
