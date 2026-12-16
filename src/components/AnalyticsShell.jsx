import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import {
  startBookingPresencePing,
  stopBookingPresencePing,
  trackBookingEvent,
  captureTrafficAttribution,
  trackContentToCatalog,
} from "../lib/bookingAnalytics";
import { initMetaPixelIfConfigured, trackMetaPageView } from "../lib/metaPixel";
import { resumeGoogleLogin } from "../utils/resumeGoogleLogin";
import BookingPromoBanners from "./BookingPromoBanners";

/** Trang khách tự vào (không phải link đơn/frame/thanh toán) — mở poster lần đầu trong phiên. */
const PROMO_PATHS = new Set(["/", "/catalog", "/menu"]);

/** Chỉ đổi query (gõ tìm, đổi bộ lọc) → chờ yên chừng này rồi mới ghi 1 PAGE_VIEW. */
const SEARCH_ONLY_DEBOUNCE_MS = 1500;

/**
 * Bọc toàn bộ route fao-booking: gửi PAGE_VIEW mỗi khi đổi trang (và PageView cho Meta Pixel).
 * Đổi query trên cùng trang được gộp: chỉ URL cuối sau khi dừng gõ/lọc được ghi.
 */
export default function AnalyticsShell() {
  const location = useLocation();
  const lastPathnameRef = useRef(null);
  const pendingRef = useRef(null);

  useEffect(() => {
    const path = `${location.pathname}${location.search || ""}`;
    const send = () => {
      pendingRef.current = null;
      trackBookingEvent({ eventType: "PAGE_VIEW", path });
    };
    const pending = pendingRef.current;
    if (pending) clearTimeout(pending.timer);

    const newPage = lastPathnameRef.current !== location.pathname;
    lastPathnameRef.current = location.pathname;
    if (!newPage) {
      pendingRef.current = { timer: setTimeout(send, SEARCH_ONLY_DEBOUNCE_MS), send };
      return;
    }
    // Rời trang trong lúc đang chờ: vẫn ghi URL cuối của trang cũ.
    if (pending) pending.send();

    captureTrafficAttribution();
    send();
    if (location.pathname === "/catalog") {
      trackContentToCatalog();
    }
    initMetaPixelIfConfigured();
    trackMetaPageView();
  }, [location.pathname, location.search]);

  useEffect(
    () => () => {
      if (pendingRef.current) clearTimeout(pendingRef.current.timer);
    },
    [],
  );

  useEffect(() => {
    startBookingPresencePing();
    return () => stopBookingPresencePing();
  }, []);

  useEffect(() => {
    resumeGoogleLogin();
  }, []);

  return (
    <>
      <Outlet />
      {PROMO_PATHS.has(location.pathname) && <BookingPromoBanners />}
    </>
  );
}
