# Olasılık haritası — ölçüm raporu (4 Aralık 2026)

**Tek cümlelik sonuç:** Bir coinin önümüzdeki 24–48 saatte **ne kadar** oynayacağı iyi tahmin edilebiliyor (son 24 saatin bandına bakmak yetiyor; tahminler test döneminde ±1 puan içinde tuttu), ama **hangi yöne** gideceği edilemiyor: "önce hedef mi, önce stop mu" olasılıkları neredeyse yazı-turanın hedef/stop mesafesine göre verdiği oranlar kadar; masraf düşülünce denenen **126 hedef/stop/süre bileşiminin hiçbiri** iki dönemde birden artı beklenti vermedi. Harita bu yüzden "al" demez; karta **dürüst beklentiyi** yazar: hedefin gelme ihtimali, stopun gelme ihtimali, 24 saatlik fiyat aralığı.

## 1. Ne ölçüldü, nasıl?

- **Veri:** Fırsat puanı çalışmasıyla aynı evren — Binance'te TL paritesi olan **346 coin** (stabil, BTC, ETH, BNB hariç), USDT paritesinin **15 dakikalık mumları**, 4 Ara 2024 → 2 Ara 2026 (**730 gün**). 24 saatlik hacmi 200 bin $'ın altındaki anlar atıldı.
- **"An" nedir?** İki tür örnek alındı:
  - **Tüm anlar:** her coinde 2 saatte bir, koşula bakmadan → **2.343.866 an**. "Herhangi bir anda alsaydım ne olurdu"nun cevabı; taban budur.
  - **Sinyal anları:** hacmi önceki 20 mumun ≥3 katı olan ve ≥ +%1,5 yeşil kapanan 15 dk mum (coin başına 6 saatte bir) → **64.351 an**. Fırsat puanındaki "S" olayı.
