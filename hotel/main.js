(() => {
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const phoneMQ = window.matchMedia("(max-width: 700px)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  // Progress of a tall section across its pinned travel, 0..1.
  function progress(el) {
    const r = el.getBoundingClientRect();
    const travel = r.height - innerHeight;
    return travel > 0 ? clamp(-r.top / travel) : 0;
  }

  const top = $("[data-top]");
  const hero = $("[data-hero]");
  const P = Object.fromEntries($$("[data-plane]").map((el) => [el.dataset.plane, el]));
  const road = $("[data-road]");
  const roadFrame = $("[data-road-frame]");
  const roadImg = roadFrame.querySelector("img");
  const roadCopy = $("[data-road-copy]");
  const rooms = $("[data-rooms]");
  const rail = $("[data-rail]");
  const drifts = $$("[data-drift]");
  const coast = $("[data-coast]");
  const coastPin = coast.querySelector(".coast-pin");
  const grades = Object.fromEntries($$("[data-grade]").map((el) => [el.dataset.grade, el]));
  const coastImg = $("[data-coast-img] img");
  const sun = $("[data-sun]");
  const arc = $(".arc");
  const clock = $("[data-clock]");
  const hours = $$("[data-hours] li");
  const enquire = $("#enquire");

  /* Rooms: pinned horizontal travel needs the section as tall as the rail is wide. */
  function sizeRooms() {
    if (reduceMQ.matches || phoneMQ.matches) { rooms.style.height = ""; rail.style.transform = ""; return; }
    const extra = Math.max(0, rail.scrollWidth - innerWidth);
    rooms.style.height = `${innerHeight + extra}px`;
  }

  function heroFrame() {
    const p = progress(hero);
    const t = ease(p);
    P.sky.style.transform = `scale(${1 + 0.06 * t}) translate3d(0, ${-2 * t}%, 0)`;
    P.word.style.transform = `translate3d(0, ${-9 * t}vh, 0) scale(${1 - 0.1 * t})`;
    P.word.style.opacity = String(1 - seg(p, 0.16, 0.42));
    P.land.style.transform = `translate3d(0, ${5 * t}vh, 0) scale(${1 + 0.2 * t})`;
    P.mist.style.transform = `translate3d(0, ${-6 * t}vh, 0)`;
    P.mist.style.opacity = String(1 - 0.7 * t);
    P.grass.style.transform = `translate3d(0, ${16 * t}vh, 0) scale(${1 + 0.55 * t})`;
    P.foot.style.opacity = String(1 - seg(p, 0.05, 0.3));
    P.foot.style.transform = `translate3d(0, ${-4 * seg(p, 0.05, 0.3)}vh, 0)`;
    const b = seg(p, 0.42, 0.68);
    P.beat.style.opacity = String(b);
    P.beat.style.transform = `translate(-50%, ${(1 - b) * 3}vh)`;
  }

  function roadFrameUpdate() {
    const p = progress(road);
    const o = ease(seg(p, 0.02, 0.6));
    const phone = phoneMQ.matches;
    const side = (phone ? 36 : 43) * (1 - o);
    const v = (phone ? 22 : 18) * (1 - o);
    const r = Math.round(999 * (1 - o));
    roadFrame.style.clipPath = `inset(${v}% ${side}% ${v}% ${side}% round ${r}px ${r}px 0 0)`;
    roadImg.style.transform = `scale(${1.18 - 0.18 * o})`;
    const c = seg(p, 0.55, 0.78);
    roadCopy.style.opacity = String(c);
    roadCopy.style.transform = `translate3d(0, ${(1 - c) * 24}px, 0)`;
  }

  function roomsFrame() {
    if (phoneMQ.matches) return;
    const p = progress(rooms);
    const extra = Math.max(0, rail.scrollWidth - innerWidth);
    rail.style.transform = `translate3d(${-extra * p}px, 0, 0)`;
  }

  function driftFrame() {
    for (const el of drifts) {
      const r = el.getBoundingClientRect();
      const k = parseFloat(el.dataset.drift);
      const c = r.top + r.height / 2 - innerHeight / 2;
      el.style.transform = `translate3d(0, ${(-c * k).toFixed(1)}px, 0)`;
    }
  }

  /* The signature move: scrolling through the coast sets the hour. */
  const START = 6 * 60 + 40, END = 22 * 60;
  // Each line of the day lights up when the clock reaches its own time.
  const hourAt = hours.map((li) => {
    const [h, m] = li.querySelector("b").textContent.split(":").map(Number);
    return (h * 60 + m - START) / (END - START);
  });
  function coastFrame(pOverride) {
    const p = pOverride ?? progress(coast);
    const mins = START + (END - START) * p;
    const h = Math.floor(mins / 60), m = Math.floor(mins % 60);
    clock.textContent = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const dawn = 1 - seg(p, 0, 0.22);
    const gold = seg(p, 0.5, 0.72) * (1 - seg(p, 0.8, 0.92));
    const night = seg(p, 0.76, 0.95);
    grades.dawn.style.opacity = dawn.toFixed(3);
    grades.gold.style.opacity = gold.toFixed(3);
    grades.night.style.opacity = (night * 0.92).toFixed(3);
    coastImg.style.filter = `brightness(${(1 - 0.35 * night - 0.1 * dawn).toFixed(3)}) saturate(${(1 - 0.4 * night + 0.1 * gold).toFixed(3)})`;
    coastPin.classList.toggle("is-night", p > 0.84);
    // Sun along the quadratic arc drawn in the SVG: (40,290) -> control (500,-150) -> (960,290).
    const sp = clamp(p / 0.86);
    const x = (1 - sp) ** 2 * 40 + 2 * (1 - sp) * sp * 500 + sp ** 2 * 960;
    const y = (1 - sp) ** 2 * 290 + 2 * (1 - sp) * sp * -150 + sp ** 2 * 290;
    const box = arc.getBoundingClientRect();
    const pin = coastPin.getBoundingClientRect();
    sun.style.transform = `translate3d(${box.left - pin.left + (x / 1000) * box.width}px, ${box.top - pin.top + (y / 300) * box.height}px, 0)`;
    sun.style.opacity = String(1 - seg(p, 0.8, 0.9));
    let now = 0;
    hourAt.forEach((at, i) => { if (p >= at - 0.004) now = i; });
    hours.forEach((li, i) => li.classList.toggle("is-now", i === now));
  }

  function topFrame() {
    const heroEnd = hero.offsetTop + hero.offsetHeight - innerHeight * 0.5;
    const y = scrollY;
    const overDark = (y + 60 > coast.offsetTop && y + 60 < coast.offsetTop + coast.offsetHeight) || y + 60 > enquire.offsetTop;
    top.classList.toggle("is-solid", y > heroEnd || (y > 40 && phoneMQ.matches));
    top.classList.toggle("is-dark", overDark);
  }

  let ticking = false;
  function frame() {
    ticking = false;
    topFrame();
    if (reduceMQ.matches) return;
    heroFrame();
    roadFrameUpdate();
    roomsFrame();
    driftFrame();
    coastFrame();
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }

  function clearMotion() {
    for (const el of [...Object.values(P), roadFrame, roadImg, roadCopy, rail, ...drifts, sun, coastImg]) {
      el.style.transform = ""; el.style.opacity = ""; el.style.clipPath = ""; el.style.filter = "";
    }
    Object.values(grades).forEach((g) => (g.style.opacity = ""));
    hours.forEach((li) => li.classList.add("is-now"));
  }

  function setup() {
    sizeRooms();
    if (reduceMQ.matches) clearMotion();
    else hours.forEach((li) => li.classList.remove("is-now"));
    frame();
  }
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", () => { sizeRooms(); request(); });
  reduceMQ.addEventListener("change", setup);
  phoneMQ.addEventListener("change", setup);
  // Rail width depends on images and fonts; re-measure once they're in.
  addEventListener("load", () => { sizeRooms(); request(); });
  if (document.fonts) document.fonts.ready.then(() => { sizeRooms(); request(); });
  setup();

  // ?hour=0..1 pins the coast for screenshots
  const pinHour = new URLSearchParams(location.search).get("hour");
  if (pinHour !== null && !reduceMQ.matches) coastFrame(parseFloat(pinHour));

  /* Concept form: never sends anything. */
  const arrive = $("#f-in");
  if (arrive) arrive.min = new Date().toISOString().slice(0, 10);
  $$("[data-concept-form]").forEach((form) => {
    const status = form.querySelector("[data-form-status]");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let firstBad = null;
      form.querySelectorAll("[required]").forEach((el) => {
        const bad = !el.checkValidity();
        el.setAttribute("aria-invalid", bad ? "true" : "false");
        if (bad && !firstBad) firstBad = el;
      });
      status.classList.add("is-shown");
      if (firstBad) { status.textContent = "Please fill in the highlighted fields."; firstBad.focus(); return; }
      status.textContent = "This is a concept site, the form isn't connected.";
    });
  });
})();
