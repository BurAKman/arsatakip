// GECICI: USO/BNO uyarlanir (sabit haftalik kural yok) model testi. Walk-forward, yillik yeniden egitim.
// Cikti: ufuk bazli (1g/1h/1a/3a) olasilik kalibrasyonu, hedef isabetleri, uyarlanir al-sat vs al-tut, haber (GDELT) katkisi, bugunku tablo.
const UA = { headers:{ "User-Agent":"Mozilla/5.0" } };
const P1 = Date.UTC(2007, 0, 1)/1000;
async function yh(s){ const u = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=1d&period1=${P1}&period2=${Math.floor(Date.now()/1000)}`;
  for(let d = 0; d < 3; d++){ try{ const r = await (await fetch(u, UA)).json(), x = r.chart.result[0], q = x.indicators.quote[0];
    const L = x.timestamp.map((t, i) => ({ t:t*1000, d:new Date(t*1000).toISOString().slice(0, 10), o:q.open[i] ?? q.close[i], h:q.high[i], l:q.low[i], c:q.close[i] })).filter(k => k.c != null && k.h != null && k.l != null);
    return L; }catch(e){ await new Promise(r => setTimeout(r, 1500)); } } throw new Error("yahoo " + s); }
async function gdelt(mode){ const q = encodeURIComponent('("crude oil" OR opec OR "oil prices")'), M = {}; let say = 0;
  for(let y = 2017; y <= new Date().getUTCFullYear(); y++){ const e = y === new Date().getUTCFullYear() ? new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14) : `${y}1231235959`;
    for(let d = 0; d < 3; d++){ await new Promise(r => setTimeout(r, 9000)); try{ const r = await fetch(`https://api.gdeltproject.org/api/v2/doc/doc?query=${q}&mode=${mode}&startdatetime=${y}0101000000&enddatetime=${e}&format=json&timelinesmooth=0`, UA); const txt = await r.text();
      if(!txt.startsWith("{")){ console.log(`GDELT ${mode} ${y}: ${txt.slice(0, 60)}`); continue; } const s = JSON.parse(txt).timeline?.[0]?.data || []; s.forEach(p => { const k = String(p.date).replace(/^(\d{4})(\d{2})(\d{2}).*/, "$1-$2-$3"); M[k] = (M[k] || 0) + p.value; }); say += s.length; break; }catch(er){ console.log(`GDELT ${mode} ${y} hata ${er.message}`); } } }
  console.log(`GDELT ${mode}: ${say} nokta, ${Object.keys(M).length} gün`); return Object.keys(M).length > 500 ? M : null; }
