import { parseSearch, parseProduct, parseReviews, detectBlock } from './lib/parse.js';
import { CATEGORIES, analyze, suggestVerdict, improvementText, buildNote } from './lib/issues.js';

const AMZ = 'https://www.amazon.com';
const MAX_REVIEWS = 20; // số review xấu gần nhất đọc cho mỗi sản phẩm
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const state = { keyword: '', results: [], products: [], reviews: [], analysis: null, statuses: {}, verdictManual: '' };

function setStatus(msg, err = false) {
  $('status').textContent = msg;
  $('status').className = err ? 'err' : '';
}

class BlockedError extends Error {}

async function fetchDoc(url) {
  const res = await fetch(url, { credentials: 'include' });
  const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
  const block = detectBlock(doc, res.url);
  if (block === 'captcha') throw new BlockedError('Amazon đang hỏi captcha. Mở amazon.com trong tab, giải captcha rồi thử lại.');
  if (block === 'signin') throw new BlockedError('signin');
  if (!res.ok) throw new Error(`Amazon trả về lỗi ${res.status}`);
  return doc;
}

// ---------- Bước 1 ----------
$('searchForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  state.keyword = $('keyword').value.trim();
  for (const id of ['step1', 'step2', 'step3', 'step4', 'step5']) $(id).hidden = true;
  $('searchBtn').disabled = true;
  setStatus('Đang tìm trên Amazon…');
  try {
    const doc = await fetchDoc(`${AMZ}/s?k=${encodeURIComponent(state.keyword)}`);
    state.results = parseSearch(doc).slice(0, 8);
    if (!state.results.length) throw new Error('Không đọc được kết quả tìm kiếm.');
    renderResults();
    setStatus('');
  } catch (err) {
    setStatus(err.message === 'signin' ? 'Amazon yêu cầu đăng nhập. Đăng nhập amazon.com rồi thử lại.' : err.message, true);
  } finally {
    $('searchBtn').disabled = false;
  }
});

function renderResults() {
  $('results').replaceChildren(...state.results.map((p, i) =>
    el('label', { className: 'item' },
      el('input', { type: 'checkbox', value: p.asin, checked: i < 3 }),
      el('div', {},
        el('div', { className: 't', textContent: p.title }),
        el('div', { className: 'm', textContent:
          `${p.price || 'không rõ giá'} · ${p.rating}★ · ${p.reviews.toLocaleString('en-US')} đánh giá` })))));
  $('step1').hidden = false;
}

// ---------- Bước 2 + 3 ----------
$('analyzeBtn').addEventListener('click', async () => {
  const picked = [...$('results').querySelectorAll('input:checked')].map((c) => c.value);
  if (!picked.length) return setStatus('Chọn ít nhất 1 sản phẩm.', true);
  $('analyzeBtn').disabled = true;
  state.products = []; state.reviews = []; state.statuses = {}; state.verdictManual = '';
  let needLogin = false;
  try {
    for (const [i, asin] of picked.entries()) {
      const base = state.results.find((r) => r.asin === asin);
      setStatus(`Đang đọc sản phẩm ${i + 1}/${picked.length}…`);
      const pdoc = await fetchDoc(`${AMZ}/dp/${asin}`);
      const info = parseProduct(pdoc);
      const product = { ...base, ...info, rating: info.rating || base.rating, reviews: info.reviews || base.reviews, price: base.price || info.price };
      let revs = [];
      try {
        for (const star of ['one_star', 'two_star', 'three_star']) {
          await sleep(500);
          const rdoc = await fetchDoc(`${AMZ}/product-reviews/${asin}/?filterByStar=${star}&sortBy=recent&reviewerType=all_reviews&pageNumber=1`);
          revs.push(...parseReviews(rdoc));
        }
      } catch (err) {
        if (!(err instanceof BlockedError) || err.message !== 'signin') throw err;
        needLogin = true;
      }
      // Chưa đăng nhập: chỉ còn review hiển thị sẵn trên trang sản phẩm.
      if (!revs.length) revs = parseReviews(pdoc).filter((r) => r.stars && r.stars <= 3);
      const seen = new Set();
      revs = revs.filter((r) => !seen.has(r.id) && seen.add(r.id))
        .sort((a, b) => b.ts - a.ts).slice(0, MAX_REVIEWS);
      product.readCount = revs.length;
      state.products.push(product);
      state.reviews.push(...revs.map((r) => ({ ...r, asin })));
      await sleep(500);
    }
    state.analysis = analyze(state.reviews);
    renderAnalysis();
    setStatus(needLogin
      ? 'Chưa đăng nhập Amazon nên chỉ đọc được vài review trên trang sản phẩm. Đăng nhập amazon.com rồi phân tích lại để đủ 20 review gần nhất.'
      : '', needLogin);
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    $('analyzeBtn').disabled = false;
  }
});

const pctClass = (p) => (p == null ? '' : p < 15 ? 'ok' : p <= 25 ? 'warn' : 'bad');
const pctWord = (p) => (p < 15 ? 'ổn' : p <= 25 ? 'trung bình' : 'khách hay thất vọng');

