(() => {
  const P = window.PAGE || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 언어: 처음 온 사람만 브라우저 언어로 한 번 안내 ---------- */
  try {
    const saved = localStorage.getItem("pq-lang");
    $$(".lang a, .copy a[lang]").forEach(a => a.addEventListener("click", () => localStorage.setItem("pq-lang", a.getAttribute("lang") || a.dataset.lang)));
    if (!saved && P.lang === "ko" && !/[?&]stay/.test(location.search) && !/bot|crawl|spider|slurp|preview/i.test(navigator.userAgent)) {
      const nav = (navigator.languages || [navigator.language || ""]).map(x => x.toLowerCase());
      const first = nav[0] || "";
      if (!first.startsWith("ko")) {
        localStorage.setItem("pq-lang", first.startsWith("ja") ? "ja" : "en");
        location.replace(first.startsWith("ja") ? "ja/" : "en/");
        return;
      }
    }
  } catch (e) {}

  /* ---------- 위쪽 메뉴 ---------- */
  const nav = $("#nav"), burger = $("#burger"), links = $("#navLinks");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const closeMenu = () => { links.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); };
  burger.addEventListener("click", () => {
    const open = !links.classList.contains("open");
    links.classList.toggle("open", open); burger.setAttribute("aria-expanded", String(open));
  });
  $$("a", links).forEach(a => a.addEventListener("click", closeMenu));
  addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); });

  // 지금 보고 있는 구역을 메뉴에 표시
  const navMap = new Map($$("a", links).map(a => [a.getAttribute("href").slice(1), a]));
  const secObs = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) { navMap.forEach(a => a.classList.remove("on")); navMap.get(en.target.id)?.classList.add("on"); }
  }), { rootMargin: "-45% 0px -50% 0px" });
  navMap.forEach((_, id) => { const s = document.getElementById(id); if (s) secObs.observe(s); });

  /* ---------- 나타나기 ---------- */
  const rev = new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add("in"); rev.unobserve(en.target); }
  }), { rootMargin: "0px 0px -8% 0px" });
  $$(".reveal").forEach(el => rev.observe(el));

  /* ---------- 첫 화면 iPad 기울기 ---------- */
  const pad = $("#heroPad"), chips = $$(".chip");
  if (pad && !reduce) {
    let ticking = false;
    const tilt = () => {
      const r = pad.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, 1 - (r.top - 80) / (innerHeight * 0.7)));
      pad.style.transform = `rotateX(${(1 - p) * 16}deg) scale(${0.92 + p * 0.08})`;
      chips.forEach((c, i) => c.style.translate = `0 ${(1 - p) * (30 + i * 18)}px`);
      ticking = false;
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(tilt); } }, { passive: true });
    tilt();
  }

  /* ---------- 교실 사물 ---------- */
  const spotName = $("#spotName"), spotDesc = $("#spotDesc"), spotCard = $("#spotCard");
  let spotAuto = true, spotIdx = 0;
  const spotKeys = $$(".spot-tab").map(b => b.dataset.k);
  const showSpot = k => {
    const [n, d] = (P.spots || {})[k] || ["", ""];
    spotName.textContent = n; spotDesc.textContent = d;
    $$(".spot, .spot-tab").forEach(b => b.classList.toggle("on", b.dataset.k === k));
    spotCard.classList.remove("pop"); void spotCard.offsetWidth; spotCard.classList.add("pop");
  };
  $$(".spot, .spot-tab").forEach(b => {
    b.addEventListener("click", () => { spotAuto = false; showSpot(b.dataset.k); });
    b.addEventListener("mouseenter", () => { if (matchMedia("(hover:hover)").matches) { spotAuto = false; showSpot(b.dataset.k); } });
  });
  if (spotKeys.length) {
    showSpot(spotKeys[0]);
    const room = $(".room");
    let roomSeen = false;
    new IntersectionObserver(es => { roomSeen = es[0].isIntersecting; }).observe(room);
    setInterval(() => {
      if (!spotAuto || !roomSeen || reduce || document.hidden) return;
      spotIdx = (spotIdx + 1) % spotKeys.length; showSpot(spotKeys[spotIdx]);
    }, 2800);
  }

  /* ---------- 하루 (고정 화면) ---------- */
  const dayScreens = $$(".day-sticky .screen"), dayDots = $$(".day-dots span"), daySteps = $$(".day-step");
  const setDay = i => {
    daySteps.forEach(s => s.classList.toggle("on", +s.dataset.i === i));
    dayScreens.forEach(s => s.classList.toggle("on", +s.dataset.i === i));
    dayDots.forEach(s => s.classList.toggle("on", +s.dataset.i === i));
  };
  if (daySteps.length) {
    const dObs = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) setDay(+en.target.dataset.i); }),
      { rootMargin: "-45% 0px -45% 0px" });
    daySteps.forEach(s => dObs.observe(s));
    setDay(0);
    // 고정 화면 그림은 미리 불러 둔다 (넘길 때 깜빡임 방지)
    dayScreens.forEach(s => s.loading = "eager");
  }

  /* ---------- QR 스캔 시연 ---------- */
  const card = $("#card"), led = $("#led"), toast = $("#toast"), log = $("#log"), scanner = $(".scanner");
  if (card && P.scan) {
    const S = P.scan; let n = 0, seen = false, running = false;
    S.cards.forEach(src => { const i = new Image(); i.src = src; });
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const time = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
    const one = async () => {
      const name = S.names[n % S.names.length];
      card.src = S.cards[n % S.cards.length];
      card.className = "card"; await wait(60);
      card.classList.add("in"); await wait(800);
      card.classList.add("up"); scanner.classList.add("beam"); await wait(380);
      led.classList.add("hit");
      toast.textContent = S.toast.replace("{n}", name); toast.classList.add("show");
      const row = document.createElement("div"); row.textContent = `${time()}  ✓ ${name} · ${S.item}`;
      log.prepend(row); while (log.children.length > 3) log.lastChild.remove();
      await wait(320); led.classList.remove("hit"); scanner.classList.remove("beam");
      await wait(900);
      card.classList.remove("up"); card.classList.add("out"); toast.classList.remove("show");
      await wait(650); n++;
    };
    const loop = async () => {
      if (running) return; running = true;
      while (seen && !document.hidden) await one();
      running = false;
    };
    new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen) loop(); }, { threshold: .3 }).observe(scanner);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && seen) loop(); });
    if (reduce) { card.classList.add("in"); }
  }

  /* ---------- 운영 단계: 앱의 계단과 같은 걸음. 피스가 한 칸씩 오르내리고, 디딘 만큼만 색이 퍼진다 ---------- */
  const box = $("#stairs");
  if (box) {
    const steps = $$(".stair", box), man = $("#climber"), shade = $("#shade"), details = $$(".stage-detail");
    const SQUAT = 90, JUMP = 340, LAND = 100; // 웅크림 · 뛰기 · 디딤 (밀리초)
    let at = 0, goal = 0, walking = false, auto = true;
    // 단마다 피스가 서는 자리: 가운데 x, 발이 닿는 높이(계단 바닥에서부터)
    const spot = i => ({ x: steps[i].offsetLeft + steps[i].offsetWidth / 2, y: steps[i].offsetHeight });
    // h: 뛴 높이 0~1, q: 눌린 정도(웅크림·디딤)
    const put = (x, y, h = 0, q = 0, floor = y) => {
      const w = man.offsetWidth, H = box.clientHeight;
      man.style.transform = `translate(${(x - w / 2).toFixed(2)}px,${(H - y - w + 1).toFixed(2)}px) scale(${((1 - .07 * h) * (1 + .8 * q)).toFixed(3)},${((1 + .09 * h) * (1 - q)).toFixed(3)})`;
      shade.style.transform = `translate(${(x - shade.offsetWidth / 2).toFixed(2)}px,${(H - floor - shade.offsetHeight / 2).toFixed(2)}px)`;
      shade.style.opacity = Math.max(0, 1 - 1.7 * h).toFixed(3);
    };
    const run = (ms, fn) => new Promise(done => {
      if (reduce) { fn(1); done(); return; }
      const t0 = performance.now(), step = t => {
        const p = Math.min(1, Math.max(0, (t - t0) / ms));
        fn(p);
        if (p < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
    // 색은 단의 위쪽 가운데에서 동그랗게 퍼진다
    const fill = (i, on, ms, easing) => {
      const el = steps[i], ink = $("i", el), r = Math.ceil(Math.hypot(el.offsetWidth / 2, el.offsetHeight)) + 1;
      el.classList.toggle("lit", on);
      ink.style.transition = reduce || !ms ? "none" : `clip-path ${ms}ms ${easing}`;
      ink.style.clipPath = `circle(${on ? r : 0}px at 50% 0)`;
    };
    const stand = () => { const s = spot(at); put(s.x, s.y); steps.forEach((_, i) => fill(i, i <= at)); };
    const walk = async () => {
      if (walking) return;
      walking = true;
      while (at !== goal) {
        const up = goal > at, next = at + (up ? 1 : -1), a = spot(at), b = spot(next), rise = steps[1].offsetHeight - steps[0].offsetHeight;
        await run(SQUAT, p => put(a.x, a.y, 0, .16 * p));
        if (!up) fill(at, false, JUMP, "ease-in");
        await run(JUMP, p => { const h = 4 * p * (1 - p); put(a.x + (b.x - a.x) * p, a.y + (b.y - a.y) * p + rise * .9 * h, h, 0, p < .5 ? a.y : b.y); });
        at = next;
        if (up) fill(at, true, 420, "ease-out");
        await run(LAND, p => put(b.x, b.y, 0, .2 * Math.sin(Math.PI * p)));
      }
      walking = false;
    };
    const go = i => {
      goal = i;
      steps.forEach((s, n) => s.setAttribute("aria-pressed", String(n === i)));
      details.forEach((d, n) => d.classList.toggle("open", n === i));
      walk();
    };
    steps.forEach((s, i) => s.addEventListener("click", () => { auto = false; go(i); }));
    stand();
    new ResizeObserver(() => { if (!walking) stand(); }).observe(box);
    // 처음 보일 때 한 번만 끝까지 천천히 오른다. 누르면 멈춘다
    if (!reduce) {
      let seen = false;
      new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { threshold: .6 }).observe(box);
      const timer = setInterval(() => {
        if (!auto || goal === steps.length - 1) { clearInterval(timer); return; }
        if (seen && !document.hidden) go(goal + 1);
      }, 3600);
    }
  }

  /* ---------- 피스 캐릭터 ---------- */
  const pet = $("#pet"), lvIn = $("#petLv");
  if (pet && P.pc) {
    let chars = [], cur = null;
    const big = () => matchMedia("(max-width:640px)").matches ? 192 : 256;
    const draw = () => {
      if (!cur) return;
      const lv = +lvIn.value, L = P.lang, [name, titles] = cur[L] || cur.ko;
      pet.style.backgroundImage = `url(${P.assets}img/chars/${String(cur.id).padStart(3, "0")}.png)`;
      pet.style.backgroundPositionX = `${-(lv - 1) * big()}px`;
      pet.setAttribute("aria-label", name);
      $("#petName").textContent = name;
      $("#petTitle").textContent = `${P.pc.lv} ${lv} · ${(titles || [])[lv - 1] || ""}`;
      $("#petMeals").textContent = P.pc.meals.replace("{n}", P.pc.need[lv - 1]);
    };
    const hatch = () => {
      if (!chars.length) return;
      let next; do { next = chars[Math.floor(Math.random() * chars.length)]; } while (chars.length > 1 && next === cur);
      cur = next; lvIn.value = 1; draw();
      pet.classList.remove("bump"); void pet.offsetWidth; pet.classList.add("bump");
    };
    lvIn.addEventListener("input", () => { draw(); pet.classList.remove("bump"); void pet.offsetWidth; pet.classList.add("bump"); });
    $("#petHatch").addEventListener("click", hatch);
    addEventListener("resize", draw);
    fetch(`${P.assets}chars.json`).then(r => r.json()).then(list => {
      chars = list; hatch();
      // 완성형 캐릭터 벽
      const rows = $$("#wall .wall-row");
      const ids = list.map((_, i) => i).sort(() => Math.random() - .5);
      const half = Math.ceil(ids.length / 2);
      [ids.slice(0, half), ids.slice(half)].forEach((part, r) => {
        const html = part.map(i => `<div class="mini"><i style="background-image:url(${P.assets}img/chars/final_atlas.png);background-position-x:${-i * 64}px;animation-delay:${-(i % 4) * .22}s"></i></div>`).join("");
        rows[r].innerHTML = html + html;
      });
    }).catch(() => {});
  }

  /* ---------- 교실 레벨: 함께 움직인 만큼 색이 차오른다 ---------- */
  const lvBar = $("#classLv");
  if (lvBar) {
    const hi = $("#levelHi"), sign = $("#levelSign"), marks = $$(".mark");
    let mine = false, done = false;
    const set = v => {
      // 앱의 규칙: 채도 Lv.1 16 % → Lv.99 50 %, Lv.100에 온전한 색
      const sat = v >= 100 ? 1 : .16 + .34 * (v - 1) / 98;
      hi.style.opacity = ((sat - .16) / .84).toFixed(3); sign.textContent = "Lv." + v;
      lvBar.value = v; lvBar.setAttribute("aria-valuetext", "Lv." + v);
      marks.forEach(m => m.classList.toggle("on", v >= +m.dataset.lv));
    };
    lvBar.addEventListener("input", () => { mine = true; set(+lvBar.value); });
    set(1);
    new IntersectionObserver(es => {
      if (!es[0].isIntersecting || done) return;
      done = true;
      const t0 = performance.now(), dur = reduce ? 1 : 3600;
      const step = now => {
        if (mine) return;
        const p = Math.min(1, (now - t0) / dur);
        set(Math.max(1, Math.round((1 - Math.pow(1 - p, 2)) * 100)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: .5 }).observe($(".lv-room"));
  }

  /* ---------- 테마 체험 ---------- */
  const themeBox = $("#themeBox");
  if (themeBox && P.themes) {
    const dots = $$(".th-dot"), ic = $("#thIcon");
    let i = 0, auto = true, seen = false;
    P.themes.forEach(t => { const im = new Image(); im.src = t.icon; });
    const set = (k, user) => {
      i = k; const t = P.themes[k];
      themeBox.style.setProperty("--tbg", t.bg); themeBox.style.setProperty("--tac", t.ac);
      if (user) { // 직접 고르면 사이트 강조색도 그 테마로
        document.documentElement.style.setProperty("--accent", t.ac);
        document.documentElement.style.setProperty("--glow", t.ac + "66");
      }
      ic.classList.add("swap");
      setTimeout(() => { ic.src = t.icon; ic.classList.remove("swap"); }, 180);
      $("#thName").textContent = t.name; $("#thLine").textContent = t.line;
      dots.forEach(d => d.classList.toggle("on", +d.dataset.i === k));
    };
    dots.forEach(d => d.addEventListener("click", () => { auto = false; set(+d.dataset.i, true); }));
    new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { threshold: .5 }).observe(themeBox);
    setInterval(() => { if (auto && seen && !reduce && !document.hidden) set((i + 1) % P.themes.length); }, 2400);
  }
})();
