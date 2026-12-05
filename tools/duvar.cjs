// DUVARDAN DUVARA TARAMA (5 Ara 2026): TL paritesi olan, hacmi >= 3M$ coinlerde
// yakin alici duvari (taban) + ilk satici kumesinden sonra BOS yol (kosu alani) + akis. En iyi risk/odul kurulumlarini siralar.
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); }catch(e){} await bk(600); } return null; }
(async () => { const T = await J(`${BN}/api/v3/ticker/24hr`); const kur = +T.find(x => x.symbol === "USDTTRY").lastPrice, TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const S = T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 3e6 && !/^(USDC|FDUSD|TUSD|EUR|BTC|ETH|BNB|USD1|PAXG|XAUT)USDT$/.test(x.symbol)); const R = [];
  for(const t of S){ const s = t.symbol, b = s.slice(0, -4), f = +t.lastPrice;
    const [D, A, W] = await Promise.all([J(`${BN}/api/v3/depth?symbol=${s}&limit=1000`), J(`${BN}/api/v3/aggTrades?symbol=${s}&limit=1000`), J(`${BN}/api/v3/klines?symbol=${s}&interval=1d&limit=30`)]); await bk(60); if(!D || !A || !W) continue;
    const bids = D.bids.map(([p, q]) => [+p, +p*+q]), asks = D.asks.map(([p, q]) => [+p, +p*+q]);
    const t15 = Date.now() - 15*60000, X = A.filter(x => x.T >= t15), top = X.reduce((a, x) => a + x.p*x.q, 0), al = top ? X.filter(x => !x.m).reduce((a, x) => a + x.p*x.q, 0)/top : null;
    // taban: -%4 icindeki en buyuk alici kovasi (%0.5)
    const kova = (L, a, z) => { const m = new Map(); L.filter(([p]) => p >= a && p <= z).forEach(([p, v]) => { const k = Math.round(p/(f*.005)); m.set(k, (m.get(k) || 0) + v); }); return [...m].map(([k, v]) => ({ p:k*f*.005, v })); };
    const tb = kova(bids, f*.96, f).sort((x, y) => y.v - x.v)[0]; if(!tb) continue;
    // satici: %1'lik dilimler 0..25%; ilk 'agir' dilim (>= ortalamanin 2 kati) ve sonrasindaki bos yol
    const dil = []; for(let i = 0; i < 25; i++){ const a = f*(1 + i/100), z = f*(1 + (i + 1)/100); dil.push(asks.filter(([p]) => p >= a && p < z).reduce((s, [, v]) => s + v, 0)); }
    const ort = dil.reduce((a, c) => a + c, 0)/dil.length || 1; let ilk = dil.findIndex(v => v >= ort*1.5); if(ilk < 0) ilk = 0;
    let bos = 0; for(let i = ilk + 1; i < 25; i++){ if(dil[i] < ort*.6) bos++; else break; } const hedef = f*(1 + (ilk + 1 + bos)/100);
    const ilkTL = dil.slice(0, ilk + 1).reduce((a, c) => a + c, 0);
    const stop = tb.p*.985, risk = 1 - stop/f, odul = hedef/f - 1, rr = odul/Math.max(risk, .005);
    const c = W.map(k => +k[4]), d7 = c[c.length - 1]/c[c.length - 8] - 1, d30 = c[c.length - 1]/c[0] - 1, ch = +t.priceChangePercent;
    const d3 = bids.filter(([p]) => p >= f*.97).reduce((a, [, v]) => a + v, 0)/(asks.filter(([p]) => p <= f*1.03).reduce((a, [, v]) => a + v, 0) || 1);
    let puan = Math.min(rr, 5)*10 + ((al ?? .5) - .5)*80 + Math.min(d3, 3)*5 + (d7 > 0 ? 8 : d7 > -.1 ? 0 : -8) + (tb.v*kur > 1e6 ? 6 : 0) - (ilkTL*kur > 5e6 ? 6 : 0);
    R.push({ b, ftl:f*kur, ch, d7, d30, al, d3, tbP:tb.p*kur, tbV:tb.v*kur, stop:stop*kur, risk, ilk, ilkTL:ilkTL*kur, hedef:hedef*kur, odul, rr, puan, qv:+t.quoteVolume }); }
  R.sort((a, b) => b.puan - a.puan); const P = x => (x*100).toFixed(1) + "%", Tl = v => v < 1 ? v.toFixed(4) : v < 100 ? v.toFixed(3) : v.toFixed(1), M = v => (v/1e6).toFixed(1) + "M";
  console.log(`DUVAR TARAMA · ${R.length} coin · kur ${kur}`);
  R.slice(0, 20).forEach((x, i) => console.log(`${String(i + 1).padStart(2)}. ${x.b.padEnd(7)} puan ${x.puan.toFixed(0).padStart(3)} · ${Tl(x.ftl)} TL · 24s ${x.ch.toFixed(1)}% 7g ${P(x.d7)} · alici15 ${x.al != null ? Math.round(x.al*100) + "%" : "-"} · defter±3 ${x.d3.toFixed(1)} · TABAN ${Tl(x.tbP)} (${M(x.tbV)}) STOP ${Tl(x.stop)} (-${P(x.risk)}) · ilk satici %0-${x.ilk + 1} ${M(x.ilkTL)} · HEDEF ${Tl(x.hedef)} (+${P(x.odul)}) · R/O ${x.rr.toFixed(1)} · hacim ${(x.qv/1e6).toFixed(0)}M$`));
})();
