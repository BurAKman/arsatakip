/* TEK BEYIN (v7.47): bu dosya hem Node'da (bot, tools: require) hem tarayicida (index.html: <script src="bot/av-cekirdek.js">, window.AVC) calisir. */
(function(){ "use strict";
/* FIRSAT AVI cekirdegi (v7.41 esikleri, 5 Ara 2026). Hem bulut botu (bot/piyasa-bot.js) hem araclar (tools/av*.cjs) bunu kullanir;
   esik degisecekse SADECE burada (ve uygulamadaki v740Tur'da) degisir. Ag istegi yapmaz: saf hesap.

   🚂 BUYUK FIRSAT
     (a) dip toplama : 30g tepeden >= -%50 · 30g araligin alt ceyregi · alici15 >= %60 · defter±3 >= 1,5 · hacim >= 1,5x · onu >= %6 acik · gunluk hacim >= 3M$
     (b) guclu alim  : alici15 >= %62 · defter±3 >= 1,5 · hacim >= 3x · gun dibinden <= %10 · onu >= %6 acik · gunluk hacim >= 3M$
   💰 KUCUK KAR (duvardan duvara): yakin alici duvari · stop duvarin %2 alti, risk <= %3,5 · ilk agir satici kumesine >= +%4 · kar/risk >= 2 · alici15 >= %55 · defter >= 1,3
   TL tahtasi (v7.46): TL paritesinin gunluk cirosu 💰 icin >= 2M TL, 🚂 icin >= 5M TL; 💰 icin fiyat adimi / fiyat <= %0,4
   Ortak eleme: Midas'ta yok · hacim < 1M$ · gec (gun dibinden > +%20 ya da son saat > +%8) · dusen bicak (son saat < -%3 ve alici < %45)

   Olcum tanimlari (uygulamadaki v658/v659 ile ayni mantik):
     alici15 = son 3 adet 5 dk mumda alici (taker buy) cirosu / toplam ciro        hacim (k) = son 12 adet 5 dk mumun cirosu / onceki 23 saatin saatlik ortalamasi
     defter±3 = fiyatin %3 altina kadar bekleyen alis / %3 ustune kadar bekleyen satis (USDT)
     alici duvari = fiyatin %0,2-%6 altinda, %0,5'lik kovalarin en buyugu; "duvar" sayilmasi icin kova ortalamasinin >= 1,5 kati,
                    gunun ortalama 15 dk cirosundan buyuk ve >= 20 bin $ (ek koruma)
     agir satici  = fiyatin ustunde %1'lik dilimlerden, ilk 10 dilim ortalamasinin >= 2 kati olan ilk dilim (+%1'den sonra); gunun tepesi de engel sayilir (+%2,5'ten uzaksa) */

const MIDAS = new Set("RITUAL,KGEN,BTC,ETH,USDT,BNB,USDC,XRP,SOL,TRX,HYPE,DOGE,LINK,ADA,XLM,BCH,NEAR,LTC,UNI,AVAX,SUI,HBAR,PYUSD,SHIB,TAO,CRO,OKB,QNT,PAXG,PEPE,AAVE,ENA,ONDO,ASTER,PUMP,MNT,JST,VVV,SKY,DOT,ICP,MORPHO,WLD,ZRO,JUP,ARB,POL,KAS,RENDER,ALGO,LIT,ATOM,INJ,PI,XDC,STX,CAKE,FIL,FLR,ETHFI,WLFI,VET,NEXO,PYTH,RAY,APT,TIA,AERO,KITE,FET,FF,BTT,SEI,PENGU,CRV,SUN,SPX,VIRTUAL,GNO,XPL,TRUMP,STRK,PENDLE,LDO,BONK,IMX,BEAM,GRT,SENT,KAIA,COMP,CFX,OP,FLOKI,JASMY,IOTA,AR,ENS,WIF,THETA,VSN,JTO,TWT,S,XCN,EIGEN,AXS,MANA,NEO,MET,SAND,DEXE,ARIA,CHZ,GRASS,SYRUP,FARTCOIN,1INCH,ORCA,SUPER,PLUME,GALA,APE,EGLD,ZK,ZEN,QTUM,LPT,0G,W,CHIP,RED,DYDX,WAL,HOT,2Z,COW,NMR,ORDI,MINA,ZETA,GPS,SNX,KSM,SKR,QUBIC,SUSHI,IO,AMP,CKB,TURBO,MERL,AXL,ASTR,BIO,ENJ,LINEA,KAITO,ACH,EDU,TRB,ROSE,COAI,BOME,TOSHI,BERA,BRETT,SKYAI,RAVE,MOG,G,SOMI,ACX,ANKR,CSPR,CFG,BARD,MOODENG,NOT,PNUT,RON,MEW,MASK,HUMA,PHA,ARK,STEEM,COTI,REZ,ALLO,BEAT,SOLV,MAGIC,ME,USUAL,UMA,MOVE,LAYER,INIT,CATI,NEIRO,SAHARA,VANA,ZORA,CTSI,SXT,MEME,HOME,SIREN,QANX,AUCTION,METIS,EDEN,SKL,GMT,MANTA,CYBER,ARKM,API3,H,DEGEN,AUDIO,NAORIS,CETUS,AEVO,OGN,WCT,BREV,SHELL,BMT,ZKC,DOGS,ARPA,AIXBT,CORE,ANIME,NEWT,PRL,GOAT,KERNEL,BLUR,LUMIA,SPELL,XAI,RAD,ORDER,CAT,KAT,BASED,TNSR,BLEND,SAPIEN,VINE,RARE,FOGO,DYM,ENSO,ATM,HMSTR,ROBO,ACT,BEL,SAGA,WET,BB,ASR,OPN,BAR,PSG,STORJ,TREE,PORTO,LAZIO,JUV,ZEUS,SCR,CITY,ACM,ELIZAOS,PRCL,TROY,IP,BELIEVE,OM,BNX,OMNI,EOS,WSTETH,RAIN,AKE,EURC,PIEVERSE,DRV,TIBBIR,TRAC,ZAMA,PONS,USELESS,NPC,GENIUS,FUN,CASHCAT,SAFE,DIEM,VELO,O,MARSCOIN,SPK,ONE,DOS,TAG,MEGA,NOCK,LSK,BNKR,B3,VELVET,SIGN,CVC,UP,GRVT,FLOCK,CYS,PLAY,ACE,FAI,TUT,SERV,MEY,CLANKER,DRB,CP,BASECAT,QUID,AUKI,AEON".split(","));   // index.html RD_MIDAS_LISTE ile ayni tutulmali
const MIDAS_ESLE = { MANTRA:"OM", BEAMX:"BEAM" };
const midasVar = b => MIDAS.has(b) || MIDAS.has(MIDAS_ESLE[b]);
// sabit paralar, altin, sarilmis coinler ve kullanicinin "park yeri" dedigi buyukler taranmaz
const HARIC = /^(USDC|USDT|FDUSD|TUSD|USDP|DAI|USD1|USDE|XUSD|BFUSD|PYUSD|EUR|EURI|AEUR|PAXG|XAUT|WBTC|WBETH|BTC|ETH|BNB|SOL)$/;

const ESIK = {
  hacimMin:1e6, hacimTren:3e6, ciro15Min:5000,           // gunluk ciro ($) · son 15 dk'da en az bu kadar islem yoksa alici yuzdesi gurultudur
  gecDip:.20, gecSaat:.08, bicakSaat:-.03, bicakAl:.45,
  dip:{ dus30:.50, ceyrek:.25, al:.60, dr:1.5, k:1.5, yol:.06 },
  alim:{ al:.62, dr:1.5, k:3, dip24:.10, yol:.06 },
  kucuk:{ risk:.035, hedef:.06, oran:2, al:.55, al1:.55, dr:1.3, duvarUzak:.03 },   // v7.50 (kullanici 7 Ara: 50 TL'lik karlar degil, buyuk ve sabirli oyun): ilk agir saticiya en az +%6
  stopPay:.02, hedefTren:.10, hedefKucukTavan:.12, riskTaban:.02, riskTavan:.08, duvarKat:1.5, saticiKat:2,
  // EK KORUMALAR (v7.41 listesinde yok; 5 Ara Cmt ogle olcumu: bunlarsiz 125 coinin 124'unde "duvar" cikiyor, olu piyasada 8 tane 💰 yaniyordu):
  duvarCiro:1, duvarMin:2e4,   // duvar = en az gunun ortalama 15 dakikalik cirosu kadar VE en az 20 bin $ (5-10 bin $'lik kova duvar degildir, dakikalar icinde yenir)
  kucukK:1,                    // 💰 icin son 1 saatin cirosu gunluk ortalamanin en az 1 kati (v7.49, kullanici 6 Ara: WIF hacim 0,1x iken GİR yandi; olu tahtada alici yuzdesi gurultu)
  // v7.46 TL TAHTASI (kullanici, 5 Ara: JASMY/TL gunluk 22 bin TL, fiyat adimi %0,78 -> kucuk kar yurumez). Midas tahtasinin vekili: Binance TL paritesinin gunluk TL cirosu ve fiyat adimi
  trKucuk:2e6, trTren:5e6, adimKucuk:.004,
  // v7.47 DUVAR KALICILIGI: duvar onceki bir taramada da (en az 10 dk once) ayni bolgede (alici ±%0,5, satici ±%1) gorulmus olmali; yeni beliren duvar spoof olabilir. 💰 icin sart, 🚂 icin bilgi.
  kalDk:10, kalTolA:.005, kalTolS:.01, kalSakla:50,
  // v7.49 MIDAS TL DEFTERI (kullanici 6 Ara: "birebir sen nasil bakiyorsan uygulama oyle baksin"): Binance <COIN>TRY defterinde fiyatin %3 altina kadar alis / %3 ustune kadar satis >= 1,0 (TL tarafinda satici baskin olmasin). WIF 6 Ara 22:13: USDT defteri iyi, TL defteri 0,7 -> GIR yanmamaliydi.
  tlDr:1
};

/* 24s ticker listesinden on eleme: TL paritesi olan + Midas'ta olan + hacim >= 1M$ + (kabaca) gec kalinmamis + TL tahtasi gunluk >= 2M TL */
function onEleme(T, ek = {}){
  const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3))), midasYok = new Set(ek.midasYok || []), TRQ = {};
  for(const x of T) if(/TRY$/.test(x.symbol)) TRQ[x.symbol.slice(0, -3)] = { q:+x.quoteVolume || 0, f:+x.lastPrice || 0 };   // TL paritesinin gunluk TL cirosu ve TL fiyati
  return T.filter(x => { if(!/USDT$/.test(x.symbol)) return false; const b = x.symbol.slice(0, -4), f = +x.lastPrice, l = +x.lowPrice;
    return TRY.has(b) && !HARIC.test(b) && midasVar(b) && !midasYok.has(b) && +x.quoteVolume >= ESIK.hacimMin && f > 0 && l > 0 && f/l - 1 <= ESIK.gecDip && (TRQ[b]?.q || 0) >= ESIK.trKucuk; })
    .map(x => { const b = x.symbol.slice(0, -4); return { b, s:x.symbol, f:+x.lastPrice, l24:+x.lowPrice, h24:+x.highPrice, qv:+x.quoteVolume, ch:+x.priceChangePercent, qTL:TRQ[b].q, ftl:TRQ[b].f }; });
}

