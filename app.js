const K = window.KATALOG || { obiekty: [] };
const OB = K.obiekty;
const widok = document.getElementById('widok');
const tytulProjektu = document.title;
const naglowekProjektu = widok.querySelector('h1').innerHTML;
const nazwaProjektu = document.querySelector('.masthead__title').textContent;
let scena3d = null;          // aktywna scena (do sprzątania przy zmianie widoku)
let filtr = 'Wszystkie';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const liczba = (n, d = 0) => n == null ? '—' : Number(n).toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d });
const mm = (n, d = 1) => n == null ? '—' : `${liczba(n, d)} mm`;

document.getElementById('stopka-meta').textContent =
  `Stan katalogu: ${K.wygenerowano || '—'} · obiektów: ${OB.length} · modeli 3D: ${OB.filter(o => o.model).length}`;

/* ---------------- kolor liturgiczny dnia (jak pasek na stronie archidiecezji) ----------------
   Uproszczony kalendarz okresów; bez świąt ruchomych poza Niedzielą Palmową, Wielkim Piątkiem i Zesłaniem Ducha Świętego.
   Okresy „białe” oznaczane są złotem, tak jak na archidiecezjalubelska.pl. */
function kolorLiturgiczny(dzis = new Date()) {
  const y = dzis.getFullYear(), D = (m, d) => new Date(y, m, d), dodaj = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const t = new Date(y, dzis.getMonth(), dzis.getDate()), rowne = (a, b) => a.getTime() === b.getTime();
  const a1 = y % 19, b1 = Math.floor(y / 100), c1 = y % 100, d1 = Math.floor(b1 / 4), e1 = b1 % 4, f1 = Math.floor((b1 + 8) / 25),
        g1 = Math.floor((b1 - f1 + 1) / 3), h1 = (19 * a1 + b1 - d1 - g1 + 15) % 30, i1 = Math.floor(c1 / 4), k1 = c1 % 4,
        l1 = (32 + 2 * e1 + 2 * i1 - h1 - k1) % 7, m1 = Math.floor((a1 + 11 * h1 + 22 * l1) / 451),
        mies = Math.floor((h1 + l1 - 7 * m1 + 114) / 31), dz = ((h1 + l1 - 7 * m1 + 114) % 31) + 1;
  const W = D(mies - 1, dz);
  const boze = D(11, 25), adw4 = dodaj(boze, -(boze.getDay() || 7)), adw1 = dodaj(adw4, -21);
  const ch = D(0, 6), chrzest = dodaj(ch, 7 - ch.getDay());
  const K = { fiolet: '#7a3e9d', roz: '#c46a8e', zloto: '#a88d37', czerwien: '#d8402e', zielen: '#2f8f3e' };
  if (t >= boze || t <= chrzest) return K.zloto;
  if (t >= adw1) return rowne(t, dodaj(adw1, 14)) ? K.roz : K.fiolet;
  if (t >= dodaj(W, -46) && t < W) {
    if (rowne(t, dodaj(W, -21))) return K.roz;
    if (rowne(t, dodaj(W, -7)) || rowne(t, dodaj(W, -2))) return K.czerwien;
    return K.fiolet;
  }
  if (rowne(t, dodaj(W, 49))) return K.czerwien;
  if (t >= W && t < dodaj(W, 49)) return K.zloto;
  return K.zielen;
}
document.documentElement.style.setProperty('--liturgia', kolorLiturgiczny());

