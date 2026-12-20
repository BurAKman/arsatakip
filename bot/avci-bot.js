// ARSA TAKIP · Avcilar (19 Ara 2026): S+ firsat avcisi + Dip uyanis avcisi. ~15 dakikada bir GitHub'da calisir.
// Sadece herkese acik Binance verisi okur; hic islem yapmaz. Sonuclari piyasa_analiz (kaynak=avci) tablosuna yazar,
// yeni yakalananlari sahibinin telefonuna Bay Pipo bildirimi olarak gonderir (ayni coin+tur 6 saatte bir).
//   S+   : Midas'ta TL paritesi olan, gunluk hacmi >= 8M$ coinlerde 5 kriterli A sinifi puan (ucuz / akis / defter / yol / dip).
//          5/5 olanlar ya da 4/5 + cok guclu akis (15dk alici >= %70, 60dk >= %60).
//   DIP  : Midas'taki butun TL coinleri (24s hacim >= 1M$). Son 1 saatte hacim >= 2x, fiyat >= +%1, alici >= %55, 24s dibinden <= %12.
// Mevcut piyasa botuna (piyasa-bot.js) dokunmaz; bildirim modulunu (bildirim.js) ortak kullanir.
"use strict";
const WP = require("./bildirim.js");
const SB = process.env.SB_URL, KEY = process.env.SB_SERVICE_KEY, UID = process.env.BOT_USER_ID;
const B = "https://data-api.binance.vision/api/v3";
const bekle = ms => new Promise(r => setTimeout(r, ms));
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); if(r.status === 429 || r.status === 418) await bekle(3000*(i + 1)); }catch(e){} await bekle(400); } return null; };
const sbH = (ek = {}) => ({ apikey:KEY, ...(/^sb_secret_/.test(KEY) ? {} : { Authorization:"Bearer " + KEY }), "Content-Type":"application/json", ...ek });
async function sb(yol, yontem = "GET", govde, ek){ const r = await fetch(`${SB}/rest/v1/${yol}`, { method:yontem, headers:sbH(ek), body: govde ? JSON.stringify(govde) : undefined });
  if(!r.ok) throw new Error(`Supabase ${yontem} ${yol.split("?")[0]}: ${r.status} ${(await r.text()).slice(0, 300)}`); const t = await r.text(); return t ? JSON.parse(t) : null; }
const p1 = x => (x >= 0 ? "+" : "−") + "%" + Math.abs(x).toFixed(1).replace(".", ",");
const HARIC = /^(USDC|FDUSD|TUSD|USDP|EUR|USDT|BUSD|DAI|PAXG|WBTC|USD1|BFUSD|XUSD|AEUR|EURI|UST|USTC|MOVR|PROM|GNS|MITO|MMT|BTTC|MUBARAK|ERA|U)$/;
const BUYUK = /^(BTC|ETH|BNB|XRP|SOL|TRX|DOGE|ADA)$/;   // S+ taramasinda (tools/asinif.cjs ile ayni) dev coinler haric
const rsi = c => { let g = 0, l = 0; for(let i = c.length - 14; i < c.length; i++){ const d = c[i] - c[i - 1]; d > 0 ? g += d : l -= d; } return l ? 100 - 100/(1 + g/l) : 100; };

let ALLB = new Set();
async function evren(){ const T = (await J(`${B}/ticker/24hr`)) || []; ALLB = new Set(T.filter(x => /USDT$/.test(x.symbol)).map(x => x.symbol.slice(0, -4))); const TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  return T.filter(x => /USDT$/.test(x.symbol) && TRY.has(x.symbol.slice(0, -4)) && !HARIC.test(x.symbol.slice(0, -4))); }

