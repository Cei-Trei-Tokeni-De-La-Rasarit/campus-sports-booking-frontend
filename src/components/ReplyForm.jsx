import {useState} from 'react';

import {useFocusFirstInvalid} from '../hooks/useFocusFirstInvalid.js';
import {MAX_COMMENT_LENGTH} from './FeedbackForm.jsx';

/**
 * Formularul de răspuns al managerului la o recenzie.
 * @param {Object} props
 * @param {number} props.reviewId Face id-urile câmpurilor unice în pagină.
 * @param {string} props.initialText Răspunsul de acum sau ''.
 * @param {boolean} props.isSaving
 * @param {function(string): void} props.onSubmit Primește textul, fără
 *     spațiile de la capete.
 * @param {function(): void} props.onCancel
 */
export function ReplyForm({
  reviewId,
  initialText,
  isSaving,
  onSubmit,
  onCancel,
}) {
  const [text, setText] = useState(initialText);
  const [error, setError] = useState('');
  const id = `reply-${reviewId}`;
  const [formRef, focusFirstInvalid] = useFocusFirstInvalid();

  function handleSubmit(event) {
    event.preventDefault();
    const length = text.trim().length;
    let newError = '';
    if (length === 0) {
      newError = 'Scrie răspunsul.';
    } else if (length > MAX_COMMENT_LENGTH) {
      newError =
        `Răspunsul poate avea cel mult ${MAX_COMMENT_LENGTH} de caractere ` +
        `(acum are ${length}).`;
    }
    setError(newError);
    focusFirstInvalid();
    if (!newError) {
      onSubmit(text.trim());
    }
  }

  return (
    <form
      ref={formRef}
      className="feedback-form"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="field">
        <label htmlFor={id}>Răspunsul tău (public)</label>
        <textarea
          id={id}
          rows={3}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError('');
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {error && (
          <span id={`${id}-error`} className="field-error">
            {error}
          </span>
        )}
      </div>
      <div className="my-booking-actions">
        <button
          type="submit"
          className="button button-primary"
          disabled={isSaving}
        >
          {isSaving ? 'Se salvează…' : 'Trimite răspunsul'}
        </button>
        <button
          type="button"
          className="button booking-back"
          disabled={isSaving}
          onClick={onCancel}
        >
          Renunță
        </button>
      </div>
    </form>
  );
}
