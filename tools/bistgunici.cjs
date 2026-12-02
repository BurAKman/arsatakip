// GECICI: BIST GUN ICI RADAR testi. Soru: saatlik mum kapanisinda "hacim patlamasi + ilk hareket (tavan degil)" goren hisse, sonraki 4 saatte (ya da kapanista) artida mi?
// Veri: Yahoo 60 dk (son ~2 yil), TradingView likidite ilk 300. Sinyal: mum hacmi, ayni saatin son 20 gunluk ortalamasinin >= 3 kati; mum getirisi +%1,5..+%6; gun ici toplam < +%8 (tavan degil).
// Giris: sonraki mumun acilisi. Cikis: 4 mum sonra (gun biterse kapanis) · ayrica +%3 / -%3 bariyerli surum. Maliyet %0,2 gidis-donus.
// Kontrol: ayni saat, sinyal vermeyen, oynakligi benzer (son 20 gunun gunluk oynakligi 0,67-1,5x) rastgele hisse, ayni cikis.
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-";
let tohum = 21; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648; const MAL = .2;
async function j(u, o = {}, d = 3){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, { ...o, headers:{ "User-Agent":"Mozilla/5.0", ...(o.headers || {}) } }); if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1200); } } }
function boot(R, B = 1500){ const G = {}; for(const x of R) (G[x.g] ||= []).push(x.d); const K = Object.keys(G), M = K.map(k => ort(G[k])); const S = []; for(let b = 0; b < B; b++){ let s = 0; for(let k = 0; k < K.length; k++) s += M[Math.floor(rnd()*K.length)]; S.push(s/K.length); } S.sort((a, b) => a - b); return [ort(M), S[Math.floor(B*.025)], S[Math.floor(B*.975)], K.length]; }
(async () => { const t0 = Date.now();
  const tv = await j("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ markets:["turkey"], filter:[{ left:"type", operation:"equal", right:"stock" }], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 300] }) });
  const SY = tv.data.map(x => x.d[0]).filter(s => /^[A-Z0-9]{3,6}$/.test(s)), D = {}, q = [...SY];
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const s = q.shift(); try{ const r = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${s}.IS?range=2y&interval=60m`), x = r.chart.result[0], Q = x.indicators.quote[0];
        const B = []; x.timestamp.forEach((t, i) => { const o = Q.open[i], h = Q.high[i], l = Q.low[i], c = Q.close[i], v = Q.volume[i]; if([o, h, l, c].every(Number.isFinite) && c > 0 && v != null){ const d = new Date(t*1000 + 3*36e5); B.push({ t:t*1000, g:d.toISOString().slice(0, 10), sa:d.getUTCHours(), o, h, l, c, v:v*c }); } });
        if(B.length > 500) D[s] = B; }catch(e){} await bekle(150); } }));
  console.log(`veri ${Object.keys(D).length} hisse · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // her hisse icin: gun bazinda index, ayni saatin 20 gunluk hacim ortalamasi, gunluk oynaklik
  const SIN = [], ADAY = {};   // ADAY[t] = [{s, oyn, sonuc}] kontrol havuzu
  for(const [s, B] of Object.entries(D)){ const gunler = [...new Set(B.map(b => b.g))], gi = new Map(gunler.map((g, i) => [g, i])), gunK = {}; for(const b of B) gunK[b.g] = b.c;   // gun sonu kapanisi (son mum)
    const gunAc = {}; for(const b of B) if(gunAc[b.g] == null) gunAc[b.g] = b.o; const oncK = g => { const i = gi.get(g); return i > 0 ? gunK[gunler[i - 1]] : null; };
    const saatV = {}; // saat -> [[g, v]]
    for(let i = 1; i < B.length - 1; i++){ const b = B[i], i0 = gi.get(b.g); if(i0 < 21) { (saatV[b.sa] ||= []).push([b.g, b.v]); continue; }
      const gecmis = (saatV[b.sa] || []).filter(([g]) => gi.get(g) >= i0 - 20 && gi.get(g) < i0), ortV = ort(gecmis.map(z => z[1])); (saatV[b.sa] ||= []).push([b.g, b.v]); if(!(ortV > 0) || gecmis.length < 10) continue;
      const pk = oncK(b.g); if(!pk) continue; const gun = b.c/pk - 1, m = b.c/b.o - 1; if(Math.abs(gun) > .25 || Math.abs(m) > .2) continue;   // bolunme vb. atla
      // gunluk oynaklik (son 20 gun kapanislari)
      const kap = gunler.slice(i0 - 20, i0).map(g => gunK[g]), rr = kap.slice(1).map((c, k) => c/kap[k] - 1), oyn = Math.sqrt(ort(rr.map(x => x*x)));
      // sonuc: sonraki mum acilisindan 4 mum sonrasi (ayni gun icinde kalir) ve +3/-3 bariyer
      const n = B[i + 1]; if(!n || n.g !== b.g) continue; const p0 = n.o; let son = i + 1, k = i + 1, bar = null; for(; k < B.length && B[k].g === b.g && k <= i + 4; k++){ son = k; if(bar == null){ if(B[k].l <= p0*.97) bar = -3; else if(B[k].h >= p0*1.03) bar = 3; } }
      const r4 = (B[son].c/p0 - 1)*100 - MAL, rB = (bar ?? (B[son].c/p0 - 1)*100) - MAL, rKap = (gunK[b.g]/p0 - 1)*100 - MAL, ertesi = gunler[i0 + 1] ? (gunAc[gunler[i0 + 1]]/p0 - 1)*100 - MAL : null;
      const kayit = { s, t:b.t, g:b.g, sa:b.sa, oyn, r4, rB, rKap, ertesi };
      const sinyal = b.v >= 3*ortV && m >= .015 && m <= .06 && gun < .08; (ADAY[b.t] ||= []).push({ ...kayit, sinyal }); if(sinyal) SIN.push(kayit); } }
  // kontrol eslestirme
  const KO = []; for(const z of SIN){ const C = (ADAY[z.t] || []).filter(c => !c.sinyal && c.s !== z.s && c.oyn >= z.oyn/1.5 && c.oyn <= z.oyn*1.5); if(C.length){ const c = C[Math.floor(rnd()*C.length)]; KO.push({ z, c }); } }
  console.log(`sinyal ${SIN.length} · ${new Set(SIN.map(z => z.g)).size} gun · kontrollu ${KO.length}`);
  const h = Math.floor(KO.length/2);
  for(const [ad, k] of [["4 saat sonra", "r4"], ["+%3/-%3 bariyer (4 saat)", "rB"], ["gun kapanisi", "rKap"], ["ertesi gun acilisi", "ertesi"]]){ const P = KO.filter(x => x.z[k] != null && x.c[k] != null); const [m, lo, hi, gn] = boot(P.map(x => ({ g:x.z.g, d:x.z[k] - x.c[k] })));
    console.log(`  ${ad.padEnd(26)} sinyal ${f2(ort(P.map(x => x.z[k])))} (arti %${(P.filter(x => x.z[k] > 0).length/P.length*100).toFixed(0)}) · kontrol ${f2(ort(P.map(x => x.c[k])))} · fark ${f2(m)} [${f2(lo)}, ${f2(hi)}] · yarilar fark ${f2(ort(P.slice(0, h).map(x => x.z[k] - x.c[k])))} / ${f2(ort(P.slice(h).map(x => x.z[k] - x.c[k])))} · ${gn} gun`); }
  // saat kirilimi
  const SA = {}; for(const x of KO) (SA[x.z.sa] ||= []).push(x); console.log("  saat kirilimi (4 sa sonra, sinyal / kontrol): " + Object.keys(SA).sort((a, b) => a - b).map(sa => `${sa}:00 ${f2(ort(SA[sa].map(x => x.z.r4)))}/${f2(ort(SA[sa].map(x => x.c.r4)))} n${SA[sa].length}`).join(" · "));
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })().catch(e => console.log("HATA", e.stack));
