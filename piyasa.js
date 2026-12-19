/* =====================================================================================
   PIYASA · tek sayfa (13 Ara 2026). Eski "Piyasalar" ekranlarinin yerine gecer (telefon + PC).
   - Ustte seans seridi: ASYA 03-11 · AVRUPA 11-17 · ABD 17-24 · GECE 00-03 (TR saati) acik/yakinda/kapali.
   - Solda coin listesi: pozisyonlarim + takip + arama (Midas listesi). Fiyatlar tek istekle (Binance 24s ozet, 60 sn).
   - Bir coine tiklayinca SADECE o coin icin canli veri: Binance (yoksa Gate) WebSocket islem akisi + emir defteri,
     1 saatlik grafik, 14 gunluk seans karnesi + saat saat hacim, giris (maliyet) ve cikis bolgeleri, pozisyon paneli.
   - Seviyeler kural tabanli: emir defterindeki en buyuk alis/satis duvarlari + son 7 gunun salinim dip/tepeleri.
     Bunlar test edilmis sinyal degil; karar araci. Pozisyon bilgisi bu cihazda saklanir (Midas'a baglanmaz).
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
function salinim(M, f){ const L = M.slice(-168), P = []; const w = 5;
  for(let i = w; i < L.length - w; i++){ let ust = true, alt = true; for(let j = i - w; j <= i + w; j++){ if(L[j].h > L[i].h) ust = false; if(L[j].l < L[i].l) alt = false; } if(ust) P.push({ p:L[i].h, t:"R" }); if(alt) P.push({ p:L[i].l, t:"S" }); }
  const kume = arr => { const s = [...arr].sort((a, b) => a - b), K = []; for(const p of s){ const k = K.at(-1); if(k && p/k.p - 1 < 0.015){ k.n++; k.p = (k.p*(k.n - 1) + p)/k.n; } else K.push({ p, n:1 }); } return K; };
  const sup = kume(P.filter(x => x.t === "S" && x.p < f).map(x => x.p)).sort((a, b) => b.p - a.p), res = kume(P.filter(x => x.t === "R" && x.p > f).map(x => x.p)).sort((a, b) => a.p - b.p);
  const L7 = L.length ? Math.min(...L.map(x => x.l)) : null, H7 = L.length ? Math.max(...L.map(x => x.h)) : null; return { sup, res, L7, H7 }; }
function duvarlar(D, f){ const top = (arr, a, b) => arr.filter(([p]) => p/f - 1 >= a && p/f - 1 <= b).map(([p, q]) => ({ p, v:p*q })).sort((x, y) => y.v - x.v);
  const sum = (arr, a, b) => arr.filter(([p]) => p/f - 1 >= a && p/f - 1 <= b).reduce((s, [p, q]) => s + p*q, 0);
  return { alis:top(D.b, -0.10, -0.002).slice(0, 4), satis:top(D.a, 0.002, 0.20).slice(0, 4),
    b1:sum(D.b, -0.01, 0), a1:sum(D.a, 0, 0.01), b3:sum(D.b, -0.03, 0), a3:sum(D.a, 0, 0.03), b5:sum(D.b, -0.05, 0), a5:sum(D.a, 0, 0.05), yol:sum(D.a, 0.02, 0.15) }; }
function plan(f, sw, dv, atrP = 0){ // f: USDT fiyat. Giris = en guclu alis duvari ile en yakin salinim dibinin ustteki; cikis = en buyuk satis duvari / ilk direnc
  const dvA = dv.alis.find(w => w.p/f - 1 > -0.08) || dv.alis[0], sp = sw.sup[0]?.p;
  const giris = [dvA?.p, sp].filter(x => x && x < f && x/f > 0.88).sort((a, b) => b - a)[0] || f*0.97;
  const dip = [sp, dvA?.p, sw.sup[1]?.p].filter(x => x && x < giris && x > giris*0.88).sort((a, b) => b - a)[0] || giris*0.95, stop = Math.max(Math.min(dip, giris*0.97)*0.99, giris*0.88);
  const dvS = dv.satis.filter(w => w.p/f - 1 >= 0.02), r1 = sw.res.find(x => x.p/f - 1 >= 0.02)?.p;
  const h1 = [dvS[0]?.p, r1].filter(Boolean).sort((a, b) => a - b)[0] || f*1.08, h2 = [sw.res.find(x => x.p > h1*1.02)?.p, dvS.find(w => w.p > h1*1.02)?.p, sw.H7].filter(x => x && x > h1*1.02).sort((a, b) => a - b)[0] || h1*1.07;
  // gurultu kontrolu: stop, girise 1,5 saatlik ATR'den yakinsa normal dalgalanmada tetiklenir -> asagi itilir (en fazla -%12)
  let st = stop, gurultu = false; if(atrP > 0 && (giris - st)/giris < 1.5*atrP){ st = Math.max(giris*(1 - 1.5*atrP), giris*0.88); gurultu = true; }
  return { giris, stop:st, h1, h2, rr:(h1 - giris)/(giris - st), gurultu }; }
// coinin kendi 1 saatlik gecmisinde: her saat kapanisindan girilseydi, once +up mu yoksa -dn mi gelirdi (H saat icinde)? ayni mumda ikisi = stop (kotumser)
function gecmisTest(M, up, dn, H = 72){ const L = M.slice(-1000), n = L.length, sure = []; let hit = 0, stp = 0, tm = 0, top = 0, adet = 0;
  for(let i = 0; i + H < n; i++){ const e = L[i].c, hu = e*(1 + up), sd = e*(1 - dn); let son = null;
    for(let j = i + 1; j <= i + H; j++){ const x = L[j]; if(x.l <= sd){ son = { r:-dn }; break; } if(x.h >= hu){ son = { r:up, h:j - i }; break; } }
    adet++; if(!son){ tm++; top += L[i + H].c/e - 1; } else if(son.h){ hit++; top += son.r; sure.push(son.h); } else { stp++; top += son.r; } }
  if(!adet) return null; sure.sort((a, b) => a - b);
  return { n:adet, hit:hit/adet*100, stop:stp/adet*100, sure:tm/adet*100, medH:sure.length ? sure[Math.floor(sure.length/2)] : null, ev:(top/adet - 0.0075)*100, gun:Math.round(n/24) }; }
function testCache(D, key, up, dn){ D.tc = D.tc || {}; const k = key + ":" + up.toFixed(3) + ":" + dn.toFixed(3); if(!D.tc[k]) D.tc[k] = gecmisTest(D.M || [], up, dn); return D.tc[k]; }
function not(G){ if(!G || G.n < 150) return { ad:"VERİ AZ", c:"sl" }; if(G.ev > 1 && G.hit >= G.stop) return { ad:"GÜÇLÜ", c:"trY" }; if(G.ev > 0) return { ad:"ORTA", c:"trT" }; return { ad:"ZAYIF", c:"trK" }; }
const pctS = v => v == null ? "—" : "%" + Math.round(v);
/* Melkor 1.4 "coin avcisi" saatlik kurulumlari (GPT kurali, aynen): R = 14 saatlik gercek aralik, 24 saatlik taban/tepe.
   Donus: dip tabana degip ustte kapatti; Kirilim: tepeye yakin hacimli kapanis. Giris bir saat sonraki acilista, 24 saat, %0,75 masraf. */