const ema = (a, n) => { const k = 2/(n + 1); let e = a[0]; return a.map(v => e = v*k + e*(1 - k)); };
const rsi = (c, n) => { const o = Array(c.length).fill(50); let g = 0, l = 0; for(let i = 1; i < c.length; i++){ const d = c[i] - c[i - 1]; g = (g*(n - 1) + Math.max(0, d))/n; l = (l*(n - 1) + Math.max(0, -d))/n; o[i] = l === 0 ? 100 : 100 - 100/(1 + g/l); } return o; };
const atrF = (K, n) => { let a = K[0].h - K[0].l; return K.map((k, i) => { const tr = i ? Math.max(k.h - k.l, Math.abs(k.h - K[i - 1].c), Math.abs(k.l - K[i - 1].c)) : k.h - k.l; return a = (a*(n - 1) + tr)/n; }); };
function hizala(K, A){ if(!A) return K.map(() => null); const out = []; let j = 0, son = null; for(const k of K){ while(j < A.length && A[j].d <= k.d){ son = A[j].c; j++; } out.push(son); } return out; }
const lr = (a, i, n) => a[i] != null && a[i - n] != null && a[i - n] > 0 ? Math.log(a[i]/a[i - n]) : 0;
const zs = (a, i, n) => { let s = 0, s2 = 0, m = 0; for(let j = i - n + 1; j <= i; j++){ if(a[j] == null) continue; s += a[j]; s2 += a[j]*a[j]; m++; } if(m < 10 || a[i] == null) return 0; const mu = s/m, sd = Math.sqrt(Math.max(1e-12, s2/m - mu*mu)); return (a[i] - mu)/sd; };
const HAB = ["h_ton", "h_ton5", "h_tonZ", "h_hacimZ"];
function ozellik(K, X){ const c = K.map(k => k.c), n = c.length, e20 = ema(c, 20), e50 = ema(c, 50), e200 = ema(c, 200), r2 = rsi(c, 2), r14 = rsi(c, 14), A = atrF(K, 14), F = [], ad = [];
  const ovx = X.ovx, dx = X.dx, spy = X.spy, cl = X.cl, bz = X.bz, xle = X.xle, ton = X.ton, hac = X.hac;
  for(let i = 0; i < n; i++){ const a = A[i] || 1e-9, hi20 = Math.max(...c.slice(Math.max(0, i - 19), i + 1)), lo20 = Math.min(...c.slice(Math.max(0, i - 19), i + 1));
    let a100 = 0; for(let j = Math.max(0, i - 99); j <= i; j++) a100 += A[j]; a100 /= Math.min(100, i + 1);
    const f = { r1:lr(c, i, 1), r5:lr(c, i, 5), r21:lr(c, i, 21), r63:lr(c, i, 63), d20:(c[i] - e20[i])/a, d50:(c[i] - e50[i])/a, d200:(c[i] - e200[i])/a, e2050:(e20[i] - e50[i])/a,
      rsi2:r2[i], rsi14:r14[i], atrp:a/c[i]*100, volOran:a/a100, kanal:(c[i] - lo20)/Math.max(1e-9, hi20 - lo20),
      ovx:ovx[i] ?? 35, ovx5:lr(ovx, i, 5), ovxZ:zs(ovx, i, 250), dx5:lr(dx, i, 5), dx21:lr(dx, i, 21), spy5:lr(spy, i, 5), spy21:lr(spy, i, 21),
      brentWti:cl[i] && bz[i] ? (bz[i] - cl[i])/cl[i]*100 : 0, bw21:cl[i] && bz[i] && cl[i - 21] && bz[i - 21] ? (bz[i] - cl[i])/cl[i]*100 - (bz[i - 21] - cl[i - 21])/cl[i - 21]*100 : 0,
      roll21:lr(X.vadeli, i, 21) - lr(c, i, 21), xle21:lr(xle, i, 21) - lr(c, i, 21), car:new Date(K[i].t).getUTCDay() === 3 ? 1 : 0,
      h_ton:ton?.[i] ?? 0, h_ton5:ton ? (ton.slice(Math.max(0, i - 4), i + 1).reduce((s, v) => s + (v ?? 0), 0)/5) : 0, h_tonZ:ton ? zs(ton, i, 60) : 0, h_hacimZ:hac ? zs(hac, i, 60) : 0 };
    if(!ad.length) ad.push(...Object.keys(f)); F.push(ad.map(k => Number.isFinite(f[k]) ? f[k] : 0)); }
  return { F, ad, c, A, e20, e50, e200 }; }
// ---- GBDT (logloss, depth 3, histogram)
function gbFit(X, y, R = 120, lrn = .06, D = 3, minY = 40, lam = 5){ const n = X.length, f = X[0].length, th = [];
  for(let j = 0; j < f; j++){ const v = X.map(r => r[j]).sort((a, b) => a - b), t = []; for(let q = 1; q < 32; q++){ const x = v[Math.floor(q/32*n)]; if(!t.length || x > t.at(-1)) t.push(x); } th.push(t); }
  const B = X.map(r => r.map((v, j) => { let b = 0; const t = th[j]; while(b < t.length && v > t[b]) b++; return b; }));
  const p0 = y.reduce((s, v) => s + v, 0)/n, b0 = Math.log(p0/(1 - p0)), Fv = new Float64Array(n).fill(b0), T = [];
  for(let r = 0; r < R; r++){ const g = new Float64Array(n), h = new Float64Array(n); for(let i = 0; i < n; i++){ const p = 1/(1 + Math.exp(-Fv[i])); g[i] = p - y[i]; h[i] = Math.max(1e-6, p*(1 - p)); }
    const yap = (idx, d) => { let G = 0, H = 0; for(const i of idx){ G += g[i]; H += h[i]; } const leaf = { v:-G/(H + lam) };
      if(d >= D || idx.length < 2*minY) return leaf; let best = null;
      for(let j = 0; j < f; j++){ const nb = th[j].length + 1, gG = new Float64Array(nb), hH = new Float64Array(nb), cN = new Int32Array(nb); for(const i of idx){ const b = B[i][j]; gG[b] += g[i]; hH[b] += h[i]; cN[b]++; }
        let GL = 0, HL = 0, CL = 0; for(let b = 0; b < nb - 1; b++){ GL += gG[b]; HL += hH[b]; CL += cN[b]; if(CL < minY || idx.length - CL < minY) continue; const GR = G - GL, HR = H - HL, gain = GL*GL/(HL + lam) + GR*GR/(HR + lam) - G*G/(H + lam);
          if(!best || gain > best.gain) best = { gain, j, b }; } }
      if(!best || best.gain <= 0) return leaf; const L = [], Rr = []; for(const i of idx) (B[i][best.j] <= best.b ? L : Rr).push(i);
      return { j:best.j, t:th[best.j][best.b], L:yap(L, d + 1), R:yap(Rr, d + 1) }; };
    const tr = yap([...Array(n).keys()], 0); T.push(tr); for(let i = 0; i < n; i++){ let nd = tr; while(nd.L) nd = X[i][nd.j] <= nd.t ? nd.L : nd.R; Fv[i] += lrn*nd.v; } }
  return { b0, T, lrn }; }
