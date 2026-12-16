/* =====================================================================
   O SALÓN DE MARICARMEN EN 3D: porta tapiada, policías e escopeta
   As posicións dos axentes veñen do xogo 2D (posAxente), así que
   apuntar e acertar funciona exactamente igual ca antes.
   ===================================================================== */
import * as THREE from "three";

const FOV = 70, F = 300 / Math.tan(FOV / 2 * Math.PI / 180);   // focal en px do xogo
const OLLO = 2.0, HORIZ = 306;                                   // altura da cámara e liña do horizonte
const K_PROF = OLLO * F / (530 - HORIZ) * 1.45;                  // profundidade = K_PROF / escala
const ALTO_AXENTE = 128 * K_PROF / F;                            // así mide o mesmo ca o recadro de acerto
const FONDO = -K_PROF / .4, ANCHO = 3.85, TEITO = 5;

let sc, cam, R, listo = false, tx = {};
const rel = { t: 0 };

function tc(w, h, fn, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
const caixa = (w, h, d, m, x, y, z, pai) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; (pai || sc).add(b); return b; };

function texturas() {
  tx.papel = tc(256, 256, (x, w, h) => {
    x.fillStyle = "#eadfb6"; x.fillRect(0, 0, w, h);
    x.fillStyle = "rgba(160,140,90,.12)"; for (let i = 0; i < w; i += 32) x.fillRect(i, 0, 14, h);
    const flor = (px, py) => { x.fillStyle = "#d99aa0"; for (let a = 0; a < 4; a++) { x.beginPath(); x.ellipse(px + Math.cos(a * 1.57) * 7, py + Math.sin(a * 1.57) * 7, 6, 3.5, a * 1.57, 0, 7); x.fill(); } x.fillStyle = "#c8a032"; x.beginPath(); x.arc(px, py, 3, 0, 7); x.fill(); x.strokeStyle = "#8aa878"; x.lineWidth = 2; x.beginPath(); x.moveTo(px, py + 10); x.quadraticCurveTo(px + 8, py + 22, px + 2, py + 30); x.stroke(); };
    for (let y = 0; y < h; y += 64) for (let xx = (y / 64) % 2 * 32; xx < w + 32; xx += 64) flor(xx + 16, y + 20);
  }, [6, 3]);
  tx.madeira = tc(256, 256, (x, w, h) => {
    for (let i = 0; i < h; i += 32) { x.fillStyle = (i / 32) % 2 ? "#7d4f2c" : "#744828"; x.fillRect(0, i, w, 32); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(0, i, w, 2);
      for (let k = 0; k < 30; k++) { x.fillStyle = "rgba(50,25,8,.18)"; x.fillRect(Math.random() * w, i + 3 + Math.random() * 26, 20 + Math.random() * 60, 1); } }
  });
  tx.terrazo = tc(256, 256, (x, w, h) => {
    x.fillStyle = "#cbbfa8"; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { x.fillStyle = ["rgba(90,70,50,.35)", "rgba(255,255,255,.45)", "rgba(150,110,80,.35)", "rgba(60,60,60,.25)"][i % 4]; const r = .8 + Math.random() * 2.2; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, r, 0, 7); x.fill(); }
    x.fillStyle = "rgba(0,0,0,.12)"; x.fillRect(0, 0, w, 1.5); x.fillRect(0, 0, 1.5, h);
  }, [5, 9]);
  tx.alfombra = tc(256, 512, (x, w, h) => {
    x.fillStyle = "#7d2633"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "#d9b45a"; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28); x.lineWidth = 2; x.strokeRect(30, 30, w - 60, h - 60);
    x.fillStyle = "rgba(217,180,90,.5)";
    for (let y = 80; y < h - 60; y += 70) { x.beginPath(); x.moveTo(w / 2, y - 24); x.lineTo(w / 2 + 34, y); x.lineTo(w / 2, y + 24); x.lineTo(w / 2 - 34, y); x.fill(); }
    for (let i = 0; i < 4000; i++) { x.fillStyle = "rgba(0,0,0,.06)"; x.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
  });
  tx.cartel = tc(512, 128, (x, w, h) => {
    x.fillStyle = "#c9a46a"; x.beginPath(); x.moveTo(6, 8); x.lineTo(w - 4, 2); x.lineTo(w - 8, h - 6); x.lineTo(2, h - 2); x.fill();
    x.strokeStyle = "rgba(120,85,40,.25)"; for (let i = 10; i < w; i += 12) { x.beginPath(); x.moveTo(i, 8); x.lineTo(i, h - 8); x.stroke(); }
    x.fillStyle = "rgba(235,228,200,.9)"; x.fillRect(0, 0, 40, 14); x.fillRect(w - 40, 0, 40, 14);
    x.textAlign = "center"; x.textBaseline = "middle";
    x.font = '42px "Permanent Marker", "Comic Sans MS", cursive'; x.fillStyle = "#1b1b1b"; x.fillText("GRANDES TENEDORES", w / 2, 40);
    x.fillStyle = "#c62828"; x.fillText("FUERA DE MADRID", w / 2 + 4, 92);
  });
  tx.pintada = tc(512, 512, (x, w, h) => {
    x.fillStyle = "#c62828"; x.shadowColor = "#c62828"; x.shadowBlur = 6; x.textAlign = "left";
    [["FUERA", 120], ["FONDOS", 260], ["BUITRE", 400]].forEach(([t, y]) => {
      x.font = '900 110px Impact, "Arial Black", sans-serif'; x.fillText(t, 10, y);
      const an = x.measureText(t).width; x.shadowBlur = 0;
      for (let i = 0; i < 9; i++) { const dx = 20 + (i * 47) % (an - 30), l = 10 + (i * 13) % 34; x.fillRect(dx, y + 8, 4, l); x.beginPath(); x.arc(dx + 2, y + 8 + l, 4, 0, 7); x.fill(); }
      x.shadowBlur = 6;
    });
  });
  tx.bandeira = tc(256, 256, (x, w, h) => {
    x.fillStyle = "#111"; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 0); x.lineTo(w, h - 30); x.quadraticCurveTo(w / 2, h + 10, 0, h - 30); x.fill();
    x.strokeStyle = "#f2ead8"; x.lineWidth = 12; x.lineCap = "round";
    x.beginPath(); x.arc(w / 2, h / 2 - 10, 70, 0, 7); x.stroke();
    x.beginPath(); x.moveTo(w / 2 - 90, h / 2 + 80); x.lineTo(w / 2 + 14, h / 2); x.lineTo(w / 2 - 14, h / 2 - 20); x.lineTo(w / 2 + 90, h / 2 - 100); x.stroke();
    x.beginPath(); x.moveTo(w / 2 + 90, h / 2 - 100); x.lineTo(w / 2 + 50, h / 2 - 96); x.moveTo(w / 2 + 90, h / 2 - 100); x.lineTo(w / 2 + 86, h / 2 - 60); x.stroke();
  });
  tx.policia = tc(256, 128, (x, w, h) => {
    x.fillStyle = "#151515"; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; x.font = "bold 46px 'DejaVu Sans Web', sans-serif"; x.textAlign = "center"; x.fillText("POLICÍA", w / 2, 70);
    x.fillStyle = "#c8a032"; x.fillRect(w / 2 - 12, 86, 24, 24);
  });
  tx.escudo = tc(256, 512, (x, w, h) => {
    x.fillStyle = "rgba(190,215,240,.55)"; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 26); x.fill();
    x.strokeStyle = "#e6eef6"; x.lineWidth = 10; x.stroke();
    x.fillStyle = "#fff"; x.font = "bold 44px 'DejaVu Sans Web', sans-serif"; x.textAlign = "center"; x.fillText("POLICÍA", w / 2, h / 2);
    x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(30, 30, 18, h - 60);
  });
  tx.capitone = tc(256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#94603f"); g.addColorStop(1, "#6a4129"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let y = 32; y < h; y += 64) for (let xx = (y / 64 | 0) % 2 ? 0 : 32; xx < w + 32; xx += 64) {
      const r = x.createRadialGradient(xx, y, 1, xx, y, 30); r.addColorStop(0, "rgba(0,0,0,.35)"); r.addColorStop(.15, "rgba(0,0,0,.1)"); r.addColorStop(.6, "rgba(255,255,255,.06)"); r.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = r; x.fillRect(xx - 32, y - 32, 64, 64); x.fillStyle = "#3d2414"; x.beginPath(); x.arc(xx, y, 3.5, 0, 7); x.fill();
    }
  }, [5, 1.5]);
  tx.ganchillo = tc(256, 128, (x, w, h) => {
    x.strokeStyle = "#fbf7ee"; x.lineWidth = 3;
    for (let xx = 14; xx < w; xx += 24) for (let y = 14; y < h - 10; y += 24) { x.beginPath(); x.arc(xx, y, 9, 0, 7); x.stroke(); x.beginPath(); x.arc(xx, y, 3, 0, 7); x.stroke(); }
    for (let xx = 10; xx < w; xx += 16) { x.beginPath(); x.arc(xx, h - 8, 7, 0, Math.PI); x.stroke(); }
  });
  tx.foto = tc(128, 160, (x, w, h) => {
    x.fillStyle = "#d9b45a"; x.fillRect(0, 0, w, h); x.fillStyle = "#c9b79a"; x.fillRect(10, 10, w - 20, h - 20);
    x.fillStyle = "#fff"; x.beginPath(); x.arc(46, 60, 14, 0, 7); x.fill(); x.fillRect(32, 74, 28, 64);
    x.fillStyle = "#333"; x.beginPath(); x.arc(84, 56, 14, 0, 7); x.fill(); x.fillRect(70, 70, 28, 68);
  });
  tx.brillo = tc(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.3, "rgba(255,240,200,.6)"); g.addColorStop(1, "rgba(255,200,120,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  tx.reloxo = tc(128, 128, (x, w) => { x.fillStyle = "#f5ecd5"; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.strokeStyle = "#5e381c"; x.lineWidth = 6; x.stroke(); x.fillStyle = "#222"; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; x.fillRect(64 + Math.cos(a) * 48 - 2, 64 + Math.sin(a) * 48 - 2, 4, 4); }
    x.strokeStyle = "#222"; x.lineWidth = 4; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 26); x.moveTo(64, 64); x.lineTo(90, 76); x.stroke(); });
}

