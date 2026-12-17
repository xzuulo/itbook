import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../store/auth.js';

const EMPTY_FILTERS = { q: '', capacity: '', floor: '' };

export function RoomsPage() {
  const token = useAuth((s) => s.token);
  const [rooms, setRooms] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [applied, setApplied] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const hasFilters = Boolean(applied.q || applied.capacity !== '' || applied.floor !== '');

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (applied.q) params.set('q', applied.q);
    if (applied.capacity !== '') params.set('capacity', applied.capacity);
    if (applied.floor !== '') params.set('floor', applied.floor);
    const qs = params.toString();

    api(`/api/rooms${qs ? `?${qs}` : ''}`, { token })
      .then((data) => {
        if (!ignore) setRooms(data);
      })
      .catch((err) => {
        if (!ignore) setError(err.message || 'Не удалось загрузить комнаты');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => { ignore = true; };
  }, [token, applied, reloadKey]);

  function updateFilter(name, value) {
    setFilters((prev) => ({ ...prev, [name]: value }));
  }

  function onSubmit(e) {
    e.preventDefault();
    setApplied({
      q: filters.q.trim(),
      capacity: filters.capacity,
      floor: filters.floor,
    });
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  }

  return (
    <section>
      <div className="page-head">
        <h1>Аудитории и переговорные</h1>
        <p>Найдите свободную комнату и выберите удобное время.</p>
      </div>

      <form className="filters" onSubmit={onSubmit}>
        <input
          className="field field--search"
          type="search"
          name="q"
          placeholder="Поиск по названию или описанию"
          aria-label="Поиск по названию или описанию"
          maxLength={100}
          value={filters.q}
          onChange={(e) => updateFilter('q', e.target.value)}
        />
        <input
          className="field field--narrow"
          type="number"
          name="capacity"
          min="0"
          max="500"
          inputMode="numeric"
          placeholder="Мест от"
          aria-label="Минимальная вместимость"
          value={filters.capacity}
          onChange={(e) => updateFilter('capacity', e.target.value)}
        />
        <input
          className="field field--narrow"
          type="number"
          name="floor"
          min="0"
          max="20"
          inputMode="numeric"
          placeholder="Этаж"
          aria-label="Этаж"
          value={filters.floor}
          onChange={(e) => updateFilter('floor', e.target.value)}
        />
        <div className="filters__actions">
          <button className="btn btn--dark" type="submit">Найти</button>
          <button className="btn btn--light" type="button" onClick={resetFilters}>Сбросить</button>
        </div>
      </form>

      {loading && <p className="state" role="status">Загрузка…</p>}

      {!loading && error && (
        <div className="notice notice--error notice--row" role="alert">
          <span>{error}</span>
          <button className="btn btn--small" type="button" onClick={() => setReloadKey((k) => k + 1)}>
            Повторить
          </button>
        </div>
      )}

      {!loading && !error && rooms.length === 0 && (
        <div className="state">
          <p>{hasFilters ? 'По вашему запросу ничего не найдено.' : 'Активных комнат пока нет.'}</p>
          {hasFilters && (
            <button className="btn btn--light btn--small" type="button" onClick={resetFilters}>
              Сбросить фильтры
            </button>
          )}
        </div>
      )}

      {!loading && !error && rooms.length > 0 && (
        <ul className="rooms">
          {rooms.map((room) => (
            <li className="room" key={room.id}>
              {room.photoUrl && (
                <img className="room__photo" src={room.photoUrl} alt="" loading="lazy" />
              )}
              <div className="room__body">
                <h2 className="room__name">
                  <Link to={`/rooms/${room.id}`}>{room.name}</Link>
                </h2>
                <p className="room__meta">Этаж {room.floor} · до {room.capacity} чел.</p>
                {room.description && <p className="room__description">{room.description}</p>}
              </div>
              <Link
                className="btn btn--light room__action"
                to={`/rooms/${room.id}`}
                aria-label={`Выбрать время: ${room.name}`}
              >
                Выбрать время
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
