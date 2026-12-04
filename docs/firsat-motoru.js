/* FIRSAT MOTORU v1 (4 Ara 2026) — "Fırsat puanı" ve GİR / GÖZLE / UZAK DUR kararı.
   Saf fonksiyon: ağ isteği yapmaz, DOM'a dokunmaz, import yok. Tarayıcıda <script> ile ya da Node'da require ile çalışır.
   Dayanak: docs/firsat-raporu.md (346 coin, 730 gün, 15 dk mumlar; eğitim/test ayrımı). Yeniden üretim: tools/firsat.cjs + tools/firsat-analiz.cjs.

   KULLANIM
     const s = firsatPuani(o);   // o: aşağıdaki alanlar. Bilinmeyen alan null/undefined bırakılır → "nötr" sayılır, uydurma yapılmaz.

   GİRDİ ALANLARI (hepsi isteğe bağlı; ORAN = 0,05 → %5 · YÜZDE = 5 → %5)
     b         : coin adı ("AMP")                                             — yalnızca metin için
     f         : son fiyat (USDT)                                             — v658Veri.f ya da v659Veri.f
     a         : v658Veri(s) çıktısı {k, a1, a15, d1, dA, dS}
                   k   : son 1 saatin hacmi / önceki 24 saatin saatlik ortalaması (kat)
                   a1  : son 1 saatte alıcı payı (ORAN 0..1) · a15: son 15 dk alıcı payı (ORAN)
                   d1  : son 1 saatlik fiyat değişimi (ORAN)
                   dA/dS: fiyatın ±%2 çevresinde bekleyen alış / satış emirleri ($)
     d         : v659Veri(s) çıktısı {h24, l24, h7, l7, h30, l30, h90, l90, A, S}   (fiyatlar USDT)
     ch        : 24 saatlik değişim (YÜZDE; RD.tum[].ch)
     qv        : 24 saatlik işlem hacmi ($; RD.tum[].qv)
     m4        : son 4 saatlik değişim (ORAN; uygulamada p.m4)                — yoksa null
     volx15    : son kapanmış 15 dk mumun hacmi / önceki 20 mumun ortalaması (kat) — yoksa k kullanılır
     btc1h, btc4h, btc24 : BTC değişimi (YÜZDE)
     btc7g     : BTC 7 günlük değişim (YÜZDE)                                 — rejim için ÖNEMLİ (günlük mumlardan)
     btcOrt20  : BTC fiyatı / son 20 günün ortalaması − 1 (YÜZDE)             — rejim için ÖNEMLİ
     yukari24  : TL paritesi olan coinlerin yüzde kaçı 24 saatte artıda (YÜZDE 0..100; RD.tum'dan: ch>0 olanların payı)
     hourTR    : Türkiye saati 0..23
     makroDk   : en yakın önemli veri/karar (NFP, TÜFE, Fed) kaç dakika sonra — yoksa null
     inGeckoRank : CoinGecko trend sırası (1..15) ya da null
     koreListing : son 48 saatte Upbit/Bithumb listeleme haberi var mı (true/false)
     vurgunCift  : bot "vurgun" listesinde çifte sinyal mi (true/false)
     kardesKosu  : aynı sektörden en az 2 coin son 4 saatte +%5 üstü mü (true/false)
     isMeme, isSaglam : proje türü (V710_L'de ise isSaglam)
     yeniGun   : listelenmesinin üzerinden geçen gün (v659Veri.gun; 90 ve üstü "eski")
     midas     : Midas'ta var mı (true/false; rdMidasD(b).d === "var")
     plan      : v690Hesap çıktısı {risk, odul, oran, engel}  (risk/odul ORAN; oran = odul/risk; engel: {p, ad} ya da null)
     kasa, riskTL : isteğe bağlı; boyut önerisi için (varsayılan risk 100 TL)

   ÇIKTI
     { sinif:"GIR"|"GOZLE"|"UZAK", puan:0..100,
       basliklar:{ teknik:{puan,tavan,ok,neden[]}, hikaye:{...}, hava:{...}, kalite:{...} },
       uzakNeden:[...], bekle:[...],                      // UZAK DUR gerekçeleri · GÖZLE için "neyi bekliyoruz"
       beklenenIsabet, beklenenOrt,                       // geçmiş mum verisine göre (YÜZDE; masraf sonrası; defter/hikâye etkisi HARİÇ)
       rejim:"iyi"|"karisik"|"kotu"|"bilinmiyor", hedef:{h1,h2,sure}, riskCarpani, boyutTL, kanit:{...} }

   KANIT DÜZEYİ (rapordaki ölçüme göre)
     [Ö] ölçüldü, eğitim ve test döneminde aynı yönde · [Z] zayıf/tek dönemde · [V] varsayım (geçmişte ölçülemedi: defter, Gecko, Kore, Midas fitili) */
