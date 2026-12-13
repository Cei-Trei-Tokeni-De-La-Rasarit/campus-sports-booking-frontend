import {useState} from 'react';

import {formatMaintenancePeriod} from '../utils/maintenance.js';

/**
 * Lista „Blocări active”: perioada și motivul fiecărei blocări, cu butonul
 * „Deblochează”. Deblocarea cere o confirmare, pe rândul blocării.
 * @param {Object} props
 * @param {Array<Object>} props.items Blocările care nu s-au încheiat.
 * @param {boolean} props.isLoading
 * @param {string} props.error Eroarea de la încărcarea listei.
 * @param {?number} props.busyId Blocarea care se deblochează acum.
 * @param {string} props.message Rezultatul ultimei deblocări.
 * @param {string} props.unblockError Eroarea ultimei deblocări.
 * @param {function(number): void} props.onUnblock Id-ul blocării.
 */
export function ActiveMaintenanceList({
  items,
  isLoading,
  error,
  busyId,
  message,
  unblockError,
  onUnblock,
}) {
  // Blocarea pentru care se așteaptă confirmarea deblocării.
  const [confirmingId, setConfirmingId] = useState(null);

  return (
    <section
      className="card maintenance-active"
      aria-labelledby="maintenance-active-title"
    >
      <h2 id="maintenance-active-title">Blocări active</h2>

      {isLoading && <p className="empty-state">Se încarcă blocările…</p>}

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="alert alert-success" role="status">
          {message}
        </p>
      )}
      {unblockError && (
        <p className="alert alert-error" role="alert">
          {unblockError}
        </p>
      )}

      {!isLoading && !error && items.length === 0 && (
        <p className="empty-state">Sala nu are blocări active.</p>
      )}

      {items.length > 0 && (
        <ul className="maintenance-active-list">
          {items.map((item) => {
            const isConfirming = confirmingId === item.id;
            const isBusy = busyId === item.id;
            return (
              <li key={item.id} className="maintenance-active-item">
                <div>
                  <p className="maintenance-active-period">
                    {formatMaintenancePeriod(item)}
                  </p>
                  {item.motiv && (
                    <p className="maintenance-active-reason">{item.motiv}</p>
                  )}
                  {isConfirming && (
                    <p className="maintenance-active-note">
                      Intervalele care nu au început redevin libere. Rezervările
                      anulate la blocare nu se refac.
                    </p>
                  )}
                </div>
                <div className="maintenance-active-actions">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        className="button button-secondary"
                        disabled={isBusy}
                        onClick={() => setConfirmingId(null)}
                      >
                        Renunță
                      </button>
                      <button
                        type="button"
                        className="button button-primary"
                        disabled={isBusy}
                        onClick={() => onUnblock(item.id)}
                      >
                        {isBusy ? 'Se deblochează…' : 'Confirmă deblocarea'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="button button-secondary"
                      disabled={busyId !== null}
                      onClick={() => setConfirmingId(item.id)}
                    >
                      Deblochează
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