/* 5 dk mumlar (en az 12 adet, sonuncusu acik mum) + ticker -> akis olculeri */
function akis(M5, t){
  if(!Array.isArray(M5) || M5.length < 12) return null; const M = M5.slice(-12), q = k => +k[7], tb = k => +k[10];
  const s1 = M.reduce((a, k) => a + q(k), 0), M3 = M.slice(-3), s15 = M3.reduce((a, k) => a + q(k), 0), a15 = M3.reduce((a, k) => a + tb(k), 0);
  const f = +M[M.length - 1][4], f1 = +M[0][1], nor = Math.max(t.qv - s1, 0)/23;
  return { f, s1, s15, al:s15 > 0 ? a15/s15 : null, al1:s1 > 0 ? M.reduce((a, k) => a + tb(k), 0)/s1 : null, d1:f1 > 0 ? f/f1 - 1 : null, k:nor > 0 ? s1/nor : null,
    dip24:t.l24 > 0 ? f/Math.min(t.l24, f) - 1 : null, h24:Math.max(t.h24 || 0, f), qv:t.qv };
}
const gecMi = m => (m.dip24 != null && m.dip24 > ESIK.gecDip) || (m.d1 != null && m.d1 > ESIK.gecSaat);
const bicakMi = m => m.d1 != null && m.d1 < ESIK.bicakSaat && (m.al ?? .5) < ESIK.bicakAl;
/* v7.49: TL paritesi defterinden ±%3 alis/satis dengesi (Midas tahtasinin vekili). D = <COIN>TRY depth cevabi */
function tlDenge(D){ if(!D?.bids?.length || !D?.asks?.length) return null; const f = (+D.bids[0][0] + +D.asks[0][0])/2; if(!(f > 0)) return null;
  const a = D.bids.reduce((t, [p, q]) => +p >= f*.97 ? t + +p*+q : t, 0), s = D.asks.reduce((t, [p, q]) => +p <= f*1.03 ? t + +p*+q : t, 0); return s > 0 ? a/s : (a > 0 ? 9 : null); }