function firsatPuani(o){
  o = o || {}; var a = o.a || {}, d = o.d || {}, plan = o.plan || null;
  var sayi = function(v){ return typeof v === "number" && isFinite(v); };
  var yz = function(v, n){ return (v >= 0 ? "+" : "−") + "%" + Math.abs(v).toFixed(n == null ? 1 : n).replace(".", ","); };
  var f = sayi(o.f) ? o.f : (sayi(a.f) ? a.f : (sayi(d.f) ? d.f : null));
  var T = { puan:0, tavan:40, neden:[] }, H = { puan:0, tavan:15, neden:[] }, V = { puan:0, tavan:30, neden:[] }, K = { puan:0, tavan:15, neden:[] };
  var uzak = [], bekle = [], ekle = function(B, p, iyi, m){ B.puan += p; B.neden.push((iyi === true ? "✓ " : iyi === false ? "✗ " : "• ") + m); };

  /* ---------- 1) PİYASA HAVASI (30) ---------- */
  var r7 = sayi(o.btc7g) ? o.btc7g > 0 : null, rO = sayi(o.btcOrt20) ? o.btcOrt20 > 0 : null;
  var rejim = r7 == null || rO == null ? "bilinmiyor" : r7 && rO ? "iyi" : !r7 && !rO ? "kotu" : "karisik";
  if(r7 == null) ekle(V, 5, null, "BTC'nin 7 günlük yönü bilinmiyor (nötr sayıldı)");
  else if(r7) ekle(V, 10, true, "BTC son 7 günde artıda (" + yz(o.btc7g) + ") [Ö]");
  else ekle(V, 0, false, "BTC son 7 günde ekside (" + yz(o.btc7g) + "): bu dönemlerde girişler belirgin daha kötü sonuçlandı [Ö]");
  if(rO == null) ekle(V, 5, null, "BTC'nin 20 günlük ortalamaya göre yeri bilinmiyor (nötr sayıldı)");
  else if(rO) ekle(V, 10, true, "BTC 20 günlük ortalamasının üstünde [Ö]");
  else ekle(V, 0, false, "BTC 20 günlük ortalamasının altında [Ö]");
  if(sayi(o.yukari24)){ if(o.yukari24 >= 65) ekle(V, 5, true, "Coinlerin %" + Math.round(o.yukari24) + "'i bugün artıda: rüzgar arkadan [Z]"); else if(o.yukari24 >= 35) ekle(V, 2, null, "Piyasa karışık: coinlerin %" + Math.round(o.yukari24) + "'i artıda"); else ekle(V, 0, false, "Coinlerin çoğu ekside (yalnızca %" + Math.round(o.yukari24) + "'i artıda) [Z]"); }
  else ekle(V, 2, null, "Piyasa genişliği bilinmiyor");
  var sakin = true;
  if(sayi(o.btc1h) && o.btc1h <= -1.5){ sakin = false; ekle(V, 0, false, "BTC son 1 saatte sert düşüyor (" + yz(o.btc1h) + ") [V]"); bekle.push("BTC'nin 1 saatlik düşüşü durulsun (−%1,5'ten iyi)"); }
  if(sayi(o.makroDk) && o.makroDk >= -15 && o.makroDk <= 60){ sakin = false; ekle(V, 0, false, "Önemli veri/karar " + (o.makroDk > 0 ? Math.round(o.makroDk) + " dk sonra" : "az önce açıklandı") + ": ilk 15 dk bekle [V]"); bekle.push("Veri açıklansın, ilk 15 dakikalık mum kapansın"); }
  if(sakin) ekle(V, 5, true, "Yakında sarsacak bir şey görünmüyor (BTC sakin, veri yok)");
  if(sayi(o.hourTR) && (o.hourTR >= 3 && o.hourTR < 9)) V.neden.push("• Gece/sabah saati (03–09): geçmişte bu saatlerde seçilmiş girişler biraz daha zayıftı [Z] · puanı değiştirmez");

  /* ---------- 2) TEKNİK (40) ---------- */
  var k = sayi(a.k) ? a.k : null, vx = sayi(o.volx15) ? o.volx15 : null;
  var d1 = sayi(a.d1) ? a.d1*100 : null, m4 = sayi(o.m4) ? o.m4*100 : null, ch = sayi(o.ch) ? o.ch : null;
  var dipten = f && sayi(d.l24) && d.l24 > 0 ? (f/d.l24 - 1)*100 : null;
  // kovalama bayrakları [Ö]: her biri eğitim ve test döneminde ortalamayı kötüleştirdi
  var kov = [];
  if(d1 != null && d1 >= 6) kov.push("son 1 saatte " + yz(d1, 0) + " yükselmiş");
  if(m4 != null && m4 >= 10) kov.push("son 4 saatte " + yz(m4, 0) + " yükselmiş");
  if(ch != null && ch >= 20) kov.push("24 saatte " + yz(ch, 0) + " yükselmiş");
  if(dipten != null && dipten >= 20) kov.push("günün dibinden " + yz(dipten, 0) + " yukarıda");
  if(k != null && k >= 12) kov.push("saatlik hacim normalin " + k.toFixed(0) + " katı (herkes görmüş, tren kalkmış)");
  if(kov.length === 0) ekle(T, 12, true, "Henüz kaçmamış: aşırı yükseliş işareti yok [Ö]");
  else if(kov.length === 1){ ekle(T, 0, false, "Geç kalma işareti: " + kov[0] + " [Ö]"); bekle.push("Kovalama: geri çekilip yeni bir taban (en az 1–2 saat yatay) kurmasını bekle"); }
  else { ekle(T, 0, false, "Geç kalındı: " + kov.join(" · ") + " [Ö]"); uzak.push("Tren kaçmış (" + kov.length + " geç kalma işareti): geçmişte bu girişlerin ortalaması işlem başına yaklaşık −%1"); }
  // hacim [Z→Ö]: temiz + iyi rejimde 15 dk hacmi 6 kat üstü olanlar başabaşa yaklaştı
  var hacimOk = (vx != null && vx >= 6) || (vx == null && k != null && k >= 3 && k < 12);
  if(vx == null && k == null) ekle(T, 4, null, "Hacim verisi yok (nötr)");
  else if(hacimOk) ekle(T, 10, true, "İlgi patlamış: " + (vx != null ? "15 dk hacmi normalin " + vx.toFixed(0) + " katı" : "saatlik hacim normalin " + k.toFixed(1).replace(".", ",") + " katı") + " [Ö]");
  else if((vx != null && vx >= 3) || (k != null && k >= 2)) ekle(T, 5, null, "İlgi artmış ama güçlü değil (" + (vx != null ? "15 dk " + vx.toFixed(1).replace(".", ",") + " kat" : "saatlik " + k.toFixed(1).replace(".", ",") + " kat") + ")");
  else { ekle(T, 0, false, "Hacim sıradan: ortada patlama yok"); bekle.push("Hacim patlaması: 15 dakikalık mumda normalin en az 6 katı"); }
  // 24 saatlik tepenin kırılması [Z]
  if(f && sayi(d.h24)){ if(f >= d.h24*0.995) ekle(T, 4, true, "Günün en yükseğini zorluyor/kırmış: önü açık [Z]"); else ekle(T, 0, null, "Günün en yükseğinin " + yz((f/d.h24 - 1)*100) + " altında"); }
  else ekle(T, 2, null, "Günün tepesi bilinmiyor");
  // alış akışı [V — geçmişte tek başına işe yaramadı]
  if(sayi(a.a15) || sayi(a.a1)){ var a15 = sayi(a.a15) ? a.a15 : a.a1, a1 = sayi(a.a1) ? a.a1 : a15;
    if(a15 >= .55 && a1 >= .5) ekle(T, 4, true, "Alanlar çoğunlukta (15 dk %" + Math.round(a15*100) + ", 1 saat %" + Math.round(a1*100) + ") [V: geçmişte tek başına fark yaratmadı]");
    else if(a15 < .4){ ekle(T, 0, false, "Son 15 dakikada satanlar baskın (alıcı %" + Math.round(a15*100) + ")"); bekle.push("15 dakikalık alıcı payı %50'nin üstüne dönsün"); }
    else ekle(T, 2, null, "Alıcı–satıcı dengede (15 dk %" + Math.round(a15*100) + ")"); }
  else ekle(T, 2, null, "Alış akışı bilinmiyor");
  // defter dengesi [V]
  var den = sayi(a.dA) && sayi(a.dS) && a.dS > 0 ? a.dA/a.dS : null;
  if(den == null) ekle(T, 3, null, "Emir defteri bilinmiyor (nötr) [V]");
  else if(den >= 1.5) ekle(T, 6, true, "Sırada bekleyen alıcı, satıcının " + den.toFixed(1).replace(".", ",") + " katı [V]");
  else if(den >= .8) ekle(T, 3, null, "Defter dengeli (" + den.toFixed(1).replace(".", ",") + " kat) [V]");
  else { ekle(T, 0, false, "Defterde satıcı ağır (alıcı/satıcı " + den.toFixed(1).replace(".", ",") + ") [V]"); bekle.push("Defterde alıcı tarafı en az satıcı kadar olsun"); }
  // plan: risk/ödül ve engel [V]
  if(plan && sayi(plan.oran)){ if(plan.oran >= 1.5) ekle(T, 4, true, "Kazanç/risk oranı " + plan.oran.toFixed(1).replace(".", ",") + ": stop yakın, hedefin önü açık [V]"); else if(plan.oran >= 1) ekle(T, 2, null, "Kazanç/risk oranı " + plan.oran.toFixed(1).replace(".", ",") + ": idare eder"); else { ekle(T, 0, false, "Kazanç riske değmiyor (oran " + plan.oran.toFixed(1).replace(".", ",") + ")" + (plan.engel ? ": hemen üstte " + (plan.engel.ad || "engel") + " var" : "")); bekle.push("Üstteki engel aşılsın ya da fiyat alıcı duvarına yaklaşsın (oran en az 1,5)"); }
    if(sayi(plan.risk) && plan.risk > .08) uzak.push("Stop çok uzak (%" + (plan.risk*100).toFixed(0) + "): riski %8'in altına indirecek seviye yok"); }
  else ekle(T, 2, null, "Plan (stop/hedef) hesaplanmamış");
  if(den != null && den < .5 && sayi(a.a15) && a.a15 < .4) uzak.push("Hem satan çok hem defterde satıcı ağır [V]");

  /* ---------- 3) HİKAYE & POPÜLERLİK (15) — hepsi varsayım, ileriye dönük ölçülecek ---------- */
  if(o.koreListing) ekle(H, 5, true, "Kore borsasında (Upbit/Bithumb) yeni listeleme haberi [V]");
  if(sayi(o.inGeckoRank) && o.inGeckoRank >= 1 && o.inGeckoRank <= 15) ekle(H, o.inGeckoRank <= 7 ? 4 : 2, true, "CoinGecko'da en çok arananlarda " + o.inGeckoRank + ". sırada [V]");
  if(o.vurgunCift) ekle(H, 3, true, "Bot vurgun listesinde çifte sinyal [V]");
  if(o.kardesKosu) ekle(H, 3, true, "Kardeş coinler de koşuyor: sektör rüzgarı var [V]");
  if(!H.neden.length) H.neden.push("• Belirgin bir hikaye yok (ne artı ne eksi)");

  /* ---------- 4) KALİTE (15) ---------- */
  if(o.midas === false){ ekle(K, 0, false, "Midas'ta yok: alınamaz"); uzak.push("Midas'ta işlem görmüyor"); }
  else if(o.midas === true) ekle(K, 3, true, "Midas'ta var"); else ekle(K, 1, null, "Midas'ta olup olmadığı bilinmiyor");
  if(sayi(o.qv)){ if(o.qv >= 1e6) ekle(K, 7, true, "Alıcı-satıcı bol (günlük " + (o.qv/1e6).toFixed(1).replace(".", ",") + " M$) [V: getiriyi değil, fitil/kayma riskini azaltır]"); else if(o.qv >= 3e5) ekle(K, 3, null, "Tahta ince (günlük " + Math.round(o.qv/1e3) + " bin $): küçük boyutla, fitile dikkat"); else { ekle(K, 0, false, "Tahta çok ince (günlük " + Math.round(o.qv/1e3) + " bin $)"); uzak.push("Likidite yetersiz: stop fitille patlar, çıkış zor"); } }
  else ekle(K, 3, null, "Günlük hacim bilinmiyor");
  if(sayi(o.yeniGun) && o.yeniGun < 30) ekle(K, 1, null, "Yeni listelenmiş (" + Math.round(o.yeniGun) + " gün): taban oluşmamış, dalga boyu büyük [V]");
  else if(o.isSaglam) ekle(K, 5, true, "Sağlam proje listesinde");
  else if(o.isMeme) ekle(K, 2, null, "Meme coin: hızlı gider hızlı döner, küçük boyut");
  else ekle(K, 3, null, "Orta sınıf proje");

  /* ---------- TOPLAM ve SINIF ---------- */
  var kap = function(B){ B.puan = Math.max(0, Math.min(B.tavan, Math.round(B.puan))); B.ok = B.puan >= B.tavan*0.6; return B; };
  kap(T); kap(H); kap(V); kap(K); H.ok = H.puan >= 4;
  var puan = T.puan + H.puan + V.puan + K.puan;
  if(rejim === "kotu") bekle.push("Piyasa havası: BTC 7 günlükte artıya ve 20 günlük ortalamasının üstüne dönsün (o zamana dek yalnızca küçük, önceden seçilmiş dip biletleri)");
  var sinif = uzak.length ? "UZAK" : puan >= 65 ? "GIR" : puan >= 45 ? "GOZLE" : "UZAK";
  // GİR için zorunlular: kötü rejimde ve geç kalma işareti varken GİR verilmez [Ö]; hacim patlaması şart
  if(sinif === "GIR" && (rejim === "kotu" || kov.length >= 1 || !hacimOk || bekle.length > 0)) sinif = "GOZLE";
  if(sinif === "GIR" && rejim === "bilinmiyor"){ sinif = "GOZLE"; bekle.push("BTC 7 günlük değişimi ve 20 günlük ortalaması hesaplanmadan GİR verilmez"); }
  if(sinif === "UZAK" && !uzak.length) uzak.push("Toplam puan düşük (" + puan + "/100): şartların çoğu yok");
  if(sinif === "GOZLE" && !bekle.length) bekle.push("Puan " + puan + "/100: en az 65 olmalı (eksik başlıklara bak)");

  /* ---------- BEKLENTİ (geçmiş mum verisi; defter/hikâye etkisi hariç; çıkış: stop yapıda, +%5 yarı / +%8 kalan, 48 saat, %0,3 masraf) ---------- */
  var bI, bO;
  if(kov.length >= 2){ bI = 50; bO = -1.0; } else if(kov.length === 1){ bI = 48; bO = -0.45; }
  else if(rejim === "kotu"){ bI = 43; bO = -0.65; } else if(rejim === "iyi" && hacimOk){ bI = 47; bO = -0.2; }
  else { bI = 45; bO = -0.45; }
  var hedef = rejim === "iyi" ? { h1:5, h2:8, sure:48, not:"İyi havada: +%5'te yarısını sat, stopu girişe çek, kalanı +%8–10'a koştur" } : { h1:3, h2:5, sure:24, not:"Zayıf/karışık havada: +%3'te yarısı, +%5'te kalanı; 24 saatte gitmediyse çık" };
  var riskCarpani = sinif !== "GIR" ? 0 : (rejim === "iyi" && puan >= 75 ? 1 : 0.5);
  var riskTL = sayi(o.riskTL) ? o.riskTL : 100, boyutTL = null;
  if(riskCarpani > 0 && plan && sayi(plan.risk) && plan.risk > 0){ boyutTL = riskTL*riskCarpani/Math.max(plan.risk, .02); if(sayi(o.kasa)) boyutTL = Math.min(boyutTL, o.kasa*0.35); boyutTL = Math.round(boyutTL/10)*10; }
  return { sinif:sinif, puan:puan, basliklar:{ teknik:T, hikaye:H, hava:V, kalite:K }, uzakNeden:uzak, bekle:bekle, beklenenIsabet:bI, beklenenOrt:bO, rejim:rejim, hedef:hedef, riskCarpani:riskCarpani, boyutTL:boyutTL,
    kanit:{ olculen:["BTC 7g yönü", "BTC 20g ortalaması", "geç kalma (kovalama) işaretleri", "hacim patlaması (15 dk ≥6 kat)"], zayif:["piyasa genişliği", "günün tepesinin kırılması", "saat"], varsayim:["alış akışı", "emir defteri", "kazanç/risk planı", "Gecko trend", "Kore listeleme", "vurgun", "kardeş coinler", "likidite", "proje türü"] } }; }
if(typeof module !== "undefined" && module.exports) module.exports = { firsatPuani:firsatPuani };
if(typeof window !== "undefined") window.firsatPuani = firsatPuani;
