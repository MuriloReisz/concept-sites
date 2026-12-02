(() => {
  const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const phoneMQ = window.matchMedia("(max-width: 700px)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const root = document.documentElement;

  function progress(el) {
    const r = el.getBoundingClientRect();
    const travel = r.height - innerHeight;
    return travel > 0 ? clamp(-r.top / travel) : 0;
  }

  /* The signature move: one switch for nervous patients regrades the whole page.
     Colours soften, motion slows, copy rewrites itself for you, the breathing circle starts,
     the checklist ticks itself and the booking form fills in the quiet options. */
  const switches = $$("[data-calm-switch]");
  const swaps = $$("[data-calm]");
  swaps.forEach((el) => { el.dataset.plain = el.innerHTML; });
  const whenSelect = $("[data-calm-when]");
  const calmCheck = $("[data-calm-check]");
  const breatheRing = $("[data-breathe]");
  const breatheWord = $("[data-breathe-word]");
  let calm = false;
  let breathTimer = 0;

  function swapText(el, html) {
    if (el.innerHTML === html) return;
    if (reduceMQ.matches) { el.innerHTML = html; return; }
    el.classList.add("is-swapping");
    setTimeout(() => { el.innerHTML = html; el.classList.remove("is-swapping"); }, 320);
  }

  function setCalm(on, save = true) {
    calm = on;
    root.classList.toggle("calm", on);
    switches.forEach((s) => s.setAttribute("aria-checked", String(on)));
    swaps.forEach((el) => swapText(el, on ? el.dataset.calm : el.dataset.plain));
    calmCheck.checked = on;
    if (on && !whenSelect.value) whenSelect.value = "The quietest time of day";
    if (!on && whenSelect.value === "The quietest time of day") whenSelect.value = "";
    breatheWord.textContent = "Breathe in";
    if (save) { try { localStorage.setItem("tidewell-calm", on ? "1" : "0"); } catch (e) { /* storage blocked: the switch still works */ } }
    request();
  }
  switches.forEach((s) => s.addEventListener("click", () => setCalm(!calm)));

  // The word inside the circle follows the breath: in for four seconds, out for six.
  function breathCycle() {
    clearTimeout(breathTimer);
    breatheWord.textContent = "Breathe in";
    breathTimer = setTimeout(() => { breatheWord.textContent = "Breathe out"; }, 4000);
  }
  breatheRing.addEventListener("animationstart", breathCycle);
  breatheRing.addEventListener("animationiteration", breathCycle);
  breatheRing.addEventListener("animationcancel", () => { clearTimeout(breathTimer); breatheWord.textContent = "Breathe in"; });

  /* Phone and reduced motion: each step carries its own photo. */
  const steps = $$("[data-steps] li");
  const photos = $$("[data-photos] img");
  steps.forEach((li, i) => {
    const img = photos[i].cloneNode();
    img.className = "step-photo";
    img.loading = "lazy";
    li.append(img);
  });

  const top = $("[data-top]");
  const hero = $("[data-hero]");
  const P = Object.fromEntries($$("[data-plane]").map((el) => [el.dataset.plane, el]));
  const visit = $("[data-visit]");
  const tide = $("[data-tide]");
  const drifts = $$("[data-drift]");

  function heroFrame() {
    const p = progress(hero);
    const t = ease(p);
    const k = calm ? 0.5 : 1; // calm mode: the same story, half the travel
    P.room.style.transform = `scale(${1 + 0.1 * t * k}) translate3d(0, ${-1.5 * t * k}%, 0)`;
    P.light.style.opacity = String(1 - 0.6 * t);
    P.dentist.style.transform = `translate3d(${-2 * t * k}vw, ${-2 * t * k}vh, 0) scale(${1 + 0.12 * t * k})`;
    P.plant.style.transform = `translate3d(${-10 * t * k}vw, ${26 * t * k}vh, 0) scale(${1 + 0.25 * t * k})`;
    const out = seg(p, 0.22, 0.5);
    P.copy.style.opacity = String(1 - out);
    P.copy.style.translate = `0 ${-4 * out}vh`;
    const b = seg(p, 0.55, 0.82);
    P.beat.style.opacity = String(b);
    P.beat.style.translate = `0 ${(1 - b) * 3}vh`;
  }

  let stepNow = 0;
  function visitFrame() {
    const p = progress(visit);
    const i = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    tide.style.transform = `scaleY(${(0.12 + 0.88 * p).toFixed(3)})`;
    if (i === stepNow) return;
    stepNow = i;
    steps.forEach((li, n) => li.classList.toggle("is-now", n === i));
    photos.forEach((img, n) => img.classList.toggle("is-now", n === i));
  }

  function driftFrame() {
    for (const el of drifts) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) continue;
      const c = r.top + r.height / 2 - innerHeight / 2;
      el.style.transform = `translate3d(0, ${(-c * parseFloat(el.dataset.drift) * (calm ? 0.5 : 1)).toFixed(1)}px, 0)`;
    }
  }

  let ticking = false;
  function frame() {
    ticking = false;
    top.classList.toggle("is-solid", scrollY > 40);
    if (reduceMQ.matches) return;
    heroFrame();
    if (!phoneMQ.matches) visitFrame();
    driftFrame();
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }

  function setup() {
    if (reduceMQ.matches || phoneMQ.matches) {
      for (const el of [...Object.values(P), ...drifts]) { el.style.transform = ""; el.style.opacity = ""; el.style.translate = ""; }
      if (reduceMQ.matches) steps.forEach((li) => li.classList.add("is-now"));
    }
    stepNow = -1;
    frame();
  }
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", request);
  reduceMQ.addEventListener("change", setup);
  phoneMQ.addEventListener("change", setup);

  let saved = null;
  try { saved = localStorage.getItem("tidewell-calm"); } catch (e) { /* storage blocked */ }
  // ?calm=1 opens the page in calm mode, for screenshots and for links from a reminder text.
  const q = new URLSearchParams(location.search).get("calm");
  if (q !== null) saved = q === "1" ? "1" : "0";
  if (saved === "1") setCalm(true, false);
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
      if (firstBad) { status.textContent = "Please fill in the highlighted fields."; firstBad.focus(); return; }
      status.textContent = "This is a concept site, the form isn't connected.";
    });
  });
})();