/* ---------------- routing ---------------- */
function trasa() {
  if (scena3d) { scena3d.zwolnij(); scena3d = null; }
  const h = location.hash.replace(/^#\/?/, '');
  const [a, b] = h.split('/');
  document.querySelectorAll('[data-nav]').forEach(el => el.removeAttribute('aria-current'));
  if (a === 'obiekt' && b) {
    let slug;
    try { slug = decodeURIComponent(b); } catch { slug = ''; }
    return obiekt(slug);
  }
  if (a === 'o-projekcie') { document.querySelector('[data-nav="o-projekcie"]').setAttribute('aria-current', 'page'); return oProjekcie(); }
  document.querySelector('[data-nav="katalog"]').setAttribute('aria-current', 'page');
  katalog();
}
document.querySelector('.przejdz-do-tresci').addEventListener('click', event => {
  event.preventDefault();
  widok.focus({ preventScroll: true });
  widok.scrollIntoView();
});
window.addEventListener('hashchange', () => {
  if (location.hash === '#widok') return;
  trasa();
  window.scrollTo(0, 0);
  const naglowek = widok.querySelector('h1');
  naglowek.tabIndex = -1;
  naglowek.focus();
});

/* ---------------- katalog ---------------- */
function katalog() {
  const kat = ['Wszystkie', ...new Set(OB.map(o => o.kategoria))];
  document.title = tytulProjektu;
  widok.innerHTML = `
    <section class="wstep">
      <div>
        <div class="etykieta">Kuria i Muzeum Diecezjalne w Lublinie</div>
        <h1>${naglowekProjektu}</h1>
      </div>
      <div>
        <p>Katalog ceramiki huculskiej i rzeźby sakralnej udokumentowanej metodą fotogrametrii. Każdy obiekt opisano według karty katalogowej;
           modele trójwymiarowe przedstawiają kształt i barwę obiektów. Dane pomiarowe oraz ograniczenia rekonstrukcji
           podano przy poszczególnych modelach.</p>
        <div class="wstep__liczby">
          <div><b>${OB.length}</b><span>obiektów</span></div>
          <div><b>${OB.filter(o => o.model).length}</b><span>modeli 3D</span></div>
          <div><b>${new Set(OB.map(o => o.kategoria)).size}</b><span>działy</span></div>
        </div>
      </div>
    </section>
    <div class="filtry" role="group" aria-label="Dział">
      ${kat.map(k => `<button type="button" data-k="${esc(k)}" aria-pressed="${k === filtr}">${esc(k)} <span class="filtry__licz" aria-hidden="true">${k === 'Wszystkie' ? OB.length : OB.filter(o => o.kategoria === k).length}</span></button>`).join('')}
    </div>
    <p class="tylko-czytnik" id="wyniki-katalogu" role="status"></p>
    <ul class="siatka" role="list" aria-label="Obiekty w katalogu"></ul>`;
  pokazWyniki();
  const przyciski = widok.querySelectorAll('.filtry button');
  przyciski.forEach(b => b.addEventListener('click', () => {
    filtr = b.dataset.k;
    przyciski.forEach(el => el.setAttribute('aria-pressed', String(el === b)));
    const liczbaWynikow = pokazWyniki();
    widok.querySelector('#wyniki-katalogu').textContent = `${filtr}. Liczba wyświetlanych obiektów: ${liczbaWynikow}.`;
  }));
}

function pokazWyniki() {
  const lista = OB.filter(o => filtr === 'Wszystkie' || o.kategoria === filtr);
  widok.querySelector('.siatka').innerHTML = lista.map(o => `
      <li>
        <a class="karta" href="#/obiekt/${encodeURIComponent(o.slug)}">
          <div class="karta__obraz">
            ${o.miniatura ? `<img src="${esc(o.miniatura)}" alt="" loading="lazy">` : ''}
          </div>
          <div class="karta__syg">${esc(o.sygnatura)}</div>
          <div class="karta__tytul">${esc(o.okreslenie)}</div>
          <div class="karta__data">${esc(o.czas)}</div>
        </a>
      </li>`).join('');
  return lista.length;
}

/* ---------------- obiekt ---------------- */
function obiekt(slug) {
  const i = OB.findIndex(o => o.slug === slug);
  if (i < 0) {
    document.title = `Nie znaleziono obiektu — ${nazwaProjektu}`;
    widok.innerHTML = `<div class="tekst"><h1>Nie znaleziono obiektu</h1><p><a href="#/">Powrót do katalogu</a></p></div>`;
    return;
  }
  const o = OB[i], pop = OB[(i - 1 + OB.length) % OB.length], nast = OB[(i + 1) % OB.length];
  document.title = `${o.okreslenie} (${o.sygnatura}) — ${nazwaProjektu}`;
  const pola = [['Styl', o.styl], ['Materiał i technika', o.material], ['Wymiary', o.wymiary], ['Czas powstania', o.czas],
                ['Miejscowość', o.miejscowosc], ['Miejsce przechowywania', o.miejsce_przechowywania], ['Właściciel', o.wlasciciel]]
               .filter(([, v]) => v);
  widok.innerHTML = `
    <nav class="okruchy" aria-label="Nawigacja po katalogu">
      <a href="#/">← Katalog</a>
      <div class="okruchy__nast">
        <a href="#/obiekt/${pop.slug}">Poprzedni: ${esc(pop.sygnatura)}</a>
        <a href="#/obiekt/${nast.slug}">Następny: ${esc(nast.sygnatura)}</a>
      </div>
    </nav>
    <article class="obiekt">
      <header class="opis obiekt__naglowek">
        <div class="opis__syg etykieta">${esc(o.sygnatura)} · ${esc(o.kategoria)}</div>
        <h1>${esc(o.okreslenie)}</h1>
        <p class="opis__podtytul">${esc(o.czas)}</p>
      </header>
      <section class="model" id="scena" aria-labelledby="model-tytul">
        <h2 id="model-tytul" class="tylko-czytnik">Model i obraz obiektu</h2>
        <div class="scena">
          ${o.miniatura ? `<img class="scena__foto" src="${esc(o.miniatura)}" alt="${esc(o.okreslenie)}">` : ''}
        </div>
        <div class="model__informacje">
          ${o.model
            ? `<p class="scena__stan" role="status">Wczytywanie modelu 3D…</p>`
            : `<p>Obraz obiektu. Model trójwymiarowy w opracowaniu.</p>`}
          ${o.opis ? '<p><a class="model__opis" href="#opis-obiektu">Przejdź do opisu obiektu</a></p>' : ''}
        </div>
      </section>
      <div class="opis">
        ${o.highpoly_bez_stolu ? `<p class="opis__stan">HighPoly po usunięciu stołu · ${liczba(o.highpoly_bez_stolu.trojkaty)} trójkątów. <a href="porownanie.html#${esc(o.slug)}">Porównaj z LowPoly</a> · <a href="${esc(o.highpoly_bez_stolu.spod)}">Zobacz spód HighPoly</a>.</p>` : ''}
        ${o.highpoly_rekonstrukcja ? `<p class="opis__stan">HighPoly po ponownej rekonstrukcji · ${liczba(o.highpoly_rekonstrukcja.trojkaty)} trójkątów. <a href="porownanie.html#${esc(o.slug)}">Porównaj z LowPoly</a> · <a href="${esc(o.highpoly_rekonstrukcja.spod)}">Zobacz spód HighPoly</a>.</p>` : ''}
        ${o.uwaga_modelu ? `<p class="opis__stan">${esc(o.uwaga_modelu)}</p>` : ''}
        <table class="metryka"><tbody>
          ${pola.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}
        </tbody></table>
        ${o.opis ? `<h2 id="opis-obiektu" tabindex="-1">Opis</h2><p>${esc(o.opis)}</p>` : ''}
        ${o.historia ? `<h2>Historia</h2><p>${esc(o.historia)}</p>` : ''}
        ${o.stan ? `<h2>Stan zachowania</h2><p class="opis__stan">${esc(o.stan)}</p>` : ''}
        <button class="przycisk" type="button" id="pokaz-dok" aria-expanded="false" aria-controls="dok">
          <span class="przycisk__znak" aria-hidden="true">+</span> Dokumentacja techniczna digitalizacji
        </button>
        <section class="dok" id="dok" hidden aria-labelledby="dok-tytul">
          <h2 class="tylko-czytnik" id="dok-tytul">Dokumentacja techniczna digitalizacji</h2>
          ${dokumentacja(o)}
        </section>
      </div>
    </article>`;
  const btn = document.getElementById('pokaz-dok'), dok = document.getElementById('dok');
  btn.addEventListener('click', () => {
    const otw = dok.hidden; dok.hidden = !otw; btn.setAttribute('aria-expanded', String(otw));
    btn.querySelector('.przycisk__znak').textContent = otw ? '−' : '+';
  });
  widok.querySelector('.model__opis')?.addEventListener('click', event => {
    event.preventDefault();
    document.getElementById('opis-obiektu').focus();
  });
  if (o.model) scena3d = zaladujScene(document.getElementById('scena'), o);
}

function wynik(ok) { return `<span class="wynik ${ok ? 'wynik--tak' : 'wynik--nie'}">${ok ? 'spełnia' : 'nie spełnia'}</span>`; }

function dokumentacja(o) {
  const p = o.pomiary;
  if (!p) return `<p class="dok__brak">Obiekt oczekuje na opracowanie. Dane pomiarowe zostaną udostępnione po wykonaniu i kontroli modelu.</p>`;
  const w = p.wymiary_model_mm, d = p.odchylka, c = p.chmura;
  const pliki = p.pliki || {};
  if (p.korekta && !c) return `
    <h3 class="etykieta">Korekta modelu</h3>
    <p>Wymiary po korekcie (wys. × szer. × gł.): ${mm(w.wysokosc)} × ${mm(w.szerokosc)} × ${mm(w.glebokosc)}.
       ${p.korekta.zdjecie ? `${p.korekta.otwor_otwarty ? 'Zdjęcie referencyjne otworu' : p.korekta.zdobiona_strona ? 'Zdjęcie zdobionej strony' : 'Zdjęcie spodu'}: ${esc(p.korekta.zdjecie)}.` : ''}</p>
    <div class="dok__pliki">
      <a href="${esc(p.obrazy[0].src)}" target="_blank" rel="noopener">Porównanie przed i po korekcie</a>
      <a href="${esc(p.korekta.metadane)}" target="_blank" rel="noopener">Metadane korekty (JSON)</a>
      <a href="${esc(o.model)}" download>Model GLB</a>
    </div>`;
  return `
    <p class="dok__wstep">Wyniki pomiarów wykonanych na modelu po opracowaniu (${esc(p.data_opracowania)}).
       Jednostką geometrii jest metr.</p>
    <h3 class="etykieta">Wymiary i skala</h3>
    <table><tbody>
      <tr><th>Wymiary modelu (wys. × szer. × gł.)</th><td>${mm(w.wysokosc)} × ${mm(w.szerokosc)} × ${mm(w.glebokosc)}</td></tr>
      <tr><th>Wymiary według karty</th><td>${esc(o.wymiary)}</td></tr>
      <tr><th>Skalowanie</th><td>${esc(p.skala)}</td></tr>
    </tbody></table>
    <h3 class="etykieta">Rejestracja fotograficzna</h3>
    <table><tbody>
      <tr><th>Aparat i obiektyw</th><td>${esc(p.sprzet)}</td></tr>
      <tr><th>Zdjęcia</th><td>${liczba(p.zdjecia.uzyte)} użytych w rekonstrukcji z ${liczba(p.zdjecia.lacznie)} · kadry kalibracyjne: ${esc(p.zdjecia.kalibracyjne)}</td></tr>
      <tr><th>Maskowanie tła</th><td>${p.maski ? 'tak — maski AI' : 'nie stosowano'}</td></tr>
      <tr><th>Oprogramowanie</th><td>${esc(p.oprogramowanie)}</td></tr>
    </tbody></table>
    <h3 class="etykieta">Chmura punktów XYZRGB</h3>
    <table><tbody>
      <tr><th>Liczba punktów</th><td>${liczba(c.punkty)} (barwa RGB dla każdego punktu) ${wynik(c.kontrola_ok)}</td></tr>
      ${c.strefy.map(s => `<tr><th>${esc(s.name)}</th><td>mediana odstępu ${liczba(s.median_mm, 3)} mm · P95 ${liczba(s.p95_mm, 3)} mm</td></tr>`).join('')}
    </tbody></table>
    <h3 class="etykieta">Modele</h3>
    <table><tbody>
      <tr><th>Model archiwalny (OBJ)</th><td>${liczba(p.highpoly.trojkaty)} trójkątów · tekstura ${esc(p.highpoly.tekstura)}</td></tr>
      <tr><th>Eksport geometrii (STL)</th><td>${liczba(p.stl.trojkaty)} trójkątów ${wynik(p.stl.zgodny)}</td></tr>
      <tr><th>Model użytkowy (GLB)</th><td>${liczba(p.glb.trojkaty)} trójkątów · ${liczba(p.glb.mb, 1)} MB ${wynik(p.glb.mb <= 50)}</td></tr>
      ${d ? `<tr><th>Odchyłka modelu użytkowego od archiwalnego</th><td>mediana ${liczba(d.median_mm, 3)} mm · P95 ${liczba(d.p95_mm, 3)} mm · maks. ${liczba(d.max_mm, 2)} mm<br>
          ${liczba(d.within_tol_pct, 1)}% powierzchni w tolerancji ${liczba(d.tol_mm, 0)} mm ${wynik(d.within_tol_pct >= 95)}</td></tr>` : ''}
    </tbody></table>
    ${p.obrazy?.length ? `<h3 class="etykieta">Materiały kontrolne</h3><div class="dok__galeria">
      ${p.obrazy.map(im => `<figure><a href="${esc(im.src)}" target="_blank" rel="noopener"><img src="${esc(im.src)}" alt="${esc(im.opis)}" loading="lazy"></a><figcaption>${esc(im.opis)}</figcaption></figure>`).join('')}
    </div>` : ''}
    <h3 class="etykieta">Pliki dokumentacji</h3>
    ${p.korekta ? `<p>${p.korekta.zdjecie ? `${p.korekta.otwor_otwarty ? 'Zdjęcie referencyjne otworu' : p.korekta.zdobiona_strona ? 'Zdjęcie zdobionej strony' : 'Zdjęcie użyte do korekty spodu'}: ${esc(p.korekta.zdjecie)}. ` : ''}Raport i metadane digitalizacji opisują rekonstrukcję sprzed korekty.</p>` : ''}
    <div class="dok__pliki">
      ${p.korekta ? `<a href="${esc(p.korekta.metadane)}" target="_blank" rel="noopener">Metadane korekty (JSON)</a>` : ''}
      ${pliki.raport ? `<a href="${esc(pliki.raport)}" target="_blank" rel="noopener">Raport kontroli jakości (HTML)</a>` : ''}
      ${pliki.metadane ? `<a href="${esc(pliki.metadane)}" target="_blank" rel="noopener">Metadane digitalizacji (JSON)</a>` : ''}
      ${pliki.stan ? `<a href="${esc(pliki.stan)}" target="_blank" rel="noopener">Stan paczki (JSON)</a>` : ''}
      ${o.model ? `<a href="${esc(o.model)}" download>Model GLB</a>` : ''}
    </div>`;
}

/* ---------------- scena 3D ---------------- */
function zaladujScene(el, o) {
  const stan = el.querySelector('.scena__stan');
  let aktualna = true;
  let scena;
  const blad = komunikat => { stan.textContent = komunikat; };
  Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/environments/RoomEnvironment.js'),
  ]).then(([THREE, { OrbitControls }, { GLTFLoader }, { RoomEnvironment }]) => {
    if (aktualna) scena = utworzScene(el, o, { THREE, OrbitControls, GLTFLoader, RoomEnvironment }, blad);
  }).catch(() => {
    if (aktualna) blad('Podgląd modelu 3D jest niedostępny. Możesz skorzystać z obrazu i opisu obiektu.');
  });
  return { zwolnij() {
    aktualna = false;
    scena?.zwolnij();
  } };
}

