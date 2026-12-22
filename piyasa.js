/* =====================================================================================
   PIYASA · tek sayfa (13 Ara 2026). Eski "Piyasalar" ekranlarinin yerine gecer (telefon + PC).
   - Ustte seans seridi: ASYA 03-11 · AVRUPA 11-17 · ABD 17-24 · GECE 00-03 (TR saati) acik/yakinda/kapali.
   - Solda coin listesi: pozisyonlarim + takip + arama (Midas listesi). Fiyatlar tek istekle (Binance 24s ozet, 60 sn).
   - Bir coine tiklayinca SADECE o coin icin canli veri: Binance (yoksa Gate) WebSocket islem akisi + emir defteri,
     1 saatlik grafik, 14 gunluk seans karnesi + saat saat hacim, giris (maliyet) ve cikis bolgeleri, pozisyon paneli.
   - REHBER (22 Ara 2026): ustte tek emir satiri (AL / BEKLE / TUT / stop / hedef), kasa, butun tahtalari tarama, aday kartlari, haber kontrolu.
     Secili coinin giris/hedef/stopu da AYNI cekirdekten gelir (hikaye-cekirdek.js); ekranda iki farkli plan olmaz.
   - Islem defteri: "Sattim" deyince net kar ve ilk planin ne yapacagi yazilir. Kayitlar kisiye ozel esitlenir (PC <-> telefon). Midas'a baglanmaz, emir vermez.
   ===================================================================================== */
