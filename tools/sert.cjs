// SERT TAHTA NOBETI (22 Ara 2026, SKYAI 2,17 -> 5,44 kacinca yazildi): Midas'taki BUTUN coinlerde hikaye taramasinin eledigi iki hareket.
// DIP-DONUS: 24s tepeden en az %20 cakilmis, dipten %3-10 donmus, daha yuksek dip yapmis. KALKIS: hacim patlamasiyla son 2 saatin tepesini yeni kirmis (%3-8).
// C bos: canli tarama. C=SKYAI: ayni kural son ~25 saate oynatilir (nerede oterdi, sonra ne oldu). Sadece ADAY yazar, emir vermez.
const AV = require("../bot/av-cekirdek.js"), H = require("../hikaye-cekirdek.js"), sum = (a, f) => a.reduce((q, x) => q + f(x), 0), y = v => (v*100).toFixed(0);
const tl = v => v >= 100 ? v.toFixed(1) : v >= 1 ? v.toFixed(3) : v.toPrecision(4), sa = t => new Date(t + 3*36e5).toISOString().slice(11, 16);
function sinyal(K, i){ if(i < 60) return null; const S = K.slice(Math.max(0, i - 287), i + 1), n = S.length, f = S[n - 1].c, hi = Math.max(...S.map(k => k.h)), lo = Math.min(...S.map(k => k.l)), d2 = Math.min(...S.slice(-24).map(k => k.l)), s3 = Math.min(...S.slice(-3).map(k => k.l));
  const ort = sum(S.slice(0, -6), k => k.v)/(n - 6), h30 = sum(S.slice(-6), k => k.v)/6/ort, o4 = sum(S.slice(-51, -3), k => k.v)/48, h15 = o4 ? sum(S.slice(-3), k => k.v)/3/o4 : 0, t2 = Math.max(...S.slice(-27, -3).map(k => k.h)), d1 = Math.min(...S.slice(-12).map(k => k.l));
  if(d2/hi <= 0.8 && f >= d2*1.03 && f <= d2*1.10 && s3 >= d2*1.01 && h30 >= 1) return { tur:"DIP-DONUS", f, stop:d2*0.985, dus:f/hi - 1, hx:h30 };
  if(h15 >= 4 && f > t2 && f/d1 >= 1.03 && f/d1 <= 1.08 && f/lo <= 1.15) return { tur:"KALKIS", f, stop:Math.min(...S.slice(-6).map(k => k.l))*0.985, dus:f/hi - 1, hx:h15 }; return null; }
(async () => { const [BT, GT] = await Promise.all([H.J(`${H.B}/ticker/24hr`), H.J(`${H.G}/tickers`)]), bm = {}, gm = {}; for(const x of BT) bm[x.symbol] = x; for(const x of GT || []) gm[x.currency_pair] = x;
  const kur = +bm.USDTTRY.lastPrice, sec = (process.env.C || "").toUpperCase().split(/[ ,]+/).filter(Boolean), L = [...AV.MIDAS].filter(b => !H.HARIC.test(b) && (!sec.length || sec.includes(b))), R = []; let ok = 0;
  for(let i = 0; i < L.length; i += 12) await Promise.all(L.slice(i, i + 12).map(async b => { const x = bm[b + "USDT"], g = gm[b + "_USDT"], bn = !!(x && +x.quoteVolume > 0 && Date.now() - x.closeTime < 36e5); if(!bn && !g) return; const qv = bn ? +x.quoteVolume : +g.quote_volume; if(qv < 5e5 && !sec.length) return;
    const K = await H.mumlar(b, bn); if(!K || K.length < 100) return; ok++;
    if(sec.length){ let son = -99; for(let j = 60; j < K.length; j++){ const s = sinyal(K, j); if(!s || j - son < 12) continue; son = j; let e = "acik", m = 0; for(const k of K.slice(j + 1)){ if(k.l <= s.stop){ e = "STOP " + sa(k.t); break; } m = Math.max(m, k.h/s.f - 1); } console.log(`SERTGECMIS ${b} ${sa(K[j].t + 3e5)} ${s.tur} ${tl(s.f*kur)} TL stop ${tl(s.stop*kur)} (-%${((1 - s.stop/s.f)*100).toFixed(1)}) · stop gelmeden en cok +%${(m*100).toFixed(1)} · ${e}`); } return; }
    const s = sinyal(K, K.length - 1); if(s) R.push({ b, bn, qv, a:await H.alici15(b, bn, K), ...s }); }));
  if(!sec.length) console.log(`SERT ${sa(Date.now())} · okunan ${ok} coin · aday ${R.length}`);
  for(const r of R.sort((a, c) => c.a - a.a)) console.log(`SERT ADAY ${r.b}${r.bn ? "" : "(Gate)"} ${r.tur} · ${tl(r.f*kur)} TL · 24s tepeden %${y(r.dus)} · hacim ${r.hx.toFixed(1)}x · alici15 %${y(r.a)} · stop ${tl(r.stop*kur)} (-%${((1 - r.stop/r.f)*100).toFixed(1)}) · 24s ${(r.qv/1e6).toFixed(1)}M$`);
})().catch(e => console.log("SERT HATA", e.message));
