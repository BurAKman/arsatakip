// BAY PIPO · 3 Ara 2026 · Burak ile Midas'ta elle uyguladigimiz kurallarin SANAL (hayali para) bot hali. Gercek para ile hicbir islem yapmaz.
// Kurallar (gun boyu elle oturttuklarimiz):
//  GIRIS (tren): erken kart (hacim normalin 3x+, 4 saatte +%6 ya da 15 dk hacim 4x+ ve yesil) · dipten (24s) en fazla +%12 · son 15 dk alicilar %55+ · ±%3 defterde alici 1,5x+ · gunluk islem 1M $+ · Binance'te TL paritesi var
//  STOP: en guclu alis duvarinin %1 alti (−%1,5 ile −%7 arasina sikistirilir) · zarar durdur limit tetigin %3 alti (dolum kaymasi icin hesapta tetik −%0,5)
//  A yarisi: +%7 ya da yoldaki satis duvari / gunun tepesinin hemen alti (+%2,5'ten yakinsa +%7)
//  B yarisi: merdiven · +%7 gorulunce stop basa bas, +%14'te +%7, +%21'de +%14 ...
//  BOYUT: kasa 4'e bolunur (10.000 -> ~2.500 TL/islem); stop uzaksa kasanin %1,5'inden fazla riske girmeyecek kadar kucultulur · en fazla 4 pozisyon · min 500 TL
//  TAKAS: 4 yer doluysa ve aday daha gucluyse (alici %60+, defter 2x+, dipten +%8 alti) A'si satilmamis en zayif pozisyon satilip yer acilir
//  SURE: 72 saatte hicbiri olmazsa piyasadan cikar · ayni coine cikistan sonra 6 saat girmez
//  MASRAF: alis/satis basina %0,1 komisyon + %0,1 kayma
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY || process.env.SB_KEY, UID = process.env.BOT_USER_ID;
const BN = process.env.BINANCE_BASE || "https://data-api.binance.vision", SURE = +(process.env.SURE_DK || 13.5)*6e4, T0 = Date.now();
const K = { bas:10000, risk:.015, maks:4, payTavan:.4, min:500, kom:.001, kay:.001, sure:72*36e5, soguk:6*36e5, tara:5*6e4, kontrol:6e4 };
const STABIL = /^(USDC|FDUSD|TUSD|DAI|EUR|BUSD|USDP|PAXG|WBTC|XUSD|USD1|BFUSD|RLUSD|XAUT|RWUSD|EURI|USDE|AEUR|UST|USTC)$/;
const bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u, n = 3){ for(let i = 0; i < n; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); if(r.status === 429 || r.status === 418){ await bk(5000*(i + 1)); continue; } return null; }catch(e){ await bk(800*(i + 1)); } } return null; }
const H = () => ({ apikey:KEY, Authorization:`Bearer ${KEY}`, "Content-Type":"application/json", Prefer:"return=representation" });
async function sb(yol, yon = "GET", govde){ const r = await fetch(`${SB}/rest/v1/${yol}`, { method:yon, headers:H(), body:govde ? JSON.stringify(govde) : undefined }); if(!r.ok) throw new Error(`sb ${yon} ${r.status} ${(await r.text()).slice(0, 200)}`); const t = await r.text(); return t ? JSON.parse(t) : null; }
const tl = v => Math.round(v).toLocaleString("tr-TR"), yz = v => (v >= 0 ? "+" : "") + (v*100).toFixed(1) + "%";
let ROW = null, S = null, KUR = 0;
function yeni(){ return { surum:1, bas:K.bas, nakit:K.bas, acik:[], gecmis:[], egri:[{ t:Date.now(), v:K.bas }], log:[], t0:Date.now(), son:{}, kural:K }; }
function logla(m){ const s = new Date().toLocaleTimeString("tr-TR", { timeZone:"Europe/Istanbul", hour:"2-digit", minute:"2-digit" }); console.log(s, m); S.log.unshift({ t:Date.now(), m }); S.log = S.log.slice(0, 200); }
async function yukle(){ const r = await sb(`piyasa_analiz?kaynak=eq.bayPipo&user_id=eq.${UID}&select=id,veri&order=created_at.desc&limit=1`); ROW = r?.[0] || null; S = ROW?.veri?.surum ? ROW.veri : yeni(); }
async function kaydet(){ S.t = Date.now(); S.deger = deger(); if(ROW) await sb(`piyasa_analiz?id=eq.${ROW.id}`, "PATCH", { veri:S }); else { const r = await sb("piyasa_analiz", "POST", { user_id:UID, sembol:"BAYPIPO", kaynak:"bayPipo", veri:S }); ROW = r?.[0]; } }
function deger(){ return S.nakit + S.acik.reduce((t, p) => t + p.kalan*(p.f || p.g)*KUR, 0); }
function sat(p, fiyat, adet, neden){ const al = fiyat*(1 - K.kay), tutar = adet*al*KUR*(1 - K.kom); S.nakit += tutar; p.kalan -= adet; p.gelir = (p.gelir || 0) + tutar; p.satis = (p.satis || []).concat({ t:Date.now(), f:fiyat, adet, neden }); return tutar; }
function kapat(p, neden){ const kz = p.gelir - p.para, net = kz/p.para; S.gecmis.unshift({ b:p.b, t:p.t, ct:Date.now(), g:p.g, para:Math.round(p.para), kz:+kz.toFixed(2), net:+net.toFixed(4), neden, satis:p.satis, plan:p.plan }); S.gecmis = S.gecmis.slice(0, 500); S.acik = S.acik.filter(x => x !== p); S.son[p.b] = Date.now(); logla(`${kz >= 0 ? "✅" : "🔻"} ${p.b} kapandı ${yz(net)} (${kz >= 0 ? "+" : ""}${tl(kz)} ₺) · ${neden}`); }
// pozisyon kontrolu: son kontrolden beri 1 dk mumlari tek tek yurur (bot kapaliyken olanlar da yakalanir); ayni mumda stop ve hedef ikisi de varsa once stop sayilir (temkinli)
async function kontrol(){ for(const p of [...S.acik]){ const M = await J(`${BN}/api/v3/klines?symbol=${p.s}&interval=1m&startTime=${p.lastT + 1}&limit=1000`); await bk(40); if(!Array.isArray(M) || !M.length) continue;
    for(const m of M){ const t = +m[0], h = +m[2], l = +m[3], c = +m[4]; if(t + 6e4 > Date.now()) break; p.lastT = t + 59999; p.f = c;
      if(l <= p.st){ const f = p.st*.995; sat(p, f, p.kalan, ""); kapat(p, p.st >= p.g ? (p.aSat ? "B yarısı merdiven stopu" : "başa baş stop") : "zarar durdur"); break; }
      if(!p.aSat && h >= p.hA){ sat(p, p.hA, p.adetA, "A hedefi"); p.aSat = true; p.st = Math.max(p.st, p.g); logla(`🎯 ${p.b} A yarısı satıldı ${yz(p.hA/p.g - 1)} · B yarısının stopu başa baş`); }
      if(h > p.tepe){ p.tepe = h; const k = Math.floor((p.tepe/p.g - 1)/.07); if(k >= 1){ const yeniSt = p.g*(1 + .07*(k - 1)); if(yeniSt > p.st){ p.st = yeniSt; if(k >= 2) logla(`🪜 ${p.b} merdiven: tepe ${yz(p.tepe/p.g - 1)} → stop ${yz(yeniSt/p.g - 1)}`); } } }
      if(t - p.t > K.sure){ sat(p, c, p.kalan, ""); kapat(p, "72 saat doldu, piyasadan çıktı"); break; } } } }
