// ARSA TAKIP · PIYASA BOTU v2.7 (GitHub Actions'ta 15 dakikada bir calisir; bilgisayar acik/kapali fark etmez)
// v2: BIST (Yahoo gunluk mumlar, TradingView tarayicisindan likit hisse listesi) + 3 sanal kasa (Disiplinli / Piyango / Kumar)
//     Kumar = "indikator konseyi": TradingView'in klasik ucretsiz indikatorleri (EMA 9/21, EMA 50/200, MACD, RSI, Supertrend, UT Bot,
//     Squeeze Momentum, ADX/DMI, Bollinger %B, Ichimoku, hacim, goreli guc) + ogrenen model (lojistik regresyon): hangi indikator
//     ne zaman ise yariyor, gecmis kazanan/kaybeden islemlerden ogrenir; her gun yeniden egitilir, ileri testle olculur.
// Gorevleri:
//   1) 6 saatte bir: Binance'te en cok islem goren 50 coinin gecmis mumlariyla 4 strateji x yuzlerce ayari dener, ileri testle her stratejinin en iyi 5 ayarini secer (egitim)
//      Stratejiler: g1/g3 = tepe kirilimi (24 saat / 2-3 gun), d1/d3 = dipten donus (24 saat / 2-3 gun).
//      Her ayarda BTC trend filtresi de denenir: 0 = filtre yok, 1 = sadece BTC yukselis trendindeyken, 2 = sadece BTC dusus trendindeyken (BTC 4 saatlik, 50 mumluk ortalamaya gore)
//   2) her calismada: ~150 coini tarar, en iyi 5 ayardan herhangi birinin kuralina uyan her coini SANAL islem olarak acar
//   3) her calismada: acik sanal islemleri 15 dakikalik mumlarla sonuclandirir (once hedef mi, once zarar kes mi, sure mi doldu)
// Sonuclar Supabase'e yazilir (piyasa_bot, piyasa_sanal); Arsa Takip uygulamasi oradan okur.
// Gercek para ile HICBIR islem yapmaz. Sadece herkese acik piyasa verisi okur.
// Gerekli GitHub "secrets": SB_URL, SB_SERVICE_KEY, BOT_USER_ID   (kurulum: OKU-BENI-BOT.txt)

const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_KEY || process.env.SB_SERVICE_KEY, UID = process.env.USER_ID || process.env.BOT_USER_ID;
const BN = process.env.BINANCE_BASE || "https://data-api.binance.vision";
const YH = process.env.YAHOO_BASE || "https://query1.finance.yahoo.com", TVB = process.env.TV_BASE || "https://scanner.tradingview.com";
const MASRAF_BIST = +(process.env.MASRAF_BIST || .3);   // Midas BIST komisyonsuz; alis-satis makasi + kayma payi
const BAYAT_DK = +(process.env.BAYAT_DK || 40);
const EGITIM_SAAT = +(process.env.EGITIM_SAAT || 24), TARAMA_COIN = +(process.env.TARAMA_COIN || 150), EGITIM_COIN = 50;
if(!SB || !KEY || !UID){ console.error("SB_URL / SB_SERVICE_KEY / BOT_USER_ID eksik (GitHub > Settings > Secrets and variables > Actions)"); process.exit(1); }

const IZGARA = { hedefK:[.6, .8, 1, 1.3, 1.7], stopK:[.5, .7, 1, 1.4], rsiMax:[70, 80, 95], hk:[1, 1.5, 2.5], L:[1, 2, 4], dMin:[-1, .03], rj:[0, 1] };
const IZGARA_PG = { hedefK:[2, 3, 4.5, 6], stopK:[1, 1.5, 2], rsiMax:[85, 99], hk:[2, 3, 5], L:[1, 2, 4], dMin:[-1], rj:[0, 1] };   // piyango: buyuk hedef, hacim patlamasi, 1 hafta
const IZGARA_PGDIP = { rsiMin:[20, 25, 30], dusK:[1.5, 2.5, 3.5], hedefK:[1.5, 2, 3], stopK:[1, 1.5], yesil:[0, 1], rj:[0, 2] };   // v2.4 piyango-dip: ayi piyasasinda da calisir (sert dususten donus, buyuk hedef)
const IZGARA_GC = { yak:[0, .5, 1], hedefK:[.5, .7, .9, 1.2], stopK:[.5, .7, 1], rsiMax:[60, 70], rj:[0, 1] };   // v4.1 trader: yukselen trendde EMA20'ye geri cekilmeden donus
const IZGARA_DIP = { rsiMin:[20, 25, 30, 35], dusK:[1.5, 2.5, 3.5], hedefK:[.6, .8, 1, 1.3], stopK:[.7, 1, 1.4], yesil:[0, 1], rj:[0, 1, 2] };
const H1 = { iv:"1h", H:24, Lb:12, olcek:8, tMin:.015, tMax:.15, sMin:.01, sMax:.08, gun:24, ms:3600000 }, H4 = { iv:"4h", H:18, Lb:21, olcek:12, tMin:.03, tMax:.35, sMin:.02, sMax:.15, gun:6, ms:4*3600000 };
// v2.6 TRADER: kisa vadeli al-sat (15 dk / 1 saat mumlar, birkac saatlik islemler). Binance TR komisyonu + kayma payi icin gercekci %0,3 masraf.
const MASRAF_TRADER = +(process.env.MASRAF_TRADER || .3);
const M15 = { iv:"15m", H:16, Lb:16, olcek:4, tMin:.006, tMax:.05, sMin:.004, sMax:.03, gun:96, ms:15*60000, masraf:MASRAF_TRADER, bayat:20 };
const TF = { pp:{ ...H1, tip:"pg", ad:"Piyango · hacim patlaması (saatlik)", H:30, Lb:24, olcek:24, tMin:.1, tMax:2, sMin:.05, sMax:.15, gun:24, bayat:25 },   // v5.7: saatlik mumda hacim patlamasiyla kirilim, 1-2 gunde buyuk hedef
             g1:{ ...H1, tip:"kir", ad:"Kırılım · 24 saat" }, g3:{ ...H4, tip:"kir", ad:"Kırılım · 2-3 gün" },
             d1:{ ...H1, tip:"dip", ad:"Dipten dönüş · 24 saat" }, d3:{ ...H4, tip:"dip", ad:"Dipten dönüş · 2-3 gün" },
             p4:{ ...H4, tip:"pg", ad:"Piyango · 1 hafta", H:42, Lb:42, olcek:24, tMin:.08, tMax:1.2, sMin:.05, sMax:.25 },
             bp:{ pazar:"bist", iv:"1d", tip:"pg", ad:"Piyango · BIST 2 hafta", H:10, Lb:20, olcek:5, tMin:.06, tMax:.5, sMin:.04, sMax:.15, gun:5, ms:86400000 },
             pd:{ ...H4, tip:"dip", G:"pgdip", ck:true, ad:"Piyango · dipten dönüş (kripto)", H:42, Lb:42, olcek:24, tMin:.08, tMax:.6, sMin:.04, sMax:.15 },
             bd:{ pazar:"bist", iv:"1d", tip:"dip", G:"pgdip", ad:"Piyango · dipten dönüş (BIST)", H:10, Lb:20, olcek:5, tMin:.06, tMax:.4, sMin:.04, sMax:.12, gun:5, ms:86400000 },
             t1:{ ...M15, tip:"kir", ad:"Trader · kırılım 15 dk" },
             t2:{ ...M15, tip:"dip", ad:"Trader · dipten dönüş 15 dk" },
             t3:{ ...H1, tip:"dip", ad:"Trader · dipten dönüş 1 saat", H:8, olcek:5, tMin:.01, tMax:.08, sMin:.007, sMax:.05, masraf:MASRAF_TRADER, bayat:30 } };
const MASRAF_NASDAQ = +(process.env.MASRAF_NASDAQ || .3);   // Midas ABD: dusuk komisyon + kur makasi + kayma payi
// v2.9 TRADER BIST + NASDAQ: Yahoo 60 dk mumlar. uzat = islem suresini takvim saatine cevirme (seans disi saatler + hafta sonu)
const TRB = { pazar:"bist", iv:"60m", H:4, Lb:12, olcek:3, tMin:.008, tMax:.05, sMin:.006, sMax:.03, gun:9, ms:3600000, masraf:MASRAF_BIST, bayat:55, uzat:1.1, kapanisUtc:15 };   // BIST seans 10-18 TR = 07-15 UTC
const TRN = { ...TRB, pazar:"nasdaq", H:3, gun:7, masraf:MASRAF_NASDAQ, kapanisUtc:20 };   // gun ici: kapanistan H saat once girer, gece tasimaz
// v5.2 HER PIYASADA HER KASA: gunluk mumlarla BIST ve NASDAQ swing (disiplinli kasa) + NASDAQ piyango. Once sadece kripto vardi, NASDAQ'ta hic swing yoktu.
const GN = { iv:"1d", H:8, Lb:20, olcek:5, tMin:.04, tMax:.3, sMin:.03, sMax:.1, gun:5, ms:86400000 };
Object.assign(TF, { bk:{ ...GN, pazar:"bist", tip:"kir", ad:"Kırılım · BIST 1-2 hafta" }, bs:{ ...GN, pazar:"bist", tip:"dip", ad:"Dipten dönüş · BIST 1-2 hafta" },
                    nk:{ ...GN, pazar:"nasdaq", tip:"kir", ad:"Kırılım · NASDAQ 1-2 hafta", masraf:MASRAF_NASDAQ }, ns:{ ...GN, pazar:"nasdaq", tip:"dip", ad:"Dipten dönüş · NASDAQ 1-2 hafta", masraf:MASRAF_NASDAQ },
                    np:{ pazar:"nasdaq", iv:"1d", tip:"pg", ad:"Piyango · NASDAQ 2 hafta", H:10, Lb:20, olcek:5, tMin:.06, tMax:.5, sMin:.04, sMax:.15, gun:5, ms:86400000, masraf:MASRAF_NASDAQ },
                    ck:{ ...GN, tip:"kir", ad:"Kırılım · kripto 1-2 hafta (günlük)", bayat:90 }, cs:{ ...GN, tip:"dip", ad:"Dipten dönüş · kripto 1-2 hafta (günlük)", bayat:90 },
                    cp:{ iv:"1d", tip:"pg", ad:"Piyango · kripto 2 hafta (günlük)", H:12, Lb:20, olcek:5, tMin:.08, tMax:.8, sMin:.05, sMax:.2, gun:5, ms:86400000, bayat:90 },
                    cd:{ iv:"1d", tip:"dip", G:"pgdip", ad:"Piyango · dipten dönüş (kripto günlük)", H:12, Lb:20, olcek:5, tMin:.08, tMax:.6, sMin:.05, sMax:.15, gun:5, ms:86400000, bayat:90 },
                    nd:{ pazar:"nasdaq", iv:"1d", tip:"dip", G:"pgdip", ad:"Piyango · dipten dönüş (NASDAQ)", H:10, Lb:20, olcek:5, tMin:.06, tMax:.4, sMin:.04, sMax:.12, gun:5, ms:86400000, masraf:MASRAF_NASDAQ } });
Object.assign(TF, { tc:{ ...M15, tip:"gc", ad:"Trader · trendde geri çekilme 15 dk (kripto)" }, tg:{ ...TRB, tip:"gc", ad:"Trader · BIST trendde geri çekilme 1 saat" }, tm:{ ...TRN, tip:"gc", ad:"Trader · NASDAQ trendde geri çekilme 1 saat" },
                    tb:{ ...TRB, tip:"dip", ad:"Trader · BIST dipten dönüş 1 saat" }, tk:{ ...TRB, tip:"kir", ad:"Trader · BIST kırılım 1 saat" },
                    tn:{ ...TRN, tip:"dip", ad:"Trader · NASDAQ dipten dönüş 1 saat" }, tq:{ ...TRN, tip:"kir", ad:"Trader · NASDAQ kırılım 1 saat" } });
// v3.0: NASDAQ kapanisi yaz/kis saatine gore (NY 16:00 = kisin 21:00 UTC / TR 00:00, yazin 20:00 UTC / TR 23:00). BIST sabit 15:00 UTC (TR 18:00).
function kapSaat(T, t){ if(T.pazar !== "nasdaq") return T.kapanisUtc;
  try{ const m = new Intl.DateTimeFormat("en-US", { timeZone:"America/New_York", timeZoneName:"shortOffset" }).formatToParts(new Date(t)).find(x => x.type === "timeZoneName")?.value.match(/GMT([+-]\d+)/);
    if(m) return 16 - +m[1]; }catch(e){} return T.kapanisUtc; }
const TRADER = new Set(["t1", "t2", "t3", "tb", "tk", "tn", "tq", "tc", "tg", "tm"]);
const ONEK = { kripto:"KRIPTO:", bist:"BIST:", nasdaq:"NASDAQ:" };   // trader kasasinin stratejileri
const PIYANGO = new Set(["p4", "bp", "pd", "bd", "np", "nd", "cp", "cd", "pp", "kp", "rd", "ls"]);   // piyango kasasinin stratejileri (disiplinli kasaya girmez)
// v2.4 veri guvenligi: token bolunmesi / yeniden fiyatlama (ör. SNDKB 748 $ -> 81 $) ATR ve tepe hesabini bozar -> o coini atla
function sicrama(R, son = 200){ const c = R?.c || []; for(let j = Math.max(1, c.length - son); j < c.length; j++){ const r = c[j]/c[j-1]; if(!(r > 0) || r > 2.5 || r < .4) return true; } return false; }
const seviyeOk = (giris, hedef, stop, maks) => stop > 0 && stop < giris && hedef > giris && 1 - stop/giris <= maks;
const pazarOf = T => T.pazar || "kripto";
// v4.3 kayma / likidite maliyeti: az islem goren varlikta alis-satis makasi ve kayma buyur -> sanal sonuca ek maliyet (gercege yaklassin)
function likEk(pz, hacim){ const h = +hacim || 0; if(!h) return 0; if(pz === "kripto") return h < 3e6 ? .4 : h < 15e6 ? .2 : h < 50e6 ? .08 : 0; if(pz === "bist") return h < 30e6 ? .4 : h < 150e6 ? .2 : h < 500e6 ? .08 : 0; return h < 20e6 ? .2 : h < 80e6 ? .05 : 0; }
function likMasraf(T, pz, x, masraf){ const taban = T.masraf ?? (pz === "bist" ? MASRAF_BIST : pz === "nasdaq" ? MASRAF_NASDAQ : masraf), ek = likEk(pz, x.hacim); return ek || T.masraf != null ? { masraf:+(taban + ek).toFixed(3), ...(ek ? { lik:ek } : {}) } : {}; }
const ayarlar = T => { const S = [];
  if(T.tip === "pg"){ const G = IZGARA_PG; for(const a of G.hedefK) for(const b of G.stopK) for(const r of G.rsiMax) for(const h of G.hk) for(const L of G.L) for(const dm of G.dMin) for(const rj of G.rj) S.push({ hedefK:a, stopK:b, rsiMax:r, hk:h, L, dMin:dm, rj }); return S; }
  if(T.tip === "kir"){ for(const a of IZGARA.hedefK) for(const b of IZGARA.stopK) for(const r of IZGARA.rsiMax) for(const h of IZGARA.hk) for(const L of IZGARA.L) for(const dm of IZGARA.dMin) for(const rj of IZGARA.rj) S.push({ hedefK:a, stopK:b, rsiMax:r, hk:h, L, dMin:dm, rj }); }
  else if(T.tip === "gc"){ const G = IZGARA_GC; for(const y of G.yak) for(const a of G.hedefK) for(const b of G.stopK) for(const r of G.rsiMax) for(const rj of G.rj) S.push({ yak:y, hedefK:a, stopK:b, rsiMax:r, rj, L:1 }); }
  else { const G = T.G === "pgdip" ? IZGARA_PGDIP : IZGARA_DIP; for(const r of G.rsiMin) for(const d of G.dusK) for(const a of G.hedefK) for(const b of G.stopK) for(const y of G.yesil) for(const rj of G.rj) S.push({ rsiMin:r, dusK:d, hedefK:a, stopK:b, yesil:y, rj, L:1 }); }
  return S; };
const ayarKimlik = (tf, P) => tf + ":" + Object.keys(P || {}).sort().map(k => k + "=" + P[k]).join(",");
const ayarAnahtar = (T, P) => T.tip === "gc" ? `${P.hedefK}|${P.stopK}|${P.yak}` : T.tip !== "dip" ? `${P.hedefK}|${P.stopK}|${P.L}` : `${P.rsiMin}|${P.dusK}|${P.stopK}`;
const HARIC = /^(USDC|FDUSD|TUSD|USDP|EUR|TRY|BUSD|DAI|PAXG|WBTC|USD1|BFUSD|XUSD|AEUR|EURI|UST|USTC)$/;
const bekle = ms => new Promise(r => setTimeout(r, ms));

/* ---------- yardimcilar ---------- */
async function jget(url, deneme = 3, opt){ for(let i = 0; i < deneme; i++){ try{ const r = await fetch(url, opt); if(r.status === 429 || r.status === 418){ await bekle(3000*(i + 1)); continue; } if(!r.ok) throw new Error(r.status + " " + url); return await r.json(); }catch(e){ if(i === deneme - 1) throw e; await bekle(800); } } }
async function havuz(L, n, f){ const R = []; let i = 0; await Promise.all(Array.from({ length:n }, async () => { while(i < L.length){ const j = i++; try{ R[j] = await f(L[j], j); }catch(e){ R[j] = null; } } })); return R; }
// eski tip service_role anahtari (eyJ...) hem apikey hem Authorization ister; yeni tip gizli anahtar (sb_secret_...) sadece apikey ile gider
const sbH = (ek = {}) => ({ apikey:KEY, ...(/^sb_secret_/.test(KEY) ? {} : { Authorization:"Bearer " + KEY }), "Content-Type":"application/json", ...ek });
async function sb(yol, yontem = "GET", govde, ek){ const r = await fetch(`${SB}/rest/v1/${yol}`, { method:yontem, headers:sbH(ek), body: govde ? JSON.stringify(govde) : undefined });
  if(!r.ok) throw new Error(`Supabase ${yontem} ${yol.split("?")[0]}: ${r.status} ${(await r.text()).slice(0, 300)}`); const t = await r.text(); return t ? JSON.parse(t) : null; }
// Supabase tek istekte en fazla 1000 satir doner -> hepsini sayfa sayfa cek
async function sbHepsi(yol){ const L = []; for(let o = 0; o < 200000; o += 1000){ const p = await sb(`${yol}&order=id.asc&limit=1000&offset=${o}`); if(!Array.isArray(p) || !p.length) break; L.push(...p); if(p.length < 1000) break; } return L; }
async function klines(sem, iv, lim, bas){ const r = await jget(`${BN}/api/v3/klines?symbol=${sem}&interval=${iv}&limit=${lim}${bas ? "&startTime=" + bas : ""}`);
  const v = { t:[], o:[], h:[], l:[], c:[], v:[], kap:[], tb:[] }; (r || []).forEach(x => { v.t.push(Math.round(x[0]/1000)); v.o.push(+x[1]); v.h.push(+x[2]); v.l.push(+x[3]); v.c.push(+x[4]); v.v.push(+x[7]); v.kap.push(+x[6]); v.tb.push(+x[10] || 0); }); return v; }
/* v5.3 sadece Binance TR'de alinip satilabilen coinler: gercek paraya gecince bot ayni coinleri Binance TR'de alacak. Liste alinamazsa (gecici hata) son bilinen liste, o da yoksa filtresiz. */
let BTR = null, BTR_KAYNAK = "", BTR_T = 0;   // v6.9: listenin kaynagi ve tarihi (kasa girisi sadece yetkili ve taze listeyle)
async function binanceTrSet(){ if(BTR) return BTR; let yedek = null;
  try{ const r = await sb("piyasa_analiz?kaynak=eq.binancetr&order=created_at.desc&limit=1&select=veri,created_at"), v = r?.[0]?.veri; if(v?.L?.length > 30 && Date.now() - (v.t || 0) < 10*86400000){ if(Date.now() - (v.t || 0) > 2*86400000) yedek = v;   // v6.11: 2 gunden eski uygulama listesi once canli kaynaklari dene
      else { BTR = new Set(v.L); BTR_KAYNAK = "uygulama"; BTR_T = v.t || 0; console.log(`Binance TR: ${BTR.size} coin alinip satilabiliyor (uygulamanin Turkiye'den cektigi liste, ${new Date(v.t).toISOString().slice(0, 10)})`); return BTR; } } }catch(e){ console.log("Binance TR listesi (kayit):", e.message.slice(0, 80)); }
  for(const u of ["https://www.binance.tr/open/v1/common/symbols", "https://api.binance.me/api/v3/exchangeInfo"]){ try{ const j = await jget(u, 2, UA_JSON), L = j?.data?.list || j?.symbols || [];
      const S = new Set(L.filter(x => (x.spotTradingEnable ?? 1) && (x.status == null || x.status === 1 || x.status === "TRADING")).map(x => x.baseAsset).filter(Boolean)); if(S.size > 30){ BTR = S; BTR_KAYNAK = u.includes("binance.tr") ? "binance.tr" : "binance.me"; BTR_T = Date.now(); console.log(`Binance TR: ${S.size} coin alinip satilabiliyor (${BTR_KAYNAK})`); return BTR; } }catch(e){ console.log("Binance TR listesi:", u.slice(8, 30), e.message.slice(0, 80)); } }
  if(yedek){ BTR = new Set(yedek.L); BTR_KAYNAK = "uygulama"; BTR_T = yedek.t || 0; console.log(`Binance TR: ${BTR.size} coin (uygulama listesi ${Math.round((Date.now() - BTR_T)/86400000)} gunluk; canli kaynak yok)`); return BTR; }
  // v5.4: Binance TR, ABD sunucularina 451 donuyor. Binance TR'nin TL emir defteri Binance'in TRY paritelerine bagli -> TRY paritesi olan coinler = Binance TR'de alinip satilabilenler
  try{ const j = await jget(`${BN}/api/v3/exchangeInfo?permissions=SPOT`, 2, UA_JSON), S = new Set((j?.symbols || []).filter(x => x.quoteAsset === "TRY" && x.status === "TRADING").map(x => x.baseAsset));
    if(S.size > 30){ BTR = S; BTR_KAYNAK = "try-vekil"; BTR_T = Date.now(); console.log(`Binance TR: ${S.size} coin alinip satilabiliyor (Binance TRY pariteleri, vekil)`); return BTR; } console.log(`Binance TR: TRY paritesi az (${S.size})`); }catch(e){ console.log("Binance TR listesi: TRY pariteleri", e.message); }
  return null; }
const UA_JSON = { headers:{ "User-Agent":"Mozilla/5.0", Accept:"application/json" } };
let TREND = [];   // CoinGecko trend listesi (sembol)
/* v6.0 HABER KATMANI (ucretsiz): borsa listeleme duyurulari (Binance, Upbit), DEX'te one cikanlar (DexScreener), token kilit acilimlari (DefiLlama),
   vadeli piyasa sikismasi (uygulamanin Turkiye'den topladigi fonlama / acik pozisyon / long-short / likidasyon). Her kaynak ayri denenir; ulasilamayan atlanir ve loglanir. */
async function haberYukle(eski){ const H = { t:Date.now(), listing:[], dex:[], unlock:[], kaynak:{} }, J = async (u, o) => { try{ const r = await fetch(u, { headers:{ "User-Agent":"Mozilla/5.0", Accept:"application/json" }, ...(o || {}) }); if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ return { _hata:e.message }; } };
  const coinAl = t => [...new Set((String(t).match(/\(([A-Z0-9]{2,12})\)/g) || []).map(x => x.slice(1, -1)))];
  const [BN1, UP, DX, DXP, LL, UM, UPC] = await Promise.all([
    J("https://www.binance.com/bapi/apex/v1/public/apex/cms/article/list/query?type=1&pageNo=1&pageSize=15&catalogId=48"),
    J("https://api-manager.upbit.com/api/v1/announcements?os=web&page=1&per_page=20&category=trade"),
    J("https://api.dexscreener.com/token-boosts/top/v1"), J("https://api.dexscreener.com/token-profiles/latest/v1"),
    (eski?.unlockT && Date.now() - eski.unlockT < 12*3600000) ? Promise.resolve({ _onb:eski.unlock }) : J("https://api.llama.fi/emissions"),
    J("https://api.upbit.com/v1/market/all?isDetails=false"),
    sb("piyasa_analiz?kaynak=eq.upbitDuyuru&order=created_at.desc&limit=3&select=veri").catch(() => [])]);
  // Upbit (Kore): yeni KRW pazari acilmasi = listeleme (en guclu pompa tetiklerinden). Market listesini onceki turla karsilastir; uygulamanin Turkiye'den okudugu duyurular da eklenir
  const krw = Array.isArray(UM) ? UM.filter(m => /^KRW-/.test(m.market)).map(m => m.market.slice(4)) : null; H.kaynak.upbitPazar = UM?._hata ? "hata " + UM._hata : krw?.length;
  // v6.65 "ilk erisim": KRW'den once Upbit'te BTC/USDT pazari yoksa Koreli alici bu coine ilk kez erisiyor (2 Ara testi, 13 olay: ort +%8,8, medyan -%0,7; varsa 18 olay ort -%0,5)
  const upTum = Array.isArray(UM) ? UM.map(m => m.market) : null; if(upTum) H.upbitTum = upTum; else if(eski?.upbitTum) H.upbitTum = eski.upbitTum; const eskiTum = eski?.upbitTum?.length ? new Set(eski.upbitTum) : null, simdiTum = new Set(H.upbitTum || []);
  if(krw){ H.upbitSet = krw; if(eski?.upbitSet?.length){ const once = new Set(eski.upbitSet); krw.filter(c => !once.has(c)).forEach(c => H.listing.push({ borsa:"Upbit", baslik:`Upbit KRW pazarı açıldı: ${c}`, coin:[c], t:Date.now(), ilk:eskiTum ? !(eskiTum.has("BTC-" + c) || eskiTum.has("USDT-" + c)) : null })); } }
  else if(eski?.upbitSet) H.upbitSet = eski.upbitSet;
  // v6.19 KORE IZI: yeni KRW pazari ilk goruldugu an kalici kaydedilir (Upbit + Bithumb). Test: pazar listede DUYURUDA mi ACILISTA mi beliriyor?
  //   (geriye donuk: Binance fiyati Kore acilisindan onceki 3 saatte ort. +%32; acilistan 60 dk once girmek +%13/1sa, acilista girmek -%8/12sa)
  try{ const BM = await J("https://api.bithumb.com/v1/market/all?isDetails=false"), bk = Array.isArray(BM) ? BM.filter(m => /^KRW-/.test(m.market)).map(m => m.market.slice(4)) : null; H.kaynak.bithumbPazar = BM?._hata ? "hata " + BM._hata : bk?.length;
    if(bk){ H.bithumbSet = bk; if(eski?.bithumbSet?.length){ const once = new Set(eski.bithumbSet); bk.filter(c => !once.has(c)).forEach(c => H.listing.push({ borsa:"Bithumb", baslik:`Bithumb KRW pazarı açıldı: ${c}`, coin:[c], t:Date.now() })); } } else if(eski?.bithumbSet) H.bithumbSet = eski.bithumbSet;
    H.koreKayit = (eski?.koreKayit || []).filter(k => Date.now() - k[1] < 7*864e5); const kk = new Set(H.koreKayit.map(k => k[0]));
    const yeniK = H.listing.filter(l => /Upbit|Bithumb/.test(l.borsa) && Date.now() - l.t < 3*3600e3 && !kk.has(l.borsa + "|" + l.coin.join(",") + "|" + (/KRW pazarı açıldı/.test(l.baslik) ? "pazar" : "duyuru")));
    yeniK.forEach(l => H.koreKayit.push([l.borsa + "|" + l.coin.join(",") + "|" + (/KRW pazarı açıldı/.test(l.baslik) ? "pazar" : "duyuru"), Date.now()]));
    // v6.63: Kore kodu Binance'tekinden farkli olabilir (Upbit MEME2 = Binance MEME): once aynen, yoksa sondaki rakamlar atilarak eslestir. Son 2 saatlik degisim ve TL fiyat bildirime eklenir.
    const kurK = await J(`${BN}/api/v3/ticker/price?symbol=USDTTRY`).then(x => +x?.price || null).catch(() => null);
    for(const l of yeniK){ l.tBot = Date.now(); if(!/KRW pazarı açıldı/.test(l.baslik)) l.tDuy = l.t; try{ const c0 = l.coin[0]; for(const c of [...new Set([c0, c0.replace(/\d+$/, "")])].filter(Boolean)){ const p = await J(`${BN}/api/v3/ticker/24hr?symbol=${c}USDT`); if(!(+p?.lastPrice > 0)) continue;
        l.bn = c; l.f = +p.lastPrice; l.ch24 = p.priceChangePercent != null ? +(+p.priceChangePercent).toFixed(1) : null; l.ftl = kurK ? +(l.f*kurK).toPrecision(4) : null;
        const k = await J(`${BN}/api/v3/klines?symbol=${c}USDT&interval=1h&limit=3`); if(Array.isArray(k) && k.length === 3) l.ch2 = +((l.f/+k[0][1] - 1)*100).toFixed(1); break; } }catch(e){} }
    if(yeniK.length) await sb("piyasa_analiz", "POST", yeniK.map(l => ({ user_id:UID, sembol:"KORE:" + l.coin[0], kaynak:"koreYeniPazar", veri:{ borsa:l.borsa, c:l.coin[0], bn:l.bn ?? null, ch2:l.ch2 ?? null, ilk:l.ilk ?? null, tDuy:l.tDuy ?? null, tur:/KRW pazarı açıldı/.test(l.baslik) ? "pazar" : "duyuru", baslik:String(l.baslik).slice(0, 140), gor:l.t, botGor:Date.now(), f:l.f ?? null, ch24:l.ch24 ?? null } }))); }catch(e){ console.log("kore izi:", e.message); }
  (UPC || []).flatMap(x => x.veri?.L || []).forEach(o => { if(o?.coin?.length && !H.listing.some(l => l.borsa === "Upbit" && l.coin.join() === o.coin.join())) H.listing.push({ borsa:"Upbit", baslik:o.baslik, coin:o.coin, t:o.t, ilk:simdiTum.size ? !(simdiTum.has("BTC-" + o.coin[0]) || simdiTum.has("USDT-" + o.coin[0])) : null }); });
  (eski?.listing || []).forEach(o => { if(Date.now() - o.t < 7*86400000 && !H.listing.some(l => l.borsa === o.borsa && l.coin.join() === o.coin.join())) H.listing.push(o); });
  // v6.66 KORE CANLI KARNESI (ileri test): bot gordugu an fiyat, 60 dk sonra, 24 saatte tepe/dip, +%100 goren ve oncesindeki dip. Duyuru saati biliniyorsa (PC) duyurudan beri de.
  for(const l of H.listing){ if(!/Upbit|Bithumb/.test(l.borsa) || !l.bn || !l.tBot || l.k?.son || Date.now() - l.tBot > 27*3600e3) continue; try{ const b0 = Math.min(l.tBot, l.tDuy || l.tBot) - 5*60e3, K = await J(`${BN}/api/v3/klines?symbol=${l.bn}USDT&interval=5m&startTime=${b0}&limit=300`); if(!Array.isArray(K) || !K.length) continue;
      const Q = K.map(k => [+k[0], +k[1], +k[2], +k[3], +k[4]]), ic = t => Q.findIndex(k => k[0] + 300e3 > t), ib = ic(l.tBot); if(ib < 0) continue; const pB = Q[ib][1], k = { pB };
      if(l.tDuy){ const id = ic(l.tDuy); if(id >= 0){ k.pD = Q[id][1]; k.dB = +((pB/k.pD - 1)*100).toFixed(1); } }
      const i60 = ic(l.tBot + 60*60e3); if(i60 > ib && Q[i60][0] + 300e3 <= Date.now()) k.r60 = +((Q[i60][4]/pB - 1)*100 - .75).toFixed(1);
      let mx = 0, mn = 0, hit = null, ddH = 0; for(let j = ib; j < Q.length && Q[j][0] < l.tBot + 24*3600e3; j++){ const h = Q[j][2]/pB - 1, lo = Q[j][3]/pB - 1; if(hit == null){ ddH = Math.min(ddH, lo); if(h >= 1) hit = Q[j][0]; } mx = Math.max(mx, h); mn = Math.min(mn, lo); }
      k.mx = +(mx*100).toFixed(1); k.mn = +(mn*100).toFixed(1); if(hit) { k.hit100 = hit; k.ddOnce = +(ddH*100).toFixed(1); } k.simdi = +((Q[Q.length - 1][4]/pB - 1)*100).toFixed(1); k.son = Date.now() - l.tBot > 24*3600e3; l.k = k; }catch(e){} }
  const bnL = BN1?.data?.catalogs?.[0]?.articles || BN1?.data?.articles || []; H.kaynak.binance = BN1?._hata ? "hata " + BN1._hata : bnL.length;
  bnL.forEach(a => { const c = coinAl(a.title); if(c.length && !/delist|remov|deprecat|cease|suspend|halt|terminat|monitoring tag/i.test(a.title) && /\bwill list\b|\blisting\b|will add|launchpool|hodler|will open trading/i.test(a.title) && +a.releaseDate > 0) H.listing.push({ borsa:"Binance", baslik:a.title, coin:c, t:+a.releaseDate }); });   // v6.8: "delist" de "list" iceriyordu; tarihsiz duyuru otomatik giris yapmaz
  let upL = UP?.data?.notices || UP?.data?.list || []; H.kaynak.upbit = UP?._hata ? "hata " + UP._hata : upL.length;
  // v7.50: "announcements" ucu ABD'den kapali olabiliyor; eski "notices" ucu GitHub runner'dan calisiyor (9 Ara 2026 testi). Bos gelirse yedege gec.
  if(!upL.length){ const U2 = await J("https://api-manager.upbit.com/api/v1/notices?page=1&per_page=20&thread_name=general"); upL = U2?.data?.list || []; H.kaynak.upbit = (U2?._hata ? "hata " + U2._hata : upL.length) + " (yedek uç)"; }
  upL.forEach(a => { const tt = a.title || ""; const c = coinAl(tt); const tu = Date.parse(a.listed_at || a.first_listed_at || a.created_at); if(c.length && tu > 0 && !/(종료|폐지|유의|delist)/i.test(tt) && /(신규|추가|listing|거래 지원)/i.test(tt)) H.listing.push({ borsa:"Upbit", baslik:tt, coin:c, t:tu }); });
  const dx = [...(Array.isArray(DX) ? DX : []), ...(Array.isArray(DXP) ? DXP : [])]; H.kaynak.dexscreener = DX?._hata ? "hata " + DX._hata : dx.length;
  H.dex = [...new Map(dx.filter(x => x.tokenAddress).map(x => [x.tokenAddress, { zincir:x.chainId, adres:x.tokenAddress, aciklama:String(x.description || "").slice(0, 80), url:x.url, boost:x.totalAmount || x.amount || 0 }])).values()].slice(0, 30);
  if(LL?._onb){ H.unlock = LL._onb; H.unlockT = eski.unlockT; H.kaynak.defillama = "önbellek"; }
  else { const L = Array.isArray(LL) ? LL : LL?.data || []; H.kaynak.defillama = LL?._hata ? "hata " + LL._hata : L.length; const simdi = Date.now()/1000;
    L.forEach(p => { const sem = String(p.token || p.symbol || p.gecko_symbol || "").toUpperCase().replace(/^COINGECKO:/, ""); const ev = (p.events || p.upcomingEvent || []).filter ? (p.events || []).filter(e => e.timestamp > simdi && e.timestamp < simdi + 21*86400) : [];
      const np = p.nextEvent ? [p.nextEvent] : ev; for(const e of np){ const ts = +(e.date || e.timestamp), mik = +(e.toUnlock || e.noOfTokens?.reduce?.((a, b) => a + b, 0) || 0); if(ts > simdi && ts < simdi + 21*86400) H.unlock.push({ coin:sem || p.name, ad:p.name, t:ts*1000, miktar:mik, oran:p.circSupply ? +(mik/p.circSupply*100).toFixed(1) : null }); } });
    H.unlock = H.unlock.sort((a, b) => a.t - b.t).slice(0, 60); H.unlockT = Date.now(); }
  console.log(`haber: listeleme ${H.listing.length} · DEX ${H.dex.length} · kilit acilimi ${H.unlock.length} · kaynaklar ${JSON.stringify(H.kaynak)}`);
  return H; }
// uygulamanin topladigi vadeli piyasa verisinden sikisma skoru: fonlama eksi + acik pozisyon artiyor + long/short dusuk -> short sikismasi adayi
async function sikismaYukle(){ try{ const r = await sb("piyasa_analiz?kaynak=eq.pbVeri&order=created_at.desc&limit=4&select=veri"); const L = (r || []).map(x => x.veri).filter(v => v?.F); if(!L.length) return {}; const S = {}, son = L[0], once = L[L.length - 1];
    if(Date.now() - son.t > 3*3600000) return {};
    for(const [b, v] of Object.entries(son.F)){ const [fon, oi] = v, o0 = once.F?.[b]?.[1], oiD = o0 ? oi/o0 - 1 : 0, ls = v[4]; let sk = 0; if(fon < -.01) sk += Math.min(3, -fon*50); if(oiD > .05) sk += Math.min(3, oiD*20); if(ls != null && ls < 1) sk += (1 - ls)*3; if(fon > .05) sk -= 2; S[b] = { sk:+sk.toFixed(2), fon, oiD:+(oiD*100).toFixed(1), ls }; }
    return S; }catch(e){ return {}; } }
async function trendYukle(){ try{ const j = await jget("https://api.coingecko.com/api/v3/search/trending", 2); TREND = (j?.coins || []).map(c => String(c.item?.symbol || "").toUpperCase()).filter(Boolean); console.log(`CoinGecko trend: ${TREND.slice(0, 10).join(", ")}`);
    // v6.21 TREND ARSIVI: her tur listeyi sirasiyla kaydet -> "trende giren coin sonraki saatlerde ne yapiyor (rastgeleye gore)" testi
    if(TREND.length) sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"CG_TREND", kaynak:"cgTrend", veri:{ t:Date.now(), L:TREND.slice(0, 15), id:(j?.coins || []).slice(0, 15).map(c => c.item?.id || null) } }]).catch(e => console.log("trend arsivi:", e.message)); }catch(e){ console.log("CoinGecko trend alinamadi:", e.message); } }
async function coinler(n){ const r = await jget(`${BN}/api/v3/ticker/24hr`), TR = await binanceTrSet().catch(() => null);
  const L = coinlerSuz(r, TR, n), var_ = new Set(L.map(x => x.kod));
  // CoinGecko trend listesindeki coinler (Binance TR'de varsa) hacim sirasina bakilmadan taramaya girer
  for(const s of TREND){ if(var_.has(s)) continue; const t = r.find(x => x.symbol === s + "USDT"); if(!t || (TR && !TR.has(s)) || +t.quoteVolume < 3e5) continue; L.push({ bn:t.symbol, kod:s, d:+t.priceChangePercent, hacim:+t.quoteVolume, trend:true }); var_.add(s); }
  return L; }
function coinlerSuz(r, TR, n){
  return r.filter(t => !TR || TR.has(t.symbol.replace(/USDT$/, ""))).filter(t => /USDT$/.test(t.symbol) && !/(UP|DOWN|BULL|BEAR)USDT$/.test(t.symbol) && !HARIC.test(t.symbol.replace(/USDT$/, "")) && +t.quoteVolume > 1e6 && +t.count > 0)
    .map(t => ({ bn:t.symbol, kod:t.symbol.replace(/USDT$/, ""), d:+t.priceChangePercent, hacim:+t.quoteVolume, ...(TREND.includes(t.symbol.replace(/USDT$/, "")) ? { trend:true } : {}) })).sort((a, b) => b.hacim - a.hacim).slice(0, n); }
const UA = { headers:{ "User-Agent":"Mozilla/5.0 (X11; Linux x86_64) ArsaTakipBot/2.0", Accept:"application/json" } };
async function yahoo(sem, iv, aralik, p1){ const q = p1 ? `period1=${Math.floor(p1/1000)}&period2=${Math.floor(Date.now()/1000) + 3600}` : `range=${aralik}`;
  const r = await jget(`${YH}/v8/finance/chart/${encodeURIComponent(sem)}?interval=${iv}&${q}&includePrePost=false`, 3, UA), x = r?.chart?.result?.[0];
  if(!x?.timestamp) throw new Error("yahoo veri yok " + sem); const Q = x.indicators.quote[0], kapEk = iv === "1d" ? 8.5*3600000 : 3600000, v = { t:[], o:[], h:[], l:[], c:[], v:[], kap:[] };
  x.timestamp.forEach((t, i) => { if(Q.close[i] == null || Q.high[i] == null || Q.low[i] == null) return; v.t.push(t); v.o.push(+Q.open[i] || +Q.close[i]); v.h.push(+Q.high[i]); v.l.push(+Q.low[i]); v.c.push(+Q.close[i]); v.v.push(+(Q.volume[i] || 0)*+Q.close[i]); v.kap.push(t*1000 + kapEk); });
  return v; }
const BIST_YEDEK = ["THYAO","ASELS","GARAN","AKBNK","YKBNK","ISCTR","KCHOL","SAHOL","BIMAS","TUPRS","EREGL","FROTO","TOASO","SISE","TCELL","TTKOM","PGSUS","TAVHL","KRDMD","PETKM","SASA","HEKTS","ARCLK","VESTL","ENKAI","EKGYO","ALARK","MGROS","SOKM","ULKER","AEFES","CCOLA","TTRAK","DOAS","OTKAR","KONTR","ASTOR","SMRTG","ODAS","GUBRF","AKSEN","ENJSA","OYAKC","CIMSA","TSKB","HALKB","VAKBN","DOHOL","TKFEN","MAVI","BRSAN","ISMEN","AGHOL","AKSA","ZOREN","KARSN","EGEEN","TABGD","TURSG","CANTE"];
let BIST_ONB = null;
async function bistListe(n = 80){ if(BIST_ONB) return BIST_ONB;
  try{ const r = await fetch(`${TVB}/turkey/scan`, { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"Value.Traded", operation:"greater", right:2e7 }], markets:["turkey"],
      columns:["name", "close", "Value.Traded", "change", "market_cap_basic", "price_earnings_ttm"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, n] }) });
    const j = await r.json(), L = (j?.data || []).map(x => ({ kod:x.d[0], bn:x.d[0] + ".IS", d:+x.d[3] || 0, hacim:+x.d[2] || 0, fk:x.d[5] })).filter(x => /^[A-Z0-9]{3,6}$/.test(x.kod));
    if(L.length >= 20) return BIST_ONB = L; }catch(e){ console.log("tradingview listesi alinamadi, yedek liste:", e.message); }
  return BIST_ONB = BIST_YEDEK.map(k => ({ kod:k, bn:k + ".IS", d:0, hacim:0 })); }
const NASDAQ_YEDEK = ["AAPL","MSFT","NVDA","AMZN","GOOGL","META","TSLA","AVGO","AMD","NFLX","COST","ADBE","PEP","CSCO","INTC","QCOM","TXN","AMAT","MU","PYPL","ABNB","PANW","CRWD","MRVL","LRCX","KLAC","ASML","PLTR","COIN","SMCI","ARM","SHOP","MSTR","ISRG","AMGN","GILD","BKNG","SBUX","MELI","DDOG"];
let NQ_ONB = null;
async function nasdaqListe(n = 60){ if(NQ_ONB) return NQ_ONB;
  try{ const r = await fetch(`${TVB}/america/scan`, { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"exchange", operation:"equal", right:"NASDAQ" }, { left:"Value.Traded", operation:"greater", right:3e8 }], markets:["america"],
      columns:["name", "close", "Value.Traded", "change"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, n] }) });
    const j = await r.json(), L = (j?.data || []).map(x => ({ kod:x.d[0], bn:x.d[0], d:+x.d[3] || 0, hacim:+x.d[2] || 0 })).filter(x => /^[A-Z]{1,5}$/.test(x.kod));
    if(L.length >= 20) return NQ_ONB = L; }catch(e){ console.log("NASDAQ listesi alinamadi, yedek liste:", e.message); }
  return NQ_ONB = NASDAQ_YEDEK.map(k => ({ kod:k, bn:k, d:0, hacim:0 })); }
async function mumlar(T, x, n){ if(pazarOf(T) === "kripto") return kapaliMumlar(await klines(x.bn, T.iv, n));
  const R = kapaliMumlar(await yahoo(x.bn, T.iv === "1d" ? "1d" : "60m", T.iv === "1d" ? (n > 500 ? "5y" : n >= 250 ? "2y" : "1y") : (n > 500 ? "1y" : "3mo"))); /* v2.5: 300 mum icin 2 yil (1 yil ~250 gun yetmiyordu) */ if(R.c.length > n) for(const a of ["t", "o", "h", "l", "c", "v", "kap"]) R[a] = R[a].slice(-n); return R; }
// uzun gecmis (sayfalayarak): saatlik modelin ~125 gun gormesi icin 3000 mum
async function klinesUzun(sem, iv, n){ const ms = { "1h":3600000, "4h":14400000, "15m":900000, "1d":86400000 }[iv] || 3600000, bas0 = Date.now() - n*ms, P = [];
  for(let b = bas0; b < Date.now() && P.length < 6; b += 1000*ms) P.push(klines(sem, iv, 1000, b));
  const L = await Promise.all(P), v = { t:[], o:[], h:[], l:[], c:[], v:[], kap:[], tb:[] }, gor = new Set();
  for(const R of L) R.t.forEach((t, i) => { if(gor.has(t)) return; gor.add(t); for(const a of ["t", "o", "h", "l", "c", "v", "kap", "tb"]) v[a].push(R[a][i]); }); return v; }
const kapaliMumlar = R => { const n = R.c.length, simdi = Date.now(); if(n && R.kap[n - 1] > simdi){ for(const a of ["t", "o", "h", "l", "c", "v", "kap", "tb"]) if(R[a]) R[a] = R[a].slice(0, -1); } return R; };

/* ---------- gostergeler + simulasyon (uygulamadaki ile ayni kural) ---------- */
function rsi(c, n = 14){ const r = new Float64Array(c.length).fill(NaN); let g = 0, l = 0; for(let i = 1; i < c.length; i++){ const d = c[i] - c[i-1], u = Math.max(d, 0), z = Math.max(-d, 0);
  if(i <= n){ g += u; l += z; if(i === n){ g /= n; l /= n; r[i] = l === 0 ? 100 : 100 - 100/(1 + g/l); } } else { g = (g*(n-1) + u)/n; l = (l*(n-1) + z)/n; r[i] = l === 0 ? 100 : 100 - 100/(1 + g/l); } } return r; }
/* BTC trend: 4 saatlik kapanis 50 mumluk ustel ortalamanin ustunde = 1 (yukselis), altinda = 2 (dusus) */
async function rejimKur(){ const R = kapaliMumlar(await klines("BTCUSDT", "4h", 1000)), n = R.c.length, e = new Float64Array(n), k = 2/51; const t = R.t, r = new Uint8Array(n);
  for(let i = 0; i < n; i++){ e[i] = i ? R.c[i]*k + e[i-1]*(1 - k) : R.c[i]; r[i] = i < 50 ? 0 : R.c[i] > e[i] ? 1 : 2; }
  const at = tKapanis => { let lo = 0, hi = n - 1, j = -1; while(lo <= hi){ const m = (lo + hi) >> 1; if(t[m] + 14400 <= tKapanis){ j = m; lo = m + 1; } else hi = m - 1; } return j < 0 ? 0 : r[j]; };
  return { at, simdi:n ? r[n - 1] : 0, fark:n ? R.c[n - 1]/e[n - 1] - 1 : 0 }; }
// NASDAQ rejimi: QQQ gunluk kapanis 50 gunluk ustel ortalamanin ustunde = 1, altinda = 2
async function rejimNasdaq(){ const R = kapaliMumlar(await yahoo("QQQ", "1d", "2y")), n = R.c.length, e = new Float64Array(n), k = 2/51, r = new Uint8Array(n);
  for(let i = 0; i < n; i++){ e[i] = i ? R.c[i]*k + e[i-1]*(1 - k) : R.c[i]; r[i] = i < 50 ? 0 : R.c[i] > e[i] ? 1 : 2; }
  const at = tKap => { let lo = 0, hi = n - 1, j = -1; while(lo <= hi){ const m = (lo + hi) >> 1; if(R.kap[m] <= tKap*1000){ j = m; lo = m + 1; } else hi = m - 1; } return j < 0 ? 0 : r[j]; };
  return { at, simdi:n ? r[n - 1] : 0, R }; }
// BIST rejimi: XU100 gunluk kapanis 50 gunluk ustel ortalamanin ustunde = 1, altinda = 2
async function rejimBist(){ const R = kapaliMumlar(await yahoo("XU100.IS", "1d", "5y")), n = R.c.length, e = new Float64Array(n), k = 2/51, r = new Uint8Array(n);
  for(let i = 0; i < n; i++){ e[i] = i ? R.c[i]*k + e[i-1]*(1 - k) : R.c[i]; r[i] = i < 50 ? 0 : R.c[i] > e[i] ? 1 : 2; }
  const at = tKap => { let lo = 0, hi = n - 1, j = -1; while(lo <= hi){ const m = (lo + hi) >> 1; if(R.kap[m] <= tKap*1000){ j = m; lo = m + 1; } else hi = m - 1; } return j < 0 ? 0 : r[j]; };
  return { at, simdi:n ? r[n - 1] : 0, fark:n ? R.c[n - 1]/e[n - 1] - 1 : 0, R }; }
function hazirla(R, Ls, RJ, ivSn){ const n = R.c.length, c = R.c, sd = new Float64Array(n).fill(NaN), lr = new Float64Array(n);
  for(let i = 1; i < n; i++) lr[i] = Math.log(c[i]/c[i-1]);
  for(let i = 61; i < n; i++){ let o = 0; for(let j = i - 59; j <= i; j++) o += lr[j]; o /= 60; let v = 0; for(let j = i - 59; j <= i; j++) v += (lr[j] - o)*(lr[j] - o); sd[i] = Math.sqrt(v/59); }
  const hi = {}, vo = {}; for(const L of Ls){ const a = new Float64Array(n).fill(NaN), b = new Float64Array(n).fill(NaN);
    for(let i = L; i < n; i++){ let m = -Infinity, s = 0; for(let j = i - L; j < i; j++){ if(R.h[j] > m) m = R.h[j]; s += R.v[j]; } a[i] = m; b[i] = s/L; } hi[L] = a; vo[L] = b; }
  const v3 = new Float64Array(n).fill(NaN); for(let i = 3; i < n; i++) v3[i] = (R.v[i] + R.v[i-1] + R.v[i-2])/3;
  const rj = new Uint8Array(n); if(RJ) for(let i = 0; i < n; i++) rj[i] = RJ.at(R.t[i] + ivSn);
  return { ...R, n, sd, hi, vo, v3, rj, rsi:rsi(c), e20:emaA(c, 20), e50:emaA(c, 50) }; }
const tumL = T => [...new Set([T.Lb, ...IZGARA.L.map(x => Math.round(T.Lb*x))])];
// giris kurali (egitimde ve canli taramada AYNI fonksiyon)
function giris(d, i, P, T){ const c = d.c[i], sd = d.sd[i]; if(!(sd > 0) || i < T.gun + 1) return false;
  if(P.rj === 1 && d.rj[i] !== 1) return false; if(P.rj === 2 && d.rj[i] !== 2) return false;
  if(T.tip === "gc"){ const e2 = d.e20[i], e5 = d.e50[i]; if(!(e2 > e5 && c > e5 && e2 > d.e20[i - 3])) return false; if(!(d.l[i] <= e2*(1 + P.yak*sd))) return false; if(!(c > d.o[i] && c > e2)) return false; return d.rsi[i] < P.rsiMax && d.rsi[i] > 40; }
  if(T.tip === "dip"){ if(!(d.rsi[i] < P.rsiMin)) return false; const tepe = d.hi[T.Lb][i]; if(!(c <= tepe*(1 - P.dusK*sd*Math.sqrt(T.Lb)))) return false; if(P.yesil && !(c > d.o[i])) return false; return true; }
  const L = Math.round(T.Lb*P.L); if(!(c > d.hi[L][i])) return false; const hk = d.v3[i]/(d.vo[L][i] || 1e-12); if(hk < P.hk) return false; if(!(d.rsi[i] < P.rsiMax)) return false;
  const dd = c/d.c[i - T.gun] - 1; if(P.dMin > -1 && dd < P.dMin) return false; if(dd > (T.tip === "pg" ? 1.5 : .35)) return false; return true; }
const seviye = (c, sd, P, T) => ({ hed:c*(1 + Math.min(T.tMax, Math.max(T.tMin, P.hedefK*sd*Math.sqrt(T.olcek)))), st:c*(1 - Math.min(T.sMax, Math.max(T.sMin, P.stopK*sd*Math.sqrt(T.olcek)))) });
function sim(D, P, T, masraf, tBol, kay){ const out = { tr:{ n:0, kaz:0, top:0 }, te:{ n:0, kaz:0, top:0 } };
  for(const d of D){ let bos = 0;
    for(let i = 100; i < d.n - 1; i++){ if(i < bos) continue; if(!giris(d, i, P, T)) continue; const c = d.c[i], { hed, st } = seviye(c, d.sd[i], P, T);
      if(i + T.H > d.n - 1) break; let cik = null; const son = i + T.H;
      let sk = st; const esik = c + .6*(hed - c), bb = c*(1 + (T.masraf ?? (T.pazar === "bist" ? MASRAF_BIST : masraf))/100);
      for(let j = i + 1; j <= son; j++){ if(d.l[j] <= sk){ cik = sk; bos = j; break; } if(d.h[j] >= hed){ cik = hed; bos = j; break; } if(d.h[j] >= esik) sk = Math.max(sk, bb); }
      if(cik == null){ cik = d.c[son]; bos = son; }
      const net = (cik/c - 1)*100 - (T.masraf ?? (T.pazar === "bist" ? MASRAF_BIST : masraf));
      const bitis = d.kap?.[bos] ? d.kap[bos]/1000 : d.t[bos] + (d.n > 1 ? d.t[1] - d.t[0] : 0); if(d.t[i] < tBol && bitis > tBol) continue;   // v6.8 sizinti onlemi: egitim doneminde acilip sonucu test donemine tasan islem hicbir tarafa sayilmaz
      const k = d.t[i] < tBol ? out.tr : out.te; k.n++; k.top += net; if(net > 0) k.kaz++; if(kay) kay.push({ d, i, net, t:d.t[i], te:bitis }); } }
  return out; }
function sinyal(d, P, T){ if(!d || d.n < 100 || !P) return null; const i = d.n - 1, c = d.c[i], ok = giris(d, i, P, T), { hed, st } = seviye(c, d.sd[i], P, T), L = Math.round(T.Lb*(P.L || 1));
  return { ok, c, sd:d.sd[i], rsi:d.rsi[i], hk:d.v3[i]/(d.vo[L]?.[i] || 1e-12), rj:d.rj[i], hed, st }; }

/* ---------- KUMAR: indikator konseyi + ogrenen model ---------- */
const KUMAR = { k4:{ pazar:"kripto", iv:"4h", ad:"Kumar · indikatör konseyi (kripto)", H:30, kH:2, kS:1.2, ms:4*3600000, adim:2 },
                kb:{ pazar:"bist", iv:"1d", ad:"Kumar · indikatör konseyi (BIST)", H:10, kH:2, kS:1.2, ms:86400000, adim:1 },
                kn:{ pazar:"nasdaq", iv:"1d", ad:"Kumar · indikatör konseyi (NASDAQ)", H:10, kH:2, kS:1.2, ms:86400000, adim:1 },
                kg:{ pazar:"kripto", iv:"1d", ad:"Kumar · indikatör konseyi (kripto günlük)", H:10, kH:2, kS:1.2, ms:86400000, adim:1 },
                // v5.8 PIYANGO BEYNI: saatlik mumda "patlama oncesi" tablosunu ogrenir (cokus derinligi, hacim rejimi, sikisma, kucukluk, dipten donus...). Hedef %25 / stop %10, 48 saat
                kp:{ pazar:"kripto", iv:"1h", oz:"py", piyango:true, uzun:3000, ad:"Piyango beyni · patlama öncesi (saatlik)", H:48, yH:.25, yS:.10, ms:3600000, adim:3 } };
const PY_AD = ["7 günlük çöküş derinliği", "20 günlük dipten uzaklık", "hacim rejimi (24s / 20g)", "saatlik hacim patlaması", "4 saatlik getiri", "24 saatlik getiri", "sıkışma (3g aralık / 20g aralık)", "coin büyüklüğü (işlem hacmi)",
  "BTC 24s getirisi", "RSI (1s)", "kapanış gücü", "son 6 mumda yeşil", "24s dipten dönüş", "piyasa rejimi", "hacim patlaması × ivme", "çöküş × hacim (kapitülasyon)", "OBV eğilimi", "EMA200'e uzaklık"];
const kumarAdlari = M => M.oz === "py" ? [...PY_AD, ...AK_AD] : [...OZ_AD, ...OZ_AD2, ...AK_AD];
// piyango ozellikleri (saatlik mum, i >= 480)
function pyOzellik(I, R, i, BM, rj){ if(i < 480) return null; const c = R.c[i], ok = v => isFinite(v) ? Math.max(-6, Math.min(6, v)) : 0, a = I.atr[i]; if(!(a > 0) || !(c > 0)) return null; const ap = a/c;
  let h7 = -Infinity, l20 = Infinity, l24 = Infinity, h3 = -Infinity, l3 = Infinity, h20 = -Infinity, v24 = 0, v480 = 0, qv = 0, vS = 0, yes = 0;
  for(let j = i - 167; j <= i; j++) h7 = Math.max(h7, R.h[j]);
  for(let j = i - 479; j <= i; j++){ l20 = Math.min(l20, R.l[j]); h20 = Math.max(h20, R.h[j]); v480 += R.v[j]; qv += R.v[j]*R.c[j]; }
  for(let j = i - 71; j <= i; j++){ h3 = Math.max(h3, R.h[j]); l3 = Math.min(l3, R.l[j]); }
  for(let j = i - 23; j <= i; j++){ l24 = Math.min(l24, R.l[j]); v24 += R.v[j]; }
  for(let j = i - 49; j <= i - 2; j++) vS += R.v[j]; vS /= 48;
  for(let j = i - 5; j <= i; j++) if(R.c[j] > R.o[j]) yes++;
  const dd7 = c/h7 - 1, ust20 = Math.log(c/l20), rejim = Math.log((v24 || 1)/((v480/20) || 1)), patla = Math.log(((R.v[i] + R.v[i - 1]) || 1)/((vS*2) || 1)), r4 = c/R.c[i - 4] - 1, r24 = c/R.c[i - 24] - 1;
  const sik = ((h3 - l3)/c)/(((h20 - l20)/c) || 1e-9), boy = Math.log10((qv/480) || 1), btc = BM ? BM(R.t[i], R.t[i - 24]) : 0, kg = (c - R.l[i])/((R.h[i] - R.l[i]) || 1e-12), dip24 = c/l24 - 1;
  return [ok(dd7*5), ok(ust20*2), ok(rejim), ok(patla), ok(r4/ap/2), ok(r24*5), ok((sik - .4)*4), ok(boy - 5), ok(btc*20), ok((I.rs[i] - 50)/20), ok((kg - .5)*2), (yes - 3)/3, ok(dip24*5),
    rj === 1 ? 1 : rj === 2 ? -1 : 0, ok(Math.max(0, patla)*r4/ap), ok(Math.max(0, -dd7)*Math.max(0, rejim)*5), I.obv[i] > I.obvE[i] ? 1 : -1, ok((c/I.e200[i] - 1)*5)].concat(akisOzellik(R, i, ap).map((v, k) => k >= 11 ? 0 : v)); }   // saatlik modelde ~40 gunluk veri var: takvim ve endeks gibi zamana bagli ozellikler ezberletir, kapali
// v5.9 profesyonel katman: emir akisi (agresif alici payi, CVD ve fiyat uyumsuzlugu), VWAP / anchored VWAP / hacim profili (POC),
// coklu zaman dilimi uyumu, Korku-Acgozluluk endeksi, gun/saat mevsimselligi. Hepsi gecmise donuk test edilebilir, ucretsiz.
let FG = null;   // gun -> Korku-Acgozluluk (0-100)
async function fngYukle(){ try{ const j = await jget("https://api.alternative.me/fng/?limit=0&format=json", 2), M = new Map(); (j?.data || []).forEach(x => M.set(Math.floor(+x.timestamp/86400), +x.value)); if(M.size > 100){ FG = M; console.log(`korku-acgozluluk: ${M.size} gun, bugun ${M.get(Math.floor(Date.now()/86400000))}`); } }catch(e){ console.log("korku-acgozluluk alinamadi:", e.message); } }
const AK_AD = ["agresif alıcı payı (6 mum)", "agresif alıcı payı (24 mum)", "CVD eğilimi (24 mum)", "CVD-fiyat uyumsuzluğu (birikim)", "VWAP'a uzaklık (48 mum)", "dipten anchored VWAP'a uzaklık", "hacim profili POC'a uzaklık", "değer alanı üstünde mi",
  "üst zaman dilimi trendi (x4)", "büyük zaman dilimi trendi (x12)", "üst trend eğimi", "Korku-Açgözlülük", "Korku-Açgözlülük değişimi (7g)", "saat (sin)", "saat (cos)", "haftanın günü (sin)", "haftanın günü (cos)"];
function akisHazir(R){ if(R._ak) return R._ak; const n = R.c.length, pv = new Float64Array(n + 1), ptb = new Float64Array(n + 1), pcv = new Float64Array(n + 1), tb = R.tb || [];
  for(let i = 0; i < n; i++){ const v = R.v[i] || 0, tp = (R.h[i] + R.l[i] + R.c[i])/3; pv[i + 1] = pv[i] + v; ptb[i + 1] = ptb[i] + (tb[i] || 0); pcv[i + 1] = pcv[i] + (v > 0 && tp > 0 ? v/tp : 0); }   // pcv: adet (hacim TL/USDT cinsinden oldugu icin hacim/fiyat)
  return R._ak = { pv, ptb, pcv, tbVar:tb.length === n && ptb[n] > 0, e4:emaA(R.c, 84), e12:emaA(R.c, 252) }; }
function akisOzellik(R, i, ap){ const A = akisHazir(R), ok = v => isFinite(v) ? Math.max(-6, Math.min(6, v)) : 0, sg = v => v > 0 ? 1 : v < 0 ? -1 : 0, c = R.c[i], S = (a, x, y) => a[y + 1] - a[Math.max(0, x)];
  const tbP = k => { const v = S(A.pv, i - k + 1, i); return A.tbVar && v > 0 ? S(A.ptb, i - k + 1, i)/v : .5; };
  const t6 = tbP(6), t24 = tbP(24), cvd = 2*t24 - 1, r24 = c/R.c[Math.max(0, i - 24)] - 1;
  // birikim: fiyat dusuk/yatay ama alici baskin (pozitif) ya da fiyat yukari ama satici baskin (negatif)
  const uyum = A.tbVar ? ok(cvd*6 - Math.max(-1, Math.min(1, r24/(ap*5)))) : 0;
  const vw = (() => { const q = S(A.pcv, i - 47, i); return q > 0 ? S(A.pv, i - 47, i)/q : c; })();   // VWAP = toplam tutar / toplam adet
  let dip = i, lo = Infinity; for(let j = Math.max(0, i - 199); j <= i; j++) if(R.l[j] < lo){ lo = R.l[j]; dip = j; }
  const av = (() => { const q = S(A.pcv, dip, i); return q > 0 ? S(A.pv, dip, i)/q : c; })();
  // hacim profili: son 200 mumda 24 fiyat kovasi, en cok hacmin oldugu fiyat (POC) ve %70 deger alani ust siniri
  let hi = -Infinity, lo2 = Infinity; const b0 = Math.max(0, i - 199); for(let j = b0; j <= i; j++){ hi = Math.max(hi, R.h[j]); lo2 = Math.min(lo2, R.l[j]); }
  const K = 24, kova = new Float64Array(K), gen = (hi - lo2)/K || 1e-12; let top = 0; for(let j = b0; j <= i; j++){ const kk = Math.min(K - 1, Math.max(0, Math.floor(((R.h[j] + R.l[j] + R.c[j])/3 - lo2)/gen))); kova[kk] += R.v[j] || 0; top += R.v[j] || 0; }
  let poc = 0; for(let kk = 1; kk < K; kk++) if(kova[kk] > kova[poc]) poc = kk; let a1 = poc, a2 = poc, say = kova[poc]; while(say < top*.7 && (a1 > 0 || a2 < K - 1)){ const sol = a1 > 0 ? kova[a1 - 1] : -1, sag = a2 < K - 1 ? kova[a2 + 1] : -1; if(sag >= sol){ a2++; say += kova[a2]; } else { a1--; say += kova[a1]; } }
  const pocF = lo2 + (poc + .5)*gen, vaU = lo2 + (a2 + 1)*gen;
  const gun = Math.floor(R.t[i]/86400), fg = FG?.get(gun), fg7 = FG?.get(gun - 7), gunIci = i > 0 && R.t[i] - R.t[i - 1] < 86400, sa = (R.t[i] % 86400)/86400*2*Math.PI, hg = ((gun + 3) % 7)/7*2*Math.PI;
  return [ok((t6 - .5)*10), ok((t24 - .5)*10), ok(cvd*5), uyum, ok((c/vw - 1)/ap/2), ok((c/av - 1)/ap/4), ok((c/pocF - 1)/ap/3), c > vaU ? 1 : -1,
    sg(c - A.e4[i]), sg(c - A.e12[i]), ok((A.e4[i]/A.e4[Math.max(0, i - 12)] - 1)/ap*2), fg != null ? (fg - 50)/25 : 0, fg != null && fg7 != null ? (fg - fg7)/15 : 0,
    gunIci ? Math.sin(sa) : 0, gunIci ? Math.cos(sa) : 0, Math.sin(hg), Math.cos(hg)]; }
const kumarOz = (M, I, R, i, BM, rj) => M.oz === "py" ? pyOzellik(I, R, i, BM, rj) : ozellik(I, R, i, BM, rj);
// yuzde hedef/stoplu sonuc (piyango): sabit ya da iz suren (tepe - %12, tavan %62)
function sonucYuzde(R, i, M, masrafY){ const c = R.c[i], son = Math.min(R.c.length - 1, i + M.H);
  if(M.iz){ let tepe = c, st = c*(1 - M.yS); const tavan = c*(1 + M.yH*2.5);
    for(let j = i + 1; j <= son; j++){ if(R.l[j] <= st) return { net:(st/c - 1)*100 - masrafY, j, hit:st > c ? 1 : -1 }; if(R.h[j] >= tavan) return { net:(tavan/c - 1)*100 - masrafY, j, hit:1 }; tepe = Math.max(tepe, R.h[j]); st = Math.max(st, tepe*(1 - M.yS*1.2)); }
    return i + M.H < R.c.length ? { net:(R.c[son]/c - 1)*100 - masrafY, j:son, hit:R.c[son] > c ? 1 : 0 } : null; }
  const hed = c*(1 + M.yH), st = c*(1 - M.yS);
  for(let j = i + 1; j <= son; j++){ if(R.l[j] <= st) return { net:(st/c - 1)*100 - masrafY, j, hit:-1 }; if(R.h[j] >= hed) return { net:(hed/c - 1)*100 - masrafY, j, hit:1 }; }
  return i + M.H < R.c.length ? { net:(R.c[son]/c - 1)*100 - masrafY, j:son, hit:0 } : null; }
const OZ_AD2 = ["üst zaman dilimi trendi", "üst zaman diliminde fiyat yeri", "RSI uyumsuzluğu (divergence)", "mum formasyonu", "OBV (hacim teyidi)", "piyasa yapısı (tepe/dip)", "dirence mesafe", "desteğe mesafe", "oynaklık rejimi", "Supertrend × rejim", "RSI × rejim", "momentum × hacim"];
const OZ_AD = ["EMA9>EMA21", "fiyat>EMA50", "fiyat>EMA200", "EMA50'ye uzaklık", "MACD histogram", "MACD yükseliyor", "RSI", "Supertrend", "UT Bot", "Squeeze sıkışma", "Squeeze momentum",
  "ADX güç", "DMI yön", "Bollinger %B", "Ichimoku bulut üstü", "Tenkan>Kijun", "hacim patlaması", "son mum", "5 mum getiri", "20 mum getiri", "20 mum tepesine uzaklık", "göreli güç", "piyasa rejimi"];
const emaA = (a, n) => { const o = new Float64Array(a.length), k = 2/(n + 1); for(let i = 0; i < a.length; i++) o[i] = i ? a[i]*k + o[i-1]*(1 - k) : a[i]; return o; };
const smaA = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let s = 0; for(let i = 0; i < a.length; i++){ s += a[i]; if(i >= n) s -= a[i-n]; if(i >= n - 1) o[i] = s/n; } return o; };
const rmaA = (a, n) => { const o = new Float64Array(a.length).fill(NaN); let p = NaN; for(let i = 0; i < a.length; i++){ if(i === n - 1){ let s = 0; for(let j = 0; j < n; j++) s += a[j]; p = s/n; } else if(i >= n) p = (p*(n - 1) + a[i])/n; o[i] = p; } return o; };
const stdA = (a, n) => { const o = new Float64Array(a.length).fill(NaN); for(let i = n - 1; i < a.length; i++){ let m = 0; for(let j = i - n + 1; j <= i; j++) m += a[j]; m /= n; let v = 0; for(let j = i - n + 1; j <= i; j++) v += (a[j] - m)**2; o[i] = Math.sqrt(v/n); } return o; };
const hhA = (a, n) => { const o = new Float64Array(a.length).fill(NaN); for(let i = n - 1; i < a.length; i++){ let m = -Infinity; for(let j = i - n + 1; j <= i; j++) if(a[j] > m) m = a[j]; o[i] = m; } return o; };
const llA = (a, n) => { const o = new Float64Array(a.length).fill(NaN); for(let i = n - 1; i < a.length; i++){ let m = Infinity; for(let j = i - n + 1; j <= i; j++) if(a[j] < m) m = a[j]; o[i] = m; } return o; };
function indikatorler(R){ const n = R.c.length, c = R.c, h = R.h, l = R.l, tr = new Float64Array(n);
  for(let i = 0; i < n; i++) tr[i] = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i-1]), Math.abs(l[i] - c[i-1])) : h[i] - l[i];
  const atr = rmaA(tr, 14), atr10 = rmaA(tr, 10), e9 = emaA(c, 9), e21 = emaA(c, 21), e50 = emaA(c, 50), e200 = emaA(c, 200);
  const e26 = emaA(c, 26), e12 = emaA(c, 12), mline = new Float64Array(n); for(let i = 0; i < n; i++) mline[i] = e12[i] - e26[i]; const sig = emaA(mline, 9), mh = mline.map((v, i) => v - sig[i]);
  const rs = rsi(c, 14);
  // Supertrend (10, 3)
  const st = new Int8Array(n); { let up = 0, dn = 0, dir = 1; for(let i = 0; i < n; i++){ const a = atr10[i]; if(!(a > 0)){ st[i] = 0; continue; } const m = (h[i] + l[i])/2, u = m - 3*a, d = m + 3*a;
      up = i && c[i-1] > up ? Math.max(u, up) : u; dn = i && c[i-1] < dn ? Math.min(d, dn) : d; if(dir === -1 && c[i] > dn) dir = 1; else if(dir === 1 && c[i] < up) dir = -1; st[i] = dir; } }
  // UT Bot (key 1, ATR 10)
  const ut = new Int8Array(n); { let ts = c[0]; for(let i = 1; i < n; i++){ const nl = (atr10[i] || 0)*1;
      ts = c[i] > ts && c[i-1] > ts ? Math.max(ts, c[i] - nl) : c[i] < ts && c[i-1] < ts ? Math.min(ts, c[i] + nl) : c[i] > ts ? c[i] - nl : c[i] + nl; ut[i] = c[i] > ts ? 1 : -1; } }
  // Squeeze Momentum (LazyBear)
  const b20 = smaA(c, 20), sd20 = stdA(c, 20), tr20 = smaA(tr, 20), hh20 = hhA(h, 20), ll20 = llA(l, 20), sqz = new Int8Array(n), mom = new Float64Array(n).fill(NaN), dv = new Float64Array(n);
  for(let i = 0; i < n; i++){ const ub = b20[i] + 2*sd20[i], lb = b20[i] - 2*sd20[i], uk = b20[i] + 1.5*tr20[i], lk = b20[i] - 1.5*tr20[i]; sqz[i] = lb > lk && ub < uk ? 1 : 0; dv[i] = c[i] - ((hh20[i] + ll20[i])/2 + b20[i])/2; }
  for(let i = 39; i < n; i++){ let sx = 0, sy = 0, sxy = 0, sxx = 0; for(let j = 0; j < 20; j++){ const y = dv[i - 19 + j]; sx += j; sy += y; sxy += j*y; sxx += j*j; } const b = (20*sxy - sx*sy)/(20*sxx - sx*sx), a = (sy - b*sx)/20; mom[i] = a + b*19; }
  // ADX / DMI (14)
  const pdm = new Float64Array(n), mdm = new Float64Array(n); for(let i = 1; i < n; i++){ const u = h[i] - h[i-1], d = l[i-1] - l[i]; pdm[i] = u > d && u > 0 ? u : 0; mdm[i] = d > u && d > 0 ? d : 0; }
  const atr14 = rmaA(tr, 14), pdi = rmaA(pdm, 14).map((v, i) => 100*v/(atr14[i] || 1e-12)), mdi = rmaA(mdm, 14).map((v, i) => 100*v/(atr14[i] || 1e-12)), dx = pdi.map((v, i) => 100*Math.abs(v - mdi[i])/((v + mdi[i]) || 1e-12)), adx = rmaA(dx.map(v => isFinite(v) ? v : 0), 14);
  // Ichimoku
  const h9 = hhA(h, 9), l9 = llA(l, 9), h26 = hhA(h, 26), l26 = llA(l, 26), h52 = hhA(h, 52), l52 = llA(l, 52), ten = new Float64Array(n), kij = new Float64Array(n);
  for(let i = 0; i < n; i++){ ten[i] = (h9[i] + l9[i])/2; kij[i] = (h26[i] + l26[i])/2; }
  const vs = smaA(R.v, 20);
  // ust zaman dilimi trendi (4 saatlikte ~gunluk, gunlukte ~haftalik): uzun EMA'nin egimi ve fiyatin ona gore yeri
  const eU = emaA(c, 120), eU2 = emaA(c, 300);
  // OBV (hacimle teyit)
  const obv = new Float64Array(n); for(let i = 1; i < n; i++) obv[i] = obv[i-1] + (c[i] > c[i-1] ? R.v[i] : c[i] < c[i-1] ? -R.v[i] : 0); const obvE = emaA(obv, 20);
  // piyasa yapisi: pivot tepe/dipler (5 mum sag-sol), son iki tepe ve dip
  const pvH = [], pvL = []; for(let i = 5; i < n - 5; i++){ let th = true, tl = true; for(let j = i - 5; j <= i + 5; j++){ if(j === i) continue; if(h[j] >= h[i]) th = false; if(l[j] <= l[i]) tl = false; } if(th) pvH.push(i); if(tl) pvL.push(i); }
  // ATR yuzdesinin son 100 mumdaki yuzdelik sirasi (oynaklik rejimi)
  const atrp = new Float64Array(n).fill(NaN); for(let i = 120; i < n; i++){ const x = atr[i]/c[i]; let k = 0; for(let j = i - 100; j < i; j++) if(atr[j]/c[j] < x) k++; atrp[i] = k/100; }
  return { n, c, h, l, o:R.o, atr, e9, e21, e50, e200, eU, eU2, obv, obvE, pvH, pvL, atrp, mh, rs, st, ut, sqz, mom, adx, pdi, mdi, b20, sd20, ten, kij, h52, l52, vs, hh20 }; }
function ozellik(I, R, i, BM, rj){ const c = I.c[i], a = I.atr[i]; if(!(a > 0) || i < 210) return null; const ap = a/c, ok = v => isFinite(v) ? Math.max(-6, Math.min(6, v)) : 0, sg = v => v > 0 ? 1 : v < 0 ? -1 : 0;
  const ic = i - 26, spA = ic >= 0 ? (I.ten[ic] + I.kij[ic])/2 : NaN, spB = ic >= 0 ? (I.h52[ic] + I.l52[ic])/2 : NaN, bbu = I.b20[i] + 2*I.sd20[i], bbl = I.b20[i] - 2*I.sd20[i];
  const r20 = c/I.c[i - 20] - 1, bm = BM ? BM(R.t[i], R.t[i - 20]) : 0;
  return [sg(I.e9[i] - I.e21[i]), sg(c - I.e50[i]), sg(c - I.e200[i]), ok((c/I.e50[i] - 1)/ap/3), ok(I.mh[i]/a), sg(I.mh[i] - I.mh[i-1]), ok((I.rs[i] - 50)/20), I.st[i], I.ut[i], I.sqz[i], ok(I.mom[i]/a/2),
    ok((I.adx[i] - 20)/15), ok((I.pdi[i] - I.mdi[i])/20), ok(((c - bbl)/((bbu - bbl) || 1e-12) - .5)*2), isFinite(spA) ? sg(c - Math.max(spA, spB)) : 0, sg(I.ten[i] - I.kij[i]), ok(Math.log((R.v[i] || 1)/(I.vs[i] || 1))),
    ok((c/I.c[i-1] - 1)/ap), ok((c/I.c[i-5] - 1)/ap/2.2), ok(r20/ap/4.5), ok((c/I.hh20[i] - 1)/ap), ok((r20 - bm)/ap/4.5), rj === 1 ? 1 : rj === 2 ? -1 : 0].concat(ekOzellik(I, R, i, rj, ap), akisOzellik(R, i, ap)); }
// ek ozellikler: ust zaman dilimi, RSI uyumsuzlugu, mum formasyonu, OBV, piyasa yapisi, destek/direnc, oynaklik rejimi, etkilesimler
function ekOzellik(I, R, i, rj, ap){ const c = I.c[i], a = I.atr[i], ok = v => isFinite(v) ? Math.max(-6, Math.min(6, v)) : 0, sg = v => v > 0 ? 1 : v < 0 ? -1 : 0, rjs = rj === 1 ? 1 : rj === 2 ? -1 : 0;
  const ustT = sg(I.eU[i] - I.eU[i - 6]), ustY = ok((c/I.eU2[i] - 1)/ap/6);
  // RSI uyumsuzlugu: son 14 mumun dibi onceki 14'unkinden asagi ama RSI dibi yukari -> +1 (boga); tepe icin tersi -> -1
  let dv = 0; { let l1 = Infinity, l2 = Infinity, r1 = Infinity, r2 = Infinity, h1 = -Infinity, h2 = -Infinity, q1 = -Infinity, q2 = -Infinity;
    for(let j = i - 13; j <= i; j++){ if(I.l[j] < l1){ l1 = I.l[j]; r1 = I.rs[j]; } if(I.h[j] > h1){ h1 = I.h[j]; q1 = I.rs[j]; } }
    for(let j = i - 27; j <= i - 14; j++){ if(I.l[j] < l2){ l2 = I.l[j]; r2 = I.rs[j]; } if(I.h[j] > h2){ h2 = I.h[j]; q2 = I.rs[j]; } }
    if(l1 < l2 && r1 > r2 + 2) dv = 1; else if(h1 > h2 && q1 < q2 - 2) dv = -1; }
  // mum formasyonu: yutan boga / cekic (+1), yutan ayi / kayan yildiz (-1)
  const o = I.o[i], h = I.h[i], l = I.l[i], o1 = I.o[i-1], c1 = I.c[i-1], gov = Math.abs(c - o) || 1e-12, alt = Math.min(o, c) - l, ust = h - Math.max(o, c);
  const mum = (c > o && c1 < o1 && c >= o1 && o <= c1) || (alt > 2*gov && ust < gov && c < I.e21[i]) ? 1 : (c < o && c1 > o1 && c <= o1 && o >= c1) || (ust > 2*gov && alt < gov && c > I.e21[i]) ? -1 : 0;
  const obv = sg(I.obv[i] - I.obvE[i]);
  // piyasa yapisi: (yalnizca i'den en az 5 mum once onaylanmis pivotlar -> gelecege bakmaz)
  const H = I.pvH.filter(j => j <= i - 5).slice(-2), L = I.pvL.filter(j => j <= i - 5).slice(-2);
  const yapi = H.length === 2 && L.length === 2 ? (I.h[H[1]] > I.h[H[0]] && I.l[L[1]] > I.l[L[0]] ? 1 : I.h[H[1]] < I.h[H[0]] && I.l[L[1]] < I.l[L[0]] ? -1 : 0) : 0;
  const direnc = H.length ? I.h[H[H.length - 1]] : NaN, destek = L.length ? I.l[L[L.length - 1]] : NaN;
  const dirM = isFinite(direnc) && direnc > c ? ok((direnc - c)/a/3) : 2, desM = isFinite(destek) && destek < c ? ok((c - destek)/a/3) : 2;
  const rsN = isFinite(I.rs[i]) ? (I.rs[i] - 50)/20 : 0, vr = Math.log((R.v[i] || 1)/(I.vs[i] || 1));
  return [ustT, ustY, dv, mum, obv, yapi, dirM, desM, isFinite(I.atrp[i]) ? (I.atrp[i] - .5)*2 : 0, I.st[i]*rjs, ok(rsN*rjs), ok(sg(I.mom[i])*Math.max(0, vr))]; }
function sonucBul(R, i, M, masrafY){ if(M.yH) return sonucYuzde(R, i, M, masrafY); const c = R.c[i], a = M.atr; const son = Math.min(R.c.length - 1, i + M.H);
  if(M.iz){ let tepe = c, st = c - M.kS*a; const tavan = c + M.izTavan*a;   // kazanani kostur: stop, gorulen en yuksekten m x ATR geriden takip eder
    for(let j = i + 1; j <= son; j++){ if(R.l[j] <= st) return { net:(st/c - 1)*100 - masrafY, j, hit:st > c ? 1 : -1 }; if(R.h[j] >= tavan) return { net:(tavan/c - 1)*100 - masrafY, j, hit:1 }; tepe = Math.max(tepe, R.h[j]); st = Math.max(st, tepe - M.izM*a); }
    return i + M.H < R.c.length ? { net:(R.c[son]/c - 1)*100 - masrafY, j:son, hit:R.c[son] > c ? 1 : 0 } : null; }
  const hed = c + M.kH*a, st = c - M.kS*a;
  for(let j = i + 1; j <= son; j++){ if(R.l[j] <= st) return { net:(st/c - 1)*100 - masrafY, j, hit:-1 }; if(R.h[j] >= hed) return { net:(hed/c - 1)*100 - masrafY, j, hit:1 }; }
  return i + M.H < R.c.length ? { net:(R.c[son]/c - 1)*100 - masrafY, j:son, hit:0 } : null; }
const sigm = z => 1/(1 + Math.exp(-z));
function lojistik(X, y, ep = 120){ const m = X[0].length, w = new Float64Array(m), mw = new Float64Array(m), vw = new Float64Array(m); let b = 0, mb = 0, vb = 0, t = 0; const lr = .03, l2 = 1e-3, bs = 256, N = X.length, idx = [...Array(N).keys()];
  for(let e = 0; e < ep; e++){ for(let i = N - 1; i > 0; i--){ const j = Math.floor(Math.random()*(i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for(let s = 0; s < N; s += bs){ const gw = new Float64Array(m); let gb = 0; const E = Math.min(N, s + bs);
      for(let q = s; q < E; q++){ const k = idx[q], x = X[k]; let z = b; for(let f = 0; f < m; f++) z += w[f]*x[f]; const d = sigm(z) - y[k]; for(let f = 0; f < m; f++) gw[f] += d*x[f]; gb += d; }
      t++; const nb = E - s; for(let f = 0; f < m; f++){ const g = gw[f]/nb + l2*w[f]; mw[f] = .9*mw[f] + .1*g; vw[f] = .999*vw[f] + .001*g*g; w[f] -= lr*(mw[f]/(1 - .9**t))/(Math.sqrt(vw[f]/(1 - .999**t)) + 1e-8); }
      const g = gb/nb; mb = .9*mb + .1*g; vb = .999*vb + .001*g*g; b -= lr*(mb/(1 - .9**t))/(Math.sqrt(vb/(1 - .999**t)) + 1e-8); } }
  return { w:[...w], b }; }
const tahmin = (Mo, x) => { if(Mo.agac) return gbTahmin(Mo, x); let z = Mo.b; for(let f = 0; f < x.length; f++) z += Mo.w[f]*((x[f] - Mo.mu[f])/Mo.sd[f]); return sigm(z); };
/* v5.9 GRADIENT BOOSTING (karar agaclari): lojistik modelin goremedigi "su VE su olunca" etkilesimlerini ogrenir (ornek: cokus + hacim + alici baskisi birlikte).
   Histogram tabanli, derinlik 3, Newton yaprak degerleri, kucuk ogrenme hizi + L2. Agac = [ozellik, esik, sol, sag] dizisi, yaprak = [-1, deger]. */
function gbEgit(X, y, o = {}){ const T = o.T || 120, D = o.d || 3, lr = o.lr || .07, minY = o.minY || 60, KB = 24, N = X.length, F = X[0].length, lam = 2;
  const kes = []; for(let f = 0; f < F; f++){ const v = X.map(r => r[f]).sort((a, b) => a - b), e = []; for(let q = 1; q < KB; q++){ const t = v[Math.floor(N*q/KB)]; if(!e.length || t > e[e.length - 1]) e.push(t); } kes.push(e); }
  const B = new Uint8Array(N*F); X.forEach((r, k) => r.forEach((v, f) => { const e = kes[f]; let lo = 0, hi = e.length; while(lo < hi){ const m = (lo + hi) >> 1; if(v > e[m]) lo = m + 1; else hi = m; } B[k*F + f] = lo; }));
  const p0 = Math.min(.99, Math.max(.01, y.reduce((a, b) => a + b, 0)/N)), F0 = Math.log(p0/(1 - p0)), z = new Float64Array(N).fill(F0), agac = [], kaz = new Float64Array(F);
  for(let t = 0; t < T; t++){ const g = new Float64Array(N), h = new Float64Array(N); for(let k = 0; k < N; k++){ const p = sigm(z[k]); g[k] = y[k] - p; h[k] = Math.max(1e-6, p*(1 - p)); }
    const dugum = []; const kur = (idx, der) => { let G = 0, H = 0; for(const k of idx){ G += g[k]; H += h[k]; } const yer = dugum.length; dugum.push(null);
      if(der >= D || idx.length < 2*minY){ dugum[yer] = [-1, G/(H + lam)]; return yer; }
      let en = null; const temel = G*G/(H + lam);
      for(let f = 0; f < F; f++){ const nb = kes[f].length + 1, hg = new Float64Array(nb), hh = new Float64Array(nb), hn = new Int32Array(nb); for(const k of idx){ const b = B[k*F + f]; hg[b] += g[k]; hh[b] += h[k]; hn[b]++; }
        let gl = 0, hl = 0, nl = 0; for(let b = 0; b < nb - 1; b++){ gl += hg[b]; hl += hh[b]; nl += hn[b]; if(nl < minY || idx.length - nl < minY) continue; const gr = G - gl, hr = H - hl, kz = gl*gl/(hl + lam) + gr*gr/(hr + lam) - temel; if(!en || kz > en.kz) en = { f, b, kz }; } }
      if(!en || en.kz <= 1e-6){ dugum[yer] = [-1, G/(H + lam)]; return yer; }
      kaz[en.f] += en.kz; const L = [], R = []; for(const k of idx) (B[k*F + en.f] <= en.b ? L : R).push(k);
      const sol = kur(L, der + 1), sag = kur(R, der + 1); dugum[yer] = [en.f, kes[en.f][en.b], sol, sag]; return yer; };
    // her agac orneklerin %80'iyle (asiri ezberi azaltir)
    const oran = N > 30000 ? .5 : N > 12000 ? .65 : .8, idx = []; for(let k = 0; k < N; k++) if(Math.random() < oran) idx.push(k); kur(idx, 0);
    const a = dugum.map(d => d[0] === -1 ? [-1, +(d[1]*lr).toFixed(5)] : [d[0], +d[1].toFixed(5), d[2], d[3]]); agac.push(a);
    for(let k = 0; k < N; k++) z[k] += gbAgac(a, X[k]); }
  return { agac, F0:+F0.toFixed(5), onemG:[...kaz].map(v => +v.toFixed(2)) }; }
const gbAgac = (a, x) => { let n = 0; for(let q = 0; q < 12; q++){ const d = a[n]; if(d[0] === -1) return d[1]; n = x[d[0]] <= d[1] ? d[2] : d[3]; } return 0; };
const gbTahmin = (Mo, x) => { let z = Mo.F0; for(const a of Mo.agac) z += gbAgac(a, x); return sigm(z); };
async function kumarVeri(mk, M, ctx, nM){ const T = { pazar:M.pazar, iv:M.iv }, gun = M.iv === "1d", L = M.pazar === "bist" ? ctx.B : M.pazar === "nasdaq" ? ctx.N : [...new Map([...ctx.C, ...(ctx.CK || [])].map(x => [x.bn, x])).values()];
  const RJx = M.pazar === "bist" ? ctx.RJB : M.pazar === "nasdaq" ? ctx.RJN : ctx.RJ;
  // goreli guc icin kiyas: BTC (kripto) / XU100 (BIST)
  const BR = M.pazar === "bist" ? ctx.RJB?.R : M.pazar === "nasdaq" ? ctx.RJN?.R : kapaliMumlar(await klines("BTCUSDT", M.iv, 1000)); const bmap = new Map(); if(BR) BR.t.forEach((t, i) => bmap.set(gun ? Math.floor(t/86400) : t, BR.c[i]));
  const anah = t => gun ? Math.floor(t/86400) : t, BM = (t, t0) => { const a = bmap.get(anah(t)), b = bmap.get(anah(t0)); return a && b ? a/b - 1 : 0; };
  const V = await havuz(L || [], gun ? 4 : 6, async x => { const ka = x.bn + M.iv + (nM ? nM : M.uzun ? "u" : ""); ctx.onb[ka] = ctx.onb[ka] || (!nM && M.uzun && M.pazar === "kripto" ? klinesUzun(x.bn, M.iv, M.uzun).then(kapaliMumlar) : mumlar(T, x, nM || 1000)); const R = await ctx.onb[ka]; if(R.c.length < 260 || sicrama(R, nM ? 300 : R.c.length)) return null;
    return { x, R, I:indikatorler(R), rj:R.t.map(t => RJx ? RJx.at(t + M.ms/1000) : 0) }; });
  return { V:V.filter(Boolean), BM }; }
async function kumarEgit(mk, M, ctx){ if(M.pazar === "bist" && !ctx.B?.length) throw new Error("BIST verisi yok"); if(M.pazar === "nasdaq" && !ctx.N?.length) throw new Error("NASDAQ verisi yok");
  const { V, BM } = await kumarVeri(mk, M, ctx), my = M.pazar === "bist" ? MASRAF_BIST : M.pazar === "nasdaq" ? MASRAF_NASDAQ : ctx.masraf;
  let tMin = Infinity, tMax = -Infinity; V.forEach(d => { tMin = Math.min(tMin, d.R.t[0]); tMax = Math.max(tMax, d.R.t[d.R.t.length - 1]); }); const tBol = tMin + (tMax - tMin)*.65;
  const X = []; V.forEach((d, di) => { for(let i = M.oz === "py" ? 480 : 210; i < d.R.c.length - 1; i += M.adim){ const x = kumarOz(M, d.I, d.R, i, BM, d.rj[i]); if(x) X.push({ x, t:d.R.t[i], di, i, atr:d.I.atr[i] }); } });
  const CIKIS = [{ ad:"sabit hedef", iz:false }, { ad:"iz süren stop", iz:true, izM:2.5, izTavan:6 }];
  const isle = (L, esik) => { const bitis = {}; let n = 0, top = 0, kaz = 0; for(const s of L){ if(s.p < esik) continue; if((bitis[s.di] ?? -1) >= s.i) continue; bitis[s.di] = s.j; n++; top += s.net; if(s.net > 0) kaz++; } return { n, ort:n ? top/n : 0, isabet:n ? kaz/n : 0 }; };
  let en = null;
  for(const CK of CIKIS){ const Mx = { ...M, ...CK }, S = [];
    for(const z of X){ const d = V[z.di], s = sonucBul(d.R, z.i, { ...Mx, atr:z.atr }, my); if(s) S.push({ ...z, y:s.net > 0 ? 1 : 0, net:s.net, j:s.j }); }
    S.sort((a, b) => a.t - b.t); // v6.9: etiketin bittigi an = sonuc mumunun KAPANISI (acilis + mum suresi); etiketi test donemine tasan ornek egitime girmez
    const bitT = s => { const R = V[s.di].R, j = Math.min(s.j ?? s.i, R.t.length - 1); if(R.kap?.[j]) return R.kap[j]/1000; const adim = R.t.length > 1 ? R.t[1] - R.t[0] : 0; return R.t[j] + adim; }   // v6.11: mumun gercek kapanis saati (kap, ms), TR = S.filter(s => s.t < tBol && bitT(s) <= tBol), TE = S.filter(s => s.t >= tBol);
    if(TR.length < 500 || TE.length < 200) continue;
    const olc = A0 => { const m = A0[0].x.length, mu = Array(m).fill(0), sd = Array(m).fill(0); A0.forEach(s => s.x.forEach((v, f) => mu[f] += v/A0.length)); A0.forEach(s => s.x.forEach((v, f) => sd[f] += (v - mu[f])**2/A0.length)); for(let f = 0; f < m; f++) sd[f] = Math.sqrt(sd[f]) || 1; return { mu, sd }; };
    // iki aday model; egitim doneminin son %25'i dogrulama: hangisi orada daha iyi secim yapiyorsa o (ileri teste bakilmaz)
    const vb = Math.floor(TR.length*.75), VA = TR.slice(vb), TRa = TR.slice(0, vb).filter(s => bitT(s) <= (VA[0]?.t ?? Infinity));
    const adayM = []; try{ adayM.push({ tip:"lojistik", f:A0 => { const { mu, sd } = olc(A0), Z = r => r.map((v, f) => (v - mu[f])/sd[f]); return { ...lojistik(A0.map(s => Z(s.x)), A0.map(s => s.y)), mu, sd }; } }); }catch(e){}   // v6.9: olcekleme sadece o modelin egitim parcasindan
    adayM.push({ tip:"karar ağaçları", f:A0 => gbEgit(A0.map(s => s.x), A0.map(s => s.y), { T:A0.length > 30000 ? 80 : 110, minY:Math.max(40, Math.round(A0.length/400)) }) });
    const vSkor = Mo => { const P0 = VA.map(s => tahmin(Mo, s.x)), Q = [...P0].sort((a, b) => b - a); let en0 = -Infinity; for(const q of [.05, .1, .15, .2]){ const e = Q[Math.floor(Q.length*q)]; const S0 = VA.filter((s, k) => P0[k] >= e); if(S0.length >= 15){ const o = S0.reduce((t, s) => t + s.net, 0)/S0.length; if(o > en0) en0 = o; } } return en0; };
    let Mo = null, mTip = null, mSkor = -Infinity; for(const am of adayM){ try{ const m1 = am.f(TRa), sk = vSkor(m1); console.log(`    ${mk} · ${CK.ad} · ${am.tip}: dogrulama ${isFinite(sk) ? sk.toFixed(2) + "%" : "-"}`); if(sk > mSkor){ mSkor = sk; mTip = am; } }catch(e){ console.log(`    ${am.tip} hatasi:`, e.message); } }
    Mo = mTip.f(TR); Mo.tip = mTip.tip;
    TR.forEach(s => s.p = tahmin(Mo, s.x)); TE.forEach(s => s.p = tahmin(Mo, s.x));
    const P = TR.map(s => s.p).sort((a, b) => b - a), es = [.02, .04, .07, .1, .15, .2].map(q => P[Math.floor(P.length*q)]).filter(isFinite);
    let b0 = null; for(const e of es){ const r = isle(TR, e); if(r.n >= 30 && (!b0 || r.ort > b0.tr.ort)) b0 = { esik:e, tr:r }; }
    if(!b0) continue; const te = isle(TE, b0.esik); console.log(`  ${mk} · ${CK.ad}: egitim ${b0.tr.ort.toFixed(2)}% (${b0.tr.n}), ileri test ${te.ort.toFixed(2)}% (${te.n})`);
    if(!en || b0.tr.ort > en.tr.ort) en = { ...b0, te, Mo, CK, n:S.length }; }
  if(!en) throw new Error(`yetersiz ornek ya da esik bulunamadi (${V.length} varlik, ${X.length} ornek, bolme %65)`);
  const AD = kumarAdlari(M), te = en.te, Mo = en.Mo, onem = (Mo.agac ? Mo.onemG.map((g, f) => ({ ad:AD[f] || ("ö" + f), w:g })) : Mo.w.map((w, f) => ({ ad:AD[f] || ("ö" + f), w:+w.toFixed(3) }))).sort((a, b) => Math.abs(b.w) - Math.abs(a.w)).slice(0, 8);
  const sonuc = { tip:"ml", ad:M.ad, model:Mo.tip, ...(Mo.agac ? { agac:Mo.agac, F0:Mo.F0, w:Array(AD.length).fill(0) } : { w:Mo.w.map(v => +v.toFixed(5)), b:+Mo.b.toFixed(5), mu:Mo.mu.map(v => +v.toFixed(5)), sd:Mo.sd.map(v => +v.toFixed(5)) }), esik:+en.esik.toFixed(4), tr:{ n:en.tr.n, ort:en.tr.ort, isabet:en.tr.isabet }, te:te.n ? { n:te.n, ort:te.ort, isabet:te.isabet } : null,
    onem, ornek:en.n, ozellik:AD.length, coin:V.length, H:M.H, kH:M.kH, kS:M.kS, cikis:en.CK, aralik:[tMin, tMax], tBol, aktif:!!(te.n >= 20 && te.ort > .1), P:{ esik:+en.esik.toFixed(4), cikis:en.CK.ad }, ilk5:[] };
  console.log(`egitim ${mk} (${M.ad}) [${Mo.tip}]: ${V.length} ${M.pazar !== "kripto" ? "hisse" : "coin"}, ${en.n} ornek, ${AD.length} ozellik, cikis: ${en.CK.ad}, esik %${Math.round(en.esik*100)}, ileri test ${te.n ? te.ort.toFixed(2) + "% (" + te.n + ", isabet %" + Math.round(te.isabet*100) + ")" : "-"} ${sonuc.aktif ? "ACIK" : "KAPALI"} · en etkili: ${onem.slice(0, 3).map(o => o.ad + (o.w > 0 ? "+" : "-")).join(", ")}`);
  return sonuc; }
async function kumarTara(A, ctx, var_, mumVar){ const yeni = [];
  for(const [mk, M] of Object.entries(KUMAR)){ const Mo = A[mk]; if(!Mo?.w) continue; if(M.pazar === "bist" && !ctx.B?.length) continue; if(M.pazar === "nasdaq" && !ctx.N?.length) continue;
    const { V, BM } = await kumarVeri(mk, M, ctx, M.oz === "py" ? 560 : 300);
    for(const d of V){ const i = d.R.c.length - 1, x = kumarOz(M, d.I, d.R, i, BM, d.rj[i]); if(!x) continue; if(x.length !== Mo.w.length) continue; const p = tahmin(Mo, x); if(!isFinite(p) || p < Mo.esik) continue;
      const k = ONEK[M.pazar] + d.x.kod, tG = d.R.kap[i], an = `${k}|${mk}|0`; if(M.pazar === "kripto" && Date.now() - tG > (M.iv === "1d" ? 90 : BAYAT_DK)*60000) continue; if(var_.has(an) || mumVar.has(`${an}|${tG}`)) continue; var_.add(an); mumVar.add(`${an}|${tG}`);
      const c = d.R.c[i], a = d.I.atr[i], uzat = M.pazar !== "kripto" ? 1.45 : 1, yz = !!M.yH;
      const iz = Mo.cikis?.iz ? (yz ? { m:1, atr:c*M.yS*1.2, y:M.yS*1.2 } : { m:Mo.cikis.izM, atr:a }) : null;   // v6.8: yuzde iz egitimdeki gibi tepenin yuzdesi (y)
      const hd = yz ? c*(1 + M.yH*(iz ? 2.5 : 1)) : iz ? c + Mo.cikis.izTavan*a : c + Mo.kH*a, sp = yz ? c*(1 - M.yS) : c - Mo.kS*a;
      if(!seviyeOk(c, hd, sp, M.pazar !== "kripto" ? .2 : .25)) continue;   // v2.4: negatif/asiri genis stop -> girme
      yeni.push({ user_id:UID, k, alt:mk, ai:0, algo:A.surum, giris:c, hedef:hd, stop:sp, t:new Date(tG).toISOString(), son:new Date(tG + M.H*M.ms*uzat).toISOString(),
        oz:{ alt:mk, tip:"ml", pk:mk + ":v" + A.surum, p:+p.toFixed(3), pazar:M.pazar, iz, hacim:d.x.hacim || null, rsi:Math.round(d.I.rs[i]), hk:+Math.exp(M.oz === "py" ? x[3] : x[16]).toFixed(2), deg:d.x.d, bn:d.x.bn, isaret:x.slice(0, 3).concat([x[7], x[8], x[14]]) }, kaynak:"bot", durum:"acik" }); } }
  return yeni; }

/* v5.9 META ETIKETLEME (disiplinli kasa): strateji sinyal verir, ikinci model o anki 69 ozellige bakip "bu sinyal tutar mi" der.
   Egitim doneminin sinyalleriyle ogrenilir, ileri testte "suzulmus sinyaller hepsinden iyi mi" diye sinanir; iyiyse devreye girer. */
function metaTF(V, P, T, masraf, tBol, tf){ const E = []; sim(V, P, T, masraf, tBol, E); if(E.length < 100) return { aktif:false, not:`${E.length} sinyal (en az 100)` };
  for(const e of E){ const d = e.d; d._I = d._I || indikatorler(d); e.x = ozellik(d._I, d, e.i, null, d.rj?.[e.i] || 0); } const L = E.filter(e => e.x).sort((a, b) => a.t - b.t);
  const TR = L.filter(e => e.t < tBol && (e.te ?? e.t) <= tBol), TE = L.filter(e => e.t >= tBol); if(TR.length < 80 || TE.length < 20) return { aktif:false, not:`egitim ${TR.length} / test ${TE.length} sinyal` };
  const m = TR[0].x.length, mu = Array(m).fill(0), sd = Array(m).fill(0); TR.forEach(e => e.x.forEach((v, f) => mu[f] += v/TR.length)); TR.forEach(e => e.x.forEach((v, f) => sd[f] += (v - mu[f])**2/TR.length)); for(let f = 0; f < m; f++) sd[f] = Math.sqrt(sd[f]) || 1;
  const Mo = { ...lojistik(TR.map(e => e.x.map((v, f) => (v - mu[f])/sd[f])), TR.map(e => e.net > 0 ? 1 : 0), 60), mu, sd };
  const ort = A => A.length ? A.reduce((t, e) => t + e.net, 0)/A.length : 0, ptr = TR.map(e => tahmin(Mo, e.x)).sort((a, b) => a - b);
  let en = null; for(const q of [.3, .45, .6]){ const esik = ptr[Math.floor(ptr.length*q)], S = TR.filter(e => tahmin(Mo, e.x) >= esik); if(S.length >= 40 && (!en || ort(S) > en.o)) en = { esik, o:ort(S), q }; }
  if(!en) return { aktif:false, not:"esik bulunamadi" };
  const Sel = TE.filter(e => tahmin(Mo, e.x) >= en.esik), hepsi = ort(TE), secili = ort(Sel), aktif = Sel.length >= 10 && secili > hepsi + .1 && secili > 0;
  console.log(`  meta ${tf}: ${L.length} sinyal, ileri test hepsi %${hepsi.toFixed(2)} (${TE.length}) -> suzulmus %${secili.toFixed(2)} (${Sel.length}, isabet %${Math.round(Sel.filter(e => e.net > 0).length/(Sel.length || 1)*100)}) ${aktif ? "ACIK" : "kapali"}`);
  return { aktif, w:Mo.w.map(v => +v.toFixed(5)), b:+Mo.b.toFixed(5), mu:mu.map(v => +v.toFixed(5)), sd:sd.map(v => +v.toFixed(5)), esik:+en.esik.toFixed(4), te:{ hepsi:+hepsi.toFixed(3), secili:+secili.toFixed(3), n:Sel.length, toplam:TE.length } }; }
/* v6.3 PETROL RADARI (USO = WTI, BNO = Brent; Midas'ta kaldiracsiz, haftalik swing). Kurallar 10 yillik gunluk veriyle secildi:
   USO: yukselen trendde EMA20'ye geri cekilme (hedef 2,5 ATR, stop 2,25 ATR) + trend ustunde RSI2 asiri satim; BNO: 20 gun kirilimi (hedef 4,5 ATR, stop 1,5 ATR) + trend ustunde RSI2.
   Sinyal gun sonu kapanisla olusur, ertesi gun acilista alinir, en fazla 7 islem gunu tutulur. */
const PT_KURAL = {
  USO:[{ id:"e20", ad:"Yükselen trendde EMA20'ye geri çekilme", h:2.5, s:2.25, gun:7, g:o => o.e20[o.i] > o.e50[o.i] && o.e50[o.i] > o.e50[o.i - 5] && o.K.l[o.i] <= o.e20[o.i] && o.c[o.i] > o.e20[o.i] && o.r14[o.i] < 60,
         yakin:o => o.e20[o.i] > o.e50[o.i] ? `trend yukarı; fiyat EMA20'ye (${o.e20[o.i].toFixed(2)} $) değip üstünde kapatırsa sinyal` : `trend aşağı (EMA20 ${o.e20[o.i].toFixed(2)} < EMA50 ${o.e50[o.i].toFixed(2)}): bu kural şu an pasif` },
       { id:"r2", ad:"Trend üstünde kısa vadeli aşırı satım (RSI2)", h:2, s:2, gun:7, r2c:70, g:o => o.c[o.i] > o.e200[o.i] && o.r2[o.i] < 10,
         yakin:o => o.c[o.i] > o.e200[o.i] ? `fiyat 200 günlük ortalamanın üstünde; 1-2 günlük sert düşüşte (RSI2 < 10, şu an ${o.r2[o.i].toFixed(0)}) sinyal` : `fiyat 200 günlük ortalamanın (${o.e200[o.i].toFixed(2)} $) altında: kural pasif` }],
  BNO:[] };
function ptGosterge(K){ const c = K.c, n = c.length, rs = (p) => { const o = new Float64Array(n).fill(50); let g = 0, l = 0; for(let i = 1; i < n; i++){ const d = c[i] - c[i - 1]; g = (g*(p - 1) + Math.max(0, d))/p; l = (l*(p - 1) + Math.max(0, -d))/p; o[i] = l === 0 ? 100 : 100 - 100/(1 + g/l); } return o; };
  const A = new Float64Array(n); let a = K.h[0] - K.l[0]; for(let i = 0; i < n; i++){ const tr = i ? Math.max(K.h[i] - K.l[i], Math.abs(K.h[i] - c[i - 1]), Math.abs(K.l[i] - c[i - 1])) : K.h[i] - K.l[i]; A[i] = a = (a*13 + tr)/14; }
  return { c, K, e20:emaA(c, 20), e50:emaA(c, 50), e200:emaA(c, 200), r2:rs(2), r14:rs(14), A }; }
function ptTest(O, R){ const K = O.K, T = [];
  for(let i = 210; i < K.c.length; i++){ if(!R.g({ ...O, i })) continue; if(i === K.c.length - 1){ T.push({ t:K.t[i]*1000, acik:true, sinyal:K.c[i], a:O.A[i] }); break; }
    const g = K.o[i + 1], a = O.A[i], hed = g + R.h*a, st = g - R.s*a; let cik = null, j, neden = "süre doldu";
    for(j = i + 1; j < Math.min(K.c.length, i + 1 + R.gun); j++){ if(K.l[j] <= st){ cik = st; neden = "stop"; break; } if(K.h[j] >= hed){ cik = hed; neden = "hedef"; break; } if(R.r2c && O.r2[j] > R.r2c){ cik = K.c[j]; neden = "kısa vadeli toparlanma (RSI2 > 70)"; break; } }
    if(cik == null){ j = Math.min(K.c.length - 1, i + R.gun); if(j === K.c.length - 1 && i + R.gun > K.c.length - 1){ T.push({ t:K.t[i]*1000, g, hed, st, acik:true, gun:j - i }); break; } cik = K.c[j]; }
    T.push({ t:K.t[i]*1000, ct:K.t[j]*1000, g:+g.toFixed(2), hed:+hed.toFixed(2), st:+st.toFixed(2), cik:+cik.toFixed(2), net:+((cik/g - 1)*100 - .1).toFixed(2), gun:j - i, neden }); i = j; }
  return T; }
/* v6.4: BNO = trend takibi (12 aylik getiri > 0 iken icerde; sabit sure yok, trend donunce cik). Test 2016-2026: +%92 · en derin dusus -%51 (al-tut +%381 / -%68).
   USO = kisa swing (roll maliyeti uzun tutmayi eritir: al-tut 2014-2026 -%50). Hedef tablosu: gecmiste ayni durumda (giris ertesi acilis) her ufukta en yuksek fiyatin ulastigi seviye;
   "guvenli" = vakalarin %60'inin degdigi, "iddiali" = %35'inin degdigi seviye. Oranlar ilk yariyla secilip ikinci yarida olculdu (testte tutan). */
function ptHedef(K, giris, HZ){ const q = (a, p) => { const z = [...a].sort((x, y) => x - y); return z[Math.min(z.length - 1, Math.floor(p*z.length))]; }, O = {};
  for(const H of HZ){ const ok = giris.filter(i => i + H < K.c.length), yari = Math.floor(ok.length/2); if(ok.length < 40) continue;
    const mfe = i => { let m = -1; for(let j = i + 1; j <= i + H; j++) m = Math.max(m, K.h[j]/K.o[i + 1] - 1); return m; }, mae = i => { let m = 1; for(let j = i + 1; j <= i + H; j++) m = Math.min(m, K.l[j]/K.o[i + 1] - 1); return m; };
    const M1 = ok.slice(0, yari).map(mfe), A2 = ok.slice(yari), g = q(M1, .4), d = q(M1, .65), isa = t => Math.round(A2.filter(i => mfe(i) >= t).length/A2.length*100), kap = ok.map(i => K.c[i + H]/K.o[i + 1] - 1);
    O[H] = { g:+(g*100).toFixed(1), gTut:isa(g), i:+(d*100).toFixed(1), iTut:isa(d), kot:+(q(ok.map(mae), .2)*100).toFixed(1), kar:Math.round(kap.filter(v => v > 0).length/kap.length*100), med:+(q(kap, .5)*100).toFixed(1), n:ok.length }; }
  return O; }
function ptTrend(K){ const c = K.c, n = c.length, L = 252, ic = i => i >= L && c[i] > c[i - L], T = []; let poz = null; const bas = 260;
  for(let i = bas; i < n - 1; i++){ const v = ic(i); if(!poz && v) poz = { i, g:K.o[i + 1] }; else if(poz && !v){ T.push({ t:K.t[poz.i]*1000, ct:K.t[i]*1000, g:+poz.g.toFixed(2), cik:+K.o[i + 1].toFixed(2), net:+((K.o[i + 1]/poz.g - 1)*100 - .2).toFixed(2), gun:i - poz.i }); poz = null; } }
  const top = T.reduce((m, x) => m*(1 + x.net/100), 1); let tp = 1, v = 1, dd = 0; for(const x of T){ v *= 1 + x.net/100; tp = Math.max(tp, v); dd = Math.min(dd, v/tp - 1); }
  const i = n - 1, simdi = ic(i); let k = i; while(k > bas && ic(k - 1) === simdi) k--;
  const giris = []; for(let j = bas; j < n - 1; j++) if(ic(j)) giris.push(j);
  return { icerde:simdi, gun:i - k, bas:K.t[k]*1000, basF:+c[k].toFixed(2), donus:+((c[i]/c[k] - 1)*100).toFixed(1), sinyal:i === k ? (simdi ? "AL" : "SAT") : null,
    esik:[1, 2, 3, 4, 5].map(d => +c[i + d - L].toFixed(2)), ist:{ n:T.length, ort:T.length ? +(T.reduce((t, x) => t + x.net, 0)/T.length).toFixed(2) : 0, isabet:T.length ? Math.round(T.filter(x => x.net > 0).length/T.length*100) : 0, toplam:+((top - 1)*100).toFixed(0), dd:+(dd*100).toFixed(0), bh:+((c[i]/c[bas] - 1)*100).toFixed(0), yil:+((n - bas)/252).toFixed(0), ortGun:T.length ? Math.round(T.reduce((t, x) => t + x.gun, 0)/T.length) : 0 },
    son:T.slice(-6).reverse(), acikPoz:poz ? { t:K.t[poz.i]*1000, g:+poz.g.toFixed(2), kz:+((c[i]/poz.g - 1)*100).toFixed(1) } : null, hedef:ptHedef(K, giris, [1, 5, 21, 63]) }; }
/* v6.5 PETROL GOZLEM KASASI: kripto kasalarindan ayri, sanal 1000 $ USO + 1000 $ BNO, 1 ay gozlem. USO kisa swing kurallari (hedef/stop/7 gun/RSI2), BNO trend (12 ay getiri > 0 iken icerde).
   Giris sinyal gunu kapanisi +%0,2 kayma; cikis hedef/stop seviyesi ya da kapanis, -%0,1. Her yeni kapanmis gunluk mum bir kez islenir. */
function ptKasaIsle(KS, sem, K, O){ const c = K.c, n = c.length, ic = j => j >= 252 && c[j] > c[j - 252]; let x = KS[sem];
  if(!x) x = KS[sem] = { bas:1000, nakit:1000, poz:null, islem:[], son:K.t[n - 2] };
  for(let j = 0; j < n; j++){ if(K.t[j] <= x.son) continue; x.son = K.t[j]; const tj = K.t[j]*1000;
    if(x.poz){ const p = x.poz; p.gun++; let cik = null, neden = null;
      if(sem === "BNO"){ if(!ic(j)){ cik = c[j]; neden = "trend döndü (12 ay getiri eksiye)"; } }
      else { if(K.l[j] <= p.st){ cik = Math.min(p.st, K.o[j]); neden = "stop"; } else if(K.h[j] >= p.hed){ cik = Math.max(p.hed, K.o[j]); neden = "hedef"; } else if(O.r2[j] > 70){ cik = c[j]; neden = "kısa vadeli toparlanma (RSI2 > 70)"; } else if(p.gun >= p.maks){ cik = c[j]; neden = "süre doldu"; } }
      if(cik != null){ const deger = p.adet*cik*.999; x.nakit += deger; x.islem.unshift({ t:p.t, ct:tj, g:+p.g.toFixed(2), cik:+cik.toFixed(2), net:+((deger/p.para - 1)*100).toFixed(2), kz:+(deger - p.para).toFixed(2), gun:p.gun, kural:p.kural, neden }); x.islem = x.islem.slice(0, 40); x.poz = null; continue; } }
    if(!x.poz){ let R = null; if(sem === "BNO") R = ic(j) ? { id:"trend", ad:"Trend takibi (12 ay)" } : null; else R = PT_KURAL.USO.find(q => q.g({ ...O, i:j }));
      if(R){ const g = c[j]*1.002, para = x.nakit; x.poz = { t:tj, g, adet:para/g, para, kural:R.ad, gun:0, maks:R.gun || null, hed:R.h ? g + R.h*O.A[j] : null, st:R.s ? g - R.s*O.A[j] : null }; x.nakit = 0; } } }
  const f = c[n - 1]; x.f = +f.toFixed(2); x.deger = +(x.nakit + (x.poz ? x.poz.adet*f : 0)).toFixed(2); if(x.poz){ x.poz.kz = +((f/x.poz.g - 1)*100).toFixed(2); } }
async function petrolRadar(eski){ if(eski?.v === 3 && eski?.t && Date.now() - eski.t < 3*3600000) return eski; const P = { t:Date.now(), v:3, L:{}, kasa:eski?.kasa || { bas:Date.now(), gozlemGun:30 } };
  for(const sem of ["USO", "BNO"]){ try{ const K = kapaliMumlar(await yahoo(sem, "1d", "10y")); if(K.c.length < 500) continue; const O = ptGosterge(K), i = K.c.length - 1, son = K.c[i];
      const kurallar = PT_KURAL[sem].map(R => { const T = ptTest(O, R), B = T.filter(x => !x.acik), n = B.length, top = B.reduce((m, x) => m*(1 + x.net/100), 1), y3 = B.filter(x => x.t > Date.now() - 3*365*86400000);
        const acik = T.find(x => x.acik), sinyal = R.g({ ...O, i });
        return { id:R.id, ad:R.ad, hK:R.h, sK:R.s, gun:R.gun, ist:{ n, ort:n ? +(B.reduce((t, x) => t + x.net, 0)/n).toFixed(2) : 0, isabet:n ? Math.round(B.filter(x => x.net > 0).length/n*100) : 0, toplam:+((top - 1)*100).toFixed(0), yilda:+(n/10).toFixed(1), son3:y3.length ? +(y3.reduce((t, x) => t + x.net, 0)/y3.length).toFixed(2) : null },
          son:B.slice(-6).reverse(), acik:acik && !acik.sinyal ? { ...acik, kalan:R.gun - (acik.gun || 0) } : null,
          sinyal:sinyal ? { tarih:K.t[i]*1000, kapanis:+son.toFixed(2), al:+son.toFixed(2), hedef:+(son + R.h*O.A[i]).toFixed(2), stop:+(son - R.s*O.A[i]).toFixed(2) } : null, durum:R.yakin({ ...O, i }) }; });
      try{ ptKasaIsle(P.kasa, sem, K, O); }catch(e){ console.log("petrol kasa", sem, e.message); }
      let swingHedef = null; if(sem === "USO"){ const gi = []; for(let j = 210; j < K.c.length - 1; j++) if(PT_KURAL.USO.some(R => R.g({ ...O, i:j }))) gi.push(j); swingHedef = ptHedef(K, gi, [1, 5]); }
      P.L[sem] = { mod:sem === "BNO" ? "trend" : "swing", trendT:sem === "BNO" ? ptTrend(K) : null, swingHedef, ad:sem === "USO" ? "USO · WTI ham petrol fonu" : "BNO · Brent ham petrol fonu", f:+son.toFixed(2), d1:+((son/K.c[i - 1] - 1)*100).toFixed(2), d5:+((son/K.c[i - 5] - 1)*100).toFixed(2), atr:+O.A[i].toFixed(2), e20:+O.e20[i].toFixed(2), e50:+O.e50[i].toFixed(2), e200:+O.e200[i].toFixed(2), rsi14:+O.r14[i].toFixed(0), trend:O.e20[i] > O.e50[i] ? (son > O.e200[i] ? "yükseliş" : "toparlanma") : (son < O.e200[i] ? "düşüş" : "zayıflama"), tarih:K.t[i]*1000, kurallar }; }
    catch(e){ console.log("petrol radari", sem, e.message); } }
  const s = Object.values(P.L).flatMap(x => [...x.kurallar.filter(k => k.sinyal).map(k => x.ad.split(" ")[0] + " " + k.id), ...(x.trendT?.sinyal ? [x.ad.split(" ")[0] + " trend " + x.trendT.sinyal] : [])]); console.log(`petrol kasa: ${["USO", "BNO"].map(k => P.kasa[k] ? `${k} ${P.kasa[k].deger}$${P.kasa[k].poz ? " (pozda)" : ""}` : "").join(" · ")}`); console.log(`petrol radari: ${Object.keys(P.L).join(", ")} · sinyal ${s.join(", ") || "yok"}`);
  return P; }
/* v6.6 BULUT RADAR: PC kapaliyken patlama radari ve SAT isigi bulutta (15 dk'da bir) calisir.
   Ayni hacim/fiyat kurallari; vadeli verisi (fonlama, acik pozisyon) ABD'den engelli oldugu icin o puanlar eksik. Uygulamanin son 12 saatte bildirdigi coinler tekrar bildirilmez.
   Takip: uygulama "Aldim" listesini buluta yazar (rdTakipSenk); bot -%20 stop, kar kilidi (+%15 sonrasi tepeden %30), 96 saat kurallariyla SAT bildirimi atar. */
/* v6.9 coin uzun adlari + logolari (radar ekraninda "THE" yerine "THE · THENA" gibi). Gunde bir: once Binance varlik listesi, olmazsa CoinGecko piyasa listesi (piyasa degeri buyuk olan kazanir). */
async function coinAdYukle(eski){ if(eski?.t && Date.now() - eski.t < 24*3600000 && Object.keys(eski.A || {}).length > 100) return eski; const A = {}, BT = await binanceTrSet().catch(() => null); let kaynak = "";
  try{ const j = await jget("https://www.binance.com/bapi/asset/v2/public/asset/asset/get-all-asset", 2, UA_JSON); for(const x of j?.data || []){ const b = String(x.assetCode || "").toUpperCase(); if(b && x.assetName && (!BT || BT.has(b))) A[b] = [String(x.assetName).slice(0, 40), x.logoUrl || ""]; } if(Object.keys(A).length > 100) kaynak = "binance"; }catch(e){ console.log("coin adlari (binance):", e.message); }
  if(Object.keys(A).length < 100) for(let pg = 1; pg <= 4; pg++){ try{ const j = await jget(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${pg}`, 2); for(const x of j || []){ const b = String(x.symbol || "").toUpperCase(); if(b && !A[b] && (!BT || BT.has(b))) A[b] = [String(x.name).slice(0, 40), x.image || ""]; } kaynak = "coingecko"; await new Promise(r => setTimeout(r, 2500)); }catch(e){ console.log("coin adlari (coingecko):", e.message); break; } }
  console.log(`coin adlari: ${Object.keys(A).length} (${kaynak || "yok"})`); return Object.keys(A).length > 50 ? { t:Date.now(), A } : (eski || null); }
/* v6.9 radar sinyallerini okuyup (PC + bulut) telefona turun BASINDA gonderebilmek icin ortak okuma */
async function radarOku(eskiD){
  let radar = eskiD.radar || null;
  // v6.72: ayni turda birden cok radar satiri yazilabiliyor (erken, buyuk, sicrama, kirilim); sadece en sonuncuyu okumak digerlerinin bildirimini kaybettiriyordu -> son okunandan beri gelen TUM satirlar birlestirilir
  try{ const son = radar?.t || 0, r = await sb(`piyasa_analiz?kaynak=eq.btrRadar&or=(user_id.eq.${UID},user_id.is.null)&created_at=gte.${new Date(Math.max(son, Date.now() - 3*3600e3) - 60e3).toISOString()}&order=created_at.asc&limit=40&select=veri,created_at`);
    const Y = (r || []).map(x => x.veri).filter(v => v?.t && v.t > son); if(Y.length) radar = { ...Y[Y.length - 1], t:Math.max(...Y.map(v => v.t)), L:Y.flatMap(v => (v.L || []).map(o => ({ ...o, t:o.t || v.t }))) };
    console.log(`radar: ${Y.length} yeni satir, ${radar?.L?.length || 0} sinyal (${radar?.t ? Math.round((Date.now() - radar.t)/60000) + " dk once" : "yok"})`); }catch(e){ console.log("radar okunamadi:", e.message); }
  let radarSat = eskiD.radarSat || null;
  try{ const son = radarSat?.t || 0, r = await sb(`piyasa_analiz?kaynak=eq.rdSat&or=(user_id.eq.${UID},user_id.is.null)&created_at=gte.${new Date(Math.max(son, Date.now() - 6*3600000)).toISOString()}&order=created_at.asc&limit=20&select=veri,user_id`);   // v6.11: son islenenden sonraki TUM SAT satirlari, sahibiyle
    const Y = (r || []).filter(x => x.veri?.t > son), BS = BULUT?.satGor || {}; if(Y.length){ const L = Y.flatMap(x => (x.veri.L || []).filter(o => x.veri.bulut || !Object.keys(BS).some(k => k.startsWith(o.b + "|")))); const sonT = Math.max(...Y.map(x => x.veri.t)); radarSat = L.length ? { t:sonT, L, kim:Y[Y.length - 1].user_id || null } : { ...(radarSat || {}), t:sonT, L:[] }; } }catch(e){ console.log("SAT okuma:", e.message); }
  return { radar, radarSat }; }
// v6.11 tek tanim (PC'deki rdIvmeErken ile ayni): 15 dk hacim 6x+, islem sayisi 3x+, fiyat +%3+ (skor bonusu icin fiyat sarti yok) ve mutlak taban 20.000 $ / 40 islem
const ivmeErken = (x, bonus) => x.iv15 >= 6 && x.ic15 >= 3 && (bonus || x.m15 >= 3) && x.q15 >= 20000 && x.n15 >= 40;
/* v6.11 TR EVREN ARSIVI: her gun bir kez, o gun Binance TR'de islem goren coin listesi (kaynak ve tarihiyle). Yarin listeden cikan coin bugunun gecmisinde kalir; vekil liste isaretlenir. */
async function trArsiv(eski){ const gun = new Date(Date.now() + 3*3600000).toISOString().slice(0, 10); if(eski?.gun === gun) return eski; const BT = await binanceTrSet().catch(() => null); if(!BT?.size) return eski || null;
  try{ const var0 = await sb(`piyasa_analiz?kaynak=eq.trEvren&sembol=eq.TR_EVREN:${gun}&select=id`); if(!(Array.isArray(var0) && var0.length)) await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"TR_EVREN:" + gun, kaynak:"trEvren", veri:{ gun, t:Date.now(), kaynak:BTR_KAYNAK, kaynakT:BTR_T, vekil:BTR_KAYNAK === "try-vekil", n:BT.size, L:[...BT].sort() } }]);
    console.log(`TR evren arsivi: ${gun} · ${BT.size} coin (${BTR_KAYNAK})`); return { gun, n:BT.size, kaynak:BTR_KAYNAK }; }catch(e){ console.log("TR evren arsivi:", e.message); return eski || null; } }
/* v6.16 BIST AKSAM LISTESI: 1 YILLIK ZIRVE KIRILIMI (uzman yontemleri testi, 583 hisse x 5 yil, egitim/sinav ayrimi).
   Secim: bugunku kapanis > onceki 250 islem gununun en yuksek kapanisi VE bugunku TL islem > 20 gunluk ortalamanin 1,5 kati; 20g ort. islem >= 20 milyon TL; fiyat <= 350 TL.
   Test: siralama olcutlerinin hicbiri (goreli guc, sikisma, hacim, uzama) gunun tum adaylarindan iyi cikmadi -> o gunun hepsi gosterilir.
   Her hisse icin iki plan ayri karnelenir (giris: ertesi acilis; acilis onceki kapanisin %9,5 ustundeyse "dolmadi"; maliyet %0,3):
   A "5'te 3": hedef +%8, 20 seans, stopsuz. Sinav: isabet %65, ort. +%0,6, en kotu %5 -%38.
   B "vurgun": ilk 3 seansta kapanis kirilim seviyesinin altina inerse; sonra kapanis onceki 10 seansin en dusugunun altina inerse ERTESI ACILISTA sat; en fazla 120 seans.
      Sinav: ort. +%7,2 (gun blogu %95 araligi +2,5 / +11,2), medyan -%4,4, 3 aylik donemlerin %78'inde en az bir +%100 kapanmis islem. */
async function bistAksam(eski){ const A = { gecmis:[], ...(eski || {}) }, simdi = Date.now(), tr = new Date(simdi + 3*3600000), gun = tr.toISOString().slice(0, 10), dk = tr.getUTCHours()*60 + tr.getUTCMinutes(), hg = tr.getUTCDay(), M = .003;
  if(A.v !== 2){ A.eskiGecmis = A.gecmis; A.gecmis = []; A.son = null; A.karne = null; A.v = 2; } A.yeniBk = [];   // v6.15 "endeksten guclu 3" listeleri ayri saklanir
  const tg = t => new Date(t*1000 + 3*3600000).toISOString().slice(0, 10);
  // 1) liste
  if(hg >= 1 && hg <= 5 && dk >= 1105 && A.son?.gun !== gun){ try{
      const r = await fetch(`${TVB}/turkey/scan`, { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"close", operation:"less", right:350 }], markets:["turkey"], columns:["name", "description", "close", "change", "Value.Traded", "price_52_week_high"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 700] }) });
      const j = await r.json(), H = (j?.data || []).map(x => ({ kod:x.d[0], ad:x.d[1], f:+x.d[2], deg:+x.d[3], bugunTl:+x.d[4] || 0, y52:+x.d[5] || 0 })).filter(x => /^[A-Z0-9]{3,6}$/.test(x.kod) && x.f > 0), toplamTl = H.reduce((t, x) => t + x.bugunTl, 0);
      let seansVar = false; try{ const XY = await yahoo("XU100.IS", "1d", "6mo"), nx = XY.t.length; seansVar = nx && tg(XY.t[nx - 1]) === gun; if(nx > 50) A.xu = { gun:tg(XY.t[nx - 1]), f:+XY.c[nx - 1].toFixed(2), s50:+(XY.c.slice(-50).reduce((t, v) => t + v, 0)/50).toFixed(2) }; }catch(e){}   // v6.23 (GPT): tatilde eski seans verisiyle liste cikmasin
      if(!seansVar) console.log(`BIST aksam listesi: ${gun} seans yok (tatil?) - liste atlandi`);
      if(seansVar && H.length > 200 && toplamTl > 1e9){ const on = H.filter(x => x.f <= 350 && x.bugunTl >= 3e7 && (!x.y52 || x.f >= x.y52*.7)), K = [], q = [...on];   // v6.23: on eleme %70 (gun ici fitil zirvesi kapanis kirilimini elemesin)   // on eleme: 52 haftalik zirveye %15 yakin + bugun en az 30 milyon TL
        await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const x = q.shift(); try{ const Y = await yahoo(x.kod + ".IS", "1d", "2y"); let n = Y.t.length; if(n && tg(Y.t[n - 1]) >= gun) n--; if(n < 260) continue;   // bugunku (eksik) mum atilir; bugun TradingView'den
              let hh = 0; for(let i = n - 250; i < n; i++) hh = Math.max(hh, Y.c[i]); let va = 0; for(let i = n - 20; i < n; i++) va += Y.v[i]/20;
              let dip10 = Infinity; for(let i = n - 9; i < n; i++) dip10 = Math.min(dip10, Y.l[i]);
              if(x.f > hh && va >= 2e7 && x.bugunTl > 1.5*va) K.push({ kod:x.kod, ad:x.ad, f:x.f, deg:+x.deg.toFixed(2), seviye:+hh.toFixed(2), hk:+(x.bugunTl/va).toFixed(1), zirveUstu:+((x.f/hh - 1)*100).toFixed(1) }); }catch(e){} await bekle(120); } }));
        K.sort((a, b) => b.hk - a.hk); const isg = (g, n) => { let d = new Date(g + "T12:00:00Z"), k = 0; while(k < n){ d = new Date(d.getTime() + 86400000); if(d.getUTCDay() % 6) k++; } return d.toISOString().slice(0, 10); };
        const kirS = new Set(K.map(x => x.kod)), kh = H.filter(x => x.f <= 350 && x.bugunTl >= 3e7 && x.deg < 9.5 && !kirS.has(x.kod)), kontrol = [];   // v6.17 kontrol: ayni gun, likit, kirilim olmayan 3 rastgele hisse; ayni A/B kurallariyla izlenir
        while(kontrol.length < 3 && kh.length){ const x = kh.splice(Math.floor(Math.random()*kh.length), 1)[0]; kontrol.push({ kod:x.kod, ad:x.ad, f:x.f, seviye:x.f }); }
        A.son = { gun, t:simdi, on:on.length, kontrol, kartlar:K.map(x => ({ ...x, lot175:Math.floor(175/x.f), lot350:Math.floor(350/x.f), hedefA:+(x.f*1.08).toFixed(2), satGunA:isg(gun, 20), alGun:isg(gun, 1) })), fazla:0 };   // v6.23: karneye TUM adaylar girer (ekran ilk 12'yi gosterir)
        A.gecmis = [{ ...A.son, poz:{} }, ...A.gecmis].slice(0, 160); console.log(`BIST aksam listesi ${gun}: ${on.length} on aday, ${K.length} kirilim: ${K.map(x => `${x.kod} (hacim ${x.hk}x)`).join(", ") || "yok"}`); }
      else console.log(`BIST aksam listesi: veri yetersiz ya da seans yok (${H.length} hisse)`); }catch(e){ console.log("BIST aksam listesi:", e.message); } }
  // 2) takip + karne: her listenin her hissesi icin plan A ve B, 3 saatte bir, kapanana kadar
  for(const L of A.gecmis){ if(L.bitti || simdi - (L.denemeT || 0) < 3*3600000 || simdi - L.t < 12*3600000) continue; L.denemeT = simdi; let acik = 0;
    for(const k of [...L.kartlar, ...(L.kontrol || []).map(x => ({ ...x, _k:true }))]){ const pk = (k._k ? "K:" : "") + k.kod, P = L.poz[pk] || (L.poz[pk] = {}); if(P.bitti) continue; try{
        const Y = await yahoo(k.kod + ".IS", "1d", null, Date.parse(L.gun) - 40*86400000), g = Y.t.map(tg), i0 = g.findIndex(d => d > L.gun); if(i0 < 11){ acik++; continue; }
        let n = Y.t.length; if(n && g[n - 1] === gun && (hg >= 1 && hg <= 5) && dk < 1110) n--;   // v6.23 (GPT): seans bitmeden bugunku gunluk mum kesin kapanis sayilmaz
        if(i0 >= n){ acik++; continue; } const al = Y.o[i0]; P.al = +al.toFixed(2); P.alG = g[i0];
        if(al >= k.f*1.095){ P.dolmadi = true; P.bitti = true; continue; }
        if(!P.A || P.A.durum === "acik"){ const T = al*1.08; let s = { durum:"acik" }; for(let j = i0; j < n && j <= i0 + 19; j++){ if(j > i0 && Y.o[j] >= T){ s = { durum:"hedef", r:Y.o[j]/al - 1 - M, g:g[j] }; break; } if(Y.h[j] >= T){ s = { durum:"hedef", r:.08 - M, g:g[j] }; break; } if(j === i0 + 19) s = { durum:"sure", r:Y.c[j]/al - 1 - M, g:g[j] }; }
          if(s.durum === "acik") s.r = Y.c[n - 1]/al - 1 - M; s.r = +(s.r*100).toFixed(2); P.A = s; }
        if(!P.B || P.B.durum !== "kapandi"){ let s = { durum:"acik" }, tepe = 0;
          for(let j = i0; j < n; j++){ tepe = Math.max(tepe, Y.h[j]/al - 1); let dip = Infinity; for(let q = j - 10; q < j; q++) dip = Math.min(dip, Y.l[q]); const kir = j <= i0 + 2 ? Y.c[j] < k.seviye : Y.c[j] < dip;
            if(kir || j >= i0 + 119){ const neden = kir ? (j <= i0 + 2 ? "kirilim seviyesinin altinda kapandi" : "10 gunluk dibin altinda kapandi") : "120 seans doldu";
              s = !kir ? { durum:"kapandi", r:Y.c[j]/al - 1 - M, g:g[j], neden, f:Y.c[j] } : j + 1 < n ? { durum:"kapandi", r:Y.o[j + 1]/al - 1 - M, g:g[j + 1], neden, f:Y.o[j + 1] } : { durum:"satSinyal", r:Y.c[j]/al - 1 - M, g:g[j], neden }; break; } }
          if(s.durum === "acik"){ s.r = Y.c[n - 1]/al - 1 - M; let dip = Infinity; for(let q = n - 10; q < n; q++) dip = Math.min(dip, Y.l[q]); s.stop = +(n - 1 < i0 + 2 ? k.seviye : dip).toFixed(2); s.son = +Y.c[n - 1].toFixed(2); s.sonG = g[n - 1]; }
          s.r = +(s.r*100).toFixed(2); s.tepe = +(tepe*100).toFixed(1); P.B = s; }
        // v6.23 DISIPLINLI KOPRUSU: kirilimin girisi gerceklesince (Plan B) sanal islem satiri acilir -> Disiplinli kasaya aday; Plan B kapaninca satir kapatilir
        if(!k._k && !P.dolmadi){ try{
          if(!P.sanalId && P.B && P.B.durum !== "kapandi" && Date.now() - Date.parse(P.alG + "T07:00:00Z") < 4*86400000){ const row = { user_id:UID, k:"BIST:" + k.kod, alt:"bk", ai:0, algo:"bk1", giris:P.al, hedef:+(P.al*50).toFixed(4), stop:+(P.al*.3).toFixed(4), t:new Date(Date.parse(P.alG + "T07:00:00Z")).toISOString(), son:new Date(Date.now() + 200*864e5).toISOString(), oz:{ alt:"bk", tip:"kirilimB", pazar:"bist", seviye:k.seviye, liste:L.gun, cikis:"bk" }, kaynak:"bot", durum:"acik" };
            const rr = await sb("piyasa_sanal", "POST", [row], { Prefer:"return=representation" }); if(rr?.[0]?.id){ P.sanalId = rr[0].id; (A.yeniBk ||= []).push({ ...rr[0], stop:k.seviye, giris:P.al }); } }
          if(P.sanalId && P.B?.durum === "kapandi" && !P.sanalKapandi && P.B.f){ await sb(`piyasa_sanal?id=eq.${P.sanalId}`, "PATCH", { durum:"kapali", cikis:+P.B.f.toFixed(4), net:+(+P.B.r).toFixed(4), ct:new Date(Date.parse(P.B.g + "T15:00:00Z")).toISOString(), neden:"Plan B: " + (P.B.neden || "kapandı") }); P.sanalKapandi = true; } }catch(e){ console.log("BIST kopru:", k.kod, e.message); } }
        P.bitti = P.A.durum !== "acik" && P.B.durum === "kapandi" && (!P.sanalId || P.sanalKapandi); if(!P.bitti) acik++; }catch(e){ acik++; console.log("BIST takip:", k.kod, e.message); } await bekle(120); }
    if(!acik && (L.kartlar.length || L.kontrol?.length)) L.bitti = true; }
  // 3) karne (v6.17): kirilim ve kontrol ayri; ortalamalar GUN AGIRLIKLI (ayni gun 6 hisse = 1 oy); aylik tablo
  const satir = (L, k, kon) => ({ gun:L.gun, ay:L.gun.slice(0, 7), kod:k.kod, kon, ...(L.poz?.[(kon ? "K:" : "") + k.kod] || {}) }), ort = a => a.length ? +(a.reduce((t, v) => t + v, 0)/a.length).toFixed(2) : null;
  const T = A.gecmis.flatMap(L => [...L.kartlar.map(k => satir(L, k, false)), ...(L.kontrol || []).map(k => satir(L, k, true))]).filter(x => x.al && !x.dolmadi);
  const gunOrt = (X, f) => { const G = {}; X.forEach(x => (G[x.gun] ||= []).push(f(x))); return ort(Object.values(G).map(a => a.reduce((t, v) => t + v, 0)/a.length)); };
  const kap = (X, p) => X.filter(x => p === "A" ? x.A && x.A.durum !== "acik" : x.B?.durum === "kapandi"), Kr = T.filter(x => !x.kon), Ko = T.filter(x => x.kon);
  const kA = kap(Kr, "A"), kB = kap(Kr, "B"), aks = A.gecmis.filter(L => L.kartlar.length && L.kartlar.every(k => { const p = L.poz?.[k.kod]; return p?.dolmadi || (p?.A && p.A.durum !== "acik"); }));
  const aylar = [...new Set(T.map(x => x.ay))].sort().reverse();
  A.karne = { A:{ n:kA.length, isabet:kA.length ? Math.round(kA.filter(x => x.A.durum === "hedef").length/kA.length*100) : null, ort:ort(kA.map(x => x.A.r)), gun:gunOrt(kA, x => x.A.r), kon:gunOrt(kap(Ko, "A"), x => x.A.r), konN:kap(Ko, "A").length, aksam:aks.length, aksamTuttu:aks.filter(L => { const p = L.kartlar.map(k => L.poz[k.kod]).filter(p => p && !p.dolmadi); return p.length && p.filter(p => p.A.durum === "hedef").length/p.length >= .6; }).length, acik:Kr.filter(x => x.A?.durum === "acik").length },
    B:{ n:kB.length, ort:ort(kB.map(x => x.B.r)), gun:gunOrt(kB, x => x.B.r), kon:gunOrt(kap(Ko, "B"), x => x.B.r), konN:kap(Ko, "B").length, artida:kB.length ? Math.round(kB.filter(x => x.B.r > 0).length/kB.length*100) : null, enIyi:kB.length ? Math.max(...kB.map(x => x.B.r)) : null, y50:kB.filter(x => x.B.r >= 50).length, y100:kB.filter(x => x.B.r >= 100).length, acik:Kr.filter(x => x.B && x.B.durum !== "kapandi").length },
    ay:aylar.map(m => { const a = Kr.filter(x => x.ay === m), b = Ko.filter(x => x.ay === m); return { ay:m, nA:kap(a, "A").length, A:gunOrt(kap(a, "A"), x => x.A.r), kA:gunOrt(kap(b, "A"), x => x.A.r), nB:kap(a, "B").length, B:gunOrt(kap(a, "B"), x => x.B.r), kB:gunOrt(kap(b, "B"), x => x.B.r), tlA:+kap(a, "A").reduce((t, x) => t + 1.75*x.A.r, 0).toFixed(0), tlB:+kap(a, "B").reduce((t, x) => t + 1.75*x.B.r, 0).toFixed(0) }; }),
    dolmadi:A.gecmis.flatMap(L => L.kartlar.map(k => L.poz?.[k.kod])).filter(p => p?.dolmadi).length };
  try{ await bistDerin(A, { simdi, gun, dk, hg, tg }); }catch(e){ console.log("BIST botu (derin tepki):", e.message); }
  try{ await bistFK(A, { simdi, gun, dk, hg, tg }); }catch(e){ console.log("BIST F/K sepeti:", e.message); }
  try{ await ozelHisse(A, { simdi, gun, dk, hg, tg }); }catch(e){ console.log("ozel hisse:", e.message); }
  try{ await btcKural(A); }catch(e){}
  A.t = simdi; return A; }
// v6.26 BIST BOTU · DERIN TEPKI v1. Parametreler 1 Ara 2026'da donduruldu (duzeltilmis test: 134 sinyal/81 gun, acilistan al +%5 hedef:
// islem basi +%1,46 net, esli kontrole fark +%1,98 [+0,09, +4,08], 50.000 -> 75.339 TL / 31 ay, ayni donem XU100 +%9,4). Ayri 50.000 TL sanal kasa.
// Sinyal (is gunu 18:25 sonrasi, gunluk mum): C[i-1]/C[i-5]-1 <= -%15 · bugunku kapanis > dunku yuksek · bugunku TL hacim >= son 20 gun medyaninin 1,25 kati.
// Evren: TradingView likidite ilk 150 (gunluk islem > 20 mn TL). Ayni hisse 5 seans icinde tekrar sinyal sayilmaz.
// Islem: ertesi seans ACILISTAN al (limit yok: testte limit bekleyen kol kaybettirdi) · +%5 hedef (dokununca) · son 3 gunun dibinin altinda kapanis -> ertesi acilis · en fazla 5 seans.
// Kasa: en fazla 3 hisse, pozisyon = dunku ozsermaye/3, tam lot, %0,15 + %0,15 masraf, satistan gelen para ancak ertesi gun kullanilir. Ay sonu = nakit + acik lot x kapanis.
async function bistDerin(A, c){ const { simdi, gun, dk, hg, tg } = c, MAS = .0015, D = A.dt || (A.dt = { v:1, bas:50000, basT:simdi, sinyaller:[], islemler:{}, sonS:{} });
  // 1) sinyal taramasi: gunde bir, seans kapandiktan sonra
  D.durdu = D.durdu || "1 Ara 2026: genis evren (o gunku likidite) testinde islem basi -%0,57 cikti; ilk testteki arti hayatta kalan yanliligiydi. Yeni sinyal uretilmiyor, acik islemler kendi kuraliyla kapaniyor.";
  if(!D.durdu && hg >= 1 && hg <= 5 && dk >= 1105 && D.sonGun !== gun){ try{
      const XY = await yahoo("XU100.IS", "1d", "1mo"), nx = XY.t.length; if(!nx || tg(XY.t[nx - 1]) !== gun){ D.sonGun = gun; console.log(`BIST botu: ${gun} seans yok, tarama atlandi`); }
      else { const r = await fetch(`${TVB}/turkey/scan`, { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ markets:["turkey"], filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"Value.Traded", operation:"greater", right:2e7 }], columns:["name", "description"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 150] }) });
        const U = ((await r.json())?.data || []).map(x => ({ kod:x.d[0], ad:x.d[1] })).filter(x => /^[A-Z0-9]{3,6}$/.test(x.kod)); if(U.length < 100) throw new Error("evren eksik " + U.length);
        const S = [], q = [...U]; let tarandi = 0;
        await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const x = q.shift(); try{ const Y = await yahoo(x.kod + ".IS", "1d", "6mo"), n = Y.t.length, i = n - 1; if(n < 62 || tg(Y.t[i]) !== gun) continue; tarandi++;
              let bozuk = false; for(let k = i - 60; k <= i; k++) if(!(Y.l[k] > 0) || Y.h[k] < Y.c[k] || Y.l[k] > Y.c[k] || Y.v[k] < 0) bozuk = true; if(bozuk) continue;
              const pm = Y.c[i - 1]/Y.c[i - 5] - 1; if(pm > -.15 || !(Y.c[i] > Y.h[i - 1])) continue;
              const V = Y.v.slice(i - 20, i).sort((a, b) => a - b), med = (V[9] + V[10])/2, vm = med ? Y.v[i]/med : 0; if(vm < 1.25) continue;
              const gd = Y.t.map(tg), son = D.sonS[x.kod], si = son ? gd.indexOf(son) : -1; if(si >= 0 && i - si < 5) continue;
              S.push({ kod:x.kod, ad:x.ad, g:gun, f:+Y.c[i].toFixed(2), dun:+Y.h[i - 1].toFixed(2), destek:+Math.min(Y.l[i - 3], Y.l[i - 2], Y.l[i - 1]).toFixed(4), vm:+vm.toFixed(2), pm:+(pm*100).toFixed(1), deg:+((Y.c[i]/Y.c[i - 1] - 1)*100).toFixed(1) }); }catch(e){} await bekle(100); } }));
        if(tarandi < 80) throw new Error(`yetersiz veri (${tarandi} hisse); yarin tekrar denenmez, bugun sonraki turda denenir`);
        S.sort((a, b) => b.vm - a.vm); for(const x of S) D.sonS[x.kod] = gun; D.sinyaller = [...D.sinyaller, ...S].slice(-400); D.son = { gun, t:simdi, tarandi, L:S }; D.sonGun = gun;
        console.log(`BIST botu ${gun}: ${tarandi} hisse tarandi, ${S.length} derin tepki: ${S.map(x => `${x.kod} (5g ${x.pm}%, hacim ${x.vm}x)`).join(", ") || "yok"}`); } }catch(e){ console.log("BIST botu tarama:", e.message); } }
  // 2) islemler: her sinyal icin giris/cikis Yahoo gunluk mumdan (30 dk'da bir)
  if(simdi - (D.takipT || 0) > 30*60000){ D.takipT = simdi; const kismi = hg >= 1 && hg <= 5 && dk < 1110;
    for(const s of D.sinyaller){ const key = s.kod + "|" + s.g, I0 = D.islemler[key]; if(I0?.bitti) continue; try{
        const Y = await yahoo(s.kod + ".IS", "1d", null, Date.parse(s.g) - 10*864e5), g = Y.t.map(tg), n = g.length, i0 = g.findIndex(d => d > s.g);
        const I = { kod:s.kod, ad:s.ad, sg:s.g, vm:s.vm, destek:s.destek, durum:"bekliyor" }; if(i0 < 0){ D.islemler[key] = I; continue; }
        const E = Y.o[i0], T = E*1.05; Object.assign(I, { alG:g[i0], E:+E.toFixed(4), T:+T.toFixed(4), durum:"acik", gunler:[] });
        for(let j = i0; j < n && j <= i0 + 4; j++){ const kesin = !(kismi && g[j] === gun); I.gunler.push([g[j], +Y.c[j].toFixed(4)]);
          if(j > i0 && Y.o[j] >= T){ Object.assign(I, { durum:"kapandi", X:Y.o[j], cG:g[j], neden:"hedef (açılış boşluğuyla)" }); break; }
          if(Y.h[j] >= T){ Object.assign(I, { durum:"kapandi", X:T, cG:g[j], neden:"+%5 hedef geldi" }); break; }
          if(kesin && Y.c[j] < s.destek){ if(j + 1 < n){ Object.assign(I, { durum:"kapandi", X:Y.o[j + 1], cG:g[j + 1], neden:"son 3 günün dibinin altında kapandı" }); I.gunler.push([g[j + 1], +Y.c[j + 1].toFixed(4)]); } else Object.assign(I, { durum:"satYarin", neden:"son 3 günün dibinin altında kapandı: yarın açılışta satılacak" }); break; }
          if(kesin && j === i0 + 4){ Object.assign(I, { durum:"kapandi", X:Y.c[j], cG:g[j], neden:"5 seans doldu" }); break; } }
        I.son = +Y.c[n - 1].toFixed(4); I.sonG = g[n - 1]; if(I.X) I.X = +I.X.toFixed(4); I.bitti = I.durum === "kapandi"; D.islemler[key] = I; }catch(e){ console.log("BIST botu takip:", s.kod, e.message); } await bekle(100); }
    // 3) kasa: kayitlardan bastan hesap (deterministik)
    const L = Object.values(D.islemler).filter(x => x.alG), tarihler = [...new Set(L.flatMap(x => x.gunler.map(z => z[0])))].sort();
    let nakit = D.bas, eqDun = D.bas, tepe = D.bas, maxDus = 0; const acik = [], ay = {}, egri = [], kapanan = [];
    const kapF = (x, g) => { let c = x.E; for(const [d, v] of x.gunler){ if(d <= g) c = v; else break; } return c; };
    for(const g of tarihler){ for(const x of L.filter(z => z.alG === g).sort((a, b) => b.vm - a.vm)){ x.lot = 0; if(acik.length >= 3){ x.atla = "3 hisse doluydu"; continue; } const lot = Math.floor(Math.min(nakit, eqDun/3)/(x.E*(1 + MAS))); if(lot < 1){ x.atla = "nakit yetmedi"; continue; } x.atla = null; x.lot = lot; nakit -= lot*x.E*(1 + MAS); acik.push(x); }
      for(let k = acik.length - 1; k >= 0; k--){ const x = acik[k]; if(x.durum === "kapandi" && x.cG <= g){ nakit += x.lot*x.X*(1 - MAS); x.netTL = +(x.lot*x.X*(1 - MAS) - x.lot*x.E*(1 + MAS)).toFixed(2); x.netY = +((x.X*(1 - MAS))/(x.E*(1 + MAS)) - 1).toFixed(4); kapanan.push(x); acik.splice(k, 1); } }
      const eq = nakit + acik.reduce((t, x) => t + x.lot*kapF(x, g), 0); eqDun = eq; ay[g.slice(0, 7)] = +eq.toFixed(2); egri.push([g, +eq.toFixed(0)]); tepe = Math.max(tepe, eq); maxDus = Math.min(maxDus, eq/tepe - 1); }
    const eqS = nakit + acik.reduce((t, x) => t + x.lot*(x.son || x.E), 0);
    D.kasa = { nakit:+nakit.toFixed(2), deger:+eqS.toFixed(2), acik:acik.map(x => ({ kod:x.kod, ad:x.ad, lot:x.lot, E:x.E, T:x.T, destek:x.destek, alG:x.alG, son:x.son, sonG:x.sonG, durum:x.durum, neden:x.neden || null, kz:+(x.lot*(x.son*(1 - MAS) - x.E*(1 + MAS))).toFixed(2), seans:x.gunler.length })),
      kapanan:kapanan.slice(-60).reverse().map(x => ({ kod:x.kod, ad:x.ad, lot:x.lot, E:x.E, X:x.X, alG:x.alG, cG:x.cG, neden:x.neden, netTL:x.netTL, netY:x.netY })), atlanan:L.filter(x => x.atla).slice(-20).map(x => ({ kod:x.kod, alG:x.alG, neden:x.atla })),
      bekleyen:Object.values(D.islemler).filter(x => x.durum === "bekliyor").map(x => ({ kod:x.kod, ad:x.ad, sg:x.sg })), ay, egri:egri.slice(-300), islem:kapanan.length, kazanan:kapanan.filter(x => x.netTL > 0).length, tepe:+tepe.toFixed(0), maxDus:+(maxDus*100).toFixed(1), t:simdi };
    for(const k of Object.keys(D.islemler)) if(D.islemler[k].bitti && Date.parse(D.islemler[k].cG) < simdi - 400*864e5) delete D.islemler[k]; }
}

// v6.40 BIST F/K SEPETI (sanal 50.000 TL). 1 Ara 2026 testi (560 hisse, 42 ay, Is Yatirim bilancolari, yayin gecikmesiyle): her ay F/K'si en dusuk (kâr eden)
// 15 likit hisse, esit agirlik, 1 ay tut -> tum likit hisselere gore ayda +%1,33 [+0,57, +2,58], iki yarida +1,29 / +1,38; 1 TL -> 2,89 (piyasa 1,75), en derin dusus -%50.
// Kural (donduruldu): ayin ilk is gunu 18:30 sonrasi TradingView'den F/K (son 12 ay) > 0, bugun >= 20 mn TL ve 30 gun ort. >= 20 mn TL islem, banka/sigorta/finans haric.
// En dusuk F/K 15 hisse, kapanistan esit agirlik tam lot (%0,15 + %0,15 masraf). Ay boyu dokunulmaz. Her is gunu aksam degerleme; XU100 ile kiyas.
const FK_FIN = /bank|insurance|finance\/rental|investment banks|financial conglomerates|investment managers|savings banks|finance/i;
async function tvTara(govde){ const r = await fetch(`${TVB}/turkey/scan`, { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ markets:["turkey"], ...govde }) }); if(!r.ok) throw new Error("TV " + r.status); return (await r.json())?.data || []; }
async function bistFK(A, c){ const { simdi, gun, dk, hg, tg } = c, MAS = .0015, D = A.fk || (A.fk = { v:1, bas:50000, basT:simdi, nakit:50000, sepet:[], donemler:[], egri:[], sonDeg:null });
  if(!(hg >= 1 && hg <= 5 && dk >= 1110) || D.sonDeg === gun) return;
  let XY; try{ XY = await yahoo("XU100.IS", "1d", "1mo"); }catch(e){ return; } const nx = XY.t.length; if(!nx || tg(XY.t[nx - 1]) !== gun){ D.sonDeg = gun; return; }   // tatil
  const xu = XY.c[nx - 1], ay = gun.slice(0, 7);
  // 1) degerleme (eldeki sepet)
  const F = {}; if(D.sepet.length){ const R = await tvTara({ symbols:{ tickers:D.sepet.map(x => "BIST:" + x.kod) }, columns:["name", "close"] }); for(const x of R) F[x.d[0]] = +x.d[1]; }
  for(const x of D.sepet) if(F[x.kod] > 0) x.son = F[x.kod];
  let deger = D.nakit + D.sepet.reduce((t, x) => t + x.lot*(x.son || x.E), 0);
  // 2) ay degistiyse yeni sepet
  if(D.ay !== ay){ const U = (await tvTara({ filter:[{ left:"type", operation:"equal", right:"stock" }, { left:"price_earnings_ttm", operation:"greater", right:0 }, { left:"Value.Traded", operation:"greater", right:2e7 }], columns:["name", "description", "close", "price_earnings_ttm", "industry", "sector", "average_volume_30d_calc", "dividends_yield_current"], sort:{ sortBy:"price_earnings_ttm", sortOrder:"asc" }, range:[0, 400] }))
      .map(x => ({ kod:x.d[0], ad:x.d[1], f:+x.d[2], fk:+x.d[3], ind:x.d[4] || "", sek:x.d[5] || "", ort30:(+x.d[6] || 0)*(+x.d[2] || 0), tem:+x.d[7] || 0 })).filter(x => /^[A-Z0-9]{3,6}$/.test(x.kod) && x.f > 0 && x.fk > 0 && x.ort30 >= 2e7 && !(x.sek === "Finance" && !/real estate/i.test(x.ind)) && !/bank|insurance/i.test(x.ind));
    if(U.length < 40){ console.log(`BIST F/K sepeti: evren eksik (${U.length}), yarin tekrar`); return; }
    const Y = U.sort((a, b) => a.fk - b.fk).slice(0, 15);
    // eskileri kapanistan sat (yeni sepette olsa da: test her ay tam yeniden dengeliyordu)
    for(const x of D.sepet){ const cik = x.son || x.E; D.nakit += x.lot*cik*(1 - MAS); }
    if(D.sepet.length) D.donemler.push({ ay:D.ay, bas:D.basDeg, son:+D.nakit.toFixed(0), xuBas:D.xuBas, xuSon:+xu.toFixed(2), L:D.sepet.map(x => ({ kod:x.kod, E:x.E, X:x.son || x.E, r:+(((x.son || x.E)/x.E - 1)*100).toFixed(1) })) });
    const pay = D.nakit/15; D.sepet = []; for(const x of Y){ const lot = Math.floor(pay/(x.f*(1 + MAS))); if(lot < 1) continue; D.nakit -= lot*x.f*(1 + MAS); D.sepet.push({ kod:x.kod, ad:x.ad, fk:+x.fk.toFixed(2), tem:+x.tem.toFixed(1), ind:x.ind, lot, E:x.f, son:x.f, alG:gun }); }
    D.ay = ay; D.basDeg = +(D.nakit + D.sepet.reduce((t, x) => t + x.lot*x.E, 0)).toFixed(0); D.xuBas = +xu.toFixed(2); if(!D.xu0) D.xu0 = D.xuBas;
    deger = D.basDeg; console.log(`BIST F/K sepeti ${ay}: ${D.sepet.map(x => `${x.kod}(F/K ${x.fk})`).join(", ")}`); }
  D.deger = +deger.toFixed(0); D.xu = +xu.toFixed(2); D.egri = [...D.egri.filter(e => e[0] !== gun), [gun, D.deger, D.xu]].slice(-800); D.sonDeg = gun; D.t = simdi; }

// v6.40 OZEL TAKIP: TTRAK, ASELS, FROTO. Her is gunu aksam: degerleme (F/K, PD/DD, temettu verimi), kendi 3 yillik F/K araligi, ceyreklik kâr gidisi,
// temettu gecmisi ve temettu oncesi/sonrasi 20 seansin XU100'e gore ortalama getirisi, endekse beta, 1/3/12 ay endekse gore guc.
const OZEL_HISSE = ["TTRAK", "ASELS", "FROTO"];
async function ozelHisse(A, c){ const { simdi, gun, dk, hg, tg } = c; if(A.ozel?.gun === gun || !(dk >= 1110 || hg === 0 || hg === 6) && A.ozel) return;
  const O = { gun, t:simdi, L:[] }; let XU; try{ XU = await yahoo("XU100.IS", "1d", "10y"); }catch(e){ return; } const xg = XU.t.map(tg), xm = new Map(xg.map((g, i) => [g, i]));
  let TV = {}; try{ for(const x of await tvTara({ symbols:{ tickers:OZEL_HISSE.map(k => "BIST:" + k) }, columns:["name", "close", "price_earnings_ttm", "price_book_fq", "dividends_yield_current", "market_cap_basic", "change"] })) TV[x.d[0]] = { f:+x.d[1], fk:x.d[2] == null ? null : +x.d[2], pddd:x.d[3] == null ? null : +x.d[3], tem:+x.d[4] || 0, pd:+x.d[5] || 0, deg:+x.d[6] || 0 }; }catch(e){}
  for(const kod of OZEL_HISSE){ try{ const r = await jget(`${YH}/v8/finance/chart/${kod}.IS?range=10y&interval=1d&events=div`, 3, UA), x = r.chart.result[0], Q = x.indicators.quote[0];
      const Y = { g:[], c:[] }; x.timestamp.forEach((t, i) => { if(Q.close[i] != null){ Y.g.push(tg(t)); Y.c.push(+Q.close[i]); } }); const n = Y.c.length, f = TV[kod]?.f || Y.c[n - 1];
      const div = Object.values(x.events?.dividends || {}).map(d => ({ g:tg(d.date), m:+d.amount })).sort((a, b) => a.g < b.g ? -1 : 1);
      // temettu etkisi: kesinti gunu (g0) -> [-20,-1] ve [0,+20] seans, XU100'e gore (Yahoo duzeltilmis kapanis; temettu dususu duzeltmede yok sayilir)
      const yi = new Map(Y.g.map((g, i) => [g, i])), DV = [];
      for(const d of div){ const i0 = Y.g.findIndex(g => g >= d.g); if(i0 < 21 || i0 + 20 >= n) { if(i0 >= 21) DV.push({ g:d.g, m:d.m, verim:+(d.m/Y.c[i0 - 1]*100).toFixed(2) }); continue; }
        const xr = (a, b) => { const ia = xm.get(Y.g[a]), ib = xm.get(Y.g[b]); return ia != null && ib != null ? XU.c[ib]/XU.c[ia] - 1 : null; };
        const on = Y.c[i0 - 1]/Y.c[i0 - 21] - 1, sn = Y.c[i0 + 20]/Y.c[i0] - 1 + d.m/Y.c[i0 - 1]*0, xo = xr(i0 - 21, i0 - 1), xs = xr(i0, i0 + 20);
        DV.push({ g:d.g, m:d.m, verim:+(d.m/Y.c[i0 - 1]*100).toFixed(2), on:+(on*100).toFixed(1), sn:+(sn*100).toFixed(1), onX:xo == null ? null : +((on - xo)*100).toFixed(1), snX:xs == null ? null : +((sn - xs)*100).toFixed(1) }); }
      // beta ve goreli guc (1 yil gunluk)
      const R = [], RX = []; for(let i = n - 250; i < n; i++){ const a = xm.get(Y.g[i]), b = xm.get(Y.g[i - 1]); if(i > 0 && a != null && b != null){ R.push(Y.c[i]/Y.c[i - 1] - 1); RX.push(XU.c[a]/XU.c[b] - 1); } }
      const ort2 = A2 => A2.reduce((t, v) => t + v, 0)/A2.length, mr = ort2(R), mx = ort2(RX); let cv = 0, vx = 0; for(let k = 0; k < R.length; k++){ cv += (R[k] - mr)*(RX[k] - mx); vx += (RX[k] - mx)**2; }
      const gor = k => { const i = n - 1 - k, a = xm.get(Y.g[i]), b = xm.get(Y.g[n - 1]); return a != null && b != null ? +(((Y.c[n - 1]/Y.c[i])/(XU.c[b]/XU.c[a]) - 1)*100).toFixed(1) : null; };
      let y52h = 0, y52l = Infinity; for(let i = n - 250; i < n; i++){ y52h = Math.max(y52h, Y.c[i]); y52l = Math.min(y52l, Y.c[i]); } const ma = k => Y.c.slice(n - k).reduce((t, v) => t + v, 0)/k;
      // ceyreklik kâr (Is Yatirim) ve kendi F/K gecmisi
      const CE = []; for(let yy = 2023; yy <= 2026; yy++) for(const p of [3, 6, 9, 12]) if(yy*100 + p <= +gun.slice(0, 4)*100 + +gun.slice(5, 7)) CE.push([yy, p]);
      const M = {}; for(let k = 0; k < CE.length; k += 4){ const G = CE.slice(k, k + 4); try{ const j = await jget(`https://www.isyatirim.com.tr/_layouts/15/IsYatirim.Website/Common/Data.aspx/MaliTablo?companyCode=${kod}&exchange=TRY&financialGroup=XI_29&${G.map(([a, b], i) => `year${i + 1}=${a}&period${i + 1}=${b}`).join("&")}`, 2, UA); const V = j?.value || [];
          const al = (ic, i) => { const z = V.find(v => v.itemCode === ic); const v = z ? +z["value" + (i + 1)] : NaN; return isFinite(v) && z["value" + (i + 1)] != null ? v : null; };
          G.forEach(([a, b], i) => { const ni = al("3Z", i), sat = al("3C", i), eq = al("2O", i), sh = al("2OA", i); if(ni != null || sat != null) M[`${a}-${b}`] = { y:a, p:b, ni, sat, eq, sh }; }); }catch(e){} await bekle(200); }
      const ttm = (yy, p, alan) => { const cc = M[`${yy}-${p}`]; if(!cc || cc[alan] == null) return null; if(p === 12) return cc[alan]; const a = M[`${yy - 1}-12`], b = M[`${yy - 1}-${p}`]; return a?.[alan] != null && b?.[alan] != null ? cc[alan] + a[alan] - b[alan] : null; };
      const ceyrek = (yy, p, alan) => { const cc = M[`${yy}-${p}`]; if(!cc || cc[alan] == null) return null; if(p === 3) return cc[alan]; const o = M[`${yy}-${p - 3}`]; return o?.[alan] != null ? cc[alan] - o[alan] : null; };
      const K = Object.values(M).sort((a, b) => a.y*100 + a.p - (b.y*100 + b.p)).map(m => ({ d:`${m.y}/${m.p}`, net:ceyrek(m.y, m.p, "ni"), sat:ceyrek(m.y, m.p, "sat"), ttm:ttm(m.y, m.p, "ni"), sh:m.sh }));
      const avail = (yy, p) => { const d = new Date(Date.UTC(yy, p, 0)); d.setUTCDate(d.getUTCDate() + (p === 12 ? 100 : p === 6 ? 75 : 70)); return d.toISOString().slice(0, 10); };
      const shSon = Object.values(M).filter(m => m.sh > 0).sort((a, b) => a.y*100 + a.p - (b.y*100 + b.p)).pop()?.sh, FKG = []; for(const m of Object.values(M)){ const t = ttm(m.y, m.p, "ni"), sh = shSon; /* Yahoo fiyati duzeltmeli: hep son sermaye */ if(!(t > 0) || !(sh > 0)) continue; const g0 = avail(m.y, m.p), i = Y.g.findIndex(g => g >= g0); if(i < 0) continue; FKG.push({ d:`${m.y}/${m.p}`, g:Y.g[i], fk:+(Y.c[i]*sh/t).toFixed(1) }); }
      const T0 = TV[kod] || {}, fkS = T0.fk, fkL = FKG.map(z => z.fk).sort((a, b) => a - b), yuzdelik = fkS && fkL.length >= 4 ? Math.round(fkL.filter(v => v <= fkS).length/fkL.length*100) : null;
      O.L.push({ kod, f, deg:T0.deg ?? null, fk:fkS ?? null, pddd:T0.pddd ?? null, tem:T0.tem ?? null, pd:T0.pd || null, y52h:+y52h.toFixed(2), y52l:+y52l.toFixed(2), ma50:+ma(50).toFixed(2), ma200:+ma(200).toFixed(2), beta:vx > 0 ? +(cv/vx).toFixed(2) : null,
        gor1a:gor(21), gor3a:gor(63), gor1y:gor(250), K:K.slice(-8), FKG, fkYuzdelik:yuzdelik, DV:DV.slice(-12), dvOrt:(() => { const Z = DV.filter(d => d.onX != null); return Z.length ? { n:Z.length, onX:+(Z.reduce((t, d) => t + d.onX, 0)/Z.length).toFixed(1), snX:+(Z.reduce((t, d) => t + d.snX, 0)/Z.length).toFixed(1), onArti:Z.filter(d => d.onX > 0).length } : null; })() }); }catch(e){ console.log("ozel hisse", kod, e.message); } await bekle(300); }
  if(O.L.length){ A.ozel = O; console.log(`ozel takip: ${O.L.map(x => `${x.kod} F/K ${x.fk?.toFixed?.(1) ?? "-"} (kendi gecmisinde %${x.fkYuzdelik ?? "-"}) temettu %${x.tem?.toFixed?.(1) ?? "-"}`).join(" · ")}`); } }

// v6.40 BTC BIRIKTIRME KURALI: gunluk kapanis 100 gunluk ortalamanin ustundeyse biriktir/tut, altindaysa bekle (1 Ara 2026 testi: 2018'den beri al-tut yillik +%18 / en derin -%81, bu kural yillik +%37 / -%40; son 4 yilda getiri ayni, dusus yarisi)
async function btcKural(A){ if(A.btc && Date.now() - A.btc.t < 3*3600000) return; try{ const K = await jget(`${BN}/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=130`), c = K.slice(0, -1).map(k => +k[4]), n = c.length, ma = q => c.slice(n - q).reduce((t, v) => t + v, 0)/q;
    const ma100 = ma(100), ust = c[n - 1] > ma100; let gun = 0; for(let i = n - 1; i >= 100; i--){ const m = c.slice(i - 99, i + 1).reduce((t, v) => t + v, 0)/100; if((c[i] > m) === ust) gun++; else break; }
    A.btc = { t:Date.now(), f:c[n - 1], ma100:+ma100.toFixed(0), ma50:+ma(50).toFixed(0), ust, gun, fark:+((c[n - 1]/ma100 - 1)*100).toFixed(1) }; }catch(e){ console.log("btc kurali:", e.message); } }
let BULUT = null;
// v6.41 BUYUK GUN ALARMI: "+%7, -%7'den once gelir mi" olasiligini tahmin eden gradient boosting (1 Ara 2026 testi, 514 coin, 3 kat yuruyen pencere:
// en ust %1 = %71 isabet, islem basi +%3,6 net ama sadece 7 gunde; ust %2-5 sifir civari). Haftalik egitim ayri is akisinda (BG_EGIT=1), model piyasa_analiz/bgModel.
// Her 15 dk: Binance TR'de gunluk hacmi >= 1 mn $ olan tum coinler puanlanir; esik = egitim tahminlerinin en ust %1'i. Mevcut radara dokunmaz, ek altin kart uretir.
const BG_AD = ["m1", "m4", "m24", "m72", "m168", "hacim2s", "hacim24s", "oyn24", "oyn168", "tepedenDusus7g", "diptenYuk7g", "konum200", "aliciPay6s", "log24sHacim", "btc4s", "btc24s", "btcOrt50g", "saat", "gun", "radarErken", "btcGoreli24", "aralik24", "islemSayisi2s"];
function bgKl(r){ const K = { t:[], o:[], h:[], l:[], c:[], v:[], n:[], tb:[] }; for(const m of r){ K.t.push(+m[0]); K.o.push(+m[1]); K.h.push(+m[2]); K.l.push(+m[3]); K.c.push(+m[4]); K.v.push(+m[7]); K.n.push(+m[8]); K.tb.push(+m[10]); } return K; }
function bgOz(K, i, BT, bi){ if(i < 199 || bi < 1200) return null; const c = K.c, H1 = 36e5; if(K.t[i] - K.t[i - 168] !== 168*H1) return null;
  const sd = (a, z) => { let m = 0; for(let k = a; k < z; k++) m += Math.log(c[k]/c[k - 1]); m /= (z - a); let v = 0; for(let k = a; k < z; k++) v += (Math.log(c[k]/c[k - 1]) - m)**2; return Math.sqrt(v/(z - a)); };
  let qv = 0, n24 = 0, tb = 0, q6 = 0, v168 = 0, hh = 0, ll = Infinity, h2 = 0, l2 = Infinity, h24 = 0, l24 = Infinity;
  for(let k = i - 23; k <= i; k++){ qv += K.v[k]; n24 += K.n[k]; h24 = Math.max(h24, K.h[k]); l24 = Math.min(l24, K.l[k]); } for(let k = i - 5; k <= i; k++){ tb += K.tb[k]; q6 += K.v[k]; }
  for(let k = i - 167; k <= i; k++){ v168 += K.v[k]; hh = Math.max(hh, K.h[k]); ll = Math.min(ll, K.l[k]); } for(let k = i - 199; k <= i; k++){ h2 = Math.max(h2, K.h[k]); l2 = Math.min(l2, K.l[k]); }
  if(qv < 1e6) return null; const tab = (K.v.slice(i - 25, i - 1).reduce((a, x) => a + x, 0)/24)*2, hk = tab > 0 ? (K.v[i] + K.v[i - 1])/tab : 0; let bm = 0; for(let k = bi - 1199; k <= bi; k++) bm += BT.c[k]; bm /= 1200;
  const m4 = c[i]/c[i - 4] - 1, m24 = c[i]/c[i - 24] - 1, b24 = BT.c[bi]/BT.c[bi - 24] - 1, d = new Date(K.t[i] + 3*H1);
  const x = [c[i]/c[i - 1] - 1, m4, m24, c[i]/c[i - 72] - 1, c[i]/c[i - 168] - 1, hk, (qv/24)/(v168/168), sd(i - 23, i + 1), sd(i - 167, i + 1), c[i]/hh - 1, c[i]/ll - 1, (c[i] - l2)/Math.max(1e-12, h2 - l2), q6 > 0 ? tb/q6 : .5, Math.log10(qv), BT.c[bi]/BT.c[bi - 4] - 1, b24, BT.c[bi]/bm - 1, d.getUTCHours(), d.getUTCDay(), (hk >= 4 && m4 >= .06 && m4 <= .4 && c[i]/l24 - 1 <= .6) ? 1 : 0, m24 - b24, h24/l24 - 1, n24 > 0 ? (K.n[i] + K.n[i - 1])/(n24/12) : 1];
  return x.every(Number.isFinite) ? x : null; }

// v6.43 yol: +%20 -%7'den once mi geldi, D cikisinin kalan yarisi +%20 aninda acik miydi, D net
function bgYol(K, i){ const H1 = 36e5, n = K.t.length; if(i + 241 >= n) return null; const p0 = K.o[i + 1], T = p0*1.07, ST = p0*.93;
  const iki4 = k => { const sb = Math.floor((K.t[k] + H1)/(4*H1))*4*H1; let lo = Infinity; for(let q = k; q >= Math.max(0, k - 12); q--){ if(K.t[q] >= sb) continue; if(K.t[q] < sb - 8*H1) break; lo = Math.min(lo, K.l[q]); } return lo; };
  let k20 = null, ks = null, hk = null; for(let k = i + 1; k <= i + 96; k++){ if(ks == null && K.l[k] <= ST) ks = k; if(k20 == null && K.h[k] >= p0*1.2) k20 = k; if(hk == null && ks == null && K.h[k] >= T) hk = k; }
  let D, dAcik = 0; if(hk == null){ D = (ks != null ? -7 : (K.c[i + 96]/p0 - 1)*100) - .75; }
  else { let iz = Math.max(ST, iki4(hk)), r = null, kz = null; if(K.l[hk] <= iz && iz > ST){ r = (iz/p0 - 1)*100; kz = hk; } for(let k = hk + 1; r == null && k <= i + 240; k++){ if(K.l[k] <= iz){ r = (Math.min(iz, K.o[k])/p0 - 1)*100; kz = k; } else iz = Math.max(iz, iki4(k)); } if(r == null){ r = (K.c[i + 240]/p0 - 1)*100; kz = i + 240; }
    D = .5*7 + .5*r - .75; if(k20 != null && (k20 === hk || kz >= k20)) dAcik = 1; }
  return { j:k20 != null ? 1 : 0, jOnce:k20 != null && (ks == null || k20 < ks) ? 1 : 0, dAcik, D }; }
async function bgSayfa(sem, bas, son){ const R = []; let s = bas; while(s < son){ const r = await jget(`${BN}/api/v3/klines?symbol=${sem}&interval=1h&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r) if(+m[6] < Date.now()) R.push(m); s = +r[r.length - 1][0] + 36e5; if(r.length < 1000) break; await bekle(40); } return R; }
async function bgEgit(){ const t0 = Date.now(), H1 = 36e5, SON = Math.floor(Date.now()/H1)*H1, GUN = 150, BAS = SON - GUN*864e5;
  const TR = await binanceTrSet(); if(!TR) throw new Error("TR listesi yok"); const T = await jget(`${BN}/api/v3/ticker/24hr`);
  const SY = T.filter(x => /USDT$/.test(x.symbol) && TR.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 5e5 && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)USDT$/.test(x.symbol)).map(x => x.symbol);
  const BT = bgKl(await bgSayfa("BTCUSDT", BAS - 55*864e5, SON)), bix = new Map(BT.t.map((t, i) => [t, i])), S = [], q = [...SY];
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const sem = q.shift(); let K; try{ K = bgKl(await bgSayfa(sem, BAS, SON)); }catch(e){ continue; } const n = K.t.length;
      for(let i = 199; i + 241 < n; i += 3){ const bi = bix.get(K.t[i]); if(bi == null) continue; const x = bgOz(K, i, BT, bi); if(!x) continue; const p0 = K.o[i + 1]; let y = 0, net = null;
        for(let k = i + 1; k <= i + 96; k++){ if(K.l[k] <= p0*.93){ net = -7.75; break; } if(K.h[k] >= p0*1.07){ net = 6.25; y = 1; break; } } if(net == null) net = (K.c[i + 96]/p0 - 1)*100 - .75;
        const Y = bgYol(K, i); if(!Y) continue; S.push({ t:K.t[i], b:sem, x, y, n:net, ...Y }); } } }));
  S.sort((a, b) => a.t - b.t || (a.b < b.b ? -1 : a.b > b.b ? 1 : 0)); let tohumE = 42; Math.random = () => (tohumE = (tohumE*1103515245 + 12345) % 2147483648)/2147483648;   // v6.45: ayni veri -> ayni model
  const kes = SON - 30*864e5, Tr = S.filter(s => s.t < kes - 4*864e5), Te = S.filter(s => s.t >= kes); if(Tr.length < 20000) throw new Error("az ornek " + Tr.length);
  const sub = Tr.length > 160000 ? Tr.filter(() => Math.random() < 160000/Tr.length) : Tr, M = gbEgit(sub.map(s => s.x), sub.map(s => s.y), { T:150, d:3, lr:.06, minY:300 });
  const pt = sub.map(s => gbTahmin(M, s.x)).sort((a, b) => a - b), es = k => pt[Math.floor(pt.length*k)], p99 = es(.99), p98 = es(.98), o = A => A.length ? A.reduce((t, v) => t + v, 0)/A.length : null;
  const MJ = gbEgit(sub.map(s => s.x), sub.map(s => s.j), { T:150, d:3, lr:.06, minY:300 }), ptj = sub.map(s => gbTahmin(MJ, s.x)).sort((a, b) => a - b), pj99 = ptj[Math.floor(ptj.length*.99)];
  for(const s of Te) s.pj = gbTahmin(MJ, s.x); const pjq = k => ptj[Math.floor(ptj.length*k)], E = { p80:pjq(.8), p95:pjq(.95), p99:pj99 };
  const son = {}, TJ = Te.filter(s => s.pj >= pj99).sort((a, b) => a.t - b.t).filter(s => { if(son[s.b] && s.t - son[s.b] < 96*H1) return false; son[s.b] = s.t; return true; }), yz2 = A => A.length ? +(o(A)*100).toFixed(1) : null;
  const kova = (lo, hi) => { const A = Te.filter(s => s.pj >= lo && s.pj < hi), Ae = sub.filter(s => s.pjE >= lo && s.pjE < hi); return { n:A.length, oran:yz2(A.map(s => s.j)), egitim:yz2(Ae.map(s => s.j)) }; };
  for(const s of sub) s.pjE = gbTahmin(MJ, s.x);
  const sicrama = { agac:MJ.agac, F0:MJ.F0, p99:+pj99.toFixed(4), p95:+E.p95.toFixed(4), p80:+E.p80.toFixed(4), egitimTaban:+(o(Tr.map(s => s.j))*100).toFixed(1),
    kova:{ ust1:kova(E.p99, 9), ust5:kova(E.p95, E.p99), ust20:kova(E.p80, E.p95), kalan:kova(-9, E.p80) },
    dogrulama:{ taban:+(o(Te.map(s => s.j))*100).toFixed(1), ust1:{ n:TJ.length, coin:new Set(TJ.map(s => s.b)).size, gun:new Set(TJ.map(s => new Date(s.t + 3*H1).toISOString().slice(0, 10))).size, j:TJ.filter(s => s.j).length, jOnce:TJ.filter(s => s.jOnce).length, dAcik:TJ.filter(s => s.dAcik).length, oran:yz2(TJ.map(s => s.j)), netD:TJ.length ? +o(TJ.map(s => s.D)).toFixed(2) : null, netA:TJ.length ? +o(TJ.map(s => s.n)).toFixed(2) : null } } };
  for(const s of Te) s.p = gbTahmin(M, s.x); const dg = k => { const A = Te.filter(s => s.p >= k); return { n:A.length, gun:new Set(A.map(s => new Date(s.t + 3*H1).toISOString().slice(0, 10))).size, isabet:A.length ? +(o(A.map(s => s.y))*100).toFixed(1) : null, net:A.length ? +o(A.map(s => s.n)).toFixed(2) : null }; };
  const kayit = { v:1, t:Date.now(), AD:BG_AD, agac:M.agac, F0:M.F0, p99:+p99.toFixed(4), p98:+p98.toFixed(4), egitim:{ n:Tr.length, bas:new Date(Tr[0].t).toISOString().slice(0, 10), son:new Date(Tr[Tr.length - 1].t).toISOString().slice(0, 10), taban:+(o(Tr.map(s => s.y))*100).toFixed(1) },
    dogrulama:{ n:Te.length, taban:+(o(Te.map(s => s.y))*100).toFixed(1), tabanNet:+o(Te.map(s => s.n)).toFixed(2), ust1:dg(p99), ust2:dg(p98) }, onem:M.onemG.map((v, f) => [BG_AD[f], Math.round(v)]).sort((a, b) => b[1] - a[1]).slice(0, 8), sicrama };
  await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"BUYUK_GUN", kaynak:"bgModel", veri:kayit }]);
  console.log(`buyuk gun modeli egitildi: ${SY.length} coin, ${S.length} ornek, ${((Date.now() - t0)/1000).toFixed(0)} sn · esik ust %1 ${kayit.p99} · son 30 gun dogrulama: taban %${kayit.dogrulama.taban} (net ${kayit.dogrulama.tabanNet}), ust %1 ${JSON.stringify(kayit.dogrulama.ust1)}, ust %2 ${JSON.stringify(kayit.dogrulama.ust2)} · onem ${kayit.onem.map(z => z.join(" ")).join(", ")} · SICRAMA (+%20/96 sa): esik ${sicrama.p99}, egitim taban %${sicrama.egitimTaban}, son 30 gun taban %${sicrama.dogrulama.taban}, ust %1 ${JSON.stringify(sicrama.dogrulama.ust1)}`); }

// v6.56 TREND KIRILIMI (sanal ileri test). Kural (donduruldu, 2 Ara 2026): gunluk mum kapanisi son 365 gunun en yuksek fiyatinin USTUNDE, o gunun hacmi
// son 20 gun ortalamasinin >= 1,5 kati, BTC gunluk kapanisi 50 gunluk ortalamasinin ustunde, gunluk hacim >= 1 mn $. Tut: 7 gun, stop yok (gecmis test boyleydi).
// Gecmis test (1 Ara, genis evren): 7 gun sonra ortalama +%2,35 [-1,60, +6,12], iki yarida +2,71 / +1,97 (umut verici, anlamli degil).
// Her sinyale ayni gun, hacmi benzer (1/3x-3x), sinyal vermeyen rastgele bir TR coini kontrol olarak eklenir. Net = 7 gun sonraki kapanis / sinyal kapanisi - 1 - %0,75.
async function kirilimTara(){ const B = BULUT; if(!B) return; const simdi = Date.now(), bugun = new Date(simdi).toISOString().slice(0, 10), K = B.kirilim = B.kirilim || { L:[], acik:[], kapali:[] };
  // 7 gunu dolan acik takipleri kapat (her turda hafif kontrol)
  for(const a of K.acik.filter(x => simdi >= x.bit)){ try{ const kap = async s => { const r = await jget(`${BN}/api/v3/klines?symbol=${s}&interval=1d&startTime=${a.bit - 864e5}&limit=2`); return +r?.[0]?.[4]; }; const f1 = await kap(a.s), k1 = a.ks ? await kap(a.ks) : null;
      if(f1 > 0){ K.kapali.unshift({ ...a, f1, net:+((f1/a.f0 - 1)*100 - .75).toFixed(2), kNet:k1 > 0 && a.kf0 ? +((k1/a.kf0 - 1)*100 - .75).toFixed(2) : null }); a.bitti = true; } }catch(e){} }
  K.acik = K.acik.filter(x => !x.bitti); K.kapali = K.kapali.slice(0, 400);
  if(K.gun === bugun || new Date(simdi).getUTCHours() < 1) return;   // gunde bir kez, gunluk mum kapandiktan sonra (UTC 01+ = TR 04+)
  const TR = await binanceTrSet().catch(() => null); if(!TR) return; const T = await jget(`${BN}/api/v3/ticker/24hr`), Q = {};
  for(const x of T){ const m = String(x.symbol).match(/^(.+?)USDT$/); if(m && TR.has(m[1]) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)$/.test(m[1])) Q[m[1]] = +x.quoteVolume || 0; }
  const BK = await jget(`${BN}/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=52`), bc = BK.slice(0, -1).map(k => +k[4]), btcUst = bc[bc.length - 1] > bc.slice(-50).reduce((t, v) => t + v, 0)/50;
  const L = [], gunV = {}; await havuz(Object.keys(Q).filter(b => Q[b] >= 1e6), 6, async b => { try{ const r = (await jget(`${BN}/api/v3/klines?symbol=${b}USDT&interval=1d&limit=400`)).filter(k => +k[6] < simdi), n = r.length; if(n < 370) return; const i = n - 1, c = +r[i][4];
      let hh = 0; for(let k = i - 365; k < i; k++) hh = Math.max(hh, +r[k][2]); const v20 = r.slice(i - 20, i).reduce((t, k) => t + +k[7], 0)/20, vk = +r[i][7]/Math.max(1, v20); gunV[b] = { qv:+r[i][7], f:c };
      if(c > hh && vk >= 1.5 && +r[i][7] >= 1e6) L.push({ b, s:b + "USDT", f:c, ust:+((c/hh - 1)*100).toFixed(1), vk:+vk.toFixed(1), t:+r[i][6] + 1 }); }catch(e){} });
  K.gun = bugun; K.btcUst = btcUst; K.L = btcUst ? L : []; K.ham = L.length; K.t = simdi;
  if(btcUst) for(const x of L){ if(K.acik.some(a => a.b === x.b)) continue; const aday = Object.keys(gunV).filter(b => b !== x.b && !L.some(z => z.b === b) && gunV[b].qv >= gunV[x.b].qv/3 && gunV[b].qv <= gunV[x.b].qv*3), kb = aday.length ? aday[Math.floor(Math.random()*aday.length)] : null;
    K.acik.push({ b:x.b, s:x.s, f0:x.f, t:x.t, bit:x.t + 7*864e5, ks:kb ? kb + "USDT" : null, kb, kf0:kb ? gunV[kb].f : null }); }
  if(K.L.length) await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"RADAR", kaynak:"btrRadar", veri:{ t:simdi, bulut:1, L:K.L.map(x => ({ b:x.b, s:x.s, f:x.f, tur:"kirilim", neden:[`📈 Trend kırılımı: 1 yıllık zirvenin %${x.ust} üstünde kapandı, hacim ${x.vk}x`], t:simdi })) } }]);
  console.log(`trend kirilimi: BTC 50g ${btcUst ? "ustunde" : "ALTINDA (sinyal yok)"} · ham ${L.length} · ${K.L.map(x => `${x.b} +${x.ust}% ${x.vk}x`).join(", ") || "-"} · acik ${K.acik.length} · kapanan ${K.kapali.length}`); }
async function buyukGun(){ const B = BULUT; if(!B) return; const simdi = Date.now();
  if(!B.bgM || simdi - (B.bgMT || 0) > 6*3600000){ try{ const r = await sb(`piyasa_analiz?kaynak=eq.bgModel&order=created_at.desc&limit=1&select=veri`); if(r?.[0]?.veri?.agac){ B.bgM = r[0].veri; B.bgMT = simdi; } }catch(e){ console.log("buyuk gun model:", e.message); } }
  const M = B.bgM; if(!M) return console.log("buyuk gun: model yok (haftalik egitim bekleniyor)");
  const TR = await binanceTrSet().catch(() => null); if(!TR) return; const T = await jget(`${BN}/api/v3/ticker/24hr`);
  const SY = T.filter(x => /USDT$/.test(x.symbol) && TR.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 1e6 && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)USDT$/.test(x.symbol)).map(x => x.symbol);
  const btR = [...await jget(`${BN}/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=1000&endTime=${simdi - 1000*36e5}`), ...await jget(`${BN}/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=1000`)].filter(m => +m[6] < simdi);
  const BT = bgKl([...new Map(btR.map(m => [+m[0], m])).values()].sort((a, b) => a[0] - b[0])), bix = new Map(BT.t.map((t, i) => [t, i])), P = [];
  await havuz(SY, 8, async sem => { try{ const K = bgKl((await jget(`${BN}/api/v3/klines?symbol=${sem}&interval=1h&limit=202`)).filter(m => +m[6] < simdi)), i = K.t.length - 1, bi = bix.get(K.t[i]); if(bi == null) return; const x = bgOz(K, i, BT, bi); if(!x) return;
      P.push({ b:sem.slice(0, -4), s:sem, f:K.c[i], p:+gbTahmin(M, x).toFixed(3), pj:M.sicrama ? +gbTahmin(M.sicrama, x).toFixed(3) : null, m4:+(x[1]*100).toFixed(1), m24:+(x[2]*100).toFixed(1), oyn:+(x[7]*100).toFixed(2), btc24:+(x[15]*100).toFixed(1), barT:K.t[i] }); }catch(e){} });
  P.sort((a, b) => b.p - a.p); B.bgGor = B.bgGor || {}; for(const k of Object.keys(B.bgGor)) if(simdi - B.bgGor[k] > 24*3600000) delete B.bgGor[k];
  const altin = P.filter(x => x.p >= M.p99), yeni = altin.filter(x => !B.bgGor[x.b]).slice(0, 6);
  const SJ = M.sicrama ? P.filter(x => x.pj >= M.sicrama.p99).sort((a, b) => b.pj - a.pj) : [], yeniJ = SJ.filter(x => !B.bgGor["J:" + x.b]).slice(0, 6);
  B.buyuk = { t:simdi, esik:M.p99, esik2:M.p98, taranan:P.length, pj:Object.fromEntries(P.filter(x => x.pj != null).map(x => [x.b, x.pj])), sicrama:M.sicrama ? { esik:M.sicrama.p99, p95:M.sicrama.p95, p80:M.sicrama.p80, kova:M.sicrama.kova, taban:M.sicrama.egitimTaban, dogrulama:M.sicrama.dogrulama, L:[...(B.buyuk?.sicrama?.L || []).filter(x => simdi - x.t < 6*3600000 && !SJ.some(a => a.b === x.b)), ...SJ.map(x => ({ ...x, t:B.buyuk?.sicrama?.L?.find(z => z.b === x.b)?.t || simdi }))].slice(-12) } : null, enIyi:P.slice(0, 8), L:[...(B.buyuk?.L || []).filter(x => simdi - x.t < 6*3600000 && !altin.some(a => a.b === x.b)), ...altin.map(x => ({ ...x, t:B.buyuk?.L?.find(z => z.b === x.b)?.t || simdi }))].slice(-12), model:{ t:M.t, dogrulama:M.dogrulama } };
  if(yeni.length){ yeni.forEach(x => B.bgGor[x.b] = simdi); await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"RADAR", kaynak:"btrRadar", veri:{ t:simdi, bulut:1, L:yeni.map(x => ({ mv:M.t, b:x.b, s:x.s, f:x.f, tur:"buyuk", skor:Math.round(x.p*100), p:x.p, m4:x.m4, neden:[`🏆 Büyük gün alarmı: +%7'nin −%7'den önce gelme olasılığı %${Math.round(x.p*100)} (eşik %${Math.round(M.p99*100)})`], t:simdi })) } }]); }
  if(yeniJ.length){ yeniJ.forEach(x => B.bgGor["J:" + x.b] = simdi); await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"RADAR", kaynak:"btrRadar", veri:{ t:simdi, bulut:1, L:yeniJ.map(x => ({ mv:M.t, b:x.b, s:x.s, f:x.f, tur:"sicrama", skor:Math.round(x.pj*100), p:x.pj, m4:x.m4, neden:[`🚀 Sıçrama adayı: model puanı en üst %1'lik grupta (bu grubun geçmişte %${M.sicrama.dogrulama?.ust1?.oran ?? "?"}'i 96 saatte +%20 gördü, normal %${M.sicrama.dogrulama?.taban ?? M.sicrama.egitimTaban})`], t:simdi })) } }]); }
  if(M.sicrama) console.log(`sicrama: en yuksek ${[...P].sort((a, b) => b.pj - a.pj).slice(0, 5).map(x => `${x.b} ${Math.round(x.pj*100)}%`).join(", ")} · esik %${Math.round(M.sicrama.p99*100)} · ${SJ.length} aday`);
  console.log(`buyuk gun: ${P.length} coin puanlandi · en yuksek ${P.slice(0, 5).map(x => `${x.b} ${Math.round(x.p*100)}%`).join(", ")} · esik %${Math.round(M.p99*100)} · ${altin.length} altin${yeni.length ? " (yeni: " + yeni.map(x => x.b).join(", ") + ")" : ""}`); }

/* v6.57 VURGUN MODU (Burak'in 3 gunluk kisisel denemesi, 2-5 Ara 2026). Her tur: sicrama/altin/erken kartlari + CoinGecko trend ilk 15 -> 4s mumlarla suz.
   2 Ara testi (803 vaka): 3 gunde +%50 ustu ucmus coine girmek 7 gunde medyan -%19 -> UCMUS = binme. ERKEN = 24s < +%20, 3g < +%30, RSI(4s) < 85, 24s > -%10 -> telefona alarm (gece de).
   Alarm karnesi: alarm fiyatindan +%10 hedef / -%8 stop (ayni mumda once stop), en gec 72 saat. */
const VURGUN_BIT = Date.UTC(2026, 11, 5, 12, 40);
async function vurgunTara(){ const B = BULUT; if(!B) return; const simdi = Date.now(), V = B.vurgun = B.vurgun || { bas:simdi, gor:{}, alarm:[] }; V.bit = VURGUN_BIT; if(simdi > V.bit + 4*86400000) return;
  if(!V.duz675) V.alarm.forEach(a => { delete a.son; delete a.mx; delete a.mn; });   // bir kerelik: eski (1 saatlik) hesaplari sifirla
  // v6.75: 5 dk mumlar ve SADECE alarmdan sonra acilan mumlar (eskiden 1 saatlik mumun alarm oncesi tepesi de sayiliyordu: SAHARA "+%22,7" hatasi)
  for(const a of V.alarm.filter(a => !a.son)){ try{ const bas = Math.ceil(a.t/3e5)*3e5, r = (await jget(`${BN}/api/v3/klines?symbol=${a.s}&interval=5m&startTime=${bas}&limit=1000`)).filter(m => +m[0] >= bas); let mx = 0, mn = 0, son = null;
      for(const m of r){ const h = +m[2]/a.f - 1, l = +m[3]/a.f - 1, bitti = +m[6] < simdi; if(!son && bitti && +m[0] <= a.t + 72*36e5){ if(l <= -.08) son = { net:-8, neden:"stop", ct:+m[6] }; else if(h >= .1) son = { net:10, neden:"hedef", ct:+m[6] }; } mx = Math.max(mx, h); mn = Math.min(mn, l); }
      a.mx = +(mx*100).toFixed(1); a.mn = +(mn*100).toFixed(1); a.simdi = r.length ? +((+r[r.length - 1][4]/a.f - 1)*100).toFixed(1) : a.simdi ?? null;
      if(son) a.son = son; else if(simdi - a.t > 72*36e5) a.son = { net:a.simdi, neden:"süre", ct:simdi };
      // v6.73 alarm sonrasi takip (ilk 6 saat): -%5 bozuldu / +%7 tuttu bildirimi, her biri bir kez
      if(simdi - a.t < 6*36e5 && a.simdi != null){ if(!a.uyB && a.simdi <= -5){ a.uyB = simdi; (V.takip = V.takip || []).push({ b:a.b, tur:"bozuldu", v:a.simdi, cift:!!a.cift, t:simdi }); } if(!a.uyT && a.mx >= 7){ a.uyT = simdi; (V.takip = V.takip || []).push({ b:a.b, tur:"tuttu", v:a.mx, cift:!!a.cift, t:simdi }); } } }catch(e){} }
  V.takip = (V.takip || []).filter(k => simdi - k.t < 3*36e5);
  if(!V.duz675){ V.duz675 = simdi; }   // v6.75 duzeltme isareti (eski alarmlar bir sonraki dongude 5 dk mumla yeniden hesaplandi)
  V.yeni = []; if(simdi > V.bit) return;
  for(const k of Object.keys(V.gor)) if(simdi - V.gor[k] > 12*36e5) delete V.gor[k];
  const MY = new Set(B.midasYok || []), K = new Map(), ekle = (b, kay, model) => { if(!b || MY.has(b)) return; const o = K.get(b) || { b, kay:[], model:false }; if(!o.kay.includes(kay)) o.kay.push(kay); o.model = o.model || model; K.set(b, o); };
  (B.buyuk?.sicrama?.L || []).forEach(x => ekle(x.b, "sıçrama", 1)); const s95 = B.buyuk?.sicrama?.p95; if(s95) Object.entries(B.buyuk?.pj || {}).filter(([, p]) => p >= s95).forEach(([b]) => ekle(b, "sıçrama ilk %5", 1));
  (B.buyuk?.L || []).forEach(x => ekle(x.b, "altın", 1)); (B.S || []).filter(x => x.tur === "erken" || x.tur === "ilk").forEach(x => ekle(x.b, x.tur === "erken" ? "erken kart" : "çok erken kart", 1));
  (TREND || []).slice(0, 15).forEach((b, i) => ekle(b, `Gecko #${i + 1}`, 0));
  const L = []; await havuz([...K.values()], 6, async o => { try{ const s = o.b + "USDT", r = await jget(`${BN}/api/v3/klines?symbol=${s}&interval=4h&limit=40`); if(!Array.isArray(r) || r.length < 20) return;
      const c = r.map(m => +m[4]), n = c.length, f = c[n - 1], q = r.slice(-6).reduce((t, m) => t + +m[7], 0); if(q < 3e5) return;
      const r24 = f/c[n - 7] - 1, r3 = f/c[n - 19] - 1, rs = rsi(c, 14)[n - 1], kirmizi = f < +r[n - 1][1];
      let r15 = null, r1 = null; try{ const m = await jget(`${BN}/api/v3/klines?symbol=${s}&interval=5m&limit=13`); if(Array.isArray(m) && m.length === 13){ const z = +m[12][4]; r15 = z/+m[9][1] - 1; r1 = z/+m[0][1] - 1; } }catch(e){}
      const dusuyor = r15 != null && r15 < -.01 && r1 != null && r1 < 0;   // v6.74: alarm engellenmez; dusuyorsa bildirimde ve kartta not (karar kullanicinin)
      const sinif = r3 >= .5 || r24 >= .4 ? "ucmus" : r24 <= -.1 ? "dusuyor" : rs >= 85 || r3 >= .3 || r24 >= .2 ? "sicak" : "erken";
      const gr = o.kay.map(k => /^Gecko #(\d+)/.exec(k)).filter(Boolean).map(m => +m[1])[0], guclu = o.kay.some(k => k === "sıçrama" || k === "altın" || k === "erken kart") || (gr <= 10 && r24 > .02);
      const cift = o.kay.some(k => /^sıçrama/.test(k)) && o.kay.some(k => /erken kart|^altın/.test(k));   // v6.70 cifte sinyal: radar (hacim patlamasi) + sicrama modeli ayni anda
      L.push({ b:o.b, s, f, kay:o.kay, model:o.model, guclu, cift, dusuyor, r15:r15 == null ? null : +(r15*100).toFixed(1), r1:r1 == null ? null : +(r1*100).toFixed(1), r24:+(r24*100).toFixed(1), r3:+(r3*100).toFixed(1), rsi:Math.round(rs), kirmizi, sinif }); }catch(e){} });
  const SR = { erken:0, sicak:1, dusuyor:2, ucmus:3 }; L.sort((a, b) => SR[a.sinif] - SR[b.sinif] || b.guclu - a.guclu || b.model - a.model || a.r24 - b.r24); V.L = L.slice(0, 30); V.t = simdi;
  // v6.78 bildirime gercek seviye bilgisi: en buyuk alici duvari (-%15 icinde) ve 30 gunluk dip (TL). Tahmin degil, bilgi.
  const seviyeEkle = async X => { let kur = null; try{ kur = +(await jget(`${BN}/api/v3/ticker/price?symbol=USDTTRY`))?.price || null; }catch(e){} for(const x of X){ if(x.sev) continue; try{ const [D, G] = await Promise.all([jget(`${BN}/api/v3/depth?symbol=${x.s}&limit=500`), jget(`${BN}/api/v3/klines?symbol=${x.s}&interval=1d&limit=30`)]); const f = x.f, w = (D?.bids || []).map(([p, q]) => ({ p:+p, v:+p*+q })).filter(o => o.p >= f*.85).sort((a, b) => b.v - a.v)[0], l30 = Array.isArray(G) && G.length ? Math.min(...G.map(k => +k[3])) : null;
      x.sev = { kur, wP:w?.p ?? null, wV:w ? Math.round(w.v) : null, wU:w ? +((w.p/f - 1)*100).toFixed(1) : null, l30, l30U:l30 ? +((l30/f - 1)*100).toFixed(1) : null }; }catch(e){} } };
  const yeni = L.filter(x => x.sinif === "erken" && x.guclu && !V.gor[x.b]).slice(0, 3); if(yeni.length){ await seviyeEkle(yeni); yeni.forEach(x => { V.gor[x.b] = simdi; V.alarm.push({ b:x.b, s:x.s, t:simdi, f:x.f, kay:x.kay, r24:x.r24, r3:x.r3, rsi:x.rsi, cift:x.cift || undefined, dusuyor:x.dusuyor || undefined, r15:x.r15, r1:x.r1 }); }); V.alarm = V.alarm.slice(-80); V.yeni = yeni; V.yeniT = simdi; }
  // v6.70 cifte sinyal: daha once normal alarm olarak gelmis olsa bile ayri kayit + ayri bildirim (karnede ayri olculur)
  V.yeniC = []; const yC = L.filter(x => x.sinif === "erken" && x.cift && !V.gor["C:" + x.b]).slice(0, 2); if(yC.length){ await seviyeEkle(yC); yC.forEach(x => { V.gor["C:" + x.b] = simdi; if(!yeni.includes(x)) V.alarm.push({ b:x.b, s:x.s, t:simdi, f:x.f, kay:x.kay, r24:x.r24, r3:x.r3, rsi:x.rsi, cift:true, dusuyor:x.dusuyor || undefined, r15:x.r15, r1:x.r1 }); }); V.alarm = V.alarm.slice(-80); V.yeniC = yC; V.yeniCT = simdi; }
  console.log(`vurgun modu: ${L.length} aday · ${L.filter(x => x.sinif === "erken").length} erken (${L.filter(x => x.sinif === "erken" && x.guclu).length} güçlü, ${L.filter(x => x.sinif === "erken" && x.cift).length} çifte) / ${L.filter(x => x.sinif === "sicak").length} sıcak / ${L.filter(x => x.sinif === "ucmus").length} uçmuş${yeni.length ? " · ALARM: " + yeni.map(x => x.b).join(", ") : ""} · karne ${V.alarm.filter(a => a.son).length}/${V.alarm.length}`); }

// v6.8 ikinci aday listesi (PC'deki rdIvme ile ayni): 15 dk hacim ve islem sayisi, kendi 24 saatlik normaline gore
async function ivmeHarita(semboller){ const P = {}, M = {}; for(const w of ["15m", "1d"]) for(let i = 0; i < semboller.length; i += 100){ try{ const j = await jget(`${BN}/api/v3/ticker?windowSize=${w}&type=MINI&symbols=${encodeURIComponent(JSON.stringify(semboller.slice(i, i + 100)))}`); (Array.isArray(j) ? j : []).forEach(t => { const b = t.symbol.slice(0, -4); (P[b] = P[b] || {})[w] = t; }); }catch(e){} }
  for(const [b, o] of Object.entries(P)){ const k = o["15m"], g = o["1d"]; if(!k || !g) continue; const qN = (+g.quoteVolume || 0)/96, cN = (+g.count || 0)/96;
    M[b] = { iv:qN > 0 ? (+k.quoteVolume || 0)/qN : 0, ic:cN > 0 ? (+k.count || 0)/cN : 0, m15:+k.openPrice > 0 ? (+k.lastPrice/+k.openPrice - 1)*100 : 0, q15:+k.quoteVolume || 0, n15:+k.count || 0 }; }
  return M; }
async function bulutRadar(eskiDurum){ const B = BULUT = { gor:{}, satGor:{}, tepe:{}, ...(eskiDurum?.bulut || {}), t:Date.now() }, simdi = Date.now();
  for(const o of [B.gor, B.satGor]) for(const k of Object.keys(o)) if(simdi - o[k] > 3*86400000) delete o[k];
  let T; try{ T = await jget(`${BN}/api/v3/ticker/24hr`); }catch(e){ console.log("bulut radar: ticker", e.message); return; } if(!Array.isArray(T)) return;
  const BT = await binanceTrSet().catch(() => null), FY = {};
  for(const x of T){ const m = String(x.symbol).match(/^(.+?)USDT$/); if(m) FY[m[1]] = { b:m[1], s:x.symbol, f:+x.lastPrice, ch:+x.priceChangePercent, qv:+x.quoteVolume }; }
  // --- 1) takip SAT isigi
  try{ const r = await sb(`piyasa_analiz?kaynak=eq.rdTakipSenk&or=(user_id.eq.${UID},user_id.is.null)&order=created_at.desc&limit=1&select=veri`), V = r?.[0]?.veri, sat = [];
    const UT = +(T.find(x => x.symbol === "USDTTRY")?.lastPrice) || 0;   // v6.11: TL fiyat = coin/USDT x guncel USDT/TRY x (PC'nin olctugu TR primi); kur yoksa ya da eskiyse SAT uretilmez
    for(const o of V?.L || []){ if(o.durum === "SAT" || B.satGor[o.b + "|" + o.t]) continue; const y = FY[o.b]; if(!(y?.f > 0) || !(o.oran > 0)) continue;
      const prim = o.kur > 0 ? o.oran/o.kur : null, f = UT > 0 && prim ? y.f*UT*prim : (o.kurT && simdi - o.kurT < 2*3600000 ? y.f*o.oran : null); if(!(f > 0)) continue; const tepe = B.tepe[o.b + "|" + o.t] = Math.max(B.tepe[o.b + "|" + o.t] || 0, o.tepe || o.giris, f), kz = f/o.giris - 1, tepeK = tepe/o.giris - 1; let neden = null;
      if(o.plan?.stop > 0){ const P = o.plan, key = o.b + "|" + o.t; B.planUy = B.planUy || {}; const U = B.planUy[key] = B.planUy[key] || {}, kz = f/o.giris - 1;   // v7.31: kullanicinin kendi plani (stop/hedef), eski -%7/+%7/96s yok
        if(f <= P.stop && !U.s){ U.s = simdi; sat.push({ b:o.b, neden:`🔴 stopun altında (${(+P.stop).toPrecision(5)} ₺): 15 dk mum altında kapanırsa SAT`, kz:+(kz*100).toFixed(1), tl:o.tl, bulut:1, plan:1 }); } else if(f > P.stop*1.006 && U.s) delete U.s;
        if(f >= P.h1 && !U.h1){ U.h1 = simdi; sat.push({ b:o.b, neden:`🎯 1. hedef geldi (${(+P.h1).toPrecision(5)} ₺): yarısını sat`, kz:+(kz*100).toFixed(1), tl:o.tl, bulut:1, plan:1 }); }
        if(f >= P.h2 && !U.h2){ U.h2 = simdi; sat.push({ b:o.b, neden:`🎯🎯 2. hedef geldi (${(+P.h2).toPrecision(5)} ₺): kalanı sat`, kz:+(kz*100).toFixed(1), tl:o.tl, bulut:1, plan:1 }); }
        continue; }
      const bMod = !!o.yarim || (+o.tl || 0)/2*(1 - (+o.sl || .07)) >= 250, key = o.b + "|" + o.t; B.yarim = B.yarim || {};
      if(bMod && (tepeK >= .07 || B.yarim[key] || o.yarim)){   // v6.42 B cikisi: yarisi +%7'de, kalan yarisi son iki tamamlanmis 4 saatlik mumun dibi (yalniz yukari), en gec 10 gun
        const Y = B.yarim[key] || (B.yarim[key] = { t:simdi, iz:0, bildirildi:!!o.yarim }); if(o.yarim && +o.iz > 0) Y.iz = Math.max(Y.iz || 0, +o.iz);   // v6.48: elle yarisi satildiysa 'yarisini sat' bildirimi gitmez, stop uygulamadakinden asagi inmez
        try{ const K4 = await jget(`${BN}/api/v3/klines?symbol=${y.s}&interval=4h&limit=4`), tam = K4.filter(k => +k[6] < simdi).slice(-2); if(tam.length === 2){ const iz = Math.min(...tam.map(k => +k[3]))*(f/y.f); Y.iz = Math.max(Y.iz || 0, iz, o.giris*(1 - (+o.sl || .07))); } }catch(e){} if(!(Y.iz > 0)) Y.iz = o.giris*(1 - (+o.sl || .07));
        if(!Y.bildirildi){ Y.bildirildi = true; sat.push({ b:o.b, neden:`🟡 YARISINI SAT: +%7 geldi (tepe +%${(tepeK*100).toFixed(1)}) · kalan yarı iz süren stopla devam`, kz:+(kz*100).toFixed(1), tl:o.tl, bulut:1, yarim:1 }); }
        if(Y.iz > 0 && f <= Y.iz) neden = `kalan yarı: iz süren stop (${Y.iz.toPrecision(5)} ₺) kırıldı`; else if(simdi - o.t > 10*86400000) neden = "kalan yarı: 10 gün doldu"; }
      else if(!bMod && tepeK >= .07) neden = `kâr al (+%7 göründü, tepe +%${(tepeK*100).toFixed(1)})`; else if(kz <= -(+o.sl || .07) && !B.yarim[key]) neden = `zarar kes (−%${Math.round((+o.sl || .07)*100)})`; else if(!B.yarim[key] && simdi - o.t > 96*3600000) neden = "96 saat doldu";   // v6.40/6.42: uygulamadaki kuralla ayni
      if(neden){ B.satGor[o.b + "|" + o.t] = simdi; sat.push({ b:o.b, neden, kz:+(kz*100).toFixed(1), tl:o.tl, bulut:1 }); } }
    // v7.37 GECE IZLEME (5 Ara 2026, kullanici uyurken): sabit seviyeler; her seviye 6 saatte bir bildirim. Gate coinleri gate API'den.
    try{ B.izUy = B.izUy || {}; for(const k of Object.keys(B.izUy)) if(simdi - B.izUy[k] > 6*3600000) delete B.izUy[k];
      const IZ = [ { b:"EVAA", gate:1, alt:[[24, "24: geri alım bölgesi (59 adet kaldı @28,45, 59 adet 27,2den satıldı) · 1.600 TL ile ~67 adet geri al?"], [22, "22: daha derin geri alım bölgesi"]], ust:[[29.4, "29,5: kalan 59 adet satış emri dolmak üzere (~+62 TL)"]] } ];
      for(const z of IZ){ let f = null;
        if(z.gate){ try{ const j = await jget(`https://api.gateio.ws/api/v4/spot/tickers?currency_pair=${z.b}_USDT`); f = +j?.[0]?.last*UT; }catch(e){} } else if(FY[z.b]?.f > 0) f = FY[z.b].f*UT;
        if(!(f > 0)) continue;
        for(const [sv, m] of z.alt || []) if(f <= sv && !B.izUy[z.b + "<" + sv]){ B.izUy[z.b + "<" + sv] = simdi; sat.push({ b:z.b, neden:`📉 ${f.toPrecision(5)} ₺ · ${m}`, kz:0, tl:0, bulut:1, plan:1 }); }
        for(const [sv, m] of z.ust || []) if(f >= sv && !B.izUy[z.b + ">" + sv]){ B.izUy[z.b + ">" + sv] = simdi; sat.push({ b:z.b, neden:`📈 ${f.toPrecision(5)} ₺ · ${m}`, kz:0, tl:0, bulut:1, plan:1 }); } }
      console.log("gece izleme:", IZ.map(z => z.b).join(","), "uyari:", sat.filter(x => x.plan).length); }catch(e){ console.log("gece izleme hata", e.message); }
    if(sat.length){ await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"RADAR_SAT", kaynak:"rdSat", veri:{ t:simdi, L:sat, bulut:1 } }]); console.log(`bulut takip SAT: ${sat.map(x => x.b + " " + x.kz + "%").join(", ")}`); }
    B.midasYok = V?.midasYok || []; console.log(`bulut takip: ${(V?.L || []).length} coin izlendi (son senkron ${V?.t ? Math.round((simdi - V.t)/60000) + " dk once" : "yok"}, ${(r || []).length} satir)${B.midasYok.length ? ` · Midas'ta yok: ${B.midasYok.join(", ")}` : ""}`); }catch(e){ console.log("bulut takip:", e.message); }
  // --- 2) radar taramasi
  try{ const r = await sb(`piyasa_analiz?kaynak=eq.btrRadar&or=(user_id.eq.${UID},user_id.is.null)&created_at=gte.${new Date(simdi - 12*3600000).toISOString()}&select=veri`), uyg = new Set((r || []).flatMap(x => x.veri?.L || []).map(o => o.b));
    if(!BT){ console.log("bulut radar: Binance TR listesi yok, tarama atlandi"); B.trYok = simdi; return; } B.trKaynak = BTR_KAYNAK;
    const L = Object.values(FY).filter(x => BT.has(x.b) && x.qv >= 150000 && x.f > 0 && !/^(USDC|FDUSD|TUSD|BUSD|EUR|DAI|USDP|AEUR|TRY|BRL|PAXG|XAUT|USD1|USDE|EURI|BFUSD|XUSD|RLUSD|RWUSD|WBTC)$/.test(x.b)), aday = L.filter(x => x.ch > 1).sort((a, b) => b.ch - a.ch).slice(0, 60), S = [];
    aday.forEach(x => x.aday = "24s"); const IV = await ivmeHarita(L.map(x => x.s)); L.forEach(x => { const v = IV[x.b]; if(v){ x.iv15 = v.iv; x.ic15 = v.ic; x.m15 = v.m15; x.q15 = v.q15; x.n15 = v.n15; } x.top60 = aday.includes(x); x.ivmeGecti = x.iv15 >= 3 && x.ic15 >= 2 && x.m15 > .5 && x.q15 >= 20000 && x.n15 >= 40; });
    L.filter(x => !aday.includes(x) && x.ivmeGecti).sort((a, b) => b.iv15 - a.iv15).slice(0, 30).forEach(x => { x.aday = "ivme"; aday.push(x); }); (TREND || []).slice(0, 15).forEach(b => { const x = L.find(o => o.b === b); if(x && !aday.includes(x)){ x.aday = "trend"; aday.push(x); } });   // v6.36: CoinGecko trend listesi her turda mutlaka incelenir
    B.hg = B.hg || {}; aday.forEach(x => { const v = B.hg[x.b]; B.hg[x.b] = Array.isArray(v) ? [v[0], simdi] : [simdi, simdi]; }); for(const k of Object.keys(B.hg)){ const v = B.hg[k]; if(!Array.isArray(v) || simdi - v[1] > 6*3600000) delete B.hg[k]; }   // havuz: [ilk goruldu, son goruldu]
    // v6.8 kacan pompa olaylari icin: son 1 saatte en az +%20 yapan TR coinleri (1 saat pencereli ticker)
    try{ const P = {}; for(let i = 0; i < L.length; i += 100){ const j = await jget(`${BN}/api/v3/ticker?windowSize=1h&type=MINI&symbols=${encodeURIComponent(JSON.stringify(L.slice(i, i + 100).map(x => x.s)))}`); (Array.isArray(j) ? j : []).forEach(t => P[t.symbol.slice(0, -4)] = t); }
      B.pompa = Object.entries(P).filter(([, t]) => +t.openPrice > 0 && +t.highPrice/+t.openPrice >= 1.2).map(([b, t]) => ({ b, bas:+t.openTime, f0:+t.openPrice, tepe:+t.highPrice, y:+((+t.highPrice/+t.openPrice - 1)*100).toFixed(1) })); }catch(e){ console.log("pompa olay:", e.message); }
    for(let i = 0; i < aday.length; i += 8) await Promise.all(aday.slice(i, i + 8).map(async x => { try{ const K = await jget(`${BN}/api/v3/klines?symbol=${x.s}&interval=1h&limit=170`); if(!Array.isArray(K) || K.length < 30) return;
      const c = K.map(k => +k[4]), v = K.map(k => +k[7] || +k[5]*+k[4]), n = K.length, tamam = (Date.now() - +K[n - 1][0])/3600000;
      const son2 = v[n - 1]/Math.max(.25, Math.min(1, tamam)) + v[n - 2], tab = v.slice(n - 26, n - 2).reduce((a, b) => a + b, 0)/24*2, hk = tab > 0 ? son2/tab : 0;
      const m4 = c[n - 1]/c[n - 5] - 1, dipten = c[n - 1]/Math.min(...K.slice(n - 24).map(k => +k[3])) - 1; let tp = 0, dd7 = 0; for(const k of K.slice(Math.max(0, n - 168), n - 4)){ tp = Math.max(tp, +k[2]); dd7 = Math.min(dd7, +k[3]/tp - 1); }
      let a = 0, t = 0; for(let j = n - 6; j < n; j++){ a += +K[j][10] || 0; t += +K[j][7] || 0; } const alici = t > 0 ? Math.round(a/t*100) : null;
      let p = Math.min(hk, 10)*3.5; const N = []; if(hk >= 4) N.push(`hacim ${hk.toFixed(1)}x normal`); if(m4 >= .06 && m4 <= .4) p += 12; else if(m4 > .4) p -= 10;
      if(dd7 <= -.4){ p += 15; N.push(`7 günde %${Math.round(-dd7*100)} çöküş sonrası (kapitülasyon)`); } else if(dd7 <= -.25){ p += 8; N.push(`7 günde %${Math.round(-dd7*100)} düşüş sonrası`); }
      const tr = TREND.indexOf(x.b); if(tr >= 0){ p += 10; N.push(`CoinGecko trend #${tr + 1}`); } if(ivmeErken(x, true)){ p += 5; N.unshift(`son 15 dk'da hacim normalin ${x.iv15.toFixed(1)} katı (fiyat ${x.m15 > 0 ? "+" : ""}${x.m15.toFixed(1)}%)`); } if(x.qv < 20e6){ p += 5; N.push("küçük coin (az parayla hareket eder)"); } if(alici >= 58){ p += 6; N.unshift(`işlemlerin %${alici}'i agresif alıcı`); }
      const y = { b:x.b, s:x.s, f:c[n - 1], aday:x.aday, top60:!!x.top60, ivmeGecti:!!x.ivmeGecti, iv15:x.iv15 ?? null, ic15:x.ic15 ?? null, m15:x.m15 ?? null, q15:x.q15 ?? null, n15:x.n15 ?? null, hk:+hk.toFixed(1), m4:+(m4*100).toFixed(1), dd7:+(dd7*100).toFixed(0), skor:Math.max(0, Math.min(100, Math.round(p))), neden:[...N, "☁️ bulut tarama (PC kapalı; fonlama/açık pozisyon puanı yok)"], alici, t:Date.now() };
      if((hk >= 4 && m4 >= .06 || ivmeErken(x)) && m4 <= .4 && dipten <= .6) S.push({ ...y, tur:"erken" });
      else if(hk >= 2.5 && m4 >= .02 && m4 < .06 && (alici == null || alici >= 55) && dipten <= .3) S.push({ ...y, tur:"ilk" });
      else if(hk >= 3 && (m4 > .4 || dipten > .6)) S.push({ ...y, tur:"gec" }); }catch(e){} }));
    B.S = S; const yeni = S.filter(x => x.tur === "erken" && !uyg.has(x.b) && !(simdi - (B.gor[x.b] || 0) < 12*3600000)).sort((a, b) => b.skor - a.skor);
    console.log(`bulut radar: ${aday.length} aday tarandı · ${S.filter(x => x.tur === "erken").length} erken / ${S.filter(x => x.tur === "ilk").length} çok erken / ${S.filter(x => x.tur === "gec").length} uçmuş · ${yeni.length} yeni${yeni.length ? ": " + yeni.map(x => `${x.b}(${x.skor})`).join(", ") : ""}`);
    if(yeni.length){ const gid = yeni.slice(0, 6); gid.forEach(x => B.gor[x.b] = simdi); if(yeni.length > 6) console.log(`bulut radar: kota disi kalan ${yeni.slice(6).map(x => x.b).join(", ")} (sonraki turda)`); await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"RADAR", kaynak:"btrRadar", veri:{ t:simdi, L:gid, bulut:1 } }]); } }catch(e){ console.log("bulut radar:", e.message); } }
/* v7.42 FIRSAT AVI (5 Ara 2026): uygulamadaki 🚂 buyuk firsat / 💰 kucuk kar kurallarinin (v7.41) bulut surumu. Kurallar ve esikler bot/av-cekirdek.js'de (tools/av.cjs ile ayni kod).
   Akis: 24s ticker ile on eleme (TL paritesi + Midas + hacim >= 1M$ + TL tahtasi >= 2M TL/gun) -> hepsine 5 dk mum (istek basi agirlik 2) -> alicisi guclu en fazla 40 coine gunluk mum + emir defteri -> karar.
   Yeni sinyal: (1) telefona bildirim (bildirimTuru'nda "av" olayi; ayni coin 6 saatte bir, turda en fazla 4 coin), (2) ileriye donuk kayit: piyasa_analiz kaynak=avSinyal (giris/stop/hedef + butun kontrol degerleri).
   24 ve 48 saat sonra 5 dk mumlardan "hedef mi stop mu once geldi" bakilir: piyasa_analiz kaynak=avSonuc (ayni sembol kimligi). Ozet sayac: durum.bulut.av.karne. Dokum: tools/av-karne.cjs */
const AV = require("./av-cekirdek.js");
/* Binance istek agirligi (IP basi dakikada 6000): botun diger isleri de ayni butceyi kullanir. 5 Ara 09:15 turunda av taramasi butceyi asip sonraki ticker istegini 429'a dusurdu (tur coktu).
   Bu yuzden av kendi isteklerinde kullanilan agirligi (x-mbx-used-weight-1m) okur; 2500'u gecince dakika basina kadar bekler, 429/418 gorurse taramayi o tur BIRAKIR (yeniden denemez). */
const AVW = { w:0, t:0 };
const avDakika = neden => AVW.bek || (AVW.bek = (async () => { const kalan = 60000 - (Date.now() % 60000) + 1500; console.log(`firsat avi: agirlik ${AVW.w} (${neden}), ${Math.round(kalan/1000)} sn bekleniyor`); await bekle(kalan); AVW.w = 0; AVW.bek = null; })());   // es zamanli istekler ayni beklemeyi paylasir
async function avGet(yol){ if(AVW.w > 2500 && Date.now() - AVW.t < 60000) await avDakika("istek oncesi"); const r = await fetch(BN + yol), w = +r.headers.get("x-mbx-used-weight-1m"); if(w > 0){ AVW.w = w; AVW.t = Date.now(); }
  if(r.status === 429 || r.status === 418){ AVW.dur = true; throw new Error("Binance sinir " + r.status); } if(!r.ok) throw new Error(r.status + " " + yol.split("?")[0]); return r.json(); }
async function avTara(kore){ const B = BULUT; if(!B) return; const simdi = Date.now(), V = B.av = { gor:{}, acik:[], karne:{}, duvar:{}, ...(B.av || {}) }, ALTI = 6*3600000;
  for(const k of Object.keys(V.gor)) if(simdi - V.gor[k] > ALTI) delete V.gor[k];
  // --- 1) eski sinyallerin sonucu (24s / 48s): hedef mi stop mu once
  for(const e of V.acik){ for(const saat of [24, 48]){ if(e["s" + saat] || simdi - e.t < saat*3600000 + 10*60000) continue;
      try{ if(AVW.dur) break; const M = await avGet(`/api/v3/klines?symbol=${e.s}&interval=5m&startTime=${Math.ceil(e.t/300000)*300000}&limit=${saat*12}`), r = AV.sonuc(M, e, saat);
        if(!r){ if(simdi - e.t > 80*3600000) e["s" + saat] = "veri yok"; continue; }
        await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:e.id, kaynak:"avSonuc", veri:{ id:e.id, b:e.b, tur:e.tur, alt:e.alt || null, t:e.t, f:e.f, st:e.st, hd:e.hd, ...r } }]);
        e["s" + saat] = r.ilk; const Kn = V.karne[e.tur] = V.karne[e.tur] || {}; Kn["n" + saat] = (Kn["n" + saat] || 0) + 1; Kn[r.ilk + saat] = (Kn[r.ilk + saat] || 0) + 1; Kn["top" + saat] = +((Kn["top" + saat] || 0) + r.getiri).toFixed(4);
        console.log(`firsat avi sonuc: ${e.b} ${AV.EMOJI[e.tur]} ${saat}s -> ${r.ilk}${r.dk != null ? " (" + r.dk + " dk)" : ""} · en iyi ${(r.mfe*100).toFixed(1)}% · en kotu ${(r.mae*100).toFixed(1)}% · getiri ${(r.getiri*100).toFixed(1)}%`); }catch(er){ console.log("firsat avi sonuc:", e.b, er.message.slice(0, 120)); } } }
  V.acik = V.acik.filter(e => !e.s48 && simdi - e.t < 90*3600000).slice(-200);
  // --- 2) tarama
  const T = await avGet("/api/v3/ticker/24hr"); if(!Array.isArray(T)) return;
  const kur = +(T.find(x => x.symbol === "USDTTRY")?.lastPrice) || 0, btc24 = +(T.find(x => x.symbol === "BTCUSDT")?.priceChangePercent), S = AV.onEleme(T, { midasYok:B.midasYok });
  const A = (await havuz(S, 4, async t => { if(AVW.dur) return null; const m = AV.akis(await avGet(`/api/v3/klines?symbol=${t.s}&interval=5m&limit=12`), t); return m ? { ...t, m } : null; })).filter(Boolean);
  // defter pahali (agirlik 50; derin 250): sadece akis sartlari en az bir kurala yetenler (AV.akisAday: alici >= %55 VE hacim >= 1 kat VE elenmemis), en fazla 25 coin, derin defter en fazla 4
  const aday = A.filter(x => AV.akisAday(x.m)).sort((a, b) => b.m.al - a.m.al).slice(0, 25); let derin = 0, AD = {}; const KR = kore?.upbitSet || kore?.bithumbSet ? { upbit:kore.upbitSet || null, bithumb:kore.bithumbSet || null } : null;
  if(aday.length) try{ AD = AV.adimlar(await avGet(`/api/v3/exchangeInfo?symbols=${encodeURIComponent(JSON.stringify(aday.map(x => x.b + "TRY")))}`)); }catch(e){ console.log("firsat avi fiyat adimi:", e.message.slice(0, 100)); }   // v7.46: TL paritesinin fiyat adimi (agirlik 20); alinamazsa 💰 cikmaz
  const R = (await havuz(aday, 2, async x => { if(AVW.dur) return null; const G = await avGet(`/api/v3/klines?symbol=${x.s}&interval=1d&limit=31`), D = await avGet(`/api/v3/depth?symbol=${x.s}&limit=1000`), g = AV.gunluk(G, x.m.f);
    let pot = null; try{ pot = AV.potansiyel({ W:await avGet(`/api/v3/klines?symbol=${x.s}&interval=1w&limit=53`), G, f:x.m.f, qv:x.qv, dus30:g.dus30, kore:KR, b:x.b }); }catch(e){}   /* v7.48 potansiyel katmani (bilgi; haftalik mum agirlik 2) */
    let d = AV.defter(D, x.m.f, x.m.h24, x.qv);
    if(d && !AV.defterYeterli(d) && derin < 4){ derin++; try{ d = AV.defter(await avGet(`/api/v3/depth?symbol=${x.s}&limit=5000`), x.m.f, x.m.h24, x.qv) || d; }catch(e){} }   // 1000 kademe -%6/+%10'u kapsamiyorsa derin defter
    let drTL = null; try{ drTL = AV.tlDenge(await avGet(`/api/v3/depth?symbol=${x.b}TRY&limit=500`)); }catch(e){}   // v7.49 Midas/TL defteri (agirlik 5)
    const tr = { qTL:x.qTL, adim:AD[x.b] > 0 && x.ftl > 0 ? AD[x.b]/x.ftl : null, drTL }, kal = d ? AV.kalicilik(V.duvar[x.b], d, x.m.f, simdi) : undefined;   // v7.47 duvar kaliciligi: onceki turlarda (>=10 dk once) ayni bolgede gorulmus mu
    if(d) (V.duvar[x.b] = (V.duvar[x.b] || []).filter(r => simdi - r[0] <= AV.ESIK.kalSakla*60000)).push(AV.duvarKaydi(d, x.m.f, simdi));
    return { ...x, g, d, tr, kal, pot, kr:AV.karar(x.m, g, d, tr, kal, simdi, pot) }; })).filter(Boolean);
  for(const b of Object.keys(V.duvar)){ V.duvar[b] = V.duvar[b].filter(r => simdi - r[0] <= AV.ESIK.kalSakla*60000); if(!V.duvar[b].length) delete V.duvar[b]; }
  if(AVW.dur){ console.log("firsat avi: Binance sinir uyarisi, bu tur birakildi"); return; }
  const Sn = R.filter(x => x.kr.tur && x.kr.plan), yeni = Sn.filter(x => !(simdi - (V.gor[x.b] || 0) < ALTI)).sort((a, b) => (a.kr.tur === b.kr.tur ? b.m.al - a.m.al : a.kr.tur === "tren" ? -1 : 1));
  V.t = simdi; V.son = { evren:S.length, olculen:A.length, aday:aday.length, defter:R.length, derin, sinyal:Sn.map(x => AV.EMOJI[x.kr.tur] + x.b) };
  console.log(`firsat avi: ${S.length} coin on eleme · ${A.length} akis olculdu · ${aday.length} aday defter (${derin} derin) · ${Sn.length} sinyal${Sn.length ? ": " + V.son.sinyal.join(", ") : ""} · duvari yeni oldugu icin bekleyen 💰 ${R.filter(x => !x.kr.tur && !x.kr.elendi && x.kr.eksik.kucuk === 1 && x.kal && !x.kal.yakin?.ok && x.d?.yakin).map(x => x.b).join(",") || "yok"} · ${yeni.length} yeni · izlenen ${V.acik.length} · agirlik ${AVW.w}`);
  for(const [tur, Kn] of Object.entries(V.karne)) if(Kn.n24) console.log(`firsat avi karne ${AV.EMOJI[tur]}: 24s n=${Kn.n24} hedef ${Kn.hedef24 || 0} / stop ${Kn.stop24 || 0} / hicbiri ${Kn.yok24 || 0} · ort ${(Kn.top24/Kn.n24*100).toFixed(2)}%${Kn.n48 ? ` | 48s n=${Kn.n48} hedef ${Kn.hedef48 || 0} / stop ${Kn.stop48 || 0} / hicbiri ${Kn.yok48 || 0} · ort ${(Kn.top48/Kn.n48*100).toFixed(2)}%` : ""}`);
  if(!yeni.length || !(kur > 0)) return;
  const d4 = v => +(+v).toFixed(4), p6 = v => +(+v).toPrecision(6), tr = new Date(simdi + 3*3600000), satirlar = yeni.map(x => { const p = x.kr.plan, m = x.m, d = x.d, id = `AV:${x.b}:${simdi}`;
    return { id, x, veri:{ id, surum:"7.48", t:simdi, b:x.b, s:x.s, tur:x.kr.tur, alt:x.kr.alt, f:p6(m.f), kur, ftl:p6(m.f*kur), giris:p6(p.giris), stop:p6(p.stop), hedef:p6(p.hedef), risk:d4(p.risk), hp:d4(p.hp), oran:+p.oran.toFixed(2), duvar:p.duvar ? p6(p.duvar) : null, duvarV:p.duvarV ? Math.round(p.duvarV) : null,
      al:d4(m.al), al1:m.al1 != null ? d4(m.al1) : null, dr:d.dr != null ? +d.dr.toFixed(2) : null, k:m.k != null ? +m.k.toFixed(2) : null, dip24:d4(m.dip24), d1:d4(m.d1), dus30:x.g.dus30 != null ? d4(x.g.dus30) : null, altC:!!x.g.altC, engel:d.engel ? d4(d.engel.pct) : null, engelAd:d.engel?.ad || null, s15:Math.round(m.s15), qv:Math.round(x.qv), ch:x.ch, qTL:Math.round(x.qTL), adim:x.tr.adim != null ? +x.tr.adim.toFixed(5) : null, kal:x.kal ? { yakin:x.kal.yakin, buyuk:x.kal.buyuk, satici:x.kal.satici } : null, pot:x.pot ? (({ P, ...r }) => r)(x.pot) : null,
      btc24:Number.isFinite(btc24) ? btc24 : null, gunTR:tr.getUTCDay(), saatTR:tr.getUTCHours(), esanli:Sn.length, kontrol:x.kr.kontrol.filter(k => !k.pot).map(k => [k.ad, k.ok, k.deger]) } }; });
  try{ await sb("piyasa_analiz", "POST", satirlar.map(r => ({ user_id:UID, sembol:r.id, kaynak:"avSinyal", veri:r.veri }))); }catch(e){ console.log("firsat avi kayit:", e.message.slice(0, 160)); }
  for(const r of satirlar){ V.gor[r.x.b] = simdi; V.acik.push({ id:r.id, b:r.x.b, s:r.x.s, t:simdi, tur:r.veri.tur, alt:r.veri.alt, f:r.veri.f, st:r.veri.stop, hd:r.veri.hedef }); }
  V.yeniT = simdi; V.yeniFazla = Math.max(0, satirlar.length - 4); V.btc24 = Number.isFinite(btc24) ? btc24 : null;
  V.yeni = satirlar.slice(0, 4).map(({ veri:v }) => ({ b:v.b, tur:v.tur, alt:v.alt, ftl:v.ftl, stopTL:p6(v.stop*kur), hedefTL:p6(v.hedef*kur), risk:v.risk, hp:v.hp, oran:v.oran, al:v.al, dr:v.dr, k:v.k, kal:(v.tur === "tren" ? v.kal?.buyuk : v.kal?.yakin) || null, pot:v.pot?.puan ?? null })); }
/* v6.8 TEK CIKIS MOTORU ("isik"): PC'deki SAT isigi, otomatik sanal takip ve piyango kasasinin radar islemi AYNI kuralla cikar.
   Zarar kes: girisin %20 alti. Kar kilidi: fiyat bir kez +%15'i gorduyse stop = gorulen tepenin %30 alti (stop sadece yukari). En gec 96 saat (cagiran uygular).
   Mum sirasi muhafazakar: once stop kontrolu (bosluklu acilista acilis fiyatindan), sonra tepe guncellemesi; ayni mumdaki yeni tepe ancak sonraki mumda stopu tasir. */
const ISIK = { stop:.8, aktif:1.15, iz:.7, saat:96 };
function isikBas(g){ return { g, st:g*ISIK.stop, tepe:g }; }
function isikAdim(S, m){ const o = +m[1], h = +m[2], l = +m[3];
  if(l <= S.st){ const kilit = S.st > S.g*ISIK.stop + 1e-12; return { cikis:Math.min(S.st, o), neden:kilit ? `kâr kilidi (tepe +%${Math.round((S.tepe/S.g - 1)*100)}, stop ${((S.st/S.g - 1)*100).toFixed(1)}%)` : "zarar kes −%20" }; }
  if(h > S.tepe) S.tepe = h; if(S.tepe >= S.g*ISIK.aktif) S.st = Math.max(S.st, S.tepe*ISIK.iz);
  if(S.tepe >= S.g*1.25) S.st = Math.max(S.st, S.g*1.004); if(S.tepe >= S.g*1.35) S.st = Math.max(S.st, S.tepe*.88); return null; }   // v6.12 isik v2: +%25 basa bas, +%35 tepenin %12 alti (14 gun / 680 sinyal testinde A'dan iki yarida da iyi)
/* v6.7 OTOMATIK SANAL TAKIP: radarda yanan HER sinyal (PC'nin ve bulutun, erken / cok erken / ucmus) tiklamaya gerek kalmadan isik kurallariyla sanal takip edilir:
   zarar kes -%20, +%15'i gordukten sonra tepeden %30 geri cekilirse kar kilidi, en gec 96 saat. 5 dakikalik mumla tepe/dip izlenir. Ayni coin+tur 12 saatte bir kez girer.
   Karne: tur ve skor bandina gore gercek sonuc, en yuksek gorulen kazanc (tepe) ve tepeye kac dakikada ulastigi. Amac: "10 dakikada %38" adaylarini ayirt eden isaretleri bulmak. */
// v6.32 pompa olayinda ilgili radar gozlemleri: pompa baslangicindan 1 saat once ile +%20 anindan 1 saat sonra arasinda acilanlar + pompa oncesi acilip pompa sirasinda hala acik olanlar (ya da pompa basladiktan sonra kapananlar)
function kacanG(O, b, bas, hedefT){ return [...O.acik.map(x => ({ ...x, _acik:true })), ...O.kapali].filter(x => { if(x.tur === "kontrol" || x.b !== b) return false; const t = x.sT || x.t; if(t > hedefT + 3600000) return false; if(t >= bas - 3600000) return true; return x._acik || (x.ct || 0) >= bas; }); }

// v6.45 KARNE CIKISLARI (sanal): Y = tamami +%7 / -sl / 96 sa · D = yarisi +%7, kalan yarisi tamamlanmis son iki 4 saatlik mumun dibi (yalniz yukari, -sl altina inmez), en gec 10 gun.
// sl: sicrama karti -%15, digerleri -%7. Maliyet %0,75 (Midas). Ayrica 96 saatte +%20 goruldu mu, stoptan once mi, +%20 aninda D'nin kalan yarisi acik miydi.
function ydBas(g, sl){ return { g, sl, Y:null, yarim:false, iz:0, L2:[], blk:null, netY:null, netD:null, j20:0, j20Once:0, dAcik:0, stopT:null, bitti:false }; }
function ydAdim(S, t, t0, o, h, l, c){ const g = S.g, ST = g*(1 - S.sl), H4 = 4*3600000, gecen = t0 + 300000 - t, MAS = .75;
  const bs = Math.floor(t0/H4)*H4; if(!S.blk || S.blk.s !== bs){ if(S.blk) S.L2 = [...S.L2, S.blk.lo].slice(-2); S.blk = { s:bs, lo:l }; } else S.blk.lo = Math.min(S.blk.lo, l);
  if(gecen <= 96*3600000){ if(S.stopT == null && l <= ST) S.stopT = t0; if(!S.j20 && h >= g*1.2){ S.j20 = 1; if(S.stopT == null) S.j20Once = 1; if(S.yarim && !S.dBitti) S.dAcik = 1; } }
  // Y
  if(S.Y == null){ if(l <= ST) S.Y = (Math.min(ST, o)/g - 1)*100; else if(h >= g*1.07) S.Y = 7; else if(gecen >= 96*3600000) S.Y = (c/g - 1)*100; if(S.Y != null){ S.netY = +(S.Y - MAS).toFixed(2); S.yT = t0 + 300000; } }
  // D
  if(!S.dBitti){ if(!S.yarim){ if(l <= ST){ S.netD = +((Math.min(ST, o)/g - 1)*100 - MAS).toFixed(2); S.dBitti = true; S.dT = t0 + 300000; } else if(h >= g*1.07){ S.yarim = true; S.iz = Math.max(ST, S.L2.length === 2 ? Math.min(...S.L2) : ST); if(S.j20) S.dAcik = 1; } else if(gecen >= 96*3600000){ S.netD = +((c/g - 1)*100 - MAS).toFixed(2); S.dBitti = true; S.dT = t0 + 300000; } }
    else { if(l <= S.iz){ S.netD = +(.5*7 + .5*(Math.min(S.iz, o)/g - 1)*100 - MAS).toFixed(2); S.dBitti = true; S.dT = t0 + 300000; } else { if(S.L2.length === 2) S.iz = Math.max(S.iz, Math.min(...S.L2)); if(gecen >= 240*3600000){ S.netD = +(.5*7 + .5*(c/g - 1)*100 - MAS).toFixed(2); S.dBitti = true; S.dT = t0 + 300000; } } } }
  if(S.dBitti && !S.dT) S.dT = t0 + 300000;
  if(S.netY != null && S.dBitti && gecen >= 96*3600000){ S.bitti = true; S.ct = t0 + 300000; } }
async function otoTakip(eskiDurum, bulutS, pushOk = {}){ const O = { acik:[], kapali:[], gor:{}, ...(eskiDurum?.oto || {}) }, simdi = Date.now(); O.t0 = Math.max(simdi - 6*3600000, O.t || 0); O.t = simdi; O.v = 2; const atla = [];
  for(const k of Object.keys(O.gor)) if(simdi - O.gor[k] > 2*86400000) delete O.gor[k];
  // 1) yeni sinyaller (PC: btrRadar + rdHam, bulut: kendi taramasi). Kullanici filtresi: bu botun kullanicisi ya da (eski satirlar icin) bos
  const yeni = []; try{ const r = await sb(`piyasa_analiz?kaynak=in.(btrRadar,rdHam)&or=(user_id.eq.${UID},user_id.is.null)&created_at=gte.${new Date(Math.min(simdi - 40*60000, O.t0 - 20*60000)).toISOString()}&select=veri,kaynak`);
    for(const row of r || []) for(const o of row.veri?.L || []) yeni.push({ ...o, kaynak:row.veri?.bulut ? "bulut" : "pc" }); }catch(e){ console.log("oto takip okuma:", e.message); }
  for(const o of bulutS || []) yeni.push({ ...o, kaynak:"bulut" });
  let TRL = null; try{ const r = await sb(`piyasa_analiz?kaynak=eq.cgTrend&order=created_at.desc&limit=1&select=veri`); const L = r?.[0]?.veri?.L; if(Array.isArray(L) && Date.now() - (r[0].veri.t || 0) < 2*3600000) TRL = L.map(z => String(typeof z === "string" ? z : z?.symbol || z?.s || z?.b || "").toUpperCase()); }catch(e){}   // v6.32: sinyal anindaki CoinGecko trend sirasi kayda girer
  let eklenen = 0, gecis = 0; for(const o of yeni){ if(!o?.b || !o.tur) continue; const key = o.b + "|" + o.tur; if(O.gor[key] && simdi - O.gor[key] < 12*3600000) continue;
    const ac = O.acik.find(a => a.b === o.b && a.tur !== "kontrol"); if(ac){ if(ac.tur !== o.tur){ (ac.gecis = ac.gecis || []).push({ tur:o.tur, t:o.t || simdi, skor:o.skor ?? null, hk:o.hk ?? null, kaynak:o.kaynak }); gecis++; } O.gor[key] = simdi; continue; }   // ayni olayin ilk -> erken -> ucmus gecisi ayni gozleme yazilir
    // fiyat: sinyal USDT paritesindeyse sinyal anindaki fiyat ve saat; degilse (TRY paritesi) botun simdi aldigi fiyat ve SIMDIKI saat (gecmis tarihli giris yok)
    let f = String(o.s || "").endsWith("USDT") ? +o.f : null, tf = f > 0 ? (o.t || simdi) : simdi;
    if(!(f > 0)){ try{ const K = await klines(o.b + "USDT", "5m", 1); f = +K?.c?.[K.c.length - 1]; tf = Date.now(); }catch(e){} }   // v6.9: giris saati fiyatin GELDIGI an
    if(!(f > 0)){ atla.push(o.b + " (Binance küresel USDT paritesi yok)"); O.gor[key] = simdi; continue; }
    O.gor[key] = simdi; O.acik.push({ id:`${o.b}-${tf}`, b:o.b, tur:o.tur, skor:o.skor ?? null, hk:o.hk ?? null, m4:o.m4 ?? null, dd7:o.dd7 ?? null, fon:o.fon ?? null, oi:o.oi ?? null, alici:o.alici ?? null, kaynak:o.kaynak, aday:o.aday || null, iv15:o.iv15 ?? null, ic15:o.ic15 ?? null, m15:o.m15 ?? null, q15:o.q15 ?? null, n15:o.n15 ?? null, top60:o.top60 ?? null, ivmeGecti:o.ivmeGecti ?? null, kv:3, trend:o.trend != null ? o.trend : TRL ? TRL.indexOf(String(o.b).toUpperCase()) : null, madde:Array.isArray(o.neden) ? o.neden.length : null, qv:o.qv ?? null,
      sT:o.t || simdi, g:f, t:tf, tepe:f, tepeT:tf, dip:f, son:tf, A:isikBas(f), B:{ ...isikBas(f), kalan:1, real:0, p15:false }, C:{ ...isikBas(f), kalan:1, real:0, yarim:false, n:0, qv:0, v:0, zay:0 }, e60:undefined, mv:o.mv ?? null, YD:ydBas(f, o.tur === "sicrama" ? .15 : .07) }); eklenen++; }
  // v6.17 KONTROL (GPT + uzman testi dersi): her yeni sinyalle AYNI ANDA, 24 saatlik hacmi benzer (1/3x-3x) rastgele bir Binance TR coini ayni kurallarla takibe alinir.
  // Karne "radar tuttu mu" degil "radar rastgele alimdan iyi mi" sorusunu cevaplar. Kontrol kayitlari tur:"kontrol", es = eslendigi sinyalin id'si.
  let kontrol = 0; const yeniGoz = eklenen ? O.acik.slice(-eklenen) : [];
  if(yeniGoz.length){ try{ const T = await jget(`${BN}/api/v3/ticker/24hr`), BT = await binanceTrSet().catch(() => null), Q = {};
      const AR = {}; for(const x of T || []){ const m = String(x.symbol).match(/^(.+?)USDT$/); if(m){ Q[m[1]] = +x.quoteVolume || 0; AR[m[1]] = +x.lowPrice > 0 ? +x.highPrice/+x.lowPrice - 1 : null; } }
      const havuz = Object.keys(Q).filter(b => Q[b] >= 5e5 && (!BT || BT.has(b)) && !/^(USDC|FDUSD|TUSD|USD1|EUR|EURI|DAI|BFUSD|USDE|USDP|PAXG|XAUT|AEUR)$/.test(b));
      for(const a of yeniGoz){ const q = Q[a.b] || 0, bos = havuz.filter(b => b !== a.b && !O.acik.some(x => x.b === b)), yak = q ? bos.filter(b => Q[b] >= q/3 && Q[b] <= q*3) : [], ar0 = AR[a.b], yakO = ar0 ? yak.filter(b => AR[b] != null && AR[b] >= ar0/1.5 && AR[b] <= ar0*1.5) : [], L = yakO.length >= 3 ? yakO : yak.length >= 5 ? yak : bos;   // v6.45: hacim + 24 saatlik oynaklik (GPT) if(!L.length) continue; const b = L[Math.floor(Math.random()*L.length)];
        const K = await jget(`${BN}/api/v3/klines?symbol=${b}USDT&interval=5m&startTime=${a.t - 300000}&limit=3`), bar = (K || []).find(k => +k[0] <= a.t && +k[0] + 300000 > a.t), f = +bar?.[4]; if(!(f > 0)) continue;   // v6.23 (GPT): eslesen mum yoksa kontrol acilmaz
        O.acik.push({ id:`K:${b}-${a.t}`, b, tur:"kontrol", es:a.id, esTur:a.tur, kaynak:"kontrol", kv:3, sT:a.t, g:f, t:a.t, tepe:f, tepeT:a.t, dip:f, son:a.t, A:isikBas(f), B:{ ...isikBas(f), kalan:1, real:0, p15:false }, C:{ ...isikBas(f), kalan:1, real:0, yarim:false, n:0, qv:0, v:0, zay:0 }, e60:undefined, YD:ydBas(f, a.tur === "sicrama" ? .15 : .07) }); kontrol++; } }catch(e){ console.log("oto takip kontrol:", e.message); } }
  // 2) acik takipleri 5 dakikalik mumla isle (kesintide en fazla 1000 mum = ~3,5 gun geriye sayfalar)
  const kapanan = [], M = .2;   // masraf % (gidis-donus)
  for(let i = 0; i < O.acik.length; i += 8) await Promise.all(O.acik.slice(i, i + 8).map(async a => { try{
      if(a.A && (a.kv || 0) < 3) a.eski = true;   // v6.8 kayitlari (e60 ve C hatali olculdu): karsilastirmaya girmez
      if(!a.A){ a.A = isikBas(a.g); a.A.tepe = a.tepe; if(a.tepe >= a.g*ISIK.aktif) a.A.st = Math.max(a.A.st, a.tepe*ISIK.iz); a.B = { ...a.A, kalan:1, real:0, p15:a.tepe >= a.g*1.15 }; a.C = { ...a.A, kalan:1, real:0, yarim:false, n:99, qv:0, v:0, zay:0 }; a.sT = a.sT || a.t; a.eski = true; }   // v6.7'den gelen acik kayitlar: A/B/C karsilastirmasina girmez
      const K = await jget(`${BN}/api/v3/klines?symbol=${a.b}USDT&interval=5m&startTime=${Math.max(a.son, a.t)}&limit=1000`); if(!Array.isArray(K)) return;
      for(const k of K){ const t0 = +k[0], o = +k[1], h = +k[2], l = +k[3], c = +k[4], qv = +k[7] || 0, v = +k[5] || 0, alis = v > 0 ? (+k[9] || 0)/v : .5; if(t0 + 300000 <= a.son || t0 < a.t) continue; if(Date.now() - t0 < 300000) break;   // giris mumunun icini atla, bitmemis mumu bekle
        const bitis = t0 + 300000 - a.t >= ISIK.saat*3600000;
        // 60 dk etiketi: once -%10'a mi +%20'ye mi degdi (ayni mumda ikisi: belirsiz)
        // v6.9: tam 60 dk. Ufku kesen son mumda bariyer temasi = belirsiz (ufkun icinde mi disinda mi bilinmiyor); ilk kismi mum zaten atlaniyor (e60Bas)
        if(a.e60 === undefined){ const ufuk = a.t + 3600000, yuk = h >= a.g*1.2, dus = l <= a.g*.9; a.e60Bas = a.e60Bas || t0;
          if(t0 >= ufuk){ a.e60 = 0; a.e60Neden = "ufuk doldu"; }
          else if(t0 + 300000 > ufuk){ if(yuk || dus){ a.e60 = null; a.e60Neden = "sınır mumu"; } else { a.e60 = 0; a.e60Neden = "ufuk doldu"; } }
          else if(yuk && dus){ a.e60 = null; a.e60Neden = "aynı mumda iki bariyer"; } else if(yuk){ a.e60 = 1; a.e60T = t0; } else if(dus){ a.e60 = 0; a.e60Neden = "önce −%10"; a.e60T = t0; } }
        // A: tek cikis motoru (isik)
        if(!a.A.bitti){ const r = isikAdim(a.A, k); if(r || bitis){ const cik = r ? r.cikis : c; a.A = { ...a.A, bitti:true, cik, ct:t0 + 300000, net:+((cik/a.g - 1)*100 - M).toFixed(2), neden:r ? r.neden : `${ISIK.saat} saat doldu` }; } else { a.tepe = a.A.tepe; if(h >= a.A.tepe) a.tepeT = t0 + 150000; } }
        // B: +%15'te 1/3 sat, +%25 gorulunce basa bas taban, +%35 sonrasi tepenin %12 alti
        if(!a.B.bitti){ const S = a.B; if(l <= S.st){ const cik = Math.min(S.st, o); S.real += S.kalan*(cik/a.g - 1); S.kalan = 0; S.neden = S.st > a.g*ISIK.stop + 1e-12 ? "iz/taban" : "zarar kes −%20"; }
          else { if(h > S.tepe) S.tepe = h; if(!S.p15 && S.tepe >= a.g*1.15){ S.real += (1/3)*.15; S.kalan -= 1/3; S.p15 = true; }
            if(S.tepe >= a.g*1.25) S.st = Math.max(S.st, a.g*1.004); if(S.tepe >= a.g*1.35) S.st = Math.max(S.st, S.tepe*.88); else if(S.tepe >= a.g*ISIK.aktif) S.st = Math.max(S.st, S.tepe*ISIK.iz); }
          if(S.kalan > 1e-9 && bitis){ S.real += S.kalan*(c/a.g - 1); S.kalan = 0; S.neden = "süre doldu"; } if(S.kalan <= 1e-9){ a.B = { ...S, bitti:true, net:+(S.real*100 - M).toFixed(2) }; } }
        // C: ilk 1 saat "patlama penceresi"; sonra kardayken art arda 2 mumda alici < %50, hacim pencere ortalamasinin altinda ve kapanis pencere VWAP'i altindaysa yarisini sat; kalan A kuraliyla
        if(!a.C.bitti){ const S = a.C; S.n++; if(S.n <= 12){ S.qv += qv; S.v += v; }
          if(S.bekle && S.kalan > .5 + 1e-9){ S.real += .5*(o/a.g - 1); S.kalan = .5; S.yarim = true; S.bekle = false; S.satT = t0; }   // v6.9: sinyal kapanista olustu, satis SONRAKI mumun acilisindan
          if(l <= S.st){ const cik = Math.min(S.st, o); S.real += S.kalan*(cik/a.g - 1); S.kalan = 0; }
          else { if(h > S.tepe) S.tepe = h; if(S.tepe >= a.g*ISIK.aktif) S.st = Math.max(S.st, S.tepe*ISIK.iz);
            if(S.n > 12 && !S.yarim && !S.bekle && c > a.g && S.v > 0){ const vwap = S.qv/S.v, ortQ = S.qv/12; if(alis < .5 && qv < ortQ && c < vwap) S.zay++; else S.zay = 0; if(S.zay >= 2) S.bekle = true; } else if(!S.bekle) S.zay = 0; }   // v6.9: kosul bozulan her mumda sayac sifirlanir
          if(S.kalan > 1e-9 && bitis){ S.real += S.kalan*(c/a.g - 1); S.kalan = 0; } if(S.kalan <= 1e-9){ a.C = { ...S, bitti:true, net:+(S.real*100 - M).toFixed(2) }; } }
        if(a.YD && !a.YD.bitti) ydAdim(a.YD, a.t, t0, o, h, l, c);
        // v6.46 gecikme: sinyalden 15 ve 30 dk sonra (o anki 5 dk mumun acilisindan) ayni kurallarla giris (Binance fiyati; Midas dolumu degil)
        if(a.YD){ for(const [k, dk] of [["YD15", 15], ["YD30", 30]]){ if(!a[k] && t0 >= a.t + dk*60000){ a[k] = ydBas(o, a.YD.sl); a[k + "t"] = t0; } if(a[k] && !a[k].bitti) ydAdim(a[k], a[k + "t"], t0, o, h, l, c); } }
        a.dip = Math.min(a.dip, l); a.son = t0 + 300000;
        if(a.A.bitti && a.B.bitti && a.C.bitti && (!a.YD || (a.YD.bitti && a.YD15?.bitti && a.YD30?.bitti))){ kapanan.push(a); return; } }
      a.f = +(+K[K.length - 1]?.[4] || a.f || 0).toPrecision(6); }catch(e){} }));
  O.acik = O.acik.filter(a => !kapanan.includes(a));
  for(const a of kapanan){ O.kapali.unshift({ id:a.id || `${a.b}-${a.t}`, es:a.es || null, esTur:a.esTur || null, e60Bas:a.e60Bas || null, e60T:a.e60T || null, e60KapsamDk:a.e60Bas ? Math.round((a.e60Bas - a.t)/60000) : null, b:a.b, tur:a.tur, skor:a.skor, hk:a.hk, m4:a.m4, dd7:a.dd7, fon:a.fon, oi:a.oi, alici:a.alici, kaynak:a.kaynak, aday:a.aday, gecis:a.gecis || null, g:a.g, sT:a.sT, t:a.t, cik:a.A.cik, ct:a.A.ct, net:a.A.net, neden:a.A.neden,
      netB:a.eski ? null : a.B.net, netC:a.eski ? null : a.C.net, ...(a.YD ? { netY:a.YD.netY, netD:a.YD.netD, sl:a.YD.sl, j20:a.YD.j20, j20Once:a.YD.j20Once, dAcik:a.YD.dAcik, ydCT:a.YD.ct, yT:a.YD.yT, dT:a.YD.dT, netY15:a.YD15?.netY ?? null, netD15:a.YD15?.netD ?? null, yT15:a.YD15?.yT ?? null, dT15:a.YD15?.dT ?? null, netY30:a.YD30?.netY ?? null, netD30:a.YD30?.netD ?? null } : {}), mv:a.mv ?? null, e60:a.eski ? null : (a.e60 ?? null), e60Neden:a.e60Neden || null, eski:a.eski || false, iv15:a.iv15 ?? null, ic15:a.ic15 ?? null, m15:a.m15 ?? null, q15:a.q15 ?? null, n15:a.n15 ?? null, top60:a.top60 ?? null, ivmeGecti:a.ivmeGecti ?? null, kv:a.kv || null, trend:a.trend ?? null, madde:a.madde ?? null, qv:a.qv ?? null, tepeY:+((a.tepe/a.g - 1)*100).toFixed(1), tepeDk:Math.round((a.tepeT - a.t)/60000), dipY:+((a.dip/a.g - 1)*100).toFixed(1) }); }
  // v6.11 kalici olay gunlugu: gozlem basina tek satir (sembol = OTO:<id>); once var mi bakilir (tekrar yazilmaz), yazilamayan "bekleyen"de kalir ve sonraki turda denenir
  { const yaz = [...(O.bekleyen || []), ...O.kapali.slice(0, kapanan.length)]; O.bekleyen = [];
    if(yaz.length){ try{ const idS = yaz.map(r => "OTO:" + r.id), var0 = new Set(); for(let i = 0; i < idS.length; i += 50){ const r = await sb(`piyasa_analiz?kaynak=eq.otoKayit&sembol=in.(${idS.slice(i, i + 50).map(x => `"${x}"`).join(",")})&select=sembol`); (r || []).forEach(x => var0.add(x.sembol)); }
        const yeniS = yaz.filter(r => !var0.has("OTO:" + r.id)); if(yeniS.length) await sb("piyasa_analiz", "POST", yeniS.map(r => ({ user_id:UID, sembol:"OTO:" + r.id, kaynak:"otoKayit", veri:{ ...r, surum:"6.11" } })));
      }catch(e){ console.log("oto kayit (sonra tekrar denenecek):", e.message); O.bekleyen = yaz.slice(0, 500); } } }
  O.kapali = O.kapali.slice(0, 1200);
  // v6.9 KACAN POMPALAR: 1 saatte +%20 yapan her TR coini bir olay. t_hit = 5 dk mumlarla +%20'ye ilk degdigi an.
  // zamanında = "erken" sinyal t_hit'ten en az 5 dk once (bildirim gitti sayilir); gec = sonra; izlemede = sadece cok erken/ucmus; havuzdaydi = bulut aday havuzunda t_hit'ten once vardi; havuza giremedi
  { O.kacan = O.kacan || [];
    for(const p of BULUT?.pompa || []){ if(O.kacan.some(k => k.b === p.b && simdi - k.t < 6*3600000)) continue; let tHit = null;
      try{ const K5 = await jget(`${BN}/api/v3/klines?symbol=${p.b}USDT&interval=5m&startTime=${p.bas}&limit=14`); for(const m of K5 || []){ if(+m[2] >= p.f0*1.2){ tHit = +m[0]; break; } } }catch(e){}
      if(!tHit){ O.kacan.unshift({ b:p.b, t:simdi, bas:p.bas, tHit:null, y:p.y, durum:"ölçülemedi", trKaynak:BULUT?.trKaynak || null }); continue; }   // v6.11: +%20 dakikasi bulunamadiysa basari da basarisizlik da yazilmaz
      const hedefT = tHit, G = kacanG(O, p.b, p.bas, hedefT);   // v6.32: pompadan cok once acilip hala acik olan sinyal de sayilir (TRUMP 06:16 erken -> 18:55 pompa yanlislikla "siniflanmadi" yaziliyordu)
      const erkenT = G.flatMap(x => [...(x.tur === "erken" ? [x.sT || x.t] : []), ...(x.gecis || []).filter(g => g.tur === "erken").map(g => g.t)]), ilkErken = erkenT.length ? Math.min(...erkenT) : null, hv = BULUT?.hg?.[p.b];
      const durum = ilkErken != null ? (ilkErken <= hedefT - 5*60000 ? "zamanında" : "geç") : G.length ? "izlemede, bildirilmedi" : Array.isArray(hv) && hv[0] <= hedefT ? "havuzdaydı, sınıflanmadı" : "havuza giremedi";
      const pT = pushOk[p.b] && pushOk[p.b] >= p.bas - 3600000 ? pushOk[p.b] : null, bildirim = pT == null ? "gitmedi" : pT <= hedefT - 5*60000 ? "zamanında" : "geç";   // telefona GERCEKTEN giden radar bildirimi (kabul edilen push)
      O.kacan.unshift({ b:p.b, t:simdi, bas:p.bas, tHit, tHitBit:tHit + 300000, y:p.y, durum, bildirim, oncDk:ilkErken != null ? Math.round((hedefT - ilkErken)/60000) : null, pushDk:pT != null ? Math.round((hedefT - pT)/60000) : null, trKaynak:BULUT?.trKaynak || null }); }
    // v6.32: eski kayitlari yeni kuralla bir kez yeniden siniflandir
    for(const k of O.kacan.slice(0, 80)){ if(k.v632 || !k.tHit) continue; k.v632 = 1; const G = kacanG(O, k.b, k.bas, k.tHit), eT = G.flatMap(x => [...(x.tur === "erken" ? [x.sT || x.t] : []), ...(x.gecis || []).filter(g => g.tur === "erken").map(g => g.t)]), ilk = eT.length ? Math.min(...eT) : null;
      if(ilk != null && ilk <= k.tHit - 5*60000 && k.durum !== "zamanında"){ k.durumEski = k.durum; k.durum = "zamanında"; k.oncDk = Math.round((k.tHit - ilk)/60000); } }
    O.kacan = O.kacan.slice(0, 300); const yeniK = O.kacan.filter(k => k.t === simdi); if(yeniK.length) console.log(`kacan pompa: ${yeniK.map(k => `${k.b} +${k.y}% → ${k.durum}${k.oncDk != null ? ` (${k.oncDk} dk önce)` : ""}`).join(", ")}`); }
  for(const a of O.acik){ a.tepeY = +((a.tepe/a.g - 1)*100).toFixed(1); a.tepeDk = Math.round((a.tepeT - a.t)/60000); a.kz = a.f ? +((a.f/a.g - 1)*100).toFixed(1) : null; a.aDurum = a.A.bitti ? `A kapandı ${a.A.net}%` : null; }
  const n = O.kapali.length, ort = k => { const Y = O.kapali.filter(x => x[k] != null && !x.eski); return Y.length ? Y.reduce((s, x) => s + x[k], 0)/Y.length : 0; };
  console.log(`oto takip gelen: ${yeni.map(o => `${o.b}/${o.tur}/${o.kaynak}`).join(", ") || "-"}${atla.length ? " · atlanan: " + atla.join(", ") : ""}`); O.atla = atla.slice(0, 20);
  console.log(`oto takip: +${eklenen} yeni (+${kontrol} kontrol) · ${gecis} geçiş · ${O.acik.length} açık · ${kapanan.length} kapandı${kapanan.length ? " (" + kapanan.map(x => `${x.b} A${x.A.net}/B${x.B.net}/C${x.C.net}`).join(", ") + ")" : ""} · toplam ${n} kapalı, ort A ${ort("net").toFixed(1)}% B ${ort("netB").toFixed(1)}% C ${ort("netC").toFixed(1)}%`);
  return O; }
/* ---------- egitim ---------- */
async function egit(eski, masraf, RJ, RJB, RJN){
  const C = await coinler(EGITIM_COIN), CK = (await coinler(TARAMA_COIN)).slice(40), B = RJB ? await bistListe() : [], N = RJN ? await nasdaqListe() : [], yeni = { surum:(eski?.surum || 0) + 1, ozSurum:62, egitimKural:2, t:Date.now(), kaynak:"bot", gecmis:eski?.gecmis || [], masraf, rejim:RJ.simdi }, onb = {};
  for(const tf of Object.keys(TF)){ const T = TF[tf];
    const pz = pazarOf(T), LP = pz === "bist" ? B : pz === "nasdaq" ? N : null;
    if(LP && !LP.length){ yeni[tf] = { tip:T.tip, ad:T.ad, P:null, ilk5:[], aktif:false, coin:0, hata:pz.toUpperCase() + " verisi alinamadi" }; console.log(`egitim ${tf}: ${pz.toUpperCase()} verisi yok, atlandi`); continue; }
    const LST = LP || ((T.tip === "pg" || T.ck) ? CK : C), RJx = pz === "bist" ? RJB : pz === "nasdaq" ? RJN : RJ;
    const V = (await havuz(LST, LP ? 4 : 6, async x => { const ka = x.bn + T.iv; onb[ka] = onb[ka] || mumlar(T, x, 1000); const R = await onb[ka]; return R.c.length > 300 && !sicrama(R, R.c.length) ? { ...hazirla(R, tumL(T), RJx, T.ms/1000), kod:x.kod } : null; })).filter(Boolean);
    let tMin = Infinity, tMax = -Infinity; V.forEach(d => { tMin = Math.min(tMin, d.t[0]); tMax = Math.max(tMax, d.t[d.n - 1]); }); const tBol = tMin + (tMax - tMin)*.65;
    const S = ayarlar(T).map(P => ({ P, ...sim(V, P, T, masraf, tBol) }));
    const oz = s => s && s.n ? { n:s.n, ort:s.top/s.n, isabet:s.kaz/s.n } : null, enAz = T.tip === "kir" ? 50 : 30;
    const gec0 = S.filter(s => s.tr.n >= enAz && s.te.n >= 15), gecT = TRADER.has(tf) ? gec0.filter(s => s.tr.kaz/s.tr.n >= .5) : gec0;   // trader: once isabeti %50+ olanlar; hic yoksa hepsi (kanit toplamaya devam etsin)
    const gec = (gecT.length ? gecT : gec0).sort((x, y) => (y.tr.top/y.tr.n - x.tr.top/x.tr.n) || (y.tr.n - x.tr.n)), en = gec[0] || null;
    const ilk5 = []; for(const g of gec){ if(ilk5.length >= 5) break; if(ilk5.some(x => ayarAnahtar(T, x.P) === ayarAnahtar(T, g.P))) continue; ilk5.push({ P:g.P, tr:oz(g.tr), te:oz(g.te) }); }
    // v2.4: piyango ayarlarinin hepsi "sadece yukselis trendinde" (rj=1) olursa ayi piyasasinda kasa kilitleniyordu -> en az bir trend sartsiz ayar
    if((T.tip === "pg" || T.G) && ilk5.length && ilk5.every(x => x.P.rj === 1)){ const g = gec.find(s => s.P.rj !== 1 && s.tr.n && s.tr.top/s.tr.n > 0); if(g){ if(ilk5.length >= 5) ilk5.pop(); ilk5.push({ P:g.P, tr:oz(g.tr), te:oz(g.te), cesit:"trend şartsız" }); } }   // v6.9: trendsiz ayar secimi egitim donemiyle (ileri test sadece raporlanir)
    const vars = T.tip === "kir" ? S.find(s => s.P.hedefK === 1 && s.P.stopK === .7 && s.P.rsiMax === 80 && s.P.hk === 1.5 && s.P.L === 2 && s.P.dMin === .03 && s.P.rj === 0) : null;
    yeni[tf] = { tip:T.tip, ad:T.ad, P:en?.P || null, ilk5, tr:oz(en?.tr), te:oz(en?.te), vars:{ tr:oz(vars?.tr), te:oz(vars?.te) }, kombi:S.length, gecerli:gec.length, coin:V.length, aralik:[tMin, tMax], tBol,
      aktif: !!(en && en.te.n >= 15 && en.te.top/en.te.n > .05) };
    if(en && pz === "kripto" && !PIYANGO.has(tf) && !TRADER.has(tf)){ try{ yeni[tf].meta = metaTF(V, en.P, T, masraf, tBol, tf); }catch(e){ console.log(`meta ${tf} hatasi:`, e.message); } }
    console.log(`egitim ${tf} (${T.ad}): ${V.length} ${pazarOf(T) !== "kripto" ? "hisse" : "coin"}, ${S.length} ayar, gecerli ${gec.length}, en iyi ileri test ${yeni[tf].te ? yeni[tf].te.ort.toFixed(2) + "% (" + yeni[tf].te.n + ")" : "-"} ${yeni[tf].aktif ? "ACIK" : "KAPALI"}`); }
  // KUMAR: indikator konseyi (kripto 4 saatlik + BIST gunluk)
  for(const [mk, M] of Object.entries(KUMAR)){ try{ yeni[mk] = await kumarEgit(mk, M, { C, CK, B, N, onb, RJ, RJB, RJN, masraf }); }catch(e){ yeni[mk] = { tip:"ml", ad:M.ad, aktif:false, hata:e.message }; console.log(`egitim ${mk}: HATA ${e.message}`); } }
  const g = { surum:yeni.surum, t:yeni.t, rejim:RJ.simdi }; for(const tf of [...Object.keys(TF), ...Object.keys(KUMAR)]){ g[tf] = yeni[tf]?.te; g[tf + "a"] = yeni[tf]?.aktif; }
  yeni.gecmis = yeni.gecmis.concat([g]).slice(-120);
  return yeni; }

/* ---------- tarama: kurala uyan her coin -> sanal islem ---------- */
async function tara(A, masraf, RJ, RJB, ctx){
  const C = await coinler(TARAMA_COIN), acik = await sbHepsi(`piyasa_sanal?user_id=eq.${UID}&durum=eq.acik&select=id,k,alt,ai,algo`), var_ = new Set(acik.map(o => `${o.k}|${o.alt}|${o.ai}`)), yeni = [];
  // ayni mumdan ikinci kez giris olmasin (onceki islem kapanmis olsa bile)
  const yakin = await sbHepsi(`piyasa_sanal?user_id=eq.${UID}&t=gte.${new Date(Date.now() - 4*86400000).toISOString()}&select=id,k,alt,ai,t`), mumVar = new Set(yakin.map(o => `${o.k}|${o.alt}|${o.ai}|${new Date(o.t).getTime()}`));
  const onb = ctx.onb, B = RJB ? await bistListe() : [], N = ctx.RJN ? await nasdaqListe() : [];
  for(const tf of Object.keys(TF)){ const T = TF[tf], AY = (A[tf]?.ilk5?.length ? A[tf].ilk5 : A[tf]?.P ? [{ P:A[tf].P }] : []).map((a, i) => ({ ...a, i })); if(!AY.length) continue;
    const pz = pazarOf(T), bist = pz === "bist", yh = pz !== "kripto", gunluk = yh && T.iv === "1d", LP = bist ? B : pz === "nasdaq" ? N : null; if(LP && !LP.length) continue; const LST = LP || C, RJx = bist ? RJB : pz === "nasdaq" ? ctx.RJN : RJ;
    const metaM = A[tf]?.meta?.aktif ? A[tf].meta : null;
    await havuz(LST, yh ? 4 : 6, async x => { const nM = yh ? 300 : metaM ? 320 : T.tip === "pg" ? 260 : 151, ka = x.bn + T.iv + nM; onb[ka] = onb[ka] || mumlar(T, x, nM); const R = await onb[ka]; if(R.c.length < 100) return; const tGiris = R.kap[R.kap.length - 1];
      if(gunluk && Date.now() - tGiris > 4*86400000) return;   // eski mum (tatil/veri yok) -> sinyal verme
      if(!gunluk && Date.now() - tGiris > (T.bayat || BAYAT_DK)*60000) return;
      if(T.kapanisUtc != null){ const sa = new Date(tGiris).getUTCHours() + new Date(tGiris).getUTCMinutes()/60; if(sa + T.H > kapSaat(T, tGiris) + .01) return; }   // gun ici trader: seans bitmeden kapanmayacak islem acma   // gec kalinmis sinyal: o fiyat artik yok, sahte kazanc/kayip yazmasin
      const d = hazirla(R, tumL(T), RJx, T.ms/1000);
      if(sicrama(R)) return;   // bolunme/yeniden fiyatlama -> sahte dip/kirilim sinyali verme
      let mp = null; const mpAl = () => { if(mp != null || !metaM) return mp; try{ const i0 = R.c.length - 1, xo = ozellik(indikatorler(R), R, i0, null, d.rj?.[i0] || 0); mp = xo ? +tahmin(metaM, xo).toFixed(3) : null; }catch(e){ mp = null; } return mp; };
      for(const a of AY){ const s = sinyal(d, a.P, T); if(!s?.ok || !seviyeOk(s.c, s.hed, s.st, .35)) continue; const k = ONEK[pz] + x.kod, an = `${k}|${tf}|${a.i}`; if(var_.has(an) || mumVar.has(`${an}|${tGiris}`)) continue; var_.add(an); mumVar.add(`${an}|${tGiris}`);
        yeni.push({ user_id:UID, k, alt:tf, ai:a.i, algo:A.surum, giris:s.c, hedef:s.hed, stop:s.st, t:new Date(tGiris).toISOString(), son:new Date(tGiris + T.H*T.ms*(T.uzat || (bist ? 1.45 : 1))).toISOString(),
          oz:{ alt:tf, tip:T.tip, pk:ayarKimlik(tf, a.P), rj:s.rj, pazar:pz, hacim:x.hacim || null, rsi:Math.round(s.rsi), hk:+(s.hk || 0).toFixed(2), kir:T.tip === "kir", deg:x.d, saat:+new Date(tGiris).toLocaleString("en-US", { timeZone:"Europe/Istanbul", hour:"numeric", hour12:false }) % 24, ih:null, bn:x.bn, ...(metaM ? { mp:mpAl() } : {}), ...(x.trend ? { trend:true } : {}), ...likMasraf(T, pz, x, masraf) }, kaynak:"bot", durum:"acik" }); } }); }
  try{ yeni.push(...await kumarTara(A, { ...ctx, B, N }, var_, mumVar)); }catch(e){ console.log("kumar tarama hatasi:", e.message); }
  const eklenen = []; for(let i = 0; i < yeni.length; i += 200){ const r = await sb("piyasa_sanal", "POST", yeni.slice(i, i + 200), { Prefer:"return=representation" }); if(Array.isArray(r)) eklenen.push(...r); }
  return { taranan:C.length, bist:B.length, nasdaq:N.length, yeni:yeni.length, eklenen }; }

/* ---------- sonuclandirma: 15 dakikalik mumlarla once hangisine degdi ---------- */
async function sonuclandir(masraf){
  const acik = await sbHepsi(`piyasa_sanal?user_id=eq.${UID}&durum=eq.acik&select=id,k,alt,giris,hedef,stop,t,son,oz`); let bitti = 0; const kapanan = {}, anlik = {};
  await havuz(acik, 5, async o => { const bist = /^BIST:/.test(o.k), nq = /^NASDAQ:/.test(o.k), bn = o.oz?.bn || (bist ? o.k.slice(5) + ".IS" : nq ? o.k.slice(7) : o.k.replace("KRIPTO:", "") + "USDT"), t0 = new Date(o.t).getTime(); let son = new Date(o.son).getTime(), s = null;
    if(TF[o.alt]?.kapanisUtc != null){ const k = new Date(t0); k.setUTCHours(kapSaat(TF[o.alt], t0), 0, 0, 0); son = Math.min(son, Math.max(k.getTime(), t0 + 3600000)); }   // v2.12: gun ici trader seans kapanisinda kapanir (eski uzun sureli islemler dahil)
    let r; if(bist || nq){ const Y = await yahoo(bn, "60m", null, t0 - 3600000); r = Y.t.map((t, i) => [t*1000, Y.o[i], Y.h[i], Y.l[i], Y.c[i]]).filter(m => m[0] >= t0); }
    else if(o.alt === "rd" || o.oz?.cikis === "isik"){ r = []; let bas0 = t0; for(let sy = 0; sy < 2; sy++){ const p0 = await jget(`${BN}/api/v3/klines?symbol=${bn}&interval=5m&startTime=${bas0}&limit=1000`); if(!Array.isArray(p0) || !p0.length) break; r.push(...p0); if(p0.length < 1000) break; bas0 = +p0[p0.length - 1][0] + 300000; } r = r.filter(m => Date.now() - +m[0] >= 300000); }   // v6.9: isik cikisi her yerde ayni cozunurlukte (5 dk, kapanmis mum)
    else r = await jget(`${BN}/api/v3/klines?symbol=${bn}&interval=15m&startTime=${t0}&limit=1000`);
    let st = +o.stop, tepe = +o.giris, kilit = false; const iz = o.oz?.iz, guv = !(st > 0) || st >= +o.giris; if(guv) st = +o.giris*.75;   // v2.4: bozuk (negatif) stoplu eski islemler icin %25 guvenlik stopu
    if(o.alt === "rd" || o.oz?.cikis === "isik"){ const S = isikBas(+o.giris); for(const m of (r || [])){ const t = +m[0]; if(t >= son) break; const c = isikAdim(S, m); if(c){ s = { ...c, ct:t }; break; } } }   // v6.8 tek cikis motoru (PC isigi ve oto takiple ayni)
    else for(const m of (r || [])){ const t = +m[0]; if(t >= son) break; if(+m[3] <= st){ s = { cikis:st, neden:kilit ? "kâr kilidi (başa baş)" : iz && st > +o.giris ? "iz süren stop (kârda)" : iz && st > +o.stop ? "iz süren stop" : guv ? "zarar kes (güvenlik stopu)" : "zarar kes", ct:t }; break; } if(+m[2] >= +o.hedef){ s = { cikis:+o.hedef, neden:"hedef", ct:t }; break; }
      if(iz){ tepe = Math.max(tepe, +m[2]); st = Math.max(st, iz.y ? tepe*(1 - iz.y) : tepe - iz.m*iz.atr); }
      else if(TF[o.alt] && !guv && +m[2] >= +o.giris + .6*(+o.hedef - +o.giris)){ const bb = +o.giris*(1 + (o.oz?.masraf ?? (bist ? MASRAF_BIST : masraf))/100); if(bb > st){ st = bb; kilit = true; } } }
    if(!s && Date.now() > son && r?.length){ const z = r.filter(m => +m[0] < son).pop() || r[r.length - 1]; s = { cikis:+z[4], neden:"süre doldu", ct:son }; }
    if(!s){ const z = (r || []).filter(m => +m[0] < Date.now()).pop(); if(z) anlik[o.id] = { f:+z[4], pnl:+((+z[4]/o.giris - 1)*100).toFixed(2), son:new Date(o.son).getTime() }; return; } const brut = (s.cikis/o.giris - 1)*100;
    const net = +(brut - (o.oz?.masraf ?? (bist ? MASRAF_BIST : masraf))).toFixed(4); await sb(`piyasa_sanal?id=eq.${o.id}`, "PATCH", { durum:"kapali", cikis:s.cikis, neden:s.neden, ct:new Date(s.ct).toISOString(), net }, { Prefer:"return=minimal" }); kapanan[o.id] = { net, ct:s.ct, neden:s.neden, cikis:s.cikis, m:+(brut - net).toFixed(4) }; bitti++; });
  return { acik:acik.length, bitti, kapanan, anlik }; }

/* ---------- SANAL KASALAR (her biri 50.000 TL; bakiye 1.000 TL altina inerse yeni tur 50.000 TL — sinirsiz tecrube) ----------
   v2.4 (Claude, 26 Kasim 2026, 1 haftalik tecrube raporundan):
     - piyango kasasi ayida kilitliydi (kripto piyangoda gecerli ayar 0, BIST piyangonun 5 ayarinin 5'i de "sadece yukselis trendi") ->
       yeni "Piyango · dipten donus" stratejileri (kripto 1 hafta + BIST 2 hafta, buyuk hedef) + her piyango stratejisinde en az bir trend sartsiz ayar
     - birlikte hareket eden buyuk coinler (BTC/ETH/SOL/XRP/BNB...): her kasada ayni anda en fazla 1 (20 Kasim'da kumar kasasi hepsinde ayni gun stop oldu)
     - disiplinli kasa islem basina kasanin en fazla %33'unu baglar (eskiden yarisi)
     - bolunme/yeniden fiyatlama korumasi + negatif stop korumasi (SNDKB -%16,4 hatasi)
   v2.3 kasa ayarlari (Claude, 23 Kasim 2026):
   "disiplin": sadece kendini kanitlamis stratejiler. Ayni anda en fazla 2 islem, islem basi %5 risk. (degismedi, calisiyor)
   "her"     : PIYANGO kasasi. Kripto + BIST piyango sinyalleri; artik en iyi 5 ayarin ileri testte kârli olan HEPSI sinyal verir
               (eskiden sadece 1. ayar -> neredeyse hic islem acilmiyordu). Ayni anda 5 islem, islem basi %2 risk.
               "Tum parayi bas" kurali KALDIRILDI: kanitli buyuk firsatta sadece risk 2 katina cikar (islem basi en fazla kasanin %20'si).
   "kumar"   : KUMAR kasasi. Indikator konseyi modeli. Ceyrek Kelly, islem basi en fazla %2 risk ve kasanin %15'i, ayni anda 3 islem.
               BTC dusus trendindeyken (4s fiyat < EMA50) ayni anda en fazla 2 islem ve yarim pozisyon.
   Ortak frenler (uc kasa): ust uste 3 kayip -> 24 saat yeni islem yok; kasa tepeden %15+ asagidaysa pozisyonlar yariya iner;
               zarar kesen coine ayni kasada 24 saat tekrar girilmez. */
const KASA_BAS = 50000, KASA_BATTI = 1000, SAAT = 3600000;
/* v6.8 (dis inceleme sonrasi): risk = zarar kese kadar ozkaynak kaybi. Disiplinli en sakin kasa olmali; Piyango kucuk bilet; Kumar agresif ama Kelly kalibre olana kadar kapali. */
const KASA_AYAR = { disiplin:{ risk:1, maks:5, payTavan:.25, butce:5, gunZarar:2, denemeMaks:2, ad:"Disiplinli" },   // v5.2: 15 gunluk BIST swinglerinde 2 yer hep doluydu
                    her:{ risk:.75, maks:8, ad:"Piyango", buyukKat:2, payTavan:.1, tavan:.1, butce:5, gunZarar:3, denemeMaks:4, makro:false },
                    // v6.0 kumar: adi ustunde risk alir (daha cok islem, kisa vadeli kirilim/model sinyalleri) ama intihar etmez: islem basi %3 risk, toplam risk butcesi %15, frenler gecerli
                    kumar:{ risk:1.5, maks:4, ad:"Kumar", kelly:0, payTavan:.2, tavan:.2, ayiMaks:3, ayiKat:.75, butce:6, gunZarar:3, denemeMaks:3, makro:false },
                    trader:{ risk:1.5, maks:3, payTavan:.33, butce:6, gunMaks:6, gunHedef:2, gunZarar:1.5, ad:"Trader" },
                    karma:{ risk:2.5, maks:5, payTavan:.25, butce:12, gunZarar:2.5, ad:"Ana kasa (karma)" } };   // v2.12: disiplinli (swing) + trader (gun ici) + aktif ogrenen model; "nihai bot" adayi
const bmK = x => String(x.k).replace("KRIPTO:", "") + "/" + x.alt + (x.deneme ? "*" : "");
const BUYUK = /^KRIPTO:(BTC|ETH|SOL|XRP|BNB|ADA|DOGE|TRX|LTC|AVAX|LINK|DOT|BCH|SUI|TON|XLM|HBAR)$/;   // birlikte hareket eden buyukler: kasa basina ayni anda 1
const FREN = { seri:3, seriSaat:24, dusus:.15, dususKat:.5, sogukSaat:24 };
// canli kanit: ayarin KENDISINE gore (surum/sira degil). Egitim ayni ayari tekrar secerse gecmis canli sonuclari birikmeye devam eder.
async function canliKanit(A){ const t0 = new Date(Date.now() - 45*86400000).toISOString();
  const L = await sbHepsi(`piyasa_sanal?user_id=eq.${UID}&durum=eq.kapali&t=gte.${t0}&select=id,alt,net,t,oz`), k = {};
  for(const tf of Object.keys(TF)){ let en = null; (A[tf]?.ilk5 || []).forEach((a, i) => { const pk = ayarKimlik(tf, a.P), X = L.filter(x => x.oz?.pk === pk), n = X.length, ort = n ? X.reduce((t, x) => t + +x.net, 0)/n : 0;
      const gun = new Set(X.map(x => String(x.t).slice(0, 10))).size; a.canli = { n, ort:+ort.toFixed(3), isabet:n ? +(X.filter(x => +x.net > 0).length/n).toFixed(3) : null, gun };
      const sd = n > 1 ? Math.sqrt(X.reduce((t, x) => t + (+x.net - ort)**2, 0)/(n - 1)) : 0, tst = sd ? ort/sd*Math.sqrt(n) : 0; a.canli.t = +tst.toFixed(2);
      // v4.1 asiri uydurma korumasi: onlarca ayar ayni anda denendigi icin sans eseri iyi gorunen olur; kanit icin t >= 2 (yaklasik %97,5 guven) aranir
      if(n >= 30 && gun >= 4 && ort > .1 && tst >= 2 && (!en || ort > en.ort)) en = { i, n, ort, t:+tst.toFixed(2) }; }); if(en) k[tf] = en; }
  return k; }
function kasaYeni(){ return { tur:1, bas:KASA_BAS, bakiye:KASA_BAS, acik:[], turlar:[], egri:[{ t:Date.now(), b:KASA_BAS }], islem:0, kazan:0, tepe:KASA_BAS, maxDus:0 }; }
function kasaIsle(K, kapanan, adaylar, O, ort = {}){ if(!process.env.ESKI_KASA) return K;   // v6.94 (3 Ara 2026): eski sanal kasalar emekli; yerine Bay Pipo (bot/baypipo.js, 10.000 TL, Burak'in Midas kurallari)
 const simdi = ort.simdi || Date.now(), ayi = ort.rejim === 2; K.v69 = K.v69 || { t:simdi, bakiye:+(+K.bakiye).toFixed(2) };   // v6.9 yeni kurallarin baslangic cizgisi
  // 1) kapanan islemler
  const kal = []; K.soguk = K.soguk || {}; K.seri = K.seri || 0;
  for(const p of K.acik){ const c0 = kapanan[p.id]; if(!c0){ kal.push(p); continue; }
    if(c0.ct && p.t && c0.ct < p.t - 60000){ K.acik = K.acik; (K.gecmis = K.gecmis || []).push({ id:p.id, k:p.k, alt:p.alt, para:p.para, tur:K.tur, net:0, kz:0, neden:"kasa girmeden kapanmış: iptal", t:p.t, ct:c0.ct }); continue; }   // v6.9 exit < filled kaydi reddedilir
    const c = p.g > 0 && c0.cikis > 0 ? { ...c0, net:+((c0.cikis/p.g - 1)*100 - (c0.m ?? 0)).toFixed(4) } : c0;   // v6.8: kasa kendi alis fiyatindan hesaplar (sinyalin eski girisinden kar devralmaz)
    K.bakiye += p.para*c.net/100; K.islem++; (K.gecmis = K.gecmis || []).push({ id:p.id, k:p.k, alt:p.alt, ai:p.ai, para:p.para, not:p.not, tur:K.tur, net:c.net, kz:+(p.para*c.net/100).toFixed(2), neden:c.neden, t:p.t, ct:c.ct }); if(c.net > 0) K.kazan++; K.egri.push({ t:c.ct, b:+K.bakiye.toFixed(2) }); K.tepe = Math.max(K.tepe, K.bakiye); K.maxDus = Math.max(K.maxDus, 1 - K.bakiye/K.tepe);
    if(c.net > 0) K.seri = 0; else { K.seri++; if(K.seri >= FREN.seri){ K.fren = (c.ct || simdi) + FREN.seriSaat*SAAT; K.seri = 0; } }
    if(c.net <= 0 && /zarar/.test(c.neden || "")) K.soguk[p.k] = (c.ct || simdi) + FREN.sogukSaat*SAAT; }
  K.acik = kal; for(const k in K.soguk) if(K.soguk[k] < simdi) delete K.soguk[k];
  // 2) batti mi? yeni tur
  if(K.bakiye < KASA_BATTI && !K.acik.length){ K.turlar.push({ tur:K.tur, bas:K.bas, son:+K.bakiye.toFixed(2), islem:K.islem, kazan:K.kazan, bitis:Date.now(), neden:"battı" }); K.tur++; K.bakiye = KASA_BAS; K.bas = KASA_BAS; K.islem = 0; K.kazan = 0; K.tepe = KASA_BAS; K.maxDus = 0; K.seri = 0; K.fren = 0; K.soguk = {}; K.egri.push({ t:Date.now(), b:KASA_BAS, yeniTur:K.tur }); }
  // 3) yeni girisler (frenler)
  if(O.ad === "Piyango" && adaylar.length) console.log(`piyango kasa: fren ${K.fren && K.fren > simdi ? "VAR" : "yok"} · seri ${K.seri} · acik ${K.acik.length} · bakiye ${Math.round(K.bakiye)} · tepe ${Math.round(K.tepe)}`);
  if(K.fren && K.fren > simdi){ K.durum = `fren: üst üste ${FREN.seri} kayıp, ${new Date(K.fren).toLocaleString("tr-TR", { timeZone:"Europe/Istanbul", hour:"2-digit", minute:"2-digit", day:"2-digit", month:"2-digit" })} saatine kadar yeni işlem yok`; return kasaSon(K); }
  // v6.11 OZKAYNAK FRENI: acik pozisyonlar kasanin kendi alisindan guncel fiyatla degerlenir. Fiyati olmayan acik pozisyon varsa yeni risk acilmaz.
  const AN = ort.anlik || {}; let acikKz = 0, fiyatsiz = 0; for(const p of K.acik){ const a = AN[p.id], f = a?.f; if(!(f > 0)){ if(ort.anlik) fiyatsiz++; continue; } acikKz += p.para*((p.g > 0 ? f/p.g - 1 : (a.pnl || 0)/100)); }
  const oz = K.bakiye + acikKz, gun0 = new Date(simdi + 3*3600000).toISOString().slice(0, 10); if(K.gunBas?.gun !== gun0) K.gunBas = { gun:gun0, e:+oz.toFixed(2) }; K.tepeE = Math.max(K.tepeE || K.tepe || oz, oz); K.oz = { e:+oz.toFixed(2), acikKz:+acikKz.toFixed(2), gunBas:K.gunBas.e, tepe:+K.tepeE.toFixed(2), t:simdi };
  if(fiyatsiz){ K.durum = `${fiyatsiz} açık pozisyonun güncel fiyatı yok: yeni işlem yok`; return kasaSon(K); }
  if(O.gunZarar && oz <= K.gunBas.e*(1 - O.gunZarar/100)){ K.durum = `günlük kayıp limiti (açık zarar dahil ${Math.round(oz - K.gunBas.e)} ₺, %${((oz/K.gunBas.e - 1)*100).toFixed(1)}): bugün yeni işlem yok`; return kasaSon(K); }
  const dususte = oz < K.tepeE*(1 - FREN.dusus), maks = ayi && O.ayiMaks ? Math.min(O.maks, O.ayiMaks) : O.maks;
  let kat = 1; if(dususte) kat *= FREN.dususKat; if(ayi && O.ayiKat) kat *= O.ayiKat; if(O.makro !== false && ort.makroKat) kat *= ort.makroKat;
  // v4.1 gunluk disiplin (trader): gunde en fazla N islem, gunluk hedefe ulasinca ya da gunluk kayip limitinde o gun durur
  const bugun = new Date(simdi + 3*3600000).toISOString().slice(0, 10), gunOf = t => new Date((t || 0) + 3*3600000).toISOString().slice(0, 10);
  const bugunAcilan = (K.acik || []).concat(K.gecmis || []).filter(p => gunOf(p.t) === bugun).length, bugunKz = (K.gecmis || []).filter(g => gunOf(g.ct) === bugun).reduce((t, g) => t + (g.kz || 0), 0);
  K.gun = { tarih:bugun, islem:bugunAcilan, kz:+bugunKz.toFixed(2) };
  if(O.gunHedef && bugunKz >= K.bakiye*O.gunHedef/100){ K.durum = `günlük hedef tamam (+${Math.round(bugunKz)} ₺): bugünlük yeter, yarın devam`; return kasaSon(K); }
  if(false && O.gunZarar && bugunKz <= -K.bakiye*O.gunZarar/100){ K.durum = `günlük kayıp limiti (${Math.round(bugunKz)} ₺): bugün yeni işlem yok`; return kasaSon(K); }
  if(O.makro !== false && ort.makroKat && ort.makroKat !== 1) K.durumMakro = ort.makroNot || "";
  K.durum = [dususte ? `kasa (açık zarar dahil) tepeden %${Math.round((1 - oz/K.tepeE)*100)} aşağıda: yarım pozisyon` : "", ayi && O.ayiMaks ? `BTC düşüş trendinde: en fazla ${maks} işlem${O.ayiKat ? ", yarım pozisyon" : ""}` : ""].filter(Boolean).join(" · ") || "normal";
  const acikRisk = () => K.acik.reduce((t, p) => t + (p.risk ?? p.para*.03), 0);
  const ele = {}, E = n => { ele[n] = (ele[n] || 0) + 1; };
  for(const x0 of adaylar){ const g = ort.fiyat ? ort.fiyat(x0) : x0.giris; if(!(g > 0)){ E("taze fiyat yok"); continue; }
    const x = x0.tekrar ? { ...x0, stop:x0.alt === "rd" ? g*ISIK.stop : x0.stop*g/x0.giris, hedef:x0.alt === "rd" ? g*100 : x0.hedef*g/x0.giris } : x0;   // v6.11: gec kabulde boyut, kopyanin NIHAI stopuyla hesaplanir
    if(g <= x.stop){ E("fiyat stopun altinda"); continue; } if(x.hedef > 0 && g >= x.hedef){ E("hedef gecmis"); continue; }
    if(K.acik.length >= maks || K.acik.some(p => p.k === x.k) || (K.soguk[x.k] || 0) > simdi){ E("dolu/ayni/soguk"); continue; }
    if(O.gunMaks && K.acik.concat(K.gecmis || []).filter(p => gunOf(p.t) === bugun).length >= O.gunMaks){ K.durum = `bugün ${O.gunMaks} işlem yapıldı: günlük sınır`; break; }
    if(x.agirlik != null && x.agirlik < .5) continue;
    if(ort.kor && K.acik.some(p => (ort.kor(p.k, x.k) ?? 0) >= .8)) { E("kor"); continue; }   // v4.3 acik bir islemle cok benzer hareket ediyorsa (30 gunluk korelasyon >= 0,8) ayni riski iki kez alma
    if(x.deneme && K.acik.filter(p => p.deneme).length >= (O.denemeMaks || 2)) { E("deneme kotasi"); continue; }
    if(BUYUK.test(x.k) && K.acik.some(p => BUYUK.test(p.k))) { E("buyuk"); continue; }
    if(O.pazarMaks && K.acik.filter(p => String(p.k).split(":")[0] === String(x.k).split(":")[0]).length >= O.pazarMaks) continue;   // v3.2 risk: ayni piyasada yigilma olmasin
    const kay = Math.max(.005, 1 - x.stop/g) + .005, kullan = K.acik.reduce((t, p) => t + p.para, 0), bos = K.bakiye - kullan;
    const riskPara = K.bakiye*O.risk/100/kay; let para = Math.min(bos, K.bakiye*(O.payTavan || 1/O.maks), riskPara), not = "";
    if(O.kelly && x.oz?.p && !x.deneme){ const R = Math.max(.3, (x.hedef/x.giris - 1)/Math.max(.005, 1 - x.stop/x.giris)), f = x.oz.p - (1 - x.oz.p)/R; if(f <= 0) continue;
      para = Math.min(bos, riskPara, K.bakiye*Math.min(O.tavan, f*O.kelly)); not = `olasılık %${Math.round(x.oz.p*100)}`; }
    if(O.buyukKat && x.buyuk){ para = Math.min(bos, riskPara*O.buyukKat, K.bakiye*O.tavan); not = "kanıtlı büyük fırsat: 2 kat risk"; }
    para *= kat; if(kat < 1) not = (not ? not + " · " : "") + "yarım pozisyon";
    if(x.deneme){ const dk = x.denemeKat || .25; para *= dk; not = (not ? not + " · " : "") + `deneme (henüz kanıtsız) · ${dk >= .5 ? "yarım" : "çeyrek"} pozisyon${x.denemeNot ? " · " + x.denemeNot : ""}`; }
    if(x.agirlik != null && x.agirlik !== 1){ para *= Math.min(1.5, x.agirlik); not = (not ? not + " · " : "") + `${x.kaynak || "kaynak"} ağırlığı ×${x.agirlik.toFixed(2)}`; }
    // v4.1 risk butcesi: acik islemlerin zarar kese kadar toplam riski kasanin %butce'sini gecmez
    if(O.butce){ const bos2 = K.bakiye*O.butce/100 - acikRisk(); if(bos2 <= 0) break; para = Math.min(para, bos2/kay); }
    para = Math.min(para, bos, K.bakiye*(O.payTavan ?? O.tavan ?? 1/O.maks)*(x.buyuk && O.buyukKat ? 2 : 1));   // v6.8: butun carpanlardan sonra son tavan
    if(para < 10){ E("para<10"); continue; } K.acik.push({ id:x.id, k:x.k, alt:x.alt, ai:x.ai, g:+g.toPrecision(8), ...(x.tekrar ? { tekrar:true } : {}), para:+para.toFixed(2), risk:+(para*kay).toFixed(2), t:Date.now(), not, ...(x.kaynak ? { kaynak:x.kaynak } : {}), ...(x.deneme ? { deneme:true } : {}) }); }
  if(O.ad === "Piyango" && adaylar.length) console.log(`piyango eleme: ${JSON.stringify(ele)}`);
  K.huni = { t:simdi, aday:adaylar.length, ele, kabul:K.acik.filter(p => simdi - p.t < 60000).length };   // v6.9: aday -> elenme nedeni -> kabul sayilari
  return kasaSon(K); }
function kasaSon(K){ K.egri = K.egri.slice(-3000); K.gecmis = (K.gecmis || []).slice(-1000); return K; }


/* ---------- v2.5 BIST GIRIS SINYALI + FIRSAT LISTESI ----------
   Makro veriler otomatik cekilemiyor: Claude her TUFE / PPK sonrasi bu satiri gunceller. */
const MAKRO = { faiz:36, enflasyon:29.77, enfAy:"2026-10", sonKarar:"indirim", kararTarih:"2026-10-22", sonrakiKarar:"2026-12-10" };
const emaS = (a, n) => { const k = 2/(n + 1), o = []; for(let i = 0; i < a.length; i++) o.push(i ? a[i]*k + o[i-1]*(1 - k) : a[i]); return o; };
const gunMap = R => { const m = new Map(); R.t.forEach((t, i) => m.set(Math.floor(t/86400), R.c[i])); return m; };
const gunBul = (m, t) => { const g = Math.floor(t/86400); for(let j = 0; j < 6; j++){ const v = m.get(g - j); if(v) return v; } return null; };
const yz = (v, d = 1) => (v >= 0 ? "+" : "") + (v*100).toFixed(d) + "%";
async function bistSinyal(RJB){ if(!RJB?.R?.c?.length) return null;
  const X = RJB.R, U = kapaliMumlar(await yahoo("TRY=X", "1d", "5y")), um = gunMap(U);
  const usd = [], tt = []; X.t.forEach((t, i) => { const k = gunBul(um, t); if(k){ usd.push(X.c[i]/k); tt.push(t); } });
  const n = usd.length; if(n < 260) return null;
  const u50 = emaS(usd, 50)[n - 1], u200 = emaS(usd, 200)[n - 1], son = usd[n - 1], uc3 = son/usd[n - 64] - 1;
  const kurYil = Math.pow(U.c[U.c.length - 1]/U.c[U.c.length - 21], 252/20) - 1;
  let banka = null; try{ const BK = kapaliMumlar(await yahoo("XBANK.IS", "1d", "6mo")), bm = gunMap(BK), xm = gunMap(X), tS = X.t[X.t.length - 1], t0 = X.t[X.t.length - 21];
    const a = gunBul(bm, tS)/gunBul(xm, tS), b = gunBul(bm, t0)/gunBul(xm, t0); if(isFinite(a/b)) banka = a/b - 1; }catch(e){ console.log("XBANK alinamadi:", e.message); }
  let dip = Infinity, dipT = 0; for(let i = Math.max(0, n - 1300); i < n; i++) if(usd[i] < dip){ dip = usd[i]; dipT = tt[i]; }
  const reel = MAKRO.faiz - MAKRO.enflasyon;
  const M = [
    { ad:"Merkez Bankası faiz indiriyor", ok:MAKRO.sonKarar === "indirim", deger:`son karar ${MAKRO.sonKarar} (${MAKRO.kararTarih}) · faiz %${MAKRO.faiz} · sıradaki ${MAKRO.sonrakiKarar}` },
    { ad:"Faiz borsaya rakip olmaktan çıkıyor (faiz − enflasyon ≤ 5 puan)", ok:reel <= 5, deger:`%${MAKRO.faiz} − %${MAKRO.enflasyon} = ${reel.toFixed(1)} puan` },
    { ad:"Dolar bazında kısa trend yukarı (50 günlük ortalama üstü)", ok:son > u50, deger:`${son.toFixed(1)} $ · ortalama ${u50.toFixed(1)} $` },
    { ad:"Dolar bazında ana trend yukarı (200 günlük ortalama üstü)", ok:son > u200, deger:`ortalama ${u200.toFixed(1)} $` },
    { ad:"Dolar bazında son 3 ay artıda", ok:uc3 > 0, deger:yz(uc3) },
    { ad:"Bankalar endeksten güçlü (son 20 gün)", ok:banka != null && banka > 0, deger:banka == null ? "veri yok" : yz(banka) },
    { ad:"Kur sakin (dolar/TL artışı enflasyonun altında)", ok:kurYil*100 < MAKRO.enflasyon, deger:`son 20 gün yıllık ${yz(kurYil, 0)}` } ];
  const puan = M.filter(m => m.ok).length, karar = puan >= 5 ? "GİR" : puan >= 3 ? "HAZIRLAN" : "BEKLE";
  return { puan, maks:M.length, karar, M, usd:+son.toFixed(1), dip:+dip.toFixed(1), dipT:dipT*1000, kur:+U.c[U.c.length - 1].toFixed(2), makro:MAKRO, t:Date.now() }; }
// Firsat listesi: yukselis trendinde (ya da endeksten guclu) olup saglikli geri cekilmede olan hisseler; hedef = yakin direnc, stop = son dip
async function bistFirsat(ctx){ const X = ctx.RJB?.R; if(!X?.c?.length) return []; const B = await bistListe(), xm = gunMap(X);
  const L = await havuz(B, 4, async x => { const ka = x.bn + "1d300"; ctx.onb[ka] = ctx.onb[ka] || mumlar({ pazar:"bist", iv:"1d" }, x, 300); let R; try{ R = await ctx.onb[ka]; }catch(e){ return null; }
    if(!R || R.c.length < 220 || sicrama(R) || Date.now() - R.kap[R.kap.length - 1] > 4*86400000) return null;
    const n = R.c.length, c = R.c[n - 1], e50a = emaS(R.c, 50), e50 = e50a[n - 1], e200 = emaS(R.c, 200)[n - 1], r = rsi(R.c, 14)[n - 1];
    let atr = 0; for(let i = n - 14; i < n; i++) atr += Math.max(R.h[i] - R.l[i], Math.abs(R.h[i] - R.c[i-1]), Math.abs(R.l[i] - R.c[i-1])); atr /= 14;
    const h60 = Math.max(...R.h.slice(-60)), h120 = Math.max(...R.h.slice(-120)), l20 = Math.min(...R.l.slice(-20));
    const xs = gunBul(xm, R.t[n - 1]), x0 = gunBul(xm, R.t[n - 61]), gg = xs && x0 ? (c/R.c[n - 61])/(xs/x0) - 1 : 0;
    const trend = c > e200 && e50 > e200 && e50 > e50a[n - 11], geri = r >= 35 && r <= 58 && c <= e50*1.06 && c >= e200*.97;
    if(!(trend || gg > .08) || !geri) return null;
    // hedef: en yakin direnc (20/40/60 gunluk tepelerden %6+ yukaridaki ilki, en fazla %30); uzak zirve ikinci hedef
    const stop = l20 - .5*atr, hedef = [20, 40, 60].map(k => Math.max(...R.h.slice(-k))).filter(h => h >= c*1.06).sort((x, y) => x - y)[0], hedef2 = Math.max(h120, h60);
    if(!hedef || hedef > c*1.3 || !(stop > 0) || stop >= c || 1 - stop/c > .12) return null;
    const rr = (hedef - c)/(c - stop); if(rr < 1.5) return null;
    const neden = [trend ? "yükseliş trendinde (50 > 200 günlük)" : null, gg > 0 ? `son 3 ayda endeksten ${yz(gg, 0)} güçlü` : null, `RSI ${Math.round(r)} · 50 günlüğe geri çekilmiş`, x.fk > 0 && x.fk < 12 ? `F/K ${x.fk.toFixed(1)}` : null].filter(Boolean);
    return { k:"BIST:" + x.kod, kod:x.kod, fiyat:+c.toFixed(2), hedef:+hedef.toFixed(2), hedef2:+hedef2.toFixed(2), stop:+stop.toFixed(2), pot:+((hedef/c - 1)*100).toFixed(1), pot2:+((hedef2/c - 1)*100).toFixed(1), zarar:+((1 - stop/c)*100).toFixed(1), rr:+rr.toFixed(2), rsi:Math.round(r), gg:+(gg*100).toFixed(1), fk:x.fk > 0 ? +x.fk.toFixed(1) : null, neden }; });
  const sk = f => f.rr*(1 + Math.max(0, f.gg)/100);
  return L.filter(Boolean).sort((a, b) => sk(b) - sk(a)).slice(0, 8); }


/* ---------- v2.6 KRIPTO ve NASDAQ PIYASA SINYALLERI (BIST karti ile ayni mantik) ---------- */
// ABD makro (otomatik cekilemiyor, Claude gunceller): Fed'in yonu
const MAKRO_ABD = { fed:"artirim", fedNot:"sıcak enflasyon verisi sonrası Aralık'ta faiz artırımı bekleniyor", tarih:"2026-11-27" };
const sinyalKarar = (M, gir, haz) => { const puan = M.filter(m => m.ok).length; return { puan, maks:M.length, karar:puan >= gir ? "GİR" : puan >= haz ? "HAZIRLAN" : "BEKLE" }; };
async function kriptoSinyal(ctx){ const B = kapaliMumlar(await klines("BTCUSDT", "1d", 400)), n = B.c.length; if(n < 250) return null;
  const e50 = emaS(B.c, 50)[n - 1], e200 = emaS(B.c, 200)[n - 1], c = B.c[n - 1], r30 = c/B.c[n - 31] - 1;
  // genislik: en hacimli 30 coinin kaci 50 gunlugun ustunde
  const L = (ctx.C || []).filter(x => x.kod !== "BTC").slice(0, 30); let ust = 0, say = 0;
  await havuz(L, 6, async x => { const R = kapaliMumlar(await klines(x.bn, "1d", 150)); if(R.c.length < 80 || sicrama(R)) return; say++; if(R.c[R.c.length - 1] > emaS(R.c, 50)[R.c.length - 1]) ust++; });
  let fg = null; try{ const j = await jget("https://api.alternative.me/fng/?limit=1", 2); fg = { v:+j.data[0].value, ad:j.data[0].value_classification }; }catch(e){ console.log("korku endeksi alinamadi:", e.message); }
  const gen = say ? ust/say : null;
  const M = [
    { ad:"BTC kısa trend yukarı (50 günlük ortalama üstü)", ok:c > e50, deger:`${Math.round(c).toLocaleString("tr-TR")} $ · ortalama ${Math.round(e50).toLocaleString("tr-TR")} $` },
    { ad:"BTC ana trend yukarı (200 günlük ortalama üstü)", ok:c > e200, deger:`ortalama ${Math.round(e200).toLocaleString("tr-TR")} $` },
    { ad:"BTC son 30 gün artıda", ok:r30 > 0, deger:yz(r30) },
    { ad:"Piyasa geneli güçlü (büyük coinlerin yarısından fazlası yükselişte)", ok:gen != null && gen > .5, deger:gen == null ? "veri yok" : `${ust}/${say} coin 50 günlüğün üstünde` },
    { ad:"Aşırı korku bitti (korku-açgözlülük endeksi ≥ 25)", ok:fg != null && fg.v >= 25, deger:fg ? `${fg.v} · ${fg.ad}` : "veri yok" },
    { ad:"Fed faiz indiriyor ya da sabit", ok:MAKRO_ABD.fed !== "artirim", deger:MAKRO_ABD.fedNot } ];
  return { ...sinyalKarar(M, 4, 3), M, btc:Math.round(c), fg, makro:MAKRO_ABD, t:Date.now() }; }
async function nasdaqSinyal(){ const Q = kapaliMumlar(await yahoo("QQQ", "1d", "2y")), n = Q.c.length; if(n < 220) return null;
  const e50 = emaS(Q.c, 50)[n - 1], e200 = emaS(Q.c, 200)[n - 1], c = Q.c[n - 1], r3 = c/Q.c[n - 64] - 1;
  let vix = null, vixOrt = null, tnx = null, tnx20 = null;
  try{ const V = kapaliMumlar(await yahoo("^VIX", "1d", "6mo")); vix = V.c[V.c.length - 1]; vixOrt = V.c.slice(-20).reduce((a, b) => a + b, 0)/20; }catch(e){ console.log("VIX alinamadi:", e.message); }
  try{ const T = kapaliMumlar(await yahoo("^TNX", "1d", "6mo")); tnx = T.c[T.c.length - 1]; tnx20 = T.c[T.c.length - 21]; }catch(e){ console.log("10 yillik faiz alinamadi:", e.message); }
  const M = [
    { ad:"NASDAQ kısa trend yukarı (QQQ 50 günlük üstü)", ok:c > e50, deger:`${c.toFixed(2)} $ · ortalama ${e50.toFixed(2)} $` },
    { ad:"NASDAQ ana trend yukarı (QQQ 200 günlük üstü)", ok:c > e200, deger:`ortalama ${e200.toFixed(2)} $` },
    { ad:"Son 3 ay artıda", ok:r3 > 0, deger:yz(r3) },
    { ad:"Korku düşük (VIX 20'nin altında)", ok:vix != null && vix < 20, deger:vix == null ? "veri yok" : `VIX ${vix.toFixed(1)}` },
    { ad:"Korku azalıyor (VIX kendi 20 günlük ortalamasının altında)", ok:vix != null && vix < vixOrt, deger:vix == null ? "veri yok" : `ortalama ${vixOrt.toFixed(1)}` },
    { ad:"10 yıllık ABD faizi son 1 ayda düşüyor", ok:tnx != null && tnx < tnx20, deger:tnx == null ? "veri yok" : `%${tnx.toFixed(2)} (1 ay önce %${tnx20.toFixed(2)})` },
    { ad:"Fed faiz indiriyor ya da sabit", ok:MAKRO_ABD.fed !== "artirim", deger:MAKRO_ABD.fedNot } ];
  return { ...sinyalKarar(M, 5, 3), M, qqq:+c.toFixed(2), vix:vix && +vix.toFixed(1), makro:MAKRO_ABD, t:Date.now() }; }


/* ---------- v2.7 IHALE AVCISI: Milli Emlak (Hazine) tasinmaz satis ihaleleri ----------
   e-Devlet'teki herkese acik liste; gunde 1 kez, istekler arasinda bekleyerek okunur. Detay (ada/parsel, m2, bedel, teminat, ihale tarihi)
   sadece ilgilenilen iller icin cekilir. ilan.gov.tr ve UYAP bot erisimini engelledigi icin uygulamada kisayol olarak durur. */
const IHALE_ILLER = ["Kırklareli", "Edirne", "Tekirdağ", "İstanbul", "Çanakkale"];
const enSayi = v => v == null ? null : (isFinite(+String(v).replace(/,/g, "")) ? +String(v).replace(/,/g, "") : null);   // detay sayfasi: 10400.38
const trSayi = v => { const x = String(v || "").replace(/[^\d,.-]/g, ""); if(!x || x === "-") return null; return +x.replace(/\./g, "").replace(",", "."); };
// v2.9.2: oturum yardimcilari ayrildi; detay her ilan icin (kademeli: her calismada en fazla ~250 yeni detay, liste sirasi oturuma gore degistigi icin detay il/ilce ile dogrulanir)
const ME_U = "https://www.turkiye.gov.tr/csb-tasinmaz-satis-ilanlari-ihaleye-cikanlar";
function meOturum(){ const U = ME_U, C = {};
  const al = async (u, d = 0) => { const r = await fetch(u, { redirect:"manual", headers:{ "User-Agent":UA.headers["User-Agent"], "Accept-Language":"tr-TR,tr;q=0.9", Referer:U, Cookie:Object.entries(C).map(([k, v]) => k + "=" + v).join("; ") } });
    for(const c of r.headers.getSetCookie?.() || []){ const kv = c.split(";")[0], i = kv.indexOf("="); C[kv.slice(0, i).trim()] = kv.slice(i + 1); }
    if(r.status >= 300 && r.status < 400 && r.headers.get("location") && d < 3) return al(new URL(r.headers.get("location"), u).href, d + 1);
    if(!r.ok) throw new Error("milli emlak " + r.status); return r.text(); };
  return { U, C, al }; }
const meTemiz = h => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const meSatirlar = t => (t.match(/<tr[\s\S]*?<\/tr>/g) || []).map(tr => { const td = (tr.match(/<td[\s\S]*?<\/td>/g) || []); if(td.length < 8) return null;
    const ref = (tr.match(/ref_no=([A-Za-z0-9+/=]+)/) || [])[1]; let no = null; try{ no = ref ? Buffer.from(ref, "base64").toString("utf8").replace(/\D/g, "") : null; }catch(e){}
    const idx = +((tr.match(/index=(\d+)/) || [])[1] ?? -1), c = td.map(meTemiz);
    return { no, cins:c[0], imar:c[2], il:c[3], ilce:c[4], mah:c[5], m2:trSayi(c[6]), fiyat:trSayi(c[7]), idx, resim:!!ref }; }).filter(Boolean);
const meAnahtar = x => x.no || `${x.il}|${x.ilce}|${x.mah}|${x.fiyat}`;
const meDolu = D => !!(D && (D.ada || D.parsel || D.tarih || D.bedel));
let ME_ORNEK = 0;
const meKucuk = v => String(v || "").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();
function meDetay(d){ { const i = d.indexOf("Taşınmaz Bilgileri"); if(i >= 0) d = d.slice(i); } const g = re => (d.match(re) || [])[1]?.trim() || null, apa = d.match(/Pafta \/ Ada \/ Parsel\s*([^/]*?)\s*\/\s*([\w.]+)\s*\/\s*([\w.]+)/), kim = d.match(/İl\s+(.+?)\s+İlçe\s+(.+?)\s+Taşınmaz Numarası\s*(\d+)/);
  return { il:kim?.[1] || null, ilce:kim?.[2] || null, no:kim?.[3] || g(/Taşınmaz Numarası\s*(\d+)/), pafta:apa?.[1] || null, ada:apa?.[2] || null, parsel:apa?.[3] || null,
    m2:enSayi(g(/Taşınmaz Yüz Ölçümü\s*([\d.,]+)/)), satilacakM2:enSayi(g(/Satılacak Yüz Ölçümü\s*([\d.,]+)/)), hisse:g(/Hazine Hissesi\s*([\d./,]+)/),
    bedel:enSayi(g(/Toplam Tahmini Bedel\s*([\d.,]+)/)), teminat:enSayi(g(/Geçici Teminat Bedeli\s*([\d.,]+)/)), tarih:g(/İhale Tarihi ve Saati\s*([\d/]+(?:\s+[\d:]+)?)/),
    imar:g(/İmar Durumu\s*(\S+)/), imarOz:g(/İmar Özellik Adı\s*(.*?)\s*İmar Tarihi/), dayanak:g(/Yasal Dayanak\s*([\d /]+)/) }; }
async function milliEmlak(eskiDetay = {}){ const { U, C, al } = meOturum();
  const ilk = await al(U), top = Math.min(6000, +(((ilk.match(/Toplam\s+([\d.]+)\s+kayıttan/) || [])[1] || "0").replace(/\./g, "")));
  const liste = [], detay = {};
  const sayfa = async sf => { let t = await al(U + "?sf=" + sf), L = meSatirlar(t);
    for(let dene = 1; !L.length && dene <= 2; dene++){   // e-Devlet arada bos sayfa donebiliyor: bekle, oturumu tazele, tekrar dene
      console.log(`ihale sayfa ${sf} bos (${t.length} bayt, ${(t.match(/<title>([^<]*)/) || [])[1] || "?"}) -> tekrar ${dene}`);
      await bekle(3000 * dene); if(dene === 2){ for(const k in C) delete C[k]; await al(U); } t = await al(U + "?sf=" + sf); L = meSatirlar(t); }
    return L; };
  for(let sf = 0; sf < Math.max(top, 1); sf += 20){ const L = sf === 0 ? meSatirlar(ilk) : await sayfa(sf); await bekle(700); for(const x of L){ x.sf = sf; liste.push(x);
      const k = meAnahtar(x); if(meDolu(eskiDetay[k])){ detay[k] = eskiDetay[k]; continue; }   // onceki gunlerde okunmus detay korunur
      if(IHALE_ILLER.includes(x.il) && x.idx >= 0){ try{ const D = meDetay(meTemiz(await al(`${U}?detay=bilgisi&sf=${sf}&index=${x.idx}`))); await bekle(400);
          if(meDolu(D) && (!D.il || meKucuk(D.il) === meKucuk(x.il))) detay[k] = D;
          await al(U + "?sf=" + sf);   // oturumun liste sayfasini koru
        }catch(e){ console.log("ihale detay alinamadi:", e.message); } } }
    if(!L.length) break; }
  return { t:Date.now(), kaynak:"Milli Emlak (e-Devlet)", toplam:top, iller:IHALE_ILLER, liste, detay }; }
// eksik detaylari tamamla (tum iller): her calismada sure/adet butcesiyle; ayni ilan en fazla 3 kez denenir
async function meDetayTamamla(I, sure = 150000, maks = 250){ if(!I?.liste?.length) return 0; I.detay = I.detay || {}; I.dene = I.dene || {};
  for(const k in I.detay) if(!meDolu(I.detay[k])) delete I.detay[k];   // bos okunmuslari tekrar dene
  const eksik = new Set(I.liste.filter(x => !I.detay[meAnahtar(x)] && (I.dene[meAnahtar(x)] || 0) < 4).map(meAnahtar)); if(!eksik.size) return 0;
  const { U, al } = meOturum(), bas = Date.now(); let n = 0; const ilk = await al(U);
  for(let sf = 0; sf < Math.max(I.toplam || 0, I.liste.length) && n < maks && Date.now() - bas < sure && eksik.size; sf += 20){
    let L = []; try{ L = meSatirlar(sf ? await al(U + "?sf=" + sf) : ilk); }catch(e){ continue; } await bekle(500);
    for(const x of L){ const k = meAnahtar(x); if(!eksik.has(k) || x.idx < 0) continue; if(n >= maks || Date.now() - bas >= sure) break; I.dene[k] = (I.dene[k] || 0) + 1;
      try{ const ham = meTemiz(await al(`${U}?detay=bilgisi&sf=${sf}&index=${x.idx}`)), D = meDetay(ham); await bekle(350);
        if(meDolu(D) && (!D.il || (meKucuk(D.il) === meKucuk(x.il) && (!D.ilce || meKucuk(D.ilce) === meKucuk(x.ilce))))){ I.detay[k] = D; eksik.delete(k); n++; }
        else if(ME_ORNEK++ < 2) console.log(`ihale detay okunamadi (${x.il}/${x.ilce} sf=${sf} i=${x.idx}): ${ham.slice(ham.indexOf("Taşınmaz") >= 0 ? ham.indexOf("Taşınmaz") : 0).slice(0, 400)}`);
        await al(U + "?sf=" + sf); }catch(e){ if(ME_ORNEK++ < 2) console.log("ihale detay hata:", e.message); } } }
  return n; }

/* ---------- v2.11 Sah konseyi (istemciyle ayni kod, index.html'den tasindi) ---------- */
const kzSg = v => v > 0 ? 1 : v < 0 ? -1 : 0, kzKs = v => Math.max(-1, Math.min(1, v));
// veriyi temizle: bos kapanislari at, eksik o/h/l/v'yi doldur
function kzTemiz(R){ const o = { t:[], o:[], h:[], l:[], c:[], v:[] }; const n = R?.c?.length || 0;
  for(let i = 0; i < n; i++){ const c = +R.c[i]; if(!(c > 0)) continue; const op = +R.o?.[i] > 0 ? +R.o[i] : c, hi = Math.max(+R.h?.[i] > 0 ? +R.h[i] : c, c, op), lo = Math.min(+R.l?.[i] > 0 ? +R.l[i] : c, c, op);
    o.t.push(+R.t[i]); o.o.push(op); o.h.push(hi); o.l.push(lo); o.c.push(c); o.v.push(+R.v?.[i] > 0 ? +R.v[i] : 0); } return o; }
// son KAPANMIS mumun indeksi (canli mum her dakika oy degistirmesin)
function kzKapali(R, iv, tur){ const n = R.c.length, t = R.t[n - 1], simdi = Date.now()/1000;
  if(iv === "4h") return t + 14400 <= simdi ? n - 1 : n - 2;
  if(tur === "KRIPTO") return t + 86400 <= simdi ? n - 1 : n - 2;
  const tr = new Date((simdi + 3*3600)*1000), gunBar = Math.floor((t + 3*3600)/86400), bugun = Math.floor((simdi + 3*3600)/86400);
  if(gunBar < bugun) return n - 1; const dk = tr.getUTCHours()*60 + tr.getUTCMinutes(), kapanis = tur === "NASDAQ" ? 23*60 + 5 : 18*60 + 15;
  return dk >= kapanis || tr.getUTCDay() === 0 || tr.getUTCDay() === 6 ? n - 1 : n - 2; }
// ek indikatorler: MFI 14, CMF 20, 20 mum dibi
function kzEk(I, R){ const n = R.c.length, mfi = new Float64Array(n).fill(NaN), cmf = new Float64Array(n).fill(NaN), ll20 = new Float64Array(n).fill(NaN), tp = R.c.map((c, i) => (c + R.h[i] + R.l[i])/3);
  for(let i = 14; i < n; i++){ let p = 0, m = 0; for(let j = i - 13; j <= i; j++){ const f = tp[j]*R.v[j]; if(tp[j] > tp[j-1]) p += f; else if(tp[j] < tp[j-1]) m += f; } mfi[i] = p + m > 0 ? 100*p/(p + m) : 50; }
  for(let i = 19; i < n; i++){ let a = 0, b = 0, lo = Infinity; for(let j = i - 19; j <= i; j++){ const r = R.h[j] - R.l[j]; a += r > 0 ? ((R.c[j] - R.l[j]) - (R.h[j] - R.c[j]))/r*R.v[j] : 0; b += R.v[j]; if(R.l[j] < lo) lo = R.l[j]; } cmf[i] = b > 0 ? a/b : 0; ll20[i] = lo; }
  // v2.11: dipten baglanmis VWAP (son 60 mumun en dibinden bugune hacim agirlikli ortalama maliyet) + Stokastik RSI (14)
  const avw = new Float64Array(n).fill(NaN), srsi = new Float64Array(n).fill(NaN);
  for(let i = 60; i < n; i++){ let lo = i; for(let j = i - 59; j <= i; j++) if(R.l[j] < R.l[lo]) lo = j; let pv = 0, vv = 0; for(let j = lo; j <= i; j++){ pv += tp[j]*(R.v[j] || 1); vv += (R.v[j] || 1); } avw[i] = pv/(vv || 1); }
  const rs = I.rs; for(let i = 28; i < n; i++){ let a = Infinity, b = -Infinity; for(let j = i - 13; j <= i; j++){ if(rs[j] < a) a = rs[j]; if(rs[j] > b) b = rs[j]; } srsi[i] = b > a ? (rs[i] - a)/(b - a) : .5; }
  // v4.4 UZMAN YONTEMLERI (oylar icin seriler): Fibonacci EMA dizilimi (5..233), 150/200 gunluk SMA (Weinstein/Minervini), 144 ve 233 gunluk dogrusal regresyon kanali (egim + Pearson r + 2 sapma bandi)
  const uzE = [5, 8, 13, 21, 34, 55, 89, 144, 233].map(k => emaA(R.c, k)), smaS = k => { const o = new Float64Array(n).fill(NaN); let s = 0; for(let i = 0; i < n; i++){ s += R.c[i]; if(i >= k) s -= R.c[i - k]; if(i >= k - 1) o[i] = s/k; } return o; };
  const s50 = smaS(50), s150 = smaS(150), s200 = smaS(200), regK = k => { const eg = new Float64Array(n).fill(NaN), r = new Float64Array(n).fill(NaN), ort = new Float64Array(n).fill(NaN), sd = new Float64Array(n).fill(NaN);
    const mx = (k - 1)/2, sxx = k*(k*k - 1)/12; for(let i = k - 1; i < n; i += 1){ let sy = 0, sxy = 0, syy = 0; for(let j = 0; j < k; j++){ const y = Math.log(R.c[i - k + 1 + j]); sy += y; sxy += (j - mx)*y; syy += y*y; }
      const my = sy/k, b = sxy/sxx, vy = syy/k - my*my, a = my - b*mx; let e2 = 0; for(let j = 0; j < k; j++){ const d = Math.log(R.c[i - k + 1 + j]) - (a + b*j); e2 += d*d; }
      eg[i] = b; ort[i] = a + b*(k - 1); sd[i] = Math.sqrt(e2/k); r[i] = vy > 0 ? Math.max(-1, Math.min(1, b*Math.sqrt(sxx/k)/Math.sqrt(vy))) : 0; } return { eg, r, ort, sd }; };
  const k144 = regK(144), k233 = regK(233);
  // v4.5: kripto dongu ustalari (Mayer carpani, Pi Cycle, boga destek bandi) icin uzun ortalamalar
  const s111 = smaS(111), s140 = smaS(140), s350 = smaS(350), e147 = emaA(R.c, 147);
  // v4.9.3 HAFTALIK TEYIT: gunluk mumlar haftaliga cevrilir (o gune kadar olan veriyle, ileriye bakmadan); haftalik 10/30 ortalama, haftalik RSI(14), haftalik MACD histogrami
  const hf = (() => { const N = n, w10 = new Float64Array(N).fill(NaN), w30 = new Float64Array(N).fill(NaN), wr = new Float64Array(N).fill(NaN), wh = new Float64Array(N).fill(NaN), whO = new Float64Array(N).fill(NaN), wn = new Int32Array(N);
    const T = R.t || [], hafta = i => T[i] != null ? Math.floor((T[i]/86400 + 3)/7) : Math.floor(i/5), a = p => 2/(p + 1);
    let S = { e10:null, e30:null, e12:null, e26:null, sg:null, ag:null, al:null, onc:null, h:null, say:0 }, hid = null, kap = null;
    const adim = (S0, c) => { const S1 = { ...S0 }, st = (e, p) => e == null ? c : e + a(p)*(c - e); S1.e10 = st(S0.e10, 10); S1.e30 = st(S0.e30, 30); S1.e12 = st(S0.e12, 12); S1.e26 = st(S0.e26, 26);
      const m = S1.e12 - S1.e26; S1.sg = S0.sg == null ? m : S0.sg + a(9)*(m - S0.sg); S1.h = m - S1.sg;
      if(S0.onc != null){ const d = c - S0.onc, g = Math.max(d, 0), l = Math.max(-d, 0); S1.ag = S0.ag == null ? g : (S0.ag*13 + g)/14; S1.al = S0.al == null ? l : (S0.al*13 + l)/14; } S1.onc = c; S1.say = S0.say + 1; return S1; };
    for(let i = 0; i < N; i++){ const h = hafta(i); if(hid !== null && h !== hid){ S = adim(S, kap); } hid = h; kap = R.c[i];
      const Q = adim(S, R.c[i]); wn[i] = Q.say; if(Q.say >= 30){ w10[i] = Q.e10; w30[i] = Q.e30; wh[i] = Q.h; whO[i] = S.h ?? NaN; wr[i] = Q.al ? 100 - 100/(1 + Q.ag/Q.al) : 100; } }
    return { w10, w30, wr, wh, whO, wn }; })();
  return { mfi, cmf, ll20, avw, srsi, uzE, s50, s150, s200, k144, k233, s111, s140, s350, e147, hf }; }
const KZ_GRUP = { trend:"Trend", mom:"Momentum", hacim:"Hacim & para akışı", yapi:"Yapı & formasyon", uzman:"Uzman yöntemleri", turev:"Türev piyasa" };
// tek mumda konsey oylamasi. ayrinti=false iken sadece puan hesaplar (gecmis karne icin)
// v3.0 OGRENEN KONSEY: her indikatorun oyu, o piyasada gecmiste ne kadar ise yaradigina gore agirlik carpani alir (oneri motorunda gunde bir ogrenilir)
let KZW_SIMDI = null;
function kzOyla(I, E, R, i, BM, ayrinti){
  const c = I.c[i], a = I.atr[i]; if(!(a > 0) || i < 210) return null; const V = [], ap = a/c, f = (x, d = 2) => isFinite(x) ? (+x).toFixed(d).replace(".", ",") : "—";
  const ekle = (ad, grup, v, w, not, ops) => { v = kzKs(v); w *= (KZW_SIMDI && KZW_SIMDI[ad]) || 1; if(ops && !v) { if(ayrinti) V.push({ ad, grup, v:0, w:0, not }); return; } V.push({ ad, grup, v, w, not: ayrinti ? not : "" }); };
  // --- trend
  ekle("EMA 9 / 21", "trend", kzSg(I.e9[i] - I.e21[i]), 1, I.e9[i] > I.e21[i] ? "kısa ortalama uzunun üstünde" : "kısa ortalama uzunun altında");
  ekle("EMA 50", "trend", kzSg(c - I.e50[i]), 1, `fiyat 50'liğin ${c > I.e50[i] ? "üstünde" : "altında"} (${f((c/I.e50[i] - 1)*100, 1)}%)`);
  ekle("EMA 200", "trend", kzSg(c - I.e200[i]), 1.5, `fiyat 200'lüğün ${c > I.e200[i] ? "üstünde · ana trend boğa" : "altında · ana trend ayı"}`);
  ekle("Supertrend 10/3", "trend", I.st[i], 1.5, I.st[i] > 0 ? (I.st[i-1] < 0 ? "YENİ AL döndü" : "al modunda") : (I.st[i-1] > 0 ? "YENİ SAT döndü" : "sat modunda"));
  ekle("UT Bot", "trend", I.ut[i], 1, I.ut[i] > 0 ? (I.ut[i-1] < 0 ? "yeni al sinyali" : "fiyat iz süren stopun üstünde") : (I.ut[i-1] > 0 ? "yeni sat sinyali" : "fiyat iz süren stopun altında"));
  { const ic = i - 26, A = (I.ten[ic] + I.kij[ic])/2, B = (I.h52[ic] + I.l52[ic])/2, ust = Math.max(A, B), alt = Math.min(A, B);
    ekle("Ichimoku bulut", "trend", c > ust ? 1 : c < alt ? -1 : 0, 1, c > ust ? "bulutun üstünde" : c < alt ? "bulutun altında" : "bulutun içinde · kararsız"); }
  ekle("Tenkan / Kijun", "trend", kzSg(I.ten[i] - I.kij[i]), .5, I.ten[i] > I.kij[i] ? "dönüş çizgisi temelin üstünde" : "dönüş çizgisi temelin altında");
  { const d = kzSg(I.pdi[i] - I.mdi[i]), x = I.adx[i], g = x < 18 ? .3 : x < 25 ? .7 : 1; ekle("ADX / DMI", "trend", d*g, 1, `ADX ${f(x, 0)} (${x < 18 ? "trend yok" : x < 25 ? "trend oluşuyor" : "güçlü trend"}), ${d > 0 ? "+DI önde" : "−DI önde"}`); }
  { const e = I.eU[i] - I.eU[i-6], v = .5*kzSg(e) + .5*kzSg(c - I.eU2[i]); ekle("Üst zaman dilimi", "trend", v, 1.5, `uzun ortalama ${e > 0 ? "yükseliyor" : "düşüyor"}, fiyat ${c > I.eU2[i] ? "uzun vadeli ortalamanın üstünde" : "uzun vadeli ortalamanın altında"}`); }
  // --- momentum
  { const h = I.mh[i], y = h > I.mh[i-1]; ekle("MACD", "mom", (h > 0 ? .6 : -.6) + (y ? .4 : -.4), 1, `histogram ${h > 0 ? "pozitif" : "negatif"} ve ${y ? "güçleniyor" : "zayıflıyor"}`); }
  { const r = I.rs[i]; ekle("RSI 14", "mom", r > 78 ? -.6 : r > 60 ? .6 : r >= 50 ? .3 : r >= 40 ? -.3 : r >= 25 ? -.6 : .6, 1, `RSI ${f(r, 0)}${r > 78 ? " · aşırı alım, kovalamak riskli" : r < 25 ? " · aşırı satım, tepki ihtimali" : r > 60 ? " · güçlü bölge" : r < 40 ? " · zayıf bölge" : ""}`); }
  { const s = I.sqz[i], s1 = I.sqz[i-1], m = I.mom[i], mY = m > I.mom[i-1]; const v = s ? kzSg(m)*.3 : s1 ? kzSg(m) : kzSg(m)*(mY === (m > 0) ? .7 : .35);
    ekle("Squeeze (LazyBear)", "mom", v, 1, s ? "bantlar sıkıştı · patlama yakın, yön " + (m > 0 ? "yukarı" : "aşağı") + " eğilimli" : s1 ? "sıkışma ATEŞLENDİ · " + (m > 0 ? "yukarı" : "aşağı") : `momentum ${m > 0 ? "pozitif" : "negatif"}${mY === (m > 0) ? ", güçleniyor" : ", sönümleniyor"}`); }
  { let dv = 0, l1 = Infinity, l2 = Infinity, r1 = 0, r2 = 0, h1 = -Infinity, h2 = -Infinity, q1 = 0, q2 = 0;
    for(let j = i - 13; j <= i; j++){ if(I.l[j] < l1){ l1 = I.l[j]; r1 = I.rs[j]; } if(I.h[j] > h1){ h1 = I.h[j]; q1 = I.rs[j]; } }
    for(let j = i - 27; j <= i - 14; j++){ if(I.l[j] < l2){ l2 = I.l[j]; r2 = I.rs[j]; } if(I.h[j] > h2){ h2 = I.h[j]; q2 = I.rs[j]; } }
    if(l1 < l2 && r1 > r2 + 2) dv = 1; else if(h1 > h2 && q1 < q2 - 2) dv = -1;
    ekle("RSI uyumsuzluğu", "mom", dv, 1.5, dv > 0 ? "fiyat yeni dip yaptı ama RSI yapmadı · boğa uyumsuzluğu" : dv < 0 ? "fiyat yeni tepe yaptı ama RSI yapmadı · ayı uyumsuzluğu" : "uyumsuzluk yok", true); }
  { const u = I.b20[i] + 2*I.sd20[i], l = I.b20[i] - 2*I.sd20[i], pb = (c - l)/((u - l) || 1e-12); ekle("Bollinger %B", "mom", pb > 1.05 ? -1 : pb < -.05 ? 1 : 0, .5, pb > 1.05 ? "üst bandın dışında · aşırı uzama" : pb < -.05 ? "alt bandın dışında · aşırı satım" : `%B ${f(pb*100, 0)}`, true); }
  // --- hacim
  if(isFinite(E.avw?.[i])) ekle("VWAP (dipten)", "hacim", kzSg(c - E.avw[i]), 1, c > E.avw[i] ? `fiyat dipten beri alanların ortalama maliyetinin (${f(E.avw[i])}) üstünde · alıcılar kârda` : `fiyat dipten beri alanların ortalama maliyetinin (${f(E.avw[i])}) altında · alıcılar zararda`);
  { const k = E.srsi?.[i], k1 = E.srsi?.[i-1]; if(isFinite(k) && isFinite(k1)) ekle("Stokastik RSI", "mom", k < .2 && k > k1 ? 1 : k > .8 && k < k1 ? -1 : 0, .6, k < .2 ? (k > k1 ? "dipte yukarı kıvrıldı · tepki başlıyor" : "dipte, henüz dönmedi") : k > .8 ? (k < k1 ? "tepede aşağı kıvrıldı · yorulma" : "tepede") : `orta bölgede (%${Math.round(k*100)})`, true); }
  ekle("OBV", "hacim", kzSg(I.obv[i] - I.obvE[i]), 1, I.obv[i] > I.obvE[i] ? "hacim alıcıları teyit ediyor" : "hacim satıcıları teyit ediyor");
  { const m = E.mfi[i]; ekle("MFI 14 (para akışı)", "hacim", m > 82 ? -.6 : m < 18 ? .6 : (m - 50)/40, .7, `MFI ${f(m, 0)}${m > 82 ? " · para girişi doydu" : m < 18 ? " · para çıkışı aşırı" : m > 50 ? " · para giriyor" : " · para çıkıyor"}`); }
  { const m = E.cmf[i]; ekle("Chaikin para akışı", "hacim", m*5, 1, `CMF ${f(m, 2)} · ${m > .05 ? "birikim (toplama)" : m < -.05 ? "dağıtım (mal çıkışı)" : "dengede"}`); }
  { const vr = R.v[i]/(I.vs[i] || 1); ekle("Hacim patlaması", "hacim", vr > 1.8 ? kzSg(c - R.o[i]) : 0, .7, vr > 1.8 ? `ortalamanın ${f(vr, 1)} katı hacim, ${c > R.o[i] ? "yeşil mumla" : "kırmızı mumla"}` : `hacim ortalamanın ${f(vr, 1)} katı`, true); }
  // --- yapi
  { const H = I.pvH.filter(j => j <= i - 5).slice(-2), L = I.pvL.filter(j => j <= i - 5).slice(-2);
    const y = H.length === 2 && L.length === 2 ? (I.h[H[1]] > I.h[H[0]] && I.l[L[1]] > I.l[L[0]] ? 1 : I.h[H[1]] < I.h[H[0]] && I.l[L[1]] < I.l[L[0]] ? -1 : 0) : 0;
    ekle("Piyasa yapısı", "yapi", y, 1.5, y > 0 ? "yükselen tepe + yükselen dip" : y < 0 ? "alçalan tepe + alçalan dip" : "karışık yapı / yatay"); }
  { const o = R.o[i], h = R.h[i], l = R.l[i], o1 = R.o[i-1], c1 = R.c[i-1], gov = Math.abs(c - o) || 1e-12, alt = Math.min(o, c) - l, ust = h - Math.max(o, c);
    const yb = c > o && c1 < o1 && c >= o1 && o <= c1, ck = alt > 2*gov && ust < gov && c < I.e21[i], ya = c < o && c1 > o1 && c <= o1 && o >= c1, ky = ust > 2*gov && alt < gov && c > I.e21[i];
    ekle("Mum formasyonu", "yapi", yb || ck ? 1 : ya || ky ? -1 : 0, .5, yb ? "yutan boğa" : ck ? "çekiç" : ya ? "yutan ayı" : ky ? "kayan yıldız" : "belirgin formasyon yok", true); }
  { const kir = c > I.hh20[i-1] ? 1 : c < E.ll20[i-1] ? -1 : 0; ekle("20 mum kırılımı", "yapi", kir, 1, kir > 0 ? "20 mumluk zirve KIRILDI" : kir < 0 ? "20 mumluk dip kırıldı" : "kanal içinde", true); }
  if(BM){ const r20 = c/I.c[i-20] - 1, bm = BM(R.t[i], R.t[i-20]); ekle("Göreli güç", "yapi", Math.tanh((r20 - bm)/(ap*4.5)), 1, `20 mumda ${f(r20*100, 1)}% · kıyas ${f(bm*100, 1)}%`); }
  // --- v4.4 UZMAN YONTEMLERI: hocalarin yontemleri ayri oy olarak girer; agirliklarini bot her piyasada gecmis isabetine gore OGRENIR (ise yaramayanin sesi kisilir)
  if(E.uzE){ const U = E.uzE.map(e => e[i]); let sir = 0; for(let k = 0; k < 8; k++) sir += U[k] > U[k + 1] ? 1 : -1; sir /= 8; const ust = U.every(e => c > e), alt89 = c < U[6];
    const renk = ust && sir >= .75 ? "mavi" : alt89 && sir <= -.5 ? "kırmızı" : "gri";
    ekle("EMA dizilimi (5…233)", "uzman", renk === "mavi" ? 1 : renk === "kırmızı" ? -1 : .25*kzSg(sir), 1.2, renk === "mavi" ? "tüm ortalamalar ideal yükseliş diziliminde, fiyat hepsinin üstünde · güçlü (mavi)" : renk === "kırmızı" ? "ortalamalar düşüş diziliminde, fiyat 89'luğun altında · zayıf (kırmızı)" : `ara bölge (gri) · ${sir > 0 ? "yükselişin düzeltmesi/tepkisi" : "düşüşün tepkisi"}, dizilim ${Math.round((sir + 1)*50)}/100`); }
  if(E.k144 && isFinite(E.k233.eg[i])){ const K = [E.k144, E.k233].map(q => ({ e:q.eg[i], r:q.r[i], z:(Math.log(c) - q.ort[i])/(q.sd[i] || 1e-9) })); let v = 0; K.forEach(q => v += kzSg(q.e)*Math.min(1, Math.abs(q.r)/.8)/2); const z = K[0].z;
    if(z < -2.2) v -= .5; else if(z > 2.2) v -= .3;
    ekle("Regresyon kanalları 144/233", "uzman", v, 1, `144 günlük kanal ${K[0].e > 0 ? "yukarı" : "aşağı"} (r ${f(K[0].r, 2)}), 233 günlük ${K[1].e > 0 ? "yukarı" : "aşağı"} (r ${f(K[1].r, 2)}) · fiyat ${z > 2.2 ? "kanalın üstüne taşmış" : z < -2.2 ? "kanalın altına sarkmış · plan bozuluyor" : z > 0 ? "kanal ortasının üstünde" : "kanal ortasının altında"}`); }
  if(isFinite(E.s150?.[i - 20])){ const s = E.s150[i], eg = s/E.s150[i - 20] - 1, ev = c > s && eg > .01 ? 2 : c < s && eg < -.01 ? 4 : Math.abs(eg) <= .01 ? (c > s ? 1 : 3) : (c > s ? 1 : 3);
    ekle("Trend evresi (30 hafta)", "uzman", ev === 2 ? 1 : ev === 4 ? -1 : ev === 1 ? .2 : -.3, 1.2, ev === 2 ? "Evre 2 · yükseliş trendi (30 haftalık ortalama yukarı, fiyat üstünde) · alınacak evre" : ev === 4 ? "Evre 4 · düşüş trendi · uzak dur" : ev === 1 ? "Evre 1 · taban yapıyor, henüz kırılım yok" : "Evre 3 · tepe yapıyor / dağıtım"); }
  if(isFinite(E.s200?.[i - 22])){ const lb = Math.min(252, i); let hi = -Infinity, lo = Infinity; for(let j = i - lb + 1; j <= i; j++){ if(R.h[j] > hi) hi = R.h[j]; if(R.l[j] < lo) lo = R.l[j]; }
    const k = [c > E.s150[i] && c > E.s200[i], E.s150[i] > E.s200[i], E.s200[i] > E.s200[i - 22], E.s50[i] > E.s150[i] && E.s50[i] > E.s200[i], c > E.s50[i], c >= lo*1.3, c >= hi*.75].filter(Boolean).length;
    ekle("Lider trend şablonu", "uzman", k === 7 ? 1 : k >= 5 ? .4 : k <= 2 ? -.6 : 0, 1, `${k}/7 kriter${k === 7 ? " · lider hisse şablonu tam" : k <= 2 ? " · trend şablonunun dışında" : ""}`); }
  { let lo = Infinity, hi = -Infinity; for(let j = i - 60; j <= i - 6; j++){ if(R.l[j] < lo) lo = R.l[j]; if(R.h[j] > hi) hi = R.h[j]; } let kir = false; for(let j = i - 5; j <= i; j++) if(R.l[j] < lo*.998) kir = true;
    const sp = kir && c > lo && hi/lo - 1 < 12*ap && c > R.o[i], ut = (() => { let k2 = false; for(let j = i - 5; j <= i; j++) if(R.h[j] > hi*1.002) k2 = true; return k2 && c < hi && hi/lo - 1 < 12*ap && c < R.o[i]; })();
    ekle("Tuzak avı (spring / upthrust)", "uzman", sp ? 1 : ut ? -1 : 0, 1, sp ? "yatay bandın dibi aşağı kırılıp hemen geri alındı · ayı tuzağı (spring)" : ut ? "bandın tepesi yukarı kırılıp geri verildi · boğa tuzağı (upthrust)" : "tuzak sinyali yok", true); }
  { const L2 = I.pvL.filter(j => j <= i - 3).slice(-2), H2 = I.pvH.filter(j => j <= i - 3).slice(-2); let v = 0, not = "formasyon yok";
    if(L2.length === 2 && L2[1] - L2[0] >= 8 && Math.abs(I.l[L2[1]]/I.l[L2[0]] - 1) < 1.2*ap){ let boyun = -Infinity; for(let j = L2[0]; j <= L2[1]; j++) boyun = Math.max(boyun, I.h[j]); if(c > boyun){ v = 1; not = "çift dip tamamlandı (boyun çizgisi üstünde kapanış)"; } else if(c > I.l[L2[1]]){ v = .3; not = "çift dip oluşuyor · boyun " + f(boyun); } }
    if(!v && H2.length === 2 && H2[1] - H2[0] >= 8 && Math.abs(I.h[H2[1]]/I.h[H2[0]] - 1) < 1.2*ap){ let boyun = Infinity; for(let j = H2[0]; j <= H2[1]; j++) boyun = Math.min(boyun, I.l[j]); if(c < boyun){ v = -1; not = "çift tepe tamamlandı (boyun altında kapanış)"; } else if(c < I.h[H2[1]]){ v = -.3; not = "çift tepe riski · boyun " + f(boyun); } }
    ekle("Çift dip / çift tepe", "uzman", v, 1, not, true); }
  // --- v4.5 DUNYA USTALARI II: her piyasada gecerli olup olmadiklarini bot kendisi olcer (agirlik ogrenir)
  { let hi = -Infinity, lo = Infinity; for(let j = i - 55; j < i; j++){ if(R.h[j] > hi) hi = R.h[j]; } for(let j = i - 20; j < i; j++){ if(R.l[j] < lo) lo = R.l[j]; }
    ekle("55/20 gün kırılımı", "uzman", c > hi ? 1 : c < lo ? -1 : 0, 1, c > hi ? "55 günlük zirve kırıldı · trend takip girişi" : c < lo ? "20 günlük dip kırıldı · trend takip çıkışı" : "kanal içinde, sinyal yok", true); }
  { let hi = -Infinity, lo = Infinity; for(let j = i - 23; j <= i - 3; j++){ if(R.h[j] > hi) hi = R.h[j]; if(R.l[j] < lo) lo = R.l[j]; } const dar = hi/lo - 1 < Math.max(.08, 6*ap), vr = R.v[i]/(I.vs[i] || 1);
    const v = dar && c > hi && vr > 1.3 ? 1 : dar && c < lo ? -1 : 0; ekle("Kutu kırılımı", "uzman", v, 1, v > 0 ? `dar kutunun tepesi (${f(hi)}) hacimle kırıldı` : v < 0 ? `kutunun dibi (${f(lo)}) kırıldı · çık` : dar ? `fiyat ${f(lo)}–${f(hi)} kutusunda sıkışıyor` : "belirgin kutu yok", true); }
  { let hi = -Infinity; for(let j = Math.max(0, i - 250); j < i - 1; j++) if(R.h[j] > hi) hi = R.h[j]; const vr = R.v[i]/(I.vs[i] || 1), d = E.s50?.[i];
    const v = c >= hi && vr >= 1.4 && c > d ? 1 : isFinite(d) && c < d && R.c[i - 1] >= d && vr >= 1.4 ? -1 : 0;
    ekle("Zirve kırılımı + hacim", "uzman", v, 1, v > 0 ? `52 haftalık zirve ${f(vr, 1)} kat hacimle aşıldı` : v < 0 ? "50 günlük ortalama yüksek hacimle kırıldı · kurumsal satış" : "kırılım yok", true); }
  { const x = I.adx[i], e = I.e21[i], up = I.pdi[i] > I.mdi[i]; const v = x > 30 && up && R.l[i] <= e*1.005 && c > e ? 1 : x > 30 && !up && R.h[i] >= e*.995 && c < e ? -1 : 0;
    ekle("Trendde geri çekilme girişi", "uzman", v, 1, v > 0 ? `güçlü trendde (ADX ${f(x, 0)}) 20'liğe geri çekilip tuttu · devam girişi` : v < 0 ? `güçlü düşüşte 20'liğe tepki verip döndü` : "kurulum yok", true); }
  if(isFinite(E.s200?.[i])){ const m = c/E.s200[i]; ekle("Fiyat / 200 gün çarpanı", "uzman", m < .8 ? 1 : m < 1 ? .4 : m > 2.4 ? -1 : m > 1.8 ? -.5 : 0, .8, `fiyat/200 gün = ${f(m, 2)}${m < .8 ? " · tarihsel ucuz bölge" : m > 2.4 ? " · balon bölgesi" : m > 1.8 ? " · ısınmış" : ""}`); }
  if(isFinite(E.s140?.[i]) && isFinite(E.e147?.[i])){ const a = Math.max(E.s140[i], E.e147[i]), b = Math.min(E.s140[i], E.e147[i]);
    ekle("Boğa destek bandı (20/21 hafta)", "uzman", c > a ? 1 : c < b ? -1 : 0, 1, c > a ? "fiyat boğa destek bandının üstünde" : c < b ? "fiyat boğa destek bandının altında · boğa piyasası zayıf" : "fiyat bandın içinde · test ediliyor"); }
  if(E.hf && isFinite(E.hf.w30[i])){ const H = E.hf, w10 = H.w10[i], w30 = H.w30[i], r = H.wr[i], h = H.wh[i], h0 = H.whO[i];
    let v = w10 > w30 && c > w10 ? .7 : w10 < w30 && c < w10 ? -.7 : 0; if(isFinite(h0)) v += h > h0 ? .3 : -.3; if(r > 78) v -= .4; else if(r < 28) v += .4; v = Math.max(-1, Math.min(1, v));
    ekle("Haftalık teyit", "uzman", v, 1.2, `haftalık grafik: ${w10 > w30 ? "10 haftalık ortalama 30 haftalığın üstünde (yükseliş)" : "10 haftalık ortalama 30 haftalığın altında (düşüş)"}, fiyat ${c > w10 ? "üstünde" : "altında"} · haftalık MACD ${h > h0 ? "toparlanıyor" : "zayıflıyor"} · haftalık RSI ${f(r, 0)}${r > 78 ? " (aşırı alım, düzeltme riski)" : r < 28 ? " (aşırı satım, tepki ihtimali)" : ""}`); }
  if(isFinite(E.s350?.[i - 10])){ let kes = 0; for(let j = i - 9; j <= i; j++){ if(E.s111[j] >= 2*E.s350[j] && E.s111[j - 1] < 2*E.s350[j - 1]) kes = -1; } const yak = E.s111[i]/(2*E.s350[i]);
    ekle("Döngü tepe uyarısı", "uzman", kes, 1, kes ? "111 günlük, 350 günlüğün 2 katını yukarı kesti · tarihsel döngü tepesi uyarısı" : `tepe uyarısı yok (oran ${f(yak, 2)}, 1,00'da alarm)`, true); }
  let sw = 0, sv = 0; V.forEach(o => { sw += o.w; sv += o.w*o.v; }); const puan = Math.round(100*sv/(sw || 1));
  return { puan, V: ayrinti ? V : null }; }
const kzKarar = p => p >= 40 ? ["GÜÇLÜ AL", "gal"] : p >= 15 ? ["AL", "al"] : p > -15 ? ["NÖTR", "not"] : p > -40 ? ["SAT", "sat"] : ["GÜÇLÜ SAT", "gsat"];
// pivot kumelerinden destek / direnc (+ dinamik seviyeler, zirve ustunde Fibonacci uzantisi)
function kzSeviye(I, R, i, fiyat){
  const a = I.atr[i], P = [];
  I.pvH.filter(j => j <= i - 2 && j >= i - 320).forEach(j => P.push({ f:I.h[j], j, tur:"tepe" })); I.pvL.filter(j => j <= i - 2 && j >= i - 320).forEach(j => P.push({ f:I.l[j], j, tur:"dip" }));
  let hj = i, lj = i; for(let j = i - 8; j <= i; j++){ if(I.h[j] >= I.h[hj]) hj = j; if(I.l[j] <= I.l[lj]) lj = j; } P.push({ f:I.h[hj], j:hj, tur:"tepe" }, { f:I.l[lj], j:lj, tur:"dip" });
  P.sort((x, y) => x.f - y.f); const K = [];
  for(const p of P){ const s = K[K.length - 1], g = 1 + (p.j > i - 60 ? .6 : p.j > i - 150 ? .25 : 0); if(s && p.f - s.f < .55*a){ s.top += p.f*g; s.gw += g; s.f = s.top/s.gw; s.dok++; s.guc += g; s.son = Math.max(s.son, p.j); } else K.push({ f:p.f, top:p.f*g, gw:g, dok:1, guc:g, son:p.j, ad:"" }); }
  K.forEach(k => k.ad = k.dok >= 3 ? `${k.dok} kez test edildi` : k.dok === 2 ? "çift dokunuş" : "tek pivot");
  const din = [["EMA 50", I.e50[i], 1], ["EMA 200", I.e200[i], 1.6], ["Kijun", I.kij[i], .8]].filter(x => isFinite(x[1])).map(([ad, f, guc]) => ({ f, guc, dok:0, ad, din:true }));
  // v2.11: hacim profili (son 120 mum): en cok islem goren fiyat = guclu miknatis/destek-direnc
  { const b = Math.max(0, i - 119); let lo = Infinity, hi = -Infinity; for(let j = b; j <= i; j++){ lo = Math.min(lo, I.l[j]); hi = Math.max(hi, I.h[j]); }
    if(hi > lo){ const N = 40, H = new Float64Array(N), w = (hi - lo)/N; for(let j = b; j <= i; j++){ const t = (I.h[j] + I.l[j] + I.c[j])/3, x = Math.min(N - 1, Math.floor((t - lo)/w)); H[x] += R.v[j] || 1; }
      let m = 0; for(let x = 1; x < N; x++) if(H[x] > H[m]) m = x; din.push({ f:lo + (m + .5)*w, guc:1.8, dok:0, ad:"hacim düğümü (POC)", din:true });
      // Fibonacci geri cekilme: son 120 mumun dip-tepe salinimi
      const yuk = I.h.slice(b, i + 1).indexOf(hi) > I.l.slice(b, i + 1).indexOf(lo);
      [[.382, "Fib %38,2"], [.5, "Fib %50"], [.618, "Fib %61,8"]].forEach(([r, ad]) => din.push({ f: yuk ? hi - (hi - lo)*r : lo + (hi - lo)*r, guc:r === .618 ? 1.1 : .8, dok:0, ad, din:true })); } }
  const hepsi = K.concat(din), ustE = fiyat + .12*a, altE = fiyat - .12*a;
  let direnc = hepsi.filter(k => k.f > ustE).sort((x, y) => x.f - y.f), destek = hepsi.filter(k => k.f < altE).sort((x, y) => y.f - x.f);
  const sade = L => { const o = []; for(const k of L){ const y = o.find(x => Math.abs(x.f - k.f) < .35*a); if(y){ if(k.din && !y.din) y.ad += " + " + k.ad; else if(!k.din && y.din){ y.ad = k.ad + " + " + y.ad; y.din = false; y.dok = k.dok; } y.guc += k.guc; continue; } o.push({ ...k }); } return o; };
  direnc = sade(direnc).slice(0, 4); destek = sade(destek).slice(0, 4);
  if(direnc.length < 3){ let lo = Infinity, hi = -Infinity; for(let j = Math.max(0, i - 160); j <= i; j++){ lo = Math.min(lo, I.l[j]); hi = Math.max(hi, I.h[j]); }
    [[1.272, "Fib 1.272 uzantısı"], [1.618, "Fib 1.618 uzantısı"], [2, "Fib 2.0 uzantısı"]].forEach(([r, ad]) => { const f = lo + (hi - lo)*r; if(f > ustE && direnc.length < 4 && !direnc.some(x => Math.abs(x.f - f) < .5*a)) direnc.push({ f, guc:.8, dok:0, ad, fib:true }); });
    direnc.sort((x, y) => x.f - y.f); }
  return { destek, direnc, atr:a }; }
// islem plani: al bolgesi, stop, hedefler, risk/odul ve eylem
function kzPlan(sev, fiyat, puan, uzama){
  const a = sev.atr, d1 = sev.destek.find(k => k.guc >= 1.5 && fiyat - k.f <= 3.2*a) || sev.destek[0];
  let stop = d1 ? d1.f - .4*a : fiyat - 2*a; stop = Math.min(fiyat - .8*a, Math.max(fiyat - 4*a, stop));
  const H = sev.direnc.filter(k => k.f >= fiyat + .8*a).map(k => k.f); while(H.length < 3) H.push((H[H.length - 1] || fiyat) + 2*a);
  const yakin = d1 && fiyat - d1.f <= 1.2*a, al = d1 ? (yakin ? [d1.f, fiyat] : [d1.f, d1.f + .6*a]) : [fiyat - a, fiyat], rr = (H[0] - fiyat)/(fiyat - stop);
  let eylem, neden;
  if(puan >= 15){ if(uzama > 2.6){ eylem = "TUT"; neden = "Konsey olumlu ama fiyat 50'likten çok uzaklaşmış; elindeyse tut, yeni giriş için al bölgesine geri çekilmeyi bekle."; }
    else if(rr >= 1.5){ eylem = "AL"; neden = yakin ? "Konsey olumlu, fiyat desteğin hemen üstünde ve ilk hedefe kadar risk/ödül yeterli." : "Konsey olumlu ve risk/ödül yeterli; kademeli gir, kalanını al bölgesinde topla."; }
    else { eylem = "TUT"; neden = "Konsey olumlu ama ilk direnç çok yakın (risk/ödül zayıf); elindeyse tut, yeni giriş için direncin kırılmasını ya da geri çekilmeyi bekle."; } }
  else if(puan > -15){ eylem = "BEKLE"; neden = "Oylar bölünmüş, net yön yok; elindeyse stopla tut, yeni giriş için konseyin AL'a dönmesini bekle."; }
  else { eylem = "SAT"; neden = "Konsey olumsuz; elindeyse stop seviyesinin altında kapanışta çık ya da tepki yükselişlerini satış fırsatı say. Yeni alım yok."; }
  return { al, stop, H:H.slice(0, 3), rr, eylem, neden, d1 }; }
// bu varlikta konseyin gecmis karnesi: puan esigini gectiginde H mum sonra ne oldu
function kzKarne(P, c, H){
  let n = 0, k = 0, top = 0, nG = 0, kG = 0, topG = 0, nS = 0, kS = 0, topS = 0, bz = 0, bzP = 0;
  for(let i = 0; i < c.length - H; i++){ const p = P[i]; if(p == null) continue; const r = c[i + H]/c[i] - 1; bz++; if(r > 0) bzP++;
    if(p >= 15){ n++; top += r; if(r > 0) k++; } if(p >= 40){ nG++; topG += r; if(r > 0) kG++; } if(p <= -15){ nS++; topS += r; if(r < 0) kS++; } }
  return { H, baz:bz ? bzP/bz : 0, bz, al:{ n, isabet:n ? k/n : 0, ort:n ? top/n : 0 }, gal:{ n:nG, isabet:nG ? kG/nG : 0, ort:nG ? topG/nG : 0 }, sat:{ n:nS, isabet:nS ? kS/nS : 0, ort:nS ? topS/nS : 0 } }; }
// bir zaman dilimi icin tum hesap

// ---- v2.11 ONERI MOTORU: Sah konseyi (24 indikator) her hisse/coinde gunluk mumla hesaplanir; yuzde = bu varlikta konseyin gecmis isabeti,
//      ayni piyasanin ortalamasina dogru cekilerek (az ornekte abartmasin). Her gun ilk 5'ler kaydedilir, 10 gun sonra hedef/stop sonucuyla puanlanir.
const ONERI_H = 10, ONERI_SAAT = 3;
function konseyHesap(R, BR, pazar, ogr){ const n = R.c.length; if(n < 240) return null;
  const I = indikatorler(R), E = kzEk(I, R), ic = n - 1, anah = t => Math.floor((t + 3*3600)/86400); let BM = null;
  if(BR?.c?.length > 60){ const bm = new Map(); BR.t.forEach((t, j) => bm.set(anah(t), BR.c[j])); BM = (t, t0) => { const x = bm.get(anah(t)), y = bm.get(anah(t0)); return x && y ? x/y - 1 : 0; }; }
  const P = new Array(n).fill(null); for(let i = 210; i <= ic; i++){ const o = kzOyla(I, E, R, i, BM, false); if(o) P[i] = o.puan; }
  if(ogr){ const bol = 210 + Math.floor((n - ONERI_H - 210)*.65), eskiW = KZW_SIMDI; KZW_SIMDI = null;   // ham oylar (carpansiz) ile ogren
    for(let i = 212; i < n - ONERI_H; i += 2){ const o = kzOyla(I, E, R, i, BM, true); if(!o) continue; const ap = I.atr[i]/R.c[i]; if(!(ap > 0)) continue;
      const z = Math.max(-3, Math.min(3, (R.c[i + ONERI_H]/R.c[i] - 1)/(ap*Math.sqrt(ONERI_H)))), D = i < bol ? "tr" : "te";
      for(const v of o.V){ if(!v.w || !v.v) continue; const S = (ogr[v.ad] = ogr[v.ad] || { tr:[0, 0, 0, 0, 0, 0], te:[0, 0, 0, 0, 0, 0] })[D]; S[0]++; S[1] += v.v; S[2] += z; S[3] += v.v*z; S[4] += v.v*v.v; S[5] += z*z; } }
    KZW_SIMDI = eskiW; }
  const son = kzOyla(I, E, R, ic, BM, true); if(!son) return null; const f = R.c[ic], sev = kzSeviye(I, R, ic, f), uzama = (f - I.e50[ic])/I.atr[ic];
  const plan = kzPlan(sev, f, son.puan, uzama), karne = kzKarne(P, R.c, ONERI_H);
  let yas = 0; for(let i = ic; i > ic - 60 && P[i] != null && kzSg(P[i]) === kzSg(son.puan) && Math.abs(P[i]) >= 15; i--) yas++;
  const one = son.V.filter(o => o.w && Math.abs(o.v) >= .6 && kzSg(o.v) === kzSg(son.puan)).sort((a, b) => b.w*Math.abs(b.v) - a.w*Math.abs(a.v)).slice(0, 4).map(o => `${o.ad}: ${o.not}`);
  const lr = []; for(let i = Math.max(1, ic - 120); i <= ic; i++) lr.push(Math.log(R.c[i]/R.c[i - 1])); const mo = lr.reduce((a, b) => a + b, 0)/(lr.length || 1), vol = Math.sqrt(lr.reduce((a, b) => a + (b - mo)**2, 0)/Math.max(1, lr.length - 1))*Math.sqrt(252);
  const r1y = ic >= 252 ? R.c[ic]/R.c[ic - 252] - 1 : ic >= 120 ? Math.pow(R.c[ic]/R.c[ic - 120], 252/120) - 1 : 0;
  let sc = null; try{ sc = scKisa(senaryoKur(R), R); }catch(e){}
  const uzV = son.V.filter(o => o.grup === "uzman" && o.w), uz = uzV.length ? Math.round(100*uzV.reduce((a, o) => a + o.v*o.w, 0)/uzV.reduce((a, o) => a + o.w, 0)) : null;   // v4.4 uzman kurulu ozeti
  let dt = null; try{ dt = dtKisa(dipTepe(R, DT_KAL_SIMDI ? { dip:DT_KAL_SIMDI, tepe:DT_KAL_SIMDI } : null)); }catch(e){}
  return { dt, uz, f, puan:son.puan, egim:P[ic] - (P[ic - 3] ?? P[ic]), karar:kzKarar(son.puan)[0], plan, karne, uzama, yas, one, atrp:I.atr[ic]/f, rsi:I.rs[ic], vol, r1y, sc }; }
/* ---------- v4.3 UZMAN SENARYOSU (analistlerin "su seviyeye kadar duser, alim noktasi burasi, hedef surasi" cizimi) ----------
   1) ZigZag ile son buyuk dalga bulunur (yukselis: dip->tepe, dusus: tepe->dip).
   2) Yukselis dalgasindan sonra: ALIM BOLGESI = Fibonacci %50-%61,8 geri cekilme; ayni bolgede baska destekler (eski dipler, 200/50 gunluk ortalama) varsa bolge guclenir.
      BOZULMA = %78,6 alti (senaryo iptal) · HEDEF 1 = dalganin tepesi · HEDEF 2 = Fib 1,272 uzanti · HEDEF 3 = Fib 1,618 uzanti
   3) Dusus dalgasindan sonra (tepki senaryosu): tepki hedefleri %38,2 / %50 / %61,8 geri donus, "buraya kadar dusebilir" = dalganin dibi ve 1,272 uzanti
   4) GECMIS KANITI: ayni kural bu varligin kendi gecmisinde calistirilir: kac kez olustu, kacinda bolgeden donup hedef 1'e ulasti, ortalama kac gunde. */
function senaryoKur(R, opt){ const c = R.c, h = R.h, l = R.l, n = c.length; if(n < 120) return null; opt = opt || {};
  const tr = []; for(let i = 1; i < n; i++) tr.push(Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]))/c[i - 1]); const atrp = tr.slice(-100).reduce((a, b) => a + b, 0)/Math.min(100, tr.length);
  const esik = Math.max(opt.min || .08, atrp*6); // zigzag esigi: en az %8 ya da 6 gunluk ortalama oynaklik
  const P = []; let dir = 0, ext = 0, mn = 0, mx = 0;   // pivotlar: { i, f, t:"H"|"L" }
  for(let i = 1; i < n; i++){
    if(dir === 0){ if(l[i] < l[mn]) mn = i; if(h[i] > h[mx]) mx = i; if(mn < i && h[i] >= l[mn]*(1 + esik)){ P.push({ i:mn, f:l[mn], t:"L" }); dir = 1; ext = i; } else if(mx < i && l[i] <= h[mx]*(1 - esik)){ P.push({ i:mx, f:h[mx], t:"H" }); dir = -1; ext = i; } continue; }
    if(dir === 1){ if(h[i] >= h[ext]) ext = i; else if(l[i] <= h[ext]*(1 - esik)){ P.push({ i:ext, f:h[ext], t:"H" }); dir = -1; ext = i; } }
    else { if(l[i] <= l[ext]) ext = i; else if(h[i] >= l[ext]*(1 + esik)){ P.push({ i:ext, f:l[ext], t:"L" }); dir = 1; ext = i; } } }
  if(dir === 1) P.push({ i:ext, f:h[ext], t:"H", acik:true }); else if(dir === -1) P.push({ i:ext, f:l[ext], t:"L", acik:true });
  if(P.length < 2) return null; const sma = k => { if(n < k) return null; let s = 0; for(let i = n - k; i < n; i++) s += c[i]; return s/k; }, s200 = sma(200), s50 = sma(50), f = c[n - 1];
  // gecmis kaniti: tum yukselis dalgalari icin %50-61,8 bolgesine inip tepeye geri donme orani
  const kanit = (() => { let say = 0, ok = 0, gun = 0; for(let k = 1; k < P.length - 1; k++){ const a = P[k - 1], b = P[k]; if(a.t !== "L" || b.t !== "H" || b.acik) continue; const d = b.f - a.f, z1 = b.f - .618*d, z2 = b.f - .5*d, boz = b.f - .786*d;
      let gir = -1, sonuc = null; for(let j = b.i + 1; j < n && j < b.i + 250; j++){ if(gir < 0){ if(h[j] > b.f) break; if(l[j] <= z2 && l[j] >= boz*0.99){ gir = j; } else if(l[j] < boz) break; }
        else { if(c[j] < boz){ sonuc = 0; break; } if(h[j] >= b.f){ sonuc = 1; gun += j - gir; break; } } }
      if(gir >= 0 && sonuc != null){ say++; ok += sonuc; } } return { n:say, isabet:say ? ok/say : null, gun:ok ? Math.round(gun/ok) : null }; })();
  const A = P[P.length - 2], B = P[P.length - 1], d = Math.abs(B.f - A.f), destekler = [];
  const yakin = (v, lo, hi) => v != null && v >= lo*0.99 && v <= hi*1.01;
  if(A.t === "L" && B.t === "H"){ // yukselis dalgasi sonrasi geri cekilme senaryosu
    const z1 = B.f - .618*d, z2 = B.f - .5*d, boz = B.f - .786*d;
    P.slice(0, -2).filter(p => p.t === "L" && yakin(p.f, z1, z2)).forEach(p => destekler.push("eski dip " + p.f.toPrecision(5)));
    P.slice(0, -2).filter(p => p.t === "H" && yakin(p.f, z1, z2)).forEach(p => destekler.push("eski tepe (artık destek) " + p.f.toPrecision(5)));
    if(yakin(s200, z1, z2)) destekler.push("200 günlük ortalama"); if(yakin(s50, z1, z2)) destekler.push("50 günlük ortalama");
    const durum = f > z2*1.01 ? "bekleniyor" : f >= z1*0.99 ? "bölgede" : f >= boz ? "derin" : "bozuldu";
    return { tip:"yukselis", A, B, f, alim:[z1, z2], boz, hedef:[B.f, B.f + .272*d, B.f + .618*d], dusebilir:z1, destekler, durum, kanit, esik, P:P.slice(-6) }; }
  if(A.t === "H" && B.t === "L"){ // dusus dalgasi sonrasi tepki senaryosu
    const r1 = B.f + .382*d, r2 = B.f + .5*d, r3 = B.f + .618*d, ext = B.f - .272*d;
    const durum = f < B.f*1.03 ? "dipte" : f < r1 ? "tepki başladı" : f < r3 ? "tepki bölgesinde" : "dalga aşıldı";
    return { tip:"tepki", A, B, f, alim:[B.f, B.f*1.03], boz:ext, hedef:[r1, r2, r3], dusebilir:ext, destekler, durum, kanit, esik, P:P.slice(-6) }; }
  return null; }
const scKisa = (S, R) => S ? { tip:S.tip, durum:S.durum, alim:S.alim.map(v => +v.toPrecision(6)), boz:+S.boz.toPrecision(6), hedef:S.hedef.map(v => +v.toPrecision(6)), dusebilir:+S.dusebilir.toPrecision(6), destekler:S.destekler.slice(0, 3), kanit:S.kanit, A:{ f:+S.A.f.toPrecision(6), t:R.t[S.A.i] }, B:{ f:+S.B.f.toPrecision(6), t:R.t[S.B.i] } } : null;
/* ---------- v4.5 DIP & TEPE TAHMINI (uzman seviyelerinin kesisimi + oynaklik/egilim olasiligi) ----------
   Adaylar: Fibonacci bolgeleri ve uzantilari (dalga), eski dip/tepeler, 50/200 gunluk ortalama, 120/250 gunluk regresyon kanal bantlari, 52 hafta zirve/dibi.
   Yakin adaylar kumelenir (cok yontemin ayni yeri gostermesi = guclu seviye). Her kume icin "su kadar gunde o seviyeye dokunma olasiligi" surukleme (drift) iceren
   Brown hareketi ilk-gecis formuluyle hesaplanir; egilim kanal egiminin %35'i kadar alinir (iyimserlik/kotumserlik sismesin). En yuksek (guc x olasilik) kume = tahmin.
   kal: botun kendi gecmis dip/tepe tahminlerinin tutma oranina gore olasilik duzeltmesi (kalibrasyon). */
function dtErf(x){ const s = Math.sign(x), a = Math.abs(x), t = 1/(1 + .3275911*a), y = 1 - (((((1.061405429*t - 1.453152027)*t) + 1.421413741)*t - .284496736)*t + .254829592)*t*Math.exp(-a*a); return s*y; }
function dipTepe(R, kal){ const c = R.c, h = R.h, l = R.l, n = c.length; if(n < 150) return null; const f = c[n - 1]; kal = kal || {};
  const lr = []; for(let i = Math.max(1, n - 120); i < n; i++) lr.push(Math.log(c[i]/c[i - 1])); const mo = lr.reduce((a, b) => a + b, 0)/lr.length, sg = Math.sqrt(lr.reduce((a, b) => a + (b - mo)**2, 0)/Math.max(1, lr.length - 1)); if(!(sg > 0)) return null;
  const reg = k => { k = Math.min(k, n); const mx = (k - 1)/2, sxx = k*(k*k - 1)/12; let sy = 0, sxy = 0, syy = 0; for(let j = 0; j < k; j++){ const y = Math.log(c[n - k + j]); sy += y; sxy += (j - mx)*y; syy += y*y; }
    const my = sy/k, b = sxy/sxx, a = my - b*mx, vy = syy/k - my*my; let e2 = 0; for(let j = 0; j < k; j++){ const d = Math.log(c[n - k + j]) - (a + b*j); e2 += d*d; } return { k, b, ort:a + b*(k - 1), sd:Math.sqrt(e2/k), r:vy > 0 ? b*Math.sqrt(sxx/k)/Math.sqrt(vy) : 0 }; };
  const K1 = reg(120), K2 = reg(250), mu = Math.max(-.003, Math.min(.003, .35*(K1.b*Math.abs(K1.r) + K2.b*Math.abs(K2.r))/2));
  const N = x => .5*(1 + dtErf(x/Math.SQRT2)), vur = (a, T) => { const s = sg*Math.sqrt(T), A = Math.abs(a), d = a > 0 ? mu : -mu; return Math.min(1, N((-A + d*T)/s) + Math.exp(Math.min(40, 2*d*A/(sg*sg)))*N((-A - d*T)/s)); };
  const C = [], ek = (v, ad, w) => { if(v > 0 && isFinite(v)) C.push({ v, ad, w }); };
  let S = null; try{ S = senaryoKur(R); }catch(e){}
  if(S){ if(S.tip === "yukselis"){ ek(S.alim[0], "Fib %61,8", 1.3); ek(S.alim[1], "Fib %50", 1.2); ek(S.boz, "Fib %78,6", .7); S.hedef.forEach((x, i) => ek(x, ["dalga tepesi", "Fib 1,272 uzantı", "Fib 1,618 uzantı"][i], [1.3, 1, .7][i])); }
    else { S.hedef.forEach((x, i) => ek(x, ["tepki %38,2", "tepki %50", "tepki %61,8"][i], [1.1, 1.2, 1][i])); ek(S.B.f, "dalga dibi", 1.2); ek(S.boz, "Fib 1,272 aşağı uzantı", .7); }
    (S.P || []).slice(0, -1).forEach(p => ek(p.f, p.t === "L" ? "eski dip" : "eski tepe", .9)); }
  const sma = k => { if(n < k) return null; let s = 0; for(let i = n - k; i < n; i++) s += c[i]; return s/k; }; ek(sma(200), "200 günlük ortalama", 1.2); ek(sma(50), "50 günlük ortalama", .8);
  [K1, K2].forEach(K => { const w = .3 + .8*Math.abs(K.r); ek(Math.exp(K.ort - 2*K.sd), `${K.k} günlük kanal alt bandı`, w); ek(Math.exp(K.ort + 2*K.sd), `${K.k} günlük kanal üst bandı`, w); });
  { let hi = -Infinity, lo = Infinity; for(let i = Math.max(0, n - 252); i < n; i++){ hi = Math.max(hi, h[i]); lo = Math.min(lo, l[i]); } ek(hi, "52 hafta zirvesi", 1); ek(lo, "52 hafta dibi", 1); }
  const tol = Math.max(.012, 1.1*sg), kume = L => { const K = []; L.forEach(o => { const s = K[K.length - 1]; if(s && Math.abs(o.v/s.son - 1) < tol){ s.L.push(o); s.son = o.v; } else K.push({ L:[o], son:o.v }); });
      return K.map(k => { const w = k.L.reduce((a, o) => a + o.w, 0), m = k.L.reduce((a, o) => a + o.v*o.w, 0)/w, v = k.L.map(o => o.v); return { lo:Math.min(...v), hi:Math.max(...v), m, w, ad:[...new Set(k.L.map(o => o.ad))] }; }); };
  const kalP = (p, y) => Math.min(.97, p*(kal[y] || 1)), gunBul = a => { for(let T = 1; T <= 365; T++) if(vur(a, T) >= .5) return T; return null; };
  const sec = (L, y) => { let en = null; kume(L).forEach(k => { const a = Math.log(k.m/f), p90 = vur(a, 90), sk = Math.min(k.w, 4)*p90*(p90 >= .3 ? 1 : .4); if(vur(a, 180) >= .15 && (!en || sk > en.sk)) en = { ...k, sk, a }; });
    if(!en) return null; const a = en.a; return { lo:en.lo, hi:en.hi, m:en.m, ad:en.ad.slice(0, 4), guc:+en.w.toFixed(1), p30:kalP(vur(a, 30), y), p90:kalP(vur(a, 90), y), p180:kalP(vur(a, 180), y), gun:gunBul(a) }; };
  const ae = Math.max(.025, sg*Math.sqrt(20));   // gunluk gurultunun disinda, anlamli uzaklik (en az %2,5 ya da ~1 aylik oynaklik)
  const alt = C.filter(o => o.v < f*(1 - ae)).sort((x, y) => y.v - x.v), ust = C.filter(o => o.v > f*(1 + ae)).sort((x, y) => x.v - y.v);
  const q = z => f*Math.exp(mu*90 + z*sg*Math.sqrt(90));
  return { f, sg, mu, dip:sec(alt, "dip"), tepe:sec(ust, "tepe"), derin:q(-1.645), zirve:q(1.645), kanal:{ r1:K1.r, r2:K2.r, b:K1.b } }; }
const dtKisa = D => D ? { d:D.dip && { lo:+D.dip.lo.toPrecision(6), hi:+D.dip.hi.toPrecision(6), m:+D.dip.m.toPrecision(6), p:+D.dip.p90.toFixed(2), g:D.dip.gun, ad:D.dip.ad }, u:D.tepe && { lo:+D.tepe.lo.toPrecision(6), hi:+D.tepe.hi.toPrecision(6), m:+D.tepe.m.toPrecision(6), p:+D.tepe.p90.toFixed(2), g:D.tepe.gun, ad:D.tepe.ad }, derin:+D.derin.toPrecision(6), zirve:+D.zirve.toPrecision(6) } : null;

// v4.5 dip/tepe tahmin karnesi: her varlik icin haftada bir tahmin arsivlenir; 3 ay (kripto) / ~4 ay (hisse) icinde seviyeye dokundu mu?
let DT_KAL_SIMDI = null, KARMA_ADAY = null;
function dtDegerlendir(A, k, D, pz, K){ const ufuk = pz === "kripto" ? 90 : 126;
  for(const e of A){ if(e.k !== k || e.bitti) continue; const t0 = e.t/1000; let mn = Infinity, mx = -Infinity; for(let i = 0; i < D.t.length; i++){ if(D.t[i] <= t0) continue; if(D.l[i] < mn) mn = D.l[i]; if(D.h[i] > mx) mx = D.h[i]; }
    const gecen = (Date.now() - e.t)/86400000;
    for(const [y, lev, p] of [["dS", e.d, e.pd], ["uS", e.u, e.pu]]){ if(lev == null || e[y] != null) continue; const hit = y === "dS" ? mn <= lev : mx >= lev;
      if(hit || gecen > ufuk){ e[y] = hit ? 1 : 0; const q = (K[pz] = K[pz] || { n:0, ok:0, ps:0 }); q.n++; q.ok += hit ? 1 : 0; q.ps += p || 0; } }
    if((e.d == null || e.dS != null) && (e.u == null || e.uS != null)) e.bitti = true; } }
/* v4.2 TEMEL KALITE PUANI (0-100): ayni piyasadaki hisselerle kiyasla (yuzdelik sira) · deger 35 · karlilik 30 · saglamlik 15 · buyume 20
   + TAHMINI FIYAT YOLU: 1/3/6/12 ay · beklenen + %10 kotu / %90 iyi senaryo. Beklenen getiri = piyasanin dogal kaymasi (TL'de enflasyon) + trend + Bay Pipo puani + temel kalite; bant = oynaklik. */
let TEMEL_YIL = null;
const TML_KOL = ["price_earnings_ttm", "price_book_ratio", "enterprise_value_ebitda_ttm", "return_on_equity", "net_margin", "debt_to_equity", "dividends_yield_current"];
async function temelVeri(pz, L){ if(pz === "kripto" || !L.length) return {}; const O = {};
  try{ const r = await fetch(`${TVB}/${pz === "bist" ? "turkey" : "america"}/scan`, { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ symbols:{ tickers:L.flatMap(x => pz === "bist" ? ["BIST:" + x.kod] : ["NASDAQ:" + x.kod, "NYSE:" + x.kod]) }, columns:TML_KOL }) });
    const j = await r.json(); (j?.data || []).forEach(d => { const kod = d.s.split(":")[1]; if(!O[kod] || d.s.startsWith("NASDAQ")) O[kod] = Object.fromEntries(TML_KOL.map((c, i) => [c, d.d[i]])); }); }catch(e){ console.log("temel veri (TV):", e.message); }
  return O; }
function temelPuanla(L, pz, V){ const yuzde = (a, x, buyukIyi) => { const s = a.filter(v => v != null && isFinite(v)); if(x == null || !isFinite(x) || s.length < 4) return null; const k = s.filter(v => buyukIyi ? v < x : v > x).length + (s.filter(v => v === x).length - 1)*.5; return k/(s.length - 1 || 1)*100; };
  const al = (x, c) => V[x.kod]?.[c], pos = v => v != null && v > 0 ? v : null, A = c => L.map(x => c === "fk" ? pos(al(x, "price_earnings_ttm")) : c === "pd" ? pos(al(x, "price_book_ratio")) : c === "fv" ? pos(al(x, "enterprise_value_ebitda_ttm")) : al(x, c));
  const buy = x => { const T = TEMEL_YIL?.[x.k]; if(!T?.gelir) return null; const g = T.gelir.filter(v => v > 0), n = T.net.filter(v => v != null); const cg = g.length >= 2 ? Math.pow(g[g.length - 1]/g[0], 1/(g.length - 1)) - 1 : null; const nk = n.length >= 2 && n[0] > 0 && n[n.length - 1] > 0 ? Math.pow(n[n.length - 1]/n[0], 1/(n.length - 1)) - 1 : null; return cg == null ? nk : nk == null ? cg : (cg + nk)/2; };
  const FK = A("fk"), PD = A("pd"), FV = A("fv"), ROE = A("return_on_equity"), NM = A("net_margin"), DE = A("debt_to_equity"), TM = A("dividends_yield_current"), BY = L.map(buy);
  const ort = a => { const s = a.filter(v => v != null); return s.length ? s.reduce((t, v) => t + v, 0)/s.length : null; };
  L.forEach((x, i) => { const deger = ort([yuzde(FK, FK[i], false), yuzde(PD, PD[i], false), yuzde(FV, FV[i], false), TM[i] != null ? yuzde(TM, TM[i], true) : null]), karl = ort([yuzde(ROE, ROE[i], true), yuzde(NM, NM[i], true)]), sag = yuzde(DE, DE[i], false), byu = yuzde(BY, BY[i], true);
    const P = [[deger, 35], [karl, 30], [sag, 15], [byu, 20]].filter(([v]) => v != null); if(!P.length) return; const puan = Math.round(P.reduce((t, [v, w]) => t + v*w, 0)/P.reduce((t, [, w]) => t + w, 0));
    const not = []; if(al(x, "price_earnings_ttm") != null && al(x, "price_earnings_ttm") <= 0) not.push("zarar ediyor"); if(deger != null) not.push(deger >= 66 ? "ucuz" : deger <= 33 ? "pahalı" : "fiyatı makul"); if(karl != null) not.push(karl >= 66 ? "çok kârlı" : karl <= 33 ? "kârlılık zayıf" : "kârlılık orta"); if(sag != null && sag <= 25) not.push("borcu yüksek"); if(byu != null) not.push(byu >= 66 ? "hızlı büyüyor" : byu <= 33 ? "büyüme yavaş" : "büyüme orta");
    x.temel = { puan, deger:deger == null ? null : Math.round(deger), karlilik:karl == null ? null : Math.round(karl), saglam:sag == null ? null : Math.round(sag), buyume:byu == null ? null : Math.round(byu), not:not.join(" · ") }; }); }
function tahminYol(x, pz){ const dr = pz === "bist" ? MAKRO.enflasyon/100*.75 : pz === "nasdaq" ? .08 : .1, tr = Math.max(-.6, Math.min(1, x.r1y || 0))*.25, sg = (x.puan || 0)/100*.25, tm = x.temel ? (x.temel.puan - 50)/100*.15 : 0;
  const mu = dr + tr + sg + tm, v = Math.max(.12, Math.min(1.5, x.vol || .4)), f = x.f;
  return { mu:+(mu*100).toFixed(1), vol:+(v*100).toFixed(0), yol:[1, 3, 6, 12].map(ay => { const h = ay/12; return { ay, m:+(f*Math.exp(mu*h)).toPrecision(6), a:+(f*Math.exp(mu*h - 1.28*v*Math.sqrt(h))).toPrecision(6), u:+(f*Math.exp(mu*h + 1.28*v*Math.sqrt(h))).toPrecision(6) }; }) }; }
async function oneriler(B, N, C, eski){ const t0 = Date.now(), R = { t:Date.now(), H:ONERI_H, pazar:{}, izle:{}, kacin:{}, havuz:{}, sure:0 };
  const BR = { bist:await yahoo("XU100.IS", "1d", "2y").then(kapaliMumlar).catch(() => null), nasdaq:await yahoo("QQQ", "1d", "2y").then(kapaliMumlar).catch(() => null), kripto:await klines("BTCUSDT", "1d", 730).then(kapaliMumlar).catch(() => null) };
  const kaynak = { bist:B.map(x => ({ ...x, k:"BIST:" + x.kod, ys:x.bn })), nasdaq:N.map(x => ({ ...x, k:"NASDAQ:" + x.kod, ys:x.bn })), kripto:C.slice(0, 60).map(x => ({ ...x, k:"KRIPTO:" + x.kod })) };
  const fiyatlar = {};   // karne icin son 15 gunluk mumlar
  // v3.0 ogrenme: konsey agirliklari (gunde bir) + piyasa basina AL esigi (oneri karnesine gore)
  const KW = eski?.kzW || { t:0, pazar:{} }, ogrenGun = !KW.t || Date.now() - KW.t > 20*3600000, OG = {}, W0 = {};
  for(const pz of ["bist", "nasdaq", "kripto"]){ const M = KW.pazar?.[pz]; W0[pz] = M ? Object.fromEntries(Object.entries(M).map(([a, o]) => [a, o.c])) : null; }
  const ES = { ...(eski?.esik || {}) };
  const DTA = (eski?.dtArsiv || []).slice(-2000), DTK = JSON.parse(JSON.stringify(eski?.dtKarne || {}));
  // not: KZW_SIMDI konseyHesap boyunca senkron ayarlanip sifirlanir (arada await yok), paralel indirmeyle yarismaz
  for(const pz of ["bist", "nasdaq", "kripto"]){
    const L = (await havuz(kaynak[pz], 4, async x => { try{ const D = pz === "kripto" ? kapaliMumlar(await klines(x.bn, "1d", 730)) : kapaliMumlar(await yahoo(x.ys, "1d", "2y"));
        fiyatlar[x.k] = { t:D.t.slice(-25), h:D.h.slice(-25), l:D.l.slice(-25), c:D.c.slice(-25) }; try{ dtDegerlendir(DTA, x.k, D, pz, DTK); }catch(e){} DT_KAL_SIMDI = DTK[pz]?.kal || null; KZW_SIMDI = W0[pz]; const K = konseyHesap(D, pz === "kripto" && x.kod === "BTC" ? null : BR[pz], pz, ogrenGun ? (OG[pz] = OG[pz] || {}) : null); KZW_SIMDI = null; return K ? { k:x.k, kod:x.kod, ...K } : null; }catch(e){ KZW_SIMDI = null; return null; } })).filter(Boolean);
    // piyasa ortalamasi (havuz): konsey AL dediginde 10 gun sonra karda olma orani + ortalama getiri
    let n = 0, k = 0, top = 0, bz = 0, bzP = 0; L.forEach(x => { const a = x.karne.al; n += a.n; k += a.isabet*a.n; top += a.ort*a.n; bz += x.karne.bz; bzP += x.karne.baz*x.karne.bz; });
    const pG = n ? k/n : .5, oG = n ? top/n : 0, bG = bz ? bzP/bz : .5, m = 25; R.havuz[pz] = { pG, oG, bG, n, varlik:L.length };
    L.forEach(x => { const a = x.karne.al; x.p = (a.isabet*a.n + pG*m)/(a.n + m); x.ort = (a.ort*a.n + oG*m)/(a.n + m); x.n = a.n; x.baz = x.karne.baz;
      x.edge = x.p - x.baz; delete x.karne; });
    if(pz !== "kripto"){ const V = await temelVeri(pz, L); temelPuanla(L, pz, V); }
    // v4.3 uzman senaryosu: bu piyasada yontemin genel isabeti (tum varliklarin kendi gecmisinden) + bolgedeki varliga bonus
    { let n = 0, ok = 0; L.forEach(x => { const k = x.sc?.kanit; if(x.sc?.tip === "yukselis" && k?.n){ n += k.n; ok += k.isabet*k.n; } }); R.scKarne = R.scKarne || {}; R.scKarne[pz] = { n, isabet:n ? +(ok/n).toFixed(3) : null };
      const genel = n >= 10 ? ok/n : .5; L.forEach(x => { const S = x.sc; if(S?.tip !== "yukselis" || S.durum !== "bölgede") return; const k = S.kanit, isb = k?.n >= 3 ? k.isabet : genel;
        if(isb >= .55){ x.scBonus = 1.15; x.one = [`📐 Pipo senaryosu: fiyat Fibonacci alım bölgesinde · geçmişte %${Math.round(isb*100)} tuttu`, ...(x.one || [])].slice(0, 5); } }); }
    // v4.5 dip/tepe tahminlerini arsivle (haftada bir, ham olasilikla) + beklenen deger siralamaya hafifce katilir
    { const kal = DTK[pz]?.kal || 1, son = {}; DTA.forEach(e => { if(!son[e.k] || e.t > son[e.k]) son[e.k] = e.t; });
      L.forEach(x => { const q = x.dt; if(!q || (son[x.k] && Date.now() - son[x.k] < 7*86400000)) return; DTA.push({ k:x.k, t:Date.now(), f:x.f, d:q.d?.m ?? null, pd:q.d ? +(q.d.p/kal).toFixed(3) : null, u:q.u?.m ?? null, pu:q.u ? +(q.u.p/kal).toFixed(3) : null }); });
      L.forEach(x => { const q = x.dt; if(!q?.d || !q?.u) return; const ev = q.u.p*(q.u.m/x.f - 1) - q.d.p*(1 - q.d.m/x.f); x.dtKat = 1 + Math.max(-.15, Math.min(.15, ev*3)); }); }
    L.forEach(x => { x.toplam = x.temel ? Math.round(x.puan*.7 + (x.temel.puan - 50)*2*.3) : x.puan; x.tah = tahminYol(x, pz); });
    R.tum = R.tum || {}; R.tum[pz] = L.map(x => ({ k:x.k, f:x.f, puan:x.puan, toplam:x.toplam, karar:x.karar, eylem:x.plan.eylem, temel:x.temel || null, tah:x.tah, sc:x.sc || null, uz:x.uz ?? null, dt:x.dt || null, al:x.plan.al, stop:x.plan.stop, H:x.plan.H }));
    const esik = ES[pz]?.v ?? 15;
    const tk = x => (1 + (x.temel ? (x.temel.puan - 50)/200 : 0))*(x.scBonus || 1)*(x.dtKat || 1);   // v4.2 temel kalite siralamaya katilir; cok zayif temel (< 20) AL listesine girmez
    const al = L.filter(x => x.puan >= esik && x.plan.eylem === "AL" && x.ort > 0 && x.p > x.baz - .01 && !(x.temel && x.temel.puan < 20)).sort((a, b) => (b.ort*(.5 + b.p)*tk(b)) - (a.ort*(.5 + a.p)*tk(a)));
    const izle = L.filter(x => !al.includes(x) && x.puan >= 0 && x.puan < 15 && x.egim >= 10 && x.ort > 0).sort((a, b) => b.egim - a.egim);
    const kac = L.filter(x => x.puan <= -40).sort((a, b) => a.puan - b.puan);
    const kisa = x => ({ k:x.k, kod:x.kod, f:x.f, puan:x.puan, toplam:x.toplam, temel:x.temel || null, tah:x.tah, sc:x.sc || null, uz:x.uz ?? null, dt:x.dt || null, karar:x.karar, eylem:x.plan.eylem, al:x.plan.al, stop:x.plan.stop, H:x.plan.H, rr:+x.plan.rr.toFixed(2), p:+x.p.toFixed(3), ort:+(x.ort*100).toFixed(2), n:x.n, baz:+x.baz.toFixed(3), yas:x.yas, uzama:+x.uzama.toFixed(2), one:x.one, egim:x.egim, rsi:+(x.rsi || 0).toFixed(0) });
    R.pazar[pz] = al.slice(0, 10).map(kisa); R.izle[pz] = izle.slice(0, 6).map(kisa); R.kacin[pz] = kac.slice(0, 6).map(kisa); }
  // karne: gunde bir kez her piyasanin ilk 5'ini kaydet, 10 gun sonra hedef/stop/sure sonucuyla kapat
  const kay = (eski?.kayit || []).slice(-600), gun = new Date(Date.now() + 3*3600000).toISOString().slice(0, 10);
  for(const o of kay.filter(o => !o.sonuc)){ const F = fiyatlar[o.k]; if(!F) continue; const bas = F.t.findIndex(t => t*1000 > o.t); if(bas < 0) continue; let s = null;
    for(let j = bas, say = 0; j < F.c.length && say < ONERI_H; j++, say++){ if(F.l[j] <= o.stop){ s = { sonuc:"stop", getiri:+((o.stop/o.f - 1)*100).toFixed(2) }; break; } if(F.h[j] >= o.hedef){ s = { sonuc:"hedef", getiri:+((o.hedef/o.f - 1)*100).toFixed(2) }; break; } }
    if(!s && F.c.length - bas >= ONERI_H) s = { sonuc:"süre", getiri:+((F.c[bas + ONERI_H - 1]/o.f - 1)*100).toFixed(2) };
    if(s) Object.assign(o, s, { kt:Date.now() }); }
  if(!kay.some(o => o.gun === gun)) for(const pz of ["bist", "nasdaq", "kripto"]) (R.pazar[pz] || []).slice(0, 5).forEach(x => kay.push({ gun, t:Date.now(), k:x.k, pz, f:x.f, hedef:x.H[0], stop:x.stop, p:x.p }));
  R.kayit = kay; const K = kay.filter(o => o.sonuc && Date.now() - o.t < 90*86400000);
  R.karne = { n:K.length, hedef:K.filter(o => o.sonuc === "hedef").length, stop:K.filter(o => o.sonuc === "stop").length, kar:K.filter(o => o.getiri > 0).length, ort:K.length ? +(K.reduce((a, o) => a + o.getiri, 0)/K.length).toFixed(2) : null,
    beklenen:K.length ? +(K.reduce((a, o) => a + (o.p || 0), 0)/K.length).toFixed(3) : null, acik:kay.filter(o => !o.sonuc).length };
  // konsey agirliklarini ogren: egitim donemindeki korelasyon (IC) agirligi belirler, test doneminde tutmuyorsa etkisi kisilir; eski agirliklarla yumusatilir
  if(ogrenGun){ const ic = S => { const [n, sx, sy, sxy, sxx, syy] = S; if(n < 80) return null; const vx = sxx/n - (sx/n)**2, vy = syy/n - (sy/n)**2; return vx > 1e-9 && vy > 1e-9 ? (sxy/n - sx*sy/n/n)/Math.sqrt(vx*vy) : null; };
    const yeni = { t:Date.now(), pazar:{} }; let deg = 0;
    for(const pz of Object.keys(OG)){ const M = {}; for(const [ad, S] of Object.entries(OG[pz])){ const a = ic(S.tr), b = ic(S.te); if(a == null) continue;
        let c = Math.max(.3, Math.min(2, 1 + 8*a)); if(b == null || Math.sign(b) !== Math.sign(a) || Math.abs(b) < .01) c = 1 + (c - 1)*.3;
        const o = KW.pazar?.[pz]?.[ad]?.c ?? 1, cc = +(o*.6 + c*.4).toFixed(3); if(Math.abs(cc - o) > .02) deg++; M[ad] = { c:cc, tr:+a.toFixed(4), te:b == null ? null : +b.toFixed(4), n:S.tr[0] + S.te[0] }; }
      yeni.pazar[pz] = M; }
    yeni.degisen = deg; yeni.gecmis = (KW.gecmis || []).concat([{ t:Date.now(), degisen:deg }]).slice(-60); R.kzW = yeni;
    console.log(`konsey ogrendi: ${Object.entries(yeni.pazar).map(([pz, M]) => { const E = Object.entries(M).sort((x, y) => y[1].c - x[1].c); return `${pz} ↑${E.slice(0, 2).map(e => e[0] + " x" + e[1].c).join(", ")} ↓${E.slice(-2).map(e => e[0] + " x" + e[1].c).join(", ")}`; }).join(" | ")} · ${deg} agirlik degisti`); }
  else R.kzW = KW;
  // AL esigi: son 60 gunde sonuclanan onerilerin ortalamasi negatifse esik yukselir (daha secici), iyiyse yavasca 15'e iner. Gunde en fazla bir adim.
  for(const pz of ["bist", "nasdaq", "kripto"]){ const o = ES[pz] || { v:15, t:0 }, Kp = kay.filter(x => x.pz === pz && x.sonuc && Date.now() - x.t < 60*86400000);
    if(Kp.length >= 15 && Date.now() - (o.t || 0) > 20*3600000){ const ort = Kp.reduce((a, x) => a + x.getiri, 0)/Kp.length, isb = Kp.filter(x => x.getiri > 0).length/Kp.length;
      const v = ort < 0 || isb < .42 ? Math.min(45, o.v + 5) : ort > .8 && isb >= .5 ? Math.max(15, o.v - 5) : o.v;
      ES[pz] = { v, t:Date.now(), n:Kp.length, ort:+ort.toFixed(2), isabet:+isb.toFixed(3), onceki:o.v }; if(v !== o.v) console.log(`oneri esigi ${pz}: ${o.v} -> ${v} (son ${Kp.length} oneri ort %${ort.toFixed(2)}, isabet %${Math.round(isb*100)})`); }
    else ES[pz] = { ...o, v:o.v ?? 15 }; }
  R.esik = ES;
  // v4.5 dip/tepe karnesi + kalibrasyon: soyledigimiz olasilik ile gerceklesen arasindaki oran (en az 20 sonuc), olasiliklar bununla duzeltilir
  Object.values(DTK).forEach(q => { q.isabet = q.n ? +(q.ok/q.n).toFixed(3) : null; q.ort = q.n ? +(q.ps/q.n).toFixed(3) : null; q.kal = q.n >= 20 && q.ort > 0 ? +Math.max(.6, Math.min(1.5, q.isabet/q.ort)).toFixed(3) : null; });
  R.dtArsiv = DTA.filter(e => !e.bitti); R.dtKarne = DTK; DT_KAL_SIMDI = null;
  R.sure = Math.round((Date.now() - t0)/1000); return R; }

/* ---------- v3.0 ekonomik takvim (TradingView, ucretsiz): ABD, Turkiye, Euro bolgesi + buyukler · 6 saatte bir ---------- */
const EKO_TR = [[/non[ -]?farm payrolls/i, "Tarım dışı istihdam"], [/core inflation rate yoy/i, "Çekirdek enflasyon (yıllık)"], [/core inflation rate mom/i, "Çekirdek enflasyon (aylık)"],
  [/inflation rate yoy/i, "Enflasyon (yıllık)"], [/inflation rate mom/i, "Enflasyon (aylık)"], [/core pce price index/i, "Çekirdek PCE enflasyonu"], [/fed interest rate decision/i, "Fed faiz kararı"],
  [/interest rate decision/i, "Faiz kararı"], [/fomc minutes/i, "Fed toplantı tutanakları"], [/fomc press conference/i, "Fed basın toplantısı"], [/fed chair .* speech/i, "Fed başkanı konuşuyor"],
  [/unemployment rate/i, "İşsizlik oranı"], [/gdp growth rate/i, "Büyüme (GSYH)"], [/retail sales mom/i, "Perakende satışlar (aylık)"], [/retail sales yoy/i, "Perakende satışlar (yıllık)"],
  [/ppi mom/i, "ÜFE (aylık)"], [/ppi yoy/i, "ÜFE (yıllık)"], [/ism manufacturing pmi/i, "ISM imalat PMI"], [/ism services pmi/i, "ISM hizmet PMI"], [/initial jobless claims/i, "İşsizlik başvuruları"],
  [/jolts job openings/i, "Açık iş ilanları (JOLTS)"], [/adp employment change/i, "ADP özel istihdam"], [/michigan consumer sentiment/i, "Michigan tüketici güveni"], [/consumer confidence/i, "Tüketici güveni"],
  [/current account/i, "Cari denge"], [/balance of trade/i, "Dış ticaret dengesi"], [/industrial production/i, "Sanayi üretimi"], [/manufacturing pmi/i, "İmalat PMI"], [/capacity utilization/i, "Kapasite kullanımı"],
  [/ecb press conference/i, "ECB basın toplantısı"], [/deposit facility rate/i, "ECB mevduat faizi"], [/one-week repo rate/i, "TCMB politika faizi"]];
async function ekoTakvim(){ const now = Date.now(), from = new Date(now - 86400000).toISOString(), to = new Date(now + 15*86400000).toISOString();
  const r = await jget(`https://economic-calendar.tradingview.com/events?from=${from}&to=${to}&countries=US,TR,EU,DE,GB,CN,JP`, 2, { headers:{ Origin:"https://www.tradingview.com", Referer:"https://www.tradingview.com/", "User-Agent":"Mozilla/5.0" } });
  const tr = t => { for(const [re, a] of EKO_TR) if(re.test(t)) return a; return t; }, sayi = v => v == null || v === "" ? null : v;
  const L = (r?.result || []).filter(e => e.date && (e.importance >= 0 || ["US", "TR"].includes(e.country))).map(e => ({ t:Date.parse(e.date), u:e.country, ad:tr(e.title || e.indicator || ""), onem:e.importance ?? 0,
      b:sayi(e.forecast), o:sayi(e.previous), g:sayi(e.actual), br:e.unit && e.unit !== "%" ? "" : e.unit === "%" ? "%" : "" })).filter(e => isFinite(e.t)).sort((a, b) => a.t - b.t).slice(0, 220);
  if(!L.length) throw new Error("bos cevap"); return { t:now, L }; }
/* ---------- v4.3 korelasyon: son 30 gunluk gunluk getirilerden (calisma basina bir kez, sadece aday + acik varliklar) ---------- */
async function korelasyonKur(K){ const S = [...new Set(K)].slice(0, 60); if(S.length < 2) return null; const G = {};
  await havuz(S, 6, async k => { try{ const [t, kod] = k.split(":"); const R = t === "KRIPTO" ? kapaliMumlar(await klines(kod + "USDT", "1d", 40)) : kapaliMumlar(await yahoo(t === "BIST" ? kod + ".IS" : kod, "1d", "3mo"));
      const m = new Map(); for(let i = 1; i < R.c.length; i++) m.set(Math.floor((R.t[i] + 3*3600)/86400), R.c[i]/R.c[i - 1] - 1); G[k] = m; }catch(e){} });
  const onb = {}; return (a, b) => { if(a === b) return 1; const key = a < b ? a + "|" + b : b + "|" + a; if(key in onb) return onb[key]; const A = G[a], B = G[b]; if(!A || !B) return onb[key] = null;
    const x = [], y = []; A.forEach((v, g) => { if(B.has(g)){ x.push(v); y.push(B.get(g)); } }); const n = x.length; if(n < 15) return onb[key] = null;
    const mx = x.reduce((s, v) => s + v, 0)/n, my = y.reduce((s, v) => s + v, 0)/n; let c = 0, vx = 0, vy = 0; for(let i = 0; i < n; i++){ c += (x[i] - mx)*(y[i] - my); vx += (x[i] - mx)**2; vy += (y[i] - my)**2; }
    return onb[key] = vx && vy ? c/Math.sqrt(vx*vy) : null; }; }
/* ---------- v4.3 haftalik Bay Pipo raporu (pazar aksami telefona + bot ekranina) ---------- */
function haftalikRapor(kasa, D){ const hafta = Date.now() - 7*86400000, AD = { karma:"Ana kasa", disiplin:"Disiplinli", trader:"Trader", her:"Piyango", kumar:"Kumar" }, K = {};
  for(const [k, ad] of Object.entries(AD)){ const X = kasa[k]; if(!X) continue; const G = (X.gecmis || []).filter(g => (g.ct || 0) >= hafta), kz = G.reduce((t, g) => t + (g.kz || 0), 0);
    K[k] = { ad, n:G.length, kz:Math.round(kz), isabet:G.length ? Math.round(G.filter(g => g.net > 0).length/G.length*100) : null, bakiye:Math.round(X.bakiye), en:G.slice().sort((a, b) => b.net - a.net)[0] || null, kotu:G.slice().sort((a, b) => a.net - b.net)[0] || null }; }
  const tk = (D.takvim?.L || []).filter(e => e.onem >= 1 && e.t > Date.now() && e.t < Date.now() + 7*86400000).slice(0, 4).map(e => `${new Date(e.t + 3*3600000).toISOString().slice(5, 10).split("-").reverse().join(".")} ${e.ad}`);
  return { t:Date.now(), K, makro:D.makro ? { puan:D.makro.puan, etiket:D.makro.etiket } : null, ogrenme:D.oneri?.kzW?.degisen ?? null, esik:D.oneri?.esik || null, takvim:tk, aktifSinyal:(D.buyukSinyal?.L || []).filter(b => b.aktif).map(b => b.ad) }; }
/* ---------- v4.1 BOGA-AYI GOSTERGESI (BofA Bull & Bear mantigi, ucretsiz verilerle) ----------
   0 = herkes korkmus (tarihsel olarak alim firsati) · 10 = herkes acgozlu (tarihsel olarak riskli). Bot 8 ustunde pozisyonlari kucultur, 2 altinda biraz buyutur. */
const fredSon = async id => { const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`, { headers:{ "User-Agent":"Mozilla/5.0" } }); if(!r.ok) throw new Error("FRED " + r.status);
  const L = (await r.text()).trim().split("\n").slice(1).map(x => x.split(",")).filter(x => x[1] && x[1] !== "." && isFinite(+x[1])).map(x => ({ t:x[0], v:+x[1] })); if(!L.length) throw new Error("FRED bos"); return L; };
const kisit = v => Math.max(0, Math.min(10, v));
async function makroGosterge(eski, ctx){ if(eski?.t && Date.now() - eski.t < 3*3600000) return eski; const B = [], ek = (ad, deger, puan, not) => { if(puan != null && isFinite(puan)) B.push({ ad, deger, puan:+kisit(puan).toFixed(1), not }); };
  await Promise.all([
    (async () => { const r = await fetch("https://production.dataviz.cnn.io/index/fearandgreed/graphdata", { headers:{ "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124", Referer:"https://edition.cnn.com/", Accept:"application/json" } }); const j = await r.json(); const v = +j?.fear_and_greed?.score;
      if(isFinite(v)) ek("CNN Korku-Açgözlülük (ABD hisse)", Math.round(v), v/10, v < 25 ? "aşırı korku" : v > 75 ? "aşırı açgözlülük" : v < 45 ? "korku" : v > 55 ? "açgözlülük" : "nötr"); })().catch(e => console.log("makro CNN:", e.message)),
    (async () => { const j = await jget("https://api.alternative.me/fng/?limit=1", 2); const v = +j?.data?.[0]?.value; if(isFinite(v)) ek("Kripto Korku-Açgözlülük", v, v/10, j.data[0].value_classification); })().catch(e => console.log("makro kripto FNG:", e.message)),
    (async () => { const [v, v3] = await Promise.all([yahoo("^VIX", "1d", "3mo"), yahoo("^VIX3M", "1d", "3mo").catch(() => null)]); const x = v.c[v.c.length - 1];
      ek("VIX (korku endeksi)", +x.toFixed(1), 10 - (x - 11)*.45, x > 30 ? "panik" : x > 20 ? "tedirgin" : x < 14 ? "fazla rahat" : "normal");
      if(v3?.c?.length){ const r = x/v3.c[v3.c.length - 1]; ek("VIX vade yapısı (kısa/uzun)", +r.toFixed(2), (1.05 - r)/.25*10, r > 1 ? "kısa vadeli panik (genelde dip yakın)" : r < .85 ? "rehavet" : "normal"); } })().catch(e => console.log("makro VIX:", e.message)),
    (async () => { const L = await fredSon("BAMLH0A0HYM2"), s = L[L.length - 1].v, o = L[Math.max(0, L.length - 22)].v; ek("Riskli şirket tahvil faiz farkı", +s.toFixed(2), 10 - (s - 2.3)*2.1, `${s - o >= 0 ? "+" : ""}${(s - o).toFixed(2)} puan (1 ay) · ${s - o > .5 ? "kredi stresi artıyor" : "sakin"}`); })().catch(e => console.log("makro HY:", e.message)),
    (async () => { const R = await yahoo("QQQ", "1d", "1y"), c = R.c, n = c.length, m = c.slice(-200).reduce((a, b) => a + b, 0)/Math.min(200, n), d = (c[n - 1]/m - 1)*100; ek("NASDAQ'ın 200 günlüğe uzaklığı", +d.toFixed(1) + "%", 5 + d/2, d > 12 ? "çok uzaklaştı" : d < -5 ? "trend aşağı" : "normal"); })().catch(e => console.log("makro QQQ:", e.message)),
    (async () => { const R = ctx?.RJB?.R; if(!R?.c?.length) return; const c = R.c, n = c.length, m = c.slice(-200).reduce((a, b) => a + b, 0)/Math.min(200, n), d = (c[n - 1]/m - 1)*100; ek("BIST 100'ün 200 günlüğe uzaklığı", +d.toFixed(1) + "%", 5 + d/2.5, d > 15 ? "çok uzaklaştı" : d < -5 ? "trend aşağı" : "normal"); })().catch(e => console.log("makro XU100:", e.message)),
    Promise.resolve() ]);   // v5.0: AI brifingi kaldirildi (Bay Pipo kendi olculebilir verileriyle calisir)
  let egri = null; try{ const L = await fredSon("T10Y2Y"); egri = { v:L[L.length - 1].v, o:L[Math.max(0, L.length - 60)].v }; }catch(e){}
  if(!B.length) throw new Error("hicbir kaynak okunamadi"); const puan = +(B.reduce((t, b) => t + b.puan, 0)/B.length).toFixed(1);
  const etiket = puan >= 8 ? "AŞIRI AÇGÖZLÜLÜK" : puan >= 6.5 ? "iyimser" : puan > 3.5 ? "nötr" : puan > 2 ? "korku" : "AŞIRI KORKU";
  const sinyal = puan >= 8 ? "SAT bölgesi: herkes iyimserken risk azaltılır (BofA kuralı)" : puan <= 2 ? "AL bölgesi: herkes korkarken fırsat aranır (BofA kuralı)" : null;
  const gecmis = (eski?.gecmis || []).concat([{ t:Date.now(), p:puan }]).filter(x => Date.now() - x.t < 120*86400000); const G = []; gecmis.forEach(x => { const g = new Date(x.t).toISOString().slice(0, 10); if(!G.length || G[G.length - 1].g !== g) G.push({ g, t:x.t, p:x.p }); else G[G.length - 1].p = x.p; });
  console.log(`Boga-Ayi gostergesi: ${puan}/10 (${etiket}) · ${B.length} kaynak${egri ? ` · faiz egrisi 10y-2y ${egri.v}` : ""}`);
  return { t:Date.now(), puan, etiket, sinyal, B, egri, gecmis:G.map(x => ({ t:x.t, p:x.p })) }; }
/* ---------- v4.1 BUYUK SINYALLER: profesyonellerin izledigi klasik alarmlar + gecmiste ne kadar tuttugu ---------- */
const smaS = (c, n) => c.map((_, i) => i < n - 1 ? null : c.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0)/n);
function sinyalGecmis(R, olaylar, ileri = 60){ const S = olaylar.filter(i => i + ileri < R.c.length).map(i => R.c[i + ileri]/R.c[i] - 1); if(!S.length) return null; return { n:S.length, ort:+(S.reduce((a, b) => a + b, 0)/S.length*100).toFixed(1), isabet:+(S.filter(x => x > 0).length/S.length).toFixed(2), gun:ileri }; }
async function buyukSinyaller(eski){ const L = [], gunAd = t => new Date(t*1000).toISOString().slice(0, 10);
  const kesisim = async (sym, ad) => { const R = await yahoo(sym, "1d", "10y"), c = R.c, s50 = smaS(c, 50), s200 = smaS(c, 200), A = [], D = [], Y = [], Z = [];
    for(let i = 201; i < c.length; i++){ if(s50[i] > s200[i] && s50[i - 1] <= s200[i - 1]) A.push(i); if(s50[i] < s200[i] && s50[i - 1] >= s200[i - 1]) D.push(i); if(c[i] > s200[i] && c[i - 1] <= s200[i - 1]) Y.push(i); if(c[i] < s200[i] && c[i - 1] >= s200[i - 1]) Z.push(i); }
    const n = c.length - 1, son = (X) => X.length ? X[X.length - 1] : -1;
    const sA = son(A), sD = son(D), kes = sA > sD ? { yon:1, i:sA } : { yon:-1, i:sD };
    L.push({ ad:`${ad}: ${kes.yon > 0 ? "Altın kesişim" : "Ölüm kesişimi"} (50/200 gün)`, yon:kes.yon, aktif:n - kes.i <= 15, tarih:kes.i >= 0 ? gunAd(R.t[kes.i]) : null, gecmis:sinyalGecmis(R, kes.yon > 0 ? A : D), not:kes.yon > 0 ? "Orta vadeli trend yukarı döndü." : "Orta vadeli trend aşağı döndü." });
    const sY = son(Y), sZ = son(Z), fy = sY > sZ ? { yon:1, i:sY } : { yon:-1, i:sZ };
    L.push({ ad:`${ad}: fiyat 200 günlüğün ${fy.yon > 0 ? "üstüne çıktı" : "altına indi"}`, yon:fy.yon, aktif:n - fy.i <= 7, tarih:fy.i >= 0 ? gunAd(R.t[fy.i]) : null, gecmis:sinyalGecmis(R, fy.yon > 0 ? Y : Z, 60), not:fy.yon > 0 ? "Uzun vadeli trend olumluya döndü." : "Uzun vadeli trend bozuldu; fonlar genelde risk azaltır." });
    return R; };
  const spx = await kesisim("^GSPC", "S&P 500").catch(e => { console.log("sinyal SPX:", e.message); return null; });
  await kesisim("XU100.IS", "BIST 100").catch(e => console.log("sinyal XU100:", e.message)); await kesisim("BTC-USD", "Bitcoin").catch(e => console.log("sinyal BTC:", e.message));
  try{ const V = await yahoo("^VIX", "1d", "10y"), c = V.c, n = c.length - 1, O = []; for(let i = 20; i < c.length; i++){ if(c[i] < 25 && c[i - 1] >= 25 && Math.max(...c.slice(i - 20, i)) > 30) O.push(i); }
    let G = null; if(spx){ const m = new Map(spx.t.map((t, i) => [Math.floor(t/86400), i])); const idx = O.map(i => m.get(Math.floor(V.t[i]/86400))).filter(x => x != null); G = sinyalGecmis(spx, idx, 60); }
    const sO = O.length ? O[O.length - 1] : -1; L.push({ ad:"VIX paniği bitti (30 üstünden 25 altına)", yon:1, aktif:sO >= 0 && n - sO <= 10, tarih:sO >= 0 ? gunAd(V.t[sO]) : null, gecmis:G, not:`VIX şu an ${c[n].toFixed(1)}. Panik sonrası dönüşler tarihsel olarak iyi alım fırsatı olmuş.` });
    L.push({ ad:"VIX 30 üstünde: piyasada panik", yon:-1, aktif:c[n] > 30, tarih:null, gecmis:null, not:"Çok yüksek oynaklık: pozisyonlar küçük tutulur." }); }catch(e){ console.log("sinyal VIX:", e.message); }
  try{ const E = await fredSon("T10Y2Y"), v = E[E.length - 1].v, eskiV = E[Math.max(0, E.length - 130)].v; L.push({ ad:v < 0 ? "Faiz eğrisi ters (resesyon uyarısı)" : eskiV < 0 && v >= 0 ? "Faiz eğrisi tersten düzeldi" : "Faiz eğrisi normal", yon:v < 0 || (eskiV < 0 && v >= 0) ? -1 : 1, aktif:v < 0 || (eskiV < 0 && v >= 0), tarih:E[E.length - 1].t, gecmis:null, not:`ABD 10 yıl - 2 yıl farkı ${v.toFixed(2)}. Tarihsel olarak ters eğri ve ardından düzelme, 6-18 ay içinde resesyonların habercisi olmuş.` }); }catch(e){ console.log("sinyal egri:", e.message); }
  try{ const H = await fredSon("BAMLH0A0HYM2"), v = H[H.length - 1].v, o = H[Math.max(0, H.length - 22)].v; L.push({ ad:"Kredi stresi (riskli tahvil farkı 1 ayda +0,75 puan)", yon:-1, aktif:v - o >= .75, tarih:H[H.length - 1].t, gecmis:null, not:`Fark ${v.toFixed(2)} (1 ayda ${v - o >= 0 ? "+" : ""}${(v - o).toFixed(2)}). Kredi piyasası hisseden önce bozulur; büyük düşüşlerin erken uyarısı.` }); }catch(e){ console.log("sinyal HY:", e.message); }
  if(!L.length) throw new Error("veri yok"); const yeni = L.filter(x => x.aktif).map(x => x.ad); console.log(`buyuk sinyaller: ${L.length} sinyal, aktif ${yeni.length}${yeni.length ? ": " + yeni.join(" | ") : ""}`); return { t:Date.now(), L }; }
/* ---------- v3.2 TEFAS fonlari (gunluk fiyat + getiriler) ---------- */
const TEFAS = "https://www.tefas.gov.tr/api/DB", TEFAS_H = { "Content-Type":"application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With":"XMLHttpRequest", Origin:"https://www.tefas.gov.tr", Referer:"https://www.tefas.gov.tr/TarihselVeriler.aspx", "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36", Accept:"application/json, text/javascript, */*; q=0.01" };
const tfTarih = d => `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
async function tefasPost(yol, alan){ const r = await fetch(`${TEFAS}/${yol}`, { method:"POST", headers:TEFAS_H, body:new URLSearchParams(alan).toString() }); if(!r.ok) throw new Error("TEFAS " + r.status); const t = await r.text(); try{ return JSON.parse(t); }catch(e){ throw new Error("TEFAS json degil (" + t.slice(0, 60) + ")"); } }
/* v4.9.3 TEFAS 2026'da eski ASP.NET uclarini (BindHistoryInfo) kapatti; yeni JSON API: /api/funds/fonGetiriBazliBilgiGetir (liste + getiriler) ve /api/funds/fonFiyatBilgiGetir (fon basina fiyat).
   Belgesiz oldugu icin alan adlari esnek okunur; ilk turda gelen alan adlari loga yazilir. */
/* ---------- v5.1 HALKA ARZ AVCISI ----------
   Kaynaklar (GitHub'dan erisilebilen): endeks24 "halka arz soz tutma karnesi" = gecmis arzlarin gercek sonuclari (katilimci, kisi basi lot, tavan serisi, ilk gun, 30 gun, bugun, dagitim oranlari, fon kullanimi);
   getmidas halka arz takvimi + bulten yazisi = yaklasan arzlar (fiyat, tarih, dagitim, toplam lot, buyukluk, halka aciklik, fon kullanimi).
   Model: katilimci ~ arz buyuklugu (log-dogrusal, yakin arzlara agirlik), kisi basi lot = bireysel lot / katilimci, benzer arzlarin tavan dagilimi, Bay Pipo puani. */
const HZ_H = { "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36", "Accept":"text/html,application/xhtml+xml", "Accept-Language":"tr-TR,tr;q=0.9" };
async function hzGet(url){ const r = await fetch(url, { headers:HZ_H }); if(!r.ok) throw new Error(r.status + " " + url); return r.text(); }
const hzYz = s => { if(s == null) return null; const m = String(s).replace("−", "-").match(/(-?)\s*%\s*(-?[\d.,]+)/); return m ? (m[1] === "-" ? -1 : 1)*hzSay(m[2]) : null; };
function hzE24(h){ const parca = h.split(/<details[^>]*\sid="arz-/).slice(1), L = [];
  for(const p of parca){ const kod = (p.match(/^([A-Z0-9]+)"/) || [])[1]; if(!kod) continue; const at = k => (p.match(new RegExp(`data-${k}="([^"]*)"`)) || [])[1], t = hzMetin(p.slice(0, 12000));
    const o = { kod, ad:(p.match(/class="v5-ak-ad">([^<]+)</) || [])[1] || null, ilk:at("tarih") ? Date.parse(at("tarih") + "T07:00:00Z") : null, simdi:at("getiri") != null ? +at("getiri") : null, g1:at("ilk") != null ? +at("ilk") : null, tavan:at("tavan") != null ? +at("tavan") : null };
    o.fiyat = hzSay((t.match(/Arz fiyatı\s*([\d.,]+)\s*TL/) || [])[1]); o.g30 = hzYz((t.match(/İlk 30 gün sonunda\s*([−\-+]?\s*%\s*[\d.,]+)/) || [])[1]);
    o.kisi = hzSay((t.match(/Katılımcı\s*([\d.]+)\s*kişi/) || [])[1]); o.kisiLot = hzSay((t.match(/Kişi başı ortalama\s*([\d.,]+)\s*lot/) || [])[1]); o.kisiTl = hzSay((t.match(/Kişi başı ortalama\s*[\d.,]+\s*lot\s*([\d.,]+)\s*TL/) || [])[1]);
    const br = t.match(/Yurt İçi Bireysel Yatırımcı\s*%\s*([\d.,]+)/); o.bireyselOran = br ? hzSay(br[1])/100 : null;
    const fon = (t.split("Beyan: halka arz gelirinin kullanım yeri")[1] || "").split("İzahnamede")[0]; const bo = fon.match(/Borç[^\n%]*%\s*([\d.,]+)(?:\s*ile\s*([\d.,]+))?/i); o.fonBorc = bo ? ((hzSay(bo[1]) + hzSay(bo[2] || bo[1]))/2)/100 : 0; o.fonYat = /yatırım|kapasite|makine|tesis|fabrika|ar-ge|proje/i.test(fon);
    o.kurum = (t.match(/Aracı kurum\s*([^\n]+)/) || [])[1]?.trim() || null; o.esit = true;   // borsa istanbul'da bireysel dagitim artik buyuk oranda esit
    if(o.kisi && o.kisiLot){ o.bireyselLot = Math.round(o.kisi*o.kisiLot); if(o.bireyselOran) o.pay = Math.round(o.bireyselLot/o.bireyselOran); if(o.pay && o.fiyat) o.buyukluk = o.pay*o.fiyat; }
    L.push(o); } return L; }
async function hzMidas(eskiDet){ const h = await hzGet("https://www.getmidas.com/halka-arz-takvimi/"), D = { ...(eskiDet || {}) }, L = [];
  for(const m of h.matchAll(/<a class="halka-arz-item" href="([^"]+)">([\s\S]*?)<\/a>/g)){ const b = m[2], t = hzMetin(b), kod = (b.match(/halka-arz-item-code">\s*([^<\s]+)/) || [])[1], bd = (b.match(/badge-([a-z_]+)">\s*([^<]+)/) || []);
    const o = { url:m[1], kod:kod || null, durum:(bd[2] || "").trim(), durumK:bd[1] || "", ad:((b.match(/item-description">\s*([^<]+)/) || [])[1] || "").trim(), fiyat:hzSay((b.match(/item-price">\s*₺?\s*([\d.,]+)/) || [])[1]) };
    o.tarihY = (t.match(/\d{1,2}[\d\-– ,]*\s*(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s*20\d\d/) || [])[0] || null; o.dagitim = /Eşit/i.test(t) ? "Eşit Dağıtım" : /Oransal/i.test(t) ? "Oransal" : null; o.esit = o.dagitim !== "Oransal";
    const T = hzTarih(o.tarihY); o.talepBas = T?.bas || null; o.talepSon = T?.son || null; L.push(o); }
  const yeni = L.filter(o => o.durumK !== "isleme_acildi" || (o.talepSon && o.talepSon > Date.now() - 12*86400000));
  for(const o of yeni){ const e = D[o.url]; if(e?.t && Date.now() - e.t < 12*3600000){ Object.assign(o, e.v); continue; }
    try{ const t = hzMetin(await hzGet(o.url)), v = {};
      v.pay = hzSay((t.match(/toplam\s*([\d.]+)\s*lot/i) || [])[1]); v.buyukluk = hzSay((t.match(/halka arz büyüklüğü\s*([\d.]+)\s*TL/i) || [])[1]); if(!v.buyukluk && v.pay && o.fiyat) v.buyukluk = v.pay*o.fiyat;
      v.aciklik = hzSay((t.match(/halka açıklık oranı\s*%\s*([\d.,]+)/i) || [])[1]); const ort = t.match(/([\d.]+)\s*lotu ise ortak satışı/i); v.ortakSatis = ort && v.pay ? hzSay(ort[1])/v.pay : 0;
      v.pazar = (t.match(/([A-ZÇĞİÖŞÜa-zçğıöşü]+ Pazar)\s*’?'?da işlem/i) || [])[1] || null; v.kod2 = (t.match(/([A-Z]{4,6})\s*koduyla/) || [])[1] || null;
      const fon = (t.match(/geliri;?([\s\S]{0,400}?)için kullanmayı planlıyor/i) || [])[1] || ""; v.fonBorc = /kredi|borç/i.test(fon) ? .25 : 0; v.fonYat = /yatırım|kapasite|makine|fabrika|tesis|proje/i.test(fon); v.fonMetin = fon.trim().slice(0, 300);
      const bo = t.match(/bireysel yatırımcılara?[^.%]{0,60}%\s*([\d.,]+)/i); v.bireyselOran = bo ? hzSay(bo[1])/100 : null; v.t1t2 = /T1\/T2[^.]*uygun olmayacak/i.test(t) ? "T1/T2 bakiye kullanılamaz" : null;
      Object.assign(o, v); if(!o.kod && v.kod2) o.kod = v.kod2; D[o.url] = { t:Date.now(), v }; }catch(e){ console.log("halka arz bulten:", e.message.slice(0, 100)); } await bekle(300); }
  return { yeni, D, n:L.length }; }
const HZ_AY = { ocak:0, şubat:1, subat:1, mart:2, nisan:3, mayıs:4, mayis:4, haziran:5, temmuz:6, ağustos:7, agustos:7, eylül:8, eylul:8, ekim:9, kasım:10, kasim:10, aralık:11, aralik:11 };
function hzMetin(h){ return String(h || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<\/(td|th)>/gi, " | ").replace(/<(br|\/tr|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#8211;|&ndash;/g, "-").replace(/&#8217;|&rsquo;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d)).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n"); }
const hzSay = s => { if(s == null) return null; const t = String(s).replace(/\s/g, ""); const m = t.match(/[\d.,]+/); if(!m) return null; let x = m[0]; if(/,\d{1,2}$/.test(x)) x = x.replace(/\./g, "").replace(",", "."); else x = x.replace(/[.,]/g, ""); const n = +x; return isFinite(n) ? n : null; };
function hzTarih(s){ if(!s) return null; const t = s.toLocaleLowerCase("tr"); const ay = Object.keys(HZ_AY).map(k => ({ k, i:t.lastIndexOf(k) })).filter(o => o.i >= 0).sort((a, b) => b.i - a.i)[0]; const yil = +(t.match(/20\d\d/) || [])[0];
  if(!ay || !yil) return null; const gunler = (t.slice(0, ay.i).match(/\d{1,2}/g) || []).map(Number).filter(d => d >= 1 && d <= 31); if(!gunler.length) return null; const m = HZ_AY[ay.k];
  const D = gunler.map((d, i) => Date.UTC(yil, (i < gunler.length - 1 && d > gunler[gunler.length - 1]) ? m - 1 : m, d)); return { bas:Math.min(...D), son:Math.max(...D) }; }
function hzModel(L, piyasa){ const now = Date.now(), gecmis = L.filter(o => o.kisi && o.bireyselLot && o.buyukluk && o.ilk && o.ilk < now - 2*86400000 && now - o.ilk < 2*365*86400000);
  // katilimci ~ buyukluk (log-log), yakin arzlara daha cok agirlik (yari omur 180 gun)
  let a = null, b = null, sd = .5; const P = gecmis.filter(o => o.esit); if(P.length >= 6){ let sw = 0, sx = 0, sy = 0; const W = P.map(o => Math.pow(.5, (now - o.ilk)/(180*86400000)));
    P.forEach((o, i) => { const x = Math.log(o.buyukluk), y = Math.log(o.kisi); sw += W[i]; sx += W[i]*x; sy += W[i]*y; }); const mx = sx/sw, my = sy/sw; let sxx = 0, sxy = 0;
    P.forEach((o, i) => { const x = Math.log(o.buyukluk) - mx, y = Math.log(o.kisi) - my; sxx += W[i]*x*x; sxy += W[i]*x*y; }); b = sxx > 0 ? Math.max(0, Math.min(1, sxy/sxx)) : 0; a = my - b*mx;
    let e = 0; P.forEach((o, i) => { const d = Math.log(o.kisi) - (a + b*Math.log(o.buyukluk)); e += W[i]*d*d; }); sd = Math.sqrt(e/sw) || .5; }
  const brOran = (() => { const r = gecmis.filter(o => o.pay).map(o => o.bireyselLot/o.pay).sort((x, y) => x - y); return r.length ? r[Math.floor(r.length/2)] : .4; })();
  const sicak = (() => { const s = gecmis.filter(o => o.tavan != null).sort((x, y) => y.ilk - x.ilk).slice(0, 6); return s.length ? s.reduce((t, o) => t + o.tavan, 0)/s.length : null; })();
  const tah = o => { if(o.kisi && o.kisiLot && o.ilk && o.ilk < now) return null; const buy = o.buyukluk || (o.pay && o.fiyat ? o.pay*o.fiyat : null); if(!buy || !o.fiyat || a == null) return null;
    const ln = a + b*Math.log(buy), k50 = Math.exp(ln), k25 = Math.exp(ln - .674*sd), k75 = Math.exp(ln + .674*sd), bl = o.bireyselLot || (o.pay ? o.pay*(o.bireyselOran ?? brOran) : null); if(!bl) return null;
    const lot = k => Math.max(1, Math.floor(bl/k)), ben = gecmis.filter(x => x.tavan != null).map(x => ({ x, d:Math.abs(Math.log(x.buyukluk/buy)) + (x.esit === o.esit ? 0 : 1) + Math.min(1, (now - x.ilk)/(365*86400000))*.5 })).sort((p, q) => p.d - q.d).slice(0, 10).map(p => p.x);
    const tv = ben.map(x => x.tavan).sort((p, q) => p - q), med = tv.length ? tv[Math.floor(tv.length/2)] : null, kayip = ben.filter(x => x.g30 != null).length ? ben.filter(x => x.g30 != null && x.g30 < 0).length/ben.filter(x => x.g30 != null).length : null;
    const L50 = lot(k50), tl = L50*o.fiyat, kazanc = med != null ? tl*(Math.pow(1.1, med) - 1) : null;
    let puan = 50; if(med != null) puan += Math.min(25, (med - 2)*6); if(o.iskonto != null) puan += Math.max(-8, Math.min(10, (o.iskonto - 15)/3)); if(o.fonBorc) puan -= o.fonBorc >= .3 ? 10 : 5; if(o.fonYat) puan += 4; if(o.ortakSatis > .5) puan -= 8; if(/1 Yıl|2 Yıl|3 Yıl/i.test(o.satmama || "")) puan += 3;
    if(o.aciklik != null && o.aciklik > 35) puan -= 4; if(buy > 5e9) puan -= 6; if(sicak != null) puan += Math.max(-8, Math.min(8, (sicak - 3)*3)); if(!o.esit) puan -= 6; if(piyasa === "BEKLE") puan -= 5; if(kayip != null) puan -= Math.round(kayip*10); puan = Math.max(0, Math.min(100, Math.round(puan)));
    return { kisi:[Math.round(k25), Math.round(k50), Math.round(k75)], lot:[lot(k75), L50, lot(k25)], tl:Math.round(tl), tavanMed:med, tavanDag:tv, kayip, kazanc:kazanc != null ? Math.round(kazanc) : null, puan, karar:puan >= 65 ? "KATIL" : puan >= 45 ? "KÜÇÜK KATIL" : "PAS", benzer:ben.slice(0, 5).map(x => x.kod) }; };
  return { tah, a, b, sd, n:P.length, brOran, sicak }; }
async function halkaArzTara(eski, piyasa){ const now = Date.now();
  let G = []; try{ G = hzE24(await hzGet("https://www.endeks24.com/halka-arz-soz-tutma-karnesi")); }catch(e){ console.log("halka arz gecmisi alinamadi:", e.message.slice(0, 100)); G = eski?.gecmisHam || []; }
  let Y = { yeni:[], D:eski?.midasD || {} }; try{ Y = await hzMidas(eski?.midasD); }catch(e){ console.log("halka arz takvimi alinamadi:", e.message.slice(0, 100)); }
  const M = hzModel(G, piyasa), kodlar = new Set(G.map(o => o.kod));
  const yaklasan = Y.yeni.filter(o => !(o.kod && kodlar.has(o.kod) && o.durumK === "isleme_acildi")).map(o => ({ ...o, tah:M.tah(o) })).sort((a, b) => (a.talepBas || 9e15) - (b.talepBas || 9e15));
  const iy = G.filter(o => o.tavan != null && o.ilk && now - o.ilk < 400*86400000), ist = iy.length ? { n:iy.length, ort:+(iy.reduce((t, o) => t + o.tavan, 0)/iy.length).toFixed(1), hic:iy.filter(o => o.tavan === 0).length/iy.length, bes:iy.filter(o => o.tavan >= 5).length/iy.length, kayip30:iy.filter(o => o.g30 != null && o.g30 < 0).length/Math.max(1, iy.filter(o => o.g30 != null).length), bugunZarar:iy.filter(o => o.simdi != null && o.simdi < 0).length/Math.max(1, iy.filter(o => o.simdi != null).length) } : null;
  const gecmis = G.slice().sort((a, b) => (b.ilk || 0) - (a.ilk || 0)).slice(0, 60);
  console.log(`halka arz avcisi: gecmis ${G.length} arz (${G.filter(o => o.kisi).length} sonuclu), takvimde ${Y.n || 0}, yaklasan ${yaklasan.length}, model n=${M.n}${ist ? `, ort tavan ${ist.ort}, 30 gunde zararda %${Math.round(ist.kayip30*100)}` : ""}`);
  yaklasan.slice(0, 3).forEach(o => console.log("  yaklasan:", JSON.stringify({ kod:o.kod, durum:o.durum, fiyat:o.fiyat, pay:o.pay, buy:o.buyukluk, tarih:o.tarihY, tah:o.tah && { lot:o.tah.lot, kisi:o.tah.kisi, tavan:o.tah.tavanMed, karar:o.tah.karar, puan:o.tah.puan } })));
  return { t:now, gecmis, gecmisHam:G, midasD:Y.D, yaklasan:yaklasan.slice(0, 12), ist, model:{ n:M.n, b:M.b, sd:M.sd, brOran:M.brOran, sicak:M.sicak } }; }
async function tefasJson(yol, govde){ const r = await fetch(`https://www.tefas.gov.tr/api/funds/${yol}`, { method:"POST", headers:{ "Content-Type":"application/json", "Accept":"application/json, text/plain, */*", "User-Agent":"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36", "Origin":"https://www.tefas.gov.tr", "Referer":"https://www.tefas.gov.tr/" }, body:JSON.stringify(govde) });
  if(!r.ok) throw new Error("TEFAS " + r.status); const j = await r.json(); return j?.resultList || j?.data || (Array.isArray(j) ? j : []); }
const tfAl = (x, re) => { for(const k of Object.keys(x || {})) if(re.test(k)) return x[k]; return null; };
const tfSay = v => { if(v == null || v === "") return null; if(typeof v === "number") return v; const t = String(v).trim(); const n = +(/,\d+$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t); return isFinite(n) ? n : null; };
const tfZaman = v => { if(v == null) return null; if(typeof v === "number") return v > 1e12 ? v : v > 1e9 ? v*1000 : null; const t = String(v); let m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/); if(m) return Date.UTC(+m[1], +m[2] - 1, +m[3]); m = t.match(/^(\d{2})\.(\d{2})\.(\d{4})/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) : null; };
let TEFAS_LOG = false;
async function tefasFonlar(){
  const L0 = await tefasJson("fonGetiriBazliBilgiGetir", { dil:"TR", fonTipi:"YAT", kurucuKodu:null, sfonTurKod:null, fonTurAciklama:null, islem:1, fonTurKod:null, fonGrubu:null, donemGetiri1a:"1", donemGetiri3a:"1", donemGetiri6a:"1", donemGetiri1y:"1", donemGetiriyb:"1", donemGetiri3y:"1", donemGetiri5y:"1", basTarih:null, bitTarih:null, calismaTipi:2, getiriOrani:"1" });
  if(!L0.length) throw new Error("bos liste (yeni API)"); if(!TEFAS_LOG){ TEFAS_LOG = true; console.log("TEFAS yeni API alanlari:", Object.keys(L0[0]).join(",")); }
  const n2 = v => { const x = tfSay(v); return x == null ? null : +x.toFixed(2); };
  const L = L0.map(x => ({ k:tfAl(x, /^fon_?kod/i), a:tfAl(x, /unvan/i), tur:tfAl(x, /tur.*aciklama|turaciklama/i), f:tfSay(tfAl(x, /^(son)?fiyat$/i)),
      a1:n2(tfAl(x, /getiri_?1_?a$/i)), a3:n2(tfAl(x, /getiri_?3_?a$/i)), a6:n2(tfAl(x, /getiri_?6_?a$/i)), y1:n2(tfAl(x, /getiri_?1_?y$/i)), yb:n2(tfAl(x, /getiri_?yb$/i)), y3:n2(tfAl(x, /getiri_?3_?y$/i)), b:Math.round(tfSay(tfAl(x, /portfoy.*buyuk/i)) || 0), y:tfSay(tfAl(x, /kisi.*say|yatirimci/i)) || 0, g1:null, t:null })).filter(x => x.k);
  // fiyat ve gunluk degisim: en cok getirili / en buyuk ~120 fon icin fon basina fiyat ucu
  const sec = [...L].sort((a, b) => (b.y1 ?? -1e9) - (a.y1 ?? -1e9)).slice(0, 80).concat([...L].sort((a, b) => b.b - a.b).slice(0, 40)), gor = new Set();
  await havuz(sec.filter(x => !gor.has(x.k) && gor.add(x.k)), 6, async x => { const F = await tefasJson("fonFiyatBilgiGetir", { fonKodu:x.k, dil:"TR", periyod:1 }); const A = F.map(r => ({ t:tfZaman(tfAl(r, /^tarih$/i)), f:tfSay(tfAl(r, /^fiyat$/i)) })).filter(r => r.t && r.f > 0).sort((a, b) => a.t - b.t);
    const s = A[A.length - 1], o = A[A.length - 2]; if(s){ x.f = s.f; x.t = s.t; x.g1 = o?.f ? +((s.f/o.f - 1)*100).toFixed(2) : null; } if(!x.a) x.a = tfAl(F[0], /unvan/i); });
  const S = L.filter(x => x.f > 0 || x.y1 != null); if(!S.length) throw new Error("alanlar okunamadi"); return { t:Date.now(), L:S }; }
/* ---------- v3.2 cok yillik temel veri (Yahoo, ucretsiz) ---------- */
const TML_TIP = ["annualTotalRevenue", "annualNetIncome", "annualEBITDA", "annualStockholdersEquity", "annualTotalDebt", "annualDilutedEPS", "annualFreeCashFlow"];
async function temelYillik(sym){ const r = await jget(`${YH}/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}?symbol=${encodeURIComponent(sym)}&type=${TML_TIP.join(",")}&period1=1420070400&period2=${Math.floor(Date.now()/1000)}`, 2, UA);
  const O = {}, Y = new Set(); (r?.timeseries?.result || []).forEach(x => { const tip = x.meta?.type?.[0]; (x[tip] || []).forEach(v => { if(!v?.asOfDate || v.reportedValue?.raw == null) return; const y = v.asOfDate.slice(0, 4); Y.add(y); (O[tip] = O[tip] || {})[y] = v.reportedValue.raw; }); });
  const yil = [...Y].sort().slice(-6); if(!yil.length) throw new Error("veri yok"); const al = t => yil.map(y => O[t]?.[y] ?? null);
  return { t:Date.now(), yil, gelir:al("annualTotalRevenue"), net:al("annualNetIncome"), favok:al("annualEBITDA"), ozk:al("annualStockholdersEquity"), borc:al("annualTotalDebt"), hbk:al("annualDilutedEPS"), nakit:al("annualFreeCashFlow") }; }
async function temelTuru(eski, B, N){ const T = { ...(eski || {}) }; let ilgili = [];
  try{ const [a, b] = await Promise.all([sb("piyasa_takip?select=sembol"), sb("piyasa_portfoy?select=sembol")]); ilgili = [].concat(a || [], b || []).map(x => x.sembol); }catch(e){}
  const S = [...new Set([].concat(ilgili.filter(k => /^(BIST|NASDAQ):/.test(k)), (B || []).slice(0, 25).map(x => "BIST:" + x.kod), (N || []).slice(0, 15).map(x => "NASDAQ:" + x.kod)))];
  const sira = S.filter(k => !T[k] || Date.now() - T[k].t > 7*86400000).slice(0, 30); let n = 0;
  for(const k of sira){ const [tur, kod] = k.split(":"); try{ T[k] = await temelYillik(tur === "BIST" ? kod + ".IS" : kod.replace(".", "-")); n++; }catch(e){ T[k] = { t:Date.now() - 6*86400000, yok:true }; } await bekle(250); }
  for(const k of Object.keys(T)) if(!S.includes(k) && Date.now() - T[k].t > 30*86400000) delete T[k];
  if(sira.length) console.log(`temel veri: ${n}/${sira.length} hisse guncellendi (toplam ${Object.keys(T).length})`); return T; }
/* ---------- v3.2 KAP bildirimleri (herkese acik KAP API) ---------- */
// v6.15 KAP yayin saati: "01.12.2026 18:35:12" (ya da 2 haneli yil) -> Istanbul saati (+03:00). Okunamazsa null (eski haber "simdi geldi" gorunmesin)
function kapTarih(v){ const m = String(v || "").match(/(\d{2})\.(\d{2})\.(\d{2,4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/); if(!m) return null; const y = m[3].length === 2 ? "20" + m[3] : m[3], t = Date.parse(`${y}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:${m[6] || "00"}+03:00`); return Number.isFinite(t) ? t : null; }
/* v6.15 KAP OLAY GUNLUGU (GPT B1): imzali is / ihale / bedelsiz / geri alim bildirimleri; ilk yayin, botun ilk gordugu an, seans dilimi, o anki (gecikmeli) fiyat.
   Sonuclar ileride gunluk veriyle eklenecek; tavan yapanlardan geriye gidilmez, tum olaylar baslangictan kaydedilir. */
const KAP_TUR = [["sozlesme", /sözleşme|sozlesme|anlaşma|sipariş|siparis|iş ilişkisi|yeni iş/i], ["ihale", /ihale/i], ["bedelsiz", /bedelsiz|sermaye artırımı|sermaye artirimi/i], ["geriAlim", /geri alım|geri alim/i]];
function kapSeans(t){ const d = new Date(t + 3*3600000), g = d.getUTCDay(), dk = d.getUTCHours()*60 + d.getUTCMinutes(); if(g === 0 || g === 6) return "hafta sonu"; return dk < 600 ? "seans öncesi" : dk <= 1090 ? "seans içi" : "kapanış sonrası"; }
async function kapOlayIsle(kap, eski){ const O = { gor:{ ...(eski?.gor || {}) }, son:[...(eski?.son || [])] }, simdi = Date.now(); for(const k of Object.keys(O.gor)) if(simdi - O.gor[k] > 5*86400000) delete O.gor[k];
  const Y = (kap?.L || []).filter(b => b.idx && !O.gor[b.idx]); Y.forEach(b => O.gor[b.idx] = simdi);
  const Ev = Y.map(b => { const metin = `${b.baslik} ${b.ozet}`, tur = KAP_TUR.find(([, r]) => r.test(metin))?.[0]; return tur && b.t ? { idx:b.idx, kod:b.kod, tur, baslik:String(b.baslik).slice(0, 160), ozet:String(b.ozet).slice(0, 300), sinif:b.sinif, yayin:b.t, yayinHam:b.ham, ilkGor:simdi, gecikmeDk:Math.round((simdi - b.t)/60000), seans:kapSeans(b.t), ...(eski ? {} : { ilkKurulum:true }) } : null; }).filter(Boolean);
  if(Ev.length){ let F = {}; try{ F = await bldFiyat([...new Set(Ev.flatMap(e => e.kod.map(k => "BIST:" + k)))]); }catch(e){}
    Ev.forEach(e => { const f = F["BIST:" + e.kod[0]]; if(f) e.fiyat = { f:f.f, deg:f.deg, not:"TradingView ~15 dk gecikmeli" }; });
    try{ await sb("piyasa_analiz", "POST", Ev.map(e => ({ user_id:UID, sembol:"KAP:" + e.idx, kaynak:"kapOlay", veri:e }))); }catch(e){ console.log("KAP olay kaydi:", e.message); }
    O.son = [...Ev, ...O.son].slice(0, 120); console.log(`KAP olay: ${Ev.map(e => `${e.kod.join("/")} ${e.tur} (${e.seans}, ${e.gecikmeDk} dk sonra goruldu)`).join(" · ")}`); }
  const okunamayan = (kap?.L || []).filter(b => !b.t).length; if(okunamayan) console.log(`KAP: ${okunamayan} bildirimin saati okunamadi (deney disi)`);
  O.t = simdi; return O; }
async function kapSon(){ const bit = new Date(Date.now() + 3*3600000), bas = new Date(bit.getTime() - 2*86400000), g = d => d.toISOString().slice(0, 10);
  const r = await fetch("https://www.kap.org.tr/tr/api/disclosure/members/byCriteria", { method:"POST", headers:{ "Content-Type":"application/json", "User-Agent":"Mozilla/5.0", Accept:"application/json" }, body:JSON.stringify({ fromDate:g(bas), toDate:g(bit), memberType:"", mkkMemberOidList:[], inactiveMkkMemberOidList:[], disclosureClass:"", subjectList:[], isLate:"", mainSector:"", sector:"", subSector:"", marketOid:"", index:"", bdkReview:"", bdkMemberOidList:[], year:"", term:"", ruleType:"", period:"", fromSrc:false, srcCategory:"", disclosureIndexList:[] }) });
  if(!r.ok) throw new Error("KAP " + r.status); const j = await r.json(); if(!Array.isArray(j)) throw new Error("KAP beklenmeyen cevap");
  const L = j.map(x => ({ t:kapTarih(x.publishDate), ham:String(x.publishDate || ""), kod:String(x.stockCodes || x.fundCode || "").split(/[,\s]+/).filter(Boolean), baslik:x.subject || x.kapTitle || "", ozet:x.summary || "", sirket:x.kapTitle || "", idx:x.disclosureIndex, sinif:x.disclosureClass }))
    .filter(x => x.kod.length).sort((a, b) => b.idx - a.idx).slice(0, 400);
  return { t:Date.now(), L }; }
/* ---------- v3.2 Bay Pipo'nun kendi islemlerinden ogrenen ust model (meta) ---------- */
const META_TIP = ["kir", "dip", "pg", "ml"], META_PZ = ["kripto", "bist", "nasdaq"];
function metaOz(o){ if(!o) return null; const sa = (+o.saat || 0)/24*2*Math.PI;
  return [+o.hk || 0, (+o.rsi || 50)/100, Math.sin(sa), Math.cos(sa), ...META_PZ.map(p => (o.pazar || "kripto") === p ? 1 : 0), ...META_TIP.map(t => o.tip === t ? 1 : 0), ...[0, 1, 2].map(r => (+o.rj || 0) === r ? 1 : 0), Math.max(-3, Math.min(3, (+o.deg || 0)/10)), +o.p || 0]; }
async function metaOgren(eski){ if(eski?.t && Date.now() - eski.t < 20*3600000) return eski; const t0 = new Date(Date.now() - 150*86400000).toISOString();
  const L = (await sbHepsi(`piyasa_sanal?user_id=eq.${UID}&durum=eq.kapali&t=gte.${t0}&select=id,net,t,oz`).catch(() => [])).filter(x => x.oz && x.net != null).sort((a, b) => String(a.t).localeCompare(String(b.t)));
  if(L.length < 300) return { t:Date.now(), n:L.length, aktif:false, not:`${L.length}/300 kapanmış işlem; yeterince birikince kendi geçmişinden öğrenmeye başlar` };
  const X = L.map(x => metaOz(x.oz)), y = L.map(x => +x.net > 0 ? 1 : 0), m = X[0].length, bol = Math.floor(L.length*.7);
  const mu = Array.from({ length:m }, (_, f) => X.slice(0, bol).reduce((t, r) => t + r[f], 0)/bol), sd = Array.from({ length:m }, (_, f) => Math.sqrt(X.slice(0, bol).reduce((t, r) => t + (r[f] - mu[f])**2, 0)/bol) || 1);
  const Z = X.map(r => r.map((v, f) => (v - mu[f])/sd[f])), M = lojistik(Z.slice(0, bol), y.slice(0, bol), 80), Mo = { ...M, mu, sd };
  const te = L.slice(bol).map((x, i) => ({ p:tahmin(Mo, X[bol + i]), net:+x.net })), ort = A => A.length ? A.reduce((t, x) => t + x.net, 0)/A.length : 0;
  let en = null; for(const e of [.4, .45, .5, .55, .6]){ const S = te.filter(x => x.p >= e); if(S.length >= Math.max(30, te.length*.25) && (!en || ort(S) > en.ort)) en = { e, ort:ort(S), n:S.length }; }
  const hepsi = ort(te), aktif = !!(en && en.ort > hepsi + .05 && en.ort > 0);
  console.log(`meta model: ${L.length} kendi islemi, test hepsi ort %${hepsi.toFixed(2)}${en ? `, p>=${en.e} secilenler %${en.ort.toFixed(2)} (${en.n})` : ""} -> ${aktif ? "ACIK (ana kasa filtresi)" : "kapali"}`);
  return { t:Date.now(), n:L.length, w:Mo.w, b:Mo.b, mu, sd, esik:en?.e ?? .5, aktif, te:{ hepsi:+hepsi.toFixed(3), secili:en ? +en.ort.toFixed(3) : null, n:en?.n || 0, toplam:te.length } }; }
/* ---------- v3.2 TELEFONA BILDIRIM (Web Push): fiyat alarmlari, piyasa havasi degisimi, Bay Pipo guclu AL, onemli veri, bilanco, ana kasa islemleri, gun sonu ozeti ---------- */
const WP = require("./bildirim.js");
const BLD_MADEN = { "MADEN:GRALTIN":["GC=F", 1], "MADEN:XAU":["GC=F"], "MADEN:GRGUMUS":["SI=F", 1], "MADEN:XAG":["SI=F"], "MADEN:XPT":["PL=F"], "MADEN:XPD":["PA=F"], "MADEN:HG":["HG=F"],
  "DOVIZ:USDTRY":["USDTRY=X"], "DOVIZ:EURTRY":["EURTRY=X"], "DOVIZ:GBPTRY":["GBPTRY=X"], "DOVIZ:EURUSD":["EURUSD=X"], "DOVIZ:DXY":["DX-Y.NYB"], "DOVIZ:BRENT":["BZ=F"] };
async function bldFiyat(S){ const R = {}, tur = k => String(k).split(":")[0], kod = k => String(k).split(":")[1];
  const tv = async (pazar, tick) => { if(!tick.length) return; try{ const r = await fetch(`${TVB}/${pazar}/scan`, { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ symbols:{ tickers:tick }, columns:["close", "change", "earnings_release_next_date", "dividend_ex_date_upcoming"] }) });
      const j = await r.json(); (j?.data || []).forEach(x => { const k = (pazar === "turkey" ? "BIST:" : "NASDAQ:") + x.s.split(":")[1]; if(!R[k] || x.s.startsWith("NASDAQ:")) R[k] = { f:+x.d[0], deg:+x.d[1], bil:x.d[2], tem:x.d[3] }; }); }catch(e){ console.log("bildirim fiyat", pazar, e.message); } };
  await tv("turkey", S.filter(k => tur(k) === "BIST").map(k => "BIST:" + kod(k))); await tv("america", S.filter(k => tur(k) === "NASDAQ").flatMap(k => ["NASDAQ:" + kod(k), "NYSE:" + kod(k)]));
  const kr = S.filter(k => tur(k) === "KRIPTO"); if(kr.length) try{ const L = await jget(`${BN}/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(kr.map(k => kod(k) + "USDT")))}`); (L || []).forEach(t => { R["KRIPTO:" + t.symbol.replace(/USDT$/, "")] = { f:+t.lastPrice, deg:+t.priceChangePercent }; }); }catch(e){}
  const md = S.filter(k => BLD_MADEN[k]); if(md.length){ const Y = {}, al = async s => { if(Y[s] !== undefined) return Y[s]; try{ const v = await yahoo(s, "1d", "5d"); const n = v.c.length; Y[s] = n ? { f:v.c[n - 1], o:v.c[n - 2] ?? v.c[n - 1] } : null; }catch(e){ Y[s] = null; } return Y[s]; };
    const u = await al("USDTRY=X"); for(const k of md){ const [ys, gram] = BLD_MADEN[k], y = await al(ys); if(!y) continue; const kat = gram ? (u?.f || 0)/31.1035 : 1, ko = gram ? (u?.o || u?.f || 0)/31.1035 : 1; R[k] = { f:y.f*kat, deg:y.o ? (y.f*kat/(y.o*ko) - 1)*100 : 0 }; } }
  return R; }
const trSaat = () => { const d = new Date(Date.now() + 3*3600000); return { h:d.getUTCHours() + d.getUTCMinutes()/60, gun:d.toISOString().slice(0, 10), hafta:d.getUTCDay() }; };
const bp = (v, d = 2) => (+v).toLocaleString("tr-TR", { maximumFractionDigits:d });
async function bildirimTuru(x){ const eski = x.eskiD?.bildirim || {}, gon = { ...(eski.gonderilen || {}) }, now = Date.now(), T = trSaat(); let V;
  try{ const r = await sb("bildirim_anahtar?id=eq.1&select=*"); V = r?.[0] ? { pub:r[0].pub, jwk:r[0].jwk } : null;
    if(!V){ V = WP.vapidUret(); await sb("bildirim_anahtar", "POST", { id:1, pub:V.pub, jwk:V.jwk }, { Prefer:"return=minimal" }); console.log("bildirim: yeni anahtar cifti uretildi"); } }
  catch(e){ if(!eski.kurulumYok) console.log("bildirim kapali (Supabase'de bildirim-kurulum.sql calistirilmamis):", e.message.slice(0, 120)); return { ...eski, kurulumYok:true, t:now }; }
  const A = (await sb("bildirim_abone?select=*").catch(() => [])) || [], U = [...new Set(A.map(a => a.user_id))];
  if(!A.length) return { pub:V.pub, gonderilen:gon, t:now, abone:0, gecmis:eski.gecmis || [] };
  const ay = {}; try{ (await sb(`piyasa_ayar?user_id=in.(${U.join(",")})&select=user_id,veri`) || []).forEach(r => ay[r.user_id] = r.veri?.bildirim || {}); }catch(e){}
  const olay = [];   // { kim:null|uid, kat, key, baslik, govde, git, acil }
  // --- herkes icin: piyasa havasi
  const PZ = { bist:["bistSinyal", "BIST"], kripto:["kriptoSinyal", "Kripto"], nasdaq:["nasdaqSinyal", "NASDAQ"] }, ACK = { "GİR":"alım için uygun dönem", "HAZIRLAN":"şartlar oluşuyor, izle", "BEKLE":"şimdilik nakitte bekle" };
  for(const [pz, [al, ad]] of Object.entries(PZ)){ const a = x.eskiD?.[al]?.karar, b = x.yeniD?.[al]?.karar; if(a && b && a !== b) olay.push({ kat:"hava", key:`hava|${pz}|${b}|${T.gun}`, baslik:`📣 ${ad} piyasa havası: ${a} → ${b}`, govde:`${ACK[b] || ""}. Ayrıntı Piyasalar > Özet'te.`, git:"piyasa" }); }
  // --- Bay Pipo yeni guclu AL
  const O1 = x.eskiD?.oneri, O2 = x.yeniD?.oneri; if(O2?.t && O2.t !== O1?.t) for(const pz of ["bist", "nasdaq", "kripto"]){ const once = new Set((O1?.pazar?.[pz] || []).map(o => o.k)), Y = (O2.pazar?.[pz] || []).filter(o => o.puan >= 40 && !once.has(o.k)).slice(0, 4);
    if(Y.length) olay.push({ kat:"oneri", key:`oneri|${pz}|${Y.map(o => o.kod).join(",")}`, baslik:`🎯 Bay Pipo'dan yeni güçlü AL (${PZ[pz][1]})`, govde:Y.map(o => `${o.kod} +${o.puan}`).join(" · ") + " · al bölgesi ve stop uygulamada", git:"piyasa:oneri" }); }
  // --- onemli ekonomik veri 1 saat kala
  (x.yeniD?.takvim?.L || []).forEach(e => { const dk = (e.t - now)/60000; if(e.onem >= 1 && ["US", "TR"].includes(e.u) && dk > 0 && dk <= 75) olay.push({ kat:"takvim", key:`eko|${e.t}|${e.ad}`, baslik:`🌍 ${new Date(e.t + 3*3600000).toISOString().slice(11, 16)}'de önemli veri: ${e.ad} (${e.u === "US" ? "ABD" : "TR"})`, govde:`Beklenti ${e.b ?? "—"} · önceki ${e.o ?? "—"}. Veri anında fiyatlar sert oynayabilir.`, git:"piyasa:takvim" }); });
  // --- halka arz avcisi: yeni arz ve talep toplama yarin/bugun
  { const once = new Set((x.eskiD?.harz?.yaklasan || []).map(o => o.url)); (x.yeniD?.harz?.yaklasan || []).forEach(o => { const ad = o.kod || o.ad || "yeni arz", t = o.tah;
      if(!once.has(o.url) && x.eskiD?.harz) olay.push({ kat:"harz", key:`harz|yeni|${o.url}`, baslik:`📈 Yeni halka arz: ${ad}`, govde:`${o.tarihY || "tarih yakında"} · ${o.fiyat ? o.fiyat + " ₺" : ""}${t ? ` · tahmini ${t.lot[1]} lot/kişi · Bay Pipo: ${t.karar}` : ""}`, git:"piyasa:harz" });
      const dk = o.talepBas ? (o.talepBas + 6*3600000 - now)/60000 : null; if(dk != null && dk > -600 && dk < 20*60) olay.push({ kat:"harz", key:`harz|talep|${o.url}`, baslik:`⏰ ${ad} talep toplama ${dk > 0 ? "yarın/bugün başlıyor" : "başladı"}`, govde:t ? `Tahmini ${t.lot[0]}–${t.lot[2]} lot/kişi (~${t.tl.toLocaleString("tr-TR")} ₺) · Bay Pipo: ${t.karar} (${t.puan}/100)` : "Detaylar uygulamada", git:"piyasa:harz" }); }); }
  // --- Patlama radari (Binance TR, uygulamanin taramasi): sadece yeni ve taze sinyaller
  { const R = x.yeniD?.radar, eskiT = x.eskiD?.radar?.t || 0, MY = new Set(x.midasYok || []); if(R?.t > eskiT && Date.now() - R.t < 40*60000){ const Y = (R.L || []).filter(o => o.t > eskiT && o.tur === "erken" && !MY.has(o.b)).slice(0, 3);   // v6.9: kullanicinin "Midas'ta yok" isaretledigi coinler telefona gelmez
  // --- v6.72 altin kart (buyuk gun), sicrama adayi, trend kirilimi da telefona (eskiden sadece erken kart gidiyordu)
  { const R = x.yeniD?.radar, eskiT = x.eskiD?.radar?.t || 0, MY = new Set(x.midasYok || []); if(R?.t > eskiT && Date.now() - R.t < 40*60000){ const Y = (R.L || []).filter(o => o.t > eskiT && !MY.has(o.b));
      const A = Y.filter(o => o.tur === "buyuk").slice(0, 3); if(A.length) olay.push({ kat:"radar", gece:true, key:`altin|${A.map(o => o.b).join(",")}|${R.t}`, baslik:`🏆 ALTIN KART: ${A.map(o => o.b).join(", ")}`, govde:A.map(o => `${o.b}: +%7'nin −%7'den önce gelme olasılığı %${Math.round((o.p || 0)*100)} (model, ileri testte)`).join(" · ") + " · Plan: +%7 kâr al, −%7 zarar kes, en geç 96 saat", git:"piyasa:radar" });
      const S = Y.filter(o => o.tur === "sicrama").slice(0, 3); if(S.length) olay.push({ kat:"radar", key:`sicrama|${S.map(o => o.b).join(",")}|${R.t}`, baslik:`🎯 Sıçrama adayı: ${S.map(o => o.b).join(", ")}`, govde:S.map(o => `${o.b} 4 saatte ${o.m4 >= 0 ? "+" : ""}${o.m4}%`).join(" · ") + " · Model en üst %1'de; büyük hareket ihtimali yüksek ama yönü belirsiz. Stop −%15, yarısı +%7", git:"piyasa:radar" });
      const K = Y.filter(o => o.tur === "kirilim").slice(0, 3); if(K.length) olay.push({ kat:"radar", key:`kirilim|${K.map(o => o.b).join(",")}|${R.t}`, baslik:`📈 Trend kırılımı: ${K.map(o => o.b).join(", ")}`, govde:"1 yıllık zirvenin üstünde günlük kapanış + hacim. Plan: 7 gün tut (günler oyunu, 15 dk değil)", git:"piyasa:radar" }); } }
      if(Y.length) olay.push({ kat:"radar", key:`radar|${Y.map(o => o.b).join(",")}|${R.t}`, baslik:`⚡ Hacim patlaması: ${Y.map(o => o.b + ((+o.m4 < 0 || (o.alici != null && o.alici < 45)) ? " 🔻satış" : (o.alici != null && o.alici >= 55) ? " 🟢alış" : "")).join(", ")}`, govde:Y.map(o => { const sat = +o.m4 < 0 || (o.alici != null && o.alici < 45); return `${o.b} 4 saatte ${+o.m4 >= 0 ? "+" : ""}${o.m4}% · hacim ${o.hk}x normal${o.alici != null ? ` · işlemlerin %${o.alici}'i alıcı` : ""}${sat ? " · 🔻 SATIŞ KAYNAKLI: hacmi satıcılar yapıyor, düşen bıçak olabilir" : (o.alici != null && o.alici >= 55) ? " · 🟢 alıcı kaynaklı" : ""}`; }).join(" | ") + " · Erken uyarı; kumar parası, stop şart", git:"piyasa:radar" }); } }
  // --- v6.19 Kore listelemesi: Upbit/Bithumb'da yeni KRW pazari (en guclu pompa tetikleyicisi; gecmiste Binance fiyati Kore acilisindan onceki 3 saatte ort. +%32)
  { const MYk = new Set(x.midasYok || []); (x.yeniD?.haber?.listing || []).filter(o => /Upbit|Bithumb/.test(o.borsa) && now - o.t < 40*60000).forEach(o => { const pz = /KRW pazarı açıldı/.test(o.baslik), bn = o.bn || null, f = v => (v >= 0 ? "+" : "") + String(v).replace(".", ",") + "%";
      // v6.68 ROKET DUYURU + aninda giris tavsiyesi (2 Ara testi: duyurudan sonra al, Upbit acilisinda sat ort +%3,5 / ilk erisimde +%8,8, medyan ~0; acilista almak hep eksi)
      const tl = v => v.toLocaleString("tr-TR", { maximumFractionDigits:v < 1 ? 5 : v < 100 ? 3 : 2 }), tav = !bn ? null : pz ? "⛔ Pazar açılıyor: açılışta ALMA (geçmişte hep eksi). Elinde varsa açılışın ilk dakikalarında sat." : o.ftl ? `👉 GİRİŞ: en fazla ${tl(o.ftl*1.01)} ₺ limit (şimdiki +%1, kovalama) · en fazla 500 TL · ÇIKIŞ: Upbit'te işlem başlayınca sat (genelde duyurudan ~2,5 sa sonra) · KAÇIŞ: ${tl(o.ftl*.9)} ₺ (−%10)` : "👉 Giriş: şimdiki fiyattan en fazla +%1 limit, en fazla 500 TL · Upbit açılışında sat · −%10 kaçış";
      olay.push({ kat:"radar", gece:true, key:`kore|${o.borsa}|${o.coin[0]}`, baslik:`🚀 ROKET DUYURU · ${o.borsa} ${pz ? "KRW pazarı" : "listeliyor"}: ${bn || o.coin[0]}${bn && bn !== o.coin[0] ? ` (${o.coin[0]})` : ""}${o.ilk === true ? " · 🆕 ilk erişim" : ""}`,
        govde:[tav, bn ? `${bn}: son 2 saatte ${o.ch2 != null ? f(o.ch2) : "?"}${o.ftl ? ` · şimdi ~${String(o.ftl).replace(".", ",")} ₺` : ""}${MYk.has(bn) ? " · Midas'ta yok işaretli" : ""}` : "Binance'te yok (Midas'ta da muhtemelen yok)", pz ? "Pazar listede göründü, işlemler yakında başlar" : "Açılış saati duyuruda yazar", o.borsa === "Upbit" && o.ilk === true ? "🆕 Upbit'te ilk kez erişim (geçmişte 13 olay: duyuru+5 dk al, açılışta sat ort +%8,8 ama medyan −%0,7)" : o.borsa === "Upbit" && o.ilk === false ? "Upbit'te BTC/USDT pazarı zaten vardı (geçmişte 18 olay: ort −%0,5)" : "", "Açılışta alma (geçmişte hep eksi). Kovalama."].filter(Boolean).join(" · "), git:"piyasa:radar" }); }); }
  const sevMetin = o => { const v = o.sev; if(!v) return ""; const tl = p => v.kur ? (p*v.kur).toLocaleString("tr-TR", { maximumFractionDigits:p*v.kur < 1 ? 5 : 3 }) + " ₺" : String(+p.toPrecision(4)); return [v.wP ? `en büyük alıcı ${tl(v.wP)} (${v.wU}%, ${Math.round(v.wV/1e3)}k$)` : "", v.l30 ? `30g dip ${tl(v.l30)} (${v.l30U}%)` : ""].filter(Boolean).join(" · "); };
  // --- v6.73 alarm sonrasi takip: bozuldu / tuttu
  { const T = (x.yeniD?.vurgun?.takip || []).filter(k => now - k.t < 40*60000); for(const k of T) olay.push({ kat:"radar", key:`takip|${k.b}|${k.tur}|${k.t}`, baslik:k.tur === "bozuldu" ? `⚠️ Alarm bozuldu: ${k.b} (${k.v}%)` : `✅ Alarm tuttu: ${k.b} (+%${k.v} gördü)`, govde:k.tur === "bozuldu" ? `${k.cift ? "⭐ Çifte sinyal" : "Vurgun"} alarmından beri ${k.v}%. Girmediysen girme; girdiysen kaçış seviyene bak.` : `${k.cift ? "⭐ Çifte sinyal" : "Vurgun"} alarmından beri +%${k.v} gördü. Girdiysen yarısını sat, kalanın kaçışını maliyete çek. Girmediysen artık kovalama.`, git:"piyasa:radar" }); }
  // --- v6.70 cifte sinyal (radar + sicrama modeli ayni anda; ileri testte)
  { const Vg = x.yeniD?.vurgun; if(Vg?.yeniC?.length && now - (Vg.yeniCT || 0) < 40*60000) olay.push({ kat:"radar", gece:true, key:`cift|${Vg.yeniC.map(o => o.b).join(",")}|${Vg.yeniCT}`, baslik:`👀 Çifte hareket: ${Vg.yeniC.map(o => o.b + (o.dusuyor ? " ⚠️" : "")).join(", ")}`, govde:Vg.yeniC.map(o => `${o.b} 24s ${o.r24 >= 0 ? "+" : ""}${o.r24}% · RSI ${o.rsi} · ${o.kay.join(" + ")}${o.dusuyor ? ` · ⚠️ ŞU AN DÜŞÜYOR (15 dk ${o.r15}%, 1 sa ${o.r1}%): acele etme, dönüşü bekle` : ""}${sevMetin(o) ? " · " + sevMetin(o) : ""}`).join(" | ") + " · Radar ve sıçrama modeli aynı anda yandı (ileri testte). Karar: uygulamadaki GİR / GÖZLE / UZAK DUR kartı", git:"piyasa:radar" }); }
  // --- v6.57 vurgun modu: erken aday alarmi (gece de gelir)
  { const Vg = x.yeniD?.vurgun; if(Vg?.yeni?.length && now - (Vg.yeniT || 0) < 40*60000) olay.push({ kat:"radar", gece:true, key:`vurgun|${Vg.yeni.map(o => o.b).join(",")}|${Vg.yeniT}`, baslik:`👀 Hareket var: ${Vg.yeni.map(o => o.b + (o.dusuyor ? " ⚠️" : "")).join(", ")}`, govde:Vg.yeni.map(o => `${o.b} 24s ${o.r24 >= 0 ? "+" : ""}${o.r24}% · 3g ${o.r3 >= 0 ? "+" : ""}${o.r3}% · RSI ${o.rsi} · ${o.kay.join(" + ")}${o.dusuyor ? ` · ⚠️ ŞU AN DÜŞÜYOR (15 dk ${o.r15}%, 1 sa ${o.r1}%): acele etme, dönüşü bekle` : ""}${sevMetin(o) ? " · " + sevMetin(o) : ""}`).join(" | ") + " · Karar için uygulamadaki GİR / GÖZLE / UZAK DUR kartına bak (piyasa havası kötüyse yeni giriş yok)", git:"piyasa:radar" }); }
  // --- v7.42 firsat avi: 🚂 buyuk firsat (gece de gelir) / 💰 kucuk kar. Ayni coin 6 saatte bir (avTara), turda en fazla 4 coin
  { const Av = x.yeniD?.av; if(Av?.yeni?.length && now - (Av.yeniT || 0) < 40*60000){ const Tn = Av.yeni.filter(o => o.tur === "tren"), Kc = Av.yeni.filter(o => o.tur !== "tren"), tl = v => bp(v, v >= 100 ? 1 : v >= 1 ? 3 : 5), yz = v => bp(v*100, 1);
      olay.push({ kat:"radar", gece:Tn.length > 0, key:`av|${Av.yeni.map(o => o.b).join(",")}|${Av.yeniT}`, baslik:[Tn.length ? `🚂 BÜYÜK FIRSAT: ${Tn.map(o => `${o.b} (${o.alt})`).join(", ")}` : "", Kc.length ? `💰 Küçük kâr: ${Kc.map(o => o.b).join(", ")}` : ""].filter(Boolean).join(" · "),
        govde:(Av.yeni.map(o => `${o.b} ${tl(o.ftl)} ₺ → stop ${tl(o.stopTL)} (−%${yz(o.risk)}) · hedef ${tl(o.hedefTL)} (+%${yz(o.hp)}) · alıcı %${Math.round(o.al*100)} · defter ${bp(o.dr, 1)}:1 · hacim ${bp(o.k, 1)} kat${o.kal ? (o.kal.ok ? ` · duvar ${o.kal.dk} dk'dır yerinde` : " · ⚠️ duvar yeni") : ""}${o.pot != null ? ` · potansiyel ${o.pot}/5` : ""}`).join(" | ") + (Av.yeniFazla ? ` | +${Av.yeniFazla} coin daha` : "") + (Av.btc24 != null && Av.btc24 <= -3 ? ` · ⚠️ BTC 24s %${bp(Av.btc24, 1)}: hava kötü, boyut yarım` : "") + " · Girmeden önce karttaki kontrol listesine bak; emir sadece ekrandan ayrılırken").slice(0, 600), git:"piyasa:radar" }); } }
  // --- Petrol radari: yeni USO/BNO sinyali (gun sonu kapanisla)
  { const Y = x.yeniD?.petrol?.L || {}, E = x.eskiD?.petrol?.L || {}; for(const [sem, v] of Object.entries(Y)) for(const k of v.kurallar || []){ if(!k.sinyal) continue; const once = E[sem]?.kurallar?.find(q => q.id === k.id)?.sinyal;
      if(once?.tarih === k.sinyal.tarih) continue; olay.push({ kat:"petrol", key:`petrol|${sem}|${k.id}|${k.sinyal.tarih}`, baslik:`🛢️ ${sem} al sinyali · ${k.ad}`, govde:`Midas'ta ${sem}: ${k.sinyal.al} $ civarından al · hedef ${k.sinyal.hedef} $ · stop ${k.sinyal.stop} $ · en fazla ${k.gun} işlem günü`, git:"piyasa:petrol" }); } }
  { const Y = x.yeniD?.petrol?.L?.BNO?.trendT, E = x.eskiD?.petrol?.L?.BNO?.trendT; if(Y && E && Y.icerde !== E.icerde) olay.push({ kat:"petrol", key:`petrol|BNO|trend|${Y.bas}`, baslik:Y.icerde ? "🛢️ BNO trend AL" : "🛢️ BNO trend SAT", govde:Y.icerde ? `BNO 12 aylık getirisi artıya döndü (${Y.basF} $). Midas'tan al, trend dönene kadar tut. Hedefler petrol radarında.` : `BNO 12 aylık getirisi eksiye döndü (${Y.basF} $). Elindeki BNO'yu sat, bir sonraki AL'a kadar dışarıda kal.`, git:"piyasa:petrol" }); }
  // --- Radar takibi: Midas'ta elle alinan coinde SAT isigi
  { const R = x.yeniD?.radarSat, eskiT = x.eskiD?.radarSat?.t || 0; if(R?.t > eskiT && Date.now() - R.t < 40*60000 && R.L?.length) olay.push({ kim:R.kim || null, kat:"radar", key:`radarSat|${R.t}`, baslik:R.L.every(o => o.plan) ? `💼 Pozisyon: ${R.L.map(o => o.b + " " + (o.neden.match(/^\S+/) || [""])[0]).join(", ")}` : `🔴 SAT: ${R.L.map(o => o.b).join(", ")}`, govde:R.L.map(o => `${o.b} ${o.kz >= 0 ? "+" : ""}${o.kz}% · ${o.neden}`).join(" · "), git:"piyasa:radar" }); }
  // --- Midas: guclu BIST/NASDAQ sinyali (elle alim)
  { const once = new Set((x.eskiD?.midas?.L || []).map(o => o.k)); const Y = (x.yeniD?.midas?.L || []).filter(o => !once.has(o.k) && (o.pipo ?? 0) >= 20).slice(0, 4);
    if(Y.length && x.eskiD?.midas) olay.push({ kat:"midas", key:`midas|${Y.map(o => o.k).join(",")}`, baslik:`🛒 Midas için yeni fırsat: ${Y.map(o => String(o.k).split(":")[1]).join(", ")}`, govde:Y.map(o => `${String(o.k).split(":")[1]} hedef +${o.pot}% · stop -${o.risk}% · Pipo ${o.pipo > 0 ? "+" : ""}${o.pipo}`).join(" · "), git:"piyasa:midas" }); }
  // --- ana kasa islemleri
  const KAS = { karma:"🏦 Ana kasa", disiplin:"🧭 Disiplinli" };
  for(const [k, ad] of Object.entries(KAS)){ const once = x.eskiKasa?.[k] || new Set(), K = x.kasa?.[k]; if(!K) continue;
    (K.acik || []).filter(p => !once.has(p.id)).slice(0, 3).forEach(p => olay.push({ kat:"bot", key:`ac|${k}|${p.id}`, baslik:`${ad} yeni işlem: ${String(p.k).split(":")[1]} alındı`, govde:`${bp(p.para, 0)} ₺ sanal para · ${p.not || ""}`.trim(), git:"piyasa:ekstrem" }));
    (K.gecmis || []).filter(g => once.has(g.id) && !(K.acik || []).some(p => p.id === g.id)).slice(-3).forEach(g => olay.push({ kat:"bot", key:`kp|${k}|${g.id}`, baslik:`${ad} işlemi kapandı: ${String(g.k).split(":")[1]} ${g.net >= 0 ? "+" : ""}${bp(g.net, 1)}%`, govde:`${g.neden || ""} · ${g.kz >= 0 ? "+" : ""}${bp(g.kz || 0, 0)} ₺`, git:"piyasa:ekstrem" })); }
  // --- kisiye ozel: alarmlar, portfoy sert hareket, bilanco/temettu, gun sonu
  let AL = [], PF = [], TK = []; if(!x.sadeceRadar) try{ [AL, PF, TK] = await Promise.all([ sb(`piyasa_alarm?user_id=in.(${U.join(",")})&aktif=eq.true&tetiklendi=is.null&select=*`), sb(`piyasa_portfoy?user_id=in.(${U.join(",")})&select=*`), sb(`piyasa_takip?user_id=in.(${U.join(",")})&select=user_id,sembol`) ]); }catch(e){ console.log("bildirim kisisel veri:", e.message.slice(0, 100)); }
  const S = [...new Set([].concat((AL || []).map(a => a.sembol), (PF || []).map(p => p.sembol), (TK || []).map(t => t.sembol)))], F = S.length && !x.sadeceRadar ? await bldFiyat(S) : {};
  for(const a of AL || []){ const s = F[a.sembol]; if(!s?.f) continue; const ok = a.tur === "ust" ? s.f >= +a.deger : a.tur === "alt" ? s.f <= +a.deger : a.tur === "yuzde" ? Math.abs(s.deg || 0) >= +a.deger : false; if(!ok) continue;
    try{ await sb(`piyasa_alarm?id=eq.${a.id}`, "PATCH", { tetiklendi:new Date().toISOString() }, { Prefer:"return=minimal" }); }catch(e){}
    olay.push({ kim:a.user_id, kat:"alarm", acil:true, key:`alarm|${a.id}`, baslik:`🔔 ${String(a.sembol).split(":")[1]} ${a.tur === "ust" ? "yukarı kırdı" : a.tur === "alt" ? "aşağı kırdı" : "sert hareket"}: ${bp(s.f, 4)}`, govde:a.notu || `Alarm seviyen: ${a.deger}`, git:"piyasaDetay:" + a.sembol }); }
  const pu = {}; (PF || []).forEach(p => (pu[p.user_id] = pu[p.user_id] || []).push(p)); const tu = {}; (TK || []).forEach(t => (tu[t.user_id] = tu[t.user_id] || []).push(t.sembol));
  for(const uid of U){ const P = pu[uid] || [], ilgili = [...new Set(P.map(p => p.sembol).concat(tu[uid] || []))];
    P.forEach(p => { const s = F[p.sembol]; if(s?.deg != null && Math.abs(s.deg) >= 5) olay.push({ kim:uid, kat:"portfoy", key:`port|${uid}|${p.sembol}|${T.gun}`, baslik:`${s.deg > 0 ? "🚀" : "⚠️"} ${String(p.sembol).split(":")[1]} bugün ${s.deg > 0 ? "+" : ""}${bp(s.deg, 1)}%`, govde:"Portföyündeki pozisyon sert hareket etti.", git:"piyasaDetay:" + p.sembol }); });
    ilgili.forEach(k => { const s = F[k]; if(!s) return; const gun = t => t ? Math.ceil(((t > 1e12 ? t : t*1000) - now)/86400000) : null, b = gun(s.bil), d = gun(s.tem);
      if(b != null && b >= 0 && b <= 1 && T.h >= 9) olay.push({ kim:uid, kat:"takvim", key:`bil|${uid}|${k}|${s.bil}`, baslik:`🧾 ${String(k).split(":")[1]} bilançosu ${b === 0 ? "bugün" : "yarın"}`, govde:"Açıklama günü fiyat sert oynayabilir. Pozisyonunu ve zarar kesini kontrol et.", git:"piyasaDetay:" + k });
      if(d != null && d >= 0 && d <= 1 && T.h >= 9) olay.push({ kim:uid, kat:"takvim", key:`tem|${uid}|${k}|${s.tem}`, baslik:`💰 ${String(k).split(":")[1]} temettü hak kesimi ${d === 0 ? "bugün" : "yarın"}`, govde:"O sabah fiyat temettü kadar düşük açılır; kayıp değil, temettü olarak geri gelir.", git:"piyasaDetay:" + k }); });
    if(P.length && T.h >= 18.5 && T.h < 19.5 && T.hafta >= 1 && T.hafta <= 5){ let deg = 0, top = 0; P.forEach(p => { const s = F[p.sembol]; if(!s?.f) return; const kat = /^(NASDAQ|KRIPTO)/.test(p.sembol) || ["MADEN:XAU", "MADEN:XAG", "MADEN:XPT", "MADEN:XPD", "MADEN:HG", "DOVIZ:BRENT"].includes(p.sembol) ? (F["DOVIZ:USDTRY"]?.f || x.usd || 0) : 1, v = s.f*(+p.adet || 0)*kat; top += v; deg += v - v/(1 + (s.deg || 0)/100); });
      if(top) olay.push({ kim:uid, kat:"gunsonu", key:`gs|${uid}|${T.gun}`, baslik:`📊 Gün sonu: portföy ${deg >= 0 ? "+" : ""}${bp(deg, 0)} ₺ (${deg >= 0 ? "+" : ""}${bp(deg/(top - deg)*100, 1)}%)`, govde:`Toplam ${bp(top, 0)} ₺. Ayrıntı için dokun.`, git:"piyasa:portfoy" }); } }
  // --- haftalik rapor (pazar aksami, herkese)
  { const H = x.yeniD?.haftalik; if(H?.t && now - H.t < 3*3600000){ const A = H.K?.karma, D = H.K?.disiplin, Tr = H.K?.trader, f = v => `${v >= 0 ? "+" : ""}${bp(v, 0)} ₺`;
      olay.push({ kat:"rapor", key:`hafta|${new Date(H.t).toISOString().slice(0, 10)}`, baslik:`🗞 Bay Pipo haftalık rapor: Ana kasa ${A ? f(A.kz) : "—"}`, govde:[D ? `Disiplinli ${f(D.kz)} (${D.n} işlem)` : "", Tr ? `Trader ${f(Tr.kz)} (${Tr.n})` : "", H.makro ? `Boğa-Ayı ${H.makro.puan}/10` : "", H.takvim?.length ? `Bu hafta: ${H.takvim.slice(0, 2).join(", ")}` : ""].filter(Boolean).join(" · ").slice(0, 220), git:"piyasa:ekstrem" }); } }
  // --- buyuk sinyaller (yeni aktif olan) + Boga-Ayi asiri bolge
  (x.yeniD?.buyukSinyal?.L || []).filter(b => b.aktif).forEach(b => olay.push({ kat:"sinyal", key:`bs|${b.ad}|${b.tarih || T.gun}`, baslik:`🚨 Büyük sinyal: ${b.ad}`, govde:`${b.not}${b.gecmis ? ` Geçmişte ${b.gecmis.n} kez: ${b.gecmis.gun} gün sonra ort. %${b.gecmis.ort}, isabet %${Math.round(b.gecmis.isabet*100)}.` : ""}`.slice(0, 220), git:"piyasa:ozet" }));
  { const m = x.yeniD?.makro; if(m?.sinyal) olay.push({ kat:"sinyal", key:`mk|${m.etiket}|${T.gun}`, baslik:`🌡️ Boğa-Ayı göstergesi ${m.puan}/10: ${m.etiket}`, govde:m.sinyal, git:"piyasa:ozet" }); }
  // --- KAP: portfoy/takip hisselerinin yeni bildirimleri
  const KL = (x.yeniD?.kap?.L || []).filter(b => now - b.t < 6*3600000);
  for(const uid of U){ const il = new Set([].concat((pu[uid] || []).map(p => p.sembol), tu[uid] || []).filter(k => /^BIST:/.test(k)).map(k => k.slice(5)));
    KL.filter(b => b.kod.some(k => il.has(k))).slice(0, 5).forEach(b => olay.push({ kim:uid, kat:"kap", key:`kap|${uid}|${b.idx}`, baslik:`📢 KAP · ${b.kod.join(", ")}: ${String(b.baslik).slice(0, 70)}`, govde:String(b.ozet || b.sirket || "").slice(0, 140), git:"piyasaDetay:BIST:" + b.kod.find(k => il.has(k)) })); }
  // --- gonder (ayar + sessiz saat + tekrar onleme)
  let n = 0, sil = 0; const sessiz = (a) => { const [b, s] = a.sessiz || [23, 8]; return b > s ? (T.h >= b || T.h < s) : (T.h >= b && T.h < s); };
  // v6.11: anahtar ancak en az bir cihaz kabul edince (ya da hedef cihaz yoksa) "gonderildi" sayilir; gecici hata (5xx/ag) sonraki turda tekrar denenir (olay tazeyse)
  const radarOk = { ...(eski.radarOk || {}) }, hataS = { ...(eski.hata || {}) };
  const gecmis = (eski.gecmis || []).filter(g => now - g.t < 48*3600e3);   // v6.65: gonderilen bildirimlerin metni (uygulamada "Son bildirimler" kutusu)
  // v7.42: PC uygulamasi acik ve kullanici basindaysa (son 20 dk kalp atisi) telefona gonderme; sadece acil (elle kurulan fiyat alarmi) gider
  const pcAcik = {}; try{ const K = await sb(`piyasa_analiz?sembol=eq._PC_KALP&select=user_id,created_at&order=created_at.desc&limit=50`) || []; K.forEach(k => { const t = Date.parse(k.created_at); if(now - t < 20*60000 && !pcAcik[k.user_id]) pcAcik[k.user_id] = t; }); await sb(`piyasa_analiz?sembol=eq._PC_KALP&created_at=lt.${new Date(now - 3*3600000).toISOString()}`, "DELETE").catch(() => {}); }catch(e){}
  if(Object.keys(pcAcik).length) console.log("PC acik, telefon susturuldu:", Object.keys(pcAcik).length, "kullanici");
  for(const o of olay){ if(gon[o.key]) continue; const hedef = A.filter(a => (!o.kim || a.user_id === o.kim)).filter(a => { const s = ay[a.user_id] || {}; if(s.acik === false || s[o.kat] === false) return false; if(pcAcik[a.user_id] && !o.acil && s.pcSustur !== false) return false; return o.kat === "alarm" || o.gece || !sessiz(s); });
    let ok = 0, gecici = 0; for(const a of hedef){ try{ const st = await WP.gonder(a, { baslik:o.baslik, govde:o.govde, git:o.git, tag:o.key.split("|")[0], acil:o.acil }, V); if(st === 404 || st === 410){ await sb(`bildirim_abone?id=eq.${a.id}`, "DELETE").catch(() => {}); sil++; } else if(st >= 200 && st < 300){ n++; ok++; } else { gecici++; console.log("bildirim cevap", st); } }catch(e){ gecici++; console.log("bildirim gonderilemedi:", e.message); } }
    if(ok) gecmis.push({ t:now, kat:o.kat, baslik:String(o.baslik).slice(0, 160), govde:String(o.govde || "").slice(0, 400), git:o.git || null });
    if(ok || !gecici){ gon[o.key] = now; delete hataS[o.key]; if(ok && /^radar\|/.test(o.key)) o.key.split("|")[1].split(",").forEach(b => radarOk[b] = now); }
    else { hataS[o.key] = (hataS[o.key] || 0) + 1; if(hataS[o.key] >= 4){ gon[o.key] = now; console.log("bildirim 4 denemede gitmedi, birakildi:", o.key); } } }
  Object.keys(radarOk).forEach(k => { if(now - radarOk[k] > 2*86400000) delete radarOk[k]; }); Object.keys(hataS).forEach(k => { if(!olay.some(o => o.key === k)) delete hataS[k]; });
  // test istegi: kullanici ayarlardan "test bildirimi" isterse (bildirim_abone.test = true)
  for(const a of A.filter(a => a.test)){ try{ await WP.gonder(a, { baslik:"✅ Bildirimler çalışıyor", govde:"Bay Pipo seni buradan haberdar edecek.", git:"ayarlar" }, V); await sb(`bildirim_abone?id=eq.${a.id}`, "PATCH", { test:false }, { Prefer:"return=minimal" }); n++; }catch(e){} }
  Object.keys(gon).forEach(k => { if(now - gon[k] > 4*86400000) delete gon[k]; });
  if(olay.length || n) console.log(`bildirim: ${olay.length} olay, ${n} gonderim, ${A.length} cihaz${sil ? `, ${sil} eski cihaz silindi` : ""}`);
  return { pub:V.pub, gonderilen:gon, t:now, abone:A.length, son:n, radarOk, hata:hataS, gecmis:gecmis.slice(-60) }; }
/* ---------- ana akis ---------- */
(async () => {
  if(process.env.BG_EGIT){ await bgEgit(); return; }
  const bas = Date.now(), satir = (await sb(`piyasa_bot?user_id=eq.${UID}&select=*`))[0] || null, masraf = +(satir?.masraf ?? process.env.MASRAF ?? .5);
  let A = satir?.algo || null, egitildi = false;
  const RJ = await rejimKur().catch(() => ({ at:() => 0, simdi:0, fark:0 }));
  const RJB = await rejimBist().catch(e => { console.log("BIST verisi alinamadi (Yahoo):", e.message); return null; }), RJN = await rejimNasdaq().catch(e => { console.log("NASDAQ verisi alinamadi (Yahoo):", e.message); return null; }), ctx = { onb:{}, RJ, RJB, RJN, masraf };
  await Promise.all([fngYukle(), trendYukle()]);
  // v6.8 bulut radar ve oto takip turun EN BASINDA (egitim/tarama gibi agir islerden once): gecikme olculebilir olsun
  await bulutRadar(satir?.durum).catch(e => console.log("bulut radar hata:", e.message));
  await buyukGun().catch(e => console.log("buyuk gun hata:", e.message));
  await kirilimTara().catch(e => console.log("trend kirilimi hata:", e.message));
  await vurgunTara().catch(e => console.log("vurgun modu hata:", e.message));
  // v6.9 radar push'u agir islerden ONCE: bulunan sinyal hemen telefona (son turdaki bildirim cagrisi ayni anahtarlari tekrar gondermez)
  let BLD0 = null; try{ const e0 = satir?.durum || {}, R0 = await radarOku(e0); BLD0 = await bildirimTuru({ eskiD:e0, midasYok:BULUT?.midasYok || [], sadeceRadar:true, yeniD:{ radar:R0.radar, radarSat:R0.radarSat, vurgun:BULUT?.vurgun } }); }catch(e){ console.log("erken radar bildirimi:", e.message); }
  const OTO = await otoTakip(satir?.durum, BULUT?.S, { ...(satir?.durum?.bildirim?.radarOk || {}), ...(BLD0?.radarOk || {}) }).catch(e => { console.log("oto takip hata:", e.message); return satir?.durum?.oto || null; }); if(BULUT) delete BULUT.S;
  // v7.42 firsat avi: erken radar bildiriminden SONRA (onu geciktirmesin); bildirimi turun sonundaki bildirimTuru gonderir. Agirlik yuksekse sonraki agir isler (coinler/tara) icin dakika basi beklenir.
  await avTara(satir?.durum?.haber).catch(e => console.log("firsat avi hata:", e.message)); if(AVW.dur || (AVW.w > 3000 && Date.now() - AVW.t < 60000)) await avDakika("tarama sonrasi");
  const TRARSIV = await trArsiv(satir?.durum?.trArsiv);
  const BISTAKSAM = await bistAksam(satir?.durum?.bistAksam).catch(e => { console.log("BIST aksam:", e.message); return satir?.durum?.bistAksam || null; });
  const COINAD = await coinAdYukle(satir?.durum?.coinAd).catch(e => { console.log("coin adlari:", e.message); return satir?.durum?.coinAd || null; });
  const PETROL = await petrolRadar(satir?.durum?.petrol).catch(e => { console.log("petrol:", e.message); return satir?.durum?.petrol || null; });
  const HABER = await haberYukle(satir?.durum?.haber).catch(e => { console.log("haber:", e.message); return satir?.durum?.haber || null; }), SIK = await sikismaYukle();
  if(Object.keys(SIK).length) console.log(`sikisma adaylari: ${Object.entries(SIK).filter(([, v]) => v.sk >= 2).sort((a, b) => b[1].sk - a[1].sk).slice(0, 8).map(([b, v]) => b + " " + v.sk).join(", ") || "yok"}`);
  if(!A?.surum || !A.t || !A.d1 || !A.p4 || !A.pd || !A.bd || !A.t1 || !A.tb || !A.tn || !A.tc || !A.k4 || !A.nk || !A.np || !A.kn || !A.ck || !A.cp || !A.kg || !A.pp || !A.kp || (A.ozSurum || 0) < 62 || (A.egitimKural || 0) < 2 || Object.keys(KUMAR).some(mk => A[mk]?.w && A[mk].w.length !== kumarAdlari(KUMAR[mk]).length) || Date.now() - A.t > EGITIM_SAAT*3600000 || process.env.ZORLA_EGIT === "1"){ A = await egit(A, masraf, RJ, RJB, RJN); egitildi = true; }
  ctx.C = await coinler(80); ctx.CK = [];
  const T1 = await tara(A, masraf, RJ, RJB, ctx), S1 = await sonuclandir(masraf);
  // sanal kasalar
  const eskiKasaAcik = Object.fromEntries(["karma", "disiplin"].map(k => [k, new Set((satir?.kasa?.[k]?.acik || []).map(p => p.id))]));
  const kasa = satir?.kasa || {}, kanit = await canliKanit(A).catch(() => ({}));
  // v3.0 canlida cokme korumasi: testte iyi gorunup canlida (sanal) en az 20 islemde zarar yazan ayar kasalara giremez; sanal kaydi surer, duzelirse geri doner
  const blok = {}; let nBlok = 0; for(const tf of Object.keys(TF)) (A[tf]?.ilk5 || []).forEach((a, i) => { const c = a.canli; if(c && c.n >= 20 && c.ort < -.15 && c.isabet < .45){ (blok[tf] = blok[tf] || new Set()).add(i); a.blok = { t:Date.now(), n:c.n, ort:c.ort }; nBlok++; } else if(a.blok) delete a.blok; });
  if(nBlok){ T1.eklenen = T1.eklenen.filter(x => !blok[x.alt]?.has(x.ai)); console.log(`canli cokme korumasi: ${nBlok} ayar kasalardan cikarildi (sanalda izlenmeye devam)`); }
  // v5.8 radar -> piyango kasasi: uygulamanin Binance TR'de yakaladigi taze "erken" sinyaller (bot verisi olan coinler), hedef %30 / stop %12, 48 saat, iz suren stop
  try{ const r = await sb("piyasa_analiz?kaynak=eq.btrRadar&order=created_at.desc&limit=3&select=veri"), acikRd = new Set((await sb(`piyasa_sanal?user_id=eq.${UID}&durum=eq.acik&alt=eq.rd&select=k`) || []).map(x => x.k)), gor = new Set();
    const S = (r || []).flatMap(x => x.veri?.L || []).filter(o => o.tur === "erken" && Date.now() - (o.t || 0) < 40*60000 && !gor.has(o.b) && gor.add(o.b)), yeniRd = [];
    for(const o of S.slice(0, 4)){ const k = "KRIPTO:" + o.b; if(acikRd.has(k)) continue; try{ const K = await klines(o.b + "USDT", "15m", 2); const c = +K?.c?.[K.c.length - 1]; if(!(c > 0)) continue;
        yeniRd.push({ user_id:UID, k, alt:"rd", ai:0, algo:A.surum, giris:c, hedef:c*100, stop:c*ISIK.stop, t:new Date().toISOString(), son:new Date(Date.now() + ISIK.saat*3600000).toISOString(),   // v6.8 tek cikis motoru (isik)
          oz:{ alt:"rd", tip:"radar", pazar:"kripto", cikis:"isik", hk:o.hk, m4:o.m4, skor:o.skor, tur:o.tur, bn:o.b + "USDT" }, kaynak:"bot", durum:"acik" }); }catch(e){} }
    if(yeniRd.length){ const r2 = await sb("piyasa_sanal", "POST", yeniRd, { Prefer:"return=representation" }); if(Array.isArray(r2)) T1.eklenen.push(...r2); console.log(`radar islemi: ${yeniRd.map(x => x.k).join(", ")} · kayit ${Array.isArray(r2) ? r2.length : JSON.stringify(r2).slice(0, 160)}`); }
    A.rd = { tip:"radar", ad:"Radar · hacim patlaması (Binance TR)", aktif:false }; }catch(e){ console.log("radar islemi:", e.message); }
  // v6.0 listeleme vurgunu: Binance/Upbit'te yeni listeleme duyurusu (son 45 dk) ve coin Binance TR'de zaten varsa -> piyango deneme islemi (hedef %60, stop %15, 24 saat)
  try{ const LS = (HABER?.listing || []).filter(o => Date.now() - o.t < 45*60000), acikLs = new Set((await sb(`piyasa_sanal?user_id=eq.${UID}&alt=eq.ls&t=gte.${new Date(Date.now() - 3*86400000).toISOString()}&select=k`) || []).map(x => x.k)), yeniLs = [], BT = await binanceTrSet().catch(() => null);
    for(const o of LS) for(const c of o.coin){ const k = "KRIPTO:" + c; if(acikLs.has(k) || (BT && !BT.has(c))) continue; try{ const K = await klines(c + "USDT", "15m", 8); const f = +K.c[K.c.length - 1], f0 = K.o[0]; if(!(f > 0) || f/f0 - 1 > .3) continue;
        yeniLs.push({ user_id:UID, k, alt:"ls", ai:0, algo:A.surum, giris:f, hedef:f*1.6, stop:f*.85, t:new Date().toISOString(), son:new Date(Date.now() + 24*3600000).toISOString(), oz:{ alt:"ls", tip:"listeleme", pazar:"kripto", borsa:o.borsa, baslik:String(o.baslik).slice(0, 120), iz:{ m:1, atr:f*.15 }, bn:c + "USDT" }, kaynak:"bot", durum:"acik" }); acikLs.add(k); }catch(e){} }
    if(yeniLs.length){ const r2 = await sb("piyasa_sanal", "POST", yeniLs, { Prefer:"return=representation" }); if(Array.isArray(r2)) T1.eklenen.push(...r2); console.log(`listeleme islemi: ${yeniLs.map(x => x.k + " (" + x.oz.borsa + ")").join(", ")}`); }
    A.ls = { tip:"listeleme", ad:"Listeleme vurgunu (Binance/Upbit duyurusu)", aktif:false }; }catch(e){ console.log("listeleme islemi:", e.message); }
  // v6.0.6 kacan vurgun islemleri: radar/listeleme sanal islemi acildigi turda kasa doluysa (ya da deneme kotasi doluysa) kaciyordu.
  // Son 3 saatte acilmis, hala acik, hicbir kasada olmayan ve fiyati girisinin +-%5'inde olan radar/listeleme islemleri sonraki turlarda da kasaya aday olur
  try{ const kasadaki = new Set(["disiplin", "her", "kumar", "trader", "karma"].flatMap(k => (kasa[k]?.acik || []).map(p => p.id))), AN0 = S1.anlik || {}, var0 = new Set(T1.eklenen.map(x => x.id));
    const L = (await sb(`piyasa_sanal?user_id=eq.${UID}&durum=eq.acik&alt=in.(rd,ls)&t=gte.${new Date(Date.now() - 3*3600000).toISOString()}&select=*`) || []).filter(x => !x.oz?.kopya);
    const ek = L.filter(x => !kasadaki.has(x.id) && !var0.has(x.id) && AN0[x.id]?.pnl != null && Math.abs(AN0[x.id].pnl) <= 5).map(x => ({ ...x, tekrar:true })); if(ek.length){ T1.eklenen.push(...ek); console.log(`kasaya tekrar aday: ${ek.map(x => x.k.replace("KRIPTO:", "") + "/" + x.alt).join(", ")}`); } }catch(e){ console.log("tekrar aday:", e.message); }   // v6.9: kasa kabul ederse kendi kopya kaydini acar (asagida)
  const sira = L => L.slice().sort((a, b) => +b.oz?.hk - +a.oz?.hk);
  const EK = T1.eklenen.filter(x => /^KRIPTO:/.test(x.k) && !S1.kapanan?.[x.id]);   // v6.9: ayni turda zaten kapanmis sinyal kasaya giremez
  const MIDAS_YENI = T1.eklenen.filter(x => !/^KRIPTO:/.test(x.k) && (x.oz?.tip === "ml" ? A[x.alt]?.aktif : kanit[x.alt] ? x.ai === kanit[x.alt].i : A[x.alt]?.aktif && x.ai === 0)).map(x => ({ k:x.k, alt:x.alt, ad:(TF[x.alt] || KUMAR[x.alt])?.ad || x.alt, giris:x.giris, hedef:x.hedef, stop:x.stop, t:x.t, son:x.son, te:A[x.alt]?.te?.ort ?? A[x.alt]?.test?.ort ?? null }));   // v5.4: kasalar sadece Binance TR kriptosu; BIST/NASDAQ sinyalleri Midas icin ayri
  const metaOnay = x => { const M = A[x.alt]?.meta; if(!M?.aktif) return true; return x.oz?.mp != null && x.oz.mp >= M.esik; };   // v6.8: meta tahmini eksikse giris yok
  const disNormal = x => { const k = kanit[x.alt]; return k ? x.ai === k.i : A[x.alt]?.aktif && x.ai === 0; };
  // v6.0 disiplin bos kalmasin: kanitli sinyal yoksa ileri testi ARTIDA olan (esigin altinda kalmis) ayarlar yarim pozisyonla "deneme"; risk yine disiplinli (%5 kural, stoplu)
  const disDeneme = x => { if(disNormal(x)) return false; const a = A[x.alt]?.ilk5?.[x.ai] || (x.ai === 0 ? A[x.alt] : null); return !!(a?.te?.n >= 15 && a.te.ort > 0 && !(a.canli?.n >= 10 && a.canli.ort <= 0)); };
  const disiplinAday = sira(EK.filter(x => { if(PIYANGO.has(x.alt) || TRADER.has(x.alt) || KUMAR[x.alt] || !TF[x.alt]) return false; if(!metaOnay(x)) return false; return disNormal(x) || disDeneme(x); }).map(x => disDeneme(x) ? { ...x, deneme:true, denemeKat:.5, denemeNot:"ileri testi artıda" } : x))
    .sort((a, b) => (a.deneme ? 1 : 0) - (b.deneme ? 1 : 0));
  const buyukMu = x => { const c = A[x.alt]?.ilk5?.[x.ai]?.canli; return !!(c && c.n >= 20 && c.ort >= 2 && c.isabet >= .45); };
  // piyango kasasi: en iyi 5 ayarin ileri testte (ya da canlida) kârli olan hepsi; once kanitli olanlar, sonra ileri testi iyi olanlar
  const pgSkor = x => { const a = A[x.alt]?.ilk5?.[x.ai]; return (a?.canli?.n >= 10 ? a.canli.ort : 0)*2 + (a?.te?.ort || 0); };
  const pgUygun = x => { const a = A[x.alt]?.ilk5?.[x.ai]; if(!a) return x.ai === 0; if(a.canli?.n >= 10) return a.canli.ort > 0; return (a.te?.ort || 0) > 0; };
  // v5.8 piyango ogrenme modu: kanitlanana kadar piyango beyni, radar ve ileri testi -%3'ten iyi olan piyango ayarlari "deneme" (ceyrek pozisyon, ayni anda en fazla 2) ile islem yapar
  const pgDeneme = x => x.alt === "rd" || x.alt === "ls" || (x.alt === "kp" && !A.kp?.aktif) || (!pgUygun(x) && TF[x.alt] && x.ai === 0 && (A[x.alt]?.te?.n || 0) >= 10 && A[x.alt].te.ort > -3);
  const sikOf = x => SIK[String(x.k).replace("KRIPTO:", "")]?.sk || 0, onc = x => x.alt === "ls" ? -3 : x.alt === "rd" ? -2 : 0;
  const herAday = EK.filter(x => PIYANGO.has(x.alt) && (["kp", "rd", "ls"].includes(x.alt) ? true : pgUygun(x) || pgDeneme(x))).map(x => ({ ...x, buyuk:buyukMu(x), ...(pgDeneme(x) ? { deneme:true, denemeNot:sikOf(x) >= 2 ? `short sıkışması skoru ${sikOf(x)}` : "" } : {}) }))
    .sort((a, b) => (b.buyuk - a.buyuk) || ((a.deneme ? 1 : 0) - (b.deneme ? 1 : 0)) || onc(a) - onc(b) || (sikOf(b) - sikOf(a)) || (pgSkor(b) - pgSkor(a)) || (+b.oz?.hk - +a.oz?.hk));
  // trader kasasi: kisa vadeli stratejilerden ileri testi ya da canli kaniti olanlar
  // v2.9 deneme modu: hicbir trader stratejisi kanitli degilse, ileri testi maliyet sinirinda (ort > -%0,1) olan en iyi ayarla ceyrek pozisyon, ayni anda en fazla 2
  const trDeneme = x => { const a = A[x.alt]; return !kanit[x.alt] && !a?.aktif && x.ai === 0 && (a?.te?.n || 0) >= 20 && a.te.ort > -.1; };
  const traderAday = sira(EK.filter(x => { if(!TRADER.has(x.alt)) return false; const k = kanit[x.alt]; if(k) return x.ai === k.i; if(A[x.alt]?.aktif) return x.ai === 0; return trDeneme(x); }).map(x => trDeneme(x) ? { ...x, deneme:true } : x));
  const oyuncak = x => !(x.oz?.hacim >= 5e6);   // v6.8: hacmi bilinmeyen coin de kumara girmez
  const kmDeneme = x => { if(x.oz?.tip === "ml") return !A[x.alt]?.aktif && (A[x.alt]?.te?.n || 0) >= 30 && A[x.alt].te.ort > -1;
    if(PIYANGO.has(x.alt) || !TF[x.alt]) return false; const a = A[x.alt]?.ilk5?.[x.ai] || (x.ai === 0 ? A[x.alt] : null); if(disNormal(x) || disDeneme(x)) return false;   // disiplinlinin isini almaz
    return !!(a?.te?.n >= 15 && a.te.ort > -1 && !(a.canli?.n >= 15 && a.canli.ort < -1)); };
  const kumarAday = EK.filter(x => !oyuncak(x) && !KUMAR[x.alt]?.piyango && ((x.oz?.tip === "ml" && A[x.alt]?.aktif) || kmDeneme(x))).map(x => kmDeneme(x) ? { ...x, deneme:true, denemeKat:.5, denemeNot:"kumar: riskli ama kanıtsız" } : x)
    .sort((a, b) => (a.deneme ? 1 : 0) - (b.deneme ? 1 : 0) || (+b.oz?.p || 0) - (+a.oz?.p || 0) || (+b.oz?.hk || 0) - (+a.oz?.hk || 0));   // kumar kasasi: gunluk hacmi 5 milyon $ alti (oyuncak) coinler yok
  // kasadaki acik pozisyonlarin guncel durumu (ayni calismada acilip kapananlar dahil)
  const idler = [...new Set([...(kasa.disiplin?.acik || []), ...(kasa.her?.acik || []), ...(kasa.kumar?.acik || []), ...(kasa.trader?.acik || []), ...(kasa.karma?.acik || [])].map(p => p.id))], kapanmis = {};
  for(let i = 0; i < idler.length; i += 100){ const L = await sb(`piyasa_sanal?id=in.(${idler.slice(i, i + 100).join(",")})&select=id,durum,net,ct,neden,giris,cikis`); (L || []).forEach(x => { if(x.durum === "kapali") kapanmis[x.id] = { net:+x.net, ct:new Date(x.ct).getTime(), neden:x.neden, cikis:+x.cikis, m:+x.giris > 0 && +x.cikis > 0 ? +((+x.cikis/+x.giris - 1)*100 - +x.net).toFixed(4) : 0 }; }); }
  // 5.000'lik eski donem -> 50.000'lik yeni kasa (eski ozet saklanir)
  for(const k of ["disiplin", "her", "kumar", "trader", "karma"]) if(kasa[k] && kasa[k].bas !== KASA_BAS && !kasa[k].turlar?.some(t => t.bas === KASA_BAS)){ const o = kasa[k]; kasa[k] = { ...kasaYeni(), eski:{ bas:o.bas, son:+(+o.bakiye).toFixed(2), islem:(o.turlar || []).reduce((t, x) => t + (x.islem || 0), 0) + (o.islem || 0), bitis:Date.now() } }; }
  const makro = await makroGosterge(satir?.durum?.makro, ctx).catch(e => { console.log("makro gosterge:", e.message); return satir?.durum?.makro || null; });
  const makroKat = makro?.puan == null ? 1 : makro.puan >= 8 ? .6 : makro.puan >= 7 ? .8 : makro.puan <= 2 ? 1.15 : 1;
  const kor = await korelasyonKur([...disiplinAday, ...traderAday, ...kumarAday, ...herAday].slice(0, 40).map(x => x.k).concat(["disiplin", "trader", "karma", "her", "kumar"].flatMap(k => (kasa[k]?.acik || []).map(p => p.k)))).catch(e => { console.log("korelasyon:", e.message); return null; });
  // v6.8 taze fiyat: kasa kabul aninda kendi fiyatindan girer; fiyat yoksa ya da coin Binance TR listesinde dogrulanamiyorsa yeni giris yok
  const FYT = {}; try{ (await jget(`${BN}/api/v3/ticker/price`) || []).forEach(x => { if(/USDT$/.test(x.symbol)) FYT[x.symbol.slice(0, -4)] = +x.price; }); }catch(e){ console.log("taze fiyat alinamadi:", e.message); }
  const BTRK = await binanceTrSet().catch(() => null);
  const trYetkili = BTRK && BTR_KAYNAK !== "try-vekil" && Date.now() - BTR_T < 3*86400000; if(!trYetkili) console.log(`kasa: Binance TR listesi yetkili/taze degil (${BTR_KAYNAK || "yok"}, ${BTR_T ? Math.round((Date.now() - BTR_T)/3600000) + " saat" : "-"}): yeni kripto girisi yok`);
  const fiyat = x => { if(x.alt === "bk") return +(S1.anlik?.[x.id]?.f) || +x.giris || 0; const c = String(x.k).replace("KRIPTO:", ""); if(!/^KRIPTO:/.test(x.k) || !trYetkili || !BTRK.has(c)) return 0; return FYT[c] || 0; };
  // v6.23 BIST zirve kirilimi (Plan B) adaylari: aksam listesinin girisi gerceklesmis, henuz acik sanal satirlari (son 4 gun); boyutlama icin stop = kirilim seviyesi
  let BIST_BK = []; try{ BIST_BK = ((await sb(`piyasa_sanal?user_id=eq.${UID}&alt=eq.bk&durum=eq.acik&select=id,k,alt,ai,giris,hedef,stop,t,oz`)) || []).filter(x => Date.now() - Date.parse(x.t) < 4*864e5).map(x => ({ ...x, stop:+x.oz?.seviye || +x.giris*.93, hedef:+x.giris*50 })); if(BIST_BK.length) console.log(`Disiplinli BIST adaylari: ${BIST_BK.map(x => x.k).join(", ")}`); }catch(e){ console.log("BIST bk aday:", e.message); }
  const ortam = { kor, fiyat, anlik:S1.anlik || {}, rejim:RJ.simdi, simdi:Date.now(), makroKat, makroNot:makro?.puan != null ? `Boğa-Ayı göstergesi ${makro.puan}/10 (${makro.etiket}): pozisyonlar ×${makroKat}` : "" };
  // v6.23 bir kerelik duzeltme: kapanistan SONRA acilmis gorunen (eski gec-kabul hatasi) islemler sayilmaz; kasadan dusulur, kayit isaretlenir
  if(!kasa.v623){ for(const kk of ["disiplin", "her", "kumar", "trader", "karma"]){ const K = kasa[kk]; if(!K?.gecmis) continue; for(const g of K.gecmis){ if(g.ct && g.t && g.ct < g.t - 60000 && g.kz && !/iptal|hatal/.test(g.neden || "")){ K.bakiye -= g.kz; console.log(`hatali kayit duzeltildi: ${kk} ${g.k} ${Math.round(g.kz)} TL dusuldu`); if(g.net > 0) K.kazan = Math.max(0, (K.kazan || 0) - 1); g.netEski = g.net; g.kzEski = g.kz; g.net = 0; g.kz = 0; g.neden = "hatalı kayıt (kapanıştan sonra açılmış): sayılmadı"; } } } kasa.v623 = Date.now(); }
  // v6.0.2 kasalar sadece Binance TR kriptosu: eski donemden kalan BIST/NASDAQ pozisyonlari kasadan anlik fiyatla cikarilir (sanal deneme kaydi Midas sinyali icin surer)
  { const AN0 = S1.anlik || {}; let n = 0; for(const kk of ["disiplin", "her", "kumar", "trader", "karma"]){ const K = kasa[kk]; if(!K?.acik) continue;
      K.acik = K.acik.filter(p => { if(/^KRIPTO:/.test(p.k) || (kk === "disiplin" && p.alt === "bk")) return true;   // v6.23: Disiplinli'de BIST zirve kirilimi (bk) serbest const a = AN0[p.id], net = a?.pnl ?? 0; K.bakiye += p.para*net/100; K.islem++; if(net > 0) K.kazan++;
        (K.gecmis = K.gecmis || []).push({ id:p.id, k:p.k, alt:p.alt, ai:p.ai, para:p.para, not:p.not, tur:K.tur, net:+net.toFixed(2), kz:+(p.para*net/100).toFixed(2), neden:"kasa sadece kripto: anlık fiyattan çıkarıldı", t:p.t, ct:Date.now() }); n++; return false; }); }
    if(n) console.log(`kripto-only: ${n} BIST/NASDAQ pozisyonu kasalardan cikarildi`);
    // v6.0.6 bir kerelik: eski BIST/NASDAQ kayiplarindan gelen "ust uste 3 kayip" molasi kripto donemine tasinmasin
    if(!kasa.v606){ for(const kk of ["disiplin", "her", "kumar"]) if(kasa[kk]){ kasa[kk].fren = 0; kasa[kk].seri = 0; } kasa.v606 = Date.now(); console.log("kasa molalari sifirlandi (kripto donemi basladi)"); } }
  console.log(`adaylar: disiplin ${disiplinAday.length} · piyango ${herAday.length} (${herAday.slice(0, 6).map(x => bmK(x)).join(", ")}) · kumar ${kumarAday.length}`);
  kasa.disiplin = kasaIsle(kasa.disiplin || kasaYeni(), kapanmis, [...(BIST_BK || []), ...disiplinAday.filter(x => /^(BIST|KRIPTO):/.test(String(x.k)))], KASA_AYAR.disiplin, ortam);   // v6.23: BIST zirve kirilimi (Plan B, testte gecti) + kanitli kripto stratejileri   // v6.22: Disiplinli sadece BIST + kripto kasa.her = kasaIsle(kasa.her || kasaYeni(), kapanmis, [], KASA_AYAR.her, ortam); kasa.kumar = kasaIsle(kasa.kumar || kasaYeni(), kapanmis, [], KASA_AYAR.kumar, ortam);   // v6.22: kullanici karari - sadece Disiplinli yeni islem acar; piyango/kumar/trader/ana kasa durduruldu (acik islemler kendi kurallariyla kapanir, gecmis arsivde) kasa.trader = kasaIsle(kasa.trader || kasaYeni(), kapanmis, [], KASA_AYAR.trader, ortam);   // v5.9: 3 kasa (disiplinli, piyango, kumar); trader ve ana kasa yeni islem acmaz, aciklar kendi kapanir
  A.meta = await metaOgren(A.meta).catch(e => { console.log("meta model:", e.message); return A.meta || null; });
  const metaGec = x => { const M = A.meta; if(!M?.aktif) return true; const v = metaOz(x.oz); if(!v) return true; const p = tahmin(M, v); x.metaP = +p.toFixed(3); return p >= M.esik; };
  // v4.1 Ana kasa yoneticisi: hangi kaynagin (swing / trader / model) islemine ne kadar para verilecegini son 30 gunun canli sonucu belirler; dusus ortaminda swing kirilim kisilir
  const kaynakSkor = K => { const G = (K?.gecmis || []).filter(g => Date.now() - (g.ct || 0) < 30*86400000); if(G.length < 6) return { w:1, n:G.length }; const o = G.reduce((t, g) => t + g.net, 0)/G.length, isb = G.filter(g => g.net > 0).length/G.length;
    return { w:+Math.max(.3, Math.min(1.6, 1 + o/1.5 + (isb - .5))).toFixed(2), n:G.length, ort:+o.toFixed(2), isabet:+isb.toFixed(2) }; };
  const KW = { swing:kaynakSkor(kasa.disiplin), trader:kaynakSkor(kasa.trader), model:kaynakSkor(kasa.kumar) }; kasa.kaynakAgirlik = KW;
  const agir = x => { let w = KW[x.kaynak]?.w ?? 1; if(x.oz?.rj === 2 && x.oz?.tip === "kir") w *= .6; if(x.oz?.rj === 2 && x.kaynak === "trader") w *= 1.1; return +w.toFixed(2); };
  { const gor = new Set(), karmaAday = [...disiplinAday.map(x => ({ ...x, kaynak:"swing" })), ...traderAday.filter(x => !x.deneme).map(x => ({ ...x, kaynak:"trader" })), ...kumarAday.map(x => ({ ...x, kaynak:"model" }))].filter(x => !gor.has(x.k) && gor.add(x.k)).filter(metaGec).map(x => ({ ...x, agirlik:agir(x) })).sort((a, b) => b.agirlik - a.agirlik);
    KARMA_ADAY = karmaAday; kasa.karma = kasaIsle(kasa.karma || kasaYeni(), kapanmis, [], KASA_AYAR.karma, ortam); kasa.emekli = ["trader", "karma", "her", "kumar"]; } kasa.ayar = { surum:"2.6", KASA_AYAR, FREN }; kasa.kanit = kanit;
  // v6.11 gec kabul: kasanin KENDI sanal kaydi (kendi alis, stop, isik durumu, suresi). Ayni orijinal icin ikinci kopya acilmaz (once var mi diye bakilir).
  // Kopya yazilamazsa kasa o pozisyonu ACMAZ (para ayrilmaz); orijinal kayit karnede kalir.
  for(const kk of ["disiplin", "her", "kumar"]){ const K = kasa[kk]; if(!K?.acik) continue; const sil = [];
    for(const p of K.acik){ if(!p.tekrar) continue; const x = T1.eklenen.find(e => e.id === p.id); if(!x || !(p.g > 0)){ sil.push(p); continue; }
      try{ let id = null; const var0 = await sb(`piyasa_sanal?user_id=eq.${UID}&oz->>kopya=eq.${x.id}&durum=eq.acik&select=id`).catch(() => null); if(Array.isArray(var0) && var0[0]?.id) id = var0[0].id;
        if(!id){ const oran = p.g/x.giris, sure = new Date(x.son).getTime() - new Date(x.t).getTime(), oz = { ...(x.oz || {}), kopya:x.id, kasa:kk }; if(oz.iz?.atr) oz.iz = { ...oz.iz, atr:oz.iz.atr*oran };
          const r = await sb("piyasa_sanal", "POST", [{ user_id:UID, k:x.k, alt:x.alt, ai:x.ai, algo:x.algo, giris:p.g, hedef:x.alt === "rd" ? p.g*100 : x.hedef*oran, stop:x.alt === "rd" ? p.g*ISIK.stop : x.stop*oran, t:new Date().toISOString(), son:new Date(Date.now() + sure).toISOString(), oz, kaynak:"bot", durum:"acik" }], { Prefer:"return=representation" }); id = Array.isArray(r) ? r[0]?.id : null; }
        if(id){ console.log(`gec kabul: ${x.k.replace("KRIPTO:", "")}/${x.alt} -> ${kk} kendi kaydi ${id} (alis ${p.g})`); p.id = id; p.t = Date.now(); delete p.tekrar; } else sil.push(p); }catch(e){ console.log("gec kabul kopya:", e.message); sil.push(p); } }
    if(sil.length){ K.acik = K.acik.filter(p => !sil.includes(p)); console.log(`gec kabul: ${sil.length} pozisyon kopya yazilamadigi icin acilmadi (${kk})`); } }
  // v5.2 anlik deger (acik islemler guncel fiyatla) + "neden islem acmiyor" aciklamasi
  { const AD = { disiplin:disiplinAday, her:herAday, kumar:kumarAday, trader:traderAday, karma:KARMA_ADAY || [] }, AN = S1.anlik || {}, gunAd = t => new Date(t + 3*3600000).toLocaleString("tr-TR", { timeZone:"UTC", day:"numeric", month:"short" });
    const kapali = Object.entries(A).filter(([k, a]) => a && typeof a === "object" && "aktif" in a); const aktifSay = set => kapali.filter(([k, a]) => set.has(k) && a.aktif).length + "/" + kapali.filter(([k]) => set.has(k)).length;
    for(const k of ["disiplin", "her", "kumar", "trader", "karma"]){ const K = kasa[k]; if(!K) continue; let acikKz = 0;
      (K.acik || []).forEach(p => { const a = AN[p.id]; if(a){ p.f = a.f; p.pnl = p.g > 0 && a.f > 0 ? +((a.f/p.g - 1)*100).toFixed(2) : a.pnl; p.son = a.son; } acikKz += (p.para || 0)*(p.pnl || 0)/100; });   // v6.9: acik getiri de kasanin kendi alisindan
      K.anlik = +(K.bakiye + acikKz).toFixed(2); K.anlikT = Date.now(); const O = KASA_AYAR[k], dolu = (K.acik || []).length >= (O.maks || 99), yeniAcilan = (K.acik || []).filter(p => Date.now() - p.t < 20*60000).length;
      if(yeniAcilan) K.bekle = null;
      else if(K.fren && K.fren > Date.now()) K.bekle = `üst üste 3 kayıp sonrası mola · ${gunAd(K.fren)} ${new Date(K.fren + 3*3600000).toISOString().slice(11, 16)}'e kadar yeni işlem yok`;
      else if(dolu){ const ilk = Math.min(...K.acik.map(p => p.son || Infinity)); K.bekle = `bütün yerler dolu (${K.acik.length}/${O.maks}) · yeni işlem için biri kapanmalı${isFinite(ilk) ? ` · en geç ${gunAd(ilk)} içinde boşalır` : ""}`; }
      else if(!(AD[k] || []).length) K.bekle = k === "trader" ? `gün içi stratejilerin hiçbiri son testte kâr etmedi (aktif ${aktifSay(TRADER)}) · para kaybettirecek işleme girmiyor, piyasa değişince kendisi açılır` : k === "kumar" ? "öğrenen model son testte kârlı değil · yeni model eğitilip geçene kadar bekliyor" : k === "her" ? "şu an piyango kurallarına uyan aday yok" : "kanıtlı ve şu an uygun aday yok · bekliyor";
      else K.bekle = "adaylar var ama risk/çeşitlilik kuralları elendi (aynı piyasada yığılma, benzer hareket, risk bütçesi)"; } }
  const eskiD = satir?.durum || {}, bistTaze = eskiD.bistSinyal?.t && Date.now() - eskiD.bistSinyal.t < 3*3600000 && eskiD.bistSinyal.makro?.faiz === MAKRO.faiz && eskiD.bistSinyal.makro?.enflasyon === MAKRO.enflasyon && !!eskiD.kriptoSinyal && eskiD.kriptoSinyal.makro?.fed === MAKRO_ABD.fed;
  let bistSin = bistTaze ? eskiD.bistSinyal : null, bistFr = bistTaze ? (eskiD.bistFirsat || []) : null, ksin = bistTaze ? eskiD.kriptoSinyal || null : null, nsin = bistTaze ? eskiD.nasdaqSinyal || null : null;
  if(!bistTaze){ if(RJB) bistSin = await bistSinyal(RJB).catch(e => { console.log("BIST sinyali hesaplanamadi:", e.message); return eskiD.bistSinyal || null; }); if(RJB) bistFr = await bistFirsat(ctx).catch(e => { console.log("BIST firsat taramasi olmadi:", e.message); return eskiD.bistFirsat || []; });
    ksin = await kriptoSinyal(ctx).catch(e => { console.log("kripto sinyali hesaplanamadi:", e.message); return eskiD.kriptoSinyal || null; });
    nsin = await nasdaqSinyal().catch(e => { console.log("NASDAQ sinyali hesaplanamadi:", e.message); return eskiD.nasdaqSinyal || null; });
    // v2.12: karar degistiyse hangi sart bozuldu/duzeldi kaydet (ekranda "neden degisti" yazar)
    const degis = (yeni, eski) => { if(!yeni || !eski?.karar) return yeni; if(yeni.karar === eski.karar){ if(eski.degisim) yeni.degisim = eski.degisim; return yeni; }
      const ok = S => Object.fromEntries((S.M || []).map(m => [m.ad, !!m.ok])), A = ok(eski), B = ok(yeni);
      yeni.degisim = { onceki:eski.karar, t:Date.now(), bozulan:Object.keys(B).filter(k => A[k] && !B[k]), duzelen:Object.keys(B).filter(k => !A[k] && B[k]) }; return yeni; };
    bistSin = degis(bistSin, eskiD.bistSinyal); ksin = degis(ksin, eskiD.kriptoSinyal); nsin = degis(nsin, eskiD.nasdaqSinyal);
    if(ksin) console.log(`kripto sinyali: ${ksin.karar} (${ksin.puan}/${ksin.maks}) · korku ${ksin.fg?.v ?? "-"}`); if(nsin) console.log(`NASDAQ sinyali: ${nsin.karar} (${nsin.puan}/${nsin.maks}) · VIX ${nsin.vix ?? "-"}`);
    if(bistSin) console.log(`BIST giris sinyali: ${bistSin.karar} (${bistSin.puan}/${bistSin.maks}) · dolar bazli endeks ${bistSin.usd} $ · firsat ${bistFr.length}: ${bistFr.map(f => f.kod + " hedef " + f.hedef + " (" + f.pot + "%)").join(", ")}`); }
  // ihale avcisi: gunde bir kez (20 saatten eskiyse) tara, aradaki turlarda son sonucu tasi
  let ihale = eskiD.ihale || null;
  if(!ihale?.t || Date.now() - ihale.t > 20*3600000 || (ihale.toplam && (ihale.liste?.length || 0) < ihale.toplam * .9 && Date.now() - ihale.t > 40*60000)){ ihale = await milliEmlak(eskiD.ihale?.detay || {}).catch(e => { console.log("ihale avcisi calismadi:", e.message); return eskiD.ihale || null; });
    if(ihale?.liste) console.log(`ihale avcisi: ${ihale.liste.length}/${ihale.toplam} Hazine ihalesi, ${Object.keys(ihale.detay || {}).length} detay`); }
  let tefas = eskiD.tefas || null; if(!tefas?.t || Date.now() - tefas.t > 6*3600000){ tefas = await tefasFonlar().catch(e => { console.log("TEFAS alinamadi:", e.message); return eskiD.tefas || null; }); if(tefas?.L && tefas !== eskiD.tefas) console.log(`TEFAS: ${tefas.L.length} fon`); }
  let harz = eskiD.harz || null; if(!harz?.t || Date.now() - harz.t > 6*3600000){ harz = await halkaArzTara(eskiD.harz, eskiD.bistSinyal?.karar).catch(e => { console.log("halka arz alinamadi:", e.message.slice(0, 150)); return eskiD.harz || null; }); }
  let kap = eskiD.kap || null, kapOlay = eskiD.kapOlay || null; if(!kap?.t || Date.now() - kap.t > 14*60000){ kap = await kapSon().catch(e => { console.log("KAP alinamadi:", e.message); return eskiD.kap || null; }); kapOlay = await kapOlayIsle(kap, eskiD.kapOlay).catch(e => { console.log("KAP olay:", e.message); return eskiD.kapOlay || null; }); }
  let temel = eskiD.temel || null; if(!eskiD.temelT || Date.now() - eskiD.temelT > 6*3600000){ temel = await temelTuru(eskiD.temel, RJB ? await bistListe().catch(() => []) : [], RJN ? await nasdaqListe().catch(() => []) : []).catch(e => { console.log("temel veri:", e.message); return eskiD.temel || null; }); }
  let buyukSinyal = eskiD.buyukSinyal || null; if(!buyukSinyal?.t || Date.now() - buyukSinyal.t > 6*3600000){ buyukSinyal = await buyukSinyaller(eskiD.buyukSinyal).catch(e => { console.log("buyuk sinyaller:", e.message); return eskiD.buyukSinyal || null; }); }
  let takvim = eskiD.takvim || null;
  if(!takvim?.t || Date.now() - takvim.t > 6*3600000){ takvim = await ekoTakvim().catch(e => { console.log("ekonomik takvim alinamadi:", e.message); return eskiD.takvim || null; }); if(takvim?.L) console.log(`ekonomik takvim: ${takvim.L.length} olay`); }
  let oneri = eskiD.oneri || null;
  if(!oneri?.t || Date.now() - oneri.t > ONERI_SAAT*3600000){ try{ const B = RJB ? await bistListe() : [], N = RJN ? await nasdaqListe() : [], C = await coinler(80);
      TEMEL_YIL = eskiD.temel || null; oneri = await oneriler(B, N, C, eskiD.oneri); console.log(`oneri motoru: BIST ${oneri.pazar.bist?.length || 0} · NASDAQ ${oneri.pazar.nasdaq?.length || 0} · kripto ${oneri.pazar.kripto?.length || 0} oneri, karne ${oneri.karne.n} sonuclandi (${oneri.karne.hedef} hedef / ${oneri.karne.stop} stop), ${oneri.sure} sn`); }
    catch(e){ console.log("oneri motoru calismadi:", e.message); oneri = eskiD.oneri || null; } }
  if(ihale?.liste){ const n = await meDetayTamamla(ihale).catch(e => { console.log("ihale detay tamamlama:", e.message); return 0; }); if(n) console.log(`ihale detay: +${n} (toplam ${Object.keys(ihale.detay).length}/${ihale.liste.length})`); }
  const haftalik = (() => { const T = new Date(Date.now() + 3*3600000), eski = eskiD.haftalik; return T.getUTCDay() === 0 && T.getUTCHours() >= 19 && (!eski?.t || Date.now() - eski.t > 5*86400000) ? haftalikRapor(kasa, { takvim, makro, buyukSinyal, oneri }) : eski || null; })();
  // v5.4 Midas listesi: testten gecmis BIST/NASDAQ stratejilerinin taze sinyalleri + Bay Pipo puani (elle alim icin; otomasyon yok)
  const midas = (() => { const pp = {}; for(const pz of ["bist", "nasdaq"]) (oneri?.pazar?.[pz] || []).forEach(o => pp[o.k] = o.puan); const now = Date.now(), M = new Map();
    [...(eskiD.midas?.L || []), ...MIDAS_YENI.map(x => ({ ...x, ilk:now }))].forEach(x => { if(new Date(x.son).getTime() < now) return; const o = M.get(x.k); M.set(x.k, { ...(o || {}), ...x, ilk:o?.ilk || x.ilk || now, strat:[...new Set([...(o?.strat || []), x.ad])].slice(0, 3) }); });
    const L = [...M.values()].map(x => ({ ...x, pipo:pp[x.k] ?? null, pot:x.giris ? +((x.hedef/x.giris - 1)*100).toFixed(1) : null, risk:x.giris ? +((1 - x.stop/x.giris)*100).toFixed(1) : null }))
      .filter(x => x.pipo == null || x.pipo > -20).sort((a, b) => (b.pipo ?? 0) - (a.pipo ?? 0) || b.ilk - a.ilk).slice(0, 20);
    return { t:now, L, yeni:MIDAS_YENI.length }; })();
  console.log(`midas listesi: ${midas.L.length} hisse (bu tur ${midas.yeni} yeni sinyal)`);
  const { radar, radarSat } = await radarOku(eskiD);
  const bildirim = await bildirimTuru({ eskiD:BLD0 ? { ...eskiD, bildirim:BLD0 } : eskiD, midasYok:BULUT?.midasYok || [], yeniD:{ haber:HABER, midas, radar, radarSat, petrol:PETROL, bistSinyal:bistSin, kriptoSinyal:ksin, nasdaqSinyal:nsin, oneri, takvim, kap, buyukSinyal, makro, haftalik, harz, vurgun:BULUT?.vurgun, av:BULUT?.av }, kasa, eskiKasa:eskiKasaAcik, usd:null }).catch(e => { console.log("bildirim turu hatasi:", e.message); return BLD0 || eskiD.bildirim || null; });
  const kayit = { user_id:UID, algo:A, kasa, son_tarama:new Date().toISOString(), ...(egitildi ? { son_egitim:new Date().toISOString() } : {}), durum:{ rejim:RJ.simdi, btcFark:+(RJ.fark*100).toFixed(2), acikStrateji:[...Object.keys(TF), ...Object.keys(KUMAR)].filter(tf => A[tf]?.aktif || kanit[tf]), bistRejim:RJB?.simdi || 0, bistFark:RJB ? +(RJB.fark*100).toFixed(2) : null, bist:T1.bist, bistSinyal:bistSin, bistFirsat:bistFr || [], kriptoSinyal:ksin, nasdaqSinyal:nsin, ihale, oneri, takvim, bildirim, tefas, harz, midas, radar, radarSat, bulut:BULUT, oto:OTO, coinAd:COINAD, trArsiv:TRARSIV, kapOlay, bistAksam:BISTAKSAM, haber:HABER, petrol:PETROL, kap, temel, makro, buyukSinyal, haftalik, temelT:(temel !== eskiD.temel ? Date.now() : eskiD.temelT || 0), taranan:T1.taranan, yeni:T1.yeni, acik:S1.acik - S1.bitti, bitti:S1.bitti, sure:Math.round((Date.now() - bas)/1000), masraf } };
  await sb("piyasa_bot?on_conflict=user_id", "POST", kayit, { Prefer:"resolution=merge-duplicates,return=minimal" });
  console.log(`kasa (anlik): ${["disiplin", "her", "kumar", "trader", "karma"].map(k => `${k} ${Math.round(kasa[k]?.anlik ?? kasa[k]?.bakiye)}${kasa[k]?.bekle ? " [" + kasa[k].bekle.slice(0, 40) + "]" : ""}`).join(" · ")}`); console.log(`kasa: disiplinli tur ${kasa.disiplin.tur} ${Math.round(kasa.disiplin.bakiye)} TL (${kasa.disiplin.acik.length} acik) · piyango tur ${kasa.her.tur} ${Math.round(kasa.her.bakiye)} TL (${kasa.her.acik.length} acik) · kumar tur ${kasa.kumar.tur} ${Math.round(kasa.kumar.bakiye)} TL (${kasa.kumar.acik.length} acik) · trader tur ${kasa.trader.tur} ${Math.round(kasa.trader.bakiye)} TL (${kasa.trader.acik.length} acik) · ana kasa ${Math.round(kasa.karma.bakiye)} TL (${kasa.karma.acik.length} acik)`);
  console.log(`tamam: ${T1.taranan} coin + ${T1.bist} BIST + ${T1.nasdaq || 0} NASDAQ hissesi tarandi, +${T1.yeni} yeni sanal islem, ${S1.bitti} sonuclandi, acik ${S1.acik - S1.bitti}, algoritma v${A.surum}${egitildi ? " (yeni egitildi)" : ""}, ${Math.round((Date.now() - bas)/1000)} sn`);
})().catch(e => { console.error("HATA:", e.message); process.exit(1); });
