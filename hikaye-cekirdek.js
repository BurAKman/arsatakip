/* REHBER CEKIRDEGI (22 Ara 2026): tahtayi hikayesine gore okuyan tarama. TEK BEYIN: hem uygulama (piyasa.js, window.HKC) hem tools/hikaye.cjs bunu kullanir.
   1. asama: butun coinlerin 5 dk grafigi -> hikaye (PANIK-TABAN, YATAY-DIP, HACIMLE-GIDEN).
   2. asama: hikayesi olanlarin emir defteri ust uste okunur: alici duvari yerinde duruyor mu?
   Hedef: ilk anlamli satis duvarinin onu, ama coinin kendi oynakligini asmaz. Stop: duvarin ve son 60 dk dibin %1,2 arkasi (sahte igne payi).
   Haber bu dosyada YOK: 6/6 cikan coin sadece ADAY'dir, haberine insan bakar. Hic islem yapmaz, sadece acik piyasa verisi okur. */
(function(){ "use strict";
const B = typeof window === "undefined" ? "https://data-api.binance.vision/api/v3" : "https://api.binance.com/api/v3", G = "https://api.gateio.ws/api/v4/spot", KOM = 0.0015;   // Midas komisyonu, tek yon
const HARIC = /^(USDC|USDT|FDUSD|TUSD|USDP|DAI|USD1|USDE|XUSD|BFUSD|PYUSD|EUR|EURI|EURC|AEUR|PAXG|XAUT|WBTC|WBETH|WSTETH|BTC|ETH|BNB|SOL)$/;
const W = ms => new Promise(r => setTimeout(r, ms)), sum = (a, f) => a.reduce((q, x) => q + f(x), 0), med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length/2)] || 0; };
async function J(u){ for(let i = 0; i < 3; i++){ const c = new AbortController(), z = setTimeout(() => c.abort(), 9000); try{ const r = await fetch(u, { signal:c.signal }); if(r.ok) return await r.json(); if(r.status === 400) return null; if(r.status === 429 || r.status === 418) await W(5000); }catch(e){} finally{ clearTimeout(z); } await W(500); } return null; }
const HIKAYE = { "PANIK-TABAN":"Sert düştü, taban tutuyor", "YATAY-DIP":"Dipte yatay bekliyor", "HACIMLE-GIDEN":"Hacimle yükseliyor", "HIKAYE-YOK":"Belirgin hikâye yok" };

/* 5 dk mumlar: {t,h,l,c,v($),a(alici $)|null} eski -> yeni */
async function mumlar(b, bn, ek = ""){ const K = bn ? await J(`${B}/klines?symbol=${b}USDT&interval=5m&limit=300${ek}`) : await J(`${G}/candlesticks?currency_pair=${b}_USDT&interval=5m&limit=300${ek}`);
  if(!Array.isArray(K)) return null; return bn ? K.map(k => ({ t:+k[0], h:+k[2], l:+k[3], c:+k[4], v:+k[7], a:+k[10] })) : K.map(k => ({ t:+k[0]*1e3, h:+k[3], l:+k[4], c:+k[2], v:+k[1], a:null })); }
function grafik(K){ const f = K[K.length - 1].c, s = (a, z) => K.slice(K.length - a, z ? K.length - z : undefined), hi = Math.max(...s(288).map(k => k.h)), d1 = Math.min(...s(12).map(k => k.l)), d4 = Math.min(...s(48, 12).map(k => k.l));
  const dus = f/hi - 1, durdu = d1 >= d4*0.998, h1 = sum(s(12), k => k.v), ort = sum(s(288, 12), k => k.v)/23, hx = ort ? h1/ort : 0, c1 = f/K[K.length - 13].c - 1, ar = [];
  for(let j = 0; j + 48 <= K.length; j += 24) ar.push(Math.max(...K.slice(j, j + 48).map(k => k.h))/Math.min(...K.slice(j, j + 48).map(k => k.l)) - 1);
  const dip4 = Math.min(d1, d4), H = []; if(dus <= -0.12 && durdu) H.push("PANIK-TABAN"); else if(dus <= -0.04 && durdu && f <= dip4*1.03) H.push("YATAY-DIP"); if(hx >= 2 && c1 >= 0.015 && c1 <= 0.09) H.push("HACIMLE-GIDEN");
  return { f, dus, d1, hx, c1, ar:med(ar), h:H.join("+") || "HIKAYE-YOK" }; }

