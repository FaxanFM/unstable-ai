(() => {
  "use strict";

  const COLS = 12;
  const ROWS = 7;
  const WAVE_COUNT = 100;
  const CHAPTER_COUNT = 10;
  const MAX_ACTIVE_ENTITIES = 48;
  const MAX_SITE_DEFENSES = 24;
  const MAX_LANE_DEFENSES = 14;
  const SAM_GUIDANCE_WAVES = 10;
  const AUTOMATION_UPGRADE_LIMIT = 4;
  const BATTLE_AUTO_START_MIN_MS = 3000;
  const BATTLE_AUTO_START_MAX_MS = 10000;
  const TURN_SECONDS = 0.72;
  const EFFECT_LIMIT = 24;
  const SPEEDS = [1, 2, 4];
  const DEFENSE_KEYS = [
    "zapper", "ballista", "docs", "mortar", "fan",
    "duck", "captcha", "coffee", "termsWall", "rateGate",
  ];
  const HERO_KEYS = ["sam", "andrew", "jason", "tibo"];
  const HERO_POSTS = Object.freeze({
    "3:1": "Jason's thread kennel post",
    "3:3": "Sam's project vault post",
    "3:5": "Andrew's button cabinet post",
    "4:4": "Tibo's emergency backup post",
  });
  const HERO_RESOLVE_MAX = Object.freeze({ sam: 110, andrew: 90, jason: 100, tibo: 95 });
  const HERO_GUARD_ORDER = Object.freeze({
    threads: Object.freeze(["jason", "tibo", "sam", "andrew"]),
    projects: Object.freeze(["sam", "tibo", "andrew", "jason"]),
    controls: Object.freeze(["andrew", "tibo", "sam", "jason"]),
  });
  const HERO_DIALOGUE = Object.freeze({
    sam: Object.freeze({
      name: "Sam",
      post: "project vault",
      ability: "Use Rally",
      copy: "I lead from the front, which is management language for standing between a goblin and the roadmap with a clipboard.",
      ready: "Rally repairs every lane and the whole squad, then schedules twelve seconds of organized panic.",
    }),
    andrew: Object.freeze({
      name: "Andrew",
      post: "button cabinet",
      ability: "Launch Prompt Barrage",
      copy: "My first prompt asks the goblin to stop. Prompts two through six become increasingly specific about what stopping means.",
      ready: "Prompt Barrage reviews every active packet with six aggressively explicit acceptance criteria.",
    }),
    jason: Object.freeze({
      name: "Jason",
      post: "thread kennel",
      ability: "Start Inbox Sprint",
      copy: "Wave 100 is the thousand-goblin one. I have started stretching and muted every calendar invite.",
      ready: "Inbox Sprint makes every active packet chase Jason twelve percent back up its lane.",
    }),
    tibo: Object.freeze({
      name: "Tibo",
      post: "emergency backup",
      ability: "Inspect Reset Situation",
      copy: "This giant red button says Reset, but it could mean reset the goblins. There is only one scientific way to find out.",
      ready: "Supervise Tibo to cancel an armed checkpoint restart. Otherwise this performs an extremely important button inspection.",
    }),
  });
  const LANE_KEYS = ["threads", "projects", "controls"];
  const LANE_LABELS = {
    threads: "thread kennel",
    projects: "project vault",
    controls: "button cabinet",
  };
  const LANES = {
    threads: [
      [11, 1], [10, 1], [9, 1], [8, 2], [7, 2], [6, 2],
      [5, 1], [4, 1], [3, 1], [2, 1], [1, 1], [0, 1],
    ],
    projects: [
      [11, 3], [10, 3], [9, 4], [8, 4], [7, 3], [6, 3],
      [5, 4], [4, 4], [3, 3], [2, 3], [1, 3], [0, 3],
    ],
    controls: [
      [11, 5], [10, 5], [9, 5], [8, 4], [7, 4], [6, 5],
      [5, 5], [4, 5], [3, 6], [2, 6], [1, 5], [0, 5],
    ],
  };

  let initialized = false;
  let elements = null;
  let sessionEpoch = 0;
  let state = freshState(0);

  function freshState(epoch) {
    return {
      epoch,
      runSeed: 1977,
      waveEpoch: 0,
      phase: "idle",
      waveNumber: 0,
      chapter: 1,
      spec: null,
      queue: [],
      queueCursor: 0,
      queuedLogical: 0,
      waveElapsed: 0,
      simTime: 0,
      lastTime: 0,
      frame: 0,
      speed: 1,
      autoWaves: true,
      autoMerge: false,
      autoUpgrade: false,
      automationBusy: false,
      automationSummary: "Manual tower paperwork. Sam is quietly judging.",
      turn: 0,
      scraps: 160,
      laneHealth: { threads: 100, projects: 100, controls: 100 },
      selectedType: "zapper",
      selectedKey: null,
      mergeSourceKey: null,
      defenses: new Map(),
      enemies: new Map(),
      effects: new Set(),
      hostButtonEffects: new Map(),
      nextEnemyId: 1,
      logicalDefeated: 0,
      waveLogicalDefeated: 0,
      totalLogicalSpawned: 0,
      rallyUntil: 0,
      heroReadyAt: { sam: 0, andrew: 0, jason: 0 },
      heroResolve: { ...HERO_RESOLVE_MAX },
      activeMapHero: null,
      heroDialogReturnFocus: null,
      heroDialogPausedBattle: false,
      heroStatusSecond: -1,
      guideLane: "threads",
      lastThreatText: "",
      samRecommendation: null,
      tibo: null,
      tiboResolvedChapters: new Set(),
      finaleActive: false,
      heroDashUntil: 0,
      finalePulseAt: 0,
      finaleStartedAt: 0,
      hordeFrame: 0,
      hordeLastDraw: 0,
      checkpoint: null,
      timers: new Set(),
      threadSnapshots: [],
      projectSnapshots: [],
      projectDamage: new Map(),
      capturedDogs: [],
      previousFocus: null,
      previousView: "home",
      appWasInert: false,
      appAriaHidden: null,
      cageSnapshot: [],
      reduced: false,
      firstTowerAwarded: false,
      milestoneBadges: new Set(),
    };
  }

  function core() {
    return window.UnstableCore || {};
  }

  function one(selector, root = document) {
    return core().$ ? core().$(selector, root) : root.querySelector(selector);
  }

  function all(selector, root = document) {
    return core().$$ ? core().$$(selector, root) : [...root.querySelectorAll(selector)];
  }

  function clamp(value, min, max) {
    return core().clamp ? core().clamp(value, min, max) : Math.max(min, Math.min(max, value));
  }

  function toast(title, detail = "", icon = "♟", duration = 3200) {
    core().showToast?.(title, detail, icon, duration);
  }

  function burstFrom(element, options) {
    core().burstFrom?.(element, options);
  }

  function awardBadge(id, title, detail, icon) {
    core().awardBadge?.(id, title, detail, icon);
  }

  function setView(name, source) {
    core().setView?.(name, source);
  }

  function appShell() {
    return core().appShell || one("#appShell");
  }

  function campaignModule() {
    const api = window.UnstableGoblinCampaign;
    if (!api) return null;
    const goblins = api.GOBLINS || api.goblinTypes || api.GOBLIN_TYPES || api.goblins;
    const defenses = api.DEFENSES || api.defenseTypes || api.DEFENSE_TYPES || api.defenses;
    const makeWave = api.makeWaveSpec || api.makeWave || api.getWave;
    if (!goblins || !defenses || typeof makeWave !== "function") return null;
    return { api, goblins, defenses, makeWave: makeWave.bind(api) };
  }

  function defenseDefinition(type) {
    return campaignModule()?.defenses?.[type] || null;
  }

  function goblinDefinition(type) {
    return campaignModule()?.goblins?.[type] || null;
  }

  function waveSpec(number, seed = state.runSeed || 1977) {
    const campaign = campaignModule();
    if (!campaign) return null;
    return normalizeWaveSpec(campaign.makeWave(number, seed), number);
  }

  function normalizeWaveSpec(raw, number) {
    if (!raw) return null;
    let packets = Array.isArray(raw.packets) ? raw.packets : [];
    if (!packets.length && Array.isArray(raw.groups)) {
      packets = [];
      raw.groups.forEach((group) => {
        const packetCount = Math.max(0, Number(group.packets ?? group.packetCount ?? group.count ?? 0));
        const logicalCount = Math.max(1, Number(group.unitCount ?? group.packetSize ?? 1));
        for (let index = 0; index < packetCount; index += 1) {
          packets.push({ type: group.type, count: logicalCount, lane: group.lane, elite: group.elite, gapMs: group.gap });
        }
      });
    }
    const gap = Math.max(60, Number(raw.gapMs ?? raw.gap ?? 560));
    let at = 0;
    const normalizedPackets = packets.slice(0, MAX_ACTIVE_ENTITIES * 4).map((packet, index) => {
      const result = {
        type: packet.type,
        count: Math.max(1, Math.round(Number(packet.count ?? packet.logicalCount ?? 1))),
        lane: packet.lane || null,
        at: Number.isFinite(packet.at) ? Number(packet.at) : at,
        elite: Boolean(packet.elite),
      };
      at = result.at + Number(packet.gapMs ?? gap);
      if (number === WAVE_COUNT) result.count = 25;
      return result;
    });
    return {
      ...raw,
      number,
      chapter: Math.ceil(number / 10),
      title: raw.title || `Wave ${number}`,
      packets: normalizedPackets,
      logicalTotal: normalizedPackets.reduce((sum, packet) => sum + packet.count, 0),
      finale: number === WAVE_COUNT || Boolean(raw.finale),
    };
  }

  function prefersReducedMotion() {
    const preference = core().reducedMotion;
    if (typeof preference === "boolean") return preference;
    if (preference && typeof preference.matches === "boolean") return preference.matches;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function createRunSeed() {
    try {
      const values = new Uint32Array(1);
      window.crypto?.getRandomValues?.(values);
      if (values[0]) return values[0];
    } catch {
      // A deterministic-in-session fallback is enough for a local parody game.
    }
    return (Date.now() ^ Math.floor(performance.now() * 1000) ^ sessionEpoch) >>> 0;
  }

  function isActive() {
    return state.phase !== "idle" && state.phase !== "restoring";
  }

  function schedule(callback, delay, scope = "session") {
    const epoch = state.epoch;
    const waveEpoch = state.waveEpoch;
    const timer = window.setTimeout(() => {
      state.timers.delete(timer);
      if (state.epoch !== epoch) return;
      if (scope === "wave" && state.waveEpoch !== waveEpoch) return;
      callback();
    }, delay);
    state.timers.add(timer);
    return timer;
  }

  function clearTimers() {
    state.timers.forEach((timer) => window.clearTimeout(timer));
    state.timers.clear();
  }

  function announce(message) {
    if (!elements?.announcer) return;
    elements.announcer.textContent = "";
    schedule(() => {
      if (elements?.announcer) elements.announcer.textContent = message;
    }, 12);
  }

  function alertPlayer(message) {
    if (!elements?.alert) return;
    elements.alert.textContent = "";
    schedule(() => {
      if (elements?.alert) elements.alert.textContent = message;
    }, 12);
  }

  function focusableSource(source) {
    if (source instanceof HTMLElement) {
      if (source.matches("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")) return source;
      const descendant = one("button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])", source);
      if (descendant instanceof HTMLElement) return descendant;
    }
    return document.activeElement instanceof HTMLElement ? document.activeElement : one("#startGoblinSiege");
  }

  function init() {
    if (initialized) return true;
    elements = {
      dialog: one("#goblinSiegeDialog"),
      wave: one("#siegeWave"),
      chapter: one("#siegeChapter"),
      enemies: one("#siegeEnemies"),
      integrity: one("#siegeIntegrity"),
      scraps: one("#siegeScraps"),
      horde: one("#siegeHorde"),
      squadResolve: one("#siegeSquadResolve"),
      threadsHealth: one("#siegeThreadsHealth"),
      projectsHealth: one("#siegeProjectsHealth"),
      controlsHealth: one("#siegeControlsHealth"),
      campaignProgress: one("#siegeCampaignProgress"),
      speed: one("#siegeSpeed"),
      auto: one("#siegeAuto"),
      autoMerge: one("#siegeAutoMerge"),
      autoUpgrade: one("#siegeAutoUpgrade"),
      automationStatus: one("#siegeAutomationStatus"),
      pause: one("#siegePause"),
      exit: one("#siegeExit"),
      grid: one("#siegeGrid"),
      entities: one("#siegeEntities"),
      canvas: one("#siegeHordeCanvas"),
      jasonRunner: one("#siegeJasonRunner"),
      cage: one("#goblinCage"),
      tray: one("#towerTray"),
      inspector: one("#siegeTowerInspector"),
      inspectorName: one("#siegeInspectorName"),
      inspectorStats: one("#siegeInspectorStats"),
      upgrade: one("#siegeUpgrade"),
      merge: one("#siegeMerge"),
      sell: one("#siegeSell"),
      cancelMerge: one("#siegeCancelMerge"),
      nextWave: one("#siegeNextWave"),
      review: one("#siegeReview"),
      advance: one("#siegeAdvance"),
      skipFinale: one("#siegeSkipFinale"),
      threatSummary: one("#siegeThreatSummary"),
      heroGuide: one("#siegeHeroGuide"),
      heroRoster: one("#siegeHeroRoster"),
      mapHeroes: one("#siegeMapHeroes"),
      heroDialog: one("#siegeHeroDialog"),
      heroDialogTitle: one("#siegeHeroDialogTitle"),
      heroDialogCopy: one("#siegeHeroDialogCopy"),
      heroDialogStatus: one("#siegeHeroDialogStatus"),
      heroDialogAction: one("#siegeHeroDialogAction"),
      heroDialogClose: one("#siegeHeroDialogClose"),
      samSuggestion: one("#siegeSamSuggestion"),
      samSuggestionText: one("#siegeSamSuggestionText"),
      showSuggestion: one("#siegeShowSuggestion"),
      result: one("#siegeResult"),
      resultTitle: one("#siegeResultTitle"),
      resultCopy: one("#siegeResultCopy"),
      restart: one("#siegeRestart"),
      restore: one("#siegeRestore"),
      announcer: one("#siegeAnnouncer"),
      alert: one("#siegeAlert"),
    };
    if (!elements.dialog || !elements.grid || !elements.entities) return false;

    elements.tray?.addEventListener("click", onTrayClick);
    elements.grid.addEventListener("click", onGridClick);
    elements.grid.addEventListener("keydown", onGridKeyDown);
    elements.speed?.addEventListener("click", cycleSpeed);
    elements.auto?.addEventListener("click", toggleAutoWaves);
    elements.autoMerge?.addEventListener("click", () => toggleDefenseAutomation("merge"));
    elements.autoUpgrade?.addEventListener("click", () => toggleDefenseAutomation("upgrade"));
    elements.pause?.addEventListener("click", togglePause);
    elements.exit?.addEventListener("click", () => restore());
    elements.nextWave?.addEventListener("click", startNextWave);
    elements.advance?.addEventListener("click", advanceTurn);
    elements.review?.addEventListener("click", manualReview);
    elements.skipFinale?.addEventListener("click", jumpToFinale);
    elements.upgrade?.addEventListener("click", upgradeSelected);
    elements.merge?.addEventListener("click", beginMerge);
    elements.sell?.addEventListener("click", sellSelected);
    elements.cancelMerge?.addEventListener("click", cancelMerge);
    elements.heroRoster?.addEventListener("click", onHeroClick);
    elements.mapHeroes?.addEventListener("click", onMapHeroClick);
    elements.heroDialogAction?.addEventListener("click", onHeroDialogAction);
    elements.heroDialogClose?.addEventListener("click", () => closeHeroDialog({ returnFocus: true }));
    elements.showSuggestion?.addEventListener("click", showSamRecommendation);
    elements.restart?.addEventListener("click", restart);
    elements.restore?.addEventListener("click", () => restore());
    elements.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      restore();
    });
    elements.dialog.addEventListener("close", () => {
      if (elements.dialog.open) return;
      if (state.phase !== "idle" && state.phase !== "restoring") restore({ silent: true });
    });
    document.addEventListener("click", onDocumentClick);
    window.addEventListener("keydown", onKeyDown, true);
    initialized = true;
    return true;
  }

  function onDocumentClick(event) {
    const trigger = event.target.closest?.("#startGoblinSiege, [data-magic='goblins']");
    if (!trigger || trigger.closest("#goblinSiegeDialog")) return;
    event.preventDefault();
    open(trigger);
  }

  function onKeyDown(event) {
    if (!isActive()) return;
    if (event.key === "Escape") {
      if (state.activeMapHero) {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeHeroDialog({ returnFocus: true });
      } else if (state.mergeSourceKey) {
        event.preventDefault();
        cancelMerge();
      } else {
        event.preventDefault();
        event.stopImmediatePropagation();
        restore();
      }
      return;
    }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName || "")) return;
    const index = event.key === "0" ? 9 : Number(event.key) - 1;
    if (Number.isInteger(index) && index >= 0 && index < DEFENSE_KEYS.length) {
      selectDefenseType(DEFENSE_KEYS[index]);
      event.preventDefault();
    }
  }

  function valueOf(object, names, fallback = 0) {
    for (const name of names) {
      const value = Number(object?.[name]);
      if (Number.isFinite(value)) return value;
    }
    return fallback;
  }

  function nameOf(definition, fallback) {
    return definition?.name || definition?.title || fallback;
  }

  function iconOf(definition, fallback = "◇") {
    return definition?.icon || definition?.glyph || fallback;
  }

  function placementOf(definition, type) {
    if (definition?.placement) return definition.placement === "lane" || definition.placement === "wall" ? "lane" : "site";
    return type === "termsWall" || type === "rateGate" ? "lane" : "site";
  }

  function laneCellMap() {
    const result = new Map();
    Object.entries(LANES).forEach(([lane, path]) => {
      path.forEach(([col, row]) => {
        const key = `${col}:${row}`;
        if (!result.has(key)) result.set(key, []);
        result.get(key).push(lane);
      });
    });
    return result;
  }

  function updateHud(force = false) {
    if (!elements || !isActive()) return;
    const now = performance.now();
    if (!force && state.lastHudAt && now - state.lastHudAt < 120) return;
    state.lastHudAt = now;
    const activeLogical = [...state.enemies.values()].reduce((sum, enemy) => sum + enemy.count, 0);
    const enemiesRemaining = state.queuedLogical + activeLogical;
    const integrity = Math.round(LANE_KEYS.reduce((sum, lane) => sum + state.laneHealth[lane], 0) / LANE_KEYS.length);
    if (elements.wave) elements.wave.textContent = `${Math.max(1, state.waveNumber)} / ${WAVE_COUNT}`;
    if (elements.chapter) elements.chapter.textContent = `${Math.max(1, state.chapter)} / ${CHAPTER_COUNT}`;
    if (elements.enemies) elements.enemies.textContent = String(enemiesRemaining);
    if (elements.integrity) elements.integrity.textContent = `${integrity}%`;
    if (elements.scraps) elements.scraps.textContent = String(Math.max(0, Math.floor(state.scraps)));
    if (elements.horde) {
      elements.horde.textContent = state.finaleActive
        ? "1,000 chasing Jason"
        : state.phase === "running"
          ? `${state.enemies.size} / ${MAX_ACTIVE_ENTITIES} packets`
          : "contained-ish";
    }
    if (elements.squadResolve) {
      const current = HERO_KEYS.reduce((sum, hero) => sum + state.heroResolve[hero], 0);
      const maximum = HERO_KEYS.reduce((sum, hero) => sum + HERO_RESOLVE_MAX[hero], 0);
      elements.squadResolve.textContent = `${Math.round((current / maximum) * 100)}%`;
    }
    if (elements.threadsHealth) elements.threadsHealth.textContent = `${Math.round(state.laneHealth.threads)}%`;
    if (elements.projectsHealth) elements.projectsHealth.textContent = `${Math.round(state.laneHealth.projects)}%`;
    if (elements.controlsHealth) elements.controlsHealth.textContent = `${Math.round(state.laneHealth.controls)}%`;
    if (elements.campaignProgress) {
      const progress = state.phase === "won" ? WAVE_COUNT : state.phase === "between" ? Math.max(0, state.waveNumber) : Math.max(0, state.waveNumber - 1);
      elements.campaignProgress.value = progress;
      elements.campaignProgress.setAttribute("aria-label", `Campaign progress, ${progress} of ${WAVE_COUNT} waves cleared`);
    }
    if (elements.speed) {
      elements.speed.textContent = state.reduced ? "Turn mode" : `Speed ${state.speed}x`;
      elements.speed.disabled = state.reduced;
      elements.speed.setAttribute("aria-label", state.reduced ? "Turn-based reduced-motion mode" : `Battle speed ${state.speed} times. Activate to change speed.`);
    }
    if (elements.auto) {
      elements.auto.textContent = `Auto waves: ${state.autoWaves ? "on" : "off"}`;
      elements.auto.setAttribute("aria-pressed", state.autoWaves ? "true" : "false");
      elements.auto.disabled = state.reduced;
    }
    if (elements.pause) {
      elements.pause.hidden = state.reduced;
      elements.pause.disabled = state.activeMapHero || (state.phase !== "running" && state.phase !== "paused");
      elements.pause.textContent = state.activeMapHero ? "Paused for dialogue" : state.phase === "paused" ? "Resume nonsense" : "Pause panic";
    }
    if (elements.advance) elements.advance.hidden = !(state.reduced && state.phase === "running");
    if (elements.nextWave) {
      elements.nextWave.hidden = state.phase !== "between";
      elements.nextWave.textContent = state.waveNumber === 0 ? "Start wave 1" : `Start wave ${Math.min(WAVE_COUNT, state.waveNumber + 1)}`;
    }
    if (elements.review) elements.review.disabled = state.phase !== "running" || state.enemies.size === 0;
    if (elements.skipFinale) elements.skipFinale.disabled = state.phase === "running" || state.waveNumber >= WAVE_COUNT;
    LANE_KEYS.forEach((lane) => {
      one(`.target-${lane}`, elements.dialog)?.classList.toggle("is-critical", state.laneHealth[lane] <= 30);
    });
    elements.dialog?.style.setProperty("--siege-integrity", `${integrity}%`);
    updateThreatSummary();
    updateInspector();
    updateHeroStatuses();
    updateAutomationControls();
    updateMapHeroes();
  }

  function threatByLane() {
    const threat = { threads: 0, projects: 0, controls: 0 };
    state.enemies.forEach((enemy) => {
      threat[enemy.laneName] += enemy.count * (0.35 + enemy.progress * 1.65) * Math.max(1, enemy.hp / Math.max(1, enemy.maxHp));
    });
    return threat;
  }

  function updateThreatSummary() {
    if (!elements?.threatSummary) return;
    const threat = threatByLane();
    const lane = LANE_KEYS.reduce((best, current) => threat[current] > threat[best] ? current : best, "threads");
    state.guideLane = lane;
    const active = state.enemies.size;
    const text = active
      ? `${nameOf(goblinDefinition(state.enemies.values().next().value?.type), "Goblin")} paperwork detected. ${LANE_LABELS[lane]} has the highest threat across ${active} active packets.`
      : state.phase === "between"
        ? "Intermission. Merge, upgrade, build, or simply look managerial."
        : "No active goblins. Suspicious.";
    if (text !== state.lastThreatText) {
      elements.threatSummary.textContent = text;
      state.lastThreatText = text;
    }
  }

  function nextWaveNumber() {
    if (state.phase === "running" || state.phase === "paused") return state.waveNumber;
    return state.waveNumber === 0 ? 1 : Math.min(WAVE_COUNT + 1, state.waveNumber + 1);
  }

  function predictNextWave(number) {
    const spec = waveSpec(number);
    if (!spec) return null;
    const laneScores = { threads: 0, projects: 0, controls: 0 };
    const flags = { armor: false, fast: false, stealth: false, support: false, dense: spec.logicalTotal >= 18, boss: false };
    spec.packets.forEach((packet, index) => {
      const definition = goblinDefinition(packet.type) || {};
      const lane = packet.lane || (definition.lane === "random" ? deterministicLaneFor(number, index, packet.type) : definition.lane) || "projects";
      const pressure = packet.count * (1 + valueOf(definition, ["hp", "health"], 4) / 12);
      laneScores[lane] += pressure;
      flags.armor ||= valueOf(definition, ["armor"], 0) > 0;
      flags.fast ||= valueOf(definition, ["speed"], 0) >= 0.078;
      flags.stealth ||= Boolean(definition.stealth);
      flags.support ||= Boolean(definition.heals || definition.auraArmor || definition.auraSpeed);
      flags.boss ||= Boolean(definition.boss);
    });
    const weakestLane = LANE_KEYS.reduce((best, lane) => state.laneHealth[lane] < state.laneHealth[best] ? lane : best, "threads");
    const threatLane = LANE_KEYS.reduce((best, lane) => laneScores[lane] > laneScores[best] ? lane : best, "threads");
    const lane = state.laneHealth[weakestLane] + 12 < state.laneHealth[threatLane] ? weakestLane : threatLane;
    return { spec, lane, laneScores, flags };
  }

  function chooseSamDefense(prediction) {
    const siteFull = defenseCount("site") >= MAX_SITE_DEFENSES;
    const laneFull = defenseCount("lane") >= MAX_LANE_DEFENSES;
    if (siteFull && laneFull) return null;
    const laneWalls = [...state.defenses.values()].filter((defense) => defense.placement === "lane" && (defense.cell.dataset.lanes || "").split(" ").includes(prediction.lane));
    if (siteFull) return { type: prediction.spec.number >= 6 ? "rateGate" : "termsWall", reason: "tower zoning is full, so the remaining capacity belongs to a wall" };
    if (laneFull) return { type: prediction.flags.boss || prediction.flags.armor ? "ballista" : "zapper", reason: "wall zoning is full, so Sam has moved the memo to an open tower site" };
    if (!laneWalls.length || state.laneHealth[prediction.lane] < 86) {
      return { type: prediction.spec.number >= 6 ? "rateGate" : "termsWall", reason: `${LANE_LABELS[prediction.lane]} has no respectable paperwork barricade` };
    }
    if (prediction.flags.stealth) return { type: "docs", reason: "the next wave contains requirements that become visible near documentation" };
    if (prediction.flags.boss || prediction.flags.armor) return { type: "ballista", reason: "clipboard armor responds best to one painfully specific prompt" };
    if (prediction.flags.support) return { type: "captcha", reason: "support goblins need to identify every square containing another goblin" };
    if (prediction.flags.dense) return { type: "mortar", reason: "the next wave has enough paperwork to justify an area disagreement" };
    if (prediction.flags.fast) return { type: "fan", reason: "scope creepers are fast and the context window blows them backward" };
    if (defenseCount("site") >= 4 && state.scraps >= valueOf(defenseDefinition("coffee"), ["cost"], 85)) return { type: "coffee", reason: "four towers now qualify for a support beverage" };
    return { type: "zapper", reason: "rapid rejected punctuation covers the busiest lane without a meeting" };
  }

  function chooseSamCell(type, prediction) {
    const definition = defenseDefinition(type);
    if (!definition) return null;
    const placement = placementOf(definition, type);
    const cells = all(".siege-cell", elements.grid).filter((cell) => !cell.disabled && cell.dataset.terrain === placement && !state.defenses.has(cell.dataset.key));
    if (!cells.length) return null;
    if (placement === "lane") {
      return cells.sort((a, b) => {
        const aLanes = (a.dataset.lanes || "").split(" ");
        const bLanes = (b.dataset.lanes || "").split(" ");
        const aScore = (aLanes.includes(prediction.lane) ? 0 : 100) + Math.abs(Number(a.dataset.col) - 6);
        const bScore = (bLanes.includes(prediction.lane) ? 0 : 100) + Math.abs(Number(b.dataset.col) - 6);
        return aScore - bScore || a.dataset.key.localeCompare(b.dataset.key);
      })[0];
    }
    const path = LANES[prediction.lane];
    return cells.sort((a, b) => {
      const score = (cell) => {
        const col = Number(cell.dataset.col);
        const row = Number(cell.dataset.row);
        const distance = Math.min(...path.map(([pathCol, pathRow]) => (pathCol - col) ** 2 + (pathRow - row) ** 2));
        return distance + Math.abs(col - 6) * 0.08 + (col < 3 ? 4 : 0);
      };
      return score(a) - score(b) || a.dataset.key.localeCompare(b.dataset.key);
    })[0];
  }

  function clearSamRecommendation() {
    all("[data-tower].is-recommended", elements?.tray || document).forEach((button) => {
      button.classList.remove("is-recommended");
      button.removeAttribute("data-sam-recommended");
      button.removeAttribute("aria-describedby");
    });
    all(".siege-cell.is-recommended, .siege-cell[data-sam-base-label]", elements?.grid || document).forEach((cell) => {
      cell.classList.remove("is-recommended");
      if (cell.dataset.samBaseLabel) {
        cell.setAttribute("aria-label", cell.dataset.samBaseLabel);
        delete cell.dataset.samBaseLabel;
      }
    });
    state.samRecommendation = null;
    if (elements?.samSuggestion) elements.samSuggestion.hidden = true;
  }

  function refreshSamRecommendation(number, options = {}) {
    if (!elements?.samSuggestion || state.phase !== "between") return;
    const previousKey = state.samRecommendation ? `${state.samRecommendation.wave}:${state.samRecommendation.type}:${state.samRecommendation.cellKey}` : "";
    clearSamRecommendation();
    if (number < 1 || number > SAM_GUIDANCE_WAVES || (defenseCount("site") >= MAX_SITE_DEFENSES && defenseCount("lane") >= MAX_LANE_DEFENSES)) return;
    const prediction = predictNextWave(number);
    const choice = prediction && chooseSamDefense(prediction);
    const cell = choice && chooseSamCell(choice.type, prediction);
    const definition = choice && defenseDefinition(choice.type);
    if (!prediction || !choice || !cell || !definition) return;
    const cost = Math.round(valueOf(definition, ["cost"], 25));
    const affordable = state.scraps >= cost;
    const legalLanes = (cell.dataset.lanes || "").split(" ").filter((lane) => LANE_KEYS.includes(lane));
    const recommendationLane = placementOf(definition, choice.type) === "lane" && !legalLanes.includes(prediction.lane)
      ? legalLanes.reduce((best, lane) => state.laneHealth[lane] < state.laneHealth[best] ? lane : best, legalLanes[0])
      : prediction.lane;
    const reason = recommendationLane === prediction.lane
      ? choice.reason
      : `${LANE_LABELS[prediction.lane]} is fully barricaded, so this is the next legal wall post`;
    state.samRecommendation = { wave: number, type: choice.type, cellKey: cell.dataset.key, lane: recommendationLane };
    const button = one(`[data-tower="${choice.type}"]`, elements.tray);
    button?.classList.add("is-recommended");
    button?.setAttribute("data-sam-recommended", `Wave ${number}`);
    button?.setAttribute("aria-describedby", "siegeSamSuggestionText");
    cell.classList.add("is-recommended");
    cell.dataset.samBaseLabel = cell.getAttribute("aria-label") || "Defense site";
    cell.setAttribute("aria-label", `${cell.dataset.samBaseLabel}. Sam recommends this square for wave ${number}.`);
    elements.samSuggestion.hidden = false;
    if (elements.samSuggestionText) {
      elements.samSuggestionText.textContent = `Wave ${number}: ${affordable ? "Build" : "Save for"} ${nameOf(definition, choice.type)} (${cost}) at ${LANE_LABELS[recommendationLane]}, because ${reason}.`;
    }
    const nextKey = `${number}:${choice.type}:${cell.dataset.key}`;
    if (options.speak || (previousKey && previousKey !== nextKey)) announce(`Sam recommends ${nameOf(definition, choice.type)} for wave ${number}. ${affordable ? "It is affordable now." : `Save until you have ${cost} tokens.`}`);
  }

  function showSamRecommendation() {
    const recommendation = state.samRecommendation;
    if (!recommendation || state.phase !== "between") return;
    selectDefenseType(recommendation.type);
    const cell = one(`.siege-cell[data-key="${recommendation.cellKey}"]`, elements.grid);
    if (!cell) return;
    setGridFocus(cell);
    cell.focus();
    cell.scrollIntoView({ block: "nearest", inline: "center", behavior: state.reduced ? "instant" : "smooth" });
    announce(`Sam's recommended square is focused. Activate it to build the selected defense.`);
  }

  function snapshotHost() {
    state.threadSnapshots = all(".thread-slot").map((slot) => {
      const dog = one(".runaway-dog", slot);
      const label = dog ? one(".dog-label", dog) : null;
      return {
        slot,
        dog,
        label,
        slotClass: slot.className,
        slotStyle: slot.getAttribute("style"),
        slotHidden: slot.hidden,
        slotAriaHidden: slot.getAttribute("aria-hidden"),
        slotInert: slot.inert,
        dogClass: dog?.className || "",
        dogStyle: dog?.getAttribute("style") ?? null,
        labelText: label?.textContent || "Open",
        captured: false,
      };
    });
    state.projectSnapshots = all(".project-card").map((card) => ({
      card,
      className: card.className,
      style: card.getAttribute("style"),
      ariaLabel: card.getAttribute("aria-label"),
    }));
    state.projectSnapshots.forEach(({ card }) => state.projectDamage.set(card, 0));
  }

  function normalizeDogs() {
    core().settleRunawayDogs?.();
    all(".runaway-dog").forEach((dog) => {
      dog.classList.remove("is-running", "is-caught", "is-tired", "is-startled", "is-goblin-captured");
      dog.removeAttribute("style");
      one(".dog-sprite", dog)?.removeAttribute("style");
      const label = one(".dog-label", dog);
      if (label) label.textContent = "Open";
    });
  }

  function prepareDogs() {
    state.threadSnapshots.forEach((snapshot) => {
      if (snapshot.label) snapshot.label.textContent = "Guard";
    });
  }

  function open(source) {
    if (!init() || isActive()) return;
    if (!campaignModule()) {
      toast("Goblin campaign misplaced.", "The local campaign file did not arrive; no data was requested from anywhere else.", "♟", 4500);
      return;
    }
    sessionEpoch += 1;
    state = freshState(sessionEpoch);
    state.runSeed = createRunSeed();
    const firstWaveDelay = BATTLE_AUTO_START_MIN_MS
      + (state.runSeed % (BATTLE_AUTO_START_MAX_MS - BATTLE_AUTO_START_MIN_MS + 1));
    state.phase = "opening";
    state.reduced = prefersReducedMotion();
    state.autoWaves = !state.reduced;
    state.previousFocus = focusableSource(source);
    state.previousView = one("[data-view-panel]:not([hidden])")?.dataset.viewPanel || "home";
    setView("projects", source);
    normalizeDogs();
    snapshotHost();
    prepareDogs();
    state.cageSnapshot = elements.cage ? [...elements.cage.childNodes].map((node) => node.cloneNode(true)) : [];
    buildGrid();
    resetResult();
    selectDefenseType("zapper");
    elements.entities.setAttribute("aria-hidden", "true");
    elements.entities.replaceChildren();
    elements.canvas?.setAttribute("aria-hidden", "true");
    const shell = appShell();
    if (shell) {
      state.appWasInert = shell.inert;
      state.appAriaHidden = shell.getAttribute("aria-hidden");
      shell.inert = true;
      shell.setAttribute("aria-hidden", "true");
      shell.classList.add("is-goblinized");
    }
    document.body.classList.add("goblin-siege-active");
    elements.dialog.hidden = false;
    if (typeof elements.dialog.showModal === "function" && !elements.dialog.open) {
      try {
        elements.dialog.showModal();
      } catch {
        elements.dialog.setAttribute("open", "");
      }
    } else {
      elements.dialog.setAttribute("open", "");
    }
    state.phase = "between";
    updateHud(true);
    guide("Sam", "Build before wave one. The goblins have mistaken confidence for a security badge.");
    refreshSamRecommendation(1, { speak: true });
    toast("One hundred waves have entered the roadmap.", "The fictional squad requests towers, walls, and one legally distinct snack.", "♟", 4800);
    announce(state.autoWaves
      ? `Goblin campaign ready. Auto waves are on. Wave one starts in about ${Math.ceil(firstWaveDelay / 1000)} seconds; place a defense or start it now.`
      : "Goblin campaign ready in turn mode. Choose a defense, place it on the grid, then start wave one when ready.");
    schedule(() => (firstGridCell() || elements.nextWave)?.focus(), 80);
    if (state.autoWaves) queueAutomaticWave(firstWaveDelay);
    window.dispatchEvent(new CustomEvent("unstable:goblin-open"));
  }

  function buildGrid() {
    elements.grid.replaceChildren();
    const laneCells = laneCellMap();
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const key = `${col}:${row}`;
        const lanes = laneCells.get(key) || [];
        const heroPost = HERO_POSTS[key] || "";
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = `siege-cell${lanes.length ? " is-path" : ""}${heroPost ? " is-hero-post" : ""}`;
        cell.dataset.key = key;
        cell.dataset.col = String(col);
        cell.dataset.row = String(row);
        cell.dataset.terrain = lanes.length ? "lane" : "site";
        cell.dataset.lanes = lanes.join(" ");
        cell.style.setProperty("--grid-col", String(col + 1));
        cell.style.setProperty("--grid-row", String(row + 1));
        cell.tabIndex = -1;
        cell.disabled = Boolean(heroPost);
        cell.setAttribute("aria-label", heroPost || (lanes.length
          ? `Empty wall site on ${lanes.map((lane) => LANE_LABELS[lane]).join(" and ")}, column ${col + 1}, row ${row + 1}`
          : `Empty tower site at column ${col + 1}, row ${row + 1}`));
        elements.grid.append(cell);
      }
    }
    const first = firstGridCell();
    if (first) first.tabIndex = 0;
  }

  function firstGridCell() {
    return one(".siege-cell:not(:disabled)", elements.grid);
  }

  function onGridClick(event) {
    const cell = event.target.closest?.(".siege-cell");
    if (!cell || !elements.grid.contains(cell)) return;
    setGridFocus(cell);
    activateCell(cell);
  }

  function setGridFocus(cell) {
    all(".siege-cell", elements.grid).forEach((candidate) => {
      candidate.tabIndex = candidate === cell ? 0 : -1;
    });
  }

  function onGridKeyDown(event) {
    const cell = event.target.closest?.(".siege-cell");
    if (!cell) return;
    const directions = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    let col = Number(cell.dataset.col);
    let row = Number(cell.dataset.row);
    let candidate = null;
    do {
      const nextCol = clamp(col + direction[0], 0, COLS - 1);
      const nextRow = clamp(row + direction[1], 0, ROWS - 1);
      if (nextCol === col && nextRow === row) return;
      col = nextCol;
      row = nextRow;
      candidate = one(`.siege-cell[data-col="${col}"][data-row="${row}"]`, elements.grid);
    } while (candidate?.disabled);
    if (!candidate) return;
    setGridFocus(candidate);
    candidate.focus();
    candidate.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }

  function activateCell(cell) {
    if (cell.disabled) return;
    const key = cell.dataset.key;
    const existing = state.defenses.get(key);
    if (existing) {
      if (state.mergeSourceKey && state.mergeSourceKey !== key) completeMerge(key);
      else inspectDefense(key);
      return;
    }
    if (state.mergeSourceKey) {
      announce("A merge requires an occupied twin square. Empty real estate has been excused.");
      return;
    }
    placeDefense(cell);
  }

  function onTrayClick(event) {
    const button = event.target.closest?.("[data-tower]");
    if (!button || !elements.tray?.contains(button)) return;
    selectDefenseType(button.dataset.tower);
  }

  function selectDefenseType(type) {
    const definition = defenseDefinition(type);
    if (!definition) return;
    cancelMerge({ silent: true });
    state.selectedType = type;
    all("[data-tower]", elements.tray || document).forEach((button) => {
      const selected = button.dataset.tower === type;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    announce(`${nameOf(definition, type)} selected. Cost ${Math.round(valueOf(definition, ["cost"], 25))} tokens. ${placementOf(definition, type) === "lane" ? "Place it on a goblin lane." : "Place it off the lanes."}`);
  }

  function effectiveDefenseStats(definition, level) {
    const campaignStats = campaignModule()?.api?.getDefenseStats?.(
      DEFENSE_KEYS.find((type) => defenseDefinition(type) === definition),
      level,
    );
    const source = campaignStats || definition;
    const step = Math.max(0, level - 1);
    const wall = placementOf(definition, "") === "lane" || valueOf(definition, ["health", "hp"], 0) > 0;
    return {
      damage: valueOf(source, ["damage", "power"], wall ? 0 : 1),
      range: valueOf(source, ["range"], 2.7),
      cooldown: Math.max(0.16, valueOf(source, ["cooldown", "fireRate"], 0.9)),
      splash: valueOf(source, ["splash", "splashDamage"], 0),
      splashRadius: valueOf(source, ["splashRadius"], 1.15) * (1 + step * 0.06),
      slow: valueOf(source, ["slow"], 0),
      slowFor: valueOf(source, ["slowFor", "slowDuration"], 1.6),
      knockback: valueOf(source, ["knockback", "push"], 0),
      aura: valueOf(source, ["aura", "auraRange", "range"], 0),
      health: Math.round(valueOf(source, ["health", "hp"], wall ? 60 : 0)),
      thorns: valueOf(source, ["thorns", "returnDamage", "reflect"], 0) * (1 + step * 0.18),
      stun: valueOf(source, ["stun"], 0),
      income: valueOf(source, ["income"], 0),
    };
  }

  function defenseCount(placement) {
    return [...state.defenses.values()].filter((defense) => defense.placement === placement).length;
  }

  function placeDefense(cell) {
    if (!isActive() || cell.disabled || state.phase === "won" || state.phase === "lost") return;
    const type = state.selectedType;
    const definition = defenseDefinition(type);
    if (!definition) return;
    const placement = placementOf(definition, type);
    if (cell.dataset.terrain !== placement) {
      const message = placement === "lane"
        ? `${nameOf(definition, type)} is a wall and only fits on a glowing goblin lane.`
        : `${nameOf(definition, type)} needs an office square away from goblin traffic.`;
      toast("Zoning disagrees.", message, "§");
      announce(message);
      return;
    }
    const limit = placement === "lane" ? MAX_LANE_DEFENSES : MAX_SITE_DEFENSES;
    if (defenseCount(placement) >= limit) {
      toast("Zoning limit reached.", `Only ${limit} ${placement === "lane" ? "walls" : "towers"} fit in this extremely local district.`, "§");
      return;
    }
    const cost = Math.round(valueOf(definition, ["cost"], 25));
    if (state.scraps < cost) {
      toast("Not enough loose tokens.", `${nameOf(definition, type)} costs ${cost}. The budget is hiding under a goblin.`, "¢");
      return;
    }
    state.scraps -= cost;
    const stats = effectiveDefenseStats(definition, 1);
    const defense = {
      key: cell.dataset.key,
      type,
      definition,
      placement,
      level: 1,
      signature: false,
      spent: cost,
      col: Number(cell.dataset.col),
      row: Number(cell.dataset.row),
      cell,
      stats,
      hp: stats.health,
      maxHp: stats.health,
      nextShotAt: state.simTime,
      fireUntil: 0,
      kills: 0,
    };
    state.defenses.set(defense.key, defense);
    renderDefense(defense);
    inspectDefense(defense.key);
    if (!state.firstTowerAwarded) {
      state.firstTowerAwarded = true;
      awardBadge("goblin-zoning-permit", "Goblin Zoning Permit", "Placed one defense without consulting the goblin planning commission.", iconOf(definition));
    }
    burstFrom(cell, { count: 9, characters: [iconOf(definition), "✦", "·"], distance: 60 });
    toast(`${nameOf(definition, type)} deployed.`, placement === "lane" ? "It has begun reading the lane terms aloud." : "A tiny hard hat has been issued.", iconOf(definition), 2200);
    updateHud(true);
    refreshSamRecommendation(nextWaveNumber());
  }

  function renderDefense(defense) {
    const cell = defense.cell;
    delete cell.dataset.samBaseLabel;
    const pathClass = cell.dataset.terrain === "lane" ? " is-path" : "";
    cell.className = `siege-cell${pathClass} has-tower tower-${defense.type}${defense.placement === "lane" ? " is-wall" : ""}${defense.signature ? " is-signature" : ""}`;
    cell.dataset.level = String(defense.level);
    cell.dataset.towerPlaced = defense.type;
    const sprite = document.createElement("span");
    sprite.className = "tower-sprite";
    sprite.setAttribute("aria-hidden", "true");
    sprite.textContent = iconOf(defense.definition);
    const label = document.createElement("small");
    label.textContent = `${nameOf(defense.definition, defense.type)} L${defense.level}`;
    cell.replaceChildren(sprite, label);
    cell.setAttribute("aria-label", `${nameOf(defense.definition, defense.type)}, level ${defense.level}${defense.signature ? " signature" : ""}, at column ${defense.col + 1}, row ${defense.row + 1}. Activate to inspect${state.mergeSourceKey ? " or merge" : ""}.`);
    if (defense.placement === "lane") {
      cell.style.setProperty("--wall-health", `${defense.maxHp ? (defense.hp / defense.maxHp) * 100 : 0}%`);
    }
  }

  function inspectDefense(key) {
    const defense = state.defenses.get(key);
    if (!defense) return;
    state.selectedKey = key;
    state.defenses.forEach((item) => {
      const selected = item.key === key;
      item.cell.classList.toggle("is-inspected", selected);
      item.cell.classList.toggle("is-selected-defense", selected);
    });
    if (elements.inspector) elements.inspector.hidden = false;
    updateInspector();
  }

  function canReconfigure() {
    return state.phase === "between" || state.phase === "paused";
  }

  function upgradeCost(defense) {
    return campaignModule()?.api?.upgradeCost?.(defense.type, defense.level)
      || Math.round(valueOf(defense.definition, ["cost"], 25) * (0.55 + defense.level * 0.48));
  }

  function updateInspector() {
    if (!elements?.inspector) return;
    const defense = state.defenses.get(state.selectedKey);
    if (!defense) {
      elements.inspector.hidden = true;
      return;
    }
    elements.inspector.hidden = false;
    const stats = defense.stats;
    const cost = upgradeCost(defense);
    if (elements.inspectorName) elements.inspectorName.textContent = `${nameOf(defense.definition, defense.type)} · L${defense.level}${defense.signature ? " SIGNATURE" : ""}`;
    if (elements.inspectorStats) {
      elements.inspectorStats.textContent = defense.placement === "lane"
        ? `${Math.ceil(defense.hp)} / ${defense.maxHp} wall resolve · ${stats.thorns.toFixed(1)} return review · ${defense.kills} packet credits`
        : `${stats.damage.toFixed(1)} review · ${stats.range.toFixed(1)} range · ${stats.cooldown.toFixed(2)}s cadence · ${defense.kills} packet credits`;
    }
    if (elements.upgrade) {
      elements.upgrade.textContent = defense.level >= 4 ? "L4 signature max" : `Upgrade · ${cost}`;
      elements.upgrade.disabled = !canReconfigure() || defense.level >= 4 || state.scraps < cost || Boolean(state.mergeSourceKey);
    }
    if (elements.merge) {
      elements.merge.textContent = state.mergeSourceKey === defense.key ? "Choose matching twin" : "Merge matching twin";
      elements.merge.disabled = !canReconfigure() || defense.level >= 4 || (state.mergeSourceKey && state.mergeSourceKey !== defense.key);
    }
    if (elements.sell) elements.sell.disabled = !canReconfigure() || Boolean(state.mergeSourceKey);
    if (elements.cancelMerge) elements.cancelMerge.hidden = !state.mergeSourceKey;
  }

  function upgradeSelected() {
    const defense = state.defenses.get(state.selectedKey);
    if (!upgradeDefense(defense)) return;
    updateHud(true);
    refreshSamRecommendation(nextWaveNumber());
  }

  function upgradeDefense(defense, options = {}) {
    const { automatic = false } = options;
    if (!defense || !canReconfigure() || defense.level >= 4 || state.mergeSourceKey) return false;
    const cost = upgradeCost(defense);
    if (state.scraps < cost) return false;
    state.scraps -= cost;
    defense.spent += cost;
    const healthRatio = defense.maxHp ? defense.hp / defense.maxHp : 1;
    defense.level += 1;
    defense.signature = defense.level >= 4;
    defense.stats = effectiveDefenseStats(defense.definition, defense.level);
    defense.maxHp = defense.stats.health;
    defense.hp = defense.maxHp ? Math.min(defense.maxHp, Math.max(1, Math.round(defense.maxHp * healthRatio + defense.maxHp * 0.18))) : 0;
    renderDefense(defense);
    if (!automatic) {
      burstFrom(defense.cell, { count: 13, characters: ["L" + defense.level, "✦", iconOf(defense.definition)], distance: 72 });
      toast(`${nameOf(defense.definition, defense.type)} promoted to L${defense.level}.`, defense.signature ? "It now has a signature move and an alarming email footer." : "No salary adjustment was detected.", iconOf(defense.definition));
    }
    return true;
  }

  function beginMerge() {
    const defense = state.defenses.get(state.selectedKey);
    if (!defense || !canReconfigure() || defense.level >= 4) return;
    state.mergeSourceKey = defense.key;
    defense.cell.classList.add("is-merge-source");
    all(".siege-cell", elements.grid).forEach((cell) => {
      const candidate = state.defenses.get(cell.dataset.key);
      cell.classList.toggle("is-merge-target", Boolean(candidate && candidate.key !== defense.key && candidate.type === defense.type && candidate.level === defense.level));
    });
    updateInspector();
    announce(`Merge armed for ${nameOf(defense.definition, defense.type)} level ${defense.level}. Move to another matching level ${defense.level} defense and activate it. Escape cancels.`);
  }

  function completeMerge(targetKey) {
    if (!canReconfigure()) {
      cancelMerge({ silent: true });
      announce("Merges are available during intermissions or while paused.");
      return;
    }
    const source = state.defenses.get(state.mergeSourceKey);
    const target = state.defenses.get(targetKey);
    if (!source || !target || source.key === target.key || source.type !== target.type || source.level !== target.level || source.level >= 4) {
      announce("Merge declined. Choose a different defense with the same type and level.");
      return;
    }
    state.mergeSourceKey = null;
    if (!mergeDefenses(source, target)) return;
    state.selectedKey = target.key;
    inspectDefense(target.key);
    target.cell.focus();
    target.cell.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    updateHud(true);
    refreshSamRecommendation(nextWaveNumber());
  }

  function mergeDefenses(source, target, options = {}) {
    const { automatic = false } = options;
    if (!source || !target || source.key === target.key || source.type !== target.type || source.level !== target.level || source.level >= 4) return false;
    if (!canReconfigure()) return false;
    const sourceCell = source.cell;
    state.defenses.delete(source.key);
    clearDefenseCell(sourceCell);
    target.level += 1;
    target.signature = target.level >= 4;
    target.spent += source.spent;
    target.kills += source.kills;
    target.stats = effectiveDefenseStats(target.definition, target.level);
    target.maxHp = target.stats.health;
    target.hp = target.maxHp;
    target.nextShotAt = state.simTime;
    if (state.selectedKey === source.key) state.selectedKey = target.key;
    clearMergeClasses();
    renderDefense(target);
    if (!automatic) {
      burstFrom(target.cell, { count: 20, characters: ["MERGE", "✦", iconOf(target.definition)], distance: 105 });
      toast("Two defenses became one much louder defense.", `${nameOf(target.definition, target.type)} is now L${target.level}${target.signature ? " signature" : ""}.`, "⇉", 3300);
    }
    return true;
  }

  function sellSelected() {
    const defense = state.defenses.get(state.selectedKey);
    if (!defense || !canReconfigure() || state.mergeSourceKey) return;
    const refund = Math.max(1, Math.floor(defense.spent * 0.6));
    state.scraps += refund;
    state.defenses.delete(defense.key);
    clearDefenseCell(defense.cell);
    state.selectedKey = null;
    if (elements.inspector) elements.inspector.hidden = true;
    setGridFocus(defense.cell);
    defense.cell.focus();
    defense.cell.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    toast(`${nameOf(defense.definition, defense.type)} sold for snacks.`, `${refund} tokens returned with suspicious bite marks.`, "¢");
    updateHud(true);
    refreshSamRecommendation(nextWaveNumber());
  }

  function clearDefenseCell(cell) {
    const path = cell.dataset.terrain === "lane";
    cell.className = `siege-cell${path ? " is-path" : ""}`;
    cell.replaceChildren();
    delete cell.dataset.level;
    delete cell.dataset.towerPlaced;
    delete cell.dataset.samBaseLabel;
    cell.style.removeProperty("--wall-health");
    const lanes = (cell.dataset.lanes || "").split(" ").filter(Boolean);
    cell.setAttribute("aria-label", path
      ? `Empty wall site on ${lanes.map((lane) => LANE_LABELS[lane]).join(" and ")}, column ${Number(cell.dataset.col) + 1}, row ${Number(cell.dataset.row) + 1}`
      : `Empty tower site at column ${Number(cell.dataset.col) + 1}, row ${Number(cell.dataset.row) + 1}`);
  }

  function clearMergeClasses() {
    all(".siege-cell", elements.grid).forEach((cell) => cell.classList.remove("is-merge-source", "is-merge-target"));
  }

  function cancelMerge(options = {}) {
    if (!state.mergeSourceKey) return;
    state.mergeSourceKey = null;
    clearMergeClasses();
    updateInspector();
    if (!options.silent) announce("Merge cancelled. Both defenses are pretending this never happened.");
  }

  function cycleSpeed() {
    if (!isActive() || state.reduced) return;
    const index = SPEEDS.indexOf(state.speed);
    state.speed = SPEEDS[(index + 1) % SPEEDS.length];
    updateHud(true);
    announce(`Battle speed set to ${state.speed} times.`);
  }

  function toggleAutoWaves() {
    if (!isActive() || state.reduced) return;
    state.autoWaves = !state.autoWaves;
    updateHud(true);
    announce(`Automatic waves ${state.autoWaves ? "enabled" : "disabled"}.`);
    if (state.autoWaves && state.phase === "between") queueAutomaticWave(700);
  }

  function queueAutomaticWave(delay = 1150) {
    schedule(() => {
      if (!state.autoWaves || state.phase !== "between" || !elements.dialog?.open) return;
      if (state.activeMapHero) {
        queueAutomaticWave(700);
        return;
      }
      startNextWave();
    }, delay, "wave");
  }

  function toggleDefenseAutomation(kind) {
    if (!isActive() || state.automationBusy) return;
    const key = kind === "merge" ? "autoMerge" : "autoUpgrade";
    state[key] = !state[key];
    state.automationSummary = `${kind === "merge" ? "Auto-merge" : "Auto-upgrade"} ${state[key] ? "armed" : "disarmed"}. ${state.phase === "between" ? "Intermission review complete." : "Changes wait for the next intermission."}`;
    updateAutomationControls();
    announce(`${kind === "merge" ? "Automatic merging" : "Automatic upgrading"} ${state[key] ? "enabled" : "disabled"}.${state[key] && state.phase !== "between" ? " It will run at the next intermission." : ""}`);
    if (state[key] && state.phase === "between") runIntermissionAutomation("toggle");
  }

  function updateAutomationControls() {
    if (!elements) return;
    if (elements.autoMerge) {
      elements.autoMerge.textContent = `Auto-merge: ${state.autoMerge ? "on" : "off"}`;
      elements.autoMerge.setAttribute("aria-pressed", state.autoMerge ? "true" : "false");
      elements.autoMerge.disabled = state.automationBusy;
    }
    if (elements.autoUpgrade) {
      elements.autoUpgrade.textContent = `Auto-upgrade: ${state.autoUpgrade ? "on · spending tokens" : "off · spends tokens"}`;
      elements.autoUpgrade.setAttribute("aria-pressed", state.autoUpgrade ? "true" : "false");
      elements.autoUpgrade.disabled = state.automationBusy;
    }
    if (elements.automationStatus) {
      const capacity = `Towers ${defenseCount("site")}/${MAX_SITE_DEFENSES} · Walls ${defenseCount("lane")}/${MAX_LANE_DEFENSES}`;
      const text = `${state.automationSummary} ${capacity}.`;
      if (elements.automationStatus.textContent !== text) elements.automationStatus.textContent = text;
    }
  }

  function automaticMergePair() {
    const candidates = [...state.defenses.values()]
      .filter((defense) => defense.level < 4)
      .sort((a, b) => a.type.localeCompare(b.type) || a.level - b.level || b.kills - a.kills || a.key.localeCompare(b.key));
    for (let index = 0; index < candidates.length - 1; index += 1) {
      const first = candidates[index];
      const second = candidates[index + 1];
      if (first.type !== second.type || first.level !== second.level) continue;
      if (first.key === state.selectedKey) return { source: second, target: first };
      if (second.key === state.selectedKey) return { source: first, target: second };
      const target = first.kills > second.kills || (first.kills === second.kills && first.key.localeCompare(second.key) < 0) ? first : second;
      return { source: target === first ? second : first, target };
    }
    return null;
  }

  function automaticUpgradeCandidate(reserve) {
    return [...state.defenses.values()]
      .filter((defense) => defense.level < 4 && upgradeCost(defense) <= state.scraps - reserve)
      .sort((a, b) => a.level - b.level || b.kills - a.kills || upgradeCost(a) - upgradeCost(b) || a.key.localeCompare(b.key))[0] || null;
  }

  function runIntermissionAutomation(reason = "intermission") {
    if (state.phase !== "between" || state.automationBusy || (!state.autoMerge && !state.autoUpgrade)) return;
    if (state.mergeSourceKey) {
      state.automationSummary = "Automation is waiting for the hand-armed merge to be resolved.";
      updateAutomationControls();
      return;
    }
    state.automationBusy = true;
    const selectedBefore = state.selectedKey;
    let merges = 0;
    let upgrades = 0;
    let spent = 0;
    const operationLimit = (MAX_SITE_DEFENSES + MAX_LANE_DEFENSES) * 4;
    if (state.autoMerge) {
      while (merges < operationLimit) {
        const pair = automaticMergePair();
        if (!pair || !mergeDefenses(pair.source, pair.target, { automatic: true })) break;
        merges += 1;
      }
    }
    if (state.autoUpgrade) {
      const reserve = nextWaveNumber() <= SAM_GUIDANCE_WAVES ? 30 : 0;
      while (upgrades < AUTOMATION_UPGRADE_LIMIT && merges + upgrades < operationLimit) {
        const candidate = automaticUpgradeCandidate(reserve);
        if (!candidate) break;
        const cost = upgradeCost(candidate);
        if (!upgradeDefense(candidate, { automatic: true })) break;
        spent += cost;
        upgrades += 1;
      }
    }
    if (selectedBefore && state.defenses.has(selectedBefore)) state.selectedKey = selectedBefore;
    else if (state.selectedKey && !state.defenses.has(state.selectedKey)) state.selectedKey = null;
    state.automationBusy = false;
    const actionBits = [];
    if (merges) actionBits.push(`${merges} free ${merges === 1 ? "merge" : "merges"}`);
    if (upgrades) actionBits.push(`${upgrades} ${upgrades === 1 ? "upgrade" : "upgrades"} for ${spent} tokens`);
    state.automationSummary = actionBits.length
      ? `Automation filed ${actionBits.join(" and ")}.`
      : `Automation reviewed the defenses and changed nothing${reason === "toggle" ? " yet" : ""}.`;
    refreshSamRecommendation(nextWaveNumber());
    updateHud(true);
    if (actionBits.length) {
      toast("The towers completed their own paperwork.", `${actionBits.join(" · ")}. Merge ran before upgrade.`, "⇉", 3000);
      announce(`${state.automationSummary} Sam has recomputed the next-wave suggestion.`);
    }
  }

  function resetResult() {
    elements.dialog.classList.remove("siege-won", "siege-lost", "is-breached", "is-tibo-warning", "is-horde-wave");
    all("[data-map-hero]", elements.mapHeroes || document).forEach((button) => button.classList.remove("is-intercepting"));
    all(".siege-header, .siege-command-strip, .siege-layout", elements.dialog).forEach((section) => {
      section.inert = false;
      section.removeAttribute("aria-hidden");
    });
    if (elements.result) elements.result.hidden = true;
    if (elements.resultTitle) elements.resultTitle.textContent = "";
    if (elements.resultCopy) elements.resultCopy.textContent = "";
  }

  function restart() {
    const source = state.previousFocus || one("#startGoblinSiege");
    restore({ silent: true });
    open(source);
    toast("A 100-wave recount has been demanded.", "The goblins returned wearing different lanyards.", "↻");
  }

  function restore(options = {}) {
    const { silent = false } = options;
    if (!initialized || state.phase === "idle" || state.phase === "restoring") return;
    const snapshot = state;
    const rescuedDogs = snapshot.capturedDogs.length;
    closeHeroDialog({ resume: false });
    state.phase = "restoring";
    sessionEpoch += 1;
    cancelAnimationFrame(snapshot.frame);
    cancelAnimationFrame(snapshot.hordeFrame);
    clearTimers();
    stopFinaleSpectacle();
    snapshot.enemies.forEach((enemy) => enemy.node?.remove());
    snapshot.effects.forEach((effect) => effect.node?.remove());
    snapshot.threadSnapshots.forEach((item) => restoreThreadSnapshot(item));
    snapshot.projectSnapshots.forEach((item) => restoreProjectSnapshot(item));
    all(".is-goblin-pressed").forEach((button) => {
      button.classList.remove("is-goblin-pressed");
      delete button.dataset.goblinPressed;
    });
    elements.grid.replaceChildren();
    elements.entities.replaceChildren();
    elements.entities.setAttribute("aria-hidden", "true");
    elements.cage?.replaceChildren(...snapshot.cageSnapshot.map((node) => node.cloneNode(true)));
    resetResult();
    const shell = appShell();
    if (shell) {
      shell.inert = snapshot.appWasInert;
      restoreAttribute(shell, "aria-hidden", snapshot.appAriaHidden);
      shell.classList.remove("is-goblinized");
    }
    document.body.classList.remove("goblin-siege-active");
    setView(snapshot.previousView || "home");
    if (typeof elements.dialog.close === "function" && elements.dialog.open) {
      try {
        elements.dialog.close();
      } catch {
        elements.dialog.removeAttribute("open");
      }
    } else {
      elements.dialog.removeAttribute("open");
    }
    elements.dialog.hidden = true;
    state = freshState(sessionEpoch);
    if (rescuedDogs > 0) awardBadge("extremely-local-dog-rescue", "Extremely Local Dog Rescue", `Restored ${rescuedDogs} thread ${rescuedDogs === 1 ? "dog" : "dogs"} from a goblin-managed backup.`, "🐕");
    if (!silent) {
      toast("Reality restored from local backup.", "Every goblin was returned to its original tab.", "✓");
      snapshot.previousFocus?.focus?.({ preventScroll: true });
    }
    window.dispatchEvent(new CustomEvent("unstable:goblin-restore"));
  }

  function restoreThreadSnapshot(item) {
    if (!item.slot?.isConnected) return;
    item.slot.className = item.slotClass;
    restoreAttribute(item.slot, "style", item.slotStyle);
    item.slot.hidden = item.slotHidden;
    restoreAttribute(item.slot, "aria-hidden", item.slotAriaHidden);
    item.slot.inert = item.slotInert;
    if (item.dog?.isConnected) {
      item.dog.className = item.dogClass;
      restoreAttribute(item.dog, "style", item.dogStyle);
    }
    if (item.label?.isConnected) item.label.textContent = item.labelText;
  }

  function restoreProjectSnapshot(item) {
    if (!item.card?.isConnected) return;
    item.card.className = item.className;
    restoreAttribute(item.card, "style", item.style);
    restoreAttribute(item.card, "aria-label", item.ariaLabel);
    one(".goblin-project-stamp", item.card)?.remove();
  }

  function restoreAttribute(element, name, value) {
    if (value === null || value === undefined) element.removeAttribute(name);
    else element.setAttribute(name, value);
  }

  function startNextWave() {
    if (state.phase !== "between") return;
    const next = state.waveNumber === 0 ? 1 : state.waveNumber + 1;
    if (next > WAVE_COUNT) {
      finish(true);
      return;
    }
    startWave(next);
  }

  function startWave(number, options = {}) {
    if (!isActive() || number < 1 || number > WAVE_COUNT) return;
    const spec = waveSpec(number);
    if (!spec || !spec.packets.length) {
      finish(false, `Wave ${number} was lost under a local stack of paperwork.`);
      return;
    }
    if (number === WAVE_COUNT && (spec.logicalTotal !== 1000 || spec.packets.length !== 40)) {
      finish(false, "The finale count failed local review. Exactly 1,000 goblins were required.");
      return;
    }
    closeHeroDialog({ returnFocus: true, resume: false });
    cancelAnimationFrame(state.frame);
    cancelMerge({ silent: true });
    clearSamRecommendation();
    state.frame = 0;
    state.waveEpoch += 1;
    state.waveNumber = number;
    state.chapter = Math.ceil(number / 10);
    state.spec = spec;
    state.queue = spec.packets;
    state.queueCursor = 0;
    state.queuedLogical = spec.logicalTotal;
    state.waveElapsed = 0;
    state.turn = 0;
    state.waveLogicalDefeated = 0;
    state.phase = "running";
    state.enemies.forEach((enemy) => enemy.node.remove());
    state.enemies.clear();
    clearEffects();
    if (!options.restarted && number > 1 && (number - 1) % 10 === 0) repairForNewChapter();
    if (!options.restarted) state.checkpoint = createWaveCheckpoint();
    if (spec.tiboArmed && !spec.finale && !state.tiboResolvedChapters.has(state.chapter)) armTiboRestart();
    else {
      state.tibo = null;
      setTiboWarning(false);
    }
    if (spec.finale) startFinaleSpectacle();
    else stopFinaleSpectacle();
    updateHud(true);
    const chapterTitle = spec.chapterTitle ? `${spec.chapterTitle}. ` : "";
    guide("Sam", `${chapterTitle}${spec.title}. ${spec.logicalTotal} goblins have no appointment.`);
    announce(`Wave ${number} of ${WAVE_COUNT}: ${spec.title}. ${spec.logicalTotal} logical goblins in ${spec.packets.length} bounded packets.`);
    toast(`Wave ${number}: ${spec.title}`, `${spec.logicalTotal} goblins, ${spec.packets.length} visible packets maximum, zero external requests.`, spec.finale ? "1000" : "♟", 3200);
    if (!state.reduced) {
      state.lastTime = performance.now();
      requestTick();
    }
  }

  function requestTick() {
    const epoch = state.epoch;
    state.frame = requestAnimationFrame((now) => tick(now, epoch));
  }

  function tick(now, epoch) {
    if (state.epoch !== epoch || state.phase !== "running" || state.reduced) return;
    const realDt = Math.min(0.05, Math.max(0, (now - state.lastTime) / 1000));
    state.lastTime = now;
    const dt = realDt * state.speed;
    state.simTime += dt;
    state.waveElapsed += dt * 1000;
    pumpQueue(false);
    updateHeroSystems(dt, false);
    if (state.phase !== "running") return;
    updateDefenses(dt, false);
    updateEnemies(dt, false);
    updateEffects(dt);
    updateHostEffects();
    if (state.finaleActive || state.heroDashUntil > state.simTime) drawHorde(now);
    if (checkWaveCompletion()) return;
    updateHud(false);
    requestTick();
  }

  function pumpQueue(turnBased) {
    if (state.phase !== "running") return;
    let arrivals = 0;
    const turnLimit = state.waveNumber >= 70 ? 10 : state.waveNumber >= 35 ? 8 : 6;
    while (state.queueCursor < state.queue.length && state.enemies.size < MAX_ACTIVE_ENTITIES) {
      const packet = state.queue[state.queueCursor];
      if (!turnBased && packet.at > state.waveElapsed) break;
      if (turnBased && arrivals >= turnLimit) break;
      state.queueCursor += 1;
      state.queuedLogical = Math.max(0, state.queuedLogical - packet.count);
      spawnEnemy(packet, state.queueCursor - 1);
      arrivals += 1;
    }
  }

  function deterministicLaneFor(waveNumber, packetIndex, type) {
    const value = Math.imul(waveNumber + 17, 2654435761) ^ Math.imul(packetIndex + 31, 1597334677) ^ String(type).length;
    return LANE_KEYS[Math.abs(value) % LANE_KEYS.length];
  }

  function deterministicLane(packetIndex, type) {
    return deterministicLaneFor(state.waveNumber, packetIndex, type);
  }

  function spawnEnemy(packet, packetIndex) {
    if (state.enemies.size >= MAX_ACTIVE_ENTITIES) return false;
    const definition = goblinDefinition(packet.type);
    if (!definition) return false;
    const laneName = packet.lane || (definition.lane === "random" ? deterministicLane(packetIndex, packet.type) : definition.lane);
    const count = Math.max(1, packet.count);
    const packetScale = 1 + Math.log2(count) * 0.52;
    const eliteScale = packet.elite ? 1.3 : 1;
    const hp = Math.max(1, Math.round(valueOf(definition, ["hp", "health"], 4) * valueOf(state.spec, ["hpScale"], 1) * packetScale * eliteScale));
    const id = state.nextEnemyId++;
    const node = document.createElement("div");
    node.className = `siege-goblin ${definition.className || ""}${definition.boss ? " is-boss" : ""}${count > 1 ? " is-packet" : ""}`;
    node.setAttribute("aria-hidden", "true");
    node.inert = true;
    node.style.pointerEvents = "none";
    const sprite = document.createElement("span");
    sprite.className = "goblin-sprite";
    sprite.setAttribute("aria-hidden", "true");
    const glyph = document.createElement("b");
    glyph.textContent = iconOf(definition, "G");
    const clipboard = document.createElement("i");
    clipboard.className = "goblin-clipboard";
    sprite.append(glyph, clipboard);
    const displayName = packet.type === "boss" && state.spec?.bossName ? state.spec.bossName : nameOf(definition, packet.type);
    const name = document.createElement("span");
    name.className = "goblin-name";
    name.textContent = count > 1 ? `${count}× ${displayName}` : displayName;
    const health = document.createElement("i");
    health.className = "goblin-health";
    const healthFill = document.createElement("i");
    health.append(healthFill);
    node.append(sprite, name, health);
    const enemy = {
      id,
      type: packet.type,
      definition,
      displayName,
      count,
      laneName,
      path: LANES[laneName],
      progress: 0,
      position: { col: 11, row: 1 },
      hp,
      maxHp: hp,
      armor: valueOf(definition, ["armor"], 0) * eliteScale,
      speed: valueOf(definition, ["speed"], 0.06) * valueOf(state.spec, ["speedScale"], 1) * (packet.elite ? 1.08 : 1),
      turnStep: valueOf(definition, ["turnStep"], 0.12) * valueOf(state.spec, ["speedScale"], 1),
      reward: valueOf(definition, ["reward"], 8),
      slowFactor: 1,
      slowUntil: 0,
      revealedUntil: 0,
      stunUntil: 0,
      hitUntil: 0,
      blockedKey: null,
      wallAttackAt: 0,
      bypassedWall: false,
      healAt: state.simTime + valueOf(definition, ["healEvery"], 1.5),
      node,
      healthFill,
    };
    elements.entities.append(node);
    state.enemies.set(id, enemy);
    state.totalLogicalSpawned += count;
    renderEnemy(enemy);
    return true;
  }

  function pathPosition(path, progress) {
    const scaled = clamp(progress, 0, 1) * (path.length - 1);
    const index = Math.min(path.length - 2, Math.floor(scaled));
    const local = scaled - index;
    const from = path[index];
    const to = path[index + 1] || from;
    return {
      col: from[0] + (to[0] - from[0]) * local,
      row: from[1] + (to[1] - from[1]) * local,
    };
  }

  function renderEnemy(enemy) {
    enemy.position = pathPosition(enemy.path, enemy.progress);
    const x = (enemy.position.col / (COLS - 1)) * 100;
    const y = (enemy.position.row / (ROWS - 1)) * 100;
    enemy.node.style.left = `${x}%`;
    enemy.node.style.top = `${y}%`;
    enemy.node.style.setProperty("--goblin-health", `${Math.max(0, enemy.hp / enemy.maxHp) * 100}%`);
    enemy.healthFill.style.width = `${Math.max(0, enemy.hp / enemy.maxHp) * 100}%`;
    enemy.node.classList.toggle("is-hit", enemy.hitUntil > state.simTime);
    enemy.node.classList.toggle("is-reading-docs", enemy.slowUntil > state.simTime);
    enemy.node.classList.toggle("is-revealed", enemy.revealedUntil > state.simTime);
    enemy.node.classList.toggle("is-stunned", enemy.stunUntil > state.simTime);
  }

  function updateEnemies(dt, turnBased) {
    for (const enemy of [...state.enemies.values()]) {
      if (state.phase !== "running" || !state.enemies.has(enemy.id)) break;
      applyEnemySupport(enemy);
      if (!state.enemies.has(enemy.id)) continue;
      if (enemy.stunUntil > state.simTime) {
        renderEnemy(enemy);
        continue;
      }
      if (enemy.blockedKey) {
        const wall = state.defenses.get(enemy.blockedKey);
        if (wall?.placement === "lane") {
          attackWall(enemy, wall, turnBased);
          renderEnemy(enemy);
          continue;
        }
        enemy.blockedKey = null;
      }
      const slow = enemy.slowUntil > state.simTime ? enemy.slowFactor : 1;
      const captainBoost = nearbyCaptainBoost(enemy);
      const twinBoost = enemy.definition.twinHaste && hasOtherType(enemy, enemy.type) ? valueOf(enemy.definition, ["twinHaste"], 1) : 1;
      const movement = (turnBased ? enemy.turnStep : enemy.speed * dt) * slow * captainBoost * twinBoost;
      const nextProgress = Math.min(1, enemy.progress + movement);
      const wall = findWallBetween(enemy, nextProgress);
      if (wall) {
        if (enemy.definition.bypassesFirstWall && !enemy.bypassedWall) {
          enemy.bypassedWall = true;
          enemy.progress = Math.min(1, wall.progress + 0.012);
        } else {
          enemy.blockedKey = wall.defense.key;
          enemy.progress = Math.max(enemy.progress, wall.progress - 0.008);
          attackWall(enemy, wall.defense, turnBased);
        }
      } else {
        enemy.progress = nextProgress;
      }
      if (enemy.progress >= 1) resolveBreach(enemy);
      else if (state.enemies.has(enemy.id)) renderEnemy(enemy);
    }
  }

  function applyEnemySupport(enemy) {
    if (enemy.definition.heals && state.simTime >= enemy.healAt) {
      enemy.healAt = state.simTime + valueOf(enemy.definition, ["healEvery"], 1.5);
      let best = null;
      state.enemies.forEach((candidate) => {
        if (candidate.laneName !== enemy.laneName || candidate.hp >= candidate.maxHp) return;
        if (!best || candidate.hp < best.hp) best = candidate;
      });
      if (best) {
        best.hp = Math.min(best.maxHp, best.hp + valueOf(enemy.definition, ["heals"], 2) * (1 + state.chapter * 0.12));
        best.node.classList.add("is-reading-docs");
        renderEnemy(best);
      }
    }
  }

  function nearbyCaptainBoost(enemy) {
    for (const candidate of state.enemies.values()) {
      if (!candidate.definition.auraSpeed || candidate.laneName !== enemy.laneName) continue;
      if (Math.abs(candidate.progress - enemy.progress) <= 0.14) return valueOf(candidate.definition, ["auraSpeed"], 1);
    }
    return 1;
  }

  function hasOtherType(enemy, type) {
    for (const candidate of state.enemies.values()) {
      if (candidate.id !== enemy.id && candidate.type === type) return true;
    }
    return false;
  }

  function findWallBetween(enemy, nextProgress) {
    const denominator = enemy.path.length - 1;
    for (let index = 1; index < enemy.path.length; index += 1) {
      const progress = index / denominator;
      if (progress <= enemy.progress + 0.0001 || progress > nextProgress + 0.0001) continue;
      const [col, row] = enemy.path[index];
      const defense = state.defenses.get(`${col}:${row}`);
      if (defense?.placement === "lane" && defense.hp > 0) return { defense, progress };
    }
    return null;
  }

  function attackWall(enemy, wall, turnBased) {
    if (state.simTime < enemy.wallAttackAt) return;
    enemy.wallAttackAt = state.simTime + (turnBased ? TURN_SECONDS : 0.7);
    const packetForce = 1 + Math.log2(enemy.count) * 0.18;
    const damage = Math.max(1, valueOf(enemy.definition, ["wallDamage"], 1) * packetForce * (1 + state.chapter * 0.055));
    wall.hp -= damage;
    wall.hits = (wall.hits || 0) + 1;
    if (wall.type === "rateGate") {
      const every = Math.max(1, valueOf(wall.definition, ["bounceEvery"], 3));
      if (wall.hits % every === 0) {
        enemy.progress = Math.max(0, enemy.progress - valueOf(wall.definition, ["bounce"], 0.16));
        enemy.blockedKey = null;
      }
    }
    if (wall.stats.thorns > 0) damageEnemy(enemy, wall.stats.thorns * damage, wall, "TERMS APPLIED");
    if (wall.hp <= 0) destroyDefense(wall, `${nameOf(wall.definition, wall.type)} was chewed into an acceptance checkbox.`);
    else renderDefense(wall);
  }

  function destroyDefense(defense, message) {
    state.defenses.delete(defense.key);
    clearDefenseCell(defense.cell);
    if (state.selectedKey === defense.key) state.selectedKey = null;
    if (state.mergeSourceKey === defense.key) cancelMerge({ silent: true });
    state.enemies.forEach((enemy) => {
      if (enemy.blockedKey === defense.key) enemy.blockedKey = null;
    });
    toast("Defense incident filed.", message, "§", 2800);
    alertPlayer(message);
  }

  function togglePause() {
    if (state.reduced || state.activeMapHero) return;
    if (state.phase === "running") {
      state.phase = "paused";
      cancelAnimationFrame(state.frame);
      state.frame = 0;
      updateHud(true);
      announce("Goblin paperwork paused. Upgrades and matching merges are now permitted.");
    } else if (state.phase === "paused") {
      cancelMerge({ silent: true });
      state.phase = "running";
      state.lastTime = performance.now();
      updateHud(true);
      announce("Goblin paperwork resumed.");
      requestTick();
    }
  }

  function advanceTurn() {
    if (!state.reduced || state.phase !== "running") return;
    state.turn += 1;
    state.simTime += TURN_SECONDS;
    state.waveElapsed += 1000;
    pumpQueue(true);
    updateHeroSystems(TURN_SECONDS, true);
    if (state.phase !== "running") return;
    updateDefenses(TURN_SECONDS, true);
    updateEnemies(TURN_SECONDS, true);
    clearEffects();
    updateHostEffects();
    if (state.finaleActive) drawHorde(performance.now(), true);
    checkWaveCompletion();
    updateHud(true);
    if (state.phase === "running") announce(`Chaos turn ${state.turn} complete. ${state.enemies.size} active packets and ${state.queuedLogical} queued goblins remain.`);
  }

  function manualReview() {
    if (state.phase !== "running" || !state.enemies.size) return;
    let target = null;
    state.enemies.forEach((enemy) => {
      if (!target || enemy.progress > target.progress) target = enemy;
    });
    if (!target) return;
    const amount = 1.8 + state.chapter * 0.22;
    damageEnemy(target, amount, null, "MANUAL REVIEW");
    burstFrom(elements.review, { count: 6, characters: ["LGTM?", "?", "✦"], distance: 44 });
    announce(`Manual review applied ${amount.toFixed(1)} resolve damage to ${nameOf(target.definition, target.type)}.`);
    checkWaveCompletion();
    updateHud(true);
  }

  function jumpToFinale() {
    if (!isActive() || state.phase === "running" || state.waveNumber >= WAVE_COUNT) return;
    state.waveNumber = 99;
    state.chapter = 10;
    state.scraps += 1200;
    LANE_KEYS.forEach((lane) => { state.laneHealth[lane] = 100; });
    HERO_KEYS.forEach((hero) => { state.heroResolve[hero] = HERO_RESOLVE_MAX[hero]; });
    state.defenses.forEach((defense) => {
      defense.hp = defense.maxHp;
      renderDefense(defense);
    });
    awardBadge("executive-finale-calendar", "Executive Finale Calendar", "Moved wave 100 to right now without moving any of its consequences.", "100");
    toast("Executive jump approved.", "1,200 preparation tokens arrived in a briefcase labelled definitely balanced.", "100", 4300);
    startWave(WAVE_COUNT);
  }

  function checkWaveCompletion() {
    if (state.phase !== "running" || state.queueCursor < state.queue.length || state.enemies.size) return false;
    completeWave();
    return true;
  }

  function completeWave() {
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    if (state.waveNumber >= WAVE_COUNT) {
      finish(true);
      return;
    }
    state.phase = "between";
    state.waveEpoch += 1;
    state.tibo = null;
    setTiboWarning(false);
    const bonus = 24 + state.chapter * 4;
    state.scraps += bonus;
    state.defenses.forEach((defense) => {
      if (defense.placement === "lane" && defense.maxHp) defense.hp = Math.min(defense.maxHp, defense.hp + Math.ceil(defense.maxHp * 0.08));
      renderDefense(defense);
    });
    state.hostButtonEffects.forEach((_, button) => {
      button.classList.remove("is-goblin-pressed");
      delete button.dataset.goblinPressed;
    });
    state.hostButtonEffects.clear();
    awardWaveMilestones();
    stopFinaleSpectacle();
    if (state.autoMerge || state.autoUpgrade) runIntermissionAutomation("wave");
    else refreshSamRecommendation(state.waveNumber + 1, { speak: state.waveNumber < SAM_GUIDANCE_WAVES });
    guide("Sam", `Wave ${state.waveNumber} cleared. Spend ${bonus} recovered tokens before the next incident.`);
    toast(`Wave ${state.waveNumber} cleared.`, `${bonus} loose tokens were found under a keyboard.`, "✓", 2500);
    announce(`Wave ${state.waveNumber} cleared. Intermission available for building, upgrades, and matching merges.`);
    updateHud(true);
    if (state.autoWaves && !state.reduced) queueAutomaticWave(1150);
    else schedule(() => elements.nextWave?.focus(), 80);
  }

  function updateDefenses(dt, turnBased) {
    state.defenses.forEach((defense) => {
      defense.cell.classList.toggle("is-firing", defense.fireUntil > state.simTime);
      defense.cell.classList.toggle("is-disabled", defense.disabledUntil > state.simTime);
      if (defense.placement === "lane" || defense.disabledUntil > state.simTime) return;
      if (defense.type === "coffee") {
        if (!defense.incomeAt) defense.incomeAt = state.simTime + 4;
        if (state.simTime >= defense.incomeAt) {
          state.scraps += Math.max(1, defense.stats.income);
          defense.incomeAt = state.simTime + (turnBased ? TURN_SECONDS * 5 : 4);
        }
        return;
      }
      if (state.simTime < defense.nextShotAt) return;
      const target = findDefenseTarget(defense);
      if (!target) return;
      fireDefense(defense, target);
      defense.nextShotAt = state.simTime + defense.stats.cooldown * defenseCooldownMultiplier(defense);
    });
  }

  function defenseCooldownMultiplier(defense) {
    let multiplier = state.rallyUntil > state.simTime ? 0.74 : 1;
    for (const support of state.defenses.values()) {
      if (support.type !== "coffee" || support.disabledUntil > state.simTime) continue;
      const global = support.signature && support.definition.globalAtFusion;
      const dx = support.col - defense.col;
      const dy = support.row - defense.row;
      if (global || dx * dx + dy * dy <= support.stats.range * support.stats.range) {
        multiplier = Math.min(multiplier, valueOf(support.definition, ["auraCooldown"], 0.78));
      }
    }
    return multiplier;
  }

  function defenseDamageMultiplier(defense) {
    let multiplier = state.rallyUntil > state.simTime ? 1.35 : 1;
    for (const support of state.defenses.values()) {
      if (support.type !== "duck" || support.disabledUntil > state.simTime) continue;
      const dx = support.col - defense.col;
      const dy = support.row - defense.row;
      const range = valueOf(support.definition, ["auraRange"], 1.12);
      if (dx * dx + dy * dy <= range * range) multiplier = Math.max(multiplier, valueOf(support.definition, ["auraDamage"], 1.18));
    }
    return multiplier;
  }

  function findDefenseTarget(defense) {
    const range2 = defense.stats.range * defense.stats.range;
    const minRange = valueOf(defense.definition, ["minRange"], 0);
    const minRange2 = minRange * minRange;
    let best = null;
    let bestProgress = -1;
    state.enemies.forEach((enemy) => {
      if (enemy.definition.stealth && defense.type !== "docs" && enemy.revealedUntil <= state.simTime) return;
      const dx = enemy.position.col - defense.col;
      const dy = enemy.position.row - defense.row;
      const distance2 = dx * dx + dy * dy;
      if (distance2 > range2 || distance2 < minRange2) return;
      if (enemy.progress > bestProgress) {
        best = enemy;
        bestProgress = enemy.progress;
      }
    });
    return best;
  }

  function fireDefense(defense, target) {
    if (!state.enemies.has(target.id)) return;
    defense.fireUntil = state.simTime + 0.18;
    launchProjectile(defense, target);
    const damage = defense.stats.damage * defenseDamageMultiplier(defense);
    damageEnemy(target, damage, defense, defense.type === "ballista" ? "BE SPECIFIC" : "");
    if (!state.enemies.has(target.id)) return;
    if (defense.stats.slow > 0) {
      target.slowFactor = clamp(defense.stats.slow, 0.18, 0.95);
      target.slowUntil = Math.max(target.slowUntil, state.simTime + defense.stats.slowFor);
    }
    if (defense.type === "docs") target.revealedUntil = state.simTime + Math.max(2, defense.stats.slowFor);
    if (defense.stats.knockback > 0) {
      if (defense.signature && defense.definition.lanePushAtFusion) {
        state.enemies.forEach((enemy) => {
          if (enemy.laneName === target.laneName) enemy.progress = Math.max(0, enemy.progress - defense.stats.knockback);
        });
      } else {
        target.progress = Math.max(0, target.progress - defense.stats.knockback);
      }
    }
    if (defense.stats.stun > 0) target.stunUntil = Math.max(target.stunUntil, state.simTime + defense.stats.stun);
    if (defense.definition.stripsBuffs) {
      target.armor = Math.max(0, target.armor - 1);
      target.slowFactor = Math.min(target.slowFactor, 0.72);
    }
    if (defense.stats.splash > 0) {
      const radius2 = defense.stats.splashRadius * defense.stats.splashRadius;
      [...state.enemies.values()].forEach((other) => {
        if (other.id === target.id) return;
        const dx = other.position.col - target.position.col;
        const dy = other.position.row - target.position.row;
        if (dx * dx + dy * dy <= radius2) damageEnemy(other, defense.stats.splash, defense, "FOLLOW-UP QUESTION");
      });
    }
    if (defense.signature && defense.definition.chainAtFusion) {
      let remaining = Math.max(0, Number(defense.definition.chainAtFusion) - 1);
      [...state.enemies.values()]
        .filter((enemy) => enemy.id !== target.id)
        .sort((a, b) => b.progress - a.progress)
        .forEach((enemy) => {
          if (remaining <= 0) return;
          remaining -= 1;
          damageEnemy(enemy, damage * 0.55, defense, "CHAINED SEMICOLON");
        });
    }
    if (defense.signature && defense.type === "duck" && defense.definition.copyShotAtFusion) {
      const copy = [...state.enemies.values()].find((enemy) => enemy.id !== target.id && enemy.laneName === target.laneName);
      if (copy) damageEnemy(copy, damage * 0.8, defense, "PAIR QUACK");
    }
  }

  function launchProjectile(defense, target) {
    if (state.reduced || state.effects.size >= EFFECT_LIMIT) return;
    const node = document.createElement("span");
    node.className = "siege-projectile";
    node.textContent = defense.definition.projectile || iconOf(defense.definition);
    node.setAttribute("aria-hidden", "true");
    elements.entities.append(node);
    state.effects.add({
      node,
      startedAt: state.simTime,
      expiresAt: state.simTime + 0.22,
      from: { col: defense.col, row: defense.row },
      to: { col: target.position.col, row: target.position.row },
    });
  }

  function updateEffects() {
    state.effects.forEach((effect) => {
      if (state.simTime >= effect.expiresAt) {
        effect.node.remove();
        state.effects.delete(effect);
        return;
      }
      const progress = clamp((state.simTime - effect.startedAt) / Math.max(0.01, effect.expiresAt - effect.startedAt), 0, 1);
      const col = effect.from.col + (effect.to.col - effect.from.col) * progress;
      const row = effect.from.row + (effect.to.row - effect.from.row) * progress;
      effect.node.style.left = `${(col / (COLS - 1)) * 100}%`;
      effect.node.style.top = `${(row / (ROWS - 1)) * 100}%`;
    });
  }
  function clearEffects() {
    state.effects.forEach((effect) => effect.node.remove());
    state.effects.clear();
  }
  function updateHostEffects() {
    state.hostButtonEffects.forEach((expiresAt, button) => {
      if (state.simTime < expiresAt) return;
      button.classList.remove("is-goblin-pressed");
      delete button.dataset.goblinPressed;
      state.hostButtonEffects.delete(button);
    });
  }

  function damageEnemy(enemy, amount, defense, label = "") {
    if (!enemy || !state.enemies.has(enemy.id) || amount <= 0) return;
    let adjusted = amount;
    if (enemy.definition.resistsPrompts && defense?.definition?.promptDamage) adjusted *= 0.58;
    let auraArmor = 0;
    for (const candidate of state.enemies.values()) {
      if (!candidate.definition.auraArmor || candidate.laneName !== enemy.laneName) continue;
      if (Math.abs(candidate.progress - enemy.progress) <= 0.14) auraArmor = Math.max(auraArmor, valueOf(candidate.definition, ["auraArmor"], 0));
    }
    adjusted = Math.max(0.25, adjusted - enemy.armor - auraArmor);
    enemy.hp -= adjusted;
    enemy.hitUntil = state.simTime + 0.14;
    if (label) enemy.node.dataset.review = label;
    if (enemy.hp <= 0) defeatEnemy(enemy, defense);
    else renderEnemy(enemy);
  }

  function defeatEnemy(enemy, defense) {
    if (!state.enemies.delete(enemy.id)) return;
    enemy.node.remove();
    const reward = Math.max(1, Math.round(enemy.reward * (0.55 + Math.sqrt(enemy.count) * 0.28)));
    state.scraps += reward;
    state.logicalDefeated += enemy.count;
    state.waveLogicalDefeated += enemy.count;
    if (defense) {
      defense.kills += enemy.count;
      renderDefense(defense);
    }
    if (enemy.definition.splitsInto) {
      toast("A Fork Goblin split into two smaller meetings.", "Both meetings were immediately marked resolved for performance reasons.", "Y", 2200);
    }
    if (enemy.definition.boss) {
      toast(`${enemy.displayName} has left the meeting.`, "Their clipboard requested severance and a smaller packet size.", "♛", 3600);
      announce(`${enemy.displayName} was defeated.`);
    }
    if (state.effects.size < EFFECT_LIMIT && !state.reduced) {
      const node = document.createElement("span");
      node.className = "siege-projectile";
      node.textContent = enemy.count > 1 ? `+${enemy.count}` : "+";
      node.setAttribute("aria-hidden", "true");
      node.style.left = `${(enemy.position.col / (COLS - 1)) * 100}%`;
      node.style.top = `${(enemy.position.row / (ROWS - 1)) * 100}%`;
      elements.entities.append(node);
      state.effects.add({ node, startedAt: state.simTime, expiresAt: state.simTime + 0.28, from: enemy.position, to: { col: enemy.position.col, row: enemy.position.row - 0.35 } });
    }
    updateHud(false);
  }

  function tryHeroLastStand(enemy, damage) {
    const hero = HERO_GUARD_ORDER[enemy.laneName].find((key) => state.heroResolve[key] > 0);
    if (!hero) return false;
    const dialogue = HERO_DIALOGUE[hero];
    const resolveCost = Math.ceil(Math.max(8, damage * (enemy.definition.boss ? 1.25 : 0.92)));
    state.heroResolve[hero] = Math.max(0, state.heroResolve[hero] - resolveCost);
    const button = one(`[data-map-hero="${hero}"]`, elements.mapHeroes);
    button?.classList.add("is-intercepting");
    schedule(() => button?.classList.remove("is-intercepting"), state.reduced ? 1 : 900);
    const lines = {
      sam: `I converted that breach into an action item and assigned it back to ${enemy.displayName}.`,
      andrew: `The packet failed acceptance criterion one: do not enter the button cabinet.`,
      jason: `The kennel is closed. I replied-all with a leash and one extremely fast sprint.`,
      tibo: `I reset only that goblin packet. See? I can absolutely distinguish scope when supervised.`,
    };
    guide(dialogue.name, lines[hero]);
    burstFrom(button, { count: 15, characters: [dialogue.name[0], "BLOCK", "✦"], distance: 88 });
    defeatEnemy(enemy, null);
    const remaining = Math.ceil(state.heroResolve[hero]);
    if (remaining <= 0) {
      alertPlayer(`${dialogue.name} spent their final Last Stand resolve defending the ${LANE_LABELS[enemy.laneName]}. The squad will keep rotating until everybody is down.`);
      toast(`${dialogue.name} made a final Last Stand.`, `The ${LANE_LABELS[enemy.laneName]} survived. ${dialogue.name} is down until Sam rallies or the next chapter repair.`, dialogue.name[0], 3400);
    } else {
      announce(`${dialogue.name} intercepted ${enemy.count} logical goblins at the ${LANE_LABELS[enemy.laneName]}. ${remaining} Last Stand resolve remains.`);
    }
    updateMapHeroes();
    return true;
  }

  function resolveBreach(enemy) {
    const scale = 1 + Math.log2(enemy.count) * 0.22;
    const damage = (enemy.definition.boss ? 15 : 6.5) * scale;
    if (tryHeroLastStand(enemy, damage)) {
      updateHud(true);
      return;
    }
    if (!state.enemies.delete(enemy.id)) return;
    enemy.node.remove();
    lowerLaneHealth(enemy.laneName, damage);
    if (enemy.definition.stealsTokens) {
      const stolen = Math.min(state.scraps, valueOf(enemy.definition, ["stealsTokens"], 8) * Math.max(1, Math.ceil(scale)));
      state.scraps -= stolen;
      toast("A Plug Snatcher borrowed tokens.", `${stolen} tokens are now connected to an unknown adapter.`, "P");
    }
    if (enemy.definition.disablesTower) disableNearestTower(enemy);
    if (enemy.laneName === "threads") captureDog();
    else if (enemy.laneName === "projects") damageProject();
    else pressHostButtonVisually();
    if (state.laneHealth[enemy.laneName] <= 0) finish(false, `The ${LANE_LABELS[enemy.laneName]} has achieved goblin-market fit.`);
    updateHud(true);
  }

  function lowerLaneHealth(lane, amount) {
    state.laneHealth[lane] = clamp(state.laneHealth[lane] - amount, 0, 100);
    elements.dialog.classList.add("is-breached");
    schedule(() => elements.dialog?.classList.remove("is-breached"), state.reduced ? 1 : 280);
  }

  function captureDog() {
    const snapshot = state.threadSnapshots.find((item) => item.dog && !item.captured);
    if (!snapshot) {
      toast("The kennel is already empty.", "A goblin stole the sign and called it vertical integration.", "⌁");
      return;
    }
    snapshot.captured = true;
    state.capturedDogs.push(snapshot);
    snapshot.slot.classList.add("is-goblin-stolen");
    snapshot.slot.setAttribute("aria-hidden", "true");
    snapshot.slot.inert = true;
    snapshot.slot.hidden = true;
    snapshot.dog?.classList.add("is-goblin-captured");
    renderCage();
    toast("A goblin captured a thread dog!", "The thread disappeared pending snack-based negotiations.", "🐕", 3200);
    alertPlayer("A thread dog was captured. Its thread disappeared from the sidebar.");
  }

  function renderCage() {
    if (!elements.cage) return;
    elements.cage.replaceChildren();
    if (!state.capturedDogs.length) {
      const empty = document.createElement("span");
      empty.className = "empty-cage";
      empty.textContent = "The cage is offensively empty.";
      elements.cage.append(empty);
      return;
    }
    state.capturedDogs.forEach((snapshot) => {
      const captive = document.createElement("span");
      captive.className = "captured-dog";
      captive.setAttribute("aria-label", `${one(".thread-copy strong", snapshot.slot)?.textContent || "A thread"} was captured`);
      const sprite = one(".dog-sprite", snapshot.dog)?.cloneNode(true);
      if (sprite) captive.append(sprite);
      const note = document.createElement("small");
      note.textContent = "requires snacks";
      captive.append(note);
      elements.cage.append(captive);
    });
  }

  function damageProject() {
    const available = state.projectSnapshots
      .map((snapshot) => ({ snapshot, damage: state.projectDamage.get(snapshot.card) || 0 }))
      .filter(({ snapshot, damage }) => snapshot.card.isConnected && damage < 3)
      .sort((a, b) => a.damage - b.damage);
    if (!available.length) return;
    const target = available[0];
    const damage = target.damage + 1;
    state.projectDamage.set(target.snapshot.card, damage);
    renderProjectDamage(target.snapshot, damage);
    toast(damage >= 3 ? "A project was ransacked." : "A goblin ate a project corner.", damage >= 3 ? "The README now contains one recipe and no acceptance criteria." : "The folder is technically more aerodynamic.", "◫", 2800);
  }

  function renderProjectDamage(snapshot, damage) {
    const card = snapshot.card;
    if (!card?.isConnected) return;
    if (damage <= 0) {
      restoreProjectSnapshot(snapshot);
      return;
    }
    card.classList.add("is-under-attack");
    card.classList.toggle("is-ransacked", damage >= 3);
    card.style.setProperty("--goblin-damage", String(damage));
    let stamp = one(".goblin-project-stamp", card);
    if (!stamp) {
      stamp = document.createElement("span");
      stamp.className = "goblin-project-stamp";
      card.append(stamp);
    }
    stamp.textContent = damage >= 3 ? "GOBLIN-DRIVEN DEVELOPMENT" : `${damage} / 3 CORNERS NIBBLED`;
    card.setAttribute("aria-label", `${card.dataset.project || "Project"}, ${damage} of 3 goblin damage`);
  }

  function pressHostButtonVisually() {
    const selectors = ["#noticeButton", "#shuffleMagic", "#rerollStats", "#updateButton", "#backButton", ".magic-card[data-magic='button']"];
    const candidates = selectors.map((selector) => one(selector)).filter((button) => button && !button.closest("#goblinSiegeDialog"));
    if (!candidates.length) return;
    const index = (state.waveNumber + state.turn + state.enemies.size) % candidates.length;
    const button = candidates[index];
    button.classList.add("is-goblin-pressed");
    button.dataset.goblinPressed = "true";
    state.hostButtonEffects.set(button, state.simTime + 1.1);
    toast("Goblin button incident.", "The press was visual only. No host action consented to participate.", "!", 2600);
  }

  function disableNearestTower(enemy) {
    let target = null;
    let bestDistance = Infinity;
    state.defenses.forEach((defense) => {
      if (defense.placement !== "site") return;
      const dx = defense.col - enemy.position.col;
      const dy = defense.row - enemy.position.row;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        target = defense;
        bestDistance = distance;
      }
    });
    if (!target) return;
    target.disabledUntil = state.simTime + valueOf(enemy.definition, ["disablesTower"], 2);
    target.cell.classList.add("is-disabled");
    toast(`${nameOf(target.definition, target.type)} was long-pressed.`, "It is reconsidering whether buttons were a mistake.", "_");
  }
  function createWaveCheckpoint() {
    return {
      runSeed: state.runSeed,
      laneHealth: { ...state.laneHealth },
      heroResolve: { ...state.heroResolve },
      heroReadyIn: Object.fromEntries(Object.entries(state.heroReadyAt).map(([hero, readyAt]) => [hero, Math.max(0, readyAt - state.simTime)])),
      rallyRemaining: Math.max(0, state.rallyUntil - state.simTime),
      heroDashRemaining: Math.max(0, state.heroDashUntil - state.simTime),
      threads: state.threadSnapshots.map((item) => ({
        item,
        captured: item.captured,
        slotClass: item.slot.className,
        slotStyle: item.slot.getAttribute("style"),
        slotHidden: item.slot.hidden,
        slotAriaHidden: item.slot.getAttribute("aria-hidden"),
        slotInert: item.slot.inert,
        dogClass: item.dog?.className || "",
        dogStyle: item.dog?.getAttribute("style") ?? null,
        labelText: item.label?.textContent || "Guard",
      })),
      projects: state.projectSnapshots.map((item) => ({
        item,
        className: item.card.className,
        style: item.card.getAttribute("style"),
        ariaLabel: item.card.getAttribute("aria-label"),
      })),
      projectDamage: new Map(state.projectDamage),
      cage: elements.cage ? [...elements.cage.childNodes].map((node) => node.cloneNode(true)) : [],
      defenses: [...state.defenses.values()].map((defense) => ({
        key: defense.key,
        type: defense.type,
        level: defense.level,
        signature: defense.signature,
        spent: defense.spent,
        kills: defense.kills,
      })),
    };
  }

  function restoreWaveCheckpoint() {
    const checkpoint = state.checkpoint;
    if (!checkpoint) return;
    state.runSeed = checkpoint.runSeed;
    state.laneHealth = { ...checkpoint.laneHealth };
    state.heroResolve = { ...checkpoint.heroResolve };
    state.heroReadyAt = Object.fromEntries(Object.entries(checkpoint.heroReadyIn).map(([hero, remaining]) => [hero, state.simTime + remaining]));
    state.rallyUntil = state.simTime + checkpoint.rallyRemaining;
    state.heroDashUntil = state.simTime + checkpoint.heroDashRemaining;
    checkpoint.threads.forEach((saved) => {
      const item = saved.item;
      if (!item.slot?.isConnected) return;
      item.captured = saved.captured;
      item.slot.className = saved.slotClass;
      restoreAttribute(item.slot, "style", saved.slotStyle);
      item.slot.hidden = saved.slotHidden;
      restoreAttribute(item.slot, "aria-hidden", saved.slotAriaHidden);
      item.slot.inert = saved.slotInert;
      if (item.dog?.isConnected) {
        item.dog.className = saved.dogClass;
        restoreAttribute(item.dog, "style", saved.dogStyle);
      }
      if (item.label?.isConnected) item.label.textContent = saved.labelText;
    });
    state.capturedDogs = state.threadSnapshots.filter((item) => item.captured);
    checkpoint.projects.forEach((saved) => {
      const item = saved.item;
      if (!item.card?.isConnected) return;
      item.card.className = saved.className;
      restoreAttribute(item.card, "style", saved.style);
      restoreAttribute(item.card, "aria-label", saved.ariaLabel);
      one(".goblin-project-stamp", item.card)?.remove();
    });
    state.projectDamage = new Map(checkpoint.projectDamage);
    state.projectSnapshots.forEach((item) => renderProjectDamage(item, state.projectDamage.get(item.card) || 0));
    elements.cage?.replaceChildren(...checkpoint.cage.map((node) => node.cloneNode(true)));
    checkpoint.defenses.forEach((saved) => {
      if (state.defenses.has(saved.key)) return;
      const cell = one(`.siege-cell[data-key="${saved.key}"]`, elements.grid);
      const definition = defenseDefinition(saved.type);
      if (!cell || !definition) return;
      const stats = effectiveDefenseStats(definition, saved.level);
      const defense = {
        ...saved,
        definition,
        placement: placementOf(definition, saved.type),
        col: Number(cell.dataset.col),
        row: Number(cell.dataset.row),
        cell,
        stats,
        hp: stats.health,
        maxHp: stats.health,
        nextShotAt: state.simTime,
        fireUntil: 0,
      };
      state.defenses.set(saved.key, defense);
    });
    state.defenses.forEach((defense) => {
      defense.hp = defense.maxHp;
      defense.disabledUntil = 0;
      renderDefense(defense);
    });
    state.hostButtonEffects.forEach((_, button) => {
      button.classList.remove("is-goblin-pressed");
      delete button.dataset.goblinPressed;
    });
    state.hostButtonEffects.clear();
  }

  function repairForNewChapter() {
    LANE_KEYS.forEach((lane) => {
      state.laneHealth[lane] = Math.min(100, state.laneHealth[lane] + 28);
    });
    state.scraps += 100;
    HERO_KEYS.forEach((hero) => {
      state.heroResolve[hero] = HERO_RESOLVE_MAX[hero];
    });
    state.defenses.forEach((defense) => {
      defense.hp = defense.maxHp;
      defense.disabledUntil = 0;
      renderDefense(defense);
    });
    const rescued = state.capturedDogs.shift();
    if (rescued) {
      rescued.captured = false;
      restoreThreadSnapshot(rescued);
      if (rescued.label?.isConnected) rescued.label.textContent = "Guard";
      renderCage();
    }
    state.projectSnapshots.forEach((snapshot) => {
      const damage = Math.max(0, (state.projectDamage.get(snapshot.card) || 0) - 1);
      state.projectDamage.set(snapshot.card, damage);
      renderProjectDamage(snapshot, damage);
    });
    awardBadge(`chapter-${state.chapter}-repair`, `Chapter ${state.chapter} Repair Window`, "Recovered lane health, squad resolve, one dog, project corners, and a suspicious envelope of tokens.", "✚");
    toast(`Chapter ${state.chapter} repair window.`, "Lanes repaired, the last line stood back up, one dog negotiated home, and 100 tokens appeared.", "✚", 3800);
    updateMapHeroes();
  }

  function armTiboRestart() {
    const delay = 7 + ((state.runSeed >>> (state.chapter % 16)) % 4);
    state.tibo = {
      armed: true,
      chapter: state.chapter,
      wave: state.waveNumber,
      triggerAt: state.simTime + delay,
    };
    setTiboWarning(true);
    guide("Tibo", `I found Reset. It says wave ${state.waveNumber}. I will press it in ${delay} seconds unless somebody supervises me.`);
    alertPlayer(`Tibo has armed a checkpoint restart for wave ${state.waveNumber}. Activate Tibo's hero button to stop it.`);
    toast("Tibo is reaching for Reset.", "Use the Tibo hero button before the telegraphed checkpoint restart.", "T", 4300);
  }

  function restartWaveByTibo() {
    if (!state.tibo?.armed || state.spec?.finale) return;
    const chapter = state.tibo.chapter;
    state.tiboResolvedChapters.add(chapter);
    state.tibo.armed = false;
    setTiboWarning(false);
    state.waveEpoch += 1;
    state.enemies.forEach((enemy) => enemy.node.remove());
    state.enemies.clear();
    clearEffects();
    restoreWaveCheckpoint();
    state.queue = state.spec.packets;
    state.queueCursor = 0;
    state.queuedLogical = state.spec.logicalTotal;
    state.waveElapsed = 0;
    state.turn = 0;
    state.waveLogicalDefeated = 0;
    state.scraps += 75;
    guide("Sam", "Checkpoint restored. Defenses survived, office damage rewound, and Tibo owes us seventy-five apology tokens.");
    alertPlayer("Tibo restarted the wave from its fair checkpoint. Defenses were preserved and seventy-five apology tokens were granted.");
    toast("Tibo restarted the wave.", "Fair checkpoint restored. Defenses preserved. 75 apology tokens attached.", "↻", 4500);
    updateHud(true);
  }

  function updateHeroSystems() {
    if (state.tibo?.armed && state.simTime >= state.tibo.triggerAt) restartWaveByTibo();
    if (state.finaleActive && state.simTime >= state.finalePulseAt) {
      state.finalePulseAt = state.simTime + 4.5;
      state.enemies.forEach((enemy) => {
        enemy.progress = Math.max(0, enemy.progress - 0.045);
        enemy.stunUntil = Math.max(enemy.stunUntil, state.simTime + 0.2);
      });
      guide("Jason", "Still running. All one thousand goblins accepted the calendar invite behind me.");
    }
    if (!state.finaleActive && state.heroDashUntil && state.heroDashUntil <= state.simTime) {
      state.heroDashUntil = 0;
      stopFinaleSpectacle();
    }
    const second = Math.floor(state.simTime);
    if (second !== state.heroStatusSecond) {
      state.heroStatusSecond = second;
      updateHeroStatuses();
    }
  }

  function onHeroClick(event) {
    const button = event.target.closest?.("[data-hero]");
    if (!button || !elements.heroRoster?.contains(button) || !isActive()) return;
    const hero = button.dataset.hero;
    if (!HERO_KEYS.includes(hero)) return;
    activateHero(hero, button);
  }

  function activateHero(hero, source) {
    if (!HERO_KEYS.includes(hero) || !isActive()) return false;
    if (hero === "tibo") {
      if (state.tibo?.armed) {
        state.tibo.armed = false;
        state.tiboResolvedChapters.add(state.tibo.chapter);
        setTiboWarning(false);
        guide("Tibo", "Fine. I moved Reset into a folder called Definitely Not Reset.");
        toast("Reset intercepted.", "Tibo has been assigned a non-destructive button and a juice box.", "T");
        announce("Tibo's checkpoint restart was stopped for this chapter.");
      } else {
        guide("Tibo", "I am nowhere near Reset. This is a different large red button with the same tooltip.");
        toast("Tibo supervision check.", "Reset roulette is not currently armed.", "T");
      }
      updateHud(true);
      updateHeroDialog();
      return true;
    }
    if (state.heroReadyAt[hero] > state.simTime) return false;
    const battleAvailable = (state.phase === "running" || state.phase === "paused") && state.enemies.size;
    if ((hero === "andrew" || hero === "jason") && !battleAvailable) return false;
    if (hero === "sam") activateSam(source);
    else if (hero === "andrew") activateAndrew(source);
    else if (hero === "jason") activateJason(source);
    updateHud(true);
    updateHeroDialog();
    return true;
  }

  function activateSam(source) {
    LANE_KEYS.forEach((lane) => {
      state.laneHealth[lane] = Math.min(100, state.laneHealth[lane] + 10);
    });
    HERO_KEYS.forEach((hero) => {
      state.heroResolve[hero] = Math.min(HERO_RESOLVE_MAX[hero], state.heroResolve[hero] + 20);
    });
    state.defenses.forEach((defense) => {
      if (defense.maxHp) defense.hp = Math.min(defense.maxHp, defense.hp + Math.ceil(defense.maxHp * 0.2));
      renderDefense(defense);
    });
    state.rallyUntil = state.simTime + 12;
    state.heroReadyAt.sam = state.simTime + 26;
    guide("Sam", `Rally on the ${LANE_LABELS[state.guideLane]}. Ten lane health and twenty squad resolve restored; every defense received a twelve-second meeting agenda.`);
    burstFrom(source || one("[data-hero='sam']", elements.heroRoster), { count: 14, characters: ["LEAD", "✦", "+20"], distance: 85 });
    awardBadge("fictional-squad-lead", "Fictional Squad Lead", "Used Sam's rally to turn a crisis into a slightly more organized crisis.", "S");
  }

  function activateAndrew(source) {
    if (!state.enemies.size) return;
    const damage = 4 + state.chapter * 0.65;
    [...state.enemies.values()].forEach((enemy, index) => {
      const specificity = index % 6;
      damageEnemy(enemy, damage + specificity * 0.35, null, `PROMPT ${specificity + 1} / 6`);
    });
    state.heroReadyAt.andrew = state.simTime + 22;
    guide("Andrew", "I attacked with six increasingly specific prompts. The last one included acceptance criteria and weather.");
    burstFrom(source || one("[data-hero='andrew']", elements.heroRoster), { count: 18, characters: ["PROMPT", "?", "SPECIFY"], distance: 105 });
    toast("Andrew launched Prompt Barrage.", "Every active packet received six predefined follow-up questions.", "A", 3200);
  }

  function activateJason(source) {
    if (!state.enemies.size) return;
    state.enemies.forEach((enemy) => {
      enemy.progress = Math.max(0, enemy.progress - 0.12);
      enemy.blockedKey = null;
      enemy.stunUntil = Math.max(enemy.stunUntil, state.simTime + 0.35);
      renderEnemy(enemy);
    });
    state.heroReadyAt.jason = state.simTime + 24;
    state.heroDashUntil = state.simTime + 5;
    elements.dialog?.classList.add("is-horde-wave");
    if (elements.jasonRunner) elements.jasonRunner.hidden = false;
    guide("Jason", "I cleared the inbox by running through it. Unfortunately, the inbox has legs.");
    toast("Jason activated Inbox Zero Sprint.", "Every goblin followed him twelve percent backward.", "J", 3200);
    burstFrom(source || one("[data-hero='jason']", elements.heroRoster), { count: 16, characters: ["0", "RUN", "↤"], distance: 96 });
    drawHorde(performance.now(), true);
  }

  function onMapHeroClick(event) {
    const button = event.target.closest?.("[data-map-hero]");
    if (!button || !elements.mapHeroes?.contains(button) || !isActive()) return;
    openHeroDialog(button.dataset.mapHero, button);
  }

  function openHeroDialog(hero, source) {
    if (!HERO_KEYS.includes(hero) || !elements?.heroDialog) return;
    if (!state.activeMapHero && state.phase === "running" && !state.reduced) {
      state.heroDialogPausedBattle = true;
      state.phase = "paused";
      cancelAnimationFrame(state.frame);
      state.frame = 0;
    }
    state.activeMapHero = hero;
    state.heroDialogReturnFocus = source instanceof HTMLElement ? source : one(`[data-map-hero="${hero}"]`, elements.mapHeroes);
    elements.heroDialog.hidden = false;
    elements.heroDialog.dataset.hero = hero;
    updateHeroDialog();
    updateMapHeroes();
    updateHud(true);
    schedule(() => elements.heroDialogTitle?.focus({ preventScroll: true }), 20);
  }

  function closeHeroDialog(options = {}) {
    if (!state.activeMapHero) return;
    const returnTarget = state.heroDialogReturnFocus;
    const shouldResume = options.resume !== false && state.heroDialogPausedBattle && state.phase === "paused" && isActive();
    state.activeMapHero = null;
    state.heroDialogReturnFocus = null;
    state.heroDialogPausedBattle = false;
    if (elements?.heroDialog) {
      elements.heroDialog.hidden = true;
      delete elements.heroDialog.dataset.hero;
    }
    updateMapHeroes();
    if (shouldResume) {
      state.phase = "running";
      state.lastTime = performance.now();
      updateHud(true);
      requestTick();
      announce("Squad dialogue closed. Goblin paperwork resumed.");
    }
    if (options.returnFocus && returnTarget?.isConnected) returnTarget.focus({ preventScroll: true });
  }

  function heroAbilityState(hero) {
    if (hero === "tibo") return { ready: true, text: state.tibo?.armed ? "Reset is armed. Deploy supervision now." : "No restart is armed. The button remains suspicious." };
    const remaining = Math.max(0, Math.ceil((state.heroReadyAt[hero] || 0) - state.simTime));
    if (remaining) return { ready: false, text: `${HERO_DIALOGUE[hero].ability} returns in ${remaining} seconds.` };
    if ((hero === "andrew" || hero === "jason") && !state.enemies.size) return { ready: false, text: "This ability needs at least one goblin packet to make the joke work." };
    return { ready: true, text: HERO_DIALOGUE[hero].ready };
  }

  function updateHeroDialog() {
    const hero = state.activeMapHero;
    if (!hero || !elements?.heroDialog) return;
    const dialogue = HERO_DIALOGUE[hero];
    const ability = heroAbilityState(hero);
    const resolve = Math.ceil(state.heroResolve[hero]);
    if (elements.heroDialogTitle) elements.heroDialogTitle.textContent = dialogue.name;
    if (elements.heroDialogCopy) elements.heroDialogCopy.textContent = dialogue.copy;
    if (elements.heroDialogStatus) elements.heroDialogStatus.textContent = `${resolve}/${HERO_RESOLVE_MAX[hero]} Last Stand resolve at the ${dialogue.post}. ${ability.text}`;
    if (elements.heroDialogAction) {
      elements.heroDialogAction.textContent = dialogue.ability;
      elements.heroDialogAction.disabled = !ability.ready;
    }
  }

  function onHeroDialogAction() {
    const hero = state.activeMapHero;
    if (!hero) return;
    activateHero(hero, elements.heroDialogAction);
  }

  function updateMapHeroes() {
    if (!elements?.mapHeroes) return;
    all("[data-map-hero]", elements.mapHeroes).forEach((button) => {
      const hero = button.dataset.mapHero;
      const dialogue = HERO_DIALOGUE[hero];
      const resolve = Math.max(0, state.heroResolve[hero]);
      const maximum = HERO_RESOLVE_MAX[hero];
      const percent = Math.round((resolve / maximum) * 100);
      const ability = heroAbilityState(hero);
      button.style.setProperty("--hero-resolve", `${percent}%`);
      button.classList.toggle("is-wounded", percent > 0 && percent <= 45);
      button.classList.toggle("is-down", percent <= 0);
      button.classList.toggle("is-reset-warning", hero === "tibo" && Boolean(state.tibo?.armed));
      button.classList.toggle("is-finale-running", hero === "jason" && state.finaleActive);
      button.setAttribute("aria-expanded", state.activeMapHero === hero ? "true" : "false");
      button.setAttribute("aria-label", `Open ${dialogue.name}'s battlefield dialogue. ${Math.ceil(resolve)} of ${maximum} Last Stand resolve at the ${dialogue.post}. ${ability.text}`);
      const visibleStatus = one("small", button);
      if (visibleStatus) visibleStatus.textContent = percent <= 0 ? "DOWN · still talkative" : dialogue.post;
      const screenStatus = one("[data-map-hero-status]", button);
      if (screenStatus) screenStatus.textContent = `${Math.ceil(resolve)} resolve. ${percent <= 0 ? "Last Stand exhausted." : `Guarding the ${dialogue.post}.`}`;
    });
    updateHeroDialog();
  }

  function updateHeroStatuses() {
    if (!elements?.heroRoster) return;
    all("[data-hero]", elements.heroRoster).forEach((button) => {
      const hero = button.dataset.hero;
      const status = one("[data-hero-status]", button);
      if (!status) return;
      if (hero === "tibo") {
        const remaining = state.tibo?.armed ? Math.max(0, Math.ceil(state.tibo.triggerAt - state.simTime)) : 0;
        status.textContent = state.tibo?.armed ? `STOP RESET · ${remaining}s` : state.tiboResolvedChapters.has(state.chapter) ? "Reset supervised" : "Nowhere near Reset";
        button.classList.toggle("is-armed", Boolean(state.tibo?.armed));
        button.classList.toggle("is-reset-warning", Boolean(state.tibo?.armed));
        button.disabled = false;
        return;
      }
      const readyAt = state.heroReadyAt[hero] || 0;
      const remaining = Math.max(0, Math.ceil(readyAt - state.simTime));
      const labels = { sam: "Rally", andrew: "Prompt barrage", jason: "Inbox sprint" };
      status.textContent = remaining ? `${labels[hero]} · ${remaining}s` : `${labels[hero]} ready`;
      button.disabled = remaining > 0 || ((hero === "andrew" || hero === "jason") && (!["running", "paused"].includes(state.phase) || !state.enemies.size));
    });
  }

  function guide(name, message) {
    if (!elements?.heroGuide) return;
    const strong = document.createElement("strong");
    strong.textContent = `${name}:`;
    elements.heroGuide.replaceChildren(strong, document.createTextNode(` ${message}`));
  }

  function setTiboWarning(active) {
    elements?.dialog?.classList.toggle("is-tibo-warning", active);
    const button = one("[data-hero='tibo']", elements?.heroRoster || document);
    button?.classList.toggle("is-reset-warning", active);
    button?.classList.toggle("is-armed", active);
  }

  function startFinaleSpectacle() {
    state.finaleActive = true;
    elements.dialog?.classList.add("is-horde-wave");
    state.finaleStartedAt = state.simTime;
    state.finalePulseAt = state.simTime + 3.5;
    if (elements.jasonRunner) elements.jasonRunner.hidden = false;
    drawHorde(performance.now(), true);
    alertPlayer("Finale started. Jason is being chased by exactly one thousand logical goblins represented by forty bounded packets.");
    guide("Jason", "I have one thousand goblins behind me and exactly zero unread-count filters left.");
  }

  function drawHorde(now, force = false) {
    const canvas = elements.canvas;
    if (!canvas || (!state.finaleActive && !state.heroDashUntil)) return;
    if (!force && now - state.hordeLastDraw < 32) return;
    state.hordeLastDraw = now;
    const context = canvas.getContext("2d");
    if (!context) return;
    const width = canvas.width || 1200;
    const height = canvas.height || 700;
    context.clearRect(0, 0, width, height);
    const total = state.finaleActive ? 1000 : Math.min(220, Math.max(40, [...state.enemies.values()].reduce((sum, enemy) => sum + enemy.count, 0) * 4));
    const elapsed = state.reduced ? 0 : Math.max(0, state.simTime - (state.finaleStartedAt || state.simTime));
    context.save();
    context.globalAlpha = state.finaleActive ? 0.34 : 0.22;
    for (let index = 0; index < total; index += 1) {
      const row = index % 34;
      const column = Math.floor(index / 34);
      const wobble = ((index * 47) % 19) - 9;
      const x = width - ((column * 39 + row * 7 + elapsed * (18 + index % 5)) % (width + 90)) + 35;
      const y = 45 + ((row * 19 + column * 13 + wobble) % Math.max(80, height - 90));
      const size = 2 + (index % 3);
      context.fillStyle = index % 11 === 0 ? "#d8ff8a" : index % 5 === 0 ? "#78d66d" : "#9cff72";
      context.fillRect(x - size, y - size, size * 2, size * 2);
      context.fillRect(x - size - 2, y - 1, 2, 2);
      context.fillRect(x + size, y - 1, 2, 2);
    }
    context.restore();
    if (elements.jasonRunner) {
      const position = state.reduced ? 22 : 19 + Math.sin(elapsed * 2.4) * 4;
      elements.jasonRunner.style.left = `${position}%`;
      elements.jasonRunner.style.top = `${45 + Math.sin(elapsed * 3.1) * 12}%`;
    }
  }

  function stopFinaleSpectacle() {
    state.finaleActive = false;
    state.heroDashUntil = 0;
    elements?.dialog?.classList.remove("is-horde-wave");
    if (elements?.jasonRunner) {
      elements.jasonRunner.hidden = true;
      elements.jasonRunner.removeAttribute("style");
    }
    const canvas = elements?.canvas;
    const context = canvas?.getContext?.("2d");
    if (context && canvas) context.clearRect(0, 0, canvas.width, canvas.height);
  }

  function awardWaveMilestones() {
    const milestones = {
      10: ["first-goblin-decade", "First Goblin Decade", "Cleared ten waves and learned that goblin onboarding has no end date.", "10"],
      25: ["leash-offsite", "Leash Offsite Survivor", "Protected the thread kennel through twenty-five waves of strategic zoomies.", "🐕"],
      50: ["roadmap-has-teeth", "The Roadmap Has Teeth", "Reached wave fifty without appointing a goblin product owner.", "50"],
      75: ["toggle-town-hall", "Toggle Town Hall Veteran", "Survived seventy-five waves and several mutually exclusive truths.", "75"],
      90: ["friday-459", "Friday at 4:59", "Entered the final chapter with production still technically visible.", "90"],
    };
    const entry = milestones[state.waveNumber];
    if (entry && !state.milestoneBadges.has(entry[0])) {
      state.milestoneBadges.add(entry[0]);
      awardBadge(...entry);
    }
    if (state.waveNumber % 10 === 0) {
      const chapter = state.waveNumber / 10;
      awardBadge(`goblin-chapter-${chapter}`, `Goblin Chapter ${chapter} Closed`, `Completed chapter ${chapter} of ten with the office still using verbs.`, "✓");
    }
  }

  function finish(won, customCopy = "") {
    if (["won", "lost", "restoring", "idle"].includes(state.phase)) return;
    closeHeroDialog({ resume: false });
    state.phase = won ? "won" : "lost";
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    clearTimers();
    clearEffects();
    stopFinaleSpectacle();
    setTiboWarning(false);
    elements.dialog.classList.toggle("siege-won", won);
    elements.dialog.classList.toggle("siege-lost", !won);
    all(".siege-header, .siege-command-strip, .siege-layout", elements.dialog).forEach((section) => {
      section.inert = true;
      section.setAttribute("aria-hidden", "true");
    });
    if (elements.result) elements.result.hidden = false;
    if (elements.resultTitle) elements.resultTitle.textContent = won ? "Promoted to Principal Goblin Wrangler" : "The goblins shipped themselves";
    if (elements.resultCopy) elements.resultCopy.textContent = customCopy || (won
      ? "One hundred waves and exactly one thousand finale goblins were handled locally. Jason would like to stop running now."
      : "Projects are crumbs, buttons are sticky, and the dogs have requested a union representative.");
    state.enemies.forEach((enemy) => enemy.node.remove());
    state.enemies.clear();
    elements.entities.replaceChildren();
    if (elements.campaignProgress && won) {
      elements.campaignProgress.value = WAVE_COUNT;
      elements.campaignProgress.setAttribute("aria-label", `Campaign progress, ${WAVE_COUNT} of ${WAVE_COUNT} waves cleared`);
    }
    if (won) {
      awardBadge("principal-goblin-wrangler", "Principal Goblin Wrangler", "Cleared all 100 waves, including 1,000 finale goblins in 40 bounded packets.", "🏆");
    } else {
      awardBadge("goblin-market-fit", "Goblin-Market Fit", "Lost an office to goblins and immediately called it a pilot program.", "♛");
    }
    toast(won ? "The hundred-wave office is defended!" : "Goblin-market fit achieved.", won ? "The thread dogs are demanding ceremonial helmets." : "Restore from the extremely local backup whenever dignity permits.", won ? "🏆" : "♛", 4800);
    if (elements.alert) elements.alert.textContent = `${elements.resultTitle?.textContent}. ${elements.resultCopy?.textContent}`;
    schedule(() => (elements.resultTitle || elements.restart || elements.restore)?.focus({ preventScroll: true }), 40);
    window.dispatchEvent(new CustomEvent("unstable:goblin-finish", { detail: { won, wave: state.waveNumber } }));
  }

  function inspectCampaign() {
    const campaign = campaignModule();
    if (!campaign) return Object.freeze({ ready: false });
    const finale = waveSpec(WAVE_COUNT);
    const facts = {
      ready: Boolean(finale),
      waveCount: WAVE_COUNT,
      chapterCount: CHAPTER_COUNT,
      defenseTypeNames: Object.freeze(Object.keys(campaign.defenses)),
      defenseTypeCount: Object.keys(campaign.defenses).length,
      goblinTypeNames: Object.freeze(Object.keys(campaign.goblins)),
      goblinTypeCount: Object.keys(campaign.goblins).length,
      wave100LogicalTotal: finale?.logicalTotal || 0,
      wave100PacketCount: finale?.packets.length || 0,
      maxActiveEntities: MAX_ACTIVE_ENTITIES,
      samGuidanceWaves: SAM_GUIDANCE_WAVES,
      towerCapacity: MAX_SITE_DEFENSES,
      wallCapacity: MAX_LANE_DEFENSES,
      mapHeroCount: HERO_KEYS.length,
      heroLastLine: true,
      autoMerge: true,
      autoUpgrade: true,
      autoWavesDefault: true,
    };
    return Object.freeze(facts);
  }

  window.UnstableGoblin = Object.freeze({ open, restore, inspectCampaign });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
