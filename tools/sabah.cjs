const BN = "https://data-api.binance.vision", J = async u => { const r = await fetch(u); return r.ok ? r.json() : null; }, bk = ms => new Promise(z => setTimeout(z, ms));
const POZ = { ATM:39, REZ:.146, PIXEL:.156, PNUT:1.5, RARE:.59, FOGO:.079 };
const rsi = C => { let g = 0, l = 0; for(let k = 1; k <= 14; k++){ const d = C[k] - C[k - 1]; if(d > 0) g += d; else l -= d; } g /= 14; l /= 14; for(let k = 15; k < C.length; k++){ const d = C[k] - C[k - 1]; g = (g*13 + Math.max(d, 0))/14; l = (l*13 + Math.max(-d, 0))/14; } return l === 0 ? 100 : 100 - 100/(1 + g/l); };
(async () => {
  const T = await J(`${BN}/api/v3/ticker/24hr`), kur = +T.find(x => x.symbol === "USDTTRY").lastPrice;
  const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.replace(/TRY$/, "")));
  const U = T.filter(x => /USDT$/.test(x.symbol) && (+x.quoteVolume > 1.5e6 || ["ATM","PIXEL"].includes(x.symbol.slice(0,-4))) && !/^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD)/.test(x.symbol));
  console.log("USDTTRY", kur, "aday", U.length);
  const R = [];
  for(const x of U){ const s = x.symbol, b = s.replace(/USDT$/, ""); const K = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&limit=48`); await bk(40); if(!Array.isArray(K) || K.length < 30) continue;
    const c = K.map(k => +k[4]), q = K.map(k => +k[7]), tb = K.map(k => +k[10]), n = c.length, f = c[n - 1];
    const nor = q.slice(n - 25, n - 1).reduce((a, v) => a + v, 0)/24, hk = q[n - 1]/(nor || 1), hk2 = (q[n - 1] + q[n - 2])/(2*(nor || 1));
    const m1 = f/c[n - 2] - 1, m4 = f/c[n - 5] - 1, m24 = f/c[n - 25] - 1, top24 = Math.max(...K.slice(n - 24).map(k => +k[2])), dip24 = Math.min(...K.slice(n - 24).map(k => +k[3]));
    const al = (tb[n - 1] + tb[n - 2])/((q[n - 1] + q[n - 2]) || 1), r = rsi(c);
    R.push({ b, f, ftl:f*kur, hk, hk2, m1, m4, m24, top:f/top24 - 1, dip:f/dip24 - 1, al, r, qv:+x.quoteVolume, tr:TRY.has(b) }); }
  const p = v => (v >= 0 ? "+" : "") + (v*100).toFixed(1) + "%", tl = v => v < 1 ? v.toPrecision(4) : v.toFixed(v < 10 ? 3 : 2);
  const sat = (x, et) => `${(et || "").padEnd(6)} ${x.b.padEnd(8)} ${tl(x.ftl).padStart(9)}TL 1s:${p(x.m1)} 4s:${p(x.m4)} 24s:${p(x.m24)} hacimx${x.hk.toFixed(1)}/${x.hk2.toFixed(1)} alici%${Math.round(x.al*100)} rsi${Math.round(x.r)} tepe${p(x.top)} dip${p(x.dip)} hcm${(x.qv/1e6).toFixed(1)}M${x.tr ? " TRY" : ""}`;
  console.log("\n## ERKEN (hacim>=3x, 4s +2..+8%, alici>=50%)"); R.filter(x => x.hk2 >= 3 && x.m4 > .02 && x.m4 < .08 && x.al >= .5).sort((a, b) => b.hk2 - a.hk2).slice(0, 12).forEach(x => console.log(sat(x, "ERK")));
  console.log("\n## HACIM UYANAN (>=2.5x, 4s -2..+5%)"); R.filter(x => x.hk2 >= 2.5 && x.m4 > -.02 && x.m4 <= .05).sort((a, b) => b.hk2 - a.hk2).slice(0, 12).forEach(x => console.log(sat(x, "UYAN")));
  console.log("\n## UCMUS (24s>+20%)"); R.filter(x => x.m24 > .2).sort((a, b) => b.m24 - a.m24).slice(0, 10).forEach(x => console.log(sat(x, "UCMUS")));
  console.log("\n## SATIS BASKISI (hacim>=2.5x, alici<45, 4s<-3%)"); R.filter(x => x.hk2 >= 2.5 && x.al < .45 && x.m4 < -.03).sort((a, b) => a.m4 - b.m4).slice(0, 8).forEach(x => console.log(sat(x, "SAT")));
  console.log("\n## POZISYONLAR"); for(const [b, m] of Object.entries(POZ)){ const x = R.find(o => o.b === b); if(!x){ console.log(b, "veri yok"); continue; } console.log(sat(x, "POZ"), "maliyete", p(x.ftl/m - 1)); }
  const btc = R.find(x => x.b === "BTC"); console.log("\nBTC", sat(btc));
})().catch(e => console.log("HATA", e.message));
