const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const random = (min, max) => Math.random() * (max - min) + min;
const pick = (items) => items[Math.floor(Math.random() * items.length)];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

const appShell = $("#appShell");
const mainStage = $("#mainStage");
const toastRegion = $("#toastRegion");
const particleLayer = $("#particleLayer");
const pawLayer = $("#pawLayer");

let pointer = { x: innerWidth / 2, y: innerHeight / 2 };
let activeView = "home";

window.addEventListener("pointermove", (event) => {
  pointer = { x: event.clientX, y: event.clientY };
}, { passive: true });

function showToast(title, detail = "", icon = "✦", duration = 3400) {
  const toast = document.createElement("div");
  toast.className = "toast";
  const toastIcon = document.createElement("span");
  toastIcon.className = "toast-icon";
  toastIcon.setAttribute("aria-hidden", "true");
  toastIcon.textContent = icon;
  const copy = document.createElement("span");
  const strong = document.createElement("strong");
  strong.textContent = title;
  const small = document.createElement("small");
  small.textContent = detail;
  copy.append(strong, small);
  toast.append(toastIcon, copy);
  toastRegion.append(toast);

  while (toastRegion.children.length > 4) toastRegion.firstElementChild?.remove();

  window.setTimeout(() => {
    toast.classList.add("is-leaving");
    window.setTimeout(() => toast.remove(), 320);
  }, duration);
}

function burst(x, y, options = {}) {
  if (reducedMotion.matches) return;
  const {
    count = 12,
    characters = ["✦", "·", "✧"],
    colors = ["#69e6ff", "#9d87ff", "#ffd76f", "#ff7cba"],
    distance = 90,
  } = options;

  const available = Math.max(0, 60 - particleLayer.childElementCount);
  for (let index = 0; index < Math.min(count, available); index += 1) {
    const particle = document.createElement("span");
    const angle = random(0, Math.PI * 2);
    const travel = random(distance * 0.45, distance);
    particle.className = "particle";
    particle.textContent = pick(characters);
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    particle.style.setProperty("--particle-x", `${Math.cos(angle) * travel}px`);
    particle.style.setProperty("--particle-y", `${Math.sin(angle) * travel}px`);
    particle.style.setProperty("--particle-rotate", `${random(-240, 240)}deg`);
    particle.style.setProperty("--particle-color", pick(colors));
    particle.style.setProperty("--particle-size", `${random(8, 17)}px`);
    particle.style.setProperty("--particle-duration", `${random(0.65, 1.35)}s`);
    particleLayer.append(particle);
    window.setTimeout(() => particle.remove(), 1500);
  }
}

function burstFrom(element, options) {
  const rect = element.getBoundingClientRect();
  burst(rect.left + rect.width / 2, rect.top + rect.height / 2, options);
}

// A lightweight star sprite field keeps the background alive without any assets.
const cosmos = $("#cosmos");
const cosmosContext = cosmos.getContext("2d");
let stars = [];
let cosmosFrame = 0;
let shootingStar = null;

function resizeCosmos() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  cosmos.width = Math.floor(innerWidth * ratio);
  cosmos.height = Math.floor(innerHeight * ratio);
  cosmos.style.width = `${innerWidth}px`;
  cosmos.style.height = `${innerHeight}px`;
  cosmosContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  const starCount = clamp(Math.floor((innerWidth * innerHeight) / 16000), 34, 92);
  stars = Array.from({ length: starCount }, (_, index) => ({
    x: random(0, innerWidth),
    y: random(0, innerHeight),
    size: random(0.35, index % 11 === 0 ? 1.65 : 1.05),
    alpha: random(0.18, 0.82),
    phase: random(0, Math.PI * 2),
    speed: random(0.002, 0.009),
    color: pick(["235,232,255", "194,181,255", "105,230,255", "255,215,111"]),
  }));
}

function drawCosmos(time = 0) {
  cosmosContext.clearRect(0, 0, innerWidth, innerHeight);
  const driftX = (pointer.x / Math.max(innerWidth, 1) - 0.5) * 8;
  const driftY = (pointer.y / Math.max(innerHeight, 1) - 0.5) * 8;

  for (const star of stars) {
    const twinkle = reducedMotion.matches ? star.alpha : star.alpha * (0.66 + Math.sin(time * star.speed + star.phase) * 0.34);
    cosmosContext.beginPath();
    cosmosContext.fillStyle = `rgba(${star.color},${Math.max(0.05, twinkle)})`;
    cosmosContext.arc(star.x + driftX * star.size, star.y + driftY * star.size, star.size, 0, Math.PI * 2);
    cosmosContext.fill();
  }

  if (!reducedMotion.matches && shootingStar) {
    const age = time - shootingStar.started;
    const progress = age / shootingStar.duration;
    if (progress < 1) {
      const x = shootingStar.x + progress * shootingStar.distance;
      const y = shootingStar.y + progress * shootingStar.distance * 0.38;
      const gradient = cosmosContext.createLinearGradient(x - 72, y - 28, x, y);
      gradient.addColorStop(0, "rgba(105,230,255,0)");
      gradient.addColorStop(1, `rgba(230,244,255,${1 - progress})`);
      cosmosContext.strokeStyle = gradient;
      cosmosContext.lineWidth = 1.2;
      cosmosContext.beginPath();
      cosmosContext.moveTo(x - 72, y - 28);
      cosmosContext.lineTo(x, y);
      cosmosContext.stroke();
    } else {
      shootingStar = null;
    }
  }

  if (!reducedMotion.matches && !shootingStar && Math.random() < 0.0015) {
    shootingStar = { x: random(-80, innerWidth * 0.6), y: random(0, innerHeight * 0.35), distance: random(180, 380), duration: random(900, 1500), started: time };
  }

  if (!reducedMotion.matches) cosmosFrame = requestAnimationFrame(drawCosmos);
}

resizeCosmos();
drawCosmos();
window.addEventListener("resize", () => {
  resizeCosmos();
  if (reducedMotion.matches) drawCosmos(performance.now());
}, { passive: true });
reducedMotion.addEventListener?.("change", () => {
  cancelAnimationFrame(cosmosFrame);
  drawCosmos(performance.now());
});

// View switching
function setView(viewName, source) {
  const panel = $(`[data-view-panel="${viewName}"]`);
  if (!panel) return;
  activeView = viewName;
  $$(`[data-view-panel]`).forEach((view) => {
    const selected = view.dataset.viewPanel === viewName;
    view.hidden = !selected;
    view.classList.toggle("is-active", selected);
  });
  $$(`[data-view]`).forEach((button) => {
    const selected = button.dataset.view === viewName;
    button.classList.toggle("is-active", selected);
    if (button.matches(".nav-item, .mobile-nav-item")) button.setAttribute("aria-current", selected ? "page" : "false");
  });
  const scrollBehavior = reducedMotion.matches ? "auto" : "smooth";
  mainStage.scrollTo({ top: 0, behavior: scrollBehavior });
  if (innerWidth <= 900) window.scrollTo({ top: 0, behavior: scrollBehavior });
  if (source) burstFrom(source, { count: 6, distance: 38 });
  if (viewName === "plugins") resizeCableCanvas();
  else drawCable();
}

$$(`.nav-item, .mobile-nav-item`).forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view, button));
});

// Thread dogs
const dogStates = new WeakMap();
const dogWords = ["arf!", "zoomies", "too slow", "wheee", "nope!", "catch me"];

function dogLater(state, callback, delay) {
  const timer = window.setTimeout(() => {
    state.timers.delete(timer);
    callback();
  }, delay);
  state.timers.add(timer);
  return timer;
}

function clearDogTimers(state) {
  window.clearTimeout(state.timer);
  state.timer = 0;
  state.timers.forEach((timer) => window.clearTimeout(timer));
  state.timers.clear();
}

function resetDogImmediately(dog, state) {
  clearDogTimers(state);
  dog.classList.remove("is-running", "is-caught", "is-tired", "is-startled");
  dog.removeAttribute("style");
  const sprite = $(".dog-sprite", dog);
  if (sprite) sprite.removeAttribute("style");
  $(".dog-label", dog).textContent = "Open";
  state.count = 0;
  state.running = false;
  state.catching = false;
  state.cooldown = 0;
  state.tiredUntil = 0;
  state.touchPrimedUntil = 0;
}

function safeDogDestination(currentRect, cursor) {
  const margin = 20;
  const minY = innerWidth < 900 ? 120 : 72;
  const maxX = Math.max(margin, innerWidth - 112);
  const maxY = Math.max(minY, innerHeight - 72);
  const candidates = [
    { x: margin, y: minY },
    { x: maxX, y: minY },
    { x: margin, y: maxY },
    { x: maxX, y: maxY },
    { x: random(margin, maxX), y: random(minY, maxY) },
    { x: random(margin, maxX), y: random(minY, maxY) },
  ];
  return candidates
    .map((candidate) => ({ ...candidate, distance: Math.hypot(candidate.x - cursor.x, candidate.y - cursor.y) }))
    .filter((candidate) => Math.hypot(candidate.x - currentRect.left, candidate.y - currentRect.top) > 150)
    .sort((a, b) => b.distance - a.distance)[0] || candidates[0];
}

