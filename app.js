import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const K = window.KATALOG || { obiekty: [] };
const OB = K.obiekty;
const widok = document.getElementById('widok');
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
  if (a === 'obiekt' && b) return obiekt(decodeURIComponent(b));
  if (a === 'o-projekcie') { document.querySelector('[data-nav="o-projekcie"]').setAttribute('aria-current', 'page'); return oProjekcie(); }
  document.querySelector('[data-nav="katalog"]').setAttribute('aria-current', 'page');
  katalog();
}
window.addEventListener('hashchange', () => { trasa(); window.scrollTo(0, 0); });

/* ---------------- katalog ---------------- */
function katalog() {
  const kat = ['Wszystkie', ...new Set(OB.map(o => o.kategoria))];
  const lista = OB.filter(o => filtr === 'Wszystkie' || o.kategoria === filtr);
  document.title = 'Zbiory w trzech wymiarach — Archidiecezja Lubelska';
  widok.innerHTML = `
    <section class="wstep">
      <div>
        <div class="etykieta">Kuria i Muzeum Diecezjalne w Lublinie</div>
        <h1>Ceramika huculska i rzeźba sakralna ze zbiorów lubelskich</h1>
      </div>
      <div>
        <p>Katalog obiektów udokumentowanych metodą fotogrametrii. Każdy obiekt opisano według karty katalogowej;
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
      ${kat.map(k => `<button type="button" data-k="${esc(k)}" aria-pressed="${k === filtr}">${esc(k)}<span class="filtry__licz">${k === 'Wszystkie' ? OB.length : OB.filter(o => o.kategoria === k).length}</span></button>`).join('')}
    </div>
    <section class="siatka">
      ${lista.map(o => `
        <a class="karta" href="#/obiekt/${o.slug}">
          <div class="karta__obraz">
            ${o.miniatura ? `<img src="${esc(o.miniatura)}" alt="${esc(o.okreslenie)}" loading="lazy">` : ''}
          </div>
          <div class="karta__syg">${esc(o.sygnatura)}</div>
          <div class="karta__tytul">${esc(o.okreslenie)}</div>
          <div class="karta__data">${esc(o.czas)}</div>
        </a>`).join('')}
    </section>`;
  widok.querySelectorAll('.filtry button').forEach(b => b.addEventListener('click', () => { filtr = b.dataset.k; katalog(); }));
}

