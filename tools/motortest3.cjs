// MOTOR TEST 3 (12 Ara 2026): GPT hakem notuna gore M4 BIRIKIM + rejim IYI'nin sertlestirilmis testi.
// - 365 gun (+30g isinma) saatlik veri, sabit cikis: stop -%15 / hedef +%50 / 336s (ayrica +%20, +%30 tanisal). Parametre secimi YOK.
// - Sadece 336 saatlik penceresi tamamen bitmis sinyaller (son 14 gun disarida).
// - ESLI KONTROL: her sinyal icin AYNI SAATTE, sinyal vermeyen, likit (>=1M$), son 24s bant genisligi ve 24s getirisi en yakin 5 coin; ayni cikis.
// - Giris: sonraki saat acilisi (A) ve bir saat sonraki acilis (B, Midas elle gecikme vekili). Masraf %0,75 / %1 / %1,5.
// - Ceyrekler (~90g) ayri; hafta bloklu bootstrap (10.000) ile net ve esli fark icin %95 araligi. En iyi 5 kazanan cikarma stresi.
// - KASA: 5.000 TL, 2 esit slot, ayni coinde tek pozisyon, %1 masraf, kronolojik; aylik getiri, max dusus, yatirimda kalma, kacan sinyal. Kontrol kasasi ayni kurallarla.
// - Not: evren bugunku Binance TRY listesi (delist olanlar yok -> sonuc iyimser olabilir).
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 4; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500 + i*500)); } return null; };
const STABLE = /^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|XAUT|RWUSD|AEUR|EURI)$/;
const GUN = +(process.env.GUN || 365), SAAT = GUN*24, SP = 15, HP = 50, H = 336;
async function mumlar(s){
  const son = Math.floor(Date.now()/3600e3)*3600e3, bas = son - (SAAT + 760)*3600e3; let out = [], t = bas;
  while(t < son){ const k = await J(`${B}/klines?symbol=${s}&interval=1h&startTime=${t}&limit=1000`); if(!k || !k.length) break; out = out.concat(k); t = +k.at(-1)[0] + 3600e3; if(k.length < 1000) break; }
  return out.map(k => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], q: +k[7], tb: +k[10] }));
}
const ort = a => a.length ? a.reduce((x, y) => x + y, 0)/a.length : 0;
const med = a => { if(!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length/2)]; };
const mx = (D, a, b, f) => { let m = -Infinity; for(let j = a; j <= b; j++) m = Math.max(m, D[j][f]); return m; };
const mn = (D, a, b, f) => { let m = Infinity; for(let j = a; j <= b; j++) m = Math.min(m, D[j][f]); return m; };
// brut getiri (masrafsiz) + cikis indeksi; gir = giris mumu indeksi
function cik(D, gir, sp, hp){
  if(gir + H >= D.length) return null; const g = D[gir].o, s = g*(1 - sp/100), tp = g*(1 + hp/100);
  for(let j = gir; j <= gir + H; j++){ const x = D[j];
    if(j > gir && x.o <= s) return { r: (x.o/g - 1)*100, j, s: "stop" };
    if(x.l <= s) return { r: -sp, j, s: "stop" };
    if(x.h >= tp) return { r: hp, j, s: "hedef" }; }
  return { r: (D[gir+H].c/g - 1)*100, j: gir + H, s: "sure" };
}
(async () => {
  const T = await J(`${B}/ticker/24hr`); if(!T){ console.log("ticker yok"); return; }
  const sem = new Set(T.map(x => x.symbol));
  const L = [...new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)))].filter(b => !STABLE.test(b) && b !== "USDT" && sem.has(b + "USDT")); if(!L.includes("BTC")) L.push("BTC");
  const V = {}; let k = 0; const is = async () => { while(k < L.length){ const c = L[k++]; const d = await mumlar(c + "USDT"); if(d.length > 800) V[c] = d; } };
  await Promise.all(Array.from({ length: 8 }, is));
  const btc = V.BTC, bi = new Map(btc.map((x, j) => [x.t, j]));
  // saat -> coin -> {i, ozellikler}
  const SA = new Map(), gen = new Map();
  for(const [c, D] of Object.entries(V)){ if(c === "BTC") continue;
    for(let j = 24; j < D.length; j++){ const g = gen.get(D[j].t) || [0, 0]; g[1]++; if(D[j].c > D[j-24].c) g[0]++; gen.set(D[j].t, g); } }
  const rejim = t => { const g = gen.get(t), j = bi.get(t); if(!g || j == null || j < 24) return "?"; const br = g[0]/g[1], b24 = (btc[j].c/btc[j-24].c - 1)*100; if(br >= 0.5 && b24 > -1) return "IYI"; if(br < 0.3 || b24 < -3) return "KOTU"; return "ORTA"; };
  const sinir = btc.at(-1).t - SAAT*3600e3, sonGiris = btc.at(-1).t - (H + 2)*3600e3;
  const SIG = [];
  for(const [c, D] of Object.entries(V)){ if(c === "BTC") continue; let son = -1e9;
    for(let i = 730; i < D.length - 2; i++){ const t = D[i].t; if(t < sinir || t > sonGiris) continue;
      let liq = 0; for(let j = i - 23; j <= i; j++) liq += D[j].q; if(liq < 1e6) continue;
      const ust = mx(D, i - 24, i - 1, "h"), alt = mn(D, i - 24, i - 1, "l"), bant = ust/alt - 1, r24 = D[i].c/D[i-24].c - 1;
      let kayit = SA.get(t); if(!kayit){ kayit = []; SA.set(t, kayit); }
      const oz = { c, D, i, bant, r24, sig: false }; kayit.push(oz);
      if(i - son < 24) continue;
      let v12 = 0, t12 = 0; for(let j = i - 11; j <= i; j++){ v12 += D[j].q; t12 += D[j].tb; } let v7 = 0; for(let j = i - 168; j <= i - 13; j++) v7 += D[j].q; v7 /= 156;
      if(bant <= 0.08 && v12/12 >= 1.5*v7 && t12/v12 >= 0.52 && D[i].c > ust && rejim(t) === "IYI"){ son = i; oz.sig = true; SIG.push({ ...oz, t, hx: v12/12/v7 }); }
    } }
  // esli kontroller
  for(const s of SIG){ const ad = (SA.get(s.t) || []).filter(x => !x.sig && x.c !== s.c);
    ad.sort((a, b) => (Math.abs(a.bant - s.bant)/0.05 + Math.abs(a.r24 - s.r24)/0.05) - (Math.abs(b.bant - s.bant)/0.05 + Math.abs(b.r24 - s.r24)/0.05));
    s.kon = ad.slice(0, 5); }
  const p = x => (x >= 0 ? "+" : "") + x.toFixed(2);
  console.log(`MOTOR TEST 3 · M4 BIRIKIM + rejim IYI · ${Object.keys(V).length} coin · ${new Date(sinir).toISOString().slice(0, 10)} -> son tam pencere girisi ${new Date(sonGiris).toISOString().slice(0, 10)} · sabit stop -%${SP} hedef +%${HP} ${H}s · ${SIG.length} sinyal`);
  // olcum
  const olc = (gec, hp, mas) => SIG.map(s => { const a = cik(s.D, s.i + 1 + gec, SP, hp); if(!a) return null; const ks = s.kon.map(x => cik(x.D, x.i + 1 + gec, SP, hp)).filter(Boolean); if(!ks.length) return null;
    const kr = ort(ks.map(x => x.r)) - mas; return { t: s.t, c: s.c, net: a.r - mas, kon: kr, fark: a.r - mas - kr, s: a.s }; }).filter(Boolean);
  const hafta = t => Math.floor(t/(7*86400e3));
  const boot = (R, f) => { const W = new Map(); for(const r of R){ const w = hafta(r.t); if(!W.has(w)) W.set(w, []); W.get(w).push(r); } const ws = [...W.keys()].sort((a, b) => a - b); const out = [];
    let seed = 7; const rnd = () => (seed = (seed*1103515245 + 12345) % 2147483648)/2147483648;
    for(let b = 0; b < 10000; b++){ let top = 0, n = 0; while(n < R.length){ const bas = Math.floor(rnd()*ws.length); for(let q = 0; q < 2 && n < R.length*1.0; q++){ const arr = W.get(ws[(bas + q) % ws.length]); for(const r of arr){ top += f(r); n++; } } } out.push(top/n); }
    out.sort((a, b) => a - b); return [out[249], out[9749]]; };
  const rap = (ad, R) => { if(R.length < 5){ console.log(`  ${ad}: n=${R.length} yetersiz`); return; } const hd = R.filter(r => r.s === "hedef").length, st = R.filter(r => r.s === "stop").length;
    const [nl, nu] = boot(R, r => r.net), [fl, fu] = boot(R, r => r.fark);
    console.log(`  ${ad.padEnd(26)} n=${String(R.length).padStart(3)} · hedef ${hd} stop ${st} sure ${R.length - hd - st} · NET ort ${p(ort(R.map(r => r.net)))}% med ${p(med(R.map(r => r.net)))}% [%95 ${p(nl)} / ${p(nu)}] · KONTROL ort ${p(ort(R.map(r => r.kon)))}% · ESLI FARK ${p(ort(R.map(r => r.fark)))} puan [%95 ${p(fl)} / ${p(fu)}]`); };
  for(const [hp, gec, mas, ad] of [[50, 0, 0.75, "+%50 · giris A · masraf %0,75"], [50, 0, 1, "+%50 · giris A · masraf %1"], [50, 1, 1, "+%50 · giris B(+1s) · masraf %1"], [50, 1, 1.5, "+%50 · giris B · masraf %1,5"], [30, 1, 1, "+%30 · giris B · masraf %1 (tanisal)"], [20, 1, 1, "+%20 · giris B · masraf %1 (tanisal)"]]){
    const R = olc(gec, hp, mas); console.log(`\n=== ${ad} ===`); rap("TUMU", R);
    const q = 91*86400e3; for(let z = 0; z < 4; z++){ const a = sinir + z*q, b = a + q; rap(`ceyrek ${z + 1} (${new Date(a).toISOString().slice(0, 10)})`, R.filter(r => r.t >= a && r.t < b)); }
    const sir = [...R].sort((a, b) => b.net - a.net); rap("en iyi 5 kazanan CIKARILINCA", sir.slice(5)); rap("en iyi 10 kazanan CIKARILINCA", sir.slice(10));
    if(hp === 50 && gec === 1 && mas === 1){ const cs = {}; for(const r of R) cs[r.c] = (cs[r.c] || 0) + 1; console.log(`  coin basina sinyal: ${Object.keys(cs).length} farkli coin · en cok: ${Object.entries(cs).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, n]) => c + " " + n).join(" · ")}`);
      console.log(`  en iyi 8: ${sir.slice(0, 8).map(r => r.c + " " + new Date(r.t).toISOString().slice(0, 10) + " " + p(r.net) + "%").join(" · ")}`); }
  }
  // KASA simulasyonu: 5000 TL, 2 slot, %1 masraf, giris B
  const kasa = (sec, ad) => { let nakit = 5000; const acik = []; const olay = []; let kacan = 0, islem = 0;
    for(const s of sec){ const x = s.D, gir = s.i + 2; if(gir + H >= x.length) continue; olay.push({ t: x[gir].t, s }); }
    olay.sort((a, b) => a.t - b.t || b.s.hx - a.s.hx);
    const egri = []; let tepe = 5000, mdd = 0, yatirimSaat = 0, oncekiT = olay[0]?.t;
    const deger = t => nakit + acik.reduce((a, p) => { const D = p.D; const j = Math.min(p.gir + Math.floor((t - D[p.gir].t)/3600e3), D.length - 1); return a + p.tl*(D[Math.max(j, p.gir)].c/p.g); }, 0);
    const kapat = t => { for(let k = acik.length - 1; k >= 0; k--){ const p = acik[k]; if(p.cikT <= t){ nakit += p.tl*(1 + p.r/100) - p.tl*0.01; acik.splice(k, 1); } } };
    for(const o of olay){ kapat(o.t); if(acik.length) yatirimSaat += (o.t - oncekiT)/3600e3; oncekiT = o.t;
      const v = deger(o.t); tepe = Math.max(tepe, v); mdd = Math.min(mdd, v/tepe - 1); egri.push([o.t, v]);
      if(acik.length >= 2 || acik.some(p => p.c === o.s.c)){ kacan++; continue; }
      const sonuc = cik(o.s.D, o.s.i + 2, SP, HP); if(!sonuc) continue; const tl = nakit/(2 - acik.length); if(tl < 50) { kacan++; continue; }
      nakit -= tl; islem++; acik.push({ c: o.s.c, D: o.s.D, gir: o.s.i + 2, g: o.s.D[o.s.i + 2].o, tl, r: sonuc.r, cikT: o.s.D[sonuc.j].t }); }
    kapat(Infinity); const son = nakit; const ay = {}; for(const [t, v] of egri){ ay[new Date(t).toISOString().slice(0, 7)] = v; }
    console.log(`  ${ad.padEnd(22)} 5.000 TL -> ${son.toFixed(0)} TL (${p((son/5000 - 1)*100)}%) · islem ${islem} · kacan sinyal ${kacan} · max dusus ${p(mdd*100)}% · ay sonu degerleri: ${Object.entries(ay).map(([m, v]) => m.slice(2) + " " + Math.round(v)).join(" | ")}`); };
  console.log(`\n=== KASA: 5.000 TL · 2 esit slot · ayni coinde tek pozisyon · giris B · masraf %1 · stop -%15 hedef +%50 336s ===`);
  kasa(SIG, "M4 + IYI sinyalleri");
  kasa(SIG.map(s => s.kon[0] ? { ...s.kon[0], hx: s.hx } : null).filter(Boolean), "1. esli kontrol");
  kasa(SIG.map(s => s.kon[1] ? { ...s.kon[1], hx: s.hx } : null).filter(Boolean), "2. esli kontrol");
  const b0 = bi.get(SIG[0]?.t), b1 = btc.length - H - 2; if(b0 != null) console.log(`  karsilastirma: ayni donemde BTC al-tut ${p((btc[b1].c/btc[b0].c - 1)*100)}%`);
})();