const gbP = (M, x) => { let s = M.b0; for(const tr of M.T){ let nd = tr; while(nd.L) nd = x[nd.j] <= nd.t ? nd.L : nd.R; s += M.lrn*nd.v; } return 1/(1 + Math.exp(-s)); };
const auc = (p, y) => { const z = p.map((v, i) => [v, y[i]]).sort((a, b) => a[0] - b[0]); let r = 0, np = 0, nn = 0; z.forEach(([, v], i) => { if(v){ r += i + 1; np++; } else nn++; }); return np && nn ? (r - np*(np + 1)/2)/(np*nn) : .5; };
const HZ = [1, 5, 21, 63], HAD = { 1:"1 gün", 5:"1 hafta", 21:"1 ay", 63:"3 ay" };
const yuz = v => (v >= 0 ? "+" : "") + (v*100).toFixed(1) + "%";

const SADE = ["r21", "r63", "d50", "d200", "e2050", "ovx", "ovxZ", "roll21", "dx21", "spy21", ...HAB];
async function calis(sem, X, haberli, sade){ const K = X.K, Z = ozellik(K, X), n = K.length; let kolon = Z.ad.map((_, j) => j); if(sade) kolon = kolon.filter(j => SADE.includes(Z.ad[j])); if(!haberli) kolon = kolon.filter(j => !HAB.includes(Z.ad[j]));
  const Fx = Z.F.map(r => kolon.map(j => r[j])), yil0 = sem === "USO" ? 2014 : 2016, sonY = new Date(K.at(-1).t).getUTCFullYear();
  const P = HZ.map(() => new Float64Array(n).fill(NaN)), baz = {}, hedefQ = {};
  for(let Y = yil0; Y <= sonY + 1; Y++){ const bas = K.findIndex(k => new Date(k.t).getUTCFullYear() >= Y); const son = Y > sonY ? n : K.findIndex(k => new Date(k.t).getUTCFullYear() > Y); const bitis = son < 0 ? n : son;
    if(bas < 0 && Y <= sonY) continue; const tb = Y > sonY ? n : bas;
    for(const [hi, H] of HZ.entries()){ const idx = []; for(let i = 260; i < tb - H; i++) idx.push(i); const Xt = idx.map(i => Fx[i]), yt = idx.map(i => Z.c[i + H] > Z.c[i]*1.002 ? 1 : 0);
      const M = gbFit(Xt, yt); baz[`${Y}|${H}`] = yt.reduce((s, v) => s + v, 0)/yt.length;
      if(Y > sonY){ P[hi].bugun = gbP(M, Fx[n - 1]); P[hi].baz = baz[`${Y}|${H}`]; continue; }
      for(let i = bas; i < bitis; i++) P[hi][i] = gbP(M, Fx[i]); } }
  return { Z, P, baz, yil0, n }; }

