// SAAT365 (13 Ara 2026): GPT test istegi 2, 3, 4 (+5'in uygulanabilen kismi). Binance 1 sa mum, son 365 gun, Midas evrenindeki Binance USDT coinleri
// (survivorship VAR). Kurulum kurali = Melkor 1.4 hunt.js (piyasa.js'deki birebir kopyasindan okunur; esitlik 30 sentetik seride 0 farkla dogrulandi).
// Ciktilar: out/kacan.csv, out/karakter.csv, out/stop_islemler.csv, out/saat365_ozet.txt
const fs = require("fs"); fs.mkdirSync("out", { recursive:true });
const B = "https://data-api.binance.vision/api/v3", HS = 3600e3, GUN = +((process.env.C || "").split("|")[0] || 365), LIM = +((process.env.C || "").split("|")[1] || 9999);
const J = async u => { for(let i = 0; i < 6; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); if(r.status === 400) return null; }catch(e){} await new Promise(r => setTimeout(r, 500 + i*900)); } return null; };
const src = fs.readFileSync(__dirname + "/../piyasa.js", "utf8"), MIDAS = src.match(/const MIDAS = \("([^"]+)"\)/)[1].split(",");
const fn = new Function(src.slice(src.indexOf("const HS = 3600e3"), src.indexOf("/* 1.4 dakikalik teyit")) + ";return {kurulum}")();
const out = []; const log = s => { console.log(s); out.push(s); };
async function mumlar(s){ const son = Math.floor(Date.now()/HS)*HS, bas = son - (GUN*24 + 60)*HS; let rows = [], t = bas;
  while(t < son){ const k = await J(`${B}/klines?symbol=${s}USDT&interval=1h&startTime=${t}&limit=1000`); if(!k || !k.length) break; rows.push(...k); t = +k.at(-1)[0] + HS; if(k.length < 1000) break; }
  while(rows.length && +rows.at(-1)[6] >= Date.now()) rows.pop(); return rows.map(x => ({ t:+x[0], o:+x[1], h:+x[2], l:+x[3], c:+x[4], q:+x[7] })); }
