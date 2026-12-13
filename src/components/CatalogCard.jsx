import {Link} from 'react-router';

import {describeSchedule} from '../utils/schedule.js';
import {getSportStyle} from '../utils/sportStyle.js';

/**
 * Cardul unei săli din catalog: banda cu numele sportului, numele,
 * disponibilitatea de azi, detaliile, descrierea (dacă există), programul și
 * butonul spre calendar.
 * @param {Object} props
 * @param {Object} props.facility
 * @param {Object=} props.schedule Programul din API; lipsește cât timp se
 *     încarcă sau dacă nu a putut fi încărcat.
 * @param {boolean} props.isAvailableToday Dacă sala mai are azi un interval
 *     liber care nu a început.
 */
export function CatalogCard({facility, schedule, isAvailableToday}) {
  const sportStyle = getSportStyle(facility.sport);

  return (
    <article className="catalog-card">
      {/* API-ul nu are încă fotografii; banda e decorativă, sportul apare
          și în detalii. */}
      <div
        className="catalog-card-band"
        style={{backgroundColor: sportStyle.color, color: sportStyle.ink}}
        aria-hidden="true"
      >
        {facility.sport}
      </div>

      <div className="catalog-card-title">
        <h2>{facility.nume}</h2>
        <span
          className={`availability ${
            isAvailableToday ? 'availability-free' : 'availability-none'
          }`}
        >
          {isAvailableToday ? 'Liber azi' : 'Nimic liber azi'}
        </span>
      </div>

      <p className="catalog-card-details">
        {facility.sport} · {facility.locatie} · {facility.capacitate} locuri
      </p>
      {facility.descriere && (
        <p className="catalog-card-description">{facility.descriere}</p>
      )}
      {schedule && (
        <p className="catalog-card-details">
          Program: {describeSchedule(schedule)}
        </p>
      )}

      <Link
        to={`/facilitati/${facility.id}/calendar`}
        className="button button-primary catalog-card-button"
      >
        Vezi calendar
      </Link>
    </article>
  );
}
