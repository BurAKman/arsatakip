# Fırsat puanı — ölçüm raporu (4 Aralık 2026)

**Tek cümlelik sonuç:** Mum verisinden (hacim, alıcı payı, RSI, dibe uzaklık, BTC, saat…) kurulan hiçbir kural, gerçekçi stop/hedef ve masrafla **tek başına para kazandırmadı**; ama aynı veri **neyin daha çok kaybettirdiğini** net gösterdi. Fırsat puanı bu yüzden önce bir **"kötüyü ele" süzgecidir**: süzgeçten geçen (GİR) işlemler geçmişte kabaca **başabaş** (işlem başına ≈ −%0,2), elenenler belirgin **zararda** (≈ −%0,5 … −%1,0). Artı beklenen değer iddiası, geçmişte ölçülemeyen parçalara (emir defteri duvarları, hikâye) kalıyor ve **ileriye dönük kayıtla** kanıtlanmak zorunda.

## 1. Ne ölçüldü, nasıl?

- **Veri:** Binance'te TL paritesi olan **346 coin** (stabil, BTC, ETH, BNB hariç), USDT paritesinin **15 dakikalık mumları**, 4 Ara 2024 → 1 Ara 2026 (**730 gün**, ~24 milyon mum). Her mumda hacim, alıcı (taker) hacmi, açılış/tepe/dip/kapanış var. **Emir defteri geçmişi yok.**
- **Aday anlar (olaylar):**
  - **S** — "erken tren mumu": 15 dk hacmi önceki 20 mumun ≥3 katı ve mum ≥ +%1,5 yeşil (aynı coinde 6 saatte bir kez). 64.208 olay.
  - **B** — 48 saatlik dar bandın (<%10) yukarı kırılması. 27.016 olay. **D** — hacimli sert düşüş mumu (≤ −%3). 16.602 olay. **O** — aşırı satımdan (1s RSI<30) hacimli dönüş mumu. 7.153 olay.
  - **K** — rastgele seçilmiş anlar (kontrol grubu). 11.000 olay. Bir kuralın değeri, K'den ne kadar iyi olduğuyla ölçülür.
