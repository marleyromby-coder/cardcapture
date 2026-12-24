// "One photo. A whole page, priced." — a binder page on a table by the window. One photo from above, then every card
// rises on a stack with one sheet for each dollar it is worth: the page is its own chart. (2026-12-23)
import { THREE, stage, clamp, lerp, span, smooth, inOut, settle, paperwork, drawn, cardGeometry, CW, CH } from "./kit.js";

const sec = document.getElementById("pageintro");
if (sec) stage(sec, build);

function build(st) {
  const { gl, scene, cam, cfg } = st;
  const GAP = .2, SPINE = 1.05, PW = 3 * CW + 4 * GAP + SPINE, PD = 3 * CH + 4 * GAP, TALLEST = 8.4;
  const most = Math.max(...cfg.cards.map((c) => c.usd)), DOLLAR = TALLEST / most;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;

  // the light: a low sun from the back left, the sky from above
  const sun = new THREE.DirectionalLight(0xfff6ea, 0), sky = new THREE.HemisphereLight(0xeaf2fb, 0xd6d8da, 0);
  sun.position.set(-15, 19, 11); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 60 });
  scene.add(sun, sky);

  // the table, with the window's light lying across it
  const NIGHT = new THREE.Color(0x07090a), DAY = new THREE.Color(0xd5dde1), back = new THREE.Color();
  scene.background = back; scene.fog = new THREE.Fog(0xffffff, 46, 92);
  const light = drawn(1024, 1024, (x, w, h) => {
    x.fillStyle = "#c2ccd4"; x.fillRect(0, 0, w, h); x.filter = "blur(9px)"; x.fillStyle = "#eef2f5";
    x.save(); x.translate(w * .5, h * .5); x.transform(1, .1, .55, 1, 0, 0);
    for (let c = -2; c < 2; c++) for (let r = -2; r < 2; r++) x.fillRect(c * 122 + 7, r * 104 + 6, 108, 92);
    x.restore();
  }, gl);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshStandardMaterial({ map: light, roughness: .95 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  // the binder page: a black sheet, nine pockets, three rings
  const page = new THREE.Group(); scene.add(page);
  const flat = (g) => g.rotateX(-Math.PI / 2);
  const sheet = new THREE.Mesh(flat(cardGeometry(.07, PW, PD, .28)), new THREE.MeshStandardMaterial({ color: 0x16191b, roughness: .62 }));
  sheet.castShadow = sheet.receiveShadow = true; page.add(sheet);
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9c1c6, roughness: .3 });
  for (const k of [-1, 0, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .075, 14, 48), steel);
    ring.position.set(-PW / 2 - .1, .05, k * PD * .33); ring.castShadow = true; page.add(ring);
  }
  const slotX = (c) => -PW / 2 + SPINE + GAP + CW / 2 + c * (CW + GAP), slotZ = (r) => -PD / 2 + GAP + CH / 2 + r * (CH + GAP);
  const seam = flat(cardGeometry(.03, CW + .13, CH + .13, .12)), seamM = new THREE.MeshStandardMaterial({ color: 0x2a2f32, roughness: .3 });

  const paper = paperwork(gl);
  const stacks = cfg.cards.map((c, i) => {
    const x = slotX(i % 3), z = slotZ(Math.floor(i / 3)), high = c.usd * DOLLAR;
    const well = new THREE.Mesh(seam, seamM); well.position.set(x, .06, z); well.receiveShadow = true; page.add(well);
    const pile = paper.pile(page, x, .1, z, high, i), card = paper.card(page, c.img, st.wake); card.position.set(x, .1, z);
    const tag = document.createElement("span"); tag.className = "ptag"; tag.innerHTML = "<b></b>"; tag.firstChild.textContent = c.price; st.tags.appendChild(tag);
    return { x, z, high, pile, card, tag, from: .34 + i * .034 };
  });

  const frame = document.createElementNS("http://www.w3.org/2000/svg", "path"); st.svg.appendChild(frame);
  const total = sec.querySelector("[data-sum]"), sum = cfg.cards.reduce((a, c) => a + c.usd, 0);
  const eye = new THREE.Vector3(), at = new THREE.Vector3(), p = new THREE.Vector3();
  const RISE = .2;

  return {
    still: .93,
    pose(u) {
      const day = smooth(span(u, 0, .12)), snap = span(u, .2, .27), flash = snap > 0 && snap < 1 ? Math.sin(snap * Math.PI) : 0;
      back.lerpColors(NIGHT, DAY, day); scene.fog.color.copy(back);
      sun.intensity = 2.5 * day; sky.intensity = 1.75 * day; gl.toneMappingExposure = 1 + flash * .28;
      let paid = 0;
      for (const s of stacks) {
        const k = settle(span(u, s.from, s.from + RISE)), h = s.high * k; s.now = h;
        s.pile.set(h);
        s.card.position.y = .1 + h; paid += span(u, s.from, s.from + RISE * .7) * (s.high / DOLLAR);
      }
      total.textContent = cfg.format.replace("{v}", (u > .8 ? Math.round(sum) : Math.round(paid)).toLocaleString(cfg.lang === "da" ? "da-DK" : "en-US"));
      // from straight above, as the photo saw it, down to the table's edge
      const t = inOut(span(u, .28, .86)), el = lerp(89.5, 24, t) * Math.PI / 180, az = lerp(0, .62, t) + span(u, .86, 1) * .07;
      const wide = !st.tall, far = wide ? lerp(37, 37.5, t) : lerp(58, 62, t) * Math.max(1, .52 / cam.aspect);
      scene.fog.near = far * 1.15; scene.fog.far = far * 2.3;
      at.set(.2, lerp(0, wide ? 3.1 : 3.3, t), lerp(0, .3, t));
      eye.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(far).add(at);
      cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(at);
      if (wide) cam.setViewOffset(st.W, st.H, -st.W * .18, -st.H * .035, st.W, st.H); else cam.setViewOffset(st.W, st.H, 0, -st.H * lerp(.06, .05, t), st.W, st.H);
      sec.classList.toggle("w-done", u > .8);
      return { focus: far, aper: 500, blur: 2.2 * t };
    },
    overlay(u, place) {
      const k = inOut(span(u, .1, .2)), gone = span(u, .27, .33);
      if (k > 0 && gone < 1) {
        const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => place(p.set(a * (PW / 2 + .5), .1, b * (PD / 2 + .4))));
        const L = 30, from = [[0, 0], [st.W, 0], [st.W, st.H], [0, st.H]]; let d = "";
        c.forEach(([x, y], i) => { const X = lerp(from[i][0], x, k), Y = lerp(from[i][1], y, k), sx = i % 3 ? -1 : 1, sy = i < 2 ? 1 : -1; d += `M${X + sx * L} ${Y}H${X}V${Y + sy * L}`; });
        frame.setAttribute("d", d); frame.style.opacity = 1 - gone;
      } else frame.style.opacity = 0;
      const put = [];
      for (const s of stacks) {
        const at = place(p.set(s.x, s.now + .2, s.z + CH * .5)), x = at[0], w = (s.wide ||= s.tag.offsetWidth || 60), h = (s.tall ||= s.tag.offsetHeight || 20); let y = at[1];
        // no price on top of another: the later one steps down under it
        for (const o of put) if (Math.abs(o.x - x) < (o.w + w) / 2 + 3 && Math.abs(o.y - y) < h + 3) y = o.y + h + 3;
        put.push({ x, y, w });
        s.tag.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
        s.tag.classList.toggle("in", u > s.from + RISE * .45);
      }
    },
  };
}
