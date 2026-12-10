# Teleprompter

Video çekimi için otomatik kayan metin okuma ekranı. Saf HTML/CSS/JS; framework, build adımı ve backend yok. PWA olarak ana ekrana eklenir, çevrimdışı çalışır.

## Çalıştırma

```bash
npx serve .            # veya: python3 -m http.server 8080
```

Telefonda kullanmak için **HTTPS** gerekir (ekranı açık tutma ve çevrimdışı mod yalnızca güvenli bağlantıda çalışır). Klasörü herhangi bir statik hostinge yükleyin (GitHub Pages, Netlify, Cloudflare Pages), sonra:

- **iPhone/iPad:** Safari → Paylaş → *Ana Ekrana Ekle* (iPhone'da tam ekranın tek yolu budur)
- **Android:** Chrome → menü → *Uygulamayı yükle*

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html` | İki ekran: hazırlık (`#editor`) ve okuma (`#prompter`) |
| `style.css` | Görünüm; okuma ayarları CSS değişkenleriyle uygulanır |
| `app.js` | Depolama, kaydırma motoru, kontroller, ekranı açık tutma |
| `sw.js` | Çevrimdışı önbellek — dosyaları değiştirdiğinizde `CACHE` sürümünü artırın |

## Kaydırma nasıl çalışır

Metin `transform: translate3d` ile, zaman tabanlı bir `requestAnimationFrame` döngüsünde kaydırılır (kare atlansa da hız sabit kalır). Hız WPM olarak ayarlanır ve `metin yüksekliği / kelime sayısı` ile piksel/saniyeye çevrilir; yazı boyutu değişse de aynı WPM aynı okuma hızını verir.

## Kamera ile kayıt

Ayarlarda **Kamera**'yı açın. Okuma ekranında ön kamera görüntüsü sağ üstte küçük görünür (dokununca küçülür). **KAYIT** butonu kaydı ve geri sayımı birlikte başlatır, tekrar basınca kayıt durur. Bitince video izlenebilir. **Kaydet / Paylaş** iPhone'da paylaşım menüsünü açar ("Videoyu Kaydet" → Fotoğraflar), masaüstünde dosyayı indirir.

Video kayıt süresince bellekte tutulur. Birkaç dakikalık çekimler için sorun yok, ancak çok uzun (20+ dk) tek parça kayıtlar eski telefonlarda belleği zorlayabilir. Uygulama arka plana geçerse kayıt o ana kadarki haliyle durur.

## Kontroller

- Metne dokun: başlat / duraklat · duraklatıp sürükle: konumu ayarla
- `Boşluk` / `Enter`: başlat/duraklat · `↑` `↓` (veya PageUp/PageDown): hız ±5 WPM · `←` `→`: 2 satır geri/ileri · `R`: başa dön · `Esc`: çık