let seed = 4242; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
const ort = a => a.length ? a.reduce((x, y) => x + y, 0)/a.length : NaN, med = a => { if(!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length/2)]; };
const pc = (x, d = 2) => isFinite(x) ? (x*100).toFixed(d) + "%" : "—", f2 = x => isFinite(x) ? x.toFixed(2) : "—";
function atr(a, i){ let t = 0; for(let j = i - 13; j <= i; j++) t += Math.max(a[j].h - a[j].l, Math.abs(a[j].h - a[j-1].c), Math.abs(a[j].l - a[j-1].c)); return t/14; }
function sure(a, g, n){ for(let j = g + 1; j < g + n; j++) if(!a[j] || a[j].t !== a[j-1].t + HS) return false; return !!a[g + n - 1]; }
function rank(v){ const ix = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = new Array(v.length); ix.forEach(([, i], k) => r[i] = k); return r; }
function spearman(x, y){ const n = x.length; if(n < 20) return NaN; const rx = rank(x), ry = rank(y), mx = ort(rx), my = ort(ry); let s = 0, a = 0, b = 0; for(let i = 0; i < n; i++){ s += (rx[i] - mx)*(ry[i] - my); a += (rx[i] - mx)**2; b += (ry[i] - my)**2; } return s/Math.sqrt(a*b); }
(async () => {
  const evren = MIDAS.slice(0, LIM).filter(b => !/^(USDT|PAXG)$/.test(b)), V = []; let ix = 0;
  await Promise.all(Array.from({ length:6 }, async () => { while(ix < evren.length){ const b = evren[ix++]; const a = await mumlar(b); if(a.length >= 24*90) V.push({ b, a }); } }));
  V.sort((x, y) => x.b.localeCompare(y.b)); log(`SAAT365 · ${GUN} gun · ${V.length} coin`);
  const T0 = Math.min(...V.map(v => v.a[0].t)), ORTA = T0 + (Date.now() - T0)/2;

  /* ---------- TEST 2: KACAN ISLEMLER ---------- */
  log(`\n===== TEST 2 · KACAN ISLEMLER · karar ani = kurulum mumundan 1 saat sonraki acilis (e) · tum olculer e'den sonraki fiyatlarla =====`);
  const K2 = [], rows2 = ["coin,zaman_utc,mod,durum,e,alt,ust,uzaklik,h24_max,h24_min,h24_kapanis,h72_max,h72_min,h72_kapanis"];
  const olc = (a, g, n) => { const e = a[g].o; let mx = -Infinity, mn = Infinity; for(let j = g; j < g + n; j++){ mx = Math.max(mx, a[j].h); mn = Math.min(mn, a[j].l); } return { mx:mx/e - 1, mn:mn/e - 1, c:a[g + n - 1].c/e - 1 }; };
  for(const { b, a } of V){ for(let i = 24; i + 74 < a.length; i++){ const z = fn.kurulum(a, i); if(!z) continue; const g = i + 2; if(a[g].t - a[i].t !== 2*HS || !sure(a, g, 72)) continue;
      const e = a[g].o, durum = e > z.ust ? "ustte" : e < z.alt ? "altta" : "icinde", uz = durum === "ustte" ? e/z.ust - 1 : durum === "altta" ? e/z.alt - 1 : 0, s24 = olc(a, g, 24), s72 = olc(a, g, 72);
      K2.push({ b, t:a[g].t, mod:z.mod, durum, uz, s24, s72 }); rows2.push([b, new Date(a[g].t).toISOString(), z.mod, durum, e, z.alt, z.ust, uz.toFixed(4), s24.mx.toFixed(4), s24.mn.toFixed(4), s24.c.toFixed(4), s72.mx.toFixed(4), s72.mn.toFixed(4), s72.c.toFixed(4)].join(",")); }
    // taban: ayni coinde rastgele saatler
    for(let k = 0; k < 150; k++){ const g = 30 + Math.floor(rnd()*(a.length - 110)); if(!sure(a, g, 72)) continue; K2.push({ b, t:a[g].t, mod:"-", durum:"rastgele", uz:0, s24:olc(a, g, 24), s72:olc(a, g, 72) }); } }
  fs.writeFileSync("out/kacan.csv", rows2.join("\n"));
  const t2 = (ad, L) => { if(!L.length) return log(`${ad} yok`); for(const [hn, k] of [["24 sa", "s24"], ["72 sa", "s72"]]) log(`${ad.padEnd(26)} ${hn} n=${String(L.length).padStart(6)} +%5 gorme=${pc(L.filter(x => x[k].mx >= .05).length/L.length, 1)} +%10=${pc(L.filter(x => x[k].mx >= .10).length/L.length, 1)} +%20=${pc(L.filter(x => x[k].mx >= .20).length/L.length, 1)} | ort.max dusus=${pc(ort(L.map(x => x[k].mn)))} medyan dusus=${pc(med(L.map(x => x[k].mn)))} | kapanis ort=${pc(ort(L.map(x => x[k].c)))} medyan=${pc(med(L.map(x => x[k].c)))}`); };
  for(const m of ["Dönüş", "Kırılım"]) for(const d of ["ustte", "altta", "icinde"]) t2(`${m} · ${d}`, K2.filter(x => x.mod === m && x.durum === d));
  t2("Kırılım · ustte · uz>%3", K2.filter(x => x.mod === "Kırılım" && x.durum === "ustte" && x.uz > .03)); t2("Dönüş · ustte · uz>%3", K2.filter(x => x.mod === "Dönüş" && x.durum === "ustte" && x.uz > .03));
  t2("RASTGELE SAAT (taban)", K2.filter(x => x.durum === "rastgele"));
  log("Not: Kacan olaylar ust uste binebilir (ayni coinde ardisik saatler). Oranlar 'o an alsaydin' gorunurlugudur; maliyet dusulmedi; +%x'i gormek, o fiyattan satabilmek demek degildir.");

  /* ---------- TEST 3: COIN KARAKTERI ---------- */
  log(`\n===== TEST 3 · COIN KARAKTERI · ardisik 60 gunluk pencereler · ozellikler yalnizca pencerenin kendi mumlarindan =====`);
  const PEN = 60*24, rows3 = ["coin,pencere,baslangic_utc,salinim_30g,yatay_orani,geri_verme,hacim_sonrasi_net24,hacim_olay_sayisi"], KR = {};
  for(const { b, a } of V){ KR[b] = []; for(let w = 0; (w + 1)*PEN <= a.length; w++){ const s = w*PEN, L = a.slice(s, s + PEN);
      // F1 zigzag %5 donus sayisi / 30 gun
      let yon = 0, ex = L[0].c, don = 0; for(const x of L){ if(yon >= 0){ if(x.c > ex) ex = x.c; else if(x.c <= ex*.95){ if(yon > 0) don++; yon = -1; ex = x.c; } } if(yon <= 0){ if(x.c < ex) ex = x.c; else if(x.c >= ex*1.05){ if(yon < 0) don++; yon = 1; ex = x.c; } } }
      // F2 yatay: kayan 24 sa aralik / kapanis < %4
      let yt = 0, yn = 0; for(let j = 24; j < L.length; j++){ let mx = 0, mn = Infinity; for(let k = j - 23; k <= j; k++){ mx = Math.max(mx, L[k].h); mn = Math.min(mn, L[k].l); } yn++; if((mx - mn)/L[j].c < .04) yt++; }
      // F3 geri verme: 24 sa'te >= %10 yukselis sonrasi 24 sa'te kazancin ne kadari geri verildi
      const gv = []; for(let j = 24; j + 24 < L.length; j++){ const r = L[j].c/L[j-24].c - 1; if(r >= .10){ gv.push(Math.max(-2, Math.min(3, (L[j].c - L[j+24].c)/(L[j].c - L[j-24].c)))); j += 24; } }
      // F4 hacim sonrasi: q >= 3x onceki 24 sa ort ve yesil mum; sonraki acilistan 24 sa net (%0,75)
      const hv = []; for(let j = 24; j + 25 < L.length; j++){ let q = 0; for(let k = j - 24; k < j; k++) q += L[k].q; if(L[j].q >= 3*q/24 && L[j].c > L[j].o){ hv.push(L[j+24].c/L[j+1].o - 1 - .0075); j += 24; } }
      const F = { w, t:L[0].t, f1:don*30/60, f2:yn ? yt/yn : NaN, f3:gv.length >= 2 ? ort(gv) : NaN, f4:hv.length >= 3 ? ort(hv) : NaN, n4:hv.length }; KR[b].push(F);
      rows3.push([b, w, new Date(F.t).toISOString(), f2(F.f1), f2(F.f2), f2(F.f3), isFinite(F.f4) ? F.f4.toFixed(4) : "", F.n4].join(",")); } }
  fs.writeFileSync("out/karakter.csv", rows3.join("\n"));
  const ADL = { f1:"salinim sikligi", f2:"yatay kalma", f3:"geri verme", f4:"hacim sonrasi kalan getiri" }, npen = Math.max(...Object.values(KR).map(x => x.length));
  log(`pencere sayisi ${npen} (her biri 60 gun; ilk pencere en eski)`);
  for(const f of ["f1", "f2", "f3", "f4"]){ const rs = []; for(let w = 0; w + 1 < npen; w++){ const x = [], y = []; for(const b in KR){ const A = KR[b][w], Bq = KR[b][w+1]; if(A && Bq && isFinite(A[f]) && isFinite(Bq[f])){ x.push(A[f]); y.push(Bq[f]); } } rs.push([spearman(x, y), x.length]); }
    log(`Tekrarlanabilirlik · ${ADL[f].padEnd(28)} pencere->sonraki Spearman: ${rs.map(([r, n]) => f2(r) + " (n=" + n + ")").join("  ")} · ort ${f2(ort(rs.map(x => x[0]).filter(isFinite)))}`); }
  for(const f of ["f1", "f2", "f3", "f4"]){ const ust = [], alt = []; for(let w = 0; w + 1 < npen; w++){ const L = []; for(const b in KR){ const A = KR[b][w], Bq = KR[b][w+1]; if(A && Bq && isFinite(A[f]) && isFinite(Bq.f4)) L.push([A[f], Bq.f4]); }
      if(L.length < 25) continue; L.sort((a, b) => a[0] - b[0]); const q = Math.floor(L.length/5); alt.push(ort(L.slice(0, q).map(x => x[1]))); ust.push(ort(L.slice(-q).map(x => x[1]))); }
    log(`Ongoru · ${ADL[f].padEnd(28)} -> sonraki pencerede hacim sonrasi 24 sa net: en ust %20 ${pc(ort(ust))} · en alt %20 ${pc(ort(alt))} · fark ${pc(ort(ust) - ort(alt))} (${ust.length} pencere cifti)`); }
  log("Not: Ongoru = bir pencerede olculen ozellige gore coinleri siralayip, SONRAKI pencerede hacim alarmindan 24 sa sonra kalan net getiriye bakmak. Sinyal oncesi veri disinda bilgi kullanilmaz.");

  /* ---------- TEST 4: STOP KARSILASTIRMASI ---------- */
  log(`\n===== TEST 4 · STOP KARSILASTIRMASI · bolge icindeki 1.4 girisleri (avci14 ile ayni olaylar) · hedef ve 24 sa ayni · islem basi risk esit (100 birim = 10.000 kasanin %1'i, pozisyon en fazla 2.500) =====`);
  const YON = { mevcut:"Melkor stopu", atr1:"giris - 1 ATR", atr15:"giris - 1,5 ATR", atr2:"giris - 2 ATR", iki:"alt sinir altinda 2 saatlik kapanis (+3 ATR acil stop)" };
  const IS = [], rows4 = ["coin,giris_utc,mod,yontem,giris,stop_nominal,hedef,cikis,cikis_nedeni,saat,pozisyon,net_birim_075"];
  for(const { b, a } of V){ for(let i = 24; i + 26 < a.length; i++){ const z = fn.kurulum(a, i); if(!z) continue; const g = i + 2; if(a[g].t - a[i].t !== 2*HS) continue; const e = a[g].o; if(e < z.alt || e > z.ust || !sure(a, g, 24)) continue;
      const A = atr(a, i), S = { mevcut:z.stop, atr1:e - A, atr15:e - 1.5*A, atr2:e - 2*A };
      for(const y of Object.keys(YON)){ let st = S[y], cik = null, neden = "süre", son = g + 23;
        if(y !== "iki"){ if(!(st > 0 && st < e)) continue; for(let j = g; j <= g + 23; j++){ const x = a[j]; if(x.o <= st){ cik = x.o; neden = "stop"; son = j; break; } if(x.o >= z.hedef){ cik = z.hedef; neden = "hedef"; son = j; break; } if(x.l <= st){ cik = st; neden = "stop"; son = j; break; } if(x.h >= z.hedef){ cik = z.hedef; neden = "hedef"; son = j; break; } } }
        else { const acil = e - 3*A; st = z.alt - .5*A; if(!(acil > 0 && st < e)) continue; let alti = 0;
          for(let j = g; j <= g + 23; j++){ const x = a[j]; if(x.o <= acil){ cik = x.o; neden = "acil"; son = j; break; } if(x.o >= z.hedef){ cik = z.hedef; neden = "hedef"; son = j; break; } if(x.l <= acil){ cik = acil; neden = "acil"; son = j; break; } if(x.h >= z.hedef){ cik = z.hedef; neden = "hedef"; son = j; break; }
            alti = x.c < z.alt ? alti + 1 : 0; if(alti >= 2){ cik = x.c; neden = "2 kapanis"; son = j; break; } } }
        if(cik == null) cik = a[g + 23].c; const risk = (e - st)/e, poz = Math.min(2500, 100/risk);
        IS.push({ b, y, mod:z.mod, g, a, e, cik, son, poz, t:a[g].t, tc:a[son].t, neden, ret:cik/e - 1 }); rows4.push([b, new Date(a[g].t).toISOString(), z.mod, y, e, st, z.hedef, cik, neden, son - g + 1, poz.toFixed(1), (poz*(cik/e - 1 - .0075)).toFixed(3)].join(",")); }
      i += 24; } }
  fs.writeFileSync("out/stop_islemler.csv", rows4.join("\n"));
  if(!IS.length){ log("islem yok"); fs.writeFileSync("out/saat365_ozet.txt", out.join("\n")); return; } const saatler = [...new Set(IS.map(x => x.t))]; const tmin = Math.min(...saatler), tmax = Math.max(...IS.map(x => x.tc)) + HS, NH = (tmax - tmin)/HS + 1;
  function kasa(L, c){ const eq = new Float64Array(NH), kap = new Float64Array(NH), bag = new Float64Array(NH); let top = 0;
    for(const x of L){ const h0 = (x.t - tmin)/HS, h1 = (x.tc - tmin)/HS; for(let j = x.g; j < x.son; j++){ const h = h0 + (j - x.g); eq[h] += x.poz*(x.a[j].c/x.e - 1 - c); bag[h] += x.poz; } bag[h1] += x.poz; const p = x.poz*(x.ret - c); kap[h1] += p; top += p; }
    let cum = 0, tepe = 0, dd = 0, bm = 0, bt = 0; for(let h = 0; h < NH; h++){ cum += kap[h]; const v = cum + eq[h]; tepe = Math.max(tepe, v); dd = Math.min(dd, v - tepe); bm = Math.max(bm, bag[h]); bt += bag[h]; }
    // gun bloklu bootstrap: gunluk kapanan net toplami
    const G = new Map(); for(const x of L){ const d = Math.floor(x.tc/864e5); G.set(d, (G.get(d) || 0) + x.poz*(x.ret - c)); } const gv = [...G.values()], ND = Math.round((tmax - tmin)/864e5), m = [];
    for(let r = 0; r < 2000; r++){ let s = 0; for(let k = 0; k < ND; k++){ const u = Math.floor(rnd()*ND); s += u < gv.length ? gv[u] : 0; } m.push(s); } m.sort((p, q) => p - q);
    const net = L.map(x => x.poz*(x.ret - c)).sort((p, q) => q - p), t1 = Math.max(1, Math.floor(net.length*.01));
    return { n:L.length, top, R:top/L.length/100, dd, bm, bo:bt/NH, lo:m[50], hi:m[1949], eniyi:net.slice(1).reduce((s, v) => s + v, 0), eniyi1:net.slice(t1).reduce((s, v) => s + v, 0), stop:L.filter(x => x.neden === "stop" || x.neden === "acil" || x.neden === "2 kapanis").length/L.length, hedef:L.filter(x => x.neden === "hedef").length/L.length }; }
  for(const [kad, flt] of [["TUM YIL", () => true], ["ILK YARI", x => x.t < ORTA], ["IKINCI YARI", x => x.t >= ORTA]]){ log(`-- ${kad} --`);
    for(const y of Object.keys(YON)) for(const c of [.005, .0075, .01]){ const k = kasa(IS.filter(x => x.y === y && flt(x)), c);
      log(`${YON[y].padEnd(46)} maliyet ${pc(c)} n=${k.n} toplam net=${k.top.toFixed(0)} (islem basi ${f2(k.R)} R) GA95[${k.lo.toFixed(0)} ${k.hi.toFixed(0)}] en derin dusus=${k.dd.toFixed(0)} hedef=${pc(k.hedef, 0)} stop/cikis=${pc(k.stop, 0)} bagli sermaye ort=${k.bo.toFixed(0)} en fazla=${k.bm.toFixed(0)} | en iyi cikinca=${k.eniyi.toFixed(0)} en iyi %1 cikinca=${k.eniyi1.toFixed(0)}`); } }
  log("Not: Kasa 10.000 birim; islem basi nominal risk 100 birim (bilesik degil). Esit giris kumesi: her yontem ayni giris saatleri. Ozsermaye saatlik piyasa degeriyle izlenir. 'iki kapanis' yonteminin nominal riski alt sinir - 0,5 ATR'ye gore hesaplandi; acil stop 3 ATR oldugundan gercek kayip nominali asabilir.");
  fs.writeFileSync("out/saat365_ozet.txt", out.join("\n")); log("BITTI");
})().catch(e => { console.log("HATA", e); process.exit(1); });
