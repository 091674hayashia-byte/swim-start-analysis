// 参考値との比較（参考値と文章は reference.json にある）
let REF = null;
async function loadReference() {
  try { REF = await (await fetch('reference.json', { cache: 'no-store' })).json(); return '参考値の表（reference.json）を読み込みました。'; }
  catch (e) {
    REF = window.REF_DEFAULT || null;
    return location.protocol === 'file:' ? '内蔵の参考値を使っています。reference.json の直しを反映するには「起動.bat」から開くか、右のボタンで読み込んでください。'
      : 'reference.json の書き方に誤りがあるようです（カンマや引用符）。内蔵の参考値を使っています。';
  }
}
const refItem = (scene, id) => REF && REF['項目'].find(x => x['場面'] === scene && x['角度'] === id);

// 画面に出している数値（例「約135°」）で判定する
function judge(scene, id, shown) {
  const it = refItem(scene, id), v = parseFloat(String(shown).replace('約', ''));
  if (!it || it['下限'] == null || it['上限'] == null || !isFinite(v)) return null;
  const lo = +it['下限'], hi = +it['上限'], diff = v < lo ? lo - v : v > hi ? v - hi : 0;
  const side = v < lo ? '小さい' : '大きい';
  const level = diff === 0 ? 'ok' : diff <= REF['ほぼ範囲内とする差'] ? 'near' : 'far';
  const text = level === 'ok' ? (REF['範囲内の言葉'] || '◎ トップ選手と同じ範囲') : level === 'near' ? '○ ほぼ範囲内' : '△ 範囲より' + side + '（差 ' + Math.round(diff) + '°）';
  const advice = it['アドバイス'][level === 'ok' ? '範囲内' : level === 'near' ? 'ほぼ' : side];
  return { lo, hi, v, diff, level, text, advice };
}
const LEVEL_COLOR = { ok: '#9be15d', near: '#ffe066', far: '#ff8f7a' };

