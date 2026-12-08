// CardCapture home, the opening deck in real 3D (2026-12-08). home.js still lays every card out (where it is, its
// turn, its size, the pointer tilt) and hands the numbers over in window.__ccDeck; this draws the same cards as thin
// slabs with a lacquered face, so the light of the room slides across them as they turn. The card being scanned
// gets a soft light that runs down it with the scan line. The DOM cards stay for the price chips and as the fallback.
// three.js (MIT, assets/gl/LICENSE). No requests beyond this site's own files.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const deckEl = document.getElementById("deck");
const stage = deckEl?.querySelector(".dstage");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

function roundedMask(w, h, r) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.beginPath(); x.roundRect(0, 0, w, h, r); x.fill();
  return new THREE.CanvasTexture(c);
}
// a soft diagonal band of light; it slides across a card as the card turns (the printed foil catching the room)
function sheenTexture() {
  // a narrow foil shine: a soft band of teal, violet, white, pink and gold that slides across the card. It adds
  // colour, never a wash of light (the old lacquer mirrored the room and could blind a card; Marley 12-08)
  const c = document.createElement("canvas"); c.width = 512; c.height = 512;
  const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0.0, "rgba(255,255,255,0)"); g.addColorStop(0.40, "rgba(255,255,255,0)");
  g.addColorStop(0.445, "rgba(110,235,220,0.32)"); g.addColorStop(0.475, "rgba(190,175,255,0.5)"); g.addColorStop(0.5, "rgba(255,255,255,0.55)");
  g.addColorStop(0.525, "rgba(255,170,215,0.5)"); g.addColorStop(0.555, "rgba(255,215,140,0.3)");
  g.addColorStop(0.60, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(0.5, 0.5);
  return t;
}
function softShadow() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d"), g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, "rgba(0,0,0,0.75)"); g.addColorStop(0.55, "rgba(0,0,0,0.32)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

if (stage) {
  try { start(); } catch (e) { /* no WebGL: the DOM cards stay */ }
}

function start() {
  let W = 0, H = 0, D = 1, visible = true, raf = 0, shown = false;
  const canvas = document.createElement("canvas");
  canvas.className = "dgl"; canvas.setAttribute("aria-hidden", "true");
  stage.prepend(canvas);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  gl.setClearColor(0x000000, 0);
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const cam = new THREE.PerspectiveCamera(30, 1, 10, 20000);
  const key = new THREE.DirectionalLight(0xffffff, 1.2); scene.add(key);
  const scanLight = new THREE.PointLight(0xbff7ee, 0, 0, 0); scene.add(scanLight);   // the scan line's own light

  // one card is 0.716 x 1 (scaled to its height in pixels each frame)
  const body = new RoundedBoxGeometry(0.716, 1, 0.012, 4, 0.03);
  const faceGeo = new THREE.PlaneGeometry(0.716, 1);
  const mask = roundedMask(716, 1000, 33);
  const edge = new THREE.MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.45, metalness: 0.2 });
  const shadowTex = softShadow();
  const imgs = [...stage.querySelectorAll(".dcard .dface img")];
  const cards = imgs.map((img) => {
    const tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    const ready = () => { tex.needsUpdate = true; queue(); };
    if (img.complete && img.naturalWidth) ready(); else img.addEventListener("load", ready, { once: true });
    const g = new THREE.Group();
    const slab = new THREE.Mesh(body, edge);
    const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: tex, alphaMap: mask, alphaTest: 0.5, toneMapped: false }));
    face.position.z = 0.0062;
    // the lacquer: black, so only the reflections of the room and the lights add to the printed card
    const lacquer = new THREE.Mesh(faceGeo, new THREE.MeshPhysicalMaterial({
      color: 0x000000, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06,
      iridescence: 0.55, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 520],
      alphaMap: mask, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    lacquer.position.z = 0.0066;
    const sheenMap = sheenTexture();
    const sheen = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: sheenMap, alphaMap: mask, transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sheen.position.z = 0.007;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.5), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }));
    shadow.position.set(0.0, -0.06, -0.03);
    g.add(shadow, slab, face, sheen);   // no lacquer: it mirrored the room and blinded cards
    g.rotation.order = "ZYX";
    scene.add(g);
    return { g, face, lacquer, shadow, sheen, sheenMap };
  });

  const t0 = performance.now();
  const resize = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w === W && h === H) return;
    W = w; H = h;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(W, H, false);
    cam.aspect = W / H; D = (H / 2) / Math.tan(THREE.MathUtils.degToRad(15));
    cam.position.set(0, 0, D); cam.near = D * 0.2; cam.far = D * 3; cam.updateProjectionMatrix();
    key.position.set(-0.6 * W, 0.9 * H, D * 0.9);
  };
  function draw() {
    raf = 0;
    const s = window.__ccDeck;
    if (!s || !visible) return;
    resize();
    const time = (performance.now() - t0) / 1000;
    const { st, ch, act, actU, C } = s;
    cards.forEach((c, i) => {
      const v = st[i];
      if (!v) { c.g.visible = false; return; }
      const [x, y, rot, sc, op, z, ty, tx, , fin] = v;
      c.g.visible = op > 0.01;
      const k = ch * sc;
      // the card being read turns slowly in the light, as if held; the rest lie still
      const held = i === act && !reduce ? 1 - fin : 0;
      const wob = held * Math.min(1, Math.max(0, (actU - 0.08) / 0.2));
      c.g.position.set(x - W / 2, H / 2 - y, z * 0.25);
      c.g.rotation.set(THREE.MathUtils.degToRad(-tx) + Math.sin(time * 0.55 + i) * 0.06 * wob,
        THREE.MathUtils.degToRad(ty) + Math.sin(time * 0.42 + i * 2) * 0.13 * wob,
        THREE.MathUtils.degToRad(-rot));
      c.g.scale.set(k, k, k);
      c.face.material.opacity = op; c.face.material.transparent = op < 0.999;
      c.lacquer.material.opacity = op;
      // the band of light: where it sits follows how the card is turned (and, while scanned, the scan line)
      const turnK = c.g.rotation.y * 1.6 - c.g.rotation.x * 1.2 + (i === act ? (actU - 0.5) * 0.5 : 0);
      c.sheenMap.offset.set(0.25 - turnK, 0.25 - turnK);
      c.sheen.material.opacity = op * (i === act ? 0.42 : 0.26);
      c.shadow.material.opacity = op * (0.55 + 0.35 * (i === act ? 1 : 0)) * (1 - fin * 0.6);
    });
    // the scan light rides the scan line down the card being read
    const sw = act < 0 ? -1 : Math.min(1, Math.max(0, (actU - 0.36) / 0.28));
    if (sw > 0 && sw < 1 && C) {
      const yy = C[1] - ch / 2 + ch * (1 - Math.pow(1 - sw, 3));
      scanLight.position.set(C[0] - W / 2, H / 2 - yy, ch * 0.35);
      scanLight.intensity = Math.sin(Math.PI * sw) * 1.2;
    } else scanLight.intensity = 0;
    gl.render(scene, cam);
    if (!shown) { shown = true; deckEl.classList.add("gl-on"); }
    // keep turning the held card while the deck is on screen
    if (!reduce && act >= 0) queue();
  }
  function queue() { if (!raf && visible) raf = requestAnimationFrame(draw); }
  addEventListener("ccdeck", queue);
  addEventListener("resize", () => { W = 0; queue(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; queue(); }).observe(deckEl);
  queue();
}
