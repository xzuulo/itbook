import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { formatDate, slotLabel, statusLabel } from '../lib/format.js';
import { useAuth } from '../store/auth.js';

export function AdminBookingsPage() {
  const token = useAuth((s) => s.token);
  const [date, setDate] = useState('');
  const [roomId, setRoomId] = useState('');
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    api('/api/rooms', { token })
      .then((data) => {
        if (!ignore) setRooms(data);
      })
      .catch(() => {});
    return () => { ignore = true; };
  }, [token]);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setLoadError('');

    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (roomId) params.set('roomId', roomId);
    const qs = params.toString();

    api(`/api/bookings${qs ? `?${qs}` : ''}`, { token })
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
  }, [token, date, roomId, reloadKey]);

  function onDateChange(e) {
    setDate(e.target.value);
    setActionError('');
    setMessage('');
  }

  function onRoomChange(e) {
    setRoomId(e.target.value);
    setActionError('');
    setMessage('');
  }

  function resetFilters() {
    setDate('');
    setRoomId('');
    setActionError('');
    setMessage('');
  }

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

  const hasFilters = Boolean(date || roomId);

  return (
    <section>
      <div className="page-head">
        <h1>Админ: брони</h1>
        <p>Все брони пользователей. Их можно отфильтровать по дате или комнате и отменить любую активную бронь.</p>
      </div>

      <div className="filters filters--fixed">
        <input
          className="field"
          type="date"
          aria-label="Дата"
          value={date}
          onChange={onDateChange}
        />
        <select
          className="field"
          aria-label="Комната"
          value={roomId}
          onChange={onRoomChange}
        >
          <option value="">Все комнаты</option>
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>{room.name}</option>
          ))}
        </select>
        {hasFilters && (
          <button className="btn btn--light" type="button" onClick={resetFilters}>
            Сбросить
          </button>
        )}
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
        <p className="state">
          {hasFilters ? 'По выбранным фильтрам броней нет.' : 'Броней пока нет.'}
        </p>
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
                  {formatDate(booking.date)} · {slotLabel(booking.slot)} · {booking.userName}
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
