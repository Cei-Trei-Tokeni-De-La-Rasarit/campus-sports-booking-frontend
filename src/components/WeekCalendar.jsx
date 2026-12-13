import {Link} from 'react-router';

import {
  formatDayMonth,
  formatSpokenDate,
  formatTime,
  hasStarted,
  toIsoDate,
  weekdayName,
} from '../utils/week.js';

/**
 * Celula unui interval care se alege cu un click.
 * @param {Object} props
 * @param {Object} props.slot
 * @param {boolean} props.isSelected
 * @param {function(Object): void} props.onSelect
 */
function SelectableCell({slot, isSelected, onSelect}) {
  const isBusy = slot.stare === 'rezervat';
  const color = isBusy ? 'calendar-cell-busy' : 'calendar-cell-free';
  const text = isBusy ? 'Ocupat' : 'Liber';
  return (
    <td className={isSelected ? `${color} calendar-cell-selected` : color}>
      <button
        type="button"
        className="calendar-cell-link calendar-cell-button"
        aria-label={`Alege intervalul ${isBusy ? 'ocupat ' : ''}${formatTime(slot.ora_start)} – ${formatTime(slot.ora_sfarsit)} din ${formatSpokenDate(slot.data)}`}
        aria-pressed={isSelected}
        onClick={() => onSelect(slot)}
      >
        {isSelected ? 'Ales' : text}
      </button>
    </td>
  );
}

/**
 * Celula unui slot: culoarea și textul după stare.
 * @param {Object} props
 * @param {?Object} props.slot Slotul sau null dacă nu există interval aici.
 * @param {{data: string, ora_start: string}} props.cell Ziua și ora de
 *     început a celulei, pentru celulele fără interval.
 * @param {Date} props.now
 * @param {?function(Object): void} props.onSelect La reprogramare și la
 *     mentenanță: primește slotul ales; fără ea, un slot liber duce la
 *     rezervare.
 * @param {boolean} props.canSelectBusy Dacă se aleg și sloturile ocupate.
 * @param {?number} props.selectedSlotId Slotul ales.
 * @param {?number} props.currentSlotId Slotul rezervării care se mută.
 */
function SlotCell({
  slot,
  cell,
  now,
  onSelect,
  canSelectBusy,
  selectedSlotId,
  currentSlotId,
}) {
  if (!slot) {
    // O celulă goală din trecut apare tot „Încheiat”, ca zilele trecute să
    // nu arate ca locuri albe (KAN-156).
    return hasStarted(cell, now) ? (
      <td className="calendar-cell-past">Încheiat</td>
    ) : (
      <td />
    );
  }
  if (slot.id === currentSlotId) {
    return <td className="calendar-cell-current">Rezervarea ta</td>;
  }
  const isSelected = slot.id === selectedSlotId;
  if (slot.stare === 'rezervat') {
    // La mentenanță se poate bloca și un interval ocupat, dacă nu a început.
    if (onSelect && canSelectBusy && !hasStarted(slot, now)) {
      return (
        <SelectableCell
          slot={slot}
          isSelected={isSelected}
          onSelect={onSelect}
        />
      );
    }
    // În calendarul obișnuit, un interval ocupat care nu a început duce la
    // pagina listei de așteptare (KAN-139).
    if (!onSelect && !hasStarted(slot, now)) {
      const page = `/facilitati/${slot.facilitate_id}/lista-asteptare`;
      const hours = `${formatTime(slot.ora_start)} – ${formatTime(slot.ora_sfarsit)}`;
      return (
        <td className="calendar-cell-busy">
          <Link
            to={`${page}/${slot.id}?data=${slot.data}`}
            className="calendar-cell-link"
            aria-label={`Intră pe lista de așteptare pentru ${hours} din ${formatSpokenDate(slot.data)}`}
          >
            Ocupat
            <span className="calendar-cell-note">intră pe listă</span>
          </Link>
        </td>
      );
    }
    return <td className="calendar-cell-busy">Ocupat</td>;
  }
  if (slot.stare === 'blocat') {
    return (
      <td className="calendar-cell-blocked">
        Blocat
        <span className="calendar-cell-note">(mentenanță)</span>
      </td>
    );
  }
  // Un slot liber care a început deja nu se mai poate rezerva.
  if (hasStarted(slot, now)) {
    return <td className="calendar-cell-past">Încheiat</td>;
  }
  // La reprogramare sau la mentenanță, intervalul se alege; acțiunea se
  // confirmă separat.
  if (onSelect) {
    return (
      <SelectableCell slot={slot} isSelected={isSelected} onSelect={onSelect} />
    );
  }
  // Un interval liber duce la pagina de confirmare a rezervării.
  return (
    <td className="calendar-cell-free">
      <Link
        to={`/facilitati/${slot.facilitate_id}/rezervare/${slot.id}?data=${slot.data}`}
        className="calendar-cell-link"
        aria-label={`Rezervă intervalul ${formatTime(slot.ora_start)} – ${formatTime(slot.ora_sfarsit)} din ${formatSpokenDate(slot.data)}`}
      >
        Liber
      </Link>
    </td>
  );
}

