// 図で示すアドバイス画面（1920×1080）。図は角度を分かりやすくした模式図
const RAD = Math.PI / 180;

function stroke(c, pts, color, width, dash) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  c.setLineDash(dash || []);
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  c.setLineDash([]);
}
function disc(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

// 「どこの話か」を示す小さな人の絵（進む向きは左）
function drawFigure(c, x, y, key, id, color) {
  c.save(); c.translate(x, y); c.scale(1.3, 1.3);
  const body = '#c9d6ee', far = '#6f80a6';
  if (key === 'entry') {
    stroke(c, [[0, 112], [210, 112]], '#2f9ad6', 6);
    stroke(c, [[190, 14], [140, 44], [90, 74]], body, 13);      // 足→腰→肩
    stroke(c, [[90, 74], [58, 93], [28, 110]], body, 9);        // 腕
    disc(c, 80, 68, 13, body);
    stroke(c, [[140, 44], [90, 74]], color, 15);
  } else {
    c.fillStyle = '#3a4c74';                                     // スタート台
    c.beginPath(); c.moveTo(60, 112); c.lineTo(205, 92); c.lineTo(205, 128); c.lineTo(60, 128); c.fill();
    stroke(c, [[176, 82], [198, 96]], '#8ea0c8', 8);             // バックプレート
    const hip = [140, 38], front = [[140, 38], [92, 68], [96, 108]], back = [[140, 38], [132, 82], [182, 88]];
    stroke(c, back, id === 'B' ? color : far, 13);
    stroke(c, front, id === 'F' ? color : far, 13);
    stroke(c, [hip, [80, 42]], body, 17);                        // 胴
    stroke(c, [[80, 42], [68, 78], [72, 110]], body, 9);         // 腕
    disc(c, 60, 34, 15, body);
    const k = id === 'B' ? back[1] : front[1];
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(k[0], k[1], 20, 0, 7); c.stroke();
  }
  c.restore();
}

// 大きな角度の図。緑の扇が参考の範囲、色の線が自分の形、矢印が直す向き
function drawGauge(c, cx, cy, len, r) {
  const entry = r.key === 'entry', v = r.cmp.v;
  // 1本目の線の向き（画面の角度）と、角度が増える向き
  const base = entry ? 0 : -62, sign = entry ? -1 : 1;
  const dir = deg => (base + sign * deg) * RAD;
  const end = (deg, l = len) => [cx + Math.cos(dir(deg)) * l, cy + Math.sin(dir(deg)) * l];
  c.fillStyle = 'rgba(155,225,93,.35)';
  c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, len, dir(r.cmp.lo), dir(r.cmp.hi), sign < 0); c.closePath(); c.fill();
  stroke(c, [end(r.cmp.lo), [cx, cy], end(r.cmp.hi)], COL.green, 3, [10, 8]);
  const first = end(0);
  if (entry) { stroke(c, [[cx - 40, cy], [cx + len + 30, cy]], '#2f9ad6', 10); write(c, '水面', cx + len, cy + 30, 26, '#8fd0f5', 'right'); }
  else { stroke(c, [[cx, cy], first], '#c9d6ee', 18); write(c, 'もも', first[0] + 14, first[1], 28, '#c9d6ee'); }
  const me = end(v);
  stroke(c, [[cx, cy], me], r.color, 18);
  write(c, entry ? '体' : 'すね', me[0] + (entry ? -8 : 16), me[1] + (entry ? -30 : 6), 28, r.color, entry ? 'center' : 'left');
  disc(c, cx, cy, 15, '#fff');
  if (r.cmp.diff > 0) {
    // 自分の線の先から、参考の範囲の端まで矢印
    const to = v > r.cmp.hi ? r.cmp.hi : r.cmp.lo, far = len * 0.82;
    const gap = Math.max(9, Math.abs(to - v)) * Math.sign(to - v), stop = v + gap;
    c.strokeStyle = '#ffe066'; c.lineWidth = 9; c.beginPath(); c.arc(cx, cy, far, dir(v), dir(stop), sign * gap < 0); c.stroke();
    const tip = end(stop + Math.sign(gap) * 5, far), a = end(stop - Math.sign(gap) * 2, far - 18), b = end(stop - Math.sign(gap) * 2, far + 18);
    c.fillStyle = '#ffe066'; c.beginPath(); c.moveTo(...tip); c.lineTo(...a); c.lineTo(...b); c.fill();
  }
}
function actionText(r) {
  if (r.cmp.diff === 0) return 'この形を続けよう';
  const big = r.cmp.v > r.cmp.hi;
  if (r.key === 'entry') return big ? '少し浅い角度で' : '少し深い角度で';
  return big ? 'もう少し曲げる' : 'もう少し伸ばす';
}

