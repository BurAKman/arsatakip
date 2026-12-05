# Fırsat avı (🚂 büyük fırsat / 💰 küçük kâr) — ölçüm raporu

5 Aralık 2026, Cumartesi. Kurallar: uygulamadaki v7.41 eşikleri. Kod: `bot/av-cekirdek.js` (karar), `tools/av.cjs` (tam piyasa taraması), `tools/av-gecmis.cjs` (geçmiş testi), `bot/piyasa-bot.js` içinde `avTara` (15 dk'da bir tarama + bildirim + kayıt), `tools/av-karne.cjs` (isabet dökümü).

## Kısa cevap

1. **Kuralların ölçülebilen yarısında (fiyat, hacim, alıcı akışı) kenar yok.** Son 365 günde, defter şartları olmadan: dip toplama işlem başı ortalama −%0,51, güçlü alım −%0,94. Aynı çıkışla rastgele an −%0,89. Yani akış filtresi tek başına rastgeleden ayırt edilemiyor.
2. **Kuralların asıl iddiası olan yarısı (alıcı duvarı, defter dengesi, "önü açık") geçmişte test edilemiyor**, çünkü geçmiş emir defteri verisi yok. Dün geceki EVAA ve ALGO kârları iki örnek; bir yöntemi kanıtlamaz, çürütmez de.
3. Bu yüzden bot her sinyali kaydediyor ve 24/48 saat sonra hedef mi stop mu önce geldi diye işaretliyor. Yöntemin işe yarayıp yaramadığını **ancak bu kayıt** söyleyecek. Tür başına en az 30 sonuç olmadan hüküm verilmemeli.
4. Sahte sinyal sorunu: aynı ölçümlerle eski v7.40 eşikleri 4–12 sinyal veriyordu, v7.41 eşikleri 8 (hepsi 💰). İki ek korumayla 0–1'e indi (aşağıda).

## Canlı tarama: şu an kaç sinyal var

Evren: Binance'te TL paritesi olan 370 coin → Midas'ta olan, günlük hacmi ≥1M $ ve gün dibinden en fazla +%20 uzakta olan ~125 coin. Piyasa: BTC 24 saatte −%11,5 ile −%12,4 arası, hafta sonu, coinlerin 122'si 30 günlük aralığının alt çeyreğinde.

| Saat (TR) | Kaynak | v7.41 + ek korumalar | v7.41 (korumasız) | v7.40 (eski) |
|---|---|---|---|---|
| 12:08 | tam tarama | — | 8 (🚂 0 · 💰 8) | 12 (🚂 3 · 💰 9) |
| 12:11 | tam tarama | 0 | — | 9 (🚂 2 · 💰 7) |
| 12:18 | tam tarama | 0 | — | 4 (🚂 1 · 💰 3) |
| 12:30 | bot | 1 (💰 SAND) | — | — |
| 12:38 | tam tarama (v7.46 TL tahtası şartlarıyla) | 2 (💰 BEAMX, RAY) | — | 12 (🚂 4 · 💰 8) |

12:08'deki 8 sinyal: WLFI, VET, PEPE, SAND, AR, ATOM, APT, CAKE. Hepsinde son bir saatin hacmi günlük ortalamanın 0,2–0,7 katıydı ve "duvar" denen kovalar 5–77 bin $ arasındaydı (VET 5 bin $, ATOM 13 bin $). Bunlar yöntemin tarif ettiği kurulum değil.

Dağılım (12:11, 125 coin): alıcı ≥%55 44 coin · defter ≥1,3 70 coin · defter ≥1,5 51 coin · hacim ≥1,5 kat **1 coin** · 30 günlük tepeden ≥−%50 19 coin. Çöküş sonrası defterlerin yarısından fazlası zaten alıcı ağırlıklı görünüyor; bu şart böyle günlerde ayırt edici değil. 🚂 sinyalini bugün tek başına hacim şartı engelliyor.

Alıcı yüzdesi ölü tahtada çok oynak: üç dakika arayla yapılan iki taramada ≥%55 olan coin sayısı 39 → 44 → 33 oldu ve listeler değişti. Tek ölçüme dayanan 💰 sinyali bu yüzden kırılgan.

## Eklenen iki koruma (v7.41 listesinde yok)

| Koruma | Tanım | Neden |
|---|---|---|
| Duvar büyüklüğü | Kova, günün ortalama 15 dakikalık cirosundan büyük **ve** en az 20 bin $ olmalı | Korumasız halde 125 coinin 124'ünde "yakın alıcı duvarı" çıkıyordu; şart hiçbir şeyi elemiyordu. Korumayla 29–35 coin. |
| Ölü tahta | 💰 için son 1 saatin cirosu günlük ortalamanın en az yarısı | Hacim 0,3 katken %80 alıcı birkaç bin dolarlık işlemden ibaret. |

İkisi de `bot/av-cekirdek.js` içinde `ESIK.duvarCiro`, `ESIK.duvarMin`, `ESIK.kucukK`. Kontrol listesinde "(ek)" diye görünür. Bu iki eşik bugünkü tek günün verisine bakılarak seçildi; ileriye dönük kayıtla doğrulanmadı.

## TL tahtası şartları (v7.46)

Kullanıcının gözlemi: JASMY/TL Midas'ta günde 22 bin ₺ dönüyor, fiyat adımı %0,78; SAND Midas'ta alıma kapalı. Eklenen şartlar hem uygulamada (`v740Tur`) hem botta:

| Şart | Eşik | Kaynak |
|---|---|---|
| Midas/TR tahtası canlı | TL paritesinin günlük cirosu 💰 için ≥2M ₺, 🚂 için ≥5M ₺ | Binance TL paritesi, 24s ticker |
| Fiyat adımı | adım / fiyat ≤%0,4 (yalnız 💰) | Binance TL paritesi, exchangeInfo |

12:38 taramasında Midas'taki 220 TL paritesinin 22'si 2M ₺ altında, 60'ı 5M ₺ altında kaldı. Fiyat adımı %0,4'ü aşan 12 coin: PHA, JASMY, AMP, APE, EDU, AXL, NEIRO, PNUT, HOME, BREV, FOGO, OPN.

Bu şartlar Midas'ın kendi tahtasını değil Binance'in TL paritesini ölçüyor. JASMY bunun sınırını gösteriyor: Midas'ta 22 bin ₺, Binance TL paritesinde 2M ₺'nin üstünde; ciro şartından geçti, yalnızca adım şartına takıldı. Midas'ta alıma kapalı coin (SAND) hiçbir veriden görülemiyor; kartta "Midas'ta yok" diye işaretlenirse bot da o coini atlar.

## v7.47: tek beyin, duvar kalıcılığı, saat satırı

- **Tek beyin:** uygulamadaki `v740Tur` artık `bot/av-cekirdek.js`'i (tarayıcıda `window.AVC`) kullanıyor. Aşağıdaki tabloda yazan farklar kapandı: 💰 hedefi ilk ağır satıcı kümesi (yoksa +%8), defter 1000 kademe ve ±%3, duvar %0,5'lik kova + büyüklük şartı, ek korumalar uygulamada da geçerli. Uygulama defteri yalnızca akış ön elemesini, TL tahtasını ve Midas'ı geçen coinler için çeker (dakikada en fazla 15).
- **Duvar kalıcılığı:** alıcı duvarı en az 10 dk önceki bir taramada da aynı ±%0,5 bölgede görülmüş olmalı. 💰 için şart, 🚂 için bilgi satırı; hedefteki satıcı kümesi için de bilgi satırı. Bot 15 dk'da bir taradığı için bir 💰 en erken ikinci turda yanar (yaklaşık 15 dk gecikme). `tools/av.cjs` tek fotoğraf çektiği için kalıcılığı ölçemez, geçti sayar; oradaki sayı üst sınırdır.
- **Saat satırı:** TR 03–09 iyi, 15:00–19:30 riskli, hafta sonu notu. Bilgi satırı, eleme değil.
- **Kalan fark:** uygulamada günlük hacim USDT + TL paritelerinin toplamı, botta yalnızca USDT paritesi. Uygulamada akış ölçüleri `v658Veri`'den gelir (hacim katı önceki 24 saatlik mumların ortalamasına göre; botta 24s ticker'dan). Eşik kenarındaki coinlerde iki taraf farklı sonuç verebilir.

