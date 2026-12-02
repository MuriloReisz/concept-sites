(() => {
  "use strict";

  // Opening hours, Monday = 1 ... Sunday = 7. Times in minutes after midnight.
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const HOURS = {
    1: null,
    2: [450, 960], 3: [450, 960], 4: [450, 960], 5: [450, 960],
    6: [480, 960],
    7: [540, 840],
  };
  // Example bake schedule (same every open day).
  const BAKES = [
    { at: 420, name: "Sourdough & soda bread" },
    { at: 450, name: "Butter croissants" },
    { at: 540, name: "Cardamom knots" },
    { at: 630, name: "Buttermilk scones" },
    { at: 720, name: "Focaccia" },
    { at: 840, name: "Cinnamon buns" },
  ];

  const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const span = (r) => (r ? `${fmt(r[0])} to ${fmt(r[1])}` : "Closed");

  // Current day and minute in Cork. ?at=3-10:05 (weekday-HH:MM) pins a time for demos and screenshots.
  function corkNow() {
    const pinned = new URLSearchParams(location.search).get("at");
    const m = pinned && /^([1-7])-(\d{1,2}):(\d{2})$/.exec(pinned);
    if (m) return { day: +m[1], min: +m[2] * 60 + +m[3] };
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Dublin", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t).value;
    const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) + 1;
    return { day, min: +get("hour") * 60 + +get("minute") };
  }

  function nextOpenDay(day) {
    for (let i = 1; i <= 7; i++) {
      const d = ((day - 1 + i) % 7) + 1;
      if (HOURS[d]) return d;
    }
    return day;
  }

  function wait(mins) {
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60), r = mins % 60;
    return r ? `${h} h ${r} min` : `${h} h`;
  }

  function render() {
    const { day, min } = corkNow();
    const today = HOURS[day];
    const isOpen = !!today && min >= today[0] && min < today[1];

    // Hours table
    const body = document.querySelector("[data-hours]");
    if (body) {
      body.innerHTML = DAYS.map((name, i) => {
        const d = i + 1;
        return `<tr class="${d === day ? "is-today" : ""}"><th scope="row">${name}</th><td class="${HOURS[d] ? "" : "closed"}">${span(HOURS[d])}</td></tr>`;
      }).join("");
    }

    // Open-now line
    const openEl = document.querySelector("[data-open-now]");
    if (openEl) {
      openEl.classList.toggle("is-open", isOpen);
      openEl.classList.toggle("is-closed", !isOpen);
      if (isOpen) openEl.textContent = `Open now, until ${fmt(today[1])}`;
      else if (today && min < today[0]) openEl.textContent = `Closed now, opens today at ${fmt(today[0])}`;
      else {
        const nd = nextOpenDay(day);
        openEl.textContent = `Closed now, opens ${DAYS[nd - 1]} at ${fmt(HOURS[nd][0])}`;
      }
    }

    // Oven board
    const bakingToday = !!today && min < today[1];
    const nextIdx = bakingToday ? BAKES.findIndex((b) => b.at > min) : -1;
    const track = document.querySelector("[data-bake-track]");
    if (track) {
      track.innerHTML = BAKES.map((b, i) => {
        let cls = "", state = "";
        if (!bakingToday) state = "Next open day";
        else if (b.at <= min) { cls = "is-out"; state = "Out and cooling"; }
        else if (i === nextIdx) { cls = "is-next"; state = `Out in ${wait(b.at - min)}`; }
        else state = "Later today";
        return `<li class="batch ${cls}"><span class="dot" aria-hidden="true"></span><time>${fmt(b.at)}</time><strong>${b.name}</strong><span class="state">${state}</span></li>`;
      }).join("");
      const fill = document.createElement("span");
      fill.className = "fill";
      fill.setAttribute("aria-hidden", "true");
      const done = bakingToday ? BAKES.filter((b) => b.at <= min).length : 0;
      const pos = done === 0 ? 0 : (done - 1) / (BAKES.length - 1) + (nextIdx > 0 ? 0.5 / (BAKES.length - 1) : 0);
      fill.style.transform = `scaleX(${Math.min(1, pos).toFixed(3)})`;
      track.appendChild(fill);
    }

    // Hero oven line
    const line = document.querySelector("[data-oven-line]");
    if (line) {
      if (bakingToday && nextIdx >= 0) {
        const b = BAKES[nextIdx];
        line.innerHTML = `<span>Next out of the oven: <b>${b.name}</b>, in ${wait(b.at - min)}</span>`;
      } else {
        // Today's last batch is out (or we're closed): point to the next open day, never back to today.
        const nd = nextOpenDay(day);
        const lead = bakingToday ? "All of today's bakes are out." : "Ovens are off.";
        line.innerHTML = `<span>${lead} First bake <b>${DAYS[nd - 1]} at ${fmt(BAKES[0].at)}</b></span>`;
      }
    }
  }

  render();
  setInterval(render, 30000);

  // Concept form: never sends anything.
  document.querySelectorAll("[data-concept-form]").forEach((form) => {
    const status = form.querySelector("[data-form-status]");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      let firstBad = null;
      form.querySelectorAll("[required]").forEach((el) => {
        const bad = !el.checkValidity();
        el.setAttribute("aria-invalid", bad ? "true" : "false");
        if (bad && !firstBad) firstBad = el;
      });
      if (firstBad) {
        status.textContent = "Please fill in the highlighted fields.";
        status.classList.add("is-shown");
        firstBad.focus();
        return;
      }
      status.textContent = "This is a concept site, the form isn't connected.";
      status.classList.add("is-shown");
    });
  });

  // Hero depth: arch photo drifts slower than the page, the bun drifts faster.
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const layers = [...document.querySelectorAll("[data-depth]")];
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  let px = 0, py = 0, ticking = false;
  function paint() {
    ticking = false;
    const y = Math.min(window.scrollY, window.innerHeight);
    layers.forEach((el) => {
      const d = parseFloat(el.dataset.depth);
      const tx = px * d * -40, ty = -y * d + py * d * -30;
      el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    });
  }
  function queue() { if (!ticking && !reduce.matches) { ticking = true; requestAnimationFrame(paint); } }
  window.addEventListener("scroll", queue, { passive: true });
  if (fine.matches) {
    window.addEventListener("pointermove", (e) => {
      px = e.clientX / window.innerWidth - 0.5;
      py = e.clientY / window.innerHeight - 0.5;
      queue();
    }, { passive: true });
  }
})();
