// GECICI: BIST gun ici 3 kural. Yahoo 60m (730 gun) + 1d. Karar saatlik mum kapanisinda, giris SONRAKI saatlik mumun acilisi. Maliyet %0,3.
// H1 gun ici derin tepki: C[d-1]/C[d-5]-1 <= -%15 ve saatlik kapanis > dunku yuksek (gunun ilk tetigi) -> giris; cikis +%5 / gunluk kapanis 3 gun dibi altinda -> ertesi acilis / 5 seans. Kiyas: ayni sinyalin gunluk versiyonu (ertesi sabah acilis).
// H2 bosluklu dusus donusu: acilis <= dunku kapanis*0,96, ilk saatlik mum yesil (kapanis > acilis), ilk saat hacmi >= 20 gunluk ilk-saat medyani -> 2. saat acilisi al; +%3 hedef ya da gun sonu.
// H3 guclu acilis devami: ilk saat kapanisi dunku kapanisa gore >= +%3, ilk saat hacmi >= 2x medyan -> 2. saat acilisi al; +%3 hedef ya da gun sonu.
// Kontrol: ayni gun ayni saat, sinyal vermeyen, oynakligi en yakin 8 hissenin ayni giris/cikisla ORTALAMASI. Gun bloklu bootstrap.
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(2) + "%" : "-", MAL = .003;
const gunTR = t => new Date(t + 3*3600e3).toISOString().slice(0, 10); let tohum = 99; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, { ...o, headers:{ "User-Agent":"Mozilla/5.0", "Content-Type":"application/json" } }); if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1500); } } }
async function yh(s, iv, rg){ const r = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${s}?range=${rg}&interval=${iv}`), x = r.chart.result[0], q = x.indicators.quote[0];
  return x.timestamp.map((t, i) => ({ t:t*1000, g:gunTR(t*1000), o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i], v:(q.volume[i] || 0)*q.close[i] })).filter(b => [b.o, b.h, b.l, b.c].every(Number.isFinite) && b.l > 0); }
(async () => { const tv = await j("https://scanner.tradingview.com/turkey/scan", { method:"POST", body:JSON.stringify({ markets:["turkey"], filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"Value.Traded", operation:"greater", right:2e7 }], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 150] }) });
  const SY = tv.data.map(x => x.d[0]).filter(s => /^[A-Z0-9]{3,6}$/.test(s)), D = {}, q = [...SY];
  await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const s = q.shift(); try{ const h = await yh(s + ".IS", "60m", "730d"); if(h.length > 500){ const G = new Map(); for(const b of h){ if(!G.has(b.g)) G.set(b.g, []); G.get(b.g).push(b); } const dd = [...G.keys()].sort().map(g => { const L = G.get(g); return { g, o:L[0].o, h:Math.max(...L.map(x => x.h)), l:Math.min(...L.map(x => x.l)), c:L[L.length - 1].c, v:L.reduce((t, x) => t + x.v, 0) }; }); D[s] = { d:dd, di:new Map(dd.map((b, i) => [b.g, i])), G }; } }catch(e){} await bekle(100); } }));
  const S = Object.keys(D); console.log(`seri ${S.length}/${SY.length}`); const s0 = D[S[0]]; console.log("ornek gun saatleri:", [...s0.G.values()].slice(-2).map(L => L.map(b => new Date(b.t + 3*3600e3).toISOString().slice(11, 16)).join(" ")).join(" | "));
  // gunluk oynaklik
  const VOL = {}; for(const s of S){ const a = D[s].d, r = a.map((b, i) => i ? Math.log(b.c/a[i - 1].c) : 0); VOL[s] = a.map((b, i) => i < 21 ? NaN : Math.sqrt(ort(r.slice(i - 19, i + 1).map(x => x*x)))); }
  // ilk saat hacim medyani
  const ilkV = {}; for(const s of S){ const g = [...D[s].G.keys()].sort(); ilkV[s] = new Map(); const A = []; for(const d of g){ const L = D[s].G.get(d); const m = A.length >= 10 ? [...A.slice(-20)].sort((a, b) => a - b)[Math.floor(Math.min(20, A.length)/2)] : NaN; ilkV[s].set(d, m); if(L[0]) A.push(L[0].v); } }
  // gun ici cikis: giris mumu k (saatlik indeksi L icinde), E; hedef H, gun sonu kapanis
  const gunIci = (L, k, E, H) => { for(let m = k; m < L.length; m++){ if(m > k && L[m].o >= E*(1 + H)) return L[m].o/E - 1; if(L[m].h >= E*(1 + H)) return H; } return L[L.length - 1].c/E - 1; };
  // H1 cikisi: giris gunu d (gunluk indeks di), saatlik L, k; sonra gunluk
  const h1Cikis = (s, di, L, k, E, destek) => { const a = D[s].d, T = E*1.05; for(let m = k; m < L.length; m++){ if(m > k && L[m].o >= T) return L[m].o/E - 1; if(L[m].h >= T) return .05; }
    if(a[di].c < destek){ return di + 1 < a.length ? a[di + 1].o/E - 1 : a[di].c/E - 1; }
    for(let j2 = di + 1; j2 < Math.min(a.length, di + 5); j2++){ const b = a[j2]; if(b.o >= T) return b.o/E - 1; if(b.h >= T) return .05; if(b.c < destek) return j2 + 1 < a.length ? a[j2 + 1].o/E - 1 : b.c/E - 1; if(j2 === di + 4) return b.c/E - 1; }
    return a[Math.min(a.length - 1, di + 4)].c/E - 1; };
  const SIG = { H1:[], H1g:[], H2:[], H3:[] };
  for(const s of S){ const { d:a, G } = D[s]; for(let di = 6; di < a.length; di++){ const g = a[di].g, L = G.get(g); if(!L || L.length < 4) continue; const prev = a[di - 1];
      let sic = false; for(let z = Math.max(1, di - 6); z < Math.min(a.length, di + 6); z++) if(Math.abs(a[z].o/a[z - 1].c - 1) > .3) sic = true; if(sic) continue; const pm = prev.c/a[di - 5].c - 1, destek = Math.min(a[di - 3].l, a[di - 2].l, a[di - 1].l);
      if(pm <= -.15){ for(let k = 0; k < L.length - 1; k++) if(L[k].c > prev.h){ SIG.H1.push({ s, g, di, k:k + 1, saat:k, r:h1Cikis(s, di, L, k + 1, L[k + 1].o, destek) - MAL, destek }); break; }
        // gunluk versiyon: gun kapanisi > dunku yuksek -> ertesi acilis
        if(a[di].c > prev.h && di + 1 < a.length){ const L2 = G.get(a[di + 1].g); if(L2 && L2.length) SIG.H1g.push({ s, g:a[di + 1].g, di:di + 1, k:0, r:h1Cikis(s, di + 1, L2, 0, L2[0].o, destek) - MAL }); } }
      const iv = ilkV[s].get(g), f0 = L[0];
      if(isFinite(iv) && f0.o <= prev.c*.96 && f0.c > f0.o && f0.v >= iv) SIG.H2.push({ s, g, di, k:1, r:gunIci(L, 1, L[1].o, .03) - MAL });
      if(isFinite(iv) && f0.c >= prev.c*1.03 && f0.v >= 2*iv) SIG.H3.push({ s, g, di, k:1, r:gunIci(L, 1, L[1].o, .03) - MAL }); } }
  // kontrol
  const kon = (x, tip) => { const v0 = VOL[x.s][x.di], C = []; for(const s2 of S){ if(s2 === x.s) continue; const i2 = D[s2].di.get(x.g), L = D[s2].G.get(x.g); if(i2 == null || !L || L.length <= x.k || !isFinite(VOL[s2][i2])) continue; C.push([Math.abs(Math.log(VOL[s2][i2]/v0)), s2, i2, L]); }
    C.sort((p, r) => p[0] - r[0]); const R = C.slice(0, 8).map(([, s2, i2, L]) => { const E = L[x.k].o; if(tip === "H1"){ const a = D[s2].d; const dst = Math.min(a[i2 - 3].l, a[i2 - 2].l, a[i2 - 1].l); return h1Cikis(s2, i2, L, x.k, E, dst) - MAL; } return gunIci(L, x.k, E, .03) - MAL; }); return R.length ? ort(R) : null; };
  const boot = m => { if(m.length < 10) return [NaN, NaN]; const B = []; for(let b = 0; b < 3000; b++){ const s = []; while(s.length < m.length){ const st = Math.floor(rnd()*m.length); for(let k = 0; k < 10 && s.length < m.length; k++) s.push(m[(st + k) % m.length]); } B.push(ort(s)); } B.sort((p, r) => p - r); return [B[75], B[2924]]; };
  const ay = new Set(s0.d.filter(b => b.g >= [...s0.G.keys()].sort()[0]).map(b => b.g.slice(0, 7))).size;
  for(const [t, ad] of [["H1", "H1 gun ici derin tepki (tetik saatinde al)"], ["H1g", "H1 kiyas: ayni sinyal gunluk (ertesi acilis)"], ["H2", "H2 bosluklu dusus donusu"], ["H3", "H3 guclu acilis devami"]]){ const X = SIG[t]; if(X.length < 10){ console.log(`${ad}: n${X.length} az`); continue; }
    for(const x of X) x.kon = kon(x, t.startsWith("H1") ? "H1" : "gi"); const G = {}; for(const x of X){ (G[x.g] = G[x.g] || { r:[], d:[] }).r.push(x.r); if(x.kon != null) G[x.g].d.push(x.r - x.kon); }
    const gl = Object.keys(G).sort(), m = gl.map(g => ort(G[g].r)), dm = gl.filter(g => G[g].d.length).map(g => ort(G[g].d)), h = Math.floor(m.length/2), hd = Math.floor(dm.length/2), ci = boot(dm);
    console.log(`${ad.padEnd(48)} n${String(X.length).padEnd(5)} ayda ${(X.length/ay).toFixed(1).padStart(5)} · ${gl.length} gun · net(gun) ${f2(ort(m))} (yarilar ${f2(ort(m.slice(0, h)))} / ${f2(ort(m.slice(h)))}) · kontrole FARK ${f2(ort(dm))} %95 [${f2(ci[0])}, ${f2(ci[1])}] (yarilar ${f2(ort(dm.slice(0, hd)))} / ${f2(ort(dm.slice(hd)))}) · kazanan %${(X.filter(x => x.r > 0).length/X.length*100).toFixed(0)}`); }
  const h1s = {}; for(const x of SIG.H1) (h1s[x.saat] = h1s[x.saat] || []).push(x.r); console.log("H1 tetik saatine gore (0 = ilk saat):", Object.keys(h1s).sort((a, b) => a - b).map(k => `${k}: n${h1s[k].length} ${f2(ort(h1s[k]))}`).join(" · "));
  console.log(`donem: ${[...s0.G.keys()].sort()[0]} → ${[...s0.G.keys()].sort().pop()} (${ay} ay)`); })();
