// PIYANGO ARASTIRMASI (4 Ara 2026): 7 gun icinde +%100 yapan olaylar ve oncesindeki isaretler. Binance spot USDT, son ~400 gun, saatlik.
// Alici payi = taker buy quote / quote volume (kline alan 10). Upbit/Bithumb listeleme gecmisi bu testte yok (ayri veri).
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 4; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); if(r.status === 429 || r.status === 418) await bk(8000); }catch(e){} await bk(700*(i + 1)); } return null; }
const STABIL = /^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|XAUT|RWUSD|EURI|USDE|AEUR|UST|USTC|WBETH|BNSOL)$/;
const GUN = 400, H = 3600e3, BAS = Date.now() - GUN*864e5, ORTA = Date.now() - GUN/2*864e5;
async function mumlar(s){ const R = []; let st = BAS; for(let k = 0; k < 12; k++){ const M = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&startTime=${st}&limit=1000`); await bk(40); if(!Array.isArray(M) || !M.length) break; R.push(...M); st = +M[M.length - 1][0] + H; if(M.length < 1000) break; }
  return R.map(m => ({ t:+m[0], o:+m[1], h:+m[2], l:+m[3], c:+m[4], q:+m[7], al:+m[10] })); }
const sum = (A, a, b, f) => { let s = 0; for(let i = Math.max(0, a); i < b; i++) s += f(A[i]); return s; };
function kayanMax(A, w, alan, dahil){ const n = A.length, R = new Float64Array(n), dq = []; for(let i = 0; i < n; i++){ const son = dahil ? i : i - 1, bas = son - w + 1; if(son >= 0){ while(dq.length && A[dq[dq.length - 1]][alan] <= A[son][alan]) dq.pop(); dq.push(son); } while(dq.length && dq[0] < bas) dq.shift(); R[i] = dq.length ? A[dq[0]][alan] : 0; } return R; }
function kayanMin(A, w, alan){ const n = A.length, R = new Float64Array(n), dq = []; for(let i = 0; i < n; i++){ while(dq.length && A[dq[dq.length - 1]][alan] >= A[i][alan]) dq.pop(); dq.push(i); while(dq[0] < i - w + 1) dq.shift(); R[i] = A[dq[0]][alan]; } return R; }
function hazirla(A){ const n = A.length, Q = new Float64Array(n + 1), AL = new Float64Array(n + 1); for(let i = 0; i < n; i++){ Q[i + 1] = Q[i] + A[i].q; AL[i + 1] = AL[i] + A[i].al; }
  return { Q, AL, mx30:kayanMax(A, 720, "h", false), mx90:kayanMax(A, 2160, "h", true), mn72:kayanMin(A, 72, "l"), mx72:kayanMax(A, 72, "h", true) }; }
function ozellik(A, i, BTC, P){ const x = A[i]; if(i < 2160) return null; const q = (a, b) => P.Q[b] - P.Q[a], al = (a, b) => P.AL[b] - P.AL[a];
  const q4 = q(i - 3, i + 1), q24 = q(i - 23, i + 1), q72 = q(i - 71, i + 1), q7g = q(i - 191, i - 23)/7, nor1 = q(i - 24, i)/24 || 1e-9, mx30 = P.mx30[i], mx90 = P.mx90[i], mn72 = P.mn72[i], mx72 = P.mx72[i];
  const b = BTC.get(x.t); return { hk1:x.q/nor1, hk4:q4/4/nor1, hk24:q24/(q7g || 1e-9), a1:x.q ? x.al/x.q : .5, a4:q4 ? al(i - 3, i + 1)/q4 : .5, a24:q24 ? al(i - 23, i + 1)/q24 : .5, a72:q72 ? al(i - 71, i + 1)/q72 : .5,
    m4:x.c/A[i - 4].c - 1, m24:x.c/A[i - 24].c - 1, dip72:x.c/mn72 - 1, ara72:mx72/mn72 - 1, t30:mx30 ? x.c/mx30 - 1 : 0, t90:x.c/mx90 - 1, kir30:mx30 > 0 && x.c > mx30, q24, btc24:b ?? 0 }; }
// cikis: giris sonraki mumun acilisi; stop -%8; A yarisi +%7; B yarisi merdiven (adim D: +D gorunce stop basa bas, +2D -> +D ...); en fazla G saat. masraf %0.3
function sim(A, i, D, G){ const n = A.length; if(i + 1 >= n) return null; const g = A[i + 1].o; let st = g*.92, aS = false, tepe = g, gel = 0, kal = 1, mx = 0;
  for(let j = i + 1; j < Math.min(n, i + 1 + G); j++){ const z = A[j]; if(z.h/g - 1 > mx) mx = z.h/g - 1;
    if(z.l <= st){ gel += kal*st; return { net:gel/g - 1 - .003, mx }; }
    if(!aS && z.h >= g*1.07){ gel += .5*g*1.07; kal = .5; aS = true; st = Math.max(st, g); }
    if(z.h > tepe){ tepe = z.h; const k = Math.floor((tepe/g - 1)/D); if(k >= 1) st = Math.max(st, g*(1 + D*(k - 1))); } }
  const z = A[Math.min(n - 1, i + G)]; gel += kal*z.c; return { net:gel/g - 1 - .003, mx }; }
function simT(A, i){ const n = A.length; if(i + 1 >= n) return null; const g = A[i + 1].o; let st = g*.7, tepe = g;   // GENIS: felaket stopu -%30, ilk 72 saat baska stop yok
  for(let j = i + 1; j < Math.min(n, i + 1 + 336); j++){ const z = A[j]; if(z.l <= st) return st/g - 1 - .003; if(z.h > tepe){ tepe = z.h; const k = tepe/g - 1; if(k >= .2) st = Math.max(st, g*(1 + .6*k)); } if(j - i === 72) st = Math.max(st, g*.88); }
  return A[Math.min(n - 1, i + 336)].c/g - 1 - .003; }
const KURAL = {
  "K0 kontrol (rastgele)": f => f.rnd < .002,
  "R1 hacim1s 5x + alici %60 + 4s 0..15%": f => f.hk1 >= 5 && f.a1 >= .6 && f.m4 >= 0 && f.m4 <= .15,
  "R2 hacim1s 10x + alici %60": f => f.hk1 >= 10 && f.a1 >= .6,
  "R3 24s hacim 3x + 30g tepeden -%50 + alici24 %55": f => f.hk24 >= 3 && f.t30 <= -.5 && f.a24 >= .55,
  "R4 sessiz (72s aralik<%15) + hacim1s 5x + alici %60": f => f.ara72 < .15 && f.hk1 >= 5 && f.a1 >= .6,
  "R5 90g tepeden -%70 + hacim4s 4x + alici4 %60": f => f.t90 <= -.7 && f.hk4 >= 4 && f.a4 >= .6,
  "R6 hacim4s 5x + alici4 %60 + 4s +%10": f => f.hk4 >= 5 && f.a4 >= .6 && f.m4 >= .1,
  "R7 dipten<%10 + hacim1s 8x + alici %65": f => f.dip72 <= .1 && f.hk1 >= 8 && f.a1 >= .65,
  "R8 R1 + BTC 24s artida": f => f.hk1 >= 5 && f.a1 >= .6 && f.m4 >= 0 && f.m4 <= .15 && f.btc24 >= 0,
  "R9 24s hacim 5x + 24s +%20..50": f => f.hk24 >= 5 && f.m24 >= .2 && f.m24 <= .5,
  "R10 24s +%30 + alici24 %60": f => f.m24 >= .3 && f.a24 >= .6,
  "R11 30g zirve kirilimi + hacim1s 3x + alici %55": f => f.kir30 && f.hk1 >= 3 && f.a1 >= .55,
  "R12 sessiz toplama (72s alici %55+, aralik<%20) + hacim1s 4x": f => f.a72 >= .55 && f.ara72 < .2 && f.hk1 >= 4,
  "R13 R11 + 90g tepeden -%50 alti": f => f.kir30 && f.hk1 >= 3 && f.a1 >= .55 && f.t90 <= -.5,
  "R14 24s hacim 10x": f => f.hk24 >= 10 };
(async () => { const ex = await J(`${BN}/api/v3/exchangeInfo?permissions=SPOT`), T = await J(`${BN}/api/v3/ticker/24hr`); const TRY = new Set((T || []).filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const S = (ex?.symbols || []).filter(s => s.status === "TRADING" && s.quoteAsset === "USDT" && !STABIL.test(s.baseAsset)).map(s => s.symbol); console.log("coin", S.length);
  const btcM = await mumlar("BTCUSDT"), BTC = new Map(); btcM.forEach((x, i) => { if(i >= 24) BTC.set(x.t, x.c/btcM[i - 24].c - 1); });
  const R = {}; for(const k in KURAL) R[k] = []; const OL = [], BAZ = { n:0, e:0 }, KOV = {}; let seed = 11; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647, kov = (ad, v, e) => { (KOV[ad] ??= {})[v] ??= [0, 0]; KOV[ad][v][0]++; if(e) KOV[ad][v][1]++; };
  let say = 0; for(const s of S){ const A = await mumlar(s); say++; const P = A.length >= 2400 ? hazirla(A) : null; if(say % 50 === 0) console.log("..", say); if(A.length < 2400) continue; const n = A.length, b = s.slice(0, -4), son = {}; let sonOl = -1e9;
    // gelecek 168 saatin en yuksegi (geriye dogru kayan max)
    const ilr = new Float64Array(n); { const dq = []; for(let i = n - 1; i >= 0; i--){ while(dq.length && dq[0] > i + 168) dq.shift(); ilr[i] = dq.length ? A[dq[0]].h : 0; while(dq.length && A[dq[dq.length - 1]].h <= A[i].h) dq.pop(); dq.push(i); } }
    for(let i = 2160; i < n - 1; i++){ const f0 = A[i]; if(P.Q[i + 1] - P.Q[i - 23] < 3e5) continue; const ev = ilr[i] >= 2*f0.c, f = ozellik(A, i, BTC, P); if(!f) continue; f.rnd = rnd();
      BAZ.n++; if(ev) BAZ.e++;
      if(ev && i - sonOl > 168){ sonOl = i; OL.push({ b, t:f0.t, try:TRY.has(b), f }); }
      kov("hacim1s", f.hk1 >= 10 ? "10x+" : f.hk1 >= 5 ? "5-10x" : f.hk1 >= 2 ? "2-5x" : "<2x", ev); kov("alici4s", f.a4 >= .6 ? "60+" : f.a4 >= .52 ? "52-60" : "<52", ev); kov("30g tepeden", f.t30 <= -.6 ? "-60+" : f.t30 <= -.3 ? "-30..60" : "-30 alti", ev);
      kov("sessiz72", f.ara72 < .1 ? "<10%" : f.ara72 < .2 ? "10-20%" : "20%+", ev); kov("btc24", f.btc24 <= -.03 ? "dusus" : f.btc24 >= .03 ? "yukselis" : "yatay", ev); kov("hacim24s", f.hk24 >= 5 ? "5x+" : f.hk24 >= 2 ? "2-5x" : "<2x", ev); kov("24s degisim", f.m24 >= .3 ? "+30+" : f.m24 >= .1 ? "+10..30" : f.m24 >= 0 ? "0..10" : "eksi", ev);
      for(const [ad, fn] of Object.entries(KURAL)){ if(!fn(f) || (son[ad] && i - son[ad] < 168)) continue; son[ad] = i; const a = sim(A, i, .07, 168), p = sim(A, i, .2, 336), tt = simT(A, i); if(a && p) R[ad].push({ b, t:f0.t, ev, a:a.net, p:p.net, tt, mx:p.mx, try:TRY.has(b) }); } } }
  const ay = GUN/30, oran = BAZ.e/BAZ.n; console.log(`\nORNEK ${BAZ.n} saat · 7 gunde +%100 goren saat orani %${(oran*100).toFixed(3)} · olay (7g ayri) ${OL.length} · ayda ~${(OL.length/ay).toFixed(1)} · TL paritesi olan ${OL.filter(o => o.try).length}`);
  const med = (L, k) => { const v = L.map(o => o.f[k]).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; };
  console.log("OLAY BASINDA ORTANCA: hacim1s", med(OL, "hk1")?.toFixed(2), "hacim24s", med(OL, "hk24")?.toFixed(2), "alici4s", med(OL, "a4")?.toFixed(3), "alici72s", med(OL, "a72")?.toFixed(3), "30g tepe", med(OL, "t30")?.toFixed(2), "90g tepe", med(OL, "t90")?.toFixed(2), "aralik72", med(OL, "ara72")?.toFixed(2), "24s", med(OL, "m24")?.toFixed(3), "btc24", med(OL, "btc24")?.toFixed(3));
  console.log("\nKOVA (olay orani / taban = kat):"); for(const [ad, V] of Object.entries(KOV)) console.log(" ", ad.padEnd(14), Object.entries(V).map(([k, [n, e]]) => `${k}: %${(e/n*100).toFixed(2)} (${(e/n/oran).toFixed(1)}x, n${n})`).join(" | "));
  console.log("\nKURALLAR (sinyal = ayni coinde 7 gun arayla). bilet basina +%100 orani · kac bilette 1 · ayda sinyal · standart cikis ort · piyango cikisi (A +%7, B 20'lik merdiven, 14 gun) ort · iki donem");
  for(const [ad, X] of Object.entries(R)){ if(!X.length){ console.log(ad, "n=0"); continue; } const e = X.filter(x => x.ev).length, o = (L, k) => L.length ? (L.reduce((t, x) => t + x[k], 0)/L.length*100).toFixed(2) + "%" : "-", y = X.filter(x => x.t >= ORTA), es = X.filter(x => x.t < ORTA), tr = X.filter(x => x.try);
    console.log(`${ad.padEnd(58)} n=${String(X.length).padStart(5)} · +%100: %${(e/X.length*100).toFixed(1)} (${e ? Math.round(X.length/e) : "∞"} bilette 1, taban ${Math.round(1/oran)}) · ayda ${(X.length/ay).toFixed(1)} · std ${o(X, "a")} · piy ${o(X, "p")} · saf ${o(X, "tt")} | once saf ${o(es, "tt")} +%100 ${es.filter(x => x.ev).length}/${es.length} · son saf ${o(y, "tt")} +%100 ${y.filter(x => x.ev).length}/${y.length} | TL ${tr.length} sinyal ${tr.filter(x => x.ev).length} olay`); }
  console.log("\nSON 15 OLAY:", OL.slice().sort((a, b) => b.t - a.t).slice(0, 15).map(o => `${o.b}${o.try ? "*" : ""} ${new Date(o.t).toISOString().slice(0, 10)} h1 ${o.f.hk1.toFixed(1)} h24 ${o.f.hk24.toFixed(1)} al4 ${(o.f.a4*100).toFixed(0)} t30 ${(o.f.t30*100).toFixed(0)}`).join(" | ")); })();
