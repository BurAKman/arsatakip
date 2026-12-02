// GECICI TEST: "3 gunde sert yukselen coin devam eder mi?"
// Binance USDT spot, 4h mumlar, 2021+. Olay: 3 gunluk (18 mum) getiri >= +%30, 3g hacim >= 3M$, ayni coinde 7 gunde 1 olay.
// Giris = sinyal mumunun kapanisi. Cikis kurallari A-E. Maliyet %0,75 gidis-donus. Ayni mumda hem stop hem hedef -> once stop (temkinli).
// Kontrol: ayni anda, 3g hacmi 1/3-3x arasi, 3g getirisi -%10..+%15 olan siradan coin (deterministik rastgele secim).
const BN = "https://data-api.binance.vision", bekle = ms => new Promise(r => setTimeout(r, ms)), H4 = 4*36e5, T0 = Date.UTC(2021, 0, 1);
const NT = Math.ceil((Date.now() - T0)/H4) + 2, MAL = .0075;
const j = async u => { for(let i = 0; i < 5; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === 4) throw e; await bekle(800); } } };
let tohum = 12345; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
const C = {}; // sym -> {o,h,l,c,v} Float32Array(NT)
(async () => {
  const EI = await j(`${BN}/api/v3/exchangeInfo`);
  const S = EI.symbols.filter(x => x.quoteAsset === "USDT" && !/^(USDC|FDUSD|TUSD|BUSD|DAI|USDP|EUR|AEUR|PAX|USD1|XUSD|BFUSD|PAXG|WBTC|WBETH|BNSOL)$/.test(x.baseAsset) && !/(UP|DOWN|BULL|BEAR)$/.test(x.baseAsset)).map(x => x.symbol);
  const q = [...S]; let bitti = 0;
  await Promise.all(Array.from({ length:8 }, async () => { while(q.length){ const s = q.shift(); const A = { o:new Float32Array(NT).fill(NaN), h:new Float32Array(NT).fill(NaN), l:new Float32Array(NT).fill(NaN), c:new Float32Array(NT).fill(NaN), v:new Float32Array(NT).fill(NaN) }; let say = 0;
    try{ let st = T0; while(true){ const r = await j(`${BN}/api/v3/klines?symbol=${s}&interval=4h&startTime=${st}&limit=1000`); if(!r || !r.length) break; for(const k of r){ const ix = Math.round((k[0] - T0)/H4); if(ix < 0 || ix >= NT) continue; if(Date.now() < k[6]) continue; A.o[ix] = +k[1]; A.h[ix] = +k[2]; A.l[ix] = +k[3]; A.c[ix] = +k[4]; A.v[ix] = +k[7]; say++; } st = +r[r.length - 1][0] + H4; if(r.length < 1000) break; } }catch(e){ continue; }
    if(say > 200) C[s] = A; if(++bitti % 50 === 0) console.log("indirildi", bitti, "/", S.length); } }));
  const SY = Object.keys(C); console.log("coin:", SY.length, "mum ufku:", NT);
  // BTC rejimi: 300 mum (~50 gun) ortalamasi
  const B = C.BTCUSDT.c, btcUst = new Uint8Array(NT); { let t = 0, n = 0; const Q = []; for(let i = 0; i < NT; i++){ if(!isNaN(B[i])){ Q.push(B[i]); t += B[i]; if(Q.length > 300) t -= Q.shift(); btcUst[i] = Q.length === 300 && B[i] > t/300 ? 1 : 0; } } }
  const rsi = (c, i) => { let g = 0, d = 0; for(let k = i - 13; k <= i; k++){ const x = c[k] - c[k - 1]; if(isNaN(x)) return NaN; if(x > 0) g += x; else d -= x; } return d === 0 ? 100 : 100 - 100/(1 + g/d); };
  const qv3 = (A, i) => { let t = 0; for(let k = i - 17; k <= i; k++){ if(isNaN(A.v[k])) return NaN; t += A.v[k]; } return t; };
  // cikis simulasyonu: giris p0 @ mum e (kapanis); k = e+1'den baslar
  const sim = (A, e, p0, kural) => { const { tp, sl, mx, yarim, tp2, iz } = kural; let st = p0*(1 - sl), kalan = 1, gelir = 0, tepe = p0, son = p0;
    for(let k = e + 1; k <= e + mx; k++){ if(isNaN(A.c[k])){ break; } son = A.c[k];
      if(A.l[k] <= st){ gelir += kalan*st/p0; return { net:gelir - 1 - MAL, k:k - e, neden:"stop" }; }
      if(yarim){ if(kalan === 1 && A.h[k] >= p0*(1 + tp)){ gelir += .5*(1 + tp); kalan = .5; st = Math.max(st, p0); }
        if(kalan === .5 && A.h[k] >= p0*(1 + tp2)){ gelir += .5*(1 + tp2); return { net:gelir - 1 - MAL, k:k - e, neden:"hedef" }; } }
      else if(tp && A.h[k] >= p0*(1 + tp)){ return { net:tp - MAL, k:k - e, neden:"hedef" }; }
      if(iz){ tepe = Math.max(tepe, A.c[k]); st = Math.max(st, tepe*(1 - iz)); } }
    gelir += kalan*son/p0; return { net:gelir - 1 - MAL, k:mx, neden:"sure" }; };
  const KUR = { A:{ tp:.07, sl:.08, mx:24 }, B:{ tp:.15, sl:.08, mx:42 }, C:{ yarim:1, tp:.07, tp2:.25, sl:.08, mx:42 }, D:{ sl:.10, iz:.15, mx:84 }, E:{ sl:9, mx:42 } };
  const ileri = (A, e, p0) => { const o = {}; for(const [ad, n] of [["g1", 6], ["g3", 18], ["g7", 42], ["g30", 180]]){ let mx = 1, mn = 1, r = NaN; for(let k = e + 1; k <= e + n && k < NT; k++){ if(isNaN(A.c[k])) break; mx = Math.max(mx, A.h[k]/p0); mn = Math.min(mn, A.l[k]/p0); r = A.c[k]/p0 - 1; } o[ad] = { mx:mx - 1, mn:mn - 1, r }; } return o; };
  const sonIx = NT - 3; // son tam mum
  const OL = [];
  for(const s of SY){ const A = C[s]; let son = -999;
    for(let i = 200; i <= sonIx; i++){ const c0 = A.c[i], c18 = A.c[i - 18]; if(isNaN(c0) || isNaN(c18)) continue; const r3 = c0/c18 - 1; if(r3 < .3) continue; if(i - son < 42) continue; const v = qv3(A, i); if(!(v >= 3e6)) continue;
      son = i; let tp = 0, dd = 0, pk = 0; for(let k = i - 17; k <= i; k++){ pk = Math.max(pk, A.h[k]); dd = Math.max(dd, 1 - A.l[k]/pk); tp = Math.max(tp, A.h[k]); }
      const yeni = isNaN(A.c[i - 180]), tam = i + 42 <= sonIx;
      const ev = { s, i, t:new Date(T0 + i*H4).toISOString().slice(0, 13), r3, v, yeni, btc:btcUst[i], rsi:rsi(A.c, i), konum:c0/tp, sallanti:dd, r1:A.c[i - 6] ? c0/A.c[i - 6] - 1 : NaN, tam };
      if(tam){ ev.f = ileri(A, i, c0); ev.x = {}; for(const kk in KUR) ev.x[kk] = sim(A, i, c0, KUR[kk]);
        // geri cekilme limiti: 24 saat icinde -%10'a limit alis
        let dol = -1; for(let k = i + 1; k <= i + 6; k++){ if(A.l[k] <= c0*.9){ dol = k; break; } } ev.lim = dol < 0 ? null : { A:sim(A, dol, c0*.9, KUR.A), B:sim(A, dol, c0*.9, KUR.B), E:sim(A, dol, c0*.9, KUR.E), f7:(A.c[Math.min(dol + 42, sonIx)]/(c0*.9)) - 1 };
        // kontrol
        const ad = []; for(const s2 of SY){ if(s2 === s) continue; const A2 = C[s2]; if(isNaN(A2.c[i]) || isNaN(A2.c[i - 18]) || isNaN(A2.c[i - 180])) continue; const r2 = A2.c[i]/A2.c[i - 18] - 1; if(r2 < -.1 || r2 > .15) continue; const v2 = qv3(A2, i); if(!(v2 >= v/3 && v2 <= v*3)) continue; ad.push(s2); }
        if(ad.length){ const s2 = ad[Math.floor(rnd()*ad.length)], A2 = C[s2], p2 = A2.c[i]; ev.k = { s:s2, f:ileri(A2, i, p2), x:{} }; for(const kk in KUR) ev.k.x[kk] = sim(A2, i, p2, KUR[kk]); } }
      OL.push(ev); } }
  OL.sort((a, b) => a.i - b.i);
  console.log("olay:", OL.length, "tamamlanmis:", OL.filter(e => e.tam).length);
  // ozet yardimcilari
  const med = a => { const b = a.filter(x => !isNaN(x)).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length/2)] : NaN; };
  const ort = a => { const b = a.filter(x => !isNaN(x)); return b.length ? b.reduce((t, x) => t + x, 0)/b.length : NaN; };
  const boot = (X, f) => { const G = {}; for(const e of X){ const d = e.t.slice(0, 10); (G[d] = G[d] || []).push(f(e)); } const D = Object.values(G); if(D.length < 5) return [NaN, NaN]; const R = []; for(let b = 0; b < 1000; b++){ let t = 0, n = 0; for(let d = 0; d < D.length; d++){ const g = D[Math.floor(rnd()*D.length)]; for(const x of g){ t += x; n++; } } R.push(t/n); } R.sort((x, y) => x - y); return [R[25], R[975]]; };
  const grup = (X, ad) => { X = X.filter(e => e.tam && e.k); if(!X.length) return { ad, n:0 }; const o = { ad, n:X.length, coin:new Set(X.map(e => e.s)).size, gun:new Set(X.map(e => e.t.slice(0, 10))).size };
    o.ileri = {}; for(const g of ["g1", "g3", "g7", "g30"]){ o.ileri[g] = { med:med(X.map(e => e.f[g].r)), ort:ort(X.map(e => e.f[g].r)), arti:X.filter(e => e.f[g].r > 0).length/X.length, kmed:med(X.map(e => e.k.f[g].r)), karti:X.filter(e => e.k.f[g].r > 0).length/X.length }; }
    o.dokun = { u7_10:X.filter(e => e.f.g7.mx >= .1).length/X.length, u7_50:X.filter(e => e.f.g7.mx >= .5).length/X.length, u30_2x:X.filter(e => e.f.g30.mx >= 1).length/X.length, u30_3x:X.filter(e => e.f.g30.mx >= 2).length/X.length, d7_20:X.filter(e => e.f.g7.mn <= -.2).length/X.length, d7_30:X.filter(e => e.f.g7.mn <= -.3).length/X.length, d30_50:X.filter(e => e.f.g30.mn <= -.5).length/X.length,
      k_u7_10:X.filter(e => e.k.f.g7.mx >= .1).length/X.length, k_d7_20:X.filter(e => e.k.f.g7.mn <= -.2).length/X.length };
    o.kural = {}; for(const kk in KUR){ const n = X.map(e => e.x[kk].net), kn = X.map(e => e.k.x[kk].net), fk = X.map(e => e.x[kk].net - e.k.x[kk].net); o.kural[kk] = { ort:ort(n), med:med(n), kaz:n.filter(x => x > 0).length/n.length, ci:boot(X, e => e.x[kk].net), kort:ort(kn), kkaz:kn.filter(x => x > 0).length/kn.length, fark:ort(fk), fci:boot(X, e => e.x[kk].net - e.k.x[kk].net), hedef:X.filter(e => e.x[kk].neden === "hedef").length/X.length, stop:X.filter(e => e.x[kk].neden === "stop").length/X.length }; }
    const L = X.filter(e => e.lim); o.lim = { dolma:L.length/X.length, n:L.length, A:ort(L.map(e => e.lim.A.net)), Akaz:L.filter(e => e.lim.A.net > 0).length/(L.length || 1), B:ort(L.map(e => e.lim.B.net)), E:ort(L.map(e => e.lim.E.net)), Aci:L.length > 20 ? boot(L, e => e.lim.A.net) : null, f7med:med(L.map(e => e.lim.f7)) };
    return o; };
  const T = OL.filter(e => e.tam && e.k && !e.yeni);
  const R = { tarih:new Date().toISOString(), coin:SY.length, olayTum:OL.length, olayAna:T.length, gruplar:[] };
  const ekle = (X, ad) => R.gruplar.push(grup(X, ad));
  ekle(T, "ANA: 3 gunde +%30 ve ustu (eski coinler)");
  ekle(T.filter(e => e.r3 >= .5), "3 gunde +%50 ve ustu");
  ekle(T.filter(e => e.r3 >= .3 && e.r3 < .5), "+%30-50");
  ekle(T.filter(e => e.r3 >= .5 && e.r3 < 1), "+%50-100");
  ekle(T.filter(e => e.r3 >= 1), "+%100 ve ustu");
  ekle(T.filter(e => e.r3 >= .5 && e.sallanti >= .2), "+%50 ustu ve INISLI CIKISLI (3 gun icinde >=%20 geri cekilmis) — EVAA tipi");
  ekle(T.filter(e => e.r3 >= .5 && e.sallanti < .2), "+%50 ustu ve DUZ yukselmis");
  ekle(T.filter(e => e.r3 >= .5 && e.konum >= .95), "+%50 ustu, fiyat hala tepede (son tepe -%5 icinde)");
  ekle(T.filter(e => e.r3 >= .5 && e.konum < .85), "+%50 ustu, tepeden -%15'ten fazla geri gelmis");
  ekle(T.filter(e => e.r3 >= .5 && e.rsi >= 80), "+%50 ustu, 4s RSI >= 80");
  ekle(T.filter(e => e.r3 >= .5 && e.rsi < 70), "+%50 ustu, 4s RSI < 70 (sogumus)");
  ekle(T.filter(e => e.r3 >= .5 && e.btc), "+%50 ustu, BTC 50g ortalama USTUNDE");
  ekle(T.filter(e => e.r3 >= .5 && !e.btc), "+%50 ustu, BTC 50g ortalama ALTINDA");
  ekle(T.filter(e => e.r3 >= .5 && e.v >= 3e7), "+%50 ustu, 3g hacim >= 30M$ (buyuk ilgi)");
  ekle(T.filter(e => e.r3 >= .5 && e.v < 1e7), "+%50 ustu, 3g hacim < 10M$ (kucuk)");
  for(const y of ["2021", "2022", "2023", "2024", "2025", "2026"]) ekle(T.filter(e => e.r3 >= .5 && e.t.startsWith(y)), "+%50 ustu, yil " + y);
  ekle(OL.filter(e => e.tam && e.k && e.yeni && e.r3 >= .5), "+%50 ustu, YENI LISTELENEN (30 gunden genc)");
  // ilk/son yari
  const T5 = T.filter(e => e.r3 >= .5), yari = Math.floor(T5.length/2); ekle(T5.slice(0, yari), "+%50 ustu, ILK YARI"); ekle(T5.slice(yari), "+%50 ustu, SON YARI");
  // kasa: 500 TL tek slot, sirayla
  const kasa = (X, kk, kont) => { let k = 500, serbest = -1, isl = 0, kayip = 0, mxK = 0, tepe = 500, mdd = 0; for(const e of X){ if(e.i < serbest) continue; const x = kont ? e.k.x[kk] : e.x[kk]; k *= 1 + x.net; isl++; if(x.net < 0){ kayip++; mxK = Math.max(mxK, kayip); } else kayip = 0; tepe = Math.max(tepe, k); mdd = Math.max(mdd, 1 - k/tepe); serbest = e.i + x.k; } return { son:k, isl, mxSeri:mxK, mdd }; };
  R.kasa = {}; for(const kk of ["A", "B", "C", "D", "E"]) R.kasa[kk] = { olay:kasa(T5, kk, 0), kontrol:kasa(T5, kk, 1), olay30:kasa(T, kk, 0) };
  // ornekler
  const ozet = e => ({ s:e.s, t:e.t, r3:+(e.r3*100).toFixed(0), g7:+(e.f.g7.r*100).toFixed(1), mx7:+(e.f.g7.mx*100).toFixed(0), mn7:+(e.f.g7.mn*100).toFixed(0), g30:+(e.f.g30.r*100).toFixed(0) });
  const S7 = [...T5].sort((a, b) => b.f.g7.r - a.f.g7.r); R.enIyi = S7.slice(0, 12).map(ozet); R.enKotu = S7.slice(-12).reverse().map(ozet);
  // dagilim: 7 gun getirisi kovalari
  const kova = [-1, -.5, -.3, -.15, -.05, .05, .15, .3, .5, 1, 99]; R.dagilim = kova.slice(0, -1).map((a, ix) => ({ a, b:kova[ix + 1], n:T5.filter(e => e.f.g7.r >= a && e.f.g7.r < kova[ix + 1]).length, k:T5.filter(e => e.k.f.g7.r >= a && e.k.f.g7.r < kova[ix + 1]).length }));
  // son 5 gunun sinyalleri
  R.simdi = OL.filter(e => e.i >= sonIx - 30).map(e => ({ s:e.s, t:e.t, r3:+(e.r3*100).toFixed(0), rsi:+e.rsi.toFixed(0), konum:+(e.konum*100).toFixed(0), btc:e.btc }));
  const p = x => isNaN(x) ? "—" : (x*100).toFixed(1) + "%";
  for(const g of R.gruplar){ if(!g.n){ console.log("\n##", g.ad, "— olay yok"); continue; } console.log(`\n## ${g.ad} — n=${g.n} (${g.coin} coin, ${g.gun} gun)`);
    console.log(`  7g sonu medyan ${p(g.ileri.g7.med)} (kontrol ${p(g.ileri.g7.kmed)}) · artida biten ${p(g.ileri.g7.arti)} (k ${p(g.ileri.g7.karti)}) · 1g med ${p(g.ileri.g1.med)} · 3g med ${p(g.ileri.g3.med)} · 30g med ${p(g.ileri.g30.med)}`);
    console.log(`  7g icinde +%10 gorme ${p(g.dokun.u7_10)} (k ${p(g.dokun.k_u7_10)}) · +%50 ${p(g.dokun.u7_50)} · 30g 2x ${p(g.dokun.u30_2x)} · 3x ${p(g.dokun.u30_3x)} · 7g -%20 ${p(g.dokun.d7_20)} (k ${p(g.dokun.k_d7_20)}) · -%30 ${p(g.dokun.d7_30)}`);
    for(const kk in g.kural){ const z = g.kural[kk]; console.log(`  ${kk}: ort ${p(z.ort)} [${p(z.ci[0])}, ${p(z.ci[1])}] kazanan ${p(z.kaz)} hedef ${p(z.hedef)} stop ${p(z.stop)} | kontrol ${p(z.kort)} | fark ${p(z.fark)} [${p(z.fci[0])}, ${p(z.fci[1])}]`); }
    console.log(`  limit -%10 dolma ${p(g.lim.dolma)} · A ${p(g.lim.A)} (kaz ${p(g.lim.Akaz)}) · B ${p(g.lim.B)} · 7g tut ${p(g.lim.E)}`); }
  console.log("\nKASA", JSON.stringify(R.kasa)); console.log("SIMDI", JSON.stringify(R.simdi));
  console.log("SONUC_JSON " + JSON.stringify(R));
})().catch(e => console.log("HATA", e.stack));