function zwolnijModel(model) {
  model.traverse(n => {
    n.geometry?.dispose();
    if (n.material) [].concat(n.material).forEach(m => {
      Object.values(m).forEach(v => { if (v?.isTexture) v.dispose(); });
      m.dispose();
    });
  });
}

function utworzScene(el, o, { THREE, OrbitControls, GLTFLoader, RoomEnvironment }, ustawStan) {
  const rama = el.querySelector('.scena');
  const miniatura = rama.querySelector('img');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.9;
  const canvas = renderer.domElement;
  canvas.hidden = true;
  canvas.setAttribute('aria-hidden', 'true');
  rama.appendChild(canvas);
  canvas.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) event.stopImmediatePropagation();
  }, { capture: true });
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const otoczenie = new RoomEnvironment();
  const mapaSwiatla = pmrem.fromScene(otoczenie, 0.04);
  otoczenie.dispose();
  scene.environment = mapaSwiatla.texture;
  const klucz = new THREE.DirectionalLight(0xfff4e6, 1.2); klucz.position.set(1.5, 2.5, 2); scene.add(klucz);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.001, 50);
  const controls = new OrbitControls(camera, canvas);
  canvas.style.touchAction = 'pan-y pinch-zoom';
  const mniejRuchu = matchMedia('(prefers-reduced-motion: reduce)');
  controls.enableDamping = !mniejRuchu.matches;
  controls.dampingFactor = 0.08;
  controls.autoRotateSpeed = 1.2;

  el.insertAdjacentHTML('beforeend', `
    <div class="model__sterowanie" hidden>
      <div class="scena__pasek" role="group" aria-labelledby="model-ujecia">
        <p id="model-ujecia">Ujęcia modelu</p>
        <button type="button" data-v="przod">Przód</button><button type="button" data-v="bok">Bok</button>
        <button type="button" data-v="tyl">Tył</button><button type="button" data-v="gora">Góra</button>
        <button type="button" data-v="spod">Spód</button>
        <button type="button" data-a="obrot" aria-pressed="false">Automatyczny obrót</button>
      </div>
      <details class="scena__opcje">
        <summary>Obracanie, przesuwanie i przybliżanie</summary>
        <div class="scena__pasek" role="group" aria-labelledby="model-obrot">
          <p id="model-obrot">Obróć model</p>
          <button type="button" data-obrot="-1,0" aria-label="Obróć w lewo">W lewo</button>
          <button type="button" data-obrot="1,0" aria-label="Obróć w prawo">W prawo</button>
          <button type="button" data-obrot="0,-1" aria-label="Obróć w górę">W górę</button>
          <button type="button" data-obrot="0,1" aria-label="Obróć w dół">W dół</button>
        </div>
        <div class="scena__pasek" role="group" aria-labelledby="model-przesuniecie">
          <p id="model-przesuniecie">Przesuń model</p>
          <button type="button" data-pan="1,0" aria-label="Przesuń w lewo">W lewo</button>
          <button type="button" data-pan="-1,0" aria-label="Przesuń w prawo">W prawo</button>
          <button type="button" data-pan="0,-1" aria-label="Przesuń w górę">W górę</button>
          <button type="button" data-pan="0,1" aria-label="Przesuń w dół">W dół</button>
        </div>
        <div class="scena__pasek" role="group" aria-labelledby="model-zoom">
          <p id="model-zoom">Skala i położenie</p>
          <button type="button" data-zoom="0.8">Przybliż</button>
          <button type="button" data-zoom="1.25">Oddal</button>
          <button type="button" data-a="reset">Przywróć widok</button>
        </div>
      </details>
    </div>`);

  const sterowanie = el.querySelector('.model__sterowanie');
  const bObrot = el.querySelector('[data-a="obrot"]');
  const srodek = new THREE.Vector3();
  let promien = 0.15, raf = 0, zywa = true, dostepny = true;

  function ustawObrot(wlaczony) {
    controls.autoRotate = wlaczony;
    bObrot.setAttribute('aria-pressed', String(wlaczony));
  }

  function zatrzymajRuch() {
    ustawObrot(false);
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = !mniejRuchu.matches;
  }

  function ustaw(v) {
    zatrzymajRuch();
    const dir = { przod: [0, 0.12, 1], bok: [1, 0.12, 0], tyl: [0, 0.12, -1], gora: [0, 1, 0.001], spod: [0, -1, 0.001] }[v];
    const polowaPola = THREE.MathUtils.degToRad(camera.fov / 2);
    const kat = Math.min(polowaPola, Math.atan(Math.tan(polowaPola) * camera.aspect));
    const d = promien / Math.sin(kat) * 1.05;
    camera.position.copy(srodek).add(new THREE.Vector3(...dir).normalize().multiplyScalar(d));
    controls.target.copy(srodek); controls.update();
  }
  el.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => ustaw(b.dataset.v)));
  bObrot.addEventListener('click', () => ustawObrot(!controls.autoRotate));
  el.querySelector('[data-a="reset"]').addEventListener('click', () => ustaw('przod'));
  mniejRuchu.addEventListener('change', zatrzymajRuch);

  el.querySelectorAll('[data-obrot]').forEach(b => b.addEventListener('click', () => {
    zatrzymajRuch();
    const [poziom, pion] = b.dataset.obrot.split(',').map(Number);
    const polozenie = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const krok = Math.PI / 18;
    polozenie.theta += poziom * krok;
    polozenie.phi += pion * krok;
    polozenie.makeSafe();
    camera.position.setFromSpherical(polozenie).add(controls.target);
    controls.update();
  }));
  el.querySelectorAll('[data-pan]').forEach(b => b.addEventListener('click', () => {
    zatrzymajRuch();
    const [poziom, pion] = b.dataset.pan.split(',').map(Number);
    const krok = camera.position.distanceTo(controls.target) * 0.07;
    const przesuniecie = new THREE.Vector3(poziom * krok, pion * krok, 0).applyQuaternion(camera.quaternion);
    camera.position.add(przesuniecie);
    controls.target.add(przesuniecie);
    controls.update();
  }));
  el.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
    zatrzymajRuch();
    const odleglosc = camera.position.clone().sub(controls.target);
    const nowa = THREE.MathUtils.clamp(odleglosc.length() * Number(b.dataset.zoom), controls.minDistance, controls.maxDistance);
    camera.position.copy(odleglosc.setLength(nowa)).add(controls.target);
    controls.update();
  }));

  function bladLadowania() {
    if (!zywa) return;
    dostepny = false;
    cancelAnimationFrame(raf);
    const stan = el.querySelector('.scena__stan');
    const przeniesFokus = sterowanie.contains(document.activeElement);
    canvas.hidden = sterowanie.hidden = true;
    if (miniatura) miniatura.hidden = false;
    ustawStan(location.protocol === 'file:'
      ? 'Nie udało się wczytać modelu. Aby go otworzyć, uruchom przeglądarkę modeli przez serwer lokalny.'
      : 'Nie udało się wyświetlić modelu 3D. Możesz skorzystać z obrazu i opisu obiektu.');
    if (przeniesFokus) {
      stan.tabIndex = -1;
      stan.focus();
    }
  }
  canvas.addEventListener('webglcontextlost', bladLadowania);

  new GLTFLoader().load(o.model, ({ scene: model }) => {
    if (!zywa || !dostepny) {
      zwolnijModel(model);
      return;
    }
    scene.add(model);
    const box = new THREE.Box3().setFromObject(model), roz = box.getSize(new THREE.Vector3());
    box.getCenter(srodek); promien = roz.length() / 2 || 0.15;
    camera.near = promien / 100; camera.far = promien * 100; camera.updateProjectionMatrix();
    controls.minDistance = promien * 0.6; controls.maxDistance = promien * 8;
    ustaw('przod');
    canvas.hidden = sterowanie.hidden = false;
    if (miniatura) miniatura.hidden = true;
    ustawStan(`Model 3D jest gotowy. Wymiary (wys. × szer. × gł.): ${liczba(roz.y * 1000, 1)} × ${liczba(roz.x * 1000, 1)} × ${liczba(roz.z * 1000, 1)} mm${o.uwaga_modelu ? '' : ' · skala 1:1'}.`);
    (function petla() {
      raf = requestAnimationFrame(petla);
      controls.update();
      renderer.render(scene, camera);
    })();
  }, undefined, bladLadowania);

  function rozmiar() {
    const w = rama.clientWidth, h = rama.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(rozmiar); ro.observe(rama); rozmiar();

  return { zwolnij() {
    zywa = false;
    cancelAnimationFrame(raf);
    ro.disconnect();
    mniejRuchu.removeEventListener('change', zatrzymajRuch);
    canvas.removeEventListener('webglcontextlost', bladLadowania);
    controls.dispose();
    zwolnijModel(scene);
    mapaSwiatla.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  } };
}

