// OLASILIK HARITASI (4 Ara 2026) — veri toplayici. GitHub Actions'ta calisir (test.yml, t=olasilik).
// TL paritesi olan coinlerin USDT 15dk mumlari (730 gun). Her coin icin 2 saatte bir "an" (tip 0 = tum anlar) ve
// hacim patlamali yesil 15dk mum anlari (tip 1 = sinyal ani: hacim >=3 kat, mum >= +%1,5, coin basina 6 saatte bir) orneklenir.
// Her an icin: kosullar (donem, rejim, gec kalma isareti, saatlik hacim kati, 24s bant) ve sonuclar
//   (a) hedef X / stop Y izgarasi icin "once hangisi" sayimlari + masraf sonrasi getiri toplami (24s ve 48s),
//   (b) 24 saatlik en yuksek / en dusuk / kapanis getirisi histogramlari (ham ve 24s banda bolunmus).
// Cikti: sayim tablolari gzip+base64 ("@@" satirlari); analiz yerelde tools/olasilik-analiz.cjs ile.
// Yerel deneme: SAHTE=1 node tools/olasilik.cjs  (rastgele yuruyus verisi; ag yok)
const zlib = require("zlib");
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
const SAHTE = !!process.env.SAHTE, M15 = 900e3, GUN = +(process.env.GUN || 730), ISI = 2880;
const SIMDI = Math.floor(Date.now()/M15)*M15, T0 = SIMDI - (GUN + 31)*96*M15, N = (SIMDI - T0)/M15;
// ---- izgara ve kovalar (analiz ve motor ayni tanimlari kullanir)
const HX = [.02, .03, .04, .05, .06, .08, .10, .12, .15], SY = [.02, .03, .04, .05, .06, .08, .10], UF = [96, 192], MASRAF = .003;
const VK = [.03, .045, .06, .08, .11, .15, .22];           // 24s bant (tepe/dip - 1) kova sinirlari -> 8 kova
const BK = [.7, 1.5, 3, 6];                                 // saatlik hacim kati kova sinirlari -> 5 kova
const ND = 4, NT = 2, NR = 3, NL = 3, NB = BK.length + 1, NV = VK.length + 1, NK = HX.length*SY.length*UF.length, NA = 4;
const HB = .0025, HN = 161, CN = 321, QB = .02, QN = 201, QCN = 401, HT = HN*2 + CN + QN*2 + QCN;   // histogram dilimleri
const kova = (K, v) => { let i = 0; while(i < K.length && v >= K[i]) i++; return i; };
let agir = 0;
async function J(u){ for(let i = 0; i < 6; i++){ try{ const r = await fetch(u); const w = +r.headers.get("x-mbx-used-weight-1m") || 0; agir = w; if(r.ok){ const j = await r.json(); if(w > 4200) await bk(4000); return j; }
      if(r.status === 429 || r.status === 418){ const ra = +r.headers.get("retry-after") || 20; console.log("sinir", r.status, "bekle", ra); await bk((ra + 2)*1000); continue; }
      if(r.status === 400) return null; }catch(e){} await bk(900*(i + 1)); } return null; }
let tohum = 11; const rnd = () => (tohum = (tohum*16807) % 2147483647)/2147483647;
function sahteMum(s, oy){ const o = new Float32Array(N), h = new Float32Array(N), l = new Float32Array(N), c = new Float32Array(N), q = new Float32Array(N); let p = 1 + rnd()*5, v = oy;
  for(let i = 0; i < N; i++){ v = Math.max(oy*.4, Math.min(oy*4, v*(1 + (rnd() - .5)*.2))); const r = (rnd() + rnd() + rnd() - 1.5)*v; o[i] = p; c[i] = p*(1 + r); h[i] = Math.max(o[i], c[i])*(1 + rnd()*v*.5); l[i] = Math.min(o[i], c[i])*(1 - rnd()*v*.5); q[i] = 1e4*(.3 + rnd())*(rnd() < .02 ? 6 : 1)*(1 + Math.abs(r)/v); p = c[i]; }
  return { s, o, h, l, c, q, ilk:0, son:N - 1 }; }
async function mum(s){ const o = new Float32Array(N).fill(NaN), h = new Float32Array(N), l = new Float32Array(N), c = new Float32Array(N), q = new Float32Array(N);
  let st = T0, ilk = -1, son = -1;
  for(let k = 0; k < 200; k++){ const M = await J(`${BN}/api/v3/klines?symbol=${s}&interval=15m&startTime=${st}&limit=1000`); await bk(25); if(!Array.isArray(M) || !M.length) break;
    for(const m of M){ const i = Math.round((+m[0] - T0)/M15); if(i < 0 || i >= N) continue; o[i] = +m[1]; h[i] = +m[2]; l[i] = +m[3]; c[i] = +m[4]; q[i] = +m[7]; if(ilk < 0) ilk = i; son = i; }
    st = +M[M.length - 1][0] + M15; if(M.length < 1000 || st >= SIMDI) break; }
  if(ilk < 0) return null;
  for(let i = ilk + 1; i <= son; i++) if(isNaN(o[i])){ o[i] = h[i] = l[i] = c[i] = c[i - 1]; q[i] = 0; }   // eksik mum: onceki kapanisla doldur
  return { s, o, h, l, c, q, ilk, son }; }
