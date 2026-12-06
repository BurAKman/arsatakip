// KARSILASTIR (6 Ara 2026): elimizdekiler vs adaylar, ayni olcutlerle yan yana. C="AERO ONDO TIA EVAA RENDER APT"
// Binance USDT: 1m mumlardan 5/15/60 dk taker alici %, 1s hacim / onceki 20 saat ortalamasi, 1s ve 4s degisim, 24s dibinden uzaklik,
// TL defteri (TRY paritesi varsa) +%1..+%10 satis toplami vs -%3 alis toplami, ilk buyuk satis duvari.
const L = (process.env.C || "AERO ONDO TIA RENDER APT").toUpperCase().split(/[ ,]+/).filter(Boolean), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const p = x => (x >= 0 ? "+" : "") + x.toFixed(1) + "%", k = x => x >= 1e6 ? (x/1e6).toFixed(1) + "M" : Math.round(x/1e3) + "k";
(async () => {
  console.log(`KARSILASTIR · ${new Date(Date.now() + 3*3600e3).toISOString().slice(11, 16)} TR`);
  for(const c of L){
    const [M, H, T, O] = await Promise.all([J(`${B}/klines?symbol=${c}USDT&interval=1m&limit=60`), J(`${B}/klines?symbol=${c}USDT&interval=1h&limit=25`), J(`${B}/ticker/24hr?symbol=${c}USDT`), J(`${B}/depth?symbol=${c}TRY&limit=1000`)]);
    if(!M || !H || !T){ console.log(`${c}: veri yok`); continue; }
    const al = m => { const s = M.slice(-m), q = s.reduce((a, x) => a + +x[7], 0); return q ? s.reduce((a, x) => a + +x[10], 0)/q*100 : 0; };
    const P = +T.lastPrice, v1 = +H.at(-1)[7], vo = H.slice(-21, -1).reduce((a, x) => a + +x[7], 0)/20, c1 = (P/+H.at(-1)[1] - 1)*100, c4 = (P/+H.at(-4)[1] - 1)*100, dip = (P/+T.lowPrice - 1)*100;
    let def = "TL defteri yok";
    if(O && O.bids?.length){ const tp = +O.bids[0][0]; const bid3 = O.bids.filter(([x]) => +x >= tp*0.97).reduce((a, [x, y]) => a + x*y, 0), ask10 = O.asks.filter(([x]) => +x <= tp*1.10).reduce((a, [x, y]) => a + x*y, 0), ask3 = O.asks.filter(([x]) => +x <= tp*1.03).reduce((a, [x, y]) => a + x*y, 0);
      const big = O.asks.map(([x, y]) => [+x, +x*+y]).filter(([x]) => x <= tp*1.15).sort((a, b) => b[1] - a[1])[0];
      def = `TL defter: alis-%3 ${k(bid3)} · satis+%3 ${k(ask3)} · satis+%10 ${k(ask10)} · en buyuk satis duvari ${big ? big[0] + " (" + p((big[0]/tp - 1)*100) + ") " + k(big[1]) : "-"}`; }
    console.log(`${c.padEnd(7)} ${P} · alici 5dk %${al(5).toFixed(0)} 15dk %${al(15).toFixed(0)} 60dk %${al(60).toFixed(0)} · 1s hacim ${(v1/vo).toFixed(1)}x · 1s ${p(c1)} 4s ${p(c4)} · 24s dibinden ${p(dip)}\n        ${def}`);
  }
})();
