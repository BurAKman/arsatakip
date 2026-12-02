const BN = "https://data-api.binance.vision", J = async u => (await fetch(u)).json();
(async () => { const kur = +(await J(`${BN}/api/v3/ticker/price?symbol=USDTTRY`)).price, t = x => (x*kur).toPrecision(4);
  for(const s of ["MEMEUSDT", "ATMUSDT", "REZUSDT", "PIXELUSDT", "PNUTUSDT"]){ try{ const T = await J(`${BN}/api/v3/ticker/24hr?symbol=${s}`), f = +T.lastPrice;
    const H = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&limit=25`), nor = H.slice(0, -2).reduce((q, k) => q + +k[7], 0)/(H.length - 2);
    const M = await J(`${BN}/api/v3/klines?symbol=${s}&interval=5m&limit=12`), s1 = M.reduce((q, k) => q + +k[7], 0), a1 = M.reduce((q, k) => q + +k[10], 0), M3 = M.slice(-3), a15 = M3.reduce((q, k) => q + +k[10], 0)/M3.reduce((q, k) => q + +k[7], 0);
    const D = await J(`${BN}/api/v3/depth?symbol=${s}&limit=500`), top = (L, a, b) => L.filter(([p]) => +p >= a && +p <= b).reduce((q, [p, z]) => q + +p*+z, 0), big = (L, n) => [...L].sort((a, b) => +b[0]*+b[1] - +a[0]*+a[1]).slice(0, n).map(([p, q]) => `${t(+p)}(${((+p/f - 1)*100).toFixed(1)}%):${(+p*+q/1e3).toFixed(0)}k`).join(" ");
    const A = await J(`${BN}/api/v3/aggTrades?symbol=${s}&limit=500`), ab = A.filter(x => !x.m).reduce((q, x) => q + +x.p*+x.q, 0), as = A.filter(x => x.m).reduce((q, x) => q + +x.p*+x.q, 0);
    const K4 = await J(`${BN}/api/v3/klines?symbol=${s}&interval=4h&limit=30`), c = K4.map(k => +k[4]); let g = 0, l = 0; for(let i = c.length - 14; i < c.length; i++){ const d = c[i] - c[i - 1]; if(d > 0) g += d; else l -= d; }
    console.log(`\n### ${s} TL ${t(f)} 24s %${(+T.priceChangePercent).toFixed(1)} 24sY ${t(+T.highPrice)} 24sD ${t(+T.lowPrice)} hacim24 ${(+T.quoteVolume/1e6).toFixed(2)}M$ RSI4s ${(100 - 100/(1 + g/(l || 1e-9))).toFixed(0)}`);
    console.log(`AKIS 1sa hacim ${(s1/1e3).toFixed(0)}k$ = normalin ${(s1/nor).toFixed(1)}x · alici %${(a1/s1*100).toFixed(0)} · son15 %${(a15*100).toFixed(0)} · son500 islem (${new Date(A[0].T + 3*36e5).toISOString().slice(11, 16)}-) alim ${(ab/1e3).toFixed(0)}k satim ${(as/1e3).toFixed(0)}k`);
    console.log("5D " + M.map(k => `${new Date(+k[0] + 3*36e5).toISOString().slice(11, 16)}:${t(+k[4])}`).join(" "));
    console.log(`DEF ±2 alis ${(top(D.bids, f*.98, f)/1e3).toFixed(0)}k satis ${(top(D.asks, f, f*1.02)/1e3).toFixed(0)}k · ±5 alis ${(top(D.bids, f*.95, f)/1e3).toFixed(0)}k satis ${(top(D.asks, f, f*1.05)/1e3).toFixed(0)}k`);
    console.log("DUVAR alis " + big(D.bids.filter(([p]) => +p > f*.85), 4) + " || satis " + big(D.asks.filter(([p]) => +p < f*1.15), 4)); }catch(e){ console.log("HATA", s, e.message); } } })();
