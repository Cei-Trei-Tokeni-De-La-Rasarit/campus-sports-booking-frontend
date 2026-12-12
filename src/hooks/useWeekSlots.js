// Sloturile unei săli pe săptămâni, comune calendarului și reprogramării.
import {useEffect, useState} from 'react';

import {listSlots} from '../api/facilityApi.js';
import {addDays, startOfWeek, toIsoDate} from '../utils/week.js';

// Zilele lucrătoare se văd mereu; sâmbăta și duminica doar dacă au sloturi.
const WORK_DAYS = 5;
const WEEK_DAYS = 7;

/**
 * Încarcă sloturile unei săli pentru săptămâna afișată și permite trecerea
 * la săptămâna anterioară sau următoare.
 * @param {?string} facilityId Id-ul sălii; null = nu se trimite nicio cerere.
 * @param {Date=} firstDay O zi din prima săptămână afișată (implicit azi).
 * @param {number=} refreshMs Dacă e mai mare ca 0, sloturile se cer din nou
 *     la acest interval (în milisecunde) și când utilizatorul revine pe tab;
 *     cât timp tab-ul e ascuns, nu se trimit cereri.
 * @return {{days: Array<Date>, slots: Array<Object>, isLoading: boolean,
 *     error: ?string, refreshError: ?string, updatedAt: ?Date,
 *     previousWeek: function(): void, nextWeek: function(): void,
 *     showWeekOf: function(Date): void, reload: function(): void}}
 */
export function useWeekSlots(facilityId, firstDay = new Date(), refreshMs = 0) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(firstDay));
  // Crește la fiecare reîncărcare cerută, ca să se trimită din nou cererea.
  const [version, setVersion] = useState(0);
  // Sloturile ultimei cereri, împreună cu cererea pentru care au venit.
  const [result, setResult] = useState({query: null});

  const from = toIsoDate(weekStart);
  const to = toIsoDate(addDays(weekStart, WEEK_DAYS - 1));
  const query = `${facilityId}|${from}|${to}|${version}`;

  useEffect(() => {
    if (!facilityId) {
      return undefined;
    }
    let isCurrent = true;
    const [id, firstDate, lastDate] = query.split('|');
    listSlots(id, firstDate, lastDate)
      .then(
        (slots) =>
          isCurrent && setResult({query, slots, updatedAt: new Date()}),
      )
      .catch(
        (loadError) =>
          isCurrent && setResult({query, error: loadError.message}),
      );
    return () => {
      isCurrent = false;
    };
  }, [query, facilityId]);

  // Reîmprospătarea automată (KAN-146): datele afișate rămân pe ecran până
  // sosesc cele noi, deci tabelul nu dispare și nu apare „Se încarcă…”.
  useEffect(() => {
    if (!facilityId || !(refreshMs > 0)) {
      return undefined;
    }
    let isCurrent = true;
    // Doar răspunsul ultimei cereri trimise schimbă ce se vede, ca un
    // răspuns întârziat să nu aducă înapoi date mai vechi.
    let lastRequest = 0;
    const [id, firstDate, lastDate] = query.split('|');
    const refresh = () => {
      if (document.hidden) {
        return;
      }
      lastRequest += 1;
      const request = lastRequest;
      const isLatest = () => isCurrent && request === lastRequest;
      listSlots(id, firstDate, lastDate)
        .then(
          (slots) =>
            isLatest() && setResult({query, slots, updatedAt: new Date()}),
        )
        .catch(
          (refreshError) =>
            isLatest() &&
            setResult((current) =>
              current.query === query
                ? {...current, refreshError: refreshError.message}
                : current,
            ),
        );
    };
    const timer = setInterval(refresh, refreshMs);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      isCurrent = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [query, facilityId, refreshMs]);

  const isLoading = result.query !== query;
  const slots = result.slots ?? [];
  const hasWeekend = slots.some(
    (slot) => slot.data > toIsoDate(addDays(weekStart, WORK_DAYS - 1)),
  );
  const days = Array.from(
    {length: hasWeekend ? WEEK_DAYS : WORK_DAYS},
    (_, i) => addDays(weekStart, i),
  );

  return {
    days,
    slots,
    isLoading,
    error: isLoading ? null : (result.error ?? null),
    refreshError: isLoading ? null : (result.refreshError ?? null),
    updatedAt: isLoading ? null : (result.updatedAt ?? null),
    previousWeek: () => setWeekStart(addDays(weekStart, -WEEK_DAYS)),
    nextWeek: () => setWeekStart(addDays(weekStart, WEEK_DAYS)),
    // Vederea pe zi (KAN-147): încarcă săptămâna în care cade ziua aleasă.
    showWeekOf: (day) => setWeekStart(startOfWeek(day)),
    reload: () => setVersion((current) => current + 1),
  };
}