/* derinlik istemeye deger mi? (akis sartlarinin en gevsegi: kucuk kar = alici >= %55 ve hacim >= 0,5 kat) */
const akisAday = m => !!m && m.al != null && m.al >= ESIK.kucuk.al && m.k != null && m.k >= ESIK.kucukK && m.s15 >= ESIK.ciro15Min && !gecMi(m) && !bicakMi(m);

/* gunluk mumlar (son 30) -> 30g tepe/dip */
function gunluk(G, f){
  if(!Array.isArray(G) || G.length < 8) return { h30:null, l30:null, dus30:null, altC:false, gun:Array.isArray(G) ? G.length : 0 };
  const L = G.slice(-30), h30 = Math.max(f, ...L.map(k => +k[2])), l30 = Math.min(f, ...L.map(k => +k[3]));
  return { h30, l30, dus30:1 - f/h30, altC:f <= l30 + (h30 - l30)*ESIK.dip.ceyrek, gun:L.length };
}

/* 30g tepe/dip hazirsa (uygulama: v659Veri) */
function gunlukHL(h30, l30, f){ if(!(h30 > 0) || !(l30 > 0)) return { h30:null, l30:null, dus30:null, altC:false }; h30 = Math.max(h30, f); l30 = Math.min(l30, f); return { h30, l30, dus30:1 - f/h30, altC:f <= l30 + (h30 - l30)*ESIK.dip.ceyrek }; }