// --- S+ (tools/asinif.cjs ile ayni olcutler) ---
async function splusTara(U){ const L = U.filter(t => +t.quoteVolume >= 3e6 && !BUYUK.test(t.symbol.slice(0, -4))), R = [];   // 3M$ ustu taranir; 3-8M$ arasina daha sert teyit
  for(let i = 0; i < L.length; i += 8) await Promise.all(L.slice(i, i + 8).map(async t => { const c = t.symbol.slice(0, -4), P = +t.lastPrice;
    const [D, M, O] = await Promise.all([J(`${B}/klines?symbol=${t.symbol}&interval=1d&limit=40`), J(`${B}/klines?symbol=${t.symbol}&interval=1m&limit=60`), J(`${B}/depth?symbol=${t.symbol}&limit=1000`)]);
    if(!D || D.length < 20 || !M || !O) return;
    const cl = D.map(k => +k[4]), r = rsi(cl), d7 = (P/+D[D.length - 8][4] - 1)*100, d30 = (P/Math.max(...D.slice(-30).map(k => +k[2])) - 1)*100;
    const al = m => { const s = M.slice(-m), q = s.reduce((a, k) => a + +k[7], 0); return q ? s.reduce((a, k) => a + +k[10], 0)/q*100 : 0; }, a15 = al(15), a60 = al(60);
    const bid3 = O.bids.filter(([x]) => +x >= P*0.97).reduce((a, [x, y]) => a + x*y, 0), ask3 = O.asks.filter(([x]) => +x <= P*1.03).reduce((a, [x, y]) => a + x*y, 0);
    const yol = O.asks.filter(([x]) => +x > P*1.02 && +x <= P*1.15).reduce((a, [x, y]) => a + x*y, 0), derin = Math.max(...O.asks.map(([x]) => +x)), dip = (P/+t.lowPrice - 1)*100;
    const ucuz = d7 <= -15 || r <= 35, akis = a15 >= 58 && a60 >= 52, df = ask3 ? bid3/ask3 : 0, acik = yol < bid3*0.8 && derin >= P*1.15;
    const puan = (ucuz ? 1 : 0) + (akis ? 1 : 0) + (df >= 1.3 ? 1 : 0) + (acik ? 1 : 0) + (dip <= 8 ? 1 : 0);
    const x = { b:c, P, puan, rsi:Math.round(r), d7:+d7.toFixed(1), d30:+d30.toFixed(1), a15:Math.round(a15), a60:Math.round(a60), df:+df.toFixed(2), acik, ucuz, dip:+dip.toFixed(1), hac:Math.round(+t.quoteVolume) };
    x.vt = await vtarif(t.symbol, P, r, d30, O, +t.quoteVolume).catch(() => null);
    R.push(x);
  }));
  R.sort((a, b) => b.puan - a.puan || b.a15 - a.a15);
  return { hepsi:R, sec:R.filter(x => x.hac >= 8e6 ? (x.puan >= 5 || (x.puan === 4 && x.a15 >= 70 && x.a60 >= 60)) : (x.puan >= 5 && x.a15 >= 65)), vt:R.filter(x => x.vt).map(x => ({ ...x, ...x.vt })).sort((a, b) => b.oran - a.oran) }; }

