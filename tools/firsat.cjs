// FIRSAT PUANI olay calismasi (4 Ara 2026) — veri toplayici.
// TL paritesi olan coinlerin USDT 15dk mumlari (GUN gun) indirilir; aday sinyal anlari (S: hacim patlamali yesil 15dk mum,
// D: hacimli sert dusus mumu, K: rastgele kontrol) icin ozellikler + gercekci cikis sonuclari hesaplanir.
// Cikti: satirlar gzip+base64 olarak loga yazilir ("@@" ile baslayan satirlar); analiz yerelde tools/firsat-analiz.cjs ile yapilir.
const zlib = require("zlib");
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
const M15 = 900e3, GUN = +(process.env.GUN || 730), ISI = 2880;
const SIMDI = Math.floor(Date.now()/M15)*M15, T0 = SIMDI - (GUN + 31)*96*M15, N = (SIMDI - T0)/M15;
let agir = 0;
async function J(u){ for(let i = 0; i < 6; i++){ try{ const r = await fetch(u); const w = +r.headers.get("x-mbx-used-weight-1m") || 0; agir = w; if(r.ok){ const j = await r.json(); if(w > 4200) await bk(4000); return j; }
      if(r.status === 429 || r.status === 418){ const ra = +r.headers.get("retry-after") || 20; console.log("sinir", r.status, "bekle", ra); await bk((ra + 2)*1000); continue; }
      if(r.status === 400) return null; }catch(e){} await bk(900*(i + 1)); } return null; }
async function mum(s){ const o = new Float32Array(N).fill(NaN), h = new Float32Array(N), l = new Float32Array(N), c = new Float32Array(N), q = new Float32Array(N), tb = new Float32Array(N);
  let st = T0, ilk = -1, son = -1;
  for(let k = 0; k < 200; k++){ const M = await J(`${BN}/api/v3/klines?symbol=${s}&interval=15m&startTime=${st}&limit=1000`); await bk(25); if(!Array.isArray(M) || !M.length) break;
    for(const m of M){ const i = Math.round((+m[0] - T0)/M15); if(i < 0 || i >= N) continue; o[i] = +m[1]; h[i] = +m[2]; l[i] = +m[3]; c[i] = +m[4]; q[i] = +m[7]; tb[i] = +m[10]; if(ilk < 0) ilk = i; son = i; }
    st = +M[M.length - 1][0] + M15; if(M.length < 1000 || st >= SIMDI) break; }
  if(ilk < 0) return null;
  for(let i = ilk + 1; i <= son; i++) if(isNaN(o[i])){ o[i] = h[i] = l[i] = c[i] = c[i - 1]; q[i] = 0; tb[i] = 0; }   // eksik mum: onceki kapanisla doldur
  return { s, o, h, l, c, q, tb, ilk, son }; }
// cikis benzetimi: giris sonraki mum acilisi; stop once varsayilir (ayni mumda ikisi de degerse kotu senaryo)
function sim(A, i, sd, t1, t2, mb, be, kapanis){ const g = A.o[i + 1]; let st = g*(1 - sd), gel = 0, kal = 1, a = false; const son = Math.min(A.son, i + mb);
  for(let j = i + 1; j <= son; j++){
    if(kapanis){ if(A.c[j] < st){ gel += kal*A.c[j]; return gel/g - 1 - .003; } }
    else if(A.l[j] <= st){ gel += kal*Math.min(st, A.o[j]); return gel/g - 1 - .003; }
    if(!a && A.h[j] >= g*(1 + t1)){ if(t2 <= t1){ return t1 - .003; } gel += .5*g*(1 + t1); kal = .5; a = true; if(be) st = Math.max(st, g); }
    if(a && A.h[j] >= g*(1 + t2)){ gel += kal*g*(1 + t2); return gel/g - 1 - .003; } }
  return (gel + kal*A.c[son])/g - 1 - .003; }