/* ---------- a habitación ---------- */
let porta, portaPeche, taboasPorta = [], pendulo, voando = [], lampLuz, flashLuz;
function habitacion() {
  const papel = new THREE.MeshStandardMaterial({ map: tx.papel, roughness: .95 });
  const madeira = new THREE.MeshStandardMaterial({ map: tx.madeira, roughness: .55 });
  const prof = -FONDO + 1;
  // Chan
  const chan = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO * 2, prof), new THREE.MeshStandardMaterial({ map: tx.terrazo, roughness: .35, metalness: .05 }));
  chan.rotation.x = -Math.PI / 2; chan.position.z = FONDO / 2 + .5; chan.receiveShadow = true; sc.add(chan);
  const alf = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 7), new THREE.MeshStandardMaterial({ map: tx.alfombra, roughness: 1 }));
  alf.rotation.x = -Math.PI / 2; alf.position.set(0, .01, -8.2); alf.receiveShadow = true; sc.add(alf);
  // Teito con moldura
  const teito = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO * 2, prof), M(0xefe5cf, { roughness: 1 }));
  teito.rotation.x = Math.PI / 2; teito.position.set(0, TEITO, FONDO / 2 + .5); sc.add(teito);
  const rosetón = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .06, 32), M(0xf7efdc)); rosetón.position.set(0, TEITO - .03, -7); sc.add(rosetón);
  // Paredes
  const fondoW = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO * 2, TEITO), papel); fondoW.position.set(0, TEITO / 2, FONDO); fondoW.receiveShadow = true; sc.add(fondoW);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(prof, TEITO), papel); p.rotation.y = -s * Math.PI / 2; p.position.set(s * ANCHO, TEITO / 2, FONDO / 2 + .5); p.receiveShadow = true; sc.add(p);
    caixa(.06, 1.1, prof, madeira, s * (ANCHO - .03), .55, FONDO / 2 + .5);
    caixa(.12, .14, prof, M(0xf7efdc), s * (ANCHO - .06), TEITO - .07, FONDO / 2 + .5);
  }
  caixa(ANCHO * 2, 1.1, .06, madeira, 0, .55, FONDO + .03);
  caixa(ANCHO * 2, .14, .12, M(0xf7efdc), 0, TEITO - .07, FONDO + .06);
  for (let x = -ANCHO + .4; x < ANCHO; x += .8) caixa(.6, .7, .02, M(0x6a4024), x, .55, FONDO + .07);
  // Oco da porta e corredor escuro
  const marco = M(0x5e381c, { roughness: .5 });
  caixa(.18, 3, .3, marco, -.95, 1.5, FONDO + .1); caixa(.18, 3, .3, marco, .95, 1.5, FONDO + .1); caixa(2.08, .2, .3, marco, 0, 3.05, FONDO + .1);
  const corr = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.95), M(0x120c08)); corr.position.set(0, 1.47, FONDO + .02); sc.add(corr);
  const luzCorr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshBasicMaterial({ color: 0x3a2a1a, transparent: true, opacity: .6 })); luzCorr.position.set(.2, 1.3, FONDO + .03); sc.add(luzCorr);
  // Porta: pechada e tapiada ou aberta
  porta = new THREE.Group(); porta.position.set(.9, 0, FONDO + .12); sc.add(porta);
  const folla = caixa(1.8, 2.95, .08, M(0x7d4a28, { roughness: .5 }), -.9, 1.475, 0, porta);
  for (const [y, h] of [[2.1, 1], [.75, 1.1]]) caixa(1.3, h, .02, M(0x6a3c1e), -.9, y, .05, porta);
  const pomo = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), M(0xd9b45a, { metalness: .9, roughness: .25 })); pomo.position.set(-1.6, 1.4, .08); porta.add(pomo);
  portaPeche = new THREE.Group(); sc.add(portaPeche);
  for (let i = 0; i < 5; i++) { const t = caixa(2.4, .28, .08, M(0xb48a5a, { roughness: .9 }), 0, .7 + i * .5, FONDO + .25, portaPeche); t.rotation.z = (i % 2 ? -.16 : .13); t.userData.base = t.rotation.z; taboasPorta.push(t);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(.035, 6, 4), M(0x555555, { metalness: .8 })); c.position.set(s * 1.0, 0, .05); t.add(c); } }
  for (const s of [-1, 1]) { const p = caixa(.16, 3.2, .16, M(0x8a6238), s * .8, 1.3, FONDO + .9, portaPeche); p.rotation.x = .35; p.rotation.z = s * -.12; }
  // Vitrina con vaixela
  const mv = M(0x5e381c, { roughness: .45 });
  caixa(1.5, 3, .6, mv, -2.35, 1.5, FONDO + .35);
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.4), new THREE.MeshPhysicalMaterial({ color: 0xcfe3f2, roughness: .05, metalness: 0, transmission: 0, transparent: true, opacity: .45 }));
  vidro.position.set(-2.35, 2.2, FONDO + .66); sc.add(vidro);
  for (const [px, py] of [[-2.65, 2.55], [-2.05, 2.55], [-2.65, 1.85], [-2.05, 1.85]]) {
    const pr = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .03, 24), M(0xffffff, { roughness: .2 })); pr.rotation.x = Math.PI / 2 - .2; pr.position.set(px, py, FONDO + .5); sc.add(pr);
    const bo = new THREE.Mesh(new THREE.TorusGeometry(.16, .012, 6, 24), M(0x2f6fb0)); bo.position.set(px, py, FONDO + .52); bo.rotation.x = -.2; sc.add(bo);
  }
  caixa(1.2, .04, .5, mv, -2.35, 1.5, FONDO + .4);
  // Reloxo de péndulo
  caixa(.85, 3.3, .45, mv, 2.25, 1.65, FONDO + .3);
  const esf = new THREE.Mesh(new THREE.CircleGeometry(.3, 32), new THREE.MeshStandardMaterial({ map: tx.reloxo })); esf.position.set(2.25, 2.85, FONDO + .53); sc.add(esf);
  const caixaP = new THREE.Mesh(new THREE.PlaneGeometry(.55, 1.6), M(0x2a1a10)); caixaP.position.set(2.25, 1.45, FONDO + .53); sc.add(caixaP);
  pendulo = new THREE.Group(); pendulo.position.set(2.25, 2.2, FONDO + .56); sc.add(pendulo);
  const vara = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.1, .02), M(0xd9b45a, { metalness: .9, roughness: .3 })); vara.position.y = -.55; pendulo.add(vara);
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .03, 20), vara.material); disco.rotation.x = Math.PI / 2; disco.position.y = -1.1; pendulo.add(disco);
  // Cadro da voda e cartel
  const foto = new THREE.Mesh(new THREE.PlaneGeometry(.6, .75), new THREE.MeshStandardMaterial({ map: tx.foto })); foto.position.set(.4, 3.75, FONDO + .02); foto.rotation.z = .03; sc.add(foto);
  const cart = new THREE.Mesh(new THREE.PlaneGeometry(3, .75), new THREE.MeshStandardMaterial({ map: tx.cartel, transparent: true, roughness: 1 })); cart.position.set(-.4, 4.35, FONDO + .03); cart.rotation.z = -.03; sc.add(cart);
  // Pintada e bandeira nas paredes laterais
  const pin = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshStandardMaterial({ map: tx.pintada, transparent: true, roughness: .9 })); pin.position.set(-2.45, 4.1, FONDO + .03); pin.scale.setScalar(.55); sc.add(pin);
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5, 8, 8), new THREE.MeshStandardMaterial({ map: tx.bandeira, transparent: true, side: THREE.DoubleSide, roughness: 1 }));
  ban.position.set(2.5, 4.15, FONDO + .05); ban.scale.setScalar(.65); ban.rotation.z = .04; sc.add(ban);
  // Balcóns con visillos (por aí entran axentes)
  for (const s of [-1, 1]) {
    const z = -K_PROF / .48;
    const ceo = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.3), new THREE.MeshBasicMaterial({ color: 0x9cc6ec })); ceo.rotation.y = -s * Math.PI / 2; ceo.position.set(s * (ANCHO - .01), 1.65, z); sc.add(ceo);
    caixa(.12, 3.5, .14, M(0xf2ead8), s * (ANCHO - .05), 1.75, z - .9); caixa(.12, 3.5, .14, M(0xf2ead8), s * (ANCHO - .05), 1.75, z + .9); caixa(.12, .14, 1.94, M(0xf2ead8), s * (ANCHO - .05), 3.43, z);
    const vis = new THREE.Mesh(new THREE.PlaneGeometry(.75, 3.2, 1, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .65, side: THREE.DoubleSide, roughness: 1 }));
    vis.rotation.y = -s * Math.PI / 2; vis.position.set(s * (ANCHO - .12), 1.75, z - .55); sc.add(vis);
    for (let k = 0; k < 6; k++) caixa(.04, .9, .04, M(0x2b2f3a, { metalness: .6 }), s * (ANCHO + .1), .45, z - .75 + k * .3);
  }
  // Mesiña coa televisión e planta
  const mm = M(0x6b4426, { roughness: .5 });
  caixa(1.1, .06, .8, mm, 2.9, 1.05, -4.6); for (const [dx, dz] of [[-.45, -.3], [.45, -.3], [-.45, .3], [.45, .3]]) caixa(.07, 1.05, .07, mm, 2.9 + dx, .52, -4.6 + dz);
  const tap = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .01, 24), new THREE.MeshStandardMaterial({ map: tx.ganchillo, transparent: true })); tap.position.set(2.9, 1.09, -4.6); sc.add(tap);
  const tv = caixa(.85, .7, .75, M(0x4a4038, { roughness: .4 }), 2.85, 1.45, -4.6); tv.rotation.y = -.6;
  const pant = new THREE.Mesh(new THREE.PlaneGeometry(.6, .5), new THREE.MeshStandardMaterial({ color: 0x8fb0a8, emissive: 0x4a7a72, emissiveIntensity: .7, roughness: .2 }));
  pant.position.set(0, 0, .38); tv.add(pant);
  for (const s of [-1, 1]) { const an = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .6), M(0x222222)); an.position.set(s * .15, .6, 0); an.rotation.z = s * .5; tv.add(an); }
  const pota = new THREE.Mesh(new THREE.CylinderGeometry(.28, .22, .5, 16), M(0xb5462f, { roughness: .7 })); pota.position.set(-3.1, .25, -4); pota.castShadow = true; sc.add(pota);
  for (let k = 0; k < 9; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), M(0x3f7a3a)); const a = k * .7; f.scale.set(1, .45, .6); f.position.set(-3.1 + Math.cos(a) * .25, .6 + (k % 3) * .14, -4 + Math.sin(a) * .25); f.rotation.set(a, a, .4); f.castShadow = true; sc.add(f); }
  // Lámpada de araña
  const ouro = M(0xd9b45a, { metalness: .85, roughness: .3 });
  const cad = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .8), M(0x8a7a5a)); cad.position.set(0, TEITO - .4, -7); sc.add(cad);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(.55, .04, 8, 32), ouro); aro.rotation.x = Math.PI / 2; aro.position.set(0, TEITO - .85, -7); sc.add(aro);
  const bomb = new THREE.MeshStandardMaterial({ color: 0xfff6d6, emissive: 0xffe0a0, emissiveIntensity: 2 });
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; const b = new THREE.Mesh(new THREE.SphereGeometry(.08, 10, 8), bomb); b.position.set(Math.cos(a) * .55, TEITO - .75, -7 + Math.sin(a) * .55); sc.add(b);
    const br = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx.brillo, color: 0xffd890, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55 })); br.scale.set(.6, .6, 1); br.position.copy(b.position); sc.add(br); }
  // Sofá en primeiro plano
  const sofa = new THREE.Group(); sofa.position.set(0, 0, -1.6); sc.add(sofa);
  const cuero = new THREE.MeshStandardMaterial({ map: tx.capitone, roughness: .55, color: 0xffffff });
  const resp = new THREE.Mesh(new THREE.CapsuleGeometry(.3, 5.2, 8, 16), cuero); resp.rotation.z = Math.PI / 2; resp.position.set(0, 1.1, 0); sofa.add(resp);
  caixa(5.8, 1.1, .5, cuero, 0, .55, .1, sofa);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(.32, .6, 8, 12), cuero); b.position.set(s * 2.95, .9, .2); sofa.add(b); }
  const gan = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .55), new THREE.MeshStandardMaterial({ map: tx.ganchillo, transparent: true, side: THREE.DoubleSide, roughness: 1 }));

  // Luces
  sc.add(new THREE.HemisphereLight(0xfff2d8, 0x4a3020, .9));
  lampLuz = new THREE.SpotLight(0xffd9a0, 60, 20, 1.15, .6, 1.4); lampLuz.position.set(0, TEITO - 1, -7); lampLuz.target.position.set(0, 0, -7.5);
  lampLuz.castShadow = true; lampLuz.shadow.mapSize.set(1024, 1024); lampLuz.shadow.bias = -.0008; sc.add(lampLuz, lampLuz.target);
  const fiestra = new THREE.DirectionalLight(0xcfe3ff, .9); fiestra.position.set(-6, 4, -10); fiestra.target.position.set(1, 0, -6); sc.add(fiestra, fiestra.target);
  const teitoLuz = new THREE.PointLight(0xffe2b0, 14, 12, 1.2); teitoLuz.position.set(0, TEITO - 1.2, -6.6); sc.add(teitoLuz);
  const fronte = new THREE.PointLight(0xffe6c0, 4, 9, 1.5); fronte.position.set(0, 2.6, -1); sc.add(fronte);
  flashLuz = new THREE.PointLight(0xffc860, 0, 12, 1.5); flashLuz.position.set(.2, 1.8, -1.6); sc.add(flashLuz);
}

