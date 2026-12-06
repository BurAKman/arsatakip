// FIRSAT AVI (v7.41 esikleri) · tam piyasa taramasi: TL paritesi olan + Midas'ta olan + hacim >= 1M$ butun coinler.
// Kurallar ve esikler bot/av-cekirdek.js'de (bulut botu ile AYNI kod). Bu arac botun aksine on elemeden gecen HER coinin defterine bakar;
// boylece "kac sinyal var, kac coin bir sart uzakta, eski (v7.40) esiklerle kac tane yanardi" sorulari cevaplanir.
// Calistir: gh api -X POST repos/<repo>/actions/workflows/test.yml/dispatches -f ref=main -f "inputs[t]=av"
const AV = require("../bot/av-cekirdek.js");
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
let agirlik = 0, istek = 0;
// Duvar kaliciligi tek fotografla olculemez (bot ve uygulama taramalar arasi olcer). Bu arac kaliciligi GECTI sayar: cikan 💰 sayisi botunkinin UST SINIRIDIR.
const TEK = { yakin:{ ok:true, n:1, dk:0 }, buyuk:{ ok:true, n:1, dk:0 }, satici:{ ok:true, n:1, dk:0 } };
async function J(u){ for(let i = 0; i < 4; i++){ try{ if(agirlik > 4200){ await bk(15000); agirlik = 0; } const r = await fetch(u); istek++; const w = +r.headers.get("x-mbx-used-weight-1m"); if(w > 0) agirlik = w;
      if(r.ok) return await r.json(); if(r.status === 429 || r.status === 418){ await bk(20000); agirlik = 0; continue; } if(r.status === 400) return null; }catch(e){} await bk(700*(i + 1)); } return null; }
async function havuz(L, n, f){ const R = []; let i = 0; await Promise.all(Array.from({ length:n }, async () => { while(i < L.length){ const j = i++; try{ R[j] = await f(L[j], j); }catch(e){ R[j] = null; } } })); return R; }
async function defterAl(s, f, h24, qv){ let d = AV.defter(await J(`${BN}/api/v3/depth?symbol=${s}&limit=1000`), f, h24, qv); if(d && !AV.defterYeterli(d)) d = AV.defter(await J(`${BN}/api/v3/depth?symbol=${s}&limit=5000`), f, h24, qv) || d; return d; }
// v7.40 (eski, gevsek) esikler: ayni olcumlerle kac sinyal cikardi?
function eski740(m, g, d, kr){ if(kr.elendi || !d || m.al == null || d.dr == null) return null; const yol = d.kapS >= .06 && (!d.engel || d.engel.pct >= .06), guclu = m.al >= .58 && d.dr >= 1.3;
  if(guclu && yol && g.dus30 != null && g.dus30 >= .40 && g.altC) return "tren"; if(guclu && m.al >= .60 && m.k >= 3 && m.dip24 <= .12 && yol) return "tren";
  if(d.enKova > 0){ const st = m.f*.985*.985, risk = 1 - st/m.f, hedef = d.engel ? m.f*(1 + d.engel.pct)*.997 : m.f*1.08, hp = hedef/m.f - 1; if(risk <= .035 && hp >= .04 && hp/risk >= 1.8 && m.al >= .52 && d.dr >= 1.2) return "kucuk"; } return null; }