/* emir defteri -> denge, alici duvari, ilk agir satici */
function defter(D, f, h24, qv){
  if(!D?.bids?.length || !D?.asks?.length) return null;
  const bids = D.bids.map(([p, q]) => [+p, +p*+q]), asks = D.asks.map(([p, q]) => [+p, +p*+q]);
  const enAlt = bids[bids.length - 1][0], enUst = asks[asks.length - 1][0], kapA = 1 - enAlt/f, kapS = enUst/f - 1;   // defterin kapsadigi aralik
  const top = (L, ok) => L.reduce((a, [p, v]) => ok(p) ? a + v : a, 0);
  const dA = top(bids, p => p >= f*.97), dS = top(asks, p => p <= f*1.03);
  // alici kovalari: %0,5'lik, fiyatin %0,2 - %6 altinda
  const kova = []; for(let i = 0; i < 12; i++) kova.push({ v:0, pv:0 });
  for(const [p, v] of bids){ const u = 1 - p/f; if(u < .002 || u >= .06) continue; const k = kova[Math.min(11, Math.floor(u/.005))]; k.v += v; k.pv += p*v; }
  const kOrt = kova.reduce((a, k) => a + k.v, 0)/12 || 0, duvarlar = kova.map((k, i) => k.v > 0 ? { p:k.pv/k.v, v:k.v, uz:1 - (k.pv/k.v)/f, kat:kOrt > 0 ? k.v/kOrt : 0 } : null).filter(Boolean).filter(k => k.kat >= ESIK.duvarKat && k.v >= Math.max(ESIK.duvarMin, (qv || 0)/96*ESIK.duvarCiro));
  const enKova = Math.max(0, ...kova.slice(0, 6).map(k => k.v));
  const yakin = duvarlar.filter(k => k.uz <= ESIK.kucuk.duvarUzak).sort((a, b) => b.v - a.v)[0] || null, buyuk = [...duvarlar].sort((a, b) => b.v - a.v)[0] || null;
  // satici dilimleri: %1'lik, +%15'e kadar
  const dil = Array(15).fill(0); for(const [p, v] of asks){ const u = p/f - 1; if(u < 0 || u >= .15) continue; dil[Math.floor(u/.01)] += v; }
  const sOrt = dil.slice(0, 10).reduce((a, c) => a + c, 0)/10 || 0; let satici = null;
  for(let i = 1; i < 15; i++) if(sOrt > 0 && dil[i] >= sOrt*ESIK.saticiKat && (i + 1)/100 <= kapS + 1e-9){ satici = { pct:i/100, v:dil[i], kat:dil[i]/sOrt }; break; }
  const tepe = h24 > f*1.025 ? h24/f - 1 : null;
  const engel = [satici && { pct:satici.pct, ad:"ağır satıcı" }, tepe != null && { pct:tepe, ad:"günün tepesi" }].filter(Boolean).sort((a, b) => a.pct - b.pct)[0] || null;
  return { dA, dS, dr:dS > 0 ? dA/dS : null, kapA, kapS, yakin, buyuk, enKova, satici, tepe, engel };
}
/* defter hesap icin yeterince derin mi? (degilse daha buyuk limitle yeniden istenir) */
const defterYeterli = d => !!d && d.kapA >= .06 && d.kapS >= .10;

