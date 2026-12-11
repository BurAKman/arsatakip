// KATLAMA TARAMA (11 Ara 2026): "1 koy en az 3 al" adaylari. Midas TL pariteli coinler (Binance) + Gate kiyas (RITUAL EVAA ZETA).
// Her coin, gunluk mumlar (son 400g):
//  taban oran: gecmiste herhangi bir gunden sonraki 14 / 30 gunde tepe >= kapanis x2 ve x3 olma orani (coinin "katlama huyu")
//  model: son 30g gunluk oynaklikla surukleme-sifir dokunma olasiligi (30 gunde x2, x3)
//  durum: 1y tepeden dusus (yer var mi), 30g dipten uzaklik, 7g hacim / 30g hacim (para giriyor mu), 7g degisim, 7g taker alici
//  puan: model x2(30g) + taban x2(30g) ortalamasi; hacim girisi ve alici varsa bonus, hacim yoksa ceza.
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const bk = ms => new Promise(r => setTimeout(r, ms));
const Phi = x => { const t = 1/(1 + 0.2316419*Math.abs(x)), d = 0.3989423*Math.exp(-x*x/2); const p = d*t*(0.3193815 + t*(-0.3565638 + t*(1.781478 + t*(-1.821256 + t*1.330274)))); return x > 0 ? 1 - p : p; };
const STABLE = /^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|XAUT|RWUSD|AEUR|EURI)$/;
function analiz(c, D, kur){ // D: [{o,h,l,c,q,tb}] gunluk, eski->yeni
  const n = D.length; if(n < 60) return null;
  const S = D[n - 1].c;
  const taban = (gun, kat) => { let ok = 0, tot = 0; for(let i = 0; i + gun < n; i++){ tot++; let hi = 0; for(let j = i + 1; j <= i + gun; j++) hi = Math.max(hi, D[j].h); if(hi >= D[i].c*kat) ok++; } return tot ? ok/tot : 0; };
  const lr = []; for(let i = Math.max(1, n - 30); i < n; i++) lr.push(Math.log(D[i].c/D[i - 1].c));
  const m = lr.reduce((a, b) => a + b, 0)/lr.length, sg = Math.sqrt(lr.reduce((a, b) => a + (b - m)**2, 0)/(lr.length - 1));
  const mdl = (gun, kat) => Math.min(1, 2*(1 - Phi(Math.log(kat)/(sg*Math.sqrt(gun)))));
  const y = D.slice(-365), hi1 = Math.max(...y.map(d => d.h)), lo30 = Math.min(...D.slice(-30).map(d => d.l));
  const q7 = D.slice(-7).reduce((a, d) => a + d.q, 0)/7, q30 = D.slice(-30).reduce((a, d) => a + d.q, 0)/30;
  const tb7 = D.slice(-7).reduce((a, d) => a + (d.tb ?? NaN), 0)/D.slice(-7).reduce((a, d) => a + d.q, 0);
  const ch7 = S/D[n - 8].c - 1, ch1 = S/D[n - 2].c - 1;
  const r = { c, tl: S*kur, sg, b2_14: taban(14, 2), b2_30: taban(30, 2), b3_30: taban(30, 3), m2_30: mdl(30, 2), m3_30: mdl(30, 3),
    tepe: S/hi1 - 1, dip30: S/lo30 - 1, hx: q7/q30, ch7, ch1, tb7, q24: D[n - 1].q, q7 };
  let p = (r.m2_30 + r.b2_30)/2;
  if(r.hx >= 1.5) p *= 1.2; else if(r.hx < 0.8) p *= 0.7;
  if(!isNaN(r.tb7)){ if(r.tb7 >= 0.52) p *= 1.1; else if(r.tb7 < 0.48) p *= 0.85; }
  if(r.tepe > -0.3) p *= 0.8; // tepeye yakin, yer az
  if(r.q7 < 2e6) p *= 0.6;    // likidite zayif
  r.puan = p; return r;
}
(async () => {
  const T = await J(`${B}/ticker/24hr`); const kur = +T.find(x => x.symbol === "USDTTRY").lastPrice;
  const TRY = [...new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)))].filter(b => !STABLE.test(b) && b !== "USDT");
  const R = [];
  for(const b of TRY){
    const K = await J(`${B}/klines?symbol=${b}USDT&interval=1d&limit=400`); await bk(40);
    if(!Array.isArray(K)) continue;
    const D = K.map(k => ({ o: +k[1], h: +k[2], l: +k[3], c: +k[4], q: +k[7], tb: +k[10] }));
    const r = analiz(b, D, kur); if(r) R.push(r);
  }
  for(const g of ["RITUAL", "EVAA", "ZETA"]){
    const K = await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${g}_USDT&interval=1d&limit=400`); if(!Array.isArray(K)) continue;
    const D = K.map(k => ({ c: +k[2], h: +k[3], l: +k[4], o: +k[5], q: +k[1], tb: undefined }));
    const r = analiz(g + "(G)", D, kur); if(r) R.push(r);
  }
  const f = x => x >= 100 ? x.toFixed(0) : x >= 1 ? x.toFixed(3) : x.toPrecision(4), pc = x => (x*100).toFixed(0) + "%";
  const sat = r => `${r.c.padEnd(10)} ${f(r.tl).padStart(8)} TL · PUAN ${(r.puan*100).toFixed(0).padStart(3)} · 30g'de x2 model ${pc(r.m2_30)} gecmis ${pc(r.b2_30)} · x3 model ${pc(r.m3_30)} gecmis ${pc(r.b3_30)} · 14g x2 gecmis ${pc(r.b2_14)} · gunluk oyn %${(r.sg*100).toFixed(1)} · 1y tepeden ${pc(r.tepe)} · 30g dipten +${pc(r.dip30)} · 7g hacim ${r.hx.toFixed(1)}x · 7g ${pc(r.ch7)} · 24s ${pc(r.ch1)} · alici7g ${isNaN(r.tb7) ? "-" : pc(r.tb7)} · hacim7g ${(r.q7/1e6).toFixed(1)}M$`;
  console.log(`KATLAMA · ${R.length} coin · kur ${kur}`);
  R.sort((a, b) => b.puan - a.puan);
  console.log("--- ILK 25 ---"); R.slice(0, 25).forEach(r => console.log(sat(r)));
  console.log("--- KIYAS ---"); for(const k of ["CKB", "EDEN", "KAT", "RITUAL(G)", "ZETA(G)", "EVAA(G)"]){ const r = R.find(x => x.c === k); if(r) console.log(`#${R.indexOf(r) + 1} ` + sat(r)); }
})();
