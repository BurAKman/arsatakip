// GECICI: GPT'nin erken-firsat.cjs icindeki evaluate() fonksiyonunu AYNEN kullanarak 3 kurali (TEPKI, DEVAM, SIKISMA) gecmiste test eder.
// Giris: sinyal mumundan sonraki mumun acilisi (kripto: ayrica +1 mum elle gecikme). Cikis: +%3 limit hedef (dokununca dolar),
// destek altinda KAPANIS -> sonraki acilis, sure sonu kapanis (kripto 24 mum = 6 saat, BIST 5 seans). Sikisma icin ayrica uzun kol (Plan B benzeri).
// Kontrol: ayni mumda, sinyal vermeyen, oynakligi en yakin 8 varliktan rastgele biri; ayni cikis kurali (kendi 3 mumluk destegiyle).
const fs = require("node:fs"), vm = require("node:vm");
const src = fs.readFileSync(__dirname + "/erken-firsat.cjs", "utf8").replace(/main\(process\.argv\[2\]\)[^\n]*\n?$/, "");
const ctx = { require, console, process, fetch, AbortSignal, URL, structuredClone, __dirname }; vm.createContext(ctx); vm.runInContext(src + "\nthis.evaluate = evaluate;", ctx);
const evaluate = ctx.evaluate, M = process.argv[2] || "kripto", KR = M === "kripto";
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, BAR = 900000, DAY = 864e5;
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(2) + "%" : "-";
const gunTR = t => new Date(t + 3*3600e3).toISOString().slice(0, 10), ayTR = t => gunTR(t).slice(0, 7);
let tohum = 12345; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, { ...o, headers:{ "User-Agent":"Mozilla/5.0", "Content-Type":"application/json", ...(o.headers || {}) } }); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1500); } } }
const MAL = KR ? .0075 : .003; let HEDEF = .03; const SURE = KR ? 24 : 5, GUN = KR ? 90 : 0;

async function evren(){
  if(!KR){ const r = await j("https://scanner.tradingview.com/turkey/scan", { method:"POST", body:JSON.stringify({ markets:["turkey"], filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"Value.Traded", operation:"greater", right:2e7 }], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 150] }) }); return r.data.map(x => x.d[0]).filter(s => /^[A-Z0-9]{3,6}$/.test(s)); }
  const r = await j(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } }); const tr = new Set(r[0].veri.L);
  const tk = await j("https://data-api.binance.vision/api/v3/ticker/24hr");
  return tk.filter(x => x.symbol.endsWith("USDT") && tr.has(x.symbol.slice(0, -4)) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY)USDT$/.test(x.symbol) && +x.quoteVolume >= 1e6).sort((a, b) => b.quoteVolume - a.quoteVolume).slice(0, 150).map(x => x.symbol); }
async function mumlar(s){
  if(KR){ const son = Math.floor(Date.now()/BAR)*BAR - BAR, bas = son - GUN*DAY - 100*BAR; let A = [], t = bas;
    while(t < son){ const r = await j(`https://data-api.binance.vision/api/v3/klines?symbol=${s}&interval=15m&startTime=${t}&limit=1000`); if(!Array.isArray(r) || !r.length) break; A = A.concat(r.filter(k => +k[6] < Date.now()).map(k => ({ t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[7] }))); t = +r[r.length - 1][0] + BAR; if(r.length < 1000) break; await bekle(80); }
    return A; }
  const r = await j(`https://query1.finance.yahoo.com/v8/finance/chart/${s}.IS?range=3y&interval=1d`), x = r.chart.result[0], q = x.indicators.quote[0];
  return x.timestamp.map((t, i) => ({ t:t*1000, o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i], v:q.volume[i]*q.close[i] })).filter(b => [b.o, b.h, b.l, b.c, b.v].every(Number.isFinite) && b.l > 0); }

