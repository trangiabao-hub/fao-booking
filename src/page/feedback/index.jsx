import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Columns2,
  Link2,
  MessageSquare,
  Search,
  X,
} from "lucide-react";
import api from "../../config/axios";
import SlideNav from "../../components/SlideNav";
import FloatingContactButton from "../../components/FloatingContactButton";
import { useStaffAccess } from "../../hooks/useStaffAccess";
import { copyTextToClipboard } from "../../utils/clipboard";
import { shortenUrl } from "../../utils/shortLink";
import {
  buildFeedbackShareMessage,
  buildFeedbackViewUrl,
} from "../../utils/feedbackShareLink";
import { normalizeDevicesListResponse } from "../../utils/deviceBranch";
import deviceSeoSnapshot from "../../data/deviceSeoSnapshot.json";
import StylishTabs from "../../components/catalog/StylishTabs";
import { TONAL_CARDS } from "../../data/tonalCards";

const FALLBACK_IMG =
  "https://placehold.co/1200x800/FFE4F0/E85C9C?text=Anh+khach+chup";
const DEFAULT_CATEGORY_KEY = "all";
const DEFAULT_MODEL = "Tất cả máy";
/** Chỉ dùng khi không có ảnh thật — giữ vừa đủ để demo, tránh spam request. */
const MOCK_IMAGES_PER_MODEL = 6;
const GALLERY_PAGE_SIZE = 12;
/** Số chip dòng máy hiện sẵn; phần còn lại nằm sau nút "Xem thêm". */
const MODEL_CHIP_COLLAPSED_LIMIT = 10;
const ASPECT_RATIO_SEQUENCE = [
  "3 / 4",
  "4 / 5",
  "1 / 1",
  "16 / 9",
  "2 / 3",
  "5 / 6",
];
const MOCK_PLACEHOLDER_COLORS = [
  ["FFE4F0", "E85C9C"],
  ["FFF2CC", "B86A2A"],
  ["E7F5FF", "1E88E5"],
  ["EAFBE7", "2E7D32"],
  ["F3E8FF", "7E57C2"],
];

function normalizeDeviceName(name = "") {
  return String(name).replace(/\s*\(\d+\)\s*$/, "").trim();
}

function detectLineFromName(name = "") {
  const upper = String(name).toUpperCase();
  if (upper.includes("FUJIFILM") || upper.includes("FUJI")) return "FUJIFILM";
  if (upper.includes("CANON")) return "CANON";
  if (upper.includes("RICOH")) return "RICOH";
  if (upper.includes("SONY")) return "SONY";
  if (
    upper.includes("POCKET") ||
    upper.includes("GOPRO") ||
    upper.includes("DJI") ||
    upper.includes("INSTA360")
  ) {
    return "ACTION CAM";
  }
  return "KHÁC";
}

const FEEDBACK_PARENT_TAB_BRANDS = [
  { id: "canon", label: "Canon" },
  { id: "fujifilm", label: "Fujifilm" },
  { id: "ricoh", label: "Ricoh" },
  { id: "sony", label: "Sony" },
];

function parentTabBrandId(label = "") {
  const t = compactToken(label);
  if (!t) return null;
  if (t.includes("fuji")) return "fujifilm";
  if (t.includes("canon")) return "canon";
  if (t.includes("ricoh")) return "ricoh";
  if (t.includes("sony")) return "sony";
  return null;
}

function isAllowedFeedbackBrandLine(line = "") {
  const t = compactToken(line);
  if (!t) return false;
  if (t.includes("fuji")) return true;
  if (t.includes("canon")) return true;
  if (t.includes("ricoh")) return true;
  if (t.includes("sony")) return true;
  return false;
}

/**
 * Lens / flash / phụ kiện — nhóm riêng để chip máy ảnh không bị loãng.
 * Chỉ khớp khi tên *mở đầu* bằng từ khoá phụ kiện, tránh nhận nhầm body kèm kit
 * (vd "Fujifilm XT30II + Len 18-55" vẫn là máy ảnh).
 */
const FEEDBACK_ACCESSORY_NAME_PREFIXES = [
  "LENS",
  "LEN",
  "ỐNG KÍNH",
  "FLASH",
  "TRIGGER",
  "SPEEDLITE",
  "SOFTBOX",
  "TRIPOD",
  "GIMBAL",
  "TAY CẦM",
  "MICROPHONE",
  "MIC",
  "THẺ NHỚ",
  "PIN",
  "SẠC",
];

function isFeedbackAccessoryName(name = "") {
  const upper = String(name).trim().toUpperCase();
  if (!upper) return false;
  return FEEDBACK_ACCESSORY_NAME_PREFIXES.some(
    (prefix) => upper === prefix || upper.startsWith(`${prefix} `) || upper.startsWith(`${prefix},`),
  );
}

/** Dòng dữ liệu nội bộ (đơn test của shop) — không đưa lên trang feedback. */
function isFeedbackInternalTestName(name = "") {
  return /^test\b/i.test(String(name).trim());
}

function sanitizeQuery(value = "") {
  return String(value).toLowerCase().trim().replace(/\s+/g, " ");
}

function compactToken(value = "") {
  return sanitizeQuery(value).replace(/\s+/g, "");
}

function normalizeId(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function normalizeImageList(value) {
  if (!value) return [];
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const item of value) {
    if (typeof item === "string" && item.trim()) {
      out.push(item.trim());
      continue;
    }
    if (item && typeof item === "object") {
      const maybeUrl = item.url || item.image || item.src || item.path;
      if (typeof maybeUrl === "string" && maybeUrl.trim()) {
        out.push(maybeUrl.trim());
      }
    }
  }
  return out;
}

function pickDescription(source = {}) {
  return (
    source?.feedbackDescription ||
    source?.description ||
    source?.catalogDescription ||
    source?.summary ||
    source?.note ||
    ""
  );
}

/** API hay trả tên máy FULL CAPS — đổi dạng đọc được; cụm có số (XT20, R50) giữ IN HOA. */
function formatFeedbackModelTitle(raw = "") {
  const s = String(raw).trim();
  if (!s) return s;
  if (/[a-zàáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứửữựỳýỷỹđ]/u.test(s)) {
    return s;
  }
  return s
    .split(/(\s+)/)
    .map((p) => {
      if (/^\s+$/.test(p)) return p;
      if (/^\(\d+\)$/.test(p)) return p;
      if (/^[A-Z0-9.-]+$/i.test(p) && /\d/.test(p)) return p.toUpperCase();
      if (p.length <= 1) return p.toUpperCase();
      return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
    })
    .join("");
}

const BRAND_CASE = {
  canon: "Canon", fujifilm: "Fujifilm", fuji: "Fujifilm", sony: "Sony", dji: "DJI", ricoh: "Ricoh",
  insta360: "Insta360", samsung: "Samsung", godox: "Godox", tamron: "Tamron", sigma: "Sigma",
};
const UPPER_WORDS = new Set(["eos", "ii", "iii", "iv", "rf", "ef", "xf", "xc", "is", "stm", "usm", "gr", "zv", "lm", "ois", "wr"]);