function strateji(K, Z, P, baz, ayar){ const n = K.length, T = []; let poz = null; const edge = i => { const y = new Date(K[i].t).getUTCFullYear(); return HZ.slice(1).reduce((s, H, hi) => s + (P[hi + 1][i] - baz[`${y}|${H}`]), 0)/3; };
  for(let i = 0; i < n - 1; i++){ if(!Number.isFinite(P[2][i])) continue; const e = edge(i);
    if(!poz && e >= ayar.gir){ poz = { i, g:K[i + 1].o, tepe:K[i + 1].o, e }; continue; }
    if(poz){ poz.tepe = Math.max(poz.tepe, K[i].h); const iz = ayar.iz ? poz.tepe - ayar.iz*Z.A[i] : -1, stopOldu = K[i].l <= iz;
      if(stopOldu || e < ayar.cik){ const cik = stopOldu ? Math.min(iz, K[i].o) : K[i + 1].o; T.push({ t:K[poz.i].t, i:poz.i, g:poz.g, cik, net:(cik/poz.g - 1) - .002, gun:i - poz.i, neden:stopOldu ? "iz stop" : "model döndü" }); poz = null; } } }
  if(poz) T.push({ t:K[poz.i].t, i:poz.i, g:poz.g, cik:K.at(-1).c, net:K.at(-1).c/poz.g - 1 - .002, gun:n - 1 - poz.i, acik:true });
  return T; }
function ozet(T, K, bas){ const n = T.length, top = T.reduce((a, x) => a*(1 + x.net), 1); let tp = 1, v = 1, dd = 0; for(const x of T){ v *= 1 + x.net; tp = Math.max(tp, v); dd = Math.min(dd, v/tp - 1); }
  const bh = K.at(-1).c/K[bas].c - 1, gunTop = T.reduce((a, x) => a + x.gun, 0), yil = {}, bhY = {};
  T.forEach(x => { const y = new Date(x.t).getUTCFullYear(); yil[y] = (yil[y] || 1)*(1 + x.net); });
  for(let i = bas; i < K.length; i++){ const y = new Date(K[i].t).getUTCFullYear(); if(!bhY[y]) bhY[y] = { a:K[i - 1].c }; bhY[y].b = K[i].c; }
  return { n, ort:n ? T.reduce((a, x) => a + x.net, 0)/n : 0, isabet:n ? T.filter(x => x.net > 0).length/n : 0, top:top - 1, dd, bh, piyasada:gunTop/(K.length - bas), ortGun:n ? gunTop/n : 0,
    yillar:Object.keys(bhY).map(y => `${y.slice(2)}: ${yil[y] ? yuz(yil[y] - 1) : "0"} (tut ${yuz(bhY[y].b/bhY[y].a - 1)})`).join(" · ") }; }

