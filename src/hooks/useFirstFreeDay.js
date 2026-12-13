// Ziua cu primul interval liber al unei săli, ca să se deschidă calendarul
// direct pe ea (KAN-156).
import {useEffect, useState} from 'react';

import {listSlots} from '../api/facilityApi.js';
import {addDays, fromIsoDate, hasStarted, toIsoDate} from '../utils/week.js';

// Câte zile de la azi se caută primul interval liber.
const SEARCH_DAYS = 14;

/**
 * Caută prima zi, de azi înainte, în care sala are un interval liber care nu
 * a început. Dacă cererea eșuează sau nu există un astfel de interval,
 * rezultatul e null și calendarul rămâne pe ziua de azi.
 * @param {?string} facilityId Id-ul sălii; null = nu se trimite nicio cerere.
 * @return {?Date} Ziua găsită, la ora 00:00, sau null.
 */
export function useFirstFreeDay(facilityId) {
  const [result, setResult] = useState({facilityId: null, day: null});

  useEffect(() => {
    if (!facilityId) {
      return undefined;
    }
    let isCurrent = true;
    const now = new Date();
    const from = toIsoDate(now);
    const to = toIsoDate(addDays(now, SEARCH_DAYS - 1));
    listSlots(facilityId, from, to)
      .then((slots) => {
        const free = slots
          .filter((slot) => slot.stare === 'liber' && !hasStarted(slot, now))
          .map((slot) => slot.data)
          .sort();
        const day = free.length > 0 ? fromIsoDate(free[0]) : null;
        if (isCurrent) {
          setResult({facilityId, day});
        }
      })
      .catch(() => isCurrent && setResult({facilityId, day: null}));
    return () => {
      isCurrent = false;
    };
  }, [facilityId]);

  return result.facilityId === facilityId ? result.day : null;
}
