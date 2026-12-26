// Scroll moves the camera. No wheel, keyboard or touch gestures are captured.
window.FinoraFlight = (() => {
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const ease = (n) => n * n * (3 - 2 * n);
  const scenes = [
    ["Overview", "cards", "#a997ff"],
    ["Budget", "limit", "#5ff7db"],
    ["Goals", "target", "#f199ed"],
    ["Forecast", "trend", "#64cdff"],
  ];

  // The rings live at different depths. Each has two illuminated arcs and
  // a set of highlights that move through the camera plane during a handoff.
  function arcSet(layer) {
    const rig = document.createElement("div");
    rig.className = "light-rig";
    rig.innerHTML = [0, 1, 2]
      .map(
        (i) =>
          `<div class="arc-track"><div class="arc-wheel">${Array.from(
            { length: 8 },
            (_, j) => `<i style="--a:${j * 45 + i * 27}deg"></i>`,
          ).join("")}</div></div>`,
      )
      .join("");
    layer.prepend(rig);
    return rig;
  }

  function welcome(field, host, layer, art, original) {
    const road = document.createElement("div");
    road.className = "flight-path";
    field.before(road);
    road.append(field);
    const rig = arcSet(layer);
    const planes = scenes.map(([name, file, color], i) => {
      const plane = document.createElement("div");
      plane.className = "flight-plane";
      const film = i ? original.cloneNode(false) : original;
      if (i) {
        film.poster = file + ".webp?release=9";
        film.src = file + ".mp4?release=9";
        film.muted = true;
        film.loop = true;
      }
      plane.append(film);
      art.append(plane);
      return { plane, film, name, color };
    });
    const dial = document.createElement("div");
    dial.className = "scene-index";
    dial.setAttribute("aria-hidden", "true");
    dial.innerHTML = "<span></span><i></i><b></b>";
    host.append(dial);
    const hint = dial.querySelector("span"),
      name = dial.querySelector("b");
    let current = -1,
      playing = false,
      active = false;
    function play(on) {
      if (on && playing) return;
      playing = on;
      const film = planes[current]?.film;
      if (on) film?.play().catch(() => {});
      else film?.pause();
    }
    function paint(progress) {
      const position = progress * (planes.length - 1);
      const page = Math.min(Math.floor(position), planes.length - 2);
      const t = ease(clamp((position - page - 0.09) / 0.82));
      const step = page + t;
      const nearest = page + (t >= 0.44 ? 1 : 0);
      if (current !== nearest) {
        const resume = playing;
        play(false);
        current = nearest;
        const scene = planes[current];
        host.style.setProperty("--beam", scene.color);
        hint.textContent =
          current === 0 ? "Scroll ↓" : "0" + (current + 1) + " / 04";
        name.textContent = scene.name;
        play(resume);
      }
      dial.style.setProperty("--read", (0.25 + step * 0.25).toString());
      // The old object banks and passes in front of us. The next is
      // approaching from the opposite side at the same time.
      for (const [i, item] of planes.entries()) {
        const d = step - i;
        const outgoing = d >= 0;
        const alpha = outgoing
          ? 1 - ease(clamp((d - 0.16) / 0.48))
          : ease(clamp((d + 0.92) / 0.65));
        item.plane.hidden = alpha === 0;
        if (!alpha) continue;
        const sign = i % 2 ? -1 : 1;
        const x = sign * (outgoing ? 67 : 36) * d;
        const z = outgoing ? d * 810 : d * 1200;
        item.plane.style.opacity = alpha.toFixed(3);
        item.plane.style.transform = `translate3d(${x}%,${-d * 26}%,${z}px) rotateY(${-sign * d * 53}deg) rotateX(${d * 18}deg) rotateZ(${sign * d * 24}deg)`;
      }
      const burst = Math.sin(t * Math.PI);
      rig.style.transform = `translateZ(${burst * 235}px) rotateZ(${step * 107}deg) rotateY(${burst * 37}deg)`;
      host.style.setProperty("--flare", (0.18 + burst * 0.43).toFixed(2));
      field.style.setProperty("--shift", (progress * 125).toFixed(2) + "px");
    }
    function measure(enabled) {
      const h = field.offsetHeight;
      // A tall page (large text, landscape phone) always scrolls normally.
      active = enabled && h > 0 && h <= innerHeight * 1.15;
      road.classList.toggle("flying", active);
      road.style.setProperty("--stage-height", h + "px");
      if (!active) paint(0);
    }
    paint(0);
    return {
      measure,
      play,
      draw() {
        if (!active) return;
        const box = road.getBoundingClientRect();
        paint(clamp(-box.top / Math.max(1, box.height - innerHeight)));
      },
    };
  }

  function workspace(field, host, layer) {
    const container = field.closest(".workspace");
    if (!container) return;
    const line = document.createElement("div");
    line.className = "scroll-light";
    line.setAttribute("aria-hidden", "true");
    line.style.setProperty(
      "--tone",
      field.closest(".content").style.getPropertyValue("--tone"),
    );
    container.querySelector(".top").append(line);
    const rig = arcSet(layer);
    function position(t, progress) {
      line.style.transform = `scaleX(${progress})`;
      host.style.setProperty(
        "--travel",
        `translate3d(0,${t * 12}%,${t * 200}px) rotateY(${t * -40}deg) rotateZ(${t * 16}deg)`,
      );
      rig.style.transform = `rotateZ(${t * 104}deg) rotateX(${t * 44}deg)`;
    }
    return {
      measure(enabled) {
        container.classList.toggle("has-depth", enabled);
        if (!enabled) position(0, 0);
      },
      draw() {
        const h = field.offsetHeight;
        const progress = clamp(
          scrollY /
            Math.max(1, document.documentElement.scrollHeight - innerHeight),
        );
        position(ease(clamp(scrollY / Math.max(1, h + 48))), progress);
      },
    };
  }

  function mount({ hero, field, host, layer, art, video, signal }) {
    const stage = hero
      ? welcome(field, host, layer, art, video)
      : workspace(field, host, layer);
    if (!stage) return;
    let requested = 0,
      enabled,
      suspended = false;
    function draw() {
      requested = 0;
      if (enabled && !suspended) stage.draw();
    }
    function schedule() {
      if (!requested && enabled && !suspended)
        requested = requestAnimationFrame(draw);
    }
    function resize() {
      stage.measure(enabled);
      schedule();
    }
    const observer = window.ResizeObserver && new ResizeObserver(resize);
    observer?.observe(hero ? field : field.closest(".workspace"));
    window.addEventListener("resize", resize, { passive: true, signal });
    window.addEventListener("scroll", schedule, { passive: true, signal });
    signal.addEventListener(
      "abort",
      () => {
        observer?.disconnect();
        cancelAnimationFrame(requested);
        stage.play?.(false);
      },
      { once: true },
    );
    return {
      update(allowed, idle, blocked) {
        suspended = blocked;
        if (enabled !== allowed) {
          enabled = allowed;
          resize();
        }
        stage.play?.(!idle);
        schedule();
      },
    };
  }
  return { mount };
})();
