# Zbiory w trzech wymiarach — Archidiecezja Lubelska

Przeglądarka modeli 3D obiektów ze zbiorów Kurii Biskupiej i Muzeum Diecezjalnego w Lublinie
(ceramika huculska, rzeźba ludowa i barokowa). Kolorystyka i kroje pisma nawiązują do
[archidiecezjalubelska.pl](https://archidiecezjalubelska.pl/); pasek u góry nagłówka przyjmuje kolor liturgiczny dnia.

Statyczna strona bez kroku budowania: `index.html`, `style.css`, `app.js` (three.js z CDN), `dane/katalog.js`, `miniatury/`.
Uruchomienie lokalne: `python -m http.server` w tym katalogu.

**Uwaga:** ścieżki modeli GLB i materiałów kontrolnych w `dane/katalog.js` wskazują na katalogi nadrzędne
(`../MAL_I_7/...`), których nie ma w repozytorium. Do publikacji modele trzeba umieścić na serwerze obok
przeglądarki i poprawić ścieżki w katalogu.
