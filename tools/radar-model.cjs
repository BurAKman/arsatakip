// GECICI: RADAR OLASILIK MODELI testi. Soru: hangi coin, hangi anda "+%7'ye -%7'den once" degme ihtimali yuksek? (Midas, %0,75 gidis-donus maliyet)
// Veri: Binance TR evreni, 1 saatlik mum, ~240 gun. Ornek: her 3 saatte bir, her coin. Giris: sonraki mumun acilisi. Cikis: +%7 limit / -%7 / 96 saat (ayni mumda ikisi: zarar).
// Egitim: ilk %60 zaman, 4 gun ara, test: son %40. Model: gradient boosting (botun gbEgit'i) + lojistik. Esikler EGITIM tahminlerinden belirlenir (sizinti yok).
const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H1 = 36e5, GUN = 240, MAL = .75;
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-", yz = v => (v*100).toFixed(1) + "%";
const sigm = z => 1/(1 + Math.exp(-z)); let tohum = 7; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648; Math.random = rnd;
async function j(u, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
function gbEgit(X, y, o = {}){ const T = o.T || 120, D = o.d || 3, lr = o.lr || .07, minY = o.minY || 60, KB = 24, N = X.length, F = X[0].length, lam = 2;
  const kes = []; for(let f = 0; f < F; f++){ const v = X.map(r => r[f]).sort((a, b) => a - b), e = []; for(let q = 1; q < KB; q++){ const t = v[Math.floor(N*q/KB)]; if(!e.length || t > e[e.length - 1]) e.push(t); } kes.push(e); }
  const B = new Uint8Array(N*F); X.forEach((r, k) => r.forEach((v, f) => { const e = kes[f]; let lo = 0, hi = e.length; while(lo < hi){ const m = (lo + hi) >> 1; if(v > e[m]) lo = m + 1; else hi = m; } B[k*F + f] = lo; }));
  const p0 = Math.min(.99, Math.max(.01, y.reduce((a, b) => a + b, 0)/N)), F0 = Math.log(p0/(1 - p0)), z = new Float64Array(N).fill(F0), agac = [], kaz = new Float64Array(F);
  for(let t = 0; t < T; t++){ const g = new Float64Array(N), h = new Float64Array(N); for(let k = 0; k < N; k++){ const p = sigm(z[k]); g[k] = y[k] - p; h[k] = Math.max(1e-6, p*(1 - p)); }
    const dugum = []; const kur = (idx, der) => { let G = 0, H = 0; for(const k of idx){ G += g[k]; H += h[k]; } const yer = dugum.length; dugum.push(null);
      if(der >= D || idx.length < 2*minY){ dugum[yer] = [-1, G/(H + lam)]; return yer; }
      let en = null; const temel = G*G/(H + lam);
      for(let f = 0; f < F; f++){ const nb = kes[f].length + 1, hg = new Float64Array(nb), hh = new Float64Array(nb), hn = new Int32Array(nb); for(const k of idx){ const b = B[k*F + f]; hg[b] += g[k]; hh[b] += h[k]; hn[b]++; }
        let gl = 0, hl = 0, nl = 0; for(let b = 0; b < nb - 1; b++){ gl += hg[b]; hl += hh[b]; nl += hn[b]; if(nl < minY || idx.length - nl < minY) continue; const gr = G - gl, hr = H - hl, kz = gl*gl/(hl + lam) + gr*gr/(hr + lam) - temel; if(!en || kz > en.kz) en = { f, b, kz }; } }
      if(!en || en.kz <= 1e-6){ dugum[yer] = [-1, G/(H + lam)]; return yer; }
      kaz[en.f] += en.kz; const L = [], R = []; for(const k of idx) (B[k*F + en.f] <= en.b ? L : R).push(k);
      const sol = kur(L, der + 1), sag = kur(R, der + 1); dugum[yer] = [en.f, kes[en.f][en.b], sol, sag]; return yer; };
    // her agac orneklerin %80'iyle (asiri ezberi azaltir)
    const oran = N > 30000 ? .5 : N > 12000 ? .65 : .8, idx = []; for(let k = 0; k < N; k++) if(Math.random() < oran) idx.push(k); kur(idx, 0);
    const a = dugum.map(d => d[0] === -1 ? [-1, +(d[1]*lr).toFixed(5)] : [d[0], +d[1].toFixed(5), d[2], d[3]]); agac.push(a);
    for(let k = 0; k < N; k++) z[k] += gbAgac(a, X[k]); }
  return { agac, F0:+F0.toFixed(5), onemG:[...kaz].map(v => +v.toFixed(2)) }; }
const gbAgac = (a, x) => { let n = 0; for(let q = 0; q < 12; q++){ const d = a[n]; if(d[0] === -1) return d[1]; n = x[d[0]] <= d[1] ? d[2] : d[3]; } return 0; };
const gbTahmin = (Mo, x) => { let z = Mo.F0; for(const a of Mo.agac) z += gbAgac(a, x); return sigm(z); };
function lojistik(X, y, ep = 120){ const m = X[0].length, w = new Float64Array(m), mw = new Float64Array(m), vw = new Float64Array(m); let b = 0, mb = 0, vb = 0, t = 0; const lr = .03, l2 = 1e-3, bs = 256, N = X.length, idx = [...Array(N).keys()];
  for(let e = 0; e < ep; e++){ for(let i = N - 1; i > 0; i--){ const j = Math.floor(Math.random()*(i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for(let s = 0; s < N; s += bs){ const gw = new Float64Array(m); let gb = 0; const E = Math.min(N, s + bs);
      for(let q = s; q < E; q++){ const k = idx[q], x = X[k]; let z = b; for(let f = 0; f < m; f++) z += w[f]*x[f]; const d = sigm(z) - y[k]; for(let f = 0; f < m; f++) gw[f] += d*x[f]; gb += d; }
      t++; const nb = E - s; for(let f = 0; f < m; f++){ const g = gw[f]/nb + l2*w[f]; mw[f] = .9*mw[f] + .1*g; vw[f] = .999*vw[f] + .001*g*g; w[f] -= lr*(mw[f]/(1 - .9**t))/(Math.sqrt(vw[f]/(1 - .999**t)) + 1e-8); }
      const g = gb/nb; mb = .9*mb + .1*g; vb = .999*vb + .001*g*g; b -= lr*(mb/(1 - .9**t))/(Math.sqrt(vb/(1 - .999**t)) + 1e-8); } }
  return { w:[...w], b }; }
const BAR = [[.03, .03], [.04, .04], [.03, .07], [.04, .07], [.05, .05], [.07, .07], [.10, .10], [.03, .10]], BAD = BAR.map(([a, b]) => `+${a*100}/-${b*100}`);
const AD = ["m1", "m4", "m24", "m72", "m168", "hacim2s", "hacim24s", "oyn24", "oyn168", "tepedenDusus7g", "diptenYuk7g", "konum30g", "aliciPay6s", "log24sHacim", "btc4s", "btc24s", "btcOrt50g", "yasGun", "saat", "gun", "kendiIsabet", "radarErken", "btcGoreli24", "aralik24", "islemSayisi2s", "trPrim", "trPrim4sDeg", "trPrim24sDeg", "tryVar"];
function dayBoot(R, B = 1500){ const G = {}; for(const x of R){ (G[x.g] ||= []).push(x.n); } const K = Object.keys(G), M = K.map(k => ort(G[k])), W = K.map(k => G[k].length); const m0 = ort(M); const S = []; for(let b = 0; b < B; b++){ let s = 0; for(let k = 0; k < K.length; k++) s += M[Math.floor(rnd()*K.length)]; S.push(s/K.length); } S.sort((a, b) => a - b); return { m:m0, lo:S[Math.floor(B*.025)], hi:S[Math.floor(B*.975)], gun:K.length }; }
(async () => { const t0 = Date.now(), SON = Math.floor(Date.now()/H1)*H1, BAS = SON - GUN*864e5;
  let TRL; try{ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(); TRL = r[0].veri.L; }catch(e){ console.log("TR evreni yok"); return; }
  const EI = await j(`${BN}/api/v3/exchangeInfo?permissions=SPOT`); const TRYS = new Set(EI.symbols.filter(x => x.quoteAsset === "TRY" && x.status === "TRADING").map(x => x.symbol));
  const UT = new Map(); { let s2 = BAS; while(s2 < SON){ const r = await j(`${BN}/api/v3/klines?symbol=USDTTRY&interval=1h&startTime=${s2}&limit=1000`); if(!r.length) break; for(const m of r) UT.set(+m[0], +m[4]); s2 = +r[r.length - 1][0] + H1; if(r.length < 1000) break; } }
  const SY = TRL.filter(b => !/^(USDT|USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)$/.test(b)), D = {}, q = ["BTC", ...SY.filter(b => b !== "BTC")];
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const b = q.shift(), K = { t:[], o:[], h:[], l:[], c:[], v:[], n:[], tb:[] }; let s = BAS;
      try{ const f = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=1d&startTime=0&limit=1`); K.ilk = +f?.[0]?.[0] || BAS;
        while(s < SON){ const r = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=1h&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r){ if(+m[6] >= Date.now()) break; K.t.push(+m[0]); K.o.push(+m[1]); K.h.push(+m[2]); K.l.push(+m[3]); K.c.push(+m[4]); K.v.push(+m[7]); K.n.push(+m[8]); K.tb.push(+m[10]); } s = +r[r.length - 1][0] + H1; if(r.length < 1000) break; await bekle(30); } }catch(e){ continue; }
      if(K.t.length > 300){ D[b] = K; if(TRYS.has(b + "TRY")){ try{ const P = new Map(); let s2 = BAS; while(s2 < SON){ const r = await j(`${BN}/api/v3/klines?symbol=${b}TRY&interval=1h&startTime=${s2}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r) P.set(+m[0], +m[4]); s2 = +r[r.length - 1][0] + H1; if(r.length < 1000) break; await bekle(30); } if(P.size > 100) K.tr = P; }catch(e){} } } } }));
  const BT = D.BTC; if(!BT){ console.log("BTC yok"); return; } const bix = new Map(BT.t.map((t, i) => [t, i])); console.log(`veri ${Object.keys(D).length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const S = [];   // ornekler
  for(const [b, K] of Object.entries(D)){ if(b === "BTC") continue; const n = K.t.length, c = K.c, lr = [0]; for(let i = 1; i < n; i++) lr.push(Math.log(c[i]/c[i - 1]));
    const sd = (a, z) => { let m = 0; for(let k = a; k < z; k++) m += lr[k]; m /= (z - a); let v = 0; for(let k = a; k < z; k++) v += (lr[k] - m)**2; return Math.sqrt(v/(z - a)); };
    const gecmis = [];   // [bitisZamani, y]
    for(let i = 170; i + 97 < n; i += 3){ const t = K.t[i]; const w0 = Math.max(0, i - 719); if(K.t[i] - K.t[i - 168] !== 168*H1) continue; const bi = bix.get(t); if(bi == null || bi < 1200) continue;
      let qv = 0, tb = 0, n2 = 0, n24 = 0; for(let k = i - 23; k <= i; k++){ qv += K.v[k]; n24 += K.n[k]; } for(let k = i - 5; k <= i; k++) tb += K.tb[k]; const q6 = K.v.slice(i - 5, i + 1).reduce((a, x) => a + x, 0); n2 = K.n[i] + K.n[i - 1];
      if(qv < 1e6) continue; const yas = (t - K.ilk)/864e5; if(yas < 2) continue;
      let hh = 0, ll = Infinity, h30 = 0, l30 = Infinity, h24 = 0, l24 = Infinity; for(let k = i - 167; k <= i; k++){ hh = Math.max(hh, K.h[k]); ll = Math.min(ll, K.l[k]); } for(let k = w0; k <= i; k++){ h30 = Math.max(h30, K.h[k]); l30 = Math.min(l30, K.l[k]); } for(let k = i - 23; k <= i; k++){ h24 = Math.max(h24, K.h[k]); l24 = Math.min(l24, K.l[k]); }
      let v168 = 0; for(let k = i - 167; k <= i; k++) v168 += K.v[k]; const tab = (K.v.slice(i - 25, i - 1).reduce((a, x) => a + x, 0)/24)*2, hk = tab > 0 ? (K.v[i] + K.v[i - 1])/tab : 0;
      let bm = 0; for(let k = bi - 1199; k <= bi; k++) bm += BT.c[k]; bm /= 1200;
      const m4 = c[i]/c[i - 4] - 1, dipten = c[i]/l24 - 1, m24 = c[i]/c[i - 24] - 1, b24 = BT.c[bi]/BT.c[bi - 24] - 1;
      while(gecmis.length && gecmis[0][0] < t - 60*864e5) gecmis.shift(); const bit = gecmis.filter(x => x[0] <= t); const ki = bit.length >= 10 ? ort(bit.map(x => x[1])) : .4;
      const d = new Date(t + 3*H1);
      const x = [c[i]/c[i - 1] - 1, m4, m24, c[i]/c[i - 72] - 1, c[i]/c[i - 168] - 1, hk, (qv/24)/(v168/168), sd(i - 23, i + 1), sd(i - 167, i + 1), c[i]/hh - 1, c[i]/ll - 1, (c[i] - l30)/Math.max(1e-12, h30 - l30), q6 > 0 ? tb/q6 : .5, Math.log10(qv), BT.c[bi]/BT.c[bi - 4] - 1, b24, BT.c[bi]/bm - 1, Math.min(1000, yas), d.getUTCHours(), d.getUTCDay(), ki, (hk >= 4 && m4 >= .06 && m4 <= .4 && dipten <= .6) ? 1 : 0, m24 - b24, h24/l24 - 1, n24 > 0 ? n2/(n24/12) : 1];
      const prim = k2 => { const tt = K.t[k2], a = K.tr?.get(tt), u = UT.get(tt); return a > 0 && u > 0 ? a/(c[k2]*u) - 1 : NaN; }, p0x = prim(i), p4 = prim(i - 4), p24 = prim(i - 24);
      x.push(isFinite(p0x) ? Math.max(-.05, Math.min(.05, p0x)) : 0, isFinite(p0x) && isFinite(p4) ? Math.max(-.05, Math.min(.05, p0x - p4)) : 0, isFinite(p0x) && isFinite(p24) ? Math.max(-.05, Math.min(.05, p0x - p24)) : 0, isFinite(p0x) ? 1 : 0);
      if(!x.every(Number.isFinite)) continue;
      const p0 = K.o[i + 1]; let y = 0, net = null, bitis = K.t[i + 96]; for(let k = i + 1; k <= i + 96; k++){ if(K.l[k] <= p0*.93){ net = -7 - MAL; bitis = K.t[k]; break; } if(K.h[k] >= p0*1.07){ net = 7 - MAL; y = 1; bitis = K.t[k]; break; } } if(net == null) net = (c[i + 96]/p0 - 1)*100 - MAL;
      const NB = BAR.map(([tp, sl]) => { let r = null; for(let k = i + 1; k <= i + 96; k++){ if(K.l[k] <= p0*(1 - sl)){ r = -sl*100; break; } if(K.h[k] >= p0*(1 + tp)){ r = tp*100; break; } } return (r == null ? (c[i + 96]/p0 - 1)*100 : r) - MAL; });
      S.push({ b, t, g:new Date(t + 3*H1).toISOString().slice(0, 10), x, y, n:net, nb:NB }); gecmis.push([bitis, y]); } }
  S.sort((a, b) => a.t - b.t); const T0 = S[0].t, T1 = S[S.length - 1].t, kes = T0 + (T1 - T0)*.6, TR = S.filter(s => s.t < kes - 4*864e5), TE = S.filter(s => s.t >= kes);
  console.log(`ornek ${S.length} · egitim ${TR.length} (${TR[0].g}→${TR[TR.length - 1].g}) · test ${TE.length} (${TE[0].g}→${TE[TE.length - 1].g}) · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  if(process.env.REJIM){ // PIYASA HAVASI: gunluk taban (tum coinler) ve radar-erken alt kumesi; o gun bilinen gecmis hava ile kosullu
    const G = {}; for(const s of S){ (G[s.g] ||= { a:[], r:[], y:[] }); G[s.g].a.push(s.n); G[s.g].y.push(s.y); if(s.x[21]) G[s.g].r.push(s.n); }
    const gunler = Object.keys(G).sort(), gi = new Map(gunler.map((g, i) => [g, i])), gn = gunler.map(g => ort(G[g].a));
    console.log("gunluk taban net (ilk 10 / son 10): " + gn.slice(0, 10).map(v => v.toFixed(1)).join(" ") + " ... " + gn.slice(-10).map(v => v.toFixed(1)).join(" "));
    for(const [ad, a, b] of [["5-11 gun once (bilinen)", 5, 11], ["5-7 gun once", 5, 7], ["5-18 gun once", 5, 18]]){ const R = { ar:[], ek:[], arR:[], ekR:[] };
      for(let i = b; i < gunler.length; i++){ const h = ort(gn.slice(i - b, i - a + 1)), g = G[gunler[i]]; (h > 0 ? R.ar : R.ek).push(gn[i]); if(g.r.length) (h > 0 ? R.arR : R.ekR).push(ort(g.r)); }
      console.log(`HAVA ${ad}: gecmis hava ARTI iken ertesi gun taban ${f2(ort(R.ar))} (${R.ar.length} gun), radar-erken ${f2(ort(R.arR))} (${R.arR.length}) | EKSI iken taban ${f2(ort(R.ek))} (${R.ek.length} gun), radar-erken ${f2(ort(R.ekR))} (${R.ekR.length})`); }
    // gunluk getirilerin oto korelasyonu (5 gun arayla)
    { const X = gn.slice(0, -5), Y = gn.slice(5), mx = ort(X), my = ort(Y); let cv = 0, vx = 0, vy = 0; X.forEach((x, k) => { cv += (x - mx)*(Y[k] - my); vx += (x - mx)**2; vy += (Y[k] - my)**2; }); console.log(`5 gun arayla gunluk taban korelasyonu: ${(cv/Math.sqrt(vx*vy)).toFixed(2)}`); }
    // anlik bilinen hava: son 4 gunde coinlerin ne kadari 7 gun dibinden +%15 yukarida? (diptenYuk7g) ve BTC kosullari
    for(const [ad, f] of [["BTC 24s > +%1,3", s => s.x[15] > .013], ["BTC 50g ort. %13+ altinda", s => s.x[16] < -.13], ["BTC 50g ort. %13+ ustunde", s => s.x[16] > .13], ["BTC 50g ort. -%4 ile +%1 arasi", s => s.x[16] > -.043 && s.x[16] < .01]]){ const A = S.filter(f), B = A.filter(s => s.x[21]); const h = A.filter(s => s.t < S[Math.floor(S.length/2)].t), h2 = A.filter(s => s.t >= S[Math.floor(S.length/2)].t);
      console.log(`  ${ad}: n${A.length} ${new Set(A.map(s => s.g)).size} gun · +%7 once %${(ort(A.map(s => s.y))*100).toFixed(1)} · net ${f2(ort(A.map(s => s.n)))} (gun ag. ${f2(dayBoot(A, 300).m)}) · yarilar ${f2(ort(h.map(s => s.n)))} / ${f2(ort(h2.map(s => s.n)))} · radar-erken ${f2(ort(B.map(s => s.n)))} n${B.length}`); }
    return; }
  const oz = (A, ad) => { const R = dayBoot(A); return `${ad} n${A.length} · +%7 once %${(ort(A.map(s => s.y))*100).toFixed(1)} · net/islem ${f2(R.m)} [${f2(R.lo)}, ${f2(R.hi)}] · ${R.gun} gun · gunde ~${(A.length/R.gun).toFixed(1)}`; };
  console.log("TABAN  egitim: " + oz(TR, "") + "\nTABAN  test:   " + oz(TE, ""));
  const bt = A => BAD.map((ad, k) => `${ad}: ${f2(ort(A.map(s => s.nb[k])))} (kazanan %${(A.filter(s => s.nb[k] > 0).length/A.length*100).toFixed(0)})`).join(" · ");
  console.log("BARIYER (kar al / zarar kes, 96 saat, maliyet dahil net/islem) TABAN test: " + bt(TE));
  // tek tek ozellikler (egitim): onde gelen dilimler
  console.log("\n== TEK OZELLIK (egitim donemi, 5 dilim: +%7 once orani) ==");
  for(let f = 0; f < AD.length; f++){ const v = TR.map(s => s.x[f]).sort((a, b) => a - b), e = [.2, .4, .6, .8].map(p => v[Math.floor(v.length*p)]); const B = [[], [], [], [], []]; for(const s of TR){ let k = 0; while(k < 4 && s.x[f] > e[k]) k++; B[k].push(s); } console.log(`  ${AD[f].padEnd(15)} ${B.map(A => A.length ? (ort(A.map(z => z.y))*100).toFixed(1) + "/" + ort(A.map(z => z.n)).toFixed(2) : "-").join(" | ")}   (esikler ${e.map(z => +z.toPrecision(3)).join(", ")})`); }
  // yas ve saat ozel
  { const Y = [[0, 7, "<7 gun"], [7, 30, "7-30 gun"], [30, 90, "30-90"], [90, 365, "90-365"], [365, 1e9, "1 yil+"]]; console.log("\n== LISTELEME YASI (tum donem) ==\n  " + Y.map(([a, b, ad]) => { const A = S.filter(s => s.x[17] >= a && s.x[17] < b); return A.length ? `${ad}: n${A.length} +%7 once %${(ort(A.map(s => s.y))*100).toFixed(1)} net ${f2(ort(A.map(s => s.n)))}` : `${ad}: -`; }).join(" | "));
    const Sa = Array.from({ length:8 }, () => []); for(const s of S) Sa[Math.floor(s.x[18]/3)].push(s); console.log("== SAAT (TR, 3 saatlik) ==\n  " + Sa.map((A, k) => `${k*3}-${k*3 + 3}: %${(ort(A.map(s => s.y))*100).toFixed(1)} net ${f2(ort(A.map(s => s.n)))}`).join(" | ")); }
  // TL primi tek basina (egitim donemi, TRY paritesi olanlar)
  { const Z = TR.filter(s => s.x[28] === 1); for(const f of [25, 26, 27]){ const v = Z.map(s => s.x[f]).sort((a, b) => a - b), e = [.1, .3, .7, .9].map(p => v[Math.floor(v.length*p)]); const B = [[], [], [], [], []]; for(const s of Z){ let k = 0; while(k < 4 && s.x[f] > e[k]) k++; B[k].push(s); } console.log(`  ${AD[f].padEnd(15)} (alt %10 | 10-30 | 30-70 | 70-90 | ust %10) ${B.map(A => A.length ? (ort(A.map(z => z.y))*100).toFixed(1) + "/" + ort(A.map(z => z.n)).toFixed(2) : "-").join(" | ")}  esikler ${e.map(z => (z*100).toFixed(2) + "%").join(", ")} · n${Z.length}`); } }
  // YURUYEN PENCERE: 3 kat, her katta sadece gecmisle egit, sonraki dilimde dene. Esikler egitim tahminlerinden.
  const Tt = S.map(s => s.t), tA = Tt[0], tZ = Tt[Tt.length - 1], dil = q => tA + (tZ - tA)*q, OZ = { 1:[], 2:[], 5:[], gun1:[] };
  for(const [q0, q1] of [[.5, .667], [.667, .833], [.833, 1.001]]){ const Tr = S.filter(s => s.t < dil(q0) - 4*864e5), Te = S.filter(s => s.t >= dil(q0) && s.t < dil(q1)); const sub = Tr.length > 200000 ? Tr.filter(() => rnd() < 200000/Tr.length) : Tr;
    const gb = gbEgit(sub.map(s => s.x), sub.map(s => s.y), { T:150, d:3, lr:.06, minY:300 }); for(const s of Te) s.p = gbTahmin(gb, s.x); const pt = sub.map(s => gbTahmin(gb, s.x)).sort((a, b) => a - b), es = k => pt[Math.floor(pt.length*k)];
    console.log(`\n== KAT ${Te[0].g}→${Te[Te.length - 1].g} (egitim ${Tr.length}) · onem: ${gb.onemG.map((v, f) => [AD[f], v]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([a, v]) => `${a} ${v.toFixed(0)}`).join(", ")}`);
    console.log(`  taban: +%7 once %${(ort(Te.map(s => s.y))*100).toFixed(1)} · net ${f2(ort(Te.map(s => s.n)))}`);
    for(const k of [1, 2, 5]){ const e = es(1 - k/100), A = Te.filter(s => s.p >= e); OZ[k].push(...A); if(!A.length){ console.log(`  ust %${k}: sinyal yok`); continue; } console.log(`  ust %${k} (p>=${e.toFixed(2)}): n${A.length} · ${new Set(A.map(s => s.g)).size} gun · +%7 once %${(ort(A.map(s => s.y))*100).toFixed(1)} · net(duz) ${f2(ort(A.map(s => s.n)))} · net(gun agirlikli) ${f2(dayBoot(A, 300).m)} · +4/-4 ${f2(ort(A.map(s => s.nb[1])))} · +10/-10 ${f2(ort(A.map(s => s.nb[6])))}`); }
    // gunde 1 firsat: her gun o gunun en yuksek p'li ani (esik: ust %5), ayni gun tek islem
    const G = {}; for(const s of Te) if(!G[s.g] || s.p > G[s.g].p) G[s.g] = s; const e5 = es(.95), Gs = Object.values(G).filter(s => s.p >= e5); OZ.gun1.push(...Gs);
    console.log(`  GUNDE 1 FIRSAT (o gunun en iyisi, p ust %5 esigini gecerse): ${Gs.length}/${Object.keys(G).length} gun sinyal · +%7 once %${(ort(Gs.map(s => s.y))*100).toFixed(0)} · net/islem ${f2(ort(Gs.map(s => s.n)))} · toplam ${f2(Gs.reduce((t, s) => t + s.n, 0))} · coinler ${Gs.map(s => s.b).slice(0, 12).join(",")}`); }
  console.log("\n== 3 KAT BIRLIKTE (hepsi orneklem disi) ==");
  for(const k of [1, 2, 5]){ const A = OZ[k]; if(!A.length) continue; const R = dayBoot(A); console.log(`  ust %${k}: n${A.length} · ${R.gun} gun · +%7 once %${(ort(A.map(s => s.y))*100).toFixed(1)} · net(duz) ${f2(ort(A.map(s => s.n)))} · net(gun agirlikli) ${f2(R.m)} [${f2(R.lo)}, ${f2(R.hi)}] · bariyerler ${BAD.map((ad, q) => `${ad} ${f2(ort(A.map(s => s.nb[q])))}`).join(" ")}`); }
  { const A = OZ.gun1; console.log(`  gunde 1 firsat: ${A.length} islem · kazanan(+%7) %${(ort(A.map(s => s.y))*100).toFixed(0)} · net/islem ${f2(ort(A.map(s => s.n)))} · 100 TL ile toplam ${(A.reduce((t, s) => t + s.n, 0)).toFixed(0)} TL`); }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
