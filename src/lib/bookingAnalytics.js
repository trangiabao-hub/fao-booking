import api from "../config/axios";
import {
  attributionMetaJson,
  captureTrafficAttribution,
  loadTrafficAttribution,
} from "./trafficAttribution";
import { trackMetaInitiateCheckout, trackMetaPurchase } from "./metaPixel";

const VISITOR_KEY = "fao_booking_visitor_id";

export { captureTrafficAttribution, loadTrafficAttribution, attributionMetaJson };

export function getBookingVisitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `v_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

/**
 * Gửi sự kiện analytics (không chặn UI; lỗi mạng bị bỏ qua).
 * Token Bearer (nếu có) được axios gắn tự động — backend map accountId khi hợp lệ.
 */
export function trackBookingEvent(payload) {
  const path =
    payload.path ||
    (typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search || ""}`
      : "");

  captureTrafficAttribution();

  let metaJson = payload.metaJson ?? null;
  if (payload.includeAttribution !== false) {
    const extra = payload.metaExtra && typeof payload.metaExtra === "object"
      ? payload.metaExtra
      : payload.metaExtra
        ? { data: payload.metaExtra }
        : {};
    if (typeof payload.metaJson === "string") {
      try {
        Object.assign(extra, JSON.parse(payload.metaJson));
      } catch {
        extra.rawMeta = payload.metaJson;
      }
    }
    metaJson = attributionMetaJson(extra);
  }

  const body = {
    eventType: payload.eventType,
    path,
    clientSessionId: getBookingVisitorId(),
    deviceId: payload.deviceId ?? null,
    modelKey: payload.modelKey ?? null,
    deviceLabel: payload.deviceLabel ?? null,
    metaJson,
    userAgent:
      typeof navigator !== "undefined" ? navigator.userAgent : null,
  };

  void api.post("v1/booking-analytics/events", body).catch(() => {});
}

const PRESENCE_INTERVAL_MS = 45_000;
let presenceTimer = null;

/** Báo “đang mở web” cho backend (ADMIN xem tại /reports/booking-live-viewers). */
export function startBookingPresencePing() {
  if (presenceTimer != null) return;
  const tick = () => {
    const clientSessionId = getBookingVisitorId();
    void api
      .post("v1/booking-analytics/presence", { clientSessionId })
      .catch(() => {});
  };
  tick();
  presenceTimer = setInterval(tick, PRESENCE_INTERVAL_MS);
}

export function stopBookingPresencePing() {
  if (presenceTimer != null) {
    clearInterval(presenceTimer);
    presenceTimer = null;
  }
}

export function trackCatalogBookClick(device, source) {
  if (!device) return;
  trackBookingEvent({
    eventType: "CATALOG_BOOK_CLICK",
    path: "/catalog",
    deviceId: device.id ?? null,
    modelKey: device.modelKey || device.model_key || "",
    deviceLabel: device.displayName || device.name || "",
    metaJson: JSON.stringify({ source: source || "catalog" }),
  });
  trackMetaInitiateCheckout({
    content_name: device.displayName || device.name || "",
    content_category: "camera_rental",
    content_ids: device.id != null ? [String(device.id)] : undefined,
  });
}

const unavailableSent = new Set();

/**
 * Khách chọn ngày/giờ mà model đang hết máy (nhu cầu bị mất) — admin "Tín hiệu mua máy".
 * Một lần mỗi model + khung giờ + nguồn trong một lần mở trang.
 * source: "notify_click" (bấm "Báo khi có máy"), "focus" (vào từ link / tìm đúng model đó).
 */
export function trackCatalogUnavailable(device, source, slot) {
  const modelKey = (device?.modelKey || device?.model_key || "").trim();
  if (!modelKey) return;
  const key = `${modelKey}|${slot?.from || ""}|${slot?.to || ""}|${source || ""}`;
  if (unavailableSent.has(key)) return;
  unavailableSent.add(key);
  trackBookingEvent({
    eventType: "CATALOG_UNAVAILABLE",
    path: "/catalog",
    deviceId: device.id ?? null,
    modelKey,
    deviceLabel: device.displayName || device.name || "",
    metaExtra: {
      source: source || "catalog",
      from: slot?.from || null,
      to: slot?.to || null,
      branchId: slot?.branchId || null,
      otherBranchFree: !!device.crossBranchOnly,
    },
  });
}

export function trackBookingCheckoutStart(device, meta) {
  if (!device) return;
  trackBookingEvent({
    eventType: "BOOKING_CHECKOUT_START",
    path: "/catalog",
    deviceId: device.id ?? null,
    modelKey: device.modelKey || device.model_key || "",
    deviceLabel: device.displayName || device.name || "",
    metaExtra: meta || null,
  });
}

