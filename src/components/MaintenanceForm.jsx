import {Link} from 'react-router';

import {useFocusFirstInvalid} from '../hooks/useFocusFirstInvalid.js';
import {affectedBookingsWarning} from '../utils/maintenance.js';

/**
 * Un câmp al formularului, cu eroarea lui dedesubt.
 * @param {Object} props
 * @param {string} props.label
 * @param {string} props.name
 * @param {string} props.type
 * @param {Object} props.values Valorile formularului.
 * @param {Object<string, string>} props.errors
 * @param {function(string, string): void} props.onChange
 */
function Field({label, name, type, values, errors, onChange}) {
  const id = `maintenance-${name}`;
  const error = errors[name];
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        max={type === 'date' ? '9999-12-31' : undefined}
        value={values[name]}
        onChange={(event) => onChange(name, event.target.value)}
        aria-required="true"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <span id={`${id}-error`} className="field-error">
          {error}
        </span>
      )}
    </div>
  );
}

/**
 * Formularul „Detalii mentenanță”: perioada, motivul și confirmarea.
 * @param {Object} props
 * @param {Object} props.values
 * @param {Object<string, string>} props.errors
 * @param {?{count: ?number}} props.confirmation Cât timp se așteaptă
 *     confirmarea: câte rezervări vor fi anulate.
 * @param {boolean} props.isBusy Dacă o cerere este în curs.
 * @param {?React.ReactNode} props.children Mesajele de deasupra butoanelor.
 * @param {function(string, string): void} props.onChange Numele câmpului și
 *     valoarea nouă.
 * @param {function(): void} props.onSubmit „Blochează intervalul”.
 * @param {function(): void} props.onConfirm „Confirmă blocarea”.
 * @param {function(): void} props.onCancelConfirm „Înapoi”.
 */
export function MaintenanceForm({
  values,
  errors,
  confirmation,
  isBusy,
  children,
  onChange,
  onSubmit,
  onConfirm,
  onCancelConfirm,
}) {
  const [formRef, focusFirstInvalid] = useFocusFirstInvalid();

  function handleSubmit(event) {
    event.preventDefault();
    focusFirstInvalid();
    onSubmit();
  }

  const fieldProps = {values, errors, onChange};

  return (
    <form
      ref={formRef}
      className="card maintenance-form"
      onSubmit={handleSubmit}
      noValidate
    >
      <h2>Detalii mentenanță</h2>

      <fieldset className="maintenance-fields" disabled={isBusy}>
        <legend className="visually-hidden">Perioada și motivul</legend>
        <Field
          label="Data început"
          name="startDate"
          type="date"
          {...fieldProps}
        />
        <Field
          label="Ora început"
          name="startTime"
          type="time"
          {...fieldProps}
        />
        <Field
          label="Data sfârșit"
          name="endDate"
          type="date"
          {...fieldProps}
        />
        <Field label="Ora sfârșit" name="endTime" type="time" {...fieldProps} />
        <div className="maintenance-reason">
          <Field label="Motiv" name="reason" type="text" {...fieldProps} />
        </div>
      </fieldset>

      {confirmation && (
        <div className="maintenance-warning" role="alert">
          <strong>⚠ {affectedBookingsWarning(confirmation.count)}</strong>
          <p>
            {confirmation.count === 0
              ? 'Clienții nu vor mai putea rezerva în această perioadă.'
              : 'Clienții afectați vor fi notificați automat. Rezervările ' +
                'anulate nu se refac, chiar dacă deblochezi intervalul mai ' +
                'târziu.'}
          </p>
        </div>
      )}

      {children}

      <div className="form-actions">
        {confirmation ? (
          <>
            <button
              key="back"
              type="button"
              className="button button-secondary"
              disabled={isBusy}
              onClick={onCancelConfirm}
            >
              Înapoi
            </button>
            <button
              key="confirm"
              type="button"
              className="button button-primary"
              disabled={isBusy}
              onClick={onConfirm}
            >
              {isBusy ? 'Se blochează…' : 'Confirmă blocarea'}
            </button>
          </>
        ) : (
          <>
            <Link
              key="cancel"
              to="/facilitati"
              className="button button-secondary"
            >
              Renunță
            </Link>
            <button
              key="submit"
              type="submit"
              className="button button-primary"
              disabled={isBusy}
            >
              {isBusy ? 'Se verifică…' : 'Blochează intervalul'}
            </button>
          </>
        )}
      </div>
    </form>
  );
}