## v7.48: potansiyel katmanı (bilgi, eleme değil)

Beş satır, her biri 1 puan; kartta ve bildirimde "Potansiyel n/5". Hiçbir sinyali elemez; `avSinyal` kaydına `pot` alanı olarak yazılır, karne bu alanlara göre kırılım verir.

| Satır | Tanım (ön tanım, ölçülmedi) |
|---|---|
| Tepeden düşüş | 1 yıllık tepeden ≥−%60 (30 günlük düşüş yanında gösterilir) |
| 52 haftalık aralıkta yeri | alt çeyrek |
| Haftalıkta dipte yatay toplama | aralığın alt %35'i + son 3 haftanın aralığı önceki 4 haftanınkinin ≤0,7 katı + son 3 haftada alıcı ≥%50 |
| İlgi geri geliyor | son 24s ciro ≥ 30 günlük ortalamanın 1,5 katı |
| Kore | Upbit ya da Bithumb KRW pazarında var (botun tuttuğu pazar listesi) |

5 Ara 13:08 taramasında (120 coin, Kore hariç en çok 4 puan): 81 coin 3 puan, 7 coin 4 puan. Derin düşüş 102, alt çeyrek 114, ilgi 100 coinde ✓. Çöküş gününde bu üç satır neredeyse herkeste yanıyor ve ayırt etmiyor; "ilgi" satırı satış hacmini de ilgi sayıyor. Ayırt eden tek satır haftalık yatay toplama: 10 coin (VET, BCH, AMP, OP, APT, ARB, WLD, INIT, MORPHO, WAL).