async function adaylar(){ const T = await J(`${BN}/api/v3/ticker/24hr`); if(!Array.isArray(T)) return []; KUR = +T.find(x => x.symbol === "USDTTRY")?.lastPrice || KUR; const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3))), now = Date.now(), L = [];
  for(const x of T.filter(x => /USDT$/.test(x.symbol) && +x.quoteVolume >= 1e6 && TRY.has(x.symbol.slice(0, -4)) && !STABIL.test(x.symbol.slice(0, -4)))){ const s = x.symbol, b = s.slice(0, -4);
    const Kh = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&limit=30`); await bk(30); if(!Array.isArray(Kh) || Kh.length < 26) continue; const n = Kh.length, c = Kh.map(k => +k[4]), q = Kh.map(k => +k[7]);
    const nor = q.slice(n - 25, n - 1).reduce((a, v) => a + v, 0)/24, hk = q[n - 1]/(nor || 1), m4 = c[n - 1]/c[n - 5] - 1, dip = Math.min(...Kh.slice(n - 24).map(k => +k[3])), tepe = Math.max(...Kh.slice(n - 24).map(k => +k[2])), dipten = c[n - 1]/dip - 1;
    if(hk < 3 || dipten > .12) continue; const M = await J(`${BN}/api/v3/klines?symbol=${s}&interval=15m&limit=20`); await bk(30); const mq = (M || []).map(k => +k[7]), iv15 = mq.length > 5 ? mq[mq.length - 1]/(mq.slice(0, -1).reduce((p, v) => p + v, 0)/(mq.length - 1)) : 0, m15 = M ? +M[M.length - 1][4]/+M[M.length - 1][1] - 1 : 0;
    const erken = (m4 >= .06 || (iv15 >= 4 && m15 > .01)) && m4 <= .4; if(!erken) continue;
    const A = await J(`${BN}/api/v3/aggTrades?symbol=${s}&limit=1000`); await bk(30); const A15 = (A || []).filter(z => now - z.T < 15*6e4), top = A15.reduce((p, z) => p + z.p*z.q, 0), al15 = top ? A15.filter(z => !z.m).reduce((p, z) => p + z.p*z.q, 0)/top : 0;
    if(al15 < .55) continue; const D = await J(`${BN}/api/v3/depth?symbol=${s}&limit=500`); await bk(30); if(!D?.bids) continue; const f = +D.bids[0][0] || c[n - 1];
    const bid = D.bids.map(([p, q]) => ({ p:+p, v:+p*+q })), ask = D.asks.map(([p, q]) => ({ p:+p, v:+p*+q })), z3a = bid.filter(z => z.p >= f*.97).reduce((t, z) => t + z.v, 0), z3s = ask.filter(z => z.p <= f*1.03).reduce((t, z) => t + z.v, 0), den = z3a/(z3s || 1);
    if(den < 1.5) continue; L.push({ b, s, f, hk, m4, dipten, al15, den, qv:+x.quoteVolume, tepe, bid, ask, guc:al15*2 + Math.min(den, 4)*.3 + Math.min(hk, 10)*.05 - dipten*2 }); }
  return L.sort((a, b) => b.guc - a.guc); }
function plan(a){ const f = a.f, alt = a.bid.filter(x => x.p < f*.995 && x.p > f*.92).sort((x, y) => y.v - x.v)[0]; let st = alt ? alt.p*.99 : f*.93; st = Math.min(Math.max(st, f*.93), f*.985);
  const ust = a.ask.filter(x => x.p > f*1.01 && x.p < f*1.12).sort((x, y) => x.p - y.p), ustB = ust.length ? ust.reduce((m, x) => x.v > m.v*1.5 ? x : m, ust[0]) : null;
  const engel = [ustB?.p, a.tepe].filter(x => x && x > f*1.025).sort((x, y) => x - y)[0]; let hA = f*1.07, hN = "+%7"; if(engel && engel < f*1.07 && engel > f*1.025){ hA = engel*.997; hN = "engel önü"; }
  return { st, hA, hN, duvar:alt ? { p:alt.p, v:Math.round(alt.v) } : null }; }
async function tara(){ const L = await adaylar(); console.log(`tarama: ${L.length} aday${L.length ? " (" + L.slice(0, 5).map(a => a.b).join(",") + ")" : ""} · kur ${KUR}`); S.sonTara = { t:Date.now(), n:L.length, L:L.slice(0, 8).map(a => ({ b:a.b, f:a.f*KUR, al:+a.al15.toFixed(2), den:+a.den.toFixed(1), hk:+a.hk.toFixed(1), dip:+a.dipten.toFixed(3) })) };
  for(const a of L){ if(S.acik.some(p => p.b === a.b) || Date.now() - (S.son[a.b] || 0) < K.soguk) continue;
    if(S.acik.length >= K.maks){ const guclu = a.al15 >= .6 && a.den >= 2 && a.dipten <= .08; if(!guclu) continue; const z = S.acik.filter(p => !p.aSat && (p.f || p.g)/p.g - 1 < .03).sort((x, y) => ((x.f || x.g)/x.g) - ((y.f || y.g)/y.g))[0]; if(!z) continue;
      sat(z, (z.f || z.g), z.kalan, ""); kapat(z, `takas: yerine daha güçlü ${a.b}`); }
    const P = plan(a); if((P.hA/a.f - 1)/Math.max(1 - P.st/a.f, .005) < 1.5){ console.log(`${a.b} atlandi: risk/odul zayif`); continue; } const giris = a.f*(1 + K.kay), mes = 1 - P.st/giris, top = deger(), para = Math.min(top/K.maks, top*K.risk/Math.max(mes, .015), S.nakit/(1 + K.kom));   // 3 Ara: Burak 'her pozisyon 2.500 TL' dedi -> kasa/4; stop uzaksa risk kurali kisar
    if(para < K.min) continue; const adet = para/(giris*KUR), maliyet = para*(1 + K.kom); S.nakit -= maliyet;
    const p = { b:a.b, s:a.s, t:Date.now(), lastT:Math.floor(Date.now()/6e4)*6e4 - 1, g:giris, kurG:KUR, adet, kalan:adet, adetA:adet/2, para:maliyet, st:P.st, st0:P.st, hA:P.hA, tepe:giris, f:a.f, aSat:false,
      plan:{ st:P.st*KUR, hA:P.hA*KUR, hN:P.hN, duvar:P.duvar, al:+a.al15.toFixed(2), den:+a.den.toFixed(1), hk:+a.hk.toFixed(1), dip:+a.dipten.toFixed(3), m4:+a.m4.toFixed(3) } };
    S.acik.push(p); logla(`🚂 ${a.b} alındı ${tl(maliyet)} ₺ @ ${(giris*KUR).toPrecision(5)} ₺ · stop ${yz(P.st/giris - 1)} · A ${yz(P.hA/giris - 1)} (${P.hN}) · alıcı %${Math.round(a.al15*100)} · defter ${a.den.toFixed(1)}x · hacim ${a.hk.toFixed(1)}x`); } }
(async () => { if(!SB || !KEY || !UID){ console.log("SB_URL / SB_SERVICE_KEY / BOT_USER_ID eksik"); process.exit(1); } await yukle(); console.log(`Bay Pipo · nakit ${tl(S.nakit)} ₺ · açık ${S.acik.length}`);
  let sonTara = 0, sonKayit = 0;
  while(Date.now() - T0 < SURE){ try{ if(!KUR){ const k = await J(`${BN}/api/v3/ticker/price?symbol=USDTTRY`); KUR = +k?.price || 0; }
      await kontrol(); if(Date.now() - sonTara >= K.tara){ sonTara = Date.now(); await tara(); }
      const v = deger(), e = S.egri[S.egri.length - 1]; if(!e || Date.now() - e.t > 30*6e4) { S.egri.push({ t:Date.now(), v:Math.round(v) }); S.egri = S.egri.slice(-3000); }
      if(Date.now() - sonKayit > 2*6e4){ await kaydet(); sonKayit = Date.now(); } }catch(e){ console.log("HATA", e.message); }
    await bk(Math.max(5000, K.kontrol - (Date.now() - T0) % K.kontrol)); }
  await kontrol().catch(() => {}); await kaydet(); console.log(`bitti · değer ${tl(deger())} ₺ · nakit ${tl(S.nakit)} ₺ · açık ${S.acik.map(p => p.b).join(",") || "yok"}`); })();