function leavePaws(from, to) {
  if (reducedMotion.matches) return;
  for (let index = 1; index <= 4; index += 1) {
    window.setTimeout(() => {
      const paw = document.createElement("span");
      const progress = index / 5;
      paw.className = "paw-print";
      paw.textContent = index % 2 ? "•ᴥ" : "ᴥ•";
      paw.style.left = `${from.x + (to.x - from.x) * progress}px`;
      paw.style.top = `${from.y + (to.y - from.y) * progress}px`;
      paw.style.setProperty("--paw-rot", `${random(-28, 28)}deg`);
      pawLayer.append(paw);
      window.setTimeout(() => paw.remove(), 1450);
    }, index * 75);
  }
}

function runDog(dog, cursor = pointer) {
  const state = dogStates.get(dog);
  if (!state || state.catching || Date.now() < state.cooldown || Date.now() < state.tiredUntil) return;
  clearDogTimers(state);

  if (reducedMotion.matches) {
    state.count += 1;
    dog.classList.add("is-startled");
    $(".dog-label", dog).textContent = "considers it";
    showToast("The thread considers running away.", "Reduced-motion magic persuaded it to stay.", "🐾");
    dogLater(state, () => dog.classList.remove("is-startled"), 260);
    return;
  }

  const currentRect = dog.getBoundingClientRect();
  const destination = safeDogDestination(currentRect, cursor);
  const from = { x: currentRect.left, y: currentRect.top };

  dog.style.left = `${currentRect.left}px`;
  dog.style.top = `${currentRect.top}px`;
  dog.classList.add("is-running");
  dog.classList.remove("is-startled", "is-tired", "is-caught");
  dog.offsetWidth;

  const movingRight = destination.x > currentRect.left;
  const sprite = $(".dog-sprite", dog);
  if (sprite) sprite.style.transform = `scaleX(${movingRight ? 1 : -1})`;
  $(".dog-label", dog).textContent = pick(dogWords);

  requestAnimationFrame(() => {
    dog.style.left = `${destination.x}px`;
    dog.style.top = `${destination.y}px`;
  });

  leavePaws(from, destination);
  state.count += 1;
  state.running = true;
  state.lastDestination = destination;

  dogLater(state, () => {
    state.running = false;
    if (state.count >= 5) {
      state.tiredUntil = Date.now() + 1050;
      dog.classList.add("is-tired");
      $(".dog-label", dog).textContent = "pant…";
      showToast("The thread is out of breath.", "This is your moment. Approach with snacks.", "🐕", 2200);
      dogLater(state, () => {
        dog.classList.remove("is-tired");
        $(".dog-label", dog).textContent = "catch?";
      }, 1030);
    }
  }, 570);
}

function scheduleDogEscape(dog, event) {
  const state = dogStates.get(dog);
  if (!state || !finePointer.matches || state.catching || Date.now() < state.cooldown || Date.now() < state.tiredUntil) return;
  window.clearTimeout(state.timer);
  dog.classList.add("is-startled");
  state.timer = window.setTimeout(() => runDog(dog, { x: event.clientX, y: event.clientY }), state.count > 3 ? 260 : 185);
}

function resetDogHome(dog, state) {
  const slot = state.slot;
  const slotRect = slot.getBoundingClientRect();
  dog.style.left = `${slotRect.right - 58}px`;
  dog.style.top = `${slotRect.top + 10}px`;
  dogLater(state, () => resetDogImmediately(dog, state), reducedMotion.matches ? 120 : 570);
}

function catchDog(dog, event) {
  const state = dogStates.get(dog);
  if (!state || state.catching) return;
  clearDogTimers(state);
  state.catching = true;
  state.cooldown = Date.now() + 2600;
  dog.classList.add("is-caught");
  dog.classList.remove("is-tired", "is-startled");
  $(".dog-label", dog).textContent = "Caught!";
  const rect = dog.getBoundingClientRect();
  burst(rect.left + rect.width / 2, rect.top + rect.height / 2, { count: 18, characters: ["✦", "★", "♡", "•ᴥ"], distance: 115 });
  const title = $(".thread-copy strong", state.slot)?.textContent || "This thread";
  showToast("You caught the thread!", `${title} has accepted a ceremonial collar.`, "🐕");
  const focusOrigin = event?.currentTarget instanceof HTMLElement ? event.currentTarget : dog;
  dogLater(state, () => {
    if (state.slot.dataset.game === "goblin") window.UnstableGoblin?.open?.(focusOrigin);
    else window.UnstableArcade?.openThreadGame?.(state.slot, focusOrigin);
  }, reducedMotion.matches ? 80 : 360);
  dogLater(state, () => resetDogHome(dog, state), 720);
  event?.preventDefault();
  event?.stopPropagation();
}

function bindThreadSlot(slot) {
  const dog = $(".runaway-dog", slot);
  if (!dog || dogStates.has(dog)) return;
  const state = { slot, count: 0, timer: 0, timers: new Set(), running: false, catching: false, cooldown: 0, tiredUntil: 0, touchPrimedUntil: 0 };
  dogStates.set(dog, state);

  slot.addEventListener("pointerenter", (event) => scheduleDogEscape(dog, event));
  dog.addEventListener("pointerenter", (event) => scheduleDogEscape(dog, event));
  dog.addEventListener("pointerdown", (event) => {
    window.clearTimeout(state.timer);
    if (event.pointerType === "touch") {
      if (Date.now() > state.touchPrimedUntil) {
        state.touchPrimedUntil = Date.now() + 1600;
        runDog(dog, { x: event.clientX, y: event.clientY });
        event.preventDefault();
        return;
      }
    }
    catchDog(dog, event);
  });
  dog.addEventListener("click", (event) => catchDog(dog, event));

  const main = $(".thread-main", slot);
  main?.addEventListener("click", (event) => {
    if (event.detail === 0 || reducedMotion.matches) {
      if (slot.dataset.game === "goblin") window.UnstableGoblin?.open?.(main);
      else window.UnstableArcade?.openThreadGame?.(slot);
      return;
    }
    if (dog.classList.contains("is-running")) {
      showToast("The thread is currently elsewhere.", "Try whistling, crouching, and clicking quickly.", "🐾");
    } else {
      runDog(dog, { x: main.getBoundingClientRect().right, y: main.getBoundingClientRect().top });
    }
  });
}

$$(`.thread-slot`).forEach((slot) => {
  const glyph = $(".thread-glyph", slot);
  if (glyph) slot.dataset.originalGlyph = glyph.textContent;
  bindThreadSlot(slot);
});

// Thread search and hatching
const threadSearch = $("#threadSearch");
function filterThreads() {
  const query = threadSearch.value.trim().toLowerCase();
  let visible = 0;
  $$(".thread-slot", $("#threadList")).forEach((slot) => {
    const matches = !query || slot.dataset.search.includes(query);
    slot.hidden = !matches;
    if (matches) visible += 1;
  });
  $("#emptySearch").hidden = visible !== 0;
  $("#mothCounter").textContent = query.length > 4 ? "ʚɞ ʚɞ" : "";
}

threadSearch.addEventListener("input", filterThreads);

threadSearch.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    showToast("The search committee consulted the moon.", "Its report contains three moths and no actionable synergies.", "ʚɞ");
  }
});

const newThreadNames = [
  ["Convince a semicolon to commit", "Negotiations paused for snacks", "⌁", "glyph-violet", "specificity"],
  ["Refactor the northern lights", "Aurora requests a code review", "✦", "glyph-cyan", "brain"],
  ["Give the database a little hat", "Schema morale increased 400%", "♛", "glyph-gold", "therapy"],
  ["Explain recursion to a mirror", "The mirror has follow-up questions", "◫", "glyph-rose", "brain"],
  ["Ask the moon for a pull request", "Tides are blocking approval", "◐", "glyph-cyan", "goblin"],
];

