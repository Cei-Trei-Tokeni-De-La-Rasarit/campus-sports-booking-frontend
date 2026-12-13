import {useEffect, useState} from 'react';

import {getCurrentUser} from '../api/authApi.js';
import {
  listAppFeedback,
  listFacilityFeedback,
  replyToFeedback,
} from '../api/feedbackApi.js';
import {listAllFacilities} from '../api/facilityApi.js';
import {formatRating, ReviewItem} from '../components/FacilityReviews.jsx';
import {ReplyForm} from '../components/ReplyForm.jsx';

/**
 * Încarcă sălile utilizatorului și recenziile lor. Managerul vede doar
 * sălile alocate lui; administratorul le vede pe toate. Sălile alocate se
 * recitesc de la server, ca o alocare făcută între timp să apară imediat.
 * Administratorul primește și părerile despre aplicație (KAN-148).
 * @return {Promise<{items: Array<{facility: Object, feedback: Object}>,
 *     appFeedback: ?Object}>}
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
  const [feedback, appFeedback] = await Promise.all([
    Promise.all(
      facilities.map((facility) => listFacilityFeedback(facility.id)),
    ),
    user.rol === 'administrator' ? listAppFeedback() : null,
  ]);
  return {
    items: facilities.map((facility, index) => ({
      facility,
      feedback: feedback[index],
    })),
    appFeedback,
  };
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

/**
 * Secțiunea „Despre aplicație”: părerile anonime și nota medie (KAN-148).
 * @param {Object} props
 * @param {{nota_medie: ?number, pareri: Array<Object>}} props.appFeedback
 */
function AppFeedbackSection({appFeedback}) {
  const opinions = appFeedback.pareri;
  return (
    <section className="my-bookings-section" aria-label="Despre aplicație">
      <h2>Despre aplicație</h2>
      {opinions.length === 0 ? (
        <p className="empty-state">Nu există încă păreri despre aplicație.</p>
      ) : (
        <>
          <p className="review-average">
            Nota medie: <strong>{formatRating(appFeedback.nota_medie)}</strong>{' '}
            / 5 ({opinions.length} {opinions.length === 1 ? 'părere' : 'păreri'}
            )
          </p>
          <ul className="review-list">
            {opinions.map((opinion) => (
              <ReviewItem key={opinion.id} review={opinion} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Pagina „Feedback primit”: recenziile sălilor managerului (KAN-67). */
export function FeedbackReceivedPage() {
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let isCurrent = true;
    loadFeedback()
      .then((data) => isCurrent && setResult(data))
      .catch((error) => isCurrent && setResult({error: error.message}));
    return () => {
      isCurrent = false;
    };
  }, []);

  // Recenzia salvată înlocuiește versiunea veche din listă.
  function handleReplied(saved) {
    setMessage('Răspunsul a fost salvat și apare pe pagina sălii.');
    setResult((current) => ({
      ...current,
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
  } else if (result.items.length === 0 && !result.appFeedback) {
    content = <p className="empty-state">Nu ai încă săli alocate.</p>;
  } else {
    const reviewed = result.items.filter(
      ({feedback}) => feedback.recenzii.length > 0,
    );
    const unreviewed = result.items.filter(
      ({feedback}) => feedback.recenzii.length === 0,
    );
    const facilitySections = reviewed.map(({facility, feedback}) => (
      <section
        key={facility.id}
        className="my-bookings-section"
        aria-label={facility.nume}
      >
        <h2>{facility.nume}</h2>
        <p className="review-average">
          Nota medie: <strong>{formatRating(feedback.nota_medie)}</strong> / 5 (
          {feedback.recenzii.length}{' '}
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
      </section>
    ));
    content = (
      <>
        {result.appFeedback && (
          <AppFeedbackSection appFeedback={result.appFeedback} />
        )}
        {facilitySections}
        {unreviewed.length > 0 && (
          <section className="card unreviewed-card">
            <h2>Fără recenzii încă</h2>
            <p>Recenziile apar aici după ce studenții folosesc sala.</p>
            <ul className="unreviewed-list">
              {unreviewed.map(({facility}) => (
                <li key={facility.id}>{facility.nume}</li>
              ))}
            </ul>
          </section>
        )}
      </>
    );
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