async function defterOku(b, bn){ const D = await J(bn ? `${B}/depth?symbol=${b}USDT&limit=500` : `${G}/order_book?currency_pair=${b}_USDT&limit=200&interval=0`); return D?.bids?.length && D?.asks?.length ? defterOzet(D.bids, D.asks) : null; }
/* defteri %0,4'luk dilimlere toplar: 12,48'deki tek emir degil, 12,46-12,50 arasi birlikte duvar sayilir */
function defterOzet(bids, asks){ if(!bids?.length || !asks?.length) return null; const f = (+bids[0][0] + +asks[0][0])/2, g = f*0.004;
  const top = (X, al) => { const m = {}; for(const [p0, q] of X){ const p = +p0; if(Math.abs(p/f - 1) > (al ? 0.04 : 0.15)) continue; const k = Math.floor(p/g); (m[k] ||= { v:0, pv:0 }).v += p*q; m[k].pv += p*p*q; } return Object.values(m).map(x => ({ v:x.v, p:x.pv/x.v })); };
  return { f, al:top(bids, 1), sa:top(asks, 0) }; }

/* u: grafik ozeti · X: ust uste okunan defterler · a15: son 15 dk alici payi (0-1) · minKar: komisyondan sonra en az kar orani */
function degerlendir(u, X, a15, minKar = 0.022){ X = X.filter(Boolean); if(X.length < 3) return null; const s = X[X.length - 1], f = s.f, dv = s.al.filter(x => x.p < f*0.9995).sort((a, c) => c.v - a.v)[0]; if(!dv) return null;
  const ort = sum(s.al, x => x.v)/s.al.length, kal = X.filter(d => d.al.some(x => Math.abs(x.p/dv.p - 1) < 0.005 && x.v >= dv.v*0.6)).length;
  const gir = Math.min(f*0.998, dv.p*1.004), stop = Math.min(dv.p*0.988, u.d1*0.988), so = s.sa.filter(x => x.p > gir*1.004).sort((a, c) => a.p - c.p); let top = 0, sd = null;
  for(const x of so){ top += x.v; if(x.v >= dv.v*0.6 || top >= dv.v*2){ sd = x; break; } }
  const tav = gir*(1 + u.ar*1.2), hed = Math.min(sd ? sd.p*0.996 : Infinity, tav), kar = hed/gir - 1.003, zar = 1.003 - stop*0.995/gir;
  const S = [["duvar kalici", kal >= X.length - 1], ["duvar kalin", dv.v/ort >= 2], ["alici", a15 >= 0.5], ["kar>=400", kar >= minKar], ["oran", kar/zar >= 1.2], ["stop makul", zar <= 0.045]];
  return { ...u, f, dv, kal, n:X.length, gir, stop, hed, sd, tavan:hed === tav, kar, zar, a15, S, p:S.filter(x => x[1]).length, uz:f/gir - 1 }; }
const KRITER = { "duvar kalici":"Alıcı duvarı yerinde duruyor", "duvar kalin":"Duvar kalın", "alici":"Son 15 dk alıcı önde", "kar>=400":"Net kâr yeterli", "oran":"Kâr / zarar en az 1,2", "stop makul":"Stop makul mesafede" };

