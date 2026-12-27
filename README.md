# Atari Salonu

Yürünebilir bir oyun salonu: 50 makine, skora göre fiş, fişle alışveriş yapılan ödül mağazası.
https://mkanmathen.github.io/jeton/

Derleme adımı yok; düz HTML, CSS ve JavaScript. Ana sayfa küçük bir betikle üretilir.

## Yapı

- `index.html` — yürünebilir 3D salon; `araclar/salon.html` şablonundan `araclar/olustur.py` üretir, elle düzenleme
- `liste.html` — oyunların düz listesi; `araclar/sablon.html` şablonundan üretilir
- `magaza/index.html` — ödül mağazası; katalog `ortak/oduller.js` içinde
- `oyunlar/<oyun-adi>/` — her oyun kendi klasöründe: `index.html`, `meta.json`, `kapak.svg`. `meta.json` içindeki `fis`, bir fiş için gereken puandır
- `ortak/jeton.js`, `ortak/jeton.css` — oyunların paylaştığı altyapı (panel, skor, ses, müzik, kontroller) ve fiş cüzdanı (`Jeton.wallet`)
- `araclar/` — kılavuz, denetim ve deneme araçları

## Yeni oyun eklemek

1. `araclar/KILAVUZ.md` dosyasını oku; `oyunlar/yagmur` (2D) ve `oyunlar/meteor-yagmuru` (3D) örnek.
2. `oyunlar/<oyun-adi>/` klasörüne üç dosyayı yaz.
3. Denetle, ana sayfayı yeniden üret:

```bash
python3 araclar/kontrol.py <oyun-adi>
```

```bash
python3 araclar/olustur.py
```

4. `main` dalına gönder; GitHub Pages siteyi kendisi günceller.

## Yerelde açmak ve denemek

```bash
python3 -m http.server 8000
```

- `http://localhost:8000/araclar/deneme.html?oyunlar=<ad1>,<ad2>` oyunları açar, rastgele tuş ve işaretçi hareketiyle oynatır, betik hatalarını listeler.
- `http://localhost:8000/araclar/galeri.html?oyunlar=<ad1>,<ad2>` oyunları yan yana gösterir.

## Fişler

El bitince `skor / fis` kadar fiş verilir (en az 1, en çok 100), rekor kırılırsa 5 fiş eklenir. Cüzdan ve ödüller yalnızca tarayıcıda (`localStorage`) durur.