const HS = 3600e3, HF = 0.0075;
function kurulum(a, i){ if(i < 24 || a[i].t - a[i-24].t !== 24*HS) return null; const c = a[i], p = a[i-1]; let low = Infinity, high = 0, v = 0, r = 0, erken = 0, gec = 0;
  for(let j = i - 24; j < i; j++){ const x = a[j]; if(a[j+1].t - x.t !== HS) return null; high = Math.max(high, x.h); low = Math.min(low, x.l); v += x.q;
    if(j >= i - 14) r += Math.max(x.h - x.l, Math.abs(x.h - a[j-1].c), Math.abs(x.l - a[j-1].c))/14; if(j >= i - 4) gec += x.h - x.l; else erken += x.h - x.l; }
  if(!(r > 0 && v > 0 && high > low && c.c > 0)) return null;
  const vol = c.q*24/v, yer = (c.c - c.l)/(c.h - c.l || 1), sikisma = gec*5 < erken*.75, yukari = c.c > c.o && yer >= .6; let mod, base, stop, hedef;
  if(c.l <= low + .2*r && c.c > low && c.c <= low + 1.25*r && yukari && vol >= .8){ mod = "Dönüş"; base = low; stop = Math.min(c.l, low) - .3*r; hedef = Math.min(high, base + 4*r); }
  else if(c.c >= high - .65*r && c.c <= high + .55*r && yukari && vol >= 1.2 && (sikisma || p.c >= high - r)){ mod = "Kırılım"; base = high; stop = high - 1.25*r; hedef = high + Math.min(3*r, (high - low)*.6); }
  else return null;
  const alt = mod === "Dönüş" ? base : high - .15*r, ust = Math.min(base + (mod === "Dönüş" ? 1.25 : .7)*r, (hedef + 1.25*stop)/(2.25*(1 + HF)));
  if(!(stop > 0 && alt < ust && hedef/c.c > 1 + HF)) return null; return { mod, stop, hedef, alt, ust, vol, sikisma, at:c.t }; }
