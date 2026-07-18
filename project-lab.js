(() => {
  "use strict";

  const core = window.UnstableCore || {};
  const select = core.$ || ((selector, root = document) => root.querySelector(selector));
  const choose = core.pick || ((items) => items[Math.floor(Math.random() * items.length)]);
  const motionQuery = core.reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointerQuery = core.finePointer || window.matchMedia("(hover: hover) and (pointer: fine)");

  const PHASES = [
    { glyph: "🌑", name: "New" },
    { glyph: "🌒", name: "Waxing crescent" },
    { glyph: "🌓", name: "First quarter" },
    { glyph: "🌔", name: "Waxing gibbous" },
    { glyph: "🌕", name: "Full" },
    { glyph: "🌖", name: "Waning gibbous" },
    { glyph: "🌗", name: "Last quarter" },
    { glyph: "🌘", name: "Waning crescent" },
  ];

  const SCENE_META = {
    moon: {
      kicker: "LUNAR ACCOUNTING · DEFINITELY AUDITED",
      copy: "Freeze the three formula cells at a full moon before Finance notices the tides.",
    },
    button: {
      kicker: "EXECUTIVE INTERFACE · UNIONIZED",
      copy: "The Very Important Button will perform one click after its workplace requirements are met.",
    },
    garden: {
      kicker: "PROMPT HORTICULTURE · BRANCH OFFICE",
      copy: "Follow the golden pollen through a thicket of increasingly specific instructions, then water whatever ships.",
    },
    haunted: {
      kicker: "ARCHIVE FORENSICS · PERFECTLY NORMAL",
      copy: "Inspect the archive, recover three README fragments, and ignore the ghost doing code review.",
    },
    generic: {
      kicker: "PROJECT INTAKE · ANOMALY QUARANTINE",
      copy: "Certify this newly discovered project as harmless, deliverable-free, and contained-ish.",
    },
  };

  const SCENE_BADGES = {
    moon: { title: "Lunar Accountant", detail: "Reconciled a workbook with the tides.", icon: "🌕" },
    button: { title: "Middle Management Survivor", detail: "Approved four memos and one strategic click.", icon: "◆" },
    garden: { title: "Prompt Horticulturist", detail: "Grew a Ship It flower from pure specificity.", icon: "❧" },
    haunted: { title: "README Medium", detail: "Received requested changes from the afterlife.", icon: "♧" },
    generic: { title: "Containment Intern", detail: "Certified a project with no measurable function.", icon: "◇" },
  };

  let initialized = false;
  let activeSession = null;
  let activeProject = null;
  let returnTarget = null;
  let elements = null;

  function reducedMotion() {
    return typeof motionQuery === "boolean" ? motionQuery : Boolean(motionQuery?.matches);
  }

  function finePointer() {
    return typeof pointerQuery === "boolean" ? pointerQuery : Boolean(pointerQuery?.matches);
  }

  function make(tagName, className = "", text = "") {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function makeButton(className, text, label = "") {
    const button = make("button", className, text);
    button.type = "button";
    if (label) button.setAttribute("aria-label", label);
    return button;
  }

  function setAttributes(element, attributes) {
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, String(value)));
    return element;
  }

  function slug(value = "") {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function titleFromCard(card) {
    return card?.dataset?.project
      || select(".project-copy strong", card)?.textContent?.trim()
      || "Unlabelled Project With Excellent Posture";
  }

  function keyFromCard(card, title) {
    const candidate = slug(card?.dataset?.projectKey || title);
    const aliases = {
      moon: "moon",
      "moon-spreadsheet": "moon",
      "operation-moon-spreadsheet": "moon",
      vip: "button",
      button: "button",
      "important-button": "button",
      "the-very-important-button": "button",
      garden: "garden",
      "prompt-garden": "garden",
      "garden-of-forking-prompts": "garden",
      haunted: "haunted",
      archive: "haunted",
      "definitely-not-haunted": "haunted",
    };
    if (Object.prototype.hasOwnProperty.call(aliases, candidate)) return aliases[candidate];
    return candidate || "generic";
  }

  function notify(title, detail, icon = "✦") {
    core.showToast?.(title, detail, icon);
  }

  function sparkle(element, options) {
    core.burstFrom?.(element, options);
  }

  function createSession(project) {
    const controller = new AbortController();
    const timeouts = new Set();
    const intervals = new Set();
    const frames = new Set();
    const cleanups = [];
    let complete = false;

    const session = {
      key: project.key,
      title: project.title,
      stage: elements.stage,
      signal: controller.signal,
      get completed() {
        return complete;
      },
      listen(target, type, handler, options = {}) {
        if (!target) return;
        try {
          target.addEventListener(type, handler, { ...options, signal: controller.signal });
        } catch {
          target.addEventListener(type, handler, options);
          cleanups.push(() => target.removeEventListener(type, handler, options));
        }
      },
      timeout(callback, delay) {
        const id = window.setTimeout(() => {
          timeouts.delete(id);
          if (!controller.signal.aborted) callback();
        }, delay);
        timeouts.add(id);
        return id;
      },
      interval(callback, delay) {
        const id = window.setInterval(() => {
          if (!controller.signal.aborted) callback();
        }, delay);
        intervals.add(id);
        return id;
      },
      frame(callback) {
        const id = window.requestAnimationFrame((time) => {
          frames.delete(id);
          if (!controller.signal.aborted) callback(time);
        });
        frames.add(id);
        return id;
      },
      cleanup(callback) {
        cleanups.push(callback);
      },
      status(message) {
        if (!controller.signal.aborted) elements.status.textContent = message;
      },
      finish(message, detail = {}) {
        if (complete || controller.signal.aborted) return;
        complete = true;
        elements.stage.classList.add("is-project-complete");
        elements.status.textContent = message;
        const event = new CustomEvent("unstable:project-complete", {
          bubbles: true,
          detail: { key: project.key, title: project.title, card: project.card, ...detail },
        });
        document.dispatchEvent(event);
        const badge = SCENE_BADGES[project.sceneKey] || SCENE_BADGES.generic;
        const awarded = core.awardBadge?.(`project-${project.key}`, badge.title, badge.detail, badge.icon);
        if (!awarded) notify("Ceremonial productivity achieved.", message, "✓");
      },
      destroy() {
        if (controller.signal.aborted) return;
        controller.abort();
        timeouts.forEach((id) => window.clearTimeout(id));
        intervals.forEach((id) => window.clearInterval(id));
        frames.forEach((id) => window.cancelAnimationFrame(id));
        [...cleanups].reverse().forEach((cleanup) => {
          try {
            cleanup();
          } catch {
            // Scene cleanup must never prevent the dialog from closing.
          }
        });
        timeouts.clear();
        intervals.clear();
        frames.clear();
      },
    };

    return session;
  }

  function bindRovingGrid(session, grid, buttons, columns) {
    buttons.forEach((button, index) => { button.tabIndex = index === 0 ? 0 : -1; });
    session.listen(grid, "keydown", (event) => {
      const current = event.target.closest("button");
      const index = buttons.indexOf(current);
      if (index < 0) return;
      let next = index;
      if (event.key === "ArrowRight") next = Math.min(buttons.length - 1, index + 1);
      else if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
      else if (event.key === "ArrowDown") next = Math.min(buttons.length - 1, index + columns);
      else if (event.key === "ArrowUp") next = Math.max(0, index - columns);
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = buttons.length - 1;
      else return;
      event.preventDefault();
      buttons.forEach((button, buttonIndex) => { button.tabIndex = buttonIndex === next ? 0 : -1; });
      buttons[next].focus();
    });
  }

  function mountMoon(session) {
    const scene = make("section", "project-game project-game--moon");
    scene.setAttribute("aria-labelledby", "moonGameTitle");
    const heading = make("h3", "project-game-title", "Operation: reconcile the tides");
    heading.id = "moonGameTitle";
    const instructions = make(
      "p",
      "project-game-instructions",
      reducedMotion()
        ? "Use the lunar cells to advance their phases. Full moons lock automatically. Match all three FORMULA cells."
        : "Formula cells keep changing phase. Activate one to freeze or release it. Freeze all three on Full Moon.",
    );

    const target = make("div", "moon-target");
    target.append(
      make("span", "moon-target-glyph", PHASES[4].glyph),
      make("span", "moon-target-copy", "TARGET PHASE · FULL MOON"),
    );

    const sheet = make("div", "moon-sheet");
    setAttributes(sheet, { role: "grid", "aria-label": "Four by four lunar spreadsheet", "aria-rowcount": 4, "aria-colcount": 4 });
    const targetCells = new Set([5, 6, 9]);
    const cells = [];
    const buttons = [];
    let won = false;

    function coordinate(index) {
      return `${String.fromCharCode(65 + (index % 4))}${Math.floor(index / 4) + 1}`;
    }

    function updateCell(cell) {
      const phase = PHASES[cell.phase];
      cell.glyph.textContent = phase.glyph;
      cell.name.textContent = phase.name;
      cell.button.classList.toggle("is-frozen", cell.frozen);
      cell.button.setAttribute("aria-pressed", String(cell.frozen));
      cell.button.setAttribute(
        "aria-label",
        `${cell.coordinate}, ${phase.name} moon${cell.target ? ", formula cell" : ""}, ${cell.frozen ? "frozen" : "moving"}`,
      );
    }

    function checkWin() {
      if (won) return;
      const solved = cells.filter((cell) => cell.target).every((cell) => cell.frozen && cell.phase === 4);
      if (!solved) return;
      won = true;
      scene.classList.add("is-balanced");
      const result = make("div", "moon-result");
      result.append(
        make("strong", "", "=SUM(MOON)"),
        make("span", "", "Saved as FINAL_final_v2_REALLYFINAL.xlsx"),
      );
      scene.append(result);
      sparkle(sheet, { count: 20, characters: ["🌕", "✓", "✦", "="], distance: 130 });
      session.finish("Budget reconciled with the tides. Finance has agreed not to look directly at it.", { game: "moon-spreadsheet" });
    }

    function activateCell(cell) {
      if (won) return;
      if (reducedMotion()) {
        if (cell.frozen) cell.frozen = false;
        else {
          cell.phase = (cell.phase + 1) % PHASES.length;
          cell.frozen = cell.phase === 4;
        }
      } else {
        cell.frozen = !cell.frozen;
      }
      updateCell(cell);
      if (cell.target) {
        const phase = PHASES[cell.phase].name;
        session.status(cell.frozen ? `${cell.coordinate} frozen at ${phase}.` : `${cell.coordinate} released back into lunar accounting.`);
      } else {
        session.status(`${cell.coordinate} was adjusted. It was not in the formula, but it appreciates being included.`);
      }
      checkWin();
    }

    for (let index = 0; index < 16; index += 1) {
      const button = makeButton("moon-cell", "");
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-rowindex", String(Math.floor(index / 4) + 1));
      button.setAttribute("aria-colindex", String((index % 4) + 1));
      const coord = make("span", "moon-cell-coordinate", coordinate(index));
      const glyph = make("span", "moon-cell-glyph");
      glyph.setAttribute("aria-hidden", "true");
      const name = make("span", "moon-cell-name");
      const formula = make("span", "moon-cell-formula", targetCells.has(index) ? "FORMULA" : "data-ish");
      button.append(coord, glyph, name, formula);
      if (targetCells.has(index)) button.classList.add("is-formula");
      const cell = {
        button,
        glyph,
        name,
        coordinate: coordinate(index),
        phase: (index * 3 + 1) % PHASES.length,
        frozen: false,
        target: targetCells.has(index),
      };
      cells.push(cell);
      buttons.push(button);
      updateCell(cell);
      session.listen(button, "click", () => activateCell(cell));
      sheet.append(button);
    }

    const controls = make("div", "project-game-controls moon-controls");
    const recalculate = makeButton("project-action project-action--secondary", "Advance lunar calculations");
    recalculate.dataset.projectInitial = "true";
    session.listen(recalculate, "click", () => {
      if (won) return;
      cells.forEach((cell) => {
        if (!cell.frozen) cell.phase = (cell.phase + 1) % PHASES.length;
        updateCell(cell);
      });
      session.status("The workbook advanced one moon. This is considered a calculation.");
      checkWin();
    });
    controls.append(recalculate);
    scene.append(heading, instructions, target, sheet, controls);
    session.stage.append(scene);
    bindRovingGrid(session, sheet, buttons, 4);

    if (!reducedMotion()) {
      session.interval(() => {
        if (won) return;
        cells.forEach((cell) => {
          if (!cell.frozen) cell.phase = (cell.phase + 1) % PHASES.length;
          updateCell(cell);
        });
      }, 880);
    }
    session.status("Three FORMULA cells are waiting for the same full moon.");
  }

  function mountButton(session) {
    const scene = make("section", "project-game project-game--button");
    scene.setAttribute("aria-labelledby", "vipGameTitle");
    const heading = make("h3", "project-game-title", "The click approval workflow");
    heading.id = "vipGameTitle";
    const instructions = make("p", "project-game-instructions", "Press the executive button, resolve each workplace memo, then discover where responsibility goes.");
    const office = make("div", "vip-office");
    const executive = makeButton("vip-button", "Very Important Button");
    executive.dataset.projectInitial = "true";
    executive.style.setProperty("--promotion-level", "0");
    executive.setAttribute("aria-describedby", "vipProgress");
    const tie = make("span", "vip-button-tie", "◆");
    tie.setAttribute("aria-hidden", "true");
    executive.append(tie);
    const progress = make("p", "vip-progress", "Approval 0 of 4 · job title: Very Important Button");
    progress.id = "vipProgress";
    const memo = make("div", "vip-memo");
    memo.setAttribute("aria-live", "polite");
    const decisionLog = make("ol", "vip-decision-log");
    decisionLog.setAttribute("aria-label", "Approved workplace memos");
    office.append(executive, progress, memo, decisionLog);
    scene.append(heading, instructions, office);
    session.stage.append(scene);

    const steps = [
      {
        title: "Memo 01 · Ergonomic shadow",
        copy: "The button says its current shadow lacks lumbar support.",
        options: ["Approve tasteful shadow", "Commission a shadow study", "Give the shadow Fridays off"],
      },
      {
        title: "Memo 02 · Title alignment",
        copy: "The word ‘button’ no longer reflects its strategic click leadership.",
        options: ["Promote immediately", "Add Principal twice", "Create a Click Council"],
      },
      {
        title: "Memo 03 · Meeting readiness",
        copy: "No click may occur before a pre-click alignment sync.",
        options: ["Schedule the pre-sync", "Circulate a deck", "Invite the entire toolbar"],
      },
      {
        title: "Memo 04 · Corner office",
        copy: "The button requests a corner, despite being round at the edges.",
        options: ["Approve one corner", "Lease four pixels", "Relocate the tooltip"],
      },
    ];
    const titles = [
      "Very Important Button",
      "Senior Button",
      "Principal Executive Button",
      "Vice President of Clicking",
      "Chief Button Officer",
    ];
    let round = 0;
    let awaitingChoice = false;
    let internReady = false;

    function renderMemo() {
      if (round >= steps.length) {
        if (internReady) return;
        internReady = true;
        memo.replaceChildren();
        const memoTitle = make("h4", "", "Final action · Delegate responsibility");
        const memoCopy = make("p", "", "After four approvals, the Chief Button Officer has assigned the actual click to an intern.");
        const intern = makeButton("vip-intern-button", "click", "Tiny intern button with a full-size, union-protected touch target");
        intern.dataset.projectInitial = "true";
        memo.append(memoTitle, memoCopy, intern);
        executive.disabled = true;
        session.listen(intern, "click", () => {
          intern.textContent = "done-ish";
          executive.textContent = "Out of office";
          executive.append(tie);
          scene.classList.add("is-delegated");
          sparkle(intern, { count: 18, characters: ["✓", "memo", "✦", "↗"], distance: 110 });
          session.finish("The Very Important Button delegated its only click and scheduled a follow-up meeting.", { game: "button-bureaucracy", approvals: round });
        });
        session.status("The actual work has been delegated to a tiny intern button with excellent labor protections.");
        intern.focus({ preventScroll: true });
        return;
      }

      awaitingChoice = true;
      executive.disabled = true;
      memo.replaceChildren();
      const step = steps[round];
      const memoTitle = make("h4", "", step.title);
      const memoCopy = make("p", "", step.copy);
      const choices = make("div", "vip-memo-options");
      choices.setAttribute("role", "group");
      choices.setAttribute("aria-label", step.title);
      step.options.forEach((option) => {
        const choice = makeButton("vip-memo-choice", option);
        session.listen(choice, "click", () => {
          if (!awaitingChoice) return;
          awaitingChoice = false;
          const entry = make("li", "", `${step.title.replace(/ ·.*/, "")}: ${option}`);
          decisionLog.append(entry);
          round += 1;
          executive.style.setProperty("--promotion-level", String(round));
          executive.replaceChildren(document.createTextNode(titles[round]), tie);
          executive.disabled = false;
          progress.textContent = `Approval ${round} of ${steps.length} · job title: ${titles[round]}`;
          memo.replaceChildren(make("p", "vip-memo-approved", `Approved. ${option} has been entered into the permanent vibe.`));
          sparkle(executive, { count: 9, characters: ["↑", "memo", "✦"], distance: 75 });
          session.status(`${step.title} approved. The button has been promoted to ${titles[round]}.`);
          executive.focus({ preventScroll: true });
        });
        choices.append(choice);
      });
      memo.append(memoTitle, memoCopy, choices);
      select("button", choices)?.focus({ preventScroll: true });
      session.status(`${step.title} requires a decision before clicking may continue.`);
    }

    session.listen(executive, "click", () => {
      if (session.completed) return;
      if (awaitingChoice) {
        session.status("The button is waiting for its memo. It has copied management.");
        return;
      }
      renderMemo();
    });
    session.status("The Very Important Button is accepting carefully scheduled clicks.");
  }

  function mountGarden(session) {
    const scene = make("section", "project-game project-game--garden");
    scene.setAttribute("aria-labelledby", "gardenGameTitle");
    const heading = make("h3", "project-game-title", "Garden of increasingly specific prompts");
    heading.id = "gardenGameTitle";
    const instructions = make("p", "project-game-instructions", "At each fork, choose the branch carrying faint golden pollen. Meetings grow on the other branch.");
    const seed = make("div", "garden-seed");
    seed.append(make("span", "garden-seed-icon", "✦"), make("strong", "", "Make the sidebar feel brave"));
    const plot = make("ol", "garden-plot");
    plot.setAttribute("aria-label", "Prompt branch history");
    const toolbar = make("div", "project-game-controls garden-controls");
    const prune = makeButton("project-action project-action--secondary", "Prune latest meeting");
    const water = makeButton("project-action project-action--primary", "Water the prompt");
    toolbar.append(prune, water);
    const flowerBed = make("div", "garden-flower-bed");
    scene.append(heading, instructions, seed, plot, toolbar, flowerBed);
    session.stage.append(scene);

    const forks = [
      ["Give it a tiny cape · smells like a meeting", "Teach it courage in three bullet points · faint golden pollen"],
      ["Define courage without alarming Legal · faint golden pollen", "Invite every tooltip · smells like a meeting"],
      ["Add moonlight and one emergency snack · smells like a meeting", "Make the empty state emotionally available · faint golden pollen"],
      ["Ship before the metaphor notices · faint golden pollen", "Form a steering committee of divs · smells like a meeting"],
    ];
    const correct = [1, 0, 1, 0];
    let depth = 0;
    let weeds = 0;
    let flower = null;
    let waterCount = 0;

    function renderFork() {
      if (depth >= forks.length) {
        flower = makeButton("garden-flower", "SHIP IT", "Golden Ship It flower. Activate to water it.");
        flower.type = "button";
        flowerBed.append(flower, make("p", "", "A rare Ship It flower. Requires three units of extremely local water."));
        session.listen(flower, "click", () => water.click());
        session.status("The Ship It flower appeared. Water it three times before requirements change.");
        flower.focus({ preventScroll: true });
        return;
      }

      const item = make("li", "garden-fork");
      const label = make("span", "garden-fork-label", `Fork ${depth + 1}`);
      const group = make("div", "garden-fork-options");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", `Prompt fork ${depth + 1}`);
      const buttons = forks[depth].map((copy, index) => {
        const branch = makeButton("garden-branch", copy);
        session.listen(branch, "click", () => {
          if (branch.disabled) return;
          if (index !== correct[depth]) {
            branch.disabled = true;
            branch.classList.add("is-weed");
            const weed = make("span", "garden-weed", `Meeting ${weeds + 1} scheduled`);
            weed.dataset.weed = "true";
            item.append(weed);
            weeds += 1;
            session.status("That branch became a meeting. The other branch is still carrying suspicious golden pollen.");
            return;
          }
          buttons.forEach((button) => { button.disabled = true; });
          branch.classList.add("is-chosen");
          session.status(`Fork ${depth + 1} accepted. The prompt grew two adjectives and a fern.`);
          depth += 1;
          session.timeout(renderFork, reducedMotion() ? 0 : 240);
        });
        return branch;
      });
      group.append(...buttons);
      item.append(label, group);
      plot.append(item);
      buttons[0].focus({ preventScroll: true });
    }

    session.listen(prune, "click", () => {
      const latest = [...plot.querySelectorAll("[data-weed]")].at(-1);
      if (!latest) {
        session.status("No meetings available to prune. This is either success or poor attendance.");
        return;
      }
      latest.remove();
      weeds = Math.max(0, weeds - 1);
      session.status("One meeting was composted into actionable mulch.");
      sparkle(prune, { count: 7, characters: ["✂", "❧", "·"], distance: 55 });
    });

    session.listen(water, "click", () => {
      if (!flower || session.completed) {
        session.status("You watered a TODO. It now says TODO: hydrated.");
        return;
      }
      waterCount += 1;
      flower.style.setProperty("--water-level", String(waterCount));
      flower.textContent = waterCount < 3 ? `SHIP IT · ${waterCount}/3 WATER` : "SHIP IT · BLOOMING";
      sparkle(flower, { count: 8, characters: ["✦", "❧", "drop"], distance: 65 });
      if (waterCount >= 3) {
        scene.classList.add("is-blooming");
        session.finish("The prompt is now 4,096 tokens and has requested snacks.", { game: "prompt-garden", meetingsComposted: weeds });
      } else {
        session.status(`The Ship It flower has ${waterCount} of 3 units of water.`);
      }
    });

    renderFork();
    session.status("The first prompt fork is open. Golden pollen is an excellent substitute for product strategy.");
  }

  function mountHaunted(session) {
    const scene = make("section", "project-game project-game--haunted");
    scene.setAttribute("aria-labelledby", "hauntedGameTitle");
    const heading = make("h3", "project-game-title", "Flashlight-assisted archive review");
    heading.id = "hauntedGameTitle";
    const instructions = make("p", "project-game-instructions", "Inspect files to recover three README fragments. Arrow keys move between shelves; Enter or Space inspects.");
    const phrase = make("div", "haunt-phrase");
    phrase.setAttribute("aria-label", "Recovered README message");
    const fragmentOutputs = [0, 1, 2].map((index) => {
      const output = make("output", "haunt-fragment", "???");
      output.setAttribute("aria-label", `README fragment ${index + 1}, not yet recovered`);
      phrase.append(output);
      return output;
    });
    const archive = make("div", "haunt-archive");
    archive.setAttribute("role", "grid");
    archive.setAttribute("aria-label", "Three by three haunted file archive");
    archive.style.setProperty("--beam-x", "50%");
    archive.style.setProperty("--beam-y", "50%");
    const ghost = make("div", "haunt-ghost", "boo-ish");
    ghost.setAttribute("aria-hidden", "true");
    archive.append(ghost);
    const commit = makeButton("project-action project-action--primary haunt-commit", "Commit spectral message");
    commit.hidden = true;
    const buttons = [];
    const files = [
      "totally-normal.css",
      "README_final_final.md",
      "ghost.lock",
      "door-that-wasnt-there.js",
      "constructive-whisper.txt",
      "cold-spot.map",
      "blame-the-cascade.css",
      "README_but_braver.md",
      "one-friendly-ghost.svg",
    ];
    const fragments = new Map([[1, [0, "IT’S"]], [4, [1, "JUST"]], [7, [2, "CSS"]]]);
    let found = 0;

    function moveBeamTo(button) {
      const archiveRect = archive.getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      if (!archiveRect.width || !archiveRect.height) return;
      archive.style.setProperty("--beam-x", `${((rect.left + rect.width / 2 - archiveRect.left) / archiveRect.width) * 100}%`);
      archive.style.setProperty("--beam-y", `${((rect.top + rect.height / 2 - archiveRect.top) / archiveRect.height) * 100}%`);
    }

    function shuffleVisibleNames() {
      const remaining = buttons.filter((button) => button.getAttribute("aria-pressed") !== "true");
      if (remaining.length < 2) return;
      const names = remaining.map((button) => select(".haunt-file-name", button).textContent);
      names.unshift(names.pop());
      remaining.forEach((button, index) => {
        const name = names[index];
        select(".haunt-file-name", button).textContent = name;
        button.setAttribute("aria-label", `Inspect ${name}`);
      });
      scene.classList.remove("is-ghost-shuffling");
      void scene.offsetWidth;
      scene.classList.add("is-ghost-shuffling");
    }

    for (let index = 0; index < files.length; index += 1) {
      const button = makeButton("haunt-file", "", `Inspect ${files[index]}`);
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-rowindex", String(Math.floor(index / 3) + 1));
      button.setAttribute("aria-colindex", String((index % 3) + 1));
      button.setAttribute("aria-pressed", "false");
      const icon = make("span", "haunt-file-icon", "▤");
      icon.setAttribute("aria-hidden", "true");
      const name = make("span", "haunt-file-name", files[index]);
      button.append(icon, name);
      buttons.push(button);
      archive.append(button);
      session.listen(button, "focus", () => moveBeamTo(button));
      session.listen(button, "pointerdown", () => moveBeamTo(button));
      session.listen(button, "click", () => {
        moveBeamTo(button);
        if (button.getAttribute("aria-pressed") === "true") {
          session.status("That file has already been inspected. It remains haunted in the same places.");
          return;
        }
        button.setAttribute("aria-pressed", "true");
        button.classList.add("is-inspected");
        if (fragments.has(index)) {
          const [fragmentIndex, fragment] = fragments.get(index);
          fragmentOutputs[fragmentIndex].textContent = fragment;
          fragmentOutputs[fragmentIndex].setAttribute("aria-label", `README fragment ${fragmentIndex + 1}, ${fragment}`);
          button.classList.add("has-fragment");
          found += 1;
          sparkle(button, { count: 10, characters: [fragment, "✦", "▤"], distance: 75 });
          if (found >= fragments.size) {
            commit.hidden = false;
            session.status("All fragments recovered: IT’S JUST CSS. The spectral commit button is ready.");
          } else {
            session.status(`README fragment recovered: ${fragment}. ${fragments.size - found} remain.`);
          }
        } else {
          shuffleVisibleNames();
          session.status(choose([
            "A friendly ghost renamed the remaining files. Your shelf position did not move.",
            "Nothing here but a cold spot and a very polite lint warning.",
            "The file whispered ‘looks good to me’ and requested changes.",
          ]));
        }
      });
    }

    if (finePointer() && !reducedMotion()) {
      session.listen(archive, "pointermove", (event) => {
        const rect = archive.getBoundingClientRect();
        archive.style.setProperty("--beam-x", `${event.clientX - rect.left}px`);
        archive.style.setProperty("--beam-y", `${event.clientY - rect.top}px`);
      }, { passive: true });
    }

    session.listen(commit, "click", () => {
      if (found < fragments.size || session.completed) return;
      phrase.classList.add("is-complete");
      commit.textContent = "Committed to the afterlife";
      sparkle(commit, { count: 18, characters: ["IT’S", "JUST", "CSS", "✦"], distance: 120 });
      session.finish("The ghost approved your PR, requested one tiny change, and stole the README again.", { game: "haunted-archive" });
    });

    scene.append(heading, instructions, phrase, archive, commit);
    session.stage.append(scene);
    bindRovingGrid(session, archive, buttons, 3);
    session.status("Nine files are in the archive. Three are holding pieces of a perfectly normal README.");
  }

  function mountGeneric(session, project) {
    const scene = make("section", "project-game project-game--generic");
    scene.setAttribute("aria-labelledby", "genericGameTitle");
    const heading = make("h3", "project-game-title", "Project Intake Quarantine");
    heading.id = "genericGameTitle";
    const instructions = make("p", "project-game-instructions", "Complete all three ceremonial certifications, then open the containment hatch.");
    const specimen = make("article", "generic-specimen");
    specimen.append(
      make("span", "generic-specimen-label", "NEWLY DISCOVERED SPECIMEN"),
      make("strong", "", project.title),
      make("p", "", project.lore || "It declined to provide a roadmap but brought excellent references."),
    );
    const certifications = make("div", "generic-certifications");
    certifications.setAttribute("role", "group");
    certifications.setAttribute("aria-label", "Project certifications");
    const labels = ["Mostly harmless", "No deliverables detected", "Contained-ish"];
    const toggles = labels.map((label, index) => {
      const button = makeButton("generic-certification", label);
      button.setAttribute("aria-pressed", "false");
      if (index === 0) button.dataset.projectInitial = "true";
      session.listen(button, "click", () => {
        const pressed = button.getAttribute("aria-pressed") !== "true";
        button.setAttribute("aria-pressed", String(pressed));
        button.classList.toggle("is-certified", pressed);
        const count = toggles.filter((toggle) => toggle.getAttribute("aria-pressed") === "true").length;
        hatch.disabled = count !== toggles.length;
        session.status(`${count} of ${toggles.length} ceremonial certifications approved.`);
      });
      certifications.append(button);
      return button;
    });
    const hatch = makeButton("project-action project-action--primary generic-hatch", "Open containment hatch");
    hatch.disabled = true;
    session.listen(hatch, "click", () => {
      if (hatch.disabled || session.completed) return;
      hatch.textContent = "Hatch opened responsibly-ish";
      scene.classList.add("is-released");
      sparkle(hatch, { count: 16, characters: ["APPROVED", "?", "✦"], distance: 110 });
      session.finish(`${project.title} passed intake with zero measurable functionality.`, { game: "project-quarantine" });
    });
    scene.append(heading, instructions, specimen, certifications, hatch);
    session.stage.append(scene);
    session.status("Project quarantine is ready for three legally meaningless certifications.");
  }

  const MOUNTS = {
    moon: mountMoon,
    button: mountButton,
    garden: mountGarden,
    haunted: mountHaunted,
  };

  function destroyActiveSession() {
    activeSession?.destroy();
    activeSession = null;
  }

  function focusFirstSceneControl() {
    activeSession?.frame(() => {
      const preferred = select("[data-project-initial]", elements.stage)
        || select("button:not([disabled])", elements.stage);
      preferred?.focus({ preventScroll: true });
    });
  }

  function mountActiveProject({ focus = true } = {}) {
    if (!activeProject) return;
    destroyActiveSession();
    elements.stage.replaceChildren();
    elements.stage.classList.remove("is-project-complete");
    elements.status.textContent = "Calibrating ceremonial productivity…";
    const meta = SCENE_META[activeProject.sceneKey] || SCENE_META.generic;
    elements.title.textContent = activeProject.title;
    elements.kicker.textContent = meta.kicker;
    elements.copy.textContent = meta.copy;
    activeSession = createSession(activeProject);
    const mount = MOUNTS[activeProject.sceneKey];
    if (mount) mount(activeSession, activeProject);
    else mountGeneric(activeSession, activeProject);
    if (focus) focusFirstSceneControl();
  }

  function closeLab(value = "exit") {
    if (!elements?.dialog) return;
    if (typeof elements.dialog.close === "function" && elements.dialog.open) elements.dialog.close(value);
    else {
      elements.dialog.hidden = true;
      elements.dialog.classList.remove("is-open");
      elements.dialog.setAttribute("aria-hidden", "true");
      handleClose();
    }
  }

  function handleClose() {
    destroyActiveSession();
    elements?.stage?.replaceChildren();
    elements?.stage?.classList.remove("is-project-complete");
    activeProject = null;
    const target = returnTarget;
    returnTarget = null;
    if (target?.isConnected && !target.hidden) target.focus({ preventScroll: true });
  }

  function initialize() {
    if (initialized) return true;
    const dialog = document.querySelector("#projectLabDialog");
    if (!dialog) return false;
    elements = {
      dialog,
      title: document.querySelector("#projectLabTitle"),
      kicker: document.querySelector("#projectLabKicker"),
      copy: document.querySelector("#projectLabCopy"),
      stage: document.querySelector("#projectLabStage"),
      status: document.querySelector("#projectLabStatus"),
      restart: document.querySelector("#projectLabRestart"),
      exit: document.querySelector("#projectLabExit"),
    };
    if (Object.values(elements).some((element) => !element)) return false;

    elements.restart.addEventListener("click", () => {
      if (!activeProject) return;
      mountActiveProject();
      notify("Project anomaly restarted.", "All measurable progress has been returned to zero.", "↻");
    });
    elements.exit.addEventListener("click", (event) => {
      event.preventDefault();
      closeLab("exit");
    });
    elements.dialog.addEventListener("close", handleClose);
    elements.dialog.addEventListener("cancel", () => {
      elements.status.textContent = "Returning project to containment…";
    });
    initialized = true;
    return true;
  }

  function open(card) {
    if (!initialize()) {
      console.warn("UnstableProjects: Project Lab markup is unavailable.");
      return false;
    }
    if (!(card instanceof Element)) return false;
    const title = titleFromCard(card);
    const key = keyFromCard(card, title);
    const sceneKey = Object.prototype.hasOwnProperty.call(MOUNTS, key) ? key : "generic";
    activeProject = {
      key,
      sceneKey,
      title,
      card,
      lore: card.dataset.lore || "This project arrived without documentation and appears proud of that.",
    };
    returnTarget = card;
    mountActiveProject({ focus: false });

    if (elements.dialog.open) {
      focusFirstSceneControl();
      return true;
    }
    elements.dialog.hidden = false;
    elements.dialog.removeAttribute("aria-hidden");
    try {
      if (typeof elements.dialog.showModal === "function") elements.dialog.showModal();
      else {
        elements.dialog.classList.add("is-open");
        elements.dialog.setAttribute("open", "");
      }
    } catch {
      destroyActiveSession();
      activeProject = null;
      notify("Project Lab is waiting outside.", "Close the other magical dialog before opening this anomaly.", "◫");
      return false;
    }
    focusFirstSceneControl();
    return true;
  }

  window.UnstableProjects = Object.freeze({ open, close: closeLab });
})();
