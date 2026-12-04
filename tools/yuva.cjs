// DIP YUVASI (4 Ara 2026): dipte sikismis, alicinin sessizce topladigi coinler. Gece yuvanin dibine limit alim, sabaha dolarsa dolar.
// Sart: TL paritesi var · 24s islem >= 1M$ · 1 yillik dibe yakin (dipten <= %25) · son 48 saat bandi dar (<= %9) · fiyat bandin alt yarisinda ya da ortasinda
//       son 24s alici >= %50 · defter ±3 alici/satici >= 1.2 · son 7 gunde yeni dip yapmamis ya da yaptiysa ustune donmus (dusus yavaslamis).
// Plan: giris = bandin alt %25'indeki en buyuk alici duvarinin hemen onu (yoksa bant dibi +%0.5) · stop = bant dibinin %2 alti · hedef1 = bant tepesi (en az +%5), hedef2 = ilk buyuk satici kumesinin onu.
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 4; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); if(r.status === 429 || r.status === 418) await bk(6000); }catch(e){} await bk(500*(i + 1)); } return null; }
(async () => { const T = await J(`${BN}/api/v3/ticker/24hr`); const kur = +T.find(x => x.symbol === "USDTTRY").lastPrice, TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const S = T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 1e6 && !/^(USDC|FDUSD|TUSD|EUR|PAXG|XAUT|USD1|BFUSD|RLUSD|EURI|USDE|BTC|ETH|BNB)USDT$/.test(x.symbol));
  console.log("taranan", S.length); const R = [], Y = { dip:0, bant:0, yer:0, al:0, def:0 };
  for(const t of S){ const s = t.symbol, b = s.slice(0, -4); const D = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1d&limit=365`); if(!Array.isArray(D) || D.length < 60) continue;
    const dip1y = Math.min(...D.map(k => +k[3])), tepe1y = Math.max(...D.map(k => +k[2])), f = +t.lastPrice, dipten = f/dip1y - 1; if(dipten > .35){ Y.dip++; continue; }
    const H = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&limit=48`); if(!Array.isArray(H) || H.length < 48) continue;
    const hi = Math.max(...H.map(k => +k[2])), lo = Math.min(...H.map(k => +k[3])), bant = hi/lo - 1; if(bant > .12){ Y.bant++; continue; } const yer = (f - lo)/(hi - lo || 1); if(yer > .7){ Y.yer++; continue; }
    const al24 = H.slice(-24).reduce((a, k) => a + +k[10], 0)/(H.slice(-24).reduce((a, k) => a + +k[7], 0) || 1), al48 = H.reduce((a, k) => a + +k[10], 0)/(H.reduce((a, k) => a + +k[7], 0) || 1); if(al24 < .47){ Y.al++; continue; }
    const dip7 = Math.min(...D.slice(-7).map(k => +k[3])), yeniDip = dip7 <= dip1y*1.001; const r7 = f/+D[D.length - 8][4] - 1;
    const Dp = await J(`${BN}/api/v3/depth?symbol=${s}&limit=1000`); await bk(80); if(!Dp) continue; const bids = Dp.bids.map(([p, q]) => [+p, +p*+q]), asks = Dp.asks.map(([p, q]) => [+p, +p*+q]);
    const a3 = bids.filter(([p]) => p >= f*.97).reduce((a, [, v]) => a + v, 0), s3 = asks.filter(([p]) => p <= f*1.03).reduce((a, [, v]) => a + v, 0), oran = a3/(s3 || 1); if(oran < 1.0){ Y.def++; continue; }
    const kova = (L, a, z) => { const m = new Map(); L.filter(([p]) => p >= a && p <= z).forEach(([p, v]) => { const k = Math.round(p/(f*.005)); m.set(k, (m.get(k) || 0) + v); }); return [...m].map(([k, v]) => ({ p:k*f*.005, v })).sort((x, y) => y.v - x.v); };
    const altB = kova(bids, lo*.995, lo + (hi - lo)*.35)[0], giris = altB ? altB.p*1.001 : lo*1.005, stop = lo*.98;
    const ustK = kova(asks, f*1.01, f*1.25), buyukSat = ustK.filter(x => x.v >= Math.max(...ustK.map(y => y.v), 1)*.5).sort((x, y) => x.p - y.p)[0];
    const h1 = Math.max(hi*.995, giris*1.05), h2 = buyukSat && buyukSat.p > h1*1.01 ? buyukSat.p*.995 : giris*1.08, risk = 1 - stop/giris, odul = h1/giris - 1;
    const yol = asks.filter(([p]) => p > giris && p < h1).reduce((a, [, v]) => a + v, 0), q24 = +t.quoteVolume;
    let puan = 0; puan += (1 - Math.min(bant/.12, 1))*20; puan += Math.max(0, .35 - dipten)*50; puan += Math.min(oran, 4)*6; puan += (al24 - .5)*120; puan += (al48 - .5)*60; puan += Math.min(odul/Math.max(risk, .01), 4)*5; if(yeniDip) puan -= 6; if(r7 < -.12) puan -= 8; if(yol > q24*kur*.05) puan -= 6;
    R.push({ b, ftl:f*kur, k:kur, dipten, tepedn:1 - f/tepe1y, bant, yer, al24, al48, oran, giris, stop, h1, h2, risk, odul, yeniDip, r7, puan, q24, yolTL:yol*kur }); }
  R.sort((a, b) => b.puan - a.puan); const P = x => (x*100).toFixed(1) + "%", TL = (x, k) => { const v = x*k; return v < 1 ? v.toFixed(4) : v < 100 ? v.toFixed(2) : v.toFixed(1); };
  console.log(`DIP YUVASI · ${R.length} aday · elenen: ${JSON.stringify(Y)}`);
  R.slice(0, 15).forEach((x, i) => console.log(`${String(i + 1).padStart(2)}. ${x.b.padEnd(7)} puan ${x.puan.toFixed(0).padStart(3)} · ${TL(x.ftl/x.k, x.k)} TL · 1y dipten +${P(x.dipten)} tepeden -${P(x.tepedn)} · 48s bant ${P(x.bant)} (bantta yer %${Math.round(x.yer*100)}) · alici 24s ${P(x.al24)} 48s ${P(x.al48)} · defter ${x.oran.toFixed(1)}:1 · 7g ${x.r7 >= 0 ? "+" : ""}${P(x.r7)}${x.yeniDip ? " · 7g'de YENI DIP" : ""} · 24s ${(x.q24/1e6).toFixed(1)}M$\n     PLAN: limit ${TL(x.giris, x.k)} · stop ${TL(x.stop, x.k)} (-${P(x.risk)}) · hedef1 ${TL(x.h1, x.k)} (+${P(x.odul)}) · hedef2 ${TL(x.h2, x.k)} (+${P(x.h2/x.giris - 1)}) · yol ustu satici ${(x.yolTL/1e6).toFixed(2)}M TL`)); })();