(async () => { const t0 = Date.now(); const [USO, BNO, OVX, DX, SPY, CL, BZ, XLE] = await Promise.all(["USO", "BNO", "^OVX", "DX-Y.NYB", "SPY", "CL=F", "BZ=F", "XLE"].map(yh));
  const ton = await gdelt("timelinetone"), hac = await gdelt("timelinevolraw");
  const RAP = {};
  for(const [sem, K0] of [["USO", USO], ["BNO", BNO]]){ const K = Date.now() - K0.at(-1).t < 7*3600000 ? K0.slice(0, -1) : K0;
    const al = A => hizala(K, A), tonA = ton ? K.map(k => ton[k.d] ?? null) : null, hacA = hac ? K.map(k => hac[k.d] ?? null) : null;
    const X = { K, ovx:al(OVX), dx:al(DX), spy:al(SPY), cl:al(CL), bz:al(BZ), xle:al(XLE), vadeli:al(sem === "USO" ? CL : BZ), ton:tonA, hac:hacA };
    console.log(`\n================ ${sem} · ${K.length} gün (${K[0].d} → ${K.at(-1).d}) · kapanış ${K.at(-1).c.toFixed(2)}`);
    const sonuc = {};
    for(const [haberli, sade] of [[false, false], [false, true], ...(ton ? [[true, true], [true, false]] : [])]){ const { Z, P, baz, yil0 } = await calis(sem, X, haberli, sade), bas = K.findIndex(k => new Date(k.t).getUTCFullYear() >= yil0); if(!sade || !sonuc[haberli]) sonuc[haberli] = { Z, P, baz };
      console.log(`\n--- Model ${sade ? "SADE (10 özellik)" : "TAM"} ${haberli ? "HABERLİ (GDELT ton+hacim)" : "haberSİZ"} · test ${yil0}→bugün (her yıl sadece geçmişle eğitildi)`);
      for(const [hi, H] of HZ.entries()){ const pp = [], yy = [], pp19 = [], yy19 = []; for(let i = bas; i < K.length - H; i++){ if(!Number.isFinite(P[hi][i])) continue; const y = Z.c[i + H] > Z.c[i]*1.002 ? 1 : 0; pp.push(P[hi][i]); yy.push(y); if(new Date(K[i].t).getUTCFullYear() >= 2019){ pp19.push(P[hi][i]); yy19.push(y); } }
        const kov = [[0, .4], [.4, .5], [.5, .6], [.6, .7], [.7, 1]].map(([a, b]) => { const s = pp.map((v, i) => v >= a && v < b ? i : -1).filter(i => i >= 0); return s.length ? `${Math.round(a*100)}-${Math.round(b*100)}%: ${s.length} gün → gerçek %${Math.round(s.reduce((t, i) => t + yy[i], 0)/s.length*100)}` : null; }).filter(Boolean).join(" | ");
        console.log(`  ${HAD[H]} yukarı: AUC ${auc(pp, yy).toFixed(3)} (2019+: ${auc(pp19, yy19).toFixed(3)}) · taban %${Math.round(yy.reduce((s, v) => s + v, 0)/yy.length*100)} · kalibrasyon ${kov}`); }
      for(const ayar of [{ gir:.05, cik:0, iz:0 }, { gir:.08, cik:0, iz:0 }, { gir:.08, cik:-.03, iz:0 }, { gir:.08, cik:0, iz:3 }, { gir:.12, cik:0, iz:3 }, { gir:.12, cik:.02, iz:0 }]){
        const T = strateji(K, Z, P, baz, ayar), O = ozet(T, K, bas);
        console.log(`  STRATEJİ gir≥${ayar.gir} çık<${ayar.cik}${ayar.iz ? " iz" + ayar.iz + "ATR" : ""}: ${O.n} işlem · ort ${yuz(O.ort)} · isabet %${Math.round(O.isabet*100)} · ort ${O.ortGun.toFixed(0)} gün · piyasada %${Math.round(O.piyasada*100)} · TOPLAM ${yuz(O.top)} vs AL-TUT ${yuz(O.bh)} · en derin düşüş ${yuz(O.dd)}`);
        if(ayar.gir === .08 && ayar.cik === 0 && !ayar.iz){ console.log(`     yıllar: ${O.yillar}`); if(!sade) sonuc[haberli].T = T; } } }
    // zaman serisi momentum (emtiada bilinen basit trend takibi) ayni test donemi
    { const yil0 = sem === "USO" ? 2014 : 2016, bas = K.findIndex(k => new Date(k.t).getUTCFullYear() >= yil0), c = K.map(k => k.c), e200 = ema(c, 200), e50 = ema(c, 50);
      const V = { "3 ay getiri>0":i => c[i] > c[i - 63], "6 ay getiri>0":i => c[i] > c[i - 126], "12 ay getiri>0":i => c[i] > c[i - 252], "3/6/12 ayın 2'si >0":i => (c[i] > c[i - 63]) + (c[i] > c[i - 126]) + (c[i] > c[i - 252]) >= 2, "fiyat>EMA200 ve EMA50>EMA200":i => c[i] > e200[i] && e50[i] > e200[i] };
      for(const [ad, kos] of Object.entries(V)){ const T = []; let poz = null; for(let i = bas; i < K.length - 1; i++){ const v = kos(i); if(!poz && v) poz = { i, g:K[i + 1].o }; else if(poz && !v){ T.push({ t:K[poz.i].t, g:poz.g, cik:K[i + 1].o, net:K[i + 1].o/poz.g - 1 - .002, gun:i - poz.i }); poz = null; } }
        if(poz) T.push({ t:K[poz.i].t, g:poz.g, cik:K.at(-1).c, net:K.at(-1).c/poz.g - 1 - .002, gun:K.length - 1 - poz.i, acik:true }); const O = ozet(T, K, bas);
        console.log(`  TREND ${ad}: ${O.n} işlem · ort ${yuz(O.ort)} · isabet %${Math.round(O.isabet*100)} · ort ${O.ortGun.toFixed(0)} gün · piyasada %${Math.round(O.piyasada*100)} · TOPLAM ${yuz(O.top)} vs AL-TUT ${yuz(O.bh)} · en derin düşüş ${yuz(O.dd)} · şu an ${kos(K.length - 1) ? "İÇERİDE" : "dışarıda"}`); } }
    // hedef tablosu: model "AL" dediginde (edge>=.08) giris sonrasi her ufukta en yuksek/kapanis dagilimi; esik egitim yillarindan, isabet test yillarindan
    const hb = sonuc[false], { Z, P, baz } = hb, giris = [];
    for(let i = 0; i < K.length - 1; i++){ if(!Number.isFinite(P[2][i])) continue; const y = new Date(K[i].t).getUTCFullYear(), e = HZ.slice(1).reduce((s, H, hi) => s + (P[hi + 1][i] - baz[`${y}|${H}`]), 0)/3; if(e >= .08) giris.push(i); }
    console.log(`\n--- HEDEF TABLOSU (model AL dediği ${giris.length} gün, ertesi gün açılıştan giriş). Hedef = o ufukta en yüksek fiyatın ulaştığı seviye; ilk yarıdan seçildi, ikinci yarıda ölçüldü`);
    const yari = Math.floor(giris.length/2), q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p*s.length))]; };
    RAP[sem] = { hedef:{} };
    for(const H of HZ){ const mfe = i => { let m = -1; for(let j = i + 1; j <= Math.min(K.length - 1, i + H); j++) m = Math.max(m, K[j].h/K[i + 1].o - 1); return m; }, mae = i => { let m = 1; for(let j = i + 1; j <= Math.min(K.length - 1, i + H); j++) m = Math.min(m, K[j].l/K[i + 1].o - 1); return m; };
      const ok = giris.filter(i => i + H < K.length), A1 = ok.slice(0, yari), A2 = ok.slice(yari), M1 = A1.map(mfe);
      const t60 = q(M1, .4), t35 = q(M1, .65), isa = (A, t) => A.length ? A.filter(i => mfe(i) >= t).length/A.length : 0, kap = A2.map(i => K[i + H].c/K[i + 1].o - 1), dus = q(ok.map(mae), .2);
      RAP[sem].hedef[H] = { t60, t35, dus };
      console.log(`  ${HAD[H].padEnd(7)}: güvenli hedef ${yuz(t60)} (öngörü %60, testte %${Math.round(isa(A2, t60)*100)}) · iddialı hedef ${yuz(t35)} (öngörü %35, testte %${Math.round(isa(A2, t35)*100)}) · ufuk sonunda kâr oranı %${Math.round(kap.filter(v => v > 0).length/Math.max(1, kap.length)*100)} · medyan ${yuz(q(kap, .5))} · kötü senaryo (5'te 1) ${yuz(dus)}`); }
    // bugun
    const S = [];
    for(const [hi, H] of HZ.entries()) S.push(`${HAD[H]} yukarı ihtimali %${Math.round(P[hi].bugun*100)} (normali %${Math.round(P[hi].baz*100)})`);
    const eB = HZ.slice(1).reduce((s, H, hi) => s + (P[hi + 1].bugun - P[hi + 1].baz), 0)/3, f = K.at(-1).c;
    console.log(`\n--- BUGÜN ${sem} ${f.toFixed(2)}: ${S.join(" · ")} · AL skoru ${(eB*100).toFixed(1)} (al eşiği 8,0) → ${eB >= .08 ? "AL" : eB < 0 ? "UZAK DUR / SAT" : "BEKLE"}`);
    console.log(`    Eğer şimdi alınsa hedefler: ${HZ.map(H => `${HAD[H]} ${(f*(1 + RAP[sem].hedef[H].t60)).toFixed(2)} / ${(f*(1 + RAP[sem].hedef[H].t35)).toFixed(2)}`).join(" · ")}`);
    const T = hb.T || []; console.log(`    Son 6 model işlemi: ${T.slice(-6).map(x => `${new Date(x.t).toISOString().slice(0, 10)} ${x.g.toFixed(2)}→${x.cik.toFixed(2)} ${yuz(x.net)} ${x.gun}g${x.acik ? " (AÇIK)" : ""}`).join(" | ")}`);
    // ozellik onemi (bolunme sayisi) - son model icin kaba
  }
  console.log(`\nsüre ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
