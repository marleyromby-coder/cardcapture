// "Some cards rise. Some go under." — a year of real prices as cards on a waterline (2026-12-23).
// Every card lies level on the first day; its height over the water is how far its price has moved since, so
// the cards are the chart. The page's scroll is the calendar, and so is the slider under it: both move one value.
const root = document.getElementById("year");
if (root) start(root);

function start(root) {
  const cfg = JSON.parse(root.dataset.year);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stick = root.querySelector(".ystick"), stage = root.querySelector(".ystage");
  const cards = [...root.querySelectorAll(".ycard")], tags = [...root.querySelectorAll(".ytag")], range = root.querySelector(".yrange");
  const dateEl = root.querySelector("[data-date]"), water = root.querySelector(".ywater");
  const line = root.querySelector(".yline path"), dot = root.querySelector(".yline circle"), lineBox = root.querySelector(".yline");
  const ctx = water.getContext("2d");
  const first = Date.parse(cfg.from + "T00:00:00Z"), days = cfg.days;
  const dayName = new Intl.DateTimeFormat(cfg.lang === "da" ? "da-DK" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const usd = (v) => {
    const s = v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(2);
    return cfg.lang === "da" ? s.replace(/,/g, "§").replace(".", ",").replace(/§/g, ".") + " US$" : "$" + s;
  };
  const pct = (v) => {
    const n = Math.round(Math.abs(v));
    return (n === 0 ? "" : v > 0 ? "+" : "−") + n + (cfg.lang === "da" ? " %" : "%");
  };
  const priceAt = (c, day) => {
    let i = 1; while (i < c.d.length - 1 && c.d[i] < day) i++;
    const k = Math.min(1, Math.max(0, (day - c.d[i - 1]) / (c.d[i] - c.d[i - 1] || 1)));
    return c.p[i - 1] + (c.p[i] - c.p[i - 1]) * k;
  };

  // The horizon's light through the year: winter, spring, summer, autumn, winter.
  const SKY = [[0, [34, 58, 84]], [.27, [46, 104, 92]], [.52, [176, 118, 58]], [.78, [138, 62, 48]], [1, [34, 58, 84]]];
  const sky = (k) => {
    let i = 1; while (i < SKY.length - 1 && SKY[i][0] < k) i++;
    const [a, ca] = SKY[i - 1], [b, cb] = SKY[i], t = (k - a) / (b - a);
    return ca.map((v, j) => Math.round(v + (cb[j] - v) * t));
  };

  let W = 0, H = 0, ch = 0, seaY = 0, per = 0, dpr = 1;
  let k = still ? 1 : 0, shown = still ? 1 : 0, swell = 0, focus = -1, visible = false, raf = 0;
  const shownCards = () => cards.filter((el) => el.offsetParent !== null);

  function measure() {
    W = stage.clientWidth; H = stage.clientHeight; dpr = Math.min(2, devicePixelRatio || 1);
    water.width = W * dpr; water.height = H * dpr;
    const list = shownCards(), n = list.length;
    const w = Math.min(W / n * .74, H * .25, 190);
    ch = w * 1.397; seaY = H * .575;
    // Room for the year's highest card above and its lowest below, in the same scale.
    let hi = 0, lo = 0;
    list.forEach((el) => { const c = cfg.cards[+el.dataset.i]; c.p.forEach((p) => { const m = p / c.p[0] - 1; hi = Math.max(hi, m); lo = Math.min(lo, m); }); });
    per = Math.min((seaY - ch / 2 - H * .25) / (hi || 1), (H * .79 - seaY - ch / 2) / (-lo || 1));
    list.forEach((el, i) => { el.style.width = w + "px"; el.style.left = (W * (i + .5) / n - w / 2) + "px";
      const tag = tags[+el.dataset.i]; tag.style.width = (W / n) + "px"; tag.style.left = (W * i / n) + "px"; });
    drawLine();
  }

  function wave(x, t) {
    const a = 2.2 + swell * 9;
    return seaY + Math.sin(x * .011 + t * .9) * a + Math.sin(x * .023 - t * 1.4) * a * .55 + Math.sin(x * .047 + t * 2.1) * a * .22;
  }

  function drawWater(t, rgb) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.beginPath(); ctx.moveTo(0, wave(0, t));
    for (let x = 8; x <= W + 8; x += 8) ctx.lineTo(x, wave(x, t));
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    const g = ctx.createLinearGradient(0, seaY, 0, H), m = (f, a) => `rgba(${rgb.map((v) => Math.round(v * f)).join(",")},${a})`;
    g.addColorStop(0, m(.5, .42)); g.addColorStop(.5, m(.28, .62)); g.addColorStop(1, "rgba(7,9,10,.86)");
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, wave(0, t));
    for (let x = 8; x <= W + 8; x += 8) ctx.lineTo(x, wave(x, t));
    ctx.strokeStyle = `rgb(${rgb.map((v) => Math.min(255, v + 92)).join(",")})`; ctx.lineWidth = 1.5; ctx.stroke();
  }

  // The year of the card being looked at, drawn across the whole stage.
  function drawLine() {
    lineBox.setAttribute("viewBox", `0 0 ${W} ${H}`);
    lineBox.classList.toggle("on", focus >= 0);
    if (focus < 0) return;
    const c = cfg.cards[focus];
    line.setAttribute("d", c.p.map((p, i) => `${i ? "L" : "M"}${(c.d[i] / days * W).toFixed(1)} ${(seaY - (p / c.p[0] - 1) * per).toFixed(1)}`).join(""));
  }

  let lastDay = -1, held = false;
  function paint(t) {
    const day = shown * days, rgb = sky(shown);
    stick.style.setProperty("--hz", rgb.join(" "));
    cards.forEach((el, n) => {
      const c = cfg.cards[+el.dataset.i], m = priceAt(c, day) / c.p[0] - 1;
      const bob = still ? 0 : Math.sin(t * 1.1 + n * 1.7) * 3, tilt = still ? 0 : Math.sin(t * .8 + n * 2.3) * 1.1;
      const y = seaY - ch / 2 - m * per + bob;
      el.style.transform = `translate3d(0,${y.toFixed(1)}px,0) rotate(${tilt.toFixed(2)}deg)`;
      tags[+el.dataset.i].style.transform = `translate3d(0,${(y - 12).toFixed(1)}px,0) translateY(-100%)`;
    });
    if (focus >= 0) {
      const c = cfg.cards[focus];
      dot.setAttribute("cx", shown * W); dot.setAttribute("cy", seaY - (priceAt(c, day) / c.p[0] - 1) * per);
    }
    const whole = Math.round(day);
    if (whole !== lastDay) {
      lastDay = whole;
      const text = dayName.format(first + whole * 864e5);
      dateEl.textContent = text; range.setAttribute("aria-valuetext", text);
      if (!held) range.value = whole;   // under the finger, the slider leads and the cards follow
      range.style.setProperty("--at", (shown * 100).toFixed(2) + "%");
      cards.forEach((el) => {
        const c = cfg.cards[+el.dataset.i], p = priceAt(c, whole), m = (p / c.p[0] - 1) * 100;
        const tag = tags[+el.dataset.i];
        tag.querySelector("b").textContent = pct(m); tag.querySelector("span").textContent = usd(p);
        tag.dataset.way = Math.round(m) === 0 ? "level" : m > 0 ? "up" : "down";
      });
    }
    root.classList.toggle("y-go", shown > .012); root.classList.toggle("y-done", shown > .985);
    drawWater(t, rgb);
  }

  let before = 0;
  function frame(ms) {
    raf = 0; const dt = Math.min(.05, (ms - before) / 1000 || .016); before = ms;
    const step = (k - shown) * (1 - Math.exp(-dt * 9));
    shown = Math.abs(k - shown) < .0004 ? k : shown + step;
    swell += (Math.min(1, Math.abs(step) * 90) - swell) * (1 - Math.exp(-dt * 3));
    paint(ms / 1000);
    if (visible && !still) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (still) { shown = k; paint(0); } else if (visible && !raf) raf = requestAnimationFrame(frame); };

  // A tenth of the section's scroll is stillness before the year starts, and a little after it ends.
  const run = () => root.offsetHeight - innerHeight, IN = .08, OUT = .86;
  function fromScroll() {
    if (still) return;
    const p = Math.min(1, Math.max(0, -root.getBoundingClientRect().top / (run() || 1)));
    root.classList.toggle("y-in", p > .001 || root.getBoundingClientRect().top < innerHeight * .45);
    k = Math.min(1, Math.max(0, (p - IN) / (OUT - IN))); wake();
  }
  range.addEventListener("input", () => {
    k = shown = +range.value / days;
    if (still) return wake();
    scrollTo({ top: root.offsetTop + run() * (IN + (OUT - IN) * k), behavior: "instant" });
  });
  range.addEventListener("pointerdown", () => { held = true; });
  for (const end of ["pointerup", "pointercancel"]) addEventListener(end, () => { held = false; });
  const look = (i) => { focus = i; root.classList.toggle("y-look", i >= 0); cards.forEach((el) => { const on = +el.dataset.i === i; el.classList.toggle("on", on); tags[+el.dataset.i].classList.toggle("on", on); }); drawLine(); wake(); };
  cards.forEach((el) => {
    const i = +el.dataset.i;
    el.addEventListener("pointerenter", (ev) => { if (ev.pointerType === "mouse") look(i); });
    el.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") look(-1); });
    el.addEventListener("focus", () => { if (el.matches(":focus-visible")) look(i); });
    el.addEventListener("blur", () => look(-1));
    el.addEventListener("click", () => { if (!matchMedia("(hover: hover)").matches) look(focus === i ? -1 : i); });
  });

  root.classList.add("y-on"); if (still) root.classList.add("y-still", "y-in");
  measure(); fromScroll(); paint(0);
  new ResizeObserver(() => { measure(); lastDay = -1; paint(before / 1000); }).observe(stage);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; wake(); }, { rootMargin: "10%" }).observe(root);
  addEventListener("scroll", fromScroll, { passive: true });
}
