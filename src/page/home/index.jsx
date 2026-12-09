import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import SlideNav from "../../components/SlideNav";
import BookingPromoBanners from "../../components/BookingPromoBanners";
import api from "../../config/axios";
import { CATALOG_API_TIMEOUT_MS } from "../../constants/catalog";
import { normalizeDevicesListResponse } from "../../utils/deviceBranch";
import { SOCIAL_LINKS, PHONE_DISPLAY } from "../../data/contactConfig";
import { BRANCHES } from "../../data/localBusiness";
import { TONAL_CARDS } from "../../data/tonalCards";
import { PRIVACY_POLICY_PATH } from "../../content/privacyPolicyVi";
import "./homeTonal.css";

/* Weekday (T2–T6) price is the headline price: list × 0.8. */
const WEEKDAY = 0.8;

const NAV = [
  { to: "/catalog", label: "Xem menu" },
  { href: "#uu-dai", label: "Ưu đãi" },
  { to: "/feedback", label: "Feedback & HDSD" },
  { to: "/my-bookings", label: "Đơn hàng" },
  { to: "/account", label: "Tài khoản" },
];

/* Most-rented models with clean cut-outs. `list` is only the fallback until live prices load. */
const BEST = [
  { key: "R50", name: "Canon R50", list: 210000 },
  { key: "M10", name: "Canon M10", list: 140000 },
  { key: "G7X", name: "Canon G7X", list: 200000 },
  { key: "IXY650", name: "Canon IXY 650", list: 180000 },
  { key: "G7X3", name: "Canon G7X Mark III", list: 250000 },
  { key: "XT100", name: "Fujifilm XT100", list: 200000 },
  { key: "XA5", name: "Fujifilm X-A5", list: 160000 },
  { key: "XT20", name: "Fujifilm XT20", list: 230000 },
];

const BRANDS = ["Canon", "Fujifilm", "Sony", "Ricoh", "DJI", "Insta360"];

const OFFERS = [
  { big: "20", unit: "%", title: "Giảm giá thuê T2 – T6", note: "Áp dụng thứ hai đến thứ sáu, đặt trực tiếp trên web." },
  { big: "0", unit: "đ", title: "Cọc 0đ cho HSSV", note: "Còn đi học tại TP.HCM, mang thẻ HSSV kèm lịch học và CCCD." },
  { big: "3", unit: "", title: "Phụ kiện miễn phí", note: "Sạc dự phòng, hắt sáng, quạt mini cho mọi đơn thuê." },
];

const PROMISES = [
  { title: "Chỉ cần CCCD hoặc VNeID", note: "Shop không giữ giấy tờ gốc của bạn." },
  { title: "Set màu sẵn theo ý bạn", note: "Tông hot trend hoặc đúng màu bạn muốn, chưa ưng thì gọi video chỉnh cùng shop." },
  { title: "Hướng dẫn tận tay", note: "Nhân viên chỉ từng thao tác lúc nhận máy, vướng gì nhắn là được hỗ trợ." },
];

const STEPS = [
  { title: "Chọn máy ưng ý", note: "Xem lịch trống và giá từng ngày." },
  { title: "Điền thông tin", note: "Ngày thuê, giờ nhận và hình thức thuê." },
  { title: "Thanh toán trên web", note: "Có ngay mã đơn hàng xác nhận." },
  { title: "Đến shop nhận máy", note: "Hoặc shop hỗ trợ ship dưới 10km." },
];

const FAQS = [
  {
    q: "Ảnh mình chụp lấy ra kiểu gì?",
    a: "Shop chuẩn bị sẵn đầu đọc thẻ để bạn lấy ảnh qua điện thoại hoặc laptop. Trả máy mà chưa kịp copy, shop xuất ảnh lên Google Drive gửi bạn.",
  },
  {
    q: "Sợ màu ảnh không như ý?",
    a: "Lúc nhận máy, shop set sẵn màu hot trend hoặc đúng tông màu bạn muốn. Đang chụp mà chưa ưng, gọi video shop chỉnh lại cùng bạn ngay.",
  },
  {
    q: "Chưa từng dùng dòng máy này?",
    a: "Nhân viên hướng dẫn chi tiết từng thao tác lúc bạn nhận máy. Trong lúc thuê có vướng gì, nhắn shop là được hỗ trợ ngay.",
  },
];