## Uygulamadaki v740Tur ile farklar (v7.46'ya kadar; v7.47'de kapandı)

Bot ve araçlar şartnamedeki tanımı uyguluyor; uygulama (index.html) aynı eşikleri farklı ölçümle kullanıyor. Uygulamaya dokunulmadı.

| Konu | Uygulama (v740Tur + v690Hesap) | Bot / araçlar |
|---|---|---|
| 💰 hedef | `p.hA` her zaman fiyat × 1,10. "Hedefe ≥+%4" şartı **her zaman ✓**; "kâr/risk ≥2" de risk ≤%5 demek, yani risk ≤%3,5 şartının içinde. Fiilen 💰 = yakın duvar + alıcı ≥%55 + defter ≥1,3. | Hedef = ilk ağır satıcı kümesinin hemen önü (yoksa +%8). |
| Defter dengesi | ±%2, en iyi 100 kademe | ±%3, 1000 kademe (yetmezse 5000) |
| Alıcı duvarı | ±%15 içindeki en büyük 3 **tek fiyat kademesinden** biri, büyüklük şartı yok | %0,5'lik kovaların toplamı + büyüklük şartı |
| "Önü açık" | +%2,5 ile +%10 arasında en büyük 3 kademeden biri ya da günün tepesi yoksa açık | +%1'den itibaren %1'lik dilimlerde ortalamanın 2 katı olan ilk dilim ya da günün tepesi |

Uygulamada 30 GİR'in yanmasının bir nedeni birinci satır: 💰 için altı şarttan ikisi hiçbir şeyi elemiyordu. Kartta görünen sinyal ile botun bildirdiği sinyal bu farklar yüzünden aynı olmayabilir.

## Geçmiş testi (kaba)

`tools/av-gecmis.cjs`: son 365 gün, 213 coin, 7,27 milyon adet 15 dk mum. Giriş sinyal mumunun kapanışı; çıkış stop ya da hedef (aynı mumda ikisi de varsa stop sayılır), yoksa 48 saat sonunda kapanış; masraf gidiş-dönüş %0,4; aynı coinde sinyaller arası en az 6 saat.

**Uygulanamayan şartlar:** defter ≥1,5, önü ≥%6 açık, alıcı duvarı, duvara göre stop. Stop ve hedef sabit yüzde.

### Ana senaryo: stop −%6, hedef +%10, 48 saat

| | n | Hedef | Stop | Süre doldu | Ort. net | t |
|---|---|---|---|---|---|---|
| 🚂 dip toplama (akış kısmı) | 710 | %25 | %47 | %28 | −%0,51 | −2,0 |
| 🚂 güçlü alım (akış kısmı) | 5.054 | %12 | %33 | %54 | −%0,94 | −12,5 |
| Taban: rastgele an (≥3M $) | 113.214 | %15 | %36 | %49 | −%0,89 | |
| Taban: dip yapısı var, akış şartı yok | 4.304 | %24 | %49 | %27 | −%0,75 | |

💰 için vekil (duvar yok; sadece alıcı ≥%55, stop −%3,5, hedef +%7): n=132.110, ort. net −%0,66. Aynı çıkışla rastgele an: −%0,65. Fark yok.

Bu çıkışlarla başabaş için gereken hedef oranı: 🚂'de (6 + 0,4) / 16 = %40, 💰'de (3 + 0,4) / 11 ≈ %31 (stop −%3, hedef +%8 için). Akış kısmı tek başına %25 ve %12 veriyor.

### Kırılımlar

| | Dip toplama | Güçlü alım |
|---|---|---|
| İlk yarı / ikinci yarı | −%0,44 / −%0,59 | −%1,17 / −%0,70 |
| Hafta içi / hafta sonu | −%0,53 / −%0,45 | −%0,92 / −%1,02 |
| TR 03–09 | +%0,15 (n=178) | −%0,77 |
| TR 09–15 | −%0,88 | −%0,50 |
| TR 15–20 | −%0,27 | −%1,26 |
| TR 20–03 | −%1,17 | −%0,96 |
| BTC 24s < −%3 | −%0,93 | −%1,62 |
| BTC 24s ≥ +%1 | −%0,44 | −%0,76 |

