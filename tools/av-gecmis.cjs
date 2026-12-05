// FIRSAT AVI · KABA GECMIS TESTI (v7.41 esikleri, bot/av-cekirdek.js ile ayni karar kodu)
// DIKKAT: gecmiste emir defteri (duvar) verisi YOK. Bu test kurallarin sadece fiyat/hacim/alici-akisi kismini olcer:
//   defter dengesi (>=1,5), "onu %6 acik" ve alici duvari sartlari UYGULANAMAZ -> canlidaki sinyaller bunun bir alt kumesidir.
//   Stop/hedef de duvardan degil sabit yuzdelerden gelir (ana senaryo: stop -%6, hedef +%10; izgara ayrica verilir).
// Veri: Binance 15 dk mumlar (alici/taker cirosu dahil), bugun TL paritesi olan + Midas'ta olan coinler (hayatta kalan yanliligi var).
// Giris: sinyal mumunun kapanisi. Cikis: stop ya da hedef hangisi once (ayni mumda ikisi de varsa STOP), yoksa 48 saat sonunda kapanis. Masraf: gidis-donus %0,4.
const AV = require("../bot/av-cekirdek.js");
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
const GUN = +process.env.GUN || 365, M15 = 9e5, BAS = Math.floor((Date.now() - GUN*864e5)/M15)*M15, MASRAF = .004, BEKLE = 24;   // BEKLE: ayni coinde iki sinyal arasi en az 6 saat (24 mum), bottaki gibi
let agirlik = 0, istek = 0;
async function J(u){ for(let i = 0; i < 5; i++){ try{ if(agirlik > 4000){ await bk(12000); agirlik = 0; } const r = await fetch(u); istek++; const w = +r.headers.get("x-mbx-used-weight-1m"); if(w > 0) agirlik = w;
      if(r.ok) return await r.json(); if(r.status === 429 || r.status === 418){ await bk(25000); agirlik = 0; continue; } if(r.status === 400) return null; }catch(e){} await bk(800*(i + 1)); } return null; }
async function havuz(L, n, f){ const R = []; let i = 0; await Promise.all(Array.from({ length:n }, async () => { while(i < L.length){ const j = i++; try{ R[j] = await f(L[j], j); }catch(e){ R[j] = null; } } })); return R; }
async function mum(s){ const R = []; let st = BAS; for(let k = 0; k < 60; k++){ const M = await J(`${BN}/api/v3/klines?symbol=${s}&interval=15m&startTime=${st}&limit=1000`); if(!Array.isArray(M) || !M.length) break; for(const m of M) R.push(m); st = +M[M.length - 1][0] + M15; if(M.length < 1000) break; }
  const n = R.length - 1; if(n < 96*40) return null;   // son (acik) mum atilir; en az 40 gun veri
  const A = { n, t:new Float64Array(n), o:new Float64Array(n), h:new Float64Array(n), l:new Float64Array(n), c:new Float64Array(n), q:new Float64Array(n), tb:new Float64Array(n) };
  for(let i = 0; i < n; i++){ const m = R[i]; A.t[i] = +m[0]; A.o[i] = +m[1]; A.h[i] = +m[2]; A.l[i] = +m[3]; A.c[i] = +m[4]; A.q[i] = +m[7]; A.tb[i] = +m[10]; } return A; }
// kayan pencere en buyuk / en kucuk (pencere w mum, i dahil)
function kayan(X, w, buyuk){ const n = X.length, R = new Float64Array(n), D = new Int32Array(n); let b = 0, s = 0; for(let i = 0; i < n; i++){ while(s > b && (buyuk ? X[D[s - 1]] <= X[i] : X[D[s - 1]] >= X[i])) s--; D[s++] = i; if(D[b] <= i - w) b++; R[i] = X[D[b]]; } return R; }
// cikis benzetimi: giris c[i], sonraki mumlardan
function sim(A, i, stop, hedef, saat){ const g = A.c[i], st = g*(1 - stop), hd = g*(1 + hedef), son = Math.min(A.n - 1, i + saat*4); if(i + 8 >= A.n) return null; let mfe = 0, mae = 0;
  for(let j = i + 1; j <= son; j++){ if(A.l[j] <= st) return { r:-stop, ne:"stop", mfe, mae:Math.min(mae, A.l[j]/g - 1) }; if(A.h[j] >= hd) return { r:hedef, ne:"hedef", mfe:hedef, mae }; mfe = Math.max(mfe, A.h[j]/g - 1); mae = Math.min(mae, A.l[j]/g - 1); }
  return { r:A.c[son]/g - 1, ne:"sure", mfe, mae }; }
