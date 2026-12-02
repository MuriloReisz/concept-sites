(() => {
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const phoneMQ = window.matchMedia("(max-width: 700px)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t;

  function progress(el) {
    const r = el.getBoundingClientRect();
    const travel = r.height - innerHeight;
    return travel > 0 ? clamp(-r.top / travel) : 0;
  }

  /* Example hours: Wednesday to Sunday, 17:00 to 23:00, from the visitor's own clock. */
  const OPEN_DAYS = [3, 4, 5, 6, 0];
  const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const now = new Date();
  const hourNow = now.getHours() + now.getMinutes() / 60;
  const openToday = OPEN_DAYS.includes(now.getDay());
  const isOpen = openToday && hourNow >= 17 && hourNow < 23;
  function nextOpenDay() {
    for (let i = 1; i <= 7; i++) { const d = (now.getDay() + i) % 7; if (OPEN_DAYS.includes(d)) return i === 1 ? "tomorrow" : DAY[d]; }
    return "soon";
  }
  const sign = $("[data-sign]");
  const signState = $("[data-sign-state]");
  if (isOpen) { sign.classList.add("is-open"); signState.textContent = "Open now, until 23:00"; }
  else if (openToday && hourNow < 17) signState.textContent = "Opens tonight at 17:00";
  else signState.textContent = `Closed now, open ${nextOpenDay()} at 17:00`;
  if (phoneMQ.matches) signState.textContent = isOpen ? "Open now" : (openToday && hourNow < 17 ? "Opens 17:00" : "Closed now");

  // "Written by the kitchen on Tuesday, for the week of ..."
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  $("[data-week]").textContent = `for the week of ${monday.getDate()} ${monday.toLocaleString("en-IE", { month: "long" })}`;

  // The next open nights, for the booking slip.
  const nights = $("[data-nights]");
  for (let i = 0, n = 0; n < 10 && i < 21; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    if (!OPEN_DAYS.includes(d.getDay())) continue;
    if (i === 0 && hourNow >= 21) continue;
    const o = document.createElement("option");
    o.textContent = `${i === 0 ? "Tonight, " : ""}${d.toLocaleDateString("en-IE", { weekday: "short", day: "numeric", month: "short" })}`;
    nights.append(o);
    n++;
  }

  /* The hero: outside in the rain, then the glass passes you. */
  const hero = $("[data-hero]");
  const P = Object.fromEntries($$("[data-plane]").map((el) => [el.dataset.plane, el]));
  const roomBlur = $("[data-room-blur]");
  const rainCanvas = $("[data-rain]");
  let heroP = 0;

  function heroFrame() {
    const p = progress(hero);
    heroP = p;
    const push = easeIn(seg(p, 0, 0.68));
    P.frame.style.transform = `scale(${1 + 1.6 * push})`;
    P.frame.style.opacity = String(1 - seg(p, 0.3, 0.66));
    P.glass.style.transform = `scale(${1 + 1.1 * push})`;
    P.glass.style.opacity = String(1 - seg(p, 0.22, 0.6));
    rainCanvas.style.transform = `scale(${1 + 1.1 * push})`;
    rainCanvas.style.opacity = String(1 - seg(p, 0.18, 0.56));
    const s = ease(seg(p, 0.05, 0.7));
    P.sill.style.transform = `translate3d(${phoneMQ.matches ? 8 * s : 14 * s}vw, ${26 * s}vh, 0) scale(${1 + 0.9 * s})`;
    P.sill.style.opacity = String(1 - seg(p, 0.42, 0.7));
    roomBlur.style.opacity = String(1 - ease(seg(p, 0.08, 0.62)));
    P.room.style.transform = `scale(${1 + 0.1 * ease(seg(p, 0, 0.8))})`;
    const c = seg(p, 0.06, 0.26);
    P.copy.style.opacity = String(1 - c);
    P.copy.style.transform = `translate3d(0, ${-3 * c}vh, 0)`;
    const b = ease(seg(p, 0.6, 0.84));
    P.beat.style.opacity = String(b);
    P.beat.style.transform = `translate3d(0, ${(1 - b) * 3}vh, 0)`;
  }

  /* Rain on the glass: beads that sit, and drops that gather and run. Paused off-screen. */
  const ctx = rainCanvas.getContext("2d");
  let W = 0, H = 0, dpr = 1, beads = [], drops = [], rainOn = false, rainRaf = 0, lastT = 0;
  function sizeRain() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = rainCanvas.clientWidth; H = rainCanvas.clientHeight;
    rainCanvas.width = Math.round(W * dpr); rainCanvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const area = W * H;
    beads = Array.from({ length: Math.round(area / 2600) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.8 }));
    drops = Array.from({ length: Math.round(area / 26000) }, () => newDrop(true));
  }
  function newDrop(anywhere) {
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : -10, r: 2.2 + Math.random() * 3.2, v: 0, wait: Math.random() * 2.5, trail: [] };
  }
  function drawDrop(x, y, r) {
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.82, r, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(20, 17, 15, 0.22)";
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = "rgba(255, 236, 205, 0.32)";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.32, r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 244, 225, 0.55)";
    ctx.fill();
  }
  function rainStep(dt) {
    ctx.clearRect(0, 0, W, H);
    for (const b of beads) drawDrop(b.x, b.y, b.r);
    for (const d of drops) {
      if (d.wait > 0) { d.wait -= dt; } else {
        d.v = Math.min(260, d.v + 140 * dt + (Math.random() < 0.04 ? 60 : 0));
        d.y += d.v * dt;
        d.x += (Math.random() - 0.5) * 0.6;
        d.trail.push([d.x, d.y]);
        if (d.trail.length > 16) d.trail.shift();
        if (Math.random() < 0.01) d.wait = 0.3 + Math.random() * 0.8, d.v = 0;
      }
      if (d.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(d.trail[0][0], d.trail[0][1]);
        for (const [x, y] of d.trail) ctx.lineTo(x, y);
        ctx.lineWidth = d.r * 0.7;
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(255, 236, 205, 0.1)";
        ctx.stroke();
      }
      drawDrop(d.x, d.y, d.r);
      if (d.y > H + 20) Object.assign(d, newDrop(false));
    }
  }
  function rainLoop(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    rainStep(dt);
    rainRaf = rainOn ? requestAnimationFrame(rainLoop) : 0;
  }
  function setRain(on) {
    on = on && !reduceMQ.matches;
    if (on === rainOn) return;
    rainOn = on;
    if (on && !rainRaf) { lastT = performance.now(); rainRaf = requestAnimationFrame(rainLoop); }
  }
  let heroVisible = true;
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; setRain(heroVisible && heroP < 0.6); }).observe(hero);

  /* The signature move: pick your seat, see your evening from it. */
  const SEATS = {
    window: { name: "Window for two", good: "A first date, watching the street, rain on the glass.", not: "A long serious chat. The door opens beside you every so often.", seats: "2", book: true },
    counter: { name: "The counter", good: "Watching the kitchen work, eating on your own, a quick glass before the cinema.", not: "Groups, or anyone who likes a back on their seat.", seats: "6 stools", book: false },
    banquette: { name: "Green corner", good: "Four friends, a long dinner, sitting side by side on velvet.", not: "Watching the room. You face the wine wall.", seats: "Up to 4", book: true },
    long: { name: "Long table", good: "Birthdays, the whole family, a set dinner for eight.", not: "Two people. We'd put you somewhere cosier.", seats: "6 to 8", book: true },
  };
  const seatBtns = $$("[data-seat]");
  const photos = $$("[data-view-photo] img");
  const info = $("[data-view-info]");
  const v = Object.fromEntries($$("[data-v]").map((el) => [el.dataset.v, el]));
  const bookBtn = $("[data-seat-book]");
  const seatSelect = $("[data-seat-select]");
  const people = $("[data-people]");
  let chosen = "window";

  function choose(key) {
    if (key === chosen) return;
    chosen = key;
    const s = SEATS[key];
    seatBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.seat === key)));
    photos.forEach((img) => {
      const on = img.dataset.for === key;
      if (on) img.loading = "eager";
      img.classList.toggle("is-now", on);
    });
    v.name.textContent = s.name; v.good.textContent = s.good; v.not.textContent = s.not; v.seats.textContent = s.seats;
    bookBtn.textContent = s.book ? "Book this seat" : "Walk in, it's never booked";
    bookBtn.classList.toggle("btn--walkin", !s.book);
    bookBtn.setAttribute("href", s.book ? "#book" : "#night-title");
    if (!reduceMQ.matches) { info.classList.remove("is-swapping"); void info.offsetWidth; info.classList.add("is-swapping"); }
  }
  seatBtns.forEach((b) => b.addEventListener("click", () => choose(b.dataset.seat)));
  // Warm the other views once the act is close, so the first tap swaps instantly.
  new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { photos.forEach((img) => { img.loading = "eager"; }); io.disconnect(); } }, { rootMargin: "600px" }).observe($("[data-seats]"));

  // "Book this seat" carries the seat, and a sensible party size, into the slip.
  bookBtn.addEventListener("click", () => {
    if (!SEATS[chosen].book) return;
    seatSelect.value = chosen;
    if (!people.value) people.value = chosen === "window" ? "2" : chosen === "banquette" ? "4" : "8";
    for (const el of [seatSelect, people]) { el.classList.remove("is-filled"); void el.offsetWidth; el.classList.add("is-filled"); }
  });

  /* "Now" on the timeline, when we're open. */
  const clock = $(".clock");
  const marks = [17, 19, 21.5, 23];
  let nowMark = null;
  function placeNow() {
    if (!isOpen) return;
    const items = $$("li", clock);
    let i = 0;
    while (i < marks.length - 2 && hourNow >= marks[i + 1]) i++;
    const f = clamp((hourNow - marks[i]) / (marks[i + 1] - marks[i]));
    if (!nowMark) { nowMark = document.createElement("span"); nowMark.className = "now-mark"; nowMark.textContent = "Now"; clock.append(nowMark); }
    if (phoneMQ.matches) {
      nowMark.style.left = "";
      nowMark.style.top = `${items[i].offsetTop + 16 + f * (items[i + 1].offsetTop - items[i].offsetTop)}px`;
    } else {
      nowMark.style.top = "";
      nowMark.style.left = `${items[i].offsetLeft + 6 + f * (items[i + 1].offsetLeft - items[i].offsetLeft)}px`;
    }
  }

  // The door sign steps out of the way while you read down the page, and swings back when you scroll up.
  let lastY = scrollY;
  function signFrame() {
    const y = scrollY;
    const away = y > innerHeight * 0.6 && y > lastY + 4;
    const back = y < lastY - 4 || y <= innerHeight * 0.6;
    if (away) sign.classList.add("is-away");
    else if (back) sign.classList.remove("is-away");
    lastY = y;
  }

  let ticking = false;
  function frame() {
    ticking = false;
    signFrame();
    if (reduceMQ.matches) return;
    heroFrame();
    setRain(heroVisible && heroP < 0.6);
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  function setup() {
    sizeRain();
    if (reduceMQ.matches) {
      for (const el of [...Object.values(P), rainCanvas, roomBlur]) { el.style.transform = ""; el.style.opacity = ""; }
      setRain(false);
      rainStep(0); // one still frame of rain
    }
    placeNow();
    frame();
  }
  addEventListener("scroll", request, { passive: true });
  let rz = 0;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(setup, 150); });
  reduceMQ.addEventListener("change", setup);
  phoneMQ.addEventListener("change", setup);
  setup();

  /* Concept form: never sends anything. */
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
      if (firstBad) { status.textContent = "Please fill in the highlighted lines on the slip."; firstBad.focus(); return; }
      status.textContent = "This is a concept site, the form isn't connected.";
    });
  });
})();