// genel giris: j0 mumunda g fiyatindan girilir; ilkH=false ise giris mumunda hedef sayilmaz (limit dolumu: sira bilinmez, kotu senaryo)
function sim2(A, j0, g, st, t1, t2, mb, ilkH){ let gel = 0, kal = 1, a = false; const son = Math.min(A.son, j0 + mb - 1);
  for(let j = j0; j <= son; j++){ if(A.l[j] <= st){ gel += kal*Math.min(st, j === j0 ? st : A.o[j]); return gel/g - 1 - .003; } if(j === j0 && !ilkH) continue;
    if(!a && A.h[j] >= g*(1 + t1)){ if(t2 <= t1) return t1 - .003; gel += .5*g*(1 + t1); kal = .5; a = true; st = Math.max(st, g); }
    if(a && A.h[j] >= g*(1 + t2)){ gel += kal*g*(1 + t2); return gel/g - 1 - .003; } }
  return (gel + kal*A.c[son])/g - 1 - .003; }
function rsiW(get, n){ let ag = 0, al = 0; for(let k = 1; k <= 14; k++){ const d = get(k) - get(k - 1); if(d > 0) ag += d; else al -= d; } ag /= 14; al /= 14; for(let k = 15; k < n; k++){ const d = get(k) - get(k - 1); ag = (ag*13 + (d > 0 ? d : 0))/14; al = (al*13 + (d < 0 ? -d : 0))/14; } return al === 0 ? 100 : 100 - 100/(1 + ag/al); }
(async () => { const t0 = Date.now();
  const T = await J(`${BN}/api/v3/ticker/24hr`); if(!Array.isArray(T)){ console.log("ticker alinamadi"); process.exit(1); }
  const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol) && +x.quoteVolume > 0).map(x => x.symbol.slice(0, -3)));
  const HAR = /^(USDC|FDUSD|TUSD|EUR|PAXG|XAUT|USD1|BFUSD|RLUSD|EURI|USDE|USDP|DAI|AEUR|XUSD|USDS|WBTC|WBETH|BNSOL|BTC|ETH|BNB|USDT)$/;
  let S = T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && !HAR.test(x.symbol.slice(0, -4)) && +x.quoteVolume > 0).map(x => x.symbol).sort();
  if(process.env.AZ) S = S.slice(0, +process.env.AZ);
  console.log("coin", S.length, "gun", GUN, "mum", N);
  const BTC = await mum("BTCUSDT"); if(!BTC){ console.log("BTC yok"); process.exit(1); }
  const C = [], GD = {}; let sira = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while(sira < S.length){ const s = S[sira++]; const A = await mum(s); if(!A) continue;
      const G = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1d&limit=1000`); A.G = Array.isArray(G) ? G.map(m => ({ t:+m[0], h:+m[2], l:+m[3] })) : []; C.push(A);
      if(C.length % 20 === 0) console.log("indirildi", C.length, "sn", Math.round((Date.now() - t0)/1000), "agirlik", agir); } }));
  C.sort((a, b) => a.s < b.s ? -1 : 1); console.log("indirme bitti", C.length, "coin", Math.round((Date.now() - t0)/1000), "sn");
  // on gecis: onek toplamlar + patlama bayragi
  for(const A of C){ const P = new Float64Array(N + 1), PT = new Float64Array(N + 1), PR = new Float64Array(N + 1); for(let i = A.ilk; i <= A.son; i++){ P[i + 1] = P[i] + A.q[i]; PT[i + 1] = PT[i] + A.tb[i]; PR[i + 1] = PR[i] + (A.c[i] > 0 ? (A.h[i] - A.l[i])/A.c[i] : 0); } A.P = P; A.PT = PT; A.PR = PR;
    const sp = new Uint8Array(N); for(let i = A.ilk + 20; i <= A.son; i++){ const nor = (P[i] - P[i - 20])/20; if(nor > 0 && A.q[i]/nor >= 3 && A.c[i]/A.o[i] - 1 >= .015) sp[i] = 1; } A.sp = sp; }
  // piyasa genisligi
  const up1 = new Float32Array(N), up4 = new Float32Array(N), up24 = new Float32Array(N), med1 = new Float32Array(N), med24 = new Float32Array(N), med7 = new Float32Array(N), up7 = new Float32Array(N), med30 = new Float32Array(N), up30 = new Float32Array(N), nsp = new Uint16Array(N);
  for(let i = 96; i < N; i++){ let n1 = 0, u1 = 0, n4 = 0, u4 = 0, n24 = 0, u24 = 0, k = 0; const L = [], L24 = [], L7 = [], L30 = [];
    for(const A of C){ if(i > A.son) continue; if(A.sp[i]) k++; if(i - 4 >= A.ilk){ n1++; const r = A.c[i]/A.c[i - 4] - 1; L.push(r); if(r > 0) u1++; } if(i - 16 >= A.ilk){ n4++; if(A.c[i] > A.c[i - 16]) u4++; } if(i - 96 >= A.ilk){ n24++; const r = A.c[i]/A.c[i - 96] - 1; L24.push(r); if(r > 0) u24++; } if(i - 672 >= A.ilk) L7.push(A.c[i]/A.c[i - 672] - 1); if(i - 2880 >= A.ilk) L30.push(A.c[i]/A.c[i - 2880] - 1); }
    const mu = (Z, m, u) => { if(!Z.length){ m[i] = 0; u[i] = .5; return; } Z.sort((a, b) => a - b); m[i] = Z[Z.length >> 1]; let k2 = 0; for(const v of Z) if(v > 0) k2++; u[i] = k2/Z.length; }; mu(L7, med7, up7); mu(L30, med30, up30);
    up1[i] = n1 ? u1/n1 : .5; up4[i] = n4 ? u4/n4 : .5; up24[i] = n24 ? u24/n24 : .5; L.sort((a, b) => a - b); L24.sort((a, b) => a - b); med1[i] = L.length ? L[L.length >> 1] : 0; med24[i] = L24.length ? L24[L24.length >> 1] : 0; nsp[i] = k; }
  console.log("genislik bitti", Math.round((Date.now() - t0)/1000), "sn");
  const KOL = "si,t,tip,volx,volx96,k1h,chg,kpos,tb15,tb1h,tb4h,d24l,d24h,ch1h,ch4h,ch24,rsi15,rsi1h,bw8,bw48,brk8,brk24,brk48,d7l,d7h,d30l,d30h,d90l,d90h,d365l,yas,btc1,btc4,btc24,saat,qv24,up1,up4,up24,med1,med24,nspk,atr,since,ch7,ch30,btc7,btc30,btcma,med7,up7,med30,up30,sd1,sdham,sd2,pf,pr1,pr3,cf,cr1,cr3,r1,r2,r3,r4,r5,r6,r7,r8,r9,r10,r11,f1,f4,f24,f72,mfe24,mae24,mfe72,mae72".split(",");
  const R = []; let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647; const bp = v => Math.round(v*1e4), yz = v => Math.round(v*100);
  const say = { S:0, D:0, K:0, O:0, B:0 }; const BP = new Float64Array(N + 1); for(let i = BTC.ilk; i <= BTC.son; i++) BP[i + 1] = BP[i] + BTC.c[i];
  C.forEach((A, si) => { const { o, h, l, c, q, tb, P, PT, PR } = A; let sonQ = -9999, sonO = -9999, sonB = -9999; const gI = t => { let a = 0, b = A.G.length; while(a < b){ const m = (a + b) >> 1; if(A.G[m].t <= t) a = m + 1; else b = m; } return a - 1; };
    for(let i = Math.max(A.ilk + ISI, ISI + 96); i <= A.son - 290; i++){ const nor = (P[i] - P[i - 20])/20; if(!(nor > 0) || !(o[i] > 0)) continue; const volx = q[i]/nor, chg = c[i]/o[i] - 1;
      const qS = volx >= 3 && chg >= .015, qD = volx >= 3 && chg <= -.03; let tip = null;
      if(qS){ if(i - sonQ >= 4) tip = "S"; } else if(qD) tip = "D"; else if(volx >= 2 && chg >= .01 && i - sonO >= 16 && c[i] < c[i - 96] && rsiW(k => c[i - 4 - 4*(79 - k)], 80) < 30){ tip = "O"; sonO = i; }
      else if(i - sonB >= 96 && c[i] > h[i - 1] && chg > 0){ let hh = 0, ll = Infinity; for(let j = i - 192; j < i; j++){ if(h[j] > hh) hh = h[j]; if(l[j] < ll) ll = l[j]; } if(c[i] > hh && hh/ll - 1 < .10){ tip = "B"; sonB = i; } }
      if(!tip && rnd() < .0006) tip = "K";
      const since = Math.min(999, i - sonQ); if(qS) sonQ = i; if(!tip) continue;
      const qv24 = P[i + 1] - P[i - 95]; if(qv24 < 2e5) continue;
      let l8 = Infinity, h8 = 0, l24 = Infinity, h24 = 0, l48 = Infinity, h48 = 0, l7 = Infinity, h7 = 0, l30 = Infinity, h30 = 0;
      for(let j = i - 2880; j < i; j++){ const lo = l[j], hi = h[j]; if(lo < l30) l30 = lo; if(hi > h30) h30 = hi; if(j >= i - 672){ if(lo < l7) l7 = lo; if(hi > h7) h7 = hi; if(j >= i - 192){ if(lo < l48) l48 = lo; if(hi > h48) h48 = hi; if(j >= i - 96){ if(lo < l24) l24 = lo; if(hi > h24) h24 = hi; if(j >= i - 32){ if(lo < l8) l8 = lo; if(hi > h8) h8 = hi; } } } } }
      const f = c[i], L24 = Math.min(l24, l[i]), H24 = Math.max(h24, h[i]), L7 = Math.min(l7, l[i]), H7 = Math.max(h7, h[i]), L30 = Math.min(l30, l[i]), H30 = Math.max(h30, h[i]);
      const tG = T0 + i*M15, gi = gI(tG) - 1; let l90 = L30, h90 = H30, l365 = L30; for(let j = Math.max(0, gi - 364); j <= gi; j++){ const g = A.G[j]; if(g.l < l365) l365 = g.l; if(j >= gi - 89){ if(g.l < l90) l90 = g.l; if(g.h > h90) h90 = g.h; } }
      const yas = A.G.length ? Math.min(1000, Math.round((tG - A.G[0].t)/864e5)) : -1;
      const s4 = P[i + 1] - P[i - 3], s16 = P[i + 1] - P[i - 15], nor24 = (P[i - 3] - P[i - 99])/24;
      const g = o[i + 1], sdham = 1 - l[i]*.98/g, sd1 = Math.min(.08, Math.max(.03, sdham)), sd2 = Math.min(.10, Math.max(.03, 1 - Math.min(l8, l[i])*.98/g));
      let mfe24 = -1, mae24 = 1, mfe72 = -1, mae72 = 1; for(let j = i + 1; j <= i + 288; j++){ const a = h[j]/g - 1, b = l[j]/g - 1; if(j <= i + 96){ if(a > mfe24) mfe24 = a; if(b < mae24) mae24 = b; } if(a > mfe72) mfe72 = a; if(b < mae72) mae72 = b; }
      const B = BTC.c;
      let pf = 0, pr1 = 0, pr3 = 0, cf = 0, cr1 = 0, cr3 = 0; const lim = (o[i] + c[i])/2, stH = l[i]*.98;
      for(let j = i + 1; j <= i + 8; j++) if(l[j] <= lim){ const gg = Math.min(lim, o[j]), st = gg*(1 - Math.min(.08, Math.max(.03, 1 - stH/gg))); pf = j - i; pr1 = bp(sim2(A, j, gg, st, .05, .08, 192, false)); pr3 = bp(sim2(A, j, gg, st, .05, .05, 96, false)); break; }
      for(let j = i + 1; j <= i + 4; j++) if(c[j] > h[i]){ const gg = o[j + 1], st = gg*(1 - Math.min(.08, Math.max(.03, 1 - stH/gg))); cf = j - i; cr1 = bp(sim2(A, j + 1, gg, st, .05, .08, 192, true)); cr3 = bp(sim2(A, j + 1, gg, st, .05, .05, 96, true)); break; }
      R.push([si, i, tip, Math.round(volx*10), Math.round(q[i]/((P[i] - P[i - 96])/96 || 1e-9)*10), Math.round(s4/(nor24 || 1e-9)*10), bp(chg), h[i] > l[i] ? yz((c[i] - l[i])/(h[i] - l[i])) : 50,
        q[i] ? yz(tb[i]/q[i]) : 50, s4 ? yz((PT[i + 1] - PT[i - 3])/s4) : 50, s16 ? yz((PT[i + 1] - PT[i - 15])/s16) : 50, bp(f/L24 - 1), bp(f/H24 - 1), bp(f/c[i - 4] - 1), bp(f/c[i - 16] - 1), bp(f/c[i - 96] - 1),
        Math.round(rsiW(k => c[i - 99 + k], 100)), Math.round(rsiW(k => c[i - 4*(79 - k)], 80)), bp(h8/l8 - 1), bp(h48/l48 - 1), f > h8 ? 1 : 0, f > h24 ? 1 : 0, f > h48 ? 1 : 0,
        bp(f/L7 - 1), bp(f/H7 - 1), bp(f/L30 - 1), bp(f/H30 - 1), bp(f/l90 - 1), bp(f/h90 - 1), bp(f/l365 - 1), yas, bp(B[i]/B[i - 4] - 1), bp(B[i]/B[i - 16] - 1), bp(B[i]/B[i - 96] - 1),
        Math.floor(((tG + M15)/3600e3 + 3) % 24), Math.round(qv24/1e3), yz(up1[i]), yz(up4[i]), yz(up24[i]), bp(med1[i]), bp(med24[i]), nsp[i] + nsp[i - 1] + nsp[i - 2] + nsp[i - 3] - (qS ? 1 : 0), bp((PR[i] - PR[i - 96])/96), since, bp(f/c[i - 672] - 1), bp(f/c[i - 2880] - 1), bp(B[i]/B[i - 672] - 1), bp(B[i]/B[i - 2880] - 1), bp(B[i]/((BP[i + 1] - BP[i - 1919])/1920) - 1), bp(med7[i]), yz(up7[i]), bp(med30[i]), yz(up30[i]), bp(sd1), bp(sdham), bp(sd2), pf, pr1, pr3, cf, cr1, cr3,
        bp(sim(A, i, sd1, .05, .08, 192, true)), bp(sim(A, i, sd1, .05, .10, 288, true)), bp(sim(A, i, sd1, .05, .05, 96, false)), bp(sim(A, i, sd1, .08, .08, 288, false)), bp(sim(A, i, sd1, .10, .10, 288, false)),
        bp(sim(A, i, .05, .05, .08, 192, true)), bp(sim(A, i, sd2, .05, .10, 288, true)), bp(sim(A, i, sd1, .05, .08, 192, true, true)), bp(sim(A, i, sd1, .03, .05, 96, true)), bp(sim(A, i, sd1, .05, .08, 192, false)), bp(sim(A, i, sd1, .08, .15, 288, true)),
        bp(c[i + 4]/g - 1), bp(c[i + 16]/g - 1), bp(c[i + 96]/g - 1), bp(c[i + 288]/g - 1), bp(mfe24), bp(mae24), bp(mfe72), bp(mae72)].join(","));
      say[tip]++; } });
  console.log("olay", JSON.stringify(say), "satir", R.length, Math.round((Date.now() - t0)/1000), "sn");
  const govde = JSON.stringify({ T0, M15, GUN, sem:C.map(A => A.s), kol:KOL }) + "\n" + R.join("\n"), z = zlib.gzipSync(Buffer.from(govde), { level:9 }).toString("base64");
  console.log("boyut ham", govde.length, "b64", z.length, "md5", require("crypto").createHash("md5").update(z).digest("hex"));
  const PAR = 4000; for(let i = 0, k = 0; i < z.length; i += PAR, k++){ console.log("@@" + k + ":" + z.slice(i, i + PAR)); if(k % 200 === 199) await bk(300); }
  console.log("BITTI", Math.round((Date.now() - t0)/1000), "sn"); })();
