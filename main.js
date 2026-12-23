/* ---- Fill these in. Anything left empty is not shown on the page. ---- */
const CONTACT = {
  phone: '+91 63827 66691',
  whatsapp: '916382766691',  // digits only, with country code
  email: 'kdayalishwar@gmail.com',
  linkedin: ''   // full link, starting with https://
};

{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  root.classList.add('js');

  /* Contact */
  const links = [
    CONTACT.phone && ['tel:' + CONTACT.phone.replace(/[^+\d]/g, ''), CONTACT.phone],
    CONTACT.whatsapp && ['https://wa.me/' + CONTACT.whatsapp.replace(/\D/g, ''), 'WhatsApp'],
    CONTACT.email && ['mailto:' + CONTACT.email, CONTACT.email],
    CONTACT.linkedin && [CONTACT.linkedin, 'LinkedIn']
  ].filter(Boolean);
  const link = ([href, text], cls) => Object.assign(document.createElement('a'), { href, textContent: text, className: cls });
  $('[data-contact=buttons]').append(...links.map((l, i) => link(l, i ? 'btn line' : 'btn')));
  $('[data-contact=list]').append(...links.map(l => { const li = document.createElement('li'); li.append(link(l, '')); return li; }));

  /* 3D journey: one entry per .step in the page. sx moves the vehicle left (+) or right (-); tall overrides the camera on phones. */
  const STEPS = [
    { v: 'ftl', mode: 'road', speed: 15, cam: [17, 1.5, 9.5], look: [4.5, 2.7, 0], sx: .15, sy: .09, tall: { cam: [17, 2.5, 20], look: [-.2, 2.1, 0], sy: .27 } },
    { v: 'ftl', mode: 'road', speed: 19, cam: [15, 2.6, 26], look: [-.4, 2, 0], sx: -.2 },
    { v: 'ptl', mode: 'road', speed: 16, cam: [8, 2.4, 20], look: [-.2, 2, 0], sx: -.2 },
    { v: 'oem', mode: 'road', speed: 16, cam: [16, 3.8, 28], look: [-.4, 2.3, 0], sx: -.2 },
    { v: 'van', mode: 'road', speed: 21, cam: [9, 1.7, 11.5], look: [0, 1.4, 0], sx: -.21 },
    { v: 't20', mode: 'road', speed: 17, cam: [14, 1.6, 16], look: [-.3, 1.9, 0], sx: -.21 },
    { v: 't40', mode: 'road', speed: 17, cam: [19, 4.6, 24], look: [-.4, 2, 0], sx: -.2 },
    { v: 'train', mode: 'rail', speed: 24, cam: [41, 3.4, 25], look: [12, 2.2, 0], sx: -.16 },
    { v: 'plane', mode: 'air', speed: 55, cam: [31, 21, 33], look: [-1, 4.6, 0], sx: -.17 },
    { v: 'ship', mode: 'sea', speed: 6, cam: [40, 13, 66], look: [3, 4.4, 0], sx: -.16 }
  ];
  const stepEls = $$('.step');
  const progress = () => {
    for (let i = stepEls.length - 1; i >= 0; i--) {
      const r = stepEls[i].getBoundingClientRect();
      if (r.top <= 0 || i === 0) return Math.min(STEPS.length - .7, i + Math.max(0, Math.min(1, -r.top / r.height)));
    }
  };
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches, stage;
  const btn = $('#pause');
  const showPause = () => { root.classList.toggle('motion-off', paused); btn.textContent = paused ? 'Play motion' : 'Pause motion'; start(); stage?.wakeUp(); };
  btn.addEventListener('click', () => { paused = !paused; showPause(); });
  startScene($('#stage'), STEPS, { paused: () => paused, progress }).then(s => { stage = window.stage = s; })
    .catch(e => { console.warn('3D scene unavailable, showing the plain background.', e); root.classList.add('no3d'); });

  /* Reveal on scroll, and mark the current section in the menu */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12%' });
  $$('.rise').forEach(e => io.observe(e));
  const navs = $$('.top nav a'), secs = navs.map(a => $(a.hash));
  const onScroll = () => {
    const max = root.scrollHeight - innerHeight;
    let cur = secs.findLastIndex(s => s.getBoundingClientRect().top < innerHeight * .4);
    if (scrollY >= max - 4) cur = secs.length - 1;
    navs.forEach((a, i) => i === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    root.style.setProperty('--hero', Math.min(1, scrollY / innerHeight));
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* Route diagrams. nodes: [x, y, label, kind]; routes: [path, vehicle colour, mode, count, long?]
     mode: loop = drives round, shuttle = there and back, one = one way */
  const R = '#e2351f', Y = '#f4f6f6', B = '#7fb4d6', T = '#5c93b5', O = '#f08a72';
  const spokes = [[80, 75], [260, 50], [440, 75], [440, 300], [260, 325], [80, 300]];
  const METHODS = {
    hub: { name: 'Hub and spoke', nodes: [...spokes.map(([x, y], i) => [x, y, 'City ' + 'ABCDEF'[i], 'site']), [260, 188, 'Hub', 'hub']],
      routes: spokes.map(([x, y], i) => [`M${x} ${y}L260 188`, [Y, R, B, O, T, '#fff'][i], 'shuttle', 1]) },
    milk: { name: 'Milk run', nodes: [[90, 190, 'Plant', 'hub'], [200, 70, 'Supplier 1', 'site'], [410, 90, 'Supplier 2', 'site'], [430, 270, 'Supplier 3', 'site'], [240, 310, 'Supplier 4', 'site']],
      routes: [['M90 190Q110 70 200 70L370 70Q410 70 414 110L430 270Q430 310 390 310L240 310Q100 310 90 190', Y, 'loop', 2]] },
    mother: { name: 'Mother hub', nodes: [[60, 70, 'Branch', 'site'], [60, 300, 'Branch', 'site'], [160, 185, 'Mother hub', 'hub'], [360, 185, 'Mother hub', 'hub'], [460, 70, 'Branch', 'site'], [460, 300, 'Branch', 'site']],
      routes: [['M60 70L160 185', Y, 'shuttle', 1], ['M60 300L160 185', B, 'shuttle', 1], ['M160 185L360 185', R, 'shuttle', 1, 1], ['M360 185L460 70', O, 'shuttle', 1], ['M360 185L460 300', T, 'shuttle', 1]] },
    w2w: { name: 'Warehouse to warehouse', nodes: [[75, 250, 'Warehouse A', 'hub'], [445, 120, 'Warehouse B', 'hub']],
      routes: [['M75 250C200 250 170 120 270 150S350 120 445 120', R, 'shuttle', 2, 1]] },
    port: { name: 'Port movement', nodes: [[70, 190, 'Port', 'port'], [440, 90, 'Warehouse', 'hub'], [440, 290, 'Factory', 'hub']],
      routes: [['M70 190Q180 70 440 90', T, 'one', 2, 1], ['M440 290Q180 310 70 190', O, 'one', 2], ['M440 90L440 290', '#fff', 'one', 1]] },
    airimp: { name: 'Air import', nodes: [[60, 90, 'Airport', 'air'], [215, 90, 'Customs', 'site'], [300, 215, 'Local hub', 'hub'], [90, 300, 'Customer', 'home'], [300, 335, 'Customer', 'home'], [460, 280, 'Customer', 'home']],
      routes: [['M60 90L215 90L300 215', R, 'one', 1, 1], ['M300 215L90 300', Y, 'shuttle', 1], ['M300 215L300 335', Y, 'shuttle', 1], ['M300 215L460 280', Y, 'shuttle', 1]] }
  };
  const ICON = {
    site: '<rect x="-15" y="-12" width="30" height="24" rx="3" fill="#dfe5e7"/><path d="M-7 12V0H7V12" fill="#1a2329"/>',
    hub: '<path d="M-27 20V-9L0 -24L27 -9V20Z" fill="#dfe5e7"/><path d="M-19 20V0H-4V20ZM4 20V0H19V20Z" fill="#e2351f"/>',
    port: '<rect x="-29" y="-25" width="58" height="50" rx="8" fill="#dfe5e7"/><path d="M-12 18V-8M10 18V-8M-23 -8H23M-1 -19V-8M-1 -19L-21 -8M-1 -19L21 -8" stroke="#1a2329" stroke-width="3.500" fill="none"/>',
    air: '<rect x="-27" y="-25" width="54" height="50" rx="8" fill="#dfe5e7"/><path d="M0 -19Q4 -17 4 -8L20 4V9L4 4L3 13L8 17V20L0 18L-8 20V17L-3 13L-4 4L-20 9V4L-4 -8Q-4 -17 0 -19Z" fill="#1a2329"/>',
    home: '<path d="M-17 14V-3L0 -17L17 -3V14Z" fill="#e2351f"/><path d="M-5 14V1H5V14Z" fill="#fff"/>'
  };
  const map = $('#map');
  let movers = [], mapVisible = false, last = 0, clock = 0;

  const place = () => movers.forEach(m => {
    let p = (clock * m.v / m.len + m.phase) % (m.mode === 'shuttle' ? 2 : 1), back = p > 1;
    if (back) p = 2 - p;
    const s = p * m.len, a = m.path.getPointAtLength(Math.max(0, s - 1)), b = m.path.getPointAtLength(Math.min(m.len, s + 1));
    const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + (back ? 180 : 0);
    m.el.setAttribute('transform', `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${ang})`);
  });
  const show = key => {
    const m = METHODS[key];
    map.innerHTML = m.routes.map(r => `<path class="casing" d="${r[0]}"/>`).join('') + m.routes.map(r => `<path class="dash" d="${r[0]}"/>`).join('')
      + '<g id="movers"></g>' + m.nodes.map(([x, y, label, k]) => `<g transform="translate(${x} ${y})">${ICON[k]}<text y="${k === 'site' && y < 120 ? -20 : k === 'site' || k === 'home' ? 32 : 43}">${label}</text></g>`).join('');
    map.setAttribute('aria-label', `Route diagram: ${m.name}`);
    const dashes = [...map.querySelectorAll('.dash')], g = map.querySelector('#movers');
    movers = m.routes.flatMap(([, col, mode, n, long], i) => Array.from({ length: n }, (_, j) => {
      const L = long ? 34 : 22, el = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      el.innerHTML = `<rect x="${-L / 2 - 4}" y="-7" width="${L}" height="14" rx="1.500" fill="${col}"/><rect x="${L / 2 - 2}" y="-6.500" width="9" height="13" rx="2.500" fill="#f6f7f4"/><rect x="${L / 2 + 2}" y="-5" width="3" height="10" fill="#10171b"/>`;
      g.append(el);
      return { el, path: dashes[i], len: dashes[i].getTotalLength(), mode, v: long ? 46 : 58, phase: (j / n) * (mode === 'shuttle' ? 2 : 1) + .3 + i * .23 };
    }));
    $$('#picker button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === key));
    $$('#notes article').forEach(a => a.classList.toggle('on', a.dataset.m === key));
    map.classList.remove('swap'); void map.getBoundingClientRect(); map.classList.add('swap');
    place();
  };
  let raf = 0;
  const start = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(tick); };
  function tick(now) {
    if (paused || !mapVisible) return;
    clock += Math.min(.05, Math.max(0, now - last) / 1000); last = now;
    place(); raf = requestAnimationFrame(tick);
  }
  $('#picker').innerHTML = Object.entries(METHODS).map(([k, m]) => `<button type="button" data-k="${k}">${m.name}</button>`).join('');
  /* Scrolling walks through the methods. Each photo sweeps up over the one before it;
     the diagram and text change halfway. On very short screens the buttons do it instead. */
  const runner = $('#runner'), keys = Object.keys(METHODS), photos = $$('#notes .photo'), btns = $$('#picker button');
  const roomy = matchMedia('(min-height: 600px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let active = -1, shown = 0, glide = 0;
  const activate = i => {
    if (i === active) return;
    active = i; show(keys[i]);
    const row = $('#picker'); if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: btns[i].offsetLeft - 18, behavior: calm.matches ? 'auto' : 'smooth' });
  };
  const paint = p => {                                    // p = 0..6, whole number = method, last third = change
    const i = Math.min(keys.length - 1, Math.floor(p)), f = p - i;
    const t = i === keys.length - 1 ? 0 : Math.max(0, (f - .55) / .45), r = calm.matches ? Math.round(t) : t * t * (3 - 2 * t);
    photos.forEach((el, n) => { el.style.setProperty('--r', n <= i ? 1 : n === i + 1 ? r : 0); el.style.setProperty('--o', n === i ? r : n < i ? 1 : 0); });
    btns.forEach((el, n) => el.style.setProperty('--f', n === i ? Math.min(1, f) : 0));
    activate(r > .5 ? i + 1 : i);
  };
  const span = () => runner.offsetHeight - $('.split').offsetHeight;
  const target = () => Math.max(0, Math.min(keys.length - .001, (60 - runner.getBoundingClientRect().top) / span() * keys.length));
  const follow = () => {
    glide = 0; const goal = target(), gap = goal - shown;
    shown = calm.matches || Math.abs(gap) < .002 || Math.abs(gap) > 2 ? goal : shown + gap * .2;
    paint(shown); if (shown !== goal) glide = requestAnimationFrame(follow);
  };
  const onRun = () => { if (runner.classList.contains('live') && !glide) glide = requestAnimationFrame(follow); };
  const setMode = () => { runner.classList.toggle('live', roomy.matches); if (roomy.matches) { shown = target(); paint(shown); } else paint(Math.max(0, active)); };
  $('#picker').addEventListener('click', e => {
    const i = btns.indexOf(e.target.closest('button')); if (i < 0) return;
    if (!runner.classList.contains('live')) return paint(i);
    scrollTo({ top: scrollY + runner.getBoundingClientRect().top - 60 + (i + .25) / keys.length * span(), behavior: calm.matches ? 'auto' : 'smooth' });
  });
  $$('[data-method]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); if (!runner.classList.contains('live')) runner.scrollIntoView();
    btns[keys.indexOf(a.dataset.method)].click();
  }));
  roomy.addEventListener('change', setMode); addEventListener('scroll', onRun, { passive: true }); addEventListener('resize', onRun);
  setMode();
  new IntersectionObserver(([e]) => { mapVisible = e.isIntersecting; if (mapVisible) start(); }).observe(map);
  showPause();
}
