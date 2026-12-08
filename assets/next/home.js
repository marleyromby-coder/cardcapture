/* CardCapture home, 2026-12-06. No libraries, no requests beyond this site's own files. */
(() => {
  "use strict";
  document.documentElement.classList.remove("nojs");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ramp = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const expo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const now = () => performance.now();

  const progress = (el) => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight));
  };
  const glide = (cur, target) => {
    if (cur === null || reduce) return target;
    const next = cur + (target - cur) * .16;
    return Math.abs(target - next) < .0004 ? target : next;
  };

  const wideMQ = matchMedia("(min-aspect-ratio: 1/1)");
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const mix = (a, b, t) => a + (b - a) * t;
  const place = (el, x, y, o) => { el.style.opacity = o.toFixed(3); el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; };
  const danish = document.documentElement.lang === "da";
  const fmtTotal = (v) => {
    const s = v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return danish ? s.replace(/,/g, "§").replace(".", ",").replace(/§/g, ".") + " US$" : "$" + s;
  };

  /* ---------- opening B: the deck. The cards themselves, scanned one by one into a collection ---------- */
  const deck = (() => {
    const el = document.getElementById("deck");
    if (!el) return null;
    const cfg = JSON.parse(el.dataset.deck);
    const stage = el.querySelector(".dstage");
    const cards = [...el.querySelectorAll(".dcard")], chips = cards.map((c) => c.querySelector(".dchip"));
    const reads = [...el.querySelectorAll(".dread")], rows = [...el.querySelectorAll(".dlist li")];
    const brackets = el.querySelector(".dmarks .brackets"), sweep = el.querySelector(".dmarks .sweep");
    const totalEl = el.querySelector("[data-total]"), lock = el.querySelector(".dlock"), hint = el.querySelector(".hint"), head = document.querySelector(".top");
    const h1 = el.querySelector(".dcopy h1"), kicker = el.querySelector(".dcopy .kicker"), list = el.querySelector(".dlist");
    const N = cfg.scan, M = cards.length, S0 = .04, S1 = .8, seg = (S1 - S0) / N, t0 = now();
    let shown = 0, ptr = [0, 0];
    totalEl.textContent = fmtTotal(0);
    el.addEventListener("pointermove", (ev) => {
      if (ev.pointerType === "touch") return;
      ptr = [(ev.clientX / innerWidth - .5) * 2, (ev.clientY / innerHeight - .5) * 2]; queue();
    });
    const paint = (p) => {
      const W = stage.clientWidth, H = stage.clientHeight, wide = wideMQ.matches;
      const ch = wide ? Math.min(H * .64, W * .42, (W * .43 - 320) * 2 / .716) : Math.min(H * (H < 720 ? .34 : .38), W * .9), cw = ch * .716;
      stage.style.setProperty("--cw", cw.toFixed(1) + "px");
      const C = wide ? [W * .57, H * .5] : [W * .5, H * (H < 720 ? .41 : .42)];              // where a card is scanned
      const pile = wide ? [W - cw * .34, H - ch * .2] : [W - cw * .08, H + ch * .02];
      const sr = stage.getBoundingClientRect();
      const fin = reduce ? 1 : ease(ramp(p, .84, .94));
      // the final spread: every card in two rows, each with its price
      // it is fitted between the header and the closing line, so no screen shape can put a card over the words
      const cols = 6, rowF = wide ? 1.36 : 1.5, below = 38;
      const top0 = (head ? head.offsetHeight : 64) + 14, room = Math.max(lock.offsetTop - 18 - top0, 120);
      const gw = Math.min(wide ? Math.min(W * .088, 124) : W * .135, (room - below) / (1 + rowF) * .716), gs = gw / cw, gh = gw / .716;
      const gy0 = top0 + gh / 2 + Math.max(0, (room - below - gh * (1 + rowF)) / 2);
      // and the cards stand at least a price apart, so the price chips never touch on a small phone
      const chipW = Math.max(...chips.map((k) => k.offsetWidth)) * (wide ? 1 : danish ? .66 : .8);
      const pitch = Math.min(Math.max(gw * (wide ? 1.26 : 1.14), chipW + 6), (W - 16) / cols);
      const gx = (i) => W / 2 + ((i % cols) - (cols - 1) / 2) * pitch;
      const gy = (i) => gy0 + Math.floor(i / cols) * gh * rowF;
      const timeU = reduce ? .7 : .3 + clamp((now() - t0 - 400) / 1700) * .34;   // the first card is scanned as the page opens
      let busy = !reduce && now() - t0 < 2300, act = -1, actU = 0, target = 0;
      const st = [];
      cards.forEach((c, i) => {
        const u = (p - S0 - i * seg) / seg, ue = i === 0 ? Math.max(u, timeU) : u;
        let x = pile[0] + ((i * 37) % 5 - 2) * cw * .012, y = pile[1] - (M - i) * 1.4, rot = 5 + ((i * 53) % 13) - 6, sc = .46, op = 1, z = M - i, tilt = 0;
        if (i < N) {
          const en = i === 0 ? 1 : ease(ramp(u, 0, .3)), ex = i === N - 1 ? 0 : ease(ramp(u, .84, 1));
          x = mix(x, C[0], en); y = mix(y, C[1], en); rot = mix(rot, 0, en); sc = mix(sc, 1, en);
          if (en > 0) z = 40 + i;
          if (en > .5 && ex < .5) { act = i; actU = ue; tilt = en * (1 - ex); }
          if (ex > 0) {                                  // scanned: off to its row in the collection
            let to = [W / 2, H - 70];
            if (wide && rows[i]) { const r = rows[i].getBoundingClientRect(); to = [r.left - sr.left + 22, r.top - sr.top + r.height / 2]; }
            x = mix(x, to[0], ex); y = mix(y, to[1], ex); sc = mix(sc, .1, ex); op = 1 - ramp(ex, .6, 1);
          }
          const got = ue >= .62;
          rows[i].classList.toggle("in", got && fin < .5);
          if (got) target += cfg.prices[i];
        }
        if (fin > 0) { x = mix(x, gx(i), fin); y = mix(y, gy(i), fin); rot = mix(rot, 0, fin); sc = mix(sc, gs, fin); op = mix(op, 1, fin); tilt *= 1 - fin; }
        c.style.zIndex = z; c.style.opacity = op.toFixed(3);
        // the 3D layer (gl.js) draws the same card where the page put it, with real light on it
        st[i] = [x, y, rot, sc, op, z, ptr[0] * 9 * tilt, -ptr[1] * 7 * tilt, i < N ? clamp((p - S0 - i * seg) / seg) : 0, fin];
        c.style.transform = `translate3d(${(x - cw / 2).toFixed(1)}px, ${(y - ch / 2).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) rotateY(${(ptr[0] * 9 * tilt).toFixed(2)}deg) rotateX(${(-ptr[1] * 7 * tilt).toFixed(2)}deg) scale(${sc.toFixed(4)})`;
        chips[i].style.opacity = fin.toFixed(3);
        chips[i].style.transform = `translateX(-50%) scale(${(1 / Math.max(sc, .2) * (wide ? 1 : danish ? .66 : .8)).toFixed(3)})`;
        chips[i].style.transformOrigin = "50% 0";
      });
      if (fin > .5) target = cfg.total;

      // the brackets and the light across the card being scanned
      const lk = act < 0 ? 0 : expo(ramp(actU, .3, .5)), sw = act < 0 ? -1 : ramp(actU, .36, .64);
      const out = act < 0 ? 1 : (act === N - 1 ? 0 : ramp(actU, .84, .92));
      const grow = 1 + .14 * (1 - lk), hw = cw / 2 * grow + 10, hh = ch / 2 * grow + 10, L = Math.min(cw, ch) * .12;
      const q = [[C[0] - hw, C[1] - hh], [C[0] + hw, C[1] - hh], [C[0] + hw, C[1] + hh], [C[0] - hw, C[1] + hh]];
      const dir = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      brackets.setAttribute("d", q.map((v, k) => `M${v[0] + dir[k][0] * L} ${v[1]}L${v[0]} ${v[1]}L${v[0]} ${v[1] + dir[k][1] * L}`).join(""));
      brackets.style.opacity = (lk * (1 - out) * (1 - fin)).toFixed(3);
      if (sw > 0 && sw < 1 && fin === 0) {
        const yy = C[1] - ch / 2 + ch * ease(sw);
        sweep.setAttribute("x1", C[0] - cw / 2); sweep.setAttribute("x2", C[0] + cw / 2); sweep.setAttribute("y1", yy); sweep.setAttribute("y2", yy);
        sweep.style.opacity = Math.sin(Math.PI * sw).toFixed(3);
      } else sweep.style.opacity = 0;
      reads.forEach((r, i) => {
        const v = i === act ? ease(ramp(actU, .5, .64)) * (1 - out) * (1 - fin) : 0;
        const rx = wide ? Math.min(C[0] + cw / 2 + 44, W - r.offsetWidth - 20) : C[0] - r.offsetWidth / 2, ry = wide ? C[1] - r.offsetHeight / 2 : C[1] + ch / 2 + 22;
        r.style.opacity = v.toFixed(3);
        r.style.transform = `translate3d(${rx.toFixed(1)}px, ${(ry + (1 - v) * 14).toFixed(1)}px, 0)`;
      });

      shown += (target - shown) * (reduce ? 1 : .14);
      if (Math.abs(target - shown) < .005) shown = target; else busy = true;
      totalEl.textContent = fmtTotal(shown);
      const gone = (1 - fin).toFixed(3);
      h1.style.opacity = gone; kicker.style.opacity = gone; list.style.opacity = gone;
      const lv = reduce ? 1 : ease(ramp(p, .9, .98));
      lock.style.opacity = lv.toFixed(3); totalEl.parentNode.style.opacity = wide ? (1 - lv).toFixed(3) : ""; lock.style.transform = `translateY(${((1 - lv) * 24).toFixed(1)}px)`;
      lock.classList.toggle("on", lv > .6);
      hint.classList.toggle("gone", p > .02);
      window.__ccDeck = { W, H, cw, ch, st, act, actU, C };
      dispatchEvent(new Event("ccdeck"));
      return busy;
    };
    return { el, paint, start: () => {}, resize: () => {} };
  })();
  const opening = deck;

  /* ---------- the ledger, and the result taken apart ---------- */
  const work = document.getElementById("work");
  const ledger = work.querySelector(".ledger");
  const boxes = JSON.parse(work.dataset.boxes);
  const figs = [...work.querySelectorAll(".fig")];
  const railItems = [...work.querySelectorAll(".rail li")];
  const railN = document.getElementById("railN");
  const lens = work.querySelector(".lens"), lensTag = lens.querySelector("span"), zoom = work.querySelector(".zoom");
  const smallMQ = matchMedia("(max-width: 760px)");
  let active = -2;
  const setActive = (i) => {
    if (i === active) return;
    active = i;
    figs.forEach((f, k) => { f.classList.toggle("on", k === i); f.classList.toggle("done", k < i); });
    railItems.forEach((r, k) => { r.classList.toggle("on", k === i); r.classList.toggle("done", k <= i); });
    railN.textContent = clamp(i + 1, 0, figs.length);
    if (i < 0 || i >= figs.length) { lens.classList.remove("on"); frame(null); return; }
    const [x, y, w, h] = boxes[i], m = .8;
    Object.assign(lens.style, { left: x - m + "%", top: y - m + "%", width: w + 2 * m + "%", height: h + 2 * m + "%" });
    lensTag.textContent = `${i + 1} / ${figs.length}`;
    lens.classList.add("on");
    frame(boxes[i]);
  };
  // The screen moves in on the figure being read: as close as keeps the figure and some of its surroundings in the
  // window, never past the screen's own edges.
  const frame = (box) => {
    let z = 1, tx = 0, ty = 0;
    if (box && !reduce) {
      const [x, y, w, h] = box;
      z = clamp(Math.min(82 / w, 46 / h), 1, 2.1);
      tx = clamp(50 - (x + w / 2) * z, 100 - 100 * z, 0);
      ty = clamp(44 - (y + h / 2) * z, 100 - 100 * z, 0);
    }
    zoom.style.setProperty("--z", z.toFixed(3));
    zoom.style.transform = `translate(${tx.toFixed(2)}%, ${ty.toFixed(2)}%) scale(${z.toFixed(3)})`;
  };

  const wrap = work.querySelector(".sheetwrap"), sheet = work.querySelector(".sheet"), stack = work.querySelector(".stack");
  const base = stack.querySelector(".base"), layers = [...stack.querySelectorAll(".layer")];
  const pins = layers.map((l) => l.querySelector(".pin"));
  const labs = [...work.querySelectorAll(".lab")];
  const svg = work.querySelector(".leaders");
  const NS = "http://www.w3.org/2000/svg";
  const leaders = labs.map(() => {
    const l = document.createElementNS(NS, "line"), dot = document.createElementNS(NS, "circle");
    dot.setAttribute("r", 3); svg.append(l, dot); return { l, dot };
  });
  const space = work.querySelector(".splitspace");
  const LIFT = [[-.07, 230], [-.02, 160], [.03, 90], [.09, 24]];   // per layer: drift along the sheet (x height), rise (px)

  const paintSplit = () => {
    const r = space.getBoundingClientRect();
    const s = reduce ? 0 : clamp((innerHeight - r.top) / r.height);
    const t1 = ease(ramp(s, .04, .4)), t2 = ease(ramp(s, .22, .7));
    ledger.classList.toggle("splitting", s > .02);
    sheet.classList.toggle("clip", s === 0);
    const sh = sheet.offsetHeight, sw = sheet.offsetWidth, small = smallMQ.matches;
    // taken apart, the stack comes forward and over to the middle of the space the text has left
    const dx = (small ? -.3 : .3) * sw, dy = (small ? .34 : .06) * sh, sc = small ? -.3 : -.03, zk = small ? .55 : 1.05;
    stack.style.transform = s > 0
      ? `translate(${(dx * t1).toFixed(1)}px, ${(dy * t1).toFixed(1)}px) rotateX(${(50 * t1).toFixed(2)}deg) rotateZ(${(-20 * t1).toFixed(2)}deg) scale(${(1 + sc * t1).toFixed(3)})`
      : "";
    base.style.opacity = (1 - .6 * t2).toFixed(3);
    layers.forEach((l, i) => {
      const [gy, gz] = LIFT[i];
      l.style.transform = s > 0 ? `translate3d(0, ${(gy * sh * t2).toFixed(1)}px, ${(gz * zk * t2).toFixed(1)}px)` : "";
      l.style.setProperty("--lift", t2.toFixed(3));
    });
    // labels beside the lifted layers, each on a thin line to its layer's edge
    const wr = wrap.getBoundingClientRect(), sr = sheet.getBoundingClientRect();
    let lastY = -1e9;
    labs.forEach((lab, i) => {
      const o = s > 0 ? ramp(s, .44 + i * .05, .54 + i * .05) : 0;
      const { l, dot } = leaders[i];
      if (o <= 0) { lab.style.opacity = 0; l.style.opacity = 0; dot.style.opacity = 0; return; }
      const pr = pins[i].getBoundingClientRect();
      const px = pr.left - wr.left, py = pr.top - wr.top;
      const lx = sr.right - wr.left + (small ? 2 : 40) + (small ? 0 : 30 * (1 - t1));
      let ly = py - lab.offsetHeight / 2;
      ly = Math.max(ly, lastY + 8); lastY = ly + lab.offsetHeight;
      const x = Math.min(Math.max(lx, px + 18), innerWidth - wr.left - lab.offsetWidth - 8);   // never past the screen
      place(lab, x, ly, o);
      l.setAttribute("x1", px); l.setAttribute("y1", py);
      l.setAttribute("x2", x - 8); l.setAttribute("y2", ly + Math.min(12, lab.offsetHeight / 2));
      dot.setAttribute("cx", px); dot.setAttribute("cy", py);
      l.style.opacity = o; dot.style.opacity = o;
    });
    return s > 0 && s < 1;
  };

  const paintLedger = () => {
    const r = work.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    const line = innerHeight * (smallMQ.matches ? .74 : .5);
    let i = -1;
    figs.forEach((f, k) => { if (f.getBoundingClientRect().top <= line) i = k; });
    // past the last figure the screen is whole again, ready to be taken apart
    if (work.querySelector(".splitcopy").getBoundingClientRect().top <= line) i = figs.length;
    setActive(i);
    paintSplit();
  };

  /* ---------- community: three columns at three speeds ---------- */
  const community = document.getElementById("community");
  const cols = [...community.querySelectorAll(".col")];
  const SPEED = [-28, 36, -10];
  const paintWall = () => {
    if (reduce || smallMQ.matches) return;
    const r = community.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const q = clamp((innerHeight / 2 - (r.top + r.height / 2)) / (r.height / 2 + innerHeight / 2), -1, 1);
    cols.forEach((c, k) => { c.style.transform = `translate3d(0, ${q * SPEED[k]}px, 0)`; });
  };

  const topBar = document.getElementById("top");
  /* ---------- the menu: every page of the site, folded into a button on narrow screens ---------- */
  const menub = topBar.querySelector(".menub");
  const setMenu = (on) => { topBar.classList.toggle("open", on); menub.setAttribute("aria-expanded", on ? "true" : "false"); };
  menub.addEventListener("click", () => setMenu(!topBar.classList.contains("open")));
  topBar.querySelectorAll(".links a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && topBar.classList.contains("open")) { setMenu(false); menub.focus(); } });

  /* ---------- one loop for everything that follows the scroll; the film glides to the scroll position ---------- */
  let queued = false, hpS = null;
  function tick() {
    queued = false;
    const hp = reduce ? 1 : progress(opening.el);
    hpS = glide(hpS, hp);
    const heroBusy = opening.paint(hpS);
    paintLedger();
    paintWall();
    topBar.classList.toggle("solid", opening.el.getBoundingClientRect().bottom < 80);
    if (hpS !== hp || heroBusy) queue();
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(tick); } }
  opening.start();
  // ?test: lets a script step the page by hand (a hidden browser pane pauses animation frames)
  if (/[?&]test\b/.test(location.search)) window.__cc = { step: (n = 40) => { for (let i = 0; i < n; i++) tick(); } };
  wideMQ.addEventListener("change", queue);
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", () => { opening.resize(); queue(); });
  tick();

  /* ---------- light on plastic: the sheen follows the pointer ---------- */
  document.querySelectorAll("[data-holo]").forEach((el) => {
    el.addEventListener("pointermove", (ev) => {
      const r = el.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      el.style.setProperty("--mx", x * 100 + "%"); el.style.setProperty("--my", y * 100 + "%");
      el.style.setProperty("--hx", 100 - x * 100 + "%"); el.style.setProperty("--hy", 100 - y * 100 + "%");
      if (el.classList.contains("pro") && !reduce) {   // the Pro card tilts toward the pointer, like a card in the hand
        el.style.setProperty("--rx", ((.5 - y) * 7).toFixed(2) + "deg"); el.style.setProperty("--ry", ((x - .5) * 9).toFixed(2) + "deg");
      }
    });
    el.addEventListener("pointerleave", () => { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); });
  });

  /* ---------- AI-Grading: each measurement brings its part of the card up close ---------- */
  const gbox = document.querySelector(".gbox");
  if (gbox) {
    const grows = [...gbox.querySelectorAll(".grow")];
    let auto = !reduce, at = 0, timer = 0;
    const pick = (i) => { at = i; gbox.dataset.k = grows[i].dataset.k; grows.forEach((r, k) => r.setAttribute("aria-pressed", k === i ? "true" : "false")); };
    grows.forEach((r, i) => {
      r.addEventListener("click", () => { auto = false; pick(i); });
      r.addEventListener("pointerenter", (ev) => { if (ev.pointerType === "mouse") { auto = false; pick(i); } });
    });
    pick(0);
    // one column: the card stays pinned above the list, and the row in view below it is the one shown on the card
    const narrow = matchMedia("(max-width: 760px)"), stage = gbox.querySelector(".gstage");
    let lastRow = -1;
    addEventListener("scroll", () => {
      if (!narrow.matches) return;
      const r = gbox.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const mid = (stage.getBoundingClientRect().bottom + innerHeight) / 2;
      let best = 0, bd = 1e9;
      grows.forEach((row, k) => { const b = row.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - mid); if (d < bd) { bd = d; best = k; } });
      if (best !== lastRow) { lastRow = best; auto = false; pick(best); }
    }, { passive: true });
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => {
      clearInterval(timer);
      if (es[0].isIntersecting && auto) timer = setInterval(() => { if (auto) pick((at + 1) % grows.length); else clearInterval(timer); }, 3400);
    }, { threshold: .4 }).observe(gbox);
  }

  /* ---------- any sleeve opens larger: the picture grows out of its pocket ---------- */
  let lbox = null;
  const closeBox = () => {
    if (!lbox) return;
    const { el, lb, from, back } = lbox; lbox = null;
    if (back && back.focus) back.focus({ preventScroll: true });
    el.classList.remove("on"); lb.style.transform = from.t; lb.style.clipPath = from.c;
    setTimeout(() => el.remove(), reduce ? 0 : 480);
  };
  const openBox = (src) => {
    const img = src.querySelector("img");
    if (!img || lbox) return;
    const r = img.getBoundingClientRect(), nw = img.naturalWidth || r.width, nh = img.naturalHeight || r.height;
    const k = Math.min((innerWidth - 32) / nw, (innerHeight - 48) / nh, 1.6), tw = nw * k, th = nh * k;
    const el = document.createElement("div"), lb = document.createElement("div"), pic = new Image(), sheen = document.createElement("i"), x = document.createElement("button");
    el.className = "lightbox"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", src.getAttribute("aria-label") || ""); lb.className = "lb"; pic.src = img.currentSrc || img.src; pic.alt = "";
    x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", document.documentElement.lang === "da" ? "Luk" : "Close");
    lb.style.width = tw + "px"; lb.style.height = th + "px";
    const s0 = r.width / tw, cut = Math.max(0, 1 - r.height / (th * s0)) * 100;
    const from = { t: `translate(${r.left}px, ${r.top}px) scale(${s0})`, c: `inset(0 0 ${cut.toFixed(2)}% 0 round 10px)` };
    lb.style.transform = from.t; lb.style.clipPath = from.c; lb.style.transition = reduce ? "none" : "transform .5s cubic-bezier(.2,.8,.2,1), clip-path .5s cubic-bezier(.2,.8,.2,1)";
    lb.append(pic, sheen); el.append(lb, x); document.body.append(el);
    lb.addEventListener("pointermove", (ev) => {
      const b = lb.getBoundingClientRect(), px = (ev.clientX - b.left) / b.width, py = (ev.clientY - b.top) / b.height;
      lb.style.setProperty("--mx", px * 100 + "%"); lb.style.setProperty("--my", py * 100 + "%");
      lb.style.setProperty("--hx", 100 - px * 100 + "%"); lb.style.setProperty("--hy", 100 - py * 100 + "%");
    });
    el.addEventListener("click", closeBox);
    lbox = { el, lb, from, back: document.activeElement };
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.classList.add("on");
      lb.style.transform = `translate(${((innerWidth - tw) / 2).toFixed(1)}px, ${((innerHeight - th) / 2).toFixed(1)}px) scale(1)`;
      lb.style.clipPath = "inset(0 0 0% 0 round 14px)";
      x.focus({ preventScroll: true });
    }));
  };
  document.addEventListener("click", (ev) => { const z = ev.target.closest && ev.target.closest("[data-zoom]"); if (z) openBox(z); });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") closeBox();
    else if (ev.key === "Tab" && lbox) { ev.preventDefault(); lbox.el.querySelector("button").focus(); }
    else if ((ev.key === "Enter" || ev.key === " ") && document.activeElement && document.activeElement.matches("[data-zoom]")) { ev.preventDefault(); openBox(document.activeElement); }
  });
  addEventListener("scroll", () => { if (lbox) closeBox(); }, { passive: true });

  /* ---------- the sections below the film settle in as they arrive ---------- */
  if (!reduce && "IntersectionObserver" in window) {
    // headlines rise word by word out of a mask; what follows them settles in a beat later
    const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { rootMargin: "0px 0px -12% 0px" });
    document.querySelectorAll("h2.mask").forEach((h) => {
      h.querySelectorAll(".w > span").forEach((w, i) => w.style.transitionDelay = (i * 55) + "ms");
      if (!h.closest(".tfeed")) io.observe(h);
    });
    const els = document.querySelectorAll(".work .sec > :not(h2), .features .sec > :not(h2), .binder, .games, .grade .sec > :not(h2), .gbox, .pricing .sec > :not(h2), .plans");
    els.forEach((el, i) => { el.classList.add("rv"); io.observe(el); });
  }
  // the turn's headline in the feed panel rises when the circle has opened
  const tfeedH = document.querySelector(".tfeed h2.mask");
  if (tfeedH) new MutationObserver(() => tfeedH.classList.toggle("in", document.getElementById("turn").classList.contains("t-done") || !document.getElementById("turn").classList.contains("t-gl")))
    .observe(document.getElementById("turn"), { attributes: true, attributeFilter: ["class"] });

  /* ---------- the app itself, live, in the pockets that have a recording: playing only while on screen ---------- */
  const lives = [...document.querySelectorAll("video.live")];
  if (lives.length && "IntersectionObserver" in window) {
    const vio = new IntersectionObserver((es) => es.forEach((x) => {
      const v = x.target;
      if (x.isIntersecting && !reduce) { v.preload = "auto"; v.play().then(() => v.parentNode.classList.add("playing")).catch(() => {}); }
      else v.pause();
    }), { threshold: 0.45 });
    lives.forEach((v) => vio.observe(v));
  }
})();
