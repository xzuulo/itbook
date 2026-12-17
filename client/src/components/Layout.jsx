import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../store/auth.js';

function navClass(isActive) {
  return `nav__link${isActive ? ' nav__link--active' : ''}`;
}

export function Layout() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAdmin = user?.role === 'admin';
  const isRooms = pathname === '/' || pathname.startsWith('/rooms/');

  function onLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="layout">
      <header className="topbar">
        <Link className="topbar__brand" to="/">ITBook</Link>
        <div className="topbar__account">
          <span className="topbar__user" title={user?.email || ''}>
            {user?.name || user?.email}
          </span>
          <button className="topbar__logout" type="button" onClick={onLogout}>
            Выйти из аккаунта
          </button>
        </div>
      </header>
      <nav className="nav" aria-label="Основная навигация">
        <NavLink to="/" end className={() => navClass(isRooms)}>Комнаты</NavLink>
        <NavLink to="/my" className={({ isActive }) => navClass(isActive)}>Мои брони</NavLink>
        {isAdmin && (
          <NavLink to="/admin/rooms" className={({ isActive }) => navClass(isActive)}>
            Админ: комнаты
          </NavLink>
        )}
        {isAdmin && (
          <NavLink to="/admin/bookings" className={({ isActive }) => navClass(isActive)}>
            Админ: брони
          </NavLink>
        )}
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
