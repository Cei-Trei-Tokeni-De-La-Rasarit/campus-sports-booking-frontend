import {useEffect, useState} from 'react';
import {useLocation} from 'react-router';

import {setEmailNotifications} from '../api/authApi.js';
import {
  listNotifications,
  markNotificationRead,
} from '../api/notificationApi.js';
import {useAuth} from '../auth/AuthContext.jsx';
import {relativeTime} from '../utils/relativeTime.js';

// Titlul afișat pentru fiecare tip de notificare primit de la API.
const TITLES = {
  confirmare: 'Rezervare confirmată',
  anulare: 'Rezervare anulată',
  reprogramare: 'Rezervare reprogramată',
  memento: 'Memento',
  loc_eliberat: 'Un loc s-a eliberat',
  oferta_expirata: 'Oferta a expirat',
  mentenanta: 'Mentenanță programată',
};

/**
 * O notificare din listă. Cele necitite au un punct și titlul îngroșat;
 * un click pe ele le marchează ca citite.
 * @param {Object} props
 * @param {Object} props.notification
 * @param {function(number): void} props.onRead
 */
function NotificationItem({notification, onRead}) {
  const isUnread = !notification.citita;
  const content = (
    <>
      <span className="notification-dot" aria-hidden="true" />
      <span className="notification-body">
        <span className="notification-title">
          {TITLES[notification.tip] ?? 'Notificare'}
        </span>
        <span className="notification-message">{notification.mesaj}</span>
      </span>
      <span className="notification-time">
        {relativeTime(new Date(notification.data), new Date())}
      </span>
    </>
  );

  return (
    <li className={`notification ${isUnread ? 'notification-unread' : ''}`}>
      {isUnread ? (
        <button
          type="button"
          className="notification-content"
          title="Marchează ca citită"
          onClick={() => onRead(notification.id)}
        >
          {content}
        </button>
      ) : (
        <div className="notification-content">{content}</div>
      )}
    </li>
  );
}

/**
 * Bifa „Primește notificările și pe email” (KAN-65). Salvează preferința la
 * fiecare schimbare și spune dacă a reușit.
 */
function EmailPreference() {
  const {user, updateUser} = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [result, setResult] = useState(null);

  async function handleChange(event) {
    const enabled = event.target.checked;
    setIsSaving(true);
    setResult(null);
    try {
      updateUser(await setEmailNotifications(enabled));
      setResult({
        type: 'success',
        text: enabled
          ? `Notificările vor ajunge și la ${user.email}.`
          : 'Nu mai primești notificările pe email.',
      });
    } catch (saveError) {
      setResult({type: 'error', text: saveError.message});
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="notifications-email" aria-label="Notificări pe email">
      <label className="notifications-email-option">
        <input
          type="checkbox"
          checked={user.notificari_email}
          disabled={isSaving}
          onChange={handleChange}
        />
        Primește notificările și pe email
      </label>
      {result && (
        <p
          className={`alert alert-${result.type}`}
          role={result.type === 'error' ? 'alert' : 'status'}
        >
          {result.text}
        </p>
      )}
    </section>
  );
}

/** Pagina „Notificări”: notificările utilizatorului, cele mai noi primele. */
export function NotificationsPage() {
  const [notifications, setNotifications] = useState(null);
  const [error, setError] = useState(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  // Un click pe clopoțel chiar de pe această pagină recitește lista.
  const {key} = useLocation();

  useEffect(() => {
    let isCurrent = true;
    listNotifications()
      .then((data) => {
        if (isCurrent) {
          setNotifications(data);
          setError(null);
        }
      })
      .catch((loadError) => isCurrent && setError(loadError.message));
    return () => {
      isCurrent = false;
    };
  }, [key]);

  /**
   * Marchează notificările date ca citite și actualizează lista.
   * @param {Array<number>} ids
   */
  async function markRead(ids) {
    setError(null);
    try {
      const updated = await Promise.all(ids.map(markNotificationRead));
      const byId = new Map(updated.map((item) => [item.id, item]));
      setNotifications((current) =>
        current.map((item) => byId.get(item.id) ?? item),
      );
    } catch (markError) {
      setError(markError.message);
    }
  }

  /** „Marchează toate ca citite”: câte o cerere pentru fiecare necitită. */
  async function handleMarkAll() {
    setIsMarkingAll(true);
    await markRead(
      notifications.filter((item) => !item.citita).map((item) => item.id),
    );
    setIsMarkingAll(false);
  }

  const hasUnread = notifications?.some((item) => !item.citita);

  return (
    <main className="notifications-page">
      <div className="notifications-header">
        <h1>Notificări</h1>
        {hasUnread && (
          <button
            type="button"
            className="notifications-mark-all"
            disabled={isMarkingAll}
            onClick={handleMarkAll}
          >
            Marchează toate ca citite
          </button>
        )}
      </div>

      <EmailPreference />

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      {!notifications && !error && (
        <p className="empty-state">Se încarcă notificările…</p>
      )}
      {notifications?.length === 0 && (
        <p className="empty-state">Nu ai încă notificări.</p>
      )}
      {notifications?.length > 0 && (
        <ul className="notification-list">
          {notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onRead={(id) => markRead([id])}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
