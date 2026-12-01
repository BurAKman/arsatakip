const pzPara = v => String(+(+v).toPrecision(5)), pzdTlE = () => '', pzdKur = () => null, esc = x => x;
function v3Pivot(R, k){ const H = [], L = [], n = R.c.length; for(let i = k; i < n - k; i++){ let ust = true, alt = true; for(let j = i - k; j <= i + k; j++){ if(j === i) continue; if(R.h[j] > R.h[i]) ust = false; if(R.l[j] < R.l[i]) alt = false; }
    if(ust) H.push({ i, f:R.h[i] }); if(alt) L.push({ i, f:R.l[i] }); } return { H, L }; }

function v3Cizim(R){ const n = R.c.length; if(n < 40) return null; const k = n > 300 ? 6 : n > 120 ? 4 : 3, { H, L } = v3Pivot(R, k), f = R.c[n - 1], pc = (a, b) => (a/b - 1)*100, P = v => pzPara(v) + pzdTlE(v), Y = v => (v >= 0 ? "+" : "−") + "%" + Math.abs(v).toFixed(1).replace(".", ",");
  const TRa = []; for(let i = Math.max(1, n - 100); i < n; i++) TRa.push(Math.max(R.h[i] - R.l[i], Math.abs(R.h[i] - R.c[i - 1]), Math.abs(R.l[i] - R.c[i - 1]))); TRa.sort((a, b) => a - b); let atr = TRa[Math.floor(TRa.length/2)] || 0; if(!(atr > 0)) atr = f*.01;   // medyan gercek aralik: son pompa toleransi sisirmesin
  // --- piyasa yapisi
  const h1 = H[H.length - 1], h0 = H[H.length - 2], l1 = L[L.length - 1], l0 = L[L.length - 2]; let yapi = "yatay", yapiS = "";
  if(h0 && h1 && l0 && l1){ const hh = h1.f > h0.f, hl = l1.f > l0.f; yapi = hh && hl ? "yukari" : !hh && !hl ? "asagi" : "kararsiz";
    yapiS = yapi === "yukari" ? "yükselen tepe + yükselen dip → yükseliş yapısı" : yapi === "asagi" ? "alçalan tepe + alçalan dip → düşüş yapısı" : hh ? "tepeler yükseliyor ama dipler alçalıyor → genişleyen, kararsız yapı" : "tepeler alçalıyor, dipler yükseliyor → sıkışan yapı";
    if(yapi !== "yukari" && f > h1.f) yapiS += `. Son tepe ${P(h1.f)} yukarı kırıldı (CHoCH: karakter değişimi, düşüş yapısı bozuldu)`;
    else if(yapi === "yukari" && f > h1.f) yapiS += `. Son tepe ${P(h1.f)} aşıldı (BOS: yükseliş devam)`;
    else if(yapi !== "asagi" && f < l1.f) yapiS += `. Son dip ${P(l1.f)} aşağı kırıldı (${yapi === "yukari" ? "CHoCH: yükseliş yapısı bozuldu" : "BOS: düşüş devam"})`; }
  // --- destek/direnc bolgeleri: pivotlari ATR toleransiyla kumele
  const Pv = [...H.map(x => ({ ...x, t:"H" })), ...L.map(x => ({ ...x, t:"L" }))].sort((a, b) => a.f - b.f), K = [];
  for(const p of Pv){ const s0 = K[K.length - 1]; if(s0 && p.f - s0.hi <= .6*atr){ s0.hi = p.f; s0.P.push(p); } else K.push({ lo:p.f, hi:p.f, P:[p] }); }
  const Z = K.map(z => { const m = (z.lo + z.hi)/2, gen = Math.max(z.hi - z.lo, .3*atr); return { lo:m - gen/2, hi:m + gen/2, m, temas:z.P.length, son:Math.max(...z.P.map(p => p.i)), ust:z.P.some(p => p.t === "H"), alt:z.P.some(p => p.t === "L") }; }).filter(z => z.temas >= 2);
  const sup = Z.filter(z => z.hi < f).sort((a, b) => b.m - a.m).slice(0, 2), res = Z.filter(z => z.lo > f).sort((a, b) => a.m - b.m).slice(0, 2), ic = Z.find(z => z.lo <= f && z.hi >= f) || null;
  // --- trend cizgileri: en az 3 temas, iki pivot arasinda ve sonrasinda kapanis ihlali yok (son 3 mum haric = yeni kirilim)
  const cizgi = (S, yon) => { let en = null; const son = S.slice(-10);
    for(let a = 0; a < son.length; a++) for(let b = a + 1; b < son.length; b++){ const A = son[a], B = son[b]; if(B.i - A.i < 2*k) continue; const eg = (B.f - A.f)/(B.i - A.i), d = i => A.f + eg*(i - A.i);
        let ihlal = 0, yeni = 0; for(let i = A.i + 1; i < n; i++){ const x = yon > 0 ? R.c[i] < d(i) - .15*atr : R.c[i] > d(i) + .15*atr; if(x){ if(i >= n - 3 && i > B.i) yeni++; else ihlal++; } } if(ihlal) continue;
        let temas = 0, sonT = -99; for(let i = A.i; i < n; i++){ const u = yon > 0 ? R.l[i] : R.h[i]; if(Math.abs(u - d(i)) <= .25*atr && i - sonT > k){ temas++; sonT = i; } }
        const puan = temas*1000 + B.i; if(temas >= 3 && (!en || puan > en.puan)) en = { a:A, b:B, egim:eg, deger:d, temas, kirik:yeni > 0, puan }; }
    return en; };
  const des = cizgi(L, 1), dir = cizgi(H, -1);
  // --- hacim profili (gorunen aralik)
  let VP = null; const vt = R.v.reduce((t, v) => t + (v || 0), 0); if(vt > 0){ const mn = Math.min(...R.l), mx = Math.max(...R.h), B = 40, d = (mx - mn)/B || 1, V = new Array(B).fill(0);
    for(let i = 0; i < n; i++){ const a = Math.max(0, Math.floor((R.l[i] - mn)/d)), b = Math.min(B - 1, Math.floor((R.h[i] - mn)/d)), pay = (R.v[i] || 0)/(b - a + 1); for(let q = a; q <= b; q++) V[q] += pay; }
    let poc = V.indexOf(Math.max(...V)), lo = poc, hi = poc, top = V[poc]; while(top < vt*.7 && (lo > 0 || hi < B - 1)){ const al = lo > 0 ? V[lo - 1] : -1, us = hi < B - 1 ? V[hi + 1] : -1; if(us >= al){ hi++; top += us; } else { lo--; top += al; } }
    VP = { poc:mn + (poc + .5)*d, val:mn + lo*d, vah:mn + (hi + 1)*d }; }
  // --- Fibonacci: son itki (son ~160 mum)
  const bas = Math.max(0, n - Math.min(n, 160)); let iH = bas, iL = bas; for(let i = bas; i < n; i++){ if(R.h[i] > R.h[iH]) iH = i; if(R.l[i] < R.l[iL]) iL = i; }
  const yukari = iL < iH, ust = R.h[iH], alt = R.l[iL], fark = ust - alt;
  const FIB = [[.382, "Fib 0,382"], [.5, "Fib 0,5"], [.618, "Altın cep 0,618"], [.65, "Altın cep 0,65"], [.786, "Fib 0,786 (son savunma)"]].map(([o, ad]) => ({ o, ad, f:yukari ? ust - fark*o : alt + fark*o }));
  const uzanti = yukari && f >= ust - fark*.236 ? [[1.272, "Fib uzantı 1,272"], [1.618, "Fib uzantı 1,618"]].map(([o, ad]) => ({ o, ad, f:alt + fark*o })) : [];
  FIB.push(...uzanti);
  // --- dipten (yukselis) / tepeden (dusus) baslatilmis VWAP
  let AV = null; const anc = yukari ? iL : iH; if(vt > 0 && anc < n - 2){ let pv = 0, vv = 0; const S = []; for(let i = anc; i < n; i++){ const tp = (R.h[i] + R.l[i] + R.c[i])/3; pv += tp*(R.v[i] || 0); vv += R.v[i] || 0; if(vv > 0) S.push({ i, v:pv/vv }); } AV = { anc, S, son:S.length ? S[S.length - 1].v : null }; }
  // --- cumleler
  const S = [], uz = v => Y(pc(v, f)), BZ = (lo, hi) => { const k2 = pzdKur(); return `${pzPara(lo)}–${pzPara(hi)}${k2 ? ` (${pzPara(lo*k2, "TRY")}–${pzPara(hi*k2, "TRY")})` : ""}`; };
  S.push(`📊 Piyasa yapısı: ${yapiS || "yeterli dönüş noktası yok"}.`);
  if(ic) S.push(`🟨 Fiyat şu an ${BZ(ic.lo, ic.hi)} bölgesinin içinde (${ic.temas} temas): burası karar bölgesi, yön buradan çıkacak.`);
  if(sup[0]) S.push(`🟩 En yakın destek bölgesi ${BZ(sup[0].lo, sup[0].hi)} · ${sup[0].temas} kez dönüş · fiyatın ${uz(sup[0].hi)} altında${sup[1] ? `. Bir altı: ${P(sup[1].m)} (${sup[1].temas} temas)` : ""}.`); else S.push("🟩 Görünen aralıkta altta çok temaslı destek yok: düşüşte ilk tutunma noktası belirsiz.");
  if(res[0]) S.push(`🟥 En yakın direnç bölgesi ${BZ(res[0].lo, res[0].hi)} · ${res[0].temas} kez dönüş · fiyatın ${uz(res[0].lo)} üstünde${res[1] ? `. Bir üstü: ${P(res[1].m)} (${res[1].temas} temas)` : ""}.`); else S.push(`🟥 Üstte geçmiş direnç yok (fiyat keşif bölgesinde)${uzanti.length ? `: analistler burada Fibonacci uzantılarını hedef alır, ${P(uzanti[0].f)} ve ${P(uzanti[1].f)}` : ""}.`);
  if(des) S.push(des.kirik ? `⚠️ ${des.temas} temaslı yükselen destek çizgisi son mumlarda aşağı kırıldı (${P(des.deger(n - 1))}).` : `📈 ${des.temas} temaslı destek çizgisi korunuyor, şu an ${P(des.deger(n - 1))}.`);
  if(dir) S.push(dir.kirik ? `🚀 ${dir.temas} temaslı direnç çizgisi son mumlarda yukarı kırıldı (${P(dir.deger(n - 1))}).` : `🧱 ${dir.temas} temaslı direnç çizgisi şu an ${P(dir.deger(n - 1))}.`);
  if(!des && !dir) S.push("📏 En az 3 temaslı geçerli trend çizgisi yok (2 noktayla çizilen çizgi analistlerce teyitsiz sayılır, çizilmedi).");
  if(VP) S.push(`📊 Hacim profili: en çok işlem ${P(VP.poc)} (POC), değer alanı ${BZ(VP.val, VP.vah)}. Fiyat ${f > VP.vah ? "değer alanının ÜSTÜNDE: alıcılar fiyatı kabul ettirmiş" : f < VP.val ? "değer alanının ALTINDA: satıcı baskın" : "değer alanının içinde: denge"}.`);
  if(AV?.son) S.push(`〰️ ${yukari ? "Dipten" : "Tepeden"} başlatılmış VWAP ${P(AV.son)}: fiyat ${f >= AV.son ? "üstünde" : "altında"}, yani ${yukari ? "dipten beri alanların ortalaması" : "tepeden beri alanların ortalaması"} ${f >= AV.son ? "kârda (alıcı kontrolü)" : "zararda (satış baskısı)"}.`);
  if(yukari) S.push(`📐 Geri çekilmede analistlerin baktığı yer altın cep: ${BZ(FIB[3].f, FIB[2].f)}. ${P(FIB[4].f)} (0,786) altı yükselişin bozulması sayılır.`); else S.push(`📐 Düşüşte tepki yükselişlerinin takıldığı yer genelde 0,5–0,618: ${BZ(FIB[1].f, FIB[2].f)}.`);
  const yHedef = res[0]?.m ?? uzanti[0]?.f, aHedef = sup[0]?.m, yKir = res[0]?.hi ?? (dir && !dir.kirik ? dir.deger(n - 1) : null), aKir = sup[0]?.lo ?? (des && !des.kirik ? des.deger(n - 1) : null);
  if(yKir || aKir) S.push(`🧭 Senaryolar: ${yKir ? `🐂 ${P(yKir)} üstünde kapanış → ${res[1] ? `sonraki durak ${P(res[1].m)}` : yHedef ? `hedef ${P(yHedef)}` : "üst bölge açık"}` : ""}${yKir && aKir ? " · " : ""}${aKir ? `🐻 ${P(aKir)} altında kapanış → ${sup[1] ? `sonraki destek ${P(sup[1].m)}` : "altta tutunma zayıf"}` : ""}. Hangisi olursa olsun, kapanış teyidini bekle; fitil tek başına kırılım sayılmaz.`);
  S.push("ℹ️ Bölgeler, fiyatın geçmişte döndüğü ve tekrar tepki verme ihtimalinin yüksek olduğu yerler; yön tahmini değil. İyi analistler de bölgeden yanılır; o yüzden her senaryonun bir kırılım/geçersizlik seviyesi var.");
  return { des, dir, FIB, F:[], S, yukari, iH, iL, f, Z:{ sup, res, ic }, VP, AV, yapi, atr }; }
module.exports = { v3Cizim };
