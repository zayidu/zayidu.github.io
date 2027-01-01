// Circuit design: header, scroll light and small animations.
// All text lives in the HTML, in both languages.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior = calm ? "auto" : "smooth";

  // Opening: true while the name types itself and the rest of the page waits
  const intro = root.classList.contains("intro") && scrollY < 20 && performance.now() < 2500 && !document.hidden; // not in a background tab
  let reveal = () => {};
  const shown = intro ? new Promise((resolve) => (reveal = resolve)) : Promise.resolve();

  if (!intro) root.classList.remove("intro");

  const header = $("#hd");
  const nav = $("nav", header);
  const links = $$("a", nav);
  const targets = links.map((link) => $(link.hash));
  const ink = $(".ink", nav);
  const title = $(".A h1");
  const flow = $(".A .flow");
  const bulb = $(".A .bulb");
  const sections = $$(".A section");
  const up = $("#up");
  const foot = $(".site-foot");

  /* Menu: the light runs to the current section ---------------------------- */
  let current = -1;
  let jumpUntil = 0;
  let landedAt = null; // page position where a menu click ended
  let browsedAt = null; // page position when the reader swiped the menu by hand

  const middle = (link) => link.offsetLeft + link.offsetWidth / 2;

  const mark = (index, force) => {
    if (index === current && !force) return;
    current = index;
    browsedAt = null;

    links.forEach((link, i) => {
      link.classList.toggle("on", i === index);
      link.classList.toggle("past", i < index);
      if (i === index) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });

    const start = middle(links[0]);

    ink.style.left = `${start}px`;
    ink.style.transform = `scaleX(${middle(links[index]) - start})`;
    nav.scrollTo({ left: middle(links[index]) - nav.clientWidth / 2, behavior });
  };

  const goTo = (index) => {
    // The menu always shows the section it opens
    if (index) fold(targets[index], false, true);

    const top = index ? targets[index].getBoundingClientRect().top + scrollY - header.offsetHeight - 14 : 0;

    jumpUntil = Date.now() + 1500;
    landedAt = null;
    scrollTo({ top, behavior });
    history.replaceState(null, "", index ? links[index].hash : location.pathname + location.search);
    mark(index, true);
  };

  links.forEach((link, index) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      goTo(index);
    });
  });

  // The menu can be swiped on its own. It comes back to the current section once the page scrolls
  let drag = null;

  nav.addEventListener("pointerdown", (event) => {
    browsedAt = scrollY;
    // Fingers and trackpads scroll by themselves, a mouse needs help
    drag = event.pointerType === "mouse" && event.button === 0 ? { x: event.clientX, left: nav.scrollLeft, moved: false } : null;
  });
  nav.addEventListener("pointermove", (event) => {
    if (!drag || !(event.buttons & 1)) return;

    const distance = event.clientX - drag.x;

    if (!drag.moved && Math.abs(distance) < 6) return;
    if (!drag.moved) nav.setPointerCapture(event.pointerId);
    drag.moved = true;
    nav.scrollTo({ left: drag.left - distance, behavior: "instant" });
  });
  nav.addEventListener("dragstart", (event) => event.preventDefault());
  // Letting go after a drag is not a click
  nav.addEventListener(
    "click",
    (event) => {
      if (drag?.moved) {
        event.preventDefault();
        event.stopPropagation();
      }
      drag = null;
    },
    true,
  );
  nav.addEventListener(
    "wheel",
    (event) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) browsedAt = scrollY;
    },
    { passive: true },
  );

  $(".nm", header).addEventListener("click", (event) => {
    event.preventDefault();
    goTo(0);
    // Keyboard only: after a tap or a mouse click it would leave a frame around the first item
    if (event.currentTarget.matches(":focus-visible")) links[0].focus({ preventScroll: true });
  });

  up.addEventListener("click", (event) => {
    // From the keyboard: the button goes away, so the focus moves to the menu
    if (!event.detail) links[0].focus({ preventScroll: true });
    goTo(0);
  });

  /* Titles: a click folds or unfolds the section ----------------------------- */
  // Folded, its light is off and the current goes around the dot (see .off in circuit.css)
  const BYPASS = { start: -16, end: 52 }; // from the section top, same numbers in circuit.css
  const bypassPath = "M20 0C20 11 -1 9 -1 21V47C-1 59 20 57 20 68";
  const moving = new Map();
  let byHand = 0; // last time the reader scrolled: the page then stops following a closing section

  ["wheel", "touchmove"].forEach((type) => addEventListener(type, () => (byHand = performance.now()), { passive: true }));

  // The current enters an open section: through its wire, then its title up to the last letter
  const charge = (section) => {
    if (calm || section.classList.contains("off")) return;
    if (section.classList.contains("charge")) {
      section.classList.remove("charge");
      void section.offsetWidth;
    }
    section.classList.add("charge");
  };

  // above: how much of the section is hidden above its stuck title
  const fold = (section, close, instant, above = 0) => {
    const button = $(".fold", section);

    if (!button || section.classList.contains("off") === close) return;

    section.classList.remove("charge");

    const from = section.offsetHeight - above;
    const place = scrollY;
    const view = innerHeight - section.getBoundingClientRect().top; // height of the section down to the screen edge
    const content = [...section.children].filter((el) => !el.matches("h2, .bypass"));
    const shade = content.map((el) => (close || moving.has(section) ? getComputedStyle(el).opacity : 0));

    moving.get(section)?.forEach((animation) => animation.cancel());
    moving.delete(section);
    section.classList.remove("folding");
    button.setAttribute("aria-expanded", String(!close));
    section.classList.toggle("off", close);
    section.classList.toggle("folded", close);
    section.previousElementSibling.classList.toggle("next-off", close);
    if (section.classList.contains("hot")) charge(section);
    schedule();

    if (instant || calm) return;

    const to = section.offsetHeight;
    // With little content below, the closed page is too short to stay here
    // (measured at the footer: the light on the left still has its old length)
    const target = Math.min(place, Math.max(0, foot.getBoundingClientRect().bottom + scrollY - innerHeight));

    // The content stays visible until the section is closed
    section.classList.remove("folded");
    section.classList.add("folding");
    // The page must not jump to follow the sections that move below
    root.style.overflowAnchor = "none";

    // Only the part on screen moves: a long section would otherwise cross the screen in a flash
    const start = close ? Math.min(from, Math.max(to, view)) : from;
    const stop = close ? to : Math.min(to, Math.max(from, view));
    const duration = Math.min(720, 380 + Math.max(Math.abs(stop - start), place - target) * 0.45);
    const easing = "cubic-bezier(.45,0,.15,1)";
    const move = section.animate([{ height: `${start}px` }, { height: `${stop}px` }], { duration, easing });
    const fades = content.map((el, i) =>
      el.animate(close ? [{ opacity: shade[i] }, { opacity: 0 }] : [{ opacity: shade[i] }, {}], {
        duration: duration * 0.7,
        delay: close ? 0 : duration * 0.15,
        easing: "ease-in-out",
        fill: "both",
      }),
    );
    // Closed from further down: the lines being read stay in place while the section closes over them
    const still = above
      ? content.map((el) => el.animate([{ translate: `0 ${-above}px` }, { translate: `0 ${-above}px` }], { duration, fill: "both" }))
      : [];
    const began = performance.now();

    moving.set(section, [move, ...fades, ...still]);
    // Measuring the closed section may have moved the page
    if (Math.abs(scrollY - place) > 1) scrollTo({ top: place, behavior: "instant" });

    // The page goes down to its new end together with the section, in one movement
    const follow = () => {
      if (moving.get(section)?.[0] !== move || byHand > began) return;

      const progress = move.effect.getComputedTiming().progress ?? 0; // none until the first frame

      scrollTo({ top: place + (target - place) * progress, behavior: "instant" });
      requestAnimationFrame(follow);
    };

    if (place - target > 1) requestAnimationFrame(follow);
    // At once, not in the next frame: the light must not cross the bulb
    update();
    move.onfinish = () => {
      moving.delete(section);
      [...fades, ...still].forEach((animation) => animation.cancel());
      section.classList.remove("folding");
      section.classList.toggle("folded", close);
      if (!moving.size) root.style.overflowAnchor = "";
      schedule();
    };
  };

  sections.forEach((section) => {
    const heading = $("h2", section);

    if (!heading || section.classList.contains("end")) return;

    const button = document.createElement("button");

    button.type = "button";
    button.className = "fold";
    button.setAttribute("aria-expanded", "true");
    button.append(...heading.childNodes);
    heading.append(button);
    button.addEventListener("animationend", () => section.classList.remove("charge"));
    section.insertAdjacentHTML(
      "beforeend",
      `<svg class="bypass" viewBox="0 0 24 68" aria-hidden="true"><path d="${bypassPath}"/><path class="live" pathLength="1" d="${bypassPath}"/></svg>`,
    );

    button.addEventListener("click", (event) => {
      const { top } = section.getBoundingClientRect();
      const { bottom } = header.getBoundingClientRect();
      const open = !section.classList.contains("off");
      // The bulb and its wire are left of the words (no detail: keyboard, same as the words)
      const onBulb = event.detail > 0 && event.clientX < button.getBoundingClientRect().left;

      if (!open || top >= bottom + 4) {
        fold(section, open);
      } else if (onBulb) {
        // Folds at once, and the title stays where it is: 8px under the header, see the sticky titles in circuit.css
        const above = bottom + 8 - top;

        scrollTo({ top: scrollY - above, behavior: "instant" });
        fold(section, true, false, above);
      } else {
        // The title is stuck above a scrolled section: first back to its top
        scrollTo({ top: top + scrollY - header.offsetHeight - 14, behavior });
      }
    });
  });

  // One light per straight piece of line: a single one unless sections are folded
  const pieces = [flow];
  // The light ends in a glowing point, not in a cut
  const tip = document.createElement("i");

  tip.className = "tip";
  flow.after(tip);

  const drawCurrent = (top, length, reach) => {
    const gaps = sections
      .filter((section) => section.classList.contains("off"))
      .map((section) => {
        const start = section.getBoundingClientRect().top - top + BYPASS.start;
        const live = $(".bypass .live", section);
        const done = Math.max(0, Math.min(1, (reach - start) / (BYPASS.end - BYPASS.start)));

        live.style.strokeDashoffset = 1 - done;
        live.toggleAttribute("data-dead", done === 0);
        return [start + 1, start + BYPASS.end - BYPASS.start - 1];
      });

    // A section that opens is drawn below the light for a moment: the light leaves room for its bulb
    sections.forEach((section) => {
      if (!section.classList.contains("folding") || section.classList.contains("off")) return;

      const bulbTop = $("h2", section).getBoundingClientRect().top - top + 5;

      gaps.push([bulbTop, bulbTop + 27]);
    });
    gaps.sort((a, b) => a[0] - b[0]);

    const bounds = [0, ...gaps.flat(), length];

    tip.style.transform = `translateY(${flow.offsetTop + reach}px)`;
    tip.hidden = reach < 8 || reach > length - 8 || gaps.some(([start, end]) => reach > start - 4 && reach < end + 4);

    while (pieces.length < gaps.length + 1) pieces.push(flow.parentNode.insertBefore(flow.cloneNode(), flow.nextSibling));
    pieces.forEach((piece, i) => {
      const used = i <= gaps.length;

      if (i) piece.hidden = !used;
      if (!used) return;

      const start = bounds[2 * i];
      const size = Math.max(0, bounds[2 * i + 1] - start);

      if (i) piece.style.top = `${flow.offsetTop + start}px`;
      piece.style.height = `${size}px`;
      piece.style.transform = `scaleY(${size ? Math.max(0, Math.min(1, (reach - start) / size)) : 0})`;
    });
  };

  /* Scroll: the current follows the reader, down to the bulb ----------------- */
  let charged = intro ? 0 : Infinity; // how far the current may go, the opening lets it out: see below
  let reach = 0;

  const update = () => {
    const headerBottom = header.getBoundingClientRect().bottom;
    const atEnd = innerHeight + scrollY >= root.scrollHeight - 6;

    header.classList.toggle("up", scrollY > 12);
    up.classList.toggle("on", scrollY > Math.min(600, innerHeight * 0.75));
    up.style.setProperty("--left", 1 - Math.max(0, Math.min(1, scrollY / (root.scrollHeight - innerHeight || 1))));
    up.style.setProperty("--lift", `${Math.min(0, foot.getBoundingClientRect().top - innerHeight)}px`);
    header.classList.toggle("nmd", title.getBoundingClientRect().bottom < headerBottom + 8);

    const top = flow.getBoundingClientRect().top;
    const length = bulb.getBoundingClientRect().top - top;
    // On the first screen the light goes as far as the first bulb, if the bulb is in view there
    const firstBulb = sections[1].getBoundingClientRect().top + (sections[1].classList.contains("off") ? BYPASS.end + 6 : 18);
    const least = firstBulb + scrollY < innerHeight - 24 ? firstBulb : 0;
    const progress = calm || atEnd ? 1 : Math.max(0, Math.min(1, (Math.max(innerHeight * 0.68, least) - top) / length));

    reach = Math.min(length * progress, charged);
    drawCurrent(top, length, reach);
    bulb.classList.toggle("lit", reach > length * 0.99);
    sections.forEach((section) => {
      const heading = $("h2", section);

      if (!heading) return;

      const hot = heading.getBoundingClientRect().top < top + reach;

      if (hot && !section.classList.contains("hot")) charge(section);
      section.classList.toggle("hot", hot);
    });

    // The section being read: its short wire carries the current (see .now)
    const reading = sections.filter((section) => section.getBoundingClientRect().top < headerBottom + 104).pop();

    sections.forEach((section) => section.classList.toggle("now", section === reading));

    if (Date.now() < jumpUntil) return;
    // Near the page end the clicked section cannot reach the top: its mark stays anyway
    if (landedAt !== null && Math.abs(scrollY - landedAt) < 8) return;
    landedAt = null;

    if (scrollY < 20) mark(0);
    else if (atEnd) mark(links.length - 1);
    else mark(targets.reduce((last, target, i) => (target.getBoundingClientRect().top < headerBottom + 104 ? i : last), 0));

    if (browsedAt !== null && Math.abs(scrollY - browsedAt) > 24) mark(current, true);
  };

  let frame = 0;
  const schedule = () => {
    frame =
      frame ||
      requestAnimationFrame(() => {
        frame = 0;
        update();
      });
  };

  addEventListener("scroll", schedule, { passive: true });
  // A menu click keeps its own mark until the reader scrolls again
  addEventListener("scrollend", () => {
    if (Date.now() < jumpUntil) landedAt = scrollY;
    jumpUntil = 0;
  });
  // Section titles stick right below the header, whatever its height
  new ResizeObserver(() => root.style.setProperty("--hh", `${header.offsetHeight}px`)).observe(header);
  // Also covers opened jobs, older projects, loaded fonts and rotated phones
  new ResizeObserver(() => {
    schedule();
    if (current >= 0) mark(current, true);
  }).observe($(".A .in"));

  // Opening: the current leaves the picture and draws the line, it reaches the first bulb when the section is there
  if (intro) {
    const [about, first] = sections;
    const wait = 350; // milliseconds, as in circuit.css
    const travel = 600;

    about.style.setProperty("--rest", "9999px");
    shown.then(() => {
      const [fade] = first.getAnimations();
      const place = (el, side) => el.getBoundingClientRect()[side] - flow.getBoundingClientRect().top;
      let before;
      let time = 0;

      const run = (now) => {
        const from = place($(".plug", about), "bottom");
        const to = place(first, "top");
        const speed = (to - from) / travel;
        const arriving = fade?.playState === "running";

        time = before ? time + now - before : Number(fade?.currentTime ?? wait);
        if (time > wait) {
          const step = time < wait + travel || arriving ? speed : Math.max(speed, 0.7);

          charged = Math.max(from, charged) + (before ? now - before : 0) * step;
          // Never over the bulb while the section still fades in
          if (arriving) charged = Math.min(charged, to);
        }
        before = now;
        about.style.setProperty("--rest", `${time > wait ? Math.max(0, to - charged) : 9999}px`);
        update();
        if (charged <= reach || charged < to) {
          requestAnimationFrame(run);
          return;
        }
        charged = Infinity;
        about.style.removeProperty("--rest");
        update();
      };

      requestAnimationFrame(run);
    });
  }

  /* Pieces rise softly whenever they enter the screen ------------------------ */
  if (!calm) {
    let lastY = scrollY;
    const rise = new IntersectionObserver(
      (entries) => {
        const from = scrollY < lastY ? -22 : 22;

        lastY = scrollY;
        entries
          .filter((entry) => entry.isIntersecting && !entry.target.getAnimations().some((a) => a.playState === "running"))
          .forEach(({ target }, i) => {
            target.animate(
              [
                { opacity: 0, transform: `translateY(${from}px)` },
                { opacity: 1, transform: "none" },
              ],
              { duration: 850, delay: Math.min(i * 70, 600), easing: "cubic-bezier(.2,.75,.25,1)", fill: "backwards" },
            );
          });
      },
      { rootMargin: "0px 0px -4% 0px" },
    );

    if (!intro) rise.observe($(".A h1"));
    shown.then(() =>
      $$(".A .plug,.A .duel,.A .chip,.A .job,.A .tp li,.A .cable,.A .pj>li,.A #flow,.A .ci li,.A .ct").forEach((el) => rise.observe(el)),
    );
  }

  /* Power on: chips, certifications, French wires and education line --------- */
  const powerOn = (el) => {
    if (calm) {
      el.classList.add("on");
      return;
    }

    const share = Math.min(0.35, 200 / el.offsetHeight);

    new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) el.classList.remove("on");
        else if (entry.intersectionRatio >= share - 0.01) el.classList.add("on");
      },
      { threshold: [0, share] },
    ).observe(el);
  };

  shown.then(() => $$(".A .ci,.A .chip,.A .tp li,.A .cable,.site-foot").forEach(powerOn));

  /* Latest result: both applications start together, the old one arrives 12 times later */
  const duel = $(".duel");

  $("#race-both").addEventListener("click", () => {
    duel.classList.remove("go");
    void duel.offsetWidth;
    duel.classList.add("go");
  });

  /* How I connect SAP and React: loops while on screen ----------------------- */
  const card = $("#flow");
  const line = $(".run", card);
  const steps = $$(".rail button", card);
  const codes = $$(".cs pre", card);
  const last = steps.length - 1;
  let step = 0;
  let timer;
  let visible = false;
  let hovered = false;
  let readUntil = 0;

  const show = (index) => {
    step = index;
    steps.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === index));
      button.classList.toggle("past", i <= index);
    });
    codes.forEach((code, i) => code.classList.toggle("on", i === index));
    line.style.transform = `scaleX(${index / last})`;
    $(".ex", card).textContent = steps[index].dataset.text;
  };

  const stop = () => {
    clearTimeout(timer);
    line.classList.remove("z");
  };

  const play = (delay) => {
    stop();
    if (!calm && visible && !hovered) timer = setTimeout(next, delay);
  };

  const next = () => {
    if (step < last) {
      show(step + 1);
      play(step < last ? 2300 : 3400);
      return;
    }

    // Fade the line out, rewind it unseen, start again
    line.classList.add("z");
    timer = setTimeout(() => {
      show(0);
      void line.offsetWidth;
      play(2300);
    }, 500);
  };

  steps.forEach((button, index) => {
    button.addEventListener("click", () => {
      show(index);
      readUntil = Date.now() + 8000;
      play(8000);
    });
  });
  card.addEventListener("pointerdown", () => play(8000));
  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    hovered = true;
    stop();
  });
  card.addEventListener("pointerleave", () => {
    if (!hovered) return;
    hovered = false;
    play(Math.max(1200, readUntil - Date.now()));
  });
  show(calm ? last : 0);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      play(1600);
    },
    { threshold: 0.3 },
  ).observe($(".fs", card));

  /* The other language: what depends on the length of the words is measured again */
  document.addEventListener("site-language", () => {
    $(".ex", card).textContent = steps[step].dataset.text;
    if (landedAt !== null) landedAt = scrollY;
    mark(Math.max(current, 0), true);
    schedule();
  });

  /* Copy email --------------------------------------------------------------- */
  const toast = $("#ts");
  let toastTimer;

  $("#cp").addEventListener("click", async ({ currentTarget: { dataset } }) => {
    let message = dataset.done;

    try {
      await navigator.clipboard.writeText(dataset.copy);
    } catch (error) {
      message = dataset.copy;
    }

    toast.textContent = message;
    toast.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("on"), 2600);
  });

  update();

  /* Name: types itself when the page opens at the top ------------------------- */
  // The text stays in the page: letters not typed yet are only clipped
  // It starts on one line in the middle of the screen, then glides to its place
  if (intro) {
    const cursor = $(".cur", title);
    const surname = $(".nw", title);
    const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    const letters = [];

    while (texts.nextNode()) {
      const node = texts.currentNode;

      [...node.data].forEach((letter, i) => {
        if (letter.trim()) letters.push([node, i]);
      });
    }

    const last = letters.at(-1);
    const box = ([node, i]) => {
      const range = new Range();

      range.setStart(node, i);
      range.setEnd(node, i + 1);
      return range.getBoundingClientRect();
    };
    const secondWord = letters.findIndex(([node]) => node === last[0]);
    let scale = 1;

    // Transforms only: the layout below never moves
    const centre = () => {
      title.style.transform = surname.style.transform = "";

      const home = title.getBoundingClientRect();
      const first = box(letters[0]);
      const before = box(letters[secondWord - 1]);
      const after = box(letters[secondWord]);
      const wrapped = after.top - before.top > 5;
      const dx = wrapped ? before.right + parseFloat(getComputedStyle(title).fontSize) * 0.2 - after.left : 0;
      const dy = wrapped ? before.top - after.top : 0;
      const right = cursor.getBoundingClientRect().right + dx;

      scale = Math.min(1.15, (root.clientWidth - 40) / (right - first.left));

      const x = root.clientWidth / 2 - home.left - scale * ((first.left + right) / 2 - home.left);
      const y = innerHeight * 0.46 - home.top - scale * ((first.top + first.bottom) / 2 - home.top);

      title.style.transformOrigin = "0 0";
      title.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      if (wrapped) surname.style.transform = `translate(${dx}px, ${dy}px)`;
    };

    const land = () => {
      [title, surname].forEach((el) => {
        const { transform } = el.style;

        el.style.transform = "";
        if (!transform) return;

        // On phones the surname first tucks under the first name, then both rise together
        const path =
          el === surname
            ? [
                { transform, easing: "ease-in" },
                { transform: transform.replace(/, .*/, ", 0px)"), offset: 0.2, easing: "ease-out" },
                { transform: "none", offset: 0.5 },
                { transform: "none" },
              ]
            : [{ transform }, { transform: "none" }];

        el.animate(path, { duration: 700, easing: el === surname ? "linear" : "cubic-bezier(.65,0,.2,1)" }).onfinish = () =>
          (el.style.transformOrigin = "");
      });
      cursor.style.animation = "";
      setTimeout(() => {
        root.classList.replace("intro", "shown");
        setTimeout(() => root.classList.remove("shown"), 1400);
        reveal();
      }, 310);
    };

    // The cursor uncovers the name: letters and cursor move in the same frame, on every device.
    // A copy leads the way, the real one waits at its place behind the edge
    const pen = cursor.cloneNode();
    const beat = { start: 200, letter: 70, breath: 90, end: 130 }; // milliseconds
    let stops;
    let height;

    // Where the edge stands after each letter, from the left of the title
    const measure = () => {
      centre();

      const { left, top } = title.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(title).fontSize);
      const place = (x) => (x - left) / scale;
      const home = cursor.getBoundingClientRect();

      stops = [{ x: place(box(letters[0]).left) - size * 0.03, wait: beat.start }];
      letters.forEach((letter, i) => {
        const { left: from, right: to } = box(letter);

        // The space between the two words counts as a letter
        if (i === secondWord) stops.push({ x: place(from), wait: beat.breath });
        stops.push({ x: place(to), wait: 0 });
      });
      stops.push({ x: place(home.left), wait: beat.end });
      height = (home.top - top) / scale;
      pen.style.fontSize = `${size * scale}px`;
    };

    const draw = (x) => {
      const { left, top, width } = title.getBoundingClientRect();

      title.style.clipPath = `inset(-300px ${width / scale - x}px -300px -300px)`;
      pen.style.transform = `translate(${left + x * scale}px, ${top + height * scale}px)`;
    };

    let index = 0; // the stop being left
    let time = 0;
    let before;

    const type = (now) => {
      // A busy phone slows the typing down for a moment, it never skips letters
      time += Math.min(now - (before ?? now), 34);
      // Back from another tab: the name is simply there
      if (now - before > 1000) index = stops.length - 1;
      before = now;

      while (stops[index + 1] && time >= stops[index].wait + beat.letter) {
        time -= stops[index++].wait + beat.letter;
        // Again at each letter: the font may arrive late, the phone may be turned
        measure();
      }

      const from = stops[index];
      const to = stops[index + 1];

      if (!to) {
        measure();
        draw(stops[index].x);
        if (time < from.wait) {
          requestAnimationFrame(type);
          return;
        }
        pen.remove();
        title.style.clipPath = "";
        land();
        return;
      }

      // Each letter starts and ends a little softer, like a key press
      const part = Math.max(0, time - from.wait) / beat.letter;
      const soft = part * part * (3 - 2 * part);

      draw(from.x + (to.x - from.x) * (part + soft) * 0.5);
      requestAnimationFrame(type);
    };

    title.style.opacity = 0;
    cursor.style.animation = "none";
    pen.classList.add("pen");
    // Measured with the real font, but never waits long for it
    Promise.race([document.fonts.load("400 70px Caveat", "Zayidu Ansari"), new Promise((resolve) => setTimeout(resolve, 500))])
      .catch(() => {})
      .then(() => {
        measure();
        draw(stops[0].x);
        document.body.append(pen);
        title.style.opacity = "";
        requestAnimationFrame(type);
      });
  }

  /* Footer: keeps the copyright year current */
  $("#yr").textContent = new Date().getFullYear();
})();
