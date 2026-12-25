// The clay version of me. Every part is a separate piece, so he can be smashed.
// In the contact section the same clay becomes letters that fall as you type.
// three.js draws him, cannon-es makes the pieces fall.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GLYPHS } from './glyphs.js';

const COLOR = { skin: 0xe2a274, shade: 0xcb8558, hair: 0x1b1512, tee: 0xfff0cc, letter: 0xffefc9, white: 0xffffff, lip: 0xa4583a };
const K = 0.92;                 // size of the bust, in world units per head radius
const NECK_Y = 2.0 * K;         // height of the top of the torso
const HEAD_Y = 3.32 * K;        // centre of the head
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 700px)');

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const smooth = (t) => t * t * (3 - 2 * t);
const backOut = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function createClay({ onState = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small.matches ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  const canvas = renderer.domElement;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 120);

  // ---- light -------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8f9aff, 1.9));
  const key = new THREE.DirectionalLight(0xfff4e2, 2.5);
  key.position.set(-6, 10, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 7;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 9, bottom: -5, near: 1, far: 34 });
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.75);
  fill.position.set(4, 2, 12);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0x9fb0ff, 2.2);
  rim.position.set(7, 5, -6);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ color: 0x0a1599, opacity: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- clay material: matte, slightly lumpy --------------------------------
  const lumps = (() => {
    const n = 256, c = Object.assign(document.createElement('canvas'), { width: n, height: n });
    const x = c.getContext('2d');
    x.fillStyle = '#808080'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      const r = 3 + rnd() * 16, px = rnd() * n, py = rnd() * n, up = rnd() > 0.5;
      for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
        if (px + ox + r < 0 || px + ox - r > n || py + oy + r < 0 || py + oy - r > n) continue;
        const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
        g.addColorStop(0, up ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)'); g.addColorStop(1, 'rgba(128,128,128,0)');
        x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const clay = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, bumpMap: lumps, bumpScale: 1.6, ...o });
  const M = {
    skin: clay(COLOR.skin), shade: clay(COLOR.shade), hair: clay(COLOR.hair, { roughness: 0.55 }), tee: clay(COLOR.tee),
    lip: clay(COLOR.lip), letter: clay(COLOR.letter, { bumpScale: 1.1 }),
    typed: [0xff6b2c, 0xffefc9, 0xaab4ff, 0xf0b48a].map((c) => clay(c, { bumpScale: 1.1 })),
    head: clay(0xffffff, { vertexColors: true }),
    eye: new THREE.MeshStandardMaterial({ color: COLOR.white, roughness: 0.25 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x120d0b, roughness: 0.12 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  };

  // ---- pieces ----------------------------------------------------------------
  // home = where the piece belongs. on: 'head' pieces follow the head as it turns.
  const pieces = [];
  const unit = new THREE.SphereGeometry(1, 36, 26);
  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
  function add(obj, { on = 'head', pos, rot = [0, 0, 0], r, box, mass = 0.3, name }) {
    scene.add(obj);
    const p = {
      name, on, obj, r, box, mass, body: null,
      local: V(...pos), localQ: new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      pos: V(0, 0, 0), q: new THREE.Quaternion(), from: V(0, 0, 0), fromQ: new THREE.Quaternion(), delay: rnd() * 0.35, scale: 1,
    };
    pieces.push(p);
    return p;
  }
  const blob = (s, mat) => { const m = mesh(unit, mat); m.scale.set(s[0] * K, s[1] * K, s[2] * K); return m; };

  // head: one sphere pushed into shape, with the scalp painted dark under the curls
  const headGeo = new THREE.SphereGeometry(1, 72, 54);
  {
    const p = headGeo.attributes.position, col = [], c = new THREE.Color(), hair = new THREE.Color(COLOR.hair), skin = new THREE.Color(COLOR.skin);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const line = 0.5 - 0.62 * smooth(clamp((0.55 - z) / 1.1, 0, 1)) + 0.05 * Math.sin(x * 9);
      c.copy(y > line ? hair : skin); col.push(c.r, c.g, c.b);
      const jaw = smooth(clamp(-y, 0, 1));
      x *= 0.93 - 0.2 * jaw; z = z * (0.96 - 0.08 * jaw) + 0.1 * jaw; y *= y < 0 ? 1.2 : 1.05;
      p.setXYZ(i, x * K, y * K, z * K);
    }
    headGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    headGeo.computeVertexNormals();
  }
  const head = add(mesh(headGeo, M.head), { pos: [0, 0, 0], r: 0.98 * K, mass: 3, name: 'head' });

  const eyes = [], brows = [];
  for (const d of [-1, 1]) {
    const eye = new THREE.Group();
    eye.add(blob([0.175, 0.175, 0.175], M.eye));
    const look = new THREE.Group();
    const pupil = blob([0.1, 0.1, 0.05], M.pupil); pupil.position.z = 0.142 * K; look.add(pupil);
    const glint = new THREE.Mesh(unit, M.glint); glint.scale.setScalar(0.026 * K); glint.position.set(0.035 * K, 0.04 * K, 0.19 * K); look.add(glint);
    eye.add(look);
    const lid = mesh(new THREE.SphereGeometry(0.192 * K, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.shade);
    eye.add(lid);
    eyes.push({ look, lid, piece: add(eye, { pos: [d * 0.335 * K, 0.06 * K, 0.79 * K], r: 0.18 * K, mass: 0.25, name: 'eye' }) });
    brows.push(add(blob([0.21, 0.058, 0.07], M.hair), { pos: [d * 0.345 * K, 0.36 * K, 0.89 * K], rot: [0, d * 0.28, d * -0.07], r: 0.1 * K, name: 'brow' }));
    add(blob([0.13, 0.22, 0.15], M.skin), { pos: [d * 0.94 * K, -0.04 * K, -0.02 * K], rot: [0, 0, d * -0.12], r: 0.17 * K, name: 'ear' });
    add(blob([0.175, 0.062, 0.075], M.hair), { pos: [d * 0.145 * K, -0.44 * K, 0.95 * K], rot: [0, d * 0.25, d * -0.24], r: 0.1 * K, name: 'moustache' });
  }
  add(blob([0.15, 0.19, 0.17], M.shade), { pos: [0, -0.18 * K, 0.98 * K], r: 0.17 * K, name: 'nose' });
  add(blob([0.19, 0.17, 0.11], M.hair), { pos: [0, -0.96 * K, 0.76 * K], rot: [0.45, 0, 0], r: 0.16 * K, name: 'goatee' });
  {
    const arc = mesh(new THREE.TorusGeometry(0.2 * K, 0.026 * K, 10, 28, Math.PI * 0.66), M.lip);
    arc.geometry.rotateZ(-Math.PI / 2 - Math.PI * 0.33);
    add(arc, { pos: [0.03 * K, -0.46 * K, 0.885 * K], rot: [0.16, 0, 0.08], r: 0.1 * K, name: 'smile' });
  }

  // torso, neck, collar
  const profile = [[0, 0.06], [0.42, 0.05], [0.7, -0.05], [1.0, -0.26], [1.17, -0.56], [1.22, -0.95], [1.2, -1.5], [1.16, -1.86], [1.06, -1.98], [0, -2.0]]
    .map(([x, y]) => new THREE.Vector2(x * K, y * K));
  const torsoGeo = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(60).reverse(), 60);
  torsoGeo.scale(1, 1, 0.72);
  add(mesh(torsoGeo, M.tee), { on: 'body', pos: [0, NECK_Y, 0], box: [1.1 * K, 1.0 * K, 0.75 * K], boxAt: 1, mass: 7, name: 'torso' });
  add(mesh(new THREE.CylinderGeometry(0.4 * K, 0.46 * K, 0.7 * K, 32), M.shade), { on: 'body', pos: [0, NECK_Y + 0.28 * K, 0.02], r: 0.36 * K, mass: 0.8, name: 'neck' });
  {
    const collar = mesh(new THREE.TorusGeometry(0.5 * K, 0.085 * K, 14, 44), M.tee);
    collar.geometry.rotateX(Math.PI / 2);
    add(collar, { on: 'body', pos: [0, NECK_Y + 0.02, 0.02], rot: [0.1, 0, 0], r: 0.3 * K, mass: 0.4, name: 'collar' });
  }

  // hair: rolled clay coils, two winding directions
  const coil = (dir) => {
    const pts = [];
    for (let i = 0; i <= 44; i++) {
      const t = i / 44, a = dir * t * Math.PI * 2 * 1.85, r = 0.035 + 0.185 * t;
      pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0.13 * (1 - t) ** 1.4).multiplyScalar(K));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 46, 0.078 * K, 8, false);
  };
  const spots = [];
  const total = small.matches ? 150 : 190;
  for (let i = 0; i < total; i++) {
    const y = 1 - (2 * (i + 0.5)) / total, a = i * 2.39996, s = Math.sqrt(1 - y * y), x = s * Math.cos(a), z = s * Math.sin(a);
    const hairline = 0.56 - 0.72 * smooth(clamp((0.6 - z) / 1.15, 0, 1));
    if (y < hairline) continue;
    if (Math.abs(x) > 0.72 && y < 0.2 && z > -0.25) continue;       // leave room for the ears
    const lift = 1.06 + 0.2 * clamp(y, 0, 1) + rnd() * 0.1;
    spots.push({ n: V(x, y, z), at: V(x * 0.97 * lift, y * 1.08 * lift, z * 0.99 * lift).multiplyScalar(K), s: 0.95 + rnd() * 0.35 });
  }
  const half = Math.ceil(spots.length / 2);
  const curlMeshes = [1, -1].map((d) => {
    const m = new THREE.InstancedMesh(coil(d), M.hair, half);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m);
    return m;
  });
  const curls = spots.map((s, i) => {
    const im = curlMeshes[i % 2], index = im.count++;
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), s.n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), rnd() * 6.28));
    const p = { name: 'curl', on: 'head', im, index, r: 0.2 * K * s.s, mass: 0.12, body: null, local: s.at, localQ: q, pos: V(0, 0, 0), q: new THREE.Quaternion(), from: V(0, 0, 0), fromQ: new THREE.Quaternion(), delay: 0.35 + rnd() * 0.45, scale: s.s };
    pieces.push(p);
    return p;
  });

  // ---- letters --------------------------------------------------------------------
  const letterGeo = {};
  function geometryFor(k) {
    if (letterGeo[k]) return letterGeo[k];
    const g = GLYPHS[k], path = new THREE.ShapePath();
    const n = g.d.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g);
    let i = 0, cmd = '', x = 0, y = 0;
    const f = () => parseFloat(n[i++]);
    while (i < n.length) {
      if (/[A-Za-z]/.test(n[i])) cmd = n[i++];
      if (cmd === 'M') { x = f(); y = f(); path.moveTo(x, y); cmd = 'L'; }
      else if (cmd === 'L') { x = f(); y = f(); path.lineTo(x, y); }
      else if (cmd === 'H') { x = f(); path.lineTo(x, y); }
      else if (cmd === 'V') { y = f(); path.lineTo(x, y); }
      else if (cmd === 'Q') { const a = f(), b = f(); x = f(); y = f(); path.quadraticCurveTo(a, b, x, y); }
      else if (cmd === 'C') { const a = f(), b = f(), c = f(), d = f(); x = f(); y = f(); path.bezierCurveTo(a, b, c, d, x, y); }
      else if (/z/i.test(cmd)) cmd = '';
    }
    const geo = new THREE.ExtrudeGeometry(path.toShapes(false), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.075, bevelSize: 0.05, bevelOffset: -0.045, bevelSegments: 7, curveSegments: 9 });
    const [x0, y0, x1, y1] = g.b;
    geo.translate(-(x0 + x1) / 2, -y0, -0.035);
    geo.userData = { w: x1 - x0, h: y1 - y0, x0, x1 };
    return (letterGeo[k] = geo);
  }
  const letters = [];
  function letter(k) {
    const m = mesh(geometryFor(k), M.letter);
    scene.add(m);
    const p = {
      name: 'letter', k, on: 'floor', obj: m, box: null, boxAt: -1, mass: 4, body: null, size: 1,      // size and box are set in layRow
      local: V(0, 0, 0), localQ: new THREE.Quaternion(), pos: V(0, 0, 0), q: new THREE.Quaternion(), from: V(0, 0, 0), fromQ: new THREE.Quaternion(), delay: rnd() * 0.3, scale: 1, grow: 0,
    };
    letters.push(p); pieces.push(p);
    return p;
  }

  // ---- layouts: he stands where the i would be ----------------------------------------
  // script 'latin' = ABH(him)NAV, 'nepali' = अभि(him)नव
  const SETS = { latin: [['A', 'B', 'H'], ['N', 'A', 'V']], nepali: [['a', 'bhi'], ['na', 'va']] };
  let script = 'latin', view = 'hero', floorLine = null, bustX = 0, frame = { w: 15, floorAt: 0.62, top: 5.4 };

  function rowWidth(row, size, gap) { return row.reduce((s, k) => s + geometryFor(k).userData.w * size + gap, -gap); }
  function layRow(row, size, gap, x, y, z, first) {
    row.forEach((k, i) => {
      const p = letters[first + i], w = geometryFor(k).userData.w * size, tilt = [0.05, -0.035, 0.03, -0.045, 0.035, -0.05][(first + i) % 6];
      p.size = size;
      p.box = [w * 0.45, geometryFor(k).userData.h / 2 * size, 0.11 * size];
      p.local.set(x + w / 2, y, z);
      p.localQ.setFromEuler(new THREE.Euler(0, tilt * -3.4, tilt));
      x += w + gap;
    });
  }
  function setLetters() {
    letters.splice(0).forEach((p) => { scene.remove(p.obj); if (p.body) world.removeBody(p.body); pieces.splice(pieces.indexOf(p), 1); });
    if (view !== 'hero') return;
    SETS[script].flat().forEach((k) => letter(k));
  }
  function layout() {
    const portrait = canvas.clientWidth / canvas.clientHeight < 0.95;
    if (view === 'contact') {
      bustX = 0; frame = { w: 5.6, floorAt: 0.975, top: 4.9, front: 1.6, wall: 1.5 };
      return;
    }
    const [a, b] = SETS[script];
    if (portrait) {
      const nep = script === 'nepali';
      const s1 = nep ? 2.75 : 2.95, s2 = nep ? 3.5 : 2.95;
      const w1 = rowWidth(a, s1, 0.1), w2 = rowWidth(b, s2, 0.1);
      bustX = 0;
      layRow(a, s1, 0.1, -w1 / 2, HEAD_Y + 1.72 * K, -0.5, 0);
      layRow(b, s2, 0.1, -w2 / 2, 0, 1.25, a.length);
      frame = { w: 6.7, floorAt: 0.6, top: nep ? 7.6 : 7.1, front: 2.2, wall: 2.1 };
    } else {
      const size = script === 'nepali' ? 3.95 : 3.5, gap = script === 'nepali' ? 0.02 : 0.12, hole = 2.5 * K;
      const w1 = rowWidth(a, size, gap), w2 = rowWidth(b, size, gap), all = w1 + w2 + hole;
      bustX = -all / 2 + w1 + hole / 2;
      layRow(a, size, gap, -all / 2, 0, 0, 0);
      layRow(b, size, gap, bustX + hole / 2, 0, 0, a.length);
      frame = { w: 16.4, floorAt: 0.66, top: 5.3, front: 1.2, wall: 1.15 };
    }
  }

  // ---- camera -----------------------------------------------------------------------
  const walls = { x: 8 };
  function fit() {
    const box = canvas.parentElement;
    if (!box) return;
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    layout();
    if (floorLine) frame.floorAt = clamp(floorLine() / h, 0.35, 1);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), aspect = w / h;
    const byWidth = frame.w / 2 / (tan * aspect);
    const above = Math.max(frame.floorAt * 0.1, view === 'hero' && w < 621 ? 55 / h : 0);   // stay below the top edge, and the menu on phones
    const byHeight = frame.top / (frame.floorAt - above) / 2 / tan;
    const dist = Math.max(byWidth, byHeight);
    camera.aspect = aspect;
    const lift = view === 'contact' ? 2.9 : 2.6;
    camera.position.set(0, lift + dist * 0.09, dist);
    camera.lookAt(0, lift, 0);
    camera.clearViewOffset();
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // slide the picture so the floor sits where the layout wants it
    const floorNow = (1 - V(0, 0, frame.front).project(camera).y) / 2;
    camera.setViewOffset(w, h, 0, (floorNow - frame.floorAt) * h, w, h);
    camera.updateProjectionMatrix();
    walls.x = Math.max(2, tan * aspect * dist * 0.97);
    if (state !== 'broken') settle();
    if (inPit()) { left.position.x = -walls.x; right.position.x = walls.x; pit.forEach((p) => p.body.wakeUp()); }
    dirty = true; touched = 0;
  }

  // ---- physics -------------------------------------------------------------------------
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -20, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;
  world.solver.iterations = 6;
  world.defaultContactMaterial.friction = 0.35;
  world.defaultContactMaterial.restitution = 0.38;
  const plane = (x, y, z, rx, ry) => {
    const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane(), collisionFilterGroup: 1 });
    b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, 0); world.addBody(b); return b;
  };
  plane(0, 0, 0, -Math.PI / 2, 0);
  const left = plane(-8, 0, 0, 0, Math.PI / 2), right = plane(8, 0, 0, 0, -Math.PI / 2);
  plane(0, 0, -2.4, 0, 0);
  const front = plane(0, 0, 1.9, 0, Math.PI);
  const broom = new CANNON.Body({ type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(0.75), collisionFilterGroup: 4, collisionFilterMask: 2 });
  broom.position.set(0, -20, 0); world.addBody(broom);

  function smash(at = V(bustX, HEAD_Y, 1.2)) {
    if (inPit() || state === 'broken' || state === 'rebuild') return;
    if (calm.matches) { swap(); setLetters(); fit(); settle(); say('whole'); return; }
    left.position.x = -walls.x; right.position.x = walls.x; front.position.z = frame.wall;
    pieces.forEach((p) => {
      const b = new CANNON.Body({ mass: p.mass, linearDamping: 0.06, angularDamping: 0.22, collisionFilterGroup: 2, collisionFilterMask: p.name === 'letter' ? 0 : 1 });
      b.sleepSpeedLimit = 0.35; b.sleepTimeLimit = 0.5;
      b.addShape(p.box ? new CANNON.Box(new CANNON.Vec3(...p.box)) : new CANNON.Sphere(p.r));
      // boxes are drawn from their base or top, but must balance around their middle
      p.mid = V(0, p.box ? p.box[1] * (p.boxAt === -1 ? 1 : -1) : 0, 0);
      b.position.copy(p.mid.clone().applyQuaternion(p.q).add(p.pos)); b.quaternion.copy(p.q);
      const away = p.pos.clone().sub(at), d = away.length() + 0.4;
      away.normalize();
      const f = p.name === 'letter' ? 2.6 : p.name === 'torso' ? 3 : 6.5 / Math.sqrt(d);
      b.velocity.set(away.x * f + (rnd() - 0.5) * 3, Math.abs(away.y) * f + 1.5 + rnd() * 5 * (p.box ? 0.35 : 1), p.box ? (rnd() - 0.5) * 2 : 1.2 + rnd() * 3.4);
      const spin = p.box ? 2.2 : 14;
      b.angularVelocity.set((rnd() - 0.5) * spin, (rnd() - 0.5) * spin, (rnd() - 0.5) * spin);
      if (p.name === 'letter') { b.angularVelocity.x = (rnd() > 0.4 ? 1 : -1) * (2.8 + rnd() * 2.6); b.angularVelocity.z = (rnd() - 0.5) * 7; b.velocity.y = 4.5 + rnd() * 4; b.velocity.z = -1 - rnd() * 1.5; }
      world.addBody(b); p.body = b;
    });
    state = 'broken'; since = 0; say('broken');
  }
  function swap() { script = script === 'latin' ? 'nepali' : 'latin'; }
  function rebuild() {
    if (state !== 'broken') return;
    pieces.forEach((p) => { p.from.copy(p.pos); p.fromQ.copy(p.q); if (p.body) world.removeBody(p.body); p.body = null; });
    const old = letters.map((p) => p.pos.clone());
    if (view === 'hero') { swap(); setLetters(); letters.forEach((p, i) => { p.from.copy(old[i % old.length]); p.grow = 1; }); }
    broom.position.y = -20;
    state = 'rebuild'; since = 0; fit(); say('rebuild');
  }
  // ---- the contact section: letters that fall as you type -------------------------------------
  const pit = [];
  const inPit = () => view === 'contact';
  function drop(ch, { size = 1.15, x = (rnd() - 0.5) * walls.x * 1.3, y = 6.4 + rnd() * 1.5, spin = 5, mat = M.typed[Math.floor(rnd() * M.typed.length)], keep = false } = {}) {
    const known = GLYPHS[ch], m = known ? mesh(geometryFor(ch), mat) : mesh(unit, mat);
    const box = known ? [geometryFor(ch).userData.w / 2 * size * 0.92, geometryFor(ch).userData.h / 2 * size, 0.11 * size] : null;
    const b = new CANNON.Body({ mass: size * 2, linearDamping: 0.05, angularDamping: 0.25, collisionFilterGroup: 2, collisionFilterMask: 1 | 2 | 4 });
    b.sleepSpeedLimit = 0.3; b.sleepTimeLimit = 0.4;
    b.addShape(box ? new CANNON.Box(new CANNON.Vec3(...box)) : new CANNON.Sphere(0.2 * size));
    b.position.set(x, y, -0.3 + rnd() * 0.8);
    b.angularVelocity.set((rnd() - 0.5) * spin, (rnd() - 0.5) * spin, (rnd() - 0.5) * spin);
    m.scale.setScalar(known ? size : 0.2 * size);
    scene.add(m); world.addBody(b);
    pit.push({ obj: m, body: b, mid: V(0, box ? box[1] : 0, 0), size: m.scale.x, keep, going: 0 });
    const extra = pit.filter((p) => !p.keep && !p.going);
    if (extra.length > (small.matches ? 45 : 70)) extra[0].going = 0.01;
    dirty = true; touched = 0;
  }
  function empty() { pit.splice(0).forEach((p) => { scene.remove(p.obj); world.removeBody(p.body); }); }
  function greet() {
    drop('H', { size: 3.3, x: -1.2, y: 2.6, spin: 0.1, mat: M.letter, keep: true });
    drop('I', { size: 3.3, x: 0.85, y: 3.4, spin: 0.1, mat: M.letter, keep: true });
  }
  const forward = () => { if (calm.matches) for (let i = 0; i < 260; i++) world.step(1 / 60); };   // no motion: show the end result
  function stepPit(dt) {
    sweep();
    if (!calm.matches) world.step(1 / 60, dt, 3);
    for (let i = pit.length - 1; i >= 0; i--) {
      const p = pit[i];
      p.obj.quaternion.copy(p.body.quaternion);
      p.obj.position.copy(p.mid).applyQuaternion(p.obj.quaternion).negate().add(p.body.position);
      if (p.going) {
        p.going += dt * 5;
        if (p.going >= 1) { scene.remove(p.obj); world.removeBody(p.body); pit.splice(i, 1); } else p.obj.scale.setScalar(p.size * (1 - p.going));
      }
    }
  }
  const settled = () => pit.every((p) => !p.going && p.body.sleepState === CANNON.Body.SLEEPING);

  // ---- per-frame ----------------------------------------------------------------------------
  let hop = 9, tier = 0, frames = 0, slow = 0, touched = 0;
  let state = 'whole', since = 0, dirty = true, clock = 0, visible = true, blinkAt = 2, hover = 0, squash = 0;
  const aim = { x: 0.25, y: 0, cx: 0.25, cy: 0 }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9);
  const headPos = V(0, 0, 0), headQ = new THREE.Quaternion(), e = new THREE.Euler(), mat4 = new THREE.Matrix4(), sc = V(1, 1, 1), tmp = V(0, 0, 0), tq = new THREE.Quaternion();
  const say = (s) => onState(s, script);

  function home(p, pos, q) {
    if (p.on === 'head') { pos.copy(p.local).applyQuaternion(headQ).add(headPos); q.copy(headQ).multiply(p.localQ); }
    else if (p.on === 'body') { pos.copy(p.local); pos.x += bustX; pos.y += squash * 0.5; q.copy(p.localQ); }
    else { pos.copy(p.local); q.copy(p.localQ); }
  }
  // the wave he does when the live version takes over from the picture
  const jump = (p) => {
    const i = p.name === 'letter' ? letters.indexOf(p) + (letters.indexOf(p) >= SETS[script][0].length) : SETS[script][0].length;
    return Math.sin(clamp((hop - i * 0.07) / 0.5, 0, 1) * Math.PI) * 0.5;
  };
  function settle() { poseHead(0); pieces.forEach((p) => home(p, p.pos, p.q)); }
  function poseHead(dt) {
    const s = calm.matches ? 1 : 1 - Math.exp(-dt * 6);
    aim.cx += (aim.x - aim.cx) * s; aim.cy += (aim.y - aim.cy) * s;
    const t = calm.matches ? 0 : clock;
    squash = Math.sin(t * 1.7) * 0.03;
    headPos.set(bustX, HEAD_Y + squash, 0.02);
    e.set(aim.cy * 0.26, aim.cx * 0.62, Math.sin(t * 0.9) * 0.025 - aim.cx * 0.06);
    headQ.setFromEuler(e);
  }
  function draw() {
    if (inPit()) { renderer.render(scene, camera); return; }
    pieces.forEach((p) => {
      if (p.im) { p.im.setMatrixAt(p.index, mat4.compose(p.pos, p.q, sc.setScalar(p.scale * (p.pop ?? 1)))); return; }
      p.obj.position.copy(p.pos); p.obj.quaternion.copy(p.q);
      if (p.on === 'floor') p.obj.scale.setScalar(p.size * (p.pop ?? 1));
    });
    curlMeshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    // eyes keep watching you, attached or not
    const lidOpen = state === 'broken' ? -0.9 : 0.22 - hover * 0.5, blink = calm.matches ? 0 : clamp(1 - Math.abs(clock - blinkAt) / 0.09, 0, 1);
    if (clock > blinkAt + 0.1) blinkAt = clock + 1.6 + Math.random() * 3.4;
    ray.setFromCamera(ndc.x > 5 ? new THREE.Vector2(0.15, 0) : ndc, camera);
    const target = ray.ray.at(camera.position.z - 3, tmp);
    eyes.forEach(({ look, lid, piece }) => {
      const dir = target.clone().sub(piece.pos).normalize();
      if (state !== 'broken') { dir.applyQuaternion(tq.copy(headQ).invert()); dir.x = clamp(dir.x, -0.5, 0.5); dir.y = clamp(dir.y, -0.35, 0.35); dir.z = Math.max(dir.z, 0.6); dir.normalize(); }
      else dir.applyQuaternion(tq.copy(piece.q).invert());
      look.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
      lid.rotation.x = THREE.MathUtils.lerp(lidOpen, 1.1, blink);
    });
    renderer.render(scene, camera);
  }
  // the cursor is an invisible ball that pushes loose pieces
  function sweep() {
    if (ndc.x > 5) { broom.position.y = -20; return; }
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin, d = ray.ray.direction, t = (0.4 - o.z) / d.z, x = o.x + d.x * t, y = Math.max(0.5, o.y + d.y * t);
    const bx = broom.position.y < -5 ? x : broom.position.x, by = broom.position.y < -5 ? y : broom.position.y;
    broom.velocity.set(clamp((x - bx) * 12, -16, 16), clamp((y - by) * 12, -16, 16), 0);
    broom.position.set(bx, by, 0.4);
    if (broom.velocity.length() > 0.5) (inPit() ? pit : pieces).forEach((p) => { if (p.body.sleepState && p.body.position.distanceTo(broom.position) < 2.6) p.body.wakeUp(); });
  }
  function step(dt) {
    clock += dt; since += dt;
    if (inPit()) { stepPit(dt); return; }
    if (state === 'whole') {
      poseHead(dt);
      hop += dt;
      pieces.forEach((p) => { home(p, p.pos, p.q); if (hop < 1.4) p.pos.y += jump(p); });
      brows.forEach((b) => { b.pos.add(tmp.set(0, hover * 0.09 * K, 0).applyQuaternion(headQ)); });
    } else if (state === 'broken') {
      // pieces start out overlapping, so give them a moment to fly apart before they collide
      pieces.forEach((p) => { p.body.collisionFilterMask = since > (p.box ? 0.85 : 0.28) ? 1 | 2 | 4 : p.name === 'letter' && since < 0.18 ? 0 : 1; });
      if (since > 0.8) sweep();
      world.step(1 / 60, dt, 3);
      pieces.forEach((p) => { p.q.copy(p.body.quaternion); p.pos.copy(p.mid).applyQuaternion(p.q).negate().add(p.body.position); });
      if (since > 14) rebuild();
    } else if (state === 'rebuild') {
      poseHead(dt);
      let done = true;
      pieces.forEach((p) => {
        const t = clamp((since - p.delay) / 0.85, 0, 1), k = backOut(t);
        if (t < 1) done = false;
        home(p, tmp, tq);
        p.pos.lerpVectors(p.from, tmp, k); p.pos.y += Math.sin(t * Math.PI) * 0.7;
        p.q.slerpQuaternions(p.fromQ, tq, smooth(t));
        p.pop = p.grow ? Math.max(0.001, backOut(t)) : 1;
      });
      if (done) { state = 'whole'; letters.forEach((p) => { p.grow = 0; }); say('whole'); }
    }
  }
  let last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000 || 0, dt = Math.min(0.05, raw); last = now;
    if (!visible || document.hidden) { frames = slow = 0; return; }
    if (calm.matches && !dirty) return;
    // slow device: first draw fewer pixels, then stand still unless there is something to show
    if (tier < 2 && ++frames > 5) {
      if (raw > 0.042) slow++;
      if (frames >= 22) { if (slow > 10) { tier++; if (tier === 1) { renderer.setPixelRatio(1); key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; fit(); } } frames = slow = 0; }
    }
    touched += raw;
    if (inPit() ? touched > 1 && settled() : tier === 2 && state === 'whole' && hop > 1.4 && touched > 1) return;
    dirty = false;
    step(dt); draw();
  }

  // ---- pointer -----------------------------------------------------------------------------------
  function hit() {
    ray.setFromCamera(ndc, camera);
    const objs = pieces.filter((p) => p.obj && !p.im).map((p) => p.obj);
    return ray.intersectObjects([...objs, ...curlMeshes], true)[0];
  }
  addEventListener('pointermove', (ev) => {
    aim.x = (ev.clientX / innerWidth - 0.5) * 2; aim.y = (ev.clientY / innerHeight - 0.5) * 2;
    const r = canvas.getBoundingClientRect();
    if (ev.clientY < r.top || ev.clientY > r.bottom) { ndc.set(9, 9); return; }
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2);
    if (ev.target === canvas && !inPit() && state === 'whole' && ev.pointerType !== 'touch') {
      const on = !!hit(); hover = on ? 1 : 0; canvas.style.cursor = on ? 'pointer' : '';
    } else hover = 0;
    dirty = true; touched = 0;
  }, { passive: true });
  canvas.addEventListener('click', (ev) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2);
    if (inPit()) {        // a click makes everything nearby jump
      ray.setFromCamera(ndc, camera);
      const o = ray.ray.origin, d = ray.ray.direction, at = o.clone().addScaledVector(d, -o.z / d.z);
      pit.forEach(({ body: b }) => {
        const near = 1 - Math.hypot(b.position.x - at.x, b.position.y - at.y) / 3.4;
        if (near > 0) { b.wakeUp(); b.velocity.y += 9 * near; b.velocity.x += (b.position.x - at.x) * 2.5 * near; b.angularVelocity.set((rnd() - 0.5) * 9 * near, (rnd() - 0.5) * 6 * near, (rnd() - 0.5) * 9 * near); }
      });
      touched = 0;
      return;
    }
    const h = hit();
    if (state === 'whole' && h) smash(h.point.clone().add(V(0, 0, 0.5)));
  });

  // ---- mount: one canvas that moves between the hero and the contact section ------------------------
  const ro = new ResizeObserver(() => fit());
  function mount(el, name, floor = null) {
    if (canvas.parentElement === el) return;
    pieces.forEach((p) => { if (p.body) world.removeBody(p.body); p.body = null; p.pop = 1; });
    ro.disconnect(); el.append(canvas); view = name; floorLine = floor; state = 'whole';
    pieces.forEach((p) => { if (p.obj) p.obj.visible = !inPit(); });
    curlMeshes.forEach((m) => { m.visible = !inPit(); });
    empty(); broom.position.y = -20;
    setLetters(); fit(); settle(); ro.observe(el); say('whole');
    left.position.x = -walls.x; right.position.x = walls.x; front.position.z = frame.wall;
    if (inPit()) { greet(); forward(); }
    dirty = true;
  }
  return {
    canvas, mount, smash, rebuild, hello: () => { if (!calm.matches) hop = 0; },
    type: (text) => { if (inPit()) { [...text.toUpperCase()].filter((c) => c.trim()).slice(0, 16).forEach((c, i) => (calm.matches ? drop(c) : setTimeout(() => inPit() && drop(c), i * 55))); forward(); } },
    untype: (n) => { pit.filter((p) => !p.keep && !p.going).slice(-n).forEach((p) => { p.going = 0.01; }); touched = 0; },
    cheer: () => { pit.forEach(({ body: b }) => { b.wakeUp(); b.velocity.y += 7 + rnd() * 5; b.angularVelocity.set((rnd() - 0.5) * 8, (rnd() - 0.5) * 8, (rnd() - 0.5) * 8); }); touched = 0; },
    toggle: () => (state === 'broken' ? rebuild() : smash()),
    setVisible: (v) => { visible = v; dirty = true; },
    start: () => { requestAnimationFrame(loop); },
    debug: { step, draw, pieces, pit, curls: curls.length, get state() { return state; } },
  };
}