// --- 💎 VIRTUAL tarifi (20 Ara 2026): tek duvar + arkasi bos + alti saglam + buyukler topluyor + sismemis + dipler yukseliyor.
//     Ender cikar; hedef en az %15, kar/risk en az 3. Giris ~su anki fiyat, stop alttaki en kalin alici duvarinin altinda.
const RED = {}; const red = (k, sym) => { (RED[k] = RED[k] || []).push(sym.replace(/USDT$/, "")); return null; };
async function vtarif(sym, P, r, d30, O, hac){
  if(r > 58 || d30 > -10) return red("sisik", sym);                                   // 5) sismemis, 30g tepe uzak
  const a = O.asks.map(([x, y]) => [+x, +x * +y]), b = O.bids.map(([x, y]) => [+x, +x * +y]);
  const derin = Math.max(...a.map(z => z[0])); if(derin < P*1.17) return red("defter-kisa", sym);
  const top = (lo, hi) => a.filter(([x]) => x > P*lo && x <= P*hi).reduce((s, z) => s + z[1], 0);
  const duvar = top(1.0, 1.04); if(duvar < 20e3) return red("duvar-yok", sym);            // 3) hemen ustte tek duvar
  let hedefK = null; for(let k = 1.04; k < 1.40; k += 0.02){ const q = top(k, k + 0.02); if(q >= duvar*0.25){ hedefK = k; break; } }
  if(hedefK === null) hedefK = Math.min(1.40, derin/P);
  const tepe30 = P/(1 + d30/100);                                         // hedef 30 gunluk tepeyi gecemez (gercekci tavan)
  if(hedefK > tepe30*0.98/P) hedefK = tepe30*0.98/P;
  const bosluk = top(1.04, hedefK), hedef = P*hedefK*0.995;              // hedef: bir sonraki kumenin ya da 30g tepenin hemen onu
  if(hedefK < 1.15 || bosluk > duvar*0.6) return red("yol-kapali", sym);                    //    arkasi en az %15 bos
  const dest = b.filter(([x]) => x >= P*0.955 && x <= P*0.995).sort((m, n) => n[1] - m[1])[0];
  const alt3 = b.filter(([x]) => x >= P*0.97).reduce((s, z) => s + z[1], 0);
  if(!dest || alt3 < duvar*0.5) return red("alt-zayif", sym);                              // 4) alti saglam
  const stop = dest[0]*0.99, risk = (P - stop)/P*100, kar = (hedef/P - 1)*100, oran = kar/risk;
  if(risk > 4.5 || kar < 15 || oran < 3) return red("oran", sym);
  const K = await J(`${B}/klines?symbol=${sym}&interval=15m&limit=12`); if(!K || K.length < 12) return null;
  const dl = [0, 4, 8].map(i => Math.min(...K.slice(i, i + 4).map(k => +k[3])));
  if(!(dl[1] >= dl[0]*0.998 && dl[2] >= dl[1]*0.998)) return red("dip-dusuyor", sym);     // 6) dipler yukseliyor
  let s = Date.now() - 2*3600e3, al = 0, sat = 0;                         // 2) buyukler (>= 500$ islem) son 2 saat
  for(let i = 0; i < 6; i++){ const T = await J(`${B}/aggTrades?symbol=${sym}&startTime=${s}&limit=1000`); if(!T || !T.length) break;
    for(const t of T){ const q = +t.p * +t.q; if(q >= 500) t.m ? sat += q : al += q; } s = T[T.length - 1].T + 1; if(T.length < 1000) break; }
  const buyuk = al + sat ? al/(al + sat)*100 : 0; const kucuk = hac < 8e6;   // dusuk hacimde daha sert: buyukler %65+, en az 50k$ buyuk islem
  if(buyuk < (kucuk ? 65 : 60) || al + sat < (kucuk ? 50e3 : 30e3)) return red("buyukler-%" + Math.round(buyuk), sym);
  const f = v => +v.toPrecision(5);
  return { giris:f(P), stop:f(stop), hedef:f(hedef), kar:+kar.toFixed(1), risk:+risk.toFixed(1), oran:+oran.toFixed(1), buyuk:Math.round(buyuk), duvar:Math.round(duvar), bosluk:Math.round(bosluk) }; }

// --- Dip uyanis (tools/simdi.cjs ile ayni olcum, ustune alici + dibe yakinlik filtresi) ---
async function dipTara(U){ const L = U.filter(t => +t.quoteVolume >= 1e6).map(t => t.symbol.slice(0, -4)), R = [];
  for(let i = 0; i < L.length; i += 15) await Promise.all(L.slice(i, i + 15).map(async c => { const K = (await J(`${B}/klines?symbol=${c}USDT&interval=15m&limit=96`)) || []; if(K.length < 40) return;
    const n = K.length, son = K.slice(n - 4), once = K.slice(n - 24, n - 4), v1 = son.reduce((s, k) => s + +k[7], 0), vo = once.reduce((s, k) => s + +k[7], 0)/20*4; if(!vo || !v1) return;
    const cl = +K[n - 1][4], c1 = (cl/+son[0][1] - 1)*100, c4 = (cl/+K[n - 16][1] - 1)*100, dp = (cl/Math.min(...K.map(k => +k[3])) - 1)*100, tb = son.reduce((s, k) => s + +k[10], 0)/v1*100;
    R.push({ b:c, P:cl, x:+(v1/vo).toFixed(1), c1:+c1.toFixed(1), c4:+c4.toFixed(1), dip:+dp.toFixed(1), al:Math.round(tb), h1:Math.round(v1) }); }));
  const sec = R.filter(r => r.x >= 2 && r.c1 >= 1 && r.al >= 55 && r.dip <= 12).sort((a, b) => b.x - a.x).slice(0, 8);
  return { n:R.length, sec }; }

const tl = (v, k) => k ? (v*k).toLocaleString("tr-TR", { maximumSignificantDigits:4 }) : String(v);
// 🌐 Binance spot'ta olmayan ama Midas'ta olabilecek coinler: Gate'te 3M$+ hacim ve 24s +%20 hareket
async function gateTara(){ const T = (await J("https://api.gateio.ws/api/v4/spot/tickers")) || [];
  return T.filter(t => /_USDT$/.test(t.currency_pair)).map(t => ({ b:t.currency_pair.slice(0, -5), f:+t.last, c:+t.change_percentage, v:+t.quote_volume, y:+t.high_24h, d:+t.low_24h }))
    .filter(x => x.v >= 3e6 && x.c >= 20 && !ALLB.has(x.b) && !/(3L|3S|5L|5S|USD|EUR|TRY)$/.test(x.b) && !/^(USD|DAI|FDUSD|TUSD)/.test(x.b))
    .sort((a, c) => c.c - a.c).slice(0, 6).map(x => ({ ...x, c:+x.c.toFixed(1), tepe:+((x.f/x.y - 1)*100).toFixed(1), hac:+(x.v/1e6).toFixed(1) })); }

