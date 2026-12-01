// GECICI v2: sabit tarihli, olgunlasmis (her giris 96 saat sonuc verisine sahip) radar deneyi.
// GPT onerisi: A ve B2 x (hepsi / dipten<=12 / dipten>12) x gecikme 0/5/15 dk x maliyet %0,2/%0,75/%1,5; esleskin B2-A farki + gun blok bootstrap;
// esik 4x/6x/8x ortusme; gunluk bildirim butcesi 1/3/5 (cevrimici: gunun ilk N oncelikli sinyali).
const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, M5 = 300000, ISINMA = 320, UFUK = 1152;
const AS_OF = Math.floor(Date.now()/M5)*M5 - M5, SIG_END = Math.floor((AS_OF - 4*86400000 - M5)/86400000)*86400000, SIG_START = SIG_END - 28*86400000, VERI_BAS = SIG_START - ISINMA*M5;
const bekle = ms => new Promise(r => setTimeout(r, ms)), iso = t => new Date(t).toISOString().slice(0, 16);
async function j(u, d = 3){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
async function trListe(){ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(); if(!r?.[0]?.veri?.L?.length) throw new Error("TR evreni okunamadi"); return { L:r[0].veri.L, gun:r[0].veri.gun }; }
(async () => { const t0 = Date.now(), TR = await trListe();
  console.log(`AS_OF ${iso(AS_OF)} · sinyal donemi ${iso(SIG_START)} -> ${iso(SIG_END)} (28 gun) · sonuc verisi ${iso(SIG_END)} -> ${iso(AS_OF)} · TR evreni ${TR.L.length} (${TR.gun}, bugunku evren: tarihsel tekrar)`);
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
  // ======== HEDEFLI CIKIS: +T hedef / -S stop / H saat, gecikme 5 dk, maliyet %0,75. Ayni mumda ikisi = stop. Kontrol: ayni taramadaki rastgele 5 coin ayni kuralla. ========
  const M = .0075, ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(2) + "%" : "-";
  function hc(K, i0, T, Sp, H){ const n = H*12; if(!tam(K, i0, Math.min(n, UFUK))) return null; const g = K.o[i0], ust = g*(1 + T), alt = g*(1 - Sp); for(let i = i0; i < i0 + n; i++){ if(i > i0 && K.o[i] <= alt) return K.o[i]/g - 1 - M; if(i > i0 && K.o[i] >= ust) return K.o[i]/g - 1 - M; if(K.l[i] <= alt) return -Sp - M; if(K.h[i] >= ust) return T - M; } return K.c[i0 + n - 1]/g - 1 - M; }
  let tohum = 99; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
  const SIN = radar(1, [6, 3, .03]), YARI = SIG_START + 14*86400000; console.log(`\nsinyal: ${SIN.length} (5 dk tarama = PC acik) · gunde ${(SIN.length/28).toFixed(1)}`);
  // kontrol havuzu: her sinyal aninda o taramada degerlendirilebilen coinlerden 5 rastgele
  const KON = SIN.map(s => { const t = s.karar - M5, H = []; for(let d = 0; d < 40 && H.length < 5; d++){ const b = C[Math.floor(rnd()*C.length)], K = D[b], i = K.idx.get(t); if(i != null && oz(K, i)) H.push({ b, i }); } return H; });
  const gunBlok = (G) => { const g = Object.keys(G).sort(), v = g.map(k => G[k]); const R = []; for(let r = 0; r < 2000; r++){ let s = 0; for(let k = 0; k < v.length; k++) s += v[Math.floor(rnd()*v.length)]; R.push(s/v.length); } R.sort((a, b) => a - b); return [R[50], R[1950]]; };
  const KUR = []; for(const T of [.03, .05, .08]) for(const Sp of [.05, .08, .2]) for(const H of [6, 24, 96]) KUR.push([T, Sp, H]);
  for(const [gad, gf] of [["hepsi", s => true], ["dipten<=12", s => s.dipten <= .12]]){ console.log(`\n=== ${gad} · her sinyale 250 TL · gun ort. = o gunun sinyallerinin ortalamasi ===`);
    console.log("kural (hedef/stop/sure)      n    isabet  islem ort  GUN ort [%95]            ilk 14g / son 14g   rastgele (ayni an)  fark   | 28 gunde 250 TL'lik islemlerle toplam");
    for(const [T, Sp, H] of KUR){ const R = [], G = {}, G1 = {}, G2 = {}, RK = []; SIN.forEach((s, k) => { if(!gf(s)) return; const K = D[s.b], i0 = s.i + 2; if(i0 >= K.n) return; const r = hc(K, i0, T, Sp, H); if(r == null) return; R.push(r); const g = Math.floor(s.karar/864e5); (G[g] ||= []).push(r); (s.karar < YARI ? G1 : G2)[g] = 1;
        for(const x of KON[k]){ const q = hc(D[x.b], x.i + 2, T, Sp, H); if(q != null) RK.push(q); } });
      const GO = Object.fromEntries(Object.entries(G).map(([g, a]) => [g, ort(a)])), ci = gunBlok(GO), y1 = ort(Object.keys(G1).map(g => GO[g])), y2 = ort(Object.keys(G2).map(g => GO[g]));
      console.log(`+%${(T*100).toFixed(0)} / -%${(Sp*100).toFixed(0)} / ${String(H).padStart(2)} sa`.padEnd(28) + `${String(R.length).padEnd(5)}%${(R.filter(r => r > 0).length/R.length*100).toFixed(0).padStart(3)}   ${f2(ort(R)).padStart(7)}   ${f2(ort(Object.values(GO))).padStart(7)} [${f2(ci[0])}, ${f2(ci[1])}]   ${f2(y1)} / ${f2(y2)}   ${f2(ort(RK)).padStart(7)}   ${f2(ort(R) - ort(RK)).padStart(7)} | ${Math.round(R.reduce((t, r) => t + 250*r, 0))} TL (${R.length} islem)`); } }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
