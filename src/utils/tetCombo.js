/**
 * Combo Tết giảm 30% — cùng các ngày TET_DAYS trong pricing.js.
 * Khách bấm ngày nào trong kỳ nghỉ cũng được (ô lịch giữ ngày khách chọn), nhưng
 * khoảng thuê thật (giá, máy trống, đơn) luôn nới ra trọn combo: nhận 9h 28 Tết (4/2)
 * → trả 9h Mùng 4 (9/2) — xem expandToTetCombo, gọi trong computeAvailabilityRange.
 */

import { hasTetDays } from "./pricing";

const COMBO_DATES = [
  "2027-02-04",
  "2027-02-05",
  "2027-02-06",
  "2027-02-07",
  "2027-02-08",
];

export const TET_COMBO_NOTICE =
  "Combo Tết giảm 30%: nhận 9h 4/2 (28 Tết) → trả 9h 9/2 (Mùng 4). Giá máy đã áp dụng.";

export const TET_COMBO_FROM = new Date(2027, 1, 4, 9, 0, 0, 0);
export const TET_COMBO_TO = new Date(2027, 1, 9, 9, 0, 0, 0);
const COMBO_FROM = TET_COMBO_FROM;
const COMBO_TO = TET_COMBO_TO;

/**
 * Khoảng thuê có ngày tính phí trong Tết → nới ra phủ trọn combo (giữ phần khách
 * chọn dư ra ngoài combo). Combo đã bắt đầu thì không lùi giờ nhận về quá khứ.
 */
export function expandToTetCombo(fromDateTime, toDateTime, nowMs = Date.now()) {
  if (!fromDateTime || !toDateTime) return { fromDateTime, toDateTime };
  if (!hasTetDays(fromDateTime, toDateTime)) return { fromDateTime, toDateTime };
  const from =
    COMBO_FROM.getTime() < fromDateTime.getTime() && COMBO_FROM.getTime() >= nowMs
      ? new Date(COMBO_FROM)
      : fromDateTime;
  const to = COMBO_TO.getTime() > toDateTime.getTime() ? new Date(COMBO_TO) : toDateTime;
  return { fromDateTime: from, toDateTime: to };
}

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
