// GECICI: BIST_DERIN_TEPKI_v1 duzeltilmis test. evaluate() aynen (vm). Sinyal: TEPKI ve priorMove (C[i-1]/C[i-5]-1) <= -%15.
// Kollar: A = ertesi acilis; B = onceki kapanisa 1 seanslik limit (iyimser: ayni gun hedef sayilir / ihtiyatli: hedef ertesi seanstan).
// Cikis: gercek giristen +%H limit, 3 gunluk dip (invalidBelow) altinda kapanis -> ertesi acilis, 5 seans. Maliyet %0,3.
// Kontroller (ayni gun, ayni giris kolu): (1) TEPKISIZ: ayni dusus formulu <= -%15, ayni hacim sarti, ayni tekrar kurali, kapanis <= onceki yuksek. (2) ESLI: sinyal vermeyen, oynakligi en yakin 8 hissenin ORTALAMASI.
// Kasa: 50.000 TL, 3 yuva, pozisyon = dunku ozsermaye/3, tam lot, cikan para ancak cikis gunu kapanisindan sonra kullanilir, ay sonu = nakit + acik lot x kapanis.
const fs = require("node:fs"), vm = require("node:vm");
const src = fs.readFileSync(__dirname + "/erken-firsat.cjs", "utf8").replace(/main\(process\.argv\[2\]\)[^\n]*\n?$/, "");
const ctx = { require, console, process, fetch, AbortSignal, URL, structuredClone }; vm.createContext(ctx); vm.runInContext(src + "\nthis.evaluate = evaluate; this.median = median;", ctx);
const { evaluate, median } = ctx, MAL = .003, ESIK = +(process.env.ESIK || -.15), SR = 5, EVREN = +(process.env.EVREN || 150), HACIM = +(process.env.HACIM || 2e7);
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(2) + "%" : "-";
const gunTR = t => new Date(t + 3*3600e3).toISOString().slice(0, 10);
let tohum = 777; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, { ...o, headers:{ "User-Agent":"Mozilla/5.0", "Content-Type":"application/json" } }); if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1500); } } }
async function yh(s){ const r = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${s}?range=3y&interval=1d`), x = r.chart.result[0], q = x.indicators.quote[0];
  return x.timestamp.map((t, i) => ({ t:t*1000, g:gunTR(t*1000), o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i], v:q.volume[i]*q.close[i] })).filter(b => [b.o, b.h, b.l, b.c, b.v].every(Number.isFinite) && b.l > 0); }
// tek islem. ib giris mumu, E giris, ilkHedef: hedef kontrolunun basladigi mum
function islem(a, ib, E, destek, H, ilkHedef = ib){ const T = E*(1 + H);
  for(let j = ib; j < Math.min(a.length, ib + SR); j++){ const b = a[j];
    if(j >= ilkHedef && b.h >= T) return { X:(j > ib && b.o >= T) ? b.o : T, j };
    if(b.c < destek && j + 1 < a.length) return { X:a[j + 1].o, j:j + 1 }; }
  const jj = Math.min(a.length - 1, ib + SR - 1); return { X:a[jj].c, j:jj }; }
function kollar(a, i, destek, H){ const ib = i + 1; if(ib >= a.length) return null; const L = a[i].c, A = a[ib].o, R = {};
  const ia = islem(a, ib, A, destek, H); R.A = { E:A, ...ia, r:ia.X/A - 1 - MAL, ib };
  if(a[ib].o <= L){ const ib2 = islem(a, ib, a[ib].o, destek, H); R.Bi = R.Bh = { E:a[ib].o, ...ib2, r:ib2.X/a[ib].o - 1 - MAL, ib, belirsiz:false }; }
  else if(a[ib].l <= L){ const x1 = islem(a, ib, L, destek, H, ib), x2 = islem(a, ib, L, destek, H, ib + 1); R.Bi = { E:L, ...x1, r:x1.X/L - 1 - MAL, ib, belirsiz:true }; R.Bh = { E:L, ...x2, r:x2.X/L - 1 - MAL, ib, belirsiz:true }; }
  else R.Bi = R.Bh = null;   // dolmadi
  return R; }
(async () => { const t0 = Date.now();
  const tv = await j("https://scanner.tradingview.com/turkey/scan", { method:"POST", body:JSON.stringify({ markets:["turkey"], filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"Value.Traded", operation:"greater", right:HACIM }], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, EVREN] }) });
  const SY = tv.data.map(x => x.d[0]).filter(s => /^[A-Z0-9]{3,6}$/.test(s)), D = {}, q = [...SY];
  await Promise.all(Array.from({ length:5 }, async () => { while(q.length){ const s = q.shift(); try{ const a = await yh(s + ".IS"); if(a.length > 200) D[s] = a; }catch(e){} await bekle(80); } }));
  const XU = await yh("XU100.IS"); const S = Object.keys(D); console.log(`ESIK ${ESIK} · EVREN ${EVREN} · HACIM ${HACIM} · seri ${S.length}/${SY.length}`);
  const IX = {}, VOL = {}; for(const s of S){ const a = D[s]; IX[s] = new Map(a.map((b, i) => [b.g, i])); const r = a.map((b, i) => i ? Math.log(b.c/a[i - 1].c) : 0); VOL[s] = a.map((b, i) => i < 61 ? NaN : Math.sqrt(ort(r.slice(i - 59, i + 1).map(x => x*x)) - ort(r.slice(i - 59, i + 1))**2)); }
  // sinyaller ve tepkisiz kontroller, ayni tekrar kurali (sembol basina 5 seans)
  const SIG = [], TEP = [], sonS = {}, sonK = {};
  for(const s of S){ const a = D[s]; for(let i = 61; i < a.length - 1; i++){ const h = a.slice(i - 60, i), k = a[i], prev = h[h.length - 1], pm = prev.c/h[h.length - 5].c - 1;
      if(pm > ESIK) continue; const tv0 = median(h.slice(-20).map(b => b.v)); if(!tv0 || k.v/tv0 < 1.25) continue;
      const destek = Math.min(...h.slice(-3).map(b => b.l));
      if(k.c > prev.h){ const x = evaluate("bist", s, a.slice(i - 60, i + 1), Date.parse(k.g + "T15:30:00Z")); if(!x || x.setup !== "TEPKI") continue; if(sonS[s] != null && i - sonS[s] < SR) continue; sonS[s] = i; SIG.push({ s, i, g:k.g, pm, destek, vm:k.v/tv0 }); }
      else { if(sonK[s] != null && i - sonK[s] < SR) continue; sonK[s] = i; TEP.push({ s, i, g:k.g, pm, destek, vm:k.v/tv0 }); } } }
  const sinyalGun = new Set(SIG.map(x => x.g)); { const ay = new Set(XU.map(b => b.g.slice(0,7)).filter(m => m >= SIG.reduce((m2, x) => x.g < m2 ? x.g : m2, '9').slice(0,7))); console.log(`ayda ortalama ${(SIG.length/ay.size).toFixed(1)} sinyal (${ay.size} ay)`); } console.log(`derin tepki sinyali ${SIG.length} (${sinyalGun.size} gun) · ayni gunlerde tepkisiz kontrol ${TEP.filter(x => sinyalGun.has(x.g)).length}`);
  for(const H of [.05, .08]){ console.log(`\n===== HEDEF +%${H*100} =====`);
    const R = SIG.map(x => ({ ...x, k:kollar(D[x.s], x.i, x.destek, H) })).filter(x => x.k);
    const TK = {}; for(const x of TEP){ if(!sinyalGun.has(x.g)) continue; const k = kollar(D[x.s], x.i, x.destek, H); if(k) (TK[x.g] = TK[x.g] || []).push(k); }
    // esli kontrol: ayni gun, sinyal/tepkisiz olmayan, oynaklik en yakin 8, ortalama
    const yasak = new Set([...SIG, ...TEP].map(x => x.s + x.g)); const EK = new Map();
    for(const x of R){ const v0 = VOL[x.s][x.i], C = []; for(const s2 of S){ if(s2 === x.s || yasak.has(s2 + x.g)) continue; const i2 = IX[s2].get(x.g); if(i2 == null || i2 < 61 || i2 + 1 >= D[s2].length || !isFinite(VOL[s2][i2])) continue; C.push([Math.abs(Math.log(VOL[s2][i2]/v0)), s2, i2]); }
      C.sort((p, r) => p[0] - r[0]); EK.set(x, C.slice(0, 8).map(([, s2, i2]) => kollar(D[s2], i2, Math.min(...D[s2].slice(i2 - 3, i2).map(b => b.l)), H))); }
    const boot = m => { if(m.length < 10) return [NaN, NaN]; const B = []; for(let b = 0; b < 3000; b++){ const s = []; while(s.length < m.length){ const st = Math.floor(rnd()*m.length); for(let k = 0; k < 20 && s.length < m.length; k++) s.push(m[(st + k) % m.length]); } B.push(ort(s)); } B.sort((p, r) => p - r); return [B[75], B[2924]]; };
    for(const [kol, ad] of [["A", "A acilistan"]]){
      const dol = R.filter(x => x.k[kol]), G = {}; for(const x of dol){ const g = G[x.g] = G[x.g] || { s:[], t:[], e:[] }; g.s.push(x.k[kol].r); const ek = EK.get(x).map(z => z[kol]).filter(Boolean).map(z => z.r); if(ek.length) g.e.push(ort(ek)); }
      for(const g of Object.keys(G)){ const t = (TK[g] || []).map(z => z[kol]).filter(Boolean).map(z => z.r); G[g].t = t; }
      const gl = Object.keys(G).sort(), ms = gl.map(g => ort(G[g].s)), dT = gl.filter(g => G[g].t.length).map(g => ort(G[g].s) - ort(G[g].t)), dE = gl.filter(g => G[g].e.length).map(g => ort(G[g].s) - ort(G[g].e)), h = Math.floor(ms.length/2), ciT = boot(dT), ciE = boot(dE), hT = Math.floor(dT.length/2);
      console.log(`${ad.padEnd(20)} dolan ${dol.length}/${R.length} · ${gl.length} gun · net(gun) ${f2(ort(ms))} (yarilar ${f2(ort(ms.slice(0, h)))} / ${f2(ort(ms.slice(h)))}) · hedef %${(dol.filter(x => x.k[kol].X >= x.k[kol].E*(1 + H) - 1e-9).length/dol.length*100).toFixed(0)}`
        + `\n${"".padEnd(20)} TEPKISIZ'e fark ${f2(ort(dT))} %95 [${f2(ciT[0])}, ${f2(ciT[1])}] (${dT.length} gun; yarilar ${f2(ort(dT.slice(0, hT)))} / ${f2(ort(dT.slice(hT)))}) · tepkisiz net ${f2(ort(gl.filter(g => G[g].t.length).map(g => ort(G[g].t))))}`
        + `\n${"".padEnd(20)} ESLI(8 ort.)'ye fark ${f2(ort(dE))} %95 [${f2(ciE[0])}, ${f2(ciE[1])}]` + (kol !== "A" ? ` · belirsiz sira ${dol.filter(x => x.k[kol].belirsiz).length}` : "")); }
    // KASA
    const takvim = [...new Set(XU.map(b => b.g))].filter(g => g >= SIG.reduce((m, x) => x.g < m ? x.g : m, "9")).sort();
    const xuF = new Map(XU.map(b => [b.g, b.c]));
    const kasa = (ad, kol) => { const ev = {}; for(const x of R){ const z = x.k[kol]; if(!z) continue; const a = D[x.s], gE = a[z.ib].g; (ev[gE] = ev[gE] || []).push({ s:x.s, E:z.E, X:z.X, gC:a[z.j].g, vm:x.vm }); }
      let nakit = 50000, eqD = 50000; const acik = [], ay = {}; let tepe = 50000, mdd = 0, n = 0, bos = 0;
      for(const g of takvim){ const L = (ev[g] || []).sort((p, r) => r.vm - p.vm);
        for(const e of L){ if(acik.length >= 3){ bos++; continue; } const lot = Math.floor(Math.min(nakit, eqD/3)/(e.E*(1 + MAL/2))); if(lot < 1){ bos++; continue; } nakit -= lot*e.E*(1 + MAL/2); acik.push({ ...e, lot }); n++; }
        for(let k = acik.length - 1; k >= 0; k--) if(acik[k].gC <= g){ nakit += acik[k].lot*acik[k].X*(1 - MAL/2); acik.splice(k, 1); }
        let eq = nakit; for(const p of acik){ const i = IX[p.s].get(g); let c = i != null ? D[p.s][i].c : null; if(c == null){ const a = D[p.s]; for(let k = a.length - 1; k >= 0; k--) if(a[k].g < g){ c = a[k].c; break; } } eq += p.lot*c; }
        eqD = eq; ay[g.slice(0, 7)] = eq; tepe = Math.max(tepe, eq); mdd = Math.min(mdd, eq/tepe - 1); }
      const A = Object.keys(ay).sort(); let o = 50000; const ag = A.map(m => { const r = ay[m]/o - 1; o = ay[m]; return r; }), carp = ag.reduce((p, r) => p*(1 + r), 1);
      console.log(`${ad.padEnd(22)} islem ${n} (yer yoktu ${bos}) · 50.000 → ${Math.round(ay[A[A.length - 1]]).toLocaleString("tr-TR")} TL · aylik carpim ${carp.toFixed(3)} · arti ay ${ag.filter(r => r > 0).length}/${ag.length} · max dusus ${f2(mdd)} · bos ay ${ag.filter(r => r === 0).length}`); return A; };
    console.log(`-- KASA (50.000 TL, 3 yuva) --`); const A = kasa("A acilistan", "A");
    const xu0 = xuF.get(takvim[0]), xu1 = xuF.get(takvim[takvim.length - 1]); console.log(`XU100 ayni donem al-tut: ${f2(xu1/xu0 - 1)} (${takvim[0]} → ${takvim[takvim.length - 1]})`); }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
