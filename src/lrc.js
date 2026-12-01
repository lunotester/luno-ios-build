// LRC: CRLF, több időbélyeg egy sorban, [mm:ss], [mm:ss.xx], [mm:ss:xx]; időbélyeg nélküli szöveg = nem szinkronizált
// Szószintű (enhanced) LRC: [mm:ss.xx]<mm:ss.xx>szó <mm:ss.xx>szó<mm:ss.xx>  (a szó UTÁNI külön időbélyeg = a szó vége) → sor.w = [{ t, e?, x }]
const lrcSec = (m, s) => +m * 60 + parseFloat(s.replace(':', '.'));
const lrcWords = (body) => {
  const p = body.split(/<(\d+):(\d+(?:[.:]\d+)?)>/);
  if (p.length < 4) return null;
  const w = [];
  if (p[0].trim()) w.push({ t: lrcSec(p[1], p[2]), x: p[0].replace(/\s+/g, ' ') });
  for (let i = 1; i < p.length; i += 3) {
    const t = lrcSec(p[i], p[i + 1]), x = (p[i + 2] || '').replace(/\s+/g, ' '), q = w[w.length - 1];
    if (!x.trim()) { if (q) { q.e = t; q.x += x; } continue; }
    w.push({ t: Math.max(t, q ? q.t : 0), x });
  }
  if (!w.length) return null;
  w[0].x = w[0].x.trimStart(); w[w.length - 1].x = w[w.length - 1].x.trimEnd();
  return w;
};
export const parseLrc = (s = '') => {
  const out = [], plain = [];
  for (const line of s.split(/\r?\n/)) {
    const tags = [...line.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    const body = line.replace(/\[[^\]]*\]/g, ''), w = lrcWords(body);
    const x = w ? w.map((q) => q.x).join('').trim() : body.trim();
    if (!tags.length && !w) { if (x && !/^\[?\w+:/.test(line)) plain.push({ t: null, x }); continue; }
    if (x) for (const m of (tags.length ? tags.map((g) => lrcSec(g[1], g[2])) : [w[0].t])) out.push({ t: m, x, ...(w && tags.length <= 1 && { w: w.map((q) => ({ ...q })) }) });
  }
  return out.length ? out.sort((a, b) => a.t - b.t) : plain;
};