- **İşlem benzetimi (senin tarzın):** giriş **sonraki mumun açılışı**; stop **sinyal mumunun dibinin %2 altı** (en az %3, en çok %8 risk); **+%5'te yarısı satılır, stop girişe çekilir, kalan +%8'de**; en fazla 48 saat; **%0,3 gidiş-dönüş masraf**. Aynı mumda hem stop hem hedef görülürse **stop sayıldı** (kötümser). 10 farklı çıkış biçimi ayrıca denendi.
- **Aşırı uydurmaya karşı:** süre ikiye bölündü — **eğitim** (ilk %60: 4 Ara 2024 – 12 Şub 2026) ve **test** (son %40: 13 Şub – 1 Ara 2026). Ayrıca **son 200 gün** (15 May 2026 sonrası, ayı havası) ayrı raporlandı. Bir bulgu ancak **iki dönemde de aynı yöndeyse** "ölçüldü" sayıldı. Eşikler yuvarlak sayılar; ince ayar yapılmadı.
- **Sözlük:** *isabet* = masraf sonrası artıda kapanan işlem oranı · *ort.* = işlem başına ortalama net getiri · *KF* (kâr faktörü) = toplam kazanç / toplam kayıp (1'in altı zarar) · *R* = kazanç ÷ göze alınan risk (100 TL riskte R −0,05 = işlem başına −5 TL).
- **Yeniden üretim:** `tools/firsat.cjs` (GitHub Actions'ta veri toplar, ~17 dk) → log dosyası → `node tools/firsat-analiz.cjs <log>` bu rapordaki bütün tabloları basar.

## 2. Sonuçlar

### 2.1 Zemin: bu iki yılda "rastgele al" bile zarar ettirdi

| Olay (aynı çıkış kuralı) | Eğitim: n · isabet · ort. · KF | Test: n · isabet · ort. · KF | Son 200 gün: ort. |
|---|---|---|---|
| K rastgele an | 6.472 · %37 · −%0,44 · 0,78 | 4.528 · %38 · −%0,40 · 0,79 | −%0,52 |
| **S hacimli yeşil mum** | 37.864 · %44 · **−%0,65** · 0,75 | 26.344 · %46 · **−%0,43** · 0,82 | −%0,55 |
| B dar bant kırılımı | 15.316 · %39 · −%0,36 · 0,82 | 11.700 · %39 · −%0,32 · 0,83 | −%0,43 |
| D sert düşüş mumu (bıçak) | 9.987 · %36 · −%0,91 · 0,64 | 6.615 · %44 · −%0,16 · 0,93 | −%0,03 |
| O aşırı satımdan dönüş | 4.857 · %42 · −%0,52 · 0,78 | 2.296 · %45 · −%0,07 · 0,97 | −%0,02 |

Okuma: altcoinler bu dönemde ortalamada eridi (rastgele alınıp 72 saat tutulan coin −%0,8). **Hacim patlamalı yeşil mumu körlemesine almak rastgeleden iyi değil.** İsabet daha yüksek (%44–46'ya karşı %37) ama kayıplar daha büyük. En uzun kayıp serisi S'de 119 işlem (aynı güne yığılan sinyaller birlikte batıyor): **aynı anda çok pozisyon = tek büyük bahis.**

### 2.2 İşe yarayanlar (iki dönemde de aynı yön) — puana "ölçüldü" olarak girdi

**(a) Rejim: BTC'nin 7 günlük yönü + 20 günlük ortalaması.** En tutarlı ayrım bu.

| S olayları | Eğitim ort. | Test ort. | Son 200 g |
|---|---|---|---|
| İyi (BTC 7g artıda **ve** 20g ortalamasının üstünde) | −%0,48 | −%0,32 | −%0,46 |
| Karışık | −%0,56 | −%0,37 | −%0,42 |
| Kötü (ikisi de eksi) | **−%0,79** | **−%0,54** | −%0,65 |

Aynı fark kırılımlarda (B: iyi −0,24/−0,11 · kötü −0,61/−0,57) ve rastgele anlarda (K: iyi −0,37/−0,16 · kötü −0,54/−0,59) da var: bu coin seçimi değil, **piyasa havası** etkisi. Kısa vadeli BTC hareketi (1s/4s/24s) ise tutarlı bir şey söylemedi — önceki "BTC filtresi işe yaramadı" bulgusuyla uyumlu; işe yarayan **yavaş** filtre.

**(b) Geç kalma (kovalama) işaretleri.** Her biri iki dönemde de ortalamayı kötüleştirdi:

| İşaret | Eğitim ort. | Test ort. |
|---|---|---|
| Son 1 saatte ≥ +%6 | −%0,97 | −%0,93 |
| Son 4 saatte ≥ +%10 | −%0,97 | −%0,94 |
| 24 saatte ≥ +%20 | −%0,68 | −%1,12 |
| Günün dibinden ≥ +%20 | −%0,36 | −%0,97 |
| Saatlik hacim ≥ 12 kat ("herkes gördü") | −%0,97 | −%0,89 |
| **İki ve üstü işaret birden** | **−%0,92** | **−%1,13** |

İlginç ayrıntı: bu işlemlerde isabet %50–53 (yüksek!) ama stop uzak olduğu için kaybedenler çok pahalı. "Çoğu zaman biraz kazandırıp arada çok götüren" tuzak tam bu.

**(c) Hacim katı** (iyi rejim + işaretsiz olaylar içinde): 15 dk hacmi 3–6 kat → −%0,58 / −%0,39 · **6–10 kat → −%0,19 / −%0,10 · 10–20 kat → −%0,01 / −%0,15** · 20 kat üstü → −%0,62 / −%0,21. Yani "gerçek patlama" (≥6 kat) zayıf kıpırtıdan iyi; aşırısı yine kötüleşiyor.

### 2.3 İşe yaramayanlar (dürüst liste)

Tek başına, iki dönemde tutarlı fark **yaratmayanlar**:
- **Alıcı (taker) payı** — 15 dk ≥%60: −0,64/−0,40 · <%52: −0,56/−0,43. 1 saatlik de aynı. Mumdaki "alıcı %64" tek başına bir şey söylemiyor (yeşil mumun alıcısı zaten çok olur).
- **RSI** — 15 dk RSI ≥80 olanlar düşük olanlardan kötü değil (−0,48/−0,55'e karşı −0,82/−0,28). "RSI 80+ = geç" kuralı veride yok; geç kalmayı RSI değil **yükseliş miktarı** (2.2b) ölçüyor.
- **Saat** — 03–09: −0,62/−0,48 · 09–15: −0,79/−0,31 · 15–20: −0,67/−0,45 · 20–03: −0,45/−0,48. Önceki "03–09 en iyi, akşam kötü" bulgusu bu daha geniş veride **doğrulanmadı**. (Seçilmiş GİR'lerde 09–20 arası biraz daha iyi çıktı; aşağıda "aday" olarak duruyor.)
- **Likidite, coin yaşı, 48s bant darlığı, 90/365 günlük dibe uzaklık, piyasa genişliği (1s/24s), "sürü mü yalnız mı"** — dönemler arasında yön değiştiriyor. Örnek: panik günlerinde alım eğitimde −%0,9, testte +%0,3.
- **Regresyon denemesi:** 41 özelliğin hepsiyle eğitimde kurulan doğrusal model eğitimde en iyi dilimde +%0,6 gösterdi, testte aynı dilim **−%0,5**. Yani ince ayarlı "sihirli formül" kâğıt üstünde kalıyor.

### 2.4 Giriş ve çıkış biçimi sonucu değiştirmiyor

- **Çıkışlar** (S olayları, eğitim/test ort.): +5 yarı/+8 → −0,65/−0,43 · +5 yarı/+10 (72s) → −0,68/−0,47 · +5 tamamı (24s) → −0,59/−0,43 · **+3 yarı/+5 (24s) → −0,57/−0,43, isabet %54–55** · +8 tamamı → −0,72/−0,47 · +10 tamamı → −0,79/−0,47 · +8/+15 → −0,81/−0,50. Hedefi büyütmek ya da küçültmek beklenen değeri değiştirmiyor; yalnızca **isabet ↔ kazanç boyu** takası. Ölü piyasada küçük hedef daha sık "kazandım" dedirtir ama ortalama aynı.
- **Stop 15 dk kapanışla** (fitile değil): −0,63/−0,43 — fitil stopuyla aynı. Yani "akıldaki stop / kapanış kuralı" Binance verisinde bir şey **kaybettirmiyor**; Midas fitillerine karşı bedava sigorta.
- **Sabit −%5 stop** ya da **8 saatlik dibin altı** da aynı sonucu verdi.
- **Geri çekilmeyi beklemek** (mumun ortasına limit): sinyallerin %69'unda doldu, ort. −0,70/−0,32. Dolmayan %31 ise hemen girilseydi **+%1,8, isabet %67** — yani iyi trenler geri gelmiyor, limit yalnızca kötüleri topluyor. **Teyit beklemek** (1 saat içinde tepe üstü kapanış): −0,72/−0,51; teyit iyi olanı seçiyor ama daha pahalıya aldırıyor. İkisi de çözüm değil.

### 2.5 Motorun sınıfları geçmişte ne yaptı?

`docs/firsat-motoru.js` geçmişteki 64.208 S olayına uygulandı (defter/hikâye alanları boş = nötr):

| Sınıf | Eğitim: n · isabet · ort. · medyan · KF · R | Test: n · isabet · ort. · medyan · KF · R | Son 200 g: ort. |
|---|---|---|---|
| **GİR** | 5.641 · %47 · **−%0,19** · −%1,9 · 0,92 · −0,04 | 3.988 · %47 · **−%0,18** · −%1,5 · 0,92 · −0,04 | −%0,32 |
| GÖZLE | 22.437 · %43 · −%0,64 · −%3,8 · 0,75 · −0,15 | 15.007 · %44 · −%0,48 · −%3,4 · 0,80 · −0,11 | −%0,61 |
| UZAK DUR | 9.786 · %44 · −%0,91 · −%3,9 · 0,68 · −0,19 | 7.349 · %48 · −%0,46 · −%1,1 · 0,82 · −0,08 | −%0,53 |

- GİR, olayların ~%15'i; 346 coinde günde ortalama ~14 sinyal ama günlerin %40'ında **hiç yok** (kötü rejimde GİR verilmez).
- **Çeyreklere göre GİR ort.:** 2024Ç4 −1,72 · 2025Ç1 **+0,38** · Ç2 −0,69 · Ç3 **+0,69** · Ç4 −0,50 · 2026Ç1 −0,46 · Ç2 **+0,16** · Ç3 −0,10 · Ç4 −1,69. Dokuz çeyreğin üçü artı. Piyasa yükselirken kazandırıyor, düşerken daha az kaybettiriyor — mucize yok.
- **Gerçekçi kullanım** (TR 09–24 arası, günde en fazla 3 işlem, işlem başına 100 TL risk): GİR işlem başına **−9,5 TL** (eğitim, 703 işlem) / **−6,3 TL** (test, 453 işlem), isabet %45–46, en uzun kayıp serisi 9–11, en derin düşüş 3.500–8.300 TL. Aynı koşulda rastgele giriş **−15,9 / −13,9 TL**, UZAK DUR **−12,3 / −9,7 TL**. Süzgeç zararı kabaca yarıya indiriyor ama **sıfırın üstüne çıkarmıyor.**

### 2.6 Doğrulanmamış ama izlenecek ipuçları (puanı değiştirmiyor)

- GİR içinde **90 günlük dibine %20'den yakın** olanlar ("dip yuvasından kalkış"): +%0,68 / +%0,06 / −%0,01 (n 811/1.069/560). Yön iyi ama testte sıfıra yakın.
- GİR içinde **saat 09–20**: +%0,05 / +%0,04; 20–09: −%0,54 / −%0,43. Tutarlı ama bunu ~20 alt kırılım arasından seçtim; tesadüf olabilir.
- **Aşırı satımdan dönüş (O), stopsuz 24 saat tutma:** +%0,72 / +%0,62 (masrafsız; net ≈ +%0,3–0,4), iki dönemde de artı. Ama dar stop konunca kayboluyor ve stopsuz tutmak senin "stop taşınmaz, düşene eklenmez" kuralınla çelişir. Yalnızca çok küçük, süreli "bilet" olarak düşünülebilir; ayrı ölçüm ister.

## 3. Puanlama (özet şartname)

Toplam 100 puan, dört başlık. **[Ö]** ölçüldü · **[Z]** zayıf kanıt · **[V]** varsayım (geçmişte ölçülemedi).

| Başlık | Bileşen | Puan | Kanıt |
|---|---|---|---|
| **Piyasa havası (30)** | BTC 7 günde artıda | 10 | Ö |
| | BTC 20 günlük ortalamasının üstünde | 10 | Ö |
| | Coinlerin ≥%65'i 24s artıda (35–65 arası 2) | 5 | Z |
| | Sarsıntı yok: BTC 1s > −%1,5 ve 60 dk içinde önemli veri yok | 5 | V |
| **Teknik (40)** | Geç kalma işareti yok (1s<+%6, 4s<+%10, 24s<+%20, dipten<+%20, saatlik hacim<12 kat) | 12 | Ö |
| | Hacim patlaması: 15 dk ≥6 kat (yoksa saatlik 3–12 kat); zayıfsa 5 | 10 | Ö |
| | Günün tepesini zorluyor (≤%0,5 altında ya da üstünde) | 4 | Z |
| | Alıcı payı: 15 dk ≥%55 ve 1s ≥%50 | 4 | V (tek başına etkisiz çıktı) |
| | Defter: ±%2'de alıcı/satıcı ≥1,5 (0,8–1,5 arası 3) | 6 | V |
| | Plan: kazanç/risk ≥1,5 (1–1,5 arası 2) | 4 | V |
| **Hikâye (15)** | Kore listeleme 5 · Gecko ilk 7 → 4 (8–15 → 2) · vurgun çifte 3 · kardeşler koşuyor 3 | 15 | V |
| **Kalite (15)** | Midas'ta var 3 · günlük hacim ≥1 M$ 7 (300 bin–1 M → 3) · sağlam proje 5 / orta 3 / meme 2 / yeni (<30 gün) 1 | 15 | V |

**Karar:**
- **UZAK DUR** — şunlardan biri: iki ve üstü geç kalma işareti [Ö] · Midas'ta yok · günlük hacim <300 bin $ · stop mesafesi >%8 · hem satan baskın hem defter satıcılı · toplam puan <45.
- **GİR** — puan **≥65** ve hepsi birden: rejim kötü değil [Ö] · hiç geç kalma işareti yok [Ö] · hacim patlaması var [Ö] · bekleme şartı kalmamış (BTC sakin, veri yok, defter/akış/plan kırmızı değil).
- **GÖZLE** — geri kalan her şey; çıktıda "neyi bekliyoruz" listesi olur (ör. "BTC 7 günlükte artıya dönsün", "geri çekilip taban kursun", "üstteki engel aşılsın").

**GİR için beklenti (geçmiş mum verisi; defter/hikâye etkisi hariç):** isabet **≈%47**, işlem başına **≈ −%0,2** (KF 0,92; 100 TL riskte ≈ −4…−10 TL). Kötü rejimde %43 / −%0,65; iki geç kalma işaretiyle %50 / −%1,0. Fonksiyon bu sayıları `beklenenIsabet`, `beklenenOrt` olarak döndürür.

## 4. Ölçülemeyenler nasıl kanıtlanacak? (ileriye dönük kayıt)

Defter duvarları, Gecko sırası, Kore listeleme, Midas fitili geçmişte yok. Öneri:
1. Bot her 15 dakikada, **S koşulunu sağlayan her coin** için motorun girdisini ve çıktısını (sınıf, puan, dA/dS, duvar mesafeleri, Gecko, listeleme, plan) bir satır olarak kaydetsin — **girilsin girilmesin**.
2. 48 saat sonra aynı bot, mumlardan sonucu **bu rapordaki çıkış kuralıyla** otomatik hesaplayıp satıra yazsın (elle not değil; hafıza yanıltır).
3. **Karar kuralı (önceden yazılı):** en az **100 GİR** birikince bakılır. GİR ortalaması **> 0** ve UZAK DUR'dan en az **0,5 puan** iyi ise tam riske geçilir. Değilse defter/hikâye ağırlıkları sıfırlanır, motor yalnızca "kötüyü ele" süzgeci olarak kalır. Defter için ayrıca: GİR'ler alıcı/satıcı ≥1,5 ve <1,5 diye ikiye bölünüp karşılaştırılır.
4. Günde ~14 GİR adayı çıktığı için 100 kayıt iyi havada 1–2 haftada dolar; kötü havada GİR çıkmaz, bekleme uzar — bu da bilgidir.

## 5. Boyut ve hedef rehberi

- **Risk sabit, boyut değişken:** boyut = risk ÷ stop mesafesi. 100 TL risk, %4 stop → 2.500 TL; %6 stop → 1.670 TL. Tek pozisyon kasanın en çok %35'i.
- **Kanıt gelene kadar yarım risk:** GİR'in geçmiş karşılığı başabaş olduğundan, ileriye dönük 100 kayıt dolana dek GİR başına **50 TL** risk; iyi rejim + puan ≥75 ise **100 TL**. GÖZLE'ye ve UZAK DUR'a giriş yok. (Motor `riskCarpani` ve `boyutTL` verir.)
- **Aynı anda çok pozisyon açma:** sinyaller aynı saatlere yığılıyor ve birlikte batıyor (kayıp serileri 28–58). En çok 3 açık pozisyon, günde en çok 3 giriş; aynı saat içinde ikinci GİR'i alma.
- **Hedef rejime göre — ama beklentiyi değil mizacı ayarlar:** iyi havada +%5 yarı / +%8–10 kalan, 48 saat; karışık havada +%3 yarı / +%5 kalan, 24 saat (isabet %55'e çıkar, ortalama aynı kalır). Kötü havada yeni giriş yok.
- **Stop:** sinyal mumunun dibinin / alıcı duvarının %2 altı; **15 dk kapanış kuralı** ölçümde bedelsiz çıktı, ekran başındayken onu kullan; ayrılırken derin emir. Stop taşınmaz.
- **Günlük fren:** arka arkaya 3 stop ya da günde −300 TL → o gün bitti. (Geçmişte 9–11'lik kayıp serileri görüldü; 100 TL riskle bu −1.000 TL eder, kasanın ~%14'ü.)

## 6. Sınırlar

- **Hayatta kalma yanlılığı:** yalnızca bugün listede olan coinler var; delist edilenler yok. Gerçek sonuçlar biraz daha kötü olabilir.
- **Midas ≠ Binance:** TL tahtası daha ince; makas ve fitil %0,3 masraf varsayımından büyük olabilir. Fiyatlar USDT paritesinden; kur etkisi yok sayıldı.
- **Mum içi sıra bilinmez:** aynı 15 dk'da stop ve hedef varsa stop sayıldı (kötümser); stop girişe çekildikten sonraki aynı-mum dönüşleri sayılmadı (hafif iyimser).
- **Tek dönem, tek rejim ailesi:** iki yılın çoğu altcoin ayısı. Boğa döneminde aynı kurallar farklı sonuç verebilir; "rejim" bileşeni bunun için var ama o da yalnızca bu iki yılda sınandı.
- **Kümelenme:** sinyaller aynı saatlere yığıldığından olaylar bağımsız değil; küçük farklar (±%0,2) gürültü sayılmalı. Bu yüzden yalnızca büyük ve iki dönemde tekrarlayan farkları kural yaptım.
- **Çoklu deneme:** ~40 özellik ve ~15 çıkış denendi. "Aday ipuçları" bölümündeki artılar bu yüzden kural değil, hipotez.
- **Defter, hikâye, Gecko, Kore listeleme, makro yakınlığı ölçülmedi.** Puandaki payları (toplam ~45 puan) makul varsayımdır; 4. bölümdeki kayıt bunları sınayacak.
