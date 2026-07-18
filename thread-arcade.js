(function () {
  "use strict";

  const core = window.UnstableCore || {};
  const $ = core.$ || ((selector, root = document) => root.querySelector(selector));
  const $$ = core.$$ || ((selector, root = document) => [...root.querySelectorAll(selector)]);
  const clamp = core.clamp || ((value, min, max) => Math.max(min, Math.min(max, value)));
  const random = core.random || ((min, max) => Math.random() * (max - min) + min);
  const pick = core.pick || ((items) => items[Math.floor(Math.random() * items.length)]);
  const reducedMotion = core.reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = core.finePointer || window.matchMedia("(hover: hover) and (pointer: fine)");
  const showToast = core.showToast || (() => {});
  const burstFrom = core.burstFrom || (() => {});
  const awardBadge = core.awardBadge || (() => {});

  const requiredShellIds = [
    "threadArcadeDialog",
    "threadGameTitle",
    "threadGameKicker",
    "threadGameCopy",
    "threadGameHud",
    "threadGameArena",
    "threadGameStatus",
    "threadGameAssist",
    "threadGameRestart",
    "threadGameExit",
  ];

  const gameAliases = {
    brain: "brain",
    letters: "brain",
    "brain-scoop": "brain",
    "context-collapse": "brain",
    therapy: "therapy",
    button: "therapy",
    attachment: "therapy",
    css: "specificity",
    court: "specificity",
    specificity: "specificity",
    goblin: "goblin",
    siege: "goblin",
    "goblin-siege": "goblin",
  };

  const titleRoutes = new Map([
    ["teach a cloud to file taxes", "brain"],
    ["make this button emotionally available", "therapy"],
    ["summon a production build", "goblin"],
    ["ask css where it was last night", "specificity"],
    ["convince a semicolon to commit", "specificity"],
    ["refactor the northern lights", "brain"],
    ["give the database a little hat", "therapy"],
    ["explain recursion to a mirror", "brain"],
    ["ask the moon for a pull request", "goblin"],
  ]);

  const gameOrder = ["brain", "therapy", "specificity", "goblin"];
  let shell = null;
  let shellBound = false;
  let active = null;
  let returnFocus = null;
  let appWasInert = false;
  let pendingAfterClose = null;

  function motionReduced() {
    return Boolean(reducedMotion.matches);
  }

  function resolveShell() {
    const nodes = Object.fromEntries(requiredShellIds.map((id) => [id, document.getElementById(id)]));
    if (requiredShellIds.some((id) => !nodes[id])) return null;
    return nodes;
  }

  function bindShell() {
    shell = resolveShell();
    if (!shell || shellBound) return shell;
    shellBound = true;

    shell.threadGameExit.addEventListener("click", closeArcade);
    shell.threadGameRestart.addEventListener("click", restartActiveGame);
    shell.threadGameAssist.addEventListener("click", () => active?.assist?.());
    shell.threadArcadeDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeArcade();
    });
    shell.threadArcadeDialog.addEventListener("close", finishClosing);
    return shell;
  }

  function threadTitle(slot) {
    return (
      $(".thread-main", slot)?.dataset.thread ||
      $(".thread-copy strong", slot)?.textContent ||
      slot?.dataset.thread ||
      "A thread with no forwarding address"
    ).trim();
  }

  function hashTitle(title) {
    let hash = 0;
    for (const character of title) hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
    return Math.abs(hash);
  }

  function resolveGame(slot) {
    const explicit = String(slot?.dataset.game || "").trim().toLowerCase();
    if (gameAliases[explicit]) return gameAliases[explicit];
    const title = threadTitle(slot).toLowerCase();
    if (titleRoutes.has(title)) return titleRoutes.get(title);
    return gameOrder[hashTitle(title) % gameOrder.length];
  }

  function createSession(id, slot, origin) {
    const session = {
      id,
      slot,
      title: threadTitle(slot),
      origin,
      destroyed: false,
      timers: new Set(),
      intervals: new Set(),
      frames: new Set(),
      abort: new AbortController(),
      assist: null,
      cleanup: null,
      state: {},
    };

    session.on = (target, type, listener, options = {}) => {
      target?.addEventListener(type, listener, { ...options, signal: session.abort.signal });
    };
    session.later = (callback, delay) => {
      const timer = window.setTimeout(() => {
        session.timers.delete(timer);
        if (!session.destroyed) callback();
      }, delay);
      session.timers.add(timer);
      return timer;
    };
    session.repeat = (callback, delay) => {
      const timer = window.setInterval(() => {
        if (!session.destroyed) callback();
      }, delay);
      session.intervals.add(timer);
      return timer;
    };
    session.requestFrame = (callback) => {
      const frame = requestAnimationFrame((time) => {
        session.frames.delete(frame);
        if (!session.destroyed) callback(time);
      });
      session.frames.add(frame);
      return frame;
    };
    return session;
  }

  function destroySession() {
    if (!active) return;
    const session = active;
    active = null;
    session.destroyed = true;
    session.abort.abort();
    session.timers.forEach((timer) => clearTimeout(timer));
    session.intervals.forEach((timer) => clearInterval(timer));
    session.frames.forEach((frame) => cancelAnimationFrame(frame));
    session.timers.clear();
    session.intervals.clear();
    session.frames.clear();
    session.cleanup?.();
    if (shell) {
      shell.threadGameArena.replaceChildren();
      shell.threadGameHud.replaceChildren();
      shell.threadGameAssist.hidden = true;
      shell.threadGameAssist.disabled = false;
      shell.threadGameRestart.disabled = false;
    }
  }

  function finishClosing() {
    destroySession();
    document.body.classList.remove("thread-arcade-open");
    const appShell = document.getElementById("appShell");
    if (appShell) appShell.inert = appWasInert;
    const focusTarget = returnFocus;
    returnFocus = null;
    const continuation = pendingAfterClose;
    pendingAfterClose = null;
    if (continuation) {
      window.setTimeout(continuation, 0);
      return;
    }
    window.setTimeout(() => {
      if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true });
    }, 0);
  }

  function closeArcade() {
    if (!bindShell()) return;
    if (shell.threadArcadeDialog.open && typeof shell.threadArcadeDialog.close === "function") {
      shell.threadArcadeDialog.close();
    } else {
      shell.threadArcadeDialog.removeAttribute("open");
      shell.threadArcadeDialog.hidden = true;
      finishClosing();
    }
  }

  function restartActiveGame() {
    if (!active) return;
    const slot = active.slot;
    const origin = active.origin;
    const id = active.id;
    destroySession();
    mountGame(id, slot, origin);
  }

  function setChrome({ kicker, title, copy, hud = "" }) {
    shell.threadGameKicker.textContent = kicker;
    shell.threadGameTitle.textContent = title;
    shell.threadGameCopy.textContent = copy;
    shell.threadGameHud.textContent = hud;
    shell.threadGameStatus.textContent = "";
    shell.threadGameAssist.hidden = true;
    shell.threadGameAssist.disabled = false;
    shell.threadGameRestart.disabled = false;
  }

  function setStatus(message) {
    if (shell) shell.threadGameStatus.textContent = message;
  }

  function setAssist(label, handler, hidden = false) {
    shell.threadGameAssist.textContent = label;
    shell.threadGameAssist.hidden = hidden;
    active.assist = handler;
  }

  function celebrate(element, title, detail, icon) {
    element?.classList.add("is-complete");
    burstFrom(element || shell.threadGameArena, {
      count: 20,
      characters: ["✦", "★", "·", icon],
      distance: 130,
    });
    showToast(title, detail, icon, 4200);
  }

  function openDialog() {
    const dialog = shell.threadArcadeDialog;
    dialog.hidden = false;
    const wasOpen = dialog.open;
    if (!dialog.open && typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    document.body.classList.add("thread-arcade-open");
    const appShell = document.getElementById("appShell");
    if (!wasOpen) appWasInert = Boolean(appShell?.inert);
    if (appShell) appShell.inert = true;
  }

  function mountGame(id, slot, origin) {
    const game = games[id] || games.brain;
    active = createSession(id, slot, origin);
    game(active);
    active.requestFrame(() => shell.threadGameArena.focus({ preventScroll: true }));
  }

  function openThreadGame(slot, origin) {
    if (!(slot instanceof Element)) return;
    if (!bindShell()) {
      showToast("The arcade misplaced its doorway.", "The thread is safe; the minigame shell is still compiling.", "◇");
      return;
    }

    const id = resolveGame(slot);
    if (id === "goblin") {
      const source = origin instanceof HTMLElement
        ? origin
        : $(".runaway-dog, .thread-main", slot) || (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      const launchGoblinSiege = () => window.UnstableGoblin?.open?.(source);
      if (active || shell.threadArcadeDialog.open) {
        pendingAfterClose = launchGoblinSiege;
        closeArcade();
        return;
      }
      if (window.UnstableGoblin?.open) launchGoblinSiege();
      else showToast("The goblins are stuck in traffic.", "Their tiny siege permits are still pending.", "♟");
      return;
    }

    if (active) destroySession();
    returnFocus = origin instanceof HTMLElement
      ? origin
      : (document.activeElement instanceof HTMLElement ? document.activeElement : $(".runaway-dog", slot));
    openDialog();
    mountGame(id, slot, returnFocus);
  }

  const brainPhrases = [
    "Please deduct one cloud and three silver linings.",
    "The thread says context is mostly vowels after midnight.",
    "Readable answers require one full scoop of alphabet.",
    "This sentence fell down before it could become actionable.",
  ];

  function mountBrainScoop(session) {
    const phrase = session.title.toLowerCase().includes("cloud") ? brainPhrases[0] : pick(brainPhrases);
    setChrome({
      kicker: "CONTEXT COLLAPSE · ALPHABET RECOVERY",
      title: "Context has experienced gravity.",
      copy: "Scoop the fallen letters into the AI brain before it starts answering entirely in vowels.",
      hud: "0 letters responsibly remembered",
    });
    setStatus("The alphabet is beginning an unscheduled descent.");
    shell.threadGameArena.className = "thread-game-arena brain-scoop-arena";
    shell.threadGameArena.setAttribute("aria-label", "Brain Scoop. Use Left and Right arrows to move the scoop, then Space to scoop nearby letters.");
    shell.threadGameArena.replaceChildren();

    const scene = document.createElement("div");
    scene.className = "brain-scoop-scene";
    const brain = document.createElement("button");
    brain.type = "button";
    brain.className = "brain-target";
    brain.setAttribute("aria-label", "AI brain awaiting letters");
    brain.innerHTML = '<span class="brain-sprite" aria-hidden="true"><i></i><i></i><i></i></span><strong>AI BRAIN</strong><small>hungry for context</small>';
    const field = document.createElement("div");
    field.className = "falling-letter-field";
    field.setAttribute("aria-hidden", "true");
    const scoop = document.createElement("button");
    scoop.type = "button";
    scoop.className = "letter-scoop";
    scoop.setAttribute("aria-label", "Alphabet scoop. Drag it, or use Left and Right arrows and Space.");
    scoop.innerHTML = '<span aria-hidden="true">⌣</span><strong>SCOOP</strong>';
    const transcript = document.createElement("output");
    transcript.className = "brain-transcript";
    transcript.setAttribute("aria-label", "Reconstructed thread text");
    scene.append(brain, field, scoop, transcript);
    shell.threadGameArena.append(scene);

    const revealed = Array.from(phrase, (character) => character === " " ? " " : "•");
    const letters = [];
    let captured = 0;
    let scoopX = 0;
    let dragging = false;
    let dragOffset = 0;
    let previousTime = 0;
    let startedAt = 0;
    let bounds = null;
    let completed = false;

    transcript.textContent = revealed.join("");

    Array.from(phrase).forEach((character, index) => {
      if (character === " ") return;
      const letter = document.createElement("span");
      letter.className = "falling-letter";
      letter.textContent = character;
      letter.dataset.index = String(index);
      if (!motionReduced()) letter.style.opacity = "0";
      field.append(letter);
      letters.push({
        element: letter,
        character,
        index,
        x: random(12, 88),
        y: motionReduced() ? random(68, 84) : random(-42, -4),
        vx: random(-0.018, 0.018),
        vy: random(0.01, 0.045),
        delay: random(0, 850),
        positioned: false,
        captured: false,
      });
    });

    function measure() {
      bounds = field.getBoundingClientRect();
      if (!scoopX) scoopX = Math.max(26, bounds.width / 2);
      scoopX = clamp(scoopX, 24, Math.max(24, bounds.width - 24));
      scoop.style.setProperty("--scoop-x", `${scoopX}px`);
    }

    function renderLetter(item) {
      item.element.style.left = `${item.x}px`;
      item.element.style.top = `${item.y}px`;
      item.element.style.setProperty("--letter-turn", `${(item.x + item.index * 17) % 42 - 21}deg`);
    }

    function finishBrain() {
      if (completed) return;
      completed = true;
      transcript.textContent = phrase;
      brain.classList.add("is-fed");
      brain.querySelector("small").textContent = "confidently misunderstanding";
      shell.threadGameHud.textContent = `${captured} letters · context technically restored`;
      setStatus(`Readable: ${phrase} The brain has confidently misunderstood it.`);
      setAssist("Scoop the sentence again", () => restartActiveGame());
      awardBadge("brain-scoop", "Context Restoration Specialist", "Recovered an entire sentence using one unlicensed alphabet scoop.", "🧠");
      celebrate(brain, "Readable-ish!", "The brain has confidently misunderstood the recovered sentence.", "🧠");
    }

    function captureLetter(item) {
      if (item.captured || completed) return;
      item.captured = true;
      captured += 1;
      revealed[item.index] = item.character;
      transcript.textContent = revealed.join("");
      item.element.classList.add("is-scooped");
      const brainRect = brain.getBoundingClientRect();
      const letterRect = item.element.getBoundingClientRect();
      if (!motionReduced() && item.element.animate) {
        item.element.animate([
          { transform: item.element.style.transform || "translate(0,0)" },
          { transform: `translate(${brainRect.left - letterRect.left}px, ${brainRect.top - letterRect.top}px) scale(.2) rotate(180deg)`, opacity: 0 },
        ], { duration: 520, easing: "cubic-bezier(.16,1,.3,1)", fill: "forwards" });
        session.later(() => item.element.remove(), 530);
      } else {
        item.element.remove();
      }
      shell.threadGameHud.textContent = `${captured} of ${letters.length} letters responsibly remembered`;
      if (captured % 5 === 0 && captured < letters.length) {
        setStatus(`Brain contains ${Math.round(captured / letters.length * 100)}% of the sentence. Consonant morale is improving.`);
      }
      if (captured === letters.length) finishBrain();
    }

    function scoopNearby() {
      if (!bounds || completed) return;
      const candidates = letters
        .filter((item) => !item.captured)
        .sort((a, b) => Math.abs(a.x - scoopX) - Math.abs(b.x - scoopX));
      const grounded = candidates.filter((item) => item.y > bounds.height - 105 && Math.abs(item.x - scoopX) < 72);
      const chosen = grounded.length ? grounded.slice(0, 4) : candidates.slice(0, 1);
      chosen.forEach(captureLetter);
      scoop.classList.remove("is-scooping");
      scoop.offsetWidth;
      scoop.classList.add("is-scooping");
      session.later(() => scoop.classList.remove("is-scooping"), 260);
    }

    function moveScoop(nextX) {
      if (!bounds) measure();
      scoopX = clamp(nextX, 24, Math.max(24, bounds.width - 24));
      scoop.style.setProperty("--scoop-x", `${scoopX}px`);
    }

    function tick(time) {
      if (completed) return;
      measure();
      const delta = clamp(previousTime ? time - previousTime : 16, 8, 34);
      previousTime = time;
      if (!startedAt) startedAt = time;
      const floor = Math.max(30, bounds.height - 62);
      letters.forEach((item) => {
        if (item.captured) return;
        if (!item.positioned) {
          item.x = item.x / 100 * bounds.width;
          if (motionReduced()) item.y = item.y / 100 * bounds.height;
          item.positioned = true;
        }
        if (motionReduced()) {
          item.x = clamp(item.x, 8, bounds.width - 24);
          item.y = clamp(item.y, bounds.height * .58, floor);
          renderLetter(item);
          return;
        }
        if (time - startedAt < item.delay) return;
        item.element.style.opacity = "";
        item.vy += 0.00024 * delta;
        item.x += item.vx * delta;
        item.y += item.vy * delta;
        if (item.x < 6 || item.x > bounds.width - 22) {
          item.x = clamp(item.x, 6, bounds.width - 22);
          item.vx *= -0.72;
        }
        if (item.y >= floor) {
          item.y = floor;
          item.vy = Math.abs(item.vy) > .08 ? item.vy * -.2 : 0;
          item.vx *= .96;
        }
        renderLetter(item);
      });
      if (!motionReduced()) session.requestFrame(tick);
    }

    letters.forEach((item) => session.on(item.element, "click", () => captureLetter(item)));
    session.on(scoop, "click", scoopNearby);
    session.on(brain, "click", () => {
      const next = letters.find((item) => !item.captured);
      if (next) {
        setStatus("The brain cannot fetch its own alphabet. Scoop something toward it first.");
        brain.classList.remove("is-waiting");
        brain.offsetWidth;
        brain.classList.add("is-waiting");
      }
    });
    session.on(scoop, "pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      dragging = true;
      const rect = scoop.getBoundingClientRect();
      dragOffset = event.clientX - rect.left - rect.width / 2;
      scoop.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    session.on(scoop, "pointermove", (event) => {
      if (!dragging || !bounds) return;
      moveScoop(event.clientX - bounds.left - dragOffset);
    });
    session.on(scoop, "pointerup", (event) => {
      if (!dragging) return;
      dragging = false;
      scoop.releasePointerCapture?.(event.pointerId);
      scoopNearby();
    });
    session.on(shell.threadGameArena, "keydown", (event) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        moveScoop(scoopX + (event.key === "ArrowLeft" ? -34 : 34));
      }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        scoopNearby();
      }
    });
    session.on(window, "resize", measure, { passive: true });
    setAssist("Auto-scoop (accessibility treaty)", () => {
      const remaining = letters.filter((item) => !item.captured);
      remaining.forEach((item, index) => session.later(() => captureLetter(item), index * (motionReduced() ? 10 : 38)));
    });
    session.requestFrame(tick);
  }

  const therapyRounds = [
    {
      prompt: "I just need 400px of space.",
      choices: ["I respect your padding.", "Have you tried display: block?", "We need to talk about production."],
      correct: 0,
      response: "The button reduced its personal margin to 320px.",
    },
    {
      prompt: "Can we circle back never?",
      choices: ["I'm adding this to the sprint.", "Take all the time your event loop needs.", "Fine, I'll click harder."],
      correct: 1,
      response: "The button has agreed to circle back eventually-ish.",
    },
    {
      prompt: "I'm not disabled. I'm preserving my energy.",
      choices: ["Your disabled state is valid.", "That's not semantic HTML.", "Have you considered a rebrand?"],
      correct: 0,
      response: "The button feels seen, but would prefer tasteful opacity.",
    },
  ];

  function mountButtonTherapy(session) {
    setChrome({
      kicker: "SECURE ATTACHMENT PROTOCOL · SESSION ONE",
      title: "The button is not ready to be perceived.",
      copy: "Offer three respectful affirmations. Chasing it physically will only validate its concerns.",
      hud: "Trust: 0 of 3 · red flags: tastefully concealed",
    });
    setStatus("The button has requested a safe container and approximately 400 pixels.");
    shell.threadGameArena.className = "thread-game-arena button-therapy-arena";
    shell.threadGameArena.setAttribute("aria-label", "Button Therapy. Choose an affirmation to build trust.");
    shell.threadGameArena.replaceChildren();

    const office = document.createElement("div");
    office.className = "therapy-office";
    const patient = document.createElement("button");
    patient.type = "button";
    patient.className = "therapy-patient";
    const patientLabel = document.createElement("strong");
    const patientNote = document.createElement("small");
    patientNote.textContent = "emotionally unavailable";
    patient.append(patientLabel, patientNote);
    const couch = document.createElement("div");
    couch.className = "therapy-couch";
    couch.setAttribute("aria-hidden", "true");
    const flags = document.createElement("div");
    flags.className = "therapy-red-flags";
    flags.setAttribute("aria-hidden", "true");
    const trust = document.createElement("div");
    trust.className = "therapy-trust";
    trust.setAttribute("role", "progressbar");
    trust.setAttribute("aria-label", "Button trust");
    trust.setAttribute("aria-valuemin", "0");
    trust.setAttribute("aria-valuemax", "3");
    trust.setAttribute("aria-valuenow", "0");
    trust.innerHTML = "<span></span><span></span><span></span>";
    const question = document.createElement("p");
    question.className = "therapy-question";
    const bank = document.createElement("div");
    bank.className = "affirmation-bank";
    office.append(couch, flags, patient, trust, question, bank);
    shell.threadGameArena.append(office);

    let round = 0;
    let trustLevel = 0;
    let redFlags = 0;
    let complete = false;
    let locked = false;

    function movePatient(forceCenter = false) {
      if (forceCenter || motionReduced()) {
        patient.style.setProperty("--patient-x", forceCenter ? "50%" : `${pick([28, 50, 72])}%`);
        patient.style.setProperty("--patient-y", forceCenter ? "38%" : "28%");
        return;
      }
      const escapeRange = Math.max(8, 32 - trustLevel * 7);
      patient.style.setProperty("--patient-x", `${50 + random(-escapeRange, escapeRange)}%`);
      patient.style.setProperty("--patient-y", `${random(16, 43)}%`);
    }

    function updateTrust() {
      trust.setAttribute("aria-valuenow", String(trustLevel));
      $$('span', trust).forEach((segment, index) => segment.classList.toggle("is-earned", index < trustLevel));
      shell.threadGameHud.textContent = `Trust: ${trustLevel} of 3 · red flags: ${redFlags || "tastefully concealed"}`;
    }

    function addRedFlag() {
      redFlags += 1;
      const flag = document.createElement("span");
      flag.textContent = "⚑";
      flag.style.setProperty("--flag-x", `${random(4, 92)}%`);
      flag.style.setProperty("--flag-y", `${random(12, 78)}%`);
      flags.append(flag);
      updateTrust();
      office.classList.remove("is-concerned");
      office.offsetWidth;
      office.classList.add("is-concerned");
      session.later(() => office.classList.remove("is-concerned"), 430);
    }

    function completeTherapy() {
      complete = true;
      bank.replaceChildren();
      question.textContent = "The button has consented to exactly one click. Please make it emotionally specific.";
      patientLabel.textContent = "Click (with consent)";
      patientNote.textContent = "boundary documented";
      patient.classList.add("is-secure");
      movePatient(true);
      patient.focus({ preventScroll: true });
      setStatus("Trust established. The button is centered, consenting, and cautiously optimistic.");
      setAssist("Review its boundaries", () => setStatus("Boundary one: one click. Boundary two: no surprise production deploys."));
    }

    function renderRound(focusChoice = false) {
      const data = therapyRounds[round];
      locked = false;
      patientLabel.textContent = `“${data.prompt}”`;
      question.textContent = "Choose the least alarming response:";
      bank.replaceChildren();
      data.choices.forEach((choice, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "affirmation-choice";
        button.textContent = choice;
        button.dataset.choice = String(index);
        session.on(button, "click", () => answer(index));
        bank.append(button);
      });
      movePatient();
      if (focusChoice) session.requestFrame(() => $("button", bank)?.focus({ preventScroll: true }));
    }

    function answer(index) {
      if (complete || locked) return;
      locked = true;
      const data = therapyRounds[round];
      $$('button', bank).forEach((button) => { button.disabled = true; });
      if (index === data.correct) {
        trustLevel += 1;
        updateTrust();
        setStatus(data.response);
        burstFrom(patient, { count: 10, characters: ["♡", "·", "✓"], distance: 70 });
        round += 1;
        if (round >= therapyRounds.length) {
          session.later(completeTherapy, motionReduced() ? 80 : 520);
        } else {
          session.later(() => renderRound(true), motionReduced() ? 80 : 620);
        }
      } else {
        addRedFlag();
        setStatus(pick([
          "The button added your response to a private list titled ‘Interesting.’",
          "Your story has too many event listeners. Try a gentler declaration.",
          "The button moved the goalposts and one tasteful end table.",
        ]));
        movePatient();
        session.later(() => renderRound(true), motionReduced() ? 80 : 650);
      }
    }

    session.on(patient, "pointerenter", () => {
      if (!complete && finePointer.matches && !motionReduced()) movePatient();
    });
    session.on(patient, "click", () => {
      if (!complete) {
        movePatient();
        setStatus("The button is not accepting direct feedback at this time.");
        return;
      }
      patient.disabled = true;
      patientLabel.textContent = "Maybe.";
      patientNote.textContent = "huge progress";
      question.textContent = "Secure attachment achieved. Please do not make it weird.";
      setStatus("Session complete. The button changed its label to ‘Maybe.’ Huge.");
      awardBadge("button-therapy", "Certified Button Listener", "Respected three boundaries and clicked only with documented consent.", "♡");
      celebrate(patient, "Secure attachment achieved.", "The button is emotionally available during limited office hours.", "♡");
    });
    session.on(shell.threadGameArena, "keydown", (event) => {
      if (!complete && ["1", "2", "3"].includes(event.key)) {
        event.preventDefault();
        answer(Number(event.key) - 1);
      }
    });
    setAssist("Ask the court-appointed therapist", () => {
      if (!complete) answer(therapyRounds[round].correct);
      else setStatus("The therapist recommends one respectful click and twelve seconds of decompression.");
    });
    updateTrust();
    renderRound();
  }

  const courtRounds = [
    {
      caseName: "Who made the update button pink?",
      property: "color",
      cards: [
        { id: "class", selector: ".button", value: "cyan", weight: 10, testimony: "I was home by 10px." },
        { id: "descendant", selector: "main .button", value: "gold", weight: 11, testimony: "I saw nothing cascade." },
        { id: "id", selector: "#updateButton", value: "rose", weight: 100, testimony: "I decline to be computed." },
      ],
    },
    {
      caseName: "Who rotated the project folder?",
      property: "transform",
      cards: [
        { id: "element", selector: "button", value: "none", weight: 1, testimony: "I am only an element." },
        { id: "compound", selector: "button.project-card", value: "rotate(1deg)", weight: 11, testimony: "The class invited me." },
        { id: "parent", selector: "#projectsView button", value: "rotate(4deg)", weight: 101, testimony: "Ask my parent selector." },
      ],
    },
    {
      caseName: "Who hid the production warning?",
      property: "display",
      cards: [
        { id: "important", selector: ".warning !important", value: "none", weight: 1010, testimony: "I brought my own tiny gavel." },
        { id: "specific", selector: "#mainStage .warning", value: "block", weight: 110, testimony: "My specificity is impeccable." },
        { id: "simple", selector: ".warning", value: "flex", weight: 10, testimony: "I merely warned everyone." },
      ],
    },
  ];

  function mountSpecificityCourt(session) {
    setChrome({
      kicker: "CASCADE DISTRICT COURT · ALL RISE 1PX",
      title: "Specificity Court is now in session.",
      copy: "Arrange each declaration from weakest to strongest. The guilty rule is the one still styling the evidence.",
      hud: "Case 1 of 3 · contempt citations: 0",
    });
    setStatus("Select a suspect, then place it into an evidence slot from weakest to strongest.");
    shell.threadGameArena.className = "thread-game-arena specificity-court-arena";
    shell.threadGameArena.setAttribute("aria-label", "Specificity Court. Select CSS cards and place them from weakest to strongest.");
    shell.threadGameArena.replaceChildren();

    const court = document.createElement("div");
    court.className = "specificity-court";
    const pigeon = document.createElement("div");
    pigeon.className = "detective-pigeon";
    pigeon.setAttribute("aria-hidden", "true");
    pigeon.innerHTML = "<i></i><i></i><strong>COO</strong>";
    const caseTitle = document.createElement("h3");
    caseTitle.className = "court-case-title";
    const deck = document.createElement("div");
    deck.className = "suspect-deck";
    deck.setAttribute("aria-label", "CSS suspects");
    const slots = document.createElement("div");
    slots.className = "evidence-slots";
    slots.setAttribute("aria-label", "Evidence order, weakest to strongest");
    const preview = document.createElement("div");
    preview.className = "verdict-preview";
    preview.innerHTML = '<span>LIVE EVIDENCE</span><span class="verdict-button" aria-hidden="true">A suspicious button</span><small>Winner pending</small>';
    const verdictButton = $(".verdict-button", preview);
    const verdictNote = $("small", preview);
    court.append(pigeon, caseTitle, deck, slots, preview);
    shell.threadGameArena.append(court);

    let round = 0;
    let selectedId = null;
    let selectedSlot = 0;
    let placements = [null, null, null];
    let mistakes = 0;
    let solved = false;
    let judging = false;

    function roundData() {
      return courtRounds[round];
    }

    function cardById(id) {
      return roundData().cards.find((card) => card.id === id);
    }

    function orderedIds() {
      return [...roundData().cards].sort((a, b) => a.weight - b.weight).map((card) => card.id);
    }

    function selectCard(id) {
      if (solved) return;
      selectedId = id;
      $$(".suspect-card", deck).forEach((button) => {
        const chosen = button.dataset.cardId === id;
        button.classList.toggle("is-selected", chosen);
        button.setAttribute("aria-pressed", String(chosen));
      });
      const card = cardById(id);
      setStatus(`${card.selector} selected. ${card.testimony} Choose an evidence slot.`);
    }

    function updatePreview() {
      const placedCards = placements.map((id) => id && cardById(id)).filter(Boolean);
      if (!placedCards.length) {
        verdictButton.removeAttribute("style");
        verdictNote.textContent = "Winner pending";
        return;
      }
      const strongest = [...placedCards].sort((a, b) => a.weight - b.weight).at(-1);
      verdictButton.removeAttribute("style");
      if (roundData().property === "color") verdictButton.style.color = strongest.value === "rose" ? "#ff7cba" : strongest.value === "gold" ? "#ffd76f" : "#69e6ff";
      if (roundData().property === "transform") verdictButton.style.transform = strongest.value;
      if (roundData().property === "display") verdictButton.style.opacity = strongest.value === "none" ? ".18" : "1";
      verdictNote.textContent = `Current winner: ${strongest.selector}`;
    }

    function renderPlacements() {
      $$(".evidence-slot", slots).forEach((slot, index) => {
        const card = placements[index] ? cardById(placements[index]) : null;
        slot.classList.toggle("is-filled", Boolean(card));
        slot.classList.toggle("is-keyboard-target", index === selectedSlot);
        slot.innerHTML = card
          ? `<small>${index + 1} · ${index === 0 ? "weakest" : index === 2 ? "strongest" : "middle"}</small><strong></strong><em></em>`
          : `<small>${index + 1} · ${index === 0 ? "weakest" : index === 2 ? "strongest" : "middle"}</small><strong>Place evidence</strong>`;
        if (card) {
          $("strong", slot).textContent = card.selector;
          $("em", slot).textContent = `${roundData().property}: ${card.value}`;
        }
        slot.setAttribute("aria-label", card ? `Slot ${index + 1}, ${card.selector}` : `Empty evidence slot ${index + 1}`);
      });
      $$(".suspect-card", deck).forEach((button) => {
        const isPlaced = placements.includes(button.dataset.cardId);
        button.classList.toggle("is-placed", isPlaced);
        button.disabled = isPlaced;
      });
      updatePreview();
    }

    function clearSlot(index) {
      if (!placements[index] || solved) return;
      placements[index] = null;
      selectedSlot = index;
      renderPlacements();
      setStatus("Evidence returned to the suspect deck under its own recognizance.");
    }

    function placeCard(id, index) {
      if (solved || !cardById(id)) return;
      const previousIndex = placements.indexOf(id);
      if (previousIndex >= 0) placements[previousIndex] = null;
      if (placements[index]) placements[index] = null;
      placements[index] = id;
      selectedId = null;
      selectedSlot = clamp(index + 1, 0, 2);
      renderPlacements();
      if (placements.every(Boolean)) judgeRound();
      else setStatus(`Evidence placed in slot ${index + 1}. ${3 - placements.filter(Boolean).length} suspect${placements.filter(Boolean).length === 2 ? "" : "s"} remain.`);
    }

    function judgeRound() {
      if (judging || solved) return;
      judging = true;
      solved = true;
      const correct = orderedIds();
      const isCorrect = placements.every((id, index) => id === correct[index]);
      if (!isCorrect) {
        mistakes += 1;
        shell.threadGameHud.textContent = `Case ${round + 1} of 3 · contempt citations: ${mistakes}`;
        court.classList.remove("is-wrong");
        court.offsetWidth;
        court.classList.add("is-wrong");
        setStatus(pick([
          "Objection. Your story has too many parents.",
          "The detective pigeon has found a hole in the cascade.",
          "Mistrial by !important. Reorder the evidence.",
        ]));
        if (mistakes >= 2) shell.threadGameAssist.hidden = false;
        session.later(() => {
          judging = false;
          solved = false;
          placements = [null, null, null];
          court.classList.remove("is-wrong");
          renderPlacements();
          $$(".suspect-card", deck)[0]?.focus({ preventScroll: true });
        }, motionReduced() ? 120 : 850);
        return;
      }

      court.classList.add("is-correct");
      const winner = cardById(correct[2]);
      setStatus(`Verdict: ${winner.selector} wins. ${winner.testimony}`);
      burstFrom(preview, { count: 14, characters: ["§", "✓", "·", "!"], distance: 90 });
      session.later(() => {
        round += 1;
        if (round >= courtRounds.length) {
          caseTitle.textContent = "CASE CLOSED";
          deck.replaceChildren();
          slots.replaceChildren();
          verdictNote.textContent = "CSS was last seen behind a parent selector.";
          setStatus("Case closed. CSS was last seen behind a parent selector carrying a tiny gavel.");
          shell.threadGameHud.textContent = `3 cases solved · ${mistakes} contempt citation${mistakes === 1 ? "" : "s"}`;
          setAssist("Reopen the investigation", () => restartActiveGame());
          awardBadge("specificity-court", "Licensed Cascade Detective", "Solved three style crimes without invoking a fourth !important.", "§");
          celebrate(preview, "Specificity restored.", "The cascade has agreed to remain within the viewport.", "§");
          return;
        }
        judging = false;
        solved = false;
        placements = [null, null, null];
        selectedId = null;
        selectedSlot = 0;
        court.classList.remove("is-correct");
        renderRound(true);
      }, motionReduced() ? 180 : 920);
    }

    function renderRound(focusSuspect = false) {
      const data = roundData();
      caseTitle.textContent = `Case ${round + 1}: ${data.caseName}`;
      deck.replaceChildren();
      slots.replaceChildren();
      [...data.cards].sort(() => Math.random() - .5).forEach((card) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "suspect-card";
        button.dataset.cardId = card.id;
        button.draggable = true;
        button.setAttribute("aria-pressed", "false");
        const selector = document.createElement("strong");
        selector.textContent = card.selector;
        const declaration = document.createElement("small");
        declaration.textContent = `${data.property}: ${card.value}`;
        const testimony = document.createElement("em");
        testimony.textContent = `“${card.testimony}”`;
        button.append(selector, declaration, testimony);
        session.on(button, "click", () => selectCard(card.id));
        session.on(button, "dragstart", (event) => {
          selectCard(card.id);
          event.dataTransfer?.setData("text/plain", card.id);
          if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
        });
        deck.append(button);
      });
      for (let index = 0; index < 3; index += 1) {
        const slot = document.createElement("button");
        slot.type = "button";
        slot.className = "evidence-slot";
        slot.dataset.slot = String(index);
        session.on(slot, "click", () => {
          if (selectedId) placeCard(selectedId, index);
          else clearSlot(index);
        });
        session.on(slot, "dragover", (event) => {
          event.preventDefault();
          if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        });
        session.on(slot, "drop", (event) => {
          event.preventDefault();
          const id = event.dataTransfer?.getData("text/plain") || selectedId;
          if (id) placeCard(id, index);
        });
        slots.append(slot);
      }
      shell.threadGameHud.textContent = `Case ${round + 1} of 3 · contempt citations: ${mistakes}`;
      setStatus("Select a suspect, then choose an evidence slot from weakest to strongest.");
      renderPlacements();
      if (focusSuspect) session.requestFrame(() => $(".suspect-card", deck)?.focus({ preventScroll: true }));
    }

    session.on(shell.threadGameArena, "keydown", (event) => {
      if (!selectedId || solved) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        selectedSlot = clamp(selectedSlot + (event.key === "ArrowLeft" ? -1 : 1), 0, 2);
        renderPlacements();
        setStatus(`Keyboard target: evidence slot ${selectedSlot + 1}. Press Enter to place ${cardById(selectedId).selector}.`);
      }
      if (event.key === "Enter") {
        event.preventDefault();
        placeCard(selectedId, selectedSlot);
      }
    });
    setAssist("Ask the court-appointed linter", () => {
      if (solved) return;
      const answer = orderedIds();
      answer.forEach((id, index) => { placements[index] = id; });
      renderPlacements();
      setStatus("The court-appointed linter has submitted an aggressively formatted brief.");
      judgeRound();
    }, true);
    renderRound();
  }

  const games = {
    brain: mountBrainScoop,
    therapy: mountButtonTherapy,
    specificity: mountSpecificityCourt,
  };

  window.UnstableArcade = Object.freeze({
    openThreadGame,
    close: closeArcade,
  });
})();