/* butun liste taranir. o: { liste, sec, defterSay, okuma, ara, minKar, ilerle(metin, oran), dur() } */
async function tara(o){ const il = o.ilerle || (() => {}), dur = o.dur || (() => false); il("Fiyatlar okunuyor", 0.02);
  const [BT, GT] = await Promise.all([J(`${B}/ticker/24hr`), J(`${G}/tickers`)]); if(!Array.isArray(BT)) throw new Error("Binance verisi alınamadı"); const bm = {}, gm = {}; for(const x of BT) bm[x.symbol] = x; for(const x of GT || []) gm[x.currency_pair] = x;
  const kur = +bm.USDTTRY?.lastPrice, L = [...new Set(o.liste)].filter(b => !HARIC.test(b)), sec = o.sec || []; if(!(kur > 0)) throw new Error("USDT/TL kuru alınamadı"); let yok = 0, sig = 0; const A = [];
  for(let i = 0; i < L.length; i += 12){ if(dur()) return null; il("Grafikler okunuyor", 0.03 + 0.42*i/L.length);
    await Promise.all(L.slice(i, i + 12).map(async b => { if(sec.length && !sec.includes(b)) return; const x = bm[b + "USDT"], g = gm[b + "_USDT"], bn = !!(x && +x.quoteVolume > 0 && Date.now() - x.closeTime < 36e5); if(!bn && !g){ yok++; return; }
      const qv = bn ? +x.quoteVolume : +g.quote_volume; if(qv < 1.5e5 && !sec.length){ sig++; return; } const K = await mumlar(b, bn); if(!K || K.length < 200){ yok++; return; }
      const z = grafik(K); if(z.h !== "HIKAYE-YOK" || sec.length) A.push({ b, bn, qv, ...z, K }); })); await W(150); }
  A.sort((a, c) => (c.h.includes("HACIM") - a.h.includes("HACIM")) || a.dus - c.dus); const U = A.slice(0, o.defterSay || 60), n = o.okuma || 5, O = U.map(() => []);
  for(let t = 0; t < n; t++){ for(let i = 0; i < U.length; i += 12){ if(dur()) return null; (await Promise.all(U.slice(i, i + 12).map(u => defterOku(u.b, u.bn)))).forEach((d, k) => O[i + k].push(d)); } il(`Duvarlar izleniyor ${t + 1}/${n}`, 0.45 + 0.5*(t + 1)/n); if(t < n - 1) await W(o.ara || 18000); }
  const R = []; for(let i = 0; i < U.length; i++){ if(dur()) return null; const u = U[i]; if(O[i].filter(Boolean).length < 3) continue; const r = degerlendir(u, O[i], await alici15(u.b, u.bn, u.K), o.minKar); if(r){ delete r.K; R.push(r); } }
  R.sort((a, c) => c.p - a.p || c.kar/c.zar - a.kar/a.zar); il("Bitti", 1); return { t:Date.now(), kur, say:{ hepsi:L.length, yok, sig, hikaye:A.length, defter:U.length }, R }; }
async function alici15(b, bn, K){ if(bn){ const v = sum(K.slice(-3), k => k.v); return v ? sum(K.slice(-3), k => k.a)/v : 0; }
  const T = await J(`${G}/trades?currency_pair=${b}_USDT&limit=1000`), n = Date.now()/1e3 - 900, Y = (T || []).filter(x => +x.create_time >= n), v = sum(Y, x => x.price*x.amount); return v ? sum(Y.filter(x => x.side === "buy"), x => x.price*x.amount)/v : 0; }

/* fiyat basamagi: Midas'a elle yazilacak kadar */
const yuv = v => v >= 1000 ? Math.round(v) : v >= 100 ? +v.toFixed(1) : v >= 10 ? +v.toFixed(2) : v >= 1 ? +v.toFixed(3) : +v.toPrecision(4);
const net = (adet, giris, cikis) => adet*(cikis*(1 - KOM) - giris*(1 + KOM));
/* emir karti (TL). Tutar: kasa, ama stop calisirsa zarar riskTL'yi asmayacak kadar */
function emir(gir, hed, stop, kasa, riskTL = 450){ const g = yuv(gir), hT = yuv(hed), hL = yuv(hed*0.9985), sT = yuv(stop), sL = yuv(stop*0.996), risk = -net(1, g, sL)/g;
  const tutar = Math.floor(Math.min(kasa/(1 + KOM), risk > 0 ? riskTL/risk : kasa)/10)*10, adet = tutar/g; return { g, hT, hL, sT, sL, tutar, adet, kar:net(adet, g, hL), zarar:net(adet, g, sL), basabas:g*(1 + KOM)/(1 - KOM) }; }
/* ilk plan ne yapardi: giristen beri once hangisi gelmis? ayni mumda ikisi birden = stop. K 5 dk mum (TL'ye cevrilmis) */
function planSonuc(K, t, adet, giris, hedef, stop){ for(const k of K){ if(k.t < t) continue; if(k.l <= stop) return { n:"stop", net:net(adet, giris, stop*0.996), t:k.t }; if(k.h >= hedef) return { n:"hedef", net:net(adet, giris, hedef*0.9985), t:k.t }; } return null; }

const HKC = { tara, mumlar, grafik, defterOzet, degerlendir, alici15, emir, net, yuv, planSonuc, HIKAYE, KRITER, KOM, HARIC, J, B, G };
if(typeof module !== "undefined" && module.exports) module.exports = HKC; else window.HKC = HKC;
})();
