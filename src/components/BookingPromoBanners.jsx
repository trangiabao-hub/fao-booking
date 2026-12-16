import { useCallback, useEffect, useRef, useState } from "react";
import { XMarkIcon } from "@heroicons/react/24/solid";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Pagination } from "swiper/modules";
import api from "../config/axios";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import {
  promoBannerHref,
  trackPromoBannerClick,
  trackPromoBannerClose,
  trackPromoBannerView,
} from "../lib/bookingAnalytics";
import "swiper/css";
import "swiper/css/pagination";

const SESSION_DISMISS_KEY = "faoBookingPromoModalDismissed";

/**
 * Banner marketing — hiển thị dạng modal lần đầu vào trang trong phiên (đóng rồi không lặp lại cho đến session mới).
 */
export default function BookingPromoBanners() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const viewSent = useRef(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/public/booking-banners/active")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        if (!cancelled) setItems(list.filter((b) => b?.imageUrl));
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!items.length) return;
    try {
      if (sessionStorage.getItem(SESSION_DISMISS_KEY)) return;
    } catch {
      /* private mode */
    }
    setOpen(true);
    if (!viewSent.current) {
      viewSent.current = true;
      trackPromoBannerView(items);
    }
  }, [items]);

  const hide = useCallback(() => {
    try {
      sessionStorage.setItem(SESSION_DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
  }, []);

  /** Đóng không bấm banner (X, nền, Esc). */
  const dismiss = useCallback(() => {
    trackPromoBannerClose(items);
    hide();
  }, [items, hide]);

  /** Bấm vào ảnh banner → mở link tab mới, đóng popup. */
  const openBanner = useCallback(
    (banner) => {
      trackPromoBannerClick(banner);
      hide();
    },
    [hide],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismiss]);

  useBodyScrollLock(open && items.length > 0);

  if (!open || !items.length) return null;

  const inner =
    items.length > 1 ? (
      <Swiper
        modules={[Pagination, Autoplay]}
        pagination={{ clickable: true }}
        autoplay={{ delay: 5000, disableOnInteraction: false }}
        autoHeight
        loop
        className="booking-promo-swiper w-full"
      >
        {items.map((b) => (
          <SwiperSlide key={b.id}>
            <BannerSlide banner={b} onOpen={openBanner} />
          </SwiperSlide>
        ))}
      </Swiper>
    ) : (
      <BannerSlide banner={items[0]} onOpen={openBanner} />
    );

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Thông báo"
      onClick={dismiss}
    >
      <style>{`
        .booking-promo-swiper .swiper-pagination-bullet { background: #f472b6; opacity: 0.45; }
        .booking-promo-swiper .swiper-pagination-bullet-active { opacity: 1; background: #db2777; }
      `}</style>
      <div
        className={`relative ${items.length > 1 ? "w-[min(100%,42rem)]" : "w-fit max-w-full"}`}
        onClick={(e) => e.stopPropagation()}
      >
        {inner}
        <button
          type="button"
          onClick={dismiss}
          className="absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/60"
          aria-label="Đóng"
        >
          <XMarkIcon className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}

function BannerSlide({ banner, onOpen }) {
  const img = (
    <img
      src={banner.imageUrl}
      alt=""
      className="mx-auto block h-auto max-h-[calc(100dvh-2rem)] w-auto max-w-full rounded-xl object-contain shadow-2xl"
      loading="eager"
      decoding="async"
    />
  );

  if (banner.linkUrl) {
    return (
      <a
        href={promoBannerHref(banner)}
        target="_blank"
        rel="noopener noreferrer"
        className="block outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
        onClick={() => onOpen?.(banner)}
      >
        {img}
      </a>
    );
  }

  return <div>{img}</div>;
}