- **Her an için ileriye bakıldı:** giriş **sonraki mumun açılışı**. 9 hedef (+%2 … +%15) × 7 stop (−%2 … −%10) × 2 süre (24s, 48s) = **126 bileşim** için üç sonuçtan biri sayıldı: *önce hedef* · *önce stop* · *süre doldu, ikisi de gelmedi* (o zaman kapanıştan çıkılır). Aynı 15 dk mumda ikisi de görülürse **stop sayıldı** (kötümser). Stop açılış boşluğuyla aşılırsa açılış fiyatından dolar. Beklenti hesabında **%0,3 gidiş-dönüş masraf** düşüldü.
- **Ayrıca:** 24 saat sonraki kapanış getirisi, 24 saat içinde görülen en yüksek ve en düşük nokta (yüzdelik dağılımları).
- **Koşullar (kovalar):**
  - **24s bant** = son 24 saatin tepe/dip − 1 (coin'in kendi oynaklığı): <%3 · 3–4,5 · 4,5–6 · 6–8 · 8–11 · 11–15 · 15–22 · >%22. (Ortanca coin %6–8 bandında.)
  - **Rejim** = BTC 7 günlük yön + 20 günlük ortalama: iyi (ikisi artı) / karışık / kötü (ikisi eksi) — fırsat puanındakiyle aynı.
  - **Geç kalma işareti** sayısı (0 / 1 / 2+): 1s ≥ +%6 · 4s ≥ +%10 · 24s ≥ +%20 · günün dibinden ≥ +%20 · saatlik hacim ≥ 12 kat.
  - **Saatlik hacim katı** (son 1 saat / önceki 24 saatin saatlik ortalaması): <0,7 · 0,7–1,5 · 1,5–3 · 3–6 · ≥6.
- **Aşırı uydurmaya karşı:** **eğitim** = ilk %60 (4 Ara 2024 – 13 Şub 2026), **test** = son %40 (14 Şub – 2 Ara 2026). Tablolar eğitimde kuruldu, testte sınandı (bölüm 3). Sınav geçildikten sonra motorun içindeki tablo **tüm veriyle** yeniden kuruldu.
- **Yeniden üretim:** `tools/olasilik.cjs` (GitHub Actions, ~17 dk) → log → `node tools/olasilik-analiz.cjs <log>` bu rapordaki bütün sayıları basar; sonuna `docs/olasilik-motoru.js` eklenirse motorun tablosunu yeniden yazar.

## 2. Sonuçlar

### 2.1 Taban: herhangi bir anda alınca

Hücreler: **önce hedef %** (eğitim / test) · köşeli parantez: **önce stop %** (test). Kalan = süre doldu.

**24 saat** (tüm anlar, 1,38 M eğitim / 0,97 M test)

| hedef \ stop | −%2 | −%3 | −%5 | −%8 |
|---|---|---|---|---|
| **+%3** | 35 / 33 [54] | 41 / 39 [39] | 46 / 43 [20] | 48 / 44 [7] |
| **+%5** | 20 / 19 [59] | **23 / 22 [43]** | 27 / 24 [22] | 28 / 25 [8] |
| **+%8** | 9 / 9 [61] | 11 / 10 [45] | 13 / 12 [23] | 14 / 12 [9] |
| **+%10** | 6 / 6 [61] | 7 / 7 [45] | 8 / 8 [24] | 9 / 8 [9] |

**48 saat**

| hedef \ stop | −%2 | −%3 | −%5 | −%8 |
|---|---|---|---|---|
| **+%3** | 38 / 37 [59] | 46 / 45 [47] | 55 / 53 [30] | 59 / 57 [14] |
| **+%5** | 25 / 24 [67] | 31 / 30 [54] | **37 / 35 [35]** | 40 / 38 [17] |
| **+%8** | 14 / 14 [71] | 17 / 17 [58] | 21 / 20 [38] | 23 / 21 [18] |
| **+%10** | 10 / 10 [72] | 12 / 12 [59] | 15 / 14 [39] | 17 / 15 [19] |

Okuma:
- **+%5 hedef / −%3 stop, 24 saat:** 100 denemenin ~22'sinde hedef, ~43'ünde stop, ~35'inde hiçbiri. Masrafla başabaş için sonuçlanan işlemlerin en az **%41'i** hedefe varmalıydı [(3+0,3)/8]; gerçekleşen **%34**.
- Bu oranlar **yazı-turaya çok yakın.** Yönsüz bir fiyat için "önce +%5 mi −%3 mü" ihtimali 3/8 = %37,5; ölçülen (sonuçlananlar içinde) %34–35. +%5/−%5'te beklenen %50, ölçülen %50. Yani mesafeyi uzatıp kısaltmak ihtimali değiştirir ama **bedavaya değil**: kazanma ihtimali tam kazanç/kayıp oranı kadar düşer. Küçük eksi fark = altcoinlerin bu iki yıldaki erimesi + masraf.
- Eğitim ve test sütunları birbirine 1–3 puan yakın: **taban sağlam.**

### 2.2 Ne fark ettiriyor? (önem sırasıyla)

Önce hedef %, 24 saat, eğitim / test:

| Koşul | +3/−2 | +5/−3 | +5/−5 | +8/−5 | +10/−5 |
|---|---|---|---|---|---|
| **24s bant <%3** | 24 / 20 | 10 / 9 | 11 / 10 | 4 / 4 | 2 / 2 |
| bant %4,5–6 | 33 / 32 | 20 / 19 | 21 / 20 | 9 / 8 | 5 / 5 |
| bant %6–8 | 35 / 34 | 22 / 22 | 24 / 24 | 11 / 10 | 7 / 7 |
| bant %8–11 | 36 / 36 | 25 / 25 | 29 / 28 | 13 / 13 | 9 / 9 |
| bant %11–15 | 38 / 38 | 28 / 30 | 33 / 34 | 17 / 18 | 11 / 12 |
| **bant >%22** | 41 / 38 | 37 / 34 | 46 / 44 | 32 / 30 | 25 / 24 |
| rejim iyi | 35 / 35 | 24 / 24 | 27 / 26 | 13 / 13 | 8 / 9 |
| rejim kötü | 35 / 31 | 24 / 21 | 28 / 23 | 14 / 11 | 9 / 7 |
| geç kalma 0 | 35 / 33 | 23 / 22 | 26 / 24 | 12 / 11 | 8 / 7 |
| geç kalma 2+ | 37 / 35 | 36 / 34 | 47 / 47 | 35 / 34 | 29 / 28 |
| saatlik hacim <0,7 kat | 34 / 32 | 23 / 21 | 26 / 23 | 12 / 11 | 8 / 7 |
| saatlik hacim ≥6 kat | 34 / 36 | 27 / 28 | 32 / 33 | 19 / 19 | 15 / 15 |

1. **Oynaklık (24s bant) açık ara en önemli girdi.** +%5'e 24 saatte varma ihtimali sakin coinde %10, çok oynak coinde %35. Ama dikkat: oynak coinde **stop ihtimali de aynı ölçüde artar** (+5/−3'te stop: %30 → %60). Oynaklık "ne kadar", yön değil.
2. **Rejim** tek başına bakınca küçük görünür (çünkü kötü günlerde oynaklık artar ve bu ikisi birbirini örter). **Aynı bantta** karşılaştırınca net ve iki dönemde aynı yönde. Bant %6–11 arası coinler, tüm veri:

| | iyi rejim | karışık | kötü rejim |
|---|---|---|---|
| +5/−3, 24s: hedef / stop / beklenti | %25 / %48 / **−%0,30** | %23 / %49 / −%0,45 | %22 / %51 / **−%0,51** |
| +5/−5, 48s | %40 / %40 / −%0,36 | %37 / %41 / −%0,55 | %36 / %42 / −%0,63 |
| +8/−5, 48s | %23 / %44 / −%0,38 | %21 / %44 / −%0,57 | %20 / %45 / −%0,66 |

   Yani **kötü rejim hedef ihtimalini ~3 puan düşürür, stopu ~3 puan artırır, beklentiyi ~0,2–0,3 puan kötüleştirir.** Mucize değil ama istikrarlı.
3. **Geç kalma işaretleri** hedef ihtimalini artırmış gibi görünür — ama bu yalnızca oynaklıktan (işaretli coinlerin neredeyse hepsi >%22 bantta). Bant sabitlenince hedef ihtimali **değişmiyor**, **stop ihtimali artıyor** (2+ işaret: log-odds +0,3…+0,5, yani kabaca +7…+10 puan; eğitimde de testte de) ve beklenti **~0,3 puan kötüleşiyor**. Tek işaretin etkisi daha zayıf ve sinyal anlarında tutarsız.
4. **Saatlik hacim katı** bant sabitken çok az şey ekliyor: sessiz saatlerde (<0,7 kat) hem hedef hem stop biraz azalır (daha az hareket); ≥6 katta ikisi de biraz artar. Beklentiye etkisi iki dönemde tutarlı değil (eğitim −0,22, test +0,01). Motorda küçük bir düzeltme olarak var, o kadar.

### 2.3 Motorun kullandığı tablo: rejim × bant (tüm veri)

Hücre: **hedef / stop %** — solda 24 saat, sağda 48 saat.

**+%5 hedef / −%3 stop**

| 24s bant ≈ | %3,7 | %5,2 | %6,9 | %9,4 | %12,8 | %18 | %29 |
|---|---|---|---|---|---|---|---|
| iyi | 17/33 · 29/47 | 20/41 · 31/53 | 23/46 · 32/57 | 27/50 · 34/59 | 30/55 · 34/62 | 32/58 · 35/62 | 33/62 · 34/64 |
| karışık | 15/36 · 28/48 | 20/40 · 30/52 | 21/46 · 30/57 | 24/51 · 31/61 | 26/55 · 31/63 | 28/59 · 31/64 | 35/61 · 36/62 |
| kötü | 13/41 · 21/58 | 17/46 · 25/60 | 20/49 · 28/60 | 24/52 · 30/60 | 28/54 · 34/60 | 31/57 · 34/61 | 37/59 · 38/60 |

**+%5 hedef / −%5 stop**

| 24s bant ≈ | %3,7 | %5,2 | %6,9 | %9,4 | %12,8 | %18 | %29 |
|---|---|---|---|---|---|---|---|
| iyi | 18/14 · 32/28 | 22/20 · 35/34 | 25/24 · 38/38 | 30/27 · 42/41 | 34/35 · 43/46 | 39/39 · 44/47 | 42/47 · 45/51 |
| karışık | 16/17 · 31/31 | 21/20 · 35/34 | 23/25 · 36/39 | 27/30 · 37/43 | 31/34 · 39/46 | 35/39 · 40/48 | 44/45 · 46/49 |
| kötü | 15/19 · 24/37 | 19/23 · 30/40 | 22/26 · 34/41 | 27/31 · 37/43 | 33/34 · 42/43 | 37/39 · 44/46 | 47/43 · 49/46 |