function kurulumTekrar(a){ const R = [];
  for(let i = 24; i + 25 < a.length; i++){ const z = kurulum(a, i); if(!z) continue; const g = a[i+2]; if(g.t - z.at !== 2*HS || g.o < z.alt || g.o > z.ust) continue; let son = null;
    for(let j = i + 2; j < i + 26; j++){ const b = a[j]; if(j > i + 2 && b.t !== a[j-1].t + HS){ son = null; break; }
      if(b.o <= z.stop) son = { p:b.o, n:"stop" }; else if(b.o >= z.hedef) son = { p:z.hedef, n:"hedef" }; else if(b.l <= z.stop) son = { p:z.stop, n:"stop" }; else if(b.h >= z.hedef) son = { p:z.hedef, n:"hedef" }; else if(j === i + 25) son = { p:b.c, n:"süre" };
      if(son) break; }
    if(son){ R.push({ mod:z.mod, net:son.p/g.o - 1 - HF, n:son.n }); i += 24; } }
  const ist = m => { const L = R.filter(x => x.mod === m); return { n:L.length, hit:L.filter(x => x.n === "hedef").length, net:L.length ? L.reduce((s, x) => s + x.net, 0)/L.length*100 : null }; };
  return { "Dönüş":ist("Dönüş"), "Kırılım":ist("Kırılım") }; }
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
.trPoz{display:grid;grid-template-columns:1fr 1fr auto;gap:6px}.trPoz input{background:var(--kart2);border:1px solid var(--cizgi);color:var(--yazi);border-radius:8px;padding:7px 8px;font-size:14px;width:100%;box-sizing:border-box}
.trBtn{background:var(--a);color:#111;border:0;border-radius:8px;padding:7px 12px;font-weight:700;cursor:pointer}.trBtn.g{background:var(--kart2);color:var(--yazi);border:1px solid var(--cizgi)}
.trDv{display:grid;grid-template-columns:1fr 1fr;gap:10px}.trDv ul{list-style:none;margin:0;padding:0;font-size:13px}.trDv li{display:grid;grid-template-columns:auto auto 1fr auto;gap:5px;align-items:baseline;padding:3px 0;border-bottom:1px dashed var(--cizgi);font-size:12px;white-space:nowrap}.trDv li b{text-align:right}
.trZaman{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:10px}.trZaman>div{background:var(--kart2);border-radius:10px;padding:8px 10px}.trZaman small{display:block;font-size:11px;color:var(--soluk)}.trZaman b{font-size:15px}
.trNot{font-size:11.5px;color:var(--soluk);margin-top:6px;line-height:1.4}
.trSag{display:flex;flex-direction:column;gap:12px}.trOrta{display:flex;flex-direction:column;gap:12px;min-width:0}
@media (max-width:1200px){.trIzgara{grid-template-columns:220px minmax(0,1fr)}.trSag{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr}}
@media (max-width:760px){.trSeans{grid-template-columns:1fr 1fr}.trUstB{grid-column:1/-1}.trIzgara{display:flex;flex-direction:column}.trListe{flex-direction:row;overflow-x:auto;max-height:none;gap:6px;padding-bottom:4px}.trGrp{display:none}.trAvci{flex-direction:row;flex-wrap:nowrap;overflow-x:auto;align-items:stretch;gap:6px;padding-bottom:6px}.trAvci>.trGrp:first-child{display:block;writing-mode:vertical-rl;transform:rotate(180deg);margin:0;font-size:10px;flex:none;text-align:center}.trAvci .trAvBos{white-space:nowrap;align-self:center}
  .trSat{min-width:118px;background:var(--kart2)}.trSag{display:flex}#trGrafik{height:300px}.trKutuL{padding:8px}}
/* eski Piyasalar menuleri gizli */
button[data-r="pzbenim"],button[data-r="pzbot"],.v62G,#pysAnaKutu,.pysAnaKutu{display:none!important}
body.pc.trMod{--pcGez:0px}body.pc.trMod #pcGezgin{display:none!important}
`; document.head.appendChild(s); }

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
    D.M = M; D.def = Df; D.f = M.at(-1)?.c; D.kar = seansKarne(M); D.sw = salinim(M, D.f);
    try{ if(!T.gate.has(b)){ const [k, ag] = await Promise.all([J(`${BN}/klines?symbol=${b}USDT&interval=1m&limit=60`), J(`${BN}/aggTrades?symbol=${b}USDT&limit=1000`).catch(() => [])]);
        const a = k.reduce((s, x) => s + +x[10], 0), t = k.reduce((s, x) => s + +x[7], 0); D.taban60 = t ? { p:a/t*100, t } : null;
        for(const x of ag) D.isl.push({ t:+x.T, q:+x.p*+x.q, al:!x.m }); }
      else { const tr = await J(`${GT}/spot/trades?currency_pair=${b}_USDT&limit=1000`); for(const x of tr) D.isl.push({ t:+x.create_time_ms || +x.create_time*1000, q:+x.price*+x.amount, al:x.side === "buy" }); }
      D.isl.sort((x, y) => x.t - y.t); D.kapsam = D.isl.length ? (Date.now() - D.isl[0].t)/60e3 : 0; }catch(err){}
    D.yuk = false; detayCiz(); grafikCiz(); canliAc(b); }
  catch(err){ D.yuk = false; D.hata = String(err?.message || err); detayCiz(); } }
async function defterTazele(){ const D = T.d; if(!D || D.yuk) return; try{ const x = await defter(D.b); if(T.d === D){ D.def = x; } }catch(err){} }

function detayCiz(){ const el = document.getElementById("trOrta"), sg = document.getElementById("trSag"); if(!el || !sg) return; const D = T.d, b = T.sec;
  const yil = T.fav.includes(b);
  if(!D || D.yuk){ el.innerHTML = `<div class="trKutu"><div class="trBas"><h2>${e(b)}</h2><span class="trYil ${yil ? "on" : ""}" onclick="TRP.fav_('${e(b)}')">★</span></div><div class="sl">Veri yükleniyor…</div></div>`; sg.innerHTML = ""; return; }
  if(D.hata){ el.innerHTML = `<div class="trKutu"><div class="trBas"><h2>${e(b)}</h2></div><div class="trK">Veri alınamadı: ${e(D.hata)}. ${T.gate.has(b) ? "Bu coin Binance'te yok, Gate'ten okunuyor; Gate bu cihazdan engelli olabilir." : ""}</div></div>`; sg.innerHTML = ""; return; }
  el.innerHTML = `<div class="trKutu"><div class="trBas"><h2>${e(b)}</h2><span class="trYil ${yil ? "on" : ""}" title="takibe al / çıkar" onclick="TRP.fav_('${e(b)}')">★</span>
      <span class="trFi mono" id="trFiyat">${fTL(tl(D.f))}</span><span id="trDeg" class="${renk(T.tik[b]?.ch)}">${fP(T.tik[b]?.ch)} 24 sa</span><small class="sl">${T.gate.has(b) ? "Gate" : "Binance"} · USDT × kur</small></div>
      <div id="trKarar"></div><div class="trTf">${TF.map(([k, ad]) => `<button class="${T.tf === k ? "on" : ""}" onclick="TRP.tf_('${k}')">${ad}</button>`).join("")}<span class="sl">tekerlek: yakınlaştır · sürükle: geçmiş · <span style="color:#f6bb66">─</span> EMA20 <span style="color:#7aa2ff">─</span> EMA50</span></div><div id="trGrafik"></div><div class="trNot">Çizgiler: <span class="trY">yeşil = en uygun giriş</span>, <span class="trT">turuncu = hedefler</span>, <span class="trK">kırmızı = stop</span>, beyaz kesik = senin maliyetin.</div></div>
    ${kat("karne", "Seans karnesi · son 14 gün", "hangi saatlerde yükselmiş / düşmüş", `<div id="trKarne"></div>`)}`;
  sg.innerHTML = `<div class="trKutu"><h3>Pozisyonum</h3><div id="trPoz"></div></div>
    <div class="trKutu"><h3>Giriş · çıkış bölgeleri <small class="sl" id="trRR"></small></h3><div id="trPlan"></div></div>
    <div class="trKutu"><h3>Canlı alım-satım akışı <small class="sl" id="trCanliD">bağlanıyor…</small></h3><div id="trHistK"></div><div id="trAkis"></div><div id="trKore" class="trKr"></div></div>
    <div class="trKutu"><h3>Emir defteri <small class="sl">kim nerede bekliyor</small></h3><div id="trDefter"></div></div>
    ${kat("tahmin", "Tahmin defterim", "1 · 4 · 12 · 24 saat sonra ne oldu?", `<div id="trTahmin"></div><div class="trTah" style="margin-top:8px"><button onclick="TRP.yedekAl()">⬇ Yedeği indir</button><button onclick="TRP.yedekYukle()">⬆ Yedek yükle</button></div><div class="trNot">Pozisyon, takip, tahmin ve ayarlar sadece bu cihazda duruyor. Telefon ↔ PC taşımak ya da tarayıcı temizliğinden korumak için yedekle.</div>`)}`;
  karneCiz(); pozCiz(); canliCiz(); }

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

function pozCiz(){ const el = document.getElementById("trPoz"); if(!el) return; const b = T.sec, p = T.poz[b];
  el.innerHTML = `<div class="trPoz"><input id="trAdet" inputmode="decimal" placeholder="adet" value="${p ? p.adet : ""}"><input id="trMal" inputmode="decimal" placeholder="maliyet ₺" value="${p ? String(p.maliyet).replace(".", ",") : ""}"><button class="trBtn" onclick="TRP.pozKaydet()">${p ? "Güncelle" : "Aldım"}</button></div>
    ${p ? `<div id="trPozDurum" style="margin-top:8px"></div><button class="trBtn g" style="margin-top:8px" onclick="TRP.pozSil()">Sattım / sil</button>` : `<div class="trNot">Midas'ta aldıysan adet ve maliyeti gir: kâr/zarar, hedef ve stop buna göre canlı hesaplanır. Bilgi sadece bu cihazda tutulur.</div>`}`; }

function canliCiz(){ const D = T.d; if(!D || D.yuk || D.hata || !D.M) return; const b = D.b, f = D.f;
  const fi = document.getElementById("trFiyat"); if(fi) fi.textContent = fTL(tl(f));
  if(Date.now() - (T.defSaat || 0) > 20000){ T.defSaat = Date.now(); if(Date.now() - D.acilis > 15000) defterTazele(); }
  // derin defter (REST) + canli ust kademeler (WS) birlesimi
  const base = D.def || { a:[], b:[] }; let DF = base; if(D.top){ const mx = D.top.a.at(-1)?.[0] ?? 0, mn = D.top.b.at(-1)?.[0] ?? Infinity; DF = { a:[...D.top.a, ...base.a.filter(([p]) => p > mx)], b:[...D.top.b, ...base.b.filter(([p]) => p < mn)] }; }
  if(!D.atrP && D.M?.length > 20){ const L = D.M.slice(-15); let t = 0; for(let i = 1; i < L.length; i++) t += Math.max(L[i].h - L[i].l, Math.abs(L[i].h - L[i-1].c), Math.abs(L[i].l - L[i-1].c))/L[i].c; D.atrP = t/(L.length - 1); }
  const dv = duvarlar(DF, f), pl = plan(f, D.sw, dv, D.atrP), A = akis(D); D.pl = pl;
  const TY = teyit(D, f); if(!D.ks && D.M.length > 60){ const i = D.M.length - 2; D.ks = { z:kurulum(D.M, i), tk:kurulumTekrar(D.M.slice(0, -1)) }; }
  const KS = D.ks?.z, ksIc = KS && f >= KS.alt*.98 && f <= KS.ust, capraz = D.gx?.f && Date.now() - D.gx.t < 150e3 && Math.abs(D.gx.f/f - 1) < .1 ? (D.gx.f/f - 1)*100 : null, riskli = (capraz != null && Math.abs(capraz) > 1.8) || (TY.makas != null && TY.makas > .004);
  const G1 = testCache(D, "g1", pl.h1/pl.giris - 1, 1 - pl.stop/pl.giris), G2 = testCache(D, "g2", pl.h2/pl.giris - 1, 1 - pl.stop/pl.giris), N1 = not(G1); D.dvIlk = D.dvIlk || {};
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
      <div class="trNot">Yüzde = agresif ALIM payı (piyasadan alan / toplam işlem). %55 üstü alıcılar baskın, %45 altı satıcılar. Teyit (Melkor 1.4 kuralı): 1 dk'da ≥8 işlem ve yeterli tutar, makas ≤ %0,4, alıcı payı 1 dk ≥ %56 ve 5 dk ≥ %52.</div>
      ${A.buyuk.length ? `<div style="margin-top:6px;font-size:12.5px">Son 15 dk en büyük işlemler: ${A.buyuk.map(x => `<span class="${x.al ? "trY" : "trK"}">${x.al ? "▲" : "▼"} ${fM(x.q)}$</span>`).join(" · ")}</div>` : ""}`;
    const cd = document.getElementById("trCanliD"); if(cd){ cd.textContent = !wsAcik ? "bağlantı yok" : sonSn == null ? "● canlı · işlem bekleniyor" : `● canlı · son işlem ${sonSn < 60 ? Math.round(sonSn) + " sn" : Math.round(sonSn/60) + " dk"} önce`; cd.className = bayat ? "trK" : "trY"; } }
  // defter
  const df = document.getElementById("trDefter"); if(df){ const bar = (a, s) => { const t = a + s; return `<div class="trBar"><div style="width:${t ? a/t*100 : 50}%"></div></div>`; };
    const row = (ad, a, s) => `<div style="display:grid;grid-template-columns:52px 1fr 90px;gap:8px;align-items:center;margin:4px 0;font-size:12.5px"><span class="sl">${ad}</span>${bar(a, s)}<span class="mono" style="text-align:right"><span class="trY">${fM(tl(a))}</span> / <span class="trK">${fM(tl(s))}</span> ₺</span></div>`;
    df.innerHTML = row("±%1", dv.b1, dv.a1) + row("±%3", dv.b3, dv.a3) + row("±%5", dv.b5, dv.a5)
      + `<div class="trDv" style="margin-top:8px"><div><small class="trY">ALICI DUVARLARI (aşağıda)</small><ul>${dv.alis.map(w => `<li><span class="mono">${fTL(tl(w.p))}</span><span class="sl">${fP((w.p/f - 1)*100)}</span><b class="mono">${fM(tl(w.v))} ₺</b>${yas(w)}</li>`).join("") || "<li class='sl'>yok</li>"}</ul></div>
        <div><small class="trK">SATICI DUVARLARI (yukarıda)</small><ul>${dv.satis.map(w => `<li><span class="mono">${fTL(tl(w.p))}</span><span class="sl">${fP((w.p/f - 1)*100)}</span><b class="mono">${fM(tl(w.v))} ₺</b>${yas(w)}</li>`).join("") || "<li class='sl'>yok</li>"}</ul></div></div>
      <div class="trNot">Yeşil/kırmızı çubuk: fiyatın o kadar yakınında bekleyen alış / satış emirlerinin oranı. Duvarlar her an çekilebilir; kalıcılığına bak (20 sn'de bir yenilenir).</div>`; }
  // plan
  const pe = document.getElementById("trPlan"); if(pe){ const r = (ad, v, cls, not) => `<span class="${cls}">${ad}</span><b class="mono ${cls}">${fTL(tl(v))}</b><span class="sl">${fP((v/f - 1)*100)}${not ? " · " + not : ""}</span>`;
    pe.innerHTML = `<div class="trSev">${r("🎯 Hedef 2", pl.h2, "trT", "")}${r("🎯 Hedef 1", pl.h1, "trT", "ilk satış duvarı / direnç")}<span>📍 Şimdi</span><b class="mono">${fTL(tl(f))}</b><span></span>${r("🟢 En uygun giriş", pl.giris, "trY", "alıcı duvarı / salınım dibi")}${r("🛑 Stop", pl.stop, "trK", "bu altında yapı bozulur")}</div>
      <div style="margin-top:10px;padding:10px;border-radius:10px;background:var(--kart2)"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:13px">📊 Bu planın geçmiş testi</b><b class="${N1.c}" style="font-size:13px">${N1.ad}</b></div>
        ${[["Hedef 1", G1], ["Hedef 2", G2]].map(([ad, G]) => G ? `<div style="font-size:12.5px;margin:3px 0">${ad}: önce hedef <b class="trY">${pctS(G.hit)}</b> · önce stop <b class="trK">${pctS(G.stop)}</b> · 72 sa'te sonuçsuz ${pctS(G.sure)}${G.medH ? ` · hedefe medyan <b>${G.medH} sa</b>` : ""} · beklenen <b class="${G.ev > 0 ? "trY" : "trK"}">${fP(G.ev)}</b></div>` : "").join("")}
        <div class="trNot" style="margin-top:4px">Son ~${G1?.gun || "?"} günün her saatinde ${fTL(tl(pl.giris))} yerine o anki fiyattan bu mesafelerle (hedef ${fP((pl.h1/pl.giris - 1)*100)}, stop ${fP((pl.stop/pl.giris - 1)*100)}) girilseydi ne olurdu. Beklenen sonuçtan %0,75 masraf düşüldü. Aynı mumda ikisi birden = stop sayıldı. Örnekler örtüşür, kesinlik değil eğilimdir.${pl.gurultu ? " ⚠️ Stop, coinin normal saatlik oynaklığına (ATR " + fP(D.atrP*100).replace("+", "") + ") göre çok yakındı, 1,5 ATR aşağı çekildi." : ""}</div></div>
      ${(() => { const tk = D.ks?.tk, st = m => tk && tk[m].n ? `${m}: ${tk[m].n} olay · ${tk[m].hit} hedef · ort. net <b class="${tk[m].net > 0 ? "trY" : "trK"}">${fP(tk[m].net)}</b>` : `${m}: örnek yok`;
        return `<div style="margin-top:10px;padding:10px;border-radius:10px;background:var(--kart2)"><div style="display:flex;justify-content:space-between;margin-bottom:6px"><b style="font-size:13px">⏱ Saatlik kurulum <small class="sl">Melkor 1.4</small></b><b class="${KS ? (ksIc ? "trY" : "trT") : "sl"}" style="font-size:13px">${KS ? KS.mod.toUpperCase() : "YOK"}</b></div>
        ${KS ? `<div style="font-size:12.5px">Bölge <b class="mono">${fTL(tl(KS.alt))} – ${fTL(tl(KS.ust))}</b> · stop <b class="mono trK">${fTL(tl(KS.stop))}</b> · hedef <b class="mono trT">${fTL(tl(KS.hedef))}</b> · hacim ${KS.vol.toFixed(1).replace(".", ",")}× ${f > KS.ust ? "· <span class='trK'>bölge aşıldı, kovalama</span>" : f < KS.alt*.98 ? "· fiyat bölgenin altında" : "· <span class='trY'>fiyat bölgede</span>"}</div>` : `<div class="sl" style="font-size:12.5px">Son kapanan saatlik mumda Dönüş / Kırılım kurulumu yok. Aday zorlanmıyor.</div>`}
        <div style="font-size:12px;margin-top:4px" class="sl">Bu coinde geçmişi (son ~${Math.round((D.M.length - 1)/24)} gün, 24 sa, %0,75 masraf): ${st("Dönüş")} · ${st("Kırılım")}</div></div>`; })()}
      <div class="trNot">Kural: giriş = fiyatın altındaki en güçlü alış duvarı ile son 7 günün salınım diplerinden üstteki; hedef = yukarıdaki ilk büyük satış duvarı / direnç; stop = bir alttaki destek −%1 (en az 1,5 ATR). Notu: GÜÇLÜ = beklenen +%1 üstü ve hedef, stoptan sık; ORTA = beklenen artı; ZAYIF = beklenen eksi.</div>`;
    const rr = document.getElementById("trRR"); if(rr) rr.textContent = isFinite(pl.rr) ? `kazanç/risk ${pl.rr.toFixed(1).replace(".", ",")}` : ""; }
  // pozisyon durumu + karar
  const p = T.poz[b], fT = tl(f), sz = seansDurum().find(s => s.d === "acik" || s.d === "kapaniyor"), sk = D.kar?.S.find(s => s.k === sz?.k);
  let kr = { c:"n", m:"", a:"" }; const s15 = A.s15?.p, s60 = A.s60?.p;
  if(p){ const kz = (fT/p.maliyet - 1)*100, tlk = (fT - p.maliyet)*p.adet; const pd = document.getElementById("trPozDurum");
    if(pd) pd.innerHTML = `<div class="trSev"><span>Değer</span><b class="mono">${fTL(fT*p.adet)}</b><span></span><span>Kâr / zarar</span><b class="mono ${renk(kz)}">${(tlk >= 0 ? "+" : "−") + Math.abs(tlk).toLocaleString("tr-TR", { maximumFractionDigits:0 })} ₺</b><span class="${renk(kz)}">${fP(kz)}</span>
      <span>Hedef 1'de</span><b class="mono trT">+${Math.round((tl(pl.h1) - p.maliyet)*p.adet).toLocaleString("tr-TR")} ₺</b><span class="sl">${fP((tl(pl.h1)/p.maliyet - 1)*100)}</span><span>Stopta</span><b class="mono trK">${Math.round((tl(pl.stop) - p.maliyet)*p.adet).toLocaleString("tr-TR")} ₺</b><span class="sl">${fP((tl(pl.stop)/p.maliyet - 1)*100)}</span></div>${(() => { if(!(pl.h1 > f && pl.stop < f)) return ""; const GF = testCache(D, "f", pl.h1/f - 1, 1 - pl.stop/f); return GF ? `<div class="trNot" style="margin-top:6px">Şu andan itibaren (geçmiş testi): önce hedef 1 <b class="trY">${pctS(GF.hit)}</b> · önce stop <b class="trK">${pctS(GF.stop)}</b>${GF.medH ? ` · medyan ${GF.medH} sa` : ""} · beklenen <b class="${GF.ev > 0 ? "trY" : "trK"}">${fP(GF.ev)}</b></div>` : ""; })()}`;
    if(!(p.tepe >= fT)){ p.tepe = Math.max(p.tepe || p.maliyet, fT); if(Date.now() - (T.tepeT || 0) > 30e3){ T.tepeT = Date.now(); LS.yaz("trPoz", T.poz); } }
    if(p.tepe >= p.maliyet*1.03 && fT <= p.maliyet*(1 + HF)) kr = { c:"k", m:"💸 KÂR GERİ VERİLDİ", a:`Bu pozisyon ${fTL(p.tepe)} gördü (%${((p.tepe/p.maliyet - 1)*100).toFixed(1).replace(".", ",")} kârdaydı), şimdi masraf dahil maliyetin (${fTL(p.maliyet*(1 + HF))}) altında. Planın stopu ${fTL(tl(pl.stop))}; bir daha kâra dönerse kârı kilitle.` };
    else if(f <= pl.stop*1.01) kr = { c:"k", m:`🛑 STOP BÖLGESİ: ${fTL(tl(pl.stop))} altı yapı bozuluyor`, a:"Saatlik kapanış bunun altında olursa çık; fitilse bekle." };
    else if(f >= pl.h1*0.985) kr = { c:"t", m:`🎯 HEDEF BÖLGESİ: ${fTL(tl(pl.h1))} satış duvarına geldi`, a:s15 >= 55 ? "Alıcılar hâlâ güçlü (15 dk %" + s15.toFixed(0) + "): duvar kırılırsa hedef 2'ye taşı, kırılamazsa sat." : "Alıcı gücü zayıf: duvarı kıramazsa burada sat." };
    else if((s15 != null && s15 < 40 && s60 != null && s60 < 45) || TY.sat) kr = { c:"t", m:"⚠️ DİKKAT: satıcılar baskın", a:`${TY.sat ? "1 ve 5 dk birlikte satış teyidi var. " : ""}15 dk alım %${(s15 ?? 0).toFixed(0)}, 60 dk %${(s60 ?? 0).toFixed(0)}. Stop ${fTL(tl(pl.stop))}; oraya kadar plan bozulmadı.` };
    else kr = { c:"y", m:`✅ TUT · ${fP(kz)}`, a:`Hedef 1 ${fTL(tl(pl.h1))} (${fP((pl.h1/f - 1)*100)}), stop ${fTL(tl(pl.stop))}. ${s15 != null ? "Akış 15 dk %" + s15.toFixed(0) + "." : ""}` }; }
  else { const uz = (f/pl.giris - 1)*100;
    const gt = G1 ? `Geçmiş testi: önce hedef ${pctS(G1.hit)}, önce stop ${pctS(G1.stop)}, beklenen ${fP(G1.ev)} (${N1.ad}).` : "";
    if(uz <= 1.5 && N1.ad === "ZAYIF") kr = { c:"t", m:`🟡 GİRİŞ BÖLGESİ ama plan ZAYIF`, a:`${gt} Bu coinde bu seviyelerle geçmişte kaybettirmiş: girme ya da daha aşağıdan / daha geniş hedefle bekle.` };
    else if(uz <= 1.5 && riskli) kr = { c:"t", m:"⚠️ GİRİŞ BÖLGESİ ama fiyat güvenilmez", a:capraz != null && Math.abs(capraz) > 1.8 ? `Gate ile fark ${fP(capraz)}: Midas fiyatını kontrol et, oturana kadar bekle.` : `Alış-satış makası %${(TY.makas*100).toFixed(2).replace(".", ",")}: emir defteri ince, kayma yersin.` };
    else if(uz <= 1.5 && !TY.al) kr = { c:"t", m:`🟡 GİRİŞ BÖLGESİ · alıcı teyidi bekle`, a:`Fiyat ${fTL(tl(pl.giris))} civarında ama 1 ve 5 dk akış birlikte alıcıyı göstermiyor${TY.yeter ? "" : " (işlem az)"}. Limit emri bölgede kalsın, kovalama. ${gt}` };
    else if(uz <= 1.5) kr = { c:"y", m:`🟢 GİRİŞ BÖLGESİNDE · alıcı teyitli · plan ${N1.ad}`, a:`Stop ${fTL(tl(pl.stop))}, hedef ${fTL(tl(pl.h1))}. ${gt}` };
    else if(ksIc && TY.al && !riskli) kr = { c:"y", m:`🟢 ${KS.mod.toUpperCase()} KURULUMU · alıcı teyitli`, a:`Saatlik bölge ${fTL(tl(KS.alt))}–${fTL(tl(KS.ust))}, stop ${fTL(tl(KS.stop))}, hedef ${fTL(tl(KS.hedef))}. Bu kural bu coinde: ${D.ks.tk[KS.mod].n ? D.ks.tk[KS.mod].n + " olay, ort. net " + fP(D.ks.tk[KS.mod].net) : "geçmiş örnek yok"}. Deneme kuralı; küçük tut.` };
    else kr = { c:"n", m:`⏳ BEKLE: en uygun giriş ${fTL(tl(pl.giris))} (%${uz.toFixed(1).replace(".", ",")} aşağıda) · plan ${N1.ad}`, a:`Limit emri o bölgeye koy; kovalama. ${gt}` }; }
  if(bayat) kr = { c:"n", m:"⏸ VERİ BAYAT · karar yok", a:!wsAcik ? "Canlı bağlantı kurulamadı; yeniden deneniyor." : kurBayat ? "USDT/TL kuru 8 dakikadan eski." : `Son işlem ${sonSn == null ? "henüz gelmedi" : Math.round(sonSn) + " sn önce"}. Eski veriyle yön gösterilmez; taze işlem bekleniyor.` };
  const kk = document.getElementById("trKarar"); if(kk) kk.innerHTML = `<div class="trKarar ${kr.c}">${kr.m}<small>${kr.a}${sk && !bayat ? ` · Şimdi ${sk.ad} seansı: bu coinde 14 günde ${fP(sk.getiri)}, hacmin %${sk.hacim.toFixed(0)}'i.` : ""}</small><div class="trTah"><button onclick="TRP.tahmin('yukari')">📌 Tahmin: yükselir ▲</button><button onclick="TRP.tahmin('asagi')">📌 Tahmin: düşer ▼</button></div></div>`;
  ["trPlan", "trDefter"].forEach(id => document.getElementById(id)?.classList.toggle("trBayat", bayat));
  if(Date.now() - (D.krT || 0) > 60000){ D.krT = Date.now(); korePrim(D); } koreCiz(D); if(Date.now() - (D.tahT || 0) > 15000){ D.tahT = Date.now(); tahminCiz(); }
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
function cizgiler(pl){ if(!T.ser) return; const p = T.poz[T.sec]; const key = [pl.giris, pl.stop, pl.h1, pl.h2, p?.maliyet].map(x => x ? x.toPrecision(4) : "").join("|"); if(key === T.czKey) return; T.czKey = key;
  (T.cz || []).forEach(l => { try{ T.ser.removePriceLine(l); }catch(err){} }); T.cz = [];
  const add = (v, c, t, st = 0) => { if(!v) return; T.cz.push(T.ser.createPriceLine({ price:v, color:c, lineWidth:1, lineStyle:st, axisLabelVisible:true, title:t })); };
  add(tl(pl.giris), "#3DD68C", "giriş", 2); add(tl(pl.stop), "#F0616D", "stop", 2); add(tl(pl.h1), "#F5A524", "hedef 1", 2); add(tl(pl.h2), "#F5A524", "hedef 2", 3); if(p) add(p.maliyet, "#E6E7EA", "maliyetim", 1); }

/* ---------- eylemler ---------- */
T.sec_ = b => { T.sec = b; LS.yaz("trSec", b); T.ara = ""; const a = document.getElementById("trAraG"); if(a) a.value = ""; canliKapat(); T.ser = null; T.czKey = ""; listeCiz(); avciCiz(); tikGuncelle().then(listeCiz); detayYukle(b); };
T.fav_ = b => { T.fav = T.fav.includes(b) ? T.fav.filter(x => x !== b) : [...T.fav, b]; LS.yaz("trFav", T.fav); listeCiz(); const y = document.querySelector(".trYil"); if(y) y.classList.toggle("on", T.fav.includes(b)); };
const sayi = s => +String(s || "").trim().replace(/\./g, "").replace(",", ".");
T.pozKaydet = () => { const a = sayi(document.getElementById("trAdet")?.value), m = sayi(document.getElementById("trMal")?.value); if(!(a > 0) || !(m > 0)){ try{ toast("Adet ve maliyeti gir"); }catch(err){} return; }
  const f = tl(T.d?.f); if(f && (m/f > 3 || f/m > 3)){ if(!confirm(`Maliyet ${m} ₺, şimdiki fiyat ~${fTL(f)}. Doğru mu?`)) return; }
  T.poz[T.sec] = { adet:a, maliyet:m, t:Date.now() }; LS.yaz("trPoz", T.poz); T.czKey = ""; pozCiz(); listeCiz(); canliCiz(); };
T.pozSil = () => { if(!confirm(`${T.sec} pozisyonunu silmek istiyor musun?`)) return; delete T.poz[T.sec]; LS.yaz("trPoz", T.poz); T.czKey = ""; pozCiz(); listeCiz(); canliCiz(); };
T.araG = v => { T.ara = v; listeCiz(); };
const TF = [["1", "1 dk"], ["5", "5 dk"], ["15", "15 dk"], ["60", "1 sa"], ["240", "4 sa"], ["1440", "1 gün"]], TF_SN = { "1":60, "5":300, "15":900, "60":3600, "240":14400, "1440":86400 };
T.tf = LS.oku("trTf", "60"); if(!TF_SN[T.tf]) T.tf = "60"; T.serit = LS.oku("trSerit", 5);
T.tf_ = k => { if(!TF_SN[k]) return; T.tf = k; LS.yaz("trTf", k); T.ser = null; T.czKey = ""; document.querySelectorAll(".trTf button").forEach(b => b.classList.toggle("on", b.textContent === TF.find(x => x[0] === k)[1])); grafikCiz(); };
T.serit_ = n => { T.serit = n; LS.yaz("trSerit", n); };
const KAT = LS.oku("trKat", {});
function kat(id, baslik, alt, ic){ return `<details class="trKutu trKat" data-k="${id}" ${KAT[id] ? "open" : ""} ontoggle="TRP.kat_(this)"><summary><h3>${baslik} <small class="sl">${alt}</small></h3></summary>${ic}</details>`; }
T.kat_ = el => { KAT[el.dataset.k] = el.open; LS.yaz("trKat", KAT); if(el.open){ if(el.dataset.k === "karne") karneCiz(); if(el.dataset.k === "tahmin") tahminCiz(); } };
/* Kore primi (Upbit / Bithumb KRW): KRW fiyati / USDT-KRW = USDT karsiligi; prim = bunun Binance/Gate fiyatina gore farki */
async function korePrim(D){ const b = D.b; D.kr = D.kr || {};
  if(!T.gate.has(b)) J(`${GT}/spot/tickers?currency_pair=${b}_USDT`, 6000).then(([x]) => { D.gx = x && +x.last > 0 ? { f:+x.last, t:Date.now() } : { yok:true }; }).catch(() => { D.gx = { yok:true }; });
  await Promise.all([["upbit", "https://api.upbit.com/v1/ticker?markets=KRW-" + b + ",KRW-USDT"], ["bithumb", "https://api.bithumb.com/v1/ticker?markets=KRW-" + b + ",KRW-USDT"]].map(async ([ad, u]) => {
    try{ const L = await J(u, 6000), x = L.find(o => o.market === "KRW-" + b), k = L.find(o => o.market === "KRW-USDT"); D.kr[ad] = x && k ? { usd:+x.trade_price/+k.trade_price, t:Date.now() } : { yok:true, t:Date.now() }; }
    catch(err){ D.kr[ad] = { yok:true, t:Date.now() }; } })); }
function koreCiz(D){ const el = document.getElementById("trKore"); if(!el) return; const f = D.f, sat = ad => { const x = D.kr?.[ad]; if(!x) return "…"; if(x.yok || !(f > 0)) return "<span class='sl'>yok</span>"; const p = (x.usd/f - 1)*100; return `<b class="${p > 1 ? "trY" : p < -1 ? "trK" : ""}">${fP(p)}</b>`; };
  el.innerHTML = `<span>🇰🇷 Kore primi</span><span>Upbit ${sat("upbit")}</span><span>Bithumb ${sat("bithumb")}</span><small class="sl" style="flex-basis:100%">Pozitif prim: Kore'de daha pahalı (oradan alım baskısı). Sadece KRW paritesi olan coinlerde görünür; 60 sn'de bir.</small>`; }
/* Tahmin defteri: secili coinde yon tahmini kaydedilir, 1/4/12/24 saat sonra saatlik mumdan sonuc yazilir (masraf %0,75 dusulur) */
T.tahmin = yon => { const D = T.d; if(!D?.f) return; const L = LS.oku("trTahmin", []); L.unshift({ id:Date.now(), k:D.b, t:Date.now(), f:D.f, kur:T.kur, yon }); LS.yaz("trTahmin", L.slice(0, 200));
  try{ toast(`📌 ${D.b} için "${yon === "yukari" ? "yükselir" : "düşer"}" tahmini kaydedildi · ${fTL(tl(D.f))}`); }catch(err){} tahminCiz(); };
const YK = ["trPoz", "trTahmin", "trFav", "trSec", "trTf", "trSerit", "trKat"];
T.yedekAl = () => { const o = { surum:"piyasa-1", t:Date.now(), v:{} }; for(const k of YK){ const x = localStorage.getItem(k); if(x != null) o.v[k] = x; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 1)], { type:"application/json" })); a.download = "piyasa-yedek-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
T.yedekYukle = () => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
  i.onchange = async () => { try{ const o = JSON.parse(await i.files[0].text()); if(o?.surum !== "piyasa-1" || typeof o.v !== "object") throw 0; const ks = Object.keys(o.v).filter(k => YK.includes(k)); ks.forEach(k => JSON.parse(o.v[k]));
      if(!confirm(`${ks.length} kayıt bu cihazdakilerin yerine yazılacak (pozisyonlar, tahminler, takip listesi). Devam?`)) return; ks.forEach(k => localStorage.setItem(k, o.v[k]));
      T.poz = LS.oku("trPoz", {}); T.fav = LS.oku("trFav", T.fav); try{ toast("Yedek yüklendi"); }catch(err){} ekran(); }catch(err){ try{ toast("Bu dosya Piyasa yedeği değil"); }catch(e2){} } }; i.click(); };
