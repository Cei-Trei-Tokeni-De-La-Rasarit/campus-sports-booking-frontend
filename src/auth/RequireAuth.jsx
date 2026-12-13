import {Link, Navigate, useLocation} from 'react-router';

import {useAuth} from './AuthContext.jsx';

// Ce rol cere pagina, spus utilizatorului care nu îl are; cheia e lista
// rolurilor permise, în ordinea din rute.
const ROLE_REQUIREMENTS = {
  administrator: 'Pagina este doar pentru administratori.',
  'manager,administrator':
    'Pagina este doar pentru manageri și administratori.',
};

/**
 * Motivul trimiterii la autentificare, pentru mesajul de pe pagina ei.
 * @param {string} pathname
 * @return {string} „booking”, „waitlist” sau „page”.
 */
function loginReason(pathname) {
  if (/^\/facilitati\/[^/]+\/rezervare\//.test(pathname)) {
    return 'booking';
  }
  if (/^\/facilitati\/[^/]+\/lista-asteptare\//.test(pathname)) {
    return 'waitlist';
  }
  return 'page';
}

/**
 * Afișează pagina doar utilizatorilor autentificați și, dacă se cere, doar
 * celor cu unul dintre rolurile date. Ceilalți ajung la autentificare.
 * @param {Object} props
 * @param {Array<string>=} props.roles Rolurile permise (client, manager,
 *     administrator); lipsă = orice utilizator autentificat.
 * @param {React.ReactNode} props.children
 */
export function RequireAuth({roles, children}) {
  const {user, isChecking} = useAuth();
  const location = useLocation();

  if (isChecking) {
    return (
      <main className="page">
        <p className="empty-state">Se verifică autentificarea…</p>
      </main>
    );
  }
  if (!user) {
    return (
      // Cu tot cu ?..., ca pagina să aibă aceleași date după autentificare.
      <Navigate
        to="/autentificare"
        state={{
          from: location.pathname + location.search,
          reason: loginReason(location.pathname),
        }}
        replace
      />
    );
  }
  if (roles && !roles.includes(user.rol)) {
    return (
      <main className="auth-page">
        <div className="access-denied">
          <h1>Acces restricționat</h1>
          <p>
            Nu ai acces la această pagină.{' '}
            {ROLE_REQUIREMENTS[roles.join()] ?? ''}
          </p>
          <Link to="/catalog" className="button button-primary">
            Înapoi la catalog
          </Link>
        </div>
      </main>
    );
  }
  return children;
}
