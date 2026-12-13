import {useId, useState} from 'react';

import {useFocusFirstInvalid} from '../hooks/useFocusFirstInvalid.js';
import {
  toApiSchedule,
  toFormSchedule,
  validateScheduleDay,
} from '../utils/schedule.js';
import {ScheduleEditor} from './ScheduleEditor.jsx';

const STATUS_OPTIONS = [
  {value: 'activa', label: 'Activă'},
  {value: 'mentenanta', label: 'În mentenanță'},
  {value: 'inactiva', label: 'Inactivă'},
];

const EMPTY_FACILITY = {
  nume: '',
  sport: '',
  locatie: '',
  capacitate: '',
  descriere: '',
  status: 'activa',
};

// Lungimea maximă a descrierii, ca în API (KAN-145).
const MAX_DESCRIPTION_LENGTH = 1000;

// Capacitatea maximă a unei săli, ca în API.
const MAX_CAPACITY = 1000;

/**
 * Mesajele de eroare pentru câmpurile greșite (aceleași reguli ca în backend).
 * Un text format doar din spații e considerat gol.
 * @param {Object} values Valorile din formular.
 * @return {Object} Câte un mesaj pentru fiecare câmp greșit.
 */
function validateFacility(values) {
  const errors = {};
  if (!values.nume.trim()) {
    errors.nume = 'Completează numele sălii.';
  }
  if (!values.sport.trim()) {
    errors.sport = 'Completează sportul.';
  }
  if (!values.locatie.trim()) {
    errors.locatie = 'Completează locația.';
  }
  // Câmpul gol devine 0, deci e respins și el.
  const capacity = Number(values.capacitate);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) {
    errors.capacitate = `Capacitatea e un număr întreg între 1 și ${MAX_CAPACITY}.`;
  }
  return errors;
}

/**
 * Formularul de adăugare și de editare a unei facilități, cu programul ei
 * pe zile.
 * @param {Object} props
 * @param {?Object} props.facility Facilitatea editată sau null pentru una nouă.
 * @param {?Object} props.schedule Programul din API al facilității editate
 *     sau null pentru una nouă.
 * @param {boolean} props.isSaving Dacă cererea de salvare este în curs.
 * @param {function(Object, Object): void} props.onSubmit Primește datele
 *     facilității și programul, în formatul cerut de API.
 * @param {function(): void} props.onCancel
 * @param {?function(): void} props.onDelete Șterge facilitatea editată. Fără
 *     ea (null), zona de ștergere nu apare (sală nouă sau manager).
 * @param {?function(): void} props.onDeactivate Pune facilitatea editată pe
 *     „inactivă”, în locul ștergerii.
 */
