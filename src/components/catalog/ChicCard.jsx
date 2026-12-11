import React, { useCallback } from "react";
import { format, isValid } from "date-fns";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MapPin,
  Star,
  Clock3,
  Check,
  Bell,
  ShoppingCart,
  Camera,
} from "lucide-react";
import { BRANCHES } from "../../data/bookingConstants";
import { formatPriceK } from "../../utils/bookingHelpers";
import { parseDeviceReleaseDate } from "../../utils/deviceReleaseDate";
import { formatTimeVi, formatTimeViFromString } from "../../utils/formatTimeVi";
import { withTetDayLabel } from "../../utils/tetDayLabel";
import { FALLBACK_IMG } from "../../constants/catalog";

function ChicCardInner({
  device,
  pricing,
  onQuickBook,
  onSuggestedQuickBook,
  onNotifyWaitlist,
  isSelected,
  onToggleSelect,
  feedbackHref,
  cardAnchorId,
  isFocused,
  index = 0,
  crossBranchHint,
  onSwitchToBranch,
  priceFootnote = "Giá đặc biệt trong tuần",
  selectAddLabel = "Thêm vào đơn",
  selectRemoveLabel = "Bỏ chọn",
  pickedLabel,
}) {
  const originalLabel = formatPriceK(pricing?.original || 0);
  const discountedLabel = formatPriceK(pricing?.discounted || 0);
  const billableDays = Math.max(1, pricing?.billableDays || 1);
  const savingAmount = (pricing?.original || 0) - (pricing?.discounted || 0);
  const savingLabel = savingAmount > 0 ? formatPriceK(savingAmount) : null;

  const priceUnitLabel =
    pricing?.durationType === "SIX_HOURS"
      ? "/ 6 tiếng"
      : `/ ${billableDays > 1 ? `${billableDays} ngày` : "ngày"}`;

  const isHot = device.bookingCount > 5 || device.priceOneDay >= 400000;

  const branchShort =
    device.crossBranchOnly && device.primaryBookBranchId
      ? (BRANCHES.find((b) => b.id === device.primaryBookBranchId)?.label || "")
          .replace(/^FAO\s*/i, "")
          .trim()
      : "";

  /**
   * Đã chốt khung giờ nhưng chưa có kết quả trống/bận.
   * Không phải "hết máy" — chỉ là chưa biết, nên card đứng yên ở trạng thái
   * kiểm tra thay vì mời khách bấm đặt.
   */
  const availabilityUnknown = device.availabilityUnknown === true;
  /** Lúc đang kiểm tra không được vẽ trạng thái hết máy từ dữ liệu cũ. */
  const isAvailable = availabilityUnknown || device.isAvailable !== false;
  const blockedBeforeRelease = device.blockedBeforeRelease === true;
  const releaseDay = blockedBeforeRelease
    ? parseDeviceReleaseDate(device)
    : null;

  const suggestedSlot = availabilityUnknown
    ? null
    : device.availabilitySuggestion || null;
  const sixHourChoicesList = suggestedSlot?.sixHourChoices || [];
  const hasSixHourChoices = sixHourChoicesList.length > 0;

  const shiftedHourLabel =
    suggestedSlot?.fromDateTime && isValid(suggestedSlot.fromDateTime)
      ? formatTimeVi(suggestedSlot.fromDateTime)
      : formatTimeViFromString(suggestedSlot?.timeFrom);
  const shiftMinutes = Number(suggestedSlot?.shiftMinutes);
  const shiftedBookLabel = Number.isFinite(shiftMinutes) && shiftMinutes !== 0
    ? shiftMinutes > 0
      ? `Đặt trễ hơn ${Math.abs(Math.round(shiftMinutes))}p`
      : `Đặt sớm hơn ${Math.abs(Math.round(shiftMinutes))}p`
    : shiftedHourLabel
      ? `Đặt nhận trả ${shiftedHourLabel}`
      : "";
  const hasShiftedOneDay =
    !!suggestedSlot &&
    !!suggestedSlot.fromDateTime &&
    !!suggestedSlot.toDateTime &&
    !!shiftedBookLabel;

  const hasSuggestedSlot =
    !isAvailable && (hasSixHourChoices || hasShiftedOneDay);

  const hasCrossBranchEscape =
    crossBranchHint?.branches?.length > 0 && !device.crossBranchOnly;

  const showCrossBranchPrimaryButton =
    hasCrossBranchEscape &&
    !isAvailable &&
    !hasSuggestedSlot &&
    !blockedBeforeRelease &&
    typeof onSwitchToBranch === "function" &&
    !!crossBranchHint?.branches?.[0]?.branchId;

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
      if (!hasShiftedOneDay) return;
      onSuggestedQuickBook?.(device);
    },
    [device, hasShiftedOneDay, onSuggestedQuickBook],
  );

  const handleSixHourChoice = useCallback(
    (e, key) => {
      e.stopPropagation();
      if (!isAvailable && hasSixHourChoices) {
        onSuggestedQuickBook?.(device, key);
      }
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

  const suggestionBtnClass =
    "w-full rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold leading-snug text-white shadow-[0_8px_16px_rgba(5,150,105,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-700 active:translate-y-0";

  const renderSuggestionButtons = () => (
    <div className="flex w-full flex-col gap-2">
      {hasShiftedOneDay ? (
        <button
          type="button"
          onClick={handleSuggestedQuickBook}
          className={suggestionBtnClass}
        >
          {shiftedBookLabel}
        </button>
      ) : null}
      {sixHourChoicesList.map((c) => {
        const sixDaySource =
          c.fromDateTime && isValid(c.fromDateTime)
            ? c.fromDateTime
            : suggestedSlot?.sixHourLabelDay && isValid(suggestedSlot.sixHourLabelDay)
              ? suggestedSlot.sixHourLabelDay
              : null;
        const sixDay = sixDaySource
          ? withTetDayLabel(sixDaySource, format(sixDaySource, "d/M"))
          : "";
        const timeLabel = c.key === "morning" ? "9h-15h" : "15h-21h";
        return (
          <button
            key={c.key}
            type="button"
            onClick={(e) => handleSixHourChoice(e, c.key)}
            className={suggestionBtnClass}
          >
            Đặt {timeLabel}
            {sixDay ? ` (${sixDay})` : ""}
          </button>
        );
      })}
    </div>
  );

  const isSoldOutNoSuggestion =
    !isAvailable && !hasSuggestedSlot && !blockedBeforeRelease;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.22,
        ease: "easeOut",
        delay: Math.min(index * 0.025, 0.25),
      }}
      className={`group relative z-10 h-fit select-none ${
        isAvailable || hasSuggestedSlot || blockedBeforeRelease
          ? ""
          : "cursor-not-allowed"
      }`}
      id={cardAnchorId}
    >
      <div
        className={`relative flex h-fit flex-col overflow-hidden rounded-xl border bg-[#fffdfb] shadow-[0_12px_32px_rgba(15,23,42,0.08)] transition-all duration-200 ${
          isSoldOutNoSuggestion ? "opacity-90" : ""
        } ${
          isFocused || pickedLabel
            ? "border-[#E85C9C] ring-2 ring-[#ffb6d7]/70"
            : "border-[#f5d7e6]"
        } ${
          blockedBeforeRelease
            ? "ring-2 ring-[#f6afcc]/45"
            : "group-hover:-translate-y-1 group-hover:shadow-[0_20px_42px_rgba(15,23,42,0.13)]"
        }`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#fff1f7] to-[#fff8fc]">
          <img
            src={device.img || FALLBACK_IMG}
            alt={device.displayName}
            className={`h-full w-full object-cover transition-transform duration-300 ${
              isAvailable ? "group-hover:scale-[1.035]" : "scale-100"
            }`}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = FALLBACK_IMG;
            }}
          />

          <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-2 sm:p-2.5">
            <div />

            <div className="flex flex-col items-end gap-1.5">
              {/* Mobile: 1 dòng gọn để không che máy trên card ~170px; từ sm: ô 2 dòng. */}
              {savingLabel ? (
                <div className="flex items-baseline gap-1 rounded-full border border-[#f5c400] bg-[#ffd600] px-2 py-[3px] shadow-[0_4px_10px_rgba(255,196,0,0.35)] sm:min-w-[4.75rem] sm:flex-col sm:items-center sm:gap-0 sm:rounded-xl sm:px-3 sm:py-2 sm:text-center sm:shadow-[0_6px_14px_rgba(255,196,0,0.4)]">
                  <span className="text-[9px] font-black uppercase leading-none tracking-wide text-[#b91c1c] sm:mb-[2px]">
                    Giảm<span className="hidden sm:inline"> ngay</span>
                  </span>
                  <span className="text-[11px] font-black leading-none text-[#dc2626] sm:text-base">
                    {savingLabel}
                  </span>
                </div>
              ) : isHot && !blockedBeforeRelease ? (
                <div className="inline-flex items-center gap-1 rounded-full border border-[#ffe6a9] bg-[#fff7dc]/95 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.06em] text-[#a65a00] shadow-sm backdrop-blur-md">
                  <Star size={11} fill="currentColor" />
                  Hot
                </div>
              ) : null}
            </div>
          </div>

          {pickedLabel && isAvailable ? (
            <div className="absolute bottom-2 left-2 z-20 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#E85C9C] py-[3px] pl-1.5 pr-2 text-[9px] font-black uppercase tracking-[0.05em] text-white shadow-[0_4px_12px_rgba(232,92,156,0.35)] sm:bottom-2.5 sm:left-2.5 sm:py-1 sm:pl-2 sm:pr-2.5 sm:text-[10px]">
              <Check size={10} strokeWidth={3.5} className="shrink-0" />
              {pickedLabel}
            </div>
          ) : null}

          {!isAvailable && (
            <div
              className={`absolute inset-0 z-10 flex items-end justify-center p-3 ${
                blockedBeforeRelease
                  ? "bg-gradient-to-t from-black/65 via-black/10 to-transparent"
                  : "bg-gradient-to-t from-black/70 via-black/25 to-transparent"
              }`}
            >
              {blockedBeforeRelease && releaseDay ? (
                <div className="w-full rounded-xl border border-white/20 bg-white/92 px-3 py-2.5 text-center shadow-xl backdrop-blur-md">
                  <p className="text-xs font-bold leading-snug text-[#333]">
                    Có thể đặt từ{" "}
                    <span className="font-black text-[#E85C9C]">
                      {releaseDay && isValid(releaseDay)
                        ? format(releaseDay, "dd/MM/yyyy")
                        : "—"}
                    </span>
                  </p>
                </div>
              ) : hasSuggestedSlot ? (
                <div className="w-full rounded-xl border border-white/20 bg-black/55 px-3 py-2.5 text-center shadow-xl backdrop-blur-md">
                  <p className="text-[11px] font-black uppercase tracking-[0.08em] text-white">
                    Không trống khung giờ
                  </p>
                  <p className="mt-1 text-[10px] font-semibold leading-snug text-white/85">
                    Xem gợi ý đặt nhanh ở bên dưới
                  </p>
                </div>
              ) : (
                <div className="flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-black/55 px-3 py-2.5 text-center text-white shadow-xl backdrop-blur-md">
                  <Clock3 size={15} />
                  <span className="text-xs font-black uppercase leading-snug tracking-[0.06em]">
                    Không trống ngày bạn chọn
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 p-2 sm:gap-4 sm:p-4">
          <div>
            <h3 title={device.displayName} className="truncate text-[13px] font-black uppercase leading-snug tracking-[0.04em] text-[#171717] sm:text-sm lg:text-[15px]">
              {device.displayName}
            </h3>

            {device.lens ? (
              <p className="mt-1 line-clamp-1 text-[11px] font-semibold text-gray-500 sm:text-xs">
                {device.lens}
              </p>
            ) : null}

            {branchShort ? (
              <p className="mt-1.5 text-[10px] font-black uppercase tracking-[0.08em] text-sky-700">
                Chỉ có tại {branchShort}
              </p>
            ) : null}
          </div>

          <div className="rounded-xl border border-pink-100 bg-gradient-to-br from-[#fff8fc] to-white px-2 py-1.5 sm:rounded-2xl sm:px-3.5 sm:py-3">
            {/*
              Giá gốc to hơn giá sau giảm (Coulter & Coulter 2005): chữ nhỏ được
              cảm nhận là "ít tiền" → mức giảm trông lớn hơn. Giá sau giảm vẫn
              nổi nhờ màu + độ đậm, không nhờ cỡ chữ.
            */}
            <div className="flex flex-col gap-1">
              {/* Giá gạch chỉ có nghĩa khi thực sự giảm — bằng giá thì bỏ luôn. */}
              {savingLabel ? (
                <span className="text-lg font-bold leading-none text-gray-500 line-through decoration-rose-400 decoration-[1.5px] sm:text-xl">
                  {originalLabel}
                </span>
              ) : null}

              <span className="flex items-baseline gap-1 whitespace-nowrap leading-tight">
                <span className="text-base font-black text-[#d43487] sm:text-lg">
                  {discountedLabel}
                </span>
                <span className="text-[11px] font-semibold text-[#9b5879] sm:text-xs">
                  {priceUnitLabel}
                </span>
              </span>
            </div>

            {savingLabel ? (
              <p className="mt-1.5 text-[10px] font-semibold leading-snug text-[#9b5879] sm:mt-2.5">
                {priceFootnote}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5 sm:gap-2.5">
            {availabilityUnknown ? (
              <div
                className="fao-skeleton flex w-full items-center justify-center gap-2 rounded-xl border border-[#f5d7e6] px-3 py-3 text-xs font-black uppercase leading-tight tracking-[0.07em] text-[#b07a97] sm:text-[13px]"
                aria-live="polite"
              >
                <span className="relative z-10 h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-[#f0c3da] border-t-[#E85C9C]" />
                <span className="relative z-10">Đang kiểm tra lịch trống</span>
              </div>
            ) : !isAvailable &&
            !hasSixHourChoices &&
            !hasSuggestedSlot &&
            !blockedBeforeRelease &&
            !device.crossBranchOnly &&
            !hasCrossBranchEscape ? (
              <button
                type="button"
                onClick={handleNotifyWaitlistClick}
                aria-label="Nhận thông báo khi trống"
                className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#ffd3e7] bg-[#fff5fa] px-2 py-2.5 text-[11px] font-black uppercase tracking-[0.03em] text-[#E85C9C] shadow-sm transition-all duration-200 hover:bg-[#ffe9f4] sm:gap-2 sm:rounded-2xl sm:px-3 sm:text-xs sm:tracking-[0.06em]"
              >
                <Bell size={14} className="shrink-0" />
                {/* Card mobile ~160px: chữ đầy đủ phải xuống 2 dòng. */}
                <span className="sm:hidden">Báo khi trống</span>
                <span className="hidden sm:inline">Nhận thông báo khi trống</span>
              </button>
            ) : !isAvailable && blockedBeforeRelease ? (
              <div className="rounded-2xl border border-[#ffd0e8] bg-[#fff8fc] px-3 py-2.5 text-center text-xs font-semibold leading-snug text-[#444]">
                Bạn có thể đặt lịch từ{" "}
                <span className="font-black text-[#E85C9C]">
                  {releaseDay && isValid(releaseDay)
                    ? format(releaseDay, "dd/MM/yyyy")
                    : "—"}
                </span>
                .
              </div>
            ) : showCrossBranchPrimaryButton ? (
              <button
                type="button"
                title={`Đặt tại ${crossBranchHint.branches[0].label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSwitchToBranch(crossBranchHint.branches[0].branchId);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 px-3 py-3 text-xs font-black uppercase leading-snug tracking-[0.06em] text-white shadow-[0_12px_22px_rgba(2,132,199,0.24)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-sky-700"
              >
                <MapPin size={15} className="shrink-0" aria-hidden />
                <span>
                  Còn máy ở{" "}
                  {crossBranchHint.branches[0].label
                    .replace(/^FAO\s*/i, "")
                    .trim()}{" "}
                  Đặt ngay
                </span>
              </button>
            ) : !isAvailable && hasSuggestedSlot ? (
              renderSuggestionButtons()
            ) : (
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={handleQuickBook}
                  disabled={!isAvailable}
                  className={`min-w-0 flex-1 truncate whitespace-nowrap rounded-xl px-1.5 py-2.5 text-[11px] font-black uppercase leading-tight tracking-[0.02em] transition-all duration-200 sm:px-3 sm:py-3 sm:text-[13px] sm:tracking-[0.07em] ${
                    isAvailable
                      ? "bg-gradient-to-r from-[#f1469d] via-[#df4eb2] to-[#b65bff] text-white shadow-[0_14px_26px_rgba(225,69,154,0.34)] hover:-translate-y-0.5 hover:shadow-[0_18px_32px_rgba(225,69,154,0.42)]"
                      : "cursor-not-allowed bg-gray-200 text-gray-500"
                  }`}
                >
                  {isAvailable
                    ? branchShort
                      ? `Đặt tại ${branchShort}`
                      : "Đặt ngay"
                    : "Tạm hết máy"}
                </button>
                {isAvailable && onToggleSelect && !device.crossBranchOnly ? (
                  <button
                    type="button"
                    onClick={handleToggleSelect}
                    title={isSelected ? selectRemoveLabel : selectAddLabel}
                    aria-label={isSelected ? selectRemoveLabel : selectAddLabel}
                    aria-pressed={isSelected}
                    className={`relative flex w-10 shrink-0 items-center justify-center rounded-xl border transition-all sm:w-12 duration-200 ${
                      isSelected
                        ? "border-[#E85C9C] bg-[#E85C9C] text-white"
                        : "border-[#ffd3e7] bg-white text-[#E85C9C] hover:bg-[#fff1f7]"
                    }`}
                  >
                    <ShoppingCart size={18} strokeWidth={2.4} />
                    {isSelected ? (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white">
                        <Check size={9} strokeWidth={4} />
                      </span>
                    ) : null}
                  </button>
                ) : null}
              </div>
            )}

            {/* Link phụ, nhỏ: không giành sự chú ý với nút Đặt ngay. */}
            <Link
              to={feedbackHref || "/feedback"}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center gap-1 self-center py-0.5 text-[11px] font-semibold text-[#9b5879] underline decoration-[#f5c6dc] underline-offset-2 transition-colors duration-200 hover:text-[#d43487] sm:text-xs"
            >
              <Camera size={12} strokeWidth={2.2} className="shrink-0" />
              Xem ảnh feedback
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function chicPropsEqual(prev, next) {
  if (prev.device?.modelKey !== next.device?.modelKey) return false;
  if (prev.isSelected !== next.isSelected) return false;
  if (prev.selectAddLabel !== next.selectAddLabel) return false;
  if (prev.selectRemoveLabel !== next.selectRemoveLabel) return false;
  if (prev.isFocused !== next.isFocused) return false;
  if (prev.index !== next.index) return false;
  if (prev.feedbackHref !== next.feedbackHref) return false;
  if (prev.priceFootnote !== next.priceFootnote) return false;
  if (prev.pickedLabel !== next.pickedLabel) return false;
  if (prev.cardAnchorId !== next.cardAnchorId) return false;
  if (prev.device?.isAvailable !== next.device?.isAvailable) return false;
  if (prev.device?.availabilityUnknown !== next.device?.availabilityUnknown)
    return false;
  if (prev.device?.blockedBeforeRelease !== next.device?.blockedBeforeRelease)
    return false;
  if (prev.device?.displayName !== next.device?.displayName) return false;
  if (prev.device?.lens !== next.device?.lens) return false;
  if (prev.device?.img !== next.device?.img) return false;
  if (prev.device?.bookingCount !== next.device?.bookingCount) return false;
  if (prev.device?.priceOneDay !== next.device?.priceOneDay) return false;
  if (prev.device?.crossBranchOnly !== next.device?.crossBranchOnly)
    return false;
  if (prev.device?.primaryBookBranchId !== next.device?.primaryBookBranchId)
    return false;
  if (prev.pricing?.original !== next.pricing?.original) return false;
  if (prev.pricing?.discounted !== next.pricing?.discounted) return false;
  if (prev.pricing?.durationType !== next.pricing?.durationType) return false;
  if (prev.pricing?.billableDays !== next.pricing?.billableDays) return false;

  const pb = prev.crossBranchHint?.branches;
  const nb = next.crossBranchHint?.branches;

  if ((pb?.length || 0) !== (nb?.length || 0)) return false;

  if (pb?.length) {
    for (let i = 0; i < pb.length; i += 1) {
      if (pb[i]?.branchId !== nb[i]?.branchId) return false;
    }
  }

  const ps = prev.device?.availabilitySuggestion;
  const ns = next.device?.availabilitySuggestion;

  if (ps !== ns) {
    const p6 = ps?.sixHourChoices?.length || 0;
    const n6 = ns?.sixHourChoices?.length || 0;
    if (p6 !== n6) return false;
    if (ps?.fromDateTime !== ns?.fromDateTime) return false;
    if (ps?.toDateTime !== ns?.toDateTime) return false;
    if (ps?.timeFrom !== ns?.timeFrom) return false;
    if (ps?.shiftMinutes !== ns?.shiftMinutes) return false;
    if (ps?.sixHourLabelDay !== ns?.sixHourLabelDay) return false;
  }

  return true;
}

const ChicCard = React.memo(ChicCardInner, chicPropsEqual);

export default ChicCard;
