import {useState} from 'react';
import {Navigate, useLocation, useNavigate} from 'react-router';

import {useAuth} from '../auth/AuthContext.jsx';
import {LoginForm} from '../components/LoginForm.jsx';
import {RegisterForm} from '../components/RegisterForm.jsx';

// Mesajul pentru utilizatorul trimis aici de o pagină care cere cont
// (motivul vine din RequireAuth).
const REASON_MESSAGES = {
  booking: 'Autentifică-te ca să rezervi intervalul.',
  waitlist: 'Autentifică-te ca să intri pe lista de așteptare.',
  page: 'Autentifică-te ca să continui.',
};

const TABS = [
  {id: 'login', label: 'Am cont'},
  {id: 'register', label: 'Cont nou'},
];

/** Pagina de autentificare, cu tab-urile „Am cont” și „Cont nou”. */
export function LoginPage() {
  const {user, sessionExpired, signIn, signUp} = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState('login');
  // Pagina de unde a fost trimis utilizatorul, ca să se întoarcă acolo.
  const destination = location.state?.from ?? '/catalog';
  // Mesajul de la pagina care a trimis aici (de exemplu, parola schimbată).
  const message = location.state?.message ?? '';
  const reasonMessage = REASON_MESSAGES[location.state?.reason];

  if (user) {
    return <Navigate to={destination} replace />;
  }

  async function handleLogin(email, password) {
    await signIn(email, password);
    navigate(destination, {replace: true});
  }

  async function handleRegister(account) {
    await signUp(account);
    navigate(destination, {replace: true});
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <h1 id="auth-title">Intră în contul tău USV</h1>

        {sessionExpired && (
          <p className="alert alert-info" role="status">
            Sesiunea a expirat. Autentifică-te din nou.
          </p>
        )}
        {reasonMessage && (
          <p className="alert alert-info" role="status">
            {reasonMessage}
          </p>
        )}
        {message && (
          <p className="alert alert-success" role="status">
            {message}
          </p>
        )}

        <div className="auth-tabs" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls={`panel-${item.id}`}
              className="auth-tab"
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'login' ? (
            <LoginForm onSubmit={handleLogin} />
          ) : (
            <RegisterForm onSubmit={handleRegister} />
          )}
        </div>
      </section>
    </main>
  );
}