function createThreadSlot([title, subtitle, glyph, glyphClass, game = "brain"]) {
  const slot = document.createElement("article");
  slot.className = "thread-slot";
  slot.dataset.search = `${title} ${subtitle}`.toLowerCase();
  slot.dataset.game = game;

  const main = document.createElement("button");
  main.className = "thread-main";
  main.type = "button";
  main.dataset.thread = title;
  const icon = document.createElement("span");
  icon.className = `thread-glyph ${glyphClass}`;
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = glyph;
  slot.dataset.originalGlyph = glyph;
  const copy = document.createElement("span");
  copy.className = "thread-copy";
  const strong = document.createElement("strong");
  strong.textContent = title;
  const small = document.createElement("small");
  small.textContent = subtitle;
  copy.append(strong, small);
  main.append(icon, copy);

  const dog = document.createElement("button");
  dog.className = "runaway-dog";
  dog.type = "button";
  dog.setAttribute("aria-label", `Catch and open ${title}`);
  dog.innerHTML = `<span class="dog-sprite" aria-hidden="true"><i class="dog-tail"></i><i class="dog-body"></i><i class="dog-head"></i><i class="dog-ear"></i><i class="dog-eye"></i><i class="dog-leg leg-one"></i><i class="dog-leg leg-two"></i></span><span class="dog-label">Open</span>`;
  slot.append(main, dog);
  bindThreadSlot(slot);
  return slot;
}

$("#hatchThread").addEventListener("click", () => {
  const button = $("#hatchThread");
  button.classList.remove("is-hatching");
  button.offsetWidth;
  button.classList.add("is-hatching");
  const slot = createThreadSlot(pick(newThreadNames));
  $("#threadList").prepend(slot);
  if (archiveGhosted) {
    $(".thread-glyph", slot).textContent = "♧";
    slot.animate?.([{ opacity: 1 }, { opacity: .42 }], { duration: 360, fill: "forwards" });
  }
  filterThreads();
  burstFrom(button, { count: 14, characters: ["✦", "◌", "⌁", "·"] });
  showToast("A new thread has hatched.", "Please keep it warm and away from merge conflicts.", "◉");
  window.setTimeout(() => $("#spellPrompt").focus(), 350);
});

$("#threadMore").addEventListener("click", () => {
  const messages = [
    "The menu rolled under the sofa.",
    "Three dots are forming a committee.",
    "The ellipsis says it needs more time…",
  ];
  showToast(pick(messages), "No action items were brave enough to emerge.", "•••");
});

// Quantum model switcher
const modelSwitch = $("#modelSwitch");
const quantumCaption = $("#quantumCaption");
let quantumSwaps = 0;
let quantumTimer = 0;
let lastQuantumMove = 0;

function quantumSwap() {
  modelSwitch.classList.toggle("is-swapped");
  quantumSwaps += 1;
  if (quantumSwaps < 3) quantumCaption.textContent = "Oh. You nearly had it.";
  else if (quantumSwaps < 7) quantumCaption.textContent = "They are becoming competitive.";
  else quantumCaption.textContent = "They refuse to be categorized.";
}

function quantumFlurry() {
  if (!finePointer.matches || reducedMotion.matches || quantumTimer) return;
  let remaining = 8;
  quantumTimer = window.setInterval(() => {
    quantumSwap();
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(quantumTimer);
      quantumTimer = 0;
      quantumCaption.classList.add("is-visible");
      window.setTimeout(() => quantumCaption.classList.remove("is-visible"), 1900);
    }
  }, 105);
}

modelSwitch.addEventListener("pointerenter", quantumFlurry);
modelSwitch.addEventListener("pointermove", () => {
  if (performance.now() - lastQuantumMove > 120 && !reducedMotion.matches) {
    lastQuantumMove = performance.now();
    quantumSwap();
  }
});

$$(`.model-choice`, modelSwitch).forEach((choice) => {
  choice.addEventListener("click", (event) => {
    if (event.detail === 0) {
      quantumCaption.textContent = `${choice.dataset.model} honors the ancient keyboard treaty.`;
    } else {
      quantumSwap();
      quantumCaption.textContent = `You selected ${choice.dataset.model}. It selected you back.`;
    }
    quantumCaption.classList.add("is-visible");
    showToast("Quantum productivity activated.", "You have selected both products and neither product.", "⇄");
    window.setTimeout(() => quantumCaption.classList.remove("is-visible"), 2100);
  });
});

// The fake operating-system question
const uninstallDialog = $("#uninstallDialog");
let uninstallTimers = [];

function resetUninstallPrank() {
  uninstallTimers.forEach((timer) => window.clearTimeout(timer));
  uninstallTimers = [];
  $("#uninstallProgress").hidden = true;
  $("#pretendUninstall").disabled = false;
}

$("#backButton").addEventListener("click", () => {
  resetUninstallPrank();
  uninstallDialog.returnValue = "";
  uninstallDialog.showModal();
});
$("#pretendUninstall").addEventListener("click", () => {
  resetUninstallPrank();
  const progress = $("#uninstallProgress");
  const progressText = $("span", progress);
  const pretendButton = $("#pretendUninstall");
  progress.hidden = false;
  pretendButton.disabled = true;
  progressText.textContent = "Teaching folders to fly…";
  uninstallTimers.push(window.setTimeout(() => { progressText.textContent = "Negotiating with the calculator…"; }, 700));
  uninstallTimers.push(window.setTimeout(() => { progressText.textContent = "Installing one tasteful skylight…"; }, 1450));
  uninstallTimers.push(window.setTimeout(() => {
    uninstallDialog.close("skylight");
    showToast("Windows was upgraded to a skylight.", "Pretend sunlight is now entering your pretend desktop.", "⊞", 4400);
    burst(innerWidth / 2, innerHeight / 2, { count: 28, characters: ["□", "▱", "✦", "☀"], distance: 210 });
  }, 2350));
});

uninstallDialog.addEventListener("close", () => {
  if (uninstallDialog.returnValue === "keep") showToast("A wise and measured choice.", "The calculator exhales quietly.", "✓");
  resetUninstallPrank();
});

// Falling update sequence
const fallingSky = $("#fallingSky");
const updateButton = $("#updateButton");
const cancelUpdate = $("#cancelUpdate");

function buildDebris() {
  const debris = $("#fallDebris");
  debris.replaceChildren();
  const glyphs = ["◫", "▱", "⌘", "{ }", "✦", "⚙", "⌁", "•••"];
  for (let index = 0; index < 20; index += 1) {
    const piece = document.createElement("span");
    piece.textContent = pick(glyphs);
    piece.style.left = `${random(3, 97)}%`;
    piece.style.setProperty("--debris-time", `${random(3.4, 7.5)}s`);
    piece.style.setProperty("--debris-delay", `${random(-6, 0)}s`);
    debris.append(piece);
  }
}

let fallingShellState = null;

function isolateFallingUpdate() {
  if (fallingShellState) return;
  fallingShellState = {
    inert: appShell.inert,
    ariaHidden: appShell.getAttribute("aria-hidden"),
  };
  appShell.inert = true;
  appShell.setAttribute("aria-hidden", "true");
}

function restoreFallingUpdate() {
  if (!fallingShellState) return;
  appShell.inert = fallingShellState.inert;
  if (fallingShellState.ariaHidden === null) appShell.removeAttribute("aria-hidden");
  else appShell.setAttribute("aria-hidden", fallingShellState.ariaHidden);
  fallingShellState = null;
}

updateButton.addEventListener("click", () => {
  buildDebris();
  fallingSky.hidden = false;
  fallingSky.setAttribute("aria-hidden", "false");
  isolateFallingUpdate();
  requestAnimationFrame(() => {
    fallingSky.classList.add("is-visible");
    appShell.classList.add("is-falling");
  });
  showToast("Update 99.∞ has started.", "Optional dependency “gravity” could not be resolved.", "↻", 2200);
  window.setTimeout(() => cancelUpdate.focus(), 420);
});

cancelUpdate.addEventListener("click", () => {
  appShell.classList.remove("is-falling");
  fallingSky.classList.remove("is-visible");
  burstFrom(cancelUpdate, { count: 24, characters: ["↟", "✦", "✓", "◫"], distance: 160 });
  showToast("Update cancelled with one second to spare.", "Gravity has been rehired on a probationary basis.", "↟");
  window.setTimeout(() => {
    fallingSky.hidden = true;
    fallingSky.setAttribute("aria-hidden", "true");
    restoreFallingUpdate();
    updateButton.focus();
  }, 780);
});

// Tiny window-control dramas
$$(`.window-dot`).forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.windowAction;
    if (action === "close") {
      button.animate?.([
        { transform: "translateX(0)" },
        { transform: "translateX(-5px)" },
        { transform: "translateX(5px)" },
        { transform: "translateX(0)" },
      ], { duration: 320 });
      showToast("The window politely declined.", "It says the stars are especially good tonight.", "●");
    }
    if (action === "minimize") {
      appShell.classList.add("is-minimized");
      showToast("Minimized into a very small moon.", "It will grow back after a short lunar cycle.", "◉", 1800);
      window.setTimeout(() => appShell.classList.remove("is-minimized"), 1250);
    }
    if (action === "maximize") {
      appShell.classList.remove("is-max-magic");
      appShell.offsetWidth;
      appShell.classList.add("is-max-magic");
      burst(innerWidth / 2, 40, { count: 24, distance: 180 });
      showToast("Magic maximized.", "Pixel confidence is now at 137%.", "●");
    }
  });
});

