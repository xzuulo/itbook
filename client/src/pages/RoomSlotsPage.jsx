import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { isSlotPast, maxDateStr, todayStr } from '../lib/format.js';
import { useAuth } from '../store/auth.js';

export function RoomSlotsPage() {
  const { id } = useParams();
  const token = useAuth((s) => s.token);
  const [date, setDate] = useState(todayStr());
  const [room, setRoom] = useState(null);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [purpose, setPurpose] = useState('');
  const [bookingSlot, setBookingSlot] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!date) {
      setLoading(false);
      setSlots([]);
      setLoadError('');
      return undefined;
    }

    let ignore = false;
    setLoading(true);
    setLoadError('');

    Promise.all([
      api(`/api/rooms/${id}`, { token }),
      api(`/api/rooms/${id}/slots?date=${encodeURIComponent(date)}`, { token }),
    ])
      .then(([roomData, slotData]) => {
        if (ignore) return;
        setRoom(roomData);
        setSlots(slotData);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message || 'Не удалось загрузить расписание');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => { ignore = true; };
  }, [id, date, token, reloadKey]);

  function onDateChange(e) {
    setDate(e.target.value);
    setActionError('');
    setMessage('');
  }

  async function book(slot) {
    if (bookingSlot !== null) return;
    setActionError('');
    setMessage('');
    setBookingSlot(slot.slot);
    try {
      await api('/api/bookings', {
        method: 'POST',
        token,
        body: {
          roomId: Number(id),
          date,
          slot: slot.slot,
          purpose: purpose.trim(),
        },
      });
      setMessage(`Слот ${slot.label} забронирован.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message || 'Не удалось забронировать слот');
      if (err.status === 409) setReloadKey((k) => k + 1);
    } finally {
      setBookingSlot(null);
    }
  }

  const today = todayStr();
  const maxDate = maxDateStr();

  return (
    <section>
      <p className="back"><Link to="/">← Все комнаты</Link></p>

      <div className="page-head">
        <h1>{room?.name || 'Расписание комнаты'}</h1>
        {room && (
          <p>
            Этаж {room.floor} · до {room.capacity} чел.
            {room.description ? ` · ${room.description}` : ''}
          </p>
        )}
      </div>

      <div className="booking-toolbar">
        <input
          className="field field--date"
          type="date"
          aria-label="Дата"
          value={date}
          min={today}
          max={maxDate}
          onChange={onDateChange}
          required
        />
        <input
          className="field field--purpose"
          type="text"
          name="purpose"
          placeholder="Цель брони (необязательно)"
          aria-label="Цель брони"
          maxLength={200}
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
        />
      </div>

      {actionError && <p className="notice notice--error" role="alert">{actionError}</p>}
      {message && <p className="notice" role="status">{message}</p>}

      {!date && (
        <p className="state">Выберите дату, чтобы увидеть расписание.</p>
      )}

      {date && loadError && !loading && (
        <div className="notice notice--error notice--row" role="alert">
          <span>{loadError}</span>
          <button className="btn btn--small" type="button" onClick={() => setReloadKey((k) => k + 1)}>
            Повторить
          </button>
        </div>
      )}

      {date && loading && <p className="state" role="status">Загрузка слотов…</p>}

      {date && !loading && !loadError && slots.length === 0 && (
        <p className="state">На эту дату слотов нет.</p>
      )}

      {date && !loading && !loadError && slots.length > 0 && (
        <ul className="slots">
          {slots.map((slot) => {
            const past = isSlotPast(date, slot.slot);
            const mine = slot.status === 'busy' && slot.isMine;
            const busy = slot.status === 'busy' && !slot.isMine;
            const free = slot.status === 'free' && !past;
            const isBooking = bookingSlot === slot.slot;

            let modifier = ' slot--free';
            let statusText = '';
            if (mine) {
              modifier = ' slot--mine';
              statusText = 'Ваша бронь';
            } else if (busy) {
              modifier = ' slot--busy';
              statusText = 'Занято';
            } else if (past) {
              modifier = ' slot--past';
              statusText = 'Время прошло';
            }

            return (
              <li className={`slot${modifier}`} key={slot.slot}>
                <span className="slot__time">{slot.label}</span>
                {free ? (
                  <button
                    className="btn btn--dark btn--small"
                    type="button"
                    disabled={bookingSlot !== null}
                    onClick={() => book(slot)}
                  >
                    {isBooking ? 'Бронируем…' : 'Забронировать'}
                  </button>
                ) : (
                  <span className="slot__status">{statusText}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
