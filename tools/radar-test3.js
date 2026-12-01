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
  // ---- GIRIS POLITIKALARI (dipten>12 ve dipten<=12 ayri): cikis B2, maliyet %0,75. Giris mumu karar sonrasi; limit emirler sadece sonraki mumlarda dolar (ayni mum icinde dolmus sayilmaz)
  function giris(K, i, pol){ const f = K.c[i];   // sinyal mumu kapanisi
    if(pol === "hemen") return { i0:i + 1, g:K.o[i + 1] };
    if(pol.startsWith("limit")){ const [, y, m] = pol.split(":").map(Number); const lim = f*(1 - y/100); for(let k = i + 1; k <= Math.min(K.n - 1, i + m); k++){ if(K.o[k] <= lim) return { i0:k, g:K.o[k] }; if(K.l[k] <= lim) return { i0:k + 1 > K.n - 1 ? null : k, g:lim, ayniMum:true }; } return null; }
    if(pol.startsWith("teyit")){ const [, m] = pol.split(":").map(Number); const k = i + m; if(k + 1 >= K.n) return null; return K.c[k] >= f ? { i0:k + 1, g:K.o[k + 1] } : null; }
    return null; }
  function cikB2(K, i0, g, ayniMum){ if(!tam(K, i0, UFUK)) return null; let st = g*.8, tepe = g; for(let i = i0; i < i0 + UFUK; i++){ if(!(ayniMum && i === i0) && K.l[i] <= st) return Math.min(st, K.o[i])/g - 1; if(!(ayniMum && i === i0) && K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*1.15) st = Math.max(st, tepe*.7); if(tepe >= g*1.25) st = Math.max(st, g*1.004); if(tepe >= g*1.35) st = Math.max(st, tepe*.88); } return K.c[i0 + UFUK - 1]/g - 1; }
  const POL = { "hemen al (bugunku)":"hemen", "limit -%3, 2 saat":"limit:3:24", "limit -%5, 4 saat":"limit:5:48", "limit -%8, 6 saat":"limit:8:72", "1 saat sonra hala ustundeyse al":"teyit:12", "2 saat sonra hala ustundeyse al":"teyit:24" };
  for(const [ad, adim] of [["15 dk tarama (bulut)", 3], ["5 dk tarama (PC acik)", 1]]){ const SIN = radar(adim, [6, 3, .03]); console.log(`\n######## Giris politikalari · ${ad} · ${SIN.length} sinyal · cikis B2 · maliyet %0,75`);
    for(const [ga, f] of [["dipten>12", x => x.dipten > .12], ["dipten<=12", x => x.dipten <= .12]]){ const G = SIN.filter(f); const y = Math.floor(G.length/2);
      for(const [pa, pol] of Object.entries(POL)){ const R = []; for(const s of G){ const K = D[s.b], e = giris(K, s.i, pol); if(!e) { R.push({ s, dol:false }); continue; } const r = cikB2(K, e.i0, e.g, e.ayniMum); if(r == null) continue; R.push({ s, dol:true, net:r - .0075, mfe:null }); }
        const Dl = R.filter(r => r.dol), n = Dl.length, o = A => A.length ? (A.reduce((t, r) => t + r.net, 0)/A.length*100).toFixed(2) : "-", ilk = Dl.filter(r => G.indexOf(r.s) < y), ikinci = Dl.filter(r => G.indexOf(r.s) >= y);
        const top = Dl.reduce((t, r) => t + 250*r.net, 0), zam = POMPA.filter(p => Dl.some(r => r.s.b === p.b && r.s.karar >= p.hitLo - 2*3600000 && r.s.karar <= p.hitLo - 5*60000)).length, buyuk = Dl.filter(r => r.net > .3).length;
        console.log(`  ${ga.padEnd(10)} ${pa.padEnd(32)} dolan ${n}/${G.length} · ort ${o(Dl)}% (ilk ${o(ilk)} / ikinci ${o(ikinci)}) · karda %${n ? Math.round(Dl.filter(r => r.net > 0).length/n*100) : 0} · +%30 ustu ${buyuk} · 250 TL ile ${Math.round(top)} TL · zamaninda pompa ${zam}`); } } }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn · run ${process.env.GITHUB_RUN_ID || "-"}`); })();
