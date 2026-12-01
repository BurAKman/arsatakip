// GECICI tur 3: kilitli kurallar, sinir temizligi, gun blogu guven araligi. node tools/uzman3.js bist|kripto
const fs = require("fs"), MOD = process.argv[2] || "bist", UA = { headers:{ "User-Agent":"Mozilla/5.0" } }, bekle = ms => new Promise(r => setTimeout(r, ms));
const AYAR = { bist:{ M:.003, HED:[.03, .05, .08, .12], STP:[.05, .08, 9], SURE:[5, 10, 20], VUR:[20, 1.5], STD:[.05, .05, 10], BOL:"2024-12-01" },
  kripto:{ M:.0075, HED:[.05, .1, .2, .5], STP:[.08, .15, .25, 9], SURE:[3, 7, 14, 30], VUR:[30, 2], STD:[.05, .08, 7], BOL:"2025-07-15" },
  kripto4s:{ M:.0075, HED:[.03, .05, .1, .2], STP:[.05, .1, 9], SURE:[6, 18, 42], VUR:[42, 1.5], STD:[.05, .05, 18], BOL:null } }[MOD];
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, p = (v, d = 1) => isFinite(v) ? (v > 0 ? "+" : "") + (v*100).toFixed(d) + "%" : "  -  ";

// ---------- VERI ----------
async function yh(s){ for(let d = 0; d < 3; d++){ try{ const r = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=1d&range=5y`, UA)).json(), x = r.chart.result[0], q = x.indicators.quote[0];
  return x.timestamp.map((t, i) => ({ t:t*1000, o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i], v:(q.volume[i] || 0)*q.close[i] })).filter(k => k.c && k.o && k.h && k.l); }catch(e){ await bekle(800); } } return null; }
async function bistListe(){ const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ filter:[{ left:"type", operation:"equal", right:"stock" }], markets:["turkey"], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 700] }) });
  return ((await r.json())?.data || []).map(x => x.d[0]).filter(k => /^[A-Z0-9]{3,6}$/.test(k)); }
async function bn(sym, iv, sayfa){ let son = null, T = []; for(let s = 0; s < sayfa; s++){ let j = null; for(let d = 0; d < 3 && !j; d++){ try{ const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&limit=1000${son ? "&endTime=" + son : ""}`); j = r.ok ? await r.json() : []; }catch(e){ await bekle(500); } }
  if(!j?.length) break; T = j.map(k => ({ t:k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[7] })).concat(T); son = j[0][0] - 1; if(j.length < 1000) break; } return T.length ? T.slice(0, -1) : null; } // son (bitmemis) mumu at
const anah = t => MOD === "bist" ? new Date(t + 3*3600e3).toISOString().slice(0, 10) : t;
const D_ = D => { const IX = D.S0, II = hazirla(IX); D.__REJIM = new Map(IX.map((k, i) => [anah(k.t), k.c > II.s50[i]])); return D; };
async function veri(){ const D = {}; let L, getir; if(process.env.SENTETIK){ for(let s = 0; s < 30; s++){ let c = 100; D["S" + s] = Array.from({ length:800 }, (_, i) => { const o = c; c *= Math.exp((Math.random() - .5)*.06); return { t:Date.parse("2023-12-01") + i*864e5, o, h:Math.max(o, c)*1.01, l:Math.min(o, c)*.99, c, v:3e7*(.5 + Math.random()*(Math.random() < .05 ? 8 : 1)) }; }); } return D_(D); }
  if(MOD === "bist"){ L = await bistListe(); getir = s => yh(s + ".IS"); }
  else { const h = fs.readFileSync("index.html", "utf8"), m = h.match(/RD_MIDAS_LISTE = new Set\("([^"]+)"/), es = { MANTRA:"OM", BEAMX:"BEAM" };
    L = m[1].split(",").filter(b => !/^(USDT|USDC|PYUSD|FDUSD|TUSD|DAI|EURI|USD1|PAXG|XAUT|BFUSD|USDE)$/.test(b)).map(b => es[b] || b); getir = b => bn(b + "USDT", MOD === "kripto" ? "1d" : "4h", MOD === "kripto" ? 1 : 2); }
  const q = [...L]; await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const s = q.shift(); const K = await getir(s); if(K && K.length > 260) D[s] = K; await bekle(100); } }));
  const IX = MOD === "bist" ? await yh("XU100.IS") : await bn("BTCUSDT", MOD === "kripto" ? "1d" : "4h", MOD === "kripto" ? 1 : 2); const II = hazirla(IX); D.__REJIM = new Map(IX.map((k, i) => [anah(k.t), k.c > II.s50[i]])); return D; }

