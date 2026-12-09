import React, { useCallback, useMemo, useRef, useState } from "react";
import { Link2, MessageSquare, Check, AlertCircle, Loader2 } from "lucide-react";
import {
  buildCatalogCategoryShareMessage,
  buildCatalogShareMessage,
  buildCatalogShareSearchParams,
  buildCatalogShareUrl,
} from "../../utils/catalogShareLink";
import { shortenUrl } from "../../utils/shortLink";
import { copyTextToClipboard } from "../../utils/clipboard";

/**
 * Copy link / tin nhắn gửi khách.
 * modelKeys rỗng → full catalog; có modelKeys → link danh sách đã chọn (+ trên thẻ).
 */
export default function CatalogStaffShareActions({
  availabilityPrefs,
  pickupReturnSummary,
  branchLabel,
  modelKeys = [],
  modelLabels = [],
  modelPrices = {},
  hotPicks = [],
  categoryGroups = [],
  durationType,
  rentalDays,
  hint,
}) {
  const [toast, setToast] = useState(null);
  const [shortening, setShortening] = useState(false);
  const shortCacheRef = useRef(new Map());

  const pickedKeys = modelKeys.filter(Boolean);
  const hasPickedList = pickedKeys.length > 0;
  const pickedLabels = modelLabels.filter(Boolean);

  const scheduleParamsKey = useMemo(
    () => buildCatalogShareSearchParams(availabilityPrefs).toString(),
    [
      availabilityPrefs?.branchId,
      availabilityPrefs?.durationType,
      availabilityPrefs?.date?.getTime?.(),
      availabilityPrefs?.endDate?.getTime?.(),
      availabilityPrefs?.timeFrom,
      availabilityPrefs?.timeTo,
      availabilityPrefs?.pickupType,
      availabilityPrefs?.pickupSlot,
    ],
  );

  const longUrl = useMemo(
    () =>
      buildCatalogShareUrl(
        availabilityPrefs,
        hasPickedList ? { modelKeys: pickedKeys } : {},
      ),
    [scheduleParamsKey, availabilityPrefs, hasPickedList, pickedKeys.join(",")],
  );

  const showToast = useCallback((kind) => {
    setToast(kind);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const shortenCached = useCallback(async (target) => {
    const cached = shortCacheRef.current.get(target);
    if (cached) return cached;

    setShortening(true);
    try {
      const short = await shortenUrl(target);
      const resolved = short || target;
      shortCacheRef.current.set(target, resolved);
      return resolved;
    } finally {
      setShortening(false);
    }
  }, []);

  const resolveShareUrl = useCallback(
    () => shortenCached(longUrl),
    [shortenCached, longUrl],
  );

  const [copiedGroupKey, setCopiedGroupKey] = useState(null);

  /** Chips grouped per brand row (Canon: Tất cả · Daily · …). */
  const brandRows = useMemo(() => {
    const rows = [];
    for (const g of categoryGroups) {
      const key = g.brandKey || g.key;
      let row = rows.find((r) => r.key === key);
      if (!row) {
        row = { key, brand: g.brand || g.label, items: [] };
        rows.push(row);
      }
      row.items.push(g);
    }
    // Brands with a single chip (Sony, Ricoh, …) share one "Khác" row, chip named after the brand.
    const multi = rows.filter((r) => r.items.length > 1);
    const singles = rows.filter((r) => r.items.length === 1);
    if (singles.length > 1) {
      multi.push({
        key: "__other",
        brand: "Khác",
        items: singles.map((r) => ({ ...r.items[0], short: r.brand })),
      });
      return multi;
    }
    return rows;
  }, [categoryGroups]);

  const handleCopyCategory = useCallback(
    async (group) => {
      const url = await shortenCached(
        buildCatalogShareUrl(availabilityPrefs, {
          modelKeys: group.items.map((i) => i.modelKey).filter(Boolean),
        }),
      );
      const text = buildCatalogCategoryShareMessage({
        pickupReturnSummary,
        branchLabel,
        url,
        categoryLabel: group.label,
        items: group.items,
        durationType,
        rentalDays,
      });
      const ok = await copyTextToClipboard(text);
      if (ok) {
        setCopiedGroupKey(group.key);
        window.setTimeout(
          () => setCopiedGroupKey((k) => (k === group.key ? null : k)),
          2600,
        );
      } else {
        showToast("error");
      }
    },
    [
      shortenCached,
      availabilityPrefs,
      pickupReturnSummary,
      branchLabel,
      durationType,
      rentalDays,
      showToast,
    ],
  );

  const handleCopyMessage = useCallback(async () => {
    const url = await resolveShareUrl();
    const text = buildCatalogShareMessage({
      pickupReturnSummary,
      branchLabel,
      url,
      modelKeys: hasPickedList ? pickedKeys : [],
      modelLabels: hasPickedList ? pickedLabels : [],
      modelPrices,
      hotPicks: hasPickedList ? [] : hotPicks,
      durationType,
      rentalDays,
    });
    const ok = await copyTextToClipboard(text);
    showToast(ok ? "message" : "error");
  }, [
    resolveShareUrl,
    pickupReturnSummary,
    branchLabel,
    hasPickedList,
    pickedKeys,
    pickedLabels,
    modelPrices,
    hotPicks,
    durationType,
    rentalDays,
    showToast,
  ]);

  const handleCopyLink = useCallback(async () => {
    const url = await resolveShareUrl();
    const ok = await copyTextToClipboard(url);
    showToast(ok ? "link" : "error");
  }, [resolveShareUrl, showToast]);

  const messageLabel = hasPickedList
    ? pickedKeys.length === 1
      ? "Copy tin nhắn 1 máy"
      : `Copy tin nhắn ${pickedKeys.length} máy`
    : "Copy tin nhắn catalog";

  const linkLabel = hasPickedList
    ? pickedKeys.length === 1
      ? "Copy link 1 máy"
      : `Copy link ${pickedKeys.length} máy`
    : "Copy link catalog";

  return (
    <div className={hint ? "px-4 py-3" : "space-y-2"}>
      {hint ? (
        <p className="mb-2 text-[11px] leading-relaxed text-[#888]">{hint}</p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={handleCopyMessage}
          disabled={shortening}
          className="flex flex-1 items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#222] px-3 py-2.5 text-sm font-bold text-[#FF9FCA] hover:bg-[#333] transition-colors active:scale-[0.99] disabled:opacity-60"
        >
          {toast === "message" ? (
            <Check size={16} className="shrink-0" />
          ) : (
            <MessageSquare size={16} className="shrink-0" />
          )}
          {toast === "message" ? "Đã copy tin nhắn!" : messageLabel}
        </button>
        <button
          type="button"
          onClick={handleCopyLink}
          disabled={shortening}
          className="flex flex-1 items-center justify-center gap-2 min-h-[44px] rounded-xl border-2 border-[#EADCE3] bg-white px-3 py-2.5 text-sm font-bold text-[#444] hover:bg-[#FFFCFD] transition-colors active:scale-[0.99] disabled:opacity-60"
        >
          {toast === "link" ? (
            <Check size={16} className="shrink-0 text-emerald-600" />
          ) : (
            <Link2 size={16} className="shrink-0 text-[#E85C9C]" />
          )}
          {toast === "link" ? "Đã copy link!" : linkLabel}
        </button>
      </div>

      {categoryGroups.length ? (
        <div className="mt-3">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#888]">
            Copy theo dòng
          </p>
          {/* One row per brand (same order as the catalogue menu), chips = its sub-groups. */}
          <div className="flex flex-col divide-y divide-[#F1E6EB] rounded-xl border border-[#EADCE3] bg-white">
            {brandRows.map((row) => (
              <div key={row.key} className="flex flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="w-24 shrink-0 text-[12px] font-extrabold uppercase tracking-wide text-[#2b2523]">
                  {row.brand}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {row.items.map((g) => {
                    const copied = copiedGroupKey === g.key;
                    return (
                      <button
                        key={g.key}
                        type="button"
                        onClick={() => handleCopyCategory(g)}
                        disabled={shortening}
                        title={`Copy tin nhắn các máy ${g.label} còn trống`}
                        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors active:scale-[0.98] disabled:opacity-60 ${
                          copied
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                            : "border-[#E2D3DA] bg-white text-[#2b2523] hover:border-[#E85C9C]/60 hover:bg-[#FFF5FA]"
                        }`}
                      >
                        {copied ? (
                          <Check size={13} className="shrink-0" />
                        ) : (
                          <MessageSquare size={13} className="shrink-0 text-[#E85C9C]" />
                        )}
                        {g.short || g.label}
                        <span
                          className={`tabular-nums ${copied ? "text-emerald-600" : "text-[#9a8f8b]"}`}
                        >
                          {copied ? "Đã copy" : g.items.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {shortening ? (
        <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-[#aaa]">
          <Loader2 size={11} className="animate-spin" />
          Đang tạo link ngắn…
        </p>
      ) : null}

      {toast === "error" ? (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-rose-600">
          <AlertCircle size={12} className="shrink-0" />
          Không copy được — chạm giữ để copy thủ công.
        </p>
      ) : null}
    </div>
  );
}