const ort = L => L.length ? L.reduce((a, c) => a + c, 0)/L.length : 0, med = L => { if(!L.length) return 0; const S = [...L].sort((a, b) => a - b); return S[Math.floor(S.length/2)]; };
const P = (v, n = 2) => (v >= 0 ? "+" : "") + (v*100).toFixed(n) + "%";
function ozet(ad, L){ if(!L.length){ console.log(`  ${ad.padEnd(34)} n=0`); return; } const R = L.map(x => x.r - MASRAF), m = ort(R), sd = Math.sqrt(ort(R.map(v => (v - m)**2))), t = sd > 0 ? m/(sd/Math.sqrt(R.length)) : 0;
  console.log(`  ${ad.padEnd(34)} n=${String(L.length).padStart(5)} · hedef ${Math.round(L.filter(x => x.ne === "hedef").length/L.length*100)}% · stop ${Math.round(L.filter(x => x.ne === "stop").length/L.length*100)}% · süre ${Math.round(L.filter(x => x.ne === "sure").length/L.length*100)}% · ort net ${P(m)} · medyan ${P(med(R))} · t=${t.toFixed(1)} · ort en iyi an ${P(ort(L.map(x => x.mfe)), 1)}`); }
(async () => { const bas = Date.now(), T = await J(`${BN}/api/v3/ticker/24hr`); if(!Array.isArray(T)){ console.log("ticker alinamadi"); process.exit(1); }
  const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3))), S = T.filter(x => /USDT$/.test(x.symbol)).map(x => x.symbol.slice(0, -4)).filter(b => TRY.has(b) && !AV.HARIC.test(b) && AV.midasVar(b));
  const BTC = await mum("BTCUSDT"), btcI = new Map(); if(BTC) for(let i = 0; i < BTC.n; i++) btcI.set(BTC.t[i], i);
  const btc24 = t => { const i = btcI.get(t); return i != null && i >= 96 ? BTC.c[i]/BTC.c[i - 96] - 1 : null; };
  const SIN = { dip:[], alim:[], akis:[] }, TAB = { hepsi:[], dipYapi:[], kucuk:[] }, ES = { dip:new Map(), alim:new Map() };   // ES: ayni 15 dk'da kac coin sarti sagliyor (bekleme suresi olmadan)
  let coin = 0, mumS = 0; const ORTA = BAS + GUN*864e5/2;
  await havuz(S, 4, async b => { const A = await mum(b + "USDT"); if(!A) return; coin++; mumS += A.n;
    const pq = new Float64Array(A.n + 1); for(let i = 0; i < A.n; i++) pq[i + 1] = pq[i] + A.q[i];
    const l24 = kayan(A.l, 96, false), h24 = kayan(A.h, 96, true), h30 = kayan(A.h, 2880, true), l30 = kayan(A.l, 2880, false), son = { dip:-1e9, alim:-1e9, akis:-1e9 };
    for(let i = (A.t[0] > BAS + 864e5 ? 96*8 : 2880); i < A.n - 8; i++){   // veri bastan kesikse ilk 30 gun 30g tepe/dip eksik olur: atlanir (yeni listelenen coinde 8. gunden baslar)
      const qv = pq[i + 1] - pq[i - 95]; if(qv < AV.ESIK.hacimMin) continue; const f = A.c[i], s1 = pq[i + 1] - pq[i - 3], s15 = A.q[i], nor = Math.max(qv - s1, 0)/23;
      const m = { f, s1, s15, al:s15 > 0 ? A.tb[i]/s15 : null, d1:f/A.o[i - 3] - 1, k:nor > 0 ? s1/nor : null, dip24:f/l24[i] - 1, h24:h24[i], qv };
      const gun = Math.min(30, Math.floor(i/96)), g = { h30:h30[i], l30:l30[i], dus30:1 - f/h30[i], altC:f <= l30[i] + (h30[i] - l30[i])*AV.ESIK.dip.ceyrek, gun };
      const t = A.t[i] + M15, ek = () => { const d = new Date(t + 3*36e5); return { b, t, ilk:t < ORTA, hs:d.getUTCDay() === 0 || d.getUTCDay() === 6, saat:d.getUTCHours(), btc:btc24(A.t[i]) }; };
      const temiz = !AV.gecMi(m) && !AV.bicakMi(m) && s15 >= AV.ESIK.ciro15Min;
      // karsilastirma tabanlari (her 16 mumda bir ornek): (1) hacim >=3M$ ve elenmemis herhangi bir an  (2) dip YAPISI var (-%50, alt ceyrek) ama akis sarti yok
      if(i % 16 === (b.charCodeAt(0) + b.length) % 16 && temiz){ const y = sim(A, i, .035, .07, 48); if(y) TAB.kucuk.push({ ...y, ...ek() });
        if(qv >= AV.ESIK.hacimTren){ const x = sim(A, i, .06, .10, 48); if(x){ TAB.hepsi.push({ ...x, ...ek() }); if(g.dus30 >= AV.ESIK.dip.dus30 && g.altC) TAB.dipYapi.push({ ...x, ...ek() }); } } }
      if(!temiz || m.al == null || m.al < AV.ESIK.kucuk.al) continue;
      const kr = AV.karar(m, g, null), gec = L => L.every(x => x.bilgi || x.ok !== false);   // defter sartlari null (bilinmiyor) -> sadece olculebilenler
      for(const [ad, L] of [["dip", kr.dipL], ["alim", kr.alimL]]){ if(!gec(L)) continue; ES[ad].set(t, (ES[ad].get(t) || 0) + 1); if(i - son[ad] < BEKLE) continue; son[ad] = i;
        const o = { ...ek(), m:{ al:m.al, k:m.k, dip24:m.dip24, dus30:g.dus30 }, C:{} }; for(const st of [.04, .06, .08]) for(const hd of [.06, .10, .15]) o.C[st + "|" + hd] = sim(A, i, st, hd, 48); o.C24 = sim(A, i, .06, .10, 24); if(o.C["0.06|0.1"]) SIN[ad].push(o); }
      if(i - son.akis >= BEKLE && qv >= AV.ESIK.hacimMin){ son.akis = i; const x = sim(A, i, .035, .07, 48); if(x) SIN.akis.push({ ...x, ...ek() }); } } });
  console.log(`FIRSAT AVI GECMIS TESTI · son ${GUN} gün · ${coin}/${S.length} coin · ${(mumS/1e6).toFixed(2)}M adet 15 dk mum · ${istek} istek · ${Math.round((Date.now() - bas)/1000)} sn`);
  console.log(`Kurallar: bot/av-cekirdek.js (v7.41). DEFTER SARTLARI YOK (gecmiste veri yok). Masraf %${MASRAF*100} gidis-donus. Ayni coinde sinyaller arasi en az 6 saat.`);
  const A0 = (L, k = "0.06|0.1") => L.map(o => ({ ...o.C[k], ...o }));
  for(const [ad, baslik] of [["dip", "🚂 DIP TOPLAMA (30g tepeden ≥-%50 · alt çeyrek · alıcı ≥%60 · hacim ≥1,5x · ≥3M$)"], ["alim", "🚂 GUCLU ALIM (alıcı ≥%62 · hacim ≥3x · gün dibinden ≤%10 · ≥3M$)"]]){ const L = SIN[ad]; console.log(`\n=== ${baslik} ===`); console.log(`  sinyal: ${L.length} (${(L.length/GUN).toFixed(1)}/gün, ${new Set(L.map(o => o.b)).size} farklı coin)`);
    ozet("ana senaryo: stop -%6 / hedef +%10 / 48s", A0(L)); ozet("ayni, 24 saat", L.map(o => ({ ...o.C24, ...o })));
    ozet("ilk yarı (eski dönem)", A0(L).filter(o => o.ilk)); ozet("ikinci yarı (yakın dönem)", A0(L).filter(o => !o.ilk));
    ozet("hafta içi", A0(L).filter(o => !o.hs)); ozet("hafta sonu", A0(L).filter(o => o.hs));
    ozet("TR 03-09", A0(L).filter(o => o.saat >= 3 && o.saat < 9)); ozet("TR 09-15", A0(L).filter(o => o.saat >= 9 && o.saat < 15)); ozet("TR 15-20", A0(L).filter(o => o.saat >= 15 && o.saat < 20)); ozet("TR 20-03", A0(L).filter(o => o.saat >= 20 || o.saat < 3));
    ozet("BTC 24s < -%3", A0(L).filter(o => o.btc != null && o.btc < -.03)); ozet("BTC 24s -%3..+%1", A0(L).filter(o => o.btc != null && o.btc >= -.03 && o.btc < .01)); ozet("BTC 24s ≥ +%1", A0(L).filter(o => o.btc != null && o.btc >= .01));
    console.log("  -- stop/hedef ızgarası (48s) --"); for(const st of [.04, .06, .08]) for(const hd of [.06, .10, .15]) ozet(`stop -%${st*100} / hedef +%${hd*100}`, A0(L, st + "|" + hd));
    // esikleri daha da sikinca ne oluyor?
    console.log("  -- daha sıkı eşik denemeleri (ana senaryo) --");
    if(ad === "dip"){ ozet("alıcı ≥%65", A0(L).filter(o => o.m.al >= .65)); ozet("alıcı ≥%70", A0(L).filter(o => o.m.al >= .70)); ozet("hacim ≥3x", A0(L).filter(o => o.m.k >= 3)); ozet("30g tepeden ≥-%60", A0(L).filter(o => o.m.dus30 >= .60)); ozet("30g tepeden ≥-%70", A0(L).filter(o => o.m.dus30 >= .70)); }
    else { ozet("alıcı ≥%68", A0(L).filter(o => o.m.al >= .68)); ozet("alıcı ≥%75", A0(L).filter(o => o.m.al >= .75)); ozet("hacim ≥5x", A0(L).filter(o => o.m.k >= 5)); ozet("hacim ≥8x", A0(L).filter(o => o.m.k >= 8)); ozet("gün dibinden ≤%5", A0(L).filter(o => o.m.dip24 <= .05)); ozet("30g tepeden ≥-%50", A0(L).filter(o => o.m.dus30 >= .50)); }
    // yigilma: sinyaller ayni gunlere mi toplaniyor
    const G = new Map(); L.forEach(o => { const g = new Date(o.t).toISOString().slice(0, 10); G.set(g, (G.get(g) || 0) + 1); }); const gs = [...G.values()].sort((a, b) => b - a);
    console.log(`  yığılma: sinyal olan gün ${G.size}/${GUN} · en kalabalık 5 gün ${gs.slice(0, 5).join(", ")} sinyal · sinyallerin %${Math.round(gs.slice(0, Math.ceil(G.size*.1)).reduce((a, c) => a + c, 0)/Math.max(L.length, 1)*100)}'i günlerin en yoğun %10'unda`);
    // ayni anda kac coin (defter sarti OLMADAN ust sinir)
    const V = [...ES[ad].entries()], top = GUN*96, hs = t => { const d = new Date(t + 3*36e5).getUTCDay(); return d === 0 || d === 6; }, d = n => V.filter(([, c]) => c >= n).length;
    console.log(`  aynı anda yanan coin (defter şartı olmadan üst sınır): 15 dk dilimlerinin %${(V.length/top*100).toFixed(1)}'inde en az 1 · ≥3: %${(d(3)/top*100).toFixed(2)} · ≥6: %${(d(6)/top*100).toFixed(2)} · en çok ${Math.max(0, ...V.map(x => x[1]))} · hafta sonu dilimlerinde en az 1: %${(V.filter(([t]) => hs(t)).length/(top*2/7)*100).toFixed(1)} / hafta içi: %${(V.filter(([t]) => !hs(t)).length/(top*5/7)*100).toFixed(1)}`); }
  console.log("\n=== KARSILASTIRMA TABANLARI (stop -%6 / hedef +%10 / 48s) ==="); ozet("rastgele an (≥3M$, elenmemiş)", TAB.hepsi); ozet("  ilk yarı", TAB.hepsi.filter(o => o.ilk)); ozet("  ikinci yarı", TAB.hepsi.filter(o => !o.ilk));
  ozet("dip yapısı var, akış şartı YOK", TAB.dipYapi); ozet("  ilk yarı", TAB.dipYapi.filter(o => o.ilk)); ozet("  ikinci yarı", TAB.dipYapi.filter(o => !o.ilk));
  console.log("\n=== 💰 KUCUK KAR icin vekil (duvar verisi yok!): sadece 'alıcı ≥%55, elenmemiş, ≥1M$' · stop -%3,5 / hedef +%7 / 48s ==="); ozet("akış şartı tek başına", SIN.akis); ozet("  hafta sonu", SIN.akis.filter(o => o.hs)); ozet("  hafta içi", SIN.akis.filter(o => !o.hs)); ozet("TABAN: rastgele an, aynı çıkış", TAB.kucuk); ozet("  hafta sonu", TAB.kucuk.filter(o => o.hs)); ozet("  hafta içi", TAB.kucuk.filter(o => !o.hs));
})();
