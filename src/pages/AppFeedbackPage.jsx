import {useEffect, useState} from 'react';

import {getMyAppFeedback, sendAppFeedback} from '../api/feedbackApi.js';
import {FeedbackForm} from '../components/FeedbackForm.jsx';

/**
 * Pagina „Părerea ta despre aplicație” (KAN-148): nota de la 1 la 5 și un
 * comentariu. Dacă utilizatorul a mai trimis o părere, formularul pornește
 * cu ea, iar trimiterea o înlocuiește.
 */
export function AppFeedbackPage() {
  // opinion: null = nicio părere trimisă; undefined = încă se încarcă.
  const [result, setResult] = useState({opinion: undefined});
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [message, setMessage] = useState('');
  // Crește după fiecare salvare, ca formularul să pornească din nou cu
  // valorile salvate.
  const [formVersion, setFormVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    getMyAppFeedback()
      .then((opinion) => isCurrent && setResult({opinion}))
      .catch((error) => isCurrent && setResult({error: error.message}));
    return () => {
      isCurrent = false;
    };
  }, []);

  async function handleSubmit(opinion) {
    setIsSaving(true);
    setSubmitError(null);
    setMessage('');
    try {
      const saved = await sendAppFeedback(opinion);
      setMessage(
        result.opinion
          ? 'Părerea ta a fost actualizată. Mulțumim!'
          : 'Părerea ta a fost trimisă. Mulțumim!',
      );
      setResult({opinion: saved});
      setFormVersion((current) => current + 1);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  let content;
  if (result.error) {
    content = (
      <p className="alert alert-error" role="alert">
        {result.error}
      </p>
    );
  } else if (result.opinion === undefined) {
    content = <p className="empty-state">Se încarcă…</p>;
  } else {
    content = (
      <>
        {result.opinion && (
          <p className="field-hint">
            Ai trimis deja o părere; dacă o modifici, o înlocuiești.
          </p>
        )}
        <FeedbackForm
          key={formVersion}
          idPrefix="app-feedback"
          review={result.opinion}
          isSaving={isSaving}
          onSubmit={handleSubmit}
          placeholder="Ce îți place și ce ai schimba la aplicație?"
          submitLabel={result.opinion ? 'Salvează părerea' : 'Trimite părerea'}
        />
        {submitError && (
          <p className="alert alert-error" role="alert">
            {submitError}
          </p>
        )}
      </>
    );
  }

  return (
    <main className="my-bookings-page app-feedback-page">
      <h1>Părerea ta despre aplicație</h1>
      <p className="field-hint">
        Părerea ta e anonimă: administratorul vede doar nota, comentariul și
        data.
      </p>
      {message && (
        <p className="alert alert-success" role="status">
          {message}
        </p>
      )}
      {content}
    </main>
  );
}