// ---------- GOSTERGELER ----------
function hazirla(K){ const n = K.length, c = K.map(k => k.c), A = f => new Array(n).fill(NaN), sma = (x, w) => { const r = A(); let s = 0; for(let i = 0; i < n; i++){ s += x[i]; if(i >= w) s -= x[i - w]; if(i >= w - 1) r[i] = s/w; } return r; };
  const ema = (x, w) => { const r = A(), a = 2/(w + 1); let e = x[0]; for(let i = 0; i < n; i++){ e = i ? a*x[i] + (1 - a)*e : x[0]; r[i] = e; } return r; };
  const rsi = w => { const r = A(); let g = 0, l = 0; for(let i = 1; i < n; i++){ const d = c[i] - c[i - 1], G = Math.max(d, 0), L = Math.max(-d, 0); if(i <= w){ g += G/w; l += L/w; } else { g = (g*(w - 1) + G)/w; l = (l*(w - 1) + L)/w; } if(i >= w) r[i] = l === 0 ? 100 : 100 - 100/(1 + g/l); } return r; };
  const tr = K.map((k, i) => i ? Math.max(k.h - k.l, Math.abs(k.h - K[i - 1].c), Math.abs(k.l - K[i - 1].c)) : k.h - k.l);
  const s20 = sma(c, 20), sd = A(); for(let i = 19; i < n; i++){ let q = 0; for(let j = i - 19; j <= i; j++) q += (c[j] - s20[i])**2; sd[i] = Math.sqrt(q/20); }
  const bbw = s20.map((m, i) => 4*sd[i]/m), e12 = ema(c, 12), e26 = ema(c, 26), macd = e12.map((v, i) => v - e26[i]), sig = ema(macd, 9);
  const v = K.map(k => k.v), HI = K.map(k => k.h), LO = K.map(k => k.l), vA20 = A(), vA10 = A(), vA60 = A(), hh20 = A(), ll20 = A(), hh250 = A(), bbwMin = A(), nr7 = A();
  for(let i = 1; i < n; i++){ const W = (a, w, f) => { let r = f === "max" ? -Infinity : f === "min" ? Infinity : 0; for(let j = Math.max(0, i - w); j < i; j++) r = f === "max" ? Math.max(r, a[j]) : f === "min" ? Math.min(r, a[j]) : r + a[j]/w; return r; };
    if(i >= 60){ vA20[i] = W(v, 20); vA10[i] = W(v, 10); vA60[i] = W(v, 60); hh20[i] = W(HI, 20, "max"); ll20[i] = W(LO, 20, "min"); }
    if(i >= 250) hh250[i] = W(c, 250, "max"); if(i >= 140){ let m = Infinity; for(let j = i - 119; j <= i; j++) m = Math.min(m, bbw[j]); bbwMin[i] = m; }
    if(i >= 7){ let m = Infinity; for(let j = i - 6; j < i; j++) m = Math.min(m, K[j].h - K[j].l); nr7[i] = (K[i].h - K[i].l) < m ? 1 : 0; } }
  return { c, s5:sma(c, 5), s20, s50:sma(c, 50), s200:sma(c, 200), r2:rsi(2), r14:rsi(14), atr:sma(tr, 14), bbU:s20.map((m, i) => m + 2*sd[i]), bbL:s20.map((m, i) => m - 2*sd[i]), bbw, bbwMin, macd, sig, vA20, vA10, vA60, hh20, ll20, hh250, nr7 }; }