/** Consistent display name: "Body CANON EOS R" → "Canon EOS R"; optional brand strip inside a brand tab. */
function prettyModelName(raw = "", { stripBrand = false } = {}) {
  let tokens = String(raw).trim().replace(/\s+/g, " ").split(" ").filter(Boolean);
  if (tokens.length > 1 && /^body$/i.test(tokens[0])) tokens = tokens.slice(1);
  let out = tokens.map((tok) => {
    const low = tok.toLowerCase();
    if (BRAND_CASE[low]) return BRAND_CASE[low];
    if (/^\(\d+\)$/.test(tok)) return tok;
    if (/^f\//i.test(tok)) return `f/${tok.slice(2)}`;
    if (/\d/.test(tok)) return tok.toUpperCase().replace(/MM\b/g, "mm");
    if (UPPER_WORDS.has(low)) return low.toUpperCase();
    return low.charAt(0).toUpperCase() + low.slice(1);
  });
  if (stripBrand && out.length > 1 && Object.values(BRAND_CASE).includes(out[0])) out = out.slice(1);
  return out.join(" ");
}

/** Staff-written blurb "Canon R50 Phù hợp: … Ưu điểm: - a - b" → { fit, pros[] } (null if not in that shape). */
function parseModelBlurb(text = "") {
  const s = String(text).replace(/\s+/g, " ").trim();
  const fit = s.match(/Phù hợp:\s*(.*?)(?=Ưu điểm:|$)/i)?.[1]?.replace(/\s*-\s*$/, "").trim() || "";
  const prosRaw = s.match(/Ưu điểm:\s*(.*)$/i)?.[1] || "";
  const pros = prosRaw.split(/(?:^|\s)-\s+/).map((x) => x.trim()).filter(Boolean);
  if (!fit && !pros.length) return null;
  return { fit, pros };
}

function formatCategoryTabLabel(label = "", key = "") {
  if (key === DEFAULT_CATEGORY_KEY) return "Tất cả";
  return formatFeedbackModelTitle(label) || String(label).trim() || "Khác";
}
/**
 * Cùng model (modelKey): lấy feedback từ máy có "(1)" cuối tên (máy đầu dòng).
 * Không có thì theo unitNo tăng dần, rồi representativeDevice.
 */
function pickFirstUnitDeviceForFeedback(row, deviceById) {
  if (!row) return null;
  const ids = row.groupDeviceIds ? Array.from(row.groupDeviceIds) : [];
  const list = [];
  for (const rawId of ids) {
    const d = deviceById.get(normalizeId(rawId));
    if (d) list.push(d);
  }
  if (list.length === 0 && row.representativeDevice) {
    list.push(row.representativeDevice);
  }
  if (list.length === 0) return null;

  const parenOne = list.find((d) =>
    /\(\s*1\s*\)\s*$/.test(String(d?.name || "").trim()),
  );
  if (parenOne) return parenOne;

  const sorted = [...list].sort((a, b) => {
    const ua = Number(a?.unitNo);
    const ub = Number(b?.unitNo);
    const na = Number.isFinite(ua) ? ua : 9999;
    const nb = Number.isFinite(ub) ? ub : 9999;
    if (na !== nb) return na - nb;
    return Number(a?.id) - Number(b?.id);
  });
  return sorted[0] || null;
}

function resolveModelIdentityFromItem(item, deviceById) {
  const modelKey =
    String(item?.modelKey || item?.device?.modelKey || "").trim() || null;
  if (modelKey) return modelKey;
  const deviceId = normalizeId(item?.deviceId || item?.device?.id);
  if (!deviceId) return null;
  const device = deviceById.get(deviceId);
  if (!device) return null;
  return (String(device?.modelKey || "").trim() || normalizeDeviceName(device?.name || "") || null);
}

function buildModelFeedbackMap(items = []) {
  const grouped = new Map();
  for (const item of items) {
    const modelKey =
      (item.modelKey || "").trim() || normalizeDeviceName(item.name || "");
    if (!modelKey) continue;
    const row = grouped.get(modelKey) || {
      modelKey,
      displayName: normalizeDeviceName(item.name || modelKey),
      line: detectLineFromName(item.name || modelKey),
      images: [],
      groupDeviceIds: new Set(),
      orderNumber: item.orderNumber ?? Number.POSITIVE_INFINITY,
      representativeDevice: item,
    };

    const sourceImages = Array.isArray(item.images) ? item.images : [];
    for (const img of sourceImages) {
      if (img && !row.images.includes(img)) row.images.push(img);
    }
    if (item?.id !== undefined && item?.id !== null) {
      row.groupDeviceIds.add(normalizeId(item.id));
    }

    if ((item.orderNumber ?? Number.POSITIVE_INFINITY) < row.orderNumber) {
      row.orderNumber = item.orderNumber ?? Number.POSITIVE_INFINITY;
      row.representativeDevice = item;
    }
    grouped.set(modelKey, row);
  }

  return Array.from(grouped.values()).sort(
    (a, b) => (a.orderNumber ?? 999999) - (b.orderNumber ?? 999999),
  );
}

function normalizeFromCatalogPath(value = "") {
  const raw = String(value || "").trim();
  if (!raw.startsWith("/")) return "/catalog";
  if (!raw.startsWith("/catalog")) return raw.startsWith("/") ? raw : `/catalog`;
  return raw;
}

function catalogCategoryKeyToParam(categoryKey, apiCategories = []) {
  if (!categoryKey || categoryKey === DEFAULT_CATEGORY_KEY) return null;
  if (!String(categoryKey).startsWith("cat_")) return null;
  const id = String(categoryKey).replace(/^cat_/, "");
  const cat = apiCategories.find((c) => String(c.id) === id);
  const name = String(cat?.name || "").trim();
  return name ? name.toLowerCase() : null;
}

function resolveCategoryKeyForModelRow(row, categoryOptions) {
  if (!row?.groupDeviceIds?.size) return null;
  for (const opt of categoryOptions) {
    if (!opt.deviceIds) continue;
    for (const gid of row.groupDeviceIds) {
      if (opt.deviceIds.has(normalizeId(gid))) return opt.key;
    }
  }
  return null;
}

const SEO_SLUG_INDEX = Object.fromEntries(
  (deviceSeoSnapshot.models || []).map((m) => [
    String(m.slug || "").replace(/^\/|\/$/g, ""),
    { modelKey: m.modelKey, displayName: m.displayName },
  ]),
);

/** Đọc intent deep-link một lần — trước khi URL sync xóa modelKey. */
function readPendingDeepLink(searchParams) {
  const modelKey = String(searchParams.get("modelKey") || "").trim();
  const displayNameHint = String(searchParams.get("model") || "").trim();
  const fromRaw = String(searchParams.get("from") || "").trim();

  if (modelKey) {
    return { modelKey, displayNameHint, fromPath: fromRaw || null };
  }

  const fromSlug = fromRaw.replace(/^\/|\/$/g, "");
  const fromSeo = SEO_SLUG_INDEX[fromSlug];
  if (fromSeo?.modelKey) {
    return {
      modelKey: fromSeo.modelKey,
      displayNameHint: fromSeo.displayName || displayNameHint,
      fromPath: fromRaw || null,
    };
  }

  if (displayNameHint) {
    return { modelKey: null, displayNameHint, fromPath: fromRaw || null };
  }

  return null;
}

function findModelRowForDeepLink(modelRows, { modelKey, displayNameHint }) {
  if (!modelRows?.length) return null;

  const key = String(modelKey || "").trim().toLowerCase();
  if (key) {
    const byKey = modelRows.find(
      (item) => String(item.modelKey || "").trim().toLowerCase() === key,
    );
    if (byKey) return byKey;
  }

  const hint = String(displayNameHint || "").trim();
  if (!hint) return null;

  const token = compactToken(hint);
  const seoEntry = Object.values(SEO_SLUG_INDEX).find((entry) => {
    const seoName = compactToken(entry.displayName || "");
    const seoKey = compactToken(entry.modelKey || "");
    return seoName === token || seoName.includes(token) || token.includes(seoName) || seoKey === token;
  });
  if (seoEntry?.modelKey) {
    const bySeoKey = modelRows.find(
      (item) =>
        String(item.modelKey || "").trim().toLowerCase() ===
        String(seoEntry.modelKey).trim().toLowerCase(),
    );
    if (bySeoKey) return bySeoKey;
  }

  return (
    modelRows.find((item) => {
      const mk = compactToken(item.modelKey);
      const dn = compactToken(item.displayName);
      const fmt = compactToken(formatFeedbackModelTitle(item.displayName));
      return (
        mk === token ||
        dn === token ||
        fmt === token ||
        dn.includes(token) ||
        token.includes(dn) ||
        fmt.includes(token) ||
        token.includes(fmt)
      );
    }) || null
  );
}

/** Tên gửi API gallery — phải khớp backend (vd. CANON EOS R50, không phải Canon R50). */
function galleryModelParamForRow(row) {
  if (!row) return null;
  return String(row.displayName || row.modelKey || "").trim() || null;
}

/** Quay catalog: giữ query (ngày, chi nhánh, giá…), bỏ lọc/scroll theo từng máy; đồng bộ tab category. */
function buildCatalogBackHref(fromCatalogPath, categoryKey, apiCategories) {
  const base = normalizeFromCatalogPath(fromCatalogPath);
  try {
    const url = new URL(base, "https://fao.local");
    const params = url.searchParams;
    params.delete("q");
    params.delete("focusModel");
    const catParam = catalogCategoryKeyToParam(categoryKey, apiCategories);
    if (catParam && categoryKey !== DEFAULT_CATEGORY_KEY) {
      params.set("category", catParam);
    } else {
      params.delete("category");
    }
    const qs = params.toString();
    return `${url.pathname}${qs ? `?${qs}` : ""}`;
  } catch {
    return base;
  }
}

function buildMockPlaceholder(modelName = "", index = 0) {
  const [bg, fg] =
    MOCK_PLACEHOLDER_COLORS[index % MOCK_PLACEHOLDER_COLORS.length];
  const widths = [900, 1000, 1080, 1200];
  const heights = [1200, 1400, 900, 1600, 1100];
  const w = widths[index % widths.length];
  const h = heights[index % heights.length];
  const label = encodeURIComponent(`${modelName} anh ${index + 1}`);
  return `https://placehold.co/${w}x${h}/${bg}/${fg}?text=${label}`;
}

function buildMockRichGallery(images = [], modelName = "", targetCount = 12) {
  const baseImages = Array.from(new Set((images || []).filter(Boolean)));
  const result = [];
  const target = Math.max(targetCount, baseImages.length || 1);

  for (let i = 0; i < target; i += 1) {
    if (i < baseImages.length) {
      result.push(baseImages[i]);
      continue;
    }

    if (baseImages.length > 0) {
      // Reuse ảnh thật để nhìn tự nhiên hơn, kèm mock key để tách item
      const source = baseImages[i % baseImages.length];
      result.push(`${source}${source.includes("?") ? "&" : "?"}mock=${i + 1}`);
      continue;
    }

    result.push(buildMockPlaceholder(modelName, i));
  }

  return result;
}

function getAspectRatioByIndex(index = 0) {
  return ASPECT_RATIO_SEQUENCE[index % ASPECT_RATIO_SEQUENCE.length];
}

const COMPARE_PAGE_SIZE = 6;
const COMPARE_SIDE_STYLES = [
  { tag: "A", tint: "bg-white", badge: "bg-[#2b2523] text-white" },
  { tag: "B", tint: "bg-[#f3ede8]", badge: "border border-[#2b2523] bg-white text-[#2b2523]" },
];
const MAX_COMPARE_MODELS = 2;

/** Tải ảnh feedback theo trang cho 1 dòng máy (dùng trong chế độ so sánh). */
function useCompareGallery(name, modelKey) {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setItems([]);
    setPage(0);
    setTotalPages(1);
    setTotal(0);
  }, [name]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    api
      .get("/v1/feedback/gallery", {
        params: {
          category: DEFAULT_CATEGORY_KEY,
          model: name,
          page,
          size: COMPARE_PAGE_SIZE,
        },
      })
      .then((res) => {
        if (cancelled) return;
        const content = Array.isArray(res.data?.content) ? res.data.content : [];
        setItems((prev) => {
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...content.filter((i) => !seen.has(i.id))];
        });
        setTotalPages(Math.max(1, res.data?.totalPages ?? 1));
        setTotal(res.data?.totalElements ?? content.length);
      })
      .catch(() => {
        if (!cancelled) setError("Không tải được ảnh. Thử lại sau.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [name, page]);

  const visible = useMemo(() => {
    const key = String(modelKey || "").trim().toLowerCase();
    if (!key) return items;
    return items.filter(
      (i) => String(i.modelKey || "").trim().toLowerCase() === key,
    );
  }, [items, modelKey]);

  return {
    items: visible,
    total,
    loading,
    error,
    hasMore: page < totalPages - 1,
    loadMore: () => setPage((p) => p + 1),
  };
}

function CompareCell({ item, name }) {
  return (
    <div className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-[#ece4de]">
      <img
        src={item.image || FALLBACK_IMG}
        alt={`${formatFeedbackModelTitle(name)} thực tế`}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-contain"
      />
    </div>
  );
}

/**
 * So sánh 2 máy: mỗi máy một nửa màn hình (nền màu + nhãn A/B), tên máy dính trên cùng khi cuộn.
 * Mỗi bên chia 1 / 2 / 3 ảnh mỗi hàng theo chiều rộng màn hình; ô cùng tỉ lệ nên hàng hai bên thẳng nhau.
 */
function ComparePanel({ models, onRemove }) {
  const left = useCompareGallery(models[0].name, models[0].modelKey);
  const right = useCompareGallery(models[1].name, models[1].modelKey);
  const sides = [left, right];
  const loading = left.loading || right.loading;
  const error = left.error || right.error;
  const hasMore = left.hasMore || right.hasMore;
  const empty = left.items.length === 0 && right.items.length === 0;

  return (
    <div className="border border-[rgba(43,37,35,0.16)] bg-white">
      <div className="sticky top-0 z-20 grid grid-cols-2 divide-x divide-[rgba(43,37,35,0.16)] border-b border-[rgba(43,37,35,0.16)]">
        {models.map((m, idx) => {
          const style = COMPARE_SIDE_STYLES[idx];
          return (
            <div
              key={m.name}
              className={`flex min-w-0 items-center justify-between gap-2 px-2 py-2 sm:px-4 ${style.tint}`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center text-xs font-bold ${style.badge}`}
                >
                  {style.tag}
                </span>
                <div className="min-w-0">
                  <h3 className="line-clamp-2 font-['Oswald'] text-[15px] font-medium uppercase leading-snug text-[#2b2523] sm:text-lg">
                    {prettyModelName(m.name)}
                  </h3>
                  <p className="text-[11px] font-medium text-[#8a7f7a]">
                    {sides[idx].total} ảnh thực tế
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemove(m.name)}
                aria-label={`Bỏ ${prettyModelName(m.name)}`}
                className="shrink-0 border border-[rgba(43,37,35,0.28)] bg-white p-1 text-[#2b2523] hover:border-[#2b2523]"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 divide-x divide-[rgba(43,37,35,0.16)]">
        {models.map((m, idx) => (
          <div
            key={m.name}
            className={`min-w-0 p-1.5 sm:p-3 ${COMPARE_SIDE_STYLES[idx].tint}`}
          >
            <div className="grid grid-cols-1 gap-1.5 sm:gap-3 md:grid-cols-2 xl:grid-cols-3">
              {sides[idx].items.map((item) => (
                <CompareCell key={item.id} item={item} name={m.name} />
              ))}
              {sides[idx].loading &&
                Array.from({ length: 3 }).map((_, n) => (
                  <div
                    key={`sk-${n}`}
                    className="aspect-[3/4] w-full animate-pulse bg-[#ece4de]"
                  />
                ))}
            </div>
          </div>
        ))}
      </div>

      {error && <p className="px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
      {!loading && !error && empty && (
        <p className="py-6 text-center text-[13px] text-[#5d5450]">
          Chưa có ảnh feedback cho hai máy này.
        </p>
      )}
      {!loading && hasMore && (
        <div className="p-2 sm:p-3">
          <button
            type="button"
            onClick={() => {
              if (left.hasMore) left.loadMore();
              if (right.hasMore) right.loadMore();
            }}
            className="h-10 w-full border border-[rgba(43,37,35,0.28)] bg-white text-[13px] font-semibold text-[#2b2523] hover:border-[#2b2523]"
          >
            Xem thêm ảnh
          </button>
        </div>
      )}
    </div>
  );
}

export default function FeedbackPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [devices, setDevices] = useState([]);
  const [apiCategories, setApiCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const initialCategory =
    searchParams.get("category") || searchParams.get("line") || DEFAULT_CATEGORY_KEY;
  const fromCatalogPath = normalizeFromCatalogPath(searchParams.get("from"));
  const pendingDeepLinkRef = useRef(readPendingDeepLink(searchParams));
  const deepLinkAppliedRef = useRef(false);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedModel, setSelectedModel] = useState(DEFAULT_MODEL);
  const [selectedModelKey, setSelectedModelKey] = useState("");
  const [modelQuery, setModelQuery] = useState("");
  const [showAllModels, setShowAllModels] = useState(false);
  const [galleryPage, setGalleryPage] = useState(0);
  const [galleryPayload, setGalleryPayload] = useState(null);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState("");
  const { isStaff } = useStaffAccess();
  const initialCompare = useMemo(
    () => searchParams.getAll("compare").filter(Boolean).slice(0, MAX_COMPARE_MODELS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  /** null | "compare" (so sánh 2 máy) | "send" (staff chọn nhiều máy để copy tin nhắn). */
  const [pickMode, setPickMode] = useState(initialCompare.length ? "compare" : null);
  const [pickedModels, setPickedModels] = useState(initialCompare);
  const [copyState, setCopyState] = useState(null);
  const [copyBusy, setCopyBusy] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchDevices = async () => {
      setLoading(true);
      setError("");
      try {
        const [res, categoriesRes] = await Promise.all([
          api.get("v1/devices", {
            params: { type: "DEVICE", includeFeedbackImages: false },
          }),
          api
            .get("v1/device-categories/with-items", {
              params: { includeFeedbackImages: false },
            })
            .catch(() => ({ data: [] })),
        ]);
        if (!isMounted) return;
        setDevices(normalizeDevicesListResponse(res.data));
        setApiCategories(Array.isArray(categoriesRes?.data) ? categoriesRes.data : []);
      } catch {
        if (!isMounted) return;
        setError("Không tải được ảnh thực tế. Vui lòng thử lại.");
        setDevices([]);
        setApiCategories([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchDevices();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setGalleryPage(0);
  }, [selectedCategory, selectedModel]);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    const load = async () => {
      setGalleryLoading(true);
      setGalleryError("");
      try {
        const params = {
          category: selectedCategory,
          page: galleryPage,
          size: GALLERY_PAGE_SIZE,
        };
        if (selectedModel && selectedModel !== DEFAULT_MODEL) {
          params.model = selectedModel;
        }
        const res = await api.get("/v1/feedback/gallery", { params });
        if (!cancelled) setGalleryPayload(res.data || null);
      } catch {
        if (!cancelled) {
          setGalleryError("Không tải được danh sách ảnh. Thử lại sau.");
          setGalleryPayload(null);
        }
      } finally {
        if (!cancelled) setGalleryLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [loading, selectedCategory, selectedModel, galleryPage]);

  const modelRows = useMemo(() => {
    const cameraDevices = devices.filter(
      (item) => String(item.type || "").toUpperCase() === "DEVICE",
    );
    return buildModelFeedbackMap(cameraDevices).map((item) => ({
      ...item,
      coverImage: item.images[0] || FALLBACK_IMG,
      gallery: buildMockRichGallery(
        item.images.length > 0 ? item.images : [FALLBACK_IMG],
        item.displayName,
        MOCK_IMAGES_PER_MODEL,
      ),
    }));
  }, [devices]);

  const deviceById = useMemo(() => {
    const map = new Map();
    for (const d of devices) {
      const id = normalizeId(d?.id);
      if (id) map.set(id, d);
    }
    return map;
  }, [devices]);

  const { categoryOptions, modelMetaByCategory, modelMetaGlobal } = useMemo(() => {
    const modelByCategory = new Map();
    const modelGlobal = new Map();

    const dynamic = apiCategories.map((cat) => {
      const key = `cat_${cat.id}`;
      const items = Array.isArray(cat.items) ? cat.items : [];
      const deviceIds = new Set(
        items.map((item) => normalizeId(item.deviceId || item?.device?.id)).filter(Boolean),
      );

      for (const item of items) {
        const identity = resolveModelIdentityFromItem(item, deviceById);
        if (!identity) continue;
        const modelToken = compactToken(identity);
        if (!modelToken) continue;
        const itemDescription = pickDescription(item);
        const itemImages = normalizeImageList(
          item?.feedbackImages || item?.images || item?.photoUrls,
        );
        const payload = {
          description: itemDescription,
          images: itemImages,
        };
        modelByCategory.set(`${key}::${modelToken}`, payload);
        if (!modelGlobal.has(modelToken)) {
          modelGlobal.set(modelToken, payload);
        }
      }

      return {
        key,
        label: String(cat.name || "").toUpperCase(),
        description: pickDescription(cat),
        feedbackImages: normalizeImageList(
          cat?.feedbackImages || cat?.images || cat?.photoUrls,
        ),
        deviceIds,
      };
    });

    return {
      categoryOptions: [
        {
          key: DEFAULT_CATEGORY_KEY,
          label: "TẤT CẢ",
          description: "",
          feedbackImages: [],
          deviceIds: null,
        },
        ...dynamic,
      ],
      modelMetaByCategory: modelByCategory,
      modelMetaGlobal: modelGlobal,
    };
  }, [apiCategories, deviceById]);

  const parentTabCategories = useMemo(() => {
    const allTab = categoryOptions.find((c) => c.key === DEFAULT_CATEGORY_KEY);
    const byBrand = new Map();
    for (const cat of categoryOptions) {
      if (cat.key === DEFAULT_CATEGORY_KEY) continue;
      const brandId = parentTabBrandId(cat.label);
      if (!brandId || byBrand.has(brandId)) continue;
      const preset = FEEDBACK_PARENT_TAB_BRANDS.find((b) => b.id === brandId);
      byBrand.set(brandId, { ...cat, label: preset?.label || cat.label });
    }
    return [
      allTab,
      ...FEEDBACK_PARENT_TAB_BRANDS.map((b) => byBrand.get(b.id)).filter(Boolean),
    ].filter(Boolean);
  }, [categoryOptions]);

  const allowedParentCategoryKeys = useMemo(
    () =>
      new Set(
        parentTabCategories
          .filter((c) => c.key !== DEFAULT_CATEGORY_KEY)
          .map((c) => c.key),
      ),
    [parentTabCategories],
  );

  useEffect(() => {
    if (parentTabCategories.length === 0) return;
    if (!parentTabCategories.some((c) => c.key === selectedCategory)) {
      setSelectedCategory(DEFAULT_CATEGORY_KEY);
    }
  }, [parentTabCategories, selectedCategory]);

  const categoryFilteredRows = useMemo(() => {
    /** groupDeviceIds là Set nên duyệt bằng for..of, không dùng method của Array. */
    const rowHasDeviceIn = (row, deviceIds) => {
      if (!deviceIds) return false;
      for (const gid of row?.groupDeviceIds || []) {
        if (deviceIds.has(normalizeId(gid))) return true;
      }
      return false;
    };

    const rowInAllowedBrand = (row) => {
      for (const opt of categoryOptions) {
        if (!allowedParentCategoryKeys.has(opt.key)) continue;
        if (rowHasDeviceIn(row, opt.deviceIds)) return true;
      }
      return isAllowedFeedbackBrandLine(
        row.line || detectLineFromName(row.displayName),
      );
    };

    const active =
      selectedCategory === DEFAULT_CATEGORY_KEY
        ? null
        : categoryOptions.find((c) => c.key === selectedCategory);

    const rows = active?.deviceIds
      ? modelRows.filter((row) => rowHasDeviceIn(row, active.deviceIds))
      : modelRows.filter(rowInAllowedBrand);

    return rows.filter((row) => !isFeedbackInternalTestName(row.displayName));
  }, [
    modelRows,
    categoryOptions,
    selectedCategory,
    allowedParentCategoryKeys,
  ]);

  const modelOptions = useMemo(() => {
    return [
      DEFAULT_MODEL,
      ...categoryFilteredRows.map((item) => item.displayName).filter(Boolean),
    ];
  }, [categoryFilteredRows]);

  /** Máy ảnh trước, dòng nhiều ảnh feedback lên đầu; lens/phụ kiện xuống nhóm sau. */
  const modelChoices = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const row of categoryFilteredRows) {
      const value = row.displayName;
      if (!value || seen.has(value)) continue;
      seen.add(value);
      out.push({
        value,
        label: formatFeedbackModelTitle(value),
        photoCount: Array.isArray(row.images) ? row.images.length : 0,
        isAccessory: isFeedbackAccessoryName(value),
      });
    }
    return out.sort((a, b) => {
      if (a.isAccessory !== b.isAccessory) return a.isAccessory ? 1 : -1;
      if (b.photoCount !== a.photoCount) return b.photoCount - a.photoCount;
      return a.label.localeCompare(b.label, "vi");
    });
  }, [categoryFilteredRows]);

  const modelSearchToken = compactToken(modelQuery);

  const searchedModelChoices = useMemo(() => {
    if (!modelSearchToken) return modelChoices;
    return modelChoices.filter((choice) =>
      compactToken(choice.value).includes(modelSearchToken),
    );
  }, [modelChoices, modelSearchToken]);

  const { visibleCameraChoices, visibleAccessoryChoices, hiddenModelCount } =
    useMemo(() => {
      const cameras = searchedModelChoices.filter((c) => !c.isAccessory);
      const accessories = searchedModelChoices.filter((c) => c.isAccessory);
      const collapsed = !modelSearchToken && !showAllModels;
      if (!collapsed) {
        return {
          visibleCameraChoices: cameras,
          visibleAccessoryChoices: accessories,
          hiddenModelCount: 0,
        };
      }
      const shown = cameras.slice(0, MODEL_CHIP_COLLAPSED_LIMIT);
      // Dòng đang chọn luôn nhìn thấy, kể cả khi nằm ngoài phần thu gọn.
      const selected = searchedModelChoices.find(
        (c) => c.value === selectedModel,
      );
      if (selected && !shown.some((c) => c.value === selected.value)) {
        shown.push(selected);
      }
      return {
        visibleCameraChoices: shown,
        visibleAccessoryChoices: [],
        hiddenModelCount:
          cameras.length + accessories.length - shown.length,
      };
    }, [searchedModelChoices, modelSearchToken, showAllModels, selectedModel]);

  useEffect(() => {
    if (modelRows.length === 0 || categoryOptions.length === 0) return;
    if (deepLinkAppliedRef.current) return;
    if (!pendingDeepLinkRef.current) {
      deepLinkAppliedRef.current = true;
      return;
    }

    const row = findModelRowForDeepLink(modelRows, pendingDeepLinkRef.current);
    if (row) {
      const galleryModel = galleryModelParamForRow(row);
      if (galleryModel) setSelectedModel(galleryModel);
      setSelectedModelKey(String(row.modelKey || "").trim());
      const catKey = resolveCategoryKeyForModelRow(row, categoryOptions);
      if (catKey) setSelectedCategory(catKey);
    }
    deepLinkAppliedRef.current = true;
  }, [modelRows, categoryOptions]);

  useEffect(() => {
    if (modelRows.length === 0) return;
    if (!deepLinkAppliedRef.current) return;
    if (modelOptions.includes(selectedModel)) return;
    if (selectedModel === DEFAULT_MODEL) return;

    const row = findModelRowForDeepLink(modelRows, {
      modelKey: selectedModelKey,
      displayNameHint: selectedModel,
    });

    if (row) {
      const galleryModel = galleryModelParamForRow(row);
      if (galleryModel && galleryModel !== selectedModel) setSelectedModel(galleryModel);
      if (row.modelKey && row.modelKey !== selectedModelKey) {
        setSelectedModelKey(String(row.modelKey).trim());
      }
      return;
    }

    setSelectedModel(DEFAULT_MODEL);
    setSelectedModelKey("");
  }, [modelRows, modelOptions, selectedModel, selectedModelKey]);

  const backToCatalogHref = useMemo(
    () => buildCatalogBackHref(fromCatalogPath, selectedCategory, apiCategories),
    [fromCatalogPath, selectedCategory, apiCategories],
  );

  const filteredRows = useMemo(() => {
    return categoryFilteredRows.filter((item) => {
      if (selectedModel === DEFAULT_MODEL) return true;
      return sanitizeQuery(item.displayName) === sanitizeQuery(selectedModel);
    });
  }, [categoryFilteredRows, selectedModel]);

  const selectedCategoryOption = useMemo(
    () => categoryOptions.find((c) => c.key === selectedCategory) || null,
    [categoryOptions, selectedCategory],
  );

  const selectedModelRow = useMemo(() => {
    if (selectedModel === DEFAULT_MODEL) return null;
    if (selectedModelKey) {
      const byKey = categoryFilteredRows.find(
        (item) =>
          String(item.modelKey || "").trim().toLowerCase() ===
          selectedModelKey.toLowerCase(),
      );
      if (byKey) return byKey;
    }
    const target = compactToken(selectedModel);
    return (
      categoryFilteredRows.find((item) => compactToken(item.displayName) === target) ||
      categoryFilteredRows.find((item) =>
        compactToken(item.displayName).includes(target),
      ) ||
      null
    );
  }, [categoryFilteredRows, selectedModel, selectedModelKey]);

  const resolveModelMeta = useCallback(
    (row) => {
      if (!row) return null;
      const token = compactToken(row.modelKey || row.displayName);
      if (!token) return null;
      if (selectedCategory !== DEFAULT_CATEGORY_KEY) {
        const scoped = modelMetaByCategory.get(`${selectedCategory}::${token}`);
        if (scoped) return scoped;
      }
      return modelMetaGlobal.get(token) || null;
    },
    [selectedCategory, modelMetaByCategory, modelMetaGlobal],
  );

  const galleryItems = useMemo(() => {
    const rows = Array.isArray(galleryPayload?.content) ? galleryPayload.content : [];
    const mapped = rows.map((row) => {
      return {
        id: row.id,
        modelKey: row.modelKey,
        modelName: row.modelName,
        line: row.line,
        image: row.image || FALLBACK_IMG,
      };
    });
    if (selectedModelKey && selectedModel !== DEFAULT_MODEL) {
      const key = selectedModelKey.toLowerCase();
      return mapped.filter(
        (item) => String(item.modelKey || "").trim().toLowerCase() === key,
      );
    }
    return mapped;
  }, [galleryPayload, selectedModelKey, selectedModel]);

  const galleryTotal = galleryPayload?.totalElements ?? 0;
  const galleryTotalPages = Math.max(1, galleryPayload?.totalPages ?? 1);

  const filterDescription = useMemo(() => {
    if (selectedModelRow) {
      const primaryFb = pickFirstUnitDeviceForFeedback(
        selectedModelRow,
        deviceById,
      );
      const devDesc = String(primaryFb?.feedbackDescription || "").trim();
      if (devDesc) return devDesc;
      const modelMeta = resolveModelMeta(selectedModelRow);
      if (modelMeta?.description) return modelMeta.description;
      return `Ảnh feedback thực tế khách chụp từ dòng ${selectedModelRow.displayName}.`;
    }
    if (selectedCategoryOption && selectedCategory !== DEFAULT_CATEGORY_KEY) {
      if (selectedCategoryOption.description) return selectedCategoryOption.description;
      return `Bộ ảnh feedback của danh mục ${selectedCategoryOption.label}.`;
    }
    return "Khám phá ảnh feedback thực tế theo từng dòng máy để chọn thiết bị phù hợp.";
  }, [
    selectedModelRow,
    resolveModelMeta,
    selectedCategoryOption,
    selectedCategory,
    deviceById,
  ]);

  const handleCategorySelect = useCallback((key) => {
    setSelectedCategory(key);
    setSelectedModel(DEFAULT_MODEL);
    setSelectedModelKey("");
    setModelQuery("");
    setShowAllModels(false);
  }, []);

  const handleModelSelectChange = useCallback(
    (value) => {
      setSelectedModel(value);
      if (value === DEFAULT_MODEL) {
        setSelectedModelKey("");
        return;
      }
      const row =
        modelRows.find((item) => item.displayName === value) ||
        findModelRowForDeepLink(modelRows, { modelKey: null, displayNameHint: value });
      setSelectedModelKey(row?.modelKey ? String(row.modelKey).trim() : "");
      if (row?.displayName && row.displayName !== value) {
        setSelectedModel(galleryModelParamForRow(row));
      }
    },
    [modelRows],
  );

  const handlePickModeToggle = useCallback(
    (mode) => {
      setCopyState(null);
      if (pickMode === mode) {
        setPickMode(null);
        setPickedModels([]);
        return;
      }
      setPickMode(mode);
      setPickedModels(selectedModel !== DEFAULT_MODEL ? [selectedModel] : []);
    },
    [pickMode, selectedModel],
  );

  const handleModelChipClick = useCallback(
    (value) => {
      if (!pickMode) {
        handleModelSelectChange(value);
        return;
      }
      setPickedModels((prev) => {
        if (prev.includes(value)) return prev.filter((v) => v !== value);
        if (pickMode === "compare" && prev.length >= MAX_COMPARE_MODELS) {
          return [...prev.slice(1), value];
        }
        return [...prev, value];
      });
    },
    [pickMode, handleModelSelectChange],
  );

  const flashCopyState = useCallback((kind) => {
    setCopyState(kind);
    window.setTimeout(() => setCopyState(null), 2600);
  }, []);

  const compareReady = pickMode === "compare" && pickedModels.length === MAX_COMPARE_MODELS;

  const handleCopyShortLink = useCallback(async () => {
    setCopyBusy(true);
    try {
      const longUrl = buildFeedbackViewUrl({
        category:
          selectedCategory !== DEFAULT_CATEGORY_KEY ? selectedCategory : "",
        model: selectedModel !== DEFAULT_MODEL ? selectedModel : "",
        compare: compareReady ? pickedModels : [],
      });
      const url = (await shortenUrl(longUrl)) || longUrl;
      flashCopyState((await copyTextToClipboard(url)) ? "link" : "error");
    } finally {
      setCopyBusy(false);
    }
  }, [selectedCategory, selectedModel, compareReady, pickedModels, flashCopyState]);

  const handleCopyMessage = useCallback(async () => {
    if (pickedModels.length === 0) return;
    setCopyBusy(true);
    try {
      const shorten = async (longUrl) => (await shortenUrl(longUrl)) || longUrl;
      const items = await Promise.all(
        pickedModels.map(async (name) => ({
          label: formatFeedbackModelTitle(name),
          url: await shorten(buildFeedbackViewUrl({ model: name })),
        })),
      );
      const compareUrl =
        pickedModels.length === MAX_COMPARE_MODELS
          ? await shorten(buildFeedbackViewUrl({ compare: pickedModels }))
          : "";
      const ok = await copyTextToClipboard(
        buildFeedbackShareMessage({ items, compareUrl }),
      );
      flashCopyState(ok ? "message" : "error");
    } finally {
      setCopyBusy(false);
    }
  }, [pickedModels, flashCopyState]);

  const skeletonItems = useMemo(
    () =>
      Array.from({ length: 12 }).map((_, idx) => ({
        id: `skeleton-${idx}`,
        aspectRatio: getAspectRatioByIndex(idx),
      })),
    [],
  );

  useEffect(() => {
    if (!deepLinkAppliedRef.current) return;

    const next = new URLSearchParams(searchParams);
    if (selectedCategory && selectedCategory !== DEFAULT_CATEGORY_KEY) {
      next.set("category", selectedCategory);
    } else {
      next.delete("category");
    }
    next.delete("line");

    if (selectedModel && selectedModel !== DEFAULT_MODEL) {
      next.set("model", selectedModel);
    }
    else next.delete("model");
    // modelKey chỉ dùng để deep-link ban đầu; không giữ lại để tránh đè model người dùng vừa chọn.
    next.delete("modelKey");
    if (fromCatalogPath) next.set("from", fromCatalogPath);

    next.delete("compare");
    if (pickMode === "compare") {
      for (const name of pickedModels) next.append("compare", name);
    }

    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [
    selectedCategory,
    selectedModel,
    fromCatalogPath,
    pickMode,
    pickedModels,
    searchParams,
    setSearchParams,
  ]);

  /* ——— Tonal editorial style (same system as Home / catalogue): cream + ink, square hairlines,
         Oswald display type, pink only on actions. ——— */
  const chipCls = (active, dashed = false) =>
    `h-9 shrink-0 whitespace-nowrap border px-3.5 text-[13px] font-semibold transition-colors ${
      active
        ? "border-[#2b2523] bg-[#2b2523] text-white"
        : `${dashed ? "border-dashed" : ""} border-[rgba(43,37,35,0.28)] bg-white text-[#2b2523] hover:border-[#2b2523]`
    }`;
  const toolBtnCls = (active) =>
    `inline-flex h-10 items-center gap-2 border px-4 text-[13px] font-semibold transition-colors disabled:opacity-40 ${
      active
        ? "border-[#2b2523] bg-[#2b2523] text-white"
        : "border-[rgba(43,37,35,0.28)] bg-white text-[#2b2523] hover:border-[#2b2523]"
    }`;
  const hasModel = selectedModel && selectedModel !== DEFAULT_MODEL;
  const blurb = hasModel ? parseModelBlurb(filterDescription) : null;
  const heroArt = hasModel ? TONAL_CARDS[selectedModelRow?.modelKey] || null : null;
  const stripBrandInChips = selectedCategory !== DEFAULT_CATEGORY_KEY;
  const skeletonGrid = (
    <div className="grid grid-cols-2 items-start gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
      {skeletonItems.map((item) => (
        <div key={item.id}>
          <div className="aspect-[4/5] w-full animate-pulse bg-[#ece4de]" />
          <div className="mt-2.5 h-3 w-2/3 animate-pulse bg-[#ece4de]" />
        </div>
      ))}
    </div>
  );
  const noticeBox = (text, tone = "neutral") => (
    <div
      className={`border px-5 py-8 text-center text-[14px] ${
        tone === "error"
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-[rgba(43,37,35,0.16)] bg-white text-[#5d5450]"
      }`}
    >
      {text}
    </div>
  );

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#faf6f2] pb-32 font-['Inter_Tight',sans-serif] text-[#2b2523] md:pb-36">
      <div className="relative mx-auto w-full max-w-screen-xl px-3 pt-8 sm:px-5 sm:pt-10 lg:px-8">
        <Link
          to={backToCatalogHref}
          className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5d5450] transition-colors hover:text-[#2b2523]"
        >
          <ArrowRight size={14} className="rotate-180" />
          {fromCatalogPath.startsWith("/thue-may-anh-") ? "Quay lại review" : "Quay lại danh mục"}
        </Link>

        {/* Title block — left: title + what the model is good for; right: tonal card of the model. */}
        <header className="mt-6 grid gap-6 border-b border-[rgba(43,37,35,0.14)] pb-8 md:grid-cols-[minmax(0,1fr)_minmax(280px,380px)] md:items-end md:gap-10">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8a7f7a]">
              Ảnh thật từ khách thuê
            </p>
            <h1 className="mt-2 font-['Oswald'] text-[clamp(42px,6.6vw,88px)] font-medium uppercase leading-[0.95] tracking-[-0.01em]">
              {hasModel ? prettyModelName(selectedModel) : "Feedback"}
            </h1>
            {hasModel && blurb ? (
              <div className="mt-5 grid max-w-2xl gap-5 text-[14.5px] leading-relaxed text-[#4a423f] sm:grid-cols-2 sm:gap-8">
                {blurb.fit ? (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8a7f7a]">Phù hợp</p>
                    <p>{blurb.fit}</p>
                  </div>
                ) : null}
                {blurb.pros.length ? (
                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8a7f7a]">Ưu điểm</p>
                    <ul className="space-y-1.5">
                      {blurb.pros.map((line) => (
                        <li key={line} className="flex gap-2.5">
                          <span className="mt-[0.6em] h-1 w-1 shrink-0 bg-[#2b2523]" aria-hidden />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#5d5450]">
                {hasModel && filterDescription
                  ? filterDescription
                  : "Chọn hãng rồi dòng máy để xem ảnh khách tự chụp bằng máy thuê ở FAO."}
              </p>
            )}
          </div>

          {hasModel && heroArt ? (
            <div
              className="relative mx-auto aspect-[5/4] w-full max-w-[340px] overflow-hidden [container-type:inline-size] md:max-w-none"
              style={{ background: heroArt.bg, color: heroArt.ink }}
            >
              <div
                aria-hidden
                className="absolute inset-x-0 top-[9cqw] whitespace-nowrap text-center font-['Oswald'] font-medium uppercase leading-[0.8]"
                style={{
                  fontSize: `${Math.min(40, 140 / Math.max(2, heroArt.word.length))}cqw`,
                  color: `color-mix(in srgb, ${heroArt.bg} 82%, ${heroArt.ink})`,
                }}
              >
                {heroArt.word}
              </div>
              <img
                src={heroArt.cut}
                alt={prettyModelName(selectedModel)}
                className="absolute bottom-[21%] drop-shadow-[0_4cqw_5cqw_rgba(30,20,15,0.18)]"
                style={{ width: `${heroArt.w || 64}cqw`, left: `${(100 - (heroArt.w || 64)) / 2}cqw` }}
              />
              <div className="absolute inset-x-[6cqw] bottom-[4.5cqw] flex items-baseline justify-between border-t border-[color-mix(in_srgb,currentColor_18%,transparent)] pt-[3cqw]">
                <span className="font-['Oswald'] text-[9cqw] font-medium leading-none tabular-nums">
                  {Number(galleryTotal || 0).toLocaleString("vi-VN")}
                </span>
                <span className="text-[3.4cqw] font-semibold uppercase tracking-[0.2em] opacity-70">khoảnh khắc</span>
              </div>
            </div>
          ) : (
            <div className="md:text-right">
              <div className="font-['Oswald'] text-[52px] font-medium leading-none tabular-nums">
                {Number(galleryTotal || 0).toLocaleString("vi-VN")}
              </div>
              <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8a7f7a]">
                khoảnh khắc khách chụp
              </div>
            </div>
          )}
        </header>

        {/* Tools */}
        <div className="mt-5 flex flex-wrap items-center gap-2 md:justify-end">
          <button
            type="button"
            onClick={() => handlePickModeToggle("compare")}
            aria-pressed={pickMode === "compare"}
            className={toolBtnCls(pickMode === "compare")}
          >
            <Columns2 size={15} />
            So sánh 2 máy
          </button>
          {isStaff && (
            <button
              type="button"
              onClick={() => handlePickModeToggle("send")}
              aria-pressed={pickMode === "send"}
              className={toolBtnCls(pickMode === "send")}
            >
              <MessageSquare size={15} />
              Chọn nhiều máy gửi khách
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyShortLink}
            disabled={copyBusy}
            className={toolBtnCls(false)}
          >
            {copyState === "link" ? <Check size={15} className="text-emerald-600" /> : <Link2 size={15} />}
            {copyState === "link" ? "Đã copy link ngắn!" : "Copy link ngắn"}
          </button>
        </div>

        {pickMode && (
          <div className="mt-3 border border-[rgba(43,37,35,0.16)] bg-white p-4">
            <p className="text-[13px] font-medium text-[#5d5450]">
              {pickMode === "compare"
                ? "Chọn 2 dòng máy bên dưới (có thể đổi hãng giữa chừng) để xem ảnh cạnh nhau."
                : "Chọn các dòng máy khách xin ảnh feedback, rồi copy tin nhắn gửi khách."}
            </p>
            {pickedModels.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {pickedModels.map((name) => (
                  <span
                    key={name}
                    className="inline-flex h-9 items-center gap-1.5 bg-[#2b2523] pl-3.5 pr-2 text-[13px] font-semibold text-white"
                  >
                    {prettyModelName(name)}
                    <button
                      type="button"
                      onClick={() => handleModelChipClick(name)}
                      aria-label={`Bỏ ${formatFeedbackModelTitle(name)}`}
                      className="p-0.5 opacity-80 hover:opacity-100"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {isStaff && (
              <button
                type="button"
                onClick={handleCopyMessage}
                disabled={copyBusy || pickedModels.length === 0}
                className="mt-3 inline-flex h-10 items-center gap-2 bg-[#E85C9C] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#d43487] disabled:opacity-50"
              >
                {copyState === "message" ? <Check size={15} /> : <MessageSquare size={15} />}
                {copyState === "message"
                  ? "Đã copy tin nhắn!"
                  : pickedModels.length > 0
                    ? `Copy tin nhắn ${pickedModels.length} máy`
                    : "Copy tin nhắn"}
              </button>
            )}
            {copyBusy && <p className="mt-2 text-[12px] text-[#8a7f7a]">Đang tạo link ngắn…</p>}
          </div>
        )}
        {copyState === "error" && (
          <p className="mt-2 text-[12px] font-semibold text-rose-600">
            Không copy được — chạm giữ để copy thủ công.
          </p>
        )}

        {/* Filters: brand tabs → model chips */}
        <div className="mt-6">
          <StylishTabs
            activeTab={selectedCategory}
            setActiveTab={handleCategorySelect}
            categories={parentTabCategories.map((c) => ({
              key: c.key,
              label: formatCategoryTabLabel(c.label, c.key),
            }))}
          />

          {modelChoices.length > MODEL_CHIP_COLLAPSED_LIMIT && (
            <div className="relative mb-3 w-full max-w-sm">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8a7f7a]"
              />
              <input
                type="search"
                value={modelQuery}
                onChange={(e) => setModelQuery(e.target.value)}
                placeholder={`Tìm trong ${modelChoices.length} dòng máy…`}
                aria-label="Tìm dòng máy"
                className="h-10 w-full border border-[rgba(43,37,35,0.22)] bg-white pl-9 pr-3 text-[13px] font-medium text-[#2b2523] placeholder:text-[#a59a95] focus:border-[#2b2523] focus:outline-none"
              />
            </div>
          )}

          <div role="tablist" aria-label="Dòng máy" className="flex flex-wrap gap-1.5">
            {!pickMode && (
              <button
                type="button"
                role="tab"
                aria-selected={selectedModel === DEFAULT_MODEL}
                onClick={() => handleModelSelectChange(DEFAULT_MODEL)}
                className={chipCls(selectedModel === DEFAULT_MODEL)}
              >
                Tất cả máy
              </button>
            )}
            {visibleCameraChoices.map((choice) => {
              const active = pickMode
                ? pickedModels.includes(choice.value)
                : selectedModel === choice.value;
              return (
                <button
                  key={choice.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleModelChipClick(choice.value)}
                  className={chipCls(active)}
                >
                  {prettyModelName(choice.value, { stripBrand: stripBrandInChips })}
                </button>
              );
            })}
          </div>

          {visibleAccessoryChoices.length > 0 && (
            <>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8a7f7a]">
                Lens & phụ kiện
              </p>
              <div role="tablist" aria-label="Lens và phụ kiện" className="mt-2 flex flex-wrap gap-1.5">
                {visibleAccessoryChoices.map((choice) => {
                  const active = pickMode
                    ? pickedModels.includes(choice.value)
                    : selectedModel === choice.value;
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleModelChipClick(choice.value)}
                      className={chipCls(active, true)}
                    >
                      {prettyModelName(choice.value)}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {modelSearchToken && searchedModelChoices.length === 0 && (
            <p className="mt-3 text-[13px] text-[#5d5450]">
              Không có dòng máy nào khớp “{modelQuery.trim()}”.
            </p>
          )}

          {!modelSearchToken &&
            (hiddenModelCount > 0 || showAllModels) &&
            modelChoices.length > MODEL_CHIP_COLLAPSED_LIMIT && (
              <button
                type="button"
                onClick={() => setShowAllModels((prev) => !prev)}
                aria-expanded={showAllModels}
                className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-[#2b2523] underline decoration-[rgba(43,37,35,0.3)] underline-offset-[3px] hover:decoration-[#2b2523]"
              >
                {showAllModels ? "Thu gọn danh sách" : `Xem thêm ${hiddenModelCount} dòng máy`}
                <ChevronDown
                  size={15}
                  className={`transition-transform ${showAllModels ? "rotate-180" : ""}`}
                />
              </button>
            )}

        </div>

        {/* Gallery / compare */}
        {pickMode === "compare" ? (
          <div className="mt-6">
            {pickedModels.length < MAX_COMPARE_MODELS ? (
              noticeBox(
                pickedModels.length === 0
                  ? "Chọn máy thứ nhất để bắt đầu so sánh."
                  : "Chọn thêm 1 máy nữa để xem ảnh hai máy cạnh nhau.",
              )
            ) : (
              <ComparePanel
                models={pickedModels.map((name) => ({
                  name,
                  modelKey: modelRows.find((row) => row.displayName === name)?.modelKey,
                }))}
                onRemove={handleModelChipClick}
              />
            )}
          </div>
        ) : (
          <div className="mt-6">
            {loading ? (
              skeletonGrid
            ) : error ? (
              noticeBox(error, "error")
            ) : galleryError ? (
              noticeBox(galleryError, "error")
            ) : filteredRows.length === 0 ? (
              noticeBox('Chưa có máy nào ở bộ lọc này — thử chọn "Tất cả".')
            ) : galleryLoading && galleryItems.length === 0 ? (
              skeletonGrid
            ) : galleryItems.length === 0 ? (
              noticeBox("Chưa có ảnh feedback cho bộ lọc này.")
            ) : (
              <>
                {/* Masonry columns: photos keep their own ratio and pack without gaps. */}
                <div className="columns-2 gap-2 sm:gap-3 md:columns-3 lg:columns-4">
                  {galleryItems.map((item, idx) => (
                    <figure key={item.id} className={`group break-inside-avoid ${hasModel ? "mb-2 sm:mb-3" : "mb-4 sm:mb-5"}`}>
                      <div className="overflow-hidden bg-[#ece4de]">
                        <img
                          src={item.image}
                          alt={`${item.modelName} thực tế`}
                          loading="eager"
                          decoding="async"
                          fetchPriority={idx < 8 ? "high" : "auto"}
                          className="block h-auto w-full transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                        />
                      </div>
                      {!hasModel ? (
                        <figcaption className="mt-2 truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-[#2b2523]">
                          {prettyModelName(item.modelName)}
                        </figcaption>
                      ) : null}
                    </figure>
                  ))}
                </div>
                {galleryTotalPages > 1 ? (
                  <div className="mt-10 flex items-center justify-center gap-2 text-[13px]">
                    <button
                      type="button"
                      disabled={galleryPage <= 0 || galleryLoading}
                      onClick={() => setGalleryPage((p) => Math.max(0, p - 1))}
                      className={`${toolBtnCls(false)} disabled:cursor-not-allowed`}
                    >
                      ← Trước
                    </button>
                    <span className="px-3 font-semibold tabular-nums text-[#5d5450]">
                      {galleryPage + 1} / {galleryTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={galleryPage >= galleryTotalPages - 1 || galleryLoading}
                      onClick={() => setGalleryPage((p) => Math.min(galleryTotalPages - 1, p + 1))}
                      className={`${toolBtnCls(false)} disabled:cursor-not-allowed`}
                    >
                      Sau →
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        )}
      </div>

      <SlideNav />
      <FloatingContactButton />
    </div>
  );
}
