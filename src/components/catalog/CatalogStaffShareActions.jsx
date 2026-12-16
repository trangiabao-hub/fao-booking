import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Link2,
  MessageSquare,
  Check,
  AlertCircle,
  Loader2,
  Image as ImageIcon,
} from "lucide-react";
import {
  buildCatalogCategoryShareMessage,
  buildCatalogShareMessage,
  buildCatalogShareSearchParams,
  buildCatalogShareUrl,
  formatBranchLabelForShare,
  formatShareDurationLabel,
  splitPickupReturnSummary,
} from "../../utils/catalogShareLink";
import { shortenUrl } from "../../utils/shortLink";
import { copyImageToClipboard, copyTextToClipboard } from "../../utils/clipboard";
import { renderCatalogMenuPng } from "../../utils/catalogMenuImage";
import { formatTimeVi } from "../../utils/formatTimeVi";
import { withTetDayLabel } from "../../utils/tetDayLabel";

const WEEKDAYS_VI = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

const CAMERA_BRANDS = ["canon", "fuji", "sony", "ricoh"];
const ACCESSORY_RE = /len|lens|flash|phu kien|chan may|tripod|mic|gimbal/;
const VIDEO_RE = /dji|insta|gopro|quay|pocket|action/;

function plainName(text = "") {
  return String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
}

/**
 * Thứ tự copy theo dòng / ảnh menu: máy ảnh (Canon → Fuji → Sony → Ricoh → khác),
 * rồi máy quay, cuối cùng len & phụ kiện. Số nhỏ đứng trước.
 */
function shareGroupRank(group) {
  const brandKey = String(group.brandKey || group.key || "");
  const isMenuGroup = Boolean(brandKey) && group.key?.startsWith(`menu_${brandKey}_`);
  const subId = isMenuGroup ? group.key.slice(`menu_${brandKey}_`.length) : "all";

  let tier;
  if (isMenuGroup) {
    // Dòng có sẵn trong CATALOG_MENU: xếp theo cấu hình, không đoán theo tên ("Instax" ≠ Insta360).
    if (subId === "acc" || brandKey === "tripod" || (brandKey === "video" && subId === "gear")) tier = 2;
    else if (brandKey === "video") tier = 1;
    else tier = 0;
  } else {
    // Danh mục admin mới thêm: đoán theo tên.
    const name = plainName(`${group.brand || ""} ${group.label || ""}`);
    if (ACCESSORY_RE.test(name)) tier = 2;
    else if (VIDEO_RE.test(name)) tier = 1;
    else tier = 0;
  }

  const brandIndex = CAMERA_BRANDS.indexOf(brandKey);
  const brandRank = brandIndex >= 0 ? brandIndex : CAMERA_BRANDS.length;
  return tier * 100 + brandRank * 10 + (subId === "all" ? 0 : 1);
}

const isAccessoryGroup = (group) => shareGroupRank(group) >= 200;
const ACCESSORY_ITEM_RE = /\b(len|lens|flash|speedlite|ong kinh)\b/;

/**
 * Len & flash chỉ xuất hiện khi copy dòng "Len & phụ kiện" — bỏ khỏi dòng hãng (Canon/Fuji "Tất cả"…)
 * và ảnh menu tổng.
 */
const availableItems = (group) => group.items.filter((item) => !item.soldOut);

function withoutAccessoryItems(groups) {
  const accessoryKeys = new Set(
    groups.filter(isAccessoryGroup).flatMap((g) => g.items.map((i) => i.modelKey).filter(Boolean)),
  );
  return groups
    .map((g) =>
      isAccessoryGroup(g)
        ? g
        : {
            ...g,
            items: g.items.filter(
              (i) => !accessoryKeys.has(i.modelKey) && !ACCESSORY_ITEM_RE.test(plainName(i.label)),
            ),
          },
    )
    .filter((g) => g.items.length > 0);
}

