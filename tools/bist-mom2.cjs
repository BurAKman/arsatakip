// GECICI: BIST MOMENTUM derin analiz (GPT adim 1-3). Evren: TUM hisseler, likidite sinyal gununde (20 seans ort. >= 20 mn TL). Yahoo 3 yil. Maliyet %0,3 (gidis-donus).
// Sira: her pazartesi kapanisi, son 20 seans getirisi. Giris sali acilisi (tavandan acilan alinmaz). Cikis: 20 seans sonra kapanis (10 seans ayrica).
// (2) sira kovalari 1-5 / 6-10 / 11-15 + ESLI KONTROL: ayni gun, sira 31+, 20 seans ort. islem tutari 1/2x-2x, en fazla 10 hissenin ortalamasi.
// (3) KASA cesitleri: 4 dilim (her hafta bir dilim, 20 seans), tek nakit, ay sonu deger. A ilk5 esit · B ilk15 esit · C ilk5 ters-oynaklik · D ilk5 + piyasa filtresi (XTUMY/XU100 50g ort. altinda yarim) · E ilk15 + filtre + ters-oynaklik.
// (1) EYLUL 2026 dokumu: A kasasinin Eylul icindeki her pozisyonunun katkisi.
const D1 = 864e5, MAL = .3, ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-", bekle = ms => new Promise(r => setTimeout(r, ms));
let tohum = 5; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, o); if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1200); } } }
(async () => { const t0 = Date.now();
  const tv = await j("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ markets:["turkey"], filter:[{ left:"type", operation:"equal", right:"stock" }], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 700] }) });
  const SY = ["XU100", "XTUMY", ...tv.data.map(x => x.d[0]).filter(s => /^[A-Z0-9]{3,6}$/.test(s))], D = {}, q = [...SY];
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const s = q.shift(); try{ const r = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${s}.IS?range=3y&interval=1d`), x = r.chart.result[0], Q = x.indicators.quote[0];
        const A = x.timestamp.map((t, i) => [new Date(t*1000 + 3*36e5).toISOString().slice(0, 10), Q.open[i], Q.high[i], Q.low[i], Q.close[i], (Q.volume[i] || 0)*Q.close[i]]).filter(a => a.slice(1, 5).every(Number.isFinite) && a[3] > 0);
        if(A.length > 120) D[s] = { g:A.map(a => a[0]), o:A.map(a => a[1]), h:A.map(a => a[2]), l:A.map(a => a[3]), c:A.map(a => a[4]), v:A.map(a => a[5]) }; }catch(e){} await bekle(60); } }));
  const X = D.XU100, XT = D.XTUMY || null; delete D.XU100; delete D.XTUMY; const C = Object.keys(D); for(const s of C) D[s].ix = new Map(D[s].g.map((g, i) => [g, i]));
  console.log(`veri ${C.length} hisse · XTUMY ${XT ? "var" : "yok (XU100 kullanilacak)"} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const P = XT || X, Pix = new Map(P.g.map((g, i) => [g, i])), piyUst = g => { const i = Pix.get(g); if(i == null || i < 50) return true; return P.c[i] > ort(P.c.slice(i - 49, i + 1)); };
  const likT = (K, i) => ort(K.v.slice(i - 20, i)), gunler = X.g, yari = gunler[Math.floor(gunler.length*.55)];
  const sd20 = (K, i) => { const r = []; for(let k = i - 19; k <= i; k++) r.push(K.c[k]/K.c[k - 1] - 1); const m = ort(r); return Math.sqrt(ort(r.map(x => (x - m)**2))) || .01; };
  const sonuc = (K, i, h) => { const i0 = i + 1; if(i0 >= K.c.length) return null; if(K.o[i0] >= K.c[i]*1.095) return "tavan"; if(i0 + h - 1 >= K.c.length) return null; return (K.c[i0 + h - 1]/K.o[i0] - 1)*100 - MAL; };
  const HAF = [];
  for(let w = 21; w < gunler.length - 1; w++){ const g = gunler[w]; if(new Date(g + "T12:00:00Z").getUTCDay() !== 1) continue;
    const L = C.map(s => { const K = D[s], i = K.ix.get(g); if(i == null || i < 21) return null; const lt = likT(K, i); if(lt < 2e7) return null; return { s, i, m:K.c[i]/K.c[i - 20] - 1, lt, sd:sd20(K, i) }; }).filter(Boolean); if(L.length < 60) continue; L.sort((a, b) => b.m - a.m); L.forEach((x, r) => x.sira = r + 1); HAF.push({ g, w, L, piy:piyUst(g) }); }
  // (2) kovalar + esli kontrol
  console.log(`\n== (2) SIRA KOVALARI vs ESLI KONTROL (ayni gun, sira 31+, likidite 1/2x-2x) · ${HAF.length} hafta ==`);
  for(const h of [10, 20]){ const KV = { "1-5":[1, 5], "6-10":[6, 10], "11-15":[11, 15], "16-30":[16, 30] };
    for(const [ad, [a, b]] of Object.entries(KV)){ const GD = [], GM = []; let n = 0, tav = 0;
      for(const H of HAF){ const ds = [], ms = []; for(const x of H.L.filter(x => x.sira >= a && x.sira <= b)){ const r = sonuc(D[x.s], x.i, h); if(r === "tavan"){ tav++; continue; } if(r == null) continue; n++; const kon = H.L.filter(y => y.sira > 30 && y.lt >= x.lt/2 && y.lt <= x.lt*2).slice(0, 10).map(y => sonuc(D[y.s], y.i, h)).filter(v => typeof v === "number"); ms.push(r); if(kon.length) ds.push(r - ort(kon)); }
        if(ms.length) GM.push([H.g, ort(ms)]); if(ds.length) GD.push([H.g, ort(ds)]); }
      const d = GD.map(x => x[1]), B = []; for(let k = 0; k < 2000; k++){ const s = []; while(s.length < d.length){ const st = Math.floor(rnd()*d.length); for(let z = 0; z < 6 && s.length < d.length; z++) s.push(d[(st + z) % d.length]); } B.push(ort(s)); } B.sort((p, q2) => p - q2);
      console.log(`  ${h} seans · sira ${ad.padEnd(5)} n${String(n).padEnd(5)} net ${f2(ort(GM.map(x => x[1])))} · esli kontrole fark ${f2(ort(d))} [${f2(B[50])}, ${f2(B[1949])}] (yarilar ${f2(ort(GD.filter(x => x[0] < yari).map(x => x[1])))} / ${f2(ort(GD.filter(x => x[0] >= yari).map(x => x[1])))}) · tavan atlandi ${tav}`); } }
  // (3) kasa cesitleri
  const fiyat = (s, g) => { const K = D[s], i = K.ix.get(g); if(i != null) return K.c[i]; let lo = 0, hi = K.g.length - 1, r = null; while(lo <= hi){ const m = (lo + hi) >> 1; if(K.g[m] < g){ r = K.c[m]; lo = m + 1; } else hi = m - 1; } return r; };
  const hafG = new Map(HAF.map(H => [H.g, H]));
  const KASA = (ad, sec, agirlik, filtre, dokum) => { let nakit = 50000; const dil = [], ay = {}, eylul = [];
    for(let w = 0; w < gunler.length; w++){ const g = gunler[w];
      for(let k = dil.length - 1; k >= 0; k--){ if(w >= dil[k].bitis){ for(const p of dil[k].p){ const f = fiyat(p.s, g); nakit += p.adet*f*(1 - MAL/200); if(dokum) eylul.push({ ...p, cik:g, fc:f }); } dil.splice(k, 1); } }
      const H = w > 0 ? hafG.get(gunler[w - 1]) : null;
      if(H && dil.length < 4){ let S = sec(H.L).filter(x => { const K = D[x.s], i = K.ix.get(g); return i != null && !(K.o[i] >= K.c[i - 1]*1.095); }); const eq = nakit + dil.reduce((t, d) => t + d.p.reduce((u, p) => u + p.adet*(fiyat(p.s, g) || 0), 0), 0); let pay = Math.min(nakit, eq/4); if(filtre && !H.piy) pay /= 2;
        if(S.length && pay > 100){ const wts = agirlik === "ters" ? S.map(x => 1/x.sd) : S.map(() => 1), tw = wts.reduce((a, b) => a + b, 0); const Pp = S.map((x, k) => { const f = D[x.s].o[D[x.s].ix.get(g)]; return { s:x.s, giris:g, fg:f, adet:pay*wts[k]/tw/(f*(1 + MAL/200)) }; }); nakit -= pay; dil.push({ p:Pp, bitis:w + 20 }); } }
      const eq = nakit + dil.reduce((t, d) => t + d.p.reduce((u, p) => u + p.adet*(fiyat(p.s, g) || 0), 0), 0); ay[g.slice(0, 7)] = eq;
      if(dokum && g.slice(0, 7) === "2026-09"){ (dokum.gun = dokum.gun || []).push([g, Math.round(eq)]); } if(dokum && g === "2026-08-31") dokum.acik = dil.flatMap(d => d.p.map(p => ({ ...p }))); }
    const A = Object.keys(ay).sort(); let o = 50000; const ag = A.map(m => { const r = ay[m]/o - 1; o = ay[m]; return r; }); let e = 50000, tepe = 50000, mdd = 0; for(const r of ag){ e *= 1 + r; tepe = Math.max(tepe, e); mdd = Math.min(mdd, e/tepe - 1); }
    const y1 = ag.slice(0, Math.floor(ag.length/2)).reduce((p, r) => p*(1 + r), 1), y2 = ag.slice(Math.floor(ag.length/2)).reduce((p, r) => p*(1 + r), 1);
    console.log(`  ${ad.padEnd(44)} 50.000 → ${Math.round(e).toLocaleString("tr-TR").padStart(9)} TL (${f2((e/50000 - 1)*100)}) · yarilar ${y1.toFixed(2)}x / ${y2.toFixed(2)}x · arti ay ${ag.filter(r => r > 0).length}/${ag.length} · en derin dusus ${f2(mdd*100)} · en kotu ay ${f2(Math.min(...ag)*100)} · Eylul'26 ${f2((ag[A.indexOf("2026-09")] ?? NaN)*100)}`);
    if(dokum){ dokum.eylul = eylul.filter(p => p.cik >= "2026-09-01" && p.cik <= "2026-10-31"); } return { A, ag }; };
  const xr = (X.c[X.c.length - 1]/X.c[X.g.indexOf(HAF[0].g)] - 1)*100;
  console.log(`\n== (3) KASA CESITLERI (4 dilim, haftalik, 20 seans tut) · ayni donem XU100 ${f2(xr)} ==`);
  const dok = {}; KASA("A: ilk 5 esit", L => L.slice(0, 5), "esit", false, dok); KASA("B: ilk 15 esit", L => L.slice(0, 15), "esit", false); KASA("C: ilk 5 ters oynaklik", L => L.slice(0, 5), "ters", false); KASA("D: ilk 5 + piyasa filtresi (yarim)", L => L.slice(0, 5), "esit", true); KASA("E: ilk 15 + filtre + ters oynaklik", L => L.slice(0, 15), "ters", true); KASA("F: sira 6-15 esit", L => L.slice(5, 15), "esit", false); KASA("G: ilk 10 + filtre", L => L.slice(0, 10), "esit", true);
  // (1) Eylul dokumu
  console.log(`\n== (1) EYLUL 2026 DOKUMU (A kasasi) ==\n  gunluk kasa: ${(dok.gun || []).map(x => `${x[0].slice(8)}:${x[1]}`).join(" ")}`);
  const A1 = (dok.acik || []).map(p => { const f0 = fiyat(p.s, "2026-08-31"), f1 = fiyat(p.s, "2026-09-30"); return { s:p.s, giris:p.giris, deger31:p.adet*f0, kat:p.adet*(f1 - f0), deg:(f1/f0 - 1)*100 }; }).sort((a, b) => a.kat - b.kat);
  console.log(`  31 Agustos'ta eldeki pozisyonlar ve Eylul katkisi (TL): ${A1.map(p => `${p.s} (alis ${p.giris}, ${f2(p.deg)}, ${Math.round(p.kat)} TL)`).join(" · ")}`);
  console.log(`  Eylul-Ekim'de kapanan islemler: ${(dok.eylul || []).map(p => `${p.s} ${p.giris}→${p.cik} ${f2((p.fc/p.fg - 1)*100)}`).join(" · ")}`);
  { const e = (S, a, b) => (S.c[S.g.findLastIndex(g => g <= b)]/S.c[S.g.findLastIndex(g => g <= a)] - 1)*100; console.log(`  XU100 Eylul: ${f2(e(X, "2026-08-31", "2026-09-30"))}${XT ? ` · XTUMY Eylul: ${f2(e(XT, "2026-08-31", "2026-09-30"))}` : ""}`); }
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