/** Đơn thanh toán thành công (PAID) — dùng attribution đã lưu để báo cáo SEO/blog. */
const PAID_TRACKED_KEY = "fao_booking_paid_tracked";

/** true nếu đơn này đã được ghi BOOKING_ORDER_PAID trên trình duyệt này (F5 / mở lại /payment-status). */
function claimPaidOrderOnce(orderRef) {
  if (orderRef == null || orderRef === "") return true;
  const key = String(orderRef);
  try {
    const raw = localStorage.getItem(PAID_TRACKED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const seen = Array.isArray(list) ? list : [];
    if (seen.includes(key)) return false;
    seen.push(key);
    localStorage.setItem(PAID_TRACKED_KEY, JSON.stringify(seen.slice(-50)));
    return true;
  } catch {
    return true;
  }
}

export function trackBookingOrderPaid(details = {}) {
  const orderRef = details.orderIdNew || details.orderCode;
  if (!claimPaidOrderOnce(orderRef)) return;
  trackBookingEvent({
    eventType: "BOOKING_ORDER_PAID",
    path: "/payment-status",
    metaExtra: {
      orderCode: details.orderCode ?? null,
      orderIdNew: details.orderIdNew ?? null,
      total: details.total ?? null,
      branchId: details.branchId ?? null,
      deviceCount: details.deviceCount ?? null,
    },
  });

  // eventId trùng với sự kiện Purchase server-side bắn từ webhook PayOS (PaymentService) để
  // Meta tự dedup — không đếm trùng nếu cả hai đường cùng tới.
  trackMetaPurchase(
    {
      value: details.total ?? undefined,
      currency: "VND",
      content_ids: orderRef != null ? [String(orderRef)] : undefined,
      content_category: "camera_rental",
      num_items: details.deviceCount || 1,
    },
    orderRef != null ? { eventId: `purchase_${orderRef}` } : {},
  );
}

/** User từ trang nội dung (SEO/blog) vào catalog — có thể gọi khi detect utm trên /catalog. */
export function trackContentToCatalog() {
  const att = loadTrafficAttribution();
  if (!att || !["seo", "blog"].includes(att.channel)) return;
  trackBookingEvent({
    eventType: "CONTENT_CATALOG_ENTRY",
    path: "/catalog",
    metaExtra: { step: "catalog_with_content_attribution" },
  });
}

/** Khoá gom số theo banner (cột modelKey) — admin đếm theo giá trị này. */
export function promoBannerKey(bannerId) {
  return `banner:${bannerId}`;
}

/** Popup banner hiện ra (mỗi lần hiện = 1, kể cả khi có nhiều slide). */
export function trackPromoBannerView(banners) {
  for (const b of banners || []) {
    if (b?.id == null) continue;
    trackBookingEvent({
      eventType: "PROMO_BANNER_VIEW",
      modelKey: promoBannerKey(b.id),
      metaExtra: { bannerId: b.id, linkUrl: b.linkUrl || null },
    });
  }
}

/** Khách bấm vào ảnh banner (mở link). */
export function trackPromoBannerClick(banner) {
  if (banner?.id == null) return;
  trackBookingEvent({
    eventType: "PROMO_BANNER_CLICK",
    modelKey: promoBannerKey(banner.id),
    metaExtra: { bannerId: banner.id, linkUrl: banner.linkUrl || null },
  });
}

/** Khách tắt popup không bấm (nút X, nền, Esc). */
export function trackPromoBannerClose(banners) {
  for (const b of banners || []) {
    if (b?.id == null) continue;
    trackBookingEvent({
      eventType: "PROMO_BANNER_CLOSE",
      modelKey: promoBannerKey(b.id),
      metaExtra: { bannerId: b.id },
    });
  }
}

/**
 * Link banner trỏ về faocamera.vn được gắn utm + fao_banner để trang đích (vd /faobooth)
 * ghi lượt tới nơi. Link ngoài giữ nguyên.
 */
export function promoBannerHref(banner) {
  const raw = banner?.linkUrl;
  if (!raw) return raw;
  try {
    const base = typeof window !== "undefined" ? window.location.origin : "https://faocamera.vn";
    const u = new URL(raw, base);
    const own =
      u.origin === base || /(^|\.)faocamera\.vn$/i.test(u.hostname);
    if (!own) return raw;
    if (!u.searchParams.has("utm_source")) u.searchParams.set("utm_source", "web_popup");
    if (!u.searchParams.has("utm_medium")) u.searchParams.set("utm_medium", "banner");
    if (!u.searchParams.has("utm_campaign")) u.searchParams.set("utm_campaign", `banner_${banner.id}`);
    u.searchParams.set("fao_banner", String(banner.id));
    return u.toString();
  } catch {
    return raw;
  }
}
