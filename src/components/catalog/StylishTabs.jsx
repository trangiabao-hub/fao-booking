import React, { useRef, useState, useEffect, useCallback } from "react";

export default function StylishTabs({ activeTab, setActiveTab, categories }) {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);
  }, []);

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (!el) return undefined;
    el.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll);
    const timer = setTimeout(checkScroll, 100);
    return () => {
      el.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
      clearTimeout(timer);
    };
  }, [checkScroll, categories]);

  const scrollBy = useCallback((dir) => {
    scrollRef.current?.scrollBy({ left: dir * 200, behavior: "smooth" });
  }, []);

  const fade = (dir) => (
    <button
      type="button"
      aria-label={dir < 0 ? "Cuộn trái" : "Cuộn phải"}
      onClick={() => scrollBy(dir)}
      className={`absolute top-0 bottom-0 z-30 hidden w-8 md:flex items-center justify-center text-[15px] text-[#2b2523] ${
        dir < 0 ? "left-0" : "right-0"
      }`}
      style={{
        background: `linear-gradient(to ${dir < 0 ? "right" : "left"}, #fbf3ef 55%, transparent)`,
      }}
    >
      {dir < 0 ? "‹" : "›"}
    </button>
  );

  /* Tonal style: square hairline segments, ink fill for the active tab, pink stays for actions only. */
  return (
    <div className="relative z-20 mb-3 w-full">
      {canScrollLeft && fade(-1)}
      {canScrollRight && fade(1)}

      <div
        ref={scrollRef}
        className="md:overflow-x-auto no-scrollbar md:touch-pan-x"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {/* Mobile: every tab visible at once (3-column grid, no sideways scroll). Desktop: one row. */}
        <div className="grid grid-cols-3 gap-px border border-[rgba(43,37,35,0.14)] bg-[rgba(43,37,35,0.14)] md:flex md:w-full md:justify-start">
          {categories.map((cat) => {
            const isActive = activeTab === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveTab(cat.key)}
                className={`h-10 whitespace-nowrap px-1 text-[11px] font-semibold uppercase tracking-[0.08em] md:h-9 md:flex-1 md:px-4 md:tracking-[0.18em] transition-colors touch-manipulation ${
                  isActive
                    ? "bg-[#2b2523] text-white"
                    : "bg-white text-[#2b2523] hover:bg-[#f3ece8]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
          {/* Mobile 3-column grid: pad the last row so no grey gap shows. */}
          {Array.from({ length: (3 - (categories.length % 3)) % 3 }).map((_, i) => (
            <span key={`pad-${i}`} aria-hidden className="bg-white md:hidden" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Second menu level (Canon → Tất cả · Daily · IXY …): solid square chips, ink fill on the active one. */
export function StylishSubTabs({ activeTab, setActiveTab, tabs }) {
  return (
    <div
      className="mb-4"
    >
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`h-9 whitespace-nowrap border px-3.5 text-[13.5px] md:px-4 font-semibold transition-colors touch-manipulation ${
                isActive
                  ? "border-[#2b2523] bg-[#2b2523] text-white"
                  : "border-[rgba(43,37,35,0.28)] bg-white text-[#2b2523] hover:border-[#2b2523]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
