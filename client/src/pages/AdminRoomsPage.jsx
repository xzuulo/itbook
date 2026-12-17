import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../store/auth.js';

const EMPTY = { name: '', capacity: '', floor: '', description: '' };

export function AdminRoomsPage() {
  const token = useAuth((s) => s.token);
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setLoadError('');

    api('/api/rooms', { token })
      .then((data) => {
        if (!ignore) setRooms(data);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message || 'Не удалось загрузить комнаты');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => { ignore = true; };
  }, [token, reloadKey]);

  function onFieldChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function createRoom(e) {
    e.preventDefault();
    if (creating) return;
    setActionError('');
    setMessage('');
    setCreating(true);
    try {
      await api('/api/rooms', {
        method: 'POST',
        token,
        body: {
          name: form.name.trim(),
          capacity: Number(form.capacity),
          floor: Number(form.floor),
          description: form.description.trim(),
        },
      });
      setForm(EMPTY);
      setMessage('Комната создана.');
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message || 'Не удалось создать комнату');
    } finally {
      setCreating(false);
    }
  }

  async function removeRoom(room) {
    if (busyId !== null || uploadingId !== null) return;
    setActionError('');
    setMessage('');
    setBusyId(room.id);
    try {
      await api(`/api/rooms/${room.id}`, { method: 'DELETE', token });
      setMessage(`Комната «${room.name}» удалена.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message || 'Не удалось удалить комнату');
    } finally {
      setBusyId(null);
    }
  }

  async function uploadPhoto(room, file) {
    setActionError('');
    setMessage('');
    setUploadingId(room.id);
    try {
      const data = new FormData();
      data.append('photo', file);
      await api(`/api/rooms/${room.id}/photo`, {
        method: 'POST',
        token,
        form: data,
      });
      setMessage(`Фото для «${room.name}» загружено.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message || 'Не удалось загрузить фото');
    } finally {
      setUploadingId(null);
    }
  }

  function onPhotoChange(e, room) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) uploadPhoto(room, file);
  }

  return (
    <section>
      <div className="page-head">
        <h1>Админ: комнаты</h1>
        <p>Добавляйте аудитории, загружайте фото и убирайте комнаты из каталога.</p>
      </div>

      <form className="panel" onSubmit={createRoom}>
        <h2>Новая комната</h2>
        <div className="form-row">
          <input
            className="field"
            name="name"
            placeholder="Название"
            aria-label="Название"
            minLength={2}
            maxLength={100}
            value={form.name}
            onChange={onFieldChange}
            required
          />
          <input
            className="field field--short"
            name="capacity"
            type="number"
            min="1"
            max="500"
            placeholder="Мест"
            aria-label="Вместимость"
            value={form.capacity}
            onChange={onFieldChange}
            required
          />
          <input
            className="field field--short"
            name="floor"
            type="number"
            min="0"
            max="20"
            placeholder="Этаж"
            aria-label="Этаж"
            value={form.floor}
            onChange={onFieldChange}
            required
          />
          <input
            className="field"
            name="description"
            placeholder="Описание"
            aria-label="Описание"
            maxLength={1000}
            value={form.description}
            onChange={onFieldChange}
          />
          <button className="btn btn--dark" type="submit" disabled={creating}>
            {creating ? 'Создаём…' : 'Создать'}
          </button>
        </div>
      </form>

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

      {!loading && !loadError && rooms.length === 0 && (
        <p className="state">Активных комнат пока нет. Добавьте первую.</p>
      )}

      {!loading && !loadError && rooms.length > 0 && (
        <ul className="records">
          {rooms.map((room) => (
            <li className="record" key={room.id}>
              <div className="record__main">
                <h2 className="record__title">{room.name}</h2>
                <p className="record__meta">Этаж {room.floor} · до {room.capacity} чел.</p>
                {room.description && <p className="record__note">{room.description}</p>}
                {room.photoUrl && (
                  <img
                    className="record__photo"
                    src={room.photoUrl}
                    alt={`Фото: ${room.name}`}
                    loading="lazy"
                  />
                )}
              </div>
              <div className="record__side">
                <label className={`btn btn--light btn--small file-btn${uploadingId === room.id ? ' file-btn--busy' : ''}`}>
                  {uploadingId === room.id ? 'Загружаем…' : room.photoUrl ? 'Заменить фото' : 'Фото'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingId !== null}
                    onChange={(e) => onPhotoChange(e, room)}
                    aria-label={`Загрузить фото для «${room.name}»`}
                  />
                </label>
                <button
                  className="btn btn--light btn--small"
                  type="button"
                  disabled={busyId !== null || uploadingId !== null}
                  onClick={() => removeRoom(room)}
                >
                  {busyId === room.id ? 'Удаляем…' : 'Удалить'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