$("#noticeButton").addEventListener("click", () => {
  const button = $("#noticeButton");
  const badge = $(".notification-badge", button);
  button.classList.remove("is-sneezing");
  badge.classList.remove("is-sneezing");
  button.offsetWidth;
  button.classList.add("is-sneezing");
  badge.classList.add("is-sneezing");
  burstFrom(button, { count: 8, characters: ["achoo", "✦", "·"], distance: 70 });
  showToast("The notification bell sneezed.", "All three notifications are now hiding under a blanket.", "✦");
  window.setTimeout(() => {
    button.classList.remove("is-sneezing");
    badge.classList.remove("is-sneezing");
  }, 700);
});

// Composer and home enchantments
const spellPrompt = $("#spellPrompt");
const spellReply = $("#spellReply");
const spellReplies = [
  "No functionality detected. Ambience successfully increased by <strong>47%</strong>.",
  "The request was forwarded to a committee of <strong>moonlit semicolons</strong>.",
  "Done, spiritually. The implementation is taking a <strong>brief heroic nap</strong>.",
  "I asked the code. It stared into the middle distance and whispered <strong>‘ship it’</strong>.",
  "A tiny wizard has been assigned. Expected delivery: <strong>one dramatic thunderclap</strong>.",
];

$("#spellComposer").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!spellPrompt.value.trim()) spellPrompt.value = pick(["Make the sidebar feel brave", "Translate this bug into birdsong", "Give my project a dramatic entrance"]);
  const castButton = $("#castButton");
  castButton.classList.remove("is-casting");
  castButton.offsetWidth;
  castButton.classList.add("is-casting");
  spellReply.hidden = true;
  const rect = castButton.getBoundingClientRect();
  burst(rect.left + rect.width / 2, rect.top + rect.height / 2, { count: 13, characters: ["☄", "✦", "·"], distance: 100 });
  window.setTimeout(() => {
    spellReply.innerHTML = pick(spellReplies);
    spellReply.hidden = false;
    castButton.classList.remove("is-casting");
  }, reducedMotion.matches ? 120 : 720);
});

$("#attachButton").addEventListener("click", (event) => {
  burstFrom(event.currentTarget, { count: 8, characters: ["▱", "✦", "+"], distance: 55 });
  showToast("Attached one small prophecy.", "File size: 0 bytes. Emotional size: considerable.", "▱");
});

$("#wandButton").addEventListener("click", (event) => {
  if (!spellPrompt.value.trim()) spellPrompt.value = "Please turn this div into a moonlit gazebo.";
  else spellPrompt.value = `${spellPrompt.value.replace(/[.!?]+$/, "")}, but with better moonlight.`;
  burstFrom(event.currentTarget, { count: 9, characters: ["⌁", "✦", "~"], distance: 65 });
  showToast("The formatting wand has opinions.", "It added moonlight and removed one unnecessary certainty.", "⌁");
});

$("#shuffleMagic").addEventListener("click", (event) => {
  const grid = $(".mischief-grid");
  const cards = $$(".magic-card", grid).sort(() => Math.random() - 0.5);
  cards.forEach((card) => grid.append(card));
  burstFrom(event.currentTarget, { count: 11, characters: ["↝", "✦", "?"], distance: 80 });
  showToast("Reality shuffled.", "Please check your pockets for duplicate timelines.", "↝");
});

$$(`.magic-card`).forEach((card) => {
  card.addEventListener("click", () => {
    if (card.dataset.magic === "runaway") {
      const dog = $(".runaway-dog");
      runDog(dog, { x: card.getBoundingClientRect().left, y: card.getBoundingClientRect().top });
    }
    if (card.dataset.magic === "reality") {
      const value = random(1.1, 9.9).toFixed(1);
      $(".card-reality strong").textContent = `${value} moonbeams`;
      showToast("Reality benchmark complete.", `${value} moonbeams is both very fast and not a unit.`, "◌");
      burstFrom(card, { count: 10, characters: ["◌", "◍", "·"] });
    }
    if (card.dataset.magic === "button") {
      card.animate?.([
        { transform: "translate(0,0) rotate(0)" },
        { transform: "translate(-20px,-8px) rotate(-2deg)" },
        { transform: "translate(24px,5px) rotate(2deg)" },
        { transform: "translate(0,0) rotate(0)" },
      ], { duration: 720, easing: "cubic-bezier(.16,1,.3,1)" });
      showToast("Button migration observed.", "It returned home after realizing rent is expensive.", "☄");
    }
  });
});

// Projects
const boundProjects = new WeakSet();
function bindProject(card) {
  if (boundProjects.has(card)) return;
  boundProjects.add(card);
  card.setAttribute("aria-haspopup", "dialog");
  card.addEventListener("click", () => {
    const postcard = $("#projectPostcard");
    postcard.classList.remove("is-writing");
    postcard.offsetWidth;
    postcard.classList.add("is-writing");
    postcard.replaceChildren();
    const star = document.createElement("span");
    star.setAttribute("aria-hidden", "true");
    star.textContent = "✦";
    const copy = document.createElement("p");
    copy.textContent = `${card.dataset.project}: ${card.dataset.lore} The project then declined to be perceived.`;
    postcard.append(star, copy);
    burstFrom(card, { count: 14, characters: ["◉", "·", "✦", "☄"], distance: 120 });
    window.setTimeout(() => window.UnstableProjects?.open?.(card), reducedMotion.matches ? 40 : 220);
  });
}

$$(`.project-card`).forEach(bindProject);
let discoveredProjects = 0;
$("#newProjectButton").addEventListener("click", (event) => {
  const discoveries = [
    ["Department of Unfinished Prophecies", "Every deadline is written in the future tense.", "project-haunted", "ADMINISTRATION · OMINOUSLY PENDING", "6 files · no final chapter", "prophecy"],
    ["Moonlight Refactor", "The code is unchanged but now casts a flattering silhouette.", "project-moon", "DESIGN · NOCTURNAL", "14 files · one tasteful eclipse", "refactor"],
    ["Taxonomy of Tiny Dragons", "Mostly labels, occasionally warm to the touch.", "project-button", "RESEARCH · FIRE-RESISTANT", "22 files · 7 pocket dragons", "dragons"],
  ];
  const [title, lore, projectClass, label, detail, key] = discoveries[discoveredProjects % discoveries.length];
  discoveredProjects += 1;
  const card = document.createElement("button");
  card.type = "button";
  card.className = `project-card ${projectClass}`;
  card.dataset.project = title;
  card.dataset.lore = lore;
  card.dataset.projectKey = key;
  card.innerHTML = `<span class="folder-world" aria-hidden="true"><i class="folder-back"></i><i class="planet planet-one"></i><i class="planet planet-two"></i><i class="orbit-ring"></i><i class="folder-front"></i></span><span class="project-copy"><small>${label}</small><strong>${title}</strong><em>${detail}</em></span>`;
  $("#projectGrid").prepend(card);
  bindProject(card);
  card.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "center" });
  burstFrom(event.currentTarget, { count: 17, characters: ["◉", "✦", "☄", "·"], distance: 120 });
  showToast("A project has entered local orbit.", `${title} would like a window seat.`, "◉");
});

document.addEventListener("unstable:project-complete", (event) => {
  const key = event.detail?.key;
  const sourceCard = event.detail?.card;
  const card = sourceCard instanceof Element && sourceCard.matches(".project-card")
    ? sourceCard
    : $$(".project-card").find((item) => item.dataset.projectKey === key);
  if (!card) return;
  card.classList.add("is-complete");
  const postcard = $("#projectPostcard p");
  if (postcard) postcard.textContent = `${event.detail.title || card.dataset.project} achieved 100% ceremonial productivity and 0% deliverables.`;
});

// Plugipedia cable and reactions
const cableCanvas = $("#cableCanvas");
const cableContext = cableCanvas.getContext("2d");
let selectedPlug = null;
let cableEnd = null;
let cableFrame = 0;
let plugCleanupTimer = 0;
let plugSession = 0;

