// Phân loại lỗi trong review xấu bằng từ khoá (review tiếng Anh).
// Mỗi review chỉ tính 1 lần cho mỗi nhóm lỗi. safety = lỗi an toàn -> gợi ý loại.

export const CATEGORIES = [
  { id: 'hurt', safety: true, label: 'gây đau / thương tích', angle: 'an toàn, không gây đau',
    re: /\b(hurts?|injur\w*|bleed\w*|bled|blood|wound\w*|nicked|pinch\w*|painful|rash|allergic|pulled (his|her|my|the|their) (hair|fur|skin)|cut (my|his|her|the|their) (dog|cat|pet|skin|finger|hand))\b/i },
  { id: 'fire', safety: true, label: 'quá nóng / cháy / pin phồng', angle: 'không nóng máy, pin an toàn',
    re: /\b(overheat\w*|(got|gets|getting|very|too|extremely|really) hot|caught (on )?fire|fire hazard|smok(e|ed|ing)|melt\w*|burn(s|ed|t|ing)?|swollen|swell\w*|bulg\w*|explod\w*|spark\w*|electric shock|shocked|hazard\w*)\b/i },
  { id: 'dead', label: 'hỏng / ngừng hoạt động sớm', angle: 'bền hơn',
    re: /\b((stopped|quit|stops) working|no longer works?|died|dead|broke|broken|defective|(won'?t|doesn'?t|does not|didn'?t|will not) (turn on|power on|work\b)|only lasted|lasted (only )?(a|one|two|three|\d+) (use|uses|day|days|week|weeks|month|months))\b/i },
  { id: 'weak', label: 'yếu, kém hiệu quả', angle: 'mạnh hơn',
    re: /\b(weak|no suction|(not|isn'?t) (very |that |really )?(powerful|strong|effective)|low power|underpowered|lacks? (power|suction)|barely (works?|picks?|cuts?|does)|(doesn'?t|does not|didn'?t|won'?t) (pick up|suck|cut|do (much|anything|a good job))|poor (suction|performance)|useless)\b/i },
  { id: 'noise', label: 'ồn', angle: 'êm hơn',
    re: /\b(loud|louder|noisy|noise|deafening)\b/i },
  { id: 'clog', label: 'kẹt / tắc', angle: 'không kẹt',
    re: /\b(clog\w*|jam(s|med|ming)?|stuck|tangl\w*|gets? caught|block(s|ed|age))\b/i },
  { id: 'battery', label: 'pin / sạc kém', angle: 'pin lâu hơn',
    re: /\b(battery|batteries|(won'?t|doesn'?t|does not|didn'?t) (hold a |hold |re)?charg\w*|charger|charging (port|cable|issue)|run ?time)\b/i },
  { id: 'quality', label: 'chất liệu rẻ tiền, mỏng', angle: 'chất liệu chắc chắn hơn',
    re: /\b(cheap(ly)?( |-)?(made|plastic|material|quality|feel\w*)?|flimsy|poor(ly)? (quality|made|built)|low quality|junk|garbage|fell apart|falls apart|cracked)\b/i },
  { id: 'size', label: 'kích thước / dung tích không hợp', angle: 'kích thước, dung tích hợp lý hơn',
    re: /\b(too (small|big|large|short|long)|tiny|(much |way )?smaller than|(doesn'?t|does not|didn'?t) fit|small (tank|container|capacity|canister|cup|bin)|fills? up (too )?(fast|quick\w*))\b/i },
  { id: 'hard', label: 'khó dùng / khó vệ sinh', angle: 'dễ dùng, dễ vệ sinh',
    re: /\b((hard|difficult|impossible|a pain) to (use|clean|assemble|empty|hold|attach|set ?up|figure)|complicated|confusing|(no|poor|bad|terrible) instructions|awkward|too heavy|bulky|cumbersome)\b/i },
  { id: 'missing', label: 'thiếu phụ kiện / hàng lỗi khi nhận', angle: 'đóng gói đủ, kiểm hàng trước khi gửi',
    re: /\b(missing (part|piece|attachment|item)\w*|(was|were|is|are) missing|not included|(arrived|came|received) (damaged|broken|used|dirty|opened)|used (item|product)|previously (used|opened))\b/i },
  { id: 'mislead', label: 'không đúng mô tả', angle: 'mô tả trung thực',
    re: /\b(not as (described|advertised|pictured|shown)|misleading|false advertis\w*|nothing like|not what (i|was) (ordered|expected|pictured))\b/i },
  { id: 'leak', label: 'rò rỉ', angle: 'không rò rỉ',
    re: /\b(leak(s|ed|ing|y)?|drip(s|ped|ping)?)\b/i },
  { id: 'smell', label: 'mùi khó chịu', angle: 'không mùi',
    re: /\b(smell(s|y|ed)?|odou?r|stinks?|stench)\b/i },
  { id: 'service', label: 'hỗ trợ / đổi trả kém', angle: 'hỗ trợ, đổi trả rõ ràng',
    re: /\b(customer service|no response|never (responded|replied|heard back)|(can'?t|cannot|couldn'?t|unable to|won'?t let me) return|return window|no refund|refus\w* (to )?(refund|replace)|warranty)\b/i },
];

// reviews: [{title, body}] -> {issues: [{...cat, count}], top3, safety: [...]}
export function analyze(reviews) {
  const counts = new Map();
  for (const r of reviews) {
    const t = `${r.title}. ${r.body}`;
    r.tags = [];
    for (const c of CATEGORIES) {
      if (c.re.test(t)) { counts.set(c.id, (counts.get(c.id) || 0) + 1); r.tags.push(c.id); }
    }
  }
  const issues = CATEGORIES.filter((c) => counts.has(c.id))
    .map((c) => ({ id: c.id, label: c.label, angle: c.angle, safety: !!c.safety, count: counts.get(c.id) }))
    .sort((a, b) => b.count - a.count);
  return { issues, top3: issues.slice(0, 3), safety: issues.filter((i) => i.safety) };
}

// status mỗi lỗi: '' (chưa đối chiếu) | 'fixed' | 'ok' | 'minor' | 'intrinsic'
// Loại nếu có lỗi an toàn (>=2 lần hoặc nằm trong top 3) hoặc lỗi bản chất sản phẩm.
export function suggestVerdict(top3, safety, statuses) {
  const top = new Set(top3.map((i) => i.id));
  const s = safety.find((i) => i.count >= 2 || top.has(i.id));
  if (s) return { verdict: 'loại', reason: `lỗi an toàn: ${s.label} (${s.count} lần)` };
  const k = top3.findIndex((i) => statuses[i.id] === 'intrinsic');
  if (k >= 0) return { verdict: 'loại', reason: `lỗi bản chất sản phẩm: ${top3[k].label}` };
  if (top3.some((i) => !statuses[i.id])) return { verdict: '', reason: 'chưa đối chiếu hết với hàng nguồn' };
  return { verdict: 'đạt', reason: 'các lỗi sửa được bằng mẫu tốt hơn hoặc không nghiêm trọng' };
}

export function improvementText(top3, statuses) {
  return top3.filter((i) => ['fixed', 'ok'].includes(statuses[i.id])).map((i) => i.angle).join(', ');
}

export function buildNote({ keyword, badPct, top3, improvement, verdict }) {
  const issues = top3.map((i) => `${i.label} (${i.count} lần)`).join(', ') || '—';
  return `Sản phẩm: ${keyword} | Review xấu: ${badPct == null ? '?' : badPct}% | 3 lỗi chính: ${issues} | ` +
    `Điểm cải thiện: ${improvement || '—'} | Kết luận: ${verdict || '?'}`;
}
