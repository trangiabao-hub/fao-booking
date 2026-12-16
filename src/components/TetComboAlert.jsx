import React from "react";
import { ArrowRight, Gift } from "lucide-react";
import { getTetDayLabel } from "../utils/tetDayLabel";
import { TET_COMBO_FROM, TET_COMBO_TO } from "../utils/tetCombo";

const WEEKDAY_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function toDate(value) {
  const d = value instanceof Date ? value : value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

const dm = (d) => `${d.getDate()}/${d.getMonth() + 1}`;

/** "6/2 – 7/2" + "Mùng 1 – Mùng 2" từ ngày khách bấm. */
function pickedParts(pickedFrom, pickedTo) {
  const from = toDate(pickedFrom);
  if (!from) return null;
  const to = toDate(pickedTo);
  const same = !to || dm(to) === dm(from);
  const lunarFrom = getTetDayLabel(from);
  const lunarTo = same ? null : getTetDayLabel(to);
  return {
    solar: same ? dm(from) : `${dm(from)} – ${dm(to)}`,
    lunar: [lunarFrom, lunarTo].filter(Boolean).join(" – "),
  };
}

function ComboEnd({ kind, date }) {
  return (
    <div className="min-w-0 flex-1 rounded-lg bg-white/90 px-2.5 py-2 ring-1 ring-[#cfe8ee]">
      <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#5b8f9b]">{kind}</p>
      <p className="mt-0.5 text-[14px] font-black leading-tight text-[#0c4250]">
        {date.getHours()}h · {WEEKDAY_VI[date.getDay()]} {dm(date)}
      </p>
      <p className="text-[11.5px] font-semibold text-[#2f7383]">{getTetDayLabel(date)}</p>
    </div>
  );
}

/**
 * Thẻ báo shop nghỉ Tết khi lịch khách chọn chạm Tết + gợi ý combo Tết (giá đã áp dụng).
 */
export default function TetComboAlert({ pickedFrom, pickedTo, className = "" }) {
  const picked = pickedParts(pickedFrom, pickedTo);
  return (
    <div
      role="status"
      className={`rounded-xl border border-[#cfe8ee] bg-gradient-to-br from-[#e8f5f8] to-[#f5fbfc] p-3 text-[#0c4250] ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#e0457f] ring-1 ring-[#f3cadb]">
          <Gift size={16} strokeWidth={2.4} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-black leading-snug">
            {picked ? (
              <>
                Ngày {picked.solar}
                {picked.lunar ? (
                  <span className="font-semibold text-[#2f7383]"> ({picked.lunar})</span>
                ) : null}{" "}
                shop nghỉ Tết
              </>
            ) : (
              "Shop nghỉ Tết"
            )}
          </p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-[#2f6470]">
            Bạn tham khảo <b className="font-black text-[#0c4250]">Combo Tết</b> — giá máy đã áp dụng.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-[#e0457f] px-2 py-0.5 text-[12px] font-black text-white shadow-sm">
          −30%
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-1.5">
        <ComboEnd kind="Nhận máy" date={TET_COMBO_FROM} />
        <ArrowRight size={16} className="shrink-0 text-[#7fb3bf]" aria-hidden />
        <ComboEnd kind="Trả máy" date={TET_COMBO_TO} />
      </div>
    </div>
  );
}