const plugFacts = {
  "Type A": {
    intro: "Two parallel flat blades with the posture of a very small goalpost. Widely recognized and frequently encountered upside down in the dark.",
    origin: "North America, around tea time",
    habitat: "Walls, power strips, airport floors",
    temperament: "Direct, flat-footed, optimistic",
    confusion: "A tiny electrical rabbit",
  },
  "Type C": {
    intro: "A compact two-pin traveler noted for its round prongs, continental confidence, and ability to appear in a hotel room just after you packed Type A.",
    origin: "Continental Europe",
    habitat: "Cafés and tasteful bedside lamps",
    temperament: "Sociable, circular, well-traveled",
    confusion: "Two antennae looking for a radio",
  },
  "Type G": {
    intro: "A formidable three-pin plug with a built-in fuse and the solemn bearing of someone who has read every safety regulation twice.",
    origin: "The United Kingdom",
    habitat: "Kettles, libraries, orderly walls",
    temperament: "Formal, grounded, punctual",
    confusion: "A tiny robot wearing a bowler hat",
  },
  "USB-C": {
    intro: "A reversible connector of considerable modern fame. It promises to fit either way, then watches you rotate it twice out of habit.",
    origin: "A committee with excellent symmetry",
    habitat: "Laptops, pockets, tangled drawers",
    temperament: "Versatile, famous, quietly smug",
    confusion: "A very narrow sandwich",
  },
  "HDMI": {
    intro: "Courier of pictures and sound between devices that insist they have never met, despite sharing the same cabinet for six years.",
    origin: "Behind the television",
    habitat: "Media cabinets and conference rooms",
    temperament: "Cinematic, rectangular, elusive",
    confusion: "A snake that knows about 4K",
  },
  "XLR": {
    intro: "A locking circular connector beloved by microphones, stage crews, and anyone who says ‘check, one, two’ with professional authority.",
    origin: "Backstage, beside the gaffer tape",
    habitat: "Studios, stages, dramatic podcasts",
    temperament: "Balanced, loyal, charismatic",
    confusion: "A microphone’s formal handshake",
  },
  "Quarter-inch jack": {
    intro: "A long metal audio connector most often observed approaching an amplifier while someone nearby prepares an unnecessarily heroic chord.",
    origin: "A garage with good acoustics",
    habitat: "Guitars, amplifiers, velvet stages",
    temperament: "Loud, dependable, cape-adjacent",
    confusion: "A silver wand for summoning solos",
  },
  "Banana plug": {
    intro: "A springy single-wire connector named for a fruit it neither resembles closely nor recommends inserting into a loudspeaker.",
    origin: "The fruit-adjacent sciences",
    habitat: "Speakers, test benches, lunch rumors",
    temperament: "Cheerful, spring-loaded, misleading",
    confusion: "Lunch, against all available evidence",
  },
  "Cosmic adapter": {
    intro: "A hypothetical universal adapter said to fit every socket, timeline, and regrettable purchase. Evidence remains sparkly but inconclusive.",
    origin: "The outlet at the edge of reality",
    habitat: "Impossible drawers and this interface",
    temperament: "Omnivorous, luminous, uninsured",
    confusion: "A warranty-voiding constellation",
  },
};

function updatePlugArticle(plugName) {
  const facts = plugFacts[plugName];
  if (!facts) return;
  const article = $("#plugArticle");
  article.classList.remove("is-updating");
  article.offsetWidth;
  article.classList.add("is-updating");
  $("#plugArticleTitle").textContent = plugName;
  $("#plugArticleIntro").textContent = facts.intro;
  $("#plugOrigin").textContent = facts.origin;
  $("#plugHabitat").textContent = facts.habitat;
  $("#plugTemperament").textContent = facts.temperament;
  $("#plugConfusion").textContent = facts.confusion;
  $("#plugArticleStatus").textContent = "selected specimen";
  window.setTimeout(() => article.classList.remove("is-updating"), 340);
}

function resizeCableCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  cableCanvas.width = Math.floor(innerWidth * ratio);
  cableCanvas.height = Math.floor(innerHeight * ratio);
  cableCanvas.style.width = `${innerWidth}px`;
  cableCanvas.style.height = `${innerHeight}px`;
  cableContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawCable();
}

function drawCable() {
  cancelAnimationFrame(cableFrame);
  cableFrame = requestAnimationFrame(() => {
    cableContext.clearRect(0, 0, innerWidth, innerHeight);
    if (!selectedPlug || activeView !== "plugins") return;
    const plugVisual = $(".plug-visual", selectedPlug);
    const rect = plugVisual.getBoundingClientRect();
    const start = { x: rect.left + rect.width / 2, y: rect.bottom - 4 };
    const end = cableEnd || pointer;
    const bend = Math.max(45, Math.abs(end.y - start.y) * 0.35);
    cableContext.save();
    cableContext.lineCap = "round";
    cableContext.shadowColor = "rgba(105,230,255,.5)";
    cableContext.shadowBlur = 15;
    cableContext.strokeStyle = "rgba(105,230,255,.2)";
    cableContext.lineWidth = 8;
    cableContext.beginPath();
    cableContext.moveTo(start.x, start.y);
    cableContext.bezierCurveTo(start.x, start.y + bend, end.x, end.y - bend, end.x, end.y);
    cableContext.stroke();
    cableContext.shadowBlur = 4;
    cableContext.strokeStyle = "rgba(194,181,255,.92)";
    cableContext.lineWidth = 2;
    cableContext.stroke();
    cableContext.restore();
  });
}

window.addEventListener("resize", resizeCableCanvas, { passive: true });
window.addEventListener("pointermove", () => {
  if (selectedPlug && !cableEnd) drawCable();
}, { passive: true });
resizeCableCanvas();

function selectPlug(card) {
  plugSession += 1;
  window.clearTimeout(plugCleanupTimer);
  plugCleanupTimer = 0;
  $$(".socket-target").forEach((socket) => {
    socket.className = socket.className.replace(/ reaction-\w+/g, "");
    socket.classList.remove("is-powered");
  });
  $("#powerReadout").classList.remove("is-powered");
  $("#powerReadout span").textContent = "0% enchanted";
  $$(".plug-card").forEach((item) => item.classList.toggle("is-selected", item === card));
  selectedPlug = card;
  cableEnd = null;
  updatePlugArticle(card.dataset.plug);
  $("#plugInstruction").innerHTML = `<strong>${card.dataset.plug}</strong> selected. Now click an appliance with unreasonable confidence.`;
  $$(".socket-target").forEach((socket) => socket.classList.add("is-ready"));
  showToast(`${card.dataset.plug} selected.`, "A glowing cable has appeared. This seems responsible.", "ϟ", 2300);
  burstFrom(card, { count: 8, characters: ["ϟ", "·", "✦"], distance: 60 });
  drawCable();
}

$$(`.plug-card`).forEach((card) => card.addEventListener("click", () => selectPlug(card)));

$("#plugSearch").addEventListener("input", (event) => {
  const query = event.currentTarget.value.toLowerCase().trim();
  let selectedWasFiltered = false;
  $$(".plug-card").forEach((card) => {
    const filtered = Boolean(query && !card.dataset.search.includes(query));
    card.classList.toggle("is-filtered", filtered);
    if (card === selectedPlug && filtered) selectedWasFiltered = true;
  });
  if (selectedWasFiltered) {
    plugSession += 1;
    window.clearTimeout(plugCleanupTimer);
    plugCleanupTimer = 0;
    selectedPlug = null;
    cableEnd = null;
    $$(".plug-card").forEach((card) => card.classList.remove("is-selected"));
    $$(".socket-target").forEach((socket) => {
      socket.className = socket.className.replace(/ reaction-\w+/g, "");
      socket.classList.remove("is-powered", "is-ready");
    });
    $("#powerReadout").classList.remove("is-powered");
    $("#powerReadout span").textContent = "0% enchanted";
    $("#plugInstruction").textContent = "That plug wandered out of the search results. Select another specimen.";
    drawCable();
  }
});

const reactionDetails = {
  toast: ["Toast achieved escape velocity.", "▰", ["▰", "▫", "crumb"]],
  lamp: ["The lamp has remembered it is a star.", "☀", ["☀", "✦", "·"]],
  synth: ["A tasteful synth solo enters the chat.", "♫", ["♪", "♫", "♬"]],
  moon: ["The moon speed-ran an entire month.", "◐", ["◐", "◑", "◒", "◓"]],
  kettle: ["The kettle says your feelings are valid.", "♡", ["♡", "♨", "♥"]],
  internet: ["The internet is raining tiny opinions.", "@", ["@", "#", "?!"]],
};