(async () => { const bas = Date.now(), T = await J(`${BN}/api/v3/ticker/24hr`); if(!Array.isArray(T)){ console.log("ticker alinamadi"); process.exit(1); }
  const kur = +T.find(x => x.symbol === "USDTTRY").lastPrice, btc = T.find(x => x.symbol === "BTCUSDT"), S = AV.onEleme(T);
  const tumTRY = T.filter(x => /TRY$/.test(x.symbol)).length, gun = new Date(Date.now() + 3*36e5), AD = {};
  for(let i = 0; i < S.length; i += 60) Object.assign(AD, AV.adimlar(await J(`${BN}/api/v3/exchangeInfo?symbols=${encodeURIComponent(JSON.stringify(S.slice(i, i + 60).map(x => x.b + "TRY")))}`)));   // TL paritelerinin fiyat adimi
  const tlOlu = T.filter(x => /USDT$/.test(x.symbol)).map(x => x.symbol.slice(0, -4)).filter(b => AV.midasVar(b) && !AV.HARIC.test(b)).map(b => T.find(x => x.symbol === b + "TRY")).filter(Boolean);
  const R = (await havuz(S, 5, async t => { const [M5, G, W] = await Promise.all([J(`${BN}/api/v3/klines?symbol=${t.s}&interval=5m&limit=12`), J(`${BN}/api/v3/klines?symbol=${t.s}&interval=1d&limit=31`), J(`${BN}/api/v3/klines?symbol=${t.s}&interval=1w&limit=53`)]); const m = AV.akis(M5, t); if(!m) return null;
    const g = AV.gunluk(G, m.f), d = await defterAl(t.s, m.f, m.h24, t.qv), tr = { qTL:t.qTL, adim:AD[t.b] > 0 && t.ftl > 0 ? AD[t.b]/t.ftl : null, drTL:AV.tlDenge(await J(`${BN}/api/v3/depth?symbol=${t.b}TRY&limit=500`)) }, pot = AV.potansiyel({ W, G, f:m.f, qv:t.qv, dus30:g.dus30, kore:null, b:t.b }), kr = AV.karar(m, g, d, tr, d ? TEK : undefined, undefined, pot); return { ...t, m, g, d, tr, pot, kr, e740:eski740(m, g, d, kr) }; })).filter(Boolean);
  const P = v => v == null ? "—" : (v*100).toFixed(1) + "%", Tl = v => AV.tlYaz(v*kur), sat = x => `${x.b.padEnd(8)} ${Tl(x.m.f).padStart(9)} TL · 24s ${x.ch.toFixed(1).padStart(6)}% · alici15 ${P(x.m.al)} · defter ${x.d?.dr != null ? x.d.dr.toFixed(2) : "—"} · hacim ${x.m.k != null ? x.m.k.toFixed(1) : "—"}x · dipten +${P(x.m.dip24)} · son saat ${P(x.m.d1)} · 30g tepeden -${P(x.g.dus30)}${x.g.altC ? " (alt çeyrek)" : ""} · engel ${x.d?.engel ? "+" + P(x.d.engel.pct) : "yok"} · ${(x.qv/1e6).toFixed(1)}M$`;
  const Sn = R.filter(x => x.kr.tur), tren = Sn.filter(x => x.kr.tur === "tren"), kucuk = Sn.filter(x => x.kr.tur === "kucuk");
  console.log(`FIRSAT AVI v7.41 · ${gun.toISOString().slice(0, 16).replace("T", " ")} TR (${["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"][gun.getUTCDay()]}) · kur ${kur} · BTC 24s ${(+btc.priceChangePercent).toFixed(1)}%`);
  console.log(`evren: ${tumTRY} TL paritesi → ön elemeden geçen ${S.length} (Midas'ta var, hacim ≥1M$, TL tahtası ≥2M ₺/gün, gün dibinden ≤+%20) → ölçülen ${R.length} · ${istek} istek, ${Math.round((Date.now() - bas)/1000)} sn`);
  console.log("NOT: duvar kalıcılığı bu araçta ölçülmez (tek fotoğraf), geçti sayılır; botta 💰 için şarttır → buradaki sayı üst sınır.");
  console.log(`SONUC: ${Sn.length} sinyal (🚂 ${tren.length} · 💰 ${kucuk.length}) · eski v7.40 eşikleriyle olsaydı: ${R.filter(x => x.e740).length} (🚂 ${R.filter(x => x.e740 === "tren").length} · 💰 ${R.filter(x => x.e740 === "kucuk").length})`);
  for(const x of Sn.sort((a, b) => (a.kr.tur === b.kr.tur ? b.m.al - a.m.al : a.kr.tur === "tren" ? -1 : 1))){ const p = x.kr.plan;
    console.log(`${AV.EMOJI[x.kr.tur]} ${x.kr.alt.toUpperCase()} · ${sat(x)}`); console.log(`     GIRIS ${Tl(p.giris)} · STOP ${Tl(p.stop)} (-${P(p.risk)}${p.duvar ? ", duvar " + Tl(p.duvar) + " / " + Math.round(p.duvarV/1e3) + "k$" : ""}) · HEDEF ${Tl(p.hedef)} (+${P(p.hp)}) · kar/risk ${p.oran.toFixed(1)}`);
    console.log("     " + x.kr.kontrol.map(k => `${k.ok ? "✓" : "✗"} ${k.ad} [${k.deger}]`).join(" · ")); }
  const yakin = (ad, anahtar, liste) => { const Y = R.filter(x => !x.kr.tur && !x.kr.elendi && x.d && x.kr.eksik[anahtar] === 1).sort((a, b) => (b.m.al || 0) - (a.m.al || 0)); console.log(`--- ${ad}: tek şartı eksik ${Y.length} coin ---`);
    Y.slice(0, 10).forEach(x => console.log(`  ${sat(x)}\n      eksik: ${x.kr[liste].filter(k => k.ok !== true).map(k => `${k.ad} [${k.deger}]`).join("; ")}`)); };
  yakin("🚂 dip toplama", "dip", "dipL"); yakin("🚂 güçlü alım", "alim", "alimL"); yakin("💰 küçük kâr", "kucuk", "kL");
  // dagilim: hangi sart kac coini eliyor (esiklerin ne kadar siki oldugunu gormek icin)
  const say = f => R.filter(f).length, O = R.filter(x => !x.kr.elendi);
  console.log(`--- dagilim (${R.length} coin) ---`);
  console.log(`  elenen: ${R.length - O.length} (${["geç kalınmış", "düşen bıçak", "son 15 dk işlem çok az", "hacim < 1M$"].map(n => n + " " + say(x => x.kr.elendi === n)).join(" · ")})`);
  console.log(`  alici15: ≥%55 ${say(x => x.m.al >= .55)} · ≥%60 ${say(x => x.m.al >= .60)} · ≥%62 ${say(x => x.m.al >= .62)} | defter: ≥1,3 ${say(x => x.d?.dr >= 1.3)} · ≥1,5 ${say(x => x.d?.dr >= 1.5)} | hacim: ≥1,5x ${say(x => x.m.k >= 1.5)} · ≥3x ${say(x => x.m.k >= 3)}`);
  console.log(`  30g tepeden ≥-%50: ${say(x => x.g.dus30 >= .5)} · alt çeyrek: ${say(x => x.g.altC)} · günlük ≥3M$: ${say(x => x.qv >= 3e6)} · önü %6 açık: ${say(x => x.d && x.d.kapS >= .06 && (!x.d.engel || x.d.engel.pct >= .06))} · yakın alıcı duvarı: ${say(x => x.d?.yakin)} · herhangi bir büyük duvar (≤%6): ${say(x => x.d?.buyuk)} · defteri kısa kalan: ${say(x => x.d && !AV.defterYeterli(x.d))} · deftersiz: ${say(x => !x.d)}`);
  console.log(`  TL tahtası: Midas'taki ${tlOlu.length} TL paritesinin ${tlOlu.filter(x => +x.quoteVolume < 2e6).length} tanesi <2M ₺/gün (elendi), ${tlOlu.filter(x => +x.quoteVolume < 5e6).length} tanesi <5M ₺/gün (🚂 yok) · ölçülenlerde fiyat adımı >%0,4: ${say(x => x.tr.adim == null || x.tr.adim > .004)} (${R.filter(x => x.tr.adim > .004).map(x => x.b).join(", ")}) · adımı okunamayan: ${say(x => x.tr.adim == null)}`);
  console.log(`  potansiyel puanı (Kore hariç, en çok 4): ${[0, 1, 2, 3, 4].map(n => n + "→" + say(x => x.pot.puan === n)).join(" · ")} · derin düşüş ${say(x => x.pot.P[0])} · 52h alt çeyrek ${say(x => x.pot.P[1])} · haftalık yatay toplama ${say(x => x.pot.P[2])} (${R.filter(x => x.pot.P[2]).map(x => x.b).slice(0, 15).join(", ")}) · ilgi ≥1,5 kat ${say(x => x.pot.P[3])} (${R.filter(x => x.pot.P[3]).map(x => x.b).slice(0, 15).join(", ")})`);
  console.log(`  alıcı ≥%60 VE defter ≥1,5 birlikte: ${say(x => x.m.al >= .60 && x.d?.dr >= 1.5)} · alıcı ≥%55 VE defter ≥1,3: ${say(x => x.m.al >= .55 && x.d?.dr >= 1.3)}`);
})();
