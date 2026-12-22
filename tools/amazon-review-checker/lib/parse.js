// Các hàm đọc HTML Amazon. Nhận Document (đã parse bằng DOMParser), không gọi mạng.

const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

// "12,345" -> 12345 ; "12.3K" -> 12300 ; "(1.2M)" -> 1200000
export function parseCount(s) {
  if (!s) return 0;
  const m = String(s).replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*([KkMm])?/);
  if (!m) return 0;
  const mult = m[2] ? (m[2].toLowerCase() === 'k' ? 1e3 : 1e6) : 1;
  return Math.round(parseFloat(m[1]) * mult);
}

// Trang bị chặn: 'captcha' | 'signin' | null
export function detectBlock(doc, finalUrl = '') {
  if (/\/ap\/signin/.test(finalUrl) || doc.querySelector('form[name="signIn"]')) return 'signin';
  if (doc.querySelector('form[action*="validateCaptcha"]') ||
      /not a robot|Enter the characters you see below/i.test(text(doc.body).slice(0, 3000))) return 'captcha';
  return null;
}

// Bước 1: kết quả tìm kiếm -> [{asin, title, price, rating, reviews}]
export function parseSearch(doc) {
  const seen = new Set();
  const out = [];
  for (const el of doc.querySelectorAll('[data-component-type="s-search-result"][data-asin]')) {
    const asin = el.getAttribute('data-asin');
    if (!asin || seen.has(asin)) continue;
    const h2 = el.querySelector('h2');
    const title = (h2 && h2.getAttribute('aria-label')) || text(h2);
    const rating = parseFloat(text(el.querySelector('.a-icon-alt'))) || 0;
    let reviews = 0;
    for (const a of el.querySelectorAll('[aria-label]')) {
      const m = a.getAttribute('aria-label').match(/([\d,.]+[KkMm]?)\s+ratings?/);
      if (m) { reviews = parseCount(m[1]); break; }
    }
    if (!reviews) {
      reviews = parseCount(text(el.querySelector(
        'a[href*="#customerReviews"] span, span.s-underline-text')));
    }
    if (!title || !reviews) continue;
    seen.add(asin);
    out.push({
      asin,
      title: title.replace(/^Sponsored Ad\s*[-–]\s*/i, ''),
      price: text(el.querySelector('.a-price .a-offscreen')),
      rating,
      reviews,
    });
  }
  return out.sort((a, b) => b.reviews - a.reviews);
}

// Bước 2: trang sản phẩm -> {pct: {1..5}, badPct, rating, reviews, price}
export function parseProduct(doc) {
  const pct = {};
  for (const a of doc.querySelectorAll('[aria-label*="percent of reviews have"]')) {
    const m = a.getAttribute('aria-label').match(/(\d+)\s*percent of reviews have (\d) stars?/);
    if (m) pct[m[2]] = +m[1];
  }
  if (Object.keys(pct).length < 5) {
    const t = text(doc.querySelector('#histogramTable, #cm_cr_dp_d_rating_histogram'));
    for (const m of t.matchAll(/(\d) star\s*(\d+)%/g)) if (!(m[1] in pct)) pct[m[1]] = +m[2];
  }
  const has = ['1', '2', '3'].every((k) => k in pct);
  return {
    pct,
    badPct: has ? pct[1] + pct[2] + pct[3] : null,
    rating: parseFloat(text(doc.querySelector('#acrPopover .a-icon-alt, [data-hook="rating-out-of-text"]'))) || 0,
    reviews: parseCount(text(doc.querySelector('#acrCustomerReviewText, [data-hook="total-review-count"]'))),
    price: text(doc.querySelector('#corePrice_feature_div .a-offscreen, .a-price .a-offscreen')),
  };
}

// Bước 3: review trên trang -> [{id, stars, title, body, date, ts}]
export function parseReviews(doc) {
  const out = [];
  for (const el of doc.querySelectorAll('[data-hook="review"]')) {
    const stars = parseFloat(text(el.querySelector(
      '[data-hook="review-star-rating"] .a-icon-alt, [data-hook="cmps-review-star-rating"] .a-icon-alt, .review-rating .a-icon-alt'))) || 0;
    const titleEl = el.querySelector('[data-hook="review-title"]');
    // Tiêu đề hay chứa lặp "5.0 out of 5 stars" -> lấy span cuối.
    const tSpans = titleEl ? titleEl.querySelectorAll(':scope > span, :scope > a > span') : [];
    const title = (tSpans.length ? text(tSpans[tSpans.length - 1]) : text(titleEl))
      .replace(/^\d(\.\d)? out of 5 stars\s*/, '');
    const body = text(el.querySelector('[data-hook="review-body"]')).replace(/\s*Read more$/, '');
    const dateStr = text(el.querySelector('[data-hook="review-date"]'));
    const dm = dateStr.match(/ on (.+)$/);
    const ts = dm ? Date.parse(dm[1]) || 0 : 0;
    if (!body && !title) continue;
    out.push({ id: el.id || `${title}|${body.slice(0, 40)}`, stars, title, body, date: dm ? dm[1] : dateStr, ts });
  }
  return out;
}