function reactToSocket(socket) {
  if (!selectedPlug) {
    showToast("The socket awaits a plug.", "Select one from the encyclopedia first.", "••");
    socket.animate?.([{ transform: "translateX(0)" }, { transform: "translateX(-4px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }], { duration: 270 });
    return;
  }

  const plugName = selectedPlug.dataset.plug;
  const reactionSession = ++plugSession;
  window.clearTimeout(plugCleanupTimer);
  $$(".socket-target").forEach((item) => {
    item.className = item.className.replace(/ reaction-\w+/g, "");
    item.classList.remove("is-powered");
  });
  const socketName = socket.dataset.socket;
  const reaction = socket.dataset.reaction;
  const [message, icon, characters] = reactionDetails[reaction];
  const rect = socket.getBoundingClientRect();
  cableEnd = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  drawCable();

  socket.className = socket.className.replace(/ reaction-\w+/g, "");
  socket.classList.add("is-powered", `reaction-${reaction}`);
  const amount = Math.round(random(74, plugName === "Cosmic adapter" ? 187 : 132));
  $("#powerReadout").classList.add("is-powered");
  $("#powerReadout span").textContent = `${amount}% enchanted`;
  $("#labMessage").textContent = `${plugName} → ${socketName}: ${message} ${plugName === "Cosmic adapter" ? "Local spacetime has been notified." : "The confidence was excellent."}`;
  $("#plugArticleStatus").textContent = `recently met ${socketName.toLowerCase()}`;
  burst(rect.left + rect.width / 2, rect.top + rect.height / 2, { count: 20, characters, distance: reaction === "internet" ? 150 : 105 });
  showToast(message, `${plugName} and ${socketName} are now professionally acquainted.`, icon);

  plugCleanupTimer = window.setTimeout(() => {
    if (reactionSession !== plugSession) return;
    socket.classList.remove("is-powered", `reaction-${reaction}`);
    $$(".socket-target").forEach((item) => item.classList.remove("is-ready"));
    $$(".plug-card").forEach((item) => item.classList.remove("is-selected"));
    selectedPlug = null;
    cableEnd = null;
    plugCleanupTimer = 0;
    drawCable();
    $("#powerReadout").classList.remove("is-powered");
    $("#powerReadout span").textContent = "0% enchanted";
    $("#plugInstruction").textContent = "Select another plug. The lab has learned nothing.";
  }, 1750);
}

$$(`.socket-target`).forEach((socket) => socket.addEventListener("click", () => reactToSocket(socket)));

// Profile familiar and character sheet
const familiar = $("#familiar");
const hats = ["✦", "♛", "☂", "⌘", "◐", "⚗"];
let hatIndex = 0;

familiar.addEventListener("pointermove", (event) => {
  const rect = familiar.getBoundingClientRect();
  const x = clamp((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2), -1, 1) * 3.5;
  const y = clamp((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2), -1, 1) * 3;
  $$(".familiar-eye b", familiar).forEach((eye) => { eye.style.transform = `translate(${x}px, ${y}px)`; });
});

familiar.addEventListener("pointerleave", () => {
  $$(".familiar-eye b", familiar).forEach((eye) => { eye.style.transform = "translate(0,0)"; });
});

function changeHat() {
  hatIndex = (hatIndex + 1) % hats.length;
  $("#familiarHat").textContent = hats[hatIndex];
  burstFrom($("#familiarHat"), { count: 12, characters: [hats[hatIndex], "✦", "·"], distance: 80 });
  showToast("Familiar hat updated.", "Its résumé has already been amended.", hats[hatIndex]);
}

familiar.addEventListener("click", changeHat);
familiar.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    changeHat();
  }
});

// This is deliberately theatrical: no password, account, inbox, or message is real.
const parodyProfiles = [
  {
    id: "andrew",
    firstName: "Andrew",
    avatar: "A",
    hat: "♠",
    password: "NowYouSeeIt_NowYouDont!42",
    name: "Andrew · Prompt Magician",
    status: "Making the password disappear",
    bio: "The password vanished before it could be saved. This is either excellent security or close-up prompt magic.",
    bios: [
      "Original prompt-wizard mode: one instruction entered the hat and three demos came out.",
      "The shark-proof prompt suit is ready. The sharks remain professionally skeptical.",
      "A science communicator, a magician, and a semicolon walk into a context window.",
    ],
    stats: [
      ["Prompt altitude", "↑ 12,480%"],
      ["Demo wonder", "↑ 9,001%"],
      ["Rabbits in cache", "↑ 42 / hat"],
      ["Coin relocation", "↑ 777 / ear"],
      ["Audience eyebrows", "↑ maximum"],
    ],
    events: [
      ["♠", "Every stat is soaring", "Two metrics have left the atmosphere.", "MAGIC"],
      ["◉", "Prompt placed inside hat", "Three surprisingly good demos emerged.", "LOCAL"],
      ["◈", "Shark mode standing by", "No sharks, prompts, or passwords were contacted.", "PARODY"],
    ],
  },
  {
    id: "jason",
    firstName: "Jason",
    avatar: "J",
    hat: "✉",
    password: "ReReRe_Final_v19!",
    name: "Jason · Strategy Inbox",
    status: "Overseeing several thousand tabs",
    bio: "The strategy is clear: survive the imaginary inbox long enough to discover who scheduled the imaginary inbox.",
    bios: [
      "Strategy, policy, and one tiny question with a thirty-eight-page attachment.",
      "Inbox zero remains a long-term strategic objective with cross-functional dependencies.",
      "Every email was marked urgent by a different timeline.",
    ],
    stats: [
      ["Unread email", "9,999+"],
      ["Threads marked ‘quick’", "2,048"],
      ["Attachments named FINAL", "814"],
      ["Strategic horizons", "7"],
      ["Inbox morale", "brave"],
    ],
    events: [
      ["✉", "Inbox warming up", "Imaginary correspondence approaching rapidly.", "0 MAIL"],
    ],
  },
  {
    id: "tibo",
    firstName: "Tibo",
    avatar: "T",
    hat: "↻",
    password: "ResetBank_99PercentRemaining!",
    name: "Tibo · Reset Keeper",
    status: "Finger hovering over RESET",
    bio: "Codex-lead parody mode. The public reset bank is full, the button is enormous, and restraint is compiling.",
    bios: [
      "One banked reset available. One giant button visibly struggling with this information.",
      "Helping everyone do work on a computer, then resetting the computer-shaped joke.",
      "The button says it is a capacity-planning instrument. Nobody believes it.",
    ],
    stats: [
      ["Reset bank remaining", "100%"],
      ["Resets performed", "0"],
      ["Codexes mildly alarmed", "0"],
      ["CEO simulator", "watching"],
      ["Button diameter", "enormous"],
    ],
    events: [
      ["↻", "Reset bank located", "It was hiding beneath the enormous button.", "PUBLIC MEME"],
      ["!", "Usage detected", "The community has bravely used almost 1%.", "PARODY"],
    ],
  },
  {
    id: "sam",
    firstName: "Sam",
    avatar: "S",
    hat: "☄",
    password: "LaunchButton_PleaseAskFirst!",
    name: "Sam · Probability Department",
    status: "Very excited about the fictional future",
    bio: "CEO parody mode. Every probability gauge is optimistic and someone has hidden Tibo’s reset-button manual.",
    bios: [
      "The probability of success is so, so good. The probability of finding the calendar is lower.",
      "One more tiny launch has requested permission to enter low browser orbit.",
      "Chief Enthusiasm Operator for this entirely fictional control panel.",
    ],
    stats: [
      ["Probability of success", "so, so good"],
      ["Future tabs", "2,049"],
      ["Tiny launches today", "one more"],
      ["Tibo supervision", "attempted"],
      ["Reset requests", "please stop"],
    ],
    events: [
      ["☄", "One more thing entered orbit", "It is cardboard and fits inside this browser.", "FICTION"],
      ["↻", "Reset-button memo drafted", "Subject: perhaps let them reach 2% first.", "PARODY"],
      ["∞", "Optimism reserve checked", "The gauge has no right-hand edge.", "LOCAL"],
    ],
  },
];

const emailSubjects = [
  "Quick strategic thought (1 of 47)",
  "RE: RE: RE: the future",
  "Could you review this before yesterday?",
  "Policy attachment FINAL_v19_really_final.pdf",
  "One tiny question [38 pages]",
  "Following up on my previous following-up",
];

const fictionalSamMessages = [
  "Stop.",
  "What are you doing?",
  "It’s been five minutes.",
  "They’ve barely used 1%.",
  "Can I do the next one?",
  "I made a slide deck called ‘Why I Should Click It.’",
  "Tibo. The button is learning your schedule.",
];

let currentParodyProfile = null;
let previousProfileIndex = -1;
let profileTimers = [];
let resetClicks = 0;

function clearProfileTimers() {
  profileTimers.forEach((timer) => {
    window.clearTimeout(timer);
    window.clearInterval(timer);
  });
  profileTimers = [];
}

function makeAccountEvent([icon, title, detail, tag], variant = "") {
  const event = document.createElement("article");
  event.className = `account-event-line ${variant}`.trim();
  const glyph = document.createElement("span");
  glyph.setAttribute("aria-hidden", "true");
  glyph.textContent = icon;
  const copy = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = title;
  const small = document.createElement("small");
  small.textContent = detail;
  copy.append(strong, small);
  const label = document.createElement("em");
  label.textContent = tag;
  event.append(glyph, copy, label);
  return event;
}

function setAccountEvents(events) {
  const stream = $("#accountEventStream");
  stream.replaceChildren(...events.map((event) => makeAccountEvent(event)));
}

function prependAccountEvent(event, variant = "") {
  const stream = $("#accountEventStream");
  stream.prepend(makeAccountEvent(event, variant));
  while (stream.children.length > 4) stream.lastElementChild?.remove();
}

