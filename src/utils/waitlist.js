// Calculele pentru lista de așteptare (KAN-139).

/**
 * Dacă intervalul i-a fost oferit utilizatorului: serverul trimite
 * `oferta_expira_la` doar după ce intervalul s-a eliberat.
 * @param {Object} entry Înscrierea primită de la API.
 * @return {boolean}
 */
export function hasOffer(entry) {
  return entry.oferta_expira_la !== null;
}

/**
 * Câte minute întregi mai are utilizatorul să preia intervalul oferit,
 * rotunjit în sus (29 min și 10 s înseamnă „30 de minute”), 0 după expirare.
 * @param {Object} entry Înscrierea primită de la API.
 * @param {Date} now
 * @return {number}
 */
export function offerMinutesLeft(entry, now) {
  const left = new Date(entry.oferta_expira_la).getTime() - now.getTime();
  return left > 0 ? Math.ceil(left / 60_000) : 0;
}
