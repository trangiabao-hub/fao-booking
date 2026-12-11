/**
 * Combo Tết giảm 30% — cùng các ngày TET_DAYS trong pricing.js.
 * Nhận 9h 28 Tết (4/2), trả 9h Mùng 4 (9/2) thì tính phí 28 Tết đến Mùng 3.
 */

const COMBO_DATES = [
  "2027-02-04",
  "2027-02-05",
  "2027-02-06",
  "2027-02-07",
  "2027-02-08",
];

export const TET_COMBO_NOTICE =
  "Combo Tết giảm 30% từ 28 Tết đến Mùng 3 (4/2–8/2). Nhận 9h 4/2, trả 9h 9/2.";

function startOfDay(value) {
  if (!value) return null;
  const date = value instanceof Date ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

function iso(date) {
  const day = startOfDay(date);
  if (!day) return "";
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const d = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${d}`;
}

export function isTetComboDay(value) {
  return COMBO_DATES.includes(iso(value));
}

function daySpan(date, endDate) {
  const start = startOfDay(date);
  const end = startOfDay(endDate);
  if (!start || !end) return 0;
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

/** Chọn đúng 1 ngày trong combo thì mở cả lịch 28 Tết → trả sáng Mùng 4. */
export function tetComboPrefsFromSingleDay(date, endDate) {
  if (!isTetComboDay(date)) return null;
  const span = endDate ? daySpan(date, endDate) : 0;
  if (span < 0 || span > 1) return null;
  return {
    date: new Date(2027, 1, 4),
    endDate: new Date(2027, 1, 9),
    durationType: "ONE_DAY",
    timeFrom: "09:00",
    timeTo: "09:00",
    pickupType: "MORNING",
    pickupSlot: "09:00",
  };
}

export function rangeTouchesTetCombo(fromDate, toDate) {
  const start = startOfDay(fromDate);
  const end = startOfDay(toDate) || start;
  if (!start) return false;
  const cursor = new Date(start);
  let safety = 0;
  while (cursor.getTime() <= end.getTime()) {
    if (isTetComboDay(cursor)) return true;
    cursor.setDate(cursor.getDate() + 1);
    if (++safety > 400) break;
  }
  return false;
}