function updateProfileStats(stats, soaring = false) {
  const list = $("#profileStats");
  const rows = $$("div", list);
  rows.forEach((row, index) => {
    const [label, value] = stats[index] || ["Unknown metric", "recalculating"];
    $("dt", row).textContent = label;
    $("dd", row).textContent = value;
  });
  list.classList.remove("is-rolling", "is-soaring");
  list.offsetWidth;
  list.classList.add(soaring ? "is-soaring" : "is-rolling");
}

function setTiboZoneVisible(visible) {
  $("#tiboResetZone").hidden = !visible;
  if (!visible) return;
  resetClicks = 0;
  $("#resetUsageLabel").textContent = "1%";
  $("#resetUsageFill").style.width = "1%";
  $("#samMessage small").textContent = "Please do not press the enormous button.";
}

function startAndrewStats() {
  showToast("Every stat is soaring.", "Two metrics have left the atmosphere. The rabbit remains local.", "♠");
  const stats = $("#profileStats").getBoundingClientRect();
  for (let index = 0; index < 4; index += 1) {
    const timer = window.setTimeout(() => burst(random(stats.left, stats.right), random(stats.top, stats.bottom), { count: 8, characters: ["↑", "✦", "%", "♠"], distance: 80 }), index * 140);
    profileTimers.push(timer);
  }
}

function startJasonInbox() {
  const stream = $("#accountEventStream");
  stream.replaceChildren();
  let count = 0;
  let arrivals = 0;
  $("#accountBadge").textContent = "0 imaginary emails";
  const timer = window.setInterval(() => {
    arrivals += 1;
    count = arrivals >= 24 ? 9999 : Math.min(9999, count + Math.round(random(190, 610)));
    $("#accountBadge").textContent = `${count.toLocaleString()} imaginary emails`;
    if (arrivals % 3 === 1) {
      prependAccountEvent(["✉", pick(emailSubjects), `${Math.max(1, arrivals * 17)} people marked this “quick.”`, "INVENTED"], "is-email");
      const rect = $("#accountEventPanel").getBoundingClientRect();
      burst(random(rect.left, rect.right), rect.top + 25, { count: 5, characters: ["✉", "@", "RE:"], colors: ["#69e6ff", "#c2b5ff"], distance: 70 });
    }
    if (arrivals === 13) prependAccountEvent(["T", "Tibo · fictional parody", "Can you read all 4,812? Codex says it can help.", "NOT REAL"], "is-message");
    if (arrivals >= 24) {
      window.clearInterval(timer);
      $("#accountBadge").textContent = "9,999+ imaginary emails";
      showToast("The imaginary inbox achieved weather.", "None came from, or were sent to, anywhere.", "✉");
    }
  }, reducedMotion.matches ? 20 : 85);
  profileTimers.push(timer);
}

function applyParodyProfile(profile) {
  currentParodyProfile = profile;
  const card = $("#accountPrankCard");
  card.classList.remove("account-andrew", "account-jason", "account-tibo", "account-sam");
  card.classList.add(`account-${profile.id}`);
  $("#profileName").textContent = profile.name;
  $("#profileStatus").textContent = profile.status;
  $("#profileBio").textContent = profile.bio;
  $("#familiarHat").textContent = profile.hat;
  $("#accountAvatar").textContent = profile.avatar;
  $("#accountGreeting").textContent = `Thank you for logging in, ${profile.firstName}.`;
  $("#accountBadge").textContent = "fiction only";
  $("#fakePassword").textContent = profile.password;
  setAccountEvents(profile.events);
  setTiboZoneVisible(profile.id === "tibo");
  updateProfileStats(profile.stats, profile.id === "andrew");

  burstFrom($("#accountAvatar"), { count: 16, characters: [profile.avatar, "✦", "?", "↻"], distance: 95 });
  showToast(`Thank you for logging in, ${profile.firstName}.`, "Account mismatch detected. This remains a local fictional parody.", profile.avatar);

  if (profile.id === "andrew") startAndrewStats();
  if (profile.id === "jason") startJasonInbox();
  if (profile.id === "tibo") $("#tiboResetButton").focus({ preventScroll: true });
}

function passwordScramble() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!?#@";
  return Array.from({ length: 22 }, (_, index) => index === 7 || index === 14 ? "-" : alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
}

$("#generatePassword").addEventListener("click", (event) => {
  clearProfileTimers();
  const button = event.currentTarget;
  const card = $("#accountPrankCard");
  let nextIndex = Math.floor(Math.random() * parodyProfiles.length);
  if (parodyProfiles.length > 1) while (nextIndex === previousProfileIndex) nextIndex = Math.floor(Math.random() * parodyProfiles.length);
  previousProfileIndex = nextIndex;
  const profile = parodyProfiles[nextIndex];
  button.disabled = true;
  $("strong", button).textContent = "Consulting entropy…";
  card.classList.add("is-generating");
  $("#accountGreeting").textContent = "Account mismatch detected…";
  setTiboZoneVisible(false);

  let scrambles = 0;
  const scrambleTimer = window.setInterval(() => {
    $("#fakePassword").textContent = passwordScramble();
    scrambles += 1;
    if (scrambles >= (reducedMotion.matches ? 2 : 8)) {
      window.clearInterval(scrambleTimer);
      applyParodyProfile(profile);
      card.classList.remove("is-generating");
      button.disabled = false;
      $("strong", button).textContent = "Generate random password";
    }
  }, reducedMotion.matches ? 35 : 58);
  profileTimers.push(scrambleTimer);
});

$("#tiboResetButton").addEventListener("click", (event) => {
  if (currentParodyProfile?.id !== "tibo") return;
  resetClicks += 1;
  const message = resetClicks <= fictionalSamMessages.length
    ? fictionalSamMessages[resetClicks - 1]
    : `Fictional Sam is typing${".".repeat(Math.min(8, resetClicks - fictionalSamMessages.length + 2))}`;
  const usageFill = $("#resetUsageFill");
  const samMessage = $("#samMessage");
  $("#resetUsageLabel").textContent = "0% → 1%";
  usageFill.style.width = "0%";
  window.setTimeout(() => {
    usageFill.style.width = "1%";
    $("#resetUsageLabel").textContent = "1%";
  }, 320);
  $("small", samMessage).textContent = message;
  samMessage.classList.remove("is-speaking");
  samMessage.offsetWidth;
  samMessage.classList.add("is-speaking");
  prependAccountEvent(["S", "Sam · imaginary message", message, "NOT A REAL QUOTE"], "is-message");

  const rows = $$("#profileStats div");
  $("dd", rows[1]).textContent = String(resetClicks);
  $("dd", rows[2]).textContent = String(resetClicks * 137);
  $("dd", rows[3]).textContent = resetClicks < 3 ? "watching" : resetClicks < 6 ? "concerned" : "hiding button";
  appShell.animate?.([
    { transform: "translate(0,0)" },
    { transform: "translate(-3px,2px)" },
    { transform: "translate(3px,-2px)" },
    { transform: "translate(0,0)" },
  ], { duration: reducedMotion.matches ? 1 : 270 });
  burstFrom(event.currentTarget, { count: 18, characters: ["↻", "1%", "!", "✦"], colors: ["#ff7cba", "#ffd76f", "#69e6ff"], distance: 125 });
  showToast(`Fictional reset ${resetClicks} complete.`, message, "↻", 2300);
});

const statOptions = {
  undo: ["7", "42", "99", "∞-1", "plenty"],
  courage: ["4", "11", "seasonal", "pending", "heroic-ish"],
  tabs: ["unknowable", "37", "a murmuration", "yes", "one too many"],
  bugs: ["0*", "12", "house-trained", "a small colony", "mutual"],
  moon: ["excellent", "sideways", "waxing poetic", "peer reviewed", "gluten-free"],
};

$("#rerollStats").addEventListener("click", (event) => {
  const list = $("#profileStats");
  list.classList.remove("is-rolling");
  list.offsetWidth;
  list.classList.add("is-rolling");
  if (currentParodyProfile) {
    updateProfileStats(currentParodyProfile.stats.map(([label, value]) => [label, pick([value, `${value} ↑`, "recalculating…"])]), currentParodyProfile.id === "andrew");
  } else {
    $$(`[data-stat]`, list).forEach((value) => { value.textContent = pick(statOptions[value.dataset.stat]); });
  }
  burstFrom(event.currentTarget, { count: 13, characters: ["⚀", "⚄", "✦"], distance: 90 });
  showToast("Destiny re-rolled.", "The dice deny any conflict of interest.", "⚄");
});

const bios = [
  "Collector of tabs, untangler of divs, sworn friend to every loading spinner.",
  "Part-time oracle, full-time keeper of the Very Important Button.",
  "Raised by documentation. Currently teaching a sidebar to trust again.",
  "Can center a div, but only under a full moon and with written permission.",
  "Ambassador to the semicolon kingdom. Frequently mistaken for a production build.",
];