/* DUVAR GECMISI. Kayit satiri: [t, yakinDuvarFiyat, buyukDuvarFiyat, agirSaticiFiyat] (olmayan 0). Cagiran (bot: durum.bulut.av.duvar, uygulama: localStorage) coin basina dizi tutar. */
function duvarKaydi(d, f, simdi){ return [simdi, d?.yakin ? +d.yakin.p.toPrecision(6) : 0, d?.buyuk ? +d.buyuk.p.toPrecision(6) : 0, d?.satici ? +(f*(1 + d.satici.pct + .005)).toPrecision(6) : 0]; }
/* G = bu coinin ONCEKI kayitlari (simdiki tarama haric). Donus: { yakin, buyuk, satici } her biri null (duvar yok) ya da { ok, n (bu dahil kac taramada goruldu), dk (ilk gorulmesinden beri) } */
function kalicilik(G, d, f, simdi){ const E = ESIK, L = (G || []).filter(r => simdi - r[0] <= E.kalSakla*6e4 && simdi - r[0] > 0), su = duvarKaydi(d, f, simdi);
  const bak = (i, tol) => { if(!(su[i] > 0)) return null; const M = L.filter(r => r[i] > 0 && Math.abs(r[i]/su[i] - 1) <= tol), dk = M.length ? Math.round((simdi - Math.min(...M.map(r => r[0])))/6e4) : 0; return { ok:M.length >= 1 && dk >= E.kalDk, n:M.length + 1, dk }; };
  return { yakin:bak(1, E.kalTolA), buyuk:bak(2, E.kalTolA), satici:bak(3, E.kalTolS) }; }
/* Saat satiri (bilgi, eleme degil): TR saati. 400 gunluk tren testi + 365 gunluk av testi: 03-09 en iyi, 15-19:30 en kotu */
function saatSatir(simdi){ const d = new Date((simdi || Date.now()) + 3*36e5), h = d.getUTCHours() + d.getUTCMinutes()/60, hs = d.getUTCDay() === 0 || d.getUTCDay() === 6, ss = String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0");
  const iyi = h >= 3 && h < 9, riskli = h >= 15 && h < 19.5; return { ad:"Saat", ok:!riskli, bilgi:true, deger:ss + (iyi ? " · iyi saatler (03–09)" : riskli ? " · riskli saatler (15:00–19:30): az parayla" : " · nötr") + (hs ? " · hafta sonu: hacim düşük" : "") }; }

/* POTANSIYEL KATMANI (v7.48; kullanicinin yontemi: alici artisi tek basina degil, alicinin NEREDE kumelendigi + coinin potansiyeli).
   BILGI satirlari ve 0-5 mini puan; simdilik hicbir sinyali elemez. Alanlar avSinyal kaydina yazilir ki hangi katmanin kazandirdigi sonra olculsun. Esikler on tanimdir, olculmedi.
   Girdi: W = haftalik mumlar (<=53, sonuncusu acik hafta), G = gunluk mumlar (<=31, sonuncusu acik gun) ya da gq = gunluk cirolar dizisi, f, qv (son 24s ciro), dus30, kore = { upbit:[...], bithumb:[...] } (KRW pazarlari), b
   Puan (her biri 1): derin dusus (1y tepeden >= -%60) · 52 haftalik araligin alt ceyregi · haftalikta dipte yatay toplama · ilgi geri geliyor (24s ciro >= 30g ortalamanin 1,5 kati) · Kore KRW pazarinda var */
const POT = { dus1y:.60, konum:.25, yatayKonum:.35, yatayDaralma:.7, yatayAl:.50, ilgi:1.5 };
function potansiyel(x){ const f = x.f, W = Array.isArray(x.W) ? x.W.slice(-53) : [], r4 = v => v == null || !Number.isFinite(v) ? null : +v.toFixed(4); let dus1y = null, konum52 = null, yatay = null, daralma = null, alH = null, hafta = W.length;
  if(W.length >= 8){ const h = Math.max(f, ...W.map(k => +k[2])), l = Math.min(f, ...W.map(k => +k[3])); dus1y = 1 - f/h; konum52 = h > l ? (f - l)/(h - l) : null;
    const ar = L => { const hh = Math.max(...L.map(k => +k[2])), ll = Math.min(...L.map(k => +k[3])); return ll > 0 ? hh/ll - 1 : null; }, son = W.slice(-3), once = W.slice(-7, -3), q = son.reduce((a, k) => a + +k[7], 0);
    const aS = ar(son), aO = once.length >= 3 ? ar(once) : null; daralma = aS != null && aO > 0 ? aS/aO : null; alH = q > 0 ? son.reduce((a, k) => a + +k[10], 0)/q : null;
    yatay = konum52 != null && daralma != null && alH != null ? (konum52 <= POT.yatayKonum && daralma <= POT.yatayDaralma && alH >= POT.yatayAl) : null; }
  const gq = Array.isArray(x.gq) ? x.gq : Array.isArray(x.G) ? x.G.slice(0, -1).map(k => +k[7]) : [], g30 = gq.slice(-30), ort = g30.length >= 7 ? g30.reduce((a, c) => a + c, 0)/g30.length : 0, ilgi = ort > 0 && x.qv > 0 ? x.qv/ort : null;
  const up = x.kore?.upbit ? x.kore.upbit.includes(x.b) : null, bh = x.kore?.bithumb ? x.kore.bithumb.includes(x.b) : null, kore = up == null && bh == null ? null : !!(up || bh);
  const P = [dus1y != null && dus1y >= POT.dus1y, konum52 != null && konum52 <= POT.konum, yatay === true, ilgi != null && ilgi >= POT.ilgi, kore === true], puan = P.filter(Boolean).length;
  return { puan, hafta, dus30:r4(x.dus30), dus1y:r4(dus1y), konum52:r4(konum52), yatay, daralma:r4(daralma), alH:r4(alH), ilgi:r4(ilgi), upbit:up, bithumb:bh, P }; }
