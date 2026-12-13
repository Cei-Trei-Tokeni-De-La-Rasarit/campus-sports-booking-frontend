import {useState} from 'react';

import {useFocusFirstInvalid} from '../hooks/useFocusFirstInvalid.js';

// Lungimea maximă a comentariului, aceeași ca în backend (KAN-66).
export const MAX_COMMENT_LENGTH = 1000;
const RATINGS = [1, 2, 3, 4, 5];

/**
 * Erorile formularului, pe câmpuri; obiect gol dacă datele sunt valide.
 * @param {?number} rating
 * @param {string} comment
 * @return {{nota: (string|undefined), comentariu: (string|undefined)}}
 */
function validateFeedback(rating, comment) {
  const errors = {};
  if (!RATINGS.includes(rating)) {
    errors.nota = 'Alege o notă de la 1 la 5.';
  }
  if (comment.trim().length > MAX_COMMENT_LENGTH) {
    errors.comentariu =
      `Comentariul poate avea cel mult ${MAX_COMMENT_LENGTH} de caractere ` +
      `(acum are ${comment.trim().length}).`;
  }
  return errors;
}

/**
 * Formularul de recenzie: nota de la 1 la 5 (obligatorie) și un comentariu.
 * Pentru o recenzie existentă, câmpurile pornesc cu valorile ei.
 * @param {Object} props
 * @param {string} props.idPrefix Face id-urile câmpurilor unice în pagină.
 * @param {?Object=} props.review Recenzia existentă, dacă se modifică.
 * @param {boolean} props.isSaving Dacă cererea este în curs.
 * @param {function({nota: number, comentariu: (string|undefined)}): void}
 *     props.onSubmit Comentariul gol nu se trimite.
 * @param {?function(): void=} props.onCancel Fără ea, nu apare „Renunță”.
 * @param {string=} props.placeholder Exemplul din câmpul de comentariu.
 * @param {string=} props.submitLabel Textul butonului de trimitere.
 */
export function FeedbackForm({
  idPrefix,
  review = null,
  isSaving,
  onSubmit,
  onCancel = null,
  placeholder = 'Terenul a fost curat și bine întreținut.',
  submitLabel = review ? 'Salvează recenzia' : 'Trimite recenzia',
}) {
  const [rating, setRating] = useState(review?.nota ?? null);
  const [comment, setComment] = useState(review?.comentariu ?? '');
  const [errors, setErrors] = useState({});
  const [formRef, focusFirstInvalid] = useFocusFirstInvalid();

  function handleSubmit(event) {
    event.preventDefault();
    const newErrors = validateFeedback(rating, comment);
    setErrors(newErrors);
    focusFirstInvalid();
    if (Object.keys(newErrors).length > 0) {
      return;
    }
    const text = comment.trim();
    onSubmit(text ? {nota: rating, comentariu: text} : {nota: rating});
  }

  return (
    <form
      ref={formRef}
      className="feedback-form"
      onSubmit={handleSubmit}
      noValidate
    >
      <fieldset
        className="feedback-rating"
        tabIndex={-1}
        aria-invalid={Boolean(errors.nota)}
        aria-describedby={
          `${idPrefix}-rating-hint` +
          (errors.nota ? ` ${idPrefix}-rating-error` : '')
        }
      >
        <legend>Nota *</legend>
        {RATINGS.map((value) => (
          <label key={value} className="feedback-rating-option">
            <input
              type="radio"
              name={`${idPrefix}-rating`}
              value={value}
              checked={rating === value}
              onChange={() => {
                setRating(value);
                setErrors((current) => ({...current, nota: undefined}));
              }}
            />
            {value}
          </label>
        ))}
        <span id={`${idPrefix}-rating-hint`} className="field-hint">
          <span>1 = slab</span>
          <span>5 = excelent</span>
        </span>
        {errors.nota && (
          <span id={`${idPrefix}-rating-error`} className="field-error">
            {errors.nota}
          </span>
        )}
      </fieldset>

      <div className="field">
        <label htmlFor={`${idPrefix}-comment`}>Comentariu (opțional)</label>
        <textarea
          id={`${idPrefix}-comment`}
          rows={3}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
            setErrors((current) => ({...current, comentariu: undefined}));
          }}
          placeholder={placeholder}
          aria-invalid={Boolean(errors.comentariu)}
          aria-describedby={
            errors.comentariu ? `${idPrefix}-comment-error` : undefined
          }
        />
        {errors.comentariu && (
          <span id={`${idPrefix}-comment-error`} className="field-error">
            {errors.comentariu}
          </span>
        )}
        <span className="field-hint">
          {comment.trim().length} / {MAX_COMMENT_LENGTH} caractere.
        </span>
      </div>

      <div className="my-booking-actions">
        <button
          type="submit"
          className="button button-primary"
          disabled={isSaving}
        >
          {isSaving ? 'Se trimite…' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            className="button booking-back"
            disabled={isSaving}
            onClick={onCancel}
          >
            Renunță
          </button>
        )}
      </div>
    </form>
  );
}
