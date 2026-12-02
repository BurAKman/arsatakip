// GECICI: Upbit KRW listelemesi -> "yeni KRW erisimi" ayrimi. Duyurudan once Bithumb'da KRW pazari var miydi? Upbit'te BTC/USDT pazari var miydi?
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H = { apikey:KEY, Authorization:"Bearer " + KEY }, BN = "https://data-api.binance.vision", UP = "https://api.upbit.com", BT = "https://api.bithumb.com", M1 = 60000, bekle = ms => new Promise(r => setTimeout(r, ms));
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, med = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : NaN; }, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(1) + "%" : "-", iso = t => new Date(t + 3*3600e3).toISOString().slice(0, 16).replace("T", " ");
const J = async u => { for(let d = 0; d < 4; d++){ try{ const r = await fetch(u, { headers:{ "User-Agent":"Mozilla/5.0", Accept:"application/json" } }); if(r.status === 429){ await bekle(1500); continue; } if(!r.ok) return { _h:r.status }; return await r.json(); }catch(e){ await bekle(800); } } return null; };
const ALIAS = { MEME2:"MEME" };
const onceVar = async (base, m, t) => { const to = new Date(t - 2*M1).toISOString().slice(0, 19) + "Z", D = await J(`${base}/v1/candles/minutes/1?market=${m}&count=1&to=${encodeURIComponent(to)}`); await bekle(160); if(D?._h === 404 || D?._h === 400) return { d:false }; if(!Array.isArray(D)) return { d:null, h:D?._h || "ag" }; return { d:D.length > 0 && Date.parse(D[0].candle_date_time_utc + "Z") < t - M1 }; };
const BHC = {}; const bithumbIlk = async c => { if(c in BHC) return BHC[c]; const D = await J(`${BT}/public/candlestick/${c}_KRW/24h`); await bekle(200); let t = null; if(Array.isArray(D?.data) && D.data.length) t = +D.data[0][0]; else if(D?.status === "5600" || D?.message) t = Infinity; BHC[c] = t; return t; };
(async () => { const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.upbitGecmis&select=veri&order=created_at.desc&limit=1`, { headers:H })).json(), L = r?.[0]?.veri?.L || [];
  const E = []; for(const a of L){ const b = a.b || "", t = Date.parse(a.t); if(!(t > 0) || /(종료|폐지|유의|중단|경고|delist)/i.test(b) || !/(추가|신규|거래 ?지원|디지털 자산)/.test(b) || !/KRW/.test(b)) continue;
    for(const c0 of [...new Set([...b.matchAll(/\(([A-Z0-9]{2,12})\)/g)].map(m => m[1]))]) if(!/^(KRW|BTC|USDT|USDC|ETH)$/.test(c0)) E.push({ up:c0, c:ALIAS[c0] || c0, t, b }); }
  if(!E.some(e => e.up === "MEME2")) E.push({ up:"MEME2", c:"MEME", t:Date.UTC(2026, 11, 2, 10, 12), b:"elle" });
  // ayni duyurudaki birden cok coin: grup no
  const gr = {}; E.forEach(e => { e.grup = gr[e.t] = gr[e.t] || Object.keys(gr).length + 1; }); const gsay = {}; E.forEach(e => gsay[e.grup] = (gsay[e.grup] || 0) + 1);
  const R = []; for(const e of E){ try{
      const to = new Date(e.t + 6*3600e3).toISOString().slice(0, 19) + "Z", U = await J(`${UP}/v1/candles/minutes/1?market=KRW-${e.up}&count=200&to=${encodeURIComponent(to)}`); await bekle(150); if(!Array.isArray(U)) continue;
      const ts = U.map(x => Date.parse(x.candle_date_time_utc + "Z")).filter(x => x >= e.t - 2*M1).sort((a, b) => a - b); if(!ts.length) continue; const ac = ts[0]; if(ac < e.t - M1) continue;
      const K = await J(`${BN}/api/v3/klines?symbol=${e.c}USDT&interval=1m&startTime=${e.t - 120*M1}&limit=1000`); await bekle(80); if(!Array.isArray(K) || K.length < 300) continue; const Q = K.map(k => [+k[0], +k[1], +k[2], +k[3], +k[4]]); if(Q[0][0] > e.t - 110*M1) continue;
      const ix = t => Q.findIndex(k => k[0] >= t), ia = ix(ac); if(ia < 0) continue;
      const bi = await bithumbIlk(e.up), bk = { d:bi == null ? null : bi === Infinity ? false : bi < e.t - 864e5 },  ub = await onceVar(UP, "BTC-" + e.up, e.t), uu = await onceVar(UP, "USDT-" + e.up, e.t);
      e.bithumbKRW = bk.d; e.bIlk = bi && bi !== Infinity ? new Date(bi).toISOString().slice(0, 10) : bi; e.upBTC = ub.d; e.upUSDT = uu.d; e.ac = ac; e.ara = Math.round((ac - e.t)/M1); e.g = {};
      for(const d of [5, 15]){ const ig = ix(e.t + d*M1); if(ig < 0 || ig >= ia) continue; const g = Q[ig][1], x = {}; for(const y of [0, 10]){ const ic = ix(ac + y*M1); if(ic > ig) x["c" + y] = Q[ic][4]/g - 1 - .0075; } e.g[d] = x; }
      const io = ix(ac), i15 = ix(ac + 15*M1); if(io >= 0 && i15 > io) e.B = Q[i15][4]/Q[io][1] - 1 - .0075;
      R.push(e); }catch(err){} }
  console.log(`olculen ${R.length} · Bithumb KRW verisi alinamayan ${R.filter(e => e.bithumbKRW == null).length} `);
  const ozet = (ad, X) => { if(!X.length) return console.log(`\n## ${ad}: olay yok`); console.log(`\n## ${ad} (n=${X.length})`);
    for(const [et, f] of [["A +5dk al, acilis+10 sat", e => e.g[5]?.c10], ["A +5dk al, acilista sat", e => e.g[5]?.c0], ["A +15dk al, acilis+10 sat", e => e.g[15]?.c10], ["B acilista al, +15 sat", e => e.B]]){ const v = X.map(f).filter(z => z != null && isFinite(z)); if(!v.length) continue; const s = [...v].sort((a, b) => b - a), cik1 = ort(s.slice(1)), cik3 = ort(s.slice(3));
      console.log(`  ${et.padEnd(27)} ort ${f2(ort(v))} med ${f2(med(v))} kazanan ${v.filter(z => z > 0).length}/${v.length} · en iyi 1 cikinca ${f2(cik1)} · en iyi 3 cikinca ${f2(cik3)}`); } };
  ozet("HEPSI", R);
  ozet("YENI KRW ERISIMI (Bithumb'da KRW YOKTU)", R.filter(e => e.bithumbKRW === false)); ozet("Bithumb'da KRW ZATEN VARDI", R.filter(e => e.bithumbKRW === true));
  ozet("Upbit'te BTC/USDT pazari YOKTU", R.filter(e => e.upBTC === false && e.upUSDT === false)); ozet("Upbit'te BTC veya USDT pazari VARDI", R.filter(e => e.upBTC || e.upUSDT));
  ozet("TAM YENI (Bithumb KRW yok + Upbit BTC/USDT yok)", R.filter(e => e.bithumbKRW === false && !e.upBTC && !e.upUSDT));
  ozet("Tek coinlik duyuru", R.filter(e => gsay[e.grup] === 1)); ozet("Coklu duyuru", R.filter(e => gsay[e.grup] > 1));
  console.log("\nOLAYLAR"); for(const e of R.sort((a, b) => a.t - b.t)) console.log(`O ${iso(e.t)} ${e.up.padEnd(7)} bithumbKRW ${e.bithumbKRW}(${e.bIlk}) upBTC ${e.upBTC} upUSDT ${e.upUSDT} grup ${gsay[e.grup]} ara ${e.ara} · A5 ${f2(e.g[5]?.c10)} A15 ${f2(e.g[15]?.c10)} B ${f2(e.B)}`); })().catch(e => console.log("HATA", e.stack));
