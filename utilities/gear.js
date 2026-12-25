// The aliases and search normalization follow the ticket form. Only the local catalog is used.
(() => {
  'use strict';
  const categories={combat:'Боевая',combined:'Комбинированная',scientist:'Научная',assault_rifle:'Автомат',submachine_gun:'ПП',sniper_rifle:'Снайперская',shotgun_rifle:'Дробовик',heavy:'Тяжёлое',machine_gun:'Пулемёт'};
  const synonyms={
   'Бронекостюм «Центурион»':['цента','цент','центур','сентурион','сенду','ценду','sendu','senduion','sendurion','senturion','centa','centurion','tsenturion'],
   'Бронескелет «Альбатрос-Штурмовик»':['штурма','штурм','штурмовик','альба штурма'],
   'Бронескелет «Альбатрос-Перехватчик»':['перехватка','перехват','перехватчик'],
   'Экзоброня JD ZIVCAS 2A':['зивкас','зевкас','зивка'],
   'Экзоброня «Гектор»':['гек','gektor'],
   'Сверхтяжелый бронекостюм «Вождь»':['вождь','вожак'],
   'SBA TANK':['сба','танк'],
   'MK47 Mutant':['мутант','мк47','мк47 мутант'],
   'AAC Honey Badger':['медоед','хани баджер','хани'],
   'TDI KRISS Vector':['вектор','крисс вектор'],
   'SA-58 CTC':['стс','стц','са58','са58стс'],
   'FN SCAR SSR':['сср','сскар','скар сср','ссрка'],
   'McMillan CS5':['макмилан','макмиллан','макмилан кс5'],
   'Cheytac M300':['чейтак','чейтак м300','четак','м300'],
   'WA2000':['ва2000'], 'MG 3':['мг3'], 'LR-300':['лр300'], 'PzB 38':['пзб38'],
   'Винтовка Гаусса':['гаусс','гаус','гаусска'],'ВССК «Выхлоп»':['выхлоп'],
   'СР-3М':['срка','ср3','sr3m'],'АШ-12':['ашка','аш12','ash12'],'HK MP7A2':['мп7'],'KS-1':['кс1']
  };
  const clean=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]/g,'');
  const latin=s=>[...s].map(ch=>({ж:'zh',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ю:'yu',я:'ya',ь:'',ъ:'',ы:'y',э:'e'}[ch]??'abvgdezijklmnoprstuf'['абвгдезийклмнопрстуф'.indexOf(ch)]??ch)).join('');
  const keys=s=>[...s].map(ch=>'йцукенгшщзхъфывапролджэячсмитьбю'["qwertyuiop[]asdfghjkl;'zxcvbnm,.".indexOf(ch)]||ch).join('');
  const plus=/\s*\+\s*(\d{0,2})\s*$/;

  const cache = new Map(), bindings = new WeakMap();
  function models(kind) {
    if (!cache.has(kind)) {
      cache.set(kind, gearCatalog[kind].map(([name,en,type]) => {
        const parts = [name, en, ...(synonyms[name] || []), ...name.split(/[\s«»]+/),
          ...en.split(' '), name.match(/«([^»]+)»/)?.[1] || ''];
        const terms = new Set();
        for (const part of parts) {
          const t = clean(part);
          if (!t) continue;
          terms.add(t);
          terms.add(latin(t));
          terms.add(t.replace(/^hk/,'хк').replace(/^m/,'м').replace(/^ak/,'ак'));
        }
        return {name, type, terms: [...terms].filter(Boolean)};
      }));
    }
    return cache.get(kind);
  }

  // Match literal pieces in order. A '%' never becomes a regular expression.
  function score(term, parts) {
    let end = 0, first = -1;
    for (const part of parts) {
      const start = term.indexOf(part, end);
      if (start < 0) return Infinity;
      if (first < 0) first = start;
      end = start + part.length;
    }
    if (first === 0) return end === term.length ? 0 : 10;
    return 50 + first;
  }
  function search(kind, raw) {
    const source = models(kind);
    const parts = raw.split('%').map(clean).filter(Boolean);
    if (!parts.length) return raw.includes('%') ? source : [];
    const patterns = [parts];
    const transliterated = parts.map(latin).filter(Boolean);
    if (transliterated.length && transliterated.join() !== parts.join()) patterns.push(transliterated);
    function ranked() {
      const result = [];
      for (const m of source) {
        let rank = Infinity;
        for (const term of m.terms) {
          for (let j = 0; j < patterns.length; j++) {
            rank = Math.min(rank, score(term, patterns[j]) + 3*j);
          }
        }
        if (rank < Infinity) result.push({rank, m});
      }
      return result.sort((a,b) => a.rank-b.rank || a.m.name.length-b.m.name.length ||
        a.m.name.localeCompare(b.m.name,'ru')).map(x => x.m);
    }
    const matches = ranked();
    if (matches.length || !/[a-z]/.test(raw)) return matches;
    const corrected = raw.split('%').map(keys).map(clean).filter(Boolean);
    if (!corrected.length) return [];
    patterns.push(corrected);
    return ranked();
  }

  // One popup, even when the roster is repainted. Keep it inside the current modal.
  const list = document.createElement('div');
  list.className = 'roster-gear';
  list.id = 'roster-gear-menu';
  list.setAttribute('role','listbox');
  list.hidden = true;
  let input = null, items = [], cursor = -1, choosing = false;
  function hide() {
    if (!input) return;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    input.removeAttribute('aria-controls');
    list.hidden = true;
    input = null;
    items = [];
    cursor = -1;
    watch.disconnect();
  }
  const watch = new MutationObserver(() => {
    if (input && !input.isConnected) hide();
  });
  function position() {
    if (!input) return;
    const r = input.getBoundingClientRect();
    const v = window.visualViewport;
    const x = v?.offsetLeft || 0, y = v?.offsetTop || 0;
    const width = v?.width || innerWidth, height = v?.height || innerHeight;
    const below = y + height - r.bottom - 10, above = r.top - y - 10;
    const up = below < Math.min(items.length*53 + 4,256) && above > below;
    const w = Math.min(width-16, Math.max(r.width, 340));
    list.style.width = w + 'px';
    list.style.left = Math.max(x+8, Math.min(r.left, x+width-w-8)) + 'px';
    list.style.maxHeight = Math.max(0, Math.min(256,up ? above : below)) + 'px';
    list.style.top = (up ? r.top-3-list.offsetHeight : r.bottom+3) + 'px';
    list.classList.toggle('above',up);
  }
  window.addEventListener('resize',position);
  window.addEventListener('scroll',e => { if (e.target !== list) position() },true);
  window.visualViewport?.addEventListener('resize',position);
  window.visualViewport?.addEventListener('scroll',position);

  function show(field) {
    if (choosing || field !== document.activeElement) return;
    hide();
    const kind = bindings.get(field);
    const raw = field.value.replace(plus,'').trim().toLowerCase();
    if (!raw || models(kind).some(m=>m.name.toLowerCase()===raw)) return;
    items = search(kind,raw);
    if (!items.length) return;
    input = field;
    const panel = input.closest('dialog') || document.body;
    if (list.parentNode !== panel) panel.append(list);
    list.setAttribute('aria-label',kind === 'armor' ? 'Броня' : 'Оружие');
    list.replaceChildren(...items.map(({name,type},i) => {
      const option = document.createElement('div');
      option.id = 'gear-option-' + i;
      option.dataset.index = i;
      option.setAttribute('role','option');
      option.setAttribute('aria-selected','false');
      const label = document.createElement('span'), tag = document.createElement('small');
      label.textContent = name;
      tag.textContent = categories[type];
      option.append(label,tag);
      return option;
    }));
    input.setAttribute('aria-controls',list.id);
    input.setAttribute('aria-expanded','true');
    list.hidden = false;
    list.scrollTop = 0;
    position();
    watch.observe(document.body,{subtree:true,childList:true});
  }
  function activate(i) {
    if (cursor >= 0) list.children[cursor].setAttribute('aria-selected','false');
    cursor = i;
    const option = list.children[i];
    option.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',option.id);
    if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
    else if (option.offsetTop+option.offsetHeight > list.scrollTop+list.clientHeight) {
      list.scrollTop = option.offsetTop+option.offsetHeight-list.clientHeight;
    }
  }
  function choose(i) {
    if (!input || !items[i]) return;
    const field = input, suffix = field.value.match(plus);
    const value = items[i].name + (suffix ? ' +'+suffix[1] : '');
    hide();
    choosing = true;
    try {
      field.value = value;
      field.focus({preventScroll:true});
      field.setSelectionRange(value.length,value.length);
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.dispatchEvent(new Event('change',{bubbles:true}));
    } finally { choosing = false }
  }
  list.addEventListener('mousedown',e=>e.preventDefault());
  list.addEventListener('click',e=>{
    const option = e.target.closest('[role=option]');
    if (option) choose(Number(option.dataset.index));
  });
  function onKey(e) {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || input !== e.target) return;
    if (!['ArrowDown','ArrowUp','Escape','Enter'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key==='Escape') return hide();
    if (e.key==='Enter') return choose(Math.max(0,cursor));
    const delta = e.key==='ArrowDown' ? 1 : -1;
    activate(cursor < 0 ? (delta > 0 ? 0 : items.length-1) : (cursor+delta+items.length)%items.length);
  }
  window.bindRosterGear = (field,kind) => {
    if (!field || !['gun','armor'].includes(kind) || typeof gearCatalog === 'undefined') return;
    const bound = bindings.has(field);
    bindings.set(field,kind);
    if (bound) return;
    field.autocomplete = 'off';
    field.setAttribute('role','combobox');
    field.setAttribute('aria-autocomplete','list');
    field.setAttribute('aria-expanded','false');
    field.addEventListener('keydown',onKey,true);
    field.addEventListener('input',e=>{ if (!e.isComposing) show(field) });
    field.addEventListener('click',()=>show(field));
    field.addEventListener('blur',()=>{ if (input===field) hide() },true);
  };
})();
