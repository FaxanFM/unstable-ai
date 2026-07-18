(() => {
  "use strict";

  const WAVE_COUNT = 100;
  const CHAPTER_SIZE = 10;
  const ACTIVE_CAP = 48;
  const MAX_LEVEL = 4;

  function deepFreeze(value) {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    Object.values(value).forEach(deepFreeze);
    return Object.freeze(value);
  }

  const CHAPTERS = deepFreeze([
    { title: "Unsupervised Onboarding", accent: "#9cff72", pool: ["masher", "runner", "dogcatcher"], boss: "VP of Misclicks", guide: "Start small. Goblins interpret confidence as a build permit." },
    { title: "Scope Creep Sprint", accent: "#69e6ff", pool: ["masher", "runner", "dogcatcher", "chewer", "knight"], boss: "Scopezilla", guide: "Armor has arrived. Documentation and very specific prompts are now strategic." },
    { title: "Thread Dog Park Incident", accent: "#ffd76f", pool: ["dogcatcher", "runner", "knight", "captain", "chewer"], boss: "Chief Leash Officer", guide: "The kennel lane is glowing. That is not a wellness feature." },
    { title: "Plugipedia Brownout", accent: "#9d87ff", pool: ["plug", "runner", "masher", "knight", "longpress"], boss: "Universal Adapter", guide: "Plug Snatchers borrow tokens at extremely goblin interest rates." },
    { title: "Garden of Forking Prompts", accent: "#ff9cd8", pool: ["fork", "mite", "vague", "runner", "chewer"], boss: "Roadmap Eater", guide: "Fork Goblins become two smaller meetings when resolved." },
    { title: "Reply-All Nebula", accent: "#8ef1c4", pool: ["shaman", "longpress", "twins", "knight", "dogcatcher"], boss: "Calendar Hydra", guide: "Reply-All Shamans heal the thread. Review them first, politely but firmly." },
    { title: "Haunted README", accent: "#c3a7ff", pool: ["phantom", "vague", "burrower", "shaman", "fork"], boss: "Undocumented Behavior", guide: "Phantom requirements dislike README light and direct questions." },
    { title: "Model Switcheroo", accent: "#70d9ff", pool: ["twins", "captain", "longpress", "burrower", "runner"], boss: "Toggle Tyrant", guide: "The surviving Merge Twin becomes emotionally faster. Resolve both." },
    { title: "Friday Production", accent: "#ffb36b", pool: ["captain", "burrower", "plug", "vague", "shaman", "knight"], boss: "Rollback Ogre", guide: "Friday has entered production. Production has declined comment." },
    { title: "Executive Goblin Summit", accent: "#ff7ada", pool: ["captain", "vague", "longpress", "burrower", "phantom", "twins", "shaman"], boss: "Chairgoblin of the Board", guide: "Everything is now a priority. Therefore, nothing is." },
  ]);

  const GOBLINS = deepFreeze({
    masher: { name: "Junior Button Presser", icon: "!", className: "goblin-masher", lane: "controls", hp: 4, speed: 0.064, turnStep: 0.14, reward: 7 },
    dogcatcher: { name: "Thread Dogcatcher", icon: "D", className: "goblin-dogcatcher", lane: "threads", hp: 5, speed: 0.057, turnStep: 0.125, reward: 9 },
    chewer: { name: "Project Corner Chewer", icon: "C", className: "goblin-chewer", lane: "projects", hp: 7, speed: 0.048, turnStep: 0.105, reward: 11 },
    runner: { name: "Agile Scope Creeper", icon: ">", className: "goblin-runner", lane: "random", hp: 3, speed: 0.083, turnStep: 0.17, reward: 7 },
    knight: { name: "Clipboard Knight", icon: "K", className: "goblin-knight", lane: "random", hp: 12, speed: 0.042, turnStep: 0.09, reward: 15, armor: 2 },
    shaman: { name: "Reply-All Shaman", icon: "@", className: "goblin-shaman", lane: "random", hp: 8, speed: 0.05, turnStep: 0.11, reward: 14, heals: 2, healEvery: 1.5 },
    fork: { name: "Fork Goblin", icon: "Y", className: "goblin-fork", lane: "projects", hp: 6, speed: 0.058, turnStep: 0.12, reward: 10, splitsInto: "mite", splitCount: 2 },
    mite: { name: "TODO Mite", icon: "t", className: "goblin-mite", lane: "random", hp: 2, speed: 0.092, turnStep: 0.19, reward: 3 },
    phantom: { name: "Phantom Requirement", icon: "?", className: "goblin-phantom", lane: "random", hp: 5, speed: 0.065, turnStep: 0.135, reward: 12, stealth: true },
    plug: { name: "Plug Snatcher", icon: "P", className: "goblin-plug", lane: "controls", hp: 7, speed: 0.06, turnStep: 0.13, reward: 13, stealsTokens: 8 },
    twins: { name: "Merge Conflict Twins", icon: "2", className: "goblin-twins", lane: "random", hp: 9, speed: 0.055, turnStep: 0.12, reward: 15, twinHaste: 1.24 },
    longpress: { name: "Button Long-Presser", icon: "_", className: "goblin-longpress", lane: "controls", hp: 10, speed: 0.046, turnStep: 0.1, reward: 16, disablesTower: 2 },
    burrower: { name: "Backlog Burrower", icon: "B", className: "goblin-burrower", lane: "random", hp: 11, speed: 0.052, turnStep: 0.11, reward: 16, bypassesFirstWall: true, wallDamage: 2 },
    captain: { name: "Rubber Stamp Captain", icon: "R", className: "goblin-captain", lane: "random", hp: 14, speed: 0.044, turnStep: 0.095, reward: 19, auraSpeed: 1.2, auraArmor: 1 },
    vague: { name: "Vague Requirement", icon: "~", className: "goblin-vague", lane: "projects", hp: 13, speed: 0.05, turnStep: 0.105, reward: 18, resistsPrompts: true },
    boss: { name: "Chapter Boss", icon: "V", className: "goblin-boss", lane: "random", hp: 44, speed: 0.034, turnStep: 0.077, reward: 48, armor: 1, boss: true },
    horde: { name: "Unread Goblin Multipack", icon: "25", className: "goblin-horde", lane: "random", hp: 34, speed: 0.059, turnStep: 0.125, reward: 25, unitCount: 25, squad: true },
    finalBoss: { name: "Chairgoblin and 24 Direct Reports", icon: "100", className: "goblin-boss goblin-final", lane: "controls", hp: 260, speed: 0.026, turnStep: 0.06, reward: 250, armor: 4, boss: true, unitCount: 25, squad: true },
  });

  const DEFENSES = deepFreeze({
    zapper: { name: "Rejected Semicolon", fusion: "Syntax Singularity", icon: ";", placement: "site", kind: "attack", cost: 25, range: 2.55, damage: 1.3, cooldown: 0.38, projectile: ";", hp: 34, chainAtFusion: 5 },
    ballista: { name: "Prompt Ballista", fusion: "Please Be Specific Cannon", icon: "?", placement: "site", kind: "attack", cost: 40, range: 3.75, damage: 4.2, cooldown: 1.18, projectile: "?", hp: 38, splash: 1.2, pierceAtFusion: true, promptDamage: true },
    docs: { name: "README Lighthouse", fusion: "Complete Documentation", icon: "R", placement: "site", kind: "attack", cost: 55, range: 3.2, damage: 1.2, cooldown: 0.9, projectile: "README", hp: 40, slow: 0.52, slowFor: 1.8, reveals: true, globalAtFusion: true },
    mortar: { name: "Merge Conflict Mortar", fusion: "Resolve All", icon: "M", placement: "site", kind: "attack", cost: 70, range: 4.4, minRange: 1.2, damage: 6, cooldown: 1.75, projectile: "<<<<", hp: 42, splash: 2.4 },
    fan: { name: "Context Window Fan", fusion: "Infinite Context Window", icon: "F", placement: "site", kind: "attack", cost: 60, range: 3.1, damage: 0.8, cooldown: 0.72, projectile: "whoosh", hp: 36, push: 0.035, lanePushAtFusion: true },
    duck: { name: "Rubber Duck Oracle", fusion: "Senior Rubber Duck", icon: "D", placement: "site", kind: "attack", cost: 65, range: 2.75, damage: 2.2, cooldown: 0.72, projectile: "quack", hp: 44, auraDamage: 1.18, auraRange: 1.12, copyShotAtFusion: 4 },
    captcha: { name: "CAPTCHA Catapult", fusion: "Select Every Goblin", icon: "C", placement: "site", kind: "attack", cost: 75, range: 3.3, damage: 2.8, cooldown: 1.35, projectile: "[ ]", hp: 40, stun: 0.8, stripsBuffs: true, swarmStunAtFusion: true },
    coffee: { name: "Production Coffee", fusion: "Production Espresso", icon: "K", placement: "site", kind: "support", cost: 85, range: 2.2, damage: 0, cooldown: 1, hp: 48, auraCooldown: 0.78, income: 3, globalAtFusion: true },
    termsWall: { name: "Terms & Conditions", fusion: "Terms Nobody Read", icon: "#", placement: "lane", kind: "wall", cost: 30, hp: 30, reflect: 0.3, maxPerLane: 2 },
    rateGate: { name: "Rate-Limit Gate", fusion: "Infinite Retry-After", icon: "|", placement: "lane", kind: "wall", cost: 50, hp: 22, charges: 12, bounceEvery: 3, bounce: 0.18, maxPerLane: 2 },
  });

  const HEROES = deepFreeze({
    sam: { name: "Sam", ability: "Stand-up, Everyone", cooldownWaves: 4, copy: "Leads the fictional squad, repairs the office, and identifies the loudest lane." },
    andrew: { name: "Andrew", ability: "Prompt Barrage", cooldownWaves: 3, copy: "Attacks with six increasingly specific predefined prompts." },
    jason: { name: "Jason", ability: "Inbox Zero Sprint", cooldownWaves: 5, copy: "Runs the wrong way through the horde and makes every goblin follow." },
    tibo: { name: "Tibo", ability: "Reset Roulette", cooldownWaves: 7, copy: "Randomly reaches for Reset; the team may intervene before the checkpoint restarts." },
  });

  function hashSeed(input) {
    const text = String(input);
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function seededRandom(seedInput) {
    let seed = hashSeed(seedInput) || 1;
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getChapter(waveNumber) {
    const safe = clamp(Math.floor(Number(waveNumber) || 1), 1, WAVE_COUNT);
    return CHAPTERS[Math.floor((safe - 1) / CHAPTER_SIZE)];
  }

  function makeTiboPlan(runSeed = 1977) {
    const random = seededRandom(`${runSeed}:tibo`);
    return Object.freeze(CHAPTERS.map((_, chapterIndex) => {
      const localWave = 3 + Math.floor(random() * 7);
      return chapterIndex * CHAPTER_SIZE + localWave;
    }));
  }

  function makeWaveSpec(waveNumber, runSeed = 1977) {
    const number = clamp(Math.floor(Number(waveNumber) || 1), 1, WAVE_COUNT);
    const chapterIndex = Math.floor((number - 1) / CHAPTER_SIZE);
    const chapter = CHAPTERS[chapterIndex];
    const random = seededRandom(`${runSeed}:wave:${number}`);
    const hpScale = 1 + 0.034 * (number - 1) + 0.07 * chapterIndex;
    const speedScale = Math.min(1.65, 1 + 0.0045 * (number - 1) + 0.018 * chapterIndex);
    const gap = Math.max(150, Math.round(720 - 4.2 * number - 18 * chapterIndex));

    if (number === WAVE_COUNT) {
      return deepFreeze({
        number,
        chapterIndex,
        chapterTitle: chapter.title,
        title: "Jason and the Thousand Unread Goblins",
        groups: [
          { type: "horde", count: 39, unitCount: 25, gap: 155 },
          { type: "finalBoss", count: 1, unitCount: 25, gap: 220 },
        ],
        logicalTotal: 1000,
        packetCount: 40,
        hpScale,
        speedScale,
        gap,
        bossName: chapter.boss,
        spectacle: "jason-chase",
        tiboArmed: false,
      });
    }

    const population = Math.min(84, 6 + Math.floor(0.62 * number) + 2 * chapterIndex + (number % 5 === 0 ? 8 : 0));
    const bossWave = number % CHAPTER_SIZE === 0;
    const eliteWave = number % 5 === 0;
    const ordinaryCount = Math.max(1, population - (bossWave ? 1 : 0));
    const counts = new Map();
    for (let index = 0; index < ordinaryCount; index += 1) {
      const type = chapter.pool[Math.floor(random() * chapter.pool.length)];
      counts.set(type, (counts.get(type) || 0) + 1);
    }
    let eliteRemaining = eliteWave ? Math.min(4, 1 + Math.floor(number / 25)) : 0;
    const groups = [];
    [...counts.entries()].forEach(([type, count]) => {
      const groupGap = Math.max(120, gap + Math.round((random() - 0.5) * 80));
      const eliteCount = Math.min(count, eliteRemaining);
      if (eliteCount > 0) {
        groups.push({ type, count: eliteCount, unitCount: 1, gap: groupGap, elite: true });
        eliteRemaining -= eliteCount;
      }
      if (count > eliteCount) {
        groups.push({ type, count: count - eliteCount, unitCount: 1, gap: groupGap, elite: false });
      }
    });
    if (bossWave) groups.push({ type: "boss", count: 1, unitCount: 1, gap: Math.max(240, gap) });

    const milestoneTitles = {
      10: "The First Performance Review",
      25: "Chief Leash Officer Offsite",
      50: "The Roadmap Has Teeth",
      75: "Toggle Tyrant Town Hall",
      90: "Friday at 4:59 PM",
    };
    return deepFreeze({
      number,
      chapterIndex,
      chapterTitle: chapter.title,
      title: milestoneTitles[number] || `${chapter.title}: Incident ${String(number).padStart(3, "0")}`,
      groups,
      logicalTotal: population,
      packetCount: population,
      hpScale,
      speedScale,
      gap,
      bossName: bossWave ? chapter.boss : null,
      spectacle: null,
      tiboArmed: makeTiboPlan(runSeed).includes(number),
    });
  }

  function getDefenseStats(type, level = 1) {
    const definition = DEFENSES[type];
    if (!definition) return null;
    const safeLevel = clamp(Math.floor(Number(level) || 1), 1, MAX_LEVEL);
    const damageMultipliers = [1, 1, 1.65, 2.6, 3.8];
    const cooldownMultipliers = [1, 1, 0.9, 0.78, 0.64];
    const hpMultipliers = [1, 1, 1.55, 2.35, 3.3];
    return Object.freeze({
      ...definition,
      level: safeLevel,
      name: safeLevel === MAX_LEVEL ? definition.fusion : definition.name,
      damage: (definition.damage || 0) * damageMultipliers[safeLevel],
      range: (definition.range || 0) + Math.max(0, safeLevel - 1) * 0.22,
      cooldown: (definition.cooldown || 1) * cooldownMultipliers[safeLevel],
      hp: Math.round((definition.hp || 30) * hpMultipliers[safeLevel]),
      splash: (definition.splash || 0) * (1 + Math.max(0, safeLevel - 1) * 0.22),
      slowFor: (definition.slowFor || 0) * (1 + Math.max(0, safeLevel - 1) * 0.18),
      push: (definition.push || 0) * (1 + Math.max(0, safeLevel - 1) * 0.22),
      income: (definition.income || 0) * safeLevel,
    });
  }

  function upgradeCost(type, currentLevel) {
    const definition = DEFENSES[type];
    if (!definition || currentLevel >= MAX_LEVEL) return 0;
    return Math.max(5, Math.round((definition.cost * (0.45 + 0.45 * currentLevel)) / 5) * 5);
  }

  function inspect() {
    const finale = makeWaveSpec(100, 1977);
    return Object.freeze({
      waveCount: WAVE_COUNT,
      chapterCount: CHAPTERS.length,
      defenseCount: Object.keys(DEFENSES).length,
      defenseTypes: Object.freeze(Object.keys(DEFENSES)),
      goblinCount: Object.keys(GOBLINS).length,
      goblinTypes: Object.freeze(Object.keys(GOBLINS)),
      heroCount: Object.keys(HEROES).length,
      maxActiveEntities: ACTIVE_CAP,
      finaleLogicalTotal: finale.logicalTotal,
      finalePacketCount: finale.packetCount,
    });
  }

  window.UnstableGoblinCampaign = deepFreeze({
    WAVE_COUNT,
    CHAPTER_SIZE,
    ACTIVE_CAP,
    MAX_LEVEL,
    CHAPTERS,
    GOBLINS,
    DEFENSES,
    HEROES,
    getChapter,
    getDefenseStats,
    upgradeCost,
    makeTiboPlan,
    makeWaveSpec,
    inspect,
  });
})();
