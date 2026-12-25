import * as THREE from "three";

const LENGTH = 8600, CHUNK = 200, STEP = 5, HALF = 9, PER = 24; // PER = distance per typed letter
const LANES = [2.25, -6.75, 6.75, -2.25]; // you, then the three rivals
const bend = d => Math.sin(d / 120) * Math.sin(d / 370) * 22;
const rise = d => Math.sin(d / 95) * 3 + Math.sin(d / 41);
const heading = d => -Math.atan((bend(d + 2) - bend(d - 2)) / 4);
const pitch = d => Math.atan((rise(d + 2) - rise(d - 2)) / 4);
const river = d => d % 1300 > 700 && d % 1300 < 880;
const rand = n => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...extra });
const basic = (color, extra) => new THREE.MeshBasicMaterial({ color, ...extra });

function texture(w, h, paint) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d"));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const sky = (top, low) => texture(4, 256, g => {
  const a = g.createLinearGradient(0, 0, 0, 256); a.addColorStop(0, top); a.addColorStop(.5, low);
  g.fillStyle = a; g.fillRect(0, 0, 4, 256);
});

export default function createRoad(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  let ratio = Math.min(devicePixelRatio || 1, 1.5); renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .5, 700);
  const day = sky("#a9bcc6", "#f2e8d8"), night = sky("#15161a", "#33312b");
  scene.fog = new THREE.Fog(0xf2e8d8, 90, 380);
  const hemi = new THREE.HemisphereLight(0xfff6e6, 0x4c4a3c, 1.8);
  const key = new THREE.DirectionalLight(0xfff0d8, 1.6); key.position.set(-20, 40, 15); // light only, no visible sun
  scene.add(hemi, key);

  const envScene = new THREE.Scene(); envScene.background = day;
  const env = new THREE.PMREMGenerator(renderer).fromScene(envScene).texture;

  const add = (parent, geo, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); parent.add(m); return m;
  };
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const box = (p, w, h, d, material, x, y, z) => { const m = add(p, cube, material, x, y, z); m.scale.set(w, h, d); return m; };

  /* ---------- track, built in chunks so only the nearby ones are drawn ---------- */
  const flat = c => std(c, { side: THREE.DoubleSide });
  const M = { land: flat(0x87906a), water: flat(0x5f8594), road: flat(0x45423c), cream: flat(0xf2e8d8), ink: flat(0x22211d), stone: std(0xcabfa9) };
  const trunkGeo = new THREE.CylinderGeometry(.25, .4, 2.4, 6).translate(0, 1.2, 0);
  const pineGeo = new THREE.ConeGeometry(2, 6, 8).translate(0, 5, 0);
  const oakGeo = new THREE.IcosahedronGeometry(2.2, 1).translate(0, 4, 0);
  const trunkMat = std(0x5d4a38), pineMat = std(0x3f5b43, { flatShading: true }), oakMat = std(0x5f7747, { flatShading: true });
  const dummy = new THREE.Object3D(), chunks = [];

  for (let start = -CHUNK; start < LENGTH; start += CHUNK) {
    const group = new THREE.Group(), parts = {}, trees = { pine: [], oak: [] };
    const strip = (name, a, b, d, lift, len = STEP) => {
      const x0 = bend(d), x1 = bend(d + len), y0 = rise(d) + lift, y1 = rise(d + len) + lift;
      (parts[name] ||= []).push(x0 + a, y0, -d, x0 + b, y0, -d, x1 + b, y1, -d - len,
                                x0 + a, y0, -d, x1 + b, y1, -d - len, x1 + a, y1, -d - len);
    };
    for (let d = start; d < start + CHUNK; d += STEP) {
      const wet = river(d), i = d / STEP;
      strip(wet ? "water" : "land", -170, 170, d, wet ? -7 : -.2);
      strip("road", -HALF - .6, HALF + .6, d, 0);
      [-1, 1].forEach(s => strip(i % 2 ? "cream" : "ink", s * HALF, s * (HALF + .7), d, .04));
      strip("cream", -.3, -.12, d, .03); strip("cream", .12, .3, d, .03); // centre double line
      if (i % 2 === 0) [-4.5, 4.5].forEach(x => strip("cream", x - .1, x + .1, d, .03)); // 4 lanes
      if (wet) [-1, 1].forEach(s => { // bridge rails and posts
        strip("cream", s * 10.1, s * 10.5, d, 1.3);
        box(group, .3, 1.4, .3, M.stone, bend(d) + s * 10.3, rise(d) + .6, -d);
        if (i % 6 === 0) box(group, 1.6, 8, 1.6, M.stone, bend(d) + s * 9, rise(d) - 4.3, -d);
      });
    }
    for (let d = start; d < start + CHUNK; d += 20) [-1, 1].forEach(s => {
      const n = d * 3 + s;
      if (river(d) || rand(n) < .25) return; // gaps keep it uncrowded
      (rand(n + 1) < .65 ? trees.pine : trees.oak).push([d + rand(n + 2) * 8, s * (15 + rand(n + 3) * 22), .8 + rand(n + 4) * .6]);
    });
    for (const [name, points] of Object.entries(parts)) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3)); geo.computeVertexNormals();
      add(group, geo, M[name]);
    }
    for (const [type, list] of Object.entries(trees)) {
      if (!list.length) continue;
      [[trunkGeo, trunkMat], type === "pine" ? [pineGeo, pineMat] : [oakGeo, oakMat]].forEach(([geo, material]) => {
        const mesh = new THREE.InstancedMesh(geo, material, list.length);
        list.forEach(([d, off, size], k) => {
          dummy.position.set(bend(d) + off, rise(d) - .2, -d); dummy.scale.setScalar(size);
          dummy.updateMatrix(); mesh.setMatrixAt(k, dummy.matrix);
        });
        mesh.computeBoundingSphere(); group.add(mesh);
      });
    }
    scene.add(group); chunks.push({ start, group });
  }

  /* ---------- overpass bridges and the finish ---------- */
  const overpasses = [];
  for (let d = 380; d < LENGTH; d += 520) {
    if (river(d)) continue;
    const g = new THREE.Group(); g.position.set(bend(d), rise(d), -d); g.rotation.y = heading(d);
    box(g, 34, 1.4, 6, M.stone, 0, 9, 0); box(g, 34, .25, .3, M.ink, 0, 10.7, 3);
    [-12, 12].forEach(x => box(g, 2, 9, 3, M.stone, x, 4.5, 0));
    for (let x = -16; x <= 16; x += 4) box(g, .2, 1, .2, M.ink, x, 10.1, 3);
    scene.add(g); overpasses.push({ d, g });
  }
  const checker = texture(512, 96, g => {
    for (let x = 0; x < 32; x++) for (let y = 0; y < 6; y++) { g.fillStyle = (x + y) % 2 ? "#f2e8d8" : "#1c1c18"; g.fillRect(x * 16, y * 16, 16, 16); }
    g.fillStyle = "#1c1c18"; g.fillRect(150, 16, 212, 64); g.fillStyle = "#fff"; g.font = "800 48px Manrope,sans-serif"; g.textAlign = "center"; g.fillText("FINISH", 256, 66);
  });
  const finish = new THREE.Group(); scene.add(finish);
  [-1, 1].forEach(s => box(finish, 1, 10, 1, M.ink, s * 11, 5, 0));
  add(finish, new THREE.PlaneGeometry(23, 3.6), basic(0xffffff, { map: checker }), 0, 9, .6);

  /* ---------- mountains: a backdrop that travels with the camera ---------- */
  const range = new THREE.Group(); scene.add(range);
  const rock = std(0xffffff, { vertexColors: true, flatShading: true, fog: false });
  [[-260, 95, 62], [-150, 80, 85], [-60, 70, 48], [40, 90, 72], [145, 75, 55], [250, 100, 90]].forEach(([x, r, h], k) => {
    const geo = new THREE.ConeGeometry(r, h, 16, 8).toNonIndexed(), p = geo.attributes.position, colors = [];
    const stone = new THREE.Color(k % 2 ? 0x8b958f : 0xa0a49a), snow = new THREE.Color(0xf7f1e6);
    for (let i = 0; i < p.count; i++) {
      const x0 = Math.round(p.getX(i)), y = p.getY(i), z0 = Math.round(p.getZ(i));
      const n = Math.sin(x0 * 12.9 + Math.round(y) * 4.1 + z0 * 7.7);
      if (y < h / 2 - 1) p.setXYZ(i, p.getX(i) + n * r * .08, y + n * h * .04, p.getZ(i) + n * r * .08);
      const c = y > h * .22 + n * 3 ? snow : stone; colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals();
    add(range, geo, rock, x, h / 2 - 8, -(k % 2) * 30);
  });

  /* ---------- sports sedan ---------- */
  // side profile extruded to width, then narrowed toward nose, tail and roof
  function shell(draw, width, roofTaper) {
    const s = new THREE.Shape(); draw(s);
    const geo = new THREE.ExtrudeGeometry(s, { depth: width, bevelSize: .14, bevelThickness: .18, bevelSegments: 4, curveSegments: 14 });
    geo.translate(0, 0, -width / 2); geo.rotateY(Math.PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), z = p.getZ(i);
      p.setX(i, p.getX(i) * (1 - .18 * (z / 2.6) ** 4) * (1 - roofTaper * Math.max(0, y - 1.15)));
    }
    geo.computeVertexNormals(); return geo;
  }
  const bodyGeo = shell(s => { // +x is the nose; the two arcs are the wheel arches
    s.moveTo(-2.45, .42); s.lineTo(-2.1, .42); s.absarc(-1.5, .5, .62, Math.PI, 0, true);
    s.lineTo(.9, .42); s.absarc(1.55, .5, .62, Math.PI, 0, true);
    s.lineTo(2.5, .4); s.quadraticCurveTo(2.75, .55, 2.45, .8); s.quadraticCurveTo(1.8, 1.02, .85, 1.14);
    s.lineTo(-1.6, 1.22); s.quadraticCurveTo(-2.5, 1.3, -2.55, 1.05); s.lineTo(-2.45, .42);
  }, 1.95, .05);
  const cabinGeo = shell(s => {
    s.moveTo(-1.75, 1.18); s.quadraticCurveTo(-.9, 1.8, -.25, 1.85); s.quadraticCurveTo(.45, 1.85, 1.15, 1.12); s.lineTo(-1.75, 1.18);
  }, 1.5, .34);
  const tyreGeo = new THREE.CylinderGeometry(.52, .52, .42, 24).rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(.34, .34, .44, 20).rotateZ(Math.PI / 2);
  const outerGeo = new THREE.ConeGeometry(.17, 1.8, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, .9);
  const coreGeo = new THREE.ConeGeometry(.08, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5);
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const outerMat = basic(0x2f8cff, { ...glow, opacity: .7 }), coreMat = basic(0xffe2a8, glow);
  const tyreMat = std(0x141412), alloy = std(0xc9c6bd, { metalness: .9, roughness: .25, envMap: env }), dark = std(0x191917);
  const glass = std(0x121c22, { metalness: .9, roughness: .08, envMap: env }), tail = basic(0xff3b2f), lamp = basic(0xfff3d0);
  const shade = basic(0x000000, { depthWrite: false, transparent: true, map: null, opacity: .25 });
  const shadeGeo = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);

  function car(color, name) {
    const group = new THREE.Group();
    const paint = std(color, { metalness: .6, roughness: .24, envMap: env });
    add(group, bodyGeo, paint); add(group, cabinGeo, glass);
    box(group, .95, .07, .8, paint, 0, 1.87, .25); // roof
    box(group, 1.9, .07, .34, dark, 0, 1.45, 2.3); // spoiler
    [-.7, .7].forEach(x => box(group, .08, .24, .2, dark, x, 1.34, 2.3));
    box(group, 1.85, .28, .2, dark, 0, .5, 2.6); // diffuser
    box(group, 1.7, .07, .06, tail, 0, 1.03, 2.72);
    [-.68, .68].forEach(x => { box(group, .46, .14, .1, tail, x, 1.03, 2.7); box(group, .4, .1, .2, lamp, x, .76, -2.6); });
    [-1.14, 1.14].forEach(x => box(group, .3, .16, .24, paint, x, 1.32, -.75)); // mirrors
    const wheels = [];
    [-1.02, 1.02].forEach(x => [-1.55, 1.5].forEach(z => {
      const w = new THREE.Group(); w.position.set(x, .52, z); group.add(w); wheels.push(w);
      add(w, tyreGeo, tyreMat); add(w, hubGeo, dark);
      for (let k = 0; k < 5; k++) box(w, .47, .6, .08, alloy, 0, 0, 0).rotation.x = k * Math.PI / 5;
    }));
    const flames = [-.5, .5].map(x => {
      const f = new THREE.Group(); f.position.set(x, .56, 2.7);
      add(f, outerGeo, outerMat); add(f, coreGeo, coreMat); group.add(f); return f;
    });
    add(group, shadeGeo, shade, 0, .06, 0).scale.set(1.6, 1, 3.1);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(256, 80, g => {
      g.fillStyle = name === "You" ? "#1f63c4" : "#1c1c18"; g.fillRect(28, 8, 200, 64);
      g.fillStyle = "#fff"; g.font = "800 40px Manrope,sans-serif"; g.textAlign = "center"; g.fillText(name, 128, 54);
    }) }));
    tag.position.y = 2.9; tag.scale.set(2.2, .69, 1); group.add(tag);
    scene.add(group); return { group, wheels, flames };
  }
  function drive(c, d, lane, roll, power) {
    c.group.position.set(bend(d) + lane, rise(d) + .04, -d);
    c.group.rotation.set(pitch(d), heading(d), 0, "YXZ");
    c.wheels.forEach(w => w.rotation.x = -roll);
    const flicker = .85 + Math.random() * .3;
    c.flames.forEach(f => { f.visible = power > .05; f.scale.set(.6 + power * .5, .6 + power * .5, power * flicker); });
  }

  const me = car("#2064d0", "You"), rivals = new Map();
  let width = 0, height = 0, wasDark, boost = 0, done = 0, last = 0, slow = 0;

  return function draw(S, dark) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const now = performance.now(), dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
    slow = dt > .028 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 60 && ratio > 1) { ratio = 1; renderer.setPixelRatio(1); width = 0; } // lower resolution if it stutters
    if (w !== width || h !== height) { width = w; height = h; renderer.setSize(w, h, false); camera.aspect = w / h; }
    if (dark !== wasDark) {
      wasDark = dark; scene.background = dark ? night : day;
      scene.fog.color.set(dark ? 0x33312b : 0xf2e8d8);
      hemi.intensity = dark ? .8 : 1.8; key.intensity = dark ? .6 : 1.6; rock.color.set(dark ? 0x55565c : 0xffffff);
    }
    const d = S.pos / 100, speed = Math.max(0, S.vel / 100);
    if (S.done > done) boost = 1; // every finished word fires the exhaust
    done = S.done; boost *= Math.exp(-2.2 * dt);
    const power = Math.min(1.8, Math.min(.4, speed / 60) + boost + (S.streak >= 5 && speed > 5 ? .5 : 0));
    drive(me, d, LANES[0], d / .52, power);
    rivals.forEach(c => c.group.visible = false);
    S.rivals.forEach((r, i) => {
      let c = rivals.get(r.name);
      if (!c) rivals.set(r.name, c = car(r.color, r.name));
      const gap = r.chars * PER - d; // squeezed so rivals stay on screen; standings keep the true numbers
      const at = d + (gap > 0 ? 60 * Math.tanh(gap / 120) : Math.max(gap * .15, -3));
      c.group.visible = true;
      drive(c, at, LANES[i + 1], at / .52, S.t ? .35 : 0);
    });
    const end = S.total * PER + 4;
    finish.position.set(bend(end), rise(end), -end); finish.rotation.y = heading(end);
    overpasses.forEach(o => o.g.visible = o.d < end - 40 && o.d > d - 20 && o.d < d + 420);
    chunks.forEach(c => c.group.visible = c.start + CHUNK > d - 30 && c.start < d + 420);
    range.position.set(bend(d), rise(d), -d - 430);
    const shake = Math.sin(now / 25) * S.shake * .15;
    camera.fov = (w < h * 1.2 ? 68 : 56) + Math.min(8, speed / 10) + boost * 4;
    camera.updateProjectionMatrix();
    camera.position.set(bend(d - 12) + 1.4 + shake, rise(d - 12) + 5.4, -(d - 12));
    camera.lookAt(bend(d + 18) + .6, rise(d + 18) + 1.3, -(d + 18));
    renderer.render(scene, camera);
  };
}