// ---------- UZMAN YONTEMLERI (hepsi i gunu kapanisinda bilinenle) ----------
// ================= TUR 3 =================
const M = AYAR.M, BOL = Date.parse(MOD === "bist" ? "2024-12-01" : "2025-07-15"), med = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : NaN; };
const kotu5 = A => { const z = [...A].sort((a, b) => a - b); return ort(z.slice(0, Math.max(1, Math.floor(z.length*.05)))); };
let tohum = 7; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
// gun blogu bootstrap: G = Map(gun -> deger), blok 20 gun
function gA(G, B = 20, N = 2000){ const g = [...G.keys()].sort((a, b) => a - b), v = g.map(k => G.get(k)), n = v.length; if(n < 10) return [NaN, NaN]; const R = [];
  for(let r = 0; r < N; r++){ let s = 0, c = 0; while(c < n){ const b = Math.floor(rnd()*n); for(let j = 0; j < B && c < n; j++, c++) s += v[(b + j) % n]; } R.push(s/n); } R.sort((a, b) => a - b); return [R[Math.floor(N*.025)], R[Math.floor(N*.975)]]; }
// hedef/sure cikisi (+ secenekler). Donus: { r (net), hit, tCik (cikis zamani), tepe }
function hs(K, i, hed, H, o = {}){ const e = K[i + 1].o, T = e*(1 + hed), S = o.stop ? e*(1 - o.stop) : -1; let tepe = 0;
  for(let j = i + 1; j <= i + H && j < K.length; j++){ const k = K[j];
    if(j > i + 1 && k.o <= S) return { r:k.o/e - 1 - M, hit:0, tCik:k.t, tepe }; if(j > i + 1 && k.o >= T) return { r:k.o/e - 1 - M, hit:1, tCik:k.t, tepe };
    if(k.l <= S) return { r:-o.stop - M, hit:0, tCik:k.t, tepe }; tepe = Math.max(tepe, k.h/e - 1); if(k.h >= T) return { r:hed - M, hit:1, tCik:k.t, tepe };
    if(o.gun3 && j === i + 3 && k.c < e && K[j + 1]) return { r:K[j + 1].o/e - 1 - M, hit:0, tCik:K[j + 1].t, tepe }; }
  const j = Math.min(i + H, K.length - 1); return { r:K[j].c/e - 1 - M, hit:0, tCik:K[j].t, tepe }; }
// vurgun cikislari. cap 120 mum
function vc(K, I, i, tur, H0){ const e = K[i + 1].o, n = K.length, cap = Math.min(n - 1, i + 120), lvl = I.hh250[i]; let tepe = 0;
  if(tur === "tut"){ const j = Math.min(n - 1, i + H0); for(let q = i + 1; q <= j; q++) tepe = Math.max(tepe, K[q].h/e - 1); return { r:K[j].c/e - 1 - M, tCik:K[j].t, tepe, gun:j - i }; }
  if(tur === "atr"){ let st = e - 2*I.atr[i], hc = 0; for(let j = i + 1; j <= cap; j++){ const k = K[j]; if(j > i + 1 && k.o <= st) return { r:k.o/e - 1 - M, tCik:k.t, tepe, gun:j - i }; if(k.l <= st) return { r:st/e - 1 - M, tCik:k.t, tepe, gun:j - i };
      tepe = Math.max(tepe, k.h/e - 1); hc = Math.max(hc, k.c); st = Math.max(st, hc - 3*I.atr[j]); } return { r:K[cap].c/e - 1 - M, tCik:K[cap].t, tepe, gun:cap - i }; }
  if(tur === "basarisiz"){ for(let j = i + 1; j < cap; j++){ const k = K[j]; tepe = Math.max(tepe, k.h/e - 1); let dip = Infinity; for(let q = j - 10; q < j; q++) dip = Math.min(dip, K[q].l);
      if((j <= i + 3 && k.c < lvl) || (j > i + 3 && k.c < dip)) return { r:K[j + 1].o/e - 1 - M, tCik:K[j + 1].t, tepe, gun:j + 1 - i }; } return { r:K[cap].c/e - 1 - M, tCik:K[cap].t, tepe, gun:cap - i }; } }
