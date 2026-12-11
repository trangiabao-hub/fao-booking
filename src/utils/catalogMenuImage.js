import { TONAL_CARDS } from "../data/tonalCards";

/** Ảnh menu gửi khách: thẻ máy đúng kiểu catalog, chia nhóm theo dòng máy. */

const BRAND_WORDS =
  /^(canon|fujifilm|fuji|sony|ricoh|dji|insta360|samsung|nikon|panasonic|lumix)\s+/i;

const CARD_W = 300;
const PER_ROW = 4;
const MAX_CARDS = 120;
const DPR = 2;
const PINK = "#E85C9C";
const PAPER = "#f3efe9";

function deriveWord(name = "") {
  if (/^\s*(lens|len)\b/i.test(name)) {
    const zoom = name.match(/(\d{2,3})\s*-\s*(\d{2,3})\s*mm/i);
    if (zoom) return `${zoom[1]}-${zoom[2]}`;
    const prime = name.match(/(\d{2,3})\s*mm/i);
    if (prime) return `${prime[1]}MM`;
  }
  const first = name.replace(BRAND_WORDS, "").trim().split(/\s+/)[0] || name;
  return first.replace(/[^0-9A-Za-z]/g, "").toUpperCase().slice(0, 5);
}

function parseHex(hex) {
  const h = String(hex || "").replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, amountA) {
  const pa = parseHex(a);
  const pb = parseHex(b);
  const ch = (i) => Math.round(pa[i] * amountA + pb[i] * (1 - amountA));
  return `rgb(${ch(0)}, ${ch(1)}, ${ch(2)})`;
}

function inkAlpha(ink, alpha) {
  const [r, g, b] = parseHex(ink);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function vnd(v) {
  return `${Math.round(v || 0).toLocaleString("vi-VN")}đ`;
}

function normalizeItem(item) {
  const modelKey = String(item?.modelKey || "").trim();
  const art = TONAL_CARDS[modelKey] || {};
  const name = String(item?.name || item?.label || modelKey || "").trim();
  const photo = String(item?.img || "");
  return {
    name,
    word: String(art.word || deriveWord(name) || name).toUpperCase(),
    bg: art.bg || "#f4f0ec",
    ink: art.ink || "#2f2826",
    cut: art.cut || "",
    photo: photo.includes("placehold.co") ? "" : photo,
    fitW: Number(art.w) || 0,
    cutout: Boolean(art.cut),
    price: Number(item?.price ?? item?.discounted) || 0,
    original: Number(item?.original) || 0,
    soldOut: Boolean(item?.soldOut),
  };
}

function cardMetrics(hasSubLine) {
  const cqw = CARD_W / 100;
  const artH = CARD_W * (4.6 / 5);
  const padY = 4.5 * cqw;
  const priceSize = 11 * cqw;
  const realSize = 8.4 * cqw;
  const unitSize = hasSubLine ? realSize + 8 : 0;
  const h = artH + padY + priceSize + unitSize + padY * 1.4;
  return { cqw, artH, padY, priceSize, realSize, unitSize, h };
}

const imageCache = new Map();

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => reject(new Error("timeout")), 8000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error(src));
    };
    img.src = src;
  });
}

async function loadDrawable(src) {
  if (!src) return null;
  if (imageCache.has(src)) return imageCache.get(src);
  const pending = (async () => {
    try {
      const img = await loadImage(src);
      const probe = document.createElement("canvas");
      probe.width = 1;
      probe.height = 1;
      probe.getContext("2d").drawImage(img, 0, 0, 1, 1);
      probe.toDataURL();
      return img;
    } catch {
      return null;
    }
  })();
  imageCache.set(src, pending);
  return pending;
}

