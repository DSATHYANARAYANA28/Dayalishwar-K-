/* Real-time 3D scene behind the opening and the training journey.
   One stage, nine vehicles. Scrolling drives each one in, holds it, then sends it off. */
window.startScene = async function (canvas, steps, api) {
  const T = await import('three');
  const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  await Promise.race([document.fonts.load('700 100px "Barlow Condensed"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});

  const HAZE = 0x65747c;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new T.Scene();
  scene.fog = new T.Fog(HAZE, 34, 150);
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .5;
  const camera = new T.PerspectiveCamera(32, 1, .1, 700);
  const key = new T.DirectionalLight(0xdfeaf0, 2.2); key.position.set(10, 14, 12); scene.add(key);
  const rim = new T.DirectionalLight(0xb9d4e4, 3); rim.position.set(-14, 9, -12); scene.add(rim);

  /* ---------- materials and small helpers ---------- */
  const M = (color, roughness = .5, metalness = 0, extra) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const paint = c => new T.MeshPhysicalMaterial({ color: c, roughness: .32, metalness: .35, clearcoat: 1, clearcoatRoughness: .12 });
  const glow = (c, i) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
  const silver = paint(0xc3cbcf), white = paint(0xe9edee), red = paint(0xc52a1c), blue = paint(0x25506f), graphite = paint(0x353e44);
  const dark = M(0x111518, .6, .3), black = M(0x08090a, .85), chrome = M(0xc9d0d3, .22, 1), steel = M(0x59646a, .45, .7);
  const glass = new T.MeshPhysicalMaterial({ color: 0x0b1115, roughness: .06, metalness: .2, clearcoat: 1 });
  const head = glow(0xfff1d6, 6), amber = glow(0xff8a1f, 3), tail = glow(0xff2413, 4), strip = glow(0xdcecf5, 1.6);

  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
  const box = (w, h, d, m, x, y, z, r = .04) => mesh(r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new T.BoxGeometry(w, h, d), m, x, y, z);
  /* Side profile [x, y] pulled out to a width, centred on z */
  const profile = (pts, width, m, bevel = .07) => {
    const s = new T.Shape(), v = pts.map(p => new T.Vector2(...p)), n = v.length, round = bevel > .05 ? .2 : .03;
    v.forEach((c, i) => {                                 // soften every corner
      const a = v[(i + n - 1) % n], b = v[(i + 1) % n];
      const p = c.clone().lerp(a, Math.min(.45, round / c.distanceTo(a))), q = c.clone().lerp(b, Math.min(.45, round / c.distanceTo(b)));
      i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y); s.quadraticCurveTo(c.x, c.y, q.x, q.y);
    });
    s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 5 });
    g.translate(0, 0, -(width - bevel * 2) / 2);
    return new T.Mesh(g, m);
  };
  const haloTex = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.42)'); g.addColorStop(.5, 'rgba(255,255,255,.09)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  })();
  const halo = (c, size, x, y, z, o = 1) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, fog: false }));
    s.scale.setScalar(size); s.position.set(x, y, z); return s;
  };
  const instances = (geo, mat, spots) => {
    const im = new T.InstancedMesh(geo, mat, spots.length), m = new T.Matrix4();
    spots.forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(...p)));
    im.frustumCulled = false; return im;
  };

  /* ---------- vehicle parts ---------- */
  const wheels = [];
  const tyreG = new T.TorusGeometry(.38, .15, 12, 32), drumG = new T.CylinderGeometry(.36, .36, .3, 28).rotateX(Math.PI / 2), hubG = new T.CylinderGeometry(.12, .16, .36, 12).rotateX(Math.PI / 2);
  const boltG = new T.CylinderGeometry(.026, .026, .34, 6).rotateX(Math.PI / 2);
  const wheel = (x, z, r = .53) => {
    const g = new T.Group();
    [-.07, .07].forEach(o => g.add(mesh(tyreG, black, 0, 0, o)));
    g.add(mesh(drumG, steel), mesh(hubG, chrome));
    g.add(instances(boltG, chrome, Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4) * .24, Math.sin(i * Math.PI / 4) * .24, 0])));
    g.scale.setScalar(r / .53); g.position.set(x, r, z); wheels.push(g); return g;
  };
  const axle = (g, x, w = 2.2, r) => g.add(wheel(x, w / 2, r), wheel(x, -w / 2, r));

  const cab = (g, x, body) => {
    const c = new T.Group(); c.position.x = x;
    c.add(profile([[0, .75], [2.3, .62], [2.4, 1.3], [2.34, 1.95], [1.98, 3.2], [1.66, 3.62], [.9, 3.86], [0, 3.9]], 2.46, body, .1));
    const shield = box(.05, 1.22, 2.16, glass, 2.27, 2.62, 0, .02); shield.rotation.z = .285; c.add(shield);
    const visor = box(.36, .09, 2.3, dark, 2.18, 3.3, 0); visor.rotation.z = -.2; c.add(visor);
    [1, -1].forEach(s => {
      const win = profile([[1.0, 2.05], [2.16, 2.05], [1.88, 2.98], [1.0, 2.98]], .05, glass, .01); win.position.z = s * 1.235; c.add(win);
      c.add(box(.02, 2.5, .02, dark, .88, 2.05, s * 1.235, 0), box(.2, .05, .04, dark, 1.08, 1.82, s * 1.25, .01));
      c.add(box(.12, .62, .3, dark, 2.3, 2.62, s * 1.46), box(.05, .05, .36, dark, 2.24, 2.96, s * 1.33, 0));
      c.add(box(.12, .2, .5, head, 2.46, .98, s * .86, .05), box(.1, .05, .62, strip, 2.475, 1.16, s * .84, .02), box(.1, .1, .14, amber, 2.42, .98, s * 1.17, .03));
      c.add(halo(0xffe6bd, 3.6, 2.62, .98, s * .86, .85), box(.75, .16, .1, dark, 1.0, .55, s * 1.2), box(.7, .1, .1, steel, 1.0, .85, s * 1.24));
      const arch = mesh(new T.TorusGeometry(.62, .06, 8, 24, Math.PI), dark, 1.42, .56, s * 1.22); c.add(arch);
    });
    for (let i = 0; i < 6; i++) c.add(box(.06, .055, 1.55 - i * .05, i % 2 ? dark : chrome, 2.46 - i * .012, 1.22 + i * .125, 0, .015));
    c.add(box(.24, .42, 2.48, dark, 2.38, .56, 0, .09), box(.05, .05, 1.8, strip, 2.5, .72, 0, .02));
    c.add(instances(new T.BoxGeometry(.12, .06, .16), amber, [-.8, -.4, 0, .4, .8].map(z => [1.62, 3.76, z])));
    axle(c, 1.42); g.add(c); return c;
  };
  const tractor = (g, x, body) => {          // x = back of cab
    cab(g, x, body);
    g.add(box(3.7, .24, .95, dark, x - 1.1, .82, 0), box(1, .12, 1.1, steel, x - 1.45, 1.04, 0));
    [1, -1].forEach(s => g.add(mesh(new T.CylinderGeometry(.3, .3, 1.15, 20).rotateZ(Math.PI / 2), chrome, x - .5, .72, s * .92), box(.7, .06, .5, dark, x - 1.62, 1.14, s * 1.06)));
    axle(g, x - 1.62);
  };
  const container = (g, x, y, len, m, o = {}) => {        // x = centre, y = underside
    const h = o.h || 2.6, w = 2.44;
    g.add(box(len, h, w, m, x, y + h / 2, 0, .02));
    const n = Math.floor((len - .3) / .28), spots = [];
    for (let i = 0; i < n; i++) for (const s of [1, -1]) spots.push([x - len / 2 + .3 + i * .28, y + h / 2, s * w / 2]);
    g.add(instances(new T.BoxGeometry(.13, h - .36, .07), m, spots));
    const dk = steel;
    [1, -1].forEach(s => [y + .08, y + h - .08].forEach(yy => g.add(box(len, .14, .1, dk, x, yy, s * w / 2, 0))));
    [1, -1].forEach(s => [1, -1].forEach(e => g.add(box(.14, h, .14, dk, x + e * (len / 2 - .05), y + h / 2, s * (w / 2 - .02), 0))));
  };
  const bogie = (g, from, to, axles) => {                 // trailer chassis with rear axles
    [.55, -.55].forEach(z => g.add(box(to - from, .28, .16, dark, (from + to) / 2, 1.12, z, 0)));
    axles.forEach(x => axle(g, x));
    [.8, -.8].forEach(z => g.add(box(.12, .95, .12, steel, to - 2.9, .62, z, 0)));
    [1, -1].forEach(s => {
      g.add(box(.05, .16, .4, tail, from - .04, .98, s * .9, 0), halo(0xff2a18, 1.7, from - .15, .98, s * .9, .8));
      const k = Math.floor((to - from) / 1.9);
      g.add(instances(new T.BoxGeometry(.13, .06, .04), amber, Array.from({ length: k }, (_, i) => [from + .9 + i * 1.9, 1.12, s * 1.24])));
      g.add(box((to - from) * .34, .05, .04, steel, from + (to - from) * .56, .62, s * 1.15, 0), box((to - from) * .34, .05, .04, steel, from + (to - from) * .56, .85, s * 1.15, 0));
    });
  };
  const nameDecal = () => {
    const c = Object.assign(document.createElement('canvas'), { width: 2048, height: 380 }), x = c.getContext('2d');
    x.fillStyle = '#c52a1c'; x.fillRect(0, 300, 2048, 26);
    x.fillStyle = '#1a2126'; x.font = '700 300px "Barlow Condensed", sans-serif'; x.textBaseline = 'alphabetic'; x.fillText('DAYALISHWAR', 0, 262);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .4, side: T.DoubleSide });
  };
  const car = (g, x, y, body) => {
    const c = new T.Group(); c.position.set(x, y, 0); c.scale.setScalar(.92);
    c.add(profile([[-2.05, .35], [2.1, .32], [2.16, .62], [1.95, .82], [1.0, .95], [-1.6, 1.02], [-2.08, .92]], 1.78, body, .1));
    c.add(profile([[-1.5, .98], [1.05, .94], [.35, 1.42], [-.85, 1.46]], 1.52, glass, .08), box(1.15, .05, 1.35, body, -.24, 1.54, 0));
    [1, -1].forEach(s => c.add(box(.1, .1, .4, strip, 2.17, .68, s * .62), box(.08, .1, .4, tail, -2.12, .8, s * .62)));
    axle(c, 1.32, 1.6, .33); axle(c, -1.3, 1.6, .33); g.add(c);
  };

  const build = {
    ftl(g) {
      tractor(g, 5.2, silver);
      bogie(g, -8.2, 5, [-6.6, -5.3, -4]);
      g.add(box(13.4, 2.82, 2.5, white, -1.6, 2.68, 0, .06));
      [1, -1].forEach(s => {
        g.add(box(13.3, .05, .05, strip, -1.6, 4.07, s * 1.24, 0), box(13.3, .12, .06, steel, -1.6, 1.32, s * 1.24, 0));
        const d = mesh(new T.PlaneGeometry(9.6, 1.78), nameDecal(), -1.6, 2.72, s * 1.262); if (s < 0) d.rotation.y = Math.PI; g.add(d);
      });
    },
    ptl(g) {                                              // open side, several customers' goods
      cab(g, 2.6, red); g.add(box(7.4, .3, 1, dark, -.6, .85, 0)); axle(g, -2.6);
      const top = 3.75, x0 = -4.3, x1 = 2.45, L = x1 - x0, cx = (x0 + x1) / 2;
      g.add(box(L, .14, 2.46, dark, cx, 1.14, 0), box(L, .12, 2.46, white, cx, top, 0), box(L, top - 1.1, .08, graphite, cx, (top + 1.1) / 2, -1.19, 0), box(.1, top - 1.1, 2.46, white, x0, (top + 1.1) / 2, 0), box(.1, top - 1.1, 2.46, white, x1, (top + 1.1) / 2, 0), box(L, .04, .04, strip, cx, top - .1, 1.2, 0));
      const card = M(0xa97c50, .9), wrap = new T.MeshPhysicalMaterial({ color: 0x9fb4bf, roughness: .2, clearcoat: .8 }), wood = M(0x8b6a45, .9), drum = paint(0x1f5a80);
      [[-3.5, card, 1.7], [-2.2, wrap, 2.1], [-.9, 0, 0], [.4, wood, 1.35], [1.65, card, 2]].forEach(([x, m, h]) => {
        g.add(box(1.12, .13, 1.9, wood, x, 1.28, .1, 0));
        if (!m) [-.27, .27].forEach(a => [-.5, .1, .7].forEach(z => g.add(mesh(new T.CylinderGeometry(.26, .26, .92, 18), drum, x + a, 1.82, z), mesh(new T.CylinderGeometry(.27, .27, .05, 18), chrome, x + a, 2.0, z))));
        else { g.add(box(1.08, h, 1.85, m, x, 1.36 + h / 2, .1, .03)); for (let y = .5; y < h; y += .55) g.add(box(1.1, .03, 1.87, dark, x, 1.36 + y, .1, 0)); }
      });
      [1, -1].forEach(s => g.add(box(.05, .16, .35, tail, x0 - .06, .98, s * .9, 0), halo(0xff2a18, 1.6, x0 - .15, .98, s * .9, .8)));
    },
    oem(g) {
      tractor(g, 5.2, graphite); bogie(g, -8.4, 5, [-3.2, -1.9]);
      [1, -1].forEach(s => {
        const z = s * 1.18;
        g.add(box(13.4, .16, .12, steel, -1.7, 1.2, z, 0), box(15.2, .16, .12, steel, -.9, 3.05, z, 0), box(15.2, .04, .05, strip, -.9, 3.16, z, 0));
        [-8.3, -5.2, -2, 1.4, 4.7].forEach(x => g.add(box(.13, 1.9, .13, steel, x, 2.1, z, 0)));
        [[-6.75, .55], [-.3, -.55], [3.05, .5]].forEach(([x, a]) => { const b = box(.08, 3.3, .07, steel, x, 2.1, z, 0); b.rotation.z = a * 2; g.add(b); });
      });
      g.add(box(13.4, .06, 2.2, dark, -1.7, 1.24, 0, 0), box(15.2, .06, 2.2, dark, -.9, 3.08, 0, 0));
      [[-6.2, silver], [-1.8, red], [2.6, white]].forEach(([x, m]) => car(g, x, 1.26, m));
      [[-6.2, white], [-1.9, graphite], [2.4, red], [5.9, silver]].forEach(([x, m]) => car(g, x, 3.1, m));
    },
    van(g) {
      g.add(profile([[-2.9, .55], [2.85, .5], [2.95, 1.0], [2.72, 1.32], [1.95, 1.55], [1.05, 2.62], [.6, 2.78], [-2.75, 2.8], [-2.95, 2.5]], 2.05, white, .12));
      const w = box(.05, 1.32, 1.72, glass, 1.6, 2.1, 0, .02); w.rotation.z = .7; g.add(w);
      [1, -1].forEach(s => {
        const win = profile([[.35, 1.62], [1.72, 1.6], [.98, 2.45], [.35, 2.5]], .05, glass, .01); win.position.z = s * 1.03; g.add(win);
        g.add(box(.02, 2, .02, dark, .22, 1.7, s * 1.035, 0), box(.02, 2, .02, dark, -1.2, 1.7, s * 1.035, 0), box(2.7, .05, .03, dark, -1.3, 1.75, s * 1.04, 0), box(5.2, .2, .04, red, -.2, 1.12, s * 1.035, 0));
        g.add(box(.3, .2, .34, head, 2.8, 1.12, s * .78, .05), halo(0xffe6bd, 2.6, 3.05, 1.12, s * .78, .8), box(.1, .3, .22, dark, 1.5, 1.72, s * 1.2), box(.06, .5, .14, tail, -3.0, 1.35, s * .9), halo(0xff2a18, 1.4, -3.1, 1.35, s * .9, .7));
      });
      g.add(box(.18, .3, 1.95, dark, 2.95, .62, 0), box(.05, .12, 1.1, dark, 2.94, 1.02, 0), box(5.4, .16, 2.02, dark, 0, .5, 0));
      axle(g, 1.85, 1.86, .4); axle(g, -1.8, 1.86, .4);
    },
    t20(g) { tractor(g, 2.2, white); bogie(g, -5, 2, [-3.7, -2.4]); container(g, -1.6, 1.3, 6.06, red); },
    t40(g) { tractor(g, 5.2, red); bogie(g, -7.6, 5, [-6.4, -5.1, -3.8]); container(g, -1.5, 1.3, 12.19, blue, { h: 2.9 }); },
    train(g) {
      const loco = new T.Group(); loco.position.x = 13;
      loco.add(profile([[-8, 1.05], [7.6, 1.0], [8.0, 1.5], [7.7, 2.5], [6.7, 3.9], [6.1, 4.15], [-7.7, 4.15], [-8, 3.9]], 2.95, red, .14));
      const ws = box(.05, 1.3, 2.3, glass, 7.42, 3.2, 0, .02); ws.rotation.z = .62; loco.add(ws);
      [1, -1].forEach(s => {
        loco.add(box(15, .34, .05, white, -.3, 1.75, s * 1.47, 0), box(1, .75, .05, glass, 5.4, 3.2, s * 1.48, .02));
        loco.add(instances(new T.BoxGeometry(.1, 1.1, .06), dark, Array.from({ length: 34 }, (_, i) => [-6.8 + i * .22 + (i > 16 ? 1.2 : 0), 3.0, s * 1.46])));
        loco.add(box(.1, .22, .34, head, 7.98, 1.55, s * .95), halo(0xffe6bd, 3.6, 8.2, 1.55, s * .95, .85));
      });
      loco.add(box(16, .5, 2.4, dark, 0, .85, 0), box(3, .3, 1.6, steel, -3, 4.35, 0), box(3, .3, 1.6, steel, 2, 4.35, 0), halo(0xfff1d6, 2.2, 6.9, 4.1, 0, .8));
      [-5.6, -4.1, 4.1, 5.6].forEach(x => axle(loco, x, 1.7, .5)); g.add(loco);
      [[-2.6, blue, silver], [-16.4, red, graphite], [-30.2, white, blue]].forEach(([x, a, b]) => {
        g.add(box(13.4, .22, 2.4, dark, x, 1.02, 0), box(1, .16, .3, steel, x + 7, .85, 0));
        container(g, x + 3.2, 1.14, 6.06, a); container(g, x - 3.2, 1.14, 6.06, b);
        [-5, -3.6, 3.6, 5].forEach(d => axle(g, x + d, 1.7, .44));
      });
    },
    plane(g) {
      const R = 1.75, pts = [[-15, .12], [-13.4, .5], [-11, 1.02], [-8, 1.5], [-5, R], [8.5, R], [10.6, 1.6], [12.3, 1.18], [13.3, .68], [13.8, .02]];
      const body = new T.Mesh(new T.LatheGeometry(new T.SplineCurve(pts.map(([x, r]) => new T.Vector2(r, x))).getPoints(70), 48).rotateZ(-Math.PI / 2), white); g.add(body);
      const wing = (pts, m, th) => { const e = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: th, bevelEnabled: true, bevelSize: .1, bevelThickness: .08, bevelSegments: 3 }); return new T.Mesh(e, m); };
      [1, -1].forEach(s => {
        const w = wing([[4, 0], [-2.2, 0], [-7.2, 14], [-5.8, 14]], silver, .16); w.rotation.x = s * (Math.PI / 2 - .09); if (s > 0) w.position.y = -.75; else w.position.y = -.6; g.add(w);
        const t = wing([[-10.6, 0], [-13.6, 0], [-15.4, 5], [-14.3, 5]], silver, .08); t.rotation.x = s * (Math.PI / 2 - .1); t.position.y = .45; g.add(t);
        g.add(mesh(new T.CylinderGeometry(.82, .62, 3, 28).rotateZ(-Math.PI / 2), red, 1.9, -1.75, s * 4.6), mesh(new T.CylinderGeometry(.7, .7, .1, 28).rotateZ(-Math.PI / 2), black, 3.38, -1.75, s * 4.6), mesh(new T.TorusGeometry(.8, .06, 10, 28).rotateY(Math.PI / 2), chrome, 3.4, -1.75, s * 4.6), mesh(new T.ConeGeometry(.24, .6, 16).rotateZ(-Math.PI / 2), chrome, 3.5, -1.75, s * 4.6));
        const c = profile([[11.2, .52], [12.5, .4], [11.9, .95], [11.2, 1.02]], .06, glass, .01); c.position.z = s * 1.12; c.rotation.y = s * .26; c.position.x = .15; g.add(c);
        g.add(halo(s > 0 ? 0xff2a18 : 0x5cff8a, 2.4, -6.4, .8, s * 14, .9));
      });
      const fin = profile([[-9.6, 1.4], [-13.4, 1], [-15.8, 6.6], [-13.9, 6.6]], .28, red, .08); g.add(fin);
      const door = box(3, 2, .04, silver, 6, .25, 1.72, .02); g.add(door);
      g.position.y = 5; g.rotation.z = .06;
    },
    ship(g) {
      const hull = (y0, y1, m, k = 1) => { const s = new T.Shape(); s.moveTo(-20, -2.7 * k); s.lineTo(13, -2.7 * k); s.quadraticCurveTo(19, -2.2 * k, 23, 0); s.quadraticCurveTo(19, 2.2 * k, 13, 2.7 * k); s.lineTo(-20, 2.7 * k); s.closePath(); const h = new T.Mesh(new T.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2), m); h.position.y = y0; return h; };
      g.add(hull(-.2, .75, red, .97), hull(.75, 3.1, graphite), hull(3.1, 3.3, steel, 1.01));
      const cols = [red, blue, white, silver, graphite], geo = new T.BoxGeometry(2.9, .95, 1);
      const by = cols.map(() => []);
      for (let c = 0; c < 9; c++) { const top = [3, 4, 5, 5, 4, 5, 5, 4, 3][c]; for (let r = 0; r < top; r++) for (let z = 0; z < 5; z++) if (r < top - 1 || (c * 3 + z) % 4) by[(c * 7 + r * 3 + z * 2) % 5].push([-11 + c * 3.05, 3.8 + r * .98, (z - 2) * 1.04]); }
      by.forEach((s, i) => g.add(instances(geo, cols[i], s)));
      g.add(box(2.4, 6.8, 4.6, white, -15.6, 6.6, 0), box(2.6, .7, 5.6, glass, -15.5, 9.2, 0), box(2.8, .16, 5.9, white, -15.5, 9.7, 0), box(1.6, 2.6, 1.8, red, -18.2, 6.4, 0), box(.12, 2, .12, white, -15.5, 10.7, 0, 0));
      for (let y = 0; y < 4; y++) g.add(instances(new T.BoxGeometry(.05, .3, .5), strip, [-1.6, -.8, 0, .8, 1.6].map(z => [-14.38, 4.6 + y * 1.1, z])));
      g.add(halo(0xffe9c8, 3, -15.5, 11.8, 0, .9), halo(0xffe9c8, 2, 21.5, 4.2, 0, .7));
    }
  };

  /* Join still parts that share a material, so each vehicle needs few draw calls */
  const join = group => {
    group.updateMatrixWorld(true);
    const inv = group.matrixWorld.clone().invert(), sets = new Map(), gone = [];
    const walk = o => {
      if (o !== group && wheels.includes(o)) return;
      if (o.isMesh && !o.isInstancedMesh) {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
        sets.has(o.material) ? sets.get(o.material).push(g) : sets.set(o.material, [g]); gone.push(o);
      }
      o.children.forEach(walk);
    };
    walk(group); gone.forEach(o => o.removeFromParent());
    sets.forEach((gs, m) => group.add(new T.Mesh(mergeGeometries(gs), m)));
  };

  /* Wet-ground reflection: a mirrored copy under a slightly see-through surface */
  const vehicles = {};
  for (const [k, f] of Object.entries(build)) {
    const g = new T.Group(), n = wheels.length, home = [];
    f(g); home.push(g.position.clone(), g.rotation.clone()); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
    wheels.slice(n).forEach(join); join(g); g.position.copy(home[0]); g.rotation.copy(home[1]);
    const holder = new T.Group(); holder.add(g);
    if (k !== 'plane') { const mir = new T.Group(); mir.scale.y = -1; mir.add(g.clone()); holder.add(mir); }
    holder.visible = false; scene.add(holder);
    vehicles[k] = { holder, g, first: steps.findIndex(s => s.v === k), last: steps.findLastIndex(s => s.v === k) };
  }

  /* ---------- surroundings ---------- */
  const dome = new T.Mesh(new T.SphereGeometry(400, 32, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { haze: { value: new T.Color(HAZE) } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 haze;varying vec3 p;
      float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float y=max(p.y,0.);vec2 q=p.xz/(y+.12)*1.4;float c=n(q)*.5+n(q*2.1)*.3+n(q*4.3)*.2;
        vec3 col=mix(haze,vec3(.012,.022,.032),smoothstep(0.,.42,y));col*=1.-smoothstep(.42,.75,c)*.6*smoothstep(.02,.16,y);
        gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  scene.add(dome);
  const bump = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d');
    x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 700; i++) { const X = rnd() * 256, Y = rnd() * 256, w = 6 + rnd() * 26, v = rnd() > .5 ? 255 : 0; x.fillStyle = `rgba(${v},${v},${v},.06)`; for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) { x.beginPath(); x.ellipse(X + a, Y + b, w, 2 + w * .12, 0, 0, 7); x.fill(); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(70, 90); t.anisotropy = 8; return t;
  })();
  const ground = new T.Mesh(new T.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), M(0x0d1215, .42, .1, { transparent: true, opacity: .84, bumpMap: bump, bumpScale: 1, envMapIntensity: .35 }));
  scene.add(ground);
  const shadow = mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: haloTex, color: 0, transparent: true, opacity: 1, depthWrite: false, fog: false }), 0, .012, 0);
  shadow.visible = false; scene.add(shadow);

  const road = new T.Group(), rail = new T.Group(), air = new T.Group(), sea = new T.Group(); scene.add(road, rail, air, sea);
  const lineM = M(0xcdd5d8, .6), DASH = 9, POST = 26;
  const dashes = instances(new T.BoxGeometry(3.6, .02, .16), lineM, Array.from({ length: 40 }, (_, i) => [(i - 20) * DASH, .012, -2.6]));
  road.add(dashes, mesh(new T.BoxGeometry(500, .02, .16), lineM, 0, .012, 2.7), mesh(new T.BoxGeometry(500, .02, .16), lineM, 0, .012, -7.6));
  [.55, .78].forEach(y => road.add(mesh(new T.BoxGeometry(500, .14, .06), steel, 0, y, -9)));
  const posts = new T.Group(); road.add(posts);
  posts.add(instances(new T.CylinderGeometry(.07, .12, 9, 8), steel, Array.from({ length: 12 }, (_, i) => [(i - 6) * POST, 4.5, -11])), instances(new T.BoxGeometry(.14, .1, 2.6), steel, Array.from({ length: 12 }, (_, i) => [(i - 6) * POST, 9, -9.8])), instances(new T.BoxGeometry(.1, .9, .1), steel, Array.from({ length: 96 }, (_, i) => [(i - 48) * POST / 8, .4, -9.05])));
  for (let i = -5; i < 6; i++) posts.add(halo(0xffd9a6, 6, i * POST, 8.9, -8.8, .75), halo(0xffc98a, 2.6, i * POST, -8.2, -8.8, .16));
  const sleepers = instances(new T.BoxGeometry(.3, .1, 2.8), M(0x3a4348, .9), Array.from({ length: 240 }, (_, i) => [(i - 120) * .75, .03, 0]));
  rail.add(sleepers); [.78, -.78].forEach(z => rail.add(box(400, .16, .09, chrome, 0, .1, z, 0)));
  const masts = instances(new T.BoxGeometry(.16, 8, .16), steel, Array.from({ length: 12 }, (_, i) => [(i - 6) * POST, 4, -4.4]));
  const arms = instances(new T.BoxGeometry(.08, .08, 4.6), steel, Array.from({ length: 12 }, (_, i) => [(i - 6) * POST, 6.6, -2.2])); rail.add(masts, arms, box(400, .03, .03, dark, 0, 5.9, 0, 0), box(400, .03, .03, dark, 0, 7.1, 0, 0));
  const clouds = Array.from({ length: 34 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color: 0x9fb0b9, transparent: true, opacity: .3, depthWrite: false, fog: false })); const w = 26 + (i * 37 % 30); s.scale.set(w * 1.8, w * .5, 1); s.position.set((i * 61 % 220) - 110, -8 - (i * 17 % 9), -(i * 23 % 60) + 4); air.add(s); return s; });
  const wake = Array.from({ length: 16 }, (_, i) => { const m = mesh(new T.PlaneGeometry(9, 1.1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: haloTex, color: 0xbfd0d8, transparent: true, opacity: .5, depthWrite: false }), 21 - i * 3, .03, (i % 2 ? 1 : -1) * (.6 + Math.min(i, 5) * .55)); sea.add(m); return m; });
  /* far hills */
  const hills = [];
  [[-150, 17, 0x33404a, 3], [-120, 9, 0x212b32, 8]].forEach(([z, H, c, s]) => {
    const sh = new T.Shape(); sh.moveTo(-700, -2);
    for (let x = -700; x <= 700; x += 8) sh.lineTo(x, Math.max(.5, H * (.45 + .3 * Math.sin(x * .021 + s) + .2 * Math.sin(x * .053 + s * 2) + .1 * Math.sin(x * .13))));
    sh.lineTo(700, -2); const m = mesh(new T.ShapeGeometry(sh), new T.MeshBasicMaterial({ color: new T.Color(c).lerp(new T.Color(HAZE), .35), fog: false }), 0, 0, z); (hills.push(m), scene.add(m));
  });

  /* ---------- choreography ---------- */
  const V = (...a) => new T.Vector3(...a), pos = V(), tgt = V(), smooth = t => t * t * (3 - 2 * t), clamp = T.MathUtils.clamp;
  const cams = steps.map(s => ({ p: V(...s.cam), t: V(...s.look), sx: s.sx, sy: s.sy ?? 0 }));
  const tallCams = steps.map((s, i) => s.tall ? { p: V(...s.tall.cam), t: V(...s.tall.look), sy: s.tall.sy } : { ...cams[i], sy: .17 });
  let W = 0, H = 0, tall = false, cur = null, time = 0, last = 0, raf = 0, on = true;
  const size = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; tall = W / H < .85;
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.6 : 1.75)); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  };
  const frame = now => {
    raf = 0; if (!on) return;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    const paused = api.paused(); if (!paused) time += dt;
    const goal = api.progress(); cur = cur === null || paused ? goal : cur + (goal - cur) * (1 - Math.exp(-dt * 9));
    const i = clamp(Math.floor(cur), 0, steps.length - 1), j = Math.min(i + 1, steps.length - 1), k = smooth(clamp((cur - i - .35) / .6, 0, 1));
    const set = tall ? tallCams : cams, a = set[i], b = set[j];
    pos.lerpVectors(a.p, b.p, k); tgt.lerpVectors(a.t, b.t, k);
    const far = tall ? 1.95 : clamp(1.7 / camera.aspect, 1, 1.5);
    camera.position.copy(pos).sub(tgt).multiplyScalar(far).add(tgt); camera.position.y = Math.max(camera.position.y, .7);
    if (!paused) camera.position.y += Math.sin(time * .7) * .03;
    camera.lookAt(tgt);
    /* haze starts just in front of the vehicle, however far back a narrow screen pushes the camera */
    const reach = camera.position.distanceTo(tgt); scene.fog.near = Math.max(34, reach * .85); scene.fog.far = scene.fog.near + 116;
    const mix = T.MathUtils.lerp;
    camera.setViewOffset(W, H, tall ? 0 : mix(a.sx, b.sx, k) * W, mix(a.sy, b.sy, k) * H, W, H);

    let near = steps[clamp(Math.round(cur - .15), 0, steps.length - 1)], speed = near.speed;
    for (const v of Object.values(vehicles)) {
      const c = cur - .15, d = c < v.first ? c - v.first : c > v.last ? c - v.last : 0, e = Math.max(0, Math.abs(d) - .2) / .3;
      v.holder.visible = Math.abs(d) < .52;
      if (v.holder.visible) { v.holder.position.x = Math.sign(d) * Math.pow(e, 1.5) * 44; }
    }
    const mode = near.mode, bob = Math.sin(time * 1.1);
    road.visible = mode === 'road'; rail.visible = mode === 'rail'; air.visible = mode === 'air'; sea.visible = mode === 'sea';
    ground.visible = mode !== 'air'; hills.forEach(h => h.visible = mode !== 'air');
    ground.material.color.setHex(mode === 'sea' ? 0x10242e : 0x0d1215); ground.material.bumpScale = mode === 'sea' ? 9 : 1.2; ground.material.roughness = mode === 'sea' ? .3 : .42;
    const s = time * speed, wrap = L => -(s % L);
    bump.offset.x = s / (600 / 70) % 1; dashes.position.x = wrap(DASH); posts.position.x = wrap(POST); sleepers.position.x = wrap(.75); masts.position.x = arms.position.x = wrap(POST);
    clouds.forEach((c, n) => c.position.x = ((((n * 61 % 220) - s * (.6 + n % 3 * .2)) % 220) + 220) % 220 - 110);
    wake.forEach((m, n) => m.material.opacity = .34 + .16 * Math.sin(time * 2 + n));
    wheels.forEach(w => w.rotation.z = -s / .53);
    vehicles.plane.g.position.y = 5 + bob * .18; vehicles.plane.g.rotation.x = bob * .025;
    vehicles.ship.holder.position.y = bob * .07; vehicles.ship.holder.rotation.x = bob * .008;
    /* quick dip to dark while the ground changes from road to rail, air or sea */
    const f = cur - i, cut = steps[i].mode !== steps[j].mode ? clamp(1 - Math.abs(f - .65) / .1, 0, 1) : 0;
    renderer.toneMappingExposure = 1.05 * (1 - cut);
    renderer.render(scene, camera);
    if (!paused || Math.abs(goal - cur) > .0005) wakeUp();
  };
  const wakeUp = () => { if (!raf && on) raf = requestAnimationFrame(frame); };
  size(); addEventListener('resize', () => { size(); wakeUp(); }); addEventListener('scroll', wakeUp, { passive: true });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; last = performance.now(); wakeUp(); }).observe(canvas);
  last = performance.now(); frame(last); canvas.classList.add('ready');
  return { wakeUp, stats: () => renderer.info.render };
};
