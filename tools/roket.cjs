// ROKET ANALIZI (7 Ara 2026): "4 gundur 2-3 coin %100 ustu yapiyor, bilimle desteklenmis adaylara oynayalim".
// Midas TL pariteli coinler, Binance USDT gunluk mumlar (son 400 gun). Olay: ertesi gun tepe/bugun kapanis - 1 >= %50 (ve >= %100).
// Olaydan ONCEKI gunun ozellikleri (D-1 kapanisi itibariyla, ileriyi gormeden) tum coin-gunlerle kiyaslanir:
//   dip30 (30g dibinden uzaklik), tepe60 (60g tepeden dusus), hacim1 (D-1 hacmi / onceki 20g ort), hacim3 (son 3g / 20g),
//   yatay5 (son 5 gun tepe/dip-1), alici (D-1 taker alis orani), kirmizi (ust uste dusen gun), gun1 (D-1 degisim).
// Cikti: her ozellik dilimi icin "ertesi gun +%50 olasiligi" ve tabana gore kat (lift). Kombinasyonlar da denenir.
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const U = T.filter(x => /USDT$/.test(x.symbol)).map(x => x.symbol.slice(0, -4)).filter(b => TRY.has(b) && !AV.HARIC.test(b) && AV.midasVar(b) && !/^(USDC|FDUSD|TUSD|EUR|BTC|ETH)$/.test(b));
  const S = [];
  for(let i = 0; i < U.length; i += 10) await Promise.all(U.slice(i, i + 10).map(async b => {
    const K = await J(`${B}/klines?symbol=${b}USDT&interval=1d&limit=400`); if(!Array.isArray(K) || K.length < 80) return;
    const o = K.map(k => +k[1]), h = K.map(k => +k[2]), l = K.map(k => +k[3]), c = K.map(k => +k[4]), q = K.map(k => +k[7]), tb = K.map(k => +k[10]);
    for(let d = 61; d < K.length - 1; d++){ // d = D-1 (bilinen son gun), olay d+1
      const q20 = q.slice(d - 20, d).reduce((a, x) => a + x, 0)/20; if(!(q20 > 2e5)) continue; // olu coin/gun haric (20g ort >= 200k$)
      const lo30 = Math.min(...l.slice(d - 29, d + 1)), hi60 = Math.max(...h.slice(d - 59, d + 1)), hi5 = Math.max(...h.slice(d - 4, d + 1)), lo5 = Math.min(...l.slice(d - 4, d + 1));
      let kir = 0; for(let j = d; j > d - 10 && c[j] < o[j]; j--) kir++;
      S.push({ b, t:+K[d][0], dip30:c[d]/lo30 - 1, tepe60:c[d]/hi60 - 1, hacim1:q[d]/q20, hacim3:(q[d] + q[d - 1] + q[d - 2])/3/q20, yatay5:hi5/lo5 - 1, alici:q[d] ? tb[d]/q[d] : .5, kirmizi:kir, gun1:c[d]/c[d - 1] - 1,
        r50:h[d + 1]/c[d] - 1 >= .5, r100:h[d + 1]/c[d] - 1 >= 1, r30:h[d + 1]/c[d] - 1 >= .3, kap:c[d + 1]/c[d] - 1 });
    }
  }));
  const n = S.length, b50 = S.filter(x => x.r50).length/n, b30 = S.filter(x => x.r30).length/n, b100 = S.filter(x => x.r100).length/n;
  console.log(`ROKET · ${U.length} coin · ${n} coin-gun · taban: ertesi gun +%30 ${(b30*100).toFixed(2)}% · +%50 ${(b50*100).toFixed(3)}% (${S.filter(x => x.r50).length} olay) · +%100 ${(b100*100).toFixed(3)}% (${S.filter(x => x.r100).length} olay)`);
  const sat = (ad, F) => { const X = S.filter(F); if(X.length < 30) return; const p30 = X.filter(x => x.r30).length/X.length, p50 = X.filter(x => x.r50).length/X.length;
    console.log(`  ${ad.padEnd(44)} n${String(X.length).padEnd(6)} +%30 ${(p30*100).toFixed(2)}% (${(p30/b30).toFixed(1)}x) · +%50 ${(p50*100).toFixed(2)}% (${(p50/b50).toFixed(1)}x, ${X.filter(x => x.r50).length} olay) · ort kapanis ${(X.reduce((a, x) => a + x.kap, 0)/X.length*100).toFixed(2)}%`); };
  console.log("== TEK OZELLIK ==");
  for(const [a, z] of [[0, .05], [.05, .15], [.15, .4], [.4, 9]]) sat(`dip30 ${a*100}-${z*100}%`, x => x.dip30 >= a && x.dip30 < z);
  for(const [a, z] of [[-1, -.6], [-.6, -.4], [-.4, -.2], [-.2, 1]]) sat(`tepe60 ${a*100}..${z*100}%`, x => x.tepe60 >= a && x.tepe60 < z);
  for(const [a, z] of [[0, .7], [.7, 1.3], [1.3, 2.5], [2.5, 5], [5, 999]]) sat(`hacim1 ${a}-${z}x`, x => x.hacim1 >= a && x.hacim1 < z);
  for(const [a, z] of [[0, .7], [.7, 1.3], [1.3, 2.5], [2.5, 999]]) sat(`hacim3 ${a}-${z}x`, x => x.hacim3 >= a && x.hacim3 < z);
  for(const [a, z] of [[0, .1], [.1, .2], [.2, .4], [.4, 99]]) sat(`yatay5 ${a*100}-${z*100}%`, x => x.yatay5 >= a && x.yatay5 < z);
  for(const [a, z] of [[0, .45], [.45, .5], [.5, .55], [.55, 1]]) sat(`alici ${a*100}-${z*100}%`, x => x.alici >= a && x.alici < z);
  for(const k of [0, 1, 2, 3]) sat(`kirmizi ${k}${k === 3 ? "+" : ""}`, x => k === 3 ? x.kirmizi >= 3 : x.kirmizi === k);
  for(const [a, z] of [[-1, -.1], [-.1, -.03], [-.03, .03], [.03, .1], [.1, .3], [.3, 99]]) sat(`gun1 ${a*100}..${z*100}%`, x => x.gun1 >= a && x.gun1 < z);
  console.log("== KOMBINASYON ==");
  sat("dip(<15%) + derin(<-40%) + hacim3 >=1.3x", x => x.dip30 < .15 && x.tepe60 < -.4 && x.hacim3 >= 1.3);
  sat("dip(<15%) + derin(<-40%) + hacim1 >=2.5x", x => x.dip30 < .15 && x.tepe60 < -.4 && x.hacim1 >= 2.5);
  sat("dip(<15%) + yatay5 <20% + hacim1 >=1.3x", x => x.dip30 < .15 && x.yatay5 < .2 && x.hacim1 >= 1.3);
  sat("dip(<15%) + yatay5 <20% + alici >=55%", x => x.dip30 < .15 && x.yatay5 < .2 && x.alici >= .55);
  sat("derin(<-40%) + hacim1 >=2.5x + alici >=55%", x => x.tepe60 < -.4 && x.hacim1 >= 2.5 && x.alici >= .55);
  sat("gun1 >=10% + hacim1 >=2.5x (zaten kalkmis)", x => x.gun1 >= .1 && x.hacim1 >= 2.5);
  sat("gun1 >=30% (dunku roket)", x => x.gun1 >= .3);
  sat("derin(<-60%) + hacim3 >=2.5x", x => x.tepe60 < -.6 && x.hacim3 >= 2.5);
  sat("dip(<5%) + hacim1 >=2.5x", x => x.dip30 < .05 && x.hacim1 >= 2.5);
  console.log("== SON 20 OLAY (+%50) ==");
  S.filter(x => x.r50).sort((a, b) => b.t - a.t).slice(0, 20).forEach(x => console.log(`  ${new Date(x.t + 864e5).toISOString().slice(0, 10)} ${x.b.padEnd(8)} tepe +${((x.r100 ? 1 : 0) ? ">=100" : ">=50")}% · once: dip30 +${(x.dip30*100).toFixed(0)}% tepe60 ${(x.tepe60*100).toFixed(0)}% hacim1 ${x.hacim1.toFixed(1)}x hacim3 ${x.hacim3.toFixed(1)}x yatay5 ${(x.yatay5*100).toFixed(0)}% alici ${(x.alici*100).toFixed(0)}% gun1 ${(x.gun1*100).toFixed(0)}% · ertesi kapanis ${(x.kap*100).toFixed(0)}%`));
})().catch(e => console.log("HATA", e.stack));
