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

/**
 * Trimite părerea despre aplicație și o întoarce (KAN-148). Fiecare
 * utilizator are o singură părere: dacă are deja una, serverul o înlocuiește.
 * @param {{nota: number, comentariu: (string|undefined)}} opinion
 * @return {Promise<Object>}
 */
export async function sendAppFeedback(opinion) {
  return request('/feedback/aplicatie', {
    method: 'POST',
    body: JSON.stringify(opinion),
  });
}

/**
 * Întoarce părerea utilizatorului despre aplicație sau null dacă nu a
 * trimis încă una (serverul răspunde 404).
 * @return {Promise<?Object>}
 */
export async function getMyAppFeedback() {
  try {
    return await request('/feedback/aplicatie/mea');
  } catch (error) {
    if (error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Întoarce părerile despre aplicație, fără autor, și nota medie:
 * {nota_medie: ?number, pareri: Array<Object>}. Doar pentru administrator.
 * @return {Promise<Object>}
 */
export async function listAppFeedback() {
  return request('/feedback/aplicatie');
}
