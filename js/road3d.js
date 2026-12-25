import * as THREE from "three";

const LENGTH = 10400, HALF = 9, PER = 24; // world units; PER = distance per typed letter
const bend = d => Math.sin(d / 120) * Math.sin(d / 370) * 22;
const rise = d => Math.sin(d / 95) * 3 + Math.sin(d / 41);
const place = (o, d, lane = 0, up = 0) => o.position.set(bend(d) + lane, rise(d) + up, -d);
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .65, ...extra });

export default function createRoad(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf3e3bd, 90, 420);
  scene.background = new THREE.Color(0xf3e3bd);
  const camera = new THREE.PerspectiveCamera(60, 1, .5, 600);
  const hemi = new THREE.HemisphereLight(0xfff6df, 0x52664a, 1.8);
  const sun = new THREE.DirectionalLight(0xffe3b0, 2);
  sun.position.set(30, 50, 20);
  scene.add(hemi, sun);

  // a flat band that follows the track, from offset a to offset b
  function ribbon(a, b, color, lift, dash = 0) {
    const p = [], step = 4;
    for (let d = -40, i = 0; d < LENGTH; d += step, i++) {
      if (dash && i % dash) continue;
      const x0 = bend(d), x1 = bend(d + step), y0 = rise(d) + lift, y1 = rise(d + step) + lift;
      p.push(x0 + a, y0, -d, x0 + b, y0, -d, x1 + b, y1, -d - step,
             x0 + a, y0, -d, x1 + b, y1, -d - step, x1 + a, y1, -d - step);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    geo.computeVertexNormals();
    scene.add(new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide })));
  }
  ribbon(-120, 120, 0x879a6b, -.15);
  ribbon(-HALF, HALF, 0x555952, 0);
  [-1, 1].forEach(s => {
    ribbon(s * HALF, s * (HALF + 1.3), 0xf7f0df, .03);
    ribbon(s * HALF, s * (HALF + 1.3), 0xb9573f, .05, 2);
    ribbon(s * 3 - .12, s * 3 + .12, 0xf7f0df, .04, 3);
  });

  // trees: two instanced meshes, so hundreds cost only two draw calls
  const count = Math.floor(LENGTH / 14) * 2, dummy = new THREE.Object3D();
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.35, .5, 3, 6), mat(0x6e573c), count);
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 7, 7), mat(0x46664c, { flatShading: true }), count);
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1, d = Math.floor(i / 2) * 14 + (i * 7) % 11;
    const off = side * (16 + (i * 37) % 23), size = .8 + ((i * 13) % 10) / 14;
    dummy.scale.setScalar(size);
    place(dummy, d, off, 1.5 * size); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
    place(dummy, d, off, 6 * size); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
  }
  trunks.frustumCulled = crowns.frustumCulled = false;
  scene.add(trunks, crowns);

  function sign(text, bg, fg, w, h) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.fillStyle = fg; g.font = "800 76px Manrope, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 68);
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
  }
  function arch(text) {
    const group = new THREE.Group(), post = new THREE.BoxGeometry(.8, 9, .8);
    [-1, 1].forEach(s => { const m = new THREE.Mesh(post, mat(0x1c1c18)); m.position.set(s * (HALF + 1.8), 4.5, 0); group.add(m); });
    const banner = sign(text, "#1c1c18", "#faf7ee", HALF * 2 + 4.4, 3);
    banner.position.y = 9; group.add(banner); scene.add(group);
    return group;
  }
  place(arch("VelType"), 24);
  const finish = arch("FINISH");

  function car(color) {
    const group = new THREE.Group();
    const extrude = (points, width, material) => {
      const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelSize: .12, bevelThickness: .12, bevelSegments: 2 });
      geo.translate(0, 0, -width / 2); geo.rotateY(Math.PI / 2); // nose points down the track
      group.add(new THREE.Mesh(geo, material));
    };
    const paint = mat(color, { metalness: .35, roughness: .3 });
    extrude([[-2.3, .5], [2.4, .5], [2.5, .85], [1, 1.15], [-2.3, 1.25]], 2.3, paint);
    extrude([[-1.3, 1.2], [-.7, 1.9], [.3, 1.9], [1.1, 1.15]], 1.6, mat(0x1f2f36, { metalness: .6, roughness: .15 }));
    const box = (w, h, d, x, y, z, material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); group.add(m); return m; };
    box(2.7, .12, .55, 0, 1.75, 2.15, paint);
    [-.8, .8].forEach(x => box(.12, .5, .2, x, 1.45, 2.15, paint));
    [-.72, .72].forEach(x => box(.7, .2, .1, x, 1.02, 2.43, new THREE.MeshBasicMaterial({ color: 0xff5a45 })));
    const tyre = new THREE.CylinderGeometry(.55, .55, .5, 16); tyre.rotateZ(Math.PI / 2);
    const rim = new THREE.BoxGeometry(.54, .62, .14);
    const wheels = [];
    [-1.3, 1.3].forEach(x => [-1.55, 1.55].forEach(z => {
      const wheel = new THREE.Group();
      wheel.add(new THREE.Mesh(tyre, mat(0x151612)), new THREE.Mesh(rim, mat(0xbdbbb0, { metalness: .7 })));
      wheel.position.set(x, .55, z); group.add(wheel); wheels.push(wheel);
    }));
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1.8, 3, 1); shadow.position.y = .08; group.add(shadow);
    const flames = [-.55, .55].map(x => { const f = box(.3, .2, 1.1, x, .65, 3, new THREE.MeshBasicMaterial({ color: 0xffc45a })); f.visible = false; return f; });
    scene.add(group);
    return { group, wheels, flames };
  }
  function drive(c, d, lane, spin) {
    place(c.group, d, lane, .05);
    c.group.rotation.set(Math.atan((rise(d + 2) - rise(d - 2)) / 4), -Math.atan((bend(d + 2) - bend(d - 2)) / 4), 0, "YXZ");
    c.wheels.forEach(w => w.rotation.x = -spin);
  }

  const me = car("#3d7658"), rivals = new Map();
  let width = 0, height = 0, wasDark;

  return function draw(S, dark) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) { width = w; height = h; renderer.setSize(w, h, false); camera.aspect = w / h; }
    if (dark !== wasDark) {
      wasDark = dark;
      scene.background.set(dark ? 0x2a2a3a : 0xf3e3bd); scene.fog.color.copy(scene.background);
      hemi.intensity = dark ? .9 : 1.8; sun.intensity = dark ? .8 : 2;
    }
    const d = S.pos / 100, speed = Math.max(0, S.vel / 100);
    drive(me, d, 0, d / .55);
    me.flames.forEach(f => f.visible = S.streak >= 5 && speed > 30);
    rivals.forEach(c => c.group.visible = false);
    S.rivals.forEach(r => {
      let c = rivals.get(r.name);
      if (!c) {
        c = car(r.color);
        const tag = sign(r.name, "#fffdf7", "#1c1c18", 2.8, .7); tag.position.y = 3; c.group.add(tag);
        rivals.set(r.name, c);
      }
      const rd = r.chars * PER + (r.row || 0) / 100 * Math.max(0, 1 - S.t / 4);
      c.group.visible = rd > d - 8;
      drive(c, rd, r.lane * 9, rd / .55);
    });
    place(finish, S.total * PER + 3);
    const tall = w < h * 1.2;
    camera.fov = (tall ? 70 : 56) + Math.min(10, speed / 8);
    camera.updateProjectionMatrix();
    place(camera, d - 12, Math.sin(performance.now() / 25) * S.shake * .15, 5.6);
    camera.lookAt(bend(d + 16), rise(d + 16) + 1.4, -(d + 16));
    renderer.render(scene, camera);
  };
}
