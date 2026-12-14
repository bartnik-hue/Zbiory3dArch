(() => {
  const element = (id) => document.getElementById(`porownywarka-${id}`);
  const data = Array.isArray(window.POROWNANIE) ? window.POROWNANIE : [];
  const descriptions = new Map((window.KATALOG?.obiekty || []).map(({ slug, opis }) => [slug, opis]));
  const bySlug = new Map(data.map((object, index) => [object.slug, index]));
  const search = element('szukaj');
  const list = element('lista');
  const zoom = element('zoom');
  let activeIndex = 0;
  let zoomButton;

  document.querySelector('.przejdz-do-tresci').addEventListener('click', (event) => {
    event.preventDefault();
    const main = document.getElementById('widok');
    main.focus({ preventScroll: true });
    main.scrollIntoView();
  });

  function normalize(value) {
    return value.toLocaleLowerCase('pl').normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('ł', 'l');
  }

  function filteredObjects() {
    const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    return data.filter((object) => {
      const match = normalize(`${object.sygnatura} ${object.nazwa} ${object.slug}`);
      return terms.every((term) => match.includes(term));
    });
  }

  function showList() {
    const results = filteredObjects();
    const entries = results.map((object) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${object.slug}`;
      const signature = document.createElement('strong');
      signature.textContent = object.sygnatura.replace(/^MAL\s+/i, '');
      const title = document.createElement('span');
      title.textContent = object.nazwa;
      link.append(signature, title);
      if (object === data[activeIndex]) link.setAttribute('aria-current', 'true');
      item.append(link);
      return item;
    });
    list.replaceChildren(...entries);
    element('liczba').textContent = results.length ? `Wyświetlane obiekty: ${results.length} z ${data.length}` : 'Brak pasujących obiektów';
  }

  function showPair(target, object, view) {
    const figures = [
      ['HighPoly', object.korektaHighPoly ? 'po korekcie' : '', view.highpoly],
      ['LowPoly', object.korekta ? 'po korekcie' : '', view.lowpoly],
    ]
      .map(([version, note, source]) => {
        const figure = document.createElement('figure');
        const caption = document.createElement('figcaption');
        caption.textContent = version;
        if (note) {
          const detail = document.createElement('span');
          detail.textContent = note;
          caption.append(detail);
        }
        const missing = () => {
          const error = document.createElement('p');
          error.className = 'porownywarka__brak';
          error.textContent = 'Render jest niedostępny';
          figure.append(error);
        };
        figure.append(caption);
        if (!source) {
          missing();
          return figure;
        }
        const image = document.createElement('img');
        image.alt = `${view.nazwa}: ${object.nazwa} (${object.sygnatura}), ${version}${note ? ` ${note}` : ''}`;
        image.decoding = 'async';
        image.addEventListener('error', () => {
          image.remove();
          missing();
        }, { once: true });
        image.src = source;
        figure.append(image);
        return figure;
      });
    target.replaceChildren(...figures);
  }

  function makeView(object, view) {
    const section = document.createElement('section');
    section.className = 'porownywarka__ujecie';
    const header = document.createElement('div');
    header.className = 'porownywarka__ujecie-naglowek';
    const heading = document.createElement('h3');
    heading.textContent = view.nazwa;
    const enlarge = document.createElement('button');
    enlarge.type = 'button';
    enlarge.textContent = 'Powiększ';
    enlarge.setAttribute('aria-label', `Powiększ oba rendery · ${view.nazwa}`);
    enlarge.addEventListener('click', () => {
      zoomButton = enlarge;
      element('zoom-tytul').textContent = `${object.sygnatura} · ${view.nazwa}`;
      showPair(element('zoom-para'), object, view);
      zoom.showModal();
    });
    header.append(heading, enlarge);
    const pair = document.createElement('div');
    pair.className = 'porownywarka__para';
    showPair(pair, object, view);
    section.append(header, pair);
    return section;
  }

  function showObject() {
    activeIndex = bySlug.get(location.hash.slice(1)) ?? 0;
    const object = data[activeIndex];
    element('sygnatura').textContent = object.sygnatura;
    element('tytul').textContent = object.nazwa;
    document.title = `${object.nazwa} (${object.sygnatura}) · Porównanie modeli 3D · Świątynie trzech obrządków`;
    const description = descriptions.get(object.slug);
    element('opis-katalogowy').textContent = description || '';
    element('opis-tekstowy').hidden = !description;
    element('opis-tekstowy').open = false;
    element('uwaga').textContent = object.uwaga || '';
    element('uwaga').hidden = !object.uwaga;
    element('model').href = `index.html#/obiekt/${object.slug}`;
    element('ujecia').replaceChildren(...object.widoki.map((view) => makeView(object, view)));
    element('poprzedni').disabled = activeIndex === 0;
    element('nastepny').disabled = activeIndex === data.length - 1;
    showList();
  }

  function move(direction) {
    const next = data[activeIndex + direction];
    if (next) location.hash = next.slug;
  }

  if (!data.length) {
    element('blad').textContent = 'Plik danych porównania jest niedostępny.';
    search.disabled = true;
    return;
  }
  element('blad').hidden = true;
  element('obiekt').hidden = false;
  showObject();
  search.addEventListener('input', showList);
  element('poprzedni').addEventListener('click', () => move(-1));
  element('nastepny').addEventListener('click', () => move(1));
  window.addEventListener('hashchange', () => {
    if (location.hash === '#widok') return;
    if (zoom.open) zoom.close();
    showObject();
    element('tytul').focus();
  });
  zoom.addEventListener('close', () => {
    element('zoom-para').replaceChildren();
    if (zoomButton?.isConnected) zoomButton.focus();
  });
})();