const neden = (tur, x) => tur === "gate"
  ? `${tl(x.f, x.kur)} · 24s ${p1(x.c)} · tepeden ${p1(x.tepe)} · Gate hacim ${String(x.hac).replace(".", ",")}M$ · Binance'te yok, Midas'ta var mı bak`
  : tur === "vt"
  ? `giriş ~${tl(x.giris, x.kur)} · hedef ${tl(x.hedef, x.kur)} (${p1(x.kar)}) · stop ${tl(x.stop, x.kur)} (−%${String(x.risk).replace(".", ",")}) · kâr/risk ${String(x.oran).replace(".", ",")} · büyükler %${x.buyuk} alıcı`
  : tur === "splus"
  ? `${x.puan}/5 · alıcı 15dk %${x.a15} / 1s %${x.a60} · RSI ${x.rsi} · 7g ${p1(x.d7)} · defter ${String(x.df).replace(".", ",")}${x.acik ? " · yol açık" : ""} · dipten ${p1(x.dip)}`
  : `hacim ${String(x.x).replace(".", ",")}x · 1s ${p1(x.c1)} · alıcı %${x.al} · 24s dibinden ${p1(x.dip)}`;

async function bildir(yeni){ if(!yeni.length) return 0; let V;
  try{ const r = await sb("bildirim_anahtar?id=eq.1&select=*"); V = r?.[0] ? { pub:r[0].pub, jwk:r[0].jwk } : null; }catch(e){ console.log("bildirim anahtari okunamadi:", e.message.slice(0, 120)); return 0; }
  if(!V){ console.log("bildirim anahtari yok (piyasa botu ilk calismada uretir)"); return 0; }
  const A = ((await sb(`bildirim_abone?user_id=eq.${UID}&select=*`).catch(() => [])) || []); if(!A.length){ console.log("abone cihaz yok"); return 0; }
  let s = {}; try{ s = (await sb(`piyasa_ayar?user_id=eq.${UID}&select=veri`))?.[0]?.veri?.bildirim || {}; }catch(e){}
  if(s.acik === false || s.avci === false){ console.log("avci bildirimi kullanici ayarindan kapali"); return 0; }
  let n = 0; const sp = yeni.filter(x => x.tur === "splus"), dp = yeni.filter(x => x.tur === "dip"), vt = yeni.filter(x => x.tur === "vt"), gt = yeni.filter(x => x.tur === "gate");
  const paket = [];
  if(vt.length) paket.push({ baslik:`💎 VIRTUAL tarifi: ${vt.map(x => x.b).join(", ")}`, govde:vt.map(x => `${x.b} ${neden("vt", x)}`).join("\n") + "\nEnder kurulum · Piyasa > Avcılar", git:`piyasa:${vt[0].b}`, tag:"avci-vt" });
  if(gt.length) paket.push({ baslik:`🌐 Binance dışı hareket: ${gt.map(x => x.b).join(", ")}`, govde:gt.map(x => `${x.b} ${neden("gate", x)}`).join("\n") + "\nKovalama, geri çekilme bekle · Piyasa > Avcılar", git:"piyasa", tag:"avci-gate" });
  if(sp.length && sp[0].b === "TEST") paket.push({ baslik:"✅ Avcılar kuruldu", govde:"S+ fırsat ve dip uyanış avcıları 15 dakikada bir tarıyor. Yakaladıkları buraya gelecek · Piyasa > Avcılar", git:"piyasa", tag:"avci-test" });
  else if(sp.length) paket.push({ baslik:`⭐ S+ fırsat: ${sp.map(x => x.b).join(", ")}`, govde:sp.map(x => `${x.b} ${neden("splus", x)}`).join("\n") + "\nTahtaya bakmadan girme · Piyasa > Avcılar", git:`piyasa:${sp[0].b}`, tag:"avci-splus" });
  if(false && dp.length) paket.push({ baslik:`🌅 Dip uyanışı: ${dp.map(x => x.b).join(", ")}`, govde:dp.map(x => `${x.b} ${neden("dip", x)}`).join("\n") + "\nErken sinyal · Piyasa > Avcılar", git:`piyasa:${dp[0].b}`, tag:"avci-dip" });
  for(const o of paket) for(const a of A){ try{ const st = await WP.gonder(a, o, V); if(st === 404 || st === 410) await sb(`bildirim_abone?id=eq.${a.id}`, "DELETE").catch(() => {}); else if(st >= 200 && st < 300) n++; else console.log("bildirim cevap", st); }catch(e){ console.log("bildirim gonderilemedi:", e.message); } }
  return n; }

