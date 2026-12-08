// CardCapture home, "And now, a community." (2026-12-08) — the turn from the app film, on the page and driven by
// scrolling. Six profile cards in 3D, the app's own "People to follow" tiles grown up: the example members
// (AI-generated faces, made-up people, labelled on the page), each with the reason the app gives for suggesting
// them. The world turns from the scanner's night to the community's purple, the cards are dealt faster and faster
// with "You" landing last and heaviest, follow lines draw between avatars, focus pulls onto you, and a circle opens
// from your avatar into the feed itself.
// three.js (MIT) and Lemo-Opuscar's depth of field (MIT, see dof.js). No requests beyond this site's own files.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeDof } from "./dof.js";

const sec = document.getElementById("turn");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const expoInOut = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2);
const quintInOut = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2);

// The timeline, in "film seconds" (u); scrolling through the section runs u from 0 to END.
const HEAD = [0.15, 0.85];                                 // "And now," then "a community."
const DEAL = [1.25, 1.68, 2.03, 2.31, 2.53, 2.82];         // shrinking intervals; You lands last
const FLIGHT = 0.8;
// who follows whom, chosen per arrangement so no thread crosses a face: neighbours, and the arc over You
const LINKS_WIDE = [[1, 5], [2, 5], [0, 1], [3, 2], [1, 2]];
const LINKS_TALL = [[2, 5], [3, 5], [0, 1], [0, 5], [1, 5], [4, 5]];
const LINES_AT = 3.45, YOU_AT = 5.6, IRIS_AT = 7.4, IRIS = 0.9, END = 9.0;

if (sec) { try { start(); } catch (e) { sec.classList.add("t-flat"); } }