function avgBad() {
  const v = state.products.map((p) => p.badPct).filter((x) => x != null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

function renderAnalysis() {
  const avg = avgBad();
  $('badSummary').replaceChildren(avg == null
    ? el('span', { textContent: 'Không đọc được biểu đồ sao.' })
    : el('span', {}, el('span', { className: `big ${pctClass(avg)}`, textContent: `${avg}%` }),
        ` trung bình — ${pctWord(avg)}`));
  $('badTable').replaceChildren(...state.products.map((p) => el('tr', {},
    el('td', {}, el('a', { href: `${AMZ}/dp/${p.asin}`, target: '_blank', rel: 'noopener', textContent: p.title.slice(0, 70) }),
      el('div', { className: 'm', textContent: `${p.price || '?'} · ${p.rating}★ · ${p.reviews.toLocaleString('en-US')} đánh giá` })),
    el('td', { className: `n ${pctClass(p.badPct)}`, textContent: p.badPct == null ? '?' : `${p.badPct}%` }))));
  $('step2').hidden = false;

  const { issues, top3 } = state.analysis;
  $('issues').replaceChildren(...(issues.length ? issues.map((x, i) =>
    el('div', { className: `issue ${i < 3 ? 'top' : ''}` },
      el('span', {}, x.label, ...(x.safety ? [el('span', { className: 'badge', textContent: 'an toàn' })] : [])),
      el('span', { textContent: `${x.count} lần` })))
    : [el('div', { textContent: 'Không nhận diện được lỗi nào — hãy đọc review bên dưới.' })]));
  const labelOf = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
  $('reviewsSummary').textContent = `Review đã đọc (${state.reviews.length})`;
  $('reviews').replaceChildren(...state.reviews.map((r) => el('div', { className: 'review' },
    el('div', { className: 'h', textContent: `${r.stars || '?'}★ ${r.title}` }),
    el('div', { className: 'tags', textContent: [r.date, ...r.tags.map((t) => labelOf[t])].filter(Boolean).join(' · ') }),
    el('div', { textContent: r.body.length > 400 ? `${r.body.slice(0, 400)}…` : r.body }))));
  $('step3').hidden = false;

  $('aliLink').href = `https://www.aliexpress.com/wholesale?SearchText=${encodeURIComponent(state.keyword)}`;
  $('compare').replaceChildren(...top3.map((x) => {
    const sel = el('select', {},
      el('option', { value: '', textContent: '— chưa đối chiếu —' }),
      el('option', { value: 'fixed', textContent: 'Có mẫu khắc phục được' }),
      el('option', { value: 'ok', textContent: 'Mẫu nguồn không mắc lỗi này' }),
      el('option', { value: 'minor', textContent: 'Mắc lỗi nhưng không nghiêm trọng' }),
      el('option', { value: 'intrinsic', textContent: 'Lỗi bản chất sản phẩm, không sửa được' }));
    sel.addEventListener('change', () => {
      state.statuses[x.id] = sel.value;
      $('improvement').value = improvementText(top3, state.statuses);
      renderVerdict();
    });
    return el('div', { className: 'cmp' }, el('b', { textContent: `${x.label} (${x.count} lần)` }), sel);
  }));
  $('improvement').value = '';
  $('step4').hidden = false;
  $('step5').hidden = false;
  renderVerdict();
}

// ---------- Bước 4 + 5 ----------
function currentVerdict() {
  const { top3, safety } = state.analysis;
  const s = suggestVerdict(top3, safety, state.statuses);
  return { ...s, final: state.verdictManual || s.verdict };
}

function renderVerdict() {
  const v = currentVerdict();
  $('verdictHint').textContent = `Gợi ý: ${v.verdict ? v.verdict.toUpperCase() : 'chưa kết luận'} — ${v.reason}`;
  $('verdictHint').className = v.verdict === 'đạt' ? 'ok' : v.verdict === 'loại' ? 'bad' : 'warn';
  for (const r of document.getElementsByName('verdict')) r.checked = r.value === v.final;
  $('note').value = buildNote({
    keyword: state.keyword, badPct: avgBad(), top3: state.analysis.top3,
    improvement: $('improvement').value.trim(), verdict: v.final,
  });
}

$('improvement').addEventListener('input', renderVerdict);
for (const r of document.getElementsByName('verdict')) {
  r.addEventListener('change', () => { state.verdictManual = r.value; renderVerdict(); });
}

async function copy(text, btn) {
  await navigator.clipboard.writeText(text);
  const old = btn.textContent;
  btn.textContent = 'Đã copy';
  setTimeout(() => { btn.textContent = old; }, 1200);
}
$('copyBtn').addEventListener('click', () => copy($('note').value, $('copyBtn')));

// ---------- Lịch sử ----------
async function loadHistory() {
  const { notes = [] } = await chrome.storage.local.get('notes');
  $('historySec').hidden = !notes.length;
  $('history').replaceChildren(...notes.map((n) => el('li', { textContent: n })));
  return notes;
}
$('saveBtn').addEventListener('click', async () => {
  const notes = await loadHistory();
  const note = $('note').value;
  // Lưu lại cùng sản phẩm thì ghi đè bản cũ.
  const key = note.split(' | ')[0];
  await chrome.storage.local.set({ notes: [note, ...notes.filter((n) => n.split(' | ')[0] !== key)] });
  loadHistory();
});
$('copyAllBtn').addEventListener('click', async () => copy((await loadHistory()).join('\n'), $('copyAllBtn')));
$('clearBtn').addEventListener('click', async () => {
  if (!confirm('Xoá hết ghi chú đã lưu?')) return;
  await chrome.storage.local.remove('notes');
  loadHistory();
});
loadHistory();
