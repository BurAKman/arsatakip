// HACIMLI VE HAREKETLI: Midas'ta olan coinlerden tahtasi dolu (24s hacim) ve mumu genis olanlari siralar. C = en az milyon $ (varsayilan 2,5)
const AV = require("../bot/av-cekirdek.js"), H = require("../hikaye-cekirdek.js"), min = (+process.env.C || 2.5) * 1e6, tl = v => H.yuv(v);
(async () => { const [BT, GT] = await Promise.all([H.J(`${H.B}/ticker/24hr`), H.J(`${H.G}/tickers`)]), bm = {}, gm = {}; for(const x of BT) bm[x.symbol] = x; for(const x of GT || []) gm[x.currency_pair] = x;
  const kur = +bm.USDTTRY.lastPrice, L = [...AV.MIDAS].filter(b => !H.HARIC.test(b)), S = [];
  for(let i = 0; i < L.length; i += 12) await Promise.all(L.slice(i, i + 12).map(async b => { try {
    const x = bm[b + "USDT"], g = gm[b + "_USDT"], bn = !!(x && +x.quoteVolume > 0 && Date.now() - x.closeTime < 36e5); if(!bn && !g) return; const qv = bn ? +x.quoteVolume : +g.quote_volume; if(qv < min) return;
    const R = bn ? await H.J(`${H.B}/klines?symbol=${b}USDT&interval=15m&limit=97`) : await H.J(`${H.G}/candlesticks?currency_pair=${b}_USDT&interval=15m&limit=97`); if(!Array.isArray(R) || R.length < 60) return;
    const K = R.map(k => bn ? { h:+k[2], l:+k[3], c:+k[4], q:+k[7], a:+k[10] } : { h:+k[3], l:+k[4], c:+k[2], q:+k[1], a:null }), s = K.slice(-9), f = K[K.length - 1].c, ort = K.reduce((t, k) => t + k.q, 0) / K.length;
    const gen = s.slice(0, 8).reduce((t, k) => t + (k.h - k.l) / k.c, 0) / 8, tepe = Math.max(...s.map(k => k.h)), dip = Math.min(...s.map(k => k.l)), sq = s.reduce((t, k) => t + k.q, 0);
    S.push({ b, bn, qv, gen, f, tepe, dip, hx:s.slice(4, 8).reduce((t, k) => t + k.q, 0) / 4 / ort, al:bn ? s.reduce((t, k) => t + k.a, 0) / sq : null, h2:f / K[K.length - 9].c - 1 }); } catch(e){} }));
  S.sort((a, c) => c.gen - a.gen); console.log(`HACIMLI ${new Date(Date.now() + 108e5).toISOString().slice(11, 16)} aday ${S.length}`);
  for(const r of S.slice(0, 26)) console.log(`HACIMLI ${r.b}${r.bn ? "" : "(G)"} ${(r.qv / 1e6).toFixed(1)}M$ mum %${(r.gen * 100).toFixed(2)} f ${tl(r.f * kur)} 2s ${tl(r.dip * kur)}-${tl(r.tepe * kur)} degisim %${(r.h2 * 100).toFixed(1)} hx ${r.hx.toFixed(1)} alici ${r.al == null ? "?" : Math.round(r.al * 100)}`); })().catch(e => console.log("HACIMLI HATA", e.stack));
