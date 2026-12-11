import React from "react";
import { CalendarDays, ChevronDown, MapPin, Navigation, PencilLine } from "lucide-react";
import CatalogModelFilterToggle from "./CatalogModelFilterToggle";
import { BRANCHES } from "../../data/bookingConstants";
import { formatPriceK } from "../../utils/bookingHelpers";
import { FALLBACK_IMG } from "../../constants/catalog";
import { withTetDayLabel } from "../../utils/tetDayLabel";
import { TET_COMBO_NOTICE, rangeTouchesTetCombo } from "../../utils/tetCombo";

const WEEKDAY_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function isValidDate(d) {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

function formatHour(d) {
  const m = d.getMinutes();
  return m ? `${d.getHours()}h${String(m).padStart(2, "0")}` : `${d.getHours()}h`;
}

function dayPeriod(d) {
  const h = d.getHours();
  if (h < 11) return "sáng";
  if (h < 13) return "trưa";
  if (h < 18) return "chiều";
  return "tối";
}

function formatDay(d) {
  return withTetDayLabel(d, `${WEEKDAY_VI[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`);
}

function formatDuration(from, to) {
  const hours = Math.round((to - from) / 3600000);
  if (hours <= 0) return "";
  if (hours < 24) return `${hours} tiếng`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest ? `${days} ngày ${rest} tiếng` : `${days} ngày`;
}

/**
 * Lịch thuê + chi nhánh gọn 2 dòng (dùng chung cho link shop gửi và khách tự chọn lịch).
 * Giữ phần đầu catalog thấp để máy hiện ngay trong màn hình đầu.
 */
export function CatalogScheduleStrip({
  pickupReturnSummary,
  rangeFrom,
  rangeTo,
  branchId,
  branchLabel,
  onChangeTime,
  onChangeBranch,
  durationLabel,
  altHint,
}) {
  const branchInfo = BRANCHES.find((b) => b.id === branchId);
  const branch = String(branchLabel || branchInfo?.label || "")
    .replace(/^FAO\s*/i, "")
    .trim();
  const hasRange = isValidDate(rangeFrom) && isValidDate(rangeTo) && rangeTo > rangeFrom;
  const duration = durationLabel || (hasRange ? formatDuration(rangeFrom, rangeTo) : "");
  const edit =
    "shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-bold text-[#E85C9C] active:bg-[#fff0f7] touch-manipulation";
  const when = (d) => (
    <span className="whitespace-nowrap">
      <b className="font-black text-[#1f1f1f]">
        {formatHour(d)} {dayPeriod(d)}
      </b>{" "}
      <span className="text-[#8a847f]">{formatDay(d)}</span>
    </span>
  );
  return (
    <div className="px-3 py-1.5 text-[12.5px] leading-tight text-[#55504b]">
      <div className="flex min-h-[34px] items-center gap-2">
        <CalendarDays size={14} className="shrink-0 text-[#E85C9C]" aria-hidden />
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          {hasRange ? (
            <>
              {when(rangeFrom)}
              <span className="text-[#c9a3b6]" aria-hidden>→</span>
              {when(rangeTo)}
              {duration ? (
                <span className="hidden rounded-full bg-[#fff0f7] px-1.5 py-px text-[10.5px] font-bold text-[#E85C9C] min-[420px]:inline">
                  {duration}
                </span>
              ) : null}
            </>
          ) : (
            <b className="font-black text-[#1f1f1f]">{pickupReturnSummary}</b>
          )}
        </div>
        {onChangeTime ? (
          <button type="button" onClick={onChangeTime} className={edit} aria-label="Đổi lịch thuê">
            <PencilLine size={11} />
            Đổi
          </button>
        ) : null}
      </div>
      {rangeTouchesTetCombo(rangeFrom, rangeTo) ? (
        <p className="mt-1 pl-[22px] text-[11.5px] font-bold leading-snug text-[#c9185b]">
          {TET_COMBO_NOTICE}
        </p>
      ) : null}
      {branch ? (
        <div className="flex min-h-[34px] items-center gap-2 border-t border-dashed border-[#f3dbe6]">
          <MapPin size={14} className="shrink-0 text-[#E85C9C]" aria-hidden />
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <b className="truncate font-black text-[#1f1f1f]">FAO {branch}</b>
            {branchInfo?.mapUrl ? (
              <a
                href={branchInfo.mapUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Chỉ đường"
                className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-semibold text-[#8a847f] underline decoration-[#e6d6dd] underline-offset-2"
              >
                <Navigation size={10} />
                {altHint ? null : "Chỉ đường"}
              </a>
            ) : null}
            {altHint ? (
              <button
                type="button"
                onClick={altHint.onClick}
                className="inline-flex min-w-0 items-center gap-0.5 truncate rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800 ring-1 ring-sky-200 touch-manipulation"
              >
                <span className="truncate">{altHint.label}</span>
                <span aria-hidden>→</span>
              </button>
            ) : null}
          </div>
          {onChangeBranch ? (
            <button type="button" onClick={onChangeBranch} className={edit} aria-label="Đổi chi nhánh">
              <PencilLine size={11} />
              Đổi
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Khách mở link catalog do shop gửi (availability=1) — lịch đã chọn sẵn + máy shop gửi
 * bấm đặt ngay. Gọn cho mobile: 1 dòng lịch, danh sách máy, nút cuộn xuống xem thêm.
 * `picks`: [{ key, label, img, original, discounted, available, onBook }].
 */
export default function CatalogCuratedScheduleBanner({
  pickupReturnSummary,
  branchLabel,
  branchId,
  rangeFrom,
  rangeTo,
  picks = [],
  picksLoadingCount = 0,
  moreCount = 0,
  onSeeMore,
  onChangeTime,
  onChangeBranch,
  catalogViewAllDevices,
  onViewSelectedModels,
  onViewAllModels,
  modelFilterSelectedLabel,
  altHint,
}) {
  if (!pickupReturnSummary) return null;

  return (
    <section
      className="mb-3 overflow-hidden rounded-xl border border-[#f6dbe7] bg-white"
      aria-label="Lịch thuê shop đã chọn"
    >
      <CatalogScheduleStrip
        pickupReturnSummary={pickupReturnSummary}
        rangeFrom={rangeFrom}
        rangeTo={rangeTo}
        branchId={branchId}
        branchLabel={branchLabel}
        onChangeTime={onChangeTime}
        onChangeBranch={onChangeBranch}
        altHint={altHint}
      />

      {!picks.length && picksLoadingCount > 0 ? (
        <div className="px-3.5 pb-1 pt-2.5" role="status" aria-label="Đang tải máy shop gửi">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#a3a09d]">
            Máy shop gửi bạn
          </p>
          <ul className="divide-y divide-[#f3eef0]">
            {Array.from({ length: Math.min(picksLoadingCount, 3) }, (_, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5" aria-hidden>
                <div className="fao-skeleton h-11 w-11 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="fao-skeleton h-3.5 w-3/5 rounded" />
                  <div className="fao-skeleton h-3.5 w-2/5 rounded" />
                </div>
                <div className="fao-skeleton h-9 w-14 shrink-0 rounded-xl" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {picks.length ? (
        <div className="px-3.5 pb-1 pt-2.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#a3a09d]">
            Máy shop gửi bạn
          </p>
          <ul className="divide-y divide-[#f3eef0]">
            {picks.map((p) => (
              <li
                key={p.key}
                className={`flex items-center gap-3 py-2.5 ${
                  p.available || p.checking || p.onSwitchBranch ? "" : "opacity-60"
                }`}
              >
                <img
                  src={p.img || FALLBACK_IMG}
                  alt=""
                  className={`h-11 w-11 shrink-0 rounded-lg bg-[#faf9f8] object-cover ${
                    p.available || p.checking ? "" : "opacity-50 grayscale"
                  }`}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = FALLBACK_IMG;
                  }}
                />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-[13px] font-bold text-[#1f1f1f]">{p.label}</p>
                  {p.available && p.discounted > 0 ? (
                    <p className="flex items-baseline gap-1.5 tabular-nums">
                      <span className="text-[14.5px] font-black text-[#E85C9C]">
                        {formatPriceK(p.discounted)}
                      </span>
                      {p.original > p.discounted ? (
                        <span className="text-[11px] text-[#b5b0ab] line-through">
                          {formatPriceK(p.original)}
                        </span>
                      ) : null}
                    </p>
                  ) : p.checking ? (
                    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#b07a97]">
                      <span className="h-2.5 w-2.5 shrink-0 animate-spin rounded-full border-[1.5px] border-[#f0c3da] border-t-[#E85C9C]" />
                      Đang kiểm tra lịch trống…
                    </p>
                  ) : (
                    <p className="text-[12px] font-semibold text-[#a3a09d]">
                      {p.unavailableNote || "Hết máy giờ này"}
                    </p>
                  )}
                </div>
                {p.checking ? (
                  <div className="fao-skeleton h-9 w-14 shrink-0 rounded-xl" aria-hidden />
                ) : p.available ? (
                  <button
                    type="button"
                    onClick={p.onBook}
                    className="shrink-0 rounded-xl bg-[#E85C9C] px-4 py-2 text-[13px] font-bold text-white shadow-[0_4px_12px_rgba(232,92,156,0.28)] active:scale-[0.97] touch-manipulation"
                  >
                    Đặt
                  </button>
                ) : p.onSwitchBranch ? (
                  <button
                    type="button"
                    onClick={p.onSwitchBranch}
                    className="shrink-0 rounded-xl px-3 py-1.5 text-[12px] font-bold text-[#E85C9C] ring-1 ring-[#ffd3e7] active:scale-[0.97] touch-manipulation"
                  >
                    {p.switchLabel}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {onSeeMore ? (
        <button
          type="button"
          onClick={onSeeMore}
          className="flex w-full items-center justify-center gap-1.5 border-t border-[#f3eef0] bg-[#fffafc] py-2 text-[12px] font-bold text-[#55504b] transition-colors active:bg-[#fff0f6] touch-manipulation"
        >
          {moreCount > 0 ? `Xem thêm ${moreCount} máy khác còn trống` : "Xem thêm máy khác"}
          <ChevronDown size={14} className="text-[#E85C9C]" />
        </button>
      ) : null}

      {modelFilterSelectedLabel && onViewSelectedModels && onViewAllModels ? (
        <div className="border-t border-[#f3eef0] px-3.5 py-3">
          <CatalogModelFilterToggle
            selectedLabel={modelFilterSelectedLabel}
            viewAll={!!catalogViewAllDevices}
            onViewSelected={onViewSelectedModels}
            onViewAll={onViewAllModels}
            className="w-full sm:w-auto"
          />
        </div>
      ) : null}
    </section>
  );
}
