import {useEffect, useRef, useState} from 'react';
import {Link, NavLink, useLocation, useNavigate} from 'react-router';

import {
  NOTIFICATIONS_CHANGED,
  listNotifications,
} from '../api/notificationApi.js';
import bellIcon from '../assets/icons/bell.svg';
import {useAuth} from '../auth/AuthContext.jsx';

// Rolurile care văd pagina de administrare a facilităților.
const FACILITY_ADMIN_ROLES = ['manager', 'administrator'];

// La câte milisecunde recitește clopoțelul numărul notificărilor necitite.
const REFRESH_MS = 60_000;

/**
 * Clopoțelul din bara de sus, cu numărul notificărilor necitite. Numărul se
 * recitește la fiecare schimbare de pagină, când se schimbă notificările, la
 * 60 de secunde și când utilizatorul revine pe tab (KAN-143); cât timp
 * tab-ul e ascuns, nu se trimit cereri.
 * @param {Object} props
 * @param {number} props.userId Utilizatorul autentificat.
 */
function NotificationBell({userId}) {
  const [unread, setUnread] = useState(0);
  const location = useLocation();

  useEffect(() => {
    // Doar răspunsul ultimei cereri schimbă numărul, ca un răspuns
    // întârziat să nu aducă înapoi unul mai vechi.
    let lastRequest = 0;
    function refresh() {
      if (document.hidden) {
        return;
      }
      lastRequest += 1;
      const request = lastRequest;
      listNotifications({unreadOnly: true, quiet: true})
        .then((items) => request === lastRequest && setUnread(items.length))
        // Clopoțelul nu e esențial: dacă cererea nu merge, rămâne numărul
        // de dinainte, până la următoarea reîmprospătare.
        .catch(() => {});
    }
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      // Răspunsurile încă așteptate nu mai schimbă numărul.
      lastRequest = null;
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [userId, location.pathname]);

  const label = unread > 0 ? `Notificări (${unread} necitite)` : 'Notificări';
  return (
    <NavLink to="/notificari" className="header-bell" aria-label={label}>
      <img src={bellIcon} alt="" />
      {unread > 0 && (
        <span className="header-bell-count" aria-hidden="true">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </NavLink>
  );
}

// Subpaginile care țin de o pagină din meniu (KAN-158): calendarul,
// confirmarea și lista de așteptare țin de „Catalog”; regulamentul și
// mentenanța unei săli, de „Facilități”.
const CATALOG_PAGES =
  /^\/(catalog|facilitati\/[^/]+\/(calendar|rezervare|lista-asteptare)(\/.*)?)$/;
const FACILITY_PAGES = /^\/facilitati(\/[^/]+\/(regulament|mentenanta))?$/;

/**
 * Un link din meniu marcat activ pe pagina lui și pe subpaginile ei.
 * @param {Object} props
 * @param {string} props.to
 * @param {boolean} props.isActive
 * @param {React.ReactNode} props.children
 */
function SectionLink({to, isActive, children}) {
  return (
    <Link
      to={to}
      className={isActive ? 'header-link active' : 'header-link'}
      aria-current={isActive ? 'page' : undefined}
    >
      {children}
    </Link>
  );
}

/**
 * Bara de navigare din partea de sus a aplicației. Pe ecrane înguste,
 * linkurile utilizatorului autentificat stau într-un meniu deschis din
 * butonul „Meniu”.
 */
export function Header() {
  const {user, signOut} = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Pagina pe care s-a deschis meniul: la orice navigare se închide singur.
  const [menuKey, setMenuKey] = useState(null);
  const isMenuOpen = menuKey === location.key;
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);

  // Cât timp meniul e deschis: Escape și un click în afara barei îl închid.
  useEffect(() => {
    if (!isMenuOpen) {
      return undefined;
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMenuKey(null);
        menuButtonRef.current?.focus();
      }
    }
    function handlePointerDown(event) {
      if (!headerRef.current?.contains(event.target)) {
        setMenuKey(null);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isMenuOpen]);

  // După ieșire, utilizatorul ajunge în catalog, care nu cere cont.
  function handleSignOut() {
    signOut();
    navigate('/catalog');
  }

  return (
    <header className="header" ref={headerRef}>
      <span className="header-logo">CAMPUS SPORT</span>
      {user && (
        <button
          ref={menuButtonRef}
          type="button"
          className="header-button header-menu-button"
          aria-expanded={isMenuOpen}
          aria-controls="header-nav"
          onClick={() => setMenuKey(isMenuOpen ? null : location.key)}
        >
          Meniu
        </button>
      )}
      <nav id="header-nav" className="header-nav">
        <SectionLink
          to="/catalog"
          isActive={CATALOG_PAGES.test(location.pathname)}
        >
          Catalog
        </SectionLink>
        {user && (
          <NavLink to="/rezervari" className="header-link">
            Rezervările mele
          </NavLink>
        )}
        {user && FACILITY_ADMIN_ROLES.includes(user.rol) && (
          // Calendarul unei săli ține de „Catalog”, nu de „Facilități”.
          <SectionLink
            to="/facilitati"
            isActive={FACILITY_PAGES.test(location.pathname)}
          >
            Facilități
          </SectionLink>
        )}
        {user && FACILITY_ADMIN_ROLES.includes(user.rol) && (
          <NavLink to="/feedback-primit" className="header-link">
            Feedback primit
          </NavLink>
        )}
        {user?.rol === 'administrator' && (
          <NavLink to="/utilizatori" className="header-link">
            Utilizatori
          </NavLink>
        )}
        {user && (
          <NavLink to="/feedback-aplicatie" className="header-link">
            Părerea ta
          </NavLink>
        )}
        {user && (
          // Pe telefon, „Ieșire” stă în meniu; pe desktop e în bara de sus.
          <button
            type="button"
            className="header-link header-nav-signout"
            onClick={handleSignOut}
          >
            Ieșire
          </button>
        )}
      </nav>

      <div className="header-account">
        {user ? (
          <>
            <NotificationBell userId={user.id} />
            <span className="header-user">{user.nume}</span>
            <button
              type="button"
              className="header-button"
              onClick={handleSignOut}
            >
              Ieșire
            </button>
          </>
        ) : (
          <NavLink to="/autentificare" className="header-link">
            Autentificare
          </NavLink>
        )}
      </div>
    </header>
  );
}
