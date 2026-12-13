// Regulile și textele pentru programarea mentenanței. Momentele se compară ca
// text „AAAA-LL-ZZTHH:MM”, în ora României, exact cum le cere API-ul.

import {formatDayMonth, formatTime, fromIsoDate, weekdayName} from './week.js';

// Lungimea maximă a motivului, aceeași ca în backend (KAN-69).
export const MAX_REASON_LENGTH = 255;

/** Formularul gol. */
export const EMPTY_MAINTENANCE = {
  startDate: '',
  startTime: '',
  endDate: '',
  endTime: '',
  reason: '',
};

/**
 * Momentul dat, în ora României, de exemplu „2026-12-07T14:05”. Serverul
 * lucrează în ora României, oricare ar fi fusul orar al browserului.
 * @param {Date} date
 * @return {string}
 */
function toRomaniaMinute(date) {
  return date
    .toLocaleString('sv-SE', {timeZone: 'Europe/Bucharest'})
    .slice(0, 16)
    .replace(' ', 'T');
}

/**
 * Datele din formular, în formatul cerut de API.
 * @param {Object} values
 * @return {{data_start: string, data_sfarsit: string, motiv: string}}
 */
export function toMaintenanceData(values) {
  return {
    data_start: `${values.startDate}T${values.startTime}`,
    data_sfarsit: `${values.endDate}T${values.endTime}`,
    motiv: values.reason.trim(),
  };
}

/**
 * Perioada unui interval din calendar, pentru câmpurile formularului.
 * @param {Object} slot
 * @return {Object}
 */
export function slotPeriod(slot) {
  return {
    startDate: slot.data,
    startTime: slot.ora_start.slice(0, 5),
    endDate: slot.data,
    endTime: slot.ora_sfarsit.slice(0, 5),
  };
}

/**
 * Mesajele de eroare, pe câmpuri; un obiect gol dacă datele sunt valide.
 * Serverul verifică aceleași reguli.
 * @param {Object} values
 * @param {Date} now
 * @return {Object<string, string>}
 */
export function validateMaintenance(values, now) {
  const errors = {};
  if (!values.startDate) {
    errors.startDate = 'Alege data de început.';
  }
  if (!values.startTime) {
    errors.startTime = 'Alege ora de început.';
  }
  if (!values.endDate) {
    errors.endDate = 'Alege data de sfârșit.';
  }
  if (!values.endTime) {
    errors.endTime = 'Alege ora de sfârșit.';
  }

  const {
    data_start: start,
    data_sfarsit: end,
    motiv,
  } = toMaintenanceData(values);
  const hasStart = values.startDate && values.startTime;
  const hasEnd = values.endDate && values.endTime;
  if (hasStart && start <= toRomaniaMinute(now)) {
    errors.startDate = 'Mentenanța trebuie să înceapă în viitor.';
  }
  if (hasStart && hasEnd && end <= start) {
    errors.endDate = 'Sfârșitul trebuie să fie după început.';
  }

  if (!motiv) {
    errors.reason = 'Scrie motivul mentenanței.';
  } else if (motiv.length > MAX_REASON_LENGTH) {
    errors.reason =
      `Motivul poate avea cel mult ${MAX_REASON_LENGTH} de caractere ` +
      `(acum are ${motiv.length}).`;
  }
  return errors;
}

/**
 * Câte dintre sloturile rezervate se suprapun, chiar și parțial, cu perioada
 * mentenanței (aceeași regulă ca în backend).
 * @param {Array<Object>} slots
 * @param {{data_start: string, data_sfarsit: string}} data
 * @return {number}
 */
export function countAffectedBookings(slots, data) {
  return slots.filter(
    (slot) =>
      slot.stare === 'rezervat' &&
      `${slot.data}T${slot.ora_start.slice(0, 5)}` < data.data_sfarsit &&
      `${slot.data}T${slot.ora_sfarsit.slice(0, 5)}` > data.data_start,
  ).length;
}

/**
 * Numărul de rezervări, de la 2 în sus: „2 rezervări”, „20 de rezervări”.
 * @param {number} count
 * @return {string}
 */
function pluralBookings(count) {
  const lastTwo = count % 100;
  const needsDe = lastTwo === 0 || lastTwo >= 20;
  return needsDe ? `${count} de rezervări` : `${count} rezervări`;
}

/**
 * Avertismentul de la confirmare.
 * @param {?number} count Câte rezervări se anulează; null dacă numărul nu a
 *     putut fi aflat (de exemplu, o perioadă mai lungă de 31 de zile).
 * @return {string}
 */
export function affectedBookingsWarning(count) {
  if (count === null) {
    return 'Toate rezervările din perioadă vor fi anulate';
  }
  if (count === 0) {
    return 'Nicio rezervare nu va fi anulată';
  }
  return count === 1
    ? 'O rezervare va fi anulată'
    : `${pluralBookings(count)} vor fi anulate`;
}

/**
 * Mesajul de după salvare, cu numărul primit de la server.
 * @param {number} count
 * @return {string}
 */
export function savedMessage(count) {
  if (count === 0) {
    return 'Intervalul a fost blocat. Nicio rezervare nu a fost anulată.';
  }
  return count === 1
    ? 'Intervalul a fost blocat. O rezervare a fost anulată, iar clientul a fost notificat.'
    : `Intervalul a fost blocat. ${pluralBookings(count)} au fost anulate, iar clienții au fost notificați.`;
}

/**
 * Perioada unei blocări, de exemplu „Miercuri, 2 decembrie, 10:00 – 12:00”
 * sau, pe mai multe zile, „2 decembrie, 10:00 – 4 decembrie, 12:00”.
 * @param {{data_start: string, data_sfarsit: string}} maintenance
 * @return {string}
 */
export function formatMaintenancePeriod(maintenance) {
  const [startDay, startTime] = maintenance.data_start.split('T');
  const [endDay, endTime] = maintenance.data_sfarsit.split('T');
  const start = fromIsoDate(startDay);
  const from = formatTime(startTime.slice(0, 5));
  const to = formatTime(endTime.slice(0, 5));
  if (startDay === endDay) {
    return `${weekdayName(start)}, ${formatDayMonth(start)}, ${from} – ${to}`;
  }
  const end = fromIsoDate(endDay);
  return `${formatDayMonth(start)}, ${from} – ${formatDayMonth(end)}, ${to}`;
}

/**
 * Mesajul de după deblocare.
 * @param {number} count Câte intervale au redevenit libere.
 * @return {string}
 */
export function unblockedMessage(count) {
  if (count === 0) {
    return 'Blocarea a fost anulată. Niciun interval viitor nu a fost deblocat.';
  }
  const intervals =
    count === 1
      ? 'Un interval a redevenit liber'
      : `${count % 100 === 0 || count % 100 >= 20 ? `${count} de` : count} ` +
        'intervale au redevenit libere';
  return `Blocarea a fost anulată. ${intervals}.`;
}