function potSatir(p){ if(!p) return []; const B = (ad, ok, deger) => ({ ad, ok:ok == null ? null : !!ok, deger, bilgi:true, pot:true }), v = (x, n = 1) => x.toFixed(n).replace(".", ",");
  return [B("Potansiyel", p.puan >= 3, p.puan + "/5"),
    B("Tepeden düşüş", p.P[0], `30 gün ${p.dus30 != null ? "−" + yz(p.dus30) : "—"} · 1 yıl ${p.dus1y != null ? "−" + yz(p.dus1y) : "—"}${p.hafta && p.hafta < 40 ? " (" + p.hafta + " haftalık coin)" : ""}`),
    B("52 haftalık aralıkta yeri", p.P[1], p.konum52 != null ? "dipten " + yz(p.konum52) + " yukarıda" : "—"),
    B("Haftalıkta dipte yatay toplama", p.P[2], p.daralma != null ? `son 3 hafta aralığı öncekinin ${v(p.daralma)} katı · alıcı ${yz(p.alH)}` : "—"),
    B("İlgi geri geliyor (hacim / 30 gün ort.)", p.P[3], p.ilgi != null ? v(p.ilgi) + " kat" : "—"),
    B("Kore (Upbit/Bithumb KRW)", p.P[4], p.upbit == null && p.bithumb == null ? "bilinmiyor" : [p.upbit && "Upbit", p.bithumb && "Bithumb"].filter(Boolean).join(" + ") || "yok")]; }

const yz = (v, n = 0) => v == null ? "—" : "%" + (v*100).toFixed(n).replace(".", ",");
const K = (ad, ok, deger) => ({ ad, ok:ok == null ? null : !!ok, deger });

/* exchangeInfo cevabindan TL paritelerinin fiyat adimi: { COIN: tickSize } */
function adimlar(info){ const R = {}; for(const s of info?.symbols || []){ if(!/TRY$/.test(s.symbol)) continue; const t = +(s.filters || []).find(f => f.filterType === "PRICE_FILTER")?.tickSize; if(t > 0) R[s.symbol.slice(0, -3)] = t; } return R; }

/* karar: m = akis(), g = gunluk(), d = defter() (d yoksa defter sartlari null = bilinmiyor; gecmis testinde boyle)
   tr = { qTL: TL paritesinin gunluk TL cirosu, adim: fiyat adimi / TL fiyat } (tr yoksa null = bilinmiyor; canlida verilmezse sinyal cikmaz)
   kal = kalicilik() sonucu (yoksa null = bilinmiyor; canlida verilmezse 💰 cikmaz). bilgi:true satirlar karari etkilemez. */
