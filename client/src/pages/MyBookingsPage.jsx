import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { formatDate, slotLabel, statusLabel } from '../lib/format.js';
import { useAuth } from '../store/auth.js';

export function MyBookingsPage() {
  const token = useAuth((s) => s.token);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setLoadError('');

    api('/api/bookings/my', { token })
      .then((data) => {
        if (!ignore) setBookings(data);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message || 'Не удалось загрузить брони');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => { ignore = true; };
  }, [token, reloadKey]);

  async function cancel(id) {
    if (cancellingId !== null) return;
    setActionError('');
    setMessage('');
    setCancellingId(id);
    try {
      await api(`/api/bookings/${id}/cancel`, { method: 'POST', token });
      setMessage('Бронь отменена.');
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message || 'Не удалось отменить бронь');
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section>
      <div className="page-head">
        <h1>Мои брони</h1>
        <p>Здесь собраны все ваши брони. Активную бронь можно отменить.</p>
      </div>

      {actionError && <p className="notice notice--error" role="alert">{actionError}</p>}
      {message && <p className="notice" role="status">{message}</p>}

      {loading && <p className="state" role="status">Загрузка…</p>}

      {!loading && loadError && (
        <div className="notice notice--error notice--row" role="alert">
          <span>{loadError}</span>
          <button className="btn btn--small" type="button" onClick={() => setReloadKey((k) => k + 1)}>
            Повторить
          </button>
        </div>
      )}

      {!loading && !loadError && bookings.length === 0 && (
        <div className="state">
          <p>У вас пока нет броней.</p>
          <Link className="btn btn--light btn--small" to="/">Выбрать комнату</Link>
        </div>
      )}

      {!loading && !loadError && bookings.length > 0 && (
        <ul className="records">
          {bookings.map((booking) => (
            <li
              className={`record${booking.status === 'cancelled' ? ' record--muted' : ''}`}
              key={booking.id}
            >
              <div className="record__main">
                <h2 className="record__title">{booking.roomName}</h2>
                <p className="record__meta">
                  {formatDate(booking.date)} · {slotLabel(booking.slot)}
                </p>
                {booking.purpose && <p className="record__note">{booking.purpose}</p>}
              </div>
              <div className="record__side">
                <span className="record__status">{statusLabel(booking.status)}</span>
                {booking.status === 'active' && (
                  <button
                    className="btn btn--light btn--small"
                    type="button"
                    disabled={cancellingId !== null}
                    onClick={() => cancel(booking.id)}
                  >
                    {cancellingId === booking.id ? 'Отменяем…' : 'Отменить'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