/* ---------- antidisturbios ---------- */
const MOLDE = {};
function moldes() {
  MOLDE.azul = M(0x1b2a52, { roughness: .7 });
  MOLDE.negro = M(0x151515, { roughness: .5 });
  MOLDE.pel = M(0xf1c9a5, { roughness: .7 });
  MOLDE.casco = M(0x16213f, { metalness: .35, roughness: .25 });
  MOLDE.ouro = M(0xc8a032, { metalness: .8, roughness: .3 });
  MOLDE.viseira = new THREE.MeshStandardMaterial({ color: 0xaac8e6, transparent: true, opacity: .4, roughness: .05, metalness: .2 });
  MOLDE.chaleco = new THREE.MeshStandardMaterial({ map: tx.policia, roughness: .6 });
  MOLDE.escudo = new THREE.MeshStandardMaterial({ map: tx.escudo, transparent: true, roughness: .1, metalness: .1, side: THREE.DoubleSide, depthWrite: false });
  MOLDE.estrela = new THREE.MeshBasicMaterial({ color: 0xffd166 });
}
// Mide ALTO_AXENTE (≈1,66) de alto: escala en unidades "px de 2D" /128
function novoAxente3D() {
  const k = ALTO_AXENTE / 135;                 // 135 px de 2D: dos pés ao casco
  const g = new THREE.Group(), c = new THREE.Group(); g.add(c); c.scale.setScalar(k);
  const azul = MOLDE.azul.clone();
  const parte = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; c.add(o); return o; };
  const pernas = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(s * 9, 48, 0); c.add(piv);
    const p = new THREE.Mesh(new THREE.CapsuleGeometry(6, 30, 4, 8), azul); p.position.y = -22; p.castShadow = true; piv.add(p);
    const xo = new THREE.Mesh(new THREE.BoxGeometry(13, 12, 9), MOLDE.negro); xo.position.set(0, -24, 4); piv.add(xo);
    const bota = new THREE.Mesh(new THREE.BoxGeometry(13, 8, 20), MOLDE.negro); bota.position.set(0, -44, 4); bota.castShadow = true; piv.add(bota);
    pernas.push(piv);
  }
  const torso = parte(new THREE.CapsuleGeometry(20, 26, 6, 12), azul, 0, 72, 0); torso.scale.z = .7;
  const chal = parte(new THREE.BoxGeometry(34, 34, 10), [MOLDE.negro, MOLDE.negro, MOLDE.negro, MOLDE.negro, MOLDE.chaleco, MOLDE.negro], 0, 76, 10);
  parte(new THREE.BoxGeometry(44, 6, 30), MOLDE.negro, 0, 52, 0);
  const brazos = [];
  for (const s of [-1, 1]) {
    parte(new THREE.SphereGeometry(9, 10, 8), MOLDE.negro, s * 22, 92, 0);
    const piv = new THREE.Group(); piv.position.set(s * 25, 90, 0); c.add(piv);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(5.5, 26, 4, 8), azul); b.position.y = -18; b.castShadow = true; piv.add(b);
    const luva = new THREE.Mesh(new THREE.SphereGeometry(6, 8, 6), MOLDE.negro); luva.position.y = -36; piv.add(luva);
    if (s > 0) { const def = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 40, 8), MOLDE.negro); def.position.set(4, -40, 12); def.rotation.x = 1.1; piv.add(def); }
    brazos.push(piv);
  }
  const cab = new THREE.Group(); cab.position.y = 110; c.add(cab);
  const cara = new THREE.Mesh(new THREE.SphereGeometry(13, 16, 12), MOLDE.pel); cara.castShadow = true; cab.add(cara);
  const casco = new THREE.Mesh(new THREE.SphereGeometry(17, 18, 12, 0, Math.PI * 2, 0, Math.PI * .55), MOLDE.casco); casco.position.y = 2; casco.castShadow = true; cab.add(casco);
  const ala = new THREE.Mesh(new THREE.TorusGeometry(15.5, 2.2, 6, 24), MOLDE.casco); ala.rotation.x = Math.PI / 2; ala.position.y = 0; cab.add(ala);
  const placa = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 2), MOLDE.ouro); placa.position.set(0, 14, 14); cab.add(placa);
  const vis = new THREE.Mesh(new THREE.SphereGeometry(16.5, 18, 8, -1, 2, 1.2, .9), MOLDE.viseira); vis.position.y = 1; cab.add(vis);
  const ollos = [];
  for (const s of [-1, 1]) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 6), MOLDE.negro); o.position.set(s * 5, 1, 12); cab.add(o); ollos.push(o);
    const ce = new THREE.Mesh(new THREE.BoxGeometry(7, 1.6, 1.5), MOLDE.negro); ce.position.set(s * 5, 6, 12.3); ce.rotation.z = s * .35; cab.add(ce);
  }
  const boca = new THREE.Mesh(new THREE.BoxGeometry(8, 1.4, 1.5), MOLDE.negro); boca.position.set(0, -6, 12.5); cab.add(boca);
  const esc = new THREE.Mesh(new THREE.BoxGeometry(46, 92, 2), MOLDE.escudo); esc.position.set(-10, 55, 26); c.add(esc);
  const estrelas = [];
  for (let i = 0; i < 3; i++) { const e = new THREE.Mesh(new THREE.OctahedronGeometry(3.5), MOLDE.estrela); e.visible = false; c.add(e); estrelas.push(e); }
  g.userData = { pernas, brazos, esc, estrelas, azul, cab, c };
  return g;
}

