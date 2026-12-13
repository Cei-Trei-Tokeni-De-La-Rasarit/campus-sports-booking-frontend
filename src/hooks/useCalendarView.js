// Vederea „Săptămână / Zi” a calendarului, comună paginilor Calendar și
// Mentenanță (KAN-147).
import {useState} from 'react';

import {startOfWeek, toIsoDate} from '../utils/week.js';

// Pe ecranele mai înguste de atât, tabelul săptămânii nu încape, deci
// calendarul se deschide pe vederea pe zi.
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
export function today() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Starea vederii calendarului: săptămână sau zi, și ziua afișată.
 * @param {Array<Date>} days Zilele săptămânii încărcate.
 * @param {function(Date): void} showWeekOf Încarcă săptămâna unei zile.
 * @return {{isDayView: boolean, day: Date, dayIso: string,
 *     showDay: function(Date): void, showToday: function(): void,
 *     showWeekView: function(): void, showDayView: function(): void}}
 */
export function useCalendarView(days, showWeekOf) {
  const [view, setView] = useState(initialView);
  // Ziua afișată în vederea pe zi.
  const [day, setDay] = useState(today);

  /**
   * Afișează ziua dată în vederea pe zi; dacă e în altă săptămână, se
   * încarcă săptămâna ei.
   * @param {Date} newDay
   */
  function showDay(newDay) {
    setDay(newDay);
    showWeekOf(newDay);
  }

  /**
   * Trece pe vederea pe zi, cu o zi din săptămâna afișată: ziua aleasă
   * ultima dată, azi sau prima zi a săptămânii.
   */
  function showDayView() {
    const weekStart = toIsoDate(startOfWeek(days[0]));
    const isInWeek = (date) => toIsoDate(startOfWeek(date)) === weekStart;
    const current = today();
    if (!isInWeek(day)) {
      setDay(isInWeek(current) ? current : startOfWeek(days[0]));
    }
    setView(DAY_VIEW);
  }

  return {
    isDayView: view === DAY_VIEW,
    day,
    dayIso: toIsoDate(day),
    showDay,
    // „Azi” (KAN-156): ziua de azi, în vederea activă.
    showToday: () => showDay(today()),
    showWeekView: () => setView(WEEK_VIEW),
    showDayView,
  };
}
