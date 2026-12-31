// 仕上がり（分析動画・まとめ画面・プレビュー）の描画
const OUT = { W: 1920, H: 1080, VH: 900 };
const COL = { cyan: '#00c2ff', orange: '#ffa722', green: '#9be15d', navy: '#0b1426' };
const FONT = '"Meiryo","Yu Gothic UI","Yu Gothic",sans-serif';

function write(c, s, x, y, size, color, align = 'left', bold = true) {
  c.font = (bold ? 'bold ' : '') + size + 'px ' + FONT;
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
const toScreen = (view, p, W = OUT.W) => ({ x: (p.x - view.x) * W / view.w, y: (p.y - view.y) * W / view.w });

// 映像の view の範囲を、(0,0) から幅 W で描く
function drawView(c, img, videoW, view, W = OUT.W, H = OUT.VH) {
  const k = img.width / videoW;
  c.drawImage(img, view.x * k, view.y * k, view.w * k, view.h * k, 0, 0, W, H);
}

// 角度の扇形・太い線・白い点
function drawAngle(c, pts, color) {
  const [a, o, b] = pts;
  const t1 = Math.atan2(a.y - o.y, a.x - o.x), t2 = Math.atan2(b.y - o.y, b.x - o.x);
  let d = t2 - t1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const rad = Math.max(34, Math.min(80, 0.55 * Math.min(Math.hypot(a.x - o.x, a.y - o.y), Math.hypot(b.x - o.x, b.y - o.y))));
  c.beginPath(); c.moveTo(o.x, o.y); c.arc(o.x, o.y, rad, t1, t1 + d, d < 0); c.closePath();
  c.fillStyle = color + '66'; c.fill();
  c.lineCap = 'round'; c.lineJoin = 'round';
  const path = () => { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(o.x, o.y); c.lineTo(b.x, b.y); c.stroke(); };
  c.strokeStyle = '#000'; c.lineWidth = 18; path();
  c.strokeStyle = color; c.lineWidth = 10; path();
  c.lineWidth = 6; c.beginPath(); c.arc(o.x, o.y, rad, t1, t1 + d, d < 0); c.stroke();
  for (const p of pts) {
    c.beginPath(); c.arc(p.x, p.y, p === o ? 15 : 12, 0, 7);
    c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#000'; c.stroke();
  }
}

// 数値の箱の大きさ
function labelSize(c, name, value, k, cmp) {
  const about = value.startsWith('約'), num = about ? value.slice(1) : value;
  c.font = 'bold ' + 110 * k + 'px ' + FONT; const nw = c.measureText(num).width;
  c.font = 'bold ' + 56 * k + 'px ' + FONT; const aw = about ? c.measureText('約').width + 8 * k : 0;
  c.font = 'bold ' + 44 * k + 'px ' + FONT;
  let w = Math.max(c.measureText(name).width, nw + aw) + 64 * k, h = 200 * k;
  if (cmp) { c.font = 'bold ' + 30 * k + 'px ' + FONT; w = Math.max(w, 360 * k, c.measureText(cmp.text).width + 40 * k); h += 104 * k; }
  return { w, h, nw, aw, about, num };
}
// 角度の名前と数値の箱。at は箱の中心（at.k は大きさ）。返り値は箱の範囲
function drawLabel(c, name, value, at, color, cmp) {
  const k = at.k || 1, { w, h, nw, aw, about, num } = labelSize(c, name, value, k, cmp);
  const x = Math.max(12, Math.min(OUT.W - w - 12, at.x - w / 2)), y = Math.max(12, Math.min(OUT.VH - h - 12, at.y - h / 2));
  c.fillStyle = 'rgba(12,18,34,.9)'; c.strokeStyle = color; c.lineWidth = 4;
  c.beginPath(); c.roundRect(x, y, w, h, 22 * k); c.fill(); c.stroke();
  write(c, name, x + w / 2, y + 45 * k, 44 * k, '#fff', 'center');
  const left = x + w / 2 - (nw + aw) / 2;
  if (about) write(c, '約', left, y + 142 * k, 56 * k, color);
  write(c, num, left + aw, y + 132 * k, 110 * k, color);
  if (cmp) {
    // 横バー：緑の帯が参考の範囲、▼が選手の値
    const min = Math.min(cmp.lo - 30, cmp.v - 5), max = Math.max(cmp.hi + 30, cmp.v + 5);
    const bx = x + 24 * k, bw = w - 48 * k, by = y + 222 * k, px = v => bx + (v - min) / (max - min) * bw;
    c.fillStyle = '#3a4869'; c.fillRect(bx, by, bw, 14 * k);
    c.fillStyle = COL.green; c.fillRect(px(cmp.lo), by, Math.max(6, px(cmp.hi) - px(cmp.lo)), 14 * k);
    const m = px(cmp.v);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(m, by + 2 * k); c.lineTo(m - 13 * k, by - 20 * k); c.lineTo(m + 13 * k, by - 20 * k); c.closePath(); c.fill();
    write(c, cmp.text, x + w / 2, y + 268 * k, 30 * k, LEVEL_COLOR[cmp.level], 'center');
  }
  return { x, y, w, h };
}
// scene = {view, angles:[{id,name,color,value,pts}], labels:{id:{x,y}}}
function drawStill(c, img, videoW, scene, boxes) {
  drawView(c, img, videoW, scene.view);
  c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, 0, OUT.W, OUT.VH);
  c.save(); c.beginPath(); c.rect(0, 0, OUT.W, OUT.VH); c.clip();
  for (const a of scene.angles) drawAngle(c, a.pts.map(p => toScreen(scene.view, p)), a.color);
  for (const a of scene.angles) {
    const at = scene.labels[a.id], o = toScreen(scene.view, a.pts[1]), s = labelSize(c, a.name, a.value, at.k || 1, a.cmp);
    const l = Math.max(12, Math.min(OUT.W - s.w - 12, at.x - s.w / 2)), t = Math.max(12, Math.min(OUT.VH - s.h - 12, at.y - s.h / 2));
    const px = Math.max(l, Math.min(l + s.w, o.x)), py = Math.max(t, Math.min(t + s.h, o.y)), d = Math.hypot(px - o.x, py - o.y);
    if (d > 105) {
      const sx = o.x + (px - o.x) / d * 82, sy = o.y + (py - o.y) / d * 82;
      for (const [color, width] of [['#000', 9], [a.color, 5]]) { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(sx, sy); c.lineTo(px, py); c.stroke(); }
    }
  }
  for (const a of scene.angles) {
    const box = drawLabel(c, a.name, a.value, scene.labels[a.id], a.color, a.cmp);
    if (boxes) boxes[a.id] = box;
  }
  c.restore();
}

