import React, { useCallback } from "react";
import { format, isValid } from "date-fns";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Bell, MapPin, MessageSquareText, ShoppingCart } from "lucide-react";
import { BRANCHES } from "../../data/bookingConstants";
import { TONAL_CARDS } from "../../data/tonalCards";
import { parseDeviceReleaseDate } from "../../utils/deviceReleaseDate";
import { formatTimeVi, formatTimeViFromString } from "../../utils/formatTimeVi";
import { withTetDayLabel } from "../../utils/tetDayLabel";
import { FALLBACK_IMG } from "../../constants/catalog";

/**
 * "Tonal" catalogue card: one uppercase name line, a giant model word behind the
 * cut-out, then price + two square icon actions.
 *
 * Colour rule (60-30-10): the shop UI is already pink, so cards sit on warm
 * cream and the brand pink is kept for the book action / selection only.
 * Sold out is a cool grey stripe so it never reads like a pale card.
 * Same props and states as ChicCard.
 */

const PINK = "#E85C9C";
const DEFAULT_TONE = { bg: "#f4f0ec", ink: "#2f2826" };
const BRAND_WORDS = /^(canon|fujifilm|fuji|sony|ricoh|dji|insta360|samsung|nikon|panasonic|lumix)\s+/i;

const vnd = (v) => `${Math.round(v || 0).toLocaleString("vi-VN")}đ`;

function deriveWord(name = "") {
  // Lenses: the focal length is the recognisable part ("LENS FUJINON XF 18-55MM" → "18-55").
  if (/^\s*(lens|len)\b/i.test(name)) {
    const zoom = name.match(/(\d{2,3})\s*-\s*(\d{2,3})\s*mm/i);
    if (zoom) return `${zoom[1]}-${zoom[2]}`;
    const prime = name.match(/(\d{2,3})\s*mm/i);
    if (prime) return `${prime[1]}MM`;
  }
  const first = name.replace(BRAND_WORDS, "").trim().split(/\s+/)[0] || name;
  return first.replace(/[^0-9A-Za-z]/g, "").toUpperCase().slice(0, 5);
}