Stop/hedef ızgarasının dokuz kombinasyonunun hepsi iki kuralda da eksi (−%0,51 ile −%1,09 arası). Eşikleri sıkmak da çevirmiyor: alıcı ≥%70 −%0,55, 30 günlük tepeden ≥−%70 −%0,08 (n=101), güçlü alımda hacim ≥8 kat −%1,08. Tek artı satır dip toplama + hacim ≥3 kat: +%0,51, n=142, t=0,9; anlamlı değil ve denenen on küsur alt gruptan biri.

Hafta sonu sinyalleri akış kısmında hafta içinden belirgin kötü değil. BTC sert düşerken (24s < −%3) ikisi de daha kötü; bugün o gün.

### Sıklık

| | Sinyal/gün | En az 1 coin yanan 15 dk dilimi | Aynı anda ≥3 coin | En çok |
|---|---|---|---|---|
| Dip toplama (akış kısmı) | 1,9 | %3,4 | %0,09 | 7 |
| Güçlü alım (akış kısmı) | 13,8 | %15,8 | %1,30 | 19 |

Bunlar üst sınır; defter şartları sayıyı düşürür ama ne kadar düşürdüğü ancak canlıda görülür. Dip toplama sinyallerinin %40'ı günlerin en yoğun %10'unda toplanıyor (bir günde 31'e kadar): çöküş günlerinde hepsi birlikte yanıyor, yani 710 sinyal 710 bağımsız deneme değil.

### Testin sınırları

- Yalnızca bugün listede olan coinler var; delist edilenler yok. Sonuçlar olduğundan iyi görünür.
- Dönem altcoinler için düşüş dönemi; rastgele giriş de −%0,89.
- Giriş duvarın önüne limit emirle değil kapanış fiyatından; stop duvarın altında değil sabit yüzdede.
- Alıcı payı son kapanmış 15 dk mumdan; bot son üç 5 dk mumu (biri açık) kullanıyor.

## İleriye dönük kayıt

- Bot her yeni sinyalde Supabase `piyasa_analiz` tablosuna `kaynak = avSinyal` satırı yazar: zaman, coin, tür, giriş/stop/hedef, duvar fiyatı ve büyüklüğü, alıcı payı, defter dengesi, hacim katı, gün dibine uzaklık, 30 günlük düşüş, ilk engel, BTC 24s, gün/saat, o anda kaç coin yandığı ve kontrol listesinin tamamı.
- 24 ve 48 saat sonra 5 dk mumlardan sonuç hesaplanır, `kaynak = avSonuc` satırı yazılır: hangisi önce (hedef / stop / hiçbiri), kaç dakikada, en iyi an, en kötü an, süre sonu kapanışı.
- Giriş sinyal anındaki fiyat sayılır. Aynı coin 6 saatte bir kaydedilir.
- Döküm: `gh api -X POST repos/BurAKman/arsatakip/actions/workflows/test.yml/dispatches -f ref=main -f "inputs[t]=av-karne"`. Özet sayaç bot logunda ("firsat avi karne") ve `durum.bulut.av.karne` içinde.
- İlk kayıt: 5 Ara 12:30, 💰 SAND 1,3998 ₺, stop −%2,4, hedef +%8,0, alıcı %88, defter 2,88, hacim 1,15 kat. Sonucu 6 Ara 12:30'dan sonra belli olur. SAND sonradan Midas'ta alıma kapalı çıktı; bu kayıt alınamayacak bir sinyaldir, karnede öyle okunmalı.

Sayaçtaki getiriler masrafsızdır.

## Açık riskler

- 💰 sinyali tek bir 15 dakikalık alıcı ölçümüne dayanıyor; ölçüm üç dakikada değişebiliyor.
- Duvarlar çekilebilir (spoof). Tarama anlık fotoğraf; duvarın ne kadar süredir orada olduğuna bakılmıyor.
- Binance defteri ile Midas tahtası aynı değil; Midas'ta iğne riski (MEGA dersi), Midas'ın kendi cirosu ve alıma kapalı coinler bu kayıtta görünmez.
- Ek koruma eşikleri tek günün verisinden seçildi.
- Kayıt küçük başlayacak. 0–1 sinyal/tur hızında tür başına 30 sonuç haftalar sürebilir; 🚂 için daha uzun.