**+%8 hedef / −%5 stop**

| 24s bant ≈ | %3,7 | %5,2 | %6,9 | %9,4 | %12,8 | %18 | %29 |
|---|---|---|---|---|---|---|---|
| iyi | 7/14 · 16/29 | 9/21 · 19/36 | 11/25 · 21/41 | 15/29 · 25/45 | 18/37 · 27/51 | 24/43 · 30/54 | 29/53 · 32/60 |
| kötü | 5/19 · 11/39 | 7/24 · 15/42 | 9/27 · 18/43 | 12/32 · 21/46 | 16/36 · 25/48 | 20/43 · 27/52 | 32/50 · 36/54 |

Örnek okuma (kötü rejim, bandı %7 olan sıradan coin): **+%5'i −%3'ten önce görme ihtimali 24 saatte %20, 48 saatte %28; stop önce: %49 / %60.**

### 2.4 Sinyal anları (hacimli yeşil 15 dk mum) farklı mı?

Evet, ama iki yöne birden. Sinyal mumu coinin oynaklığını o an artırıyor; **hem hedef hem stop ihtimali** sıradan ana göre yükseliyor, "ikisi de gelmedi" payı eriyor.

| +5/−3, 24s (hedef / stop) | sıradan an | sinyal anı |
|---|---|---|
| bant %5 · iyi rejim | %20 / %41 | %29 / %48 |
| bant %9 · iyi rejim | %27 / %50 | %32 / %56 |
| bant %9 · kötü rejim | %24 / %52 | %28 / %59 |
| bant %18 · kötü rejim | %31 / %57 | %31 / %63 |

Koşulsuz: sinyal anında +5/−3 (24s) hedef **%31 / %30** (eğitim/test), stop **%57**; beklenti **−%0,4…−%0,5**. Fırsat raporundaki "S olayı rastgeleden iyi değil" bulgusuyla aynı: isabet artıyor, kayıp da. Sinyal anındaki tek kullanışlı bilgi: **karar 24 saat içinde verilir** (+5/−3'te işlemlerin ~%88'i ilk 24 saatte hedef ya da stopla sonuçlanıyor) — beklemek gerekmez.

### 2.5 24 saatlik beklenen aralık

Coin'in son 24 saatlik bandına göre, **24 saat sonraki fiyat** (şimdiki fiyata göre %) ve o 24 saatte görülecek **tepe / dip**. Tüm veri, rejimlerin ortalaması; sıradan an.

| 24s bant | Kapanış: p10 | p15 | p25 | ortanca | p75 | p85 | p90 | Tepe: ortanca · p75 · p90 | Dip: ortanca · p75 · p90 |
|---|---|---|---|---|---|---|---|---|---|
| %2,4 | −3,6 | −2,7 | −1,6 | 0,0 | +1,4 | +2,4 | +3,1 | +1,6 · +3,0 · +5,0 | −1,5 · −3,0 · −5,1 |
| %3,7 | −4,5 | −3,6 | −2,2 | −0,2 | +1,8 | +3,0 | +3,9 | +2,0 · +3,8 · +6,4 | −2,1 · −3,9 · −6,2 |
| %5,2 | −5,2 | −4,2 | −2,7 | −0,3 | +2,0 | +3,5 | +4,6 | +2,4 · +4,5 · +7,5 | −2,6 · −4,7 · −7,2 |
| **%6,9** | −5,8 | **−4,6** | −3,0 | −0,3 | +2,2 | **+3,8** | +5,0 | +2,7 · +4,9 · +8,3 | −3,0 · −5,2 · −8,0 |
| %9,4 | −6,4 | −5,1 | −3,3 | −0,3 | +2,5 | +4,3 | +5,7 | +3,1 · +5,7 · +9,7 | −3,4 · −5,9 · −9,1 |
| %12,8 | −7,1 | −5,6 | −3,7 | −0,4 | +2,9 | +4,9 | +6,6 | +3,6 · +6,7 · +11,3 | −3,9 · −6,7 · −10,2 |
| %18 | −8,2 | −6,5 | −4,3 | −0,6 | +3,2 | +5,7 | +7,8 | +4,2 · +8,0 · +14,0 | −4,6 · −7,8 · −12,0 |
| %29 | −9,5 | −7,8 | −5,4 | −1,2 | +3,1 | +6,6 | +9,5 | +5,2 · +10,7 · +19,0 | −5,3 · −8,9 · −13,1 |

