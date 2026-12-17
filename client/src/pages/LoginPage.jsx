import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/AuthShell.jsx';
import { useAuth } from '../store/auth.js';

export function LoginPage() {
  const [email, setEmail] = useState('user@ithub.local');
  const [password, setPassword] = useState('user123');
  const [error, setError] = useState('');
  const login = useAuth((s) => s.login);
  const token = useAuth((s) => s.token);
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  if (token) return <Navigate to="/" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Ошибка входа');
      setSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <h1>Вход</h1>
      <form className="auth__form" onSubmit={onSubmit}>
        <input
          className="field"
          name="email"
          type="email"
          placeholder="Email"
          aria-label="Email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="field"
          name="password"
          type="password"
          placeholder="Пароль"
          aria-label="Пароль"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="notice notice--error" role="alert">{error}</p>}
        <button className="btn btn--light" type="submit" disabled={submitting}>
          {submitting ? 'Входим…' : 'Войти'}
        </button>
      </form>
      <Link className="auth__link" to="/register">Нет аккаунта? Зарегистрироваться</Link>
      <p className="auth__hint">
        Демо-учётки:<br />
        user@ithub.local / user123<br />
        admin@ithub.local / admin123
      </p>
    </AuthShell>
  );
}
