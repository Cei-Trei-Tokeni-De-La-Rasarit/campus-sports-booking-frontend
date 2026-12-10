// Cererile către backend pentru feedback (recenziile facilităților).
import {request} from './request.js';

/**
 * Trimite recenzia pentru o sală și o întoarce. Fiecare utilizator are o
 * singură recenzie per sală: dacă are deja una, serverul o înlocuiește.
 * Serverul răspunde 400 dacă utilizatorul nu are nicio rezervare finalizată
 * la acea sală.
 * @param {{facilitate_id: number, nota: number, comentariu: (string|undefined)}}
 *     feedback
 * @return {Promise<Object>}
 */
export async function createFeedback(feedback) {
  return request('/feedback', {
    method: 'POST',
    body: JSON.stringify(feedback),
  });
}

/**
 * Întoarce recenziile unei săli, cele mai noi primele, și nota medie:
 * {nota_medie: ?number, recenzii: Array<Object>}.
 * @param {(number|string)} facilityId
 * @return {Promise<Object>}
 */
export async function listFacilityFeedback(facilityId) {
  return request(`/facilitati/${encodeURIComponent(facilityId)}/feedback`);
}

/**
 * Salvează răspunsul public al managerului la o recenzie și întoarce recenzia.
 * Serverul răspunde 403 dacă managerul nu are sala alocată.
 * @param {number} feedbackId
 * @param {string} reply
 * @return {Promise<Object>}
 */
export async function replyToFeedback(feedbackId, reply) {
  return request(`/feedback/${encodeURIComponent(feedbackId)}/raspuns`, {
    method: 'PUT',
    body: JSON.stringify({raspuns_manager: reply}),
  });
}

/**
 * Întoarce recenziile utilizatorului autentificat, câte una per sală.
 * @return {Promise<Array<Object>>}
 */
export async function listMyFeedback() {
  return request('/feedback/mele');
}