T.tahminSil = id => { LS.yaz("trTahmin", LS.oku("trTahmin", []).filter(x => x.id !== id)); tahminCiz(); };
function tahminCiz(){ const el = document.getElementById("trTahmin"), D = T.d; if(!el || !D) return; const L = LS.oku("trTahmin", []), bu = L.filter(x => x.k === D.b).slice(0, 8), H = [1, 4, 12, 24];
  const fiyatAn = t => { const m = (D.M || []).find(x => x.t <= t && t < x.t + 3600e3); return m ? m.c : null; };
  const sat = x => H.map(h => { const t = x.t + h*3600e3; if(Date.now() < t) return `<span class="sl">${h} sa ⏳</span>`; const v = fiyatAn(t) ?? (Date.now() - t < 3600e3 ? D.f : null); if(!v) return `<span class="sl">${h} sa —</span>`;
    const d = (v/x.f - 1)*100, net = (x.yon === "yukari" ? d : -d) - 0.75; return `<span>${h} sa <b class="${net > 0 ? "trY" : "trK"}">${net > 0 ? "✓" : "✗"} ${fP(d)}</b></span>`; }).join("");
  const tum = L.filter(x => Date.now() - x.t > 4*3600e3), dog = tum.filter(x => { if(x.k !== D.b) return null; const v = fiyatAn(x.t + 4*3600e3); return v && ((x.yon === "yukari" ? v/x.f - 1 : 1 - v/x.f)*100 - 0.75) > 0; });
  el.innerHTML = bu.length ? `<ul class="trTL">${bu.map(x => `<li><b class="${x.yon === "yukari" ? "trY" : "trK"}">${x.yon === "yukari" ? "▲" : "▼"}</b><span>${new Date(x.t).toLocaleString("tr-TR", { day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit" })} · ${fTL(x.kur ? x.f*x.kur : tl(x.f))} <a class="sl" style="cursor:pointer;float:right" onclick="TRP.tahminSil(${x.id})">sil</a></span><div class="trTS">${sat(x)}</div></li>`).join("")}</ul>
    <div class="trNot">✓ = yön doğru ve hareket %0,75 masrafı aştı. Bu coinde 4 saati dolan ${tum.filter(x => x.k === D.b).length} tahminin ${dog.length}'i tuttu. Amaç kendi gözümüzü ölçmek: 20-30 tahmin birikince isabetin rastgele (%50) üstünde mi, göreceğiz.</div>`
    : `<div class="trNot">Henüz bu coinde tahmin yok. Karar kutusundaki 📌 tuşlarıyla "şimdi yükselir / düşer" diye kaydet; program 1, 4, 12 ve 24 saat sonra ne olduğunu kendisi yazar.</div>`; }
/* sekme / pencere gizliyken canli baglanti durur (oyun oynarken yormasin), gorununce yeniden baglanir */
document.addEventListener("visibilitychange", () => { try{ if(document.hidden){ if(T.ws) canliKapat(); } else if(document.getElementById("trSayfa") && T.d && !T.d.yuk && !T.ws){ canliAc(T.d.b); } }catch(err){} });

async function ekran(arg){ if(arg){ const k = String(arg).split(":").pop().toUpperCase(); if(MIDAS.includes(k) || T.tik[k]) T.sec = k; }
  stil(); canliKapat(); T.ser = null; T.czKey = ""; document.body.classList.add("trMod");
  const ust = typeof head === "function" ? head("Piyasa", "pcGit('ana')") : "";
  app.innerHTML = ust + `<div id="trSayfa"><div class="trSeans" id="trSeans"></div>
    <div class="trIzgara"><div class="trKutu trKutuL"><input class="trAra" id="trAraG" placeholder="Coin ara (Midas listesi)…" oninput="TRP.araG(this.value)"><div class="trAvci" id="trAvci"></div><div class="trListe" id="trListe"></div></div>
      <div class="trOrta" id="trOrta"></div><div class="trSag" id="trSag"></div></div></div>`;
  seansCiz(); listeCiz(); avciCiz(); await tikGuncelle(); seansCiz(); listeCiz(); detayYukle(T.sec); avciYukle(true).then(avciCiz);
  clearInterval(T.ustSaat); T.ustSaat = setInterval(async () => { if(!document.getElementById("trSayfa")){ clearInterval(T.ustSaat); return; } seansCiz(); await tikGuncelle(); listeCiz(); await avciYukle(); avciCiz(); const d = document.getElementById("trDeg"); if(d && T.tik[T.sec]){ d.textContent = fP(T.tik[T.sec].ch) + " 24 sa"; d.className = renk(T.tik[T.sec].ch); } }, 60000); }

/* ---------- uygulamaya bagla: eski Piyasalar ekranlari yerine ---------- */
try{ Object.assign(ic, { grafik:'<path d="M3 17l5-5 4 3 8-8"/><path d="M15 7h5v5"/>' }); }catch(err){}
try{ UST_EKRAN.piyasa = "ana"; }catch(err){} try{ PC_BASLIK_IKON.piyasa = "grafik"; }catch(err){}
function bagla(){ try{ ekranlar.piyasa = ekran; ekranlar.piyasaDetay = ekran; ekranlar.pzbenim = ekran; ekranlar.pzbot = ekran; }catch(err){} try{ if(typeof PC_AD === "object") PC_AD.piyasa = "Piyasa"; }catch(err){} }
bagla(); setTimeout(bagla, 1500); setTimeout(bagla, 6000);
// telefon ana menusu: PIYASA basligi + Piyasa seridi (eski Piyasalar / Bot kasasi seritleri kalkti)
try{ const eskiA = anaMenu; anaMenu = async function(){ const r = await eskiA.apply(this, arguments);
    try{ if(typeof pcAcik === "function" && pcAcik()) return r; const v = app.querySelector(".vitrin"); if(!v || v.querySelector(".trSerit")) return r;
      v.insertAdjacentHTML("beforeend", `<div class="v46MBas">📈 PİYASA</div><button class="serit kizil trSerit" onclick="go('piyasa')"><div class="sDoku"></div><div class="sCizgi"></div><span class="sIkon">${svg("grafik")}</span><div class="sIcerik"><b>Piyasa</b><small>seanslar · canlı akış · giriş / çıkış</small></div><span class="sOk">${svg("chevron")}</span></button>`); }catch(e){} return r; };
  ekranlar.ana = anaMenu; }catch(err){}
function rayIkon(){ try{ const b = document.querySelector('#pcRay button[data-r="piyasa"]'); if(!b) return; const v = b.querySelector("svg"); if(!v || !v.innerHTML.trim()){ v?.remove(); b.insertAdjacentHTML("afterbegin", svg("grafik")); } }catch(err){} }
try{ const eskiC = ekraniCiz; ekraniCiz = function(r){ if(r !== "piyasa" && r !== "piyasaDetay"){ canliKapat(); clearInterval(T.ustSaat); document.body.classList.remove("trMod"); } const x = eskiC.apply(this, arguments); setTimeout(rayIkon, 0); return x; }; }catch(err){}
setTimeout(rayIkon, 1500);
stil();
})();
