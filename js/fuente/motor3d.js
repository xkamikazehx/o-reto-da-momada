/* =====================================================================
   O RETO DE MARICARMEN EN 3D — motor de debuxo (three.js)
   A lóxica do xogo segue no script principal; aquí só se pinta o mundo.
   ===================================================================== */
import * as THREE from "three";
import { iniciarSalon, renderSalon } from "./salon3d.js";

const G = globalThis;
const U = 3 / (280 / 3);                 // 1 px do xogo 2D = U unidades 3D (un carril = 3)
const X3 = x => (x - 180) * U;
const LONXE = 1500;                      // os obxectos aparecen máis lonxe para velos chegar

let renderer, escena, camara, solLuz, lenzo3d;
let listo = false;
const relox = { t: 0 };

/* ---------- utilidades ---------- */
function texCanvas(w, h, fn, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  fn(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
let semente = 11;
const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o });

// Xunta varias xeometrías nunha soa (con cor por vértice) para debuxar moito con pouco
function fundir(partes) {
  const pos = [], nor = [], col = [];
  const cor = new THREE.Color();
  for (const { geo, color, m } of partes) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    g.computeVertexNormals();
    cor.set(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(cor.r, cor.g, cor.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
const mat4 = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
const MAT_VC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true });

/* ---------- texturas ---------- */
let TX = {};
function crearTexturas() {
  TX.asfalto = texCanvas(256, 512, (x, w, h) => {
    x.fillStyle = "#474d5c"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const c = Math.random() < .5 ? 255 : 0; x.fillStyle = `rgba(${c},${c},${c},${.04 + Math.random() * .07})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
    for (let i = 0; i < 5; i++) { const mx = Math.random() * w, my = Math.random() * h, r = 20 + Math.random() * 30; const g = x.createRadialGradient(mx, my, 1, mx, my, r); g.addColorStop(0, "rgba(20,24,32,.16)"); g.addColorStop(1, "rgba(20,24,32,0)"); x.fillStyle = g; x.fillRect(mx - r, my - r, 2 * r, 2 * r); }
    x.fillStyle = "rgba(245,245,235,.92)"; x.fillRect(8, 0, 6, h); x.fillRect(w - 14, 0, 6, h);
    for (const lx of [w / 3, 2 * w / 3]) for (let y = 0; y < h; y += 128) x.fillRect(lx - 3, y + 20, 6, 70);
    x.strokeStyle = "rgba(15,18,26,.4)"; x.lineWidth = 1.2;
    x.beginPath(); x.moveTo(60, 200); x.lineTo(72, 214); x.lineTo(66, 232); x.lineTo(80, 250); x.stroke();
  }, [1, 1]);
  TX.herba = texCanvas(128, 128, (x, w, h) => {
    x.fillStyle = "#4b8b40"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { x.fillStyle = Math.random() < .5 ? "rgba(30,80,28,.5)" : "rgba(130,190,95,.5)"; x.fillRect(Math.random() * w, Math.random() * h, 1, 3); }
    for (let i = 0; i < 26; i++) { x.fillStyle = ["#fff", "#ffe066", "#c9a0ff", "#ff9ec7"][i % 4]; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 1.6, 0, 7); x.fill(); }
  }, [16, 18]);
  TX.granito = texCanvas(128, 128, (x, w, h) => {
    x.fillStyle = "#b2b6be"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { const c = Math.random() < .5 ? 255 : 30; x.fillStyle = `rgba(${c},${c},${c},.12)`; x.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
    x.fillStyle = "rgba(50,55,65,.5)"; x.fillRect(0, 0, w, 2); x.fillRect(0, 64, w, 2); x.fillRect(0, 0, 2, 64); x.fillRect(64, 64, 2, 64);
  }, [1, 24]);
  TX.pedra = texCanvas(256, 128, (x, w, h) => {
    x.fillStyle = "#6d6a62"; x.fillRect(0, 0, w, h);
    for (let r = 0, y = 0; y < h; r++) { const hh = 18 + Math.random() * 10; for (let px = -(r % 2) * 20; px < w;) { const ww = 30 + Math.random() * 25, g = 140 + Math.random() * 60 | 0; x.fillStyle = `rgb(${g},${g - 4},${g - 12})`; x.beginPath(); x.roundRect(px + 2, y + 2, ww - 4, hh - 4, 6); x.fill(); x.fillStyle = "rgba(255,255,255,.15)"; x.fillRect(px + 5, y + 4, ww - 12, 3); px += ww; } y += hh; }
  });
  TX.tella = texCanvas(128, 128, (x, w, h) => {
    x.fillStyle = "#9a3a22"; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let px = (y / 16 % 2) * 8; px < w; px += 16) { const g = x.createLinearGradient(px, 0, px + 16, 0); g.addColorStop(0, "#7a2c18"); g.addColorStop(.5, "#d0673f"); g.addColorStop(1, "#7a2c18"); x.fillStyle = g; x.fillRect(px + 1, y, 14, 15); }
  }, [3, 2]);
  TX.ceo = texCanvas(16, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#4f86cf"); g.addColorStop(.45, "#9fc4ea"); g.addColorStop(.72, "#f3dcae"); g.addColorStop(1, "#efc58a");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  TX.brillo = texCanvas(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.35, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  TX.sombra = texCanvas(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,.5)"); g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  });
}

function fachadaCasa(cor, pedra, tellado) {
  return texCanvas(256, 256, (x, w, h) => {
    x.fillStyle = cor; x.fillRect(0, 0, w, h);
    if (pedra) x.drawImage(TX.pedra.image, 0, 0, w, h / 2), x.drawImage(TX.pedra.image, 0, h / 2, w, h / 2);
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(0,0,0,.12)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "rgba(225,220,205,.6)"; for (let y = 0; y < h - 20; y += 26) { x.fillRect(0, y, 16, 22); x.fillRect(w - 16, y, 16, 22); }
    const contra = ["#2f6f9f", "#3c7d43", "#8c2f2f"][Math.floor(Math.random() * 3)];
    for (const fx of [40, 160]) {
      x.fillStyle = contra; x.fillRect(fx - 22, 50, 14, 74); x.fillRect(fx + 64, 50, 14, 74);
      x.fillStyle = "#e8e2d2"; x.fillRect(fx - 6, 50, 68, 74);
      const v = x.createLinearGradient(fx, 52, fx + 56, 120); v.addColorStop(0, "#d4ecff"); v.addColorStop(.5, "#6fb3e6"); v.addColorStop(1, "#2f6a99");
      x.fillStyle = v; x.fillRect(fx, 56, 56, 62);
      x.fillStyle = "rgba(255,255,255,.5)"; x.beginPath(); x.moveTo(fx + 4, 60); x.lineTo(fx + 20, 60); x.lineTo(fx + 4, 80); x.fill();
      x.fillStyle = "#e8e2d2"; x.fillRect(fx + 26, 56, 4, 62); x.fillRect(fx, 84, 56, 4);
      x.fillStyle = "#6b3f22"; x.fillRect(fx - 8, 124, 72, 10);
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#3f7f36" : ["#ff5c7a", "#ffd166", "#e889b8"][i % 3]; x.beginPath(); x.arc(fx - 4 + i * 9, 120, 6, 0, 7); x.fill(); }
    }
    x.fillStyle = "#cfc7b4"; x.fillRect(98, 156, 60, 8);
    const pd = x.createLinearGradient(104, 0, 152, 0); pd.addColorStop(0, "#7d4a28"); pd.addColorStop(1, "#57301a");
    x.fillStyle = pd; x.fillRect(104, 164, 48, 92);
    x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(127, 164, 2, 92); x.fillRect(110, 172, 12, 30); x.fillRect(134, 172, 12, 30);
    x.fillStyle = "#e0b04a"; x.beginPath(); x.arc(142, 214, 3, 0, 7); x.fill();
  });
}

/* ---------- modelos ---------- */
const MOLDES = {};
function crearMoldes() {
  // Árbores (tres variantes)
  MOLDES.arbores = [0, 1, 2].map(v => {
    const p = [{ geo: new THREE.CylinderGeometry(.16, .26, 2, 7), color: 0x5a3a22, m: mat4(0, 1, 0) }];
    const cols = [[0x3f7f36, 0x4f9440, 0x2f6a2c], [0x4a8a3a, 0x6aa84d, 0x3a7232], [0x356e30, 0x4c8c3f, 0x2a5a27]][v];
    for (let i = 0; i < 7; i++) p.push({ geo: new THREE.IcosahedronGeometry(.85 + rnd() * .45, 1), color: cols[i % 3], m: mat4((rnd() - .5) * 1.6, 2.4 + rnd() * 1.3, (rnd() - .5) * 1.6) });
    if (v === 1) for (let i = 0; i < 9; i++) { const a = rnd() * 6.28; p.push({ geo: new THREE.SphereGeometry(.12, 6, 4), color: i % 2 ? 0xff9f2e : 0xe5483b, m: mat4(Math.cos(a) * 1.35, 2.4 + rnd() * 1.4, Math.sin(a) * 1.35) }); }
    return fundir(p);
  });
  // Hortensias
  MOLDES.hortensias = [0x7aa6e8, 0xe889b8, 0xb48ee0].map(c => {
    const p = [{ geo: new THREE.SphereGeometry(.7, 9, 7), color: 0x3d7a35, m: mat4(0, .5, 0) }];
    for (let i = 0; i < 10; i++) { const a = rnd() * 6.28, e = rnd() * 1.1; p.push({ geo: new THREE.IcosahedronGeometry(.27, 0), color: i % 3 ? c : new THREE.Color(c).offsetHSL(0, 0, .12).getHex(), m: mat4(Math.cos(a) * .55 * Math.sin(e + .5), .55 + Math.cos(e) * .5, Math.sin(a) * .55) }); }
    return fundir(p);
  });
  // Farola
  MOLDES.farola = fundir([
    { geo: new THREE.CylinderGeometry(.07, .11, 4.4, 8), color: 0x2f3440, m: mat4(0, 2.2, 0) },
    { geo: new THREE.BoxGeometry(1.2, .08, .08), color: 0x2f3440, m: mat4(.6, 4.35, 0) },
    { geo: new THREE.CylinderGeometry(.12, .3, .3, 8), color: 0x2f3440, m: mat4(1.15, 4.25, 0) }
  ]);
  MOLDES.bombilla = new THREE.SphereGeometry(.17, 10, 8);
  MOLDES.matBombilla = new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffd27a, emissiveIntensity: 1.3 });
  MOLDES.matPedra = new THREE.MeshStandardMaterial({ map: (() => { const t = TX.pedra.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); t.needsUpdate = true; return t; })(), roughness: 1 });
  MOLDES.muro = new THREE.BoxGeometry(.7, 1.1, 5.6);
  MOLDES.matTella = new THREE.MeshStandardMaterial({ map: TX.tella, roughness: .7 });
  const tg = new THREE.CylinderGeometry(0, 1, 1, 4, 1); tg.rotateY(Math.PI / 4); MOLDES.tellado = tg;
  MOLDES.fachadas = [["#f3e6c8", false], ["#e8d3a6", false], ["#f5efe2", false], ["#dfe7ee", false], ["#a9a39a", true]].map(([c, p]) => new THREE.MeshStandardMaterial({ map: fachadaCasa(c, p), roughness: .9 }));
  MOLDES.paredes = [0xf3e6c8, 0xe8d3a6, 0xf5efe2, 0xdfe7ee, 0x9b958a].map(c => M(c, { roughness: .95 }));
  MOLDES.matFume = new THREE.MeshStandardMaterial({ color: 0xf2f2f4, transparent: true, opacity: .4, roughness: 1, depthWrite: false });
}

function novaCasa(i, escala = 1) {
  const g = new THREE.Group();
  const w = 2.6, h = 2.3, d = 2.6;
  const mp = MOLDES.paredes[i], mf = MOLDES.fachadas[i];
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [mp, mp, mp, mp, mf, mp]);
  b.position.y = h / 2; b.castShadow = b.receiveShadow = true; g.add(b);
  const t = new THREE.Mesh(MOLDES.tellado, MOLDES.matTella); t.scale.set(w * .78, 1.3, d * .78); t.position.y = h + .65; t.castShadow = true; g.add(t);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(.32, .9, .32), MOLDES.paredes[4]); ch.position.set(.7, h + .9, -.4); ch.castShadow = true; g.add(ch);
  const fumes = [];
  for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), MOLDES.matFume.clone()); g.add(f); fumes.push(f); }
  g.userData = { fumes, base: new THREE.Vector3(.7, h + 1.4, -.4), sem: Math.random() };
  g.scale.setScalar(escala);
  return g;
}
function animarFume(g) {
  const { fumes, base, sem } = g.userData;
  fumes.forEach((f, k) => {
    const c = (relox.t * .5 + k / 3 + sem) % 1;
    f.position.set(base.x + Math.sin(c * 4 + sem * 7) * .25 + c * .3, base.y + c * 1.6, base.z);
    f.scale.setScalar(.5 + c * 1.1); f.material.opacity = .32 * (1 - c) * Math.min(1, c * 6);
  });
}

/* ---------- decorado que pasa ---------- */
const FILAS = [], PASO = 6, NFILAS = 26, PERIODO = PASO * NFILAS;
function crearDecorado() {
  for (let i = 0; i < NFILAS; i++) {
    const fila = new THREE.Group(); fila.userData.base = -i * PASO;
    for (const s of [-1, 1]) {
      const k = rnd();
      if (k < .4) { const a = new THREE.Mesh(MOLDES.arbores[rnd() * 3 | 0], MAT_VC); a.position.set(s * (7.4 + rnd() * .6), 0, rnd() * 2); a.scale.setScalar(.85 + rnd() * .35); a.rotation.y = rnd() * 6; a.castShadow = true; fila.add(a); }
      else if (k < .6) { for (let j = 0; j < 2; j++) { const hh = new THREE.Mesh(MOLDES.hortensias[rnd() * 3 | 0], MAT_VC); hh.position.set(s * 7.2, 0, j * 1.7 - .8); hh.castShadow = true; fila.add(hh); } }
      else if (k < .8) { const m = new THREE.Mesh(MOLDES.muro, MOLDES.matPedra); m.position.set(s * 7.1, .55, 0); m.castShadow = m.receiveShadow = true; fila.add(m); }
      else { const f = new THREE.Mesh(MOLDES.farola, MAT_VC); f.position.set(s * 6.9, 0, 0); f.rotation.y = s > 0 ? Math.PI : 0; f.castShadow = true; fila.add(f);
             const b = new THREE.Mesh(MOLDES.bombilla, MOLDES.matBombilla); b.position.set(s * 6.9 - s * 1.15, 4.1, 0); fila.add(b); }
      if ((i + (s > 0 ? 0 : 1)) % 2 === 0) {
        const c = novaCasa(rnd() * 5 | 0, 1.5); c.position.set(s * (12 + rnd() * 1.5), 0, -1); c.rotation.y = -s * Math.PI / 2; fila.add(c);
      }
    }
    escena.add(fila); FILAS.push(fila);
  }
}

/* ---------- montes e nubes ao fondo ---------- */
let nubes = [];
function crearFondo() {
  const monte = texCanvas(1024, 128, (x, w, h) => {
    for (const [cor, alt, f] of [["#9db59a", 70, .006], ["#7ea27a", 45, .011]]) {
      x.fillStyle = cor; x.beginPath(); x.moveTo(0, h);
      for (let i = 0; i <= w; i += 8) x.lineTo(i, h - alt - Math.sin(i * f) * 22 - Math.sin(i * f * 2.7 + 1) * 12);
      x.lineTo(w, h); x.fill();
    }
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 22, 48, 1, true, Math.PI * .6, Math.PI * .8), new THREE.MeshBasicMaterial({ map: monte, transparent: true, side: THREE.BackSide, fog: false }));
  m.position.set(0, 9, -10); escena.add(m);
  const tn = texCanvas(256, 128, (x) => {
    for (let i = 0; i < 9; i++) { const cx = 50 + i * 20 + Math.random() * 10, cy = 70 + Math.sin(i) * 12, r = 22 + Math.random() * 18;
      const g = x.createRadialGradient(cx, cy, 2, cx, cy, r); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
  });
  for (let i = 0; i < 6; i++) {
    const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: tn, fog: false, transparent: true, opacity: .85, depthWrite: false }));
    n.scale.set(26 + rnd() * 14, 11, 1); n.position.set(-60 + i * 24 + rnd() * 10, 26 + rnd() * 12, -85); escena.add(n); nubes.push(n);
  }
}

/* ---------- chan ---------- */
let chans = [];
function crearChan() {
  const LEN = 120;
  const rua = new THREE.Mesh(new THREE.PlaneGeometry(9, LEN), new THREE.MeshStandardMaterial({ map: TX.asfalto, roughness: .95 }));
  rua.rotation.x = -Math.PI / 2; rua.position.z = -LEN / 2 + 12; rua.receiveShadow = true; escena.add(rua);
  TX.asfalto.repeat.set(1, LEN / 12);
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(2.4, .16, LEN), new THREE.MeshStandardMaterial({ map: TX.granito, roughness: .9 }));
    a.position.set(s * 5.7, .08, -LEN / 2 + 12); a.receiveShadow = true; escena.add(a);
    const bd = new THREE.Mesh(new THREE.BoxGeometry(.18, .2, LEN), M(0xd9dce2)); bd.position.set(s * 4.55, .1, -LEN / 2 + 12); bd.receiveShadow = true; escena.add(bd);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(40, LEN), new THREE.MeshStandardMaterial({ map: TX.herba, roughness: 1 }));
    h.rotation.x = -Math.PI / 2; h.position.set(s * 26.9, 0, -LEN / 2 + 12); h.receiveShadow = true; escena.add(h);
  }
  TX.granito.repeat.set(1, LEN / 2.4);
  TX.herba.repeat.set(10, LEN / 4);
  chans = [[TX.asfalto, 12], [TX.granito, 2.4], [TX.herba, 4]];
}

/* ---------- obxectos do xogo ---------- */
const vivos = new Map();
function brillo(cor, tam) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.brillo, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 }));
  s.scale.set(tam, tam, 1); return s;
}
function sombraChan(w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: TX.sombra, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = .02; return m;
}
const TEX_BINGO = () => texCanvas(256, 320, (c, w, h) => {
  c.fillStyle = "#fff"; c.beginPath(); c.roundRect(0, 0, w, h, 22); c.fill();
  c.fillStyle = "#d63a4a"; c.beginPath(); c.roundRect(0, 0, w, 64, [22, 22, 0, 0]); c.fill();
  c.fillStyle = "#fff"; c.font = "bold 44px 'DejaVu Sans Web', sans-serif"; c.textAlign = "center"; c.fillText("BINGO", w / 2, 48);
  for (let i = 0; i < 15; i++) { const cx = 30 + (i % 5) * 49, cy = 96 + (i / 5 | 0) * 74; c.fillStyle = i % 4 === 1 ? "#ffd166" : "#f1f1f1"; c.fillRect(cx - 21, cy - 24, 44, 60); c.fillStyle = "#0a0a45"; c.font = "bold 26px 'DejaVu Sans Web', sans-serif"; c.fillText("" + (3 + i * 6) % 90, cx + 1, cy + 15); }
});
let matBingo = null;
function novoObxecto(o) {
  const g = new THREE.Group();
  if (o.tipo === "casa") {
    const i = Math.max(0, COR_IDX(o.cor));
    const c = novaCasa(i); g.add(c); g.userData.casa = c;
  } else if (o.tipo === "bingo") {
    matBingo ??= new THREE.MeshStandardMaterial({ map: TEX_BINGO(), emissive: 0xffffff, emissiveIntensity: .25, roughness: .6 });
    const card = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.62, .06), [M(0xffffff), M(0xffffff), M(0xffffff), M(0xffffff), matBingo, M(0xd63a4a)]);
    card.castShadow = true; g.add(card); g.userData.peza = card;
    const b = brillo(0xffb43a, 3.4); g.add(b); g.userData.brillo = b;
    const est = [];
    for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(.07), new THREE.MeshBasicMaterial({ color: 0xfff1b8 })); g.add(s); est.push(s); }
    g.userData.estrelas = est;
    g.add(sombraChan(1.6, 1));
  } else if (o.tipo === "cadeira") {
    const c = new THREE.Group();
    const ferro = M(0x2b2f3a, { metalness: .7, roughness: .35 }), azul = M(0x1769aa, { roughness: .6 });
    const asento = new THREE.Mesh(new THREE.BoxGeometry(.9, .1, .8), azul); asento.position.y = .75; c.add(asento);
    const resp = new THREE.Mesh(new THREE.BoxGeometry(.9, .8, .08), azul); resp.position.set(0, 1.15, -.4); c.add(resp);
    for (const s of [-1, 1]) {
      const roda = new THREE.Mesh(new THREE.TorusGeometry(.55, .05, 8, 28), ferro); roda.rotation.y = Math.PI / 2; roda.position.set(s * .55, .58, -.1); c.add(roda);
      for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(.02, 1.05, .02), M(0x9aa1ad, { metalness: .8 })); r.position.copy(roda.position); r.rotation.x = k * Math.PI / 4; c.add(r); }
      const peq = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .06, 12), ferro); peq.rotation.z = Math.PI / 2; peq.position.set(s * .35, .12, .42); c.add(peq);
      const pata = new THREE.Mesh(new THREE.BoxGeometry(.04, .65, .04), ferro); pata.position.set(s * .35, .45, .42); c.add(pata);
      const asa = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .3), ferro); asa.position.set(s * .42, 1.55, -.55); c.add(asa);
      const br = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, .7), ferro); br.position.set(s * .45, .95, 0); c.add(br);
    }
    c.traverse(m => m.castShadow = true);
    c.rotation.y = .6; g.add(c); g.userData.peza = c;
    const b = brillo(0x5dffa0, 3.2); b.position.y = .9; g.add(b); g.userData.brillo = b;
    g.add(sombraChan(1.8, 1.4));
  } else if (o.tipo === "cadaleito") {
    const sh = new THREE.Shape(); sh.moveTo(-.38, 0); sh.lineTo(-.6, 1.5); sh.lineTo(-.3, 2.3); sh.lineTo(.3, 2.3); sh.lineTo(.6, 1.5); sh.lineTo(.38, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: .45, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 });
    geo.translate(0, -1.15, 0);
    const c = new THREE.Mesh(geo, M(0x5a3420, { roughness: .45 })); c.rotation.x = -Math.PI / 2; c.position.y = .05; c.castShadow = true; g.add(c);
    const ouro = M(0xe0b04a, { metalness: .85, roughness: .3 });
    const cr1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .05, .9), ouro); cr1.position.set(0, .56, -.25); g.add(cr1);
    const cr2 = new THREE.Mesh(new THREE.BoxGeometry(.55, .05, .1), ouro); cr2.position.set(0, .56, -.45); g.add(cr2);
    for (const s of [-1, 1]) { // velas
      const v = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .5, 8), M(0xf5efe2)); v.position.set(s * .85, .25, -.9); g.add(v);
      const ch = brillo(0xffa040, .6); ch.position.set(s * .85, .58, -.9); g.add(ch);
    }
    const aura = brillo(0x9b6bff, 3); aura.material.opacity = .35; aura.position.y = .6; g.add(aura);
  } else if (o.tipo === "voitre") {
    const v = new THREE.Group();
    const marron = M(0x3b2a20, { roughness: .9 }), corpo = M(0x4a3426);
    const b = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), corpo); b.scale.set(1, .9, 1.5); v.add(b);
    const colar = new THREE.Mesh(new THREE.TorusGeometry(.26, .12, 8, 16), M(0xefe6d8)); colar.position.set(0, .25, .45); colar.rotation.x = .9; v.add(colar);
    const cab = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 10), M(0xe6a3a0)); cab.position.set(0, .45, .72); v.add(cab);
    const bico = new THREE.Mesh(new THREE.ConeGeometry(.08, .3, 8), M(0xe0b04a)); bico.rotation.x = Math.PI / 2 + .5; bico.position.set(0, .38, .95); v.add(bico);
    for (const s of [-1, 1]) { const o2 = new THREE.Mesh(new THREE.SphereGeometry(.04, 6, 6), M(0x111111)); o2.position.set(s * .09, .53, .9); v.add(o2);
      const ce = new THREE.Mesh(new THREE.BoxGeometry(.1, .02, .02), M(0x111111)); ce.position.set(s * .09, .6, .9); ce.rotation.z = s * .5; v.add(ce); }
    const rabo = new THREE.Mesh(new THREE.ConeGeometry(.25, .6, 4), marron); rabo.rotation.x = -Math.PI / 2; rabo.position.z = -.75; rabo.scale.y = .4; v.add(rabo);
    const as = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group(); piv.position.set(s * .3, .1, 0);
      const ash = new THREE.Shape(); ash.moveTo(0, -.3); ash.quadraticCurveTo(.9, -.5, 1.7, -.1); ash.lineTo(1.55, .1); ash.lineTo(1.3, .05); ash.lineTo(1.15, .25); ash.lineTo(.9, .18); ash.lineTo(.7, .35); ash.quadraticCurveTo(.3, .35, 0, .3);
      const ag = new THREE.ShapeGeometry(ash); ag.rotateX(-Math.PI / 2); if (s < 0) ag.scale(-1, 1, 1);
      const a = new THREE.Mesh(ag, new THREE.MeshStandardMaterial({ color: 0x3b2a20, side: THREE.DoubleSide, roughness: .9 })); piv.add(a); v.add(piv); as.push([piv, s]);
    }
    v.traverse(m => m.castShadow = true);
    v.rotation.y = Math.PI; // mira cara a Maricarmen
    g.add(v); g.userData.voitre = v; g.userData.as = as;
    const sm = sombraChan(2.6, 1.6); g.add(sm); g.userData.sombra = sm;
  }
  escena.add(g);
  return g;
}
let COR_IDX = cor => {
  const lista = COR_CASAS;
  const i = lista.indexOf(cor);
  return i < 0 ? 0 : [0, 4, 1, 3][i] ?? 0;
};

function actualizarObxectos() {
  const lista = obxectos;
  const vistos = new Set();
  for (const o of lista) {
    let g = vivos.get(o);
    if (!g) { g = novoObxecto(o); vivos.set(o, g); }
    vistos.add(o);
    const cx = o.x ?? carrilX(o.carril);
    const z = (o.y + o.h / 2 - (XOGADORA_Y - 33)) * U;
    g.position.set(X3(cx), 0, z);
    g.visible = z > -95 && z < 2.2;
    const t = relox.t;
    if (o.tipo === "casa") animarFume(g.userData.casa);
    if (o.tipo === "bingo") {
      const p = g.userData.peza; p.position.y = 1.35 + Math.sin(t * 3 + o.carril) * .12; p.rotation.y = Math.sin(t * 1.6 + o.carril) * .5;
      g.userData.brillo.position.y = p.position.y; g.userData.brillo.material.opacity = .65 + Math.sin(t * 5) * .15;
      g.userData.estrelas.forEach((s, i) => { const a = t * 1.5 + i * .63; s.position.set(Math.cos(a) * 1.05, 1.35 + Math.sin(a * 1.7 + i) * .7, Math.sin(a) * .5); s.rotation.y = t * 4; });
    }
    if (o.tipo === "cadeira") { const p = g.userData.peza; p.rotation.y = .6 + t * 1.2; p.position.y = .15 + Math.abs(Math.sin(t * 3)) * .15; g.userData.brillo.material.opacity = .55 + Math.sin(t * 5) * .15; }
    if (o.tipo === "voitre") {
      const v = g.userData.voitre; v.position.y = 1.9 + Math.sin(t * 3 + o.desde) * .2;
      const dx = (carrilX(o.ata) - carrilX(o.desde)) * U;
      v.rotation.z = Math.sign(dx) * Math.sin(Math.min(1, Math.max(0, (o.y - 60) / 270)) * Math.PI) * .45;
      for (const [piv, s] of g.userData.as) piv.rotation.z = s * Math.sin(t * 9 + o.desde) * .7;
      g.userData.sombra.position.set(.3, .02, .2);
    }
  }
  for (const [o, g] of vivos) if (!vistos.has(o)) { escena.remove(g); g.traverse(m => { if (m.geometry && !Object.values(MOLDES).includes(m.geometry)) m.geometry.dispose(); }); vivos.delete(o); }
}

/* ---------- Maricarmen: o debuxo orixinal, de pé no mundo 3D ---------- */
let mari, mariTex, mariCtx, mariSombra;
const MW = 100, MH = 124, MPX = 50, MPY = 114, MDPR = 3;
function crearMaricarmen() {
  const c = document.createElement("canvas"); c.width = MW * MDPR; c.height = MH * MDPR;
  mariCtx = c.getContext("2d");
  mariTex = new THREE.CanvasTexture(c); mariTex.colorSpace = THREE.SRGBColorSpace; mariTex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: mariTex, transparent: true, alphaTest: .25, roughness: 1, side: THREE.DoubleSide });
  mari = new THREE.Mesh(new THREE.PlaneGeometry(MW * U, MH * U), mat);
  mari.castShadow = true;
  mari.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mariTex, alphaTest: .25 });
  escena.add(mari);
}
function actualizarMaricarmen() {
  const x = mariCtx;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, MW * MDPR, MH * MDPR);
  x.setTransform(MDPR, 0, 0, MDPR, 0, 0);
  debuxarEnLenzo(x, () => debuxarMaricarmen(MPX, MPY));
  mariTex.needsUpdate = true;
  const chegada = estado === "chegada";
  const z = chegada ? -entradaP * 66 * U : 0;
  mari.position.set(X3(xActual ?? 180), (MH / 2 - MPY + 2) * U + 0.06 * 0, z);
  mari.position.y = (MH - MPY) * -U + MH * U / 2;
  mari.material.opacity = chegada ? 1 - Math.max(0, entradaP - .6) / .4 : 1;
  // mira sempre á cámara (só en horizontal)
  mari.rotation.y = Math.atan2(camX - mari.position.x, 8.6 - mari.position.z) * .6;
}

/* ---------- edificio da chegada ---------- */
let edificio = null;
function crearEdificio() {
  const g = new THREE.Group();
  const fw = 9.6, fh = 10.6, fd = 6;
  const fach = texCanvas(512, 576, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#f3e3bf"); gr.addColorStop(.6, "#e9d6ad"); gr.addColorStop(1, "#d3bd90");
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = "rgba(120,90,50,.16)"; for (let f = 1; f < 4; f++) x.fillRect(0, f * 128 - 10, w, 5);
    for (let f = 0; f < 3; f++) for (let c = 0; c < 4; c++) {
      const fx = 34 + c * 120, fy = 28 + f * 128, ac = (f + c) % 3 === 0;
      x.fillStyle = "#cdbb94"; x.fillRect(fx - 6, fy - 6, 76, 92);
      const gg = x.createLinearGradient(fx, fy, fx + 64, fy + 80);
      if (ac) { gg.addColorStop(0, "#fff3c4"); gg.addColorStop(1, "#f5c560"); } else { gg.addColorStop(0, "#d4ecff"); gg.addColorStop(.5, "#6fb3e6"); gg.addColorStop(1, "#2f6a99"); }
      x.fillStyle = gg; x.fillRect(fx, fy, 64, 80);
      if (!ac) { x.fillStyle = "rgba(255,255,255,.45)"; x.beginPath(); x.moveTo(fx + 4, fy + 4); x.lineTo(fx + 24, fy + 4); x.lineTo(fx + 4, fy + 30); x.fill(); }
      x.fillStyle = "#fff"; x.fillRect(fx + 30, fy, 4, 80); x.fillRect(fx, fy + 36, 64, 4);
      x.strokeStyle = "#4a3020"; x.lineWidth = 3; x.strokeRect(fx - 10, fy + 80, 84, 20);
      for (let b = 0; b < 8; b++) { x.beginPath(); x.moveTo(fx - 10 + b * 12, fy + 80); x.lineTo(fx - 10 + b * 12, fy + 100); x.stroke(); }
      if ((f * 4 + c) % 3 === 1) { x.fillStyle = "#3f7a3a"; x.beginPath(); x.arc(fx + 56, fy + 76, 10, 0, 7); x.fill(); x.fillStyle = "#d63a4a"; x.beginPath(); x.arc(fx + 56, fy + 70, 4, 0, 7); x.fill(); }
    }
    x.fillStyle = "#b7b2a6"; x.fillRect(0, h - 60, w, 60); x.fillStyle = "rgba(0,0,0,.15)"; for (let i = 0; i < w; i += 40) x.fillRect(i, h - 60, 2, 60);
    x.fillStyle = "#1769aa"; x.beginPath(); x.roundRect(w / 2 - 130, h - 196, 260, 46, 10); x.fill();
    x.strokeStyle = "#fff"; x.lineWidth = 3; x.beginPath(); x.roundRect(w / 2 - 124, h - 190, 248, 34, 6); x.stroke();
    x.fillStyle = "#fff"; x.textAlign = "center"; let tam = 24; x.font = `bold ${tam}px 'DejaVu Sans Web', sans-serif`;
    const txt = CARTEL_PISO || "BARRIO DE RETIRO"; while (x.measureText(txt).width > 236 && tam > 12) { tam--; x.font = `bold ${tam}px 'DejaVu Sans Web', sans-serif`; }
    x.fillText(txt, w / 2, h - 165);
    x.fillStyle = "#6b4426"; x.fillRect(w / 2 - 56, h - 140, 112, 140);
    x.fillStyle = "#1c120b"; x.fillRect(w / 2 - 46, h - 130, 92, 130);
    x.fillStyle = "#e0b04a"; x.fillRect(w / 2 - 4, h - 70, 8, 4);
  });
  const lado = M(0xdcc79c), tellado = M(0xb5462f);
  const m = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), [lado, lado, tellado, lado, new THREE.MeshStandardMaterial({ map: fach, roughness: .9 }), lado]);
  m.position.set(0, fh / 2, -fd / 2); m.castShadow = m.receiveShadow = true; g.add(m);
  const cor = new THREE.Mesh(new THREE.BoxGeometry(fw + .6, .45, fd + .6), M(0xb5462f)); cor.position.set(0, fh + .22, -fd / 2); cor.castShadow = true; g.add(cor);
  const bandeira = new THREE.Mesh(new THREE.BoxGeometry(fw + .2, .2, .3), M(0xcbb589)); bandeira.position.set(0, fh * .73, .15); g.add(bandeira);
  for (const s of [-1, 1]) { const ma = new THREE.Mesh(new THREE.CylinderGeometry(.35, .42, .7, 12), M(0xb5462f)); ma.position.set(s * 2.6, .35, .6); ma.castShadow = true; g.add(ma);
    const hh = new THREE.Mesh(MOLDES.hortensias[s > 0 ? 0 : 1], MAT_VC); hh.position.set(s * 2.6, .55, .6); hh.scale.setScalar(.8); g.add(hh); }
  const beira = new THREE.Mesh(new THREE.BoxGeometry(fw + 3, .16, 2.2), new THREE.MeshStandardMaterial({ map: TX.granito, roughness: .9 })); beira.position.set(0, .08, .9); beira.receiveShadow = true; g.add(beira);
  g.visible = false; escena.add(g); edificio = g;
}

/* ---------- arranque ---------- */
function iniciar() {
  lenzo3d = document.getElementById("lenzo3d");
  renderer = new THREE.WebGLRenderer({ canvas: lenzo3d, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(G.devicePixelRatio || 1, 2));
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  escena = new THREE.Scene();
  camara = new THREE.PerspectiveCamera(50, W / H, .1, 100);
  crearTexturas(); crearMoldes();
  escena.background = TX.ceo;
  escena.fog = new THREE.Fog(0xead8b2, 32, 88);
  escena.add(new THREE.HemisphereLight(0xcfe3ff, 0x6b5a3a, 1.15));
  solLuz = new THREE.DirectionalLight(0xffe2b0, 2.5);
  solLuz.position.set(-14, 26, 10); solLuz.castShadow = true;
  solLuz.shadow.mapSize.set(1024, 1024);
  Object.assign(solLuz.shadow.camera, { left: -16, right: 16, top: 30, bottom: -24, near: 1, far: 80 });
  solLuz.shadow.camera.updateProjectionMatrix(); solLuz.shadow.bias = -.0006; solLuz.shadow.normalBias = .02;
  solLuz.target.position.set(0, 0, -16); escena.add(solLuz, solLuz.target);
  crearFondo(); crearChan(); crearDecorado(); crearMaricarmen(); crearEdificio();
  listo = true;
}

let camX = 0, ultimo = performance.now(), scroll = 0;
function render() {
  if (!listo) return;
  const agora = performance.now(), dt = Math.min(.05, (agora - ultimo) / 1000); ultimo = agora;
  relox.t += dt;
  for (const n of nubes) { n.position.x += dt * .6; if (n.position.x > 80) n.position.x = -80; }
  scroll = percorrido * U;
  // chan e decorado
  for (const [t, rep] of chans) t.offset.y = scroll / rep;
  for (const f of FILAS) {
    let z = ((f.userData.base + scroll) % PERIODO + PERIODO) % PERIODO;
    f.position.z = z - (PERIODO - 14);
    f.visible = f.position.z > -92;
    f.children.forEach(c => c.userData.fumes && animarFume(c));
  }
  actualizarObxectos();
  actualizarMaricarmen();
  // edificio
  const chegada = estado === "chegada";
  edificio.visible = chegada;
  let mirarY = .6, camY = 4.6, camZ = 8.6;
  if (chegada) {
    const zf = (edificioY - XOGADORA_Y) * U;
    edificio.position.set(0, 0, zf);
    const k = Math.max(0, Math.min(1, 1 - (-zf - 2.25) / 22));
    const s = k * k * (3 - 2 * k);
    mirarY = .6 + s * 4; camY = 4.6 - s * .6; camZ = 8.6 + s * 2.5;
    for (const f of FILAS) if (f.position.z < zf - 1) f.visible = false;
  }
  // cámara detrás de Maricarmen
  const objX = X3(xActual ?? 180) * .5;
  camX += (objX - camX) * Math.min(1, dt * 6);
  let sx = 0, sy = 0;
  if (axitar > 0) { sx = (Math.random() - .5) * axitar * .8; sy = (Math.random() - .5) * axitar * .8; }
  const tb = (turbo > 0 ? 1 : 0);
  camara.fov += ((50 + tb * 7) - camara.fov) * Math.min(1, dt * 3); camara.updateProjectionMatrix();
  camara.position.set(camX + sx, camY + sy, camZ);
  camara.lookAt(camX * .6, mirarY, -14);
  renderer.render(escena, camara);
  if (G.__info) G.__info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
}

// Pasa un punto do xogo 2D (preto de Maricarmen) á pantalla 3D
const v3 = new THREE.Vector3();
function proxectar(x, y) {
  if (!listo) return { x, y };
  v3.set(X3(x), Math.max(0, XOGADORA_Y - y) * U, 0).project(camara);
  return { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H };
}

try {
  const proba = document.createElement("canvas");
  if (!(proba.getContext("webgl2") || proba.getContext("webgl"))) throw new Error("sen WebGL");
  iniciar();
  let salonListo = false;
  const salon = () => { if (!salonListo) { iniciarSalon(renderer); salonListo = true; } renderSalon(); };
  G.Motor3D = { get listo() { return listo; }, render, proxectar, LONXE, salon };
  document.documentElement.classList.add("modo3d");
  G.dispatchEvent(new Event("motor3d"));
} catch (e) {
  console.warn("3D non dispoñible, segue en 2D:", e);
}
