// HAFTASONU (12 Ara 2026): coinlerin gun bazli (Pzt..Paz) ortalama getirisi, yesil gun orani, ortalama gun ici aralik.
// Binance gunluk (C="STRK,CKB") ve Gate gunluk (G="RAIN,RITUAL"). Son 365 gun (ya da listelenmeden beri).
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const GUN = ["Paz", "Pzt", "Sal", "Car", "Per", "Cum", "Cmt"];
function analiz(ad, D){
  const s = Array.from({ length: 7 }, () => ({ n: 0, r: 0, g: 0, a: 0, rs: [] }));
  for(const d of D){ const k = new Date(d.t).getUTCDay(); const r = d.c/d.o - 1; s[k].n++; s[k].r += r; s[k].rs.push(r); if(r > 0) s[k].g++; s[k].a += d.h/d.l - 1; }
  const son = D.slice(-8).map(d => `${GUN[new Date(d.t).getUTCDay()]} ${((d.c/d.o - 1)*100).toFixed(1)}%`).join(" | ");
  console.log(`=== ${ad} · ${D.length} gun`);
  for(const k of [1, 2, 3, 4, 5, 6, 0]){ const x = s[k]; if(!x.n) continue; const med = x.rs.sort((a, b) => a - b)[Math.floor(x.rs.length/2)];
    console.log(`  ${GUN[k]} · ort %${(x.r/x.n*100).toFixed(2)} · medyan %${(med*100).toFixed(2)} · yesil %${(x.g/x.n*100).toFixed(0)} · gun ici aralik %${(x.a/x.n*100).toFixed(1)} · n=${x.n}`); }
  console.log("  son 8 gun: " + son);
}
(async () => {
  const [cb, cg] = (process.env.C || "").split("|"); process.env.C = cb || ""; process.env.G = cg || process.env.G || "";
  for(const c of (process.env.C || "").split(",").filter(Boolean)){ const K = await J(`${B}/klines?symbol=${c}USDT&interval=1d&limit=365`); if(Array.isArray(K)) analiz(c, K.map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4] }))); }
  for(const g of (process.env.G || "").split(",").filter(Boolean)){ const K = await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${g}_USDT&interval=1d&limit=365`); if(Array.isArray(K)) analiz(g + "(G)", K.map(k => ({ t: +k[0]*1000, o: +k[5], h: +k[3], l: +k[4], c: +k[2] }))); }
})();
