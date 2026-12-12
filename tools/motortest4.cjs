// MOTOR TEST 4 (12 Ara 2026): GPT Test4 yanitina gore rejim deneyi + kasa duzeltmesi + ham kayit.
// Donem: son 730 gun (+30g isinma) saatlik, Binance USDT. Evren: bugunku Binance TRY listesi (survivorship SURUYOR). Tum getiriler USDT cinsinden;
// "5.000 TL" yalnizca birim etiketi (tarihsel USDT/TRY kullanilmadi).
// Sinyal: M4 BIRIKIM + rejim IYI (Test 2/3 ile ayni tanim), ayni coinde 24s bekleme. Giris B = sinyal saatinden 2 saat sonraki mumun acilisi
// (sinyal mumu kapanisindan 1 saat sonra). Cikis sabit: stop -%15, hedef +%50, giristen itibaren 336 saat. Masraf %1 gidis-donus.
// Uygunluk: giris_zamani + 336s <= son tamamlanmis mum.
// Kollar: A = M4+IYI · B = A ve BTC filtresi · C = A ile ayni saatlerde 5 esli kontrol · D = B ile ayni saatlerde esli kontroller.
// BTC filtresi: onceki tamamlanmis UTC gununun BTC kapanisi, o kapanis dahil son 200 gunluk basit ortalamanin ustundeyse yeni girise izin.
// Kasa: saatlik ozsermaye serisi (piyasa degeri), 2 esit slot, ayni coinde tek pozisyon, ayni saatte oncelik = hacim orani (ve rastgele esitlik bozma kiyasi).
// Ciktilar: ozet + "CSV," satirlari (islem bazinda) + "GUNLUK," satirlari (gunluk UTC 00:00 ozsermaye).
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 5; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 600 + i*700)); } return null; };
const STABLE = /^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|XAUT|RWUSD|AEUR|EURI)$/;
const GUN = +(process.env.GUN || 730), SAAT = GUN*24, SP = 15, HP = 50, H = 336, MAS = 1, HR = 3600e3;
async function mumlar(s){
  const son = Math.floor(Date.now()/HR)*HR, bas = son - (SAAT + 760)*HR; let rows = [], t = bas;
  while(t < son){ const k = await J(`${B}/klines?symbol=${s}&interval=1h&startTime=${t}&limit=1000`); if(!k || !k.length) break; for(const x of k) rows.push(x); t = +k.at(-1)[0] + HR; if(k.length < 1000) break; }
  // son mum tamamlanmamis olabilir -> at
  while(rows.length && +rows.at(-1)[6] >= Date.now()) rows.pop();
  const n = rows.length, D = { n, t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), q: new Float64Array(n), tb: new Float64Array(n) };
  rows.forEach((k, j) => { D.t[j] = +k[0]; D.o[j] = +k[1]; D.h[j] = +k[2]; D.l[j] = +k[3]; D.c[j] = +k[4]; D.q[j] = +k[7]; D.tb[j] = +k[10]; });
  return D;
}
const ort = a => a.length ? a.reduce((x, y) => x + y, 0)/a.length : 0;
const med = a => { if(!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length/2)]; };
const bs = (T, x) => { let a = 0, b = T.length - 1; if(b < 0 || x < T[0] || x > T[b]) return -1; while(a <= b){ const m = (a + b) >> 1; if(T[m] === x) return m; if(T[m] < x) a = m + 1; else b = m - 1; } return -1; };
const iso = t => new Date(t).toISOString().slice(0, 16).replace("T", " ");
function cik(D, gir){ // brut getiri
  if(gir < 0 || gir + H >= D.n) return null; const g = D.o[gir], s = g*(1 - SP/100), tp = g*(1 + HP/100);
  for(let j = gir; j <= gir + H; j++){
    if(j > gir && D.o[j] <= s) return { r: (D.o[j]/g - 1)*100, j, px: D.o[j], s: "stop_bosluk" };
    if(D.l[j] <= s) return { r: -SP, j, px: s, s: "stop" };
    if(D.h[j] >= tp) return { r: HP, j, px: tp, s: "hedef" }; }
  return { r: (D.c[gir+H]/g - 1)*100, j: gir + H, px: D.c[gir+H], s: "sure" };
}
let seed = 12345; const rnd = () => (seed = (seed*1103515245 + 12345) % 2147483648)/2147483648;
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("ticker yok"); return; }
  const sem = new Set(T.map(x => x.symbol));
  const L = [...new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)))].filter(b => !STABLE.test(b) && b !== "USDT" && sem.has(b + "USDT")); if(!L.includes("BTC")) L.push("BTC");
  const V = {}; let k = 0; const is = async () => { while(k < L.length){ const c = L[k++]; const d = await mumlar(c + "USDT"); if(d.n > 800) V[c] = d; } };
  await Promise.all(Array.from({ length: 8 }, is));
  const btc = V.BTC; if(!btc){ console.log("BTC yok"); return; }
  const BD = await J(`${B}/klines?symbol=BTCUSDT&interval=1d&limit=1000`); // ~2,7 yil gunluk
  const gunK = new Map(); { const cl = BD.map(x => +x[4]); for(let d = 199; d < BD.length; d++){ if(+BD[d][6] >= Date.now()) continue; let s = 0; for(let z = d - 199; z <= d; z++) s += cl[z]; gunK.set(+BD[d][0], cl[d] > s/200); } }
  const btcUstu = t => { const gun = Math.floor(t/86400e3)*86400e3 - 86400e3; const v = gunK.get(gun); return v === undefined ? null : v; };
  // genislik
  const gen = new Map();
  for(const [c, D] of Object.entries(V)){ if(c === "BTC") continue; for(let j = 24; j < D.n; j++){ const t = D.t[j]; let g = gen.get(t); if(!g){ g = [0, 0]; gen.set(t, g); } g[1]++; if(D.c[j] > D.c[j-24]) g[0]++; } }
  const rejim = t => { const g = gen.get(t), j = bs(btc.t, t); if(!g || j < 24) return "?"; const br = g[0]/g[1], b24 = (btc.c[j]/btc.c[j-24] - 1)*100; if(br >= 0.5 && b24 > -1) return "IYI"; if(br < 0.3 || b24 < -3) return "KOTU"; return "ORTA"; };
  const sonMum = btc.t[btc.n - 1], sinir = sonMum - SAAT*HR;
  // ozellik: likidite, bant, r24, m4
  const oz = (D, i) => { if(i < 730) return null; let liq = 0; for(let j = i - 23; j <= i; j++) liq += D.q[j]; let ust = -Infinity, alt = Infinity; for(let j = i - 24; j <= i - 1; j++){ if(D.h[j] > ust) ust = D.h[j]; if(D.l[j] < alt) alt = D.l[j]; }
    return { liq, ust, alt, bant: ust/alt - 1, r24: D.c[i]/D.c[i-24] - 1 }; };
  const SIG = [], sigSet = new Set(); let atla = { pencere: 0 };
  for(const [c, D] of Object.entries(V)){ if(c === "BTC") continue; let son = -1e9;
    for(let i = 730; i < D.n - 2; i++){ const t = D.t[i]; if(t < sinir) continue; if(i - son < 24) continue;
      const f = oz(D, i); if(!f || f.liq < 1e6 || f.bant > 0.08 || D.c[i] <= f.ust) continue;
      let v12 = 0, t12 = 0; for(let j = i - 11; j <= i; j++){ v12 += D.q[j]; t12 += D.tb[j]; } let v7 = 0; for(let j = i - 168; j <= i - 13; j++) v7 += D.q[j]; v7 /= 156;
      if(!(v12/12 >= 1.5*v7 && t12/v12 >= 0.52)) continue; if(rejim(t) !== "IYI") continue;
      son = i; const gir = i + 2; if(gir + H > D.n - 1){ atla.pencere++; continue; }
      SIG.push({ c, D, i, t, gir, hx: v12/12/v7, ...f }); sigSet.add(c + "|" + t); } }
  SIG.sort((a, b) => a.t - b.t); SIG.forEach((s, n) => s.id = "S" + String(n + 1).padStart(4, "0"));
  // esli kontroller
  let konEksik = 0;
  for(const s of SIG){ const ad = [];
    for(const [c, D] of Object.entries(V)){ if(c === "BTC" || c === s.c || sigSet.has(c + "|" + s.t)) continue; const i = bs(D.t, s.t); if(i < 0) continue; const f = oz(D, i); if(!f || f.liq < 1e6 || i + 2 + H > D.n - 1) continue; ad.push({ c, D, i, gir: i + 2, d: Math.abs(f.bant - s.bant)/0.05 + Math.abs(f.r24 - s.r24)/0.05 }); }
    ad.sort((a, b) => a.d - b.d); s.kon = ad.slice(0, 5); if(s.kon.length < 5) konEksik++;
    s.res = cik(s.D, s.gir); s.net = s.res ? s.res.r - MAS : null;
    for(const x of s.kon){ x.res = cik(x.D, x.gir); x.net = x.res ? x.res.r - MAS : null; }
    s.konNet = ort(s.kon.filter(x => x.net != null).map(x => x.net)); s.fark = s.net - s.konNet; s.btc = btcUstu(s.t); }
  const tamam = SIG.filter(s => s.res && s.kon.length);
  const p = x => (x >= 0 ? "+" : "") + x.toFixed(2);
  console.log(`MOTOR TEST 4 · ${Object.keys(V).length} coin · donem ${iso(sinir)} -> son tamamlanmis mum ${iso(sonMum)} UTC · M4+IYI · giris B · stop -%${SP} hedef +%${HP} ${H}s · masraf %${MAS}`);
  console.log(`MUTABAKAT: ham sinyal ${SIG.length + atla.pencere} · 336s penceresi tamamlanmayan (giris+336s > son mum) ${atla.pencere} · kontrolu 5'ten az ${konEksik} · analiz ${tamam.length}`);
  console.log(`  son uygun giris zamani <= ${iso(sonMum - H*HR)} UTC · en son kullanilan giris ${tamam.length ? iso(tamam.at(-1).D.t[tamam.at(-1).gir]) : "-"} · BTC SMA200 bilgisi olmayan sinyal ${tamam.filter(s => s.btc == null).length}`);
  // bloklu bootstrap (28 gun)
  const boot = (R, f) => { if(R.length < 5) return [NaN, NaN]; const W = new Map(); for(const r of R){ const w = Math.floor(r.t/(28*86400e3)); if(!W.has(w)) W.set(w, []); W.get(w).push(r); } const ws = [...W.keys()]; const out = [];
    for(let b = 0; b < 10000; b++){ let top = 0, n = 0; while(n < R.length){ const arr = W.get(ws[Math.floor(rnd()*ws.length)]); for(const r of arr){ top += f(r); n++; } } out.push(top/n); } out.sort((a, b) => a - b); return [out[249], out[9749]]; };
  const satir = (ad, R) => { if(R.length < 5){ console.log(`  ${ad.padEnd(34)} n=${R.length} yetersiz`); return; } const [a, b] = boot(R, r => r.net), [fa, fb] = boot(R, r => r.fark); const hd = R.filter(r => r.res.s === "hedef").length, st = R.filter(r => r.res.s.startsWith("stop")).length;
    const sure = R.filter(r => r.res.s === "sure");
    console.log(`  ${ad.padEnd(34)} n=${String(R.length).padStart(4)} · hedef ${hd} stop ${st} sure ${sure.length} (sure ort ${p(ort(sure.map(r => r.net)))}%) · NET ${p(ort(R.map(r => r.net)))}% [%95 ${p(a)}/${p(b)}] · KONTROL ${p(ort(R.map(r => r.konNet)))}% · ESLI FARK ${p(ort(R.map(r => r.fark)))} [%95 ${p(fa)}/${p(fb)}]`); };
  const A = tamam, Bk = tamam.filter(s => s.btc === true), Bdis = tamam.filter(s => s.btc === false);
  const y1 = sinir + 365*86400e3;
  console.log(`\n=== KOLLAR (A = M4+IYI · B = A + BTC>SMA200 · C/D = esli kontroller; ESLI FARK A-C ve B-D) ===`);
  satir("A tumu", A); satir("B (BTC ustu)", Bk); satir("A'nin BTC alti kismi", Bdis);
  satir("A yil1 (M4 secimine hic girmedi)", A.filter(s => s.t < y1)); satir("B yil1", Bk.filter(s => s.t < y1));
  satir("A yil2", A.filter(s => s.t >= y1)); satir("B yil2", Bk.filter(s => s.t >= y1));
  const ekFark = ort(Bk.map(s => s.fark)) - ort(A.map(s => s.fark));
  console.log(`  (B-D)-(A-C) ek secim etkisi: ${p(ekFark)} puan · BTC filtresinin acik oldugu gun orani: %${Math.round([...gunK.entries()].filter(([g]) => g >= sinir).filter(([, v]) => v).length/[...gunK.entries()].filter(([g]) => g >= sinir).length*100)}`);
  // tum uygun saatlerde IYI/diger kiyasi (rastgele saat, ayni cikis)
  { const Ri = [], Rd = []; for(const [c, D] of Object.entries(V)){ if(c === "BTC") continue; for(let i = 730; i < D.n - H - 3; i += 24){ const ii = i + (c.charCodeAt(0) % 24); if(ii >= D.n - H - 3 || D.t[ii] < sinir) continue; let liq = 0; for(let j = ii - 23; j <= ii; j++) liq += D.q[j]; if(liq < 1e6) continue; const r = cik(D, ii + 2); if(!r) continue; (rejim(D.t[ii]) === "IYI" ? Ri : Rd).push(r.r - MAS); } }
    console.log(`  REJIM kendi basina (rastgele saat/coin, ayni cikis): IYI saat n=${Ri.length} net ${p(ort(Ri))}% · diger saat n=${Rd.length} net ${p(ort(Rd))}%`); }
  // KASA: saatlik ozsermaye
  const kasa = (sec, ad, opt = {}) => {
    const olay = sec.map(s => ({ s, tg: s.D.t[s.gir] })).filter(o => o.s.res || o.s.D).sort((a, b) => a.tg - b.tg || (opt.rast ? rnd() - 0.5 : b.s.hx - a.s.hx));
    let nakit = 5000; const acik = []; let kacan = 0, islem = 0; const alinan = []; const seri = []; let tepe = 5000, mdd = 0, yatirim = 0, oi = 0;
    const bas = Math.floor(sinir/HR)*HR, bit = sonMum + HR;
    for(let t = bas; t <= bit; t += HR){
      for(let z = acik.length - 1; z >= 0; z--){ const q = acik[z]; if(t >= q.cikT + HR){ nakit += q.tl*(1 + q.r/100) - q.tl*MAS/100; acik.splice(z, 1); } }
      while(oi < olay.length && olay[oi].tg <= t){ const o = olay[oi++]; if(o.tg < t) continue; const r = o.s.res || cik(o.s.D, o.s.gir); if(!r){ continue; }
        if(acik.length >= 2 || acik.some(q => q.c === o.s.c)){ kacan++; continue; }
        const tl = nakit/(2 - acik.length); nakit -= tl; islem++; alinan.push(o.s); acik.push({ c: o.s.c, D: o.s.D, gir: o.s.gir, g: o.s.D.o[o.s.gir], tl, r: r.r, cikT: o.s.D.t[r.j] }); }
      let v = nakit; for(const q of acik){ const j = bs(q.D.t, t); const px = j >= 0 ? (t >= q.cikT ? q.D.o[q.gir]*(1 + q.r/100) : q.D.c[j]) : q.g; v += q.tl*px/q.g; }
      if(acik.length) yatirim++; tepe = Math.max(tepe, v); mdd = Math.min(mdd, v/tepe - 1); if(t % 86400e3 === 0) seri.push([t, v]);
    }
    for(const q of acik){ nakit += q.tl*(1 + q.r/100) - q.tl*MAS/100; } const son = nakit; tepe = Math.max(tepe, son); mdd = Math.min(mdd, son/tepe - 1);
    const toplamSaat = (bit - bas)/HR;
    if(!opt.sessiz) console.log(`  ${ad.padEnd(30)} 5.000 -> ${son.toFixed(0)} (${p((son/5000 - 1)*100)}%) · islem ${islem} · kacan ${kacan} · max dusus ${p(mdd*100)}% (son deger dahil) · yatirimda %${Math.round(yatirim/toplamSaat*100)} · alinan islemlerin ort net ${p(ort(alinan.map(s => s.net ?? 0)))}% esli fark ${p(ort(alinan.filter(s => s.fark != null && !isNaN(s.fark)).map(s => s.fark)))}`);
    return { son, mdd, seri, alinan };
  };
  console.log(`\n=== KASA (5.000 birim, USDT getirisi, saatlik ozsermaye, 2 slot, masraf %1) ===`);
  const kA = kasa(A, "A M4+IYI (hacim onceligi)"); kasa(A, "A (rastgele esitlik bozma)", { rast: true });
  const kB = kasa(Bk, "B M4+IYI+BTC>SMA200");
  const konKasa = (sec, ad) => { const s = []; for(let z = 0; z < 5; z++){ const r = kasa(sec.map(x => x.kon[z] ? { ...x.kon[z], t: x.t, hx: x.hx, id: x.id + "K" + z, c: x.kon[z].c, net: x.kon[z].net, fark: 0 } : null).filter(Boolean), `${ad} kontrol yolu ${z + 1}`, { sessiz: true }); s.push(r.son); } console.log(`  ${(ad + " 5 kontrol kasasi").padEnd(30)} sonlar: ${s.map(x => Math.round(x)).join(" / ")} · medyan ${Math.round(med(s))}`); };
  konKasa(A, "C"); konKasa(Bk, "D");
  // rastgele filtre: B ile ayni sayida A sinyali, 200 tohum
  { const sonlar = []; for(let z = 0; z < 200; z++){ const sec = [...A].sort(() => rnd() - 0.5).slice(0, Bk.length).sort((a, b) => a.t - b.t); sonlar.push(kasa(sec, "", { sessiz: true }).son); } sonlar.sort((a, b) => a - b);
    console.log(`  rastgele filtre (A'dan B kadar sinyal, 200 tohum): medyan ${Math.round(med(sonlar))} · %5 ${Math.round(sonlar[10])} · %95 ${Math.round(sonlar[189])} · B'nin yuzdelik sirasi %${Math.round(sonlar.filter(x => x < kB.son).length/2)}`); }
  // BTC al-tut ve SMA200 gecisi
  { const i0 = bs(btc.t, Math.floor(sinir/HR)*HR), i1 = btc.n - 1; if(i0 >= 0){ console.log(`  BTC al-tut: ${p((btc.c[i1]/btc.c[i0] - 1)*100)}%`);
    let v = 5000, ic = false, tepe = 5000, mdd = 0; let onceki = btc.c[i0]; for(let j = i0 + 1; j <= i1; j++){ if(btc.t[j] % 86400e3 === 0){ const f = btcUstu(btc.t[j]); if(f !== ic && f != null){ v *= 0.995; ic = f; } } if(ic) v *= btc.c[j]/btc.c[j-1]; tepe = Math.max(tepe, v); mdd = Math.min(mdd, v/tepe - 1); }
    console.log(`  BTC SMA200 gecisi (ustunde BTC, altinda nakit, gecis basi %0,5): 5.000 -> ${v.toFixed(0)} (${p((v/5000 - 1)*100)}%) · max dusus ${p(mdd*100)}%`); } }
  console.log(`  NAKIT (islemsiz): 5.000 -> 5000 (USDT bazinda; TL enflasyonu/kur ayrica)`);
  // KASA mutabakati
  const sonA = kA.seri.at(-1); console.log(`\nKASA MUTABAKATI A: son gunluk kayit ${sonA ? iso(sonA[0]) + " = " + sonA[1].toFixed(0) : "-"} · tum pozisyonlar kapandiktan sonra nihai ${kA.son.toFixed(0)} · max dusus son deger dahil ${p(kA.mdd*100)}%`);
  // HAM KAYIT
  console.log(`\nCSV,id,coin,sinyal_utc,giris_utc,giris_px,cikis_utc,cikis_px,sonuc,brut_pct,net_pct,rejim,btc_sma200,hacim_orani,kontrol_coinler,kontrol_netler,kontrol_ort_net,esli_fark,kasaA,kasaB`);
  const aSet = new Set(kA.alinan.map(s => s.id)), bSet = new Set(kB.alinan.map(s => s.id));
  for(const s of tamam){ const D = s.D, r = s.res; console.log(`CSV,${s.id},${s.c},${iso(s.t)},${iso(D.t[s.gir])},${D.o[s.gir]},${iso(D.t[r.j])},${r.px},${r.s},${r.r.toFixed(2)},${s.net.toFixed(2)},IYI,${s.btc},${s.hx.toFixed(2)},${s.kon.map(x => x.c).join("|")},${s.kon.map(x => x.net == null ? "na" : x.net.toFixed(2)).join("|")},${s.konNet.toFixed(2)},${s.fark.toFixed(2)},${aSet.has(s.id) ? 1 : 0},${bSet.has(s.id) ? 1 : 0}`); }
  console.log(`GUNLUK,tarih_utc,kasaA,kasaB`); const mB = new Map(kB.seri.map(([t, v]) => [t, v])); for(const [t, v] of kA.seri) console.log(`GUNLUK,${iso(t).slice(0, 10)},${v.toFixed(1)},${(mB.get(t) ?? NaN).toFixed(1)}`);
  console.log("MOTOR TEST 4 BITTI");
})();
