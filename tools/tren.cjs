// TREN kurali testi + iki filtre sorusu (4 Ara 2026):
//  1) BTC duserken (son 4 saat -%2'den kotu) acilan tren islemleri daha mi kotu?
//  2) Saat etkisi: aksam/gece (TR 19:30-03:00) sinyalleri gunduzden kotu mu?
// Tren (saatlik yaklasim): hacim 1s >=3x (onceki 24s ortalamasina gore) · 4s +%6..+%40 · 24s dibinden en fazla +%12 · o saatte alici (taker) >= %55 · 24s islem >= 1M $ · TL paritesi olan coinler.
// Cikis: sonraki mum acilisi; stop -%5 (duvar verisi gecmiste yok, ortalama duvar mesafesi); A yarisi +%7; B merdiven 7'lik; en fazla 72 saat; masraf %0,3.
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 4; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); if(r.status === 429 || r.status === 418) await bk(8000); }catch(e){} await bk(700*(i + 1)); } return null; }
const H = 3600e3, GUN = 400, BAS = Date.now() - GUN*864e5, ORTA = Date.now() - GUN/2*864e5;
async function mum(s){ const R = []; let st = BAS; for(let k = 0; k < 12; k++){ const M = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&startTime=${st}&limit=1000`); await bk(40); if(!Array.isArray(M) || !M.length) break; R.push(...M); st = +M[M.length - 1][0] + H; if(M.length < 1000) break; } return R.map(m => ({ t:+m[0], o:+m[1], h:+m[2], l:+m[3], c:+m[4], q:+m[7], al:+m[10] })); }
function sim(A, i){ const n = A.length; if(i + 1 >= n) return null; const g = A[i + 1].o; let st = g*.95, aS = false, tepe = g, gel = 0, kal = 1;
  for(let j = i + 1; j < Math.min(n, i + 73); j++){ const z = A[j]; if(z.l <= st){ gel += kal*st; return gel/g - 1 - .003; }
    if(!aS && z.h >= g*1.07){ gel += .5*g*1.07; kal = .5; aS = true; st = Math.max(st, g); }
    if(z.h > tepe){ tepe = z.h; const k = Math.floor((tepe/g - 1)/.07); if(k >= 1) st = Math.max(st, g*(1 + .07*(k - 1))); } }
  return gel/g + kal*A[Math.min(n - 1, i + 72)].c/g - 1 - .003; }
(async () => { const T = await J(`${BN}/api/v3/ticker/24hr`); const TRY = new Set((T || []).filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const S = (T || []).filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && !/^(USDC|FDUSD|TUSD|EUR|PAXG|XAUT|USD1|BFUSD|RLUSD|EURI|USDE)USDT$/.test(x.symbol)).map(x => x.symbol); console.log("TL paritesi olan coin", S.length);
  const B = await mum("BTCUSDT"), B4 = new Map(), B24 = new Map(); B.forEach((x, i) => { if(i >= 24){ B4.set(x.t, x.c/B[i - 4].c - 1); B24.set(x.t, x.c/B[i - 24].c - 1); } });
  const X = [], K = []; let seed = 5; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
  for(const s of S){ if(s === "BTCUSDT") continue; const A = await mum(s); if(A.length < 300) continue; const n = A.length; let son = -1e9, sonK = -1e9;
    for(let i = 30; i < n - 2; i++){ let q24 = 0, nor = 0, dip = Infinity; for(let j = i - 23; j <= i; j++){ q24 += A[j].q; if(A[j].l < dip) dip = A[j].l; } for(let j = i - 24; j < i; j++) nor += A[j].q; nor /= 24; if(q24 < 1e6) continue;
      const x = A[i], hk = x.q/(nor || 1e-9), m4 = x.c/A[i - 4].c - 1, dipten = x.c/dip - 1, al = x.q ? x.al/x.q : 0, saat = (new Date(x.t + H).getUTCHours() + 3) % 24, b4 = B4.get(x.t) ?? 0, b24 = B24.get(x.t) ?? 0;
      if(rnd() < .003 && i - sonK > 24){ const r = sim(A, i); if(r != null){ K.push({ r, b4, saat, t:x.t }); sonK = i; } }
      if(hk >= 3 && m4 >= .06 && m4 <= .4 && dipten <= .12 && al >= .55 && i - son > 24){ const r = sim(A, i); if(r != null){ X.push({ s, r, b4, b24, saat, t:x.t }); son = i; } } } }
  const oz = (ad, L) => { if(!L.length) return console.log(ad.padEnd(44), "n=0"); const o = L.reduce((a, x) => a + x.r, 0)/L.length, k = L.filter(x => x.r > 0).length, e = L.filter(x => x.t < ORTA), y = L.filter(x => x.t >= ORTA), ort = Z => Z.length ? (Z.reduce((a, x) => a + x.r, 0)/Z.length*100).toFixed(2) + "%" : "-";
    console.log(`${ad.padEnd(44)} n=${String(L.length).padStart(4)} ort ${(o*100).toFixed(2)}% isabet %${Math.round(k/L.length*100)} | once ${ort(e)} (n${e.length}) · son ${ort(y)} (n${y.length})`); };
  console.log("\nTEMEL"); oz("kontrol (rastgele saat)", K); oz("TREN hepsi", X);
  console.log("\nBTC SON 4 SAAT"); oz("BTC 4s -%2'den kotu", X.filter(x => x.b4 < -.02)); oz("BTC 4s -%2..-%0,5", X.filter(x => x.b4 >= -.02 && x.b4 < -.005)); oz("BTC 4s yatay (±%0,5)", X.filter(x => Math.abs(x.b4) <= .005)); oz("BTC 4s +%0,5 ustu", X.filter(x => x.b4 > .005));
  console.log("\nBTC SON 24 SAAT"); oz("BTC 24s -%5'ten kotu", X.filter(x => x.b24 < -.05)); oz("BTC 24s -%5..0", X.filter(x => x.b24 >= -.05 && x.b24 < 0)); oz("BTC 24s artida", X.filter(x => x.b24 >= 0));
  console.log("\nSAAT (TR, sinyal mumunun kapanisi)"); for(const [ad, f] of [["03-09 gece/sabah", s => s >= 3 && s < 9], ["09-15 gunduz", s => s >= 9 && s < 15], ["15-19:30 ogleden sonra (ABD acilis)", s => s >= 15 && s < 20], ["20-03 aksam/gece", s => s >= 20 || s < 3]]) oz(ad, X.filter(x => f(x.saat)));
  console.log("\nKURAL ADAYI: BTC 4s -%2'den kotuyse girme"); oz("filtreli", X.filter(x => x.b4 >= -.02)); oz("elenenler", X.filter(x => x.b4 < -.02)); })();