/* ---------------- o dokumentacji ---------------- */
function oProjekcie() {
  document.title = `O dokumentacji — ${nazwaProjektu}`;
  widok.innerHTML = `
    <div class="tekst">
      <div class="etykieta">${esc(nazwaProjektu)}</div>
      <h1>O dokumentacji</h1>
      <p>Obiekty sfotografowano aparatem Canon EOS R5 C z obiektywem makro 100 mm, na obrotowym stoliku, w kilku
         pierścieniach ujęć oraz w osobnej serii obejmującej spód. W każdej sesji wykonano kadry z przymiarem
         milimetrowym i wzornikiem barw.</p>
      <h2>Opracowanie</h2>
      <p>Rekonstrukcję wykonano w programie RealityScan 2.2 (fotogrametria wieloobrazowa), a modele opracowano
         w programie Blender 5.2. Skalę ustalono na podstawie przymiaru i sprawdzono z wymiarami z karty katalogowej.</p>
      <h2>Zawartość dokumentacji każdego obiektu</h2>
      <ul>
        <li>barwna chmura punktów XYZRGB (12 mln punktów),</li>
        <li>model archiwalny wysokiej rozdzielczości (OBJ) z teksturą 8192 × 8192 px,</li>
        <li>model użytkowy (GLB) do prezentacji, z mapami PBR,</li>
        <li>eksport geometrii (STL),</li>
        <li>raport kontroli jakości z pomiarami odstępu punktów i odchyłki modeli.</li>
      </ul>
      <p>Opisy obiektów pochodzą z kart katalogowych Kurii Biskupiej i Muzeum Diecezjalnego w Lublinie.</p>
    </div>`;
}

trasa();