/**
 * Tabelul unei săptămâni: zilele pe coloane, intervalele orare pe rânduri.
 * @param {Object} props
 * @param {Array<Date>} props.days Zilele afișate, în ordine.
 * @param {Array<Object>} props.slots Sloturile din API pentru aceste zile.
 * @param {Date} props.now Momentul de acum, pentru sloturile începute.
 * @param {?function(Object): void=} props.onSelect La reprogramare și la
 *     mentenanță: intervalele libere devin butoane care aleg slotul.
 * @param {boolean=} props.canSelectBusy Doar la mentenanță: și intervalele
 *     ocupate devin butoane.
 * @param {?number=} props.selectedSlotId Slotul ales.
 * @param {?number=} props.currentSlotId Slotul rezervării care se mută,
 *     marcat „Rezervarea ta”.
 */
export function WeekCalendar({
  days,
  slots,
  now,
  onSelect = null,
  canSelectBusy = false,
  selectedSlotId = null,
  currentSlotId = null,
}) {
  // Câte un rând pentru fiecare interval orar care apare în săptămână.
  const intervals = [
    ...new Map(
      slots.map((slot) => [`${slot.ora_start}-${slot.ora_sfarsit}`, slot]),
    ).values(),
  ].sort(
    (first, second) =>
      first.ora_start.localeCompare(second.ora_start) ||
      first.ora_sfarsit.localeCompare(second.ora_sfarsit),
  );
  const slotByCell = new Map(
    slots.map((slot) => [
      `${slot.data}|${slot.ora_start}|${slot.ora_sfarsit}`,
      slot,
    ]),
  );

  return (
    <div className="calendar-table-wrapper">
      <table className="calendar-table">
        <colgroup>
          <col className="calendar-time-column" />
          {days.map((day) => (
            <col key={toIsoDate(day)} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Interval</span>
            </th>
            {days.map((day) => (
              <th key={toIsoDate(day)} scope="col">
                {weekdayName(day)}
                <span className="calendar-day-date">{formatDayMonth(day)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {intervals.map((interval) => (
            <tr key={`${interval.ora_start}-${interval.ora_sfarsit}`}>
              <th scope="row">
                {formatTime(interval.ora_start)} –{' '}
                {formatTime(interval.ora_sfarsit)}
              </th>
              {days.map((day) => (
                <SlotCell
                  key={toIsoDate(day)}
                  slot={
                    slotByCell.get(
                      `${toIsoDate(day)}|${interval.ora_start}|${interval.ora_sfarsit}`,
                    ) ?? null
                  }
                  cell={{data: toIsoDate(day), ora_start: interval.ora_start}}
                  now={now}
                  onSelect={onSelect}
                  canSelectBusy={canSelectBusy}
                  selectedSlotId={selectedSlotId}
                  currentSlotId={currentSlotId}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