function wrap(c, s, width, size) {
  c.font = size + 'px ' + FONT;
  const lines = [''];
  for (const ch of s) { if (c.measureText(lines[lines.length - 1] + ch).width > width && !'、。'.includes(ch)) lines.push(''); lines[lines.length - 1] += ch; }
  return lines;
}
const label = r => r.name.startsWith(r.scene) ? r.name : r.scene + 'の' + r.name;
// 良かった点と、次に意識する点を1つずつ選ぶ
function pickPoints(rows) {
  const has = rows.filter(r => r.cmp);
  const good = has.filter(r => r.cmp.level !== 'far').sort((a, b) => a.cmp.diff - b.cmp.diff)[0];
  const next = has.filter(r => r.cmp.level !== 'ok' && r !== good).sort((a, b) => b.cmp.diff - a.cmp.diff)[0];
  return {
    good: good ? label(good) + '：' + good.cmp.advice : REF['良かった点が無いとき'],
    next: next ? label(next) + '：' + next.cmp.advice : REF['次の点が無いとき']
  };
}
function sourceLines(rows) {
  const used = [];
  for (const r of rows) {
    if (!r.cmp) continue;
    const it = refItem(r.key, r.id), line = r.name + '：' + it['出典'] + (it['原典確認'] ? '' : '（原典未確認）');
    if (!used.includes(line)) used.push(line);
  }
  return used;
}
const cautionLines = rows => [...new Set(rows.filter(r => r.cmp && refItem(r.key, r.id)['注意']).map(r => r.name + '：' + refItem(r.key, r.id)['注意']))];
const sourceUrls = rows => [...new Set(rows.filter(r => r.cmp).flatMap(r => refItem(r.key, r.id)['URL'] || []))];
// まとめ画面（1920×1080）：上に各場面の縮小画像、下に比較の表
function drawSummaryCompare(c, items, rows, flight, caption) {
  c.fillStyle = COL.navy; c.fillRect(0, 0, OUT.W, OUT.H);
  write(c, 'スタート分析のまとめ', 48, 46, 46, '#fff');
  if (flight) { write(c, flight, OUT.W - 48, 32, 38, COL.green, 'right'); write(c, caption, OUT.W - 48, 70, 22, '#9fb0c8', 'right', false); }
  const n = Math.max(1, items.length), tw = Math.min(420, (OUT.W - 96 - 24 * (n - 1)) / n), th = tw * OUT.VH / OUT.W;
  const left = (OUT.W - tw * n - 24 * (n - 1)) / 2;
  items.forEach((it, i) => {
    const x = left + i * (tw + 24);
    c.drawImage(it.thumb, x, 94, tw, th);
    c.strokeStyle = '#2f4368'; c.lineWidth = 3; c.strokeRect(x, 94, tw, th);
    write(c, it.title, x + tw / 2, 94 + th + 22, 26, '#fff', 'center');
  });
  const x = [48, 500, 690, 975], head = 94 + th + 62;
  ['角度', 'あなた', '参考の範囲', '判定とアドバイス'].forEach((s, i) => write(c, s, x[i], head, 22, '#9fb0c8'));
  const top0 = head + 18, rh = Math.min(84, (800 - top0) / Math.max(1, rows.length));
  rows.forEach((r, i) => {
    const top = top0 + i * rh, mid = top + rh / 2;
    c.fillStyle = '#24355a'; c.fillRect(48, top, OUT.W - 96, 2);
    write(c, r.scene + '　' + r.name, x[0], mid, 26, '#fff', 'left', false);
    write(c, r.value, x[1], mid, Math.min(42, rh * 0.62), r.color);
    const note = r.cmp && refItem(r.key, r.id)['範囲の説明'];
    write(c, r.cmp ? r.cmp.lo + '〜' + r.cmp.hi + '°' : '—', x[2], note ? mid - rh * 0.17 : mid, 28, '#c3d0e8', 'left', false);
    if (note) write(c, note, x[2] - 6, mid + rh * 0.27, 15, '#9fb0c8', 'left', false);
    if (!r.cmp) { write(c, '参考値なし', x[3], mid, 22, '#7f90ad', 'left', false); return; }
    write(c, r.cmp.text, x[3], top + rh * 0.3, Math.min(26, rh * 0.36), LEVEL_COLOR[r.cmp.level]);
    let size = 22; while (size > 14 && wrap(c, r.cmp.advice, OUT.W - x[3] - 48, size).length > 1) size--;
    write(c, r.cmp.advice, x[3], top + rh * 0.72, size, '#e8eef7', 'left', false);
  });
  const p = pickPoints(rows);
  [['良かった点', p.good, COL.green], ['次に意識する点', p.next, COL.orange]].forEach(([title, body, color], i) => {
    const y = 808 + i * 84;
    c.fillStyle = '#152241'; c.strokeStyle = color; c.lineWidth = 4;
    c.beginPath(); c.roundRect(48, y, OUT.W - 96, 76, 16); c.fill(); c.stroke();
    write(c, title, 76, y + 38, 32, color);
    wrap(c, body, OUT.W - 440, 28).slice(0, 2).forEach((s, j, a) => write(c, s, 370, y + (a.length > 1 ? 23 + j * 32 : 38), 28, '#fff'));
  });
  [...sourceLines(rows).map(s => '出典　' + s), ...cautionLines(rows).map(s => '注　' + s)].slice(0, 4).forEach((s, i) => write(c, s, 48, 984 + i * 19, 16, '#9fb0c8', 'left', false));
  write(c, REF['注意書き'], OUT.W / 2, 1066, 20, '#c3d0e8', 'center', false);
}
function reportText(title, rows, head) {
  const p = pickPoints(rows);
  return ['【スタート分析】' + title, ...head, '',
    ...rows.map(r => '■' + r.scene + ' ' + r.name + '：' + r.value + (r.cmp ? '（参考 ' + r.cmp.lo + '〜' + r.cmp.hi + '°' + (refItem(r.key, r.id)['範囲の説明'] || '') + '）\n　' + r.cmp.text + '\n　' + r.cmp.advice : '')),
    '', '★良かった点：' + p.good, '★次に意識する点：' + p.next, '',
    ...sourceLines(rows).map(s => '出典　' + s), ...sourceUrls(rows), ...cautionLines(rows).map(s => '注　' + s), REF['注意書き']].join('\n');
}