/* ---------------- obiekt ---------------- */
function obiekt(slug) {
  const i = OB.findIndex(o => o.slug === slug);
  if (i < 0) { widok.innerHTML = `<div class="tekst"><h1>Nie znaleziono obiektu</h1><p><a href="#/">Powrót do katalogu</a></p></div>`; return; }
  const o = OB[i], pop = OB[(i - 1 + OB.length) % OB.length], nast = OB[(i + 1) % OB.length];
  document.title = `${o.okreslenie} (${o.sygnatura}) — Zbiory w trzech wymiarach`;
  const pola = [['Styl', o.styl], ['Materiał i technika', o.material], ['Wymiary', o.wymiary], ['Czas powstania', o.czas],
                ['Miejscowość', o.miejscowosc], ['Miejsce przechowywania', o.miejsce_przechowywania], ['Właściciel', o.wlasciciel]]
               .filter(([, v]) => v);
  widok.innerHTML = `
    <div class="okruchy">
      <a href="#/">← Katalog</a>
      <div class="okruchy__nast">
        <a href="#/obiekt/${pop.slug}">Poprzedni: ${esc(pop.sygnatura)}</a>
        <a href="#/obiekt/${nast.slug}">Następny: ${esc(nast.sygnatura)}</a>
      </div>
    </div>
    <article class="obiekt">
      <div class="scena" id="scena">
        ${o.model ? `<div class="scena__stan" id="scena-stan">Wczytywanie modelu…</div>`
                  : (o.miniatura ? `<img class="scena__foto" src="${esc(o.miniatura)}" alt="${esc(o.okreslenie)}">` : '')}
        ${o.model ? '' : `<div class="scena__uwaga">Fotografia dokumentacyjna · model trójwymiarowy w opracowaniu</div>`}
      </div>
      <div class="opis">
        <div class="opis__syg etykieta">${esc(o.sygnatura)} · ${esc(o.kategoria)}</div>
        <h1>${esc(o.okreslenie)}</h1>
        <p class="opis__podtytul">${esc(o.czas)}</p>
        ${o.highpoly_bez_stolu ? `<p class="opis__stan">HighPoly po usunięciu stołu · ${liczba(o.highpoly_bez_stolu.trojkaty)} trójkątów. <a href="porownanie.html#${esc(o.slug)}">Porównaj z LowPoly</a> · <a href="${esc(o.highpoly_bez_stolu.spod)}">Zobacz spód HighPoly</a>.</p>` : ''}
        ${o.highpoly_rekonstrukcja ? `<p class="opis__stan">HighPoly po ponownej rekonstrukcji · ${liczba(o.highpoly_rekonstrukcja.trojkaty)} trójkątów. <a href="porownanie.html#${esc(o.slug)}">Porównaj z LowPoly</a> · <a href="${esc(o.highpoly_rekonstrukcja.spod)}">Zobacz spód HighPoly</a>.</p>` : ''}
        ${o.uwaga_modelu ? `<p class="opis__stan">${esc(o.uwaga_modelu)}</p>` : ''}
        <table class="metryka"><tbody>
          ${pola.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}
        </tbody></table>
        ${o.opis ? `<h2>Opis</h2><p>${esc(o.opis)}</p>` : ''}
        ${o.historia ? `<h2>Historia</h2><p>${esc(o.historia)}</p>` : ''}
        ${o.stan ? `<h2>Stan zachowania</h2><p class="opis__stan">${esc(o.stan)}</p>` : ''}
        <button class="przycisk" type="button" id="pokaz-dok" aria-expanded="false" aria-controls="dok">
          <span class="przycisk__znak">+</span> Dokumentacja techniczna digitalizacji
        </button>
        <section class="dok" id="dok" hidden>${dokumentacja(o)}</section>
      </div>
    </article>`;
  const btn = document.getElementById('pokaz-dok'), dok = document.getElementById('dok');
  btn.addEventListener('click', () => {
    const otw = dok.hidden; dok.hidden = !otw; btn.setAttribute('aria-expanded', String(otw));
    btn.querySelector('.przycisk__znak').textContent = otw ? '−' : '+';
    if (otw) dok.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  if (o.model) scena3d = utworzScene(document.getElementById('scena'), o);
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
function utworzScene(el, o) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.9;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const klucz = new THREE.DirectionalLight(0xfff4e6, 1.2); klucz.position.set(1.5, 2.5, 2); scene.add(klucz);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.001, 50);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.autoRotateSpeed = 1.2;

  el.insertAdjacentHTML('beforeend', `
    <div class="scena__pasek" role="toolbar" aria-label="Widok modelu">
      <button type="button" data-v="przod">Przód</button><button type="button" data-v="bok">Bok</button>
      <button type="button" data-v="tyl">Tył</button><button type="button" data-v="gora">Góra</button>
      <button type="button" data-v="spod">Spód</button>
      <span class="odstep"></span>
      <button type="button" data-a="obrot" aria-pressed="false">Obrót</button>
    </div>
    <div class="scena__info"><span id="scena-wym"></span><span>Przeciągnij, aby obrócić · kółko: przybliżenie</span></div>`);

  let srodek = new THREE.Vector3(), promien = 0.15, model = null, raf = 0, zywa = true;
  function ustaw(v) {
    const dir = { przod: [0, 0.12, 1], bok: [1, 0.12, 0], tyl: [0, 0.12, -1], gora: [0, 1, 0.001], spod: [0, -1, 0.001] }[v];
    const d = promien / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.05;
    camera.position.copy(srodek).add(new THREE.Vector3(...dir).normalize().multiplyScalar(d));
    controls.target.copy(srodek); controls.update();
  }
  el.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => ustaw(b.dataset.v)));
  const bObrot = el.querySelector('[data-a="obrot"]');
  bObrot.addEventListener('click', () => { controls.autoRotate = !controls.autoRotate; bObrot.setAttribute('aria-pressed', String(controls.autoRotate)); });

  new GLTFLoader().load(o.model, g => {
    if (!zywa) return;
    model = g.scene; scene.add(model);
    const box = new THREE.Box3().setFromObject(model), roz = box.getSize(new THREE.Vector3());
    box.getCenter(srodek); promien = roz.length() / 2;
    camera.near = promien / 100; camera.far = promien * 100; camera.updateProjectionMatrix();
    controls.minDistance = promien * 0.6; controls.maxDistance = promien * 8;
    ustaw('przod');
    document.getElementById('scena-stan')?.remove();
    document.getElementById('scena-wym').textContent =
      `${liczba(roz.y * 1000, 1)} × ${liczba(roz.x * 1000, 1)} × ${liczba(roz.z * 1000, 1)} mm${o.uwaga_modelu ? '' : ' · skala 1:1'}`;
  }, undefined, () => {
    const s = document.getElementById('scena-stan');
    if (s) s.textContent = location.protocol === 'file:'
      ? 'Nie udało się wczytać modelu (uruchom przeglądarkę przez serwer lokalny).'
      : 'Nie udało się wczytać modelu. Odśwież stronę lub spróbuj ponownie później.';
  });

  function rozmiar() {
    const w = el.clientWidth, h = el.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(rozmiar); ro.observe(el); rozmiar();
  (function petla() { if (!zywa) return; raf = requestAnimationFrame(petla); controls.update(); renderer.render(scene, camera); })();

  return { zwolnij() {
    zywa = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
    scene.traverse(n => { if (n.geometry) n.geometry.dispose(); if (n.material) [].concat(n.material).forEach(m => { Object.values(m).forEach(v => v?.isTexture && v.dispose()); m.dispose(); }); });
    pmrem.dispose(); renderer.dispose();
  } };
}

/* ---------------- o dokumentacji ---------------- */
function oProjekcie() {
  document.title = 'O dokumentacji — Zbiory w trzech wymiarach';
  widok.innerHTML = `
    <div class="tekst">
      <div class="etykieta">Zbiory w trzech wymiarach</div>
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
