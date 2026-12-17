import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AuthShell } from '../components/AuthShell.jsx';
import { useAuth } from '../store/auth.js';

export function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const register = useAuth((s) => s.register);
  const token = useAuth((s) => s.token);
  const navigate = useNavigate();

  if (token) return <Navigate to="/" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Ошибка регистрации');
      setSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <h1>Регистрация</h1>
      <form className="auth__form" onSubmit={onSubmit}>
        <input
          className="field"
          name="name"
          placeholder="Имя"
          aria-label="Имя"
          autoComplete="name"
          minLength={2}
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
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
          autoComplete="new-password"
          minLength={6}
          maxLength={72}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="notice notice--error" role="alert">{error}</p>}
        <button className="btn btn--light" type="submit" disabled={submitting}>
          {submitting ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
        </button>
      </form>
      <Link className="auth__link" to="/login">Уже есть аккаунт? Войти</Link>
    </AuthShell>
  );
}