const axs = new Map();
function poñerAxentes() {
  const lista = axentes;
  const vistos = new Set();
  for (const a of lista) {
    if (a.retraso > 0) continue;
    let g = axs.get(a);
    if (!g) { g = novoAxente3D(); axs.set(a, g); sc.add(g); }
    vistos.add(a);
    const { x, s } = posAxente(a);
    const d = K_PROF / s;
    g.position.set((x - 180) * d / F, 0, -d);
    const u = g.userData;
    g.lookAt(0, 0, 0); // miran a Maricarmen
    const parado = a.caendo || a.parado || a.quieto;
    const paso = parado ? 0 : Math.sin(rel.t * 9 + a.fase);
    u.pernas[0].rotation.x = paso * .5; u.pernas[1].rotation.x = -paso * .5;
    u.brazos[0].rotation.x = -paso * .4; u.brazos[1].rotation.x = paso * .4 - .3;
    u.c.position.y = Math.abs(paso) * 1.5 * ALTO_AXENTE / 135;
    u.azul.color.set(a.golpe > 0 ? 0xffffff : 0x1b2a52); u.azul.emissive.set(a.golpe > 0 ? 0x888888 : 0x000000);
    u.esc.visible = a.escudo && a.vida > 1;
    if (a.caendo) {
      const c = 1 - a.caendo / .7;
      u.c.rotation.x = -c * 1.4; u.c.position.y = 0;
      u.estrelas.forEach((e, i) => { e.visible = true; const an = rel.t * 6 + i * 2.1; e.position.set(Math.cos(an) * 18, 135 + Math.sin(an * 2) * 4, Math.sin(an) * 18); e.rotation.y = rel.t * 5; });
      g.visible = c < .95;
    }
  }
  for (const [a, g] of axs) if (!vistos.has(a)) { sc.remove(g); axs.delete(a); }
}

