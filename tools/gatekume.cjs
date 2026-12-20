// Gate derin defter: %2'lik dilimlerde satis/alis kumeleri (+%40 / -%20), 30 gunluk tepe/dip, 4s mumlar. C="SKYAI,AKE"
const L = (process.env.C || "SKYAI").split(/[ ,]+/), G = "https://api.gateio.ws/api/v4/spot";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} } return null; };
(async () => { const kur = +(await J("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY"))?.price;
  const T = v => (v*kur).toLocaleString("tr-TR", { maximumSignificantDigits:4 });
  for(const b of L){ const p = b + "_USDT", t = (await J(`${G}/tickers?currency_pair=${p}`))?.[0]; if(!t){ console.log("=== " + b + " yok"); continue; } const f = +t.last;
    const O = await J(`${G}/order_book?currency_pair=${p}&limit=1000`) || {}; const S = (O.asks || []).map(([x, y]) => [+x, +x*+y*kur]), A = (O.bids || []).map(([x, y]) => [+x, +x*+y*kur]);
    console.log(`=== ${b} fiyat ${T(f)} TL · defter derinligi satis ${S.length ? "+" + ((S[S.length-1][0]/f - 1)*100).toFixed(0) + "%" : "-"} alis ${A.length ? ((A[A.length-1][0]/f - 1)*100).toFixed(0) + "%" : "-"}`);
    const kume = (X, up) => { const o = []; for(let k = 0; k < 20; k++){ const lo = up ? f*(1 + k*.02) : f*(1 - (k + 1)*.02), hi = up ? f*(1 + (k + 1)*.02) : f*(1 - k*.02); const v = X.filter(([x]) => x >= lo && x < hi).reduce((s, [, v]) => s + v, 0); if(!up && k >= 10) break; o.push(`${T(lo)}-${T(hi)}:${Math.round(v/1e3)}k`); } return o.join(" "); };
    console.log("SATIS KUMELERI " + kume(S, 1)); console.log("ALIS KUMELERI " + kume(A, 0));
    const big = X => [...X].sort((a, c) => c[1] - a[1]).slice(0, 8).map(([x, v]) => `${T(x)}(${((x/f - 1)*100).toFixed(1)}%):${Math.round(v/1e3)}k`).join(" "); console.log("EN BUYUK SATIS " + big(S)); console.log("EN BUYUK ALIS " + big(A));
    const K = (await J(`${G}/candlesticks?currency_pair=${p}&interval=1d&limit=60`)) || []; const y30 = Math.max(...K.slice(-30).map(k => +k[3])), d30 = Math.min(...K.slice(-30).map(k => +k[4]));
    console.log(`30g tepe ${T(y30)} dip ${T(d30)} · 60g tepe ${T(Math.max(...K.map(k => +k[3])))}`);
    const H = (await J(`${G}/candlesticks?currency_pair=${p}&interval=4h&limit=42`)) || []; console.log("4s (K/Y/D): " + H.slice(-42).map(k => `${new Date((+k[0] + 3*3600)*1000).toISOString().slice(5, 13)} ${T(+k[2])}/${T(+k[3])}/${T(+k[4])}`).join(" | ")); }
})();