(function(){
if(window.__trPiyasa) return; window.__trPiyasa = 1;
const BN = "https://api.binance.com/api/v3", GT = "https://api.gateio.ws/api/v4";
const MIDAS = ("RITUAL,KGEN,BTC,ETH,BNB,XRP,SOL,TRX,HYPE,DOGE,LINK,ADA,XLM,BCH,NEAR,LTC,UNI,AVAX,SUI,HBAR,SHIB,TAO,CRO,OKB,QNT,PAXG,PEPE,AAVE,ENA,ONDO,ASTER,PUMP,MNT,JST,VVV,SKY,DOT,ICP,MORPHO,WLD,ZRO,JUP,ARB,POL,KAS,RENDER,ALGO,LIT,ATOM,INJ,PI,XDC,STX,CAKE,FIL,FLR,ETHFI,WLFI,VET,NEXO,PYTH,RAY,APT,TIA,AERO,KITE,FET,FF,BTT,SEI,PENGU,CRV,SUN,SPX,VIRTUAL,GNO,XPL,TRUMP,STRK,PENDLE,LDO,BONK,IMX,BEAM,GRT,SENT,KAIA,COMP,CFX,OP,FLOKI,JASMY,IOTA,AR,ENS,WIF,THETA,VSN,JTO,TWT,S,XCN,EIGEN,AXS,MANA,NEO,MET,SAND,DEXE,ARIA,CHZ,GRASS,SYRUP,FARTCOIN,1INCH,ORCA,SUPER,PLUME,GALA,APE,EGLD,ZK,ZEN,QTUM,LPT,0G,W,CHIP,RED,DYDX,WAL,HOT,2Z,COW,NMR,ORDI,MINA,ZETA,GPS,SNX,KSM,SKR,QUBIC,SUSHI,IO,AMP,CKB,TURBO,MERL,AXL,ASTR,BIO,ENJ,LINEA,KAITO,ACH,EDU,TRB,ROSE,COAI,BOME,TOSHI,BERA,BRETT,SKYAI,RAVE,MOG,G,SOMI,ACX,ANKR,CSPR,CFG,BARD,MOODENG,NOT,PNUT,RON,MEW,MASK,HUMA,PHA,ARK,STEEM,COTI,REZ,ALLO,BEAT,SOLV,MAGIC,ME,USUAL,UMA,MOVE,LAYER,INIT,CATI,NEIRO,SAHARA,VANA,ZORA,CTSI,SXT,MEME,HOME,SIREN,QANX,AUCTION,METIS,EDEN,SKL,GMT,MANTA,CYBER,ARKM,API3,H,DEGEN,AUDIO,NAORIS,CETUS,AEVO,OGN,WCT,BREV,SHELL,BMT,ZKC,DOGS,ARPA,AIXBT,CORE,ANIME,NEWT,PRL,GOAT,KERNEL,BLUR,LUMIA,SPELL,XAI,RAD,ORDER,CAT,KAT,BASED,TNSR,BLEND,SAPIEN,VINE,RARE,FOGO,DYM,ENSO,ATM,HMSTR,ROBO,ACT,BEL,SAGA,WET,BB,ASR,OPN,BAR,PSG,STORJ,TREE,PORTO,LAZIO,JUV,ZEUS,SCR,CITY,ACM,ELIZAOS,PRCL,TROY,IP,BELIEVE,OM,BNX,OMNI,EOS,RAIN,AKE,PIEVERSE,DRV,TIBBIR,TRAC,ZAMA,PONS,USELESS,NPC,GENIUS,FUN,CASHCAT,SAFE,DIEM,VELO,O,MARSCOIN,SPK,ONE,DOS,TAG,MEGA,NOCK,LSK,BNKR,B3,VELVET,SIGN,CVC,UP,GRVT,FLOCK,CYS,PLAY,ACE,FAI,TUT,SERV,MEY,CLANKER,DRB,CP,BASECAT,QUID,AUKI,AEON,EVAA").split(",");
const SEANS = [ { k:"ASYA", ad:"Asya", b:3, e:11, not:"Kore · Japonya · Çin" }, { k:"AVRUPA", ad:"Avrupa", b:11, e:17, not:"Londra · Frankfurt" },
  { k:"ABD", ad:"ABD", b:17, e:24, not:"New York (hisse 17:30–24:00)" }, { k:"GECE", ad:"Gece", b:0, e:3, not:"en sakin saatler" } ];
const LS = { oku(k, v){ try{ const x = localStorage.getItem(k); return x == null ? v : JSON.parse(x); }catch(e){ return v; } }, yaz(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };
const T = window.TRP = { sec:LS.oku("trSec", "RITUAL"), fav:LS.oku("trFav", ["RITUAL", "ENA", "EDEN", "STRK", "RAIN", "BTC"]), poz:LS.oku("trPoz", {}),
  tik:{}, kur:null, tikT:0, gate:new Set(), d:null, ws:null, saat:null, ara:"" };
const e = s => (s ?? "").toString().replace(/[<>&"]/g, c => ({ "<":"&lt;", ">":"&gt;", "&":"&amp;", '"':"&quot;" }[c]));
const J = async (u, t = 9000) => { const c = new AbortController(), z = setTimeout(() => c.abort(), t); try{ const r = await fetch(u, { signal:c.signal }); if(!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(z); } };
const trS = (d = new Date()) => (d.getUTCHours() + 3) % 24 + d.getUTCMinutes()/60;
const fTL = v => { if(v == null || !isFinite(v)) return "—"; const a = Math.abs(v); return v.toLocaleString("tr-TR", { minimumFractionDigits:a < 1 ? 4 : a < 10 ? 3 : 2, maximumFractionDigits:a < 0.01 ? 7 : a < 1 ? 5 : a < 10 ? 3 : 2 }) + " ₺"; };
const fP = v => v == null || !isFinite(v) ? "—" : (v >= 0 ? "+" : "−") + "%" + Math.abs(v).toFixed(1).replace(".", ",");
const fM = v => v == null || !isFinite(v) ? "—" : v >= 1e6 ? (v/1e6).toFixed(1).replace(".", ",") + " M" : v >= 1e3 ? Math.round(v/1e3) + " B" : Math.round(v) + "";
const renk = v => v > 0 ? "trY" : v < 0 ? "trK" : "";

/* ---------- seans durumu ---------- */
function seansDurum(){ const h = trS(); return SEANS.map(s => { const ic = h >= s.b && h < s.e, kal = ic ? s.e - h : null, ac = !ic ? ((s.b - h + 24) % 24) : null;
  const d = ic ? (kal <= 0.5 ? "kapaniyor" : "acik") : (ac <= 1 ? "yakinda" : "kapali");
  const ys = d === "acik" ? `açık · ${Math.floor(kal)} sa ${Math.round((kal % 1)*60)} dk kaldı` : d === "kapaniyor" ? `kapanıyor · ${Math.round(kal*60)} dk` : d === "yakinda" ? `${Math.round(ac*60)} dk sonra açılır` : `${Math.floor(ac)} sa ${Math.round((ac % 1)*60)} dk sonra`;
  return { ...s, d, ys }; }); }
const SC = { acik:"trS-acik", kapaniyor:"trS-kap", yakinda:"trS-yak", kapali:"trS-kapali" };
const seansOf = h => SEANS.find(s => h >= s.b && h < s.e).k;

/* ---------- fiyat listesi (tek istek) ---------- */
async function tikGuncelle(){
  if(Date.now() - T.tikT < 55000 && T.kur) return;
  try{ const L = await J(BN + "/ticker/24hr"); const m = {}; for(const x of L){ if(x.symbol === "USDTTRY") T.kur = +x.lastPrice; if(x.symbol.endsWith("USDT")) m[x.symbol.slice(0, -4)] = { f:+x.lastPrice, ch:+x.priceChangePercent, v:+x.quoteVolume, kaynak:"Binance" }; }
    for(const b of MIDAS) if(!m[b] && b !== "USDT") T.gate.add(b); Object.assign(T.tik, m); T.tikT = Date.now();
    // 1.4 hizlanma taramasi: 110-225 sn once alinan anlik goruntuye gore %0,4-4 yukselen, 24 sa hacmi >= 500 B$ Midas coinleri
    const now = Date.now(); T.iz = (T.iz || []).filter(z => now - z.t < 300e3); const once = T.iz.find(z => now - z.t >= 110e3 && now - z.t < 225e3);
    if(once){ T.hiz = MIDAS.filter(b => m[b] && once.f[b] && m[b].v >= 5e5).map(b => ({ b, r:m[b].f/once.f[b] - 1, sn:Math.round((now - once.t)/1000) })).filter(x => x.r >= .004 && x.r <= .04).sort((a, b) => b.r - a.r).slice(0, 6); }
    const snap = {}; for(const b of MIDAS) if(m[b]) snap[b] = m[b].f; T.iz.push({ t:now, f:snap }); }catch(err){ console.log("trp tik", err); }
  const gl = [...new Set([...T.fav, ...Object.keys(T.poz), T.sec])].filter(b => T.gate.has(b));
  await Promise.all(gl.map(async b => { try{ const [x] = await J(`${GT}/spot/tickers?currency_pair=${b}_USDT`); if(x) T.tik[b] = { f:+x.last, ch:+x.change_percentage, v:+x.quote_volume, kaynak:"Gate" }; }catch(err){} }));
}
const tl = usd => usd == null || !T.kur ? null : usd*T.kur;

/* ---------- secili coin verisi ---------- */
async function mumlar(b){ // 1s mum, eski->yeni: {t(ms),o,h,l,c,q,tb|null}
  if(!T.gate.has(b)){ const k = await J(`${BN}/klines?symbol=${b}USDT&interval=1h&limit=1000`); return k.map(x => ({ t:+x[0], o:+x[1], h:+x[2], l:+x[3], c:+x[4], q:+x[7], tb:+x[10] })); }
  const k = await J(`${GT}/spot/candlesticks?currency_pair=${b}_USDT&interval=1h&limit=1000`); return k.map(x => ({ t:+x[0]*1000, q:+x[1], c:+x[2], h:+x[3], l:+x[4], o:+x[5], tb:null }));
}
async function defter(b){ if(!T.gate.has(b)){ const d = await J(`${BN}/depth?symbol=${b}USDT&limit=1000`); return { a:d.asks.map(x => [+x[0], +x[1]]), b:d.bids.map(x => [+x[0], +x[1]]) }; }
  const d = await J(`${GT}/spot/order_book?currency_pair=${b}_USDT&limit=200`); return { a:d.asks.map(x => [+x[0], +x[1]]), b:d.bids.map(x => [+x[0], +x[1]]) }; }
function seansKarne(M){ const son = M.at(-1)?.t ?? Date.now(), bas = son - 14*86400e3, S = {}; let topQ = 0; const saat = Array.from({ length:24 }, () => ({ q:0, r:0, n:0 }));
  for(const s of SEANS) S[s.k] = { r:0, q:0, gun:{} };
  for(const m of M){ if(m.t < bas) continue; const h = (new Date(m.t).getUTCHours() + 3) % 24, k = seansOf(h), r = Math.log(m.c/m.o), g = new Date(m.t + 3*3600e3).toISOString().slice(0, 10);
    S[k].r += r; S[k].q += m.q; topQ += m.q; S[k].gun[g] = (S[k].gun[g] || 0) + r; saat[h].q += m.q; saat[h].r += r; saat[h].n++; }
  return { S:SEANS.map(s => { const x = S[s.k], gl = Object.values(x.gun); return { ...s, getiri:(Math.exp(x.r) - 1)*100, hacim:topQ ? x.q/topQ*100 : 0, yesil:gl.length ? gl.filter(v => v > 0).length/gl.length*100 : 0 }; }),
    saat:saat.map((x, h) => ({ h, q:x.n ? x.q/x.n : 0, r:x.n ? x.r/x.n*100 : 0 })) }; }
function duvarlar(D, f){ const top = (arr, a, b) => arr.filter(([p]) => p/f - 1 >= a && p/f - 1 <= b).map(([p, q]) => ({ p, v:p*q })).sort((x, y) => y.v - x.v);
  const sum = (arr, a, b) => arr.filter(([p]) => p/f - 1 >= a && p/f - 1 <= b).reduce((s, [p, q]) => s + p*q, 0);
  return { alis:top(D.b, -0.10, -0.002).slice(0, 4), satis:top(D.a, 0.002, 0.20).slice(0, 4),
    b1:sum(D.b, -0.01, 0), a1:sum(D.a, 0, 0.01), b3:sum(D.b, -0.03, 0), a3:sum(D.a, 0, 0.03), b5:sum(D.b, -0.05, 0), a5:sum(D.a, 0, 0.05), yol:sum(D.a, 0.02, 0.15) }; }
/* 1.4 dakikalik teyit: 1 dk'da en az 8 islem ve yeterli tutar, makas <= %0,4, alici payi 1 dk >= %56 ve 5 dk >= %52 (satis icin tersi) */
function teyit(D, f){ const now = Date.now(), L1 = D.isl.filter(x => now - x.t < 60e3), L5 = D.isl.filter(x => now - x.t < 300e3), top = L => L.reduce((s, x) => s + x.q, 0), al = L => L.filter(x => x.al).reduce((s, x) => s + x.q, 0);
  const t1 = top(L1), t5 = top(L5), r1 = t1 ? al(L1)/t1 : null, r5 = t5 ? al(L5)/t5 : null, son = D.M?.at(-2), normal = son ? son.q/60 : 0;
  const makas = D.top?.a?.[0] && D.top?.b?.[0] ? (D.top.a[0][0] - D.top.b[0][0])/f : null, kapsam = D.isl.length ? now - D.isl[0].t : 0;
  const yeter = L1.length >= 8 && t1 >= Math.max(500, normal*.25) && kapsam >= 120e3 && makas != null && makas >= 0 && makas <= .004;
  return { yeter, al:yeter && r1 >= .56 && r5 >= .52, sat:yeter && r1 <= .44 && r5 <= .48, n1:L1.length, t1, r1, r5, makas, esik:Math.max(500, normal*.25) }; }

/* ---------- canli akis ---------- */
function canliKapat(){ try{ T.ws?.close(); }catch(err){} T.ws = null; clearInterval(T.saat); T.saat = null; }
function canliAc(b){ canliKapat(); const D = T.d; if(!D) return; D.isl = D.isl || []; const gate = T.gate.has(b);
  try{ if(!gate){ const s = b.toLowerCase() + "usdt"; const ws = new WebSocket(`wss://stream.binance.com:9443/stream?streams=${s}@aggTrade/${s}@depth20@1000ms`);
      ws.onmessage = m => { try{ const x = JSON.parse(m.data); if(x.stream.endsWith("aggTrade")){ const t = x.data; D.isl.push({ t:t.T, q:+t.p*+t.q, al:!t.m }); D.f = +t.p; D.sonT = Date.now(); } else { D.top = { a:x.data.asks.map(y => [+y[0], +y[1]]), b:x.data.bids.map(y => [+y[0], +y[1]]) }; } }catch(err){} }; T.ws = ws; }
    else { const p = b + "_USDT", ws = new WebSocket("wss://api.gateio.ws/ws/v4/");
      ws.onopen = () => { const t = Math.floor(Date.now()/1000); ws.send(JSON.stringify({ time:t, channel:"spot.trades", event:"subscribe", payload:[p] })); ws.send(JSON.stringify({ time:t, channel:"spot.order_book", event:"subscribe", payload:[p, "20", "1000ms"] })); };
      ws.onmessage = m => { try{ const x = JSON.parse(m.data); if(x.event !== "update") return; if(x.channel === "spot.trades"){ const r = x.result; D.isl.push({ t:+r.create_time_ms || Date.now(), q:+r.price*+r.amount, al:r.side === "buy" }); D.f = +r.price; D.sonT = Date.now(); }
        else if(x.channel === "spot.order_book"){ D.top = { a:x.result.asks.map(y => [+y[0], +y[1]]), b:x.result.bids.map(y => [+y[0], +y[1]]) }; } }catch(err){} }; T.ws = ws; } }catch(err){ console.log("trp ws", err); }
  T.saat = setInterval(() => { if(document.getElementById("trSayfa")) canliCiz(); else canliKapat(); }, 1000);
  T.defSaat = 0; }
function akis(D){ const now = Date.now(); D.isl = D.isl.filter(x => now - x.t < 3600e3); const pay = dk => { const L = D.isl.filter(x => now - x.t < dk*60e3); const a = L.filter(x => x.al).reduce((s, x) => s + x.q, 0), t = L.reduce((s, x) => s + x.q, 0); return t ? { p:a/t*100, t } : null; };
  // 60 dk: canli birikim kisa ise acilistaki 1 dk mumlardan gelen taban
  let s60 = pay(60); if(D.taban60 && (!s60 || (now - (D.acilis || now)) < 50*60e3)) s60 = D.taban60;
  const buyuk = D.isl.filter(x => now - x.t < 15*60e3).sort((a, b) => b.q - a.q).slice(0, 5);
  return { s1:pay(1), s5:pay(5), s15:pay(15), s60, buyuk }; }

/* ---------- ekran ---------- */
function stil(){ if(document.getElementById("trStil")) return; const s = document.createElement("style"); s.id = "trStil"; s.textContent = `
#trSayfa{--bg:#0e0f13;--kart:#191b21;--kart2:#202229;--cizgi:#30323b;--yazi:#f4f5f9;--soluk:#a1a5b3;--y:#44e1af;--k:#ff505e;--t:#f6bb66;--a:#f6bb66;color:var(--yazi);font-size:14px;max-width:1700px;margin:0 auto;padding:0 10px 40px}
#trSayfa .trY{color:var(--y)}#trSayfa .trK{color:var(--k)}#trSayfa .trT{color:var(--t)}#trSayfa .sl{color:var(--soluk)}#trSayfa .mono{font-variant-numeric:tabular-nums}
.trSeans{display:grid;grid-template-columns:repeat(4,1fr) auto;gap:8px;margin:8px 0 12px}
.trSe{background:var(--kart);border:1px solid var(--cizgi);border-radius:12px;padding:8px 10px;display:flex;flex-direction:column;gap:2px;position:relative}
.trSe b{font-size:14px;display:flex;align-items:center;gap:6px;white-space:nowrap}.trSe small{font-size:11.5px;color:var(--soluk)}
.trSe i{width:9px;height:9px;border-radius:50%;display:inline-block;background:#555}.trSe.trS-acik{border-color:rgba(61,214,140,.55)}.trSe.trS-acik i{background:var(--y);box-shadow:0 0 8px var(--y)}
.trSe.trS-yak i,.trSe.trS-kap i{background:var(--t)}.trSe.trS-yak,.trSe.trS-kap{border-color:rgba(245,165,36,.45)}.trSe.trS-kapali i{background:var(--k);opacity:.7}
#trSayfa .trSe,#trSayfa .trSe *{font-family:inherit;font-style:normal;letter-spacing:normal;text-transform:none}
.trSe .trSeC{font-size:11px;font-weight:700;padding:1px 6px;border-radius:6px;margin-left:auto}
.trUstB{background:var(--kart);border:1px solid var(--cizgi);border-radius:12px;padding:8px 12px;display:flex;flex-direction:column;justify-content:center;gap:2px;min-width:150px}
.trIzgara{display:grid;grid-template-columns:250px minmax(0,1fr) 380px;gap:12px;align-items:start}
.trKutu{background:var(--kart);border:1px solid var(--cizgi);border-radius:14px;padding:12px}.trKutu h3{font-size:12.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--soluk);margin:0 0 8px;display:flex;justify-content:space-between;align-items:center;gap:6px}
.trListe{display:flex;flex-direction:column;gap:2px;max-height:calc(100vh - 210px);overflow:auto}
.trAra{width:100%;box-sizing:border-box;background:var(--kart2);border:1px solid var(--cizgi);color:var(--yazi);border-radius:9px;padding:8px 10px;margin-bottom:8px;font-size:14px}
.trSat{display:grid;grid-template-columns:1fr auto;gap:0 8px;padding:7px 8px;border-radius:9px;cursor:pointer;border:1px solid transparent}.trSat:hover{background:var(--kart2)}.trSat.on{background:linear-gradient(90deg,#412129,#23232b);border-color:transparent;border-left:3px solid var(--k);border-radius:0 9px 9px 0}
.trHist{display:grid;grid-template-columns:repeat(30,1fr);gap:2px;height:64px;margin:8px 0 2px;background:linear-gradient(transparent calc(50% - .5px),var(--cizgi) calc(50% - .5px),var(--cizgi) calc(50% + .5px),transparent calc(50% + .5px))}
.trHist div{display:flex;flex-direction:column;height:100%}.trHist i,.trHist em{display:block;width:100%;flex:1;position:relative}
.trHist i::after,.trHist em::after{content:"";position:absolute;left:0;right:0;height:var(--h,0%);border-radius:2px}.trHist i::after{bottom:0;background:var(--y)}.trHist em::after{top:0;background:var(--k)}
.trHistE{display:flex;justify-content:space-between;font-size:10.5px;color:var(--soluk)}
.trKr{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;margin-top:8px;padding-top:8px;border-top:1px dashed var(--cizgi)}
.trTah{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.trTah button{background:var(--kart2);border:1px solid var(--cizgi);color:var(--yazi);border-radius:8px;padding:6px 10px;font-size:12.5px;cursor:pointer;font-weight:600}.trTah button:hover{border-color:#545660}
.trTL{list-style:none;margin:0;padding:0;font-size:12.5px}.trTL li{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;padding:6px 0;border-bottom:1px dashed var(--cizgi)}.trTL .trTS{display:flex;gap:8px;flex-wrap:wrap;grid-column:2}
.trBayat{opacity:.55;filter:grayscale(.6)}
.trTf{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin:0 0 8px}.trTf button{background:transparent;border:1px solid transparent;color:#adb0bf;border-radius:7px;padding:5px 10px;font-size:12.5px;font-weight:600;cursor:pointer}.trTf button.on{background:#373943;border-color:#464954;color:#fff}.trTf button:hover{background:#2a2c34}.trTf .sl{margin-left:auto;font-size:11.5px}
details.trKat > summary{list-style:none;cursor:pointer}details.trKat > summary::-webkit-details-marker{display:none}details.trKat > summary h3{margin:0}details.trKat > summary h3::after{content:"▸";margin-left:auto;color:var(--soluk);font-size:14px}details.trKat[open] > summary h3{margin-bottom:8px}details.trKat[open] > summary h3::after{content:"▾"}.trKutu h3 small{text-transform:none;letter-spacing:0;font-weight:500}
.trAvci{display:flex;flex-direction:column;gap:2px;margin-bottom:4px;padding-bottom:6px;border-bottom:1px solid var(--kart2)}.trAv small.trAvZ{grid-column:1/-1;font-size:10.5px;opacity:.75}.trAvBos{display:block;padding:4px 8px 2px;font-size:11.5px}.trAvG{margin-top:4px!important}.trSat b{font-size:14px}.trSat small{font-size:11.5px}.trSat .sag{text-align:right}.trGrp{font-size:11px;color:var(--soluk);margin:8px 8px 2px;letter-spacing:.06em}
.trBas{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:6px}.trBas h2{margin:0;font-size:24px}.trBas .trFi{font-size:24px;font-weight:800}.trYil{cursor:pointer;font-size:20px;color:var(--soluk)}.trYil.on{color:var(--a)}
#trGrafik{height:380px;border-radius:10px;overflow:hidden;background:var(--kart2)}
.trTey{margin:8px 0 2px;padding:7px 10px;border-radius:9px;background:var(--kart2);border:1px solid var(--cizgi);font-size:12.5px}.trTey b{display:block;font-size:13px}.trTey small{color:var(--soluk)}.trTey.y{border-color:rgba(61,214,140,.5)}.trTey.y b{color:var(--y)}.trTey.k{border-color:rgba(240,97,109,.5)}.trTey.k b{color:var(--k)}
.trKarar{font-size:16px;font-weight:700;padding:10px 12px;border-radius:10px;margin:10px 0;line-height:1.35}.trKarar small{display:block;font-weight:500;font-size:12.5px;color:var(--soluk);margin-top:3px}
.trKarar.y{background:rgba(61,214,140,.12);border:1px solid rgba(61,214,140,.4)}.trKarar.t{background:rgba(245,165,36,.1);border:1px solid rgba(245,165,36,.4)}.trKarar.k{background:rgba(240,97,109,.1);border:1px solid rgba(240,97,109,.45)}.trKarar.n{background:var(--kart2);border:1px solid var(--cizgi)}
.trSev{display:grid;grid-template-columns:auto auto 1fr;gap:5px 12px;align-items:center}.trSev span{font-size:13px}.trSev b{font-size:14px;white-space:nowrap}
.trBar{height:10px;border-radius:5px;background:var(--k);overflow:hidden;display:flex}.trBar>div{background:var(--y);height:100%}
.trAk{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center}.trAk>div{background:var(--kart2);border-radius:9px;padding:6px 2px}.trAk b{display:block;font-size:16px}.trAk small{font-size:11px;color:var(--soluk)}
table.trT{width:100%;border-collapse:collapse;font-size:13px}table.trT td,table.trT th{padding:5px 4px;border-bottom:1px solid var(--cizgi);text-align:right}table.trT td:first-child,table.trT th:first-child{text-align:left}table.trT th{color:var(--soluk);font-weight:600;font-size:11.5px}
table.trT tr.simdi td{background:rgba(232,182,97,.08)}
.trSaat{display:grid;grid-template-columns:repeat(24,1fr);gap:2px;align-items:end;height:70px;margin-top:6px}.trSaat div{border-radius:2px 2px 0 0;min-height:2px;position:relative}.trSaat div.simdi{outline:2px solid var(--a)}
.trSaatE{display:grid;grid-template-columns:repeat(24,1fr);font-size:9.5px;color:var(--soluk);text-align:center}
.trPoz{display:grid;grid-template-columns:1fr 1fr;gap:8px}.trPoz input{background:var(--kart2);border:1px solid var(--cizgi);color:var(--yazi);border-radius:8px;padding:7px 8px;font-size:14px;width:100%;box-sizing:border-box}
.trBtn{background:var(--a);color:#111;border:0;border-radius:8px;padding:7px 12px;font-weight:700;cursor:pointer}.trBtn.g{background:var(--kart2);color:var(--yazi);border:1px solid var(--cizgi)}
.trDv{display:grid;grid-template-columns:1fr 1fr;gap:10px}.trDv ul{list-style:none;margin:0;padding:0;font-size:13px}.trDv li{display:grid;grid-template-columns:auto auto 1fr auto;gap:5px;align-items:baseline;padding:3px 0;border-bottom:1px dashed var(--cizgi);font-size:12px;white-space:nowrap}.trDv li b{text-align:right}
.trZaman{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:10px}.trZaman>div{background:var(--kart2);border-radius:10px;padding:8px 10px}.trZaman small{display:block;font-size:11px;color:var(--soluk)}.trZaman b{font-size:15px}
.trRehber{margin-bottom:12px}.trRehber .trKarar{margin:0 0 10px;font-size:18px}.trRB{display:flex;gap:10px;align-items:end;flex-wrap:wrap}.trRB label{display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:var(--soluk)}.trRB input{width:120px;background:var(--kart2);border:1px solid var(--cizgi);color:var(--yazi);border-radius:8px;padding:8px 10px;font-size:14px;box-sizing:border-box}.trRB .trBtn{padding:9px 16px}.trRB .trBtn:disabled{opacity:.6;cursor:default}.trNk{display:flex;flex-direction:column}.trTD{flex:1;min-width:170px}.trTB{height:6px;border-radius:3px;background:var(--kart2);overflow:hidden;margin-bottom:4px}.trTB i{display:block;height:100%;background:var(--a);transition:width .3s}
.trAdL{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px;margin-top:12px}.trAd{background:var(--kart2);border:1px solid var(--cizgi);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:5px}.trAd.on{border-color:var(--a)}.trAd.uz{opacity:.7}.trAdB{display:flex;justify-content:space-between;cursor:pointer;font-size:16px;font-weight:700}.trAd small{font-size:12px}.trAdS{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.trAdS small{display:block;color:var(--soluk);font-size:11px}.trAdS b{font-size:14px;white-space:nowrap}.trAd .trTah{margin-top:2px}.trAd .trTah button{background:var(--kart)}
.trYk{margin-top:10px}.trYk summary{cursor:pointer;font-size:12.5px;color:var(--soluk)}.trYkS{display:grid;grid-template-columns:90px 110px 1fr;gap:8px;align-items:baseline;padding:6px 4px;border-bottom:1px dashed var(--cizgi);cursor:pointer;font-size:13px}
.trKr6{list-style:none;margin:10px 0 0;padding:0;font-size:12.5px;display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}.trEm{margin-top:10px;padding:10px;border-radius:10px;background:var(--kart2);display:grid;grid-template-columns:1fr auto auto;gap:7px 12px;align-items:center;font-size:13px}.trEm button{background:var(--kart);border:1px solid var(--cizgi);color:var(--yazi);border-radius:7px;padding:5px 9px;font-size:14px;font-weight:700;cursor:pointer;font-variant-numeric:tabular-nums}.trEm small{color:var(--soluk)}
.trPoz label{display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:var(--soluk)}.trPozA{display:flex;gap:8px;margin-top:8px;align-items:end;flex-wrap:wrap}.trPozA input{width:120px;background:var(--kart2);border:1px solid var(--cizgi);color:var(--yazi);border-radius:8px;padding:7px 8px;font-size:14px;box-sizing:border-box}.trDfK{overflow-x:auto;max-height:320px;overflow-y:auto;margin-top:8px}
.trNot{font-size:11.5px;color:var(--soluk);margin-top:6px;line-height:1.4}
.trSag{display:flex;flex-direction:column;gap:12px}.trOrta{display:flex;flex-direction:column;gap:12px;min-width:0}
@media (max-width:1200px){.trIzgara{grid-template-columns:220px minmax(0,1fr)}.trSag{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr}}
@media (max-width:760px){.trSeans{grid-template-columns:1fr 1fr}.trUstB{grid-column:1/-1}.trIzgara{display:flex;flex-direction:column}.trIzgara>*,.trOrta>*,.trSag>*{min-width:0;max-width:100%;width:100%;box-sizing:border-box}.trListe{flex-direction:row;overflow-x:auto;max-height:none;gap:6px;padding-bottom:4px}.trGrp{display:none}.trAvci{flex-direction:row;flex-wrap:nowrap;overflow-x:auto;align-items:stretch;gap:6px;padding-bottom:6px}.trAvci>.trGrp:first-child{display:block;writing-mode:vertical-rl;transform:rotate(180deg);margin:0;font-size:10px;flex:none;text-align:center}.trAvci .trAvBos{white-space:nowrap;align-self:center}
  .trSat{min-width:118px;background:var(--kart2)}.trSag{display:flex}#trGrafik{height:300px}.trKutuL{padding:8px}.trRB label{flex:1}.trRB input{width:100%;font-size:16px}.trPoz input,.trPozA input{font-size:16px}.trRB .trBtn{width:100%;padding:12px}.trAdL{grid-template-columns:1fr}.trKr6{grid-template-columns:1fr}.trYkS{grid-template-columns:70px 100px 1fr}}
/* eski Piyasalar menuleri gizli */
button[data-r="pzbenim"],button[data-r="pzbot"],.v62G,#pysAnaKutu,.pysAnaKutu{display:none!important}
body.pc.trMod{--pcGez:0px}body.pc.trMod #pcGezgin{display:none!important}
`; document.head.appendChild(s); }

/* ---------- REHBER (22 Ara 2026): Claude ile elle yaptigimiz calisma duzeni ----------
   Tarama -> hikaye -> HABER KONTROLU (insan) -> AL emri -> emirler -> TUT / hedef / stop -> islem defteri.
   Kurallar: once emir satiri; kaliteli firsat yoksa nakitte bekle; tek pozisyon; kovalamak yok; stop asagi inmez; en az net kar ayardan. */
const UZAK0 = { GALA:"19 Aralık: köprü hack'i, 3,5 milyar sahte coin basıldı", INIT:"16 Aralık'tan beri zinciri durmuş (22 Ara notu)", SKY:"Borsa uyarısı var (22 Ara notu)", CYS:"Köprü açığından 10 milyon sahte coin basıldı", O:"Kilit açılımı satışı, günde %26 düştü (22 Ara notu)" };
T.ayar = LS.oku("trAyar", { kasa:0, min:400, risk:450, t:0 }); T.defter = LS.oku("trDefter", []); T.uzak = LS.oku("trUzak", {}); T.haber = LS.oku("trHaber", {}); T.pozS = LS.oku("trPozS", {}); T.tr = LS.oku("trTarama", null);
const saatY = t => new Date(t + 3*3600e3).toISOString().slice(11, 16), once = t => { const d = Math.max(0, Math.round((Date.now() - t)/60000)); return d < 1 ? "şimdi" : d < 60 ? d + " dk önce" : Math.floor(d/60) + " sa önce"; };
const tlN = v => v == null || !isFinite(v) ? "—" : (v >= 0 ? "+" : "−") + Math.abs(Math.round(v)).toLocaleString("tr-TR") + " ₺", tlD = v => Math.round(v).toLocaleString("tr-TR") + " ₺";
const uzakMi = b => { const x = T.uzak[b]; return x ? (x.sil ? null : x.n) : UZAK0[b] || null; }, haberOk = b => T.haber[b] && Date.now() - T.haber[b] < 12*3600e3;
const nakit = () => Math.max(0, (T.ayar.kasa || 0) - Object.values(T.poz).reduce((s, p) => s + p.adet*p.maliyet, 0)), kapali = () => T.defter.filter(x => !x.sil).sort((a, b) => a.ct - b.ct);
const minKar = () => T.ayar.kasa > 0 ? T.ayar.min/T.ayar.kasa : 0.025, emirHesap = r => HKC.emir(tl(r.gir), tl(r.hed), tl(r.stop), nakit() || 0, T.ayar.risk);
/* kayit: bu cihaz + (giris yapilmissa) kendi hesabin; PC ile telefon ayni defteri gorur. Kayit kayit birlesir, son degisen kazanir. */
function kaydet(){ LS.yaz("trAyar", T.ayar); LS.yaz("trDefter", T.defter); LS.yaz("trUzak", T.uzak); LS.yaz("trHaber", T.haber); LS.yaz("trPozS", T.pozS); LS.yaz("trPoz", T.poz); clearTimeout(T.esT); T.esT = setTimeout(() => esitle(true), 700); }
function birlestir(u){ if(!u || typeof u !== "object") return false; const once_ = JSON.stringify([T.ayar, T.defter, T.uzak, T.haber, T.pozS, T.poz]);
  if((u.ayar?.t || 0) > (T.ayar.t || 0)) T.ayar = u.ayar;
  const m = {}; for(const x of [...T.defter, ...(u.defter || [])]) if(!m[x.id] || (x.g || 0) > (m[x.id].g || 0)) m[x.id] = x; T.defter = Object.values(m).sort((a, b) => a.ct - b.ct);
  for(const [b, x] of Object.entries(u.uzak || {})) if((x.t || 0) > (T.uzak[b]?.t || 0)) T.uzak[b] = x;
  for(const [b, t] of Object.entries(u.haber || {})) if(t > (T.haber[b] || 0)) T.haber[b] = t;
  for(const [b, t] of Object.entries(u.pozS || {})) if(t > (T.pozS[b] || 0)) T.pozS[b] = t;
  for(const [b, p] of Object.entries(u.poz || {})) if((p.g || p.t || 0) > (T.poz[b]?.g || T.poz[b]?.t || 0)) T.poz[b] = p;
  for(const b of Object.keys(T.poz)) if((T.pozS[b] || 0) >= (T.poz[b].g || T.poz[b].t || 0)) delete T.poz[b];
  return JSON.stringify([T.ayar, T.defter, T.uzak, T.haber, T.pozS, T.poz]) !== once_; }
async function esitle(yaz){ if(typeof sb === "undefined" || T.esM) { if(T.esM && yaz) T.esB = true; return; } T.esM = true; let deg = false;
  try{ const { data:o } = await sb.auth.getUser(), uid = o?.user?.id; if(!uid){ T.es = "yok"; return; }
    const { data, error } = await sb.from("piyasa_analiz").select("id,veri").eq("kaynak", "trDurum").eq("user_id", uid).order("created_at", { ascending:true }).limit(5); if(error) throw error;
    for(const r of data || []) deg = birlestir(r.veri) || deg; const veri = { ayar:T.ayar, defter:T.defter, uzak:T.uzak, haber:T.haber, pozS:T.pozS, poz:T.poz };
    if(deg){ for(const [k, v] of [["trAyar", T.ayar], ["trDefter", T.defter], ["trUzak", T.uzak], ["trHaber", T.haber], ["trPozS", T.pozS], ["trPoz", T.poz]]) LS.yaz(k, v); }
    if(yaz || (data || []).length > 1){ const r = data?.[0]?.id ? await sb.from("piyasa_analiz").update({ veri }).eq("id", data[0].id) : await sb.from("piyasa_analiz").insert({ user_id:uid, sembol:"DURUM", kaynak:"trDurum", veri }); if(r.error) throw r.error;
      for(const x of (data || []).slice(1)) await sb.from("piyasa_analiz").delete().eq("id", x.id); }
    T.es = "ok"; T.esZ = Date.now(); }
  catch(err){ T.es = "hata"; console.log("trp esitle", err?.message || err); }
  finally{ T.esM = false; if(deg && document.getElementById("trSayfa")){ T.czKey = ""; rehberCiz(); listeCiz(); if(!yaziyor()) pozCiz(); defterimCiz(); } if(T.esB){ T.esB = false; esitle(true); } } }
const yaziyor = () => { const a = document.activeElement; return !!(a && a.tagName === "INPUT" && a.closest("#trSayfa")); };

/* tarama: tus ile, bu cihazda, canli veriyle (~1,5 dk) */
T.tara = async () => { if(T.ta) return; if(!window.HKC){ try{ toast("Tarama dosyası yüklenmedi, sayfayı yenile"); }catch(err){} return; } T.ta = { m:"Başlıyor", o:0 }; rehberCiz();
  try{ const s = await HKC.tara({ liste:MIDAS, minKar:minKar(), defterSay:40, okuma:4, ara:15000, ilerle:(m, o) => { T.ta = { m, o }; const el = document.getElementById("trTaraD"); if(el) el.innerHTML = taraDurum(); } });
    if(s){ s.R = s.R.slice(0, 24); for(const r of s.R) T.tik[r.b] = { ...(T.tik[r.b] || {}), f:r.f, kaynak:r.bn ? "Binance" : "Gate" }; T.kur = T.kur || s.kur; T.tr = s; LS.yaz("trTarama", s); } }
  catch(err){ try{ toast("Tarama olmadı: " + String(err?.message || err).slice(0, 80)); }catch(e2){} }
  T.ta = null; rehberCiz(); };
const taraDurum = () => T.ta ? `<div class="trTB"><i style="width:${Math.round(T.ta.o*100)}%"></i></div><small class="sl">${e(T.ta.m)} · %${Math.round(T.ta.o*100)}</small>` : T.tr ? `<small class="${Date.now() - T.tr.t > 15*60e3 ? "trT" : "sl"}">Son tarama ${saatY(T.tr.t)} (${once(T.tr.t)}) · ${T.tr.say.hepsi} coin</small>` : `<small class="sl">Henüz taranmadı</small>`;
T.haberOk = b => { T.haber[b] = Date.now(); kaydet(); rehberCiz(); canliCiz(); }; T.haberAc = b => { window.open("https://www.google.com/search?tbs=qdr:w&q=" + encodeURIComponent(b + " crypto token (hack OR exploit OR delist OR unlock OR halt)"), "_blank"); };
T.uzakYaz = b => { T.uzak[b] = { n:"Haberi kötü (" + new Date().toLocaleDateString("tr-TR", { day:"numeric", month:"long" }) + ")", t:Date.now() }; delete T.haber[b]; kaydet(); rehberCiz(); canliCiz(); }; T.uzakSil = b => { T.uzak[b] = { sil:1, t:Date.now() }; kaydet(); rehberCiz(); canliCiz(); };
T.kasaYaz = v => { const k = sayi(v); if(!(k >= 0)) return; T.ayar = { ...T.ayar, kasa:k, t:Date.now() }; kaydet(); rehberCiz(); pozCiz(); canliCiz(); };
T.minYaz = v => { const k = sayi(v); if(!(k >= 0)) return; T.ayar = { ...T.ayar, min:k, t:Date.now() }; kaydet(); rehberCiz(); canliCiz(); };

/* acik pozisyonun tek cumlelik durumu (fiyat Binance/Gate'ten; emrin gerceklestigi Midas'ta gorulur) */
function pozDurum(b, p, f){ const n = f ? HKC.net(p.adet, p.maliyet, f) : null; if(!f) return { c:"n", m:`${b} · fiyat bekleniyor`, a:"" };
  if(!(p.hedef > 0) || !(p.stop > 0)) return { c:"k", m:`⚠️ ${b} · EMİRLER YOK`, a:`Kâr al ve zarar durdur emrini gir, pozisyon kutusuna yaz. Şu an net ${tlN(n)}.` };
  if(p.goruldu === "stop" || f <= p.stop) return { c:"k", m:`🔴 ${b} · STOP GÖRÜLDÜ · ${fTL(p.stop)}`, a:`Midas'ta emir çalıştı mı bak. Çalıştıysa pozisyon kutusunda "Sattım" de.` };
  if(p.goruldu === "hedef" || f >= p.hedef) return { c:"y", m:`🎯 ${b} · HEDEF GÖRÜLDÜ · ${fTL(p.hedef)}`, a:`Midas'ta emir doldu mu bak. Dolduysa pozisyon kutusunda "Sattım" de.` };
  const uz = (p.hedef/f - 1)*100, st = (p.stop/f - 1)*100; return { c:st > -0.6 ? "t" : "y", m:`${st > -0.6 ? "⚠️" : "✅"} TUT · ${b} · net ${tlN(n)}`, a:`${st > -0.6 ? "Stopa çok yakın. " : ""}Hedef ${fTL(p.hedef)} (${fP(uz)}) · stop ${fTL(p.stop)} (${fP(st)}).` }; }
function emirSatir(){ const P = Object.entries(T.poz); if(P.length) return P.map(([b, p]) => ({ b, ...pozDurum(b, p, tl(b === T.d?.b && T.d?.f ? T.d.f : T.tik[b]?.f)) }));
  if(!T.tr) return [{ c:"n", m:"⏸️ BEKLE · nakittesin", a:"Fırsat aramak için taramayı başlat. Yaklaşık 1,5 dakika sürer." }]; const eski = Date.now() - T.tr.t > 15*60e3, L = T.tr.R.filter(r => r.p === 6 && r.hx >= 0.5 && !uzakMi(r.b)), al = L.filter(r => haberOk(r.b) && r.uz <= 0.01);
  if(eski) return [{ c:"n", m:"⏸️ BEKLE · tarama eskidi", a:`Son tarama ${once(T.tr.t)}. Eski veriyle işlem açılmaz, yeniden tara.` }];
  if(!(T.ayar.kasa > 0)) return [{ c:"t", m:"Kasanı yaz", a:"Tutar ve net kâr kasaya göre hesaplanır." }];
  if(al.length){ const r = al[0], E = emirHesap(r); if(E.kar >= T.ayar.min) return [{ b:r.b, c:"y", m:`🟢 AL · ${r.b} · ${fTL(E.g)} · ${tlD(E.tutar)}`, a:`Hedef ${fTL(E.hT)} (net ${tlN(E.kar)}) · stop ${fTL(E.sT)} (net ${tlN(E.zarar)}). Girmeden coine tıkla, canlı akışa bak.` }]; }
  const ad = L.filter(r => !haberOk(r.b) && r.uz <= 0.01 && emirHesap(r).kar >= T.ayar.min); if(ad.length) return [{ c:"t", m:`⏸️ BEKLE · ${ad.length} aday var, önce haberine bak`, a:"Grafiği temiz görünen coin hacklenmiş olabilir. Haberi temizse AL emri açılır." }];
  return [{ c:"n", m:"⏸️ BEKLE · kaliteli fırsat yok", a:"Nakitte beklemek de karar. Zorlamak yok." }]; }
const eksikYaz = r => r.S.filter(x => !x[1]).map(x => HKC.KRITER[x[0]] || x[0]);
function adayKart(r){ const u = uzakMi(r.b), E = emirHesap(r), kasa = T.ayar.kasa > 0, h = haberOk(r.b), az = kasa && E.kar < T.ayar.min;
  return `<div class="trAd ${r.b === T.sec ? "on" : ""} ${u ? "uz" : ""}"><div class="trAdB" onclick="TRP.sec_('${e(r.b)}')"><b>${e(r.b)}</b><span class="mono">${fTL(tl(r.f))}</span></div><small class="sl">${e(r.h.split("+").map(k => HKC.HIKAYE[k]).join(" · "))} · hacim ${r.hx.toFixed(1).replace(".", ",")}x · alıcı %${Math.round(r.a15*100)}</small>
    ${u ? `<div class="trK" style="font-size:12.5px">⛔ Uzak dur: ${e(u)}</div><div class="trTah"><button onclick="TRP.uzakSil('${e(r.b)}')">Listeden çıkar</button></div>`
    : `<div class="trAdS"><span><small>Giriş</small><b class="mono">${fTL(E.g)}</b></span><span><small>Hedef</small><b class="mono trY">${fTL(E.hT)}</b></span><span><small>Stop</small><b class="mono trK">${fTL(E.sT)}</b></span></div>
    <small class="${az ? "trT" : "sl"}">${kasa ? `${tlD(E.tutar)} ile net <b class="trY">${tlN(E.kar)}</b> / <b class="trK">${tlN(E.zarar)}</b>${az ? ` · ${tlD(T.ayar.min)} altında, değmez` : ""}` : `net ${fP(r.kar*100)} / ${fP(-r.zar*100)}`}</small>${r.uz > 0.01 ? `<small class="trT">Fiyat girişin ${fP(r.uz*100).slice(1)} üstünde, kovalama</small>` : ""}${r.hx < 0.5 ? `<small class="trT">Hacim normalin yarısından az, bekle</small>` : ""}
    <div class="trTah">${h ? `<button onclick="TRP.sec_('${e(r.b)}')">✅ Haberi temiz · tahtayı aç</button>` : `<button onclick="TRP.haberAc('${e(r.b)}')">📰 Haberine bak</button><button onclick="TRP.haberOk('${e(r.b)}')">Temiz</button><button onclick="TRP.uzakYaz('${e(r.b)}')">Kötü</button>`}</div>`}</div>`; }
function rehberCiz(){ const el = document.getElementById("trRehber"); if(!el || !window.HKC) return; if(yaziyor() && document.activeElement.closest("#trRehber")) return; const R = T.tr?.R || [], tam = R.filter(r => r.p === 6), yak = R.filter(r => r.p === 5).slice(0, 6);
  el.innerHTML = `${emirSatir().map(x => `<div class="trKarar ${x.c}" ${x.b ? `onclick="TRP.sec_('${e(x.b)}')" style="cursor:pointer"` : ""}>${x.m}<small>${x.a}</small></div>`).join("")}
    <div class="trRB"><label>Kasa ₺<input id="trKasa" inputmode="decimal" placeholder="ör. 15000" value="${T.ayar.kasa ? Math.round(T.ayar.kasa).toLocaleString("tr-TR") : ""}" onchange="this.blur();TRP.kasaYaz(this.value)"></label><label>En az net kâr ₺<input id="trMin" inputmode="decimal" value="${T.ayar.min}" onchange="this.blur();TRP.minYaz(this.value)"></label>
      ${Object.keys(T.poz).length ? `<span class="trNk"><small class="sl">Boş nakit</small><b class="mono">${tlD(nakit())}</b></span>` : ""}<button class="trBtn" ${T.ta ? "disabled" : ""} onclick="TRP.tara()">${T.ta ? "Taranıyor…" : "Bütün tahtaları tara"}</button><div id="trTaraD" class="trTD">${taraDurum()}</div></div>
    ${tam.length ? `<div class="trAdL">${tam.map(adayKart).join("")}</div>` : T.tr && !T.ta ? `<div class="trNot">6 şartın hepsini tutan coin çıkmadı.</div>` : ""}
    ${yak.length ? `<details class="trYk" ${T.ykA ? "open" : ""} ontoggle="TRP.ykA=this.open"><summary>Bir şartı eksik olanlar (${yak.length})</summary>${yak.map(r => `<div class="trYkS" onclick="TRP.sec_('${e(r.b)}')"><b>${e(r.b)}</b><span class="mono">${fTL(tl(r.f))}</span><small class="sl">eksik: ${e(eksikYaz(r).join(", ").toLocaleLowerCase("tr"))}</small></div>`).join("")}</details>` : ""}`; }

/* ---------- islem defteri ---------- */
function defterimCiz(){ const el = document.getElementById("trDefterim"); if(!el) return; const L = kapali(), top = L.reduce((s, x) => s + x.net, 0), ar = L.filter(x => x.net > 0).length, pl = L.filter(x => x.plan != null), pt = pl.reduce((s, x) => s + x.plan, 0);
  el.innerHTML = L.length ? `<div class="trAk" style="grid-template-columns:repeat(3,1fr)"><div><small>İşlem</small><b>${L.length} / 20</b></div><div><small>Kârlı</small><b>${ar}</b></div><div><small>Net toplam</small><b class="${renk(top)}">${tlN(top)}</b></div></div>
    ${pl.length ? `<div class="trNot">İlk planlara hiç dokunulmasaydı ${pl.length} işlemde ${tlN(pt)}; aynı işlemlerde gerçekleşen ${tlN(pl.reduce((s, x) => s + x.net, 0))}.</div>` : ""}
    <div class="trDfK"><table class="trT"><thead><tr><th>Coin</th><th>Giriş → çıkış</th><th>Net</th><th>İlk plan</th><th></th></tr></thead><tbody>${[...L].reverse().slice(0, 40).map(x => `<tr><td><b>${e(x.b)}</b><br><small class="sl">${new Date(x.ct).toLocaleDateString("tr-TR", { day:"numeric", month:"short" })} · ${e(x.neden)}</small></td><td class="mono">${fTL(x.giris).replace(" ₺", "")}<br>${fTL(x.cikis).replace(" ₺", "")}</td><td class="mono ${renk(x.net)}"><b>${tlN(x.net)}</b></td><td class="mono ${renk(x.plan)}">${x.plan != null ? tlN(x.plan) : x.ilkH && Date.now() - x.ct < 72*3600e3 ? "sürüyor" : "—"}</td><td><a class="sl" style="cursor:pointer" title="kaydı sil" onclick="TRP.defterSil('${e(x.id)}')">✕</a></td></tr>`).join("")}</tbody></table></div>
    <div class="trNot">${L.length < 20 ? "Yöntem hakkında karar 20 işlemde verilir. " : ""}Net = %0,15 + %0,15 Midas komisyonu düşülmüş hali.</div>` : `<div class="trNot">Henüz kayıt yok. Pozisyon kutusunda "Sattım" dediğinde işlem buraya kendiliğinden yazılır.</div>`; }
T.defterSil = id => { const x = T.defter.find(y => y.id === id); if(!x || !confirm(`${x.b} kaydını defterden silmek istiyor musun?`)) return; x.sil = 1; x.g = Date.now(); kaydet(); defterimCiz(); };
/* ilk planin sonucu: giristen beri 5 dk mumlarda once hedef mi stop mu gelmis (TL'ye bugunku kurla cevrilir, ~) */
async function planTakip(){ const now = Date.now(); if(now - (T.ptT || 0) < 4*60e3 || !T.kur) return; T.ptT = now; let d = false;
  for(const x of T.defter.filter(y => !y.sil && y.plan == null && y.ilkH > 0 && y.ilkS > 0 && now - y.t < 80*3600e3).slice(0, 5)){ const bn = !T.gate.has(x.b), K = await mum5(x.b, bn, x.t).catch(() => null); if(!K) continue; const kr = x.kur || T.kur, r = HKC.planSonuc(K.map(k => ({ t:k.t, h:k.h*kr, l:k.l*kr })), x.t, x.adet, x.giris, x.ilkH, x.ilkS); if(r){ x.plan = Math.round(r.net); x.planN = r.n; x.g = now; d = true; } }
  for(const [b, p] of Object.entries(T.poz)){ if(p.goruldu || !(p.hedef > 0) || !(p.stop > 0)) continue; const K = await mum5(b, !T.gate.has(b), p.et || p.t).catch(() => null); if(!K) continue; const r = HKC.planSonuc(K.map(k => ({ t:k.t, h:k.h*T.kur, l:k.l*T.kur })), p.et || p.t, p.adet, p.maliyet, p.hedef, p.stop); if(r && T.poz[b] === p){ p.goruldu = r.n; p.g = now; d = true; } }
  if(d){ kaydet(); defterimCiz(); rehberCiz(); } }
const mum5 = async (b, bn, t) => bn ? (await J(`${BN}/klines?symbol=${b}USDT&interval=5m&limit=1000&startTime=${t}`)).map(k => ({ t:+k[0], h:+k[2], l:+k[3] })) : (await J(`${GT}/spot/candlesticks?currency_pair=${b}_USDT&interval=5m&from=${Math.floor(t/1000)}&to=${Math.min(Math.floor(Date.now()/1000), Math.floor(t/1000) + 299700)}`)).map(k => ({ t:+k[0]*1000, h:+k[3], l:+k[4] }));

/* ---------- AVCILAR (19 Ara 2026): S+ firsat + dip uyanis. Bulut botu (bot/avci-bot.js) 15 dk'da bir tarar, piyasa_analiz kaynak=avci.
   Son 3 saatte yakalananlar soldaki listenin ustunde (telefonda yatay serit). Tiklayinca coin detayi acilir. Sinyal degil, bakilacak aday. */
async function avciYukle(zorla){ if(typeof sb === "undefined") return; if(!zorla && Date.now() - (T.avciT || 0) < 55000) return; T.avciT = Date.now();
  try{ const { data, error } = await sb.from("piyasa_analiz").select("veri,created_at").eq("kaynak", "avci").gte("created_at", new Date(Date.now() - 3*3600e3).toISOString()).order("created_at", { ascending:false }).limit(16);
    if(error) throw error; const S = {}, D = {}; let son = null, nS = 0, nD = 0;
    (data || []).forEach((r, i) => { const v = r.veri || {}, t = v.t || Date.parse(r.created_at); if(i === 0){ son = t; nS = v.nS || 0; nD = v.nD || 0; }
      (v.splus || []).forEach(x => { if(!S[x.b]) S[x.b] = { ...x, t, ilk:t }; else S[x.b].ilk = t; });
      (v.dip || []).forEach(x => { if(!D[x.b]) D[x.b] = { ...x, t, ilk:t }; else D[x.b].ilk = t; }); });
    T.avci = { S:Object.values(S).sort((a, b) => b.t - a.t || b.puan - a.puan), D:Object.values(D).sort((a, b) => b.t - a.t), son, nS, nD, hata:null };
  }catch(err){ T.avci = { ...(T.avci || {}), hata:String(err?.message || err).slice(0, 80) }; } }
function avciCiz(){ const el = document.getElementById("trAvci"); if(!el) return; const A = T.avci;
  const once = t => { const d = Math.max(0, Math.round((Date.now() - t)/60000)); return d < 1 ? "şimdi" : d < 60 ? d + " dk" : Math.floor(d/60) + " sa " + (d % 60) + " dk"; };
  const saat = t => new Date(t + 3*3600e3).toISOString().slice(11, 16);
  if(!A) { el.innerHTML = `<div class="trGrp">🎯 AVCILAR</div><small class="sl trAvBos">yükleniyor…</small>`; return; }
  const kart = (x, tur) => { const f = tl(T.tik[x.b]?.f), dg = f && x.P && T.kur ? (T.tik[x.b].f/x.P - 1)*100 : null;
    const alt = x.tur === "vt" ? `hedef ${fP(x.kar)} · kâr/risk ${String(x.oran).replace(".", ",")} · büyük %${x.buyuk}` : tur === "S" ? `${x.puan}/5 · alıcı %${x.a15}/%${x.a60}` : `hacim ${String(x.x).replace(".", ",")}x · alıcı %${x.al}`;
    return `<div class="trSat trAv ${x.b === T.sec ? "on" : ""}" onclick="TRP.sec_('${e(x.b)}')" title="${e(x.neden || "")}"><b>${x.tur === "vt" ? "💎" : tur === "S" ? "⭐" : "🌅"} ${e(x.b)}</b><span class="sag mono">${fTL(f)}</span><small class="sl">${e(alt)}</small><small class="sag ${renk(dg)}" title="yakalandığından beri">${dg == null ? once(x.t) : fP(dg)}</small><small class="sl trAvZ">${once(x.t)} önce${x.ilk && x.ilk !== x.t ? " · ilk " + saat(x.ilk) : ""}</small></div>`; };
  let h = `<div class="trGrp" title="Bulut botu 15 dakikada bir tarar. S+: 5/5 ya da 4/5 + çok güçlü alıcı akışı. Dip uyanışı: hacim 2x+, 1 saatte +%1, alıcı %55+, 24 sa dibine yakın. Sinyal değil, tahtaya bakılacak aday.">🎯 AVCILAR · son 3 sa</div>`;
  if(A.S?.length) h += `<div class="trGrp trAvG">⭐ S+ FIRSAT</div>` + A.S.slice(0, 6).map(x => kart(x, "S")).join("");
  if(A.D?.length) h += `<div class="trGrp trAvG">🌅 DİP UYANIŞI</div>` + A.D.slice(0, 6).map(x => kart(x, "D")).join("");
  if(!A.S?.length && !A.D?.length) h += `<small class="sl trAvBos">${A.hata ? "veri alınamadı" : A.son ? `Şu an yakalanan yok · son tarama ${saat(A.son)} · ${A.nS + A.nD} coin` : "son 3 saatte tarama kaydı yok"}</small>`;
  el.innerHTML = h; }
function listeCiz(){ const el = document.getElementById("trListe"); if(!el) return; const q = T.ara.trim().toUpperCase();
  const sat = b => { const x = T.tik[b], f = tl(x?.f), p = T.poz[b]; return `<div class="trSat ${b === T.sec ? "on" : ""}" onclick="TRP.sec_('${e(b)}')"><b>${e(b)}${p ? " ●" : ""}</b><span class="sag mono">${fTL(f)}</span><small class="sl">${x?.kaynak === "Gate" ? "Gate" : p ? fP((f/p.maliyet - 1)*100) + " poz." : ""}</small><small class="sag ${renk(x?.ch)}">${fP(x?.ch)}</small></div>`; };
  const poz = Object.keys(T.poz), fav = T.fav.filter(b => !T.poz[b]);
  let h = "";
  if(q){ const L = MIDAS.filter(b => b.includes(q)).sort((a, b) => ((a.startsWith(q) ? 0 : 1) - (b.startsWith(q) ? 0 : 1)) || ((T.tik[b]?.v || 0) - (T.tik[a]?.v || 0))).slice(0, 30); h = `<div class="trGrp">ARAMA</div>` + (L.map(sat).join("") || `<small class="sl" style="padding:8px">Midas listesinde yok</small>`); }
  else { if(poz.length) h += `<div class="trGrp">POZİSYONLARIM</div>` + poz.map(sat).join(""); h += `<div class="trGrp">TAKİP</div>` + fav.map(sat).join("");
    if(T.hiz?.length) h += `<div class="trGrp" title="Son ~2-4 dakikada %0,4-4 yükselen, 24 sa hacmi 500 B$ üstü Midas coinleri. Sinyal değil, bakılacak aday.">⚡ ŞU AN HIZLANAN · ${T.hiz[0].sn} sn</div>` + T.hiz.map(x => sat(x.b).replace(/<small class="sag [^"]*">[^<]*<\/small>/, `<small class="sag trY">▲ ${fP(x.r*100).slice(1)}</small>`)).join("");
    const hareket = MIDAS.filter(b => T.tik[b] && T.tik[b].v > 3e6 && !T.poz[b] && !T.fav.includes(b)).sort((a, b) => Math.abs(T.tik[b].ch) - Math.abs(T.tik[a].ch)).slice(0, 12);
    if(hareket.length) h += `<div class="trGrp">BUGÜN EN ÇOK OYNAYAN (hacim ≥ 3M$)</div>` + hareket.map(sat).join(""); }
  el.innerHTML = h; }
function seansCiz(){ const el = document.getElementById("trSeans"); if(!el) return; const S = seansDurum(), btc = T.tik.BTC;
  el.innerHTML = S.map(s => `<div class="trSe ${SC[s.d]}" title="${e(s.not)}"><b><i></i>${s.ad}<span class="sl" style="font-weight:500;font-size:11.5px">${String(s.b).padStart(2, "0")}–${String(s.e % 24).padStart(2, "0")}</span><span class="trSeC ${s.d === "acik" ? "trY" : s.d === "kapali" ? "trK" : "trT"}">${s.d === "acik" ? "AÇIK" : s.d === "kapaniyor" ? "KAPANIYOR" : s.d === "yakinda" ? "YAKINDA" : "KAPALI"}</span></b><small>${s.ys}</small></div>`).join("")
    + `<div class="trUstB"><small class="sl">BTC · USDT/TL</small><b class="mono">${btc ? "$" + Math.round(btc.f).toLocaleString("tr-TR") : "—"} <span class="${renk(btc?.ch)}" style="font-size:12px">${fP(btc?.ch)}</span></b><small class="mono">${T.kur ? T.kur.toFixed(2).replace(".", ",") + " ₺" : "—"}</small></div>`; }

async function detayYukle(b){ const D = T.d = { b, yuk:true, acilis:Date.now(), isl:[] }; detayCiz();
  try{ const [M, Df] = await Promise.all([mumlar(b), defter(b).catch(() => null)]); if(T.d !== D) return;
    D.M = M; D.def = Df; D.f = M.at(-1)?.c; D.kar = seansKarne(M); D.X = [Df && HKC.defterOzet(Df.b, Df.a)].filter(Boolean); D.K5 = await HKC.mumlar(b, !T.gate.has(b)); if(T.d !== D) return; D.k5T = Date.now(); planHesap(D);
    try{ if(!T.gate.has(b)){ const [k, ag] = await Promise.all([J(`${BN}/klines?symbol=${b}USDT&interval=1m&limit=60`), J(`${BN}/aggTrades?symbol=${b}USDT&limit=1000`).catch(() => [])]);
        const a = k.reduce((s, x) => s + +x[10], 0), t = k.reduce((s, x) => s + +x[7], 0); D.taban60 = t ? { p:a/t*100, t } : null;
        for(const x of ag) D.isl.push({ t:+x.T, q:+x.p*+x.q, al:!x.m }); }
      else { const tr = await J(`${GT}/spot/trades?currency_pair=${b}_USDT&limit=1000`); for(const x of tr) D.isl.push({ t:+x.create_time_ms || +x.create_time*1000, q:+x.price*+x.amount, al:x.side === "buy" }); }
      D.isl.sort((x, y) => x.t - y.t); D.kapsam = D.isl.length ? (Date.now() - D.isl[0].t)/60e3 : 0; }catch(err){}
    D.yuk = false; detayCiz(); grafikCiz(); canliAc(b); }
  catch(err){ D.yuk = false; D.hata = String(err?.message || err); detayCiz(); } }
async function defterTazele(){ const D = T.d; if(!D || D.yuk) return; try{ const x = await defter(D.b); if(T.d === D){ D.def = x; const o = HKC.defterOzet(x.b, x.a); if(o) D.X = [...(D.X || []), o].slice(-5); if(Date.now() - (D.k5T || 0) > 60000){ D.k5T = Date.now(); const k = await HKC.mumlar(D.b, !T.gate.has(D.b)); if(k?.length > 100) D.K5 = k; } planHesap(D); } }catch(err){} }
/* secili coinin plani: taramayla ayni cekirdek, bu sayfada ust uste okunan defterlerle */
function planHesap(D){ if(!D.K5 || D.K5.length < 100) return; const g = HKC.grafik(D.K5), a = akis(D).s15?.p, bn = !T.gate.has(D.b), v = D.K5.slice(-3).reduce((s, k) => s + k.v, 0), a15 = bn && v ? D.K5.slice(-3).reduce((s, k) => s + k.a, 0)/v : (a ?? 0)/100;
  D.h = g.h; D.R = HKC.degerlendir({ b:D.b, bn, ...g }, D.X || [], a15, minKar()); }

function detayCiz(){ const el = document.getElementById("trOrta"), sg = document.getElementById("trSag"); if(!el || !sg) return; const D = T.d, b = T.sec;
  const yil = T.fav.includes(b);
  if(!D || D.yuk){ el.innerHTML = `<div class="trKutu"><div class="trBas"><h2>${e(b)}</h2><span class="trYil ${yil ? "on" : ""}" onclick="TRP.fav_('${e(b)}')">★</span></div><div class="sl">Veri yükleniyor…</div></div>`; sg.innerHTML = ""; return; }
  if(D.hata){ el.innerHTML = `<div class="trKutu"><div class="trBas"><h2>${e(b)}</h2></div><div class="trK">Veri alınamadı: ${e(D.hata)}. ${T.gate.has(b) ? "Bu coin Binance'te yok, Gate'ten okunuyor; Gate bu cihazdan engelli olabilir." : ""}</div></div>`; sg.innerHTML = ""; return; }
  el.innerHTML = `<div class="trKutu"><div class="trBas"><h2>${e(b)}</h2><span class="trYil ${yil ? "on" : ""}" title="takibe al / çıkar" onclick="TRP.fav_('${e(b)}')">★</span>
      <span class="trFi mono" id="trFiyat">${fTL(tl(D.f))}</span><span id="trDeg" class="${renk(T.tik[b]?.ch)}">${fP(T.tik[b]?.ch)} 24 sa</span><small class="sl">${T.gate.has(b) ? "Gate" : "Binance"} · USDT × kur</small></div>
      <div id="trKarar"></div><div id="trKararB"></div><div class="trTf">${TF.map(([k, ad]) => `<button class="${T.tf === k ? "on" : ""}" onclick="TRP.tf_('${k}')">${ad}</button>`).join("")}<span class="sl">tekerlek: yakınlaştır · sürükle: geçmiş · <span style="color:#f6bb66">─</span> EMA20 <span style="color:#7aa2ff">─</span> EMA50</span></div><div id="trGrafik"></div><div class="trNot">Çizgiler: <span class="trY">yeşil = giriş</span>, <span class="trT">turuncu = hedef</span>, <span class="trK">kırmızı = stop</span>, beyaz kesik = senin maliyetin.</div></div>
    ${kat("karne", "Seans karnesi · son 14 gün", "hangi saatlerde yükselmiş / düşmüş", `<div id="trKarne"></div>`)}
    ${kat("defter", "İşlem defterim", "komisyon düşülmüş gerçek sonuçlar", `<div id="trDefterim"></div><div class="trTah" style="margin-top:8px"><button onclick="TRP.yedekAl()">⬇ Yedeği indir</button><button onclick="TRP.yedekYukle()">⬆ Yedek yükle</button></div>`)}`;
  sg.innerHTML = `<div class="trKutu"><h3>Pozisyonum</h3><div id="trPoz"></div></div>
    <div class="trKutu"><h3>Plan <small class="sl" id="trRR"></small></h3><div id="trPlan"></div></div>
    <div class="trKutu"><h3>Canlı alım-satım akışı <small class="sl" id="trCanliD">bağlanıyor…</small></h3><div id="trHistK"></div><div id="trAkis"></div><div id="trKore" class="trKr"></div></div>
    <div class="trKutu"><h3>Emir defteri <small class="sl">kim nerede bekliyor</small></h3><div id="trDefter"></div></div>`;
  karneCiz(); pozCiz(); defterimCiz(); canliCiz(); }

function zamanlama(D){ const S = D.kar.saat, w = 3; let en = null, ek = null;
  for(let i = 0; i < 24; i++){ let t = 0; for(let j = 0; j < w; j++) t += S[(i + j) % 24].r; if(!en || t < en.t) en = { i, t }; if(!ek || t > ek.t) ek = { i, t }; }
  const gunAd = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"], G = {};
  for(const m of D.M){ const tr = new Date(m.t + 3*3600e3), key = tr.toISOString().slice(0, 10); (G[key] = G[key] || { g:tr.getUTCDay(), r:0 }).r += Math.log(m.c/m.o); }
  const gun = Array.from({ length:7 }, () => []); Object.values(G).forEach(x => gun[x.g].push((Math.exp(x.r) - 1)*100));
  const ort = a => a.length ? a.reduce((x, y) => x + y, 0)/a.length : null, GL = gun.map((a, i) => ({ i, o:ort(a), n:a.length })).filter(x => x.n >= 3).sort((a, b) => b.o - a.o);
  const sa = i => `${String(i).padStart(2, "0")}:00–${String((i + w) % 24).padStart(2, "0")}:00`;
  return { giris:{ s:sa(en.i), r:(Math.exp(en.t/100) - 1)*100 }, cikis:{ s:sa(ek.i), r:(Math.exp(ek.t/100) - 1)*100 }, iyi:GL[0], kotu:GL.at(-1), gunAd, hafta:Math.max(...gun.map(a => a.length)) }; }
function karneCiz(){ const el = document.getElementById("trKarne"), D = T.d; if(!el || !D?.kar) return; const h = Math.floor(trS()), simdi = seansOf(h), mx = Math.max(...D.kar.saat.map(x => x.q)) || 1; const Z = zamanlama(D);
  el.innerHTML = `<div class="trZaman"><div><small>🟢 Giriş için en ucuz 3 saat (14 gün ort.)</small><b>${Z.giris.s}</b> <span class="${renk(Z.giris.r)}">${fP(Z.giris.r)}</span></div>
      <div><small>🎯 Çıkış için en güçlü 3 saat (14 gün ort.)</small><b>${Z.cikis.s}</b> <span class="${renk(Z.cikis.r)}">${fP(Z.cikis.r)}</span></div>
      ${Z.iyi ? `<div><small>📅 Haftanın günü (${Z.hafta} haftalık veri)</small><b class="trY">${Z.gunAd[Z.iyi.i]}</b> <span class="${renk(Z.iyi.o)}">${fP(Z.iyi.o)}</span> · <b class="trK">${Z.gunAd[Z.kotu.i]}</b> <span class="${renk(Z.kotu.o)}">${fP(Z.kotu.o)}</span></div>` : ""}</div>
    <table class="trT"><thead><tr><th>Seans (TR)</th><th>14 gün toplam</th><th>Hacim payı</th><th>Yeşil gün</th></tr></thead><tbody>${D.kar.S.map(s => `<tr class="${s.k === simdi ? "simdi" : ""}"><td><b>${s.ad}</b> <small class="sl">${String(s.b).padStart(2, "0")}–${String(s.e % 24).padStart(2, "0")}${s.k === simdi ? " · ŞİMDİ" : ""}</small></td><td class="${renk(s.getiri)}"><b>${fP(s.getiri)}</b></td><td>%${s.hacim.toFixed(0)}</td><td>%${s.yesil.toFixed(0)}</td></tr>`).join("")}</tbody></table>
    <div class="trSaat">${D.kar.saat.map(x => `<div class="${x.h === h ? "simdi" : ""}" title="${String(x.h).padStart(2, "0")}:00 · ort. hacim ${fM(x.q)} $ · ort. getiri ${fP(x.r)}" style="height:${Math.max(3, x.q/mx*100)}%;background:${x.r >= 0 ? "rgba(61,214,140,.75)" : "rgba(240,97,109,.75)"}"></div>`).join("")}</div>
    <div class="trSaatE">${D.kar.saat.map(x => `<span>${x.h % 3 === 0 ? x.h : ""}</span>`).join("")}</div>
    <div class="trNot">Çubuk yüksekliği = o saatteki ortalama işlem hacmi, renk = o saatte ortalama yükseldi (yeşil) / düştü (kırmızı). 14 gün kısa bir dönem: tek bir sert gün tabloyu boyayabilir, zamanlama ipucu olarak kullan.</div>`; }

function pozCiz(){ const el = document.getElementById("trPoz"); if(!el) return; const b = T.sec, p = T.poz[b], y = v => v ? String(v).replace(".", ",") : "";
  el.innerHTML = `<div class="trPoz"><label>Adet<input id="trAdet" inputmode="decimal" value="${y(p?.adet)}"></label><label>Alış fiyatı ₺<input id="trMal" inputmode="decimal" value="${y(p?.maliyet)}"></label><label>Kâr al tetik ₺<input id="trHedef" inputmode="decimal" value="${y(p?.hedef)}"></label><label>Zarar durdur tetik ₺<input id="trStop" inputmode="decimal" value="${y(p?.stop)}"></label></div>
    <button class="trBtn" style="margin-top:8px;width:100%" onclick="TRP.pozKaydet()">${p ? "Güncelle" : "Aldım"}</button>
    ${p ? `<div id="trPozDurum" style="margin-top:10px"></div><div class="trPozA"><label class="sl" style="font-size:11.5px">Satış fiyatı ₺<br><input id="trSat" inputmode="decimal" value="${y(p.goruldu === "stop" ? HKC.yuv(p.stop*0.998) : p.goruldu === "hedef" ? HKC.yuv(p.hedef*0.9985) : "")}"></label><button class="trBtn g" onclick="TRP.sattim()">Sattım, deftere yaz</button><a class="sl" style="cursor:pointer;font-size:12px" onclick="TRP.pozSil()">yanlış girdim, sil</a></div>` : `<div class="trNot">Midas'ta aldıktan sonra yaz. Kâr al ve zarar durdur kutusunu boş bırakırsan plandaki seviyeler yazılır; emirleri Midas'a yine sen girersin.</div>`}`; }

function canliCiz(){ const D = T.d; if(!D || D.yuk || D.hata || !D.M) return; const b = D.b, f = D.f;
  const fi = document.getElementById("trFiyat"); if(fi) fi.textContent = fTL(tl(f));
  if(Date.now() - (T.defSaat || 0) > ((D.X?.length || 0) < 4 ? 8000 : 20000)){ T.defSaat = Date.now(); if(Date.now() - D.acilis > 6000) defterTazele(); }
  // derin defter (REST) + canli ust kademeler (WS) birlesimi
  const base = D.def || { a:[], b:[] }; let DF = base; if(D.top){ const mx = D.top.a.at(-1)?.[0] ?? 0, mn = D.top.b.at(-1)?.[0] ?? Infinity; DF = { a:[...D.top.a, ...base.a.filter(([p]) => p > mx)], b:[...D.top.b, ...base.b.filter(([p]) => p < mn)] }; }
  const dv = duvarlar(DF, f), A = akis(D), r = D.R, p = T.poz[b], fT = tl(f), pl = r ? { giris:p ? null : r.gir, stop:p?.stop ? null : r.stop, h1:p?.hedef ? null : r.hed } : {};
  const TY = teyit(D, f);
  const capraz = D.gx?.f && Date.now() - D.gx.t < 150e3 && Math.abs(D.gx.f/f - 1) < .1 ? (D.gx.f/f - 1)*100 : null, riskli = (capraz != null && Math.abs(capraz) > 1.8) || (TY.makas != null && TY.makas > .004);
  D.dvIlk = D.dvIlk || {};
  for(const w of [...dv.alis, ...dv.satis]){ const key = w.p.toPrecision(4); if(!D.dvIlk[key]) D.dvIlk[key] = Date.now(); w.yas = (Date.now() - D.dvIlk[key])/60e3; w.ilk = D.dvIlk[key] - D.acilis < 30e3; }
  const yas = w => `<small class="sl" title="bu sayfayı açtığından beri görülüyor">${w.yas < 1 ? "yeni" : (w.ilk ? "≥" : "") + Math.round(w.yas) + " dk"}</small>`;
  // 10 sn serit (son 5 dk): yesil yukari agresif alis, kirmizi asagi agresif satis
  const hk = document.getElementById("trHistK"); if(hk){ const adim = T.serit === 1 ? 2000 : 10000, son = Math.floor(Date.now()/adim), B = Array.from({ length:30 }, () => [0, 0]);
    for(const x of D.isl){ const i = 29 + Math.floor(x.t/adim) - son; if(i >= 0 && i < 30) B[i][x.al ? 0 : 1] += x.q; }
    const tepe = Math.max(1, ...B.flat()), saat = t => new Date(t).toLocaleTimeString("tr-TR", { hour:"2-digit", minute:"2-digit", second:"2-digit" });
    hk.innerHTML = `<div class="trHist">${B.map(([a, s], i) => `<div title="${saat((son + i - 29)*adim)} · alış ${fM(a)} $ / satış ${fM(s)} $"><i style="--h:${a/tepe*100}%"></i><em style="--h:${s/tepe*100}%"></em></div>`).join("")}</div><div class="trHistE"><span>${T.serit === 1 ? "1 dk" : "5 dk"} önce</span><span><a style="cursor:pointer" onclick="TRP.serit_(${T.serit === 1 ? 5 : 1})">${T.serit === 1 ? "her çubuk 2 sn · 5 dk'ya geç" : "her çubuk 10 sn · 1 dk'ya geç"}</a> · yeşil alış ▲ kırmızı satış ▼</span><span>şimdi</span></div>`; }
  // tazelik kilidi: son islem / baglanti / kur bayatsa karar verilmez
  const sonSn = D.sonT ? (Date.now() - D.sonT)/1000 : null, wsAcik = T.ws && T.ws.readyState === 1, kurBayat = Date.now() - (T.tikT || 0) > 8*60e3;
  const bayat = !wsAcik || kurBayat || (sonSn == null ? Date.now() - D.acilis > 45000 : sonSn > (T.gate.has(b) ? 120 : 45));
  // akis
  const ak = document.getElementById("trAkis"); if(ak){ const k = x => x ? `<b class="${x.p >= 55 ? "trY" : x.p <= 45 ? "trK" : ""}">%${x.p.toFixed(0)}</b><small>${fM(x.t)} $</small>` : `<b class="sl">—</b><small>işlem yok</small>`;
    const k60 = A.s60 === D.taban60 || (D.kapsam || 0) >= 58 ? "60 dk" : `60 dk <span title="ilk veri ${Math.round(D.kapsam || 0)} dk öncesine kadar">*</span>`;
    ak.innerHTML = `<div class="trAk"><div><small>1 dk</small>${k(A.s1)}</div><div><small>5 dk</small>${k(A.s5)}</div><div><small>15 dk</small>${k(A.s15)}</div><div><small>${k60}</small>${k(A.s60)}</div></div>
      <div class="trTey ${TY.al ? "y" : TY.sat ? "k" : ""}"><b>${!TY.yeter ? "Teyit için veri yetersiz" : TY.al ? "✅ ALICI TEYİDİ VAR" : TY.sat ? "🔻 SATICI TEYİDİ" : "Teyit yok · kararsız"}</b><small>1 dk ${TY.n1} işlem · ${fM(TY.t1)}$ (gereken ${fM(TY.esik)}$) · makas ${TY.makas == null ? "—" : "%" + (TY.makas*100).toFixed(2).replace(".", ",")} · alıcı 1 dk ${TY.r1 == null ? "—" : "%" + Math.round(TY.r1*100)} / 5 dk ${TY.r5 == null ? "—" : "%" + Math.round(TY.r5*100)}${capraz != null ? ` · Gate farkı <span class="${Math.abs(capraz) > 1.8 ? "trK" : ""}">${fP(capraz)}</span>` : ""}</small></div>
      <div class="trNot">Yüzde = agresif ALIM payı (piyasadan alan / toplam işlem). %55 üstü alıcılar baskın, %45 altı satıcılar. Teyit: 1 dk'da ≥8 işlem ve yeterli tutar, makas ≤ %0,4, alıcı payı 1 dk ≥ %56 ve 5 dk ≥ %52.</div>
      ${A.buyuk.length ? `<div style="margin-top:6px;font-size:12.5px">Son 15 dk en büyük işlemler: ${A.buyuk.map(x => `<span class="${x.al ? "trY" : "trK"}">${x.al ? "▲" : "▼"} ${fM(x.q)}$</span>`).join(" · ")}</div>` : ""}`;
    const cd = document.getElementById("trCanliD"); if(cd){ cd.textContent = !wsAcik ? "bağlantı yok" : sonSn == null ? "● canlı · işlem bekleniyor" : `● canlı · son işlem ${sonSn < 60 ? Math.round(sonSn) + " sn" : Math.round(sonSn/60) + " dk"} önce`; cd.className = bayat ? "trK" : "trY"; } }
  // defter
  const df = document.getElementById("trDefter"); if(df){ const bar = (a, s) => { const t = a + s; return `<div class="trBar"><div style="width:${t ? a/t*100 : 50}%"></div></div>`; };
    const row = (ad, a, s) => `<div style="display:grid;grid-template-columns:52px 1fr 90px;gap:8px;align-items:center;margin:4px 0;font-size:12.5px"><span class="sl">${ad}</span>${bar(a, s)}<span class="mono" style="text-align:right"><span class="trY">${fM(tl(a))}</span> / <span class="trK">${fM(tl(s))}</span> ₺</span></div>`;
    df.innerHTML = row("±%1", dv.b1, dv.a1) + row("±%3", dv.b3, dv.a3) + row("±%5", dv.b5, dv.a5)
      + `<div class="trDv" style="margin-top:8px"><div><small class="trY">ALICI DUVARLARI (aşağıda)</small><ul>${dv.alis.map(w => `<li><span class="mono">${fTL(tl(w.p))}</span><span class="sl">${fP((w.p/f - 1)*100)}</span><b class="mono">${fM(tl(w.v))} ₺</b>${yas(w)}</li>`).join("") || "<li class='sl'>yok</li>"}</ul></div>
        <div><small class="trK">SATICI DUVARLARI (yukarıda)</small><ul>${dv.satis.map(w => `<li><span class="mono">${fTL(tl(w.p))}</span><span class="sl">${fP((w.p/f - 1)*100)}</span><b class="mono">${fM(tl(w.v))} ₺</b>${yas(w)}</li>`).join("") || "<li class='sl'>yok</li>"}</ul></div></div>
      <div class="trNot">Yeşil/kırmızı çubuk: fiyatın o kadar yakınında bekleyen alış / satış emirlerinin oranı. Duvarlar her an çekilebilir; kalıcılığına bak (20 sn'de bir yenilenir).</div>`; }
  // plan + karar: tek kaynak HKC.degerlendir (tarama ile ayni)
  const E = r ? emirHesap(r) : null, uz = r ? f/r.gir - 1 : null, kasa = T.ayar.kasa > 0, uzN = uzakMi(b), hbr = haberOk(b), eks = r ? eksikYaz(r) : [], hik = D.h && D.h !== "HIKAYE-YOK", az = kasa && E && E.kar < T.ayar.min;
  const pe = document.getElementById("trPlan"); if(pe){ const sat = (ad, v, cls, not) => `<span class="${cls}">${ad}</span><b class="mono ${cls}">${fTL(v)}</b><span class="sl">${fP((v/(p ? p.maliyet : E.g) - 1)*100)}${not ? " · " + not : ""}</span>`;
    const pl0 = p ? `<div class="trSev">${p.hedef ? sat("Kâr al", p.hedef, "trY", "net " + tlN(HKC.net(p.adet, p.maliyet, p.hedef*0.9985))) : ""}${sat("Başabaş", p.maliyet*(1 + HKC.KOM)/(1 - HKC.KOM), "", "komisyon dahil")}${p.stop ? sat("Zarar durdur", p.stop, "trK", "net " + tlN(HKC.net(p.adet, p.maliyet, p.stop*0.996))) : ""}</div><div class="trNot">Stop yukarı çekilebilir, aşağı çekilmez. Kâr al ile zarar durduru hedefe varmadan birlikte yenile.</div>`
      : !r ? `<div class="sl">${(D.X?.length || 0) < 3 ? `Duvarlar izleniyor (${D.X?.length || 0}/3)…` : "Yakında belirgin alıcı duvarı yok, plan çıkmıyor."}</div>`
      : `<div class="trSev">${sat("Hedef", E.hT, "trY", r.tavan ? "coinin normal oynaklığı" : "satış duvarının önü")}${sat("Giriş", E.g, "trT", "alıcı duvarının önü")}${sat("Stop", E.sT, "trK", "duvarın ve dibin arkası")}</div>
        <ul class="trKr6">${r.S.map(x => `<li class="${x[1] ? "trY" : "trK"}">${x[1] ? "✓" : "✗"} <span style="color:var(--yazi)">${HKC.KRITER[x[0]]}</span></li>`).join("")}</ul>
        ${kasa && r.p === 6 && !uzN && !az ? (() => { const k = v => { const y = fTL(v).replace(" ₺", ""); return `<button onclick="TRP.kopya('${y.replace(/\./g, "")}')" title="kopyala">${y}</button>`; };
          return `<div class="trEm"><b>Midas emirleri</b><small>tetik</small><small>limit</small><span>Alış · ${tlD(E.tutar)}</span><span></span>${k(E.g)}<span class="trY">Kâr al · ${tlN(E.kar)}</span>${k(E.hT)}${k(E.hL)}<span class="trK">Zarar durdur · ${tlN(E.zarar)}</span>${k(E.sT)}${k(E.sL)}</div>`; })() : ""}`;
    if(pe.dataset.h !== pl0){ pe.dataset.h = pl0; pe.innerHTML = pl0; }
    const rr = document.getElementById("trRR"); if(rr) rr.textContent = p ? "pozisyondasın" : r ? `${r.p}/6 şart` : ""; }
  // pozisyon durumu + karar
  const sz = seansDurum().find(s => s.d === "acik" || s.d === "kapaniyor"), sk = D.kar?.S.find(s => s.k === sz?.k);
  let kr = { c:"n", m:"", a:"" }; const s15 = A.s15?.p, s60 = A.s60?.p, akisYaz = s15 != null ? `Alıcı 15 dk %${s15.toFixed(0)}${s60 != null ? `, 60 dk %${s60.toFixed(0)}` : ""}.` : "";
  if(p){ const n = HKC.net(p.adet, p.maliyet, fT), pd = document.getElementById("trPozDurum"); if(pd) pd.innerHTML = `<div class="trSev"><span>Değer</span><b class="mono">${tlD(fT*p.adet)}</b><span></span><span>Şimdi satsan net</span><b class="mono ${renk(n)}">${tlN(n)}</b><span class="sl">komisyon düşüldü</span></div>`;
    kr = { ...pozDurum(b, p, fT) }; kr.a += " " + akisYaz; if(TY.sat && kr.c === "y" && !p.goruldu) kr.a += " Satıcılar öne geçti, plan henüz bozulmadı."; }
  else if(uzN) kr = { c:"k", m:"⛔ UZAK DUR", a:e(uzN) };
  else if(Object.keys(T.poz).length) kr = { c:"n", m:"⏸️ BEKLE · açık pozisyonun var", a:`Tek pozisyon kuralı: önce ${e(Object.keys(T.poz).join(", "))}.` };
  else if(!r) kr = { c:"n", m:(D.X?.length || 0) < 3 ? "⏳ Tahta okunuyor" : "⏸️ BEKLE · plan çıkmıyor", a:(D.X?.length || 0) < 3 ? "Duvarların yerinde durup durmadığına bakılıyor, yarım dakika sürer." : "Fiyatın altında tutunacak belirgin alıcı duvarı yok." };
  else if(!hik) kr = { c:"n", m:"⏸️ BEKLE · hikâye yok", a:`Ne sert düşüp tutunmuş, ne dipte bekliyor, ne de hacimle gidiyor. ${akisYaz}` };
  else if(r.p < 6) kr = { c:"n", m:`⏸️ BEKLE · ${6 - r.p} şart eksik`, a:`Eksik: ${eks.join(", ").toLocaleLowerCase("tr")}. ${akisYaz}` };
  else if(r.hx < 0.5) kr = { c:"n", m:"⏸️ BEKLE · hacim zayıf", a:`Son 1 saatin hacmi normalin ${r.hx.toFixed(1).replace(".", ",")} katı. ${akisYaz}` };
  else if(riskli) kr = { c:"t", m:"⏸️ BEKLE · fiyat güvenilmez", a:capraz != null && Math.abs(capraz) > 1.8 ? `Gate ile fark ${fP(capraz)}: Midas fiyatını kontrol et.` : `Alış-satış arası %${(TY.makas*100).toFixed(2).replace(".", ",")} açık, kayma yersin.` };
  else if(!kasa) kr = { c:"t", m:"🟡 ADAY · kasanı yaz", a:"Yukarıya kasanı yazınca tutar ve net kâr hesaplanır." };
  else if(az) kr = { c:"n", m:"⏸️ BEKLE · kâr az", a:`Hedefte net ${tlN(E.kar)}, sınırın ${tlD(T.ayar.min)}.` };
  else if(uz > 0.01) kr = { c:"t", m:`⏸️ BEKLE · giriş ${fTL(E.g)}`, a:`Fiyat girişin %${(uz*100).toFixed(1).replace(".", ",")} üstünde. Kovalamak yok; gelirse bizim, gelmezse alana hayırlı olsun.` };
  else if(!hbr) kr = { c:"t", m:"🟡 ADAY · önce haberine bak", a:"Tahta temiz. Hack, listeden çıkma ya da kilit açılımı yoksa \"Temiz\" de, AL emri açılır.", b:`<div class="trTah"><button onclick="TRP.haberAc('${e(b)}')">📰 Haberine bak</button><button onclick="TRP.haberOk('${e(b)}')">Temiz</button><button onclick="TRP.uzakYaz('${e(b)}')">Kötü</button></div>` };
  else kr = { c:"y", m:`🟢 AL · ${e(b)} · ${fTL(E.g)} · ${tlD(E.tutar)}`, a:`Hedef ${fTL(E.hT)} (net ${tlN(E.kar)}) · stop ${fTL(E.sT)} (net ${tlN(E.zarar)}). ${akisYaz} Emirler Plan kutusunda.` };
  if(bayat) kr = { c:"n", m:"⏸ VERİ BAYAT · karar yok", a:!wsAcik ? "Canlı bağlantı kurulamadı; yeniden deneniyor." : kurBayat ? "USDT/TL kuru 8 dakikadan eski." : `Son işlem ${sonSn == null ? "henüz gelmedi" : Math.round(sonSn) + " sn önce"}. Eski veriyle yön gösterilmez; taze işlem bekleniyor.` };
  const kk = document.getElementById("trKarar"); if(kk) kk.innerHTML = `<div class="trKarar ${kr.c}">${kr.m}<small>${kr.a}${sk && !bayat ? ` · Şimdi ${sk.ad} seansı: bu coinde 14 günde ${fP(sk.getiri)}, hacmin %${sk.hacim.toFixed(0)}'i.` : ""}</small></div>`;
  const kb = document.getElementById("trKararB"), kbH = bayat ? "" : kr.b || ""; if(kb && kb.dataset.h !== kbH){ kb.dataset.h = kbH; kb.innerHTML = kbH; }
  ["trPlan", "trDefter"].forEach(id => document.getElementById(id)?.classList.toggle("trBayat", bayat));
  if(Date.now() - (D.krT || 0) > 60000){ D.krT = Date.now(); korePrim(D); } koreCiz(D);
  // grafik canli mum + cizgiler
  if(T.ser && T.gm?.length){ const sn = TF_SN[T.tf], m = T.gm.at(-1), t = Math.floor(Date.now()/1000/sn)*sn; const kv = tl(f); try{ const son = T.sonMum && T.sonMum.time === t ? T.sonMum : { time:t, open:tl(m.t/1000 === t ? m.o : m.c), high:kv, low:kv, close:kv };
    son.high = Math.max(son.high, kv); son.low = Math.min(son.low, kv); son.close = kv; T.sonMum = son; T.ser.update(son); }catch(err){}
    cizgiler(pl); } }
let LWP = null;
function lw(){ if(window.LightweightCharts) return Promise.resolve(); return LWP = LWP || new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://unpkg.com/lightweight-charts@4.1.3/dist/lightweight-charts.standalone.production.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
async function tfVeri(D, tf){ D.tfv = D.tfv || {}; const c = D.tfv[tf]; if(c && Date.now() - c.t < 45000) return c.L; if(tf === "60" && D.M) return D.M.slice(-300);
  const iv = { "1":"1m", "5":"5m", "15":"15m", "60":"1h", "240":"4h", "1440":"1d" }[tf];
  const L = T.gate.has(D.b) ? (await J(`${GT}/spot/candlesticks?currency_pair=${D.b}_USDT&interval=${iv}&limit=300`)).map(x => ({ t:+x[0]*1000, q:+x[1], c:+x[2], h:+x[3], l:+x[4], o:+x[5] }))
    : (await J(`${BN}/klines?symbol=${D.b}USDT&interval=${iv}&limit=300`)).map(x => ({ t:+x[0], o:+x[1], h:+x[2], l:+x[3], c:+x[4], q:+x[7] }));
  D.tfv[tf] = { t:Date.now(), L }; return L; }
const emaHesap = (a, n) => { let e = a[0]; return a.map(v => e += (v - e)*2/(n + 1)); };
async function grafikCiz(){ const el = document.getElementById("trGrafik"), D = T.d; if(!el || !D?.M) return; try{ await lw(); }catch(err){ el.innerHTML = `<div class="sl" style="padding:20px">Grafik kütüphanesi yüklenemedi</div>`; return; }
  let L; try{ L = (await tfVeri(D, T.tf)).filter(m => m.t <= Date.now()); }catch(err){ L = D.M.slice(-300); T.tf = "60"; } if(T.d !== D) return; T.gm = L;
  const trSaat = t => new Date((t + 3*3600)*1000), iki = n => String(n).padStart(2, "0");
  el.innerHTML = ""; const ch = LightweightCharts.createChart(el, { autoSize:true, layout:{ background:{ color:"#202229" }, textColor:"#a1a5b3" }, grid:{ vertLines:{ color:"#272a32" }, horzLines:{ color:"#272a32" } }, rightPriceScale:{ borderColor:"#30323b" },
    timeScale:{ borderColor:"#30323b", timeVisible:true, tickMarkFormatter:(t, tip) => { const d = trSaat(t); return tip >= 3 ? `${iki(d.getUTCHours())}:${iki(d.getUTCMinutes())}` : `${d.getUTCDate()} ${["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"][d.getUTCMonth()]}`; } },
    localization:{ priceFormatter:v => fTL(v).replace(" ₺", ""), timeFormatter:t => trSaat(t).toISOString().slice(5, 16).replace("T", " ") } });
  const ser = ch.addCandlestickSeries({ upColor:"#44e1af", downColor:"#ff505e", borderVisible:false, wickUpColor:"#44e1af", wickDownColor:"#ff505e" });
  ser.setData(L.map(m => ({ time:m.t/1000, open:tl(m.o), high:tl(m.h), low:tl(m.l), close:tl(m.c) })));
  const v = ch.addHistogramSeries({ priceFormat:{ type:"volume" }, priceScaleId:"v", lastValueVisible:false, priceLineVisible:false }); ch.priceScale("v").applyOptions({ scaleMargins:{ top:0.82, bottom:0 } }); v.setData(L.map(m => ({ time:m.t/1000, value:m.q, color:m.c >= m.o ? "rgba(68,225,175,.35)" : "rgba(255,80,94,.35)" })));
  const kap = L.map(m => tl(m.c)), e20 = emaHesap(kap, 20), e50 = emaHesap(kap, 50);
  ch.addLineSeries({ color:"#f6bb66", lineWidth:1, priceLineVisible:false, lastValueVisible:false, crosshairMarkerVisible:false }).setData(L.map((m, i) => ({ time:m.t/1000, value:e20[i] })));
  ch.addLineSeries({ color:"#7aa2ff", lineWidth:1, priceLineVisible:false, lastValueVisible:false, crosshairMarkerVisible:false }).setData(L.map((m, i) => ({ time:m.t/1000, value:e50[i] })));
  T.ch = ch; T.ser = ser; T.cz = []; T.sonMum = null; try{ ch.timeScale().setVisibleLogicalRange({ from:Math.max(0, L.length - 120), to:L.length + 4 }); }catch(err){ ch.timeScale().fitContent(); } }
function cizgiler(pl){ if(!T.ser) return; const p = T.poz[T.sec]; const key = [pl.giris, pl.stop, pl.h1, p?.maliyet, p?.hedef, p?.stop].map(x => x ? x.toPrecision(4) : "").join("|"); if(key === T.czKey) return; T.czKey = key;
  (T.cz || []).forEach(l => { try{ T.ser.removePriceLine(l); }catch(err){} }); T.cz = [];
  const add = (v, c, t, st = 0) => { if(!v) return; T.cz.push(T.ser.createPriceLine({ price:v, color:c, lineWidth:1, lineStyle:st, axisLabelVisible:true, title:t })); };
  add(tl(pl.giris), "#3DD68C", "giriş", 2); add(tl(pl.stop), "#F0616D", "stop", 2); add(tl(pl.h1), "#F5A524", "hedef", 2); if(p){ add(p.maliyet, "#E6E7EA", "maliyetim", 1); add(p.hedef, "#F5A524", "kâr al"); add(p.stop, "#F0616D", "zarar durdur"); } }

/* ---------- eylemler ---------- */
T.sec_ = b => { T.sec = b; LS.yaz("trSec", b); T.ara = ""; const a = document.getElementById("trAraG"); if(a) a.value = ""; canliKapat(); T.ser = null; T.czKey = ""; listeCiz(); avciCiz(); tikGuncelle().then(listeCiz); detayYukle(b); };
T.fav_ = b => { T.fav = T.fav.includes(b) ? T.fav.filter(x => x !== b) : [...T.fav, b]; LS.yaz("trFav", T.fav); listeCiz(); const y = document.querySelector(".trYil"); if(y) y.classList.toggle("on", T.fav.includes(b)); };
/* "12,48" ve "12.48" ikisi de 12,48. Binlik nokta sadece kasa gibi buyuk tutarlarda ("16.028") */
const sayi = (s, fiyat) => { s = String(s ?? "").trim().replace(/\s|₺/g, ""); if(s.includes(",")) return +s.replace(/\./g, "").replace(",", "."); if(!fiyat && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) return +s.replace(/\./g, ""); return +s; };
const kutu = id => sayi(document.getElementById(id)?.value, true), uyar = m => { try{ toast(m); }catch(err){} };
function pozYenile(){ T.czKey = ""; pozCiz(); listeCiz(); rehberCiz(); defterimCiz(); canliCiz(); }
T.pozKaydet = () => { const b = T.sec, a = kutu("trAdet"), m = kutu("trMal"), o = T.poz[b], f = tl(T.d?.f), now = Date.now(); if(!(a > 0) || !(m > 0)) return uyar("Adet ve alış fiyatını gir");
  if(f && (m/f > 3 || f/m > 3) && !confirm(`Alış ${fTL(m)}, şimdiki fiyat ~${fTL(f)}. Doğru mu?`)) return; const R = T.d?.b === b ? T.d.R : null;
  let h = kutu("trHedef"), s = kutu("trStop"); if(!(h > 0) && !o && R && tl(R.hed) > m) h = HKC.yuv(tl(R.hed)); if(!(s > 0) && !o && R && tl(R.stop) < m) s = HKC.yuv(tl(R.stop)); h = h > 0 ? h : null; s = s > 0 ? s : null;
  if(h && s && h <= s) return uyar("Kâr al, zarar durdurun üstünde olmalı"); if(o?.stop && s && s < o.stop && !confirm(`Stop aşağı çekilmez: ${fTL(o.stop)} yerine ${fTL(s)} yazıyorsun. Sadece yazım hatasını düzeltiyorsan devam et.`)) return;
  const yeni = !o || o.hedef !== h || o.stop !== s; T.poz[b] = { ...(o || {}), adet:a, maliyet:m, hedef:h, stop:s, t:o?.t || now, g:now, kur:o?.kur || T.kur, ilkH:o?.ilkH || h, ilkS:o?.ilkS || s, et:yeni ? now : o.et, goruldu:yeni ? null : o.goruldu };
  if(!o && T.ayar.kasa > 0 && a*m > T.ayar.kasa*1.01) uyar("Bu alış kasandan büyük, kasayı güncelle"); kaydet(); pozYenile(); };
T.sattim = () => { const b = T.sec, p = T.poz[b], c = kutu("trSat"), now = Date.now(); if(!p) return; if(!(c > 0)) return uyar("Midas'taki satış fiyatını yaz"); if((c/p.maliyet > 2 || p.maliyet/c > 2) && !confirm(`Satış ${fTL(c)}, alış ${fTL(p.maliyet)}. Doğru mu?`)) return;
  const net = Math.round(HKC.net(p.adet, p.maliyet, c)*100)/100, neden = p.hedef && c >= p.hedef*0.995 ? "hedef" : p.stop && c <= p.stop*1.002 ? "stop" : "elle";
  T.defter.push({ id:now.toString(36) + b, b, t:p.t, ct:now, giris:p.maliyet, adet:p.adet, cikis:c, hedef:p.hedef, stop:p.stop, ilkH:p.ilkH, ilkS:p.ilkS, kur:p.kur, neden, net, plan:null, g:now }); if(T.ayar.kasa > 0) T.ayar = { ...T.ayar, kasa:Math.round((T.ayar.kasa + net)*100)/100, t:now };
  delete T.poz[b]; T.pozS[b] = now; T.ptT = 0; kaydet(); uyar(`${b} deftere yazıldı: net ${tlN(net)}`); pozYenile(); planTakip(); };
T.pozSil = () => { const b = T.sec; if(!confirm(`${b} pozisyonu deftere yazılmadan silinsin mi?`)) return; delete T.poz[b]; T.pozS[b] = Date.now(); kaydet(); pozYenile(); };
T.kopya = v => { try{ navigator.clipboard.writeText(v).then(() => uyar("Kopyalandı: " + v), () => {}); }catch(err){} };
T.araG = v => { T.ara = v; listeCiz(); };
const TF = [["1", "1 dk"], ["5", "5 dk"], ["15", "15 dk"], ["60", "1 sa"], ["240", "4 sa"], ["1440", "1 gün"]], TF_SN = { "1":60, "5":300, "15":900, "60":3600, "240":14400, "1440":86400 };
T.tf = LS.oku("trTf", "60"); if(!TF_SN[T.tf]) T.tf = "60"; T.serit = LS.oku("trSerit", 5);
T.tf_ = k => { if(!TF_SN[k]) return; T.tf = k; LS.yaz("trTf", k); T.ser = null; T.czKey = ""; document.querySelectorAll(".trTf button").forEach(b => b.classList.toggle("on", b.textContent === TF.find(x => x[0] === k)[1])); grafikCiz(); };
T.serit_ = n => { T.serit = n; LS.yaz("trSerit", n); };
const KAT = LS.oku("trKat", {});
function kat(id, baslik, alt, ic){ return `<details class="trKutu trKat" data-k="${id}" ${(KAT[id] ?? id === "defter") ? "open" : ""} ontoggle="TRP.kat_(this)"><summary><h3>${baslik} <small class="sl">${alt}</small></h3></summary>${ic}</details>`; }
T.kat_ = el => { KAT[el.dataset.k] = el.open; LS.yaz("trKat", KAT); if(el.open){ if(el.dataset.k === "karne") karneCiz(); if(el.dataset.k === "defter") defterimCiz(); } };
/* Kore primi (Upbit / Bithumb KRW): KRW fiyati / USDT-KRW = USDT karsiligi; prim = bunun Binance/Gate fiyatina gore farki */
async function korePrim(D){ const b = D.b; D.kr = D.kr || {};
  if(!T.gate.has(b)) J(`${GT}/spot/tickers?currency_pair=${b}_USDT`, 6000).then(([x]) => { D.gx = x && +x.last > 0 ? { f:+x.last, t:Date.now() } : { yok:true }; }).catch(() => { D.gx = { yok:true }; });
  await Promise.all([["upbit", "https://api.upbit.com/v1/ticker?markets=KRW-" + b + ",KRW-USDT"], ["bithumb", "https://api.bithumb.com/v1/ticker?markets=KRW-" + b + ",KRW-USDT"]].map(async ([ad, u]) => {
    try{ const L = await J(u, 6000), x = L.find(o => o.market === "KRW-" + b), k = L.find(o => o.market === "KRW-USDT"); D.kr[ad] = x && k ? { usd:+x.trade_price/+k.trade_price, t:Date.now() } : { yok:true, t:Date.now() }; }
    catch(err){ D.kr[ad] = { yok:true, t:Date.now() }; } })); }
function koreCiz(D){ const el = document.getElementById("trKore"); if(!el) return; const f = D.f, sat = ad => { const x = D.kr?.[ad]; if(!x) return "…"; if(x.yok || !(f > 0)) return "<span class='sl'>yok</span>"; const p = (x.usd/f - 1)*100; return `<b class="${p > 1 ? "trY" : p < -1 ? "trK" : ""}">${fP(p)}</b>`; };
  el.innerHTML = `<span>🇰🇷 Kore primi</span><span>Upbit ${sat("upbit")}</span><span>Bithumb ${sat("bithumb")}</span><small class="sl" style="flex-basis:100%">Pozitif prim: Kore'de daha pahalı (oradan alım baskısı). Sadece KRW paritesi olan coinlerde görünür; 60 sn'de bir.</small>`; }
const YK = ["trPoz", "trPozS", "trDefter", "trAyar", "trUzak", "trHaber", "trTahmin", "trFav", "trSec", "trTf", "trSerit", "trKat"];
T.yedekAl = () => { const o = { surum:"piyasa-1", t:Date.now(), v:{} }; for(const k of YK){ const x = localStorage.getItem(k); if(x != null) o.v[k] = x; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 1)], { type:"application/json" })); a.download = "piyasa-yedek-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
T.yedekYukle = () => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
  i.onchange = async () => { try{ const o = JSON.parse(await i.files[0].text()); if(o?.surum !== "piyasa-1" || typeof o.v !== "object") throw 0; const ks = Object.keys(o.v).filter(k => YK.includes(k)); ks.forEach(k => JSON.parse(o.v[k]));
      if(!confirm("Yedek bu cihazdaki kayıtlara eklenecek. Devam?")) return; const v = {}; ks.forEach(k => { v[k] = JSON.parse(o.v[k]); });
      birlestir({ ayar:v.trAyar, defter:v.trDefter, uzak:v.trUzak, haber:v.trHaber, pozS:v.trPozS, poz:v.trPoz }); if(Array.isArray(v.trFav)){ T.fav = [...new Set([...T.fav, ...v.trFav])]; LS.yaz("trFav", T.fav); } kaydet(); try{ toast("Yedek yüklendi"); }catch(err){} ekran(); }catch(err){ try{ toast("Bu dosya Piyasa yedeği değil"); }catch(e2){} } }; i.click(); };
/* sekme / pencere gizliyken canli baglanti durur (oyun oynarken yormasin), gorununce yeniden baglanir */
document.addEventListener("visibilitychange", () => { try{ if(document.hidden){ if(T.ws) canliKapat(); } else if(document.getElementById("trSayfa") && T.d && !T.d.yuk && !T.ws){ canliAc(T.d.b); } }catch(err){} });

async function ekran(arg){ if(arg){ const k = String(arg).split(":").pop().toUpperCase(); if(MIDAS.includes(k) || T.tik[k]) T.sec = k; }
  stil(); canliKapat(); T.ser = null; T.czKey = ""; document.body.classList.add("trMod");
  const ust = typeof head === "function" ? head("Piyasa", "pcGit('ana')") : "";
  app.innerHTML = ust + `<div id="trSayfa"><div class="trKutu trRehber" id="trRehber"></div><div class="trSeans" id="trSeans"></div>
    <div class="trIzgara"><div class="trKutu trKutuL"><input class="trAra" id="trAraG" placeholder="Coin ara (Midas listesi)…" oninput="TRP.araG(this.value)"><div class="trAvci" id="trAvci"></div><div class="trListe" id="trListe"></div></div>
      <div class="trOrta" id="trOrta"></div><div class="trSag" id="trSag"></div></div></div>`;
  rehberCiz(); seansCiz(); listeCiz(); avciCiz(); await tikGuncelle(); rehberCiz(); seansCiz(); listeCiz(); esitle().then(planTakip); detayYukle(T.sec); avciYukle(true).then(avciCiz);
  clearInterval(T.ustSaat); T.ustSaat = setInterval(async () => { if(!document.getElementById("trSayfa")){ clearInterval(T.ustSaat); return; } seansCiz(); await tikGuncelle(); listeCiz(); if(!T.ta) rehberCiz(); await esitle(); planTakip(); await avciYukle(); avciCiz(); const d = document.getElementById("trDeg"); if(d && T.tik[T.sec]){ d.textContent = fP(T.tik[T.sec].ch) + " 24 sa"; d.className = renk(T.tik[T.sec].ch); } }, 60000); }

/* ---------- uygulamaya bagla: eski Piyasalar ekranlari yerine ---------- */
try{ Object.assign(ic, { grafik:'<path d="M3 17l5-5 4 3 8-8"/><path d="M15 7h5v5"/>' }); }catch(err){}
try{ UST_EKRAN.piyasa = "ana"; }catch(err){} try{ PC_BASLIK_IKON.piyasa = "grafik"; }catch(err){}
function bagla(){ try{ ekranlar.piyasa = ekran; ekranlar.piyasaDetay = ekran; ekranlar.pzbenim = ekran; ekranlar.pzbot = ekran; }catch(err){} try{ if(typeof PC_AD === "object") PC_AD.piyasa = "Piyasa"; }catch(err){} }
bagla(); setTimeout(bagla, 1500); setTimeout(bagla, 6000);
// telefon ana menusu: PIYASA basligi + Piyasa seridi (eski Piyasalar / Bot kasasi seritleri kalkti)
try{ const eskiA = anaMenu; anaMenu = async function(){ const r = await eskiA.apply(this, arguments);
    try{ if(typeof pcAcik === "function" && pcAcik()) return r; const v = app.querySelector(".vitrin"); if(!v || v.querySelector(".trSerit")) return r;
      v.insertAdjacentHTML("beforeend", `<div class="v46MBas">📈 PİYASA</div><button class="serit kizil trSerit" onclick="go('piyasa')"><div class="sDoku"></div><div class="sCizgi"></div><span class="sIkon">${svg("grafik")}</span><div class="sIcerik"><b>Piyasa</b><small>fırsat tarama · canlı akış · işlem defteri</small></div><span class="sOk">${svg("chevron")}</span></button>`); }catch(e){} return r; };
  ekranlar.ana = anaMenu; }catch(err){}
function rayIkon(){ try{ const b = document.querySelector('#pcRay button[data-r="piyasa"]'); if(!b) return; const v = b.querySelector("svg"); if(!v || !v.innerHTML.trim()){ v?.remove(); b.insertAdjacentHTML("afterbegin", svg("grafik")); } }catch(err){} }
try{ const eskiC = ekraniCiz; ekraniCiz = function(r){ if(r !== "piyasa" && r !== "piyasaDetay"){ canliKapat(); clearInterval(T.ustSaat); document.body.classList.remove("trMod"); } const x = eskiC.apply(this, arguments); setTimeout(rayIkon, 0); return x; }; }catch(err){}
setTimeout(rayIkon, 1500);
stil();
})();
