const pad = (value) => String(value).padStart(2, '0');

function toDateStr(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayStr() {
  return toDateStr(new Date());
}

export function maxDateStr() {
  const date = new Date();
  date.setDate(date.getDate() + 14);
  return toDateStr(date);
}

export function formatDate(value) {
  if (!value) return '';
  const [year, month, day] = String(value).split('-');
  if (!year || !month || !day) return value;
  return `${day}.${month}.${year}`;
}

export function slotLabel(slot) {
  const hour = Number(slot);
  return `${pad(hour)}:00–${pad(hour + 1)}:00`;
}

const STATUS_LABELS = {
  active: 'Активна',
  cancelled: 'Отменена',
};

export function statusLabel(status) {
  return STATUS_LABELS[status] || status;
}

export function isSlotPast(date, slot) {
  return date === todayStr() && Number(slot) <= new Date().getHours();
}
