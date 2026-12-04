// MAKRO VERI ETKISI (4 Ara 2026): NFP / TUFE (CPI) / FOMC gunlerinde BTC ve altcoin tepkisi, son ~5 yil.
// Olay tespiti: resmi takvim yok, o yuzden BTC 1dk hacim patlamasi ile bulunur:
//  NFP  = ayin 1-10'u arasindaki cumalardan, 08:30 ET'de hacim patlamasi en buyuk olan (ayda 1)
//  TUFE = ayin 9-16'si arasindaki hafta ici gunlerden, 08:30 ET patlamasi en buyuk olan (NFP gunu haric, ayda 1)
//  FOMC = 14:00 ET'de hacim patlamasi en buyuk 8 carsamba (yilda 8)
// Olcum (olay ani = yayin dakikasinin acilisi): 5dk / 15dk / 60dk / 240dk getiri, ilk 15dk en dusuk/en yuksek, ters donus.
// Strateji testleri (masraf %0,3): once girip 4s tut; 15dk bekle sonra gir; ilk 15dk -%1'den kotuyse dipten al; ilk hareketin tersine/yonune.
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 5; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); if(r.status === 429 || r.status === 418) await bk(8000); }catch(e){} await bk(600*(i + 1)); } return null; }
const DK = 6e4;
// ET saatini UTC ms'ye cevir (DST dahil)
function et(y, m, d, hh, mm){ const g = Date.UTC(y, m, d, hh, mm); for(const o of [4, 5]){ const t = g + o*36e5, s = new Intl.DateTimeFormat("en-US", { timeZone:"America/New_York", hour12:false, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit" }).format(new Date(t)); const [md, hm] = s.split(", "); const [M, D, Y] = md.split("/").map(Number), [H, Mi] = hm.split(":").map(Number); if(Y === y && M === m + 1 && D === d && (H % 24) === hh && Mi === mm) return t; } return null; }
async function pencere(s, t0, once = 90, sonra = 245){ const M = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1m&startTime=${t0 - once*DK}&limit=${once + sonra}`); await bk(30); if(!Array.isArray(M) || M.length < once + 60) return null; return M.map(k => ({ t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], q:+k[7] })); }
function patlama(W, t0){ const i = W.findIndex(x => x.t === t0); if(i < 60) return 0; const once = W.slice(i - 60, i - 2).reduce((a, x) => a + x.q, 0)/58, an = (W[i].q + W[i + 1].q + W[i + 2].q)/3; return an/(once || 1); }
function olc(W, t0){ const i = W.findIndex(x => x.t === t0); if(i < 0 || i + 240 >= W.length) return null; const p = W[i].o, at = k => W[Math.min(W.length - 1, i + k - 1)].c/p - 1;
  let lo = Infinity, hi = -Infinity; for(let j = i; j < i + 15; j++){ lo = Math.min(lo, W[j].l); hi = Math.max(hi, W[j].h); }
  const pOnce = W[i - 30]?.o ?? p; return { r5:at(5), r15:at(15), r60:at(60), r240:at(240), lo15:lo/p - 1, hi15:hi/p - 1, on30:p/pOnce - 1, p15:W[i + 14].c, pOnce, son:W[i + 239].c, lo15p:lo, p }; }
const ALT = ["ETHUSDT", "SOLUSDT", "DOGEUSDT", "LINKUSDT", "AVAXUSDT", "ADAUSDT", "DOTUSDT", "NEARUSDT"];
(async () => {
  const bas = new Date(Date.UTC(2021, 11, 1)), son = new Date(Date.now() - 2*864e5), olay = [];
  for(let y = bas.getUTCFullYear(), m = bas.getUTCMonth(); Date.UTC(y, m, 1) < son; m === 11 ? (y++, m = 0) : m++){
    // NFP adaylari
    let enN = null; for(let d = 1; d <= 10; d++){ const dt = new Date(Date.UTC(y, m, d)); if(dt.getUTCDay() !== 5) continue; const t0 = et(y, m, d, 8, 30); if(!t0 || t0 > son) continue; const W = await pencere("BTCUSDT", t0); if(!W) continue; const pz = patlama(W, t0); if(!enN || pz > enN.pz) enN = { tur:"NFP", t0, pz, W, g:`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}` }; }
    if(enN && enN.pz >= 3) olay.push(enN);
    let enC = null; for(let d = 9; d <= 16; d++){ const dt = new Date(Date.UTC(y, m, d)); if([0, 6].includes(dt.getUTCDay())) continue; if(enN && enN.g.endsWith(String(d).padStart(2, "0"))) continue; const t0 = et(y, m, d, 8, 30); if(!t0 || t0 > son) continue; const W = await pencere("BTCUSDT", t0); if(!W) continue; const pz = patlama(W, t0); if(!enC || pz > enC.pz) enC = { tur:"TUFE", t0, pz, W, g:`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}` }; }
    if(enC && enC.pz >= 3) olay.push(enC);
  }
  // FOMC: tum carsambalar 14:00 ET, yil basina en buyuk 8 patlama
  const F = []; for(let t = Date.UTC(2021, 11, 1); t < +son; t += 864e5){ const dt = new Date(t); if(dt.getUTCDay() !== 3) continue; const t0 = et(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate(), 14, 0); if(!t0) continue; const W = await pencere("BTCUSDT", t0); if(!W) continue; F.push({ tur:"FOMC", t0, pz:patlama(W, t0), W, g:dt.toISOString().slice(0, 10), y:dt.getUTCFullYear() }); }
  const yil = {}; F.forEach(x => (yil[x.y] ||= []).push(x)); Object.values(yil).forEach(L => L.sort((a, b) => b.pz - a.pz).slice(0, 8).filter(x => x.pz >= 3).forEach(x => olay.push(x)));
  console.log("OLAY sayisi", olay.length, Object.entries(olay.reduce((a, x) => (a[x.tur] = (a[x.tur] || 0) + 1, a), {})).map(x => x.join(":")).join(" "));
  // olcumler
  for(const o of olay){ o.b = olc(o.W, o.t0); o.a = []; for(const s of ALT){ const W = await pencere(s, o.t0); if(!W) continue; const r = olc(W, o.t0); if(r) o.a.push(r); } delete o.W; }
  const med = L => { const s = L.filter(x => x != null && isFinite(x)).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length/2)] : null; }, ort = L => { const s = L.filter(x => x != null && isFinite(x)); return s.length ? s.reduce((a, b) => a + b, 0)/s.length : null; }, P = x => x == null ? "-" : (x*100).toFixed(2) + "%";
  const ALTO = (o, k) => med(o.a.map(r => r[k]));
  const yilAyir = Date.UTC(2024, 11, 1);
  for(const tur of ["NFP", "TUFE", "FOMC"]){ const L = olay.filter(o => o.tur === tur && o.b);
    console.log(`\n===== ${tur} (n=${L.length}) =====`);
    for(const [ad, f] of [["BTC", o => o.b], ["ALT medyan", null]]){ const g = k => f ? L.map(o => f(o)[k]) : L.map(o => ALTO(o, k));
      const ab = k => g(k).map(Math.abs);
      console.log(`${ad.padEnd(11)} |hareket| medyan: 5dk ${P(med(ab("r5")))} 15dk ${P(med(ab("r15")))} 60dk ${P(med(ab("r60")))} 240dk ${P(med(ab("r240")))} · ilk15dk en dusuk medyan ${P(med(g("lo15")))} en kotu ${P(Math.min(...g("lo15").filter(isFinite)))} · ilk15dk en yuksek medyan ${P(med(g("hi15")))}`);
      const r5 = g("r5"), r60 = g("r60"), r240 = g("r240"); let ters60 = 0, ters240 = 0, n = 0; r5.forEach((x, i) => { if(x == null || r60[i] == null || Math.abs(x) < .002) return; n++; if(Math.sign(x) !== Math.sign(r60[i])) ters60++; if(Math.sign(x) !== Math.sign(r240[i])) ters240++; });
      console.log(`${"".padEnd(11)} ilk 5dk yonu (>|%0,2|) 60dk'da tersine donen %${n ? Math.round(ters60/n*100) : "-"} · 4s'te tersine donen %${n ? Math.round(ters240/n*100) : "-"} (n${n}) · ort 4s getiri ${P(ort(r240))} · yukari kapanan 4s %${Math.round(r240.filter(x => x > 0).length/r240.filter(x => x != null).length*100)}`); }
    // strateji testleri (ALT medyan sepeti uzerinden, masraf %0,3)
    const S = { "Once gir (30dk once), 4s sonra cik":[], "15dk bekle, sonra gir, 4s sonuna kadar tut":[], "Ilk 15dk -%1'den kotu ise 15.dk'da al":[], "Ilk 15dk dibinden al (ideal, tavan)":[], "Ilk 15dk +%1'den iyi ise 15.dk'da al (yonune)":[] };
    for(const o of L){ for(const r of o.a){ S["Once gir (30dk once), 4s sonra cik"].push(r.son/r.pOnce - 1 - .003); S["15dk bekle, sonra gir, 4s sonuna kadar tut"].push(r.son/r.p15 - 1 - .003); if(r.r15 < -.01) S["Ilk 15dk -%1'den kotu ise 15.dk'da al"].push(r.son/r.p15 - 1 - .003); S["Ilk 15dk dibinden al (ideal, tavan)"].push(r.son/r.lo15p - 1 - .003); if(r.r15 > .01) S["Ilk 15dk +%1'den iyi ise 15.dk'da al (yonune)"].push(r.son/r.p15 - 1 - .003); } }
    for(const [ad, X] of Object.entries(S)) console.log(`  STRATEJI ${ad.padEnd(48)} n=${String(X.length).padStart(4)} ort ${P(ort(X))} medyan ${P(med(X))} kazanan %${X.length ? Math.round(X.filter(x => x > 0).length/X.length*100) : "-"}`);
    // donem farki
    const e = L.filter(o => o.t0 < yilAyir), y2 = L.filter(o => o.t0 >= yilAyir); console.log(`  DONEM: 2021-24 n${e.length} ALT |15dk| medyan ${P(med(e.map(o => Math.abs(ALTO(o, "r15")))))} · 2024-26 n${y2.length} ALT |15dk| medyan ${P(med(y2.map(o => Math.abs(ALTO(o, "r15")))))}`);
    console.log("  SON 8: " + L.slice(-8).map(o => `${o.g} pz${o.pz.toFixed(0)} BTC5 ${P(o.b.r5)} 15 ${P(o.b.r15)} 4s ${P(o.b.r240)} ALT15 ${P(ALTO(o, "r15"))} ALT4s ${P(ALTO(o, "r240"))}`).join(" | "));
  }
  // olay oncesi: son 30dk sessizlik / yon
  console.log("\nOLAY ONCESI 30DK (ALT medyan): " + ["NFP", "TUFE", "FOMC"].map(tur => `${tur} ${P(med(olay.filter(o => o.tur === tur).map(o => ALTO(o, "on30"))))}`).join(" · "));
})();
