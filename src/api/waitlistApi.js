// Cererile către backend pentru lista de așteptare (/lista-asteptare).
import {announceNotificationsChanged} from './notificationApi.js';
import {request} from './request.js';

/**
 * Întoarce înscrierile utilizatorului autentificat la intervale neîncepute,
 * în ordinea intervalelor. Fiecare are `pozitie` (locul la rând) și
 * `oferta_expira_la`: null cât așteaptă, sau momentul până la care poate
 * prelua intervalul eliberat.
 * @param {{quiet?: boolean}} [options] `quiet`: un 401 sau 403 nu duce la
 *     autentificare (pentru recitirea din fundal).
 * @return {Promise<Array<Object>>}
 */
export async function listMyWaitlist({quiet = false} = {}) {
  return request('/lista-asteptare', {skipAuthHandlers: quiet});
}

/**
 * Înscrie utilizatorul autentificat pe lista unui interval ocupat și întoarce
 * înscrierea, cu locul la rând. Serverul răspunde 409 dacă intervalul e
 * liber, a început, e al lui sau e deja pe listă.
 * @param {number} slotId
 * @return {Promise<Object>}
 */
export async function joinWaitlist(slotId) {
  return request('/lista-asteptare', {
    method: 'POST',
    body: JSON.stringify({slot_id: slotId}),
  });
}

/**
 * Scoate utilizatorul autentificat de pe o listă de așteptare. Serverul
 * răspunde 404 dacă înscrierea nu mai există.
 * @param {number} entryId
 * @return {Promise<null>}
 */
export async function leaveWaitlist(entryId) {
  return request(`/lista-asteptare/${entryId}`, {method: 'DELETE'});
}

/**
 * Preia intervalul eliberat care i-a fost oferit utilizatorului și întoarce
 * rezervarea nouă. Ca la o rezervare obișnuită, regulamentul sălii trebuie
 * acceptat (altfel serverul răspunde 400). Serverul răspunde 409 dacă oferta
 * a expirat, intervalul nu i-a fost oferit sau rezervarea încalcă o regulă
 * (maximum 3 active).
 * @param {number} entryId
 * @param {boolean} rulesAccepted Dacă regulamentul sălii a fost acceptat.
 * @return {Promise<Object>}
 */
export async function confirmWaitlistOffer(entryId, rulesAccepted) {
  const booking = await request(`/lista-asteptare/${entryId}/confirmare`, {
    method: 'POST',
    body: JSON.stringify({regulament_acceptat: rulesAccepted}),
  });
  announceNotificationsChanged();
  return booking;
}
