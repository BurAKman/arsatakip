// YEDIGUN (10 Ara 2026): Midas TL paritesi olan, 24s hacmi >= 2M$ coinlerden son 7 gunde >= +%20 kazandiranlar.
// Cikti: 7g %, 24s %, 7g tepeden uzaklik, 24s hacim. Sonra destek.cjs ile alim yerleri kontrol edilir.
const AV = require("../bot/av-cekirdek.js");
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("HATA yedigun ticker yok"); return; }
  const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const on = T.filter(x => /USDT$/.test(x.symbol)).map(x => ({ b: x.symbol.slice(0, -4), P: +x.lastPrice, ch: +x.priceChangePercent, qv: +x.quoteVolume }))
    .filter(x => TRY.has(x.b) && AV.midasVar(x.b) && !AV.HARIC.test(x.b) && x.qv >= 2e6);
  const out = [];
  for(const c of on){
    const D = await J(`${B}/klines?symbol=${c.b}USDT&interval=1d&limit=8`); if(!D || D.length < 8) continue;
    const g7 = c.P/+D[0][4] - 1, hi7 = Math.max(...D.slice(1).map(x => +x[2]));
    if(g7 >= 0.20) out.push({ ...c, g7: g7*100, tep: (c.P/hi7 - 1)*100 });
  }
  out.sort((a, b) => b.g7 - a.g7);
  console.log(`YEDIGUN · ${on.length} coin tarandi · 7g >= +%20: ${out.length}`);
  for(const o of out) console.log(`YEDIGUN ${o.b.padEnd(8)} 7g +%${o.g7.toFixed(0).padStart(3)} · 24s ${o.ch >= 0 ? "+" : ""}${o.ch.toFixed(1)}% · 7g tepeden ${o.tep.toFixed(0)}% · hacim ${(o.qv/1e6).toFixed(0)}M$`);
  console.log(`YEDIGUN LISTE ${out.map(o => o.b).join(" ")}`);
})();
