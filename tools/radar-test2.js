// GECICI v2: sabit tarihli, olgunlasmis (her giris 96 saat sonuc verisine sahip) radar deneyi.
// GPT onerisi: A ve B2 x (hepsi / dipten<=12 / dipten>12) x gecikme 0/5/15 dk x maliyet %0,2/%0,75/%1,5; esleskin B2-A farki + gun blok bootstrap;
// esik 4x/6x/8x ortusme; gunluk bildirim butcesi 1/3/5 (cevrimici: gunun ilk N oncelikli sinyali).
const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, M5 = 300000, ISINMA = 320, UFUK = 1152;
const AS_OF = Math.floor(Date.now()/M5)*M5 - M5, SIG_END = Math.floor((AS_OF - 4*86400000 - M5)/86400000)*86400000, SIG_START = SIG_END - 14*86400000, VERI_BAS = SIG_START - ISINMA*M5;
const bekle = ms => new Promise(r => setTimeout(r, ms)), iso = t => new Date(t).toISOString().slice(0, 16);
async function j(u, d = 3){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
async function trListe(){ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(); if(!r?.[0]?.veri?.L?.length) throw new Error("TR evreni okunamadi"); return { L:r[0].veri.L, gun:r[0].veri.gun }; }
(async () => { const t0 = Date.now(), TR = await trListe();
  console.log(`AS_OF ${iso(AS_OF)} · sinyal donemi ${iso(SIG_START)} -> ${iso(SIG_END)} (14 gun) · sonuc verisi ${iso(SIG_END)} -> ${iso(AS_OF)} · TR evreni ${TR.L.length} (${TR.gun}, bugunku evren: tarihsel tekrar)`);
  const D = {}; let hata = 0; const kuyruk = [...TR.L];
  await Promise.all(Array.from({ length:6 }, async () => { while(kuyruk.length){ const b = kuyruk.shift(), K = { t:[], o:[], h:[], l:[], c:[], q:[], cnt:[] }; let s = VERI_BAS;
      try{ while(s <= AS_OF){ const r = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=5m&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r){ if(+m[0] > AS_OF) break; K.t.push(+m[0]); K.o.push(+m[1]); K.h.push(+m[2]); K.l.push(+m[3]); K.c.push(+m[4]); K.q.push(+m[7]); K.cnt.push(+m[8]); } s = +r[r.length - 1][0] + M5; if(r.length < 1000) break; await bekle(50); } }catch(e){ hata++; continue; }
      if(K.t.length > ISINMA + 300){ K.n = K.t.length; K.idx = new Map(K.t.map((t, i) => [t, i])); const P = [0], N = [0]; for(let i = 0; i < K.n; i++){ P.push(P[i] + K.q[i]); N.push(N[i] + K.cnt[i]); } K.P = P; K.N = N; D[b] = K; } } }));
  const C = Object.keys(D); console.log(`veri: ${C.length} coin (indirme hatasi ${hata}) · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // pencere butunlugu: [i, i+k) araliginda zaman damgalari 5 dk aralikli mi
  const tam = (K, i, k) => i >= 0 && i + k <= K.n && K.t[i + k - 1] - K.t[i] === (k - 1)*M5;
  const S = (K, a, b, A) => A[b] - A[a];
  function oz(K, i){ if(!tam(K, i - 311, 312)) return null; const c = K.c[i], q24 = S(K, i - 287, i + 1, K.P), n24 = S(K, i - 287, i + 1, K.N); if(q24 < 150000) return null;
    const son2 = S(K, i - 23, i + 1, K.P), tab = S(K, i - 311, i - 23, K.P)/24*2; let dip = Infinity; for(let k = i - 287; k <= i; k++) dip = Math.min(dip, K.l[k]);
    return { c, q24, ch:c/K.c[i - 288] - 1, hk:tab > 0 ? son2/tab : 0, m4:c/K.c[i - 48] - 1, dipten:c/dip - 1, q15:S(K, i - 2, i + 1, K.P), n15:S(K, i - 2, i + 1, K.N), iv:q24 > 0 ? S(K, i - 2, i + 1, K.P)/(q24/96) : 0, ic:n24 > 0 ? S(K, i - 2, i + 1, K.N)/(n24/96) : 0, m15:c/K.o[i - 2] - 1 }; }
  // cikislar: i0 = giris mumu, g = giris fiyati; UFUK mum (96 saat) tam degilse null
  function cik(K, i0, g, kural){ if(!tam(K, i0, UFUK)) return null; let st = g*.8, tepe = g;
    for(let i = i0; i < i0 + UFUK; i++){ if(K.l[i] <= st) return Math.min(st, K.o[i])/g - 1; if(K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*1.15) st = Math.max(st, tepe*.7); if(kural === "B2"){ if(tepe >= g*1.25) st = Math.max(st, g*1.004); if(tepe >= g*1.35) st = Math.max(st, tepe*.88); } }
    return K.c[i0 + UFUK - 1]/g - 1; }
  // pompa olaylari: karar bilinen an (mum kapanisi) f0 = kapanis; 60 dk icinde +%20 ilk temas mumu [acilis, kapanis]; sadece radarin degerlendirebildigi donemde
  const POMPA = []; for(const b of C){ const K = D[b]; let son = -Infinity; for(let i = 0; i < K.n - 12; i++){ const tk = K.t[i] + M5; if(tk < SIG_START || tk > SIG_END || tk - son < 6*3600000 || !tam(K, i, 13)) continue; const f0 = K.c[i];
      for(let k = i + 1; k <= i + 12; k++) if(K.h[k] >= f0*1.2){ POMPA.push({ b, bilinen:tk, hitLo:K.t[k], hitHi:K.t[k] + M5, mfe60:Math.max(...K.h.slice(i + 1, i + 13))/f0 - 1, mfe120:Math.max(...K.h.slice(i + 1, Math.min(K.n, i + 25)))/f0 - 1 }); son = tk; break; } } }
  console.log(`pompa olayi (60 dk'da +%20, sinyal doneminde): ${POMPA.length}`);
  // radar: adim (mum), ivme esigi
  function radar(adim, ev){ const SIN = [], gor = {};
    for(let t = SIG_START; t <= SIG_END; t += adim*M5){ const X = [];
      for(const b of C){ const K = D[b], i = K.idx.get(t); if(i == null) continue; const x = oz(K, i); if(x) X.push({ b, i, ...x }); }
      const top60 = X.filter(x => x.ch > .01).sort((a, b) => b.ch - a.ch).slice(0, 60), set = new Set(top60.map(x => x.b));
      const aday = top60.concat(X.filter(x => !set.has(x.b) && x.iv >= 3 && x.ic >= 2 && x.m15 > .005 && x.q15 >= 20000 && x.n15 >= 40).sort((a, b) => b.iv - a.iv).slice(0, 30));
      for(const x of aday){ const klasik = x.hk >= 4 && x.m4 >= .06, ivm = ev != null && x.iv >= ev[0] && x.ic >= ev[1] && x.m15 >= ev[2] && x.q15 >= 20000 && x.n15 >= 40;
        if((klasik || ivm) && x.m4 <= .4 && x.dipten <= .6 && !(t - (gor[x.b] || 0) < 12*3600000)){ gor[x.b] = t; SIN.push({ id:`${x.b}@${t}`, b:x.b, i:x.i, karar:t + M5, dipten:x.dipten, ivm, klasik }); } } }
    return SIN; }
  const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, med = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : NaN; }, p5 = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length*.05)] : NaN; };
  const f2 = v => isFinite(v) ? (v*100).toFixed(2) : "-";
  function sonuc(SIN, gecikme, maliyet){ return SIN.map(s => { const K = D[s.b], i0 = s.i + 1 + gecikme; if(i0 >= K.n) return null; const g = K.o[i0], a = cik(K, i0, g, "A"), b2 = cik(K, i0, g, "B2"); if(a == null || b2 == null) return null; return { ...s, A:a - maliyet, B2:b2 - maliyet, gun:Math.floor(s.karar/86400000) }; }).filter(Boolean); }
  function zamaninda(SIN){ let z = 0; const onc = []; for(const p of POMPA){ const s = SIN.filter(x => x.b === p.b && x.karar >= p.hitLo - 2*3600000 && x.karar <= p.hitLo - 5*60000).sort((a, b) => a.karar - b.karar)[0]; if(s){ z++; onc.push([(p.hitLo - s.karar)/60000, (p.hitHi - s.karar)/60000]); } } return { z, onc }; }
  function bootstrap(R, k){ const gunler = [...new Set(R.map(r => r.gun))], G = Object.fromEntries(gunler.map(g => [g, R.filter(r => r.gun === g).map(r => r.B2 - r.A)])), out = [];
    let tohum = 12345; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
    for(let b = 0; b < 2000; b++){ const A = []; for(let i = 0; i < gunler.length; i++) A.push(...G[gunler[Math.floor(rnd()*gunler.length)]]); out.push(ort(A)); } out.sort((a, b) => a - b); return [out[Math.floor(out.length*.025)], out[Math.floor(out.length*.975)]]; }
  for(const [ad, adim] of [["15 dk tarama (bulut)", 3], ["5 dk tarama (PC acik)", 1]]){ const SIN = radar(adim, [6, 3, .03]), Z = zamaninda(SIN);
    console.log(`\n######## ${ad} · ivme 6x/3x/%3 · ${SIN.length} sinyal (gunde ${(SIN.length/14).toFixed(1)}) · zamaninda pompa ${Z.z}/${POMPA.length} · medyan oncu ${med(Z.onc.map(o => o[0])).toFixed(0)}-${med(Z.onc.map(o => o[1])).toFixed(0)} dk`);
    for(const [gec, gad] of [[0, "gecikme 0"], [1, "gecikme 5 dk"], [3, "gecikme 15 dk"]]){ const R0 = sonuc(SIN, gec, 0);
      for(const mal of [.002, .0075, .015]){ const R = R0.map(r => ({ ...r, A:r.A - mal, B2:r.B2 - mal }));
        if(gec > 0 && mal !== .0075) continue;   // tabloyu kisa tut: gecikmede sadece orta maliyet
        console.log(`  -- ${gad} · maliyet %${(mal*100).toFixed(2)} · olgun ${R.length}/${SIN.length}`);
        for(const [ga, f] of [["hepsi", r => true], ["dipten<=12", r => r.dipten <= .12], ["dipten>12", r => r.dipten > .12]]){ const X = R.filter(f); if(!X.length) continue;
          const satir = k => { const v = X.map(r => r[k]), ust5 = [...v].sort((a, b) => b - a).slice(5); return `ort ${f2(ort(v))} med ${f2(med(v))} en kotu%5 ${f2(p5(v))} ilk5 haric ${f2(ort(ust5))}`; };
          const d = X.map(r => r.B2 - r.A), ci = X.length > 20 ? bootstrap(X) : [NaN, NaN];
          console.log(`    ${ga.padEnd(11)} n=${String(X.length).padEnd(4)} A: ${satir("A")} | B2: ${satir("B2")} | B2-A ${f2(ort(d))} (gun-blok %95: ${f2(ci[0])} / ${f2(ci[1])})`); } } } }
  // esik ortusmesi (15 dk)
  { const E = { "4x":[4, 2, .02], "6x":[6, 3, .03], "8x":[8, 4, .04] }, Y = {}; for(const [k, e] of Object.entries(E)){ const SIN = radar(3, e); Y[k] = new Set(); for(const p of POMPA){ if(SIN.some(x => x.b === p.b && x.karar >= p.hitLo - 2*3600000 && x.karar <= p.hitLo - 5*60000)) Y[k].add(p.b + "@" + p.bilinen); } Y[k + "n"] = SIN.length; }
    const sad = (a, b) => [...Y[a]].filter(x => !Y[b].has(x)).length; console.log(`\n######## Esik ortusmesi (15 dk): 4x ${Y["4xn"]} sinyal / ${Y["4x"].size} zamaninda · 6x ${Y["6xn"]} / ${Y["6x"].size} · 8x ${Y["8xn"]} / ${Y["8x"].size} · sadece 4x ${sad("4x", "6x")} · sadece 6x ${sad("6x", "4x")} · sadece 8x(6x'e gore) ${sad("8x", "6x")} · sadece 6x(8x'e gore) ${sad("6x", "8x")}`); }
  // gunluk bildirim butcesi (15 dk, oncelik: dipten<=12 once; gun icinde ZAMAN sirasiyla ilk N — cevrimici, ileriye bakmadan), gecikme 5 dk, maliyet %0,75, B2
  { const SIN = radar(3, [6, 3, .03]), R = sonuc(SIN, 1, .0075); console.log(`\n######## Gunluk bildirim butcesi (15 dk tarama, gecikme 5 dk, maliyet %0,75, cikis B2; 250 TL/islem)`);
    for(const N of [1, 3, 5, 99]){ const sec = [], say = {}; for(const r of [...R].sort((a, b) => a.karar - b.karar)){ if(r.dipten > .12) continue; say[r.gun] = (say[r.gun] || 0) + 1; if(say[r.gun] <= N) sec.push(r); }
      const gunTL = {}; sec.forEach(r => gunTL[r.gun] = (gunTL[r.gun] || 0) + 250*r.B2); const zt = POMPA.filter(p => sec.some(x => x.b === p.b && x.karar >= p.hitLo - 2*3600000 && x.karar <= p.hitLo - 5*60000)).length;
      console.log(`  gunde en fazla ${N === 99 ? "hepsi" : N}: ${sec.length} bildirim · zamaninda pompa ${zt} (100 bildirimde ${(zt/sec.length*100).toFixed(1)}) · islem basi ${f2(ort(sec.map(r => r.B2)))}% · 250 TL ile toplam ${Math.round(sec.reduce((s, r) => s + 250*r.B2, 0))} TL · en kotu gun ${Math.round(Math.min(...Object.values(gunTL)))} TL · en iyi gun ${Math.round(Math.max(...Object.values(gunTL)))} TL`); } }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn · run ${process.env.GITHUB_RUN_ID || "-"}`); })();
