/**
 * Nhãn ngày Tết Đinh Mùi 2027, từ 28 Tết (04/02) đến Mùng 10 (15/02).
 * Mùng 1 = 06/02/2027. Tháng Chạp năm Bính Ngọ có 29 ngày, không có 30 Tết.
 */

const TET_MUNG_1 = new Date(2027, 1, 6);
const TET_MONTH_LAST_DAY = 29;
const LABEL_FROM_OFFSET = -2;
const LABEL_TO_OFFSET = 9;

function toLocalDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value.toDate === "function") {
    const date = value.toDate();
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  }
  if (typeof value.year === "function" && typeof value.month === "function") {
    const year = value.year();
    const month = value.month();
    const day = value.date();
    if (![year, month, day].every((n) => Number.isFinite(n))) return null;
    return new Date(year, month, day);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function dayOffsetFromMung1(value) {
  const date = toLocalDate(value);
  if (!date) return null;
  const cur = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const base = new Date(
    TET_MUNG_1.getFullYear(),
    TET_MUNG_1.getMonth(),
    TET_MUNG_1.getDate(),
  );
  return Math.round((cur.getTime() - base.getTime()) / 86400000);
}

/** "28 Tết", "29 Tết", "Mùng 1", "Mùng 2"… hoặc null ngoài khoảng Tết. */
export function getTetDayLabel(value) {
  const diff = dayOffsetFromMung1(value);
  if (diff == null || diff < LABEL_FROM_OFFSET || diff > LABEL_TO_OFFSET) {
    return null;
  }
  if (diff >= 0) return `Mùng ${diff + 1}`;
  return `${TET_MONTH_LAST_DAY + diff + 1} Tết`;
}

/** Giữ nguyên chữ ngày, thêm " · 28 Tết" khi ngày nằm trong Tết. */
export function withTetDayLabel(value, text) {
  if (!text) return text || "";
  const label = getTetDayLabel(value);
  return label ? `${text} · ${label}` : text;
}