/* ---------- escopeta en primeira persoa ---------- */
let arma, boca, lume;
function escopeta() {
  arma = new THREE.Group(); cam.add(arma);
  const aceiro = M(0x30343c, { metalness: .9, roughness: .28 });
  const nogal = M(0x7a4a26, { roughness: .45 });
  const canos = new THREE.Group(); arma.add(canos);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .9, 14), aceiro); c.rotation.x = Math.PI / 2; c.position.set(s * .023, 0, -.45); canos.add(c); }
  const fuste = new THREE.Mesh(new THREE.BoxGeometry(.07, .05, .35), nogal); fuste.position.set(0, -.035, -.35); arma.add(fuste);
  const cerr = new THREE.Mesh(new THREE.BoxGeometry(.075, .075, .14), aceiro); cerr.position.set(0, -.01, .05); arma.add(cerr);
  const culata = new THREE.Mesh(new THREE.BoxGeometry(.065, .11, .42), nogal); culata.position.set(0, -.07, .3); culata.rotation.x = .18; arma.add(culata);
  // brazos coa rebeca vermella
  const la = M(0xb23a48, { roughness: .95 }), pel = M(0xf1c9a5, { roughness: .7 });
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(.05, .065, .5, 10), la); b1.rotation.x = Math.PI / 2 - .3; b1.position.set(-.08, -.1, -.1); arma.add(b1);
  const m1 = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), pel); m1.position.set(-.04, -.05, -.33); arma.add(m1);
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(.05, .065, .4, 10), la); b2.rotation.x = Math.PI / 2 - .5; b2.position.set(.07, -.16, .3); arma.add(b2);
  const m2 = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), pel); m2.position.set(.03, -.1, .14); arma.add(m2);
  boca = new THREE.Object3D(); boca.position.set(0, 0, -.92); arma.add(boca);
  lume = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx.brillo, color: 0xffc040, blending: THREE.AdditiveBlending, depthWrite: false }));
  lume.scale.set(.5, .5, 1); lume.visible = false; boca.add(lume);
}