(async () => {
  if(!SB || !KEY || !UID){ console.log("SB_URL / SB_SERVICE_KEY / BOT_USER_ID eksik"); process.exit(1); }
  const t0 = Date.now(), U = await evren(); if(!U.length){ console.log("Binance evreni alinamadi"); return; }
  const kur = +((await J(`${B}/ticker/price?symbol=USDTTRY`))?.price || 0);
  const [S, D, G] = await Promise.all([splusTara(U), dipTara(U), gateTara().catch(e => { console.log("gate tarama hata:", e.message); return []; })]);
  console.log(`GATE disi hareket: ${G.map(x => x.b + " " + x.c + "%/" + x.hac + "M$").join(", ") || "-"}`);
  console.log("VT elenen: " + Object.entries(RED).map(([k, v]) => k + " " + v.join("/")).join(" · "));
  console.log(`VT taranan ${S.hepsi.length} · secilen ${S.vt.map(x => x.b + " " + x.kar + "%/" + x.oran).join(", ") || "-"}`);
  console.log(`S+ taranan ${S.hepsi.length} · secilen ${S.sec.map(x => x.b + " " + x.puan + "/5").join(", ") || "-"}`);
  console.log(`DIP taranan ${D.n} · secilen ${D.sec.map(x => x.b + " " + x.x + "x").join(", ") || "-"}`);
  // tekrar kontrolu: son 6 saatte bildirilen coin+tur bir daha gitmez
  let gor = {}; try{ const r = await sb(`piyasa_analiz?kaynak=eq.avci&user_id=eq.${UID}&order=created_at.desc&limit=1&select=veri`); gor = r?.[0]?.veri?.gor || {}; }catch(e){ console.log("onceki kayit okunamadi:", e.message.slice(0, 120)); }
  const now = Date.now(); Object.keys(gor).forEach(k => { if(now - gor[k] > 6*3600e3) delete gor[k]; });
  const sec = [...S.vt.map(x => ({ ...x, tur:"vt", kur })), ...S.sec.map(x => ({ ...x, tur:"splus" })), ...D.sec.map(x => ({ ...x, tur:"dip" })), ...G.map(x => ({ ...x, tur:"gate", kur }))].map(x => ({ ...x, neden:neden(x.tur, x) }));
  const yeni = sec.filter(x => !gor[x.tur + ":" + x.b]);
  if(process.env.AVCI_TEST === "1"){ const n0 = await bildir([{ tur:"splus", b:"TEST", puan:5, a15:0, a60:0, rsi:0, d7:0, df:0, acik:false, dip:0 }].map(x => ({ ...x, neden:"Avcılar kuruldu, bildirim yolu çalışıyor" }))); console.log("test bildirimi:", n0); }
  const n = await bildir(yeni); yeni.forEach(x => gor[x.tur + ":" + x.b] = now);
  const veri = { t:now, sure:Math.round((now - t0)/1000), splus:sec.filter(x => x.tur === "splus" || x.tur === "vt"), vt:sec.filter(x => x.tur === "vt"), dip:sec.filter(x => x.tur === "dip"), gate:sec.filter(x => x.tur === "gate"), yeni:yeni.map(x => x.tur + ":" + x.b),
    ilkS:S.hepsi.slice(0, 8).map(x => ({ b:x.b, puan:x.puan, a15:x.a15, a60:x.a60 })), gor, nS:S.hepsi.length, nD:D.n };
  await sb("piyasa_analiz", "POST", [{ user_id:UID, sembol:"AVCI", kaynak:"avci", veri }], { Prefer:"return=minimal" });
  await sb(`piyasa_analiz?kaynak=eq.avci&created_at=lt.${new Date(now - 3*86400e3).toISOString()}`, "DELETE").catch(() => {});
  console.log(`kaydedildi · yeni ${yeni.length} · bildirim ${n} · ${veri.sure} sn`);
})().catch(e => { console.log("avci hata:", e.message); process.exit(1); });