Karttaki cümle: **"24 saat sonra fiyat %70 ihtimalle p15 – p85 arasında"** (bandı %7 olan coin için −%4,6 … +%3,8). %50 için p25–p75, %80 için p10–p90.

Gözlemler:
- **Aralık simetrik değil, aşağı doğru hafif eğik** (ortanca −%0,3; aşağı kuyruk yukarıdan uzun). İki yılın ayı havası.
- **Çok oynak coin (bant >%22) ortalamada geri veriyor:** ortanca −%1,2. "Dün %30 oynayan" coinin ertesi günü yazı-turadan kötü.
- Bant büyüdükçe aralık büyür ama **orantılı değil**: bant %3,7 → %70'lik aralık 6,6 puan; bant %29 → 14,4 puan. Sakin coin beklenenden çok, oynak coin beklenenden az oynar (ortalamaya dönüş).
- Rejim aralığı az değiştirir (bant %8'de iyi: −4,9 … +4,3 · kötü: −4,7 … +3,9); yukarı ucu kötü rejimde ~0,4 puan kısalır.
- **Sinyal anında** aralık ~%15–20 genişler ve ortanca belirgin ekside: bant %9,4'te kapanış −6,1 … +4,7 (ortanca **−%1,3**), tepe ortancası +%3,7, dip ortancası −%4,3.
- **Pratik kullanım:** +%5 hedef koyduğun coinin 24 saatlik tepe ortancası +%2,7 ise, hedefin "normal bir günde" gelmeyeceğini önceden bilirsin; hedefi p75 civarına (+%4,9) koymak %25, p50'ye koymak %50 ihtimal demek (stop hesaba katılmadan).

### 2.6 En iyi hedef / stop mesafesi var mı?

**Yok — yüzey düz ve tamamı eksi.** Masraf sonrası işlem başı beklenti (%):

| Tüm anlar, 48 saat (eğitim / test) | stop −%2 | −%3 | −%5 | −%8 | −%10 |
|---|---|---|---|---|---|
| hedef +%2 | −0,36 / −0,35 | −0,39 / −0,35 | −0,47 / −0,36 | −0,54 / −0,35 | −0,58 / −0,33 |
| +%3 | −0,36 / −0,35 | −0,42 / −0,35 | −0,51 / −0,36 | −0,61 / −0,36 | −0,66 / −0,33 |
| +%5 | −0,39 / −0,34 | −0,47 / −0,34 | −0,59 / −0,37 | −0,70 / −0,37 | −0,75 / −0,34 |
| +%8 | −0,42 / −0,33 | −0,50 / −0,33 | −0,62 / −0,37 | −0,73 / −0,38 | −0,78 / −0,34 |
| +%10 | −0,43 / −0,32 | −0,51 / −0,33 | −0,63 / −0,37 | −0,74 / −0,38 | −0,79 / −0,35 |
| +%15 | −0,44 / −0,31 | −0,53 / −0,33 | −0,65 / −0,38 | −0,76 / −0,38 | −0,81 / −0,34 |

- Test döneminde 63 hücrenin tamamı **−0,31 ile −0,39 arasında**: hedefi +%2'den +%15'e, stopu −%2'den −%10'a çekmek sonucu **0,08 puan** oynatıyor. Eğitimde dar stop ~0,3 puan daha iyi; testte bu fark yok.
- Rejim × bant kırılımında (5 bant grubu × 3 rejim + hepsi, tüm anlar ve sinyal anları): **126 bileşimden iki dönemde de artı olan sayısı 0** (tek istisna: sinyal · kötü rejim · sakin coin hücresinde 1 bileşim, n≈500 — tesadüf payı içinde).
- Eğitimde "en iyi" görünen çift testte tutmuyor. Örnek: kötü rejim · bant >%15'te eğitimin en iyisi +12/−10/48s **+%0,36** → testte **−%0,57**. İyi rejimde test dönemi geniş hedefleri ödüllendirdi (+15/−10/48s: +%0,27) ama aynı çift eğitimde −%0,99. **İnce ayarlı hedef/stop, geçmişe uydurmadır.**
- Fırsat raporunun 2.4 bulgusuyla aynı sonuç, bu kez 36 kat fazla örnekle: **hedef/stop beklentiyi değil, mizacı ayarlar** — sık küçük kazanç mı, seyrek büyük kazanç mı.

**Motorun "önerilen" çifti nasıl seçiliyor?** Pratik ızgarada (hedef %3–10, stop %3–8, 24/48 saat; 60 çift) *eğitim ve test beklentisinin kötüsü* en yüksek olan çift aranır; ona 0,05 puan yakın olanlar "eşdeğer" sayılır ve içlerinden senin varsayılan tarzına (+%5/−%3/24s) en yakını gösterilir. Sonuç çoğu hücrede **+%4…+%5 / −%3 / 24 saat**, beklenti −%0,3…−%0,6. Çıkarılacak tek temkinli ders: **geniş stop hiçbir yerde belirgin fayda sağlamadı; −%3 civarı dar stop eğitimde ~0,3 puan daha iyi, testte eşit — yani "en az kötü".** (Eşdeğerler arasından +%5/−%3'e yakın olanı seçmek bir tercih, ölçüm değil.) Motor bu yüzden öneriyle birlikte her zaman `duz` bayrağını ve ızgaranın en iyi–en kötü aralığını da döndürür.

| Önerilen (tüm anlar) | çift | beklenti: eğitim · test | 60 çiftin aralığı |
|---|---|---|---|
| iyi rejim · bant %6–8 | +5 / −3 / 24s | −0,43 · −0,16 | −0,49 … −0,30 |
| iyi rejim · bant %8–11 | +5 / −3 / 24s | −0,40 · −0,06 | −0,44 … −0,24 |
| karışık · bant %6–8 | +6 / −3 / 48s | −0,40 · −0,33 | −0,67 … −0,34 |
| kötü rejim · bant %6–8 | +3 / −3 / 24s | −0,49 · −0,56 | −0,72 … −0,50 |
| kötü rejim · bant %8–11 | +5 / −3 / 24s | −0,47 · −0,47 | −0,61 … −0,42 |
| sinyal · iyi rejim · geç kalma yok | +5 / −3 / 48s | −0,29 · −0,34 | −0,53 … −0,30 |
| sinyal · iyi rejim · geç kalma 1+ | +5 / −3 / 24s | −0,57 · −0,70 | −1,11 … −0,63 |
| sinyal · kötü rejim · geç kalma yok | +4 / −3 / 24s | −0,64 · −0,42 | −0,78 … −0,51 |

## 3. Kalibrasyon: eğitimde kurulan tablo testte tuttu mu?

Tablolar yalnızca eğitim verisiyle kuruldu, test dönemindeki her ince hücreye (rejim × bant × geç kalma × hacim katı; 16 hedef/stop çifti × 2 süre) uygulandı.

**"Önce hedef" olasılığı — güvenilirlik tablosu (tüm anlar)**

| Tahmin dilimi | Ortalama tahmin | Testte gerçekleşen | Ağırlık |
|---|---|---|---|
| %0–10 | %6,5 | %6,8 | %24 |
| %10–20 | %14,6 | %15,1 | %27 |
| %20–30 | %24,4 | %24,7 | %16 |
| %30–40 | %35,1 | %35,5 | %16 |
| %40–50 | %44,6 | %44,9 | %10 |
| %50–60 | %54,4 | %55,3 | %6 |
| %60–70 | %63,0 | %64,2 | %1 |

"%25 dediğimiz şey %25 oldu." Sinyal anlarında da aynı (her dilimde ≤1 puan sapma). İnce hücre başına ortalama mutlak sapma: tüm anlar **1,8 puan**, sinyal anları **3,6 puan** (örnek azlığı).

**"Önce stop" olasılığı** sistematik kaydı: eğitim tablosu testte **3–5 puan fazla** stop öngördü (tahmin %35 → gerçekleşen %29–30; tahmin %65 → %62–64). Sebep: test döneminde piyasa daha az oynaktı. Motorun tablosu tüm veriyle kurulduğu için bu fark yarıya iner; yine de **stop olasılıklarını ±3 puan belirsiz** say.

**Rejim bazında (+5/−3, 24s; önce hedef):** iyi 23,8 → 23,8 · karışık 21,6 → 21,1 · kötü 23,8 → **20,5**. Kötü rejim testte eğitimdekinden kötü çıktı (son 200 günde 20,2).

**Aralık kapsaması:** eğitimden çıkarılan %70'lik kapanış aralığı testte fiyatların **%75,7**'sini kapsadı (%50'lik → %56,0 · %80'lik → %84,7). Yani aralıklar test döneminde biraz **geniş** kaldı (aynı sebep: düşen oynaklık). Tepe yüzdelikleri iyi tuttu (p50 → %51,8 · p75 → %75,9 · p90 → %89,8); dip yüzdelikleri biraz kötümser (p50 → %55,1 · p90 → %93,7).

**Bilgi kazancı ne kadar?** Brier skoru (düşük = iyi): koşulsuz taban 0,1614 → rejim × bant tablosu 0,1576 (**%2,3 iyileşme**); geç kalma ve hacim katı eklenince 0,1575. Stop için %3,4 → %3,8. Dürüst okuma: **tablo iyi kalibre ama keskin değil.** Bir coine "%22" yerine "%30" diyebiliyoruz (oynaklık sayesinde); "%70" diyemiyoruz. Geç kalma ve hacim katı düzeltmeleri ölçülebilir ama küçük.

## 4. Motor: `docs/olasilik-motoru.js`

`olasilikHaritasi(o)` — saf fonksiyon, import yok, tablolar gömülü (~105 KB). Tarayıcıda `window.olasilikHaritasi`, Node'da `require(...).olasilikHaritasi`.

**Girdi:** `f` (fiyat) · `vol24` (24s tepe/dip − 1; **en önemli**) · `atr1h` (vol24 yoksa; bant ≈ e^2,345 · ATR^1,163 → ATR %1 ≈ bant %4,9, ATR %2 ≈ %11) · `regime` · `lateFlags` · `volBurst` (saatlik hacim katı) · `sinyal` (true = hacimli yeşil 15 dk mum anı; sinyal tablosu kullanılır) · `hedef`, `stop` (oran; verilmezse önerilen).

**Çıktı:** `pHedefOnce {h24,h48}` · `pStopOnce` · `pHicbiri` · `beklenti {h24,h48}` (masraf sonrası) · `izgara` (4×4 hazır tablo) · `aralik24` (p10/p15/p25/p50/p75/p85/p90 + `yukariMax` + `asagiMax`; her biri `{oran, fiyat}`) · `onerilen {hedef, stop, sure, beklenti, beklentiEgitim, beklentiTest, pHedef, pStop, izgaraMin, izgaraMax, duz}` · `metin[]` · `uyari[]` · `kanit`.

**İçeride ne yapıyor?**
1. Rejim × bant tablosundan (sinyal ise sinyal tablosundan) hedef/stop/süre için olasılıkları okur; bant kovaları arasında ve ızgara noktaları arasında doğrusal ara değer alır (kova sınırında sıçrama olmaz).
2. Geç kalma: **yalnızca stop** olasılığını artırır (ölçülen log-odds kayması); 2+ işarette beklentiden ~0,3 puan düşer. Tek işaret yalnız sıradan anlarda uygulanır (sinyal anlarında tutarsızdı).
3. Saatlik hacim katı: sıradan anlarda küçük düzeltme (sinyal tablosu patlamayı zaten içerir).
4. Aralık: "banda bölünmüş" yüzdelikler × coin'in bandı (böylece %7,3 ile %7,9 bant farklı sonuç verir).

**Örnek** — `olasilikHaritasi({ f:0.0962, vol24:0.08, regime:"kotu", lateFlags:0, volBurst:1.2, hedef:0.05, stop:0.03 }).metin`:
> Benzer geçmiş anlar (sıradan an · rejim kötü · 24s bant %8,0): +%5 hedef, −%3 stoptan ÖNCE 24 saatte %22, 48 saatte %30 ihtimalle geldi.
> Önce stop: 24 saatte %51, 48 saatte %61. İkisi de gelmedi: %27 / %10.
> 24 saat sonra fiyat %70 ihtimalle 0,09169 – 0,09994 (−%4,7 … +%3,9) aralığında; ortanca −%0,3.
> 24 saatte görülecek tepe: yarı ihtimalle 0,09893 (+%2,8) üstü, 10'da 1 ihtimalle 0,1045 (+%8,6) üstü. Dip: yarı ihtimalle 0,09307 (−%3,3) altı, 10'da 1 ihtimalle 0,08780 (−%8,7) altı.
> Bu hedef/stop ile geçmiş ortalama (masraf dahil): 24 saatte −%0,52, 48 saatte −%0,57 — eksi: tek başına bu koşul kenar vermiyor, giriş kalitesi belirleyici.

**Karta öneri:** üç satır yeter — (1) hedef/stop ihtimali, (2) %70 aralığı fiyat olarak, (3) tepe/dip ortancası. Plan ekranında `hedef`/`stop` olarak `v690Hesap`'ın gerçek mesafeleri verilirse kart, kullanıcının **kendi planının** ihtimalini gösterir; "hedefim +%12 ama 48 saatte gelme ihtimali %15" gibi bir satır, fazla iyimser planı kendiliğinden frenler.

## 5. Sınırlar (dürüst liste)

- **Bu bir taban oranıdır, coin'e özel tahmin değil.** "Bu koşullardaki bütün geçmiş anların yüzde kaçında ne oldu" sorusunu cevaplar. Emir defteri, hikâye, listeleme, haber yok — fırsat puanının ölçemediği kısım burada da ölçülmedi. İyi bir giriş bu oranları yenebilir; harita yenip yenmediğini görmek için **kıyas çizgisidir**.
- **Yön bilgisi neredeyse yok.** Kalibrasyon iyi, keskinlik düşük (Brier iyileşmesi %2–4). Haritanın değeri "al/alma" değil; hedefin gerçekçi olup olmadığı, stopun gürültü içinde kalıp kalmadığı ve pozisyon boyutu için beklenen salınım.
- **Tek dönem:** iki yılın çoğu altcoin ayısı. Aşağı eğiklik (ortanca −%0,3, hepsi eksi beklenti) boğa döneminde değişir; oynaklık–aralık ilişkisi büyük ölçüde kalır. Yılda bir yeniden üretmek yeterli (`tools/olasilik.cjs`).
- **Oynaklık rejimi kayarsa** stop olasılıkları ve aralıklar birkaç puan şaşar (testte gördük: stop −3…−5 puan, %70 aralığı %76 kapsadı).
- **Örnekler bağımsız değil:** 2 saatte bir alınan anların 24–48 saatlik pencereleri üst üste biner, coinler birlikte hareket eder. 2,3 milyon satır "2,3 milyon bağımsız deney" değildir; bu yüzden ±0,1 puanlık beklenti farklarını bulgu saymadım, yalnız iki dönemde tekrarlayan ve puanla ölçülenleri yazdım.
- **Mum içi sıra bilinmez:** aynı 15 dk'da hedef ve stop varsa stop sayıldı → "önce hedef" olasılıkları hafif **kötümser** (özellikle dar mesafelerde, +3/−2 gibi).
- **Midas ≠ Binance:** fitiller Midas'ta daha derin; −%3 stop orada bu tablodakinden sık tetiklenir. Stop olasılıklarını Midas'ta alt sınır say. Fiyatlar USDT paritesinden; kur etkisi yok.
- **Hayatta kalma yanlılığı:** yalnızca bugün listede olan coinler; delist edilenler yok.
- **Ara değer ve ızgara:** hedef %2–15, stop %2–10 dışı sınıra çekilir (motor `uyari` verir). Bant <%2 ya da >%35 için uç kova kullanılır; örnek azdır.
- **Geç kalma / hacim düzeltmeleri ortalama kaymadır** (bütün hedef/stop çiftleri için tek sayı); uç hücrelerde ±3–5 puan sapabilir. Sinyal + geç kalma hücreleri küçük (n ≈ 1.500–4.500).
- **"Önerilen" çift bir optimum değildir**; düz bir yüzeyde en az kötü ve en istikrarlı noktadır.