function karar(m, g, d, tr, kal, simdi, pot){
  const E = ESIK, al = m.al, k = m.k, dr = d ? d.dr : null, engelPct = d ? (d.engel ? d.engel.pct : null) : undefined;
  const elendi = m.qv < E.hacimMin ? "hacim < 1M$" : m.s15 < E.ciro15Min ? "son 15 dk işlem çok az" : gecMi(m) ? "geç kalınmış" : bicakMi(m) ? "düşen bıçak" : null;
  const yolOk = d ? (d.kapS >= E.dip.yol ? (engelPct == null || engelPct >= E.dip.yol) : false) : null;   // defter %6'yi kapsamiyorsa "acik" denemez
  const yolD = d ? (engelPct != null ? "ilk engel +" + yz(engelPct, 1).slice(1) + " (" + d.engel.ad + ")" : d.kapS >= E.dip.yol ? "açık" : "defter kısa") : "—";
  const drD = dr != null ? dr.toFixed(1).replace(".", ",") + ":1" : "—", kD = k != null ? k.toFixed(1).replace(".", ",") + " kat" : "—", qD = (m.qv/1e6).toFixed(1).replace(".", ",") + "M $";
  const mTL = v => v == null ? "—" : v >= 1e6 ? (v/1e6).toFixed(1).replace(".", ",") + "M ₺/gün" : Math.round(v/1e3) + " bin ₺/gün";
  const trT = K("Midas/TR tahtası canlı (≥5M ₺/gün)", tr ? tr.qTL >= E.trTren : null, mTL(tr?.qTL)), trK = K("Midas/TR tahtası canlı (≥2M ₺/gün)", tr ? tr.qTL >= E.trKucuk : null, mTL(tr?.qTL)),
    adK = K("Fiyat adımı ≤%0,4", tr ? tr.adim != null && tr.adim <= E.adimKucuk : null, tr?.adim != null ? yz(tr.adim, 2) : "—"),
    tlK = K("Midas/TL defteri ±%3 alış ≥ satış (v7.49)", tr ? (tr.drTL == null ? null : tr.drTL >= E.tlDr) : null, tr?.drTL != null ? tr.drTL.toFixed(1).replace(".", ",") + ":1" : "—");
  const kalD = x => x == null ? "duvar yok" : x.ok ? `kalıcı: ${x.n} taramadır, ${x.dk} dk` : x.n > 1 ? `henüz ${x.dk} dk (spoof olabilir)` : "duvar yeni (spoof olabilir)", B = (ad, ok, deger) => ({ ad, ok:ok == null ? null : !!ok, deger, bilgi:true });
  const kalK = K("Alıcı duvarı kalıcı (≥2 tarama, ≥10 dk)", kal ? !!kal.yakin?.ok : null, kal ? kalD(kal.yakin) : "—"), kalT = B("Alıcı duvarı kalıcı", kal ? !!kal.buyuk?.ok : null, kal ? kalD(kal.buyuk) : "—"),
    kalS = kal && d?.satici ? [B("Hedefteki satıcı kümesi kalıcı", !!kal.satici?.ok, kalD(kal.satici))] : [], saat = saatSatir(simdi), potL = potSatir(pot);
  const dipL = [K("30 günlük tepeden en az −%50", g.dus30 != null ? g.dus30 >= E.dip.dus30 : false, g.dus30 != null ? "−" + yz(g.dus30) : "—"), K("30 günlük aralığın alt çeyreği", g.altC, g.l30 ? "dibin +" + yz(m.f/g.l30 - 1) + " üstü" : "—"),
    K("Alıcı 15 dk ≥%60", al != null && al >= E.dip.al, yz(al)), K("Defter ±%3 ≥1,5", d ? dr != null && dr >= E.dip.dr : null, drD), K("Hacim canlı ≥1,5 kat", k != null && k >= E.dip.k, kD), K("Önü ≥%6 açık", yolOk, yolD), K("Günlük hacim ≥3M $", m.qv >= E.hacimTren, qD), trT, tlK, kalT, saat, ...potL];
  const alimL = [K("Alıcı 15 dk ≥%62", al != null && al >= E.alim.al, yz(al)), K("Defter ±%3 ≥1,5", d ? dr != null && dr >= E.alim.dr : null, drD), K("Hacim patlaması ≥3 kat", k != null && k >= E.alim.k, kD),
    K("Erken: gün dibinden ≤%10", m.dip24 != null && m.dip24 <= E.alim.dip24, m.dip24 != null ? "+" + yz(m.dip24, 1) : "—"), K("Önü ≥%6 açık", yolOk, yolD), K("Günlük hacim ≥3M $", m.qv >= E.hacimTren, qD), trT, tlK, kalT, saat, ...potL];
  // planlar
  const f = m.f; let pK = null, pT = null;
  if(d){
    if(d.yakin){ const stop = d.yakin.p*(1 - E.stopPay), hedef = d.engel ? Math.min(f*(1 + d.engel.pct)*.997, f*(1 + E.hedefKucukTavan)) : f*(1 + E.hedefKucukTavan), risk = 1 - stop/f, hp = hedef/f - 1; pK = { giris:f, stop, hedef, risk, hp, oran:hp/Math.max(risk, .001), duvar:d.yakin.p, duvarV:d.yakin.v }; }
    { const w = d.buyuk; let stop = w ? w.p*(1 - E.stopPay) : f*.94; stop = Math.min(Math.max(stop, f*(1 - E.riskTavan)), f*(1 - E.riskTaban));
      const hedef = d.engel && d.engel.pct >= E.dip.yol ? Math.min(f*(1 + d.engel.pct)*.997, f*(1 + E.hedefTren)) : f*(1 + E.hedefTren), risk = 1 - stop/f, hp = hedef/f - 1; pT = { giris:f, stop, hedef, risk, hp, oran:hp/Math.max(risk, .001), duvar:w ? w.p : null, duvarV:w ? w.v : null }; }
  }
  const kL = [K("Yakın büyük alıcı duvarı (≤%3 altta)", d ? !!d.yakin : null, d?.yakin ? yz(d.yakin.uz, 1) + " altta, " + Math.round(d.yakin.v/1e3) + " bin $" : d ? "yok (en büyük kova " + Math.round((d.enKova || 0)/1e3) + " bin $)" : "—"), K("Stop dar: risk ≤%3,5", pK ? pK.risk <= E.kucuk.risk : d ? false : null, pK ? "−" + yz(pK.risk, 1) : "—"),
    K("İlk ağır satıcıya ≥+%6 (v7.50)", pK ? pK.hp >= E.kucuk.hedef : d ? false : null, pK ? "+" + yz(pK.hp, 1) : "—"), K("Kâr/risk ≥2", pK ? pK.oran >= E.kucuk.oran : d ? false : null, pK ? pK.oran.toFixed(1).replace(".", ",") : "—"),
    K("Alıcı 15 dk ≥%55", al != null && al >= E.kucuk.al, yz(al)), K("Alıcı 1 saat ≥%55 (v7.49)", m.al1 != null && m.al1 >= E.kucuk.al1, yz(m.al1)), K("Defter ±%3 ≥1,3", d ? dr != null && dr >= E.kucuk.dr : null, drD), K("Tahta canlı: hacim ≥1 kat (v7.49)", k != null && k >= E.kucukK, kD), trK, adK, tlK, kalK, ...kalS, saat, ...potL];
  const tam = L => L.every(x => x.bilgi || x.ok === true), eksik = L => L.filter(x => !x.bilgi && x.ok === false).length;
  let tur = null, alt = null, kontrol = null, plan = null;
  if(!elendi){
    if(tam(dipL)){ tur = "tren"; alt = "dip toplama"; kontrol = dipL; plan = pT; }
    else if(tam(alimL)){ tur = "tren"; alt = "güçlü alım"; kontrol = alimL; plan = pT; }
    else if(tam(kL)){ tur = "kucuk"; alt = "duvardan duvara"; kontrol = kL; plan = pK; }
  }
  return { tur, alt, kontrol, plan, pot:pot || null, elendi, dipL, alimL, kL, eksik:{ dip:eksik(dipL), alim:eksik(alimL), kucuk:eksik(kL) } };
}

