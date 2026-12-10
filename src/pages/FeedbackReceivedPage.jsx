import {useEffect, useState} from 'react';

import {getCurrentUser} from '../api/authApi.js';
import {listFacilityFeedback, replyToFeedback} from '../api/feedbackApi.js';
import {listAllFacilities} from '../api/facilityApi.js';
import {formatRating, ReviewItem} from '../components/FacilityReviews.jsx';
import {ReplyForm} from '../components/ReplyForm.jsx';

/**
 * Încarcă sălile utilizatorului și recenziile lor. Managerul vede doar
 * sălile alocate lui; administratorul le vede pe toate. Sălile alocate se
 * recitesc de la server, ca o alocare făcută între timp să apară imediat.
 * @return {Promise<Array<{facility: Object, feedback: Object}>>}
 */
async function loadFeedback() {
  const [user, allFacilities] = await Promise.all([
    getCurrentUser(),
    listAllFacilities(),
  ]);
  let facilities = allFacilities;
  if (user.rol === 'manager') {
    const assigned = new Set(user.facilitati_alocate);
    facilities = facilities.filter((facility) => assigned.has(facility.id));
  }
  const feedback = await Promise.all(
    facilities.map((facility) => listFacilityFeedback(facility.id)),
  );
  return facilities.map((facility, index) => ({
    facility,
    feedback: feedback[index],
  }));
}

/**
 * O recenzie cu butonul „Răspunde” (sau „Modifică răspunsul”).
 * @param {Object} props
 * @param {Object} props.review
 * @param {function(Object): void} props.onReplied Primește recenzia salvată.
 */
function ReviewWithReply({review, onReplied}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(text) {
    setIsSaving(true);
    setError(null);
    try {
      onReplied(await replyToFeedback(review.id, text));
      setIsOpen(false);
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <ReviewItem review={review}>
      {isOpen ? (
        <ReplyForm
          reviewId={review.id}
          initialText={review.raspuns_manager ?? ''}
          isSaving={isSaving}
          onSubmit={handleSubmit}
          onCancel={() => setIsOpen(false)}
        />
      ) : (
        <div className="my-booking-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setIsOpen(true)}
          >
            {review.raspuns_manager ? 'Modifică răspunsul' : 'Răspunde'}
          </button>
        </div>
      )}
      {error && (
        <p className="my-booking-error" role="alert">
          {error}
        </p>
      )}
    </ReviewItem>
  );
}

/** Pagina „Feedback primit”: recenziile sălilor managerului (KAN-67). */
export function FeedbackReceivedPage() {
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let isCurrent = true;
    loadFeedback()
      .then((items) => isCurrent && setResult({items}))
      .catch((error) => isCurrent && setResult({error: error.message}));
    return () => {
      isCurrent = false;
    };
  }, []);

  // Recenzia salvată înlocuiește versiunea veche din listă.
  function handleReplied(saved) {
    setMessage('Răspunsul a fost salvat și apare pe pagina sălii.');
    setResult((current) => ({
      items: current.items.map((item) => ({
        ...item,
        feedback: {
          ...item.feedback,
          recenzii: item.feedback.recenzii.map((review) =>
            review.id === saved.id ? saved : review,
          ),
        },
      })),
    }));
  }

  let content;
  if (!result) {
    content = <p className="empty-state">Se încarcă recenziile…</p>;
  } else if (result.error) {
    content = (
      <p className="alert alert-error" role="alert">
        {result.error}
      </p>
    );
  } else if (result.items.length === 0) {
    content = <p className="empty-state">Nu ai încă săli alocate.</p>;
  } else {
    content = result.items.map(({facility, feedback}) => (
      <section
        key={facility.id}
        className="my-bookings-section"
        aria-label={facility.nume}
      >
        <h2>{facility.nume}</h2>
        {feedback.recenzii.length === 0 ? (
          <p className="empty-state">Sala nu are încă recenzii.</p>
        ) : (
          <>
            <p className="review-average">
              Nota medie: <strong>{formatRating(feedback.nota_medie)}</strong> /
              5 ({feedback.recenzii.length}{' '}
              {feedback.recenzii.length === 1 ? 'recenzie' : 'recenzii'})
            </p>
            <ul className="review-list">
              {feedback.recenzii.map((review) => (
                <ReviewWithReply
                  key={review.id}
                  review={review}
                  onReplied={handleReplied}
                />
              ))}
            </ul>
          </>
        )}
      </section>
    ));
  }

  return (
    <main className="my-bookings-page">
      <h1>Feedback primit</h1>
      {message && (
        <p className="alert alert-success" role="status">
          {message}
        </p>
      )}
      {content}
    </main>
  );
}