(async () => { const t0 = Date.now(); let S, BTC; const C = [];
  if(SAHTE){ BTC = sahteMum("BTCUSDT", .003); for(let k = 0; k < 6; k++) C.push(sahteMum("S" + k + "USDT", .004 + k*.003)); }
  else { const T = await J(`${BN}/api/v3/ticker/24hr`); if(!Array.isArray(T)){ console.log("ticker alinamadi"); process.exit(1); }
    const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol) && +x.quoteVolume > 0).map(x => x.symbol.slice(0, -3)));
    const HAR = /^(USDC|FDUSD|TUSD|EUR|PAXG|XAUT|USD1|BFUSD|RLUSD|EURI|USDE|USDP|DAI|AEUR|XUSD|USDS|WBTC|WBETH|BNSOL|BTC|ETH|BNB|USDT)$/;
    S = T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && !HAR.test(x.symbol.slice(0, -4)) && +x.quoteVolume > 0).map(x => x.symbol).sort();
    console.log("coin", S.length, "gun", GUN, "mum", N);
    BTC = await mum("BTCUSDT"); if(!BTC){ console.log("BTC yok"); process.exit(1); }
    let sira = 0; await Promise.all([0, 1, 2, 3].map(async () => { while(sira < S.length){ const s = S[sira++]; const A = await mum(s); if(!A) continue; C.push(A);
        if(C.length % 20 === 0) console.log("indirildi", C.length, "sn", Math.round((Date.now() - t0)/1000), "agirlik", agir); } })); }
  C.sort((a, b) => a.s < b.s ? -1 : 1); console.log("indirme bitti", C.length, "coin", Math.round((Date.now() - t0)/1000), "sn");
  const B = BTC.c, BP = new Float64Array(N + 1); for(let i = BTC.ilk; i <= BTC.son; i++) BP[i + 1] = BP[i] + B[i];
  // donem sinirlari: egitim = ilk %60 (ikiye bolunur), test = son %40 (son 200 gun ayri)
  const iBas = ISI + 96, iSon = N - 200, iKes = Math.round(iBas + (iSon - iBas)*.6), iYar = Math.round(iBas + (iSon - iBas)*.3), iAyi = iSon - 200*96;
  const donem = i => i < iYar ? 0 : i < iKes ? 1 : i < iAyi ? 2 : 3;
  const nHuc = ND*NT*NR*NL*NB*NV, PT = new Float64Array(nHuc*NK*NA), PN = new Float64Array(nHuc);
  const nHh = ND*NT*NR*NL*NV, HI = new Uint32Array(nHh*HT), REG = new Float64Array(6), say = [0, 0];
  const tX = new Int32Array(HX.length), tY = new Int32Array(SY.length), fY = new Float64Array(SY.length);
  function ornek(A, i, tip){ const { o, h, l, c, q, P } = A; const f = c[i], g = o[i + 1]; if(!(g > 0) || !(f > 0)) return;
    const qv24 = P[i + 1] - P[i - 95]; if(qv24 < 2e5) return;
    let l24 = Infinity, h24 = 0; for(let j = i - 95; j <= i; j++){ if(l[j] < l24) l24 = l[j]; if(h[j] > h24) h24 = h[j]; } if(!(l24 > 0)) return;
    const vol24 = h24/l24 - 1; if(!(vol24 > 0)) return;
    const b7 = B[i]/B[i - 672] - 1, bma = B[i]/((BP[i + 1] - BP[i - 1919])/1920) - 1; if(!isFinite(b7) || !isFinite(bma)) return;
    const rj = b7 > 0 && bma > 0 ? 0 : b7 <= 0 && bma <= 0 ? 2 : 1;
    const s4 = P[i + 1] - P[i - 3], nor24 = (P[i - 3] - P[i - 99])/24, k1h = nor24 > 0 ? s4/nor24 : 1;
    const gec = (f/c[i - 4] - 1 >= .06 ? 1 : 0) + (f/c[i - 16] - 1 >= .10 ? 1 : 0) + (f/c[i - 96] - 1 >= .20 ? 1 : 0) + (f/l24 - 1 >= .20 ? 1 : 0) + (k1h >= 12 ? 1 : 0);
    const d = donem(i), lf = Math.min(2, gec), bb = kova(BK, k1h), vb = kova(VK, vol24);
    // ileri bakis
    tX.fill(9999); tY.fill(9999); let kx = 0, ky = 0, mfe = -1, mae = 1;
    for(let j = i + 1; j <= i + 192; j++){ const a = h[j]/g - 1, b = l[j]/g - 1;
      while(ky < SY.length && b <= -SY[ky]){ tY[ky] = j - i; fY[ky] = Math.min(-SY[ky], o[j]/g - 1); ky++; }
      while(kx < HX.length && a >= HX[kx]){ tX[kx] = j - i; kx++; }
      if(j <= i + 96){ if(a > mfe) mfe = a; if(b < mae) mae = b; } }
    const cR = [c[i + 96]/g - 1, c[i + 192]/g - 1];
    const hc = ((((d*NT + tip)*NR + rj)*NL + lf)*NB + bb)*NV + vb; PN[hc]++; let p = hc*NK*NA;
    for(let x = 0; x < HX.length; x++) for(let y = 0; y < SY.length; y++) for(let u = 0; u < 2; u++, p += NA){ const U = UF[u]; let r;
        if(tY[y] <= U && tY[y] <= tX[x]){ PT[p + 1]++; r = fY[y]; } else if(tX[x] <= U){ PT[p]++; r = HX[x]; } else r = cR[u];
        r -= MASRAF; PT[p + 2] += r; PT[p + 3] += r*r; }
    // histogramlar
    const hh = ((((d*NT + tip)*NR + rj)*NL + lf)*NV + vb)*HT, kl = (v, n) => v < 0 ? 0 : v >= n ? n - 1 : v;
    HI[hh + kl(Math.floor(mfe/HB), HN)]++; HI[hh + HN + kl(Math.floor(-mae/HB), HN)]++; HI[hh + 2*HN + kl(Math.floor(cR[0]/HB) + 160, CN)]++;
    const q0 = hh + 2*HN + CN; HI[q0 + kl(Math.floor(mfe/vol24/QB), QN)]++; HI[q0 + QN + kl(Math.floor(-mae/vol24/QB), QN)]++; HI[q0 + 2*QN + kl(Math.floor(cR[0]/vol24/QB) + 200, QCN)]++;
    if(tip === 0){ let at = 0; for(let k = 0; k < 24; k++){ let hi = 0, lo = Infinity; for(let j = i - 4*k - 3; j <= i - 4*k; j++){ if(h[j] > hi) hi = h[j]; if(l[j] < lo) lo = l[j]; } at += (hi - lo)/c[i - 4*k]; } at /= 24;
      if(at > 0){ const X = Math.log(at), Y = Math.log(vol24); REG[0]++; REG[1] += X; REG[2] += Y; REG[3] += X*X; REG[4] += X*Y; REG[5] += Y*Y; } }
    say[tip]++; }
  C.forEach((A, si) => { const { o, c, q } = A; const P = new Float64Array(N + 1); for(let i = A.ilk; i <= A.son; i++) P[i + 1] = P[i] + q[i]; A.P = P; let sonQ = -9999; const kay = (si*5) % 8;
    for(let i = Math.max(A.ilk + ISI, iBas); i <= Math.min(A.son - 193, iSon - 1); i++){
      if(i % 8 === kay) ornek(A, i, 0);
      const nor = (P[i] - P[i - 20])/20; if(nor > 0 && o[i] > 0 && q[i]/nor >= 3 && c[i]/o[i] - 1 >= .015){ if(i - sonQ >= 24){ ornek(A, i, 1); sonQ = i; } } }
    A.o = A.h = A.l = A.c = A.q = A.P = null; });
  console.log("ornek", JSON.stringify(say), Math.round((Date.now() - t0)/1000), "sn");
  const bas = JSON.stringify({ T0, M15, GUN, N, iBas, iYar, iKes, iAyi, iSon, coin:C.length, HX, SY, UF, MASRAF, VK, BK, ND, NT, NR, NL, NB, NV, NK, NA, HB, HN, CN, QB, QN, QCN, HT, say, REG:[...REG] });
  const b1 = Buffer.from(new Float32Array(PT).buffer), b2 = Buffer.from(new Float32Array(PN).buffer), b3 = Buffer.from(HI.buffer), bb = Buffer.from(bas), u = Buffer.alloc(16);
  u.writeUInt32LE(bb.length, 0); u.writeUInt32LE(b1.length, 4); u.writeUInt32LE(b2.length, 8); u.writeUInt32LE(b3.length, 12);
  const z = zlib.gzipSync(Buffer.concat([u, bb, b1, b2, b3]), { level:9 }).toString("base64");
  console.log("boyut b64", z.length, "md5", require("crypto").createHash("md5").update(z).digest("hex"));
  if(process.env.CIKTI){ require("fs").writeFileSync(process.env.CIKTI, z.match(/.{1,4000}/g).map((s, k) => "@@" + k + ":" + s).join("\n")); }
  else { const PAR = 4000; for(let i = 0, k = 0; i < z.length; i += PAR, k++){ console.log("@@" + k + ":" + z.slice(i, i + PAR)); if(k % 200 === 199) await bk(300); } }
  console.log("BITTI", Math.round((Date.now() - t0)/1000), "sn"); })();