function start() {
  const cfg = JSON.parse(sec.dataset.turn);
  const stick = sec.querySelector(".tstick"), canvas = sec.querySelector(".tgl"), svg = sec.querySelector(".tlinks");
  const lines1 = [...sec.querySelectorAll(".tl")], feed = sec.querySelector(".tfeed"), video = sec.querySelector(".tfeed video");
  const phone = sec.querySelector(".tphone");
  const MEMBERS = cfg.members;

  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  gl.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const cam = new THREE.PerspectiveCamera(28, 16 / 9, 1, 200);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-6, 9, 12); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc9a8ff, 1.2); rim.position.set(9, 4, -8); scene.add(rim);

  // the world: night → the community's purple, painted as the background the depth of field sees
  const bgC = document.createElement("canvas"); bgC.width = 64; bgC.height = 64;
  const bgTex = new THREE.CanvasTexture(bgC); bgTex.colorSpace = THREE.SRGBColorSpace; scene.background = bgTex;
  let bgK = -1;
  const paintBg = (k) => {
    k = Math.round(k * 40) / 40; if (k === bgK) return; bgK = k;
    const x = bgC.getContext("2d"), mixc = (a, b) => a.map((v, i) => Math.round(lerp(v, b[i], k)));
    const g = x.createRadialGradient(35, 18, 2, 35, 22, 52);
    g.addColorStop(0, `rgb(${mixc([17, 25, 26], [74, 42, 134])})`);
    g.addColorStop(0.52, `rgb(${mixc([9, 12, 13], [42, 23, 83])})`);
    g.addColorStop(1, `rgb(${mixc([7, 9, 10], [20, 11, 42])})`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); bgTex.needsUpdate = true;
    stick.style.setProperty("--tk", k);
  };

  const load = (src) => new Promise((ok) => { const i = new Image(); i.decoding = "async"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const rr = (x, X, Y, W, H, r) => { x.beginPath(); x.roundRect(X, Y, W, H, r); };
  const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, "Segoe UI", Roboto, sans-serif';
  async function tileTexture(m) {
    const [face, pull] = await Promise.all([load(m.face), load(m.pull)]);
    const c = document.createElement("canvas"); c.width = 900; c.height = 1200; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 1200); g.addColorStop(0, m.you ? "#3a2470" : "#2c1c58"); g.addColorStop(1, "#1a1036");
    rr(x, 0, 0, 900, 1200, 84); x.fillStyle = g; x.fill();
    x.save(); rr(x, 0, 0, 900, 1200, 84); x.clip();
    x.strokeStyle = m.you ? "rgba(255,141,176,0.95)" : "rgba(255,255,255,0.10)"; x.lineWidth = m.you ? 12 : 4; x.stroke(); x.restore();
    if (face) { x.save(); x.beginPath(); x.arc(450, 300, 190, 0, Math.PI * 2); x.clip(); x.drawImage(face, 260, 110, 380, 380); x.restore(); }
    x.beginPath(); x.arc(450, 300, 196, 0, Math.PI * 2); x.strokeStyle = m.you ? "#ff8db0" : "rgba(255,255,255,0.22)"; x.lineWidth = 10; x.stroke();
    x.textAlign = "center"; x.fillStyle = "#f5f5f7"; x.font = `700 96px ${FONT}`; x.fillText(m.name, 450, 640);
    x.fillStyle = "#b9aed6"; x.font = `500 54px ${FONT}`; x.fillText("@" + m.h, 450, 712);
    x.fillStyle = m.you ? "#d9d0f2" : "#ff8db0"; x.font = `600 48px ${FONT}`; x.fillText(m.why, 450, 800);
    if (pull) {
      x.save(); x.translate(450, 1010); x.rotate(m.you ? 0 : -0.05);
      rr(x, -105, -147, 210, 294, 14); x.clip(); x.drawImage(pull, -105, -147, 210, 294); x.restore();
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    return tex;
  }
  const slabGeo = new RoundedBoxGeometry(3.04, 4.04, 0.12, 6, 0.27), faceGeo = new THREE.PlaneGeometry(3, 4);
  const TILES = MEMBERS.map((m) => {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(slabGeo, new THREE.MeshPhysicalMaterial({ color: 0x1c1238, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 }));
    const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5, toneMapped: false, opacity: 0 }));
    face.position.z = 0.062; g.add(slab, face); g.visible = false; scene.add(g);
    tileTexture(m).then((t) => { face.material.map = t; face.material.opacity = 1; face.material.needsUpdate = true; dirty = true; queue(); });
    return g;
  });
  const AVATAR = new THREE.Vector3(0, 4 * (0.5 - 300 / 1200), 0.07);
  const NS = "http://www.w3.org/2000/svg";
  const LINES = LINKS_TALL.map(() => {
    const p = document.createElementNS(NS, "path"), d = document.createElementNS(NS, "circle");
    p.setAttribute("pathLength", "1"); d.setAttribute("r", "4"); svg.append(p, d); return [p, d];
  });

  // two arrangements: the film's arc on a wide screen, three rows on a tall one
  const ARC = [[-7.3, -0.55, -1.7, 0.30], [-4.4, -0.2, -0.55, 0.16], [4.4, -0.2, -0.55, -0.16], [7.3, -0.55, -1.7, -0.30], [0, 1.6, -3.2, 0], [0, -0.75, 1.1, 0]];
  const ROWS = [[-1.75, 3.9, -1.8, 0.10], [1.75, 3.9, -1.8, -0.10], [-2.5, -0.4, -1.3, 0.22], [2.5, -0.4, -1.3, -0.22], [0, -4.3, -1.9, 0], [0, -0.2, 1.6, 0]];
  let W = 0, H = 0, tall = false, post = null, dirty = true;
  const resize = () => {
    const w = stick.clientWidth, h = stick.clientHeight;
    if (w === W && h === H) return false;
    W = w; H = h; tall = W / H < 1.05;
    const pr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.5);
    gl.setPixelRatio(pr); gl.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix();
    if (!post) post = makeDof(gl, scene, cam, W * pr, H * pr);
    post.setSize(W, H);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    return true;
  };
  const RIM = new THREE.Vector3(0.66, 4 * (0.5 - 300 / 1200), 0.07);
  const rimPx = (i) => { const v = RIM.clone().applyMatrix4(TILES[i].matrixWorld).project(cam), [cx] = onScreen(i); return Math.abs((v.x + 1) / 2 * W - cx); };
  const onScreen = (i) => {
    const v = AVATAR.clone().applyMatrix4(TILES[i].matrixWorld).project(cam);
    return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H];
  };

  function render(u) {
    const slots = tall ? ROWS : ARC;
    // the camera: a slow push in and a slight drift across (no shake); further back when the screen is narrower
    const k = clamp((u - 0.6) / 7), back = tall ? 1 : Math.max(1, 1.7 / cam.aspect);
    if (tall) { cam.position.set(lerp(0.8, -0.3, expoInOut(k)), lerp(0.6, 0.2, expoInOut(k)), lerp(39, 34, quintInOut(k))); cam.lookAt(0, 0.9, 0); }
    else { cam.position.set(lerp(1.6, -0.8, expoInOut(k)), lerp(1.2, 0.4, expoInOut(k)), lerp(26.5, 21.5, quintInOut(k)) * back); cam.lookAt(0, 1.7, 0); }
    cam.updateMatrixWorld();
    MEMBERS.forEach((m, i) => {
      const [sx, sy, sz, ry] = slots[i], g = TILES[i];
      const f = clamp((u - DEAL[i]) / FLIGHT), e = expoOut(f);
      const land = clamp((u - DEAL[i] - FLIGHT * 0.55) / 0.35), press = 1 - 0.035 * Math.sin(Math.PI * land);
      const hero = m.you ? expoInOut(clamp((u - YOU_AT) / 1.4)) : 0;
      g.position.set(lerp(0, sx, e), lerp(-9, sy, e) + Math.sin(u * 0.7 + i * 1.3) * 0.05 * f + hero * 0.55, lerp(-14, sz, e) + hero * (tall ? 2.0 : 2.1));
      g.rotation.set(lerp(-1.1, 0, e), lerp(i % 2 ? 0.7 : -0.7, ry, e) + Math.sin(u * 0.5 + i) * 0.015 * f, lerp(i % 2 ? -0.5 : 0.5, 0, e));
      g.scale.setScalar(press);
      g.visible = u >= DEAL[i] && (tall || i !== 4);
    });
    scene.updateMatrixWorld();
    const youD = cam.position.distanceTo(TILES[5].position);
    const pull = expoInOut(clamp((u - (YOU_AT - 0.1)) / 1.2));
    post.dof.focus = lerp(cam.position.distanceTo(new THREE.Vector3(0, 0, -0.5)), youD, pull);
    post.dof.aper = 520 * (H * gl.getPixelRatio() / 1080);
    post.dof.maxCoc = lerp(1.2, 3, pull) * (H * gl.getPixelRatio() / 1080);
    paintBg(expoInOut(clamp(u / 1.1)));
    post.composer.render();
    const links = tall ? LINKS_TALL : LINKS_WIDE;
    LINES.forEach(([p, dot], j) => {
      if (j >= links.length) { p.style.opacity = dot.style.opacity = 0; return; }
      const [a, b] = links[j];
      let [x1, y1] = onScreen(a), [x2, y2] = onScreen(b);
      const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, r1 = rimPx(a) + 5, r2 = rimPx(b) + 5;
      x1 += ux * r1; y1 += uy * r1; x2 -= ux * r2; y2 -= uy * r2;
      let nx = uy, ny = -ux; if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }   // bow upwards (or outwards)
      const bow = Math.min(0.3 * L, 110), cx = (x1 + x2) / 2 + nx * bow, cy = (y1 + y2) / 2 + ny * bow;
      const d = expoOut(clamp((u - LINES_AT - j * 0.18) / 0.8)), keep = 1 - 0.5 * clamp((u - (YOU_AT - 0.4)) / 0.8);
      p.setAttribute("d", `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      p.style.strokeDashoffset = (1 - d).toFixed(4);
      p.style.opacity = d > 0 ? keep : 0;
      dot.setAttribute("cx", x2.toFixed(1)); dot.setAttribute("cy", y2.toFixed(1));
      dot.style.opacity = d > 0.97 ? keep : 0;
    });
    lines1.forEach((el, i) => el.classList.toggle("in", u >= HEAD[i]));
    // the iris: a circle opens on your avatar and travels to your avatar in the app's top bar
    const ik = quintInOut(clamp((u - IRIS_AT) / IRIS));
    if (ik > 0) {
      const [ax, ay] = onScreen(5), pr = phone.getBoundingClientRect(), sr = stick.getBoundingClientRect();
      const tx = pr.left - sr.left + pr.width * 0.868, ty = pr.top - sr.top + pr.height * 0.117;
      const r = Math.hypot(W, H) * 1.05 * ik + 34 * (1 - ik) + 2;
      feed.style.clipPath = ik >= 1 ? "none" : `circle(${r.toFixed(1)}px at ${lerp(ax, tx, ik).toFixed(1)}px ${lerp(ay, ty, ik).toFixed(1)}px)`;
      feed.style.visibility = "visible";
      if (video && video.paused && !reduce) video.play().catch(() => {});
    } else {
      feed.style.visibility = "hidden";
      if (video && !video.paused) video.pause();
    }
    sec.classList.toggle("t-done", ik >= 1);
  }

  // scrolling sets where the film should be; the film glides there (so a flick still reads as motion)
  let cur = null, raf = 0, visible = false;
  const target = () => {
    const r = sec.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight)) * END;
  };
  function tick() {
    raf = 0;
    const t = target();
    const resized = resize();
    const next = cur === null || reduce ? t : cur + (t - cur) * 0.14;
    const moving = Math.abs(t - next) > 0.002;
    if (resized || dirty || next !== cur) { cur = moving ? next : t; dirty = false; render(cur); }
    if (moving) queue();
  }
  function queue() { if (!raf && visible) raf = requestAnimationFrame(tick); }
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible && video) video.pause(); queue(); }, { rootMargin: "200px 0px" }).observe(sec);
  sec.classList.add("t-gl");
}
