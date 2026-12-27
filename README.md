# Jeton

Tarayıcıda oynanan küçük oyunlar. Derleme adımı yok; düz HTML, CSS ve JavaScript.

## Yapı

- `index.html` — ana sayfa, oyun listesi
- `oyunlar/<oyun-adi>/index.html` — her oyun kendi klasöründe, tek dosya

## Yeni oyun eklemek

1. `oyunlar/<oyun-adi>/index.html` dosyasını ekle.
2. `index.html` içindeki `.games` listesine bir `<li class="game">` kartı ekle.
3. `main` dalına gönder; GitHub Pages siteyi kendisi günceller.

## Yerelde açmak

```bash
python3 -m http.server 8000
```