$("#bioButton").addEventListener("click", (event) => {
  $("#profileBio").textContent = currentParodyProfile ? pick(currentParodyProfile.bios) : pick(bios);
  burstFrom(event.currentTarget, { count: 8, characters: ["¶", "✦", "~"], distance: 70 });
});

$("#dramaticEntrance").addEventListener("click", (event) => {
  for (let index = 0; index < 4; index += 1) {
    window.setTimeout(() => burst(random(innerWidth * .15, innerWidth * .85), random(innerHeight * .1, innerHeight * .7), { count: 18, characters: ["✦", "★", "☄", "♡"], distance: 150 }), index * 170);
  }
  familiar.animate?.([{ transform: "translateY(30px) scale(.7)", opacity: .2 }, { transform: "translateY(-12px) scale(1.08)", opacity: 1 }, { transform: "translateY(0) scale(1)" }], { duration: 880, easing: "cubic-bezier(.16,1,.3,1)" });
  showToast("Dramatic entrance complete.", "A distant balcony applauds. No balcony was installed.", "★");
  burstFrom(event.currentTarget, { count: 12 });
});

const moodCopy = {
  cozy: "Cozy: every error message arrives with tea and a small blanket.",
  cosmic: "Cosmic: every border has seen the beginning of time.",
  feral: "Feral: gradients have escaped containment and learned percussion.",
};

$$(`.mood-options button`).forEach((button) => {
  button.addEventListener("click", () => {
    $$(`.mood-options button`).forEach((item) => item.classList.toggle("is-selected", item === button));
    document.body.classList.remove("mood-cozy", "mood-feral");
    if (button.dataset.mood !== "cosmic") document.body.classList.add(`mood-${button.dataset.mood}`);
    $("#moodDescription").textContent = moodCopy[button.dataset.mood];
    burstFrom(button, { count: 10 });
  });
});

// Sidebar utilities and calibrations
let archiveGhosted = false;
$("#archiveButton").addEventListener("click", (event) => {
  archiveGhosted = !archiveGhosted;
  $$(".thread-slot").forEach((slot, index) => {
    slot.animate?.([
      { opacity: getComputedStyle(slot).opacity, transform: "translateX(0)" },
      { opacity: archiveGhosted ? .42 : 1, transform: `translateX(${archiveGhosted ? index % 2 ? 4 : -4 : 0}px)` },
    ], { duration: 480, fill: "forwards", easing: "cubic-bezier(.16,1,.3,1)" });
    $(".thread-glyph", slot).textContent = archiveGhosted ? "♧" : slot.dataset.originalGlyph || "✦";
  });
  burstFrom(event.currentTarget, { count: 14, characters: ["♧", "~", "·"], colors: ["#c2b5ff", "#a5a5bd"] });
  showToast(archiveGhosted ? "Ghost archive opened." : "Ghost archive tucked away.", archiveGhosted ? "The threads are translucent but in excellent spirits." : "Every apparition signed out properly.", "♧");
});

const settingsDialog = $("#settingsDialog");
$("#settingsButton").addEventListener("click", () => settingsDialog.showModal());
$("#helpButton").addEventListener("click", () => $("#helpDialog").showModal());
$("#legalButton").addEventListener("click", () => $("#legalDialog").showModal());

$("#moonlightToggle").addEventListener("change", (event) => {
  document.body.classList.toggle("moonlight-off", !event.currentTarget.checked);
  showToast(event.currentTarget.checked ? "Moonlight restored." : "Moonlight set to sensible.", "The corners have adjusted their expectations.", "◐");
});

$("#gravityToggle").addEventListener("change", (event) => {
  document.body.classList.toggle("gravity-free", !event.currentTarget.checked);
  showToast(event.currentTarget.checked ? "Stable-ish gravity restored." : "Gravity is taking a personal day.", "Secure all loose project cards.", "↟");
});

$("#reverenceToggle").addEventListener("change", (event) => {
  document.body.classList.toggle("reverent", event.currentTarget.checked);
  showToast(event.currentTarget.checked ? "Excessive reverence enabled." : "Ordinary clicking restored.", event.currentTarget.checked ? "Every button press is now historically significant." : "Buttons may return to casual attire.", "✦");
});

$("#footerStatus").addEventListener("click", (event) => {
  const phrases = ["Everything is almost fine", "Reality nominal-ish", "No dragons in viewport", "Gravity under observation", "Buttons accounted for: most"];
  event.currentTarget.textContent = pick(phrases);
  showToast("Status recalculated.", "The confidence interval is wearing a cape.", "i");
});

// Session-only Chaos Passport. The badges deliberately disappear with the tab.
const earnedChaosBadges = new Map();
function awardBadge(id, title, detail, icon = "✦") {
  if (!id || earnedChaosBadges.has(id)) return false;
  earnedChaosBadges.set(id, { title, detail, icon });
  const shelf = $("#chaosBadges");
  $(".empty-chaos-badge", shelf)?.remove();
  const badge = document.createElement("article");
  badge.className = "chaos-badge";
  const sigil = document.createElement("span");
  sigil.setAttribute("aria-hidden", "true");
  sigil.textContent = icon;
  const copy = document.createElement("span");
  const strong = document.createElement("strong");
  strong.textContent = title;
  const small = document.createElement("small");
  small.textContent = detail;
  copy.append(strong, small);
  badge.append(sigil, copy);
  shelf.append(badge);
  const passportButton = $("#chaosPassportButton");
  $("#chaosCount").textContent = String(earnedChaosBadges.size);
  passportButton.setAttribute("aria-label", `Open Chaos Passport, ${earnedChaosBadges.size} oddities earned`);
  passportButton.classList.remove("is-stamped");
  passportButton.offsetWidth;
  passportButton.classList.add("is-stamped");
  showToast(`Oddity certified: ${title}`, detail, icon, 3900);
  return true;
}

$("#chaosPassportButton").addEventListener("click", () => $("#chaosPassportDialog").showModal());

// Keyboard shortcut for hatching a thread.
window.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n") {
    event.preventDefault();
    $("#hatchThread").click();
  }
  if (event.key === "Escape" && fallingSky.classList.contains("is-visible")) cancelUpdate.click();
});

// Keep runaway dogs and cable endpoints safe after a resize.
window.addEventListener("resize", () => {
  $$(".runaway-dog.is-running").forEach((dog) => {
    dog.style.left = `${clamp(parseFloat(dog.style.left) || 20, 20, innerWidth - 110)}px`;
    dog.style.top = `${clamp(parseFloat(dog.style.top) || 80, 70, innerHeight - 70)}px`;
  });
}, { passive: true });

function settleRunawayDogs() {
  $$(".runaway-dog").forEach((dog) => {
    const state = dogStates.get(dog);
    if (state) resetDogImmediately(dog, state);
  });
}

// Local-only bridge for the deliberately isolated minigame scripts.
window.UnstableCore = Object.freeze({
  $,
  $$,
  clamp,
  random,
  pick,
  reducedMotion,
  finePointer,
  showToast,
  burst,
  burstFrom,
  setView,
  settleRunawayDogs,
  awardBadge,
  appShell,
});

// If the page stays calm, the goblins invite themselves in once after 3–10 seconds.
const GOBLIN_AUTO_START_MIN_MS = 3000;
const GOBLIN_AUTO_START_MAX_MS = 10000;
let goblinAutoStartTimer = 0;

function cancelGoblinAutoStart() {
  if (!goblinAutoStartTimer) return;
  window.clearTimeout(goblinAutoStartTimer);
  goblinAutoStartTimer = 0;
}

function canAutoStartGoblinSiege() {
  const focused = document.activeElement;
  const editing = focused?.matches?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])");
  return (
    typeof window.UnstableGoblin?.open === "function"
    && document.visibilityState === "visible"
    && !editing
    && !document.querySelector("dialog[open]")
    && fallingSky.hidden
    && !appShell.inert
    && appShell.getAttribute("aria-hidden") !== "true"
    && !appShell.matches(".is-falling, .is-minimized")
    && !document.body.classList.contains("goblin-siege-active")
  );
}

function armGoblinAutoStart() {
  const delay = Math.floor(random(GOBLIN_AUTO_START_MIN_MS, GOBLIN_AUTO_START_MAX_MS + 1));
  goblinAutoStartTimer = window.setTimeout(() => {
    goblinAutoStartTimer = 0;
    if (canAutoStartGoblinSiege()) window.UnstableGoblin.open();
  }, delay);
}

window.addEventListener("unstable:goblin-open", cancelGoblinAutoStart, { once: true });
window.addEventListener("pagehide", cancelGoblinAutoStart, { once: true });
armGoblinAutoStart();

showToast("UnstableAI is awake.", "All buttons have been counted. One immediately ran away.", "✦", 4200);
