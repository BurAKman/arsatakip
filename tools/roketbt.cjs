// ROKET BACKTEST (7 Ara 2026): roket kasasi kurallarinin gecmisteki gercek kar/zarari.
// Sinyal (gun D kapanisinda, ileriyi gormeden):
//   ENKAZ  : 60g tepeden <= -%60 ve son 3g hacim >= 2,5x (20g ort)
//   DALGA2 : D gunu +%10..+%30 ve D hacmi >= 2,5x
// Giris: D+1 acilisi. Kurallar (gunluk mumlarla, MUHAFAZAKAR: ayni mumda stop ve hedef varsa once stop sayilir):
//   stop -%7 · +%20'de 1/3 sat ve stop maliyete · +%50'de 1/3 sat ve stop +%20'ye · kalan 1/3: +%100'de sat ya da iz-stop (tepeden -%25) · en fazla 14 gun, sonra kapanistan cik
// Maliyet: gidis-donus %0,3. Kasa 1000 TL, her bilet kasanin 1/3'u, ayni anda en fazla 3 bilet, ayni coine 14 gun icinde tekrar girilmez.
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
const KOM = .003, D1 = 864e5;
let P = { st:.07, gun:14, k1:.2, k2:.5 };
function islem(K, i){ // i = giris gunu indeksi (acilistan girilir); doner: { getiri (komisyonlu), gun, tepe, sonuc }
  const g = K[i].o; let kalan = 1, kz = 0, stop = g*(1 - P.st), tepe = g, a20 = false, a50 = false;
  for(let d = i; d < Math.min(K.length, i + P.gun); d++){ const k = K[d];
    if(k.l <= stop){ kz += kalan*(stop/g - 1); return { r:kz - KOM, gun:d - i + 1, tepe:tepe/g - 1, s:a50 ? "iz-stop" : a20 ? "basabas" : "stop" }; }
    tepe = Math.max(tepe, k.h);
    if(!a20 && k.h >= g*(1 + P.k1)){ kz += (1/3)*P.k1; kalan -= 1/3; a20 = true; stop = Math.max(stop, g); }
    if(!a50 && k.h >= g*(1 + P.k2)){ kz += (1/3)*P.k2; kalan -= 1/3; a50 = true; stop = Math.max(stop, g*(1 + P.k1)); }
    if(a50 && k.h >= g*2){ kz += kalan*1; return { r:kz - KOM, gun:d - i + 1, tepe:tepe/g - 1, s:"+%100" }; }
    if(a50) stop = Math.max(stop, tepe*.75);
  }
  const son = K[Math.min(K.length, i + P.gun) - 1]; kz += kalan*(son.c/g - 1); return { r:kz - KOM, gun:Math.min(P.gun, K.length - i), tepe:tepe/g - 1, s:"sure" };
}
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const U = T.filter(x => /USDT$/.test(x.symbol)).map(x => x.symbol.slice(0, -4)).filter(b => TRY.has(b) && !AV.HARIC.test(b) && AV.midasVar(b) && !/^(USDC|FDUSD|TUSD|EUR|BTC|ETH)$/.test(b));
  const S = [];
  for(let n = 0; n < U.length; n += 10) await Promise.all(U.slice(n, n + 10).map(async b => {
    const R = await J(`${B}/klines?symbol=${b}USDT&interval=1d&limit=400`); if(!Array.isArray(R) || R.length < 80) return;
    const K = R.map(k => ({ t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], q:+k[7] }));
    let son = -99;
    for(let d = 61; d < K.length - 2; d++){
      const q20 = K.slice(d - 20, d).reduce((a, k) => a + k.q, 0)/20; if(!(q20 > 2e5)) continue;
      const hi60 = Math.max(...K.slice(d - 59, d + 1).map(k => k.h)), tepe = K[d].c/hi60 - 1, h1 = K[d].q/q20, h3 = (K[d].q + K[d - 1].q + K[d - 2].q)/3/q20, g1 = K[d].c/K[d - 1].c - 1;
      const tip = (tepe <= -.6 && h3 >= 2.5) ? "ENKAZ" : (g1 >= .1 && g1 < .3 && h1 >= 2.5) ? "DALGA2" : null;
      if(!tip || d - son < 14) continue; son = d;
      S.push({ b, tip, t:K[d + 1].t, K, i:d + 1, ...islem(K, d + 1) });
    }
  }));
  S.sort((a, b) => a.t - b.t);
  console.log("VARYASYONLAR (sadece ENKAZ, tum donem / son 120 gun):");
  for(const st of [.07, .10, .15]) for(const gun of [14, 30]) for(const [k1, k2] of [[.2, .5], [.3, .6], [.15, .3]]){ P = { st, gun, k1, k2 };
    const X = S.filter(x => x.tip === "ENKAZ").map(x => ({ ...x, ...islem(x.K, x.i) })), Y = X.filter(x => x.t >= Date.now() - 120*D1);
    const o = Z => Z.length ? (Z.reduce((a, x) => a + x.r, 0)/Z.length*100).toFixed(2) : "-", w = Z => Z.length ? Math.round(Z.filter(x => x.r > 0).length/Z.length*100) : 0;
    console.log(`  stop -%${st*100} · ${gun}g · kar ${k1*100}/${k2*100} → n${X.length} ort ${o(X)}% kazanan %${w(X)} · son120 n${Y.length} ort ${o(Y)}% kazanan %${w(Y)}`); }
  P = { st:.07, gun:14, k1:.2, k2:.5 };
  const ozet = (ad, X) => { if(!X.length) return; const w = X.filter(x => x.r > 0).length, ort = X.reduce((a, x) => a + x.r, 0)/X.length, say = s => X.filter(x => x.s === s).length;
    console.log(`  ${ad.padEnd(10)} ${String(X.length).padEnd(5)} islem · kazanan %${Math.round(w/X.length*100)} · ort getiri ${(ort*100).toFixed(2)}% · stop ${say("stop")} · basabas ${say("basabas")} · iz-stop ${say("iz-stop")} · +%100 ${say("+%100")} · sure ${say("sure")} · +%50'ye ulasan ${X.filter(x => x.tepe >= .5).length}`); };
  console.log(`ROKET BACKTEST · ${U.length} coin · ${S.length} sinyal · ${new Date(S[0]?.t || 0).toISOString().slice(0, 10)} → ${new Date(S[S.length - 1]?.t || 0).toISOString().slice(0, 10)}`);
  ozet("HEPSI", S); ozet("ENKAZ", S.filter(x => x.tip === "ENKAZ")); ozet("DALGA2", S.filter(x => x.tip === "DALGA2"));
  // son 120 gun
  const yeni = S.filter(x => x.t >= Date.now() - 120*D1); console.log("son 120 gun:"); ozet("HEPSI", yeni); ozet("ENKAZ", yeni.filter(x => x.tip === "ENKAZ")); ozet("DALGA2", yeni.filter(x => x.tip === "DALGA2"));
  // kasa simulasyonu: 1000 TL, bilet = kasa/3, ayni anda en fazla 3
  for(const [ad, F] of [["HEPSI", () => true], ["ENKAZ", x => x.tip === "ENKAZ"], ["DALGA2", x => x.tip === "DALGA2"]]){
    let kasa = 1000, acik = [], enDusuk = 1000, adet = 0;
    for(const x of S.filter(F)){ acik = acik.filter(a => { if(a.bit <= x.t){ kasa += a.tut*(1 + a.r); return false; } return true; });
      if(acik.length >= 3) continue; const serbest = kasa; const tut = Math.min(serbest, (kasa + acik.reduce((a, y) => a + y.tut, 0))/3); if(tut < 50) continue;
      kasa -= tut; acik.push({ tut, r:x.r, bit:x.t + x.gun*D1 }); adet++; enDusuk = Math.min(enDusuk, kasa + acik.reduce((a, y) => a + y.tut, 0)); }
    acik.forEach(a => kasa += a.tut*(1 + a.r));
    console.log(`KASA ${ad.padEnd(7)} 1000 TL → ${kasa.toFixed(0)} TL · ${adet} bilet · en dusuk ~${enDusuk.toFixed(0)} TL`);
  }
  console.log("SON 15 ISLEM:"); S.slice(-15).forEach(x => console.log(`  ${new Date(x.t).toISOString().slice(0, 10)} ${x.tip.padEnd(6)} ${x.b.padEnd(8)} ${(x.r*100).toFixed(1).padStart(6)}% · ${x.s} · ${x.gun}g · tepe +${(x.tepe*100).toFixed(0)}%`));
})().catch(e => console.log("HATA", e.stack));
