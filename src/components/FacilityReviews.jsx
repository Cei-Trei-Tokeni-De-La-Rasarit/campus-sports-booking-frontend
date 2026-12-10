import {useEffect, useState} from 'react';

import {listFacilityFeedback} from '../api/feedbackApi.js';
import {formatDayMonth} from '../utils/week.js';

/**
 * Nota afișată cu o zecimală, în format românesc („4,3”).
 * @param {number} value
 * @return {string}
 */
export function formatRating(value) {
  return value.toLocaleString('ro-RO', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/**
 * O recenzie: nota, data, comentariul și răspunsul managerului, dacă există.
 * @param {Object} props
 * @param {Object} props.review
 * @param {React.ReactNode=} props.children Conținut în plus (de exemplu,
 *     formularul de răspuns al managerului).
 */
export function ReviewItem({review, children}) {
  return (
    <li className="review">
      <div className="review-header">
        <span
          className="review-rating"
          aria-label={`Nota ${review.nota} din 5`}
        >
          {'★'.repeat(review.nota)}
          {'☆'.repeat(5 - review.nota)}
        </span>
        <span className="review-date">
          {formatDayMonth(new Date(review.data))}
        </span>
      </div>
      {review.comentariu && <p className="review-text">{review.comentariu}</p>}
      {review.raspuns_manager && (
        <p className="review-reply">
          <strong>Răspunsul managerului:</strong> {review.raspuns_manager}
        </p>
      )}
      {children}
    </li>
  );
}

/**
 * Secțiunea „Recenzii” a unei săli: nota medie și lista recenziilor.
 * @param {Object} props
 * @param {string} props.facilityId
 */
export function FacilityReviews({facilityId}) {
  const [result, setResult] = useState({id: null});

  useEffect(() => {
    let isCurrent = true;
    listFacilityFeedback(facilityId)
      .then((data) => isCurrent && setResult({id: facilityId, data}))
      .catch(
        (error) =>
          isCurrent && setResult({id: facilityId, error: error.message}),
      );
    return () => {
      isCurrent = false;
    };
  }, [facilityId]);

  let content;
  if (result.id !== facilityId) {
    content = <p className="empty-state">Se încarcă recenziile…</p>;
  } else if (result.error) {
    content = (
      <p className="alert alert-error" role="alert">
        {result.error}
      </p>
    );
  } else if (result.data.recenzii.length === 0) {
    content = <p className="empty-state">Sala nu are încă recenzii.</p>;
  } else {
    content = (
      <>
        <p className="review-average">
          Nota medie: <strong>{formatRating(result.data.nota_medie)}</strong> /
          5 ({result.data.recenzii.length}{' '}
          {result.data.recenzii.length === 1 ? 'recenzie' : 'recenzii'})
        </p>
        <ul className="review-list">
          {result.data.recenzii.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </ul>
      </>
    );
  }

  return (
    <section className="facility-reviews" aria-label="Recenzii">
      <h2>Recenzii</h2>
      {content}
    </section>
  );
}