async function ensureFonts() {
  if (!document.fonts?.load) return;
  await Promise.race([
    Promise.all([
      document.fonts.load('500 20px "Be Vietnam Pro"'),
      document.fonts.load('600 28px "Be Vietnam Pro"'),
      document.fonts.load("500 120px Oswald"),
    ]).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
}

function ellipsize(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${text.slice(0, mid)}…`).width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return `${text.slice(0, Math.max(lo, 1))}…`;
}

const grayCache = new WeakMap();

/** Bản xám của ảnh (ctx.filter chưa chạy ổn trên Safari nên tự đổi điểm ảnh). */
function grayscaleOf(img) {
  if (grayCache.has(img)) return grayCache.get(img);
  let out = img;
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, w, h);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const v = Math.round(px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
      px[i] = v;
      px[i + 1] = v;
      px[i + 2] = v;
    }
    g.putImageData(data, 0, 0);
    out = c;
  } catch {
    out = img;
  }
  grayCache.set(img, out);
  return out;
}

function drawSoldOutBackground(ctx, x, y, h) {
  ctx.fillStyle = "#e8e8e8";
  ctx.fillRect(x, y, CARD_W, h);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "#dfdfdf";
  const reach = CARD_W + h;
  for (let k = -reach; k < reach; k += 20) ctx.fillRect(k + 10, -reach, 10, reach * 2);
  ctx.restore();
}

function drawTag(ctx, text, rightX, topY, cqw) {
  const track = "letterSpacing" in ctx;
  const size = Math.max(10, 3 * cqw);
  ctx.font = `600 ${size}px "Be Vietnam Pro", sans-serif`;
  if (track) ctx.letterSpacing = "0.08em";
  const label = text.toUpperCase();
  const w = ctx.measureText(label).width + 2 * cqw * 2;
  const h = size + 1.1 * cqw * 2;
  ctx.fillStyle = "#2b2825";
  ctx.fillRect(rightX - w, topY, w, h);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, rightX - w + 2 * cqw, topY + h / 2 + 0.5);
  if (track) ctx.letterSpacing = "0px";
  ctx.textBaseline = "top";
  return w;
}

function drawCard(ctx, item, img, x, y, unitLabel, metrics) {
  const { cqw, artH, padY, priceSize, h } = metrics;
  const soldOut = item.soldOut;
  const ink = soldOut ? "#6b6b6b" : item.ink;
  const inset = 7 * cqw;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, CARD_W, h);
  ctx.clip();

  const cx = x + CARD_W / 2;
  const cy = y + artH * 0.46;
  if (soldOut) {
    drawSoldOutBackground(ctx, x, y, h);
  } else {
    const gradient = ctx.createRadialGradient(cx, cy, CARD_W * 0.04, cx, cy, CARD_W * 0.72);
    gradient.addColorStop(0, mixHex(item.bg, "#ffffff", 0.7));
    gradient.addColorStop(0.78, item.bg);
    gradient.addColorStop(1, item.bg);
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, CARD_W, h);
  }
  const tagW = soldOut ? drawTag(ctx, "Không trống", x + CARD_W - 5 * cqw, y + 5 * cqw, cqw) : 0;

  const track = "letterSpacing" in ctx;
  ctx.fillStyle = inkAlpha(ink, 0.8);
  ctx.font = `500 ${Math.max(11, 3.5 * cqw)}px "Be Vietnam Pro", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  if (track) ctx.letterSpacing = "0.18em";
  const nameMaxW = tagW ? CARD_W - inset - 5 * cqw - tagW - 2 * cqw : CARD_W - inset * 2;
  const name = ellipsize(ctx, item.name.toUpperCase(), nameMaxW);
  ctx.fillText(name, x + inset, y + 6.2 * cqw);
  if (track) ctx.letterSpacing = "0px";

  const wordPx = Math.min(46, 142 / Math.max(2, item.word.length)) * cqw;
  ctx.fillStyle = soldOut ? "#d2d2d2" : mixHex(item.bg, ink, 0.8);
  ctx.font = `500 ${wordPx}px Oswald, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(item.word, cx, y + 13 * cqw);

  if (img) {
    const maxW = ((item.fitW || 84) / 100) * CARD_W;
    const maxH = artH * 0.56;
    const naturalW = img.naturalWidth || img.width || 1;
    const naturalH = img.naturalHeight || img.height || 1;
    let dw = maxW;
    let dh = dw * (naturalH / naturalW);
    if (dh > maxH) {
      dh = maxH;
      dw = dh * (naturalW / naturalH);
    }
    const dx = x + (CARD_W - dw) / 2;
    const dy = y + artH - dh - artH * 0.04;
    if (soldOut) ctx.globalAlpha = 0.45;
    if (item.cutout && !soldOut) {
      ctx.shadowColor = "rgba(20, 15, 10, 0.28)";
      ctx.shadowBlur = CARD_W * 0.035;
      ctx.shadowOffsetY = CARD_W * 0.02;
    } else if (!item.cutout) {
      // Ảnh catalog nền trắng: multiply cho nền trắng hoà vào màu thẻ (giống mix-blend-multiply trên web).
      ctx.globalCompositeOperation = "multiply";
    }
    ctx.drawImage(soldOut ? grayscaleOf(img) : img, dx, dy, dw, dh);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  }

  const ruleY = y + artH;
  ctx.strokeStyle = inkAlpha(ink, 0.18);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + inset, ruleY);
  ctx.lineTo(x + CARD_W - inset, ruleY);
  ctx.stroke();

  // Có giảm giá: giá gốc gạch to ở dòng trên, giá thật nhỏ hơn ở dòng dưới.
  let cursor = ruleY + padY;
  const hasSaving = item.original > item.price && item.price > 0;
  const bigValue = hasSaving ? item.original : item.price;
  const bigText = bigValue > 0 ? vnd(bigValue) : "";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  if (bigText) {
    const size = bigText.length >= 10 ? 9 * cqw : priceSize;
    const top = cursor + (priceSize - size);
    ctx.fillStyle = soldOut ? "#8a8a8a" : hasSaving ? inkAlpha(ink, 0.5) : ink;
    if (soldOut && hasSaving) ctx.globalAlpha = 0.5;
    ctx.font = `600 ${size}px "Be Vietnam Pro", sans-serif`;
    if (track) ctx.letterSpacing = "-0.04em";
    ctx.fillText(bigText, x + inset, top);
    const bigW = ctx.measureText(bigText).width;
    if (track) ctx.letterSpacing = "0px";
    if (hasSaving) {
      ctx.strokeStyle = inkAlpha(ink, 0.6);
      ctx.lineWidth = Math.max(1.5, size * 0.07);
      ctx.beginPath();
      ctx.moveTo(x + inset - 1, top + size * 0.52);
      ctx.lineTo(x + inset + bigW + 1, top + size * 0.52);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  cursor += priceSize;

  if (metrics.unitSize) {
    const subTop = cursor + 8;
    let subX = x + inset;
    const realText = vnd(item.price);
    const longReal = realText.length >= 10;
    const realSize = longReal ? 7 * cqw : metrics.realSize;
    if (hasSaving) {
      ctx.fillStyle = soldOut ? "#8a8a8a" : PINK;
      ctx.font = `700 ${realSize}px "Be Vietnam Pro", sans-serif`;
      if (track) ctx.letterSpacing = "-0.03em";
      ctx.fillText(realText, subX, subTop);
      subX += ctx.measureText(realText).width + 7;
      if (track) ctx.letterSpacing = "0px";
    }
    if (hasSaving && !soldOut) {
      const badgeText = `−${Math.round((item.original - item.price) / 1000).toLocaleString("vi-VN")}k`;
      const badgeSize = longReal ? 4.2 * cqw : 4.8 * cqw;
      ctx.font = `700 ${badgeSize}px "Be Vietnam Pro", sans-serif`;
      const badgeW = ctx.measureText(badgeText).width + 1.4 * cqw * 2;
      const badgeH = badgeSize + 0.6 * cqw * 2;
      const badgeY = subTop + (realSize - badgeH) / 2;
      ctx.fillStyle = "#fde8f0";
      ctx.fillRect(subX, badgeY, badgeW, badgeH);
      ctx.fillStyle = "#c2417e";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, subX + 1.4 * cqw, badgeY + badgeH / 2 + 0.5);
      ctx.textBaseline = "top";
      subX += badgeW + 6;
    }
    if (unitLabel) {
      const unitSize = Math.max(11, 3.8 * cqw);
      ctx.fillStyle = inkAlpha(ink, 0.6);
      ctx.font = `500 ${unitSize}px "Be Vietnam Pro", sans-serif`;
      ctx.fillText(unitLabel, subX, subTop + (hasSaving ? realSize - unitSize - 1 : 0));
    }
    cursor += metrics.unitSize;
  }

  ctx.restore();
}

const HEADER_H = 88;

function headerColumns(header) {
  if (!header) return [];
  return [
    header.pickup ? { label: "Nhận máy", value: header.pickup } : null,
    header.dropoff ? { label: "Trả máy", value: header.dropoff } : null,
    header.branch ? { label: "Chi nhánh", value: header.branch } : null,
  ].filter(Boolean);
}

function drawHeader(ctx, columns, width) {
  ctx.fillStyle = "#2b2523";
  ctx.fillRect(0, 0, width, HEADER_H);
  ctx.fillStyle = PINK;
  ctx.fillRect(0, HEADER_H - 4, width, 4);

  const padX = 28;
  const colW = (width - padX * 2) / columns.length;
  const track = "letterSpacing" in ctx;
  columns.forEach((col, i) => {
    const x = padX + i * colW + (i ? 20 : 0);
    const maxW = colW - (i ? 28 : 8);
    if (i) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX + i * colW + 0.5, 20);
      ctx.lineTo(padX + i * colW + 0.5, HEADER_H - 22);
      ctx.stroke();
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#FF9FCA";
    ctx.font = '600 12px "Be Vietnam Pro", sans-serif';
    if (track) ctx.letterSpacing = "0.18em";
    ctx.fillText(col.label.toUpperCase(), x, 20);
    if (track) ctx.letterSpacing = "0px";
    ctx.fillStyle = "#ffffff";
    let size = 24;
    ctx.font = `600 ${size}px "Be Vietnam Pro", sans-serif`;
    while (size > 15 && ctx.measureText(col.value).width > maxW) {
      size -= 1;
      ctx.font = `600 ${size}px "Be Vietnam Pro", sans-serif`;
    }
    ctx.fillText(ellipsize(ctx, col.value, maxW), x, 40 + (24 - size) / 2);
  });
}

const SECTION_H = 60;

function drawSectionTitle(ctx, title, count, y, width) {
  const track = "letterSpacing" in ctx;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, y, width, SECTION_H);
  ctx.fillStyle = PINK;
  ctx.fillRect(28, y + 22, 4, 18);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#2b2523";
  ctx.font = '700 20px "Be Vietnam Pro", sans-serif';
  if (track) ctx.letterSpacing = "0.08em";
  const text = title.toUpperCase();
  ctx.fillText(text, 42, y + 31);
  const textW = ctx.measureText(text).width;
  if (track) ctx.letterSpacing = "0px";

  ctx.fillStyle = "#9a8f8b";
  ctx.font = '500 15px "Be Vietnam Pro", sans-serif';
  ctx.fillText(`${count} máy`, 42 + textW + 14, y + 32);

  ctx.strokeStyle = "rgba(43, 37, 35, 0.12)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y + SECTION_H - 0.5);
  ctx.lineTo(width, y + SECTION_H - 0.5);
  ctx.stroke();
}

function canvasToPng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("toBlob"));
    }, "image/png");
  });
}

/** iOS Safari từ chối canvas quá ~16 triệu điểm ảnh — menu dài thì giảm độ nét thay vì hỏng. */
const MAX_CANVAS_PIXELS = 16_000_000;

/**
 * Một ảnh menu: hàng lịch nhận/trả, rồi từng nhóm (tiêu đề dòng máy + thẻ máy).
 * Nhóm không có `title` thì không vẽ tiêu đề (vd. danh sách máy trong giỏ).
 * @param {{title?: string, items: {modelKey?: string, name?: string, img?: string, price?: number, original?: number}[]}[]} rawSections
 * @param {{unitLabel?: string, header?: {pickup?: string, dropoff?: string, branch?: string}}} [options]
 * @returns {Promise<Blob|null>}
 */
export async function renderCatalogMenuPng(rawSections, options = {}) {
  if (typeof document === "undefined") return null;
  const unitLabel = String(options.unitLabel || "").trim();

  let budget = MAX_CARDS;
  const sections = [];
  for (const section of Array.isArray(rawSections) ? rawSections : []) {
    if (budget <= 0) break;
    const items = (section?.items || [])
      .map(normalizeItem)
      .filter((item) => item.name)
      .slice(0, budget);
    if (!items.length) continue;
    budget -= items.length;
    sections.push({ title: String(section.title || "").trim(), items });
  }
  if (!sections.length) return null;

  const allItems = sections.flatMap((s) => s.items);
  await ensureFonts();
  const cuts = await Promise.all(allItems.map((item) => loadDrawable(item.cut)));
  const photos = await Promise.all(
    allItems.map((item, i) => (cuts[i] ? null : loadDrawable(item.photo))),
  );
  const art = new Map(
    allItems.map((item, i) => [
      item,
      { img: cuts[i] || photos[i] || null, cutout: Boolean(cuts[i]) },
    ]),
  );

  const hasSaving = allItems.some((item) => item.original > item.price && item.price > 0);
  const metrics = cardMetrics(Boolean(unitLabel) || hasSaving);
  const columns = headerColumns(options.header);
  const headerH = columns.length ? HEADER_H : 0;
  const cols = Math.min(PER_ROW, Math.max(...sections.map((s) => s.items.length)));
  const gridW = cols * CARD_W;
  const cssW = Math.max(gridW, columns.length ? 640 : 0);

  const layout = [];
  let cursorY = headerH;
  for (const section of sections) {
    const titleY = section.title ? cursorY : null;
    if (section.title) cursorY += SECTION_H;
    const rows = Math.ceil(section.items.length / cols);
    layout.push({ section, titleY, gridY: cursorY, rows });
    cursorY += rows * metrics.h;
  }
  const cssH = cursorY;

  const dpr = Math.max(1, Math.min(DPR, Math.sqrt(MAX_CANVAS_PIXELS / (cssW * cssH))));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, cssW, cssH);

  if (columns.length) drawHeader(ctx, columns, cssW);

  const originX = Math.round((cssW - gridW) / 2);
  for (const { section, titleY, gridY, rows } of layout) {
    if (titleY != null) drawSectionTitle(ctx, section.title, section.items.length, titleY, cssW);
    section.items.forEach((item, i) => {
      const { img, cutout } = art.get(item);
      drawCard(
        ctx,
        { ...item, cutout },
        img,
        originX + (i % cols) * CARD_W,
        gridY + Math.floor(i / cols) * metrics.h,
        unitLabel,
        metrics,
      );
    });

    ctx.strokeStyle = "rgba(43, 37, 35, 0.1)";
    ctx.lineWidth = 1;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 1; col < cols; col += 1) {
        if (row * cols + col >= section.items.length) break;
        const x = originX + col * CARD_W + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, gridY + row * metrics.h);
        ctx.lineTo(x, gridY + (row + 1) * metrics.h);
        ctx.stroke();
      }
    }
  }

  return canvasToPng(canvas);
}

