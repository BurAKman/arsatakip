/* CIFT RADAR BEYNI: ana kasa + roket. Hem uygulama (window.RADAR) hem tools/cift.cjs ayni dosyayi kullanir.
   Yalnizca acik piyasa verisi okur, emir vermez. Fiyatlar burada hep dolar; ekranda TL'ye cevrilir. */
(function(){ "use strict";
const NODE = typeof window === "undefined", H = NODE ? require("../hikaye-cekirdek.js") : window.HKC, KOM = H.KOM;
const top = (a, f) => a.reduce((q, x) => q + f(x), 0), enb = (a, f) => Math.max(...a.map(f)), enk = (a, f) => Math.min(...a.map(f));
const HIK = { "PANIK-TABAN":"Sert düştü, taban tuttu", "YATAY-DIP":"Dipte bekliyor", "HACIMLE-GIDEN":"Hacimle yükseliyor", "DIP-DONUS":"Çakıldı, dipten döndü", "KALKIS":"Yeni kalkış yaptı" };

/* 5 dk mumlarda ani hareket: cakilip donen ya da hacim patlamasiyla kalkan */
function sert(K){ const S = K.slice(-288), n = S.length; if(n < 60) return null; const f = S[n - 1].c, hi = enb(S, k => k.h), lo = enk(S, k => k.l), d2 = enk(S.slice(-24), k => k.l), s3 = enk(S.slice(-3), k => k.l);
  const ort = top(S.slice(0, -6), k => k.v)/(n - 6), h30 = ort ? top(S.slice(-6), k => k.v)/6/ort : 0, o4 = top(S.slice(-51, -3), k => k.v)/48, h15 = o4 ? top(S.slice(-3), k => k.v)/3/o4 : 0, t2 = enb(S.slice(-27, -3), k => k.h), d1 = enk(S.slice(-12), k => k.l);
  if(d2/hi <= 0.8 && f >= d2*1.03 && f <= d2*1.10 && s3 >= d2*1.01 && h30 >= 1) return "DIP-DONUS";
  if(h15 >= 4 && f > t2 && f/d1 >= 1.03 && f/d1 <= 1.08 && f/lo <= 1.15) return "KALKIS"; return null; }

/* alici payi: 1 dk mumlardan (Binance) ya da tek tek islemlerden (Gate). A: [{t, al, sat}] dakika dakika, dolar */
const pay = (A, dk) => { const X = A.slice(-dk), al = top(X, k => k.al), sat = top(X, k => k.sat); return al + sat > 0 ? al/(al + sat) : null; };
async function akis(b, bn){ if(bn){ const K = await H.J(`${H.B}/klines?symbol=${b}USDT&interval=1m&limit=60`); return Array.isArray(K) ? K.map(k => ({ t:+k[0], al:+k[10], sat:+k[7] - +k[10] })) : null; }
  const T = await H.J(`${H.G}/trades?currency_pair=${b}_USDT&limit=1000`); if(!Array.isArray(T)) return null; const s = Math.floor(Date.now()/6e4)*6e4, A = Array.from({ length:60 }, (_, i) => ({ t:s - (59 - i)*6e4, al:0, sat:0 }));
  for(const x of T){ const i = 59 - Math.round((s - Math.floor(+x.create_time_ms/6e4)*6e4)/6e4); if(i >= 0 && i < 60) A[i][x.side === "buy" ? "al" : "sat"] += x.price*x.amount; } return A; }
async function defter(b, bn){ const D = await H.J(bn ? `${H.B}/depth?symbol=${b}USDT&limit=500` : `${H.G}/order_book?currency_pair=${b}_USDT&limit=200`); return D?.bids?.length && D?.asks?.length ? { bids:D.bids.map(x => [+x[0], +x[1]]), asks:D.asks.map(x => [+x[0], +x[1]]), t:Date.now() } : null; }
/* defteri dilimlere toplayip buyukten kucuge duvarlari verir (dolar) */
function duvar(X, f, dilim = 0.004, uzak = 0.15){ const g = f*dilim, m = {}; for(const [p, q] of X){ if(Math.abs(p/f - 1) > uzak) continue; const k = Math.floor(p/g), o = m[k] ||= { v:0, pv:0 }; o.v += p*q; o.pv += p*p*q; } return Object.values(m).map(o => ({ v:o.v, p:o.pv/o.v })).sort((a, c) => c.v - a.v); }

/* islem plani (dolar fiyat, TL para). K: 5 dk mum · D: defter ya da null */
function plan(K, f, D, A, kur){ const S = K.slice(-288), d2 = Math.min(enk(S.slice(-24), k => k.l), f), hi = enb(S, k => k.h), z = H.grafik(K), stop = d2*0.985; let hedef = Math.min(hi*0.992, d2*1.16, d2*1.012*(1 + Math.max(z.ar, 0.03)*1.5)), engel = [], hd = null;
  if(D){ const W = duvar(D.asks, f), ort = top(W, x => x.v)/(W.length || 1); hd = W.filter(x => x.p > hedef*0.97 && x.p < hedef*1.012 && x.p > f*1.03 && x.v > ort*1.5)[0] || null; if(hd) hedef = Math.min(hedef, hd.p*0.994); engel = W.filter(x => x.p > f*1.002 && x.p < hedef*0.99 && x.v > ort*2).slice(0, 3); }
  /* hesabin tuttugu en pahali giris: kar/zarar en az 1,5 ve net kar en az minKar */
  const T1 = hedef*0.9985*(1 - KOM), S1 = stop*0.996*(1 - KOM), eO = (T1 + 1.5*S1)/2.5/(1 + KOM), ust = eO, alt = d2*1.004, /* alis-satis arasi %0,4'ten genisse (iri fiyat basamagi) girer girmez zarar yazar */ makas = D ? D.asks[0][0]/D.bids[0][0] - 1 : 0, olur = ust > alt*1.002 && makas < 0.004, gir = olur ? Math.min(ust, Math.max(alt, f)) : f, E = H.emir(gir*kur, hedef*kur, stop*kur, A.kasa, A.risk);
  return { f, makas, d2, hi, stop, hedef, hd, engel, alt, ust, olur, bolgede:olur && f >= alt && f <= ust, uzak:ust ? f/ust - 1 : 0, gir, E, z }; }

/* ana kasa sartlari. W: ust uste okunan defterlerin en buyuk alici duvarlari */
/* itis: son yarim saatin ortalama kapanisina gore fiyat; alici basarken yerinde sayiyorsa tepeden mal bosaltan var demektir. ak: 1 dk akis, tutara gore yeterli mi */
function sartlar(P, a5, a15, btc, W, A, K, ak, kur){ const S6 = (K || []).slice(-7, -1), or = S6.length ? top(S6, k => k.c)/S6.length : 0, itis = or ? P.f/or - 1 : null, h15 = ak ? top(ak.slice(-15), k => k.al + k.sat)*(kur || 0) : 0; const d = W.length ? W[W.length - 1] : null, kal = d ? W.filter(X => X.al.some(x => Math.abs(x.p/d.dv.p - 1) < 0.005 && x.v >= d.dv.v*0.55)).length : 0;
  return [ { k:"bolge", ad:"Fiyat giriş bölgesinde", ok:P.bolgede }, { k:"a5", ad:"Son 5 dakikada alıcı en az %57", ok:a5 != null && a5 >= 0.57, d:a5 }, { k:"a15", ad:"Son 15 dakikada alıcı en az %52", ok:a15 != null && a15 >= 0.52, d:a15 },
    { k:"itis", ad:"Alım fiyatı yukarı itiyor", ok:itis != null && itis >= 0.001 }, { k:"hacim", ad:"Yeterince işlem dönüyor", ok:h15 >= Math.max(3e5, P.E.tutar*50) }, { k:"btc", ad:"Bitcoin düşmüyor", ok:!!btc?.iyi }, { k:"kar", ad:"Net kâr yeterli", ok:P.olur && P.E.kar >= A.minKar*0.97 }, { k:"duvar", ad:"Alıcı duvarı yerinde duruyor", ok:W.length >= 3 && kal >= W.length - 1 } ]; }
/* BTC 5 dk mumlari: 15 dk'da %0,35'ten, 1 saatte %1,2'den fazla dusus = kotu */
function btcHal(K){ const n = K.length, f = K[n - 1].c, c15 = f/K[n - 4].c - 1, c60 = f/K[n - 13].c - 1; return { f, c15, c60, iyi:c15 > -0.0035 && c60 > -0.012 }; }

/* ROKET: 72 saatlik tepesinden en az %25 inmis, 2 saatlik tavanini hacimle yeni kirmis. K: kapanmis 15 dk mumlar */
function roketBak(K){ const n = K.length; if(n < 300) return null; let yakin = null;
  for(const d of [0, 1]){ const i = n - 1 - d, f = K[i].c, P = K.slice(i - 96, i), g24 = top(P, k => k.v), hx = g24 ? K[i].v/(g24/96) : 0, t24 = enb(P, k => k.h), t2 = enb(K.slice(i - 8, i), k => k.h), t72 = enb(K.slice(Math.max(0, i - 288), i), k => k.h), kalk = f/enk(K.slice(i - 7, i + 1), k => k.l) - 1;
    if(g24 < 2e5 || f > t72*0.75) continue; const o = { i, f, hx, g24, t2, t24, t72, dus:f/t72 - 1, kalk, t:K[i].t + 9e5 };
    if(hx >= 2 && kalk <= 0.20 && f > t2 && f <= t24) return { ...o, tam:true }; if(!d && f <= t2 && f >= t2*0.965) yakin = { ...o, tam:false }; } return yakin; }
/* sicil: son 10 gunde 24 saat icinde %50'den fazla ucmus mu (ucmussa ikinci sefer genelde cakma) */
function sicil(K){ let s = 0; for(let q = 96; q < K.length - 5; q += 4){ let lo = 1e99; for(let j = q - 95; j <= q; j++){ lo = Math.min(lo, K[j].l); s = Math.max(s, K[j].h/lo - 1); } } return s; }
async function mum15(b, bn, n = 400){ if(bn){ const K = await H.J(`${H.B}/klines?symbol=${b}USDT&interval=15m&limit=${n}`); return Array.isArray(K) ? K.map(k => ({ t:+k[0], h:+k[2], l:+k[3], c:+k[4], v:+k[7], a:+k[10] })).filter(k => k.t + 9e5 <= Date.now()) : null; }
  const K = await H.J(`${H.G}/candlesticks?currency_pair=${b}_USDT&interval=15m&limit=${n}`); return Array.isArray(K) ? K.map(k => ({ t:+k[0]*1e3, h:+k[3], l:+k[4], c:+k[2], v:+k[1], a:null })).filter(k => k.t + 9e5 <= Date.now()) : null; }
function roketEmir(f, kur, bilet){ const g = H.yuv(f*kur), adet = bilet/g/(1 + KOM); return { g, adet, stop:H.yuv(f*0.90*kur), basabas:H.yuv(f*1.20*kur), iz:H.yuv(f*1.30*kur), zarar:adet*(f*0.90*kur*0.996*(1 - KOM)) - bilet }; }

/* acik pozisyon: 15 dk kapanis kurali. p: {g, hedef, stop} TL · K: 5 dk mum (dolar) */
function pozHal(p, K, f, a15, kur){ const son = [...K].reverse().find(k => (k.t + 3e5)%9e5 === 0 && k.t + 3e5 <= Date.now()), kap = son ? son.c*kur : f, sinir = p.g - (p.g - p.stop)*0.25, yol = (f - p.g)/(p.hedef - p.g);
  if(f <= p.stop) return { k:"stop", ad:"Stop", m:"Stop fiyatı görüldü. Midas'ta emir çalıştı mı bak.", kap, sinir }; if(f >= p.hedef) return { k:"hedef", ad:"Hedef", m:"Hedef görüldü. Midas'ta emir doldu mu bak.", kap, sinir };
  if(kap < sinir && a15 != null && a15 < 0.45) return { k:"dikkat", ad:"Dikkat", m:"15 dakikalık mum sınırın altında kapandı, satıcı da önde. Erken çıkışı düşün.", kap, sinir };
  if(yol >= 0.55) return { k:"koru", ad:"Koru", m:"Hedefin yarısını geçti. Stopu maliyete çek, hedef aynı kalsın.", kap, sinir }; return { k:"tut", ad:"Tut", m:kap < sinir ? "Kapanış sınırın altında ama alıcı duruyor. Sıradaki kapanışa bak." : "Plan bozulmadı, çizgilere dokunma.", kap, sinir }; }
/* karne: sinyalden sonra once hangisi gelmis (ayni mumda ikisi birden = stop) */
function sonuc(e, K, f){ const net = c => c*(1 - KOM)/(e.g*(1 + KOM)) - 1; for(const k of K){ if(k.t < e.t) continue; if(k.l <= e.s) return { son:"stop", r:net(e.s*0.996) }; if(k.h >= e.h) return { son:"hedef", r:net(e.h*0.9985) }; } return Date.now() - e.t > 864e5 ? { son:"süre", r:net(f) } : null; }
const R = { pozHal, sonuc, HIK, sert, pay, akis, defter, duvar, plan, sartlar, btcHal, roketBak, sicil, mum15, roketEmir };
if(NODE) module.exports = R; else window.RADAR = R; })();
