// TREN GIRISI (9 Ara 2026): momentum/tren tipi giris. Dip girisinden (6/6) ayri kural.
// Sart: Midas'ta TL paritesi var · 24s dibinden >= +%8 · 1s hacim >= 2,5x (onceki 20 saat ort.) · alici 15dk >= %52 ve 60dk >= %50
//       · TL defter alis-%3 / satis+%3 >= 1,0 · son 1s > -%2 (dusmuyor) · HARIC/kilit listesinde degil · 24s hacim >= 2M$
// Plan: 250-500 TL, stop -%5, 1/3 +%10'da sat, kalani iz-stop (-%8).
const AV = require("../bot/av-cekirdek.js");
const B = "https://data-api.binance.vision/api/v3";
const KILIT = new Set((process.env.KILIT || "CHIP,EIGEN,APT,STRN,WLFI").split(","));
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const k = x => x >= 1e6 ? (x/1e6).toFixed(1) + "M" : Math.round(x/1e3) + "k";
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("HATA trengir ticker yok"); return; }
  const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const on = T.filter(x => /USDT$/.test(x.symbol)).map(x => ({ b: x.symbol.slice(0, -4), P: +x.lastPrice, L: +x.lowPrice, qv: +x.quoteVolume }))
    .filter(x => TRY.has(x.b) && AV.midasVar(x.b) && !AV.HARIC.test(x.b) && !KILIT.has(x.b) && x.L > 0 && x.P/x.L - 1 >= 0.08 && x.qv >= 2e6);
  const say = { aday: on.length, tetik: 0 };
  for(const c of on){
    const [M, H, O] = await Promise.all([J(`${B}/klines?symbol=${c.b}USDT&interval=1m&limit=60`), J(`${B}/klines?symbol=${c.b}USDT&interval=1h&limit=25`), J(`${B}/depth?symbol=${c.b}TRY&limit=500`)]);
    if(!M || !H) continue;
    const al = m => { const s = M.slice(-m), q = s.reduce((a, x) => a + +x[7], 0); return q ? s.reduce((a, x) => a + +x[10], 0)/q*100 : 0; };
    const v1 = +H.at(-1)[7], vo = H.slice(-21, -1).reduce((a, x) => a + +x[7], 0)/20, hz = vo ? v1/vo : 0;
    const c1 = (c.P/+H.at(-1)[1] - 1)*100, c4 = (c.P/+H.at(-4)[1] - 1)*100, dip = (c.P/c.L - 1)*100;
    let oran = 0, tl = 0, tp = 0;
    if(O && O.bids?.length){ tp = +O.bids[0][0]; const b3 = O.bids.filter(([x]) => +x >= tp*0.97).reduce((a, [x, y]) => a + x*y, 0), a3 = O.asks.filter(([x]) => +x <= tp*1.03).reduce((a, [x, y]) => a + x*y, 0); oran = a3 ? b3/a3 : 0; tl = b3; }
    const a15 = al(15), a60 = al(60);
    const ok = hz >= 2.5 && a15 >= 52 && a60 >= 50 && oran >= 1.0 && c1 > -2;
    if(ok){ say.tetik++;
      const g = tp || c.P, st = g*0.95, h1 = g*1.10;
      console.log(`TREN GIRIS ${c.b} ${g} TL · dipten +%${dip.toFixed(0)} · 1s ${c1.toFixed(1)}% 4s ${c4.toFixed(1)}% · hacim ${hz.toFixed(1)}x · alici 15dk %${a15.toFixed(0)} 60dk %${a60.toFixed(0)} · defter ${oran.toFixed(1)}:1 (alis ${k(tl)}) · PLAN 250-500 TL, stop ${st.toPrecision(4)}, 1/3 sat ${h1.toPrecision(4)}, kalan iz-stop -%8`); }
  }
  console.log(`TRENGIR OZET aday ${say.aday} tetik ${say.tetik}`);
})();