export function FacilityForm({
  facility,
  schedule,
  isSaving,
  onSubmit,
  onCancel,
  onDelete = null,
  onDeactivate = null,
}) {
  // Descrierea poate lipsi în API (null); în câmpul de text devine ''.
  const [values, setValues] = useState(() =>
    facility
      ? {...facility, descriere: facility.descriere ?? ''}
      : EMPTY_FACILITY,
  );
  const [scheduleValues, setScheduleValues] = useState(() =>
    toFormSchedule(schedule),
  );
  const [errors, setErrors] = useState({});
  const [scheduleErrors, setScheduleErrors] = useState({});
  const id = useId();
  const [formRef, focusFirstInvalid] = useFocusFirstInvalid();
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  function handleChange(event) {
    const {name, value} = event.target;
    setValues((current) => ({...current, [name]: value}));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const newErrors = validateFacility(values);
    const newScheduleErrors = {};
    for (const day of scheduleValues.days) {
      const error = validateScheduleDay(day, scheduleValues.slotMinutes);
      if (error) {
        newScheduleErrors[day.weekday] = error;
      }
    }
    setErrors(newErrors);
    setScheduleErrors(newScheduleErrors);
    focusFirstInvalid();
    if (Object.keys({...newErrors, ...newScheduleErrors}).length > 0) {
      return;
    }
    onSubmit(
      {
        nume: values.nume.trim(),
        sport: values.sport.trim(),
        locatie: values.locatie.trim(),
        capacitate: Number(values.capacitate),
        // O descriere goală se trimite ca null (sala nu are descriere).
        descriere: values.descriere.trim() || null,
        status: values.status,
      },
      toApiSchedule(scheduleValues),
    );
  }

  return (
    <form
      ref={formRef}
      className="card facility-form"
      onSubmit={handleSubmit}
      noValidate
    >
      <h2>{facility ? 'Editează facilitatea' : 'Adaugă o facilitate'}</h2>

      <div className="form-grid">
        <label className="field">
          Nume
          <input
            name="nume"
            value={values.nume}
            onChange={handleChange}
            maxLength={100}
            placeholder="Sala de sport A"
            aria-invalid={Boolean(errors.nume)}
            aria-describedby={errors.nume ? `${id}-nume-error` : undefined}
            required
          />
          {errors.nume && (
            <span id={`${id}-nume-error`} className="field-error">
              {errors.nume}
            </span>
          )}
        </label>
        <label className="field">
          Sport
          <input
            name="sport"
            value={values.sport}
            onChange={handleChange}
            maxLength={50}
            placeholder="Baschet"
            aria-invalid={Boolean(errors.sport)}
            aria-describedby={errors.sport ? `${id}-sport-error` : undefined}
            required
          />
          {errors.sport && (
            <span id={`${id}-sport-error`} className="field-error">
              {errors.sport}
            </span>
          )}
        </label>
        <label className="field">
          Locație
          <input
            name="locatie"
            value={values.locatie}
            onChange={handleChange}
            maxLength={150}
            placeholder="Corp B, parter"
            aria-invalid={Boolean(errors.locatie)}
            aria-describedby={
              errors.locatie ? `${id}-locatie-error` : undefined
            }
            required
          />
          {errors.locatie && (
            <span id={`${id}-locatie-error`} className="field-error">
              {errors.locatie}
            </span>
          )}
        </label>
        <label className="field">
          Capacitate
          <input
            name="capacitate"
            type="number"
            min={1}
            max={MAX_CAPACITY}
            value={values.capacitate}
            onChange={handleChange}
            placeholder="20"
            aria-invalid={Boolean(errors.capacitate)}
            aria-describedby={
              errors.capacitate ? `${id}-capacitate-error` : undefined
            }
            required
          />
          {errors.capacitate && (
            <span id={`${id}-capacitate-error`} className="field-error">
              {errors.capacitate}
            </span>
          )}
        </label>
        <label className="field">
          Status
          <select name="status" value={values.status} onChange={handleChange}>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field facility-form-description">
          Descriere (opțional)
          <textarea
            name="descriere"
            rows={4}
            value={values.descriere}
            onChange={handleChange}
            maxLength={MAX_DESCRIPTION_LENGTH}
            placeholder="Teren acoperit, cu iluminat pentru seară."
          />
        </label>
      </div>

      <ScheduleEditor
        value={scheduleValues}
        errors={scheduleErrors}
        onChange={setScheduleValues}
      />

      <div className="form-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={onCancel}
          disabled={isSaving}
        >
          Renunță
        </button>
        <button
          type="submit"
          className="button button-primary"
          disabled={isSaving}
        >
          {isSaving ? 'Se salvează...' : 'Salvează'}
        </button>
      </div>

      {facility && onDelete && (
        <div className="facility-delete">
          <h3>Ștergerea sălii</h3>
          {!isConfirmingDelete && (
            <p className="facility-delete-text">
              Ștergerea e definitivă. O sală cu rezervări poate fi doar
              dezactivată.
            </p>
          )}
          {isConfirmingDelete ? (
            <div role="group" aria-label="Confirmare ștergere">
              <p className="my-booking-question">
                Sigur ștergi sala „{facility.nume}”?
              </p>
              <p className="facility-delete-text">
                Sala, programul ei și intervalele din calendar se șterg
                definitiv. O sală cu rezervări (chiar și anulate) nu se poate
                șterge, ca să rămână istoricul lor. O poți dezactiva în loc:
                nimeni nu o mai poate rezerva, iar programul rămâne același.
              </p>
              <div className="my-booking-actions">
                <button
                  type="button"
                  className="button button-danger"
                  onClick={onDelete}
                  disabled={isSaving}
                >
                  Da, șterge
                </button>
                {onDeactivate && facility.status !== 'inactiva' && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={onDeactivate}
                    disabled={isSaving}
                  >
                    Dezactivează în loc
                  </button>
                )}
                <button
                  type="button"
                  className="button booking-back"
                  onClick={() => setIsConfirmingDelete(false)}
                  disabled={isSaving}
                >
                  Renunță
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="button button-danger"
              onClick={() => setIsConfirmingDelete(true)}
              disabled={isSaving}
            >
              Șterge sala
            </button>
          )}
        </div>
      )}
    </form>
  );
}