// cikis: E giris fiyati, ib giris mumu indeksi, destek: kapanis bunun altina inerse sonraki acilis
function kisa(a, ib, E, destek, H = HEDEF, SR = SURE){ const T = E*(1 + H); for(let j = ib; j < Math.min(a.length, ib + SR); j++){ const b = a[j];
    if(b.h >= T) return { r:(j === ib ? Math.max(T, 0) : (b.o >= T ? b.o : T))/E - 1, n:"hedef", j };
    if(b.c < destek && j + 1 < a.length) return { r:a[j + 1].o/E - 1, n:"destek", j:j + 1 }; }
  const jj = Math.min(a.length - 1, ib + SR - 1); return { r:a[jj].c/E - 1, n:"sure", j:jj }; }
function uzun(a, ib, E, seviye){ const CAP = KR ? 672 : 120, ilk = 3; for(let j = ib; j < Math.min(a.length, ib + CAP); j++){ const b = a[j];
    if(j - ib < ilk){ if(b.c < seviye && j + 1 < a.length) return { r:a[j + 1].o/E - 1, j:j + 1 }; continue; }
    const dip = Math.min(...a.slice(Math.max(0, j - 10), j).map(x => x.l)); if(b.c < dip && j + 1 < a.length) return { r:a[j + 1].o/E - 1, j:j + 1 }; }
  const jj = Math.min(a.length - 1, ib + CAP - 1); return { r:a[jj].c/E - 1, j:jj }; }

