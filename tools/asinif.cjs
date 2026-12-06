// A SINIFI TARAMA (6 Ara 2026): ucuzlamis + likit + akisi alicida + yolu acik coinler. Midas'ta TL paritesi olanlar.
// Sartlar: gunluk hacim >= 8M$, 7 gunde <= -%15 ya da gunluk RSI <= 35 (ucuz), 1m mumlardan 15dk/60dk taker alici %,
// defter +-%3 alis/satis orani, +%2..+%15 arasi satis duvari toplami / +-%3 alis toplami (yol acikligi), gunun dibinden uzaklik.
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const HARIC = /^(USDC|FDUSD|TUSD|EUR|USDT|BUSD|DAI|PAXG|BTC|ETH|BNB|XRP|SOL|TRX|DOGE|ADA|MOVR|PROM|GNS|MITO|MMT|BTTC|MUBARAK|ERA)$/, p = x => (x >= 0 ? "+" : "") + x.toFixed(1) + "%";
const rsi = c => { let g = 0, l = 0; for(let i = c.length - 14; i < c.length; i++){ const d = c[i] - c[i - 1]; d > 0 ? g += d : l -= d; } return l ? 100 - 100/(1 + g/l) : 100; };
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const U = T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && !HARIC.test(x.symbol.slice(0, -4)) && +x.quoteVolume >= 8e6);
  const R = [];
  for(let i = 0; i < U.length; i += 8) await Promise.all(U.slice(i, i + 8).map(async t => {
    const c = t.symbol.slice(0, -4), P = +t.lastPrice;
    const [D, M, O] = await Promise.all([J(`${B}/klines?symbol=${t.symbol}&interval=1d&limit=40`), J(`${B}/klines?symbol=${t.symbol}&interval=1m&limit=60`), J(`${B}/depth?symbol=${t.symbol}&limit=1000`)]);
    if(!D || D.length < 20 || !M || !O) return;
    const cl = D.map(k => +k[4]), r = rsi(cl), d7 = (P/+D[D.length - 8][4] - 1)*100, d30 = (P/Math.max(...D.slice(-30).map(k => +k[2])) - 1)*100;
    const al = m => { const s = M.slice(-m); const q = s.reduce((a, k) => a + +k[7], 0); return q ? s.reduce((a, k) => a + +k[10], 0)/q*100 : 0; };
    const a15 = al(15), a60 = al(60), v60 = M.reduce((a, k) => a + +k[7], 0);
    const bid3 = O.bids.filter(([x]) => +x >= P*0.97).reduce((a, [x, y]) => a + x*y, 0), ask3 = O.asks.filter(([x]) => +x <= P*1.03).reduce((a, [x, y]) => a + x*y, 0);
    const yol = O.asks.filter(([x]) => +x > P*1.02 && +x <= P*1.15).reduce((a, [x, y]) => a + x*y, 0), derin = Math.max(...O.asks.map(([x]) => +x));
    const dip = (P/+t.lowPrice - 1)*100;
    // puan: ucuzluk + akis + defter + yol
    const ucuz = d7 <= -15 || r <= 35, akis = a15 >= 58 && a60 >= 52, df = bid3/ask3, acik = yol < bid3*0.8 && derin >= P*1.15;
    const puan = (ucuz ? 1 : 0) + (akis ? 1 : 0) + (df >= 1.3 ? 1 : 0) + (acik ? 1 : 0) + (dip <= 8 ? 1 : 0);
    R.push({ c, P, r, d7, d30, a15, a60, df, yol, bid3, dip, puan, hac: +t.quoteVolume, v60, ucuz, akis, acik });
  }));
  console.log(`A SINIFI TARAMA · ${new Date(Date.now() + 3*3600e3).toISOString().slice(11, 16)} TR · ${R.length} likit coin (gunluk >= 8M$)`);
  console.log("sart: ucuz(7g<=-%15 ya da RSI<=35) · akis(15dk>=%58, 60dk>=%52) · defter>=1.3 · yol acik(+%2..+%15 satis < alis*0.8) · dipten<=%8");
  R.sort((a, b) => b.puan - a.puan || b.a15 - a.a15).slice(0, 18).forEach(x => console.log(`  ${x.puan}/5 ${x.c.padEnd(7)} ${x.P} · RSI ${x.r.toFixed(0)} 7g ${p(x.d7)} 30g tepeden ${p(x.d30)} · alici 15dk %${x.a15.toFixed(0)} 60dk %${x.a60.toFixed(0)} · defter ${x.df.toFixed(1)} · yol(+2..15) ${(x.yol/1e3).toFixed(0)}k$ / alis±3 ${(x.bid3/1e3).toFixed(0)}k$ ${x.acik ? "ACIK" : "dolu"} · dipten ${p(x.dip)} · 24s ${(x.hac/1e6).toFixed(0)}M$`));
})();