// 下の説明帯
function drawBand(c, title, desc, time, timeLabel, extra) {
  const y = OUT.VH;
  c.fillStyle = COL.navy; c.fillRect(0, y, OUT.W, OUT.H - y);
  c.fillStyle = COL.cyan; c.fillRect(0, y, OUT.W, 6);
  write(c, title, 48, y + 66, 58, '#fff');
  // 飛距離と測った区間は、題の右に小さく出す（右上の時間と重ならない位置）
  if (extra) write(c, extra, 420, y + 68, 34, COL.green);
  write(c, desc, 48, y + 134, 36, '#c3d0e8', 'left', false);
  if (time) {
    write(c, timeLabel, OUT.W - 48, y + 46, 28, '#9fb0c8', 'right', false);
    write(c, time, OUT.W - 48, y + 118, 80, '#fff', 'right');
  }
}

// まとめ。items = [{title, thumb(canvas 1920x900), angles:[{name,value,color}]}]
function drawSummary(c, items, extra) {
  c.fillStyle = COL.navy; c.fillRect(0, 0, OUT.W, OUT.H);
  write(c, 'スタート分析のまとめ', OUT.W / 2, 90, 68, '#fff', 'center');
  const n = items.length, gap = 36, tw = Math.min(600, (OUT.W - gap * (n + 1)) / n), th = tw * OUT.VH / OUT.W;
  const left = (OUT.W - (tw * n + gap * (n - 1))) / 2;
  items.forEach((it, i) => {
    const x = left + i * (tw + gap);
    c.drawImage(it.thumb, x, 180, tw, th);
    c.strokeStyle = '#2f4368'; c.lineWidth = 3; c.strokeRect(x, 180, tw, th);
    let y = 180 + th + 56;
    write(c, it.title, x + tw / 2, y, n > 3 ? 32 : 42, '#fff', 'center');
    y += 22;
    for (const a of it.angles) {
      y += 92;
      write(c, a.name, x + 6, y, n > 3 ? 24 : 34, '#c3d0e8', 'left', false);
      write(c, a.value, x + tw - 6, y, n > 3 ? 46 : 68, a.color, 'right');
    }
  });
  if (extra) write(c, extra, OUT.W / 2, OUT.H - 130, 46, COL.green, 'center');
  write(c, '『約』の角度は映像から測った目安です。斜めからの撮影のため、実際の角度とは差が出ます。', OUT.W / 2, OUT.H - 52, 28, '#9fb0c8', 'center', false);
}