/** "9h · Thứ 7, 12/12" — rỗng khi không có ngày hợp lệ. */
function formatMenuSchedule(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const day = withTetDayLabel(date, `${date.getDate()}/${date.getMonth() + 1}`);
  return `${formatTimeVi(date)} · ${WEEKDAYS_VI[date.getDay()]}, ${day}`;
}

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
  modelImages = {},
  hotPicks = [],
  categoryGroups: rawCategoryGroups = [],
  durationType,
  rentalDays,
  scheduleRange,
  hint,
}) {
  const [toast, setToast] = useState(null);
  const [shortening, setShortening] = useState(false);
  const [exporting, setExporting] = useState(false);
  const shortCacheRef = useRef(new Map());
  const categoryGroups = useMemo(() => withoutAccessoryItems(rawCategoryGroups), [rawCategoryGroups]);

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
  const busy = shortening || exporting;
  const unitLabel = useMemo(() => {
    const label = formatShareDurationLabel(durationType, rentalDays);
    if (!label || label === "1 ngày") return "";
    return `/ ${label}`;
  }, [durationType, rentalDays]);

  /**
   * Ảnh menu tổng: một lưới liền, không tiêu đề. Giỏ có máy → đúng các máy đó.
   * Giỏ trống → mọi máy còn trống trừ len & phụ kiện, xếp theo shareGroupRank (máy ảnh → máy quay).
   */
  const menuSections = useMemo(() => {
    if (hasPickedList) {
      return [
        {
          title: "",
          items: pickedKeys.map((key, i) => ({
            modelKey: key,
            name: pickedLabels[i] || key,
            img: modelImages[key] || "",
            price: modelPrices[key]?.discounted || 0,
            original: modelPrices[key]?.original || 0,
          })),
        },
      ];
    }

    const toCard = (item) => ({
      modelKey: item.modelKey,
      name: item.label,
      img: item.img || modelImages[item.modelKey] || "",
      price: item.discounted || 0,
      original: item.original || 0,
      soldOut: Boolean(item.soldOut),
    });
    const brands = [];
    for (const g of categoryGroups) {
      if (isAccessoryGroup(g)) continue;
      const key = g.brandKey || g.key;
      let brand = brands.find((b) => b.key === key);
      if (!brand) {
        brand = { key, name: g.brand || g.label, all: null, subs: [] };
        brands.push(brand);
      }
      if (g.short === "Tất cả") brand.all = g;
      else brand.subs.push(g);
    }

    const seen = new Set();
    const take = (items) =>
      items.filter((item) => {
        const k = item.modelKey || item.label;
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    // Dòng con (Daily, IXY, Fullframe…) lấy máy trước; máy còn lại của hãng đứng ngay sau.
    const sections = [];
    for (const brand of brands) {
      for (const sub of brand.subs) {
        sections.push({ rank: shareGroupRank(sub), items: take(sub.items) });
      }
      if (brand.all) {
        sections.push({ rank: shareGroupRank(brand.all) + 1, items: take(brand.all.items) });
      }
    }
    const items = sections
      .sort((a, b) => a.rank - b.rank)
      .flatMap((s) => s.items)
      .map(toCard);
    return [{ title: "", items }];
  }, [hasPickedList, pickedKeys, pickedLabels, modelImages, modelPrices, categoryGroups]);

  const menuCardCount = menuSections.reduce((n, s) => n + s.items.length, 0);

  const menuHeader = useMemo(() => {
    const from = scheduleRange?.fromDateTime;
    const to = scheduleRange?.toDateTime;
    const schedule = splitPickupReturnSummary(pickupReturnSummary);
    return {
      pickup: formatMenuSchedule(from) || schedule?.pickup || "",
      dropoff: formatMenuSchedule(to) || schedule?.dropoff || "",
      branch: formatBranchLabelForShare(branchLabel),
    };
  }, [scheduleRange?.fromDateTime, scheduleRange?.toDateTime, pickupReturnSummary, branchLabel]);

  const handleCopyMenuImage = useCallback(async () => {
    if (!menuCardCount) return;
    setExporting(true);
    const ok = await copyImageToClipboard(
      renderCatalogMenuPng(menuSections, { unitLabel, header: menuHeader }),
    );
    setExporting(false);
    showToast(ok ? "menu" : "menuError");
  }, [menuCardCount, menuSections, unitLabel, menuHeader, showToast]);

  /**
   * Hàng chip "Copy theo dòng": Canon, Fujifilm, máy ảnh khác, máy quay, len & phụ kiện.
   * Trong hàng của một hãng, chip ghi tên dòng con (Tất cả, Daily…); hàng gộp ghi tên đầy đủ.
   */
  const chipRows = useMemo(() => {
    const sorted = categoryGroups
      .filter((g) => availableItems(g).length > 0)
      .map((g, i) => ({ g, i, rank: shareGroupRank(g) }))
      .sort((a, b) => a.rank - b.rank || a.i - b.i);
    const rows = [];
    for (const { g, rank } of sorted) {
      const tier = Math.floor(rank / 100);
      const brandIndex = Math.floor((rank % 100) / 10);
      const ownBrandRow = tier === 0 && brandIndex < 2;
      const key = ownBrandRow ? `brand_${g.brandKey || g.key}` : `tier_${tier}`;
      let row = rows.find((r) => r.key === key);
      if (!row) {
        const title = ownBrandRow
          ? g.brand || g.label
          : ["Máy ảnh khác", "Máy quay", "Len & phụ kiện"][tier];
        row = { key, title, ownBrandRow, items: [] };
        rows.push(row);
      }
      row.items.push(g);
    }
    return rows;
  }, [categoryGroups]);

  const [copiedMenuGroupKey, setCopiedMenuGroupKey] = useState(null);

  const handleCopyCategoryMenu = useCallback(
    async (group) => {
      setExporting(true);
      const ok = await copyImageToClipboard(
        renderCatalogMenuPng(
          [
            {
              title: group.label,
              items: group.items.map((item) => ({
                modelKey: item.modelKey,
                name: item.label,
                img: item.img || modelImages[item.modelKey] || "",
                price: item.discounted || 0,
                original: item.original || 0,
                soldOut: Boolean(item.soldOut),
              })),
            },
          ],
          { unitLabel, header: menuHeader },
        ),
      );
      setExporting(false);
      if (!ok) {
        showToast("menuError");
        return;
      }
      setCopiedMenuGroupKey(group.key);
      window.setTimeout(
        () => setCopiedMenuGroupKey((k) => (k === group.key ? null : k)),
        2600,
      );
    },
    [modelImages, unitLabel, menuHeader, showToast],
  );

  const handleCopyCategory = useCallback(
    async (group) => {
      const items = availableItems(group);
      const url = await shortenCached(
        buildCatalogShareUrl(availabilityPrefs, {
          modelKeys: items.map((i) => i.modelKey).filter(Boolean),
        }),
      );
      const text = buildCatalogCategoryShareMessage({
        pickupReturnSummary,
        branchLabel,
        url,
        categoryLabel: group.label,
        items,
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
    // Giỏ trống → link chỉ mở đúng các máy hot liệt kê trong tin (models=), không phải cả catalog.
    const hotKeys = hasPickedList
      ? []
      : hotPicks
          .filter((p) => (p?.discounted ?? 0) > 0)
          .map((p) => p.modelKey)
          .filter(Boolean);
    const url = hotKeys.length
      ? await shortenCached(
          buildCatalogShareUrl(availabilityPrefs, { modelKeys: hotKeys }),
        )
      : await resolveShareUrl();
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
    shortenCached,
    availabilityPrefs,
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

  const menuLabel = hasPickedList
    ? pickedKeys.length === 1
      ? "Copy ảnh menu 1 máy"
      : `Copy ảnh menu ${pickedKeys.length} máy`
    : "Copy ảnh menu tất cả";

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
          disabled={busy}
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
          onClick={handleCopyMenuImage}
          disabled={busy || !menuCardCount}
          className="flex flex-1 items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#E85C9C] px-3 py-2.5 text-sm font-bold text-white hover:bg-[#d43487] transition-colors active:scale-[0.99] disabled:opacity-60"
        >
          {toast === "menu" ? (
            <Check size={16} className="shrink-0" />
          ) : (
            <ImageIcon size={16} className="shrink-0" />
          )}
          {toast === "menu" ? "Đã copy ảnh menu!" : menuLabel}
        </button>
        <button
          type="button"
          onClick={handleCopyLink}
          disabled={busy}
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
          <div className="flex flex-col divide-y divide-[#F1E6EB] rounded-xl border border-[#EADCE3] bg-white">
            {chipRows.map((row) => (
              <div key={row.key} className="flex flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="w-28 shrink-0 text-[12px] font-extrabold uppercase tracking-wide text-[#2b2523]">
                  {row.title}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {row.items.map((g) => {
                    const copied = copiedGroupKey === g.key;
                    const menuCopied = copiedMenuGroupKey === g.key;
                    const chipLabel = row.ownBrandRow ? g.short || g.label : g.label;
                    return (
                      <div key={g.key} className="inline-flex">
                        <button
                          type="button"
                          onClick={() => handleCopyCategory(g)}
                          disabled={busy}
                          title={`Copy tin nhắn các máy ${g.label} còn trống`}
                          className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-l-full border px-3 py-1 text-[12.5px] font-bold transition-colors active:scale-[0.98] disabled:opacity-60 ${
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
                          {chipLabel}
                          <span
                            className={`tabular-nums ${copied ? "text-emerald-600" : "text-[#9a8f8b]"}`}
                          >
                            {copied ? "Đã copy" : availableItems(g).length}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyCategoryMenu(g)}
                          disabled={busy}
                          title={`Copy ảnh menu ${g.label} (máy không trống hiện mờ như web)`}
                          aria-label={`Copy ảnh menu ${g.label}`}
                          className={`-ml-px inline-flex min-h-[32px] items-center gap-1 rounded-r-full border px-2.5 py-1 text-[12px] font-bold transition-colors active:scale-[0.98] disabled:opacity-60 ${
                            menuCopied
                              ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                              : "border-[#E2D3DA] bg-[#FFF5FA] text-[#E85C9C] hover:border-[#E85C9C]/60 hover:bg-[#fde8f0]"
                          }`}
                        >
                          {menuCopied ? (
                            <Check size={13} className="shrink-0" />
                          ) : (
                            <ImageIcon size={13} className="shrink-0" />
                          )}
                          {menuCopied ? "Đã copy" : "Ảnh"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {busy ? (
        <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-[#aaa]">
          <Loader2 size={11} className="animate-spin" />
          {exporting ? "Đang xuất hình menu…" : "Đang tạo link ngắn…"}
        </p>
      ) : null}

      {toast === "error" ? (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-rose-600">
          <AlertCircle size={12} className="shrink-0" />
          Không copy được — chạm giữ để copy thủ công.
        </p>
      ) : null}

      {toast === "menuError" ? (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-rose-600">
          <AlertCircle size={12} className="shrink-0" />
          Trình duyệt này không copy được ảnh — mở bằng Chrome / Safari để thử lại.
        </p>
      ) : null}
    </div>
  );
}
