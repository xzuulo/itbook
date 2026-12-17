import { Link } from 'react-router-dom';

export function AuthShell({ children }) {
  return (
    <div className="auth-page">
      <header className="topbar">
        <Link className="topbar__brand" to="/">ITBook</Link>
      </header>
      <main className="auth">{children}</main>
    </div>
  );
}
