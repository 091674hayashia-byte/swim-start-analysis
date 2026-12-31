// H.264 の映像データを、ふつうの mp4（目次が先頭＝faststart）にまとめる
function buildMp4(samples, avcC, width, height, fps) {
  const enc = s => [...s].map(c => c.charCodeAt(0));
  const u32 = (...v) => { const a = new Uint8Array(v.length * 4), d = new DataView(a.buffer); v.forEach((x, i) => d.setUint32(i * 4, x >>> 0)); return a; };
  const u16 = (...v) => { const a = new Uint8Array(v.length * 2), d = new DataView(a.buffer); v.forEach((x, i) => d.setUint16(i * 2, x)); return a; };
  const join = parts => { const n = parts.reduce((s, p) => s + p.length, 0), a = new Uint8Array(n); let o = 0; for (const p of parts) { a.set(p, o); o += p.length; } return a; };
  const box = (type, ...parts) => { const body = join(parts); return join([u32(body.length + 8), new Uint8Array(enc(type)), body]); };
  const zeros = n => new Uint8Array(n);
  const str = s => new Uint8Array(enc(s));
  const scale = 90000, delta = Math.round(scale / fps), n = samples.length, dur = n * delta;
  const matrix = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
  const offsets = samples.map((s, i) => Math.round(s.time * scale / 1e6) - i * delta);
  const keys = samples.map((s, i) => s.key ? i + 1 : 0).filter(Boolean);
  const ftyp = box('ftyp', str('isom'), u32(0x200), str('isomiso2avc1mp41'));
  const moov = dataStart => {
    const avc1 = box('avc1', zeros(6), u16(1), zeros(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), zeros(32), u16(24, 0xffff), box('avcC', avcC));
    const stbl = [
      box('stsd', u32(0, 1), avc1),
      box('stts', u32(0, 1, n, delta)),
      box('stss', u32(0, keys.length, ...keys)),
      box('stsc', u32(0, 1, 1, n, 1)),
      box('stsz', u32(0, 0, n, ...samples.map(s => s.data.length))),
      box('stco', u32(0, 1, dataStart))
    ];
    if (offsets.some(Boolean)) stbl.push(box('ctts', u32(0x01000000, n, ...offsets.flatMap(o => [1, o]))));
    return box('moov',
      box('mvhd', u32(0, 0, 0, scale, dur, 0x10000), u16(0x100), zeros(10), matrix, zeros(24), u32(2)),
      box('trak',
        box('tkhd', u32(3, 0, 0, 1, 0, dur, 0, 0), u16(0, 0, 0, 0), matrix, u32(width * 65536, height * 65536)),
        box('mdia',
          box('mdhd', u32(0, 0, 0, scale, dur), u16(0x55c4, 0)),
          box('hdlr', u32(0, 0), str('vide'), zeros(12), str('video\0')),
          box('minf',
            box('vmhd', u32(1), zeros(8)),
            box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
            box('stbl', ...stbl)))));
  };
  const head = moov(ftyp.length + moov(0).length + 8);
  const size = samples.reduce((s, x) => s + x.data.length, 0);
  return new Blob([ftyp, head, u32(size + 8), str('mdat'), ...samples.map(s => s.data)], { type: 'video/mp4' });
}