// 良かった点1つと、改善点（差の大きい順に2つまで）
function advicePoints(rows) {
  const has = rows.filter(r => r.cmp);
  const good = has.filter(r => r.cmp.level !== 'far').sort((a, b) => a.cmp.diff - b.cmp.diff)[0];
  const next = has.filter(r => r.cmp.level !== 'ok' && r !== good).sort((a, b) => b.cmp.diff - a.cmp.diff).slice(0, 2);
  return [...(good ? [{ title: '良かった点', color: COL.green, r: good }] : []), ...next.map((r, i) => ({ title: next.length > 1 ? '改善点' + (i + 1) : '改善点', color: COL.orange, r }))];
}
function drawAdvice(c, rows) {
  const cards = advicePoints(rows);
  c.fillStyle = COL.navy; c.fillRect(0, 0, OUT.W, OUT.H);
  write(c, '次のスタートへのアドバイス', OUT.W / 2, 66, 60, '#fff', 'center');
  const n = Math.max(1, cards.length), gap = 32, w = Math.min(860, (OUT.W - gap * (n + 1)) / n);
  const left = (OUT.W - w * n - gap * (n - 1)) / 2;
  cards.forEach((card, i) => {
    const x = left + i * (w + gap), r = card.r, mid = x + w / 2;
    c.fillStyle = '#152241'; c.strokeStyle = card.color; c.lineWidth = 5;
    c.beginPath(); c.roundRect(x, 136, w, 856, 26); c.fill(); c.stroke();
    write(c, card.title, mid, 188, 50, card.color, 'center');
    write(c, (r.name.startsWith(r.scene) ? '' : r.scene + '　') + r.name, mid, 248, 32, '#fff', 'center');
    drawFigure(c, mid - 137, 276, r.key, r.id, r.color);
    drawGauge(c, mid - (r.key === 'entry' ? 110 : 40), r.key === 'entry' ? 670 : 592, r.key === 'entry' ? 250 : 150, r);
    write(c, 'あなた ' + r.value, mid - 12, 752, n > 2 ? 38 : 46, r.color, 'right');
    write(c, '参考 ' + r.cmp.lo + '〜' + r.cmp.hi + '°', mid + 12, 752, n > 2 ? 30 : 36, COL.green);
    write(c, actionText(r), mid, 820, 52, r.cmp.diff === 0 ? COL.green : '#ffe066', 'center');
    wrap(c, r.cmp.advice, w - 60, 32).slice(0, 3).forEach((s, j) => write(c, s, mid, 882 + j * 42, 32, '#e8eef7', 'center', false));
  });
  if (!cards.some(x => x.title.startsWith('改善')) ) write(c, REF['次の点が無いとき'], OUT.W / 2, 1016, 30, COL.orange, 'center');
  write(c, '図は角度を分かりやすくした模式図です。緑の範囲が参考値です。' , OUT.W / 2, cards.some(x => x.title.startsWith('改善')) ? 1024 : 1050, 24, '#9fb0c8', 'center', false);
  if (cards.some(x => x.title.startsWith('改善'))) write(c, REF['注意書き'], OUT.W / 2, 1058, 22, '#c3d0e8', 'center', false);
}

// 指導者のコメント画面。文字数に合わせて大きさを決める
function drawComment(c, text) {
  c.fillStyle = COL.navy; c.fillRect(0, 0, OUT.W, OUT.H);
  write(c, '指導者からのコメント', OUT.W / 2, 110, 64, '#fff', 'center');
  c.fillStyle = '#152241'; c.strokeStyle = COL.cyan; c.lineWidth = 5;
  c.beginPath(); c.roundRect(120, 210, OUT.W - 240, 770, 26); c.fill(); c.stroke();
  let size = 72, lines;
  do { lines = text.split('\n').flatMap(p => p ? wrap(c, p, OUT.W - 400, size) : ['']); } while (lines.length * size * 1.5 > 690 && (size -= 4) >= 24);
  const step = size * 1.5, top = 595 - step * (lines.length - 1) / 2;
  lines.forEach((s, i) => write(c, s, 200, top + i * step, size, '#fff', 'left', false));
}
