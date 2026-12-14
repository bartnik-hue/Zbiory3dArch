# Świątynie trzech obrządków. Digitalizacja najcenniejszych zbiorów Archidiecezji Lubelskiej wraz z udostępnieniem w sieci - etap V.

Przeglądarka modeli 3D obiektów ze zbiorów Kurii Biskupiej i Muzeum Diecezjalnego w Lublinie
(ceramika huculska, rzeźba ludowa i barokowa). Kolorystyka i kroje pisma nawiązują do
[archidiecezjalubelska.pl](https://archidiecezjalubelska.pl/); pasek u góry nagłówka przyjmuje kolor liturgiczny dnia.

Statyczna strona bez kroku budowania: `index.html`, `style.css`, `app.js` (three.js z CDN), `dane/katalog.js`, `miniatury/`.
Uruchomienie lokalne: `python -m http.server` w tym katalogu.

Modele GLB, obrazy kontrolne i raporty jakości są w katalogu `pliki/` (ta sama struktura co w paczce roboczej).
Lokalna kopia przeglądarki w paczce odwołuje się do tych plików przez `../`; w repozytorium ścieżki w `dane/katalog.js`
zaczynają się od `pliki/`. Katalog roboczy `_robocze` nazywa się tu `pliki/robocze`, bo GitHub Pages nie publikuje katalogów zaczynających się od `_`.