function TonalCardInner({
  device,
  pricing,
  onQuickBook,
  onSuggestedQuickBook,
  onNotifyWaitlist,
  isSelected,
  onToggleSelect,
  cardAnchorId,
  isFocused,
  index = 0,
  crossBranchHint,
  onSwitchToBranch,
  selectAddLabel = "Thêm vào đơn",
  selectRemoveLabel = "Bỏ chọn",
  pickedLabel,
  feedbackHref,
}) {
  const art = TONAL_CARDS[device.modelKey];
  const tone = art || DEFAULT_TONE;
  const word = art?.word || deriveWord(device.displayName);
  const imgSrc = art?.cut || device.img || FALLBACK_IMG;
  const isCutout = !!art?.cut;
  const lensText = String(device.lens || "").trim();
  const lensMatch = lensText.match(/^(len(?:s)?(?:\s+kit)?)\s+(.+)$/i);
  const lensLabel = lensMatch ? (/kit/i.test(lensMatch[1]) ? "Len kit" : "Len") : "";
  const lensValue = lensMatch ? lensMatch[2] : lensText;
  /** Per-model width so every product shows at about the same visual size (see tonalCards `w`). */
  const fitW = isCutout && art?.w ? art.w : 0;

  const original = pricing?.original || 0;
  const discounted = pricing?.discounted || 0;
  const hasSaving = original > discounted;
  const billableDays = Math.max(1, pricing?.billableDays || 1);
  // Single-day price needs no unit (approved design). Multi-day / 6h prices are
  // totals, so the unit must stay or the number reads as a daily price.
  const unitLabel =
    pricing?.durationType === "SIX_HOURS"
      ? "/ 6 tiếng"
      : billableDays > 1
        ? `/ ${billableDays} ngày`
        : "";

  const branchShort =
    device.crossBranchOnly && device.primaryBookBranchId
      ? (BRANCHES.find((b) => b.id === device.primaryBookBranchId)?.label || "")
          .replace(/^FAO\s*/i, "")
          .trim()
      : "";

  const availabilityUnknown = device.availabilityUnknown === true;
  const isAvailable = availabilityUnknown || device.isAvailable !== false;
  const blockedBeforeRelease = device.blockedBeforeRelease === true;
  const releaseDay = blockedBeforeRelease ? parseDeviceReleaseDate(device) : null;
  const releaseLabel =
    releaseDay && isValid(releaseDay) ? format(releaseDay, "dd/MM/yyyy") : "—";

  const suggestedSlot = availabilityUnknown ? null : device.availabilitySuggestion || null;
  const sixHourChoicesList = suggestedSlot?.sixHourChoices || [];
  const hasSixHourChoices = sixHourChoicesList.length > 0;
  const shiftedHourLabel =
    suggestedSlot?.fromDateTime && isValid(suggestedSlot.fromDateTime)
      ? formatTimeVi(suggestedSlot.fromDateTime)
      : formatTimeViFromString(suggestedSlot?.timeFrom);
  const shiftMinutes = Number(suggestedSlot?.shiftMinutes);
  const shiftedBookLabel =
    Number.isFinite(shiftMinutes) && shiftMinutes !== 0
      ? shiftMinutes > 0
        ? `Đặt trễ hơn ${Math.abs(Math.round(shiftMinutes))}p`
        : `Đặt sớm hơn ${Math.abs(Math.round(shiftMinutes))}p`
      : shiftedHourLabel
        ? `Đặt nhận trả ${shiftedHourLabel}`
        : "";
  const hasShiftedOneDay =
    !!suggestedSlot && !!suggestedSlot.fromDateTime && !!suggestedSlot.toDateTime && !!shiftedBookLabel;
  const hasSuggestedSlot = !isAvailable && (hasSixHourChoices || hasShiftedOneDay);
  const hasCrossBranchEscape = crossBranchHint?.branches?.length > 0 && !device.crossBranchOnly;
  const showCrossBranchPrimaryButton =
    hasCrossBranchEscape &&
    !isAvailable &&
    !hasSuggestedSlot &&
    !blockedBeforeRelease &&
    typeof onSwitchToBranch === "function" &&
    !!crossBranchHint?.branches?.[0]?.branchId;
  const showWaitlist =
    !isAvailable &&
    !hasSixHourChoices &&
    !hasSuggestedSlot &&
    !blockedBeforeRelease &&
    !device.crossBranchOnly &&
    !hasCrossBranchEscape;

  const isSoldOut = !isAvailable && !blockedBeforeRelease;
  const canBook = isAvailable && !availabilityUnknown;
  const highlighted = isFocused || !!pickedLabel || isSelected;

  const handleQuickBook = useCallback(
    (e) => {
      e.stopPropagation();
      if (!isAvailable || availabilityUnknown) return;
      onQuickBook(device);
    },
    [device, isAvailable, availabilityUnknown, onQuickBook],
  );
  const handleSuggestedQuickBook = useCallback(
    (e) => {
      e.stopPropagation();
      if (hasShiftedOneDay) onSuggestedQuickBook?.(device);
    },
    [device, hasShiftedOneDay, onSuggestedQuickBook],
  );
  const handleSixHourChoice = useCallback(
    (e, key) => {
      e.stopPropagation();
      if (!isAvailable && hasSixHourChoices) onSuggestedQuickBook?.(device, key);
    },
    [device, isAvailable, hasSixHourChoices, onSuggestedQuickBook],
  );
  const handleToggleSelect = useCallback(
    (e) => {
      e.stopPropagation();
      if (!isAvailable || availabilityUnknown) return;
      onToggleSelect?.(device);
    },
    [device, isAvailable, availabilityUnknown, onToggleSelect],
  );
  const handleNotifyWaitlistClick = useCallback(
    (e) => {
      e.stopPropagation();
      onNotifyWaitlist?.(device);
    },
    [device, onNotifyWaitlist],
  );

  // Top-right status chip, replaces the old overlays on the photo.
  let tag = null;
  if (availabilityUnknown) tag = { text: "Đang kiểm tra…", dark: false };
  else if (blockedBeforeRelease) tag = { text: `Đặt từ ${releaseLabel}`, dark: true };
  else if (hasSuggestedSlot) tag = { text: "Không trống khung giờ", dark: true };
  else if (isSoldOut) tag = { text: "Không trống", dark: true };
  else if (pickedLabel) tag = { text: `${pickedLabel} ✓`, pink: true };
  else if (branchShort) tag = { text: `Chỉ có tại ${branchShort}`, dark: false };

  const cardStyle = isSoldOut
    ? {
        "--ink": "#6b6b6b",
        background: "repeating-linear-gradient(135deg,#e8e8e8 0 10px,#dfdfdf 10px 20px)",
      }
    : {
        "--ink": tone.ink,
        background: `radial-gradient(ellipse 75% 55% at 50% 50%, color-mix(in srgb, ${tone.bg} 70%, #fff) 0%, ${tone.bg} 80%)`,
      };
  const wordColor = isSoldOut ? "#d2d2d2" : `color-mix(in srgb, ${tone.bg} 88%, ${tone.ink})`;

  const iconBtn =
    "grid h-9 w-9 shrink-0 place-items-center border transition-colors duration-200 sm:h-10 sm:w-10";
  const lineBtn =
    "flex w-full items-center justify-between border-t border-[color-mix(in_srgb,var(--ink)_20%,transparent)] py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink)] transition-colors hover:text-[#E85C9C] sm:text-[11px]";
  // Máy bận: các nút còn bấm được phải nổi rõ trên nền sọc xám (nút đầu hồng đặc, còn lại trắng viền đậm).
  const busyBtn = (primary) =>
    `mb-[2.5cqw] flex w-full items-center justify-between gap-2 whitespace-nowrap border px-[3.5cqw] py-2.5 text-left text-[clamp(10.5px,5.6cqw,13px)] font-semibold tracking-[-0.01em] shadow-[0_2px_6px_rgba(0,0,0,0.08)] transition-colors ${
      primary
        ? "border-[#E85C9C] bg-[#E85C9C] text-white hover:bg-[#d43487]"
        : "border-[#2b2523] bg-white text-[#2b2523] hover:bg-[#2b2523] hover:text-white"
    }`;
  const actBtn = (i) => (isSoldOut ? busyBtn(i === 0) : lineBtn);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut", delay: Math.min(index * 0.025, 0.25) }}
      id={cardAnchorId}
      className={`group relative h-full select-none ${isSoldOut && !hasSuggestedSlot ? "cursor-not-allowed" : ""}`}
    >
      <div
        className="relative flex h-full flex-col text-[var(--ink)] [container-type:inline-size]"
        style={{
          ...cardStyle,
          outline: highlighted ? `1.5px solid ${PINK}` : "none",
          outlineOffset: "-1.5px",
        }}
      >
        {/* Art */}
        <div className="relative aspect-[5/4.6] overflow-hidden">
          <div
            title={device.displayName}
            className={`absolute left-[7cqw] top-[6.5cqw] z-20 ${tag ? "max-w-[44%]" : "max-w-[80%]"} truncate text-[max(9px,3.6cqw)] font-medium uppercase tracking-[0.24em] opacity-80`}
          >
            {device.displayName}
          </div>
          {tag ? (
            <div
              className={`absolute right-[5cqw] top-[5cqw] z-20 max-w-[46%] truncate px-[2cqw] py-[1.1cqw] text-[max(8px,3cqw)] font-semibold uppercase tracking-[0.08em] ${
                tag.pink ? "bg-[#E85C9C] text-white" : tag.dark ? "bg-[#2b2825] text-white" : "bg-white/70"
              }`}
            >
              {tag.text}
            </div>
          ) : null}
          <div
            aria-hidden
            className="absolute inset-x-0 top-[14cqw] whitespace-nowrap text-center font-['Oswald'] font-medium uppercase leading-[0.8]"
            style={{ fontSize: `${Math.min(46, 150 / Math.max(2, word.length))}cqw`, color: wordColor }}
          >
            {word}
          </div>
          <img
            src={imgSrc}
            alt={device.displayName}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = device.img || FALLBACK_IMG;
            }}
            style={fitW ? { width: `${fitW}cqw`, left: `${(100 - fitW) / 2}cqw` } : undefined}
            className={`absolute bottom-[3%] ${fitW ? "h-auto" : "left-[8%] h-[50%] w-[84%]"} object-contain object-bottom transition-transform duration-500 ${
              isCutout ? "drop-shadow-[0_3cqw_3cqw_rgba(20,15,10,0.28)]" : "mix-blend-multiply"
            } ${isSoldOut ? "opacity-45 grayscale" : "group-hover:-translate-y-[1.5cqw]"} ${
              availabilityUnknown ? "opacity-70" : ""
            }`}
          />
        </div>

        {/* Lens caption (device.lens from the admin): same micro type as the name line on top,
            so the card reads name → art → lens → price. Keeps its height when empty so buttons line up. */}
        <div
          title={lensText || undefined}
          className={`mx-[7cqw] mt-auto flex min-h-[max(15px,5.6cqw)] items-baseline gap-[1.6cqw] whitespace-nowrap pb-[2.8cqw] pt-[3.2cqw] text-[max(9px,3.4cqw)] uppercase leading-none tracking-[0.16em] ${
            isSoldOut ? "opacity-70" : ""
          }`}
        >
          {lensLabel ? <span className="shrink-0 font-semibold opacity-45">{lensLabel}</span> : null}
          {lensValue ? <span className="min-w-0 truncate font-semibold opacity-80">{lensValue}</span> : null}
        </div>

        {/* Price + actions — row 1: price; row 2: cart icon + "Đặt máy". "Xem feedback" closes the card. */}
        <div className="mx-[7cqw] border-t border-[color-mix(in_srgb,var(--ink)_18%,transparent)] py-[4.5cqw]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {/* On sale: struck list price large on top, real price smaller below. Long totals (1.456.000đ) shrink. */}
              <div
                className={`whitespace-nowrap font-semibold leading-none tracking-[-0.045em] ${
                  vnd(hasSaving ? original : discounted).length >= 10
                    ? "text-[max(15px,7cqw)]"
                    : "text-[max(17px,8.6cqw)]"
                } ${hasSaving ? "line-through decoration-[0.07em] opacity-50" : ""}`}
                style={{ color: isSoldOut ? "#8a8a8a" : undefined }}
              >
                {vnd(hasSaving ? original : discounted)}
              </div>
              {hasSaving || unitLabel ? (
                <div className="mt-[1.4cqw] flex items-baseline gap-1.5 whitespace-nowrap leading-none">
                  {hasSaving ? (
                    <>
                      <span
                        className="text-[max(14px,6.2cqw)] font-bold tracking-[-0.03em]"
                        style={{ color: isSoldOut ? "#8a8a8a" : PINK }}
                      >
                        {vnd(discounted)}
                      </span>
                      {!isSoldOut ? (
                        <span className="self-center bg-[#fde8f0] px-[1.4cqw] py-[0.6cqw] text-[max(11px,4.2cqw)] font-bold text-[#c2417e]">
                          −{Math.round((original - discounted) / 1000).toLocaleString("vi-VN")}k
                        </span>
                      ) : null}
                    </>
                  ) : null}
                  {unitLabel ? (
                    <span className="text-[max(10px,3.8cqw)] font-medium opacity-60">{unitLabel}</span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {availabilityUnknown ? (
            <div className="mt-[3.5cqw] flex h-9 items-center justify-end sm:h-10">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#f0c3da] border-t-[#E85C9C]" />
            </div>
          ) : !showWaitlist && canBook ? (
            <div className="mt-[3.5cqw] flex h-10 items-stretch gap-1.5">
              {onToggleSelect && !device.crossBranchOnly ? (
                <button
                  type="button"
                  onClick={handleToggleSelect}
                  title={isSelected ? selectRemoveLabel : selectAddLabel}
                  aria-label={isSelected ? selectRemoveLabel : selectAddLabel}
                  aria-pressed={isSelected}
                  className={`grid w-10 shrink-0 place-items-center border transition-colors duration-200 ${
                    isSelected
                      ? "border-[#E85C9C] bg-[#fde8f0] text-[#c2417e]"
                      : "border-[color-mix(in_srgb,var(--ink)_28%,transparent)] hover:border-[#E85C9C] hover:text-[#E85C9C]"
                  }`}
                >
                  <ShoppingCart size={16} strokeWidth={1.8} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={handleQuickBook}
                title={branchShort ? `Đặt tại ${branchShort}` : "Đặt máy"}
                className="flex min-w-0 flex-1 items-center justify-center whitespace-nowrap border border-[#E85C9C] bg-[#E85C9C] px-2 text-[max(12px,5cqw)] font-semibold text-white transition-colors hover:bg-[#d43487]"
              >
                Đặt máy
              </button>
            </div>
          ) : null}

        </div>

        {showWaitlist && !availabilityUnknown ? (
          <div className="mx-[7cqw]">
            <button
              type="button"
              onClick={handleNotifyWaitlistClick}
              className="mb-[2.5cqw] flex w-full items-center justify-center gap-[1.6cqw] border border-[#2b2523] bg-[#2b2523] px-[2.5cqw] py-2.5 whitespace-nowrap text-left text-[clamp(10.5px,5.6cqw,13px)] font-semibold tracking-[-0.01em] text-white shadow-[0_2px_6px_rgba(0,0,0,0.12)] transition-colors hover:border-[#E85C9C] hover:bg-[#E85C9C] sm:text-[11px]"
            >
              <Bell size={13} className="hidden shrink-0 min-[380px]:block" aria-hidden />
              <span className="min-w-0 truncate">Nhận thông báo khi trống</span>
            </button>
          </div>
        ) : null}
        {/* Rare states keep a full-width line so the action is still explicit. */}
        {showCrossBranchPrimaryButton ? (
          <div className="mx-[7cqw]">
            <button
              type="button"
              title={`Đặt tại ${crossBranchHint.branches[0].label}`}
              onClick={(e) => {
                e.stopPropagation();
                onSwitchToBranch(crossBranchHint.branches[0].branchId);
              }}
              className={actBtn(0)}
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <MapPin size={13} className="shrink-0" aria-hidden />
                Còn máy ở {crossBranchHint.branches[0].label.replace(/^FAO\s*/i, "").trim()}
              </span>
              <span aria-hidden>→</span>
            </button>
          </div>
        ) : null}
        {hasSuggestedSlot ? (
          <div className="mx-[7cqw]">
            {hasShiftedOneDay ? (
              <button type="button" onClick={handleSuggestedQuickBook} className={actBtn(showCrossBranchPrimaryButton ? 1 : 0)}>
                <span className="truncate">{shiftedBookLabel}</span>
                <span aria-hidden>→</span>
              </button>
            ) : null}
            {sixHourChoicesList.map((c, ci) => {
              const sixDaySource =
                c.fromDateTime && isValid(c.fromDateTime)
                  ? c.fromDateTime
                  : suggestedSlot?.sixHourLabelDay && isValid(suggestedSlot.sixHourLabelDay)
                    ? suggestedSlot.sixHourLabelDay
                    : null;
              const sixDay = sixDaySource
                ? withTetDayLabel(sixDaySource, format(sixDaySource, "d/M"))
                : "";
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={(e) => handleSixHourChoice(e, c.key)}
                  className={actBtn(ci + (hasShiftedOneDay ? 1 : 0) + (showCrossBranchPrimaryButton ? 1 : 0))}
                >
                  <span className="truncate">
                    Đặt {c.key === "morning" ? "9h-15h" : "15h-21h"}
                    {sixDay ? ` (${sixDay})` : ""}
                  </span>
                  <span aria-hidden>→</span>
                </button>
              );
            })}
          </div>
        ) : null}
        {/* Last line of every card (free or busy): outline button to this model's reviews. */}
{feedbackHref ? (
          <Link
            to={feedbackHref}
            onClick={(e) => e.stopPropagation()}
            className="mx-[7cqw] mb-[5cqw] flex h-10 items-center justify-center gap-1.5 border border-[color-mix(in_srgb,var(--ink)_30%,transparent)] bg-white/70 text-[max(12px,5cqw)] font-semibold text-[var(--ink)] transition-colors hover:border-[#2b2523] hover:bg-[#2b2523] hover:text-white"
          >
            <MessageSquareText size={14} strokeWidth={1.7} className="shrink-0" aria-hidden />
            <span>Xem feedback</span>
          </Link>
        ) : null}
      </div>
    </motion.div>
  );
}

function tonalPropsEqual(prev, next) {
  const keys = ["isSelected", "selectAddLabel", "selectRemoveLabel", "isFocused", "index", "pickedLabel", "cardAnchorId", "feedbackHref"];
  for (const k of keys) if (prev[k] !== next[k]) return false;
  const dk = [
    "modelKey", "isAvailable", "availabilityUnknown", "blockedBeforeRelease", "displayName",
    "img", "priceOneDay", "crossBranchOnly", "primaryBookBranchId", "lens",
  ];
  for (const k of dk) if (prev.device?.[k] !== next.device?.[k]) return false;
  for (const k of ["original", "discounted", "durationType", "billableDays"])
    if (prev.pricing?.[k] !== next.pricing?.[k]) return false;
  const pb = prev.crossBranchHint?.branches;
  const nb = next.crossBranchHint?.branches;
  if ((pb?.length || 0) !== (nb?.length || 0)) return false;
  for (let i = 0; i < (pb?.length || 0); i += 1) if (pb[i]?.branchId !== nb[i]?.branchId) return false;
  const ps = prev.device?.availabilitySuggestion;
  const ns = next.device?.availabilitySuggestion;
  if (ps !== ns) {
    if ((ps?.sixHourChoices?.length || 0) !== (ns?.sixHourChoices?.length || 0)) return false;
    for (const k of ["fromDateTime", "toDateTime", "timeFrom", "shiftMinutes", "sixHourLabelDay"])
      if (ps?.[k] !== ns?.[k]) return false;
  }
  return true;
}

const TonalCard = React.memo(TonalCardInner, tonalPropsEqual);
export default TonalCard;