(async () => { const t0 = Date.now(), SY = await evren(); console.log(`${M}: evren ${SY.length}`); const D = {}, q = [...SY];
  await Promise.all(Array.from({ length:5 }, async () => { while(q.length){ const s = q.shift(); try{ const a = await mumlar(s); if(a.length > 200) D[s] = a; }catch(e){} await bekle(100); } }));
  const S = Object.keys(D); console.log(`seri: ${S.length} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // zaman -> indeks, oynaklik (son 96/60 mum getiri std)
  const IX = {}, VOL = {}, N = KR ? 96 : 60;
  for(const s of S){ const a = D[s]; IX[s] = new Map(a.map((b, i) => [b.t, i])); const v = new Float64Array(a.length).fill(NaN); let s1 = 0, s2 = 0; const r = a.map((b, i) => i ? Math.log(b.c/a[i - 1].c) : 0);
    for(let i = 1; i < a.length; i++){ s1 += r[i]; s2 += r[i]*r[i]; if(i > N){ s1 -= r[i - N]; s2 -= r[i - N]*r[i - N]; } if(i >= N) v[i] = Math.sqrt(Math.max(0, s2/N - (s1/N)**2)); } VOL[s] = v; }
  // sinyaller
  const SIG = [], son = {}; const zamanSinyal = new Map();
  for(const s of S){ const a = D[s]; for(let i = N + 1; i < a.length - 2; i++){ const k = a[i];
      const now = KR ? k.t + BAR + 60000 : Date.parse(gunTR(k.t) + "T15:30:00Z");
      let x; try{ x = evaluate(M, s, a.slice(i - N, i + 1), now); }catch(e){ continue; } if(!x) continue;
      const tur = x.setup === "SIKISMA" ? (x.status === "TEYIT" ? "SIKISMA-TEYIT" : "SIKISMA-IZLE") : x.setup, key = s + tur;
      if(son[key] != null && i - son[key] < SURE) continue; son[key] = i;
      SIG.push({ s, i, t:k.t, tur, x }); if(!zamanSinyal.has(k.t)) zamanSinyal.set(k.t, new Set()); zamanSinyal.get(k.t).add(s); } }
  console.log(`sinyal: ${SIG.length} (${[...new Set(SIG.map(x => x.tur))].map(t => t + " " + SIG.filter(x => x.tur === t).length).join(" · ")})`);
  // sonuc + kontrol
  const R = [];
  for(const g of SIG){ const a = D[g.s], ib = g.i + 1; if(ib >= a.length) continue; const E = a[ib].o, destek = g.x.invalidBelow;
    const o = { ...g, gun:gunTR(g.t), ay:ayTR(g.t), gap:E/g.x.price - 1 };
    o.k = kisa(a, ib, E, destek); o.net = o.k.r - MAL;
    if(KR && ib + 1 < a.length){ const E2 = a[ib + 1].o; o.net2 = kisa(a, ib + 1, E2, destek).r - MAL; }   // 15 dk elle gecikme
    if(!KR){ const L = g.x.price; if(a[ib].l <= L){ const EL = Math.min(a[ib].o, L); o.netL = kisa(a, ib, EL, destek).r - MAL; } else o.netL = null; }   // limit emir: sinyal kapanisindan
    if(g.tur.startsWith("SIKISMA")){ o.u = uzun(a, ib, E, g.x.trigger).r - MAL; }
    // kontrol
    const v0 = VOL[g.s][g.i], sinyalci = zamanSinyal.get(g.t), aday = [];
    for(const s2 of S){ if(s2 === g.s || sinyalci.has(s2)) continue; const i2 = IX[s2].get(g.t); if(i2 == null || i2 < N + 1 || i2 + 1 >= D[s2].length) continue; const v2 = VOL[s2][i2]; if(!isFinite(v2)) continue; aday.push([Math.abs(Math.log(v2/v0)), s2, i2]); }
    aday.sort((x, y) => x[0] - y[0]); const sec = aday.slice(0, 8); if(sec.length){ const [, s2, i2] = sec[Math.floor(rnd()*sec.length)], b2 = D[s2], E2 = b2[i2 + 1].o, dst2 = Math.min(...b2.slice(i2 - 3, i2).map(x => x.l));
      o.kon = kisa(b2, i2 + 1, E2, g.tur.startsWith("SIKISMA") ? Math.min(...b2.slice(i2 - (KR ? 8 : 5), i2).map(x => x.l)) : dst2).r - MAL;
      if(g.tur.startsWith("SIKISMA")) o.konU = uzun(b2, i2 + 1, E2, Math.max(...b2.slice(i2 - (KR ? 8 : 5), i2).map(x => x.h))).r - MAL; }
    R.push(o); }
  // rapor
  const gunOrt = (X, f) => { const G = {}; for(const x of X){ const v = f(x); if(v == null || !isFinite(v)) continue; (G[x.gun] = G[x.gun] || []).push(v); } const g = Object.keys(G).sort(); return { g, m:g.map(k => ort(G[k])) }; };
  const boot = (g, m, blok) => { if(m.length < 10) return [NaN, NaN]; const B = []; for(let b = 0; b < 2000; b++){ const s = []; while(s.length < m.length){ const st = Math.floor(rnd()*m.length); for(let k = 0; k < blok && s.length < m.length; k++) s.push(m[(st + k) % m.length]); } B.push(ort(s)); } B.sort((x, y) => x - y); return [B[50], B[1949]]; };
  const BLOK = KR ? 5 : 20;
  const satir = (ad, X) => { if(X.length < 10) return console.log(`${ad.padEnd(26)} n${X.length} (az)`);
    const gn = gunOrt(X, x => x.net), gk = gunOrt(X, x => x.kon), gd = gunOrt(X, x => x.kon == null ? null : x.net - x.kon), ci = boot(gd.g, gd.m, BLOK), yari = Math.floor(gn.g.length/2);
    const h1 = ort(gn.m.slice(0, yari)), h2 = ort(gn.m.slice(yari)), hd1 = ort(gd.m.slice(0, Math.floor(gd.m.length/2))), hd2 = ort(gd.m.slice(Math.floor(gd.m.length/2)));
    console.log(`${ad.padEnd(26)} n${String(X.length).padEnd(5)} ${String(gn.g.length).padStart(3)} gun · hedef %${(X.filter(x => x.k.n === "hedef").length/X.length*100).toFixed(0).padStart(2)} · net(gun) ${f2(ort(gn.m)).padStart(7)} [1.yari ${f2(h1)} / 2.yari ${f2(h2)}] · kontrol ${f2(ort(gk.m)).padStart(7)} · FARK ${f2(ort(gd.m)).padStart(7)} %95 [${f2(ci[0])}, ${f2(ci[1])}] (yarilar ${f2(hd1)} / ${f2(hd2)})`
      + (KR ? ` · 15dk gecikmeli ${f2(ort(gunOrt(X, x => x.net2).m))}` : ` · limit(kapanis) ${f2(ort(gunOrt(X, x => x.netL).m))} dolma %${(X.filter(x => x.netL != null).length/X.length*100).toFixed(0)} · ort. acilis boslugu ${f2(ort(X.map(x => x.gap)))}`)); };
  console.log(`\n== KISA KOL: +%3 hedef / destek alti kapanis / ${SURE} ${KR ? "mum (6 saat)" : "seans"} · maliyet ${f2(MAL)} ==`);
  for(const t of ["TEPKI", "DEVAM", "SIKISMA-TEYIT", "SIKISMA-IZLE"]) satir(t, R.filter(x => x.tur === t));
  if(KR){ console.log("\nTEPKI saat dilimine gore (TR):"); for(const [a, b] of [[0, 9], [9, 18], [18, 24]]) satir(`  TEPKI ${a}-${b}`, R.filter(x => x.tur === "TEPKI" && (new Date(x.t + 3*3600e3).getUTCHours() >= a && new Date(x.t + 3*3600e3).getUTCHours() < b))); }
  console.log("\nTEPKI dusus derinligine gore:"); for(const [a, b] of [[-1, -.15], [-.15, -.08], [-.08, -.05]]) satir(`  TEPKI ${(a*100).toFixed(0)}..${(b*100).toFixed(0)}%`, R.filter(x => x.tur === "TEPKI" && x.x.priorMovePct/100 > a && x.x.priorMovePct/100 <= b));
  console.log(`\n== UZUN KOL (sikisma, Plan B benzeri) ==`);
  for(const t of ["SIKISMA-TEYIT", "SIKISMA-IZLE"]){ const X = R.filter(x => x.tur === t && x.u != null); if(X.length < 10){ console.log(`${t} n${X.length} (az)`); continue; } const gu = gunOrt(X, x => x.u), gk = gunOrt(X, x => x.konU), gd = gunOrt(X, x => x.konU == null ? null : x.u - x.konU), ci = boot(gd.g, gd.m, BLOK);
    console.log(`${t.padEnd(26)} n${X.length} · net(gun) ${f2(ort(gu.m))} · kontrol ${f2(ort(gk.m))} · FARK ${f2(ort(gd.m))} [${f2(ci[0])}, ${f2(ci[1])}] · +%20 ustu kapanan %${(X.filter(x => x.u >= .2).length/X.length*100).toFixed(1)} · en iyi ${f2(Math.max(...X.map(x => x.u)))}`); }
  // KASA: 50.000 TL, 3 yuva (her biri ozsermayenin 1/3'u), sinyaller zaman sirasinda (ayni mumda hacim katina gore - o an bilinen), ay sonu ozsermaye
  console.log(`\n== KASA: 50.000 TL, en fazla 3 pozisyon, pozisyon = ozsermaye/3, ${KR ? "" : "tam lot, "}maliyet dahil ==`);
  const kasa = (ad, X, alan) => { const ev = []; for(const x of X){ const a = D[x.s], ib = x.i + 1, r = alan === "u" ? x.u : x.net; if(r == null) continue; const cj = alan === "u" ? null : x.k.j; ev.push({ t:a[ib].t, bit:a[Math.min(a.length - 1, cj ?? ib)].t, r, vm:x.x.volumeMultiple, f:a[ib].o, ay:ayTR(a[ib].t) }); }
    ev.sort((a, b) => a.t - b.t || b.vm - a.vm); let nakit = 50000; const acik = [], ayS = {}, ilkAy = ev[0] && ev[0].ay; let tepe = 50000, mdd = 0, al = 0;
    const kapat = t => { for(let k = acik.length - 1; k >= 0; k--) if(acik[k].bit <= t){ nakit += acik[k].tl*(1 + acik[k].r); acik.splice(k, 1); } };
    for(const e of ev){ kapat(e.t); const oz = nakit + acik.reduce((s, p) => s + p.tl, 0); ayS[e.ay] = oz; tepe = Math.max(tepe, oz); mdd = Math.min(mdd, oz/tepe - 1); if(acik.length >= 3) continue;
      let tl = Math.min(nakit, oz/3); if(!KR){ const lot = Math.floor(tl/e.f); tl = lot*e.f; } if(tl < 100) continue; nakit -= tl; acik.push({ bit:e.bit, r:e.r, tl }); al++; }
    kapat(Infinity); const son = nakit, aylar = Object.keys(ayS).sort(); let onceki = 50000; const ag = aylar.map((a, i) => { const s = i + 1 < aylar.length ? ayS[aylar[i + 1]] : son, g = s/onceki - 1; onceki = s; return g; });
    console.log(`${ad.padEnd(26)} islem ${al} · 50.000 → ${Math.round(son).toLocaleString("tr-TR")} TL (${f2(son/50000 - 1)}) · artı ay ${ag.filter(x => x > 0).length}/${ag.length} · max dusus ${f2(mdd)} · aylar: ${aylar.map((a, i) => a.slice(2) + " " + f2(ag[i])).join(", ")}`); };
  for(const t of ["TEPKI", "DEVAM", "SIKISMA-TEYIT"]) kasa(t, R.filter(x => x.tur === t), "net");
  kasa("SIKISMA-TEYIT uzun", R.filter(x => x.tur === "SIKISMA-TEYIT"), "u");
  kasa("ucu birlikte (kisa)", R.filter(x => x.tur !== "SIKISMA-IZLE"), "net");
  // kontrolun kasasi (ayni zamanlama)
  kasa("KONTROL (tepki zamanlari)", R.filter(x => x.tur === "TEPKI" && x.kon != null).map(x => ({ ...x, net:x.kon })), "net");

  if(!KR){ console.log("\n== BIST SERT DUSUS TEPKISI: saglamlik ızgarasi (esik x hedef x sure) ==");
    const T = R.filter(x => x.tur === "TEPKI");
    for(const es of [-.10, -.12, -.15, -.18, -.20]) for(const [H, SR] of [[.03, 5], [.05, 5], [.05, 10], [.08, 10]]){ const X = T.filter(x => x.x.priorMovePct/100 <= es); if(X.length < 15){ console.log(`  esik ${es*100}% hedef ${H*100}% ${SR}s n${X.length} az`); continue; }
      const v = X.map(x => { const a = D[x.s], ib = x.i + 1, E = a[ib].o, r = kisa(a, ib, E, x.x.invalidBelow, H, SR).r - MAL; let k = null; return { gun:x.gun, r }; });
      const G = {}; v.forEach(z => (G[z.gun] = G[z.gun] || []).push(z.r)); const g = Object.keys(G).sort(), m = g.map(k => ort(G[k])), h = Math.floor(m.length/2);
      const yil = {}; v.forEach(z => (yil[z.gun.slice(0, 4)] = yil[z.gun.slice(0, 4)] || []).push(z.r));
      console.log(`  esik ${String(es*100).padStart(4)}% hedef +${H*100}% ${String(SR).padStart(2)}s · n${String(X.length).padEnd(4)} net(gun) ${f2(ort(m)).padStart(7)} · yarilar ${f2(ort(m.slice(0, h)))} / ${f2(ort(m.slice(h)))} · yillar ${Object.keys(yil).sort().map(y => y + " " + f2(ort(yil[y])) + " n" + yil[y].length).join(", ")}`); }
    console.log("  kontrol olarak: ayni gun TUM evrende 5 seansta <= -%15 dusmus AMA tepki mumu (kapanis > onceki yuksek) OLMAYAN hisseler, ertesi acilis giris, ayni cikis:");
    const K = []; for(const s of S){ const a = D[s]; for(let i = 61; i < a.length - 2; i++){ const an = a[i - 6].c, pm = a[i - 1].c/an - 1; if(pm > -.15 || a[i].c > a[i - 1].h) continue; K.push({ gun:gunTR(a[i].t), r:kisa(a, i + 1, a[i + 1].o, Math.min(a[i - 3].l, a[i - 2].l, a[i - 1].l)).r - MAL }); } }
    const GK = {}; K.forEach(z => (GK[z.gun] = GK[z.gun] || []).push(z.r)); console.log(`  tepkisiz dusenler n${K.length} net(gun) ${f2(ort(Object.values(GK).map(ort)))}`); }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