const yari = (K, i, tCik) => K[i + 1].t >= BOL ? "S" : tCik < BOL ? "E" : null; // sinirdan tasan egitim islemi atilir
const satir = (ad, A, ek = "") => `${ad.padEnd(46)} n${String(A.length).padEnd(6)} isabet %${(ort(A.map(x => x.hit ?? 0))*100).toFixed(0).padStart(3)}  net ${p(ort(A.map(x => x.r)), 2).padStart(7)}  medyan ${p(med(A.map(x => x.r))).padStart(7)}  en kotu %5 ${p(kotu5(A.map(x => x.r))).padStart(7)}${ek}`;
(async () => { const t0 = Date.now(), D = await veri(), REJ = D.__REJIM; delete D.__REJIM; const H = Object.keys(D);
  console.log(`MOD ${MOD} · ${H.length} sembol · ayrim ${new Date(BOL).toISOString().slice(0, 10)} (egitim islemi sinirdan once KAPANMIS olmali) · maliyet %${M*100}`);
  const PI = {}; for(const s of H) PI[s] = hazirla(D[s]); const gun = t => Math.floor((t + 3*3600e3)/864e5);
  // sembol kapsam raporu
  const ilk = H.map(s => D[s][0].t).sort((a, b) => a - b); console.log(`kapsam: sembollerin ilk mum tarihi medyani ${new Date(med(ilk)).toISOString().slice(0, 10)} · rejim eslesme ${(H.reduce((a, s) => a + D[s].filter(k => REJ.has(anah(k.t))).length, 0)/H.reduce((a, s) => a + D[s].length, 0)*100).toFixed(1)}%`);
  if(MOD === "bist"){
    // XU100 60 seans getirisi tarih -> deger
    const XU = process.env.SENTETIK ? D[H[0]] : await yh("XU100.IS"), XR = new Map(XU.map((k, i) => [anah(k.t), i >= 61 ? XU[i - 1].c/XU[i - 61].c - 1 : NaN]));
    // ---- A) KIRILIM ADAYLARI + SIRALAMA ----
    const GUN = new Map(); // gun -> aday listesi
    for(const s of H){ const K = D[s], I = PI[s]; for(let i = 260; i < K.length - 22; i++){ const k = K[i]; if(!(I.vA20[i] >= 2e7) || k.c > 350) continue; if(!(k.c > I.hh250[i] && k.v > 1.5*I.vA20[i])) continue;
      const dolmadi = K[i + 1].o >= k.c*1.095 || K[i + 1].o > 350; const R8 = hs(K, i, .08, 20), R12 = hs(K, i, .12, 20), yr = yari(K, i, Math.max(R8.tCik, K[i + 20].t)); if(!yr) continue;
      let r10 = [Infinity, -Infinity], r40 = [Infinity, -Infinity]; for(let q = i - 10; q < i; q++){ r10[0] = Math.min(r10[0], K[q].l); r10[1] = Math.max(r10[1], K[q].h); } for(let q = i - 50; q < i - 10; q++){ r40[0] = Math.min(r40[0], K[q].l); r40[1] = Math.max(r40[1], K[q].h); }
      const vm = med(K.slice(i - 20, i).map(x => x.v)); (GUN.get(gun(k.t)) || GUN.set(gun(k.t), []).get(gun(k.t))).push({ s, yr, dolmadi, R8, R12, rs:K[i - 1].c/K[i - 61].c - 1 - (XR.get(anah(K[i - 1].t)) ?? NaN), sik:((r10[1] - r10[0])/K[i - 1].c)/((r40[1] - r40[0])/K[i - 11].c), hac:k.v/vm, uz:(k.c - I.hh250[i])/I.atr[i - 1] }); } }
    const sirala = { "hepsi (gunun tum adaylari = rastgele beklenti)":null, "goreli guc 60 (yuksek once)":x => -x.rs, "taban sikiligi (dar once)":x => x.sik, "hacim kati (yuksek once)":x => -x.hac, "uzama (az once)":x => x.uz,
      "goreli guc + sikilik (yuzdelik ort.)":"kombo" };
    console.log(`\n=== A) BIST 1 yillik zirve + hacim kirilimi · aday gunu ${GUN.size} · gunluk aday medyani ${med([...GUN.values()].map(a => a.length))} · sabah tavandan/pahali acilan "dolmadi" sayilir (yerine baskasi alinmaz) ===`);
    for(const [hk, hn] of [["R8", "+%8 / 20 seans, stopsuz"], ["R12", "+%12 / 20 seans, stopsuz"]]) for(const N of [3, 5]){ console.log(`\n-- ilk ${N} · ${hn} --`);
      for(const [ad, f] of Object.entries(sirala)){ for(const Y of ["E", "S"]){ const T = [], fark = new Map(), aksam = []; let gecer = 0;
          for(const [g, L0] of GUN){ const L = L0.filter(x => x.yr === Y && isFinite(x.rs) && isFinite(x.sik)); if(!L.length) continue; let sec;
            if(f === null) sec = L; else if(f === "kombo"){ const rk = (k, ters) => { const z = [...L].sort((a, b) => ters ? b[k] - a[k] : a[k] - b[k]); return new Map(z.map((x, j) => [x, j/Math.max(1, z.length - 1)])); }, a = rk("rs", true), b = rk("sik", false); sec = [...L].sort((x, y) => (a.get(x) + b.get(x)) - (a.get(y) + b.get(y))).slice(0, N); }
            else sec = [...L].sort((a, b) => f(a) - f(b)).slice(0, N);
            const al = sec.filter(x => !x.dolmadi); if(!al.length) continue; al.forEach(x => T.push(x[hk])); const gm = ort(al.map(x => x[hk].r)), tm = ort(L.filter(x => !x.dolmadi).map(x => x[hk].r)); fark.set(g, gm - tm);
            const h = ort(al.map(x => x[hk].hit)); aksam.push(h >= .6 ? 1 : 0); }
          const ci = gA(fark); console.log(satir(`${Y === "E" ? "egitim" : "SINAV "} ${ad}`, T, `  | gunun ortalamasina fark ${p(ort([...fark.values()]), 2)} [%95 ${p(ci[0], 2)}, ${p(ci[1], 2)}]  | aksamlarin %${(ort(aksam)*100).toFixed(0)}'inde secilenlerin >=%60'i tuttu (${aksam.length} aksam)`)); } } }
  }
  if(MOD === "kripto"){
    // ---- B) RSI2 < 5 + BTC rejimi: ayni girislerde 3 koruma kolu; kontrol = ayni gun rejim acik tum uygun coinler ayni cikisla ----
    const KOL = { "stopsuz +%5/7g":o => o, "-%25 stop +%5/7g":o => ({ ...o, stop:.25 }), "3. gun zarardaysa cik +%5/7g":o => ({ ...o, gun3:true }) };
    for(const [ad, fo] of Object.entries(KOL)){ for(const Y of ["E", "S"]){ const T = [], GS = new Map(), GK = new Map();
        for(const s of H){ const K = D[s], I = PI[s]; for(let i = 260; i < K.length - 9; i++){ const k = K[i]; if(!(I.vA20[i] >= 5e5) || REJ.get(anah(k.t)) !== true) continue; const R = hs(K, i, .05, 7, fo({})), yr = yari(K, i, R.tCik); if(yr !== Y) continue;
          const g = gun(k.t); (GK.get(g) || GK.set(g, []).get(g)).push(R.r); if(I.r2[i] < 5){ T.push(R); (GS.get(g) || GS.set(g, []).get(g)).push(R.r); } } }
        const fark = new Map([...GS].map(([g, a]) => [g, ort(a) - ort(GK.get(g))])), sm = new Map([...GS].map(([g, a]) => [g, ort(a)])), ci = gA(fark), ci2 = gA(sm);
        console.log(satir(`${Y === "E" ? "egitim" : "SINAV "} RSI2<5+rejim ${ad}`, T, `  | gun ort. net ${p(ort([...sm.values()]), 2)} [%95 ${p(ci2[0], 2)}, ${p(ci2[1], 2)}] · ayni gun kontrole fark ${p(ort([...fark.values()]), 2)} [${p(ci[0], 2)}, ${p(ci[1], 2)}] · ${GS.size} gun`)); } }
    // GPT deneyi: rejim KAPALI, coin 20g getirisi BTC'den yuksek, dun RSI2<5, bugun kapanis dunku yuksegi asti
    const BT = D.BTC || D[H[0]], BTi = new Map(BT.map((k, i) => [k.t, i]));
    for(const Y of ["E", "S"]){ const T = [], GS = new Map(), GK = new Map();
      for(const s of H){ const K = D[s], I = PI[s]; for(let i = 260; i < K.length - 9; i++){ const k = K[i]; if(!(I.vA20[i] >= 5e5) || REJ.get(anah(k.t)) !== false) continue; const R = hs(K, i, .05, 7), yr = yari(K, i, R.tCik); if(yr !== Y) continue; const g = gun(k.t);
        (GK.get(g) || GK.set(g, []).get(g)).push(R.r); const b = BTi.get(k.t); if(b == null || b < 21) continue;
        if(I.r2[i - 1] < 5 && k.c > K[i - 1].h && k.c/K[i - 20].c > BT[b].c/BT[b - 20].c){ T.push(R); (GS.get(g) || GS.set(g, []).get(g)).push(R.r); } } }
      const fark = new Map([...GS].map(([g, a]) => [g, ort(a) - ort(GK.get(g))])), ci = gA(fark); console.log(satir(`${Y === "E" ? "egitim" : "SINAV "} REJIM KAPALI: guclu coin tepki teyidi +%5/7g`, T, `  | ayni gun kontrole fark ${p(ort([...fark.values()]), 2)} [${p(ci[0], 2)}, ${p(ci[1], 2)}] · ${GS.size} gun`)); }
    const bi = BT.length - 1, bI = hazirla(BT); console.log(`\nBUGUN: BTC ${BT[bi].c.toFixed(0)} $ · 50 gunluk ort. ${bI.s50[bi].toFixed(0)} $ → rejim ${BT[bi].c > bI.s50[bi] ? "ACIK" : "KAPALI"} · son 60 gunde acik gun orani %${(BT.slice(-60).filter((k, j) => k.c > bI.s50[bi - 59 + j]).length/60*100).toFixed(0)}`); }
  // ---- C) VURGUN: 1 yillik (250 mum) zirve + 1,5x hacim kirilimi, uc cikis + tut ----
  const H0 = MOD === "bist" ? 20 : 30, ESIK = MOD === "bist" ? [.5, 1] : [1, 2]; console.log(`\n=== C) VURGUN cikislari · ayni kirilim girisleri · 'tut' = ${H0} mum tut kapanista cik · ATR = 2 ATR ilk stop, en yuksek kapanis - 3 ATR iz · basarisiz = 3 mumda seviye alti ya da 10 mum dibi kirilirsa ===`);
  for(const tur of ["tut", "atr", "basarisiz"]) for(const Y of ["E", "S"]){ const T = [], G = new Map(), Q = new Map();
    for(const s of H){ const K = D[s], I = PI[s]; for(let i = 260; i < K.length - 2; i++){ const k = K[i]; if(!(I.vA20[i] >= (MOD === "bist" ? 2e7 : 5e5)) || (MOD === "bist" && k.c > 350)) continue; if(!(k.c > I.hh250[i] && k.v > 1.5*I.vA20[i])) continue; if(MOD === "bist" && K[i + 1].o >= k.c*1.095) continue; if(i + H0 >= K.length) continue;
      const R = vc(K, I, i, tur, H0); if(!R || R.tCik == null) continue; const yr = yari(K, i, R.tCik); if(yr !== Y) continue; T.push(R); const g = gun(k.t); (G.get(g) || G.set(g, []).get(g)).push(R.r); const c = Math.floor(gun(k.t)/91); Q.set(c, Math.max(Q.get(c) ?? -1, R.r)); } }
    const ci = gA(new Map([...G].map(([g, a]) => [g, ort(a)])));
    console.log(satir(`${Y === "E" ? "egitim" : "SINAV "} ${tur}`, T, `  | gun ort. [%95 ${p(ci[0], 2)}, ${p(ci[1], 2)}] · elde kalan >= +%${ESIK[0]*100}: %${(ort(T.map(x => x.r >= ESIK[0] ? 1 : 0))*100).toFixed(1)} · >= +%${ESIK[1]*100}: %${(ort(T.map(x => x.r >= ESIK[1] ? 1 : 0))*100).toFixed(2)} · acikken +%${ESIK[1]*100} gordu: %${(ort(T.map(x => x.tepe >= ESIK[1] ? 1 : 0))*100).toFixed(2)} · ort. ${ort(T.map(x => x.gun)).toFixed(0)} mum · 3 aylik donemlerin %${(ort([...Q.values()].map(v => v >= ESIK[1] ? 1 : 0))*100).toFixed(0)}'inde en az bir +%${ESIK[1]*100} kapanmis islem`)); }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
