import {useState} from 'react';

// Lungimea maximă a textului căutat, aceeași ca în backend.
const MAX_SEARCH_LENGTH = 100;

const CAPACITY_OPTIONS = [2, 4, 10, 20];

export const SORT_OPTIONS = [
  {value: 'newest', label: 'Cele mai noi'},
  {value: 'name', label: 'Nume A–Z'},
  {value: 'capacity', label: 'Capacitate'},
];

/**
 * Numără filtrele care nu sunt pe valoarea implicită, fără căutare (câmpul de
 * căutare rămâne vizibil și pe telefon).
 * @param {Object} filters
 * @return {number}
 */
function countActiveFilters(filters) {
  return [
    filters.sport !== '',
    filters.minCapacity !== '',
    filters.order !== SORT_OPTIONS[0].value,
    filters.availableToday,
  ].filter(Boolean).length;
}

/**
 * Bara de filtre a catalogului. Valorile sunt păstrate de pagină; la fiecare
 * schimbare se apelează `onChange` cu numele filtrului și noua valoare. Pe
 * telefon, filtrele de după căutare stau în spatele butonului „Filtre”.
 * @param {Object} props
 * @param {{search: string, sport: string, minCapacity: string,
 *     order: string, availableToday: boolean}} props.filters
 * @param {Array<string>} props.sports Sporturile din lista „Sport”.
 * @param {function(string, (string|boolean)): void} props.onChange
 */
export function CatalogFilters({filters, sports, onChange}) {
  const [isOpen, setIsOpen] = useState(false);
  const activeCount = countActiveFilters(filters);

  function handleChange(event) {
    const {name, type, value, checked} = event.target;
    onChange(name, type === 'checkbox' ? checked : value);
  }

  return (
    <form
      className="catalog-filters"
      role="search"
      onSubmit={(event) => event.preventDefault()}
    >
      <label className="catalog-filter catalog-filter-search">
        Caută sala:
        <input
          type="search"
          name="search"
          placeholder="Nume sală"
          maxLength={MAX_SEARCH_LENGTH}
          value={filters.search}
          onChange={handleChange}
        />
      </label>

      <button
        type="button"
        className="button button-secondary catalog-filters-toggle"
        aria-expanded={isOpen}
        aria-controls="catalog-filters-panel"
        aria-label={activeCount > 0 ? `Filtre (${activeCount})` : 'Filtre'}
        onClick={() => setIsOpen((current) => !current)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />
        </svg>
        Filtre
        {activeCount > 0 && (
          <span className="catalog-filters-badge" aria-hidden="true">
            {activeCount}
          </span>
        )}
      </button>

      <div
        id="catalog-filters-panel"
        className={`catalog-filters-panel${
          isOpen ? ' catalog-filters-panel-open' : ''
        }`}
      >
        <label className="catalog-filter catalog-filter-sport">
          Sport:
          <select name="sport" value={filters.sport} onChange={handleChange}>
            <option value="">Toate</option>
            {sports.map((sport) => (
              <option key={sport} value={sport}>
                {sport}
              </option>
            ))}
          </select>
        </label>

        <label className="catalog-filter catalog-filter-order">
          Ordonează:
          <select name="order" value={filters.order} onChange={handleChange}>
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="catalog-filter catalog-filter-capacity">
          Capacitate:
          <select
            name="minCapacity"
            value={filters.minCapacity}
            onChange={handleChange}
          >
            <option value="">Oricare</option>
            {CAPACITY_OPTIONS.map((capacity) => (
              <option key={capacity} value={capacity}>
                {capacity}+ locuri
              </option>
            ))}
          </select>
        </label>

        <label className="catalog-filter catalog-filter-today">
          <input
            type="checkbox"
            name="availableToday"
            checked={filters.availableToday}
            onChange={handleChange}
          />
          Doar săli disponibile azi
        </label>
      </div>
    </form>
  );
}