/* ileriye donuk sonuc: 5 dk mumlar (sinyalden SONRAKI ilk tam mumdan baslar), giris/stop/hedef, kac saat.
   Ayni mumda ikisi de gorulduyse STOP sayilir (temkinli). kap = sure sonundaki kapanisin girise gore getirisi. */
function sonuc(M5, e, saat){
  const bas = Math.ceil(e.t/3e5)*3e5, bit = e.t + saat*36e5, L = (M5 || []).filter(k => +k[0] >= bas && +k[0] < bit); if(!L.length) return null;
  let ilk = "yok", dk = null, mfe = 0, mae = 0, kap = null;
  for(const k of L){ const h = +k[2], l = +k[3];
    if(ilk === "yok"){ if(l <= e.st){ ilk = "stop"; dk = Math.round((+k[0] + 3e5 - e.t)/6e4); } else if(h >= e.hd){ ilk = "hedef"; dk = Math.round((+k[0] + 3e5 - e.t)/6e4); } }
    mfe = Math.max(mfe, h/e.f - 1); mae = Math.min(mae, l/e.f - 1); kap = +k[4]/e.f - 1; }
  const r4 = v => +(+v).toFixed(4), getiri = ilk === "hedef" ? e.hd/e.f - 1 : ilk === "stop" ? e.st/e.f - 1 : kap;
  return { saat, ilk, dk, mfe:r4(mfe), mae:r4(mae), kap:r4(kap), getiri:r4(getiri), mum:L.length };
}

const tlYaz = v => v >= 100 ? v.toFixed(1) : v >= 1 ? v.toFixed(3) : v.toPrecision(4);
const EMOJI = { tren:"🚂", kucuk:"💰" };

const AVC = { MIDAS, midasVar, HARIC, ESIK, adimlar, onEleme, akis, gecMi, bicakMi, akisAday, gunluk, gunlukHL, defter, defterYeterli, tlDenge, duvarKaydi, kalicilik, saatSatir, potansiyel, potSatir, POT, karar, sonuc, yz, tlYaz, EMOJI };
if(typeof module !== "undefined" && module.exports) module.exports = AVC; else (typeof window !== "undefined" ? window : globalThis).AVC = AVC;
})();