/* ---------- arranque e debuxo ---------- */
export function iniciarSalon(renderer) {
  R = renderer;
  sc = new THREE.Scene(); sc.background = new THREE.Color(0x1c130d);
  cam = new THREE.PerspectiveCamera(FOV, 360 / 600, .05, 60);
  cam.position.set(0, OLLO, 0); cam.rotation.x = -Math.atan((HORIZ - 300) / F);
  sc.add(cam);
  texturas(); moldes(); habitacion(); escopeta();
  listo = true;
}

let ultimo = performance.now(), estabaRota = false;
const rc = new THREE.Raycaster(), v2 = new THREE.Vector2();
export function renderSalon() {
  if (!listo) return;
  const agora = performance.now(), dt = Math.min(.05, (agora - ultimo) / 1000); ultimo = agora; rel.t += dt;
  const enEscena = estado === "escena";
  // Zoom á porta no comezo (o mesmo ca no 2D)
  let z = 1;
  if (enEscena) {
    const zm = 1.9;
    z = escenaT < ESCENA_ROMPE ? 1.5 + (zm - 1.5) * Math.min(1, escenaT / (ESCENA_ROMPE * .8))
      : zm - (zm - 1) * Math.min(1, (escenaT - ESCENA_ROMPE) / (ESCENA_FIN - ESCENA_ROMPE - .3));
  }
  cam.fov = 2 * Math.atan(Math.tan(FOV / 2 * Math.PI / 180) / z) * 180 / Math.PI;
  cam.updateProjectionMatrix();
  const ax = axitar > 0 ? axitar : 0;
  cam.position.set((Math.random() - .5) * ax * .25, OLLO + (Math.random() - .5) * ax * .25, 0);
  // Porta
  portaPeche.visible = !portaRota;
  porta.rotation.y = portaRota ? -1.25 : 0;
  if (!portaRota) {
    const solta = Object.keys(eventosEscena || {}).filter(k => k[0] === "g" && GOLPES[+k.slice(1)][1] >= 1).length;
    const sx = golpePorta > 0 ? (Math.random() - .5) * .06 : 0;
    portaPeche.position.x = sx;
    taboasPorta.forEach((t, i) => t.rotation.z = t.userData.base + (i < solta ? (i % 2 ? -.12 : .14) : 0));
  }
  if (!portaRota && voando.length) { voando.forEach(b => sc.remove(b.m)); voando = []; }
  if (portaRota && !estabaRota) {
    voando = taboasPorta.map(t => { const m = t.clone(); m.position.copy(t.position); sc.add(m);
      return { m, v: new THREE.Vector3((Math.random() - .5) * 4, 2 + Math.random() * 3, 3 + Math.random() * 4), r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), t: 2.5 }; });
  }
  estabaRota = portaRota;
  for (const b of voando) {
    b.t -= dt; b.v.y -= 9.8 * dt; b.m.position.addScaledVector(b.v, dt);
    if (b.m.position.y < .1) { b.m.position.y = .1; b.v.y *= -.3; b.v.x *= .6; b.v.z *= .6; b.r.multiplyScalar(.6); }
    b.m.rotation.x += b.r.x * dt; b.m.rotation.y += b.r.y * dt; b.m.rotation.z += b.r.z * dt;
  }
  if (!enEscena && voando.length && estado === "disparos") { /* as táboas quedan no chan */ }
  pendulo.rotation.z = Math.sin(rel.t * 3) * .2;
  poñerAxentes();
  // Escopeta apuntando á mira
  arma.visible = !enEscena;
  if (!enEscena) {
    const agach = recargando > 0 ? Math.min(1, recargando * 3, (1.2 - recargando) * 6) : 0;
    v2.set(miraX / 180 - 1, -(miraY / 300 - 1)); rc.setFromCamera(v2, cam);
    const dir = rc.ray.direction.clone().applyQuaternion(cam.quaternion.clone().invert()).normalize();
    arma.position.set(.13, -.3 - agach * .5, -.3 + retroceso * .1);
    const obx = dir.multiplyScalar(9).sub(arma.position).normalize();
    arma.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), obx);
    arma.rotateX(retroceso * .25 + agach * -.6);
    lume.visible = fogonazo > 0; lume.material.rotation = Math.random() * 6;
    lume.scale.setScalar(.35 + Math.random() * .25);
    flashLuz.intensity = fogonazo > 0 ? 25 : 0;
  }
  R.render(sc, cam);
  if (globalThis.__info) globalThis.__info = { calls: R.info.render.calls, tris: R.info.render.triangles };
}
