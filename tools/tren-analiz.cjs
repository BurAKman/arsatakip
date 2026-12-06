// TREN ANALIZ (5 Ara 2026): CKB/ALGO gibi trenleri bastan yakalamak icin hangi 15 dk sinyali ise yariyordu?
// Midas'ta olan (Binance TRY paritesi olan) butun coinler · USDT 15m mumlar (son ~10 gun).
// Her sinyal adayi icin: sinyal kapanisindan sonraki 24 saatte en yuksek (tepe) ve tepe gelmeden once en derin dip.
// Sinyal kurallari (birkac varyant): hacim Nx (son 20 mum ortalamasi), mum +%a, taker alici %b, 10 gunluk dibe uzaklik <= %d.
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length/2)] : NaN; }, p = x => (x >= 0 ? "+" : "") + x.toFixed(1) + "%";
const HARIC = /^(USDC|FDUSD|TUSD|EUR|USDT|BUSD|DAI|PAXG|MOVR|PROM|GNS|MITO|MMT|BTTC|MUBARAK|ERA)$/;
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const U = T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && !HARIC.test(x.symbol.slice(0, -4)) && +x.quoteVolume >= 1e6).map(x => x.symbol.slice(0, -4));
  console.log(`evren: ${U.length} coin (Midas'ta TL paritesi var, gunluk hacim >= 1M$)`);
  const V = { A: { n: 3, a: 1.5, b: 55, d: 12 }, B: { n: 4, a: 2, b: 60, d: 10 }, C: { n: 5, a: 2, b: 60, d: 15 }, D: { n: 3, a: 1, b: 65, d: 8 }, E: { n: 6, a: 3, b: 60, d: 20 } };
  const S = Object.fromEntries(Object.keys(V).map(k => [k, []])), TREN = [];
  for(let i = 0; i < U.length; i += 10){
    await Promise.all(U.slice(i, i + 10).map(async c => {
      const K = (await J(`${B}/klines?symbol=${c}USDT&interval=15m&limit=1000`)) || []; if(K.length < 200) return;
      const lo = K.map(k => +k[3]), hi = K.map(k => +k[2]);
      // buyuk trenler: herhangi bir dipten sonraki 3 gunde (288 mum) +%25 ve uzeri
      let best = null; for(let j = 0; j < K.length - 4; j++){ const end = Math.min(K.length, j + 288); let m = 0, mi = j; for(let q = j; q < end; q++) if(hi[q] > m){ m = hi[q]; mi = q; } const g = (m/lo[j] - 1)*100; if(g >= 25 && (!best || g > best.g)) best = { g, j, mi }; }
      if(best){ // ilk sinyal ne zaman cikti
        let ilk = null; for(let q = Math.max(20, best.j); q <= best.mi; q++){ const k = K[q], o = +k[1], cl = +k[4], v = +k[7], ort = K.slice(q - 20, q).reduce((s, x) => s + +x[7], 0)/20, tb = +k[10]/v*100, dp = (cl/Math.min(...lo.slice(Math.max(0, q - 960), q + 1)) - 1)*100; if(v >= 3*ort && (cl/o - 1)*100 >= 1.5 && tb >= 55){ ilk = { t: new Date(+k[0] + 3*3600e3).toISOString().slice(5, 16).replace("T", " "), x: v/ort, tb, dp, kalan: (hi[best.mi]/cl - 1)*100, tdk: (best.mi - q)*15 }; break; } }
        TREN.push({ c, g: best.g, dipT: new Date(+K[best.j][0] + 3*3600e3).toISOString().slice(5, 16).replace("T", " "), tepeT: new Date(+K[best.mi][0] + 3*3600e3).toISOString().slice(5, 16).replace("T", " "), ilk });
      }
      for(let q = 20; q < K.length - 1; q++){
        const k = K[q], o = +k[1], cl = +k[4], v = +k[7]; if(cl <= o) continue;
        const ort = K.slice(q - 20, q).reduce((s, x) => s + +x[7], 0)/20; if(!ort) continue; const x = v/ort, a = (cl/o - 1)*100, tb = +k[10]/v*100, dp = (cl/Math.min(...lo.slice(Math.max(0, q - 960), q + 1)) - 1)*100;
        for(const [key, r] of Object.entries(V)){
          if(x < r.n || a < r.a || tb < r.b || dp > r.d) continue;
          const son = K.slice(q + 1, q + 97); if(son.length < 20) continue; let m = cl, mi = q; son.forEach((y, z) => { if(+y[2] > m){ m = +y[2]; mi = z; } });
          const dip = Math.min(cl, ...son.slice(0, mi + 1).map(y => +y[3]));
          S[key].push({ c, t: +k[0], tepe: (m/cl - 1)*100, dip: (dip/cl - 1)*100 });
        }
      }
    }));
  }
  console.log(`\n=== SON 10 GUNDE +%25 VE USTU TRENLER (3 gun icinde dipten tepeye): ${TREN.length} coin`);
  TREN.sort((a, b) => b.g - a.g).slice(0, 25).forEach(t => console.log(`  ${t.c.padEnd(8)} dipten ${p(t.g)} (dip ${t.dipT} -> tepe ${t.tepeT}) · ilk sinyal(3x,+%1.5,al%55): ${t.ilk ? `${t.ilk.t} hacim ${t.ilk.x.toFixed(1)}x al%${t.ilk.tb.toFixed(0)} dipten ${p(t.ilk.dp)} · sonra kalan ${p(t.ilk.kalan)} (${Math.round(t.ilk.tdk/60)} saat)` : "yok"}`));
  console.log(`\n=== SINYAL VARYANTLARI (sinyalden sonraki 24 saat, ayni coinde 4 saat icindeki tekrarlar tek sayildi)`);
  for(const [key, r] of Object.entries(V)){
    const L = []; const son = {}; S[key].sort((a, b) => a.t - b.t).forEach(s => { if(son[s.c] && s.t - son[s.c] < 4*3600e3) return; son[s.c] = s.t; L.push(s); });
    if(!L.length){ console.log(`  ${key} (hacim ${r.n}x, mum +%${r.a}, alici %${r.b}, dipten <=%${r.d}): 0 sinyal`); continue; }
    const tp = L.map(s => s.tepe), dd = L.map(s => s.dip);
    const ok = th => (L.filter(s => s.tepe >= th).length/L.length*100).toFixed(0);
    const stop = (sl, th) => (L.filter(s => s.tepe >= th && s.dip > -sl).length/L.length*100).toFixed(0);
    console.log(`  ${key} (hacim ${r.n}x, mum +%${r.a}, alici %${r.b}, dipten <=%${r.d}): ${L.length} sinyal · tepe medyan ${p(med(tp))} · tepe oncesi dip medyan ${p(med(dd))} · +%5 gorme %${ok(5)} · +%10 %${ok(10)} · +%20 %${ok(20)} · -%3 stopa degmeden +%7 %${stop(3, 7)} · -%5 stopa degmeden +%10 %${stop(5, 10)}`);
  }
})();