const vnd = (v) => `${Math.round(v).toLocaleString("vi-VN")}đ`;
const pad = (i) => String(i + 1).padStart(2, "0");

/** Live list price per model (lowest unit) + how many camera models are on the menu. Never exposes unit counts. */
function useHomeCatalog() {
  const [state, setState] = useState({ prices: {}, models: 43 });
  useEffect(() => {
    let cancelled = false;
    api
      .get("v1/devices", {
        params: { type: "DEVICE", includeFeedbackImages: false },
        timeout: CATALOG_API_TIMEOUT_MS,
      })
      .then((res) => {
        const prices = {};
        for (const d of normalizeDevicesListResponse(res.data)) {
          const key = d?.modelKey;
          const p = Number(d?.priceOneDay) || 0;
          if (!key || !p) continue;
          if (!prices[key] || p < prices[key]) prices[key] = p;
        }
        const models = Object.keys(prices).filter((k) => TONAL_CARDS[k] && !TONAL_CARDS[k].lens).length;
        if (!cancelled) setState({ prices, models: models || 43 });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

function Header() {
  return (
    <header className="fh-header">
      <div className="fh-wrap">
        <Link to="/" className="fh-mark" aria-label="FAO Sài Gòn">
          <b>fao</b>
          <i>SÀI GÒN</i>
        </Link>
        <nav className="fh-nav" aria-label="Điều hướng chính">
          {NAV.map((n) =>
            n.to ? (
              <Link key={n.label} to={n.to}>
                {n.label}
              </Link>
            ) : (
              <a key={n.label} href={n.href}>
                {n.label}
              </a>
            )
          )}
        </nav>
        <Link to="/catalog" className="fh-btn">
          Đặt lịch
        </Link>
      </div>
    </header>
  );
}

function Hero({ prices, models }) {
  const list = prices.R50 || BEST[0].list;
  return (
    <section className="fh-hero">
      <div className="fh-hero-l">
        <div>
          <div className="fh-kick">Cho thuê máy ảnh · TP.HCM</div>
          <h1>
            <span className="fh-nw">Thuê máy ảnh</span> <span className="fh-serif">ở Sài Gòn.</span>
          </h1>
          <p className="fh-lead">
            <span>Xem lịch trống từng ngày, cọc online là máy được giữ tên bạn.</span>{" "}
            <span>Nhận máy tại Phú Nhuận hoặc Thủ Đức.</span>
          </p>
          <div className="fh-cta">
            <Link to="/catalog" className="fh-btn">
              Xem menu <span aria-hidden>→</span>
            </Link>
            <a href="#uu-dai" className="fh-link">
              Xem ưu đãi
            </a>
          </div>
        </div>
        <div className="fh-facts">
          <div>
            <b>{models}</b>
            <span>
              dòng máy ảnh
              <br />& máy quay vlog
            </span>
          </div>
          <div>
            <b>1.012</b>
            <span>
              đánh giá 5★
              <br />
              trên Google Maps
            </span>
          </div>
          <div>
            <b>9–22H</b>
            <span>
              mở cửa mỗi ngày
              <br />
              tại 2 chi nhánh
            </span>
          </div>
        </div>
      </div>
      <Link to="/catalog" className="fh-hero-r" aria-label="Xem Canon R50 trong menu">
        <div className="fh-tag fh-kick">Được thuê nhiều nhất</div>
        <div className="fh-word fh-oswald" aria-hidden>
          R50
        </div>
        <img src="/cutouts/R50-hero.webp" alt="Canon R50" fetchPriority="high" />
        <div className="fh-hero-card">
          <div>
            <div className="n">Canon R50</div>
            <div className="m">Giá thuê T2–T6</div>
          </div>
          <div className="fh-price">
            <b>{vnd(list * WEEKDAY)}</b>
            <s>{vnd(list)}</s>
          </div>
        </div>
      </Link>
    </section>
  );
}

function Brands() {
  const row = [...BRANDS, ...BRANDS, ...BRANDS, ...BRANDS];
  return (
    <div className="fh-brands" aria-hidden>
      <div>
        {row.map((b, i) => (
          <span key={i}>{b}</span>
        ))}
      </div>
    </div>
  );
}

function BestSellers({ prices, models }) {
  return (
    <section className="fh-sec" id="may">
      <div className="fh-wrap">
        <div className="fh-sh">
          <div>
            <div className="fh-kick">Máy được thuê nhiều nhất</div>
            <h2>
              Chọn máy, <span className="fh-serif">không cần chờ báo giá.</span>
            </h2>
          </div>
          <Link to="/catalog" className="fh-link">
            Xem cả {models} dòng máy →
          </Link>
        </div>
        <div className="fh-grid">
          {BEST.map((m) => {
            const art = TONAL_CARDS[m.key] || {};
            const word = art.word || m.key;
            const list = prices[m.key] || m.list;
            return (
              <Link key={m.key} to="/catalog" className="fh-c" style={{ "--bg": art.bg, color: art.ink }}>
                <div className="vis">
                  <div className="nm">{m.name}</div>
                  <div
                    className="w fh-oswald"
                    style={{ fontSize: `${Math.min(46, 150 / Math.max(2, word.length))}cqw` }}
                    aria-hidden
                  >
                    {word}
                  </div>
                  {art.cut && (
                    <img
                      src={art.cut}
                      alt={m.name}
                      loading="lazy"
                      style={art.w ? { width: `${art.w}cqw`, left: `${(100 - art.w) / 2}cqw`, height: "auto" } : undefined}
                    />
                  )}
                </div>
                <div className="ft">
                  <div>
                    <b>{vnd(list * WEEKDAY)}</b>
                    <s>{vnd(list)}</s>
                  </div>
                  <div className="u">T2–T6</div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Offers() {
  return (
    <section className="fh-sec fh-offers" id="uu-dai">
      <div className="fh-wrap">
        <div className="fh-sh">
          <div>
            <div className="fh-kick">Ưu đãi khi đặt trên web</div>
            <h2>
              Ba lý do <span className="fh-serif">để đặt hôm nay.</span>
            </h2>
          </div>
          <p>Áp dụng tự động, không cần nhập mã.</p>
        </div>
        <div className="fh-ol">
          {OFFERS.map((o) => (
            <div key={o.title}>
              <div className="big fh-oswald">
                {o.big}
                {o.unit && <small>{o.unit}</small>}
              </div>
              <h3>{o.title}</h3>
              <p>{o.note}</p>
            </div>
          ))}
        </div>
        <Link to="/catalog" className="fh-btn">
          Xem menu <span aria-hidden>→</span>
        </Link>
      </div>
    </section>
  );
}

function Proof() {
  return (
    <section className="fh-sec">
      <div className="fh-wrap fh-proof">
        <div>
          <div className="fh-kick">Google Maps · FAO Sài Gòn Phú Nhuận</div>
          <div className="num fh-oswald">1.012</div>
          <div className="fh-stars">
            <b aria-hidden>★★★★★</b>
            <span>đánh giá 5,0 từ khách đã thuê</span>
          </div>
        </div>
        <div>
          <div className="fh-kick">Khi bạn thuê ở FAO</div>
          <div className="fh-pl">
            {PROMISES.map((p, i) => (
              <div key={p.title}>
                <i>{pad(i)}</i>
                <div>
                  <h3>{p.title}</h3>
                  <p>{p.note}</p>
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 32 }}>
            <Link to="/feedback" className="fh-link">
              Xem ảnh khách chụp thật →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Steps() {
  return (
    <section className="fh-sec" id="huong-dan" style={{ paddingTop: 0 }}>
      <div className="fh-wrap">
        <div className="fh-sh">
          <div>
            <div className="fh-kick">Quy trình</div>
            <h2>
              Bốn bước, <span className="fh-serif">máy đã giữ tên bạn.</span>
            </h2>
          </div>
        </div>
        <div className="fh-steps">
          {STEPS.map((s, i) => (
            <div key={s.title}>
              <div className="n">{pad(i)}</div>
              <h3>{s.title}</h3>
              <p>{s.note}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section className="fh-sec fh-faq">
      <div className="fh-wrap">
        <div className="fh-sh">
          <div>
            <div className="fh-kick">Hỏi đáp</div>
            <h2>
              Khách hay hỏi <span className="fh-serif">trước khi thuê.</span>
            </h2>
          </div>
        </div>
        <div className="fh-fq">
          {FAQS.map((f, i) => (
            <details key={f.q} open={i === 0}>
              <summary>
                <i>{pad(i)}</i>
                {f.q}
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
        <Link to="/feedback" className="fh-link">
          Ảnh feedback &amp; hướng dẫn sử dụng →
        </Link>
      </div>
    </section>
  );
}

function Branches() {
  const list = [
    { b: BRANCHES.PHU_NHUAN, label: "Phú Nhuận" },
    { b: BRANCHES.Q9, label: "Thủ Đức" },
  ];
  return (
    <section className="fh-sec" id="chi-nhanh">
      <div className="fh-wrap">
        <div className="fh-sh">
          <div>
            <div className="fh-kick">Chi nhánh</div>
            <h2>
              Hai điểm nhận máy, <span className="fh-serif">mở 9h – 22h.</span>
            </h2>
          </div>
        </div>
        <div className="fh-br">
          {list.map(({ b, label }, i) => (
            <a key={b.id} href={b.mapUrl} target="_blank" rel="noopener noreferrer">
              <div className="fh-kick">Chi nhánh {pad(i)}</div>
              <h3>{label}</h3>
              <p>{b.fullAddress.replace(/, TP\.HCM$/, "")}</p>
              <div className="meta">
                <span>{b.phoneDisplay}</span>
                <span>Chỉ đường →</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="fh-footer">
      <div className="fh-wrap">
        <div className="top">
          <div>
            <b>FAO Sài Gòn</b>
            <p style={{ maxWidth: "34ch" }}>
              Cho thuê máy ảnh, máy quay vlog và phụ kiện tại TP.HCM. Đặt lịch online, lịch trống realtime.
            </p>
          </div>
          <div>
            <b>Menu</b>
            <Link to="/catalog">Xem menu</Link>
            <Link to="/feedback">Ảnh feedback &amp; HDSD</Link>
            <Link to="/my-bookings">Đơn hàng</Link>
          </div>
          <div>
            <b>Chính sách</b>
            <Link to="/quy-dinh-thue-may">Quy định thuê máy</Link>
            <Link to="/hop-dong-thue-chuan">Hợp đồng mẫu</Link>
            <Link to={PRIVACY_POLICY_PATH}>Bảo mật</Link>
          </div>
          <div>
            <b>Theo dõi</b>
            <a href={SOCIAL_LINKS.instagram} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
            <a href={SOCIAL_LINKS.facebook} target="_blank" rel="noopener noreferrer">
              Facebook
            </a>
            <a href={BRANCHES.PHU_NHUAN.mapUrl} target="_blank" rel="noopener noreferrer">
              Google Maps
            </a>
          </div>
        </div>
        <div className="fh-giant" aria-hidden>
          fao<span>Sài Gòn</span>
        </div>
        <div className="bot">
          <span>© {new Date().getFullYear()} FAO Sài Gòn</span>
          <span>{PHONE_DISPLAY}</span>
        </div>
      </div>
    </footer>
  );
}

export default function HomePage() {
  const data = useHomeCatalog();
  return (
    <div className="fh min-h-[100dvh]">
      <a href="#home-main" className="fh-skip">
        Bỏ qua điều hướng
      </a>
      <Header />
      <BookingPromoBanners />
      <main id="home-main">
        <Hero {...data} />
        <Brands />
        <BestSellers {...data} />
        <Offers />
        <Proof />
        <Steps />
        <Faq />
        <Branches />
      </main>
      <Footer />
      <SlideNav mobileOnly />
    </div>
  );
}
