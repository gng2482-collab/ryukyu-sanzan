/* ==========================================================
   琉球三山統一 — ゲームエンジン V3
   ・19拠点・現実的海路・長距離行軍消耗
   ・3合インタラクティブ・カード(じゃんけん)合戦
   ・お任せプレイ（尚巴志統一AI）
   ・歴代オールスター「琉球群雄集結」モード
   ・ユタ／神女のお告げ（判じ）システム
   ========================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RyukyuEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SAVE_KEY = "ryukyu_sanzan_save_v6";
  const CLEAR_KEY = "ryukyu_sanzan_cleared_v1";
  const CLEAR_SCENARIOS_KEY = "ryukyu_sanzan_cleared_scenarios_v1";

  function getGrandData() {
    if (typeof window !== "undefined" && window.RyukyuGrandData) return window.RyukyuGrandData;
    if (typeof require === "function") {
      try { return require("./grand_data.js"); } catch (_) {}
    }
    return { REMOVED_LAND_EDGES: [], EXTRA_SEA_EDGES: [], EXTRA_ISLAND_PLACES: {}, GRAND_LORDS: [], SATSUMA_OFFICERS: [] };
  }

  function getScenariosData() {
    if (typeof window !== "undefined" && window.RyukyuScenariosData) return window.RyukyuScenariosData;
    if (typeof require === "function") {
      try { return require("./scenarios_data.js"); } catch (_) {}
    }
    return { SCENARIO_ORDER: ["historical", "gosamaru_amawari", "shoshin", "grand"], SCENARIO_META: {}, S2_FACTIONS: [], S3_CONFIG: null, SCENARIO_ENDINGS: {}, getScenarioScheduledEvents: () => null };
  }

  function getTacticsItems() {
    if (typeof window !== "undefined" && window.RyukyuTacticsItems) return window.RyukyuTacticsItems;
    if (typeof require === "function") {
      try { return require("./tactics_items.js"); } catch (_) {}
    }
    return null;
  }

  function getEffStats(state, officerOrId) {
    const ti = getTacticsItems();
    if (ti && typeof ti.getEffectiveStats === "function") return ti.getEffectiveStats(state, officerOrId);
    const o = typeof officerOrId === "string" ? state?.officers?.[officerOrId] : officerOrId;
    return o?.stats || { leadership: 60, valor: 60, strategy: 60, governance: 60, diplomacy: 60 };
  }

  function tryGrantItem(state, itemId) {
    const ti = getTacticsItems();
    if (!ti || typeof ti.grantItem !== "function") return null;
    const item = ti.grantItem(state, itemId);
    if (item) {
      addNews(state, `🗡️ 名宝「${item.name}」（${ti.formatBonusShort(item.bonuses)}）を入手した！`);
    }
    return item;
  }

  function getPlayerFactionId(state) {
    return state?.playerFactionId || "chuzan";
  }

  function isRemovedLandEdge(a, b) {
    const gd = getGrandData();
    return (gd.REMOVED_LAND_EDGES || []).some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function turnToCalendar(turn, stateOrOpts = null) {
    const startYear = stateOrOpts?.startYear || 1415;
    const startSeason = stateOrOpts?.startSeason || "秋";
    if (startSeason === "春") {
      const offset = Math.max(0, turn - 1);
      const year = startYear + Math.floor(offset / 2);
      const season = offset % 2 === 0 ? "春" : "秋";
      return { year, season, label: `${year}年 ${season}` };
    }
    const year = startYear + Math.floor(turn / 2);
    const season = turn % 2 === 1 ? "秋" : "春";
    return { year, season, label: `${year}年 ${season}` };
  }

  function getDeadlineCalendar(state) {
    const maxT = state?.maxTurns || 29;
    const cal = turnToCalendar(maxT, state);
    return {
      turn: maxT,
      year: cal.year,
      season: cal.season,
      label: cal.label,
      compact: `${cal.year}年${cal.season}`,
      fullText: `第${maxT}期：${cal.year}年${cal.season}`
    };
  }

  function buildIndexes(rawData, mode = null) {
    const gd = getGrandData();
    const sd = getScenariosData();
    const peopleById = {};
    for (const p of rawData.historical.people) peopleById[p.id] = p;
    const placesById = {};
    for (const p of rawData.historical.places) placesById[p.id] = p;
    const factionsById = {};
    for (const f of rawData.historical.factions) factionsById[f.id] = f;
    const sourcesById = {};
    for (const s of rawData.historical.sources) sourcesById[s.id] = s;
    const titleHoldersById = {};
    for (const t of rawData.historical.titleHolders) titleHoldersById[t.id] = t;

    const adj = {};
    const seaAdj = {};
    for (const pt of rawData.gameDesign.scenario.points) {
      adj[pt.placeId] = [];
      seaAdj[pt.placeId] = [];
    }
    for (const sid of ["miyako", "yaeyama", "kume", "izena", "amami"]) {
      adj[sid] = [];
      seaAdj[sid] = [];
    }
    for (const [a, b] of rawData.gameDesign.scenario.edges) {
      if (isRemovedLandEdge(a, b)) continue;
      if (adj[a] && adj[b]) {
        adj[a].push(b);
        adj[b].push(a);
      }
    }
    const scenarioSeaEdges = mode && sd.SCENARIO_META?.[mode]?.extraSeaEdges ? sd.SCENARIO_META[mode].extraSeaEdges : [];
    const allSeaEdges = [
      ...(rawData.gameDesign.scenario.seaEdges || []),
      ...(gd.EXTRA_SEA_EDGES || [["naha", "miyako"], ["shimajiri", "miyako"], ["miyako", "yaeyama"], ["naha", "yaeyama"]]),
      ...scenarioSeaEdges
    ];
    for (const [a, b] of allSeaEdges) {
      if (adj[a] && adj[b]) {
        if (!adj[a].includes(b)) adj[a].push(b);
        if (!adj[b].includes(a)) adj[b].push(a);
        if (!seaAdj[a].includes(b)) seaAdj[a].push(b);
        if (!seaAdj[b].includes(a)) seaAdj[b].push(a);
      }
    }

    return { peopleById, placesById, factionsById, sourcesById, titleHoldersById, adj, seaAdj };
  }

  function createInitialState(rawData, options = {}) {
    const validModes = ["historical", "gosamaru_amawari", "shoshin", "grand", "allstar"];
    const mode = validModes.includes(options.mode) ? options.mode : "historical";
    const sc = rawData.gameDesign.scenario;
    const sd = getScenariosData();
    const meta = sd.SCENARIO_META?.[mode] || sd.SCENARIO_META?.historical || { startYear: 1415, startSeason: "秋", maxTurns: sc.turnConfig.maxTurns, defaultCam: "all" };
    const idx = buildIndexes(rawData, mode);
    const gd = getGrandData();
    const startYear = meta.startYear || 1415;
    const startSeason = meta.startSeason || "秋";
    const defaultCam = meta.defaultCam || "all";

    const factions = {};
    for (const [fid, cfg] of Object.entries(sc.initialFactionStates)) {
      factions[fid] = {
        id: fid,
        name: idx.factionsById[fid]?.name || fid,
        shortName: cfg.shortName,
        color: cfg.color,
        gold: cfg.gold,
        food: cfg.food,
        prestige: cfg.prestige,
        hasGift: false,
        alive: true,
        truceUntil: {},
        tradeCooldowns: { ming: 0, siam: 0, muromachi: 0, joseon: 0 },
        pendingTrades: []
      };
    }

    const places = {};
    for (const pt of sc.points) {
      const hist = idx.placesById[pt.placeId];
      places[pt.placeId] = {
        id: pt.placeId,
        name: hist.name,
        reading: hist.reading,
        area: hist.area,
        owner: pt.ownerFactionId,
        px: pt.px,
        py: pt.py,
        wx: pt.wx || pt.px,
        wy: pt.wy || pt.py,
        x: pt.x,
        y: pt.y,
        terrain: pt.terrain || "hill",
        role: pt.role,
        siteNote: pt.siteNote || hist.siteNote || "",
        troops: pt.initialTroops,
        movedTroops: 0,
        defense: pt.defense,
        development: pt.development,
        goldMult: pt.goldMult || 1.0,
        foodMult: pt.foodMult || 1.0,
        ownerBonusFaction: pt.ownerBonusFaction || null,
        isTradePort: !!pt.isTradePort,
        victoryTarget: !!pt.victoryTarget,
        unstableTurns: 0,
        schemeTurns: 0,
        schemeType: null
      };
    }

    const officers = {};
    for (const r of sc.roster) {
      const hist = idx.peopleById[r.personId];
      officers[r.personId] = {
        id: r.personId,
        name: hist.name,
        reading: hist.reading,
        faction: r.factionId,
        originalFaction: r.factionId,
        placeId: r.initialPlaceId,
        active: r.initialPlaceId !== null,
        retired: false,
        dead: false,
        capturedBy: null,
        acted: false,
        movedThisTurn: false,
        title: r.title,
        promotedTitle: r.promotedTitle || null,
        stats: deepClone(r.stats),
        trait: deepClone(r.trait),
        trump: deepClone(r.trump || { name: "全軍突撃", desc: "渾身の一撃！", kind: "charge" }),
        role: r.role,
        isAllstar: false
      };
    }

    // 群雄集結（歴代オールスターIFモード）：歴代スター＆女性英傑＋懐機・尚忠が最初から勢揃い！
    // ※オヤケアカハチは沖縄本島統一後に八重山大艦隊で襲来する「真のラスボス」として潜伏！
    if (mode === "allstar") {
      factions.akahachi = {
        id: "akahachi",
        name: "八重山大艦隊（アカハチ軍）",
        shortName: "アカハチ軍",
        color: "#7d0a2b",
        gold: 2400,
        food: 3000,
        prestige: 99,
        hasGift: false,
        alive: false,
        truceUntil: {},
        tradeCooldowns: { ming: 0, siam: 0, muromachi: 0, joseon: 0 },
        pendingTrades: []
      };

      officers.kaiki.active = true;
      officers.kaiki.placeId = "naha";
      officers.chu.active = true;
      officers.chu.placeId = "sashiki";

      for (const a of rawData.gameDesign.allstarOfficers || []) {
        const isBoss = a.personId === "oyake_akahachi";
        officers[a.personId] = {
          id: a.personId,
          name: a.name,
          reading: a.reading,
          faction: isBoss ? "akahachi" : a.factionId,
          originalFaction: isBoss ? "akahachi" : a.factionId,
          placeId: isBoss ? null : a.initialPlaceId,
          active: !isBoss,
          retired: false,
          dead: false,
          capturedBy: null,
          acted: false,
          movedThisTurn: false,
          title: a.title,
          promotedTitle: null,
          stats: deepClone(a.stats),
          trait: deepClone(a.trait),
          trump: deepClone(a.trump),
          role: a.era,
          bio: a.bio,
          isAllstar: true
        };
      }
      // 勝連に阿麻和利がいるので勝連の兵・威信も強化、北山・南山も群雄の厚みを持たせる
      places.katsuren.troops = 820;
      places.katsuren.defense = 72;
      places.unten.troops = 680;
      places.itokazu.troops = 680;
      factions.chuzan.gold = 450;
      factions.chuzan.food = 600;
    }

    const aji = {};
    for (const a of sc.negotiableTitleHolders) {
      aji[a.factionId] = {
        id: a.factionId,
        titleHolderId: a.titleHolderId,
        placeId: a.placeId,
        name: mode === "allstar" && a.factionId === "katsuren" ? "阿麻和利（勝連）" : a.name,
        reading: a.reading,
        isNorthern: a.isNorthern !== false,
        friendship: deepClone(a.initialFriendship),
        passageThreshold: a.passageThreshold,
        allyThreshold: a.allyThreshold,
        reinforcementTroops: a.reinforcementTroops,
        alliedWithChuzan: false,
        conquered: false
      };
    }

    const unlockedPeople = new Set([
      "hashi", "shisho", "gosamaru", "hananchi", "honbu", "taromai",
      "satto", "bunei", "haniji", "min", "shosatto", "oooso", "tabuchi",
      "oeishi", "taiki", "samekawa", "mazuru",
      "yongle", "chen", "yang"
    ]);
    if (mode === "allstar") {
      unlockedPeople.add("kaiki");
      unlockedPeople.add("chu");
    }

    let playerFactionId = "chuzan";
    let playerHomePlaceId = "shuri";
    let initSelectedPlaceId = "nago";
    let initSpeaker = { speakerId: "hashi", speakerName: "尚巴志", speakerTitle: "中山世子" };
    let openingTalk =
      mode === "allstar"
        ? "時空を超えて琉球の英雄・女傑たちが集ったぞ！百度踏揚・オギヤカ・尚真・鬼大城と共に、阿麻和利や攀安知ら群雄と覇を競おう！"
        : sc.dialogues?.hashi?.opening || "三山統一の歩みを始めよう！";

    // 第3シナリオ「琉球群星大乱」：全25城に古琉球〜幕末の英傑62名が割拠！任意勢力選択可！
    if (mode === "grand" && gd.GRAND_LORDS && gd.GRAND_LORDS.length > 0) {
      for (const k of Object.keys(factions)) delete factions[k];
      for (const k of Object.keys(officers)) delete officers[k];
      for (const k of Object.keys(aji)) delete aji[k];

      for (const [islId, isl] of Object.entries(gd.EXTRA_ISLAND_PLACES || {})) {
        places[islId] = {
          ...deepClone(isl),
          owner: "chuzan",
          movedTroops: 0,
          ownerBonusFaction: null,
          unstableTurns: 0,
          schemeTurns: 0,
          schemeType: null
        };
      }

      for (const lord of gd.GRAND_LORDS) {
        factions[lord.factionId] = {
          id: lord.factionId,
          name: lord.factionName,
          shortName: lord.shortName,
          color: lord.color,
          gold: lord.gold,
          food: lord.food,
          prestige: lord.prestige,
          hasGift: false,
          alive: true,
          truceUntil: {},
          tradeCooldowns: { ming: 0, siam: 0, muromachi: 0, joseon: 0 },
          pendingTrades: []
        };
        if (places[lord.placeId]) {
          places[lord.placeId].owner = lord.factionId;
          places[lord.placeId].troops = lord.troops;
          places[lord.placeId].victoryTarget = false;
        }
        officers[lord.officerId] = {
          id: lord.officerId,
          name: lord.name,
          reading: lord.reading,
          faction: lord.factionId,
          originalFaction: lord.factionId,
          placeId: lord.placeId,
          active: true,
          retired: false,
          dead: false,
          capturedBy: null,
          acted: false,
          movedThisTurn: false,
          title: lord.title,
          promotedTitle: null,
          stats: deepClone(lord.stats),
          trait: deepClone(lord.trait),
          trump: deepClone(lord.trump),
          role: lord.era,
          bio: lord.bio,
          isAllstar: true,
          isGrandLord: true
        };
        for (const ret of lord.retainers || []) {
          officers[ret.id] = {
            id: ret.id,
            name: ret.name,
            reading: ret.reading,
            faction: lord.factionId,
            originalFaction: lord.factionId,
            placeId: lord.placeId,
            active: true,
            retired: false,
            dead: false,
            capturedBy: null,
            acted: false,
            movedThisTurn: false,
            title: ret.title,
            promotedTitle: null,
            stats: deepClone(ret.stats),
            trait: deepClone(ret.trait),
            trump: deepClone(ret.trump),
            role: ret.era,
            bio: ret.bio,
            isAllstar: true
          };
        }
      }

      const chosen = gd.GRAND_LORDS.find((l) => l.factionId === options.playerFactionId) || gd.GRAND_LORDS[0];
      playerFactionId = chosen.factionId;
      playerHomePlaceId = chosen.placeId;
      initSelectedPlaceId = chosen.placeId;
      initSpeaker = { speakerId: chosen.officerId, speakerName: chosen.name, speakerTitle: chosen.title };
      openingTalk = `古琉球から幕末までの英傑たちが全25城に集う『琉球群星大乱』開幕！すべての制約が解放された大海原で、琉球全土の統一を目指そう！`;
      factions[playerFactionId].gold += 140;
      factions[playerFactionId].food += 200;
    }

    // シナリオ2：護佐丸・阿麻和利の乱（1458年・中南部11城・3勢力選択）
    if (mode === "gosamaru_amawari" && sd.S2_FACTIONS && sd.S2_FACTIONS.length > 0) {
      for (const k of Object.keys(factions)) delete factions[k];
      for (const k of Object.keys(officers)) delete officers[k];
      for (const k of Object.keys(aji)) delete aji[k];
      const allowed = new Set(meta.allowedPlaceIds || []);
      for (const pid of Object.keys(places)) {
        if (!allowed.has(pid)) delete places[pid];
        else places[pid].victoryTarget = (meta.keyCastleIds || []).includes(pid);
      }
      for (const fdef of sd.S2_FACTIONS) {
        factions[fdef.id] = {
          id: fdef.id,
          name: fdef.name,
          shortName: fdef.shortName,
          color: fdef.color,
          gold: fdef.gold,
          food: fdef.food,
          prestige: fdef.prestige,
          hasGift: false,
          alive: true,
          truceUntil: {},
          tradeCooldowns: { ming: 0, siam: 0, muromachi: 0, joseon: 0 },
          pendingTrades: []
        };
        for (const [pid, pcfg] of Object.entries(fdef.places || {})) {
          if (!places[pid]) continue;
          places[pid].owner = fdef.id;
          places[pid].troops = pcfg.troops;
          places[pid].defense = pcfg.defense;
          places[pid].development = pcfg.development;
          if (pid === "katsuren" || pid === "naha") places[pid].isTradePort = true;
        }
        for (const odef of fdef.officers || []) {
          officers[odef.id] = {
            id: odef.id,
            name: odef.name,
            reading: odef.reading,
            faction: fdef.id,
            originalFaction: fdef.id,
            placeId: odef.placeId,
            active: true,
            retired: false,
            dead: false,
            capturedBy: null,
            acted: false,
            movedThisTurn: false,
            title: odef.title,
            promotedTitle: null,
            stats: deepClone(odef.stats),
            trait: deepClone(odef.trait),
            trump: deepClone(odef.trump),
            role: "1458年・護佐丸・阿麻和利の乱",
            bio: odef.bio,
            isAllstar: true,
            isScenarioRuler: odef.id === fdef.leaderId
          };
          unlockedPeople.add(odef.id);
        }
      }
      const chosen = sd.S2_FACTIONS.find((f) => f.id === options.playerFactionId) || sd.S2_FACTIONS[0];
      playerFactionId = chosen.id;
      playerHomePlaceId = chosen.capital;
      initSelectedPlaceId = chosen.capital;
      const leadOff = officers[chosen.leaderId] || Object.values(officers).find((o) => o.faction === chosen.id);
      initSpeaker = { speakerId: leadOff?.id || "shotaikyu", speakerName: leadOff?.name || chosen.rulerName, speakerTitle: leadOff?.title || chosen.shortName };
      openingTalk = chosen.id === "katsuren_amawari"
        ? "肝高の勝連より、新たな琉球の時代を切り拓く！中城の護佐丸と首里王府を制し、南海の覇者となれ！"
        : chosen.id === "nakagusuku_gosamaru"
        ? "この護佐丸、鉄壁の石垣と忠義をもって乱世を鎮めてみせる！勝連の野望を砕き、首里の秩序を守り抜こう！"
        : "万国津梁の鐘を掲げる首里王府の威信を懸け、中城と勝連の動乱を鎮めるぞ！鬼大城・金丸よ、力を貸せ！";
    }

    // シナリオ3：尚真王の時代（1495年・王都＋離島10城・中央集権と先島平定）
    if (mode === "shoshin" && sd.S3_CONFIG) {
      for (const k of Object.keys(factions)) delete factions[k];
      for (const k of Object.keys(officers)) delete officers[k];
      for (const k of Object.keys(aji)) delete aji[k];
      for (const [islId, isl] of Object.entries(gd.EXTRA_ISLAND_PLACES || {})) {
        places[islId] = {
          ...deepClone(isl),
          owner: "shoshin_court",
          movedTroops: 0,
          ownerBonusFaction: null,
          unstableTurns: 0,
          schemeTurns: 0,
          schemeType: null
        };
      }
      const allowed = new Set(meta.allowedPlaceIds || []);
      for (const pid of Object.keys(places)) {
        if (!allowed.has(pid)) delete places[pid];
        else places[pid].victoryTarget = (meta.targetIslandIds || []).includes(pid);
      }
      const allS3Factions = [sd.S3_CONFIG.playerFaction, ...(sd.S3_CONFIG.rivalFactions || [])];
      for (const fdef of allS3Factions) {
        factions[fdef.id] = {
          id: fdef.id,
          name: fdef.name,
          shortName: fdef.shortName,
          color: fdef.color,
          gold: fdef.gold,
          food: fdef.food,
          prestige: fdef.prestige,
          hasGift: false,
          alive: true,
          truceUntil: {},
          tradeCooldowns: { ming: 0, siam: 0, muromachi: 0, joseon: 0 },
          pendingTrades: []
        };
        for (const [pid, pcfg] of Object.entries(fdef.places || {})) {
          if (!places[pid]) continue;
          places[pid].owner = fdef.id;
          places[pid].troops = pcfg.troops;
          places[pid].defense = pcfg.defense;
          places[pid].development = pcfg.development;
        }
        for (const odef of fdef.officers || []) {
          officers[odef.id] = {
            id: odef.id,
            name: odef.name,
            reading: odef.reading,
            faction: fdef.id,
            originalFaction: fdef.id,
            placeId: odef.placeId,
            active: true,
            retired: false,
            dead: false,
            capturedBy: null,
            acted: false,
            movedThisTurn: false,
            title: odef.title,
            promotedTitle: null,
            stats: deepClone(odef.stats),
            trait: deepClone(odef.trait),
            trump: deepClone(odef.trump),
            role: "1495年・尚真王の時代",
            bio: odef.bio,
            isAllstar: true,
            isScenarioRuler: odef.id === fdef.leaderId
          };
          unlockedPeople.add(odef.id);
        }
      }
      const pdef = sd.S3_CONFIG.playerFaction;
      playerFactionId = pdef.id;
      playerHomePlaceId = pdef.capital;
      initSelectedPlaceId = "naha";
      initSpeaker = { speakerId: "shoshin", speakerName: "尚真王", speakerTitle: "第二尚氏第3代国王" };
      openingTalk = "按司の首里集居を進め、琉球の黄金時代を築く時が来た！那覇津と今帰仁から海路を広げ、久米島・宮古・八重山・奄美を王府のもとへ一つに結ぼう！";
    }

    const initCal = turnToCalendar(1, { startYear, startSeason });
    const initMaxTurns = meta.maxTurns || (mode === "grand" ? 48 : sc.turnConfig.maxTurns);

    return {
      schemaVersion: 6,
      inventory: { owned: ["chatannakiri", "gusuku_blueprint"], equippedByOfficer: {}, searchedTurn: 0 },
      mode,
      startYear,
      startSeason,
      defaultCam,
      playerFactionId,
      playerHomePlaceId,
      turn: 1,
      maxTurns: initMaxTurns,
      actionsLeft: mode === "historical" ? sc.turnConfig.actionsPerTurn : 3,
      actionsPerTurn: mode === "historical" ? sc.turnConfig.actionsPerTurn : 3,
      autoRedeployDoneTurn: 0,
      startedAtMs: Date.now(),
      finishedAtMs: null,
      selectedPlaceId: initSelectedPlaceId,
      guideDismissed: false,
      factions,
      places,
      officers,
      aji,
      oracle: {
        usedThisTurn: false,
        battleForesight: null,
        schemeBonus: 0,
        tradeBoost: false,
        lastMessage: null
      },
      flags: {
        hashiKing: mode !== "historical",
        investitureDone: false,
        chuAppointedWarden: false,
        chuEventDone: mode !== "historical",
        kaikiJoined: mode !== "historical",
        firstAjiPactDone: false,
        nakijinConquered: false,
        nakijinUsedScheme: false,
        ryutanDone: mode !== "historical",
        siamBoosted: false,
        akahachiInvaded: false,
        akahachiGraceTurn: null,
        mainIslandUnifiedTurn: null,
        sakishimaAppeared: mode === "grand" || mode === "shoshin",
        satsumaInvaded: false,
        satsumaGraceTurn: null,
        provisionalEndingPending: false,
        provisionalEndingShown: false,
        weaponBoost: false,
        bookBoost: false,
        shuriCompleted: false,
        miyakoTrust: mode === "shoshin" ? 68 : 0,
        whNotified: []
      },
      triggeredEvents: {},
      usedDramaIds: [],
      statsLog: {
        battlesWon: 0,
        battlesLost: 0,
        mingMissions: 0,
        siamMissions: 0,
        tradeSuccessCount: 0,
        tradeGreatCount: 0,
        schemesSucceeded: 0,
        vassalizedCount: 0,
        officersRecruited: 0,
        officersExecuted: 0,
        officersLost: 0
      },
      unlockedPeople: Array.from(unlockedPeople),
      lastSpeech: {
        ...initSpeaker,
        text: openingTalk
      },
      playerTimeline: [
        {
          turn: 1,
          label: initCal.label,
          title: mode === "grand"
            ? `琉球群星大乱（${factions[playerFactionId]?.shortName || ""}）`
            : mode === "gosamaru_amawari"
            ? `護佐丸・阿麻和利の乱（${factions[playerFactionId]?.shortName || ""}）`
            : mode === "shoshin"
            ? "尚真王の時代 — 中央集権と先島平定"
            : "三山並立の最終局面",
          detail:
            mode === "grand"
              ? `${initSpeaker.speakerName}として、古琉球〜幕末の英傑が割拠する全25城の統一へ乗り出す。`
              : mode === "gosamaru_amawari"
              ? `${initSpeaker.speakerName}として、首里・中城・勝連が激突する中南部11城の政変に挑む。`
              : mode === "shoshin"
              ? "尚真王として中央集権を推進し、久米島・宮古・八重山・奄美の4離島平定へ乗り出す。"
              : "父・尚思紹が中山王を務める中、世子・尚巴志として三山統一への歩みを始める。"
        }
      ],
      newsLog: [
        mode === "grand"
          ? `⚔️ 琉球群星大乱 開幕！${initSpeaker.speakerName}率いる軍勢が全25城統一へ動き出す！`
          : mode === "gosamaru_amawari"
          ? `🔥 1458年 春：護佐丸・阿麻和利の乱 開幕！${factions[playerFactionId]?.shortName || ""}が中南部の覇権を懸け動く！`
          : mode === "shoshin"
          ? "👑 1495年 春：尚真王の時代 開幕！中央集権と4離島（久米・宮古・八重山・奄美）平定へ！"
          : `${initCal.label}：三山統一への歩みが始まる。`
      ],
      pendingEvents: [],
      pendingCaptures: [],
      pendingDefenseBattles: [],
      lastAiActions: [],
      lastAiEffects: [],
      ending: null
    };
  }

  function setSpeech(state, speakerId, speakerName, speakerTitle, text) {
    state.lastSpeech = { speakerId, speakerName, speakerTitle, text };
  }

  function unlockPerson(state, personId) {
    if (!personId) return;
    if (!state.unlockedPeople.includes(personId)) state.unlockedPeople.push(personId);
  }

  function addNews(state, text) {
    state.newsLog.unshift(text);
    if (state.newsLog.length > 40) state.newsLog.pop();
  }

  function addTimeline(state, title, detail) {
    const cal = turnToCalendar(state.turn, state);
    state.playerTimeline.push({ turn: state.turn, label: cal.label, title, detail });
  }

  function getFactionOfficers(state, factionId, onlyReady = false) {
    return Object.values(state.officers).filter(
      (o) => o.faction === factionId && o.active && !o.retired && !o.dead && (!onlyReady || !o.acted)
    );
  }

  function getPlaceOfficers(state, placeId) {
    const owner = state.places[placeId]?.owner;
    if (!owner) return [];
    return Object.values(state.officers).filter(
      (o) => o.active && !o.retired && !o.dead && o.placeId === placeId && o.faction === owner
    );
  }

  // ==================== 🌐 世界遺産9資産（琉球王国のグスク及び関連遺産群）の解放＆恩恵 ====================
  function isWorldHeritageUnlocked(state, whId) {
    if (!state) return false;
    const pf = getPlayerFactionId(state);
    const ch = state.factions?.[pf];
    switch (whId) {
      case "wh_shuri":      return state.places.shuri?.owner === pf;
      case "wh_nakijin":    return state.places.nakijin?.owner === pf;
      case "wh_zakimi":     return state.places.zakimi?.owner === pf;
      case "wh_katsuren":   return state.places.katsuren?.owner === pf || (pf === "chuzan" && !!state.aji?.katsuren?.alliedWithChuzan);
      case "wh_nakagusuku": return state.places.nakagusuku?.owner === pf;
      case "wh_sefa":       return state.places.sashiki?.owner === pf;
      case "wh_sonohyan":   return state.places.shuri?.owner === pf && (ch?.prestige || 0) >= 60;
      case "wh_tamaudun":   return !!state.flags?.hashiKing || (ch?.prestige || 0) >= 78 || (state.officers?.shoshin?.faction === pf && state.officers?.shoshin?.active);
      case "wh_shikinaen":  return (state.statsLog?.tradeSuccessCount || 0) >= 2 || (state.statsLog?.tradeGreatCount || 0) >= 1;
      default:              return false;
    }
  }

  function getWorldHeritageStatus(state, rawData) {
    const list = rawData?.gameDesign?.worldHeritageSites || [];
    return list.map((s) => ({ ...s, unlocked: isWorldHeritageUnlocked(state, s.id) }));
  }

  function checkWorldHeritageUnlocks(state, rawData) {
    if (!state.flags.whNotified) state.flags.whNotified = [];
    const list = rawData?.gameDesign?.worldHeritageSites || [];
    const newly = [];
    for (const s of list) {
      if (["wh_shuri", "wh_zakimi", "wh_nakagusuku", "wh_sefa"].includes(s.id)) {
        if (isWorldHeritageUnlocked(state, s.id) && !state.flags.whNotified.includes(s.id)) {
          state.flags.whNotified.push(s.id);
        }
        continue;
      }
      if (isWorldHeritageUnlocked(state, s.id) && !state.flags.whNotified.includes(s.id)) {
        state.flags.whNotified.push(s.id);
        newly.push(s);
        addNews(state, `🌐 世界遺産「${s.name}」の恩恵が解放！（${s.bonusLabel}）`);
        addTimeline(state, `世界遺産「${s.name}」の加護`, `${s.bonusLabel}`);
      }
    }
    return newly;
  }

  function getPlaceIncome(state, placeId) {
    const pl = state.places[placeId];
    let gMult = pl.goldMult;
    let fMult = pl.foodMult;
    if (pl.ownerBonusFaction && pl.owner !== pl.ownerBonusFaction) {
      gMult = pl.terrain === "port" ? 1.25 : 1.0;
      fMult = 1.0;
    }
    let gold = Math.floor(pl.development * gMult);
    let food = Math.floor(pl.development * fMult);
    if (pl.unstableTurns > 0) {
      gold = Math.floor(gold * 0.5);
      food = Math.floor(food * 0.5);
    }
    const offs = getPlaceOfficers(state, placeId);
    if (offs.some((o) => o.id === "chu" && o.faction === pl.owner)) {
      gold = Math.floor(gold * 1.2);
      food = Math.floor(food * 1.2);
    }
    if (offs.some((o) => o.id === "shoshin" && o.faction === pl.owner)) {
      gold = Math.floor(gold * 1.25);
      food = Math.floor(food * 1.25);
    }
    return { gold, food };
  }

  function getFactionIncome(state, factionId) {
    let gold = 0;
    let food = 0;
    for (const pl of Object.values(state.places)) {
      if (pl.owner === factionId) {
        const inc = getPlaceIncome(state, pl.id);
        gold += inc.gold;
        food += inc.food;
      }
    }
    if (factionId === "chuzan" && state.aji.katsuren?.alliedWithChuzan && !state.aji.katsuren.conquered) {
      gold += 35;
    }
    return { gold, food };
  }

  function hasPassageThrough(state, placeId, factionId) {
    const pl = state.places[placeId];
    if (!pl) return false;
    if (pl.owner === factionId) return true;
    if (factionId === "chuzan" && state.aji[pl.owner]) {
      const ajiObj = state.aji[pl.owner];
      return !ajiObj.conquered && ajiObj.friendship.chuzan >= ajiObj.passageThreshold;
    }
    return false;
  }

  function getReachableOwnedPlaces(state, rawData, fromPlaceId, factionId) {
    const idx = buildIndexes(rawData, state?.mode);
    const visited = new Set([fromPlaceId]);
    const queue = [fromPlaceId];
    const result = [];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nxt of idx.adj[cur] || []) {
        if (!state.places[nxt] || visited.has(nxt)) continue;
        if (hasPassageThrough(state, nxt, factionId)) {
          visited.add(nxt);
          queue.push(nxt);
          if (state.places[nxt].owner === factionId) result.push(nxt);
        }
      }
    }
    return result;
  }

  function getAttackSources(state, rawData, targetPlaceId, attackerFactionId) {
    const idx = buildIndexes(rawData, state?.mode);
    const sources = new Set();
    const visited = new Set([targetPlaceId]);
    const queue = [];

    for (const nb of idx.adj[targetPlaceId] || []) {
      if (!state.places[nb]) continue;
      if (state.places[nb].owner === attackerFactionId) sources.add(nb);
      else if (hasPassageThrough(state, nb, attackerFactionId)) {
        visited.add(nb);
        queue.push(nb);
      }
    }
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nb of idx.adj[cur] || []) {
        if (!state.places[nb] || visited.has(nb)) continue;
        if (state.places[nb].owner === attackerFactionId) sources.add(nb);
        else if (hasPassageThrough(state, nb, attackerFactionId)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    return Array.from(sources);
  }

  function isSeaRoute(rawData, srcId, tgtId, mode = null) {
    const idx = buildIndexes(rawData, mode);
    return (idx.seaAdj[srcId] || []).includes(tgtId);
  }

  // ==================== 距離に応じたリアル行軍・渡海消耗計算 ====================
  function calcMarchAttrition(state, rawData, sourcePlaceIds, targetPlaceId) {
    if (!sourcePlaceIds || sourcePlaceIds.length === 0) {
      return { avgDist: 0, attritionRate: 0, extraFoodMult: 1.0, isSea: false, label: "近距離" };
    }
    const tgt = state.places[targetPlaceId];
    let maxDist = 0;
    let hasSea = false;
    for (const sid of sourcePlaceIds) {
      const src = state.places[sid];
      const d = Math.hypot(src.px - tgt.px, src.py - tgt.py);
      if (d > maxDist) maxDist = d;
      if (isSeaRoute(rawData, sid, targetPlaceId, state?.mode)) hasSea = true;
    }
    // 沖縄本島マップ(960x1126): 100px ≈ 約10km相当
    let rate = 0;
    let extraFoodMult = 1.0;
    let label = "近距離（消耗なし）";

    if (hasSea && maxDist > 260) {
      rate = 0.11; // 長距離の沿岸渡海（那覇→名護、勝連→久志）は荒波＆長途で11%消耗！
      extraFoodMult = 1.35;
      label = "長距離海路（荒波・遠征消耗 -11% / 兵糧+35%）";
    } else if (hasSea) {
      rate = 0.03; // 中城湾内（勝連⇔佐敷上）の近距離海路は軽微
      extraFoodMult = 1.1;
      label = "湾内海路（渡海消耗 -3% / 兵糧+10%）";
    } else if (maxDist > 240) {
      rate = 0.08;
      extraFoodMult = 1.25;
      label = "遠距離行軍（行軍消耗 -8% / 兵糧+25%）";
    } else if (maxDist > 155) {
      rate = 0.04;
      extraFoodMult = 1.12;
      label = "中距離行軍（行軍消耗 -4% / 兵糧+12%）";
    }

    if (rate > 0 && state.places[sourcePlaceIds[0]]?.owner === "chuzan" && isWorldHeritageUnlocked(state, "wh_sonohyan")) {
      rate = Math.max(0.01, Math.round(rate * 50) / 100);
      label += " 【園比屋武御嶽祈願で半減】";
    }
    return { avgDist: Math.round(maxDist), attritionRate: rate, extraFoodMult, isSea: hasSea, label };
  }

  function isInTruce(state, facA, facB) {
    return (state.factions[facA]?.truceUntil[facB] || 0) > 0;
  }

  function getNorthernAlliedAjiCount(state) {
    return Object.values(state.aji).filter((a) => a.isNorthern && a.alliedWithChuzan && !a.conquered).length;
  }

  // ==================== 戦闘評価（戦力予測＋行軍消耗込み） ====================
  function evaluateBattle(state, rawData, params) {
    const rules = rawData.gameDesign.scenario.rules.combat;
    const terrainRules = rawData.gameDesign.scenario.rules.terrain || {};
    const {
      attackerFaction,
      targetPlaceId,
      sourcePlaceIds,
      troops,
      leaderId,
      deputyId,
      tactic
    } = params;

    const target = state.places[targetPlaceId];
    const tInfo = terrainRules[target.terrain] || { name: "丘陵", defenseBonus: 0.05, marchFoodMult: 1.0 };
    const defenderFaction = target.owner;
    const defOfficers = getPlaceOfficers(state, targetPlaceId)
      .filter((o) => o.id !== leaderId && o.id !== deputyId)
      .sort((a, b) => (b.stats.leadership + b.stats.valor) - (a.stats.leadership + a.stats.valor));

    const march = calcMarchAttrition(state, rawData, sourcePlaceIds, targetPlaceId);
    const marchLost = Math.floor(troops * march.attritionRate);
    const arrivalTroops = Math.max(1, troops - marchLost);

    const atkLeader = leaderId ? state.officers[leaderId] : null;
    const atkDeputy = deputyId && deputyId !== leaderId ? state.officers[deputyId] : null;

    let atkFactor = rules.noOfficerFactor;
    if (atkLeader) {
      const ls = getEffStats(state, atkLeader);
      atkFactor =
        rules.leaderBase +
        (ls.leadership * rules.leaderLeadershipWeight +
          ls.valor * rules.leaderValorWeight) /
          rules.leaderDivisor;
      if (atkLeader.id === "oniufugusuku") atkFactor += 0.06;
    }
    if (atkDeputy) {
      const ds = getEffStats(state, atkDeputy);
      atkFactor +=
        (ds.leadership * rules.deputyLeadershipWeight +
          ds.valor * rules.deputyValorWeight) /
        rules.deputyDivisor;
    }
    const pf = getPlayerFactionId(state);
    if (attackerFaction === pf && state.flags?.weaponBoost) {
      atkFactor += 0.12;
    }
    if (atkLeader?.id === "oyake_akahachi") atkFactor += 0.16;
    if (attackerFaction === "satsuma") atkFactor += 0.20;
    atkFactor = Math.min(atkFactor, attackerFaction === "satsuma" ? 1.60 : atkLeader?.id === "oyake_akahachi" ? 1.54 : 1.44);

    let defLeader = defOfficers[0] || null;
    let defDeputy = defOfficers[1] || null;
    const honbuInsideActive =
      targetPlaceId === "nakijin" &&
      target.schemeTurns > 0 &&
      target.schemeType === "honbu_inside" &&
      defOfficers.some((o) => o.id === "honbu");
    const sannanUnrestActive =
      targetPlaceId === "shimajiri" &&
      target.schemeTurns > 0 &&
      target.schemeType === "sannan_unrest";

    if (honbuInsideActive) {
      if (defDeputy && defDeputy.id === "honbu") defDeputy = null;
      if (defLeader && defLeader.id === "honbu") { defLeader = defDeputy; defDeputy = null; }
    }

    let defFactor = state.aji[defenderFaction]
      ? rules.ajiOfficerFactor
      : defenderFaction === "satsuma"
      ? 1.26
      : defenderFaction === "akahachi"
      ? 1.22
      : rules.noOfficerFactor;
    if (defLeader) {
      defFactor =
        rules.leaderBase +
        (defLeader.stats.leadership * rules.leaderLeadershipWeight +
          defLeader.stats.valor * rules.leaderValorWeight) /
          rules.leaderDivisor;
      if (defLeader.id === "hananchi" && targetPlaceId === "nakijin") defFactor += 0.04;
      if (defLeader.id === "oyake_akahachi") defFactor += 0.18;
      if (defenderFaction === "satsuma") defFactor += 0.22;
    }
    if (defDeputy) {
      defFactor +=
        (defDeputy.stats.leadership * rules.deputyLeadershipWeight +
          defDeputy.stats.valor * rules.deputyValorWeight) /
        rules.deputyDivisor;
      if (defDeputy.id === "honbu") defFactor += 0.03;
    }
    defFactor = Math.min(
      defFactor,
      defenderFaction === "satsuma" ? 1.60 : defLeader?.id === "oyake_akahachi" ? 1.54 : 1.32
    );

    let reinforcementTroops = 0;
    const alliedAjis = [];
    if (attackerFaction === "chuzan") {
      if (targetPlaceId === "nakijin" || targetPlaceId === "unten" || targetPlaceId === "kushi") {
        for (const a of Object.values(state.aji)) {
          if (a.isNorthern && a.alliedWithChuzan && !a.conquered) {
            reinforcementTroops += targetPlaceId === "nakijin" ? a.reinforcementTroops : 180;
            alliedAjis.push(a.name);
          }
        }
      }
      if ((targetPlaceId === "kushi" || targetPlaceId === "itokazu") && state.aji.katsuren?.alliedWithChuzan && !state.aji.katsuren.conquered) {
        reinforcementTroops += 220;
        alliedAjis.push("勝連水軍");
      }
    }

    const baseDefenseMult = 1.0 + target.defense / rules.defenseDivisor;
    let effDefenseMult = baseDefenseMult + (tInfo.defenseBonus || 0);
    const notes = [];
    notes.push(`城防${target.defense}＋地形「${tInfo.name}」（守り ×${effDefenseMult.toFixed(2)}）`);
    if (attackerFaction === pf && state.flags?.weaponBoost) {
      notes.push("⚔️ 室町交易・和刀の調達（自軍 戦闘力 +0.12！）");
    }

    if (defenderFaction === "satsuma") {
      notes.push("🔫 薩摩島津軍・鉄砲隊の猛威（戦闘力 +0.22・特別5合死闘！）");
    } else if (defLeader?.id === "oyake_akahachi") {
      notes.push("🔥 八重山・オヤケアカハチ軍の誇り（戦闘力 +0.18・特別5合死闘！）");
    } else if (defenderFaction === "akahachi") {
      notes.push("🔥 八重山解放軍の精鋭守備隊（強固な戦闘力 ×1.22）");
    }
    if (marchLost > 0) {
      notes.push(`⚠️ ${march.label}（到着前に兵 -${marchLost} 消耗 → 到着兵 ${arrivalTroops}）`);
    }
    if (defOfficers.some((o) => o.id === "gosamaru")) {
      effDefenseMult += 0.1;
      notes.push("護佐丸の築城術（守り +0.10）");
    }
    if (target.unstableTurns > 0) {
      effDefenseMult -= rules.unstableDefensePenalty;
      notes.push("未安定拠点（守り -0.15）");
    }
    if (alliedAjis.length > 0) {
      const red = Math.min(alliedAjis.length * rules.allyDefenseReductionPerAji, rules.allyDefenseReductionMax);
      effDefenseMult -= red;
      notes.push(`${alliedAjis.join("・")}の援軍 +${reinforcementTroops}（守り -${red.toFixed(2)}）`);
    }
    if (sourcePlaceIds.length >= 2) {
      effDefenseMult -= rules.multiDirectionDefenseReduction;
      notes.push("多方向同時包囲（守り -0.10）");
    }

    let effDefTroops = target.troops;
    if (state.mode !== "grand" && state.flags?.sakishimaAppeared) {
      if (defenderFaction === "akahachi" && state.places.miyako?.owner === "miyako") {
        effDefTroops += 350;
        notes.push("🤝 宮古・仲宗根軍からの同盟援軍（+350）");
      } else if (defenderFaction === "miyako" && state.places.yaeyama?.owner === "akahachi") {
        effDefTroops += 420;
        notes.push("🤝 八重山・オヤケアカハチ軍からの同盟援軍（+420）");
      }
    }
    if (honbuInsideActive) {
      effDefenseMult -= 0.38;
      effDefTroops = Math.floor(effDefTroops * 0.78);
      notes.push("🔥 本部平原の内応（城門開門・副将離脱・守り -0.38・守備兵 -22%）");
    } else if (sannanUnrestActive) {
      effDefenseMult -= 0.28;
      effDefTroops = Math.floor(effDefTroops * 0.84);
      notes.push("🔥 南山の人心動揺（守り -0.28・守備兵 -16%）");
    } else if (target.schemeTurns > 0 && (target.schemeType === "generic_unrest" || target.schemeType === "diplo_sway")) {
      effDefenseMult -= 0.24;
      effDefTroops = Math.floor(effDefTroops * 0.85);
      notes.push("🔥 調略・懐柔の効果（守り -0.24・守備兵 -15%）");
    }

    effDefenseMult = Math.max(1.0, effDefenseMult);
    const foodMult = (tInfo.marchFoodMult || 1.0) * march.extraFoodMult;
    const foodCost = Math.ceil(troops * rawData.gameDesign.scenario.rules.commands.marchFoodPerTroop * foodMult);

    const attackPower = Math.round((arrivalTroops + reinforcementTroops) * atkFactor);
    const defensePower = Math.round(Math.max(1, effDefTroops) * defFactor * effDefenseMult);
    const ratio = defensePower > 0 ? attackPower / defensePower : 9.9;

    return {
      attackPower,
      defensePower,
      ratio,
      foodCost,
      march,
      marchLost,
      arrivalTroops,
      atkFactor,
      defFactor,
      effDefenseMult,
      reinforcementTroops,
      alliedAjis,
      honbuInsideActive,
      sannanUnrestActive,
      defLeaderId: defLeader
        ? defLeader.id
        : state.aji[defenderFaction]
        ? "aji"
        : defenderFaction === "satsuma"
        ? "kabayama"
        : defenderFaction === "miyako"
        ? "nakasone"
        : defenderFaction === "akahachi"
        ? "oyake_akahachi"
        : defenderFaction === "sanhoku"
        ? "hananchi"
        : "taromai",
      defLeaderName: defLeader
        ? defLeader.name
        : state.aji[defenderFaction]?.name || (defenderFaction === "satsuma" ? "薩摩島津先鋒" : defenderFaction === "miyako" ? "宮古守備将" : defenderFaction === "akahachi" ? "八重山先鋒将" : "城代"),
      defDeputyId: defDeputy ? defDeputy.id : null,
      defDeputyName: defDeputy ? defDeputy.name : null,
      defLeaderObj: defLeader,
      notes
    };
  }

  // ==================== 3合インタラクティブ・カード（じゃんけん）合戦 ====================
  const CARD_META = {
    charge: { id: "charge", icon: "⚔️", name: "⚔️ 突撃", beats: ["trick", "fire"],   loses: ["defend", "archer"], desc: "奇襲・火計に勝つ／堅守・弓射に弱い" },
    defend: { id: "defend", icon: "🛡️", name: "🛡️ 堅守", beats: ["charge", "archer"], loses: ["trick", "fire"],   desc: "突撃・弓射に勝つ／奇襲・火計に弱い" },
    trick:  { id: "trick",  icon: "💡", name: "💡 奇襲", beats: ["defend", "archer"], loses: ["charge", "fire"],   desc: "堅守・弓射に勝つ／突撃・火計に弱い" },
    archer: { id: "archer", icon: "🏹", name: "🏹 弓射", beats: ["charge", "fire"],   loses: ["defend", "trick"],  desc: "突撃・火計に勝つ／堅守・奇襲に弱い" },
    fire:   { id: "fire",   icon: "🔥", name: "🔥 火計", beats: ["defend", "trick"],  loses: ["charge", "archer"], desc: "堅守・奇襲に勝つ／突撃・弓射に弱い" }
  };
  const ALL_BATTLE_CARDS = ["charge", "defend", "trick", "archer", "fire"];

  function pickEnemyCard(defLeaderId, roundNum, rng, forcedFirstCard = null, availableHand = null) {
    const pool = Array.isArray(availableHand) && availableHand.length > 0 ? availableHand : ALL_BATTLE_CARDS;
    if (roundNum === 1 && forcedFirstCard && pool.includes(forcedFirstCard)) return forcedFirstCard;
    const weights = {};
    for (const c of pool) weights[c] = 1.0;
    if (defLeaderId === "hananchi" || defLeaderId === "honbu" || defLeaderId === "oyake_akahachi") {
      if (weights.charge) weights.charge = 2.1;
      if (weights.fire) weights.fire = 1.4;
    } else if (defLeaderId === "taromai" || defLeaderId === "jana_rizan" || defLeaderId === "amawari") {
      if (weights.trick) weights.trick = 2.0;
      if (weights.fire) weights.fire = 1.7;
    } else {
      if (weights.defend) weights.defend = 1.8;
      if (weights.archer) weights.archer = 1.5;
    }
    const sum = pool.reduce((a, c) => a + weights[c], 0);
    let roll = rng() * sum;
    for (const c of pool) {
      roll -= weights[c];
      if (roll <= 0) return c;
    }
    return pool[0];
  }

  function createBattleSession(state, rawData, params, rng = Math.random) {
    const pf = getPlayerFactionId(state);
    const {
      attackerFaction = pf,
      targetPlaceId,
      sourcePlaceIds,
      troopsBySource,
      leaderId,
      deputyId
    } = params;

    const fac = state.factions[attackerFaction];
    const target = state.places[targetPlaceId];
    const defenderFaction = target.owner;

    if (attackerFaction === pf && state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (defenderFaction === attackerFaction) return { ok: false, error: "自領へは出陣できません。" };
    if (isInTruce(state, attackerFaction, defenderFaction)) return { ok: false, error: "停戦中です。" };

    const leader = leaderId ? state.officers[leaderId] : null;
    const deputy = deputyId && deputyId !== leaderId ? state.officers[deputyId] : null;
    if (attackerFaction === pf) {
      if (!leader || !leader.active || leader.acted || leader.movedThisTurn) {
        return { ok: false, error: "出陣できる主将を選んでください（今期移動した武将は次期から出陣可）。" };
      }
      if (deputy && (!deputy.active || deputy.movedThisTurn)) {
        return { ok: false, error: "副将に今期移動した武将は選べません。" };
      }
    }

    let totalTroops = 0;
    const usedSources = [];
    for (const sid of sourcePlaceIds) {
      const amt = Math.floor(troopsBySource[sid] || 0);
      const src = state.places[sid];
      const avail = Math.max(0, src.troops - src.movedTroops);
      if (amt > 0) {
        if (amt > avail) return { ok: false, error: `${src.name}の出陣可能兵力（${avail}）を超えています。` };
        totalTroops += amt;
        usedSources.push(sid);
      }
    }
    if (totalTroops < 50) return { ok: false, error: "最低50以上の兵力で出陣してください。" };

    const evalRes = evaluateBattle(state, rawData, {
      attackerFaction, targetPlaceId, sourcePlaceIds: usedSources, troops: totalTroops, leaderId, deputyId, tactic: "charge"
    });
    if (fac.food < evalRes.foodCost) return { ok: false, error: `兵糧が足りません（必要：${evalRes.foodCost}）。` };

    // コスト＆出陣兵を消費
    fac.food -= evalRes.foodCost;
    for (const sid of usedSources) state.places[sid].troops -= Math.floor(troopsBySource[sid] || 0);

    if (attackerFaction === "chuzan" && state.aji[defenderFaction]) {
      fac.prestige = clamp(fac.prestige - 6, 0, 100);
      for (const a of Object.values(state.aji)) {
        if (a.id !== defenderFaction && !a.alliedWithChuzan && !a.conquered) {
          a.friendship.chuzan = clamp(a.friendship.chuzan - 15, 0, 100);
        }
      }
    }

    // ユタのお告げ予知があれば第1手の敵カードを確定＆公開！
    const isPlayerDefense = !!(params.isPlayerDefense || (attackerFaction !== pf && defenderFaction === pf && params.playerControlled));
    let foresightCard = null;
    if ((attackerFaction === pf || isPlayerDefense) && state.oracle.battleForesight) {
      foresightCard = state.oracle.battleForesight;
      state.oracle.battleForesight = null;
    }

    const defOfficersNow = getPlaceOfficers(state, targetPlaceId);
    const defLeaderObj = defOfficersNow[0] || null;
    const isBossBattle =
      defenderFaction === "satsuma" ||
      attackerFaction === "satsuma" ||
      (defenderFaction === "akahachi" && defOfficersNow.some((o) => o.id === "oyake_akahachi")) ||
      (attackerFaction === "akahachi" && leader?.id === "oyake_akahachi");

    const playerTrump = isPlayerDefense
      ? (defLeaderObj?.trump || { name: "城壁死守", desc: "堅牢な石垣を盾に敵の猛攻を押し返す！", kind: "universal" })
      : (leader?.trump || { name: "全軍突撃", desc: "渾身の一撃！", kind: "universal" });

    const session = {
      ok: true,
      isBossBattle,
      isPlayerDefense,
      attackerFaction,
      defenderFaction,
      targetPlaceId,
      targetName: target.name,
      usedSources,
      leaderId: leader ? leader.id : null,
      leaderName: leader ? leader.name : `${fac.shortName}軍`,
      deputyId: deputy ? deputy.id : null,
      deputyName: deputy ? deputy.name : null,
      trump: playerTrump,
      trumpUsed: false,
      foresightCard,
      playerHand: [...ALL_BATTLE_CARDS],
      enemyHand: [...ALL_BATTLE_CARDS],
      playerUsedCards: [],
      enemyUsedCards: [],
      round: 0,
      maxRounds: 5,
      initAtkTroops: evalRes.arrivalTroops,
      initDefTroops: target.troops,
      atkTroops: evalRes.arrivalTroops,
      defTroops: evalRes.honbuInsideActive ? Math.floor(target.troops * 0.78) : evalRes.sannanUnrestActive ? Math.floor(target.troops * 0.84) : target.troops,
      reinforcementTroops: evalRes.reinforcementTroops,
      atkScore: 0,
      defScore: 0,
      roundsLog: [],
      finished: false,
      victory: false,
      playerVictory: false,
      finalized: false,
      evalRes
    };
    return session;
  }

  function playBattleRound(session, playerCard, rng = Math.random) {
    if (session.finished) return null;
    if (!session.playerHand) session.playerHand = [...ALL_BATTLE_CARDS];
    if (!session.enemyHand) session.enemyHand = [...ALL_BATTLE_CARDS];
    if (!session.playerUsedCards) session.playerUsedCards = [];
    if (!session.enemyUsedCards) session.enemyUsedCards = [];

    const isTrump = playerCard === "trump" && !session.trumpUsed;
    let effCard = CARD_META[playerCard] ? playerCard : session.playerHand[0] || "charge";
    if (!isTrump && !session.playerHand.includes(effCard)) effCard = session.playerHand[0] || "charge";

    session.round += 1;
    if (isTrump) {
      session.trumpUsed = true;
    } else {
      session.playerHand = session.playerHand.filter((c) => c !== effCard);
      session.playerUsedCards.push(effCard);
    }

    const aiLeaderId = session.isPlayerDefense ? session.leaderId : session.evalRes.defLeaderId;
    const enemyCard = pickEnemyCard(aiLeaderId, session.round, rng, session.foresightCard, session.enemyHand);
    session.enemyHand = session.enemyHand.filter((c) => c !== enemyCard);
    session.enemyUsedCards.push(enemyCard);

    // 5すくみ相性判定（プレイヤー視点）
    let matchup = "draw";
    const meta = CARD_META[effCard];
    if (isTrump) {
      matchup = "trump";
    } else if (meta && Array.isArray(meta.beats) && meta.beats.includes(enemyCard)) {
      matchup = "win";
    } else if (meta && Array.isArray(meta.loses) && meta.loses.includes(enemyCard)) {
      matchup = "lose";
    }

    const atkCrit = rng() < (session.isPlayerDefense ? (session.isBossBattle ? 0.18 : 0.10) : 0.14);
    const defCrit = rng() < (session.isPlayerDefense ? 0.14 : (session.isBossBattle ? 0.20 : 0.10));
    const bossBurst = !!(session.isBossBattle && session.round === 3);
    const atkRand = (0.92 + rng() * 0.16) * (atkCrit ? 1.22 : 1.0);
    const defRand = (0.92 + rng() * 0.16) * (defCrit ? 1.20 : 1.0);

    let atkMult = 1.0, defMult = 1.0;
    if (session.isPlayerDefense) {
      if (matchup === "trump") { defMult = 1.28; atkMult = 0.78; }
      else if (matchup === "win") { defMult = 1.32; atkMult = 0.74; }
      else if (matchup === "lose") { defMult = 0.74; atkMult = 1.32; }
      if (bossBurst) atkMult *= 1.18;
    } else {
      if (matchup === "trump") { atkMult = 1.28; defMult = 0.78; }
      else if (matchup === "win") { atkMult = 1.32; defMult = 0.74; }
      else if (matchup === "lose") { atkMult = 0.74; defMult = 1.32; }
      if (bossBurst) defMult *= 1.18;
    }

    const effAtkPower = (session.atkTroops + session.reinforcementTroops * 0.85) * session.evalRes.atkFactor * atkMult * atkRand;
    const effDefPower = Math.max(40, session.defTroops) * session.evalRes.defFactor * session.evalRes.effDefenseMult * defMult * defRand;

    const ratio = effAtkPower / Math.max(1, effDefPower);
    // 双方必ず反撃ダメージを受ける5合戦バランス
    const defDmg = Math.min(session.defTroops, Math.max(30, Math.round(session.initDefTroops * 0.21 * clamp(ratio, 0.45, 2.0))));
    const atkDmg = Math.min(session.atkTroops, Math.max(28, Math.round(session.initAtkTroops * 0.17 * clamp(1 / Math.max(0.40, ratio), 0.45, 2.0))));

    session.defTroops = Math.max(0, session.defTroops - defDmg);
    session.atkTroops = Math.max(0, session.atkTroops - atkDmg);

    session.atkScore += effAtkPower;
    session.defScore += effDefPower;

    const roundEntry = {
      round: session.round,
      playerCard: isTrump ? `🌟 ${session.trump.name}` : CARD_META[effCard].name,
      enemyCardId: enemyCard,
      enemyCard: bossBurst
        ? (session.defenderFaction === "satsuma" || session.attackerFaction === "satsuma"
            ? `🔫 薩摩鉄砲隊・一斉射撃（${CARD_META[enemyCard].name}）`
            : `🔥 八重山の誇り・解放の烈火（${CARD_META[enemyCard].name}）`)
        : CARD_META[enemyCard].name,
      matchup,
      atkCrit,
      defCrit,
      bossBurst,
      atkDmg,
      defDmg,
      atkRemain: session.atkTroops,
      defRemain: session.defTroops
    };
    session.roundsLog.push(roundEntry);

    if (session.defTroops <= 0 || session.atkTroops <= 0 || session.round >= session.maxRounds) {
      session.finished = true;
      if (session.defTroops <= 0) session.victory = true;
      else if (session.atkTroops <= 0) session.victory = false;
      else session.victory = session.atkScore > session.defScore;
      session.playerVictory = session.isPlayerDefense ? !session.victory : session.victory;
    }

    return roundEntry;
  }

  // ==================== ⛓️ 捕縛・処遇（登用・解放・斬首）システム ====================
  function previewRecruitRate(state, officerOrId) {
    const o = typeof officerOrId === "string" ? state.officers[officerOrId] : officerOrId;
    if (!o) return 0;
    const pf = getPlayerFactionId(state);
    const pres = state.factions[pf]?.prestige || 50;
    const tamaudunBonus = isWorldHeritageUnlocked(state, "wh_tamaudun") ? 12 : 0;
    if (o.originalFaction === pf) return Math.min(96, 90 + Math.floor(tamaudunBonus / 2));
    if (o.faction === "satsuma" || o.originalFaction === "satsuma") return Math.round(clamp(16 + (pres - 50) * 0.25 + tamaudunBonus, 14, 42));
    if (o.id === "oyake_akahachi") return Math.round(clamp(28 + (pres - 50) * 0.34 + tamaudunBonus, 24, 62));
    if (o.id === "hananchi" || o.id === "taromai") return Math.round(clamp(38 + (pres - 50) * 0.36 + tamaudunBonus, 26, 78));
    if (["honbu", "amawari", "nakasone", "jana_rizan"].includes(o.id)) {
      return Math.round(clamp(62 + (pres - 50) * 0.40 + tamaudunBonus, 46, 94));
    }
    return Math.round(clamp(58 + (pres - 50) * 0.35 + tamaudunBonus, 38, 92));
  }

  function resolveCaptureDecision(state, rawData, officerId, decision, rng = Math.random) {
    if (!state.pendingCaptures) state.pendingCaptures = [];
    const idx = state.pendingCaptures.findIndex((c) => c.officerId === officerId);
    if (idx < 0) return { ok: false, error: "対象の捕虜が見つかりません。" };
    const cap = state.pendingCaptures[idx];
    const o = state.officers[officerId];
    if (!o) {
      state.pendingCaptures.splice(idx, 1);
      return { ok: false, error: "人物データが見つかりません。" };
    }
    const pf = getPlayerFactionId(state);
    const ch = state.factions[pf];
    const fallbackHome = state.places[cap.targetPlaceId]?.owner === pf
      ? cap.targetPlaceId
      : (state.places[state.playerHomePlaceId]?.owner === pf ? state.playerHomePlaceId : Object.values(state.places).find((p) => p.owner === pf)?.id || "shuri");

    if (decision === "recruit") {
      if (cap.recruitTried) return { ok: false, error: "すでに登用を断られています。解放か斬首を選んでください。" };
      cap.recruitTried = true;
      const rate = previewRecruitRate(state, officerId);
      const ok = rng() * 100 < rate;
      if (ok) {
        state.pendingCaptures.splice(idx, 1);
        o.faction = pf;
        o.active = true;
        o.dead = false;
        o.retired = false;
        o.capturedBy = null;
        o.acted = true;
        o.placeId = fallbackHome;
        unlockPerson(state, o.id);
        state.statsLog.officersRecruited = (state.statsLog.officersRecruited || 0) + 1;
        setSpeech(state, o.id, o.name, o.title, `見事な器量よ…この${o.name}、今日より${ch.shortName}のために力を尽くそう！`);
        const msg = `🤝 登用成功！捕虜の${o.name}が${ch.shortName}に仲間入りした！`;
        addNews(state, msg);
        addTimeline(state, `${o.name}を登用`, `合戦で捕縛した${o.name}を説得し、${ch.shortName}へ迎える。`);
        return { ok: true, outcome: "recruited", message: msg };
      } else {
        setSpeech(state, o.id, o.name, o.title, `ふっ…この${o.name}が容易く頭を垂れると思うな！斬るなり逃がすなり好きにせよ！`);
        const msg = `${o.name}は登用を拒絶した（成功率${rate}%）！解放か斬首を選べ。`;
        addNews(state, msg);
        return { ok: true, outcome: "recruit_failed", quote: `ふっ…この${o.name}が容易く頭を垂れると思うな！斬るなり逃がすなり好きにせよ！`, message: msg };
      }
    }

    if (decision === "release") {
      state.pendingCaptures.splice(idx, 1);
      o.capturedBy = null;
      ch.prestige = clamp(ch.prestige + 6, 0, 100);
      for (const a of Object.values(state.aji)) {
        if (!a.conquered) a.friendship.chuzan = clamp(a.friendship.chuzan + 6, 0, 100);
      }
      const aliveEnemyPlace = Object.values(state.places).find((p) => p.owner === cap.fromFaction);
      if (aliveEnemyPlace) {
        o.active = true;
        o.placeId = aliveEnemyPlace.id;
      } else {
        o.active = false;
        o.placeId = null;
      }
      setSpeech(state, o.id, o.name, o.title, `命を拾ったか…この情け、忘れぬぞ。`);
      const msg = `🕊️ ${o.name}を解放した！（仁君の評判で威信 +6）`;
      addNews(state, msg);
      addTimeline(state, `${o.name}を解放`, `捕縛した${o.name}の命を助け、寛大な器量を示す。`);
      return { ok: true, outcome: "released", message: msg };
    }

    if (decision === "execute") {
      state.pendingCaptures.splice(idx, 1);
      o.dead = true;
      o.active = false;
      o.placeId = null;
      o.capturedBy = null;
      ch.prestige = clamp(ch.prestige - 8, 0, 100);
      state.statsLog.officersExecuted = (state.statsLog.officersExecuted || 0) + 1;
      setSpeech(state, o.id, o.name, o.title, `無念…だが琉球の海と風は俺を忘れぬぞ…！`);
      const msg = `⚔️ ${o.name}を処断した（二度と敵として現れない ／ 威信 -8）`;
      addNews(state, msg);
      addTimeline(state, `${o.name}を処断`, `捕縛した${o.name}を斬首し、後顧の憂いを断つ。`);
      return { ok: true, outcome: "executed", message: msg };
    }

    return { ok: false, error: "不明な処遇です。" };
  }

  function handleEnemyCaptureOfChuzanOfficer(state, officer, captorFactionId, captorBaseId, rng) {
    if (!officer || !officer.active || officer.dead) return;
    const pf = getPlayerFactionId(state);
    const captorName = state.factions[captorFactionId]?.shortName || "敵軍";
    const safeHome = state.places[state.playerHomePlaceId]?.owner === pf ? state.playerHomePlaceId : Object.values(state.places).find((p) => p.owner === pf)?.id || "shuri";

    // 主人公当主は処断されず必ず包囲を突破して生還（ゲーム進行保護）
    if (officer.id === "hashi" || officer.isScenarioRuler || (officer.isGrandLord && officer.originalFaction === pf)) {
      officer.placeId = safeHome;
      const msg = `💨 ${officer.name}は${captorName}の包囲網を単騎突破し、辛くも生還した！`;
      addNews(state, msg);
      return;
    }

    const harsh = captorFactionId === "akahachi" || captorFactionId === "sanhoku";
    const roll = rng();
    const execCut = harsh ? 0.34 : 0.15;
    const recCut = execCut + (harsh ? 0.36 : 0.38);

    if (roll < execCut) {
      // 斬首（戦死）！
      officer.dead = true;
      officer.active = false;
      officer.placeId = null;
      state.statsLog.officersLost = (state.statsLog.officersLost || 0) + 1;
      const msg = `💀 悲報！${captorName}に捕らえられた${officer.name}が処断された…！！`;
      addNews(state, msg);
      addTimeline(state, `💀 ${officer.name}が敵に処断される`, `合戦で${captorName}に捕縛され、命を落とす。`);
      state.pendingEvents.push({
        id: `captured_exec_${officer.id}_${state.turn}`,
        portraitId: officer.id,
        title: `💀 悲報 — ${officer.name}、敵に捕らわれ処断される`,
        badge: "合戦・捕縛悲報",
        body: `${officer.name}「無念…！琉球の統一を、どうか託しましたぞ…！」\n\n戦場で${captorName}に捕縛された${officer.name}は、敵将の命により処断されてしまいました。`,
        note: "戦いに敗れると武将が捕らえられることがあります。兵力・相性・切り札を整えて戦おう。",
        choices: [{ id: "ok", label: "無念…必ず仇を討つ！" }]
      });
    } else if (roll < recCut) {
      // 敵勢力へ登用（寝返り）！あとで城を落とせば連れ戻せる！
      officer.faction = captorFactionId;
      officer.placeId = captorBaseId;
      officer.active = true;
      officer.acted = true;
      const msg = `⛓️ 衝撃！${captorName}に捕縛された${officer.name}が敵に登用されてしまった！（敵城を落とせば奪還可）`;
      addNews(state, msg);
      addTimeline(state, `⛓️ ${officer.name}が${captorName}へ登用される`, `捕縛された${officer.name}が${captorName}の配下となる。`);
      state.pendingEvents.push({
        id: `captured_def_${officer.id}_${state.turn}`,
        portraitId: officer.id,
        title: `⛓️ 衝撃 — ${officer.name}、${captorName}へ登用される！`,
        badge: "合戦・敵軍登用",
        body: `${officer.name}「今は生き延びる道を選ぶほかない…」\n\n${captorName}に捕縛された${officer.name}が、敵の説得を受け入れてしまいました！\n※${state.places[captorBaseId]?.name || "敵城"}を攻略して捕らえ直せば、高確率で中山へ連れ戻せます！`,
        note: "捕縛された武将が敵へ寝返ることがあります。奪還を目指しましょう！",
        choices: [{ id: "ok", label: "必ず取り戻してみせる！" }]
      });
    } else {
      // 解放・脱出生還！
      officer.placeId = "shuri";
      const msg = `🕊️ ${captorName}に捕らえられた${officer.name}だが、隙を突いて脱出し首里へ生還した！`;
      addNews(state, msg);
      state.pendingEvents.push({
        id: `captured_esc_${officer.id}_${state.turn}`,
        portraitId: officer.id,
        title: `🕊️ 生還 — ${officer.name}、敵の手から逃れ帰還！`,
        badge: "合戦・捕縛生還",
        body: `${officer.name}「危ういところでしたが、命からがら首里へ戻って参りました！」\n\n${captorName}に一時捕らわれた${officer.name}ですが、無事に生還しました。`,
        note: "運よく解放・脱出に成功しました。",
        choices: [{ id: "ok", label: "無事でよかった！態勢を立て直そう" }]
      });
    }
  }

  function finalizeBattleSession(state, rawData, session, rng = Math.random) {
    if (session.finalized) return session;
    session.finalized = true;
    const pf = getPlayerFactionId(state);

    const fac = state.factions[session.attackerFaction];
    const target = state.places[session.targetPlaceId];
    const defenderFaction = session.defenderFaction;
    const leader = session.leaderId ? state.officers[session.leaderId] : null;
    const deputy = session.deputyId ? state.officers[session.deputyId] : null;

    const atkLostTotal = Math.max(0, session.initAtkTroops + session.evalRes.marchLost - session.atkTroops);
    const defLostTotal = Math.max(0, session.initDefTroops - session.defTroops);

    if (session.attackerFaction === pf && state.flags?.weaponBoost) {
      state.flags.weaponBoost = false;
    }

    function pushCapturedOfficer(o, fromFacId, placeObj) {
      o.active = false;
      o.placeId = null;
      o.capturedBy = pf;
      if (!state.pendingCaptures) state.pendingCaptures = [];
      const quotes = {
        hananchi: "くそっ…この北山王・攀安知を捕らえるとは！首を刎ねるなり好きにせよ！",
        taromai: "南山の誇りは消えぬ…だが、そなたの器量、見届けさせてもらおう。",
        honbu: "運が尽きたか…腕前は見事だった。俺をどうする気だ？",
        amawari: "ははっ、肝高の男たるもの見苦しく命乞いはせぬ！さあ、どうする？",
        oyake_akahachi: "無念…だが人頭税に苦しむ八重山の民の声は、決して消えぬ！王よ、島々の民を忘れるな！",
        nakasone: "宮古の海と民を守るため戦った。悔いはない…処遇はそなたに委ねる。",
        kabayama: "見事な戦ぶりよ、琉球の兵たち…薩摩の鉄砲を退けるとはな。"
      };
      state.pendingCaptures.push({
        officerId: o.id,
        name: o.name,
        title: o.title,
        portraitId: o.id,
        fromFaction: fromFacId,
        targetPlaceId: placeObj.id,
        placeName: placeObj.name,
        stats: { ...o.stats },
        recruitRate: previewRecruitRate(state, o),
        recruitTried: false,
        quote: quotes[o.id] || `無念…${placeObj.name}で敗れるとは。処遇はそなたに委ねる。`
      });
      addNews(state, `⛓️ 敵将・${o.name}を捕縛した！登用・解放・斬首を選ぼう！`);
    }

    if (session.victory) {
      const survivors = Math.max(1, session.atkTroops);
      const defOfficers = getPlaceOfficers(state, session.targetPlaceId);
      const otherDefPlaces = Object.values(state.places).filter(
        (p) => p.owner === defenderFaction && p.id !== session.targetPlaceId
      );

      // 敗れた防衛側武将の捕縛・脱出判定！
      let chuzanCapturedOnce = false;
      for (const o of defOfficers) {
        if (session.attackerFaction === pf) {
          const capProb = o.id === "oyake_akahachi" || o.id === "nakasone" || o.id === "kabayama" ? 1.0 : otherDefPlaces.length === 0 ? 0.85 : 0.48;
          if (rng() < capProb) {
            pushCapturedOfficer(o, defenderFaction, target);
          } else if (otherDefPlaces.length > 0) {
            o.placeId = otherDefPlaces[0].id;
            addNews(state, `💨 ${o.name}は${otherDefPlaces[0].name}へ脱出した。`);
          } else {
            o.active = false;
            o.placeId = null;
          }
        } else if (defenderFaction === pf) {
          if (!chuzanCapturedOnce && rng() < 0.42) {
            chuzanCapturedOnce = true;
            handleEnemyCaptureOfChuzanOfficer(state, o, session.attackerFaction, session.targetPlaceId, rng);
          } else if (otherDefPlaces.length > 0) {
            o.placeId = state.places[state.playerHomePlaceId]?.owner === pf ? state.playerHomePlaceId : otherDefPlaces[0].id;
          } else {
            o.active = false;
            o.placeId = null;
          }
        } else {
          if (otherDefPlaces.length > 0) o.placeId = otherDefPlaces[0].id;
          else { o.active = false; o.placeId = null; }
        }
      }

      if (otherDefPlaces.length === 0) {
        state.factions[defenderFaction].alive = false;
        if (state.aji[defenderFaction]) {
          state.aji[defenderFaction].conquered = true;
          state.aji[defenderFaction].alliedWithChuzan = false;
        }
      }

      target.owner = session.attackerFaction;
      target.troops = survivors;
      target.movedTroops = 0;
      target.unstableTurns = 2;
      target.schemeTurns = 0;
      target.schemeType = null;

      // 敵将が攻撃勢力所属の場合のみ占領拠点へ移動（他勢力武将の誤移動を完全防止）
      if (leader && leader.faction === session.attackerFaction) leader.placeId = session.targetPlaceId;
      if (deputy && deputy.faction === session.attackerFaction) deputy.placeId = session.targetPlaceId;
      // 万一占領地に旧勢力の武将が残っていたら安全に退避
      for (const o of Object.values(state.officers)) {
        if (o.active && !o.dead && o.placeId === session.targetPlaceId && o.faction !== session.attackerFaction) {
          const fallback = Object.values(state.places).find((p) => p.owner === o.faction);
          o.placeId = fallback ? fallback.id : null;
          if (!fallback) o.active = false;
        }
      }

      fac.prestige = clamp(fac.prestige + (target.victoryTarget ? 12 : 6), 0, 100);
      if (session.attackerFaction === pf) {
        state.statsLog.battlesWon += 1;
        if (leader) {
          setSpeech(state, leader.id, leader.name, leader.title, rawData.gameDesign.scenario.dialogues?.[leader.id]?.victory || `${target.name}を落としたぞ！勝どきを上げよ！`);
        }
      } else if (defenderFaction === pf) {
        state.statsLog.battlesLost += 1;
      }
      addNews(state, `${fac.shortName}軍が${target.name}を占領！（自軍損害${atkLostTotal}）`);

      if (session.attackerFaction === pf && session.targetPlaceId === "nakijin") tryGrantItem(state, "chiyoganemaru");
      if (session.attackerFaction === pf && session.targetPlaceId === "miyako") tryGrantItem(state, "chiganemaru");
      if (state.mode === "historical" && session.attackerFaction === "chuzan" && session.targetPlaceId === "nakijin" && !state.flags.nakijinConquered) {
        state.flags.nakijinConquered = true;
        state.flags.nakijinUsedScheme = session.evalRes.honbuInsideActive;
        for (const a of Object.values(state.aji)) {
          if (a.isNorthern && !a.conquered && !a.alliedWithChuzan) a.friendship.chuzan = clamp(a.friendship.chuzan + 20, 0, 100);
        }
        addTimeline(state, "今帰仁城跡を攻略（北山平定）", session.evalRes.honbuInsideActive ? "本部平原への調略と進軍により今帰仁城を制圧。" : "主力軍と協力勢力の激戦の末、今帰仁城を制圧。");
        state.pendingEvents.push({
          id: "nakijin_result",
          portraitId: session.evalRes.honbuInsideActive ? "honbu" : "hananchi",
          sceneImg: "battle_gusuku",
          title: session.evalRes.honbuInsideActive ? "今帰仁城落城 — 本部平原の内応と北山の終焉" : "今帰仁城攻略 — 北部の要害を制す！",
          badge: "後世の史書・異説あり",
          body: session.evalRes.honbuInsideActive
            ? "攀安知「何っ…城内に火の手だと！？おのれ平原、裏切ったか！！」\n\n内応による混乱の中、難攻不落の今帰仁城がついに陥落しました。"
            : "攀安知「見事なり、中山の英傑よ…この今帰仁の石垣を越えるとはな！」\n\nやんばるの山城・今帰仁城を攻略！北部の未協力按司たちも中山へ敬意を示しています（友好+20）。",
          note: "【史料メモ】北山攻略は1416年説が通説ですが1422年説もあります。本部平原の裏切りは後世史書の物語です。",
          choices: [{ id: "ok", label: "北山の統治へ進もう" }]
        });
      }
      if (session.attackerFaction === pf && session.targetPlaceId === "tomigusuku") addTimeline(state, "豊見城跡を占領", "南山の西の前衛・豊見城を制圧。");
      if (session.attackerFaction === pf && session.targetPlaceId === "itokazu") addTimeline(state, "糸数城跡を占領", "南部最大級の山城・糸数城を制圧。");
      if (session.attackerFaction === pf && session.targetPlaceId === "shimajiri") addTimeline(state, "島尻大里城跡（南山城）を攻略", "南山の本拠・島尻大里城（南山城跡）を制圧。");
    } else {
      state.places[session.usedSources[0]].troops += Math.max(0, session.atkTroops);
      target.troops = Math.max(1, session.defTroops);
      fac.prestige = clamp(fac.prestige - 5, 0, 100);
      if (session.attackerFaction === pf) {
        state.statsLog.battlesLost += 1;
        if (leader) {
          setSpeech(state, leader.id, leader.name, leader.title, rawData.gameDesign.scenario.dialogues?.[leader.id]?.defeat || `${target.name}の守りは堅い！態勢を立て直そう。`);
        }
        const candidates = [deputy, leader].filter((o) => o && o.active && !o.dead);
        if (candidates.length > 0 && rng() < 0.34) {
          const unlucky = candidates[0];
          handleEnemyCaptureOfChuzanOfficer(state, unlucky, defenderFaction, session.targetPlaceId, rng);
        }
      } else if (defenderFaction === pf) {
        state.statsLog.battlesWon += 1;
        state.factions[pf].prestige = clamp(state.factions[pf].prestige + 4, 0, 100);
        const defOff = getPlaceOfficers(state, session.targetPlaceId)[0];
        setSpeech(state, defOff?.id || "hashi", defOff?.name || "守備隊", defOff?.title || "守備軍", `${target.name}を守り抜いたぞ！敵軍は総崩れだ！`);
        if (leader && leader.faction === session.attackerFaction && leader.active && !leader.dead && rng() < 0.45) {
          pushCapturedOfficer(leader, session.attackerFaction, target);
        }
      }
      addNews(state, `${target.name}の合戦：${fac.shortName}軍は撃退された（攻撃-${atkLostTotal} / 防衛-${defLostTotal}）`);
    }

    if (session.attackerFaction === pf) {
      consumeAction(state, session.leaderId);
      if (deputy) deputy.acted = true;
    }

    checkWorldHeritageUnlocks(state, rawData);
    checkImmediateEnding(state, rawData);
    return session;
  }

  // オート合戦（AIやお任せプレイ・早送り用）
  function cmdAttackAuto(state, rawData, params, rng = Math.random) {
    const pf = getPlayerFactionId(state);
    const sess = createBattleSession(state, rawData, params, rng);
    if (!sess.ok) return sess;
    const isPlayerSide = sess.isPlayerDefense || sess.attackerFaction === pf;
    while (!sess.finished) {
      const avail = (Array.isArray(sess.playerHand) && sess.playerHand.length > 0) ? sess.playerHand : ALL_BATTLE_CARDS;
      let pick = avail[Math.floor(rng() * avail.length)];
      if (isPlayerSide && sess.round === 0 && sess.foresightCard) {
        const counter = Object.values(CARD_META).find((c) => avail.includes(c.id) && Array.isArray(c.beats) && c.beats.includes(sess.foresightCard));
        if (counter) pick = counter.id;
      } else if (isPlayerSide && !sess.trumpUsed && (sess.round === 1 || sess.round === sess.maxRounds - 1)) {
        pick = "trump";
      } else if (isPlayerSide) {
        const oppId = sess.isPlayerDefense ? sess.leaderId : sess.evalRes.defLeaderId;
        const prefer = ["hananchi", "honbu", "oyake_akahachi"].includes(oppId)
          ? ["defend", "archer", "charge"]
          : ["taromai", "jana_rizan", "amawari"].includes(oppId)
          ? ["charge", "archer", "trick"]
          : ["trick", "fire", "charge"];
        const found = prefer.find((c) => avail.includes(c));
        if (found && rng() < 0.65) pick = found;
      }
      playBattleRound(sess, pick, rng);
    }
    return finalizeBattleSession(state, rawData, sess, rng);
  }

  // ==================== 🔮 ユタ／神女のお告げ（斎場御嶽の加護で費用20金） ====================
  function getOracleCost(state) {
    return isWorldHeritageUnlocked(state, "wh_sefa") ? 20 : 30;
  }

  function consultOracle(state, rng = Math.random) {
    const pf = getPlayerFactionId(state);
    const ch = state.factions[pf];
    const cost = getOracleCost(state);
    if (state.oracle.usedThisTurn) return { ok: false, error: "今期はすでに御願（お告げ）を授かっています。" };
    if (ch.gold < cost) return { ok: false, error: `御願のお供え（資金${cost}）が足りません。` };

    ch.gold -= cost;
    state.oracle.usedThisTurn = true;
    const roll = rng();
    let msg = "";
    if (roll < 0.36) {
      const seen = ALL_BATTLE_CARDS[Math.floor(rng() * ALL_BATTLE_CARDS.length)];
      state.oracle.battleForesight = seen;
      msg = `🔮 ユタのお告げ（戦の予知）：「次の合戦、敵の先陣は『${CARD_META[seen].name}』で来る兆しが見えます。裏をかく手を選びなさい。」`;
    } else if (roll < 0.64) {
      state.oracle.schemeBonus = 20;
      msg = "🔮 ユタのお告げ（心の揺らぎ）：「敵城の内に迷う影が見えます。今、調略を仕掛ければ成功しやすいでしょう（次の調略成功率 +20%）。」";
    } else if (roll < 0.84) {
      ch.prestige = clamp(ch.prestige + 6, 0, 100);
      ch.food += 90;
      msg = "🔮 御嶽の祈り（ノロの加護）：「豊年と安寧の祈りが届きました。領民の心が一つになり、威信 +6・兵糧 +90！」";
    } else {
      state.oracle.tradeBoost = true;
      msg = "🔮 海のお告げ（順風の兆し）：「西の海に追い風が吹きます。次の対外交易の利益が増えるでしょう（次の交易資金 +20%）。」";
    }
    state.oracle.lastMessage = msg;
    setSpeech(state, "noro_yuta", "神女・ユタ", "お告げの語り部", msg.replace(/^🔮 [^：]+：/, ""));
    addNews(state, msg);
    tryGrantItem(state, "utaki_magatama");
    return { ok: true, message: msg };
  }

  // ==================== 各種コマンド ====================
  function redeploy(state, rawData, { fromPlaceId, toPlaceId, troops, officerIds }) {
    const pf = getPlayerFactionId(state);
    const from = state.places[fromPlaceId];
    const to = state.places[toPlaceId];
    if (!from || !to || from.owner !== pf || to.owner !== pf || fromPlaceId === toPlaceId) {
      return { ok: false, error: "移動元の自領拠点を確認してください。" };
    }
    const reachable = getReachableOwnedPlaces(state, rawData, fromPlaceId, pf);
    if (!reachable.includes(toPlaceId)) return { ok: false, error: "つながっていない拠点へは移動できません。" };
    const maxTroops = rawData.gameDesign.scenario.rules.commands.maxTroopsPerPlace;
    const moveAmt = clamp(Math.floor(troops || 0), 0, Math.min(from.troops, maxTroops - to.troops));
    if (moveAmt > 0) {
      from.troops -= moveAmt;
      from.movedTroops = Math.min(from.movedTroops, from.troops);
      to.troops += moveAmt;
      to.movedTroops += moveAmt;
    }
    const movedNames = [];
    for (const oid of officerIds || []) {
      const o = state.officers[oid];
      if (o && o.faction === pf && o.active && !o.retired && o.placeId === fromPlaceId) {
        o.placeId = toPlaceId;
        o.movedThisTurn = true;
        movedNames.push(o.name);
      }
    }
    if (moveAmt === 0 && movedNames.length === 0) return { ok: false, error: "移動する兵力または武将を選んでください。" };
    const parts = [];
    if (moveAmt > 0) parts.push(`兵${moveAmt}`);
    if (movedNames.length > 0) parts.push(movedNames.join("・"));
    addNews(state, `再配置：${from.name} → ${to.name}（${parts.join(" / ")}）`);
    return { ok: true, fromPlaceId, toPlaceId, moveAmt, message: `${to.name}へ${parts.join("と")}を移動しました（行動消費なし）。` };
  }

  function consumeAction(state, officerId) {
    state.actionsLeft = Math.max(0, state.actionsLeft - 1);
    if (officerId && state.officers[officerId]) state.officers[officerId].acted = true;
  }

  function cmdDevelop(state, rawData, placeId, officerId) {
    const pf = getPlayerFactionId(state);
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions[pf];
    const pl = state.places[placeId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!pl || pl.owner !== pf || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.gold < cmd.developGold) return { ok: false, error: `資金が足りません（必要：${cmd.developGold}）。` };
    if (pl.development >= 100) return { ok: false, error: "発展は最大です。" };

    fac.gold -= cmd.developGold;
    const effOff = getEffStats(state, off);
    let gain = 8 + Math.floor(effOff.governance / 10);
    if (off.id === "kaiki" || off.id === "saion" || off.id === "gima_shinjo") gain += 4;
    if (off.id === "ogiyaka" || off.id === "haneji_choshu") gain += 5;
    const before = pl.development;
    pl.development = clamp(pl.development + gain, 0, 100);
    consumeAction(state, officerId);

    setSpeech(state, off.id, off.name, off.title, rawData.gameDesign.scenario.dialogues?.[off.id]?.develop || `${pl.name}の暮らしが豊かになってきたぞ！`);
    const msg = `${off.name}が${pl.name}を開発！（発展 +${pl.development - before}）`;
    addNews(state, msg);
    return { ok: true, gain: pl.development - before, message: msg };
  }

  function cmdRecruit(state, rawData, placeId, officerId) {
    const pf = getPlayerFactionId(state);
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions[pf];
    const pl = state.places[placeId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!pl || pl.owner !== pf || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.gold < cmd.recruitGold || fac.food < cmd.recruitFood) return { ok: false, error: "資源が足りません。" };
    if (pl.troops >= cmd.maxTroopsPerPlace) return { ok: false, error: "兵力は上限です。" };

    fac.gold -= cmd.recruitGold;
    fac.food -= cmd.recruitFood;
    const effOff = getEffStats(state, off);
    const gain = 200 + effOff.leadership * 2;
    const before = pl.troops;
    pl.troops = clamp(pl.troops + gain, 0, cmd.maxTroopsPerPlace);
    consumeAction(state, officerId);

    setSpeech(state, off.id, off.name, off.title, `${pl.name}に精鋭が集結したぞ！いつでも出陣できる！`);
    const msg = `${off.name}が${pl.name}で徴兵！（兵力 +${pl.troops - before}）`;
    addNews(state, msg);
    return { ok: true, gain: pl.troops - before, message: msg };
  }

  function cmdFortify(state, rawData, placeId, officerId) {
    const pf = getPlayerFactionId(state);
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions[pf];
    const pl = state.places[placeId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!pl || pl.owner !== pf || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.gold < cmd.fortifyGold) return { ok: false, error: "資金が足りません。" };

    fac.gold -= cmd.fortifyGold;
    const effOff = getEffStats(state, off);
    let gain = 6 + Math.floor(effOff.governance / 12);
    if (off.id === "gosamaru") gain += 5;
    if (isWorldHeritageUnlocked(state, "wh_zakimi")) gain += 3;
    const before = pl.defense;
    pl.defense = clamp(pl.defense + gain, 0, 95);
    const stabilized = pl.unstableTurns > 0;
    pl.unstableTurns = 0;
    consumeAction(state, officerId);

    setSpeech(state, off.id, off.name, off.title, rawData.gameDesign.scenario.dialogues?.[off.id]?.fortify || `${pl.name}の石垣を強固に積み上げたぞ！`);
    const msg = `${off.name}が${pl.name}を築城強化！（城防 +${pl.defense - before}）${stabilized ? "【安定化】" : ""}`;
    addNews(state, msg);
    checkShuriCompletionEvent(state, off);
    return { ok: true, gain: pl.defense - before, message: msg };
  }

  function checkShuriCompletionEvent(state, builderOfficer = null) {
    const pf = getPlayerFactionId(state);
    if (!state || state.flags.shuriCompleted) return false;
    const shuri = state.places?.shuri;
    if (!shuri || shuri.owner !== pf || shuri.defense < 95) return false;
    state.flags.shuriCompleted = true;
    tryGrantItem(state, "tamanchabui");
    const speaker = builderOfficer || state.officers?.hashi || { id: "hashi", name: "尚巴志", title: "中山世子" };
    setSpeech(
      state,
      speaker.id,
      speaker.name,
      speaker.title,
      "ついに首里城が完成したぞ！朱塗りの正殿と堅牢な石垣は、琉球の誇りだ！"
    );
    addNews(state, "🏯 祝・首里城完成！朱塗りの正殿と鉄壁の石垣が整い、王都の威容が島中に轟いた！");
    addTimeline(state, "🏯 首里城が完成", `${speaker.name}らの尽力により、首里城の城壁と正殿が堂々と完成する。`);
    state.pendingEvents.push({
      id: "shuri_castle_completed",
      isCelebration: true,
      portraitId: speaker.id,
      sceneImg: "shuri_title",
      title: "🏯 王城落成 — 朱塗りの首里城、ついに完成！",
      badge: "王都大事業",
      body:
        `${speaker.name}「ついに首里の石垣と正殿が堂々と完成いたしました！朱塗りの大屋根が陽を浴びて輝く様は、まさしく一つの琉球を導く王城の威容です！」\n\n` +
        "難攻不落の城壁と壮麗な正殿が整い、首里城は名実ともに琉球の象徴となりました。城下の民も歓喜し、中山の威信と栄えが大きく高まります！",
      note: "首里城は幾度もの戦火や焼失を越えて再建され続けてきた琉球の象徴です。落成の祝典をどのように開くか選べます。",
      choices: [
        { id: "shuri_feast_prestige", label: "落成の祝典を開く（威信 +12・首里発展 +10・全按司友好 +8）" },
        { id: "shuri_feast_guard", label: "王城の守備を固める（首里兵力 +350・威信 +8）" }
      ]
    });
    return true;
  }

  function previewNegotiateAji(state, rawData, ajiFactionId, officerId, withGift) {
    const off = state.officers[officerId];
    const fac = state.factions.chuzan;
    if (!off) return 0;
    const effOff = getEffStats(state, off);
    let gain = 14 + Math.floor(effOff.diplomacy / 6) + Math.floor(fac.prestige / 20);
    if (off.id === "shisho") gain += 4;
    if (off.id === "hashi") gain += 3;
    if (off.id === "momotofumiagari") gain += 6;
    if (!withGift) gain = Math.floor(gain * 0.5);
    return gain;
  }

  function cmdNegotiateAji(state, rawData, ajiFactionId, officerId, withGift) {
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions.chuzan;
    const ajiObj = state.aji[ajiFactionId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!ajiObj || ajiObj.conquered || !off || off.acted || !off.active) return { ok: false, error: "交渉対象を確認してください。" };
    const cost = withGift ? cmd.negotiateGold : 0;
    if (fac.gold < cost) return { ok: false, error: "資金が足りません。" };

    fac.gold -= cost;
    const gain = previewNegotiateAji(state, rawData, ajiFactionId, officerId, withGift);
    const before = ajiObj.friendship.chuzan;
    ajiObj.friendship.chuzan = clamp(before + gain, 0, 100);
    consumeAction(state, officerId);

    setSpeech(state, off.id, off.name, off.title, rawData.gameDesign.scenario.dialogues?.[off.id]?.negotiate || `${ajiObj.name}殿との親交が深まったぞ！`);

    let extra = "";
    if (before < ajiObj.passageThreshold && ajiObj.friendship.chuzan >= ajiObj.passageThreshold) extra = "【通行許可獲得！】";
    if (!ajiObj.alliedWithChuzan && ajiObj.friendship.chuzan >= ajiObj.allyThreshold) {
      ajiObj.alliedWithChuzan = true;
      fac.prestige = clamp(fac.prestige + 5, 0, 100);
      extra = ajiObj.isNorthern ? "【協力締結！北山戦で援軍参戦！】" : "【海路同盟締結！毎期+35金！】";
      addTimeline(state, `${ajiObj.name}と協力締結`, `${off.name}の外交により、${ajiObj.name}が中山への協力を約束。`);
      if (ajiObj.isNorthern && !state.flags.firstAjiPactDone) {
        state.flags.firstAjiPactDone = true;
        state.pendingEvents.push({
          id: "northern_pact",
          portraitId: "aji",
          title: `北部按司の協力 — ${ajiObj.name}`,
          badge: "後世の史書・伝承",
          body: `${ajiObj.name}「中山の誠意、しかと受け取った！今帰仁を攻める折には、我が軍も援軍を送り挟撃いたそう！」\n\n勝利条件「北部按司との協力」を達成し、北山戦で援軍＆城防軽減が有効になります！`,
          note: "『中山世譜』『球陽』では羽地・名護・国頭の三按司が中山に協力して北山を攻めたと記されます。",
          choices: [{ id: "ok", label: "感謝する！共に北山へ備えよう" }]
        });
      } else if (!ajiObj.isNorthern) {
        state.pendingEvents.push({
          id: "katsuren_pact",
          portraitId: state.mode === "allstar" ? "amawari" : "aji",
          title: `中城湾の盟友 — ${ajiObj.name}と協力締結！`,
          badge: "地域外交イベント",
          body: "中城湾と東海岸の海路が中山へ開かれ、毎期さらに資金+35の交易支援が届きます！",
          note: "勝連グスクは14〜15世紀に海外交易で栄えた中城湾の要衝です。",
          choices: [{ id: "ok", label: "海の盟友を得た！" }]
        });
      }
    }

    const msg = `${off.name}が${ajiObj.name}と交渉！（友好 +${ajiObj.friendship.chuzan - before}）${extra}`;
    addNews(state, msg);
    return { ok: true, gain: ajiObj.friendship.chuzan - before, message: msg };
  }

  function getTradeVoyageRisk(state, partnerId, officerId) {
    const baseRisk = { siam: 26, ming: 18, joseon: 16, muromachi: 13 }[partnerId] ?? 16;
    const cal = turnToCalendar(state.turn, state);
    const isAutumn = cal.season === "秋";
    const off = officerId ? state.officers[officerId] : null;
    const effOff = off ? getEffStats(state, off) : { leadership: 65, strategy: 65 };
    let risk = baseRisk + (isAutumn ? 6 : -3);
    // 統率・知略が高い使節は荒海や倭寇対策でリスク軽減
    risk -= Math.round(((effOff.leadership + effOff.strategy) / 2 - 70) * 0.14);
    const shrineProtected = isWorldHeritageUnlocked(state, "wh_sonohyan");
    if (shrineProtected) risk = Math.round(risk * 0.5);
    const riskPct = clamp(risk, 4, 38);
    const rewardMult = { siam: 1.55, ming: 1.45, joseon: 1.42, muromachi: 1.40 }[partnerId] ?? 1.45;
    return {
      riskPct,
      rewardMult,
      shrineProtected,
      seasonNote: isAutumn ? "秋＝台風期で危険増" : "春＝風向き比較的穏やか"
    };
  }

  function cmdForeignTrade(state, rawData, partnerId, officerId) {
    const pf = getPlayerFactionId(state);
    const trades = rawData.gameDesign.scenario.rules.foreignTrade;
    const trade = trades[partnerId];
    const fac = state.factions[pf];
    const off = state.officers[officerId];
    const cal = turnToCalendar(state.turn, state);

    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    const hasPort = state.mode !== "historical"
      ? Object.values(state.places).some((p) => p.owner === pf && p.isTradePort)
      : state.places.naha?.owner === pf;
    if (!hasPort) return { ok: false, error: "交易港（那覇津など）が必要です。" };
    if (!trade || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.tradeCooldowns[partnerId] > 0) return { ok: false, error: `あと${fac.tradeCooldowns[partnerId]}期必要です。` };
    if (partnerId === "siam" && cal.year < trade.unlockYear && fac.prestige < trade.unlockPrestige) {
      return { ok: false, error: "暹羅交易の開放条件を満たしていません。" };
    }
    if (fac.gold < trade.costGold) return { ok: false, error: "資金が足りません。" };

    fac.gold -= trade.costGold;
    fac.tradeCooldowns[partnerId] = trade.cooldownTurns;

    const voyage = getTradeVoyageRisk(state, partnerId, officerId);
    let mult = voyage.rewardMult;
    if (off.id === "shisho") mult *= 1.15;
    if (off.id === "kaiki" && (partnerId === "ming" || partnerId === "siam")) mult *= 1.25;
    if (state.oracle.tradeBoost) { mult *= 1.2; state.oracle.tradeBoost = false; }

    let rewardGold = Math.round((trade.rewardGold || 0) * mult);
    let rewardFood = Math.round((trade.rewardFood || 0) * voyage.rewardMult);
    let rewardPrestige = (trade.rewardPrestige || 0) + 4;
    if (partnerId === "siam" && state.flags.siamBoosted) rewardGold += 60;

    let envoyId = null;
    if (trade.envoys && trade.envoys.length > 0) {
      const idxChoice = partnerId === "ming" ? state.statsLog.mingMissions % trade.envoys.length : state.statsLog.siamMissions % trade.envoys.length;
      envoyId = trade.envoys[idxChoice];
      unlockPerson(state, envoyId);
    }
    if (partnerId === "ming") {
      state.statsLog.mingMissions += 1;
      const archivePool = ["wang_mao", "cheng_fu", "alanbao", "yozan", "hibi", "kuhachi", "jin", "jurei", "dan", "masha", "seishi"];
      unlockPerson(state, archivePool[(state.statsLog.mingMissions - 1) % archivePool.length]);
    }
    if (partnerId === "siam") state.statsLog.siamMissions += 1;

    fac.pendingTrades.push({
      partnerId, name: trade.name, officerId: off.id, riskPct: voyage.riskPct, rewardGold, rewardFood, rewardPrestige, grantsGift: !!trade.grantsGift, envoyId
    });
    consumeAction(state, officerId);

    setSpeech(state, off.id, off.name, off.title, rawData.gameDesign.scenario.dialogues?.[off.id]?.trade || `那覇津より「${trade.name}」の進貢船が出航したぞ！`);
    const msg = `${off.name}が那覇津から「${trade.name}」を出航！`;
    addNews(state, msg);

    if (state.mode === "historical" && partnerId === "ming" && cal.year >= 1418 && !state.flags.kaikiJoined && state.officers.kaiki) {
      state.flags.kaikiJoined = true;
      state.officers.kaiki.active = true;
      state.officers.kaiki.placeId = "shuri";
      unlockPerson(state, "kaiki");
      addTimeline(state, "長史・懐機が加入", "対明進貢をきっかけに懐機が中山に加わる。");
      state.pendingEvents.push({
        id: "kaiki_arrives",
        portraitId: "kaiki",
        sceneImg: "naha_trade",
        title: "政務と交易の要 — 懐機（かいき）加入！",
        badge: "県年表・同時代記録",
        body: "懐機「長史・懐機と申します。明や暹羅との大交易、そして首里の政務、私にお任せください。」\n\n名宰相・懐機（政治94・外交96）が加入しました！",
        note: "1418年の入貢に長史として登場し、1427年石碑や1428年以降の文書で王相として確認できます。",
        choices: [{ id: "ok", label: "心強い！首里と交易を任せよう" }]
      });
    }

    if (state.mode === "historical" && partnerId === "ming" && cal.year >= 1425 && state.flags.hashiKing && !state.flags.investitureDone) {
      state.flags.investitureDone = true;
      state.flags.siamBoosted = true;
      fac.prestige = clamp(fac.prestige + 15, 0, 100);
      fac.gold += 200;
      unlockPerson(state, "chai");
      unlockPerson(state, "funa");
      addTimeline(state, "明の冊封使・柴山が来琉", "尚巴志が明から正式に中山王に冊封される。");
      state.pendingEvents.push({
        id: "investiture_trade",
        portraitId: "hashi",
        sceneImg: "naha_trade",
        title: "冊封使・柴山（さいざん）来琉 — 尚巴志、中山王に冊封！",
        badge: "同時代記録（歴代宝案）",
        body: "明の冊封使・柴山が到着し、尚巴志は正式に中山王に冊封されました！（威信+15・資金+200・暹羅交易+40）",
        note: "『歴代宝案』1-01-05（1425年2月発給）と1-16-01（同年6月27日到着）に基づきます。",
        choices: [{ id: "ok", label: "大交易の時代を切り拓く！" }]
      });
    }

    return { ok: true, partnerId, message: msg };
  }

  function previewTruceRate(state, targetFactionId, officerId) {
    const off = state.officers[officerId];
    const fac = state.factions.chuzan;
    if (!off) return 0;
    const enemyKing = targetFactionId === "sannan" ? state.officers.taromai : state.officers.hananchi;
    const enemyDip = enemyKing ? enemyKing.stats.diplomacy : 70;
    let rate = 60 + (off.stats.diplomacy - enemyDip) * 0.8 + (fac.prestige - 50) * 0.5;
    if (off.id === "hashi") rate += 10;
    if (off.id === "shisho") rate += 8;
    if (off.id === "momotofumiagari") rate += 15;
    if (targetFactionId === "sannan") rate -= 5;
    return Math.round(clamp(rate, 35, 95));
  }

  function cmdTruce(state, rawData, targetFactionId, officerId, rng = Math.random) {
    if (targetFactionId === "akahachi") {
      return { ok: false, error: "オヤケアカハチ大艦隊は停戦に応じない！全軍で撃ち破るしかない！" };
    }
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions.chuzan;
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0 || !off || off.acted || !off.active || isInTruce(state, "chuzan", targetFactionId)) {
      return { ok: false, error: "停戦交渉を実行できません。" };
    }
    if (fac.gold < cmd.truceGold) return { ok: false, error: "資金が足りません。" };

    fac.gold -= cmd.truceGold;
    const rate = previewTruceRate(state, targetFactionId, officerId);
    const success = rng() * 100 < rate;
    consumeAction(state, officerId);

    const enemyName = state.factions[targetFactionId].shortName;
    if (success) {
      state.factions.chuzan.truceUntil[targetFactionId] = cmd.truceTurns;
      state.factions[targetFactionId].truceUntil.chuzan = cmd.truceTurns;
      setSpeech(state, off.id, off.name, off.title, `${enemyName}と2年間の停戦を結んだぞ！今こそ別方面へ全力を注ごう！`);
      const msg = `${off.name}の外交成功！${enemyName}と4期（2年間）の停戦が成立！`;
      addNews(state, msg);
      return { ok: true, success: true, message: msg };
    } else {
      setSpeech(state, off.id, off.name, off.title, `むう…${enemyName}は容易に首を縦に振らぬか。`);
      const msg = `${off.name}の停戦交渉は不調（成功率${rate}%）。`;
      addNews(state, msg);
      return { ok: true, success: false, message: msg };
    }
  }

  // ==================== 📜 外交・交易の駆け引き談判エンジン（2合3すくみ＋切り札） ====================
  const DIPLO_CARDS = {
    courtesy: { id: "courtesy", name: "礼節・大義", icon: "📜", beats: "profit",   loses: "pressure", desc: "実利派に格の違いを示す" },
    profit:   { id: "profit",   name: "実利・贈物", icon: "🎁", beats: "pressure", loses: "courtesy", desc: "強硬派の足元を利で崩す" },
    pressure: { id: "pressure", name: "威圧・気迫", icon: "🔥", beats: "courtesy", loses: "profit",   desc: "建前論を気迫で呑み込む" }
  };

  const TRADE_CARDS = {
    etiquette: { id: "etiquette", name: "朝貢の礼",   icon: "⛵", beats: "treasure", loses: "haggle",    desc: "格式と信義で相手を動かす" },
    treasure:  { id: "treasure",  name: "珍品披露",   icon: "💎", beats: "haggle",   loses: "etiquette", desc: "強気商人を名品で唸らせる" },
    haggle:    { id: "haggle",    name: "相場駆け引き", icon: "⚖️", beats: "etiquette", loses: "treasure",  desc: "形式論の隙を突き利を伸ばす" }
  };

  function getDiploPersonality(kind, targetId) {
    if (kind === "truce") {
      if (targetId === "sanhoku") return "強硬派（威圧を好む）";
      return "実利派（実利を好む）";
    }
    if (targetId === "sanhoku" || targetId === "akahachi") return "強硬派（威圧を好む）";
    if (targetId === "sannan" || targetId === "katsuren") return "実利派（実利を好む）";
    if (targetId === "nago" || targetId === "haneji") return "格式派（礼節を好む）";
    return "強硬派（威圧を好む）";
  }

  function pickDiploOpponentCard(kind, targetId, rng, availableDeck = null) {
    const pool = Array.isArray(availableDeck) && availableDeck.length > 0 ? availableDeck : ["courtesy", "profit", "pressure"];
    if (pool.length === 1) return pool[0];
    const weights = { courtesy: 1.0, profit: 1.0, pressure: 1.0 };
    if (kind === "truce") {
      if (targetId === "sanhoku") { weights.pressure = 2.2; weights.courtesy = 1.2; weights.profit = 0.9; }
      else { weights.profit = 2.0; weights.courtesy = 1.4; weights.pressure = 0.85; }
    } else if (targetId === "sannan" || targetId === "katsuren") {
      weights.profit = 2.1; weights.pressure = 1.2; weights.courtesy = 0.9;
    } else if (targetId === "nago" || targetId === "haneji") {
      weights.courtesy = 2.1; weights.profit = 1.2; weights.pressure = 0.9;
    } else {
      weights.pressure = 1.8; weights.courtesy = 1.2; weights.profit = 1.0;
    }
    const sum = pool.reduce((a, c) => a + (weights[c] || 1), 0);
    let r = rng() * sum;
    for (const c of pool) {
      r -= (weights[c] || 1);
      if (r <= 0) return c;
    }
    return pool[pool.length - 1];
  }

  function pickTradeOpponentCard(partnerId, rng) {
    const r = rng();
    if (partnerId === "ming" || partnerId === "joseon") return r < 0.54 ? "etiquette" : r < 0.78 ? "treasure" : "haggle";
    if (partnerId === "siam") return r < 0.54 ? "treasure" : r < 0.80 ? "haggle" : "etiquette";
    return r < 0.54 ? "haggle" : r < 0.80 ? "treasure" : "etiquette"; // 室町・堺商人は相場駆け引き
  }

  function buildDiploHint(cardId, isTrade, rng) {
    const cards = isTrade ? TRADE_CARDS : DIPLO_CARDS;
    const allIds = Object.keys(cards);
    // 約62%で本心の気配、38%は相手のブラフ（揺さぶり）！正解カードは直接教えない
    const shownId = rng() < 0.62 ? cardId : allIds[Math.floor(rng() * allIds.length)];
    const counter = Object.values(cards).find((c) => c.beats === shownId);
    const hints = {
      courtesy:  "相手は格式や大義名分を重んじている気配だ…（本心か揺さぶりか見極めよ）",
      profit:    "相手の視線は交易の利や見返りに向いているようだ…（本心か揺さぶりか見極めよ）",
      pressure:  "相手は強気な態度でこちらの覚悟を試している…（本心か揺さぶりか見極めよ）",
      etiquette: "相手方は朝貢の礼法と威厳を厳しく見定めている…",
      treasure:  "相手方の目利きは珍しい産物・香木に惹かれている…",
      haggle:    "相手商人は強気に値踏みし、相場を揺さぶってきそうだ…"
    };
    return {
      text: hints[shownId],
      suggestedCounter: counter?.id || null
    };
  }

  function canVassalize(state, rawData, targetPlaceId) {
    const pf = getPlayerFactionId(state);
    const pl = state.places[targetPlaceId];
    if (!pl || pl.owner === pf) return { ok: false, reason: "自領です。" };
    if (pl.owner === "satsuma") return { ok: false, reason: "薩摩島津軍には勧降が通じません。" };
    if (pl.vassalCooldownUntil && state.turn < pl.vassalCooldownUntil) {
      return { ok: false, reason: `前回の決裂で警戒中（第${pl.vassalCooldownUntil}期以降に再談判可）。` };
    }
    const sources = getAttackSources(state, rawData, targetPlaceId, pf);
    if (sources.length === 0) {
      return { ok: false, reason: "隣接（または海路到達）する自領がなく、圧力をかけられません。" };
    }
    const adjTroops = sources.reduce((sum, id) => sum + (state.places[id]?.troops || 0), 0);
    const myCount = Object.values(state.places).filter((p) => p.owner === pf).length;
    const enemyCount = Object.values(state.places).filter((p) => p.owner === pl.owner).length;
    const stationed = getPlaceOfficers(state, pl.id);
    const majorBossIds = new Set(["hananchi", "taromai", "oyake_akahachi", "amawari", "gosamaru", "shotaikyu", "shoshin", "hashi"]);
    const hasMajorBoss = stationed.some((o) => majorBossIds.has(o.id));

    if (hasMajorBoss) {
      if (enemyCount > 1 || pl.schemeTurns <= 0 || adjTroops < Math.round(pl.troops * 1.5)) {
        return {
          ok: false,
          reason: `大将が籠城中！残り1城＋調略成功中＋隣接兵力1.5倍以上（現在${adjTroops}/${Math.round(pl.troops * 1.5)}）が必要です。`
        };
      }
    } else if (enemyCount >= 2) {
      if (pl.schemeTurns <= 0 || (myCount < enemyCount * 2 && adjTroops < Math.round(pl.troops * 1.4))) {
        return {
          ok: false,
          reason: `敵勢力は${enemyCount}城を保持中。先に調略を成功させ、領土差2倍以上または隣接兵力1.4倍以上で包囲してください。`
        };
      }
    } else {
      if (pl.schemeTurns <= 0 && adjTroops < Math.round(pl.troops * 1.35) && myCount < 3) {
        return {
          ok: false,
          reason: `相手はまだ余力があります。調略で動揺させるか、隣接兵力1.35倍以上（現在${adjTroops}/${Math.round(pl.troops * 1.35)}）または3城以上の国力差が必要です。`
        };
      }
    }
    return { ok: true, cost: 180, adjTroops, myCount, enemyCount };
  }

  function createDiploSession(state, rawData, { kind, targetId, targetPlaceId = null, officerId, withGift = true }, rng = Math.random) {
    const pf = getPlayerFactionId(state);
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions[pf];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!off || off.acted || !off.active) return { ok: false, error: "行動可能な武将を選んでください。" };

    let cost = 0, targetName = "", opponentPortrait = "aji", opponentTitle = "地域の按司";
    let extraRapport = 0;
    if (kind === "aji") {
      const ajiObj = state.aji[targetId];
      if (!ajiObj || ajiObj.conquered) return { ok: false, error: "交渉対象を確認してください。" };
      cost = withGift ? cmd.negotiateGold : 0;
      targetName = ajiObj.name;
      opponentPortrait = targetId === "katsuren" && state.mode === "allstar" ? "amawari" : "aji";
      opponentTitle = targetId === "katsuren" && state.mode === "allstar" ? "勝連按司・阿麻和利" : ajiObj.name;
    } else if (kind === "truce") {
      if (targetId === "satsuma") return { ok: false, error: "薩摩島津軍は停戦に応じません。" };
      if (targetId === "akahachi" && state.mode !== "grand") return { ok: false, error: "八重山解放軍は停戦に応じません。" };
      if (isInTruce(state, pf, targetId)) return { ok: false, error: "すでに停戦中です。" };
      cost = cmd.truceGold;
      targetName = state.factions[targetId]?.shortName || targetId;
      const enemyOff = getFactionOfficers(state, targetId, false)[0];
      opponentPortrait = enemyOff?.id || (targetId === "sannan" ? "taromai" : "hananchi");
      opponentTitle = enemyOff ? `${enemyOff.title}・${enemyOff.name}` : targetName;
    } else if (kind === "vassalize") {
      const check = canVassalize(state, rawData, targetPlaceId);
      if (!check.ok) return { ok: false, error: check.reason };
      const pl = state.places[targetPlaceId];
      cost = check.cost || 180;
      const enemyFac = state.factions[pl.owner];
      const enemyOff = getPlaceOfficers(state, pl.id)[0] || getFactionOfficers(state, pl.owner, false)[0];
      targetName = `${pl.name}（${enemyFac?.shortName || pl.owner}）`;
      opponentPortrait = enemyOff?.id || "aji";
      opponentTitle = enemyOff ? `${enemyOff.title}・${enemyOff.name}` : (enemyFac?.name || "城主");
      const enemyPres = enemyFac?.prestige || 60;
      const enemyStrat = enemyOff?.stats?.strategy || 65;
      const effOff = getEffStats(state, off);
      extraRapport = Math.round(
        (effOff.strategy - enemyStrat) * 0.28 +
        Math.min(12, (check.myCount - check.enemyCount) * 2.5) +
        (fac.prestige - enemyPres) * 0.22 +
        (pl.schemeTurns > 0 ? 15 : 0) +
        (fac.hasGift ? 8 : 0) -
        (pl.owner === "akahachi" ? 16 : 0)
      );
    } else {
      return { ok: false, error: "不明な外交種別です。" };
    }
    if (fac.gold < cost) return { ok: false, error: `資金が足りません（必要：${cost}）。` };

    fac.gold -= cost;
    const shikinaBonus = isWorldHeritageUnlocked(state, "wh_shikinaen") ? 8 : 0;
    const giftBonus = kind === "aji" ? (withGift ? 12 : 0) : (fac.hasGift ? 8 : 0);
    const effOff2 = getEffStats(state, off);
    const statScore = Math.round((effOff2.diplomacy - 68) * 0.35 + (effOff2.strategy - 68) * 0.18 + (fac.prestige - 55) * 0.20);
    let officerBonus = 0;
    if (off.id === "momotofumiagari" || off.id === "saion" || off.id === "teijunsoku") officerBonus = 7;
    else if (off.id === "shisho" || off.id === "kaiki" || off.id === "ogiyaka" || off.id === "haneji_choshu" || off.id === "giwan_choho") officerBonus = 5;
    else if (off.id === "hashi" || off.id === "shoshin") officerBonus = 4;

    const baseInit = kind === "vassalize" ? 16 + extraRapport : 30;
    const initRapport = clamp(baseInit + statScore + giftBonus + officerBonus + shikinaBonus, 10, kind === "vassalize" ? 50 : 60);
    const enemyDeck = ["courtesy", "profit", "pressure"];
    const nextEnemyCard = pickDiploOpponentCard(kind, targetId, rng, enemyDeck);
    const hint = buildDiploHint(nextEnemyCard, false, rng);

    return {
      ok: true,
      sessionType: "diplo",
      kind,
      targetId,
      targetPlaceId,
      targetName,
      withGift,
      cost,
      officerId: off.id,
      officerName: off.name,
      officerTitle: off.title,
      opponentPortrait,
      opponentTitle,
      personalityLabel: getDiploPersonality(kind, targetId),
      enemyDeck,
      enemyUsedCards: [],
      probeUsed: false,
      probedCard: null,
      trumpName: off.id === "momotofumiagari" ? "王女の真心" : off.id === "kaiki" ? "王相の雄弁" : off.id === "ogiyaka" ? "王妃の深謀" : `${fac.shortName}の大義`,
      trumpUsed: false,
      rapport: initRapport,
      initRapport,
      round: 0,
      maxRounds: 3,
      nextEnemyCard,
      hint,
      pendingDemand: null,
      demandResolved: false,
      shikinaBonus,
      roundsLog: [],
      finished: false,
      finalized: false,
      grade: "normal"
    };
  }

  function applyDiploConcession(state, session, accept) {
    if (!session || !session.pendingDemand) return { ok: false, error: "条件提示はありません。" };
    const pf = getPlayerFactionId(state);
    const fac = state.factions[pf];
    const d = session.pendingDemand;
    if (accept) {
      if (d.type === "gold" && fac.gold < d.amount) return { ok: false, error: `資金が足りません（必要：${d.amount}）。` };
      if (d.type === "food" && fac.food < d.amount) return { ok: false, error: `兵糧が足りません（必要：${d.amount}）。` };
      if (d.type === "gold") fac.gold -= d.amount;
      else if (d.type === "food") fac.food -= d.amount;
      else if (d.type === "prestige") fac.prestige = clamp(fac.prestige - d.amount, 0, 100);
      session.rapport = clamp(session.rapport + d.gain, 0, 100);
      session.roundsLog.push({
        round: "条件",
        playerCard: `🤝 譲歩を受け入れた（${d.costLabel}）`,
        enemyCard: d.label,
        matchup: "win",
        delta: d.gain,
        rapportAfter: session.rapport
      });
    } else {
      fac.prestige = clamp(fac.prestige + 2, 0, 100);
      session.rapport = clamp(session.rapport - 6, 0, 100);
      session.roundsLog.push({
        round: "条件",
        playerCard: "🔥 要求を突っぱねた（威信 +2）",
        enemyCard: d.label,
        matchup: "lose",
        delta: -6,
        rapportAfter: session.rapport
      });
    }
    session.pendingDemand = null;
    session.demandResolved = true;
    if (session.rapport >= 96) {
      session.finished = true;
      session.grade = "great";
    }
    return { ok: true };
  }

  function probeDiploOpponent(session) {
    if (!session || session.finished || session.pendingDemand) return { ok: false, error: "今はゆさぶりを使えません。" };
    if (session.probeUsed) return { ok: false, error: "ゆさぶりは1談判につき1回限りです。" };
    session.probeUsed = true;
    session.probedCard = session.nextEnemyCard;
    return { ok: true, cardId: session.probedCard, card: DIPLO_CARDS[session.probedCard] };
  }

  function playDiploRound(session, playerCard, rng = Math.random) {
    if (session.finished || session.pendingDemand) return null;
    session.round += 1;
    const isTrump = playerCard === "trump" && !session.trumpUsed;
    if (isTrump) session.trumpUsed = true;
    const enemyCard = session.nextEnemyCard;
    if (Array.isArray(session.enemyDeck)) {
      session.enemyDeck = session.enemyDeck.filter((c) => c !== enemyCard);
    }
    if (Array.isArray(session.enemyUsedCards) && !session.enemyUsedCards.includes(enemyCard)) {
      session.enemyUsedCards.push(enemyCard);
    }
    session.probedCard = null;

    let matchup = "draw";
    if (isTrump) matchup = "trump";
    else if (DIPLO_CARDS[playerCard]?.beats === enemyCard) matchup = "win";
    else if (DIPLO_CARDS[playerCard]?.loses === enemyCard) matchup = "lose";

    let delta = 0;
    if (matchup === "trump") delta = 15 + Math.floor(rng() * 5);
    else if (matchup === "win") delta = 16 + Math.floor(rng() * 6);
    else if (matchup === "draw") delta = 5 + Math.floor(rng() * 4);
    else delta = -(6 + Math.floor(rng() * 5));

    session.rapport = clamp(session.rapport + delta, 0, 100);
    const entry = {
      round: session.round,
      playerCard: isTrump ? `🌟 ${session.trumpName}` : `${DIPLO_CARDS[playerCard].icon} ${DIPLO_CARDS[playerCard].name}`,
      enemyCard: `${DIPLO_CARDS[enemyCard].icon} ${DIPLO_CARDS[enemyCard].name}`,
      matchup,
      delta,
      rapportAfter: session.rapport
    };
    session.roundsLog.push(entry);

    if (session.round >= session.maxRounds || session.rapport >= 96) {
      session.finished = true;
      session.grade = session.rapport >= 85 ? "great" : session.rapport >= 58 ? "success" : "fail";
    } else {
      // 第2合終了時、駆け引きのヤマ場として相手から条件要求を突きつけてくる！
      if (session.round === 2 && !session.demandResolved && session.rapport >= 35 && session.rapport < 85) {
        const demands = [
          { type: "gold", amount: 120, gain: 16, costLabel: "資金 -120", label: "「誠意の証として軍資金120を差し出せ」" },
          { type: "food", amount: 200, gain: 15, costLabel: "兵糧 -200", label: "「民のための兵糧200を融通せよ」" },
          { type: "prestige", amount: 6, gain: 14, costLabel: "威信 -6", label: "「我が面子を立て、下手に出て礼を尽くせ」" }
        ];
        session.pendingDemand = demands[Math.floor(rng() * demands.length)];
      }
      session.nextEnemyCard = pickDiploOpponentCard(session.kind, session.targetId, rng, session.enemyDeck);
      session.hint = buildDiploHint(session.nextEnemyCard, false, rng);
    }
    return entry;
  }

  function finalizeDiploSession(state, rawData, session) {
    if (session.finalized) return session;
    session.finalized = true;
    const pf = getPlayerFactionId(state);
    const fac = state.factions[pf];
    const off = state.officers[session.officerId];
    consumeAction(state, session.officerId);

    if (session.kind === "aji") {
      const ajiObj = state.aji[session.targetId];
      const baseGain = previewNegotiateAji(state, rawData, session.targetId, session.officerId, session.withGift);
      const mult = session.grade === "great" ? 1.55 : session.grade === "success" ? 1.05 : 0.45;
      const gain = Math.max(4, Math.round(baseGain * mult));
      const before = ajiObj.friendship.chuzan;
      ajiObj.friendship.chuzan = clamp(before + gain, 0, 100);

      let extra = "";
      if (session.grade === "great") {
        fac.prestige = clamp(fac.prestige + 3, 0, 100);
        fac.gold += 45;
        extra += "【🌟大成功：返礼+45金・威信+3】";
      }
      if (before < ajiObj.passageThreshold && ajiObj.friendship.chuzan >= ajiObj.passageThreshold) extra += "【通行許可獲得！】";
      if (!ajiObj.alliedWithChuzan && ajiObj.friendship.chuzan >= ajiObj.allyThreshold) {
        ajiObj.alliedWithChuzan = true;
        fac.prestige = clamp(fac.prestige + 5, 0, 100);
        extra += ajiObj.isNorthern ? "【協力締結！北山戦で援軍参戦！】" : "【海路同盟締結！毎期+35金！】";
        addTimeline(state, `${ajiObj.name}と協力締結`, `${off.name}の談判により、${ajiObj.name}が中山への協力を約束。`);
        if (ajiObj.isNorthern && !state.flags.firstAjiPactDone) {
          state.flags.firstAjiPactDone = true;
          state.pendingEvents.push({
            id: "northern_pact", portraitId: "aji",
            title: `北部按司の協力 — ${ajiObj.name}`, badge: "後世の史書・伝承",
            body: `${ajiObj.name}「中山の誠意、しかと受け取った！今帰仁を攻める折には、我が軍も援軍を送り挟撃いたそう！」\n\n勝利条件「北部按司との協力」を達成し、北山戦で援軍＆城防軽減が有効になります！`,
            note: "『中山世譜』『球陽』では羽地・名護・国頭の三按司が中山に協力して北山を攻めたと記されます。",
            choices: [{ id: "ok", label: "感謝する！共に北山へ備えよう" }]
          });
        } else if (!ajiObj.isNorthern) {
          state.pendingEvents.push({
            id: "katsuren_pact", portraitId: state.mode === "allstar" ? "amawari" : "aji",
            title: `中城湾の盟友 — ${ajiObj.name}と協力締結！`, badge: "地域外交イベント",
            body: "中城湾と東海岸の海路が中山へ開かれ、毎期さらに資金+35の交易支援が届きます！",
            note: "勝連城跡は14〜15世紀に海外交易で栄えた中城湾の要衝です。",
            choices: [{ id: "ok", label: "海の盟友を得た！" }]
          });
        }
      }
      const actualGain = ajiObj.friendship.chuzan - before;
      const gradeTag = session.grade === "great" ? "🌟 大成功！" : session.grade === "success" ? "◎ 成功！" : "💨 不調…";
      session.resultMessage = `${gradeTag} ${off.name}と${ajiObj.name}の談判（友好 +${actualGain}）${extra}`;
      setSpeech(state, off.id, off.name, off.title, session.grade === "fail" ? `むう…${ajiObj.name}殿の心を動かしきれなかったか。` : `${ajiObj.name}殿との親交が深まったぞ！`);
      addNews(state, session.resultMessage);
      session.gain = actualGain;
    } else if (session.kind === "truce") {
      const enemyName = state.factions[session.targetId]?.shortName || session.targetId;
      if (session.grade === "great" || session.grade === "success") {
        const turns = session.grade === "great" ? 6 : 4;
        state.factions[pf].truceUntil[session.targetId] = turns;
        state.factions[session.targetId].truceUntil[pf] = turns;
        if (session.grade === "great") fac.prestige = clamp(fac.prestige + 5, 0, 100);
        session.resultMessage = session.grade === "great"
          ? `🌟 大成功！${enemyName}と3年間（6期）の長期停戦が成立！（威信 +5）`
          : `◎ 成功！${enemyName}と2年間（4期）の停戦が成立！`;
        setSpeech(state, off.id, off.name, off.title, `${enemyName}との停戦が成った！今のうちに戦力を整えよう！`);
      } else {
        fac.prestige = clamp(fac.prestige - 3, 0, 100);
        session.resultMessage = `💨 談判決裂…${enemyName}は停戦を拒絶した（威信 -3）。`;
        setSpeech(state, off.id, off.name, off.title, `むう…${enemyName}は容易に首を縦に振らぬか。`);
      }
      addNews(state, session.resultMessage);
    } else if (session.kind === "vassalize") {
      const pl = state.places[session.targetPlaceId];
      const oldOwner = pl.owner;
      const enemyPlaces = Object.values(state.places).filter((p) => p.owner === oldOwner).length;
      const joined = session.rapport >= 85 || (session.rapport >= 78 && enemyPlaces <= 1 && pl.schemeTurns > 0);
      if (joined) {
        const stationed = getPlaceOfficers(state, pl.id);
        pl.owner = pf;
        pl.unstableTurns = 1;
        pl.schemeTurns = 0;
        pl.schemeType = null;
        const joinedNames = [];
        for (const o of stationed) {
          o.faction = pf;
          o.acted = true;
          joinedNames.push(o.name);
        }
        const remainEnemy = Object.values(state.places).filter((p) => p.owner === oldOwner).length;
        if (remainEnemy === 0 && state.factions[oldOwner]) {
          state.factions[oldOwner].alive = false;
          if (state.aji[oldOwner]) { state.aji[oldOwner].conquered = true; state.aji[oldOwner].alliedWithChuzan = false; }
        }
        fac.prestige = clamp(fac.prestige + 6, 0, 100);
        state.statsLog.vassalizedCount = (state.statsLog.vassalizedCount || 0) + 1;
        const joinTxt = joinedNames.length > 0 ? `（${joinedNames.join("・")}が配下に加入！）` : "";
        session.resultMessage = `🕊️ 無血帰順！${off.name}の執念の談判により、${pl.name}が開城・帰順した！${joinTxt}`;
        setSpeech(state, off.id, off.name, off.title, `激論の末、${pl.name}の民と武将を迎え入れたぞ！これが知略と信義の力だ！`);
        addTimeline(state, `🕊️ ${pl.name}を無血帰順`, `${off.name}の勧降談判により、戦火を交えず${pl.name}を傘下に収める。`);
        addNews(state, session.resultMessage);
        checkImmediateEnding(state, rawData);
      } else if (session.grade === "success") {
        pl.schemeTurns = 2;
        pl.schemeType = "diplo_sway";
        session.resultMessage = `📜 談判前進！${pl.name}の城内が動揺し始めた（2期の間：城防低下＆合戦・再勧降が有利）`;
        setSpeech(state, off.id, off.name, off.title, `${pl.name}の心は揺らいでいる！今こそ合戦で攻めるか、機を見て再び談判しよう！`);
        addNews(state, session.resultMessage);
      } else {
        fac.prestige = clamp(fac.prestige - 4, 0, 100);
        pl.troops = Math.min(2800, pl.troops + 120);
        pl.defense = Math.min(95, pl.defense + 3);
        pl.vassalCooldownUntil = state.turn + 2;
        session.resultMessage = `🔥 勧降決裂！${pl.name}の敵愾心が高まった（自軍威信 -4 ／ 敵兵+120・城防+3・2期再談判不可）`;
        setSpeech(state, off.id, off.name, off.title, `くっ…返って敵の結束を固めてしまったか！まずは武力で圧力をかけるしかない！`);
        addNews(state, session.resultMessage);
      }
    }

    checkWorldHeritageUnlocks(state, rawData);
    return session;
  }

  function createTradeSession(state, rawData, { partnerId, officerId }, rng = Math.random) {
    const pf = getPlayerFactionId(state);
    const trades = rawData.gameDesign.scenario.rules.foreignTrade;
    const trade = trades[partnerId];
    const fac = state.factions[pf];
    const off = state.officers[officerId];
    const cal = turnToCalendar(state.turn, state);

    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    const hasPort = state.mode !== "historical"
      ? Object.values(state.places).some((p) => p.owner === pf && p.isTradePort)
      : state.places.naha?.owner === pf;
    if (!hasPort) return { ok: false, error: "交易港（那覇津など）が必要です。" };
    if (!trade || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.tradeCooldowns[partnerId] > 0) return { ok: false, error: `あと${fac.tradeCooldowns[partnerId]}期必要です。` };
    if (partnerId === "siam" && cal.year < trade.unlockYear && fac.prestige < trade.unlockPrestige) {
      return { ok: false, error: "暹羅交易の開放条件を満たしていません。" };
    }
    if (fac.gold < trade.costGold) return { ok: false, error: "資金が足りません。" };

    fac.gold -= trade.costGold;
    fac.tradeCooldowns[partnerId] = trade.cooldownTurns;

    const shikinaBonus = isWorldHeritageUnlocked(state, "wh_shikinaen") ? 10 : 0;
    const oracleBonus = state.oracle.tradeBoost ? 14 : 0;
    const effOff = getEffStats(state, off);
    const statScore = Math.round((effOff.diplomacy - 65) * 0.42 + (effOff.governance - 65) * 0.25 + (fac.prestige - 50) * 0.25);
    let officerBonus = 0;
    if (off.id === "kaiki") officerBonus = 12;
    else if (off.id === "shisho" || off.id === "ogiyaka" || off.id === "jana_rizan") officerBonus = 9;
    else if (off.id === "momotofumiagari" || off.id === "hashi") officerBonus = 6;

    const initRapport = clamp(36 + statScore + officerBonus + shikinaBonus + oracleBonus, 20, 68);
    const nextEnemyCard = pickTradeOpponentCard(partnerId, rng);
    const hint = buildDiploHint(nextEnemyCard, true, rng);

    const partnerSub = {
      ming: "明・礼部（朝貢の格式を重視）",
      siam: "暹羅アユタヤ商人（香木・珍品に目がない）",
      muromachi: "室町・堺商人（相場駆け引きが鋭い）",
      joseon: "朝鮮・礼曹（礼節と信義を重んじる）"
    };

    return {
      ok: true,
      sessionType: "trade",
      partnerId,
      tradeName: trade.name,
      partnerName: trade.partnerName,
      opponentTitle: partnerSub[partnerId] || trade.partnerName,
      officerId: off.id,
      officerName: off.name,
      officerTitle: off.title,
      trumpName: off.id === "kaiki" ? "海商王相の采配" : off.id === "shisho" ? "中山王の親書" : "万国津梁の志",
      trumpUsed: false,
      rapport: initRapport,
      initRapport,
      round: 0,
      maxRounds: 2,
      nextEnemyCard,
      hint,
      shikinaBonus,
      roundsLog: [],
      finished: false,
      finalized: false,
      grade: "normal"
    };
  }

  function playTradeRound(session, playerCard, rng = Math.random) {
    if (session.finished) return null;
    session.round += 1;
    const isTrump = playerCard === "trump" && !session.trumpUsed;
    if (isTrump) session.trumpUsed = true;
    const enemyCard = session.nextEnemyCard;

    let matchup = "draw";
    if (isTrump) matchup = "trump";
    else if (TRADE_CARDS[playerCard]?.beats === enemyCard) matchup = "win";
    else if (TRADE_CARDS[playerCard]?.loses === enemyCard) matchup = "lose";

    let delta = 0;
    if (matchup === "trump") delta = 30 + Math.floor(rng() * 8);
    else if (matchup === "win") delta = 24 + Math.floor(rng() * 8);
    else if (matchup === "draw") delta = 11 + Math.floor(rng() * 6);
    else delta = -5 + Math.floor(rng() * 6);

    session.rapport = clamp(session.rapport + delta, 0, 100);
    const entry = {
      round: session.round,
      playerCard: isTrump ? `🌟 ${session.trumpName}` : `${TRADE_CARDS[playerCard].icon} ${TRADE_CARDS[playerCard].name}`,
      enemyCard: `${TRADE_CARDS[enemyCard].icon} ${TRADE_CARDS[enemyCard].name}`,
      matchup,
      delta,
      rapportAfter: session.rapport
    };
    session.roundsLog.push(entry);

    if (session.round >= session.maxRounds || session.rapport >= 95) {
      session.finished = true;
      session.grade = session.rapport >= 82 ? "great" : session.rapport >= 52 ? "success" : "fail";
    } else {
      session.nextEnemyCard = pickTradeOpponentCard(session.partnerId, rng);
      session.hint = buildDiploHint(session.nextEnemyCard, true, rng);
    }
    return entry;
  }

  function finalizeTradeSession(state, rawData, session) {
    if (session.finalized) return session;
    session.finalized = true;
    const pf = getPlayerFactionId(state);
    const trades = rawData.gameDesign.scenario.rules.foreignTrade;
    const trade = trades[session.partnerId];
    const fac = state.factions[pf];
    const off = state.officers[session.officerId];
    const cal = turnToCalendar(state.turn, state);

    const voyage = getTradeVoyageRisk(state, session.partnerId, session.officerId);
    let mult = (session.grade === "great" ? 1.55 : session.grade === "success" ? 1.15 : 0.72) * voyage.rewardMult;
    if (off.id === "shisho") mult *= 1.12;
    if (off.id === "kaiki" && (session.partnerId === "ming" || session.partnerId === "siam")) mult *= 1.22;
    if (isWorldHeritageUnlocked(state, "wh_shikinaen")) mult *= 1.10;
    if (state.oracle.tradeBoost) { mult *= 1.20; state.oracle.tradeBoost = false; }

    let rewardGold = Math.round((trade.rewardGold || 0) * mult);
    let rewardFood = Math.round((trade.rewardFood || 0) * (session.grade === "great" ? 1.45 : session.grade === "fail" ? 0.75 : 1.10) * voyage.rewardMult);
    let rewardPrestige = (trade.rewardPrestige || 0) + (session.grade === "great" ? 9 : session.grade === "fail" ? 0 : 4);
    if (session.partnerId === "siam" && state.flags.siamBoosted) rewardGold += 60;
    let grantsGift = !!trade.grantsGift;

    let specialNote = "";
    if (session.grade === "great") {
      state.statsLog.tradeGreatCount = (state.statsLog.tradeGreatCount || 0) + 1;
      state.statsLog.tradeSuccessCount = (state.statsLog.tradeSuccessCount || 0) + 1;
      if (session.partnerId === "ming") { rewardPrestige += 4; specialNote = "【明帝より厚い下賜・威信大増】"; tryGrantItem(state, "ming_edict"); tryGrantItem(state, "bankoku_bell"); }
      else if (session.partnerId === "siam") { grantsGift = true; specialNote = "【極上の香木・贈答品を獲得】"; tryGrantItem(state, "siam_compass"); }
      else if (session.partnerId === "muromachi") { state.flags.weaponBoost = true; specialNote = "【⚔️ 和刀を調達！次の合戦 戦闘力+12%】"; tryGrantItem(state, "satsuma_katana"); }
      else if (session.partnerId === "joseon") { state.flags.bookBoost = true; specialNote = "【📜 兵法典籍を受領！次の調略 +20%】"; tryGrantItem(state, "sonshi_scroll"); }
    } else if (session.grade === "success") {
      state.statsLog.tradeSuccessCount = (state.statsLog.tradeSuccessCount || 0) + 1;
      if (session.partnerId === "ming") tryGrantItem(state, "ming_edict");
      else if (session.partnerId === "siam") tryGrantItem(state, "siam_compass");
      else if (session.partnerId === "muromachi") tryGrantItem(state, "satsuma_katana");
      else if (session.partnerId === "joseon") tryGrantItem(state, "sonshi_scroll");
    }

    let envoyId = null;
    if (trade.envoys && trade.envoys.length > 0) {
      const idxChoice = session.partnerId === "ming" ? state.statsLog.mingMissions % trade.envoys.length : state.statsLog.siamMissions % trade.envoys.length;
      envoyId = trade.envoys[idxChoice];
      unlockPerson(state, envoyId);
    }
    if (session.partnerId === "ming") {
      state.statsLog.mingMissions += 1;
      const archivePool = ["wang_mao", "cheng_fu", "alanbao", "yozan", "hibi", "kuhachi", "jin", "jurei", "dan", "masha", "seishi"];
      unlockPerson(state, archivePool[(state.statsLog.mingMissions - 1) % archivePool.length]);
    }
    if (session.partnerId === "siam") state.statsLog.siamMissions += 1;

    fac.pendingTrades.push({
      partnerId: session.partnerId, name: trade.name, officerId: session.officerId, riskPct: voyage.riskPct, rewardGold, rewardFood, rewardPrestige: Math.max(0, rewardPrestige), grantsGift, envoyId
    });
    consumeAction(state, session.officerId);

    const gLabel = session.grade === "great" ? "🌟 商談大成功！" : session.grade === "success" ? "◎ 商談成立！" : "💨 商談難航…";
    session.resultMessage = `${gLabel} 「${trade.name}」翌期返礼見込：${rewardGold ? `資金+${rewardGold} ` : ""}${rewardFood ? `兵糧+${rewardFood} ` : ""}${rewardPrestige > 0 ? `威信+${rewardPrestige}` : ""}${specialNote}`;
    setSpeech(state, off.id, off.name, off.title, session.grade === "fail" ? "くっ…相場を読み違えたか。それでも船は那覇津へ戻る！" : `「${trade.name}」の商談が実を結んだぞ！翌期の帰港が楽しみだ！`);
    addNews(state, session.resultMessage);

    // 1418年以降の懐機加入＆1425年以降の冊封イベント（シナリオ1専用）
    if (state.mode === "historical" && session.partnerId === "ming" && cal.year >= 1418 && !state.flags.kaikiJoined && state.officers.kaiki) {
      state.flags.kaikiJoined = true;
      state.officers.kaiki.active = true;
      state.officers.kaiki.placeId = "shuri";
      unlockPerson(state, "kaiki");
      addTimeline(state, "長史・懐機が加入", "対明進貢をきっかけに懐機が中山に加わる。");
      state.pendingEvents.push({
        id: "kaiki_arrives", portraitId: "kaiki", sceneImg: "naha_trade",
        title: "政務と交易の要 — 懐機（かいき）加入！", badge: "県年表・同時代記録",
        body: "懐機「長史・懐機と申します。明や暹羅との大交易、そして首里の政務、私にお任せください。」\n\n名宰相・懐機（政治94・外交96）が加入しました！",
        note: "1418年の入貢に長史として登場し、1427年石碑や1428年以降の文書で王相として確認できます。",
        choices: [{ id: "ok", label: "心強い！首里と交易を任せよう" }]
      });
    }
    if (state.mode === "historical" && session.partnerId === "ming" && cal.year >= 1425 && state.flags.hashiKing && !state.flags.investitureDone) {
      state.flags.investitureDone = true;
      state.flags.siamBoosted = true;
      fac.prestige = clamp(fac.prestige + 15, 0, 100);
      fac.gold += 200;
      unlockPerson(state, "chai");
      unlockPerson(state, "funa");
      addTimeline(state, "明の冊封使・柴山が来琉", "尚巴志が明から正式に中山王に冊封される。");
      state.pendingEvents.push({
        id: "investiture_trade", portraitId: "hashi", sceneImg: "naha_trade",
        title: "冊封使・柴山（さいざん）来琉 — 尚巴志、中山王に冊封！", badge: "同時代記録（歴代宝案）",
        body: "明の冊封使・柴山が到着し、尚巴志は正式に中山王に冊封されました！（威信+15・資金+200・暹羅交易+40）",
        note: "『歴代宝案』1-01-05（1425年2月発給）と1-16-01（同年6月27日到着）に基づきます。",
        choices: [{ id: "ok", label: "大交易の時代を切り拓く！" }]
      });
    }

    checkWorldHeritageUnlocks(state, rawData);
    return session;
  }

  function previewSchemeRate(state, targetPlaceId, officerId, useGift = false) {
    const pf = getPlayerFactionId(state);
    const off = state.officers[officerId];
    const fac = state.factions[pf];
    const pl = state.places[targetPlaceId];
    if (!off || !pl || pl.owner === pf) return 0;
    const oracleBonus = (state.oracle.schemeBonus || 0) + (state.flags?.bookBoost ? 20 : 0);
    if (state.mode === "historical" && targetPlaceId === "nakijin" && getPlaceOfficers(state, "nakijin").some((o) => o.id === "honbu")) {
      let rate = 38 + (off.stats.strategy - 52) + (fac.prestige - 50) * 0.3 + oracleBonus;
      if (state.aji.haneji?.alliedWithChuzan && !state.aji.haneji.conquered) rate += 15;
      if (off.id === "hashi") rate += 10;
      if (off.id === "ogiyaka") rate += 15;
      return Math.round(clamp(rate, 25, 92));
    }
    if (state.mode === "historical" && targetPlaceId === "shimajiri") {
      const enemyPres = state.factions[pl.owner]?.prestige || 70;
      let rate = 34 + (off.stats.strategy - 80) + (fac.prestige - enemyPres) * 0.5 + oracleBonus;
      if (useGift && fac.hasGift) rate += 25;
      if (off.id === "hashi") rate += 10;
      if (off.id === "ogiyaka") rate += 15;
      return Math.round(clamp(rate, 18, 86));
    }
    const enemyOff = getPlaceOfficers(state, targetPlaceId)[0];
    const enemyStrat = enemyOff?.stats?.strategy || 62;
    const isHardBoss = pl.owner === "satsuma" || pl.owner === "akahachi";
    let rate = (isHardBoss ? 30 : 44) + (off.stats.strategy - enemyStrat) * 0.8 + (fac.prestige - 55) * 0.25 + oracleBonus;
    if (useGift && fac.hasGift) rate += 22;
    if (off.id === "ogiyaka" || off.id === "saion" || off.id === "jana_rizan") rate += 12;
    return Math.round(clamp(rate, 22, 90));
  }

  function cmdScheme(state, rawData, targetPlaceId, officerId, useGift = false, rng = Math.random) {
    const pf = getPlayerFactionId(state);
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions[pf];
    const pl = state.places[targetPlaceId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0 || !off || off.acted || !off.active) return { ok: false, error: "調略を実行できません。" };
    if (fac.gold < cmd.schemeGold) return { ok: false, error: "資金が足りません。" };
    if (!pl || pl.owner === pf) return { ok: false, error: "すでに自領です。" };
    if (state.mode === "historical" && !["nakijin", "shimajiri", "miyako", "yaeyama"].includes(targetPlaceId)) {
      return { ok: false, error: "対象外です。" };
    }

    fac.gold -= cmd.schemeGold;
    const consumeGift = useGift && fac.hasGift;
    const rate = previewSchemeRate(state, targetPlaceId, officerId, consumeGift);
    if (consumeGift) fac.hasGift = false;
    state.oracle.schemeBonus = 0;
    if (state.flags?.bookBoost) state.flags.bookBoost = false;

    const success = rng() * 100 < rate;
    consumeAction(state, officerId);

    if (success) {
      state.statsLog.schemesSucceeded += 1;
      pl.schemeTurns = cmd.schemeDuration;
      const isHonbu = state.mode === "historical" && targetPlaceId === "nakijin" && getPlaceOfficers(state, "nakijin").some((o) => o.id === "honbu");
      pl.schemeType = isHonbu ? "honbu_inside" : (state.mode === "historical" && targetPlaceId === "shimajiri" ? "sannan_unrest" : "generic_unrest");
      const label = isHonbu
        ? "本部平原との内応密約に成功！"
        : pl.owner === "satsuma"
        ? "薩摩軍の兵站を撹乱！敵陣を動揺させた！"
        : `${pl.name}の城内を懐柔・動揺させた！（合戦＆勧降談判が大幅有利！）`;
      setSpeech(state, off.id, off.name, off.title, `策が成ったぞ！${label}`);
      addNews(state, `🔥 調略成功：${label}`);
      return { ok: true, success: true, message: `調略成功！${label}` };
    } else {
      setSpeech(state, off.id, off.name, off.title, "くっ…敵の警戒が厳しく、間者が戻されたか。");
      const msg = `${off.name}の調略は失敗（成功率${rate}%）。`;
      addNews(state, msg);
      return { ok: true, success: false, message: msg };
    }
  }

  // ==================== 🤖 お任せプレイ（全モード対応・確実統一AI） ====================
  function runPlayerAutoStep(state, rawData, rng = Math.random) {
    const pf = getPlayerFactionId(state);
    const homeId = state.playerHomePlaceId || "shuri";
    if (state.ending) {
      return { done: true, stepType: "ending", summary: "終幕に到達しました", focusPlaceId: homeId, effects: [] };
    }
    const ch = state.factions[pf];
    const isGrand = state.mode === "grand";

    // 0.2 未装備の名宝があれば主力武将へ自動装備
    const ti = getTacticsItems();
    if (ti && typeof ti.ensureInventory === "function") {
      const inv = ti.ensureInventory(state);
      const myOffs = getFactionOfficers(state, pf, false)
        .sort((a, b) => (b.stats.leadership + b.stats.valor + b.stats.strategy) - (a.stats.leadership + a.stats.valor + a.stats.strategy));
      for (const itemId of inv.owned) {
        if (!ti.getItemOwner(state, itemId)) {
          const targetOff = myOffs.find((o) => ti.getOfficerItems(state, o.id).length < 2);
          if (targetOff) ti.equipItem(state, targetOff.id, itemId);
        }
      }
    }

    // 0.3 防衛戦キューがあれば自動で迎撃
    if (state.pendingDefenseBattles && state.pendingDefenseBattles.length > 0) {
      const inv = state.pendingDefenseBattles.shift();
      const defSess = createDefenseBattleSession(state, rawData, inv, rng);
      if (defSess.ok) {
        while (!defSess.finished) {
          const pick = !defSess.trumpUsed && defSess.round === 1 ? "trump" : "defend";
          playBattleRound(defSess, pick, rng);
        }
        finalizeBattleSession(state, rawData, defSess, rng);
        return {
          done: !!state.ending,
          stepType: "attack",
          summary: `🛡️ ${defSess.targetName}防衛戦 → ${defSess.playerVictory ? "撃退成功！" : "陥落…"}`,
          focusPlaceId: inv.toId,
          effects: [{ type: "attack", fromId: inv.fromId, toId: inv.toId, label: defSess.playerVictory ? "🛡️ 防衛成功！" : "🔥 陥落…" }]
        };
      }
    }

    // 0.4 捕虜の処遇があれば暫定エンディングより先に1名ずつ自動処理
    if (state.pendingCaptures && state.pendingCaptures.length > 0) {
      const cap = state.pendingCaptures[0];
      const o = state.officers[cap.officerId];
      let r = cap.recruitTried
        ? { ok: true, outcome: "recruit_failed" }
        : resolveCaptureDecision(state, rawData, cap.officerId, "recruit", rng);
      if (r.ok && (r.outcome === "recruit_failed" || r.outcome === "refused")) {
        const nextAct = cap.officerId === "oyake_akahachi" ? "execute" : "release";
        r = resolveCaptureDecision(state, rawData, cap.officerId, nextAct, rng);
      }
      return {
        done: false,
        stepType: "capture",
        summary: r.message || `⛓️ ${o?.name || "捕虜"}の処遇を決定`,
        focusPlaceId: cap.targetPlaceId || homeId,
        effects: [{ type: r.outcome === "recruited" ? "diplomacy" : "attack", fromId: cap.targetPlaceId || homeId, toId: cap.targetPlaceId || homeId, label: r.outcome === "recruited" ? `🤝 ${o?.name}登用！` : r.outcome === "executed" ? `⚔️ ${o?.name}処断` : `🕊️ ${o?.name}解放` }]
      };
    }

    // 0.45 戦後処理（捕虜など）完了後、暫定エンディング保留中なら演出へ
    if (state.flags?.provisionalEndingPending && !state.flags?.provisionalEndingShown) {
      return {
        done: false,
        stepType: "boss_event",
        pauseForEvent: true,
        summary: isGrand ? "🎉 全25城統一！暫定エンディングへ！" : "🎉 沖縄本島統一！暫定エンディングへ！",
        focusPlaceId: homeId,
        effects: [{ type: "oracle", fromId: homeId, toId: homeId, label: "🎉 統一達成！" }]
      };
    }

    // 0.5 保留イベント処理（ラスボス襲来イベントだけは必ず一時停止して見せる！）
    if (state.pendingEvents.length > 0) {
      const ev = state.pendingEvents[0];
      if (ev.isBossInvasion) {
        return {
          done: false,
          stepType: "boss_event",
          pauseForEvent: true,
          summary: `⚠️ ${ev.title}`,
          focusPlaceId: state.flags.satsumaInvaded ? "amami" : "yaeyama",
          effects: [{ type: "attack", fromId: homeId, toId: state.flags.satsumaInvaded ? "nakijin" : "yaeyama", label: "🔥 決戦開幕！" }]
        };
      }
      resolveEventChoice(state, ev.id, ev.choices[0].id, rawData);
      return {
        done: !!state.ending,
        stepType: "event",
        summary: `📜 イベント：${ev.title}`,
        focusPlaceId: state.selectedPlaceId || homeId,
        effects: []
      };
    }

    const isHistorical = state.mode === "historical";
    const isS2 = state.mode === "gosamaru_amawari";
    const isS3 = state.mode === "shoshin";
    const isSatsumaPhase = !!state.flags.satsumaInvaded;
    const isSakishimaPhase = isHistorical && !isSatsumaPhase && (!!state.flags.sakishimaAppeared || !!state.flags.akahachiInvaded);
    const northPhase = isHistorical && !isSakishimaPhase && state.places.nakijin?.owner !== pf;
    const turnsLeft = Math.max(0, state.maxTurns - state.turn);

    // 攻略目標リストの決定
    let candidates = [];
    if (isSatsumaPhase) {
      candidates = Object.values(state.places)
        .filter((p) => p.owner === "satsuma")
        .sort((a, b) => a.troops - b.troops)
        .map((p) => p.id);
    } else if (isS2) {
      const keySet = new Set(["shuri", "nakagusuku", "katsuren"]);
      candidates = Object.values(state.places)
        .filter((p) => p.owner !== pf && getAttackSources(state, rawData, p.id, pf).length > 0)
        .sort((a, b) => {
          const pa = a.troops * (1 + a.defense / 125) * (keySet.has(a.id) ? 0.58 : 1.0);
          const pb = b.troops * (1 + b.defense / 125) * (keySet.has(b.id) ? 0.58 : 1.0);
          return pa - pb;
        })
        .map((p) => p.id);
    } else if (isS3) {
      const order = ["kume", "amami", "miyako", "yaeyama"];
      candidates = order
        .filter((id) => state.places[id] && state.places[id].owner !== pf && !(id === "miyako" && state.turn < 6))
        .filter((id) => getAttackSources(state, rawData, id, pf).length > 0);
      if (candidates.length === 0) {
        candidates = Object.values(state.places)
          .filter((p) => p.owner !== pf && getAttackSources(state, rawData, p.id, pf).length > 0)
          .sort((a, b) => a.troops - b.troops)
          .map((p) => p.id);
      }
    } else if (isGrand) {
      candidates = Object.values(state.places)
        .filter((p) => p.owner !== pf && getAttackSources(state, rawData, p.id, pf).length > 0)
        .sort((a, b) => (a.troops * (1 + a.defense / 125)) - (b.troops * (1 + b.defense / 125)))
        .map((p) => p.id);
    } else if (isSakishimaPhase) {
      // 先島決戦：まず那覇津を奪還（未所有時）→宮古島を落として同盟援軍を断ち→那覇＋宮古の2方向海路包囲で八重山へ！
      candidates = ["miyako", "yaeyama"].filter((id) => state.places[id] && state.places[id].owner !== pf);
      const otherThreat = Object.values(state.places)
        .filter((p) => (p.owner === "akahachi" || p.owner === "miyako" || (p.id === "naha" && p.owner !== pf)) && !candidates.includes(p.id))
        .map((p) => p.id);
      candidates = [...otherThreat, ...candidates];
    } else if (northPhase) {
      candidates = ["nakijin", "kushi", "unten"];
    } else {
      candidates = ["shimajiri", "tomigusuku", "itokazu"];
    }

    // 前線拠点（主力目標へ直接出陣できる拠点を最大3拠点まで優先集結し、多方向包囲＆防衛を両立）
    const primaryTgt = candidates[0];
    let desiredFronts = primaryTgt ? getAttackSources(state, rawData, primaryTgt, pf).slice(0, 3) : [];
    if (desiredFronts.length === 0) {
      if (isSakishimaPhase) {
        desiredFronts = ["miyako", "naha", "shimajiri"].filter((id) => state.places[id]?.owner === pf);
      } else if (northPhase) {
        desiredFronts = ["yamada", "iha", "nago", "haneji"].filter((id) => state.places[id]?.owner === pf);
      } else {
        desiredFronts = ["shimazoe", "tomigusuku", "itokazu", "shuri", "sashiki"].filter((id) => state.places[id]?.owner === pf);
      }
    }
    if (desiredFronts.length === 0) desiredFronts = [homeId];
    const primaryFront = desiredFronts[0];
    const frontSet = new Set(desiredFronts);

    // 攻撃実行ヘルパー（今すぐ勝てる戦があれば再配置より先に出陣する！）
    const tryExecuteBestAttack = (ready) => {
      const bestLead = [...ready].filter((o) => !o.movedThisTurn)
        .sort((a, b) => {
          const sa = getEffStats(state, a), sb = getEffStats(state, b);
          return (sb.leadership + sb.valor) - (sa.leadership + sa.valor);
        })[0];
      if (!bestLead) return null;
      const bestDep = getFactionOfficers(state, pf, false)
        .filter((o) => !o.movedThisTurn && o.id !== bestLead.id)
        .sort((a, b) => {
          const sa = getEffStats(state, a), sb = getEffStats(state, b);
          return (sb.leadership + sb.valor) - (sa.leadership + sa.valor);
        })[0];

      for (const tgtId of candidates) {
        const tgt = state.places[tgtId];
        if (!tgt || tgt.owner === pf || isInTruce(state, pf, tgt.owner)) continue;
        const srcs = getAttackSources(state, rawData, tgtId, pf);
        if (srcs.length === 0) continue;
        const troopsBySource = {};
        let sumT = 0;
        const used = [];
        for (const sid of srcs) {
          const p = state.places[sid];
          const avail = Math.max(0, p.troops - p.movedTroops);
          let keepHere = 50;
          if (sid === homeId && isHistorical) {
            keepHere = isSakishimaPhase ? 900 : 450;
          } else if (sid === homeId && isS2) {
            keepHere = 80;
          } else if (sid === homeId && isS3) {
            keepHere = 180;
          } else if (isSakishimaPhase && tgtId !== "yaeyama" && (sid === "naha" || sid === "miyako") && state.places.yaeyama?.owner === "akahachi") {
            // 八重山攻略前に那覇・宮古を空にして奪い合いループになるのを防止
            keepHere = p.troops > 2200 ? 1100 : 50;
          }
          const send = Math.max(0, avail - keepHere);
          if (send >= 120) {
            troopsBySource[sid] = send;
            sumT += send;
            used.push(sid);
          }
        }
        if (sumT < 300) continue;
        const ev = evaluateBattle(state, rawData, {
          attackerFaction: pf, targetPlaceId: tgtId, sourcePlaceIds: used, troops: sumT, leaderId: bestLead.id, deputyId: bestDep?.id || null, tactic: "charge"
        });
        // 残り期数や八重山・薩摩・群星大乱の堅城に応じて出陣閾値を調整し、時間切れを防止
        let reqRatio = isGrand
          ? (tgt.schemeTurns > 0 ? 0.76 : 0.83)
          : isS2
          ? (tgt.schemeTurns > 0 ? 0.70 : 0.78)
          : isS3
          ? (tgt.schemeTurns > 0 ? 0.76 : 0.84)
          : 0.96;
        if (tgtId === "yaeyama" && isHistorical) {
          reqRatio = (tgt.schemeTurns > 0 && sumT >= 2600) ? 0.60 : (sumT >= 3200 ? 0.68 : 0.88);
        } else if (tgt.owner === "satsuma") {
          reqRatio = (tgt.schemeTurns > 0 && sumT >= 2200) ? 0.78 : 0.92;
        }
        if (tgtId === "shimajiri" && isHistorical && !isSakishimaPhase && state.places.tomigusuku?.owner !== pf && state.places.itokazu?.owner !== pf) reqRatio = 1.02;
        if (!isGrand && turnsLeft <= 12) reqRatio = Math.min(reqRatio, 0.82);
        if (!isGrand && turnsLeft <= 6) reqRatio = Math.min(reqRatio, 0.70);
        if (turnsLeft <= 3) reqRatio = Math.min(reqRatio, 0.68);

        if (ch.food >= ev.foodCost && ev.ratio >= reqRatio) {
          const r = cmdAttackAuto(state, rawData, {
            attackerFaction: pf, targetPlaceId: tgtId, sourcePlaceIds: used, troopsBySource, leaderId: bestLead.id, deputyId: bestDep?.id || null
          }, rng);
          if (r.ok) {
            const shortTgt = tgt.name.replace(/グスク|（.*?）/g, "");
            return {
              done: !!state.ending,
              stepType: "attack",
              summary: `⚔️ ${bestLead.name}軍が${tgt.name}へ出陣！（兵${sumT}・戦力比${ev.ratio.toFixed(2)}）→ ${r.victory ? "激戦の末に占領！！" : "敵の堅守に撃退…"}`,
              focusPlaceId: tgtId,
              effects: [{ type: "attack", fromId: used[0], toId: tgtId, label: r.victory ? `⚔️ ${shortTgt}占領！` : "🛡️ 撃退" }]
            };
          }
        }
      }
      return null;
    };

    // 1. まず今期そのまま勝てる攻撃チャンスがあれば、再配置でmovedTroopsをロックする前に即出陣！
    if (state.actionsLeft > 0) {
      const readyNow = getFactionOfficers(state, pf, true);
      if (readyNow.length > 0) {
        const immediateAtk = tryExecuteBestAttack(readyNow);
        if (immediateAtk) return immediateAtk;
      }
    }

    // 2. ターン最初の1ステップ：後方拠点から前線（最大3拠点）へ無料再配置で兵を集結
    if (state.autoRedeployDoneTurn !== state.turn && state.actionsLeft > 0) {
      state.autoRedeployDoneTurn = state.turn;
      let totalMoved = 0;
      let firstFrom = null;
      let lastDest = primaryFront;
      const cap = isSakishimaPhase || isSatsumaPhase || isGrand ? 2800 : 2300;

      for (const pl of Object.values(state.places)) {
        if (pl.owner !== pf || frontSet.has(pl.id)) continue;
        const keep = pl.id === homeId && isHistorical
          ? (isSakishimaPhase ? 900 : 450)
          : pl.id === homeId && (isS2 || isS3)
          ? 180
          : (isHistorical && (pl.id === "shimazoe" || pl.id === "sashiki") && !isInTruce(state, pf, "sannan") && northPhase)
          ? 280
          : 60;
        const spare = pl.troops - keep;
        if (spare < 120) continue;
        const reachable = getReachableOwnedPlaces(state, rawData, pl.id, pf);
        // 兵が少ない方の前線へ優先補充し、多方向包囲を整える
        const destList = desiredFronts
          .filter((d) => reachable.includes(d) && state.places[d].troops < cap)
          .sort((a, b) => state.places[a].troops - state.places[b].troops);
        const dest = destList[0];
        if (dest) {
          const r = redeploy(state, rawData, {
            fromPlaceId: pl.id,
            toPlaceId: dest,
            troops: Math.min(spare, cap - state.places[dest].troops),
            officerIds: []
          });
          if (r.ok && r.moveAmt > 0) {
            totalMoved += r.moveAmt;
            if (!firstFrom) firstFrom = pl.id;
            lastDest = dest;
          }
        }
      }
      if (totalMoved > 0 && firstFrom) {
        return {
          done: false,
          stepType: "redeploy",
          summary: `🚩 兵力集結：${state.places[lastDest].name}方面へ合計 +${totalMoved}兵 を移動（行動消費なし）`,
          focusPlaceId: lastDest,
          effects: [{ type: "move", fromId: firstFrom, toId: lastDest, label: `🚩 兵集結 +${totalMoved}` }]
        };
      }
    }

    // 3. 行動が残っていれば、最善の1行動を実行！
    if (state.actionsLeft > 0) {
      const ready = getFactionOfficers(state, pf, true);
      if (ready.length > 0) {
        const bestDip = [...ready].sort((a, b) => getEffStats(state, b).diplomacy - getEffStats(state, a).diplomacy)[0];
        const bestStrat = [...ready].sort((a, b) => getEffStats(state, b).strategy - getEffStats(state, a).strategy)[0];
        const bestLead = [...ready].filter((o) => !o.movedThisTurn)
          .sort((a, b) => (getEffStats(state, b).leadership + getEffStats(state, b).valor) - (getEffStats(state, a).leadership + getEffStats(state, a).valor))[0];
        const bestGov = [...ready].sort((a, b) => getEffStats(state, b).governance - getEffStats(state, a).governance)[0];

        // 優先1（通常/群雄・北山戦）：まず名護按司と協力締結（2回で友好80＝通行許可＋勝利条件達成！）
        if (northPhase) {
          const nagoAji = state.aji.nago;
          const hanejiAji = state.aji.haneji;
          const targetAji = (nagoAji && !nagoAji.conquered && !nagoAji.alliedWithChuzan)
            ? nagoAji
            : (state.turn <= 7 && hanejiAji && !hanejiAji.conquered && !hanejiAji.alliedWithChuzan ? hanejiAji : null);
          if (targetAji && ch.gold >= 60) {
            const r = cmdNegotiateAji(state, rawData, targetAji.id, bestDip.id, true);
            if (r.ok) {
              return {
                done: false, stepType: "action", summary: `🤝 ${r.message}`, focusPlaceId: targetAji.placeId,
                effects: [{ type: "diplomacy", fromId: homeId, toId: targetAji.placeId, label: `🤝 友好 +${r.gain}` }]
              };
            }
          }
        }

        // 優先2（通常/群雄・北山戦）：南山と未停戦なら序盤に1回停戦して北に集中
        if (northPhase && state.factions.sannan?.alive && !isInTruce(state, pf, "sannan") && ch.gold >= 80 && state.turn <= 8) {
          const r = cmdTruce(state, rawData, "sannan", bestDip.id, rng);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `🕊️ ${r.message}`, focusPlaceId: "shimajiri",
              effects: [{ type: "diplomacy", fromId: homeId, toId: "shimajiri", label: r.success ? "🕊️ 南山停戦！" : "🕊️ 停戦不調" }]
            };
          }
        }

        // 優先3：調略（今すぐ攻められる兵力が前線に揃っているときだけ、主力目標1城に仕掛ける！兵不足時の調略連打を防止）
        const frontTroopsTotal = desiredFronts.reduce((sum, id) => sum + (state.places[id]?.troops || 0), 0);
        const schemeTargets = isSakishimaPhase || isSatsumaPhase || isGrand || isS2 || isS3
          ? candidates.slice(0, 1)
          : northPhase
          ? ((state.aji.nago?.alliedWithChuzan || state.aji.haneji?.alliedWithChuzan) && getPlaceOfficers(state, "nakijin").some((o) => o.id === "honbu") ? ["nakijin"] : [])
          : ["shimajiri"];
        for (const stId of schemeTargets) {
          if (state.autoSchemeDoneTurn === state.turn) break;
          const stPl = state.places[stId];
          const minTroopsForScheme = stId === "yaeyama" && isHistorical ? 2400 : stPl?.owner === "satsuma" ? 2000 : isGrand ? 900 : 1000;
          if (stPl && stPl.owner !== pf && stPl.schemeTurns === 0 && ch.gold >= 120 && frontTroopsTotal >= minTroopsForScheme) {
            const minRate = (stId === "yaeyama" || stPl.owner === "satsuma") ? 30 : 48;
            const rate = previewSchemeRate(state, stId, bestStrat.id, ch.hasGift);
            if (rate >= minRate) {
              state.autoSchemeDoneTurn = state.turn;
              const r = cmdScheme(state, rawData, stId, bestStrat.id, ch.hasGift, rng);
              if (r.ok) {
                return {
                  done: false, stepType: "action", summary: `🔥 ${r.message}`, focusPlaceId: stId,
                  effects: [{ type: "scheme", fromId: homeId, toId: stId, label: r.success ? "🔥 調略成功！" : "💨 調略失敗" }]
                };
              }
            }
          }
        }

        // 優先4：資金または兵糧が不足時のみ対外交易（無駄打ち防止！）
        const hasTradePort = !isHistorical
          ? Object.values(state.places).some((p) => p.owner === pf && p.isTradePort)
          : state.places.naha?.owner === pf;
        const needKaiki = isHistorical && !state.flags.kaikiJoined && turnToCalendar(state.turn, state).year >= 1418;
        if (hasTradePort && ch.tradeCooldowns.ming === 0 && ch.gold >= 80 && (ch.gold < 460 || needKaiki)) {
          const r = cmdForeignTrade(state, rawData, "ming", bestDip.id);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `⛵ ${r.message}`, focusPlaceId: "naha",
              effects: [{ type: "trade", fromId: "naha", toId: "naha", label: "⛵ 明へ進貢！" }]
            };
          }
        }
        if (hasTradePort && ch.food < 750 && ch.tradeCooldowns.muromachi === 0 && ch.gold >= 50) {
          const r = cmdForeignTrade(state, rawData, "muromachi", bestDip.id);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `⛵ ${r.message}`, focusPlaceId: "naha",
              effects: [{ type: "trade", fromId: "naha", toId: "naha", label: "⛵ 室町へ書状(兵糧)" }]
            };
          }
        }

        // 優先5：前線拠点で徴兵して決戦兵力を揃える（出陣用兵糧280は残す）
        const recCap = isSakishimaPhase || isSatsumaPhase || isGrand ? 2800 : 2300;
        const recList = [...desiredFronts, homeId]
          .filter((id, idx, arr) => arr.indexOf(id) === idx && state.places[id]?.owner === pf && state.places[id].troops < recCap)
          .sort((a, b) => state.places[a].troops - state.places[b].troops);
        const recPlace = recList[0];
        if (recPlace && ch.gold >= 80 && ch.food >= 280) {
          const r = cmdRecruit(state, rawData, recPlace, bestLead ? bestLead.id : ready[0].id);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `⚔️ ${r.message}`, focusPlaceId: recPlace,
              effects: [{ type: "recruit", fromId: recPlace, toId: recPlace, label: `⚔️ 兵 +${r.gain}` }]
            };
          }
        }

        // 優先6：未安定拠点の安定化、または開発（兵糧・資金収入増）
        const unstable = Object.values(state.places).find((p) => p.owner === pf && p.unstableTurns > 0);
        if (unstable && ch.gold >= 60) {
          const r = cmdFortify(state, rawData, unstable.id, bestGov.id);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `🏰 ${r.message}`, focusPlaceId: unstable.id,
              effects: [{ type: "fortify", fromId: unstable.id, toId: unstable.id, label: `🏰 城防 +${r.gain}` }]
            };
          }
        }
        if (ch.gold >= 50) {
          const devPlace = Object.values(state.places)
            .filter((p) => p.owner === pf && p.development < 95)
            .sort((a, b) => b.foodMult - a.foodMult || a.development - b.development)[0];
          if (devPlace) {
            const r = cmdDevelop(state, rawData, devPlace.id, bestGov.id);
            if (r.ok) {
              return {
                done: false, stepType: "action", summary: `🌾 ${r.message}`, focusPlaceId: devPlace.id,
                effects: [{ type: "develop", fromId: devPlace.id, toId: devPlace.id, label: `🌾 発展 +${r.gain}` }]
              };
            }
          }
        }
      }
      state.actionsLeft = 0;
    }

    // 4. ターン終了（敵AI＆翌期へ）
    const prevTurn = state.turn;
    endTurn(state, rawData, rng);
    const aiHighlight = state.lastAiActions.length > 0 ? state.lastAiActions[0] : `${turnToCalendar(state.turn, state).label} 開始（収入獲得）`;
    return {
      done: !!state.ending,
      doneTurn: true,
      stepType: "end_turn",
      summary: `🕒 第${prevTurn}期終了 ／ ${aiHighlight}`,
      focusPlaceId: state.lastAiEffects?.[0]?.toId || (isSakishimaPhase ? "yaeyama" : homeId),
      effects: state.lastAiEffects || []
    };
  }

  // 1期まるごと自動進行（お任せ1期・テストベンチマーク用）
  function runPlayerAutoTurn(state, rawData, rng = Math.random) {
    if (state.ending) return { logs: [], effects: [] };
    const logs = [];
    const effects = [];
    let guard = 0;
    while (!state.ending && guard < 12) {
      guard++;
      const step = runPlayerAutoStep(state, rawData, rng);
      if (step.summary) logs.push(step.summary);
      if (step.effects && step.effects.length > 0) effects.push(...step.effects);
      if (step.pauseForEvent) {
        if (state.flags?.provisionalEndingPending && !state.flags?.provisionalEndingShown) {
          if (state.mode === "grand") triggerSatsumaInvasion(state, rawData);
          else triggerSakishimaUprising(state, rawData);
        }
        while (state.pendingEvents.length > 0) {
          const ev = state.pendingEvents[0];
          resolveEventChoice(state, ev.id, ev.choices[0].id);
        }
      }
      if (step.doneTurn || step.done) break;
    }
    return { logs, effects };
  }

  // ==================== AI 思考ルーチン＆防衛戦キュー＆ターン終了 ====================
  function createDefenseBattleSession(state, rawData, invasion, rng = Math.random) {
    const pf = getPlayerFactionId(state);
    if (!invasion) return { ok: false, error: "侵攻データがありません。" };
    const src = state.places[invasion.fromId];
    const tgt = state.places[invasion.toId];
    if (!src || !tgt || src.owner !== invasion.attackerFaction || tgt.owner !== pf) {
      return { ok: false, error: "戦況が変化したため侵攻は中止されました。" };
    }
    const maxSend = Math.max(0, src.troops - 120);
    const sendAmt = Math.min(invasion.troops, maxSend);
    if (sendAmt < 50) return { ok: false, error: "敵軍の兵力が不足し侵攻は中止されました。" };

    return createBattleSession(state, rawData, {
      attackerFaction: invasion.attackerFaction,
      targetPlaceId: invasion.toId,
      sourcePlaceIds: [invasion.fromId],
      troopsBySource: { [invasion.fromId]: sendAmt },
      leaderId: invasion.leaderId || null,
      deputyId: invasion.deputyId || null,
      isPlayerDefense: true
    }, rng);
  }

  function runAiTurn(state, rawData, rng = Math.random, options = {}) {
    const pf = getPlayerFactionId(state);
    const interactiveDefense = !!options.interactiveDefense;
    state.lastAiActions = [];
    state.lastAiEffects = [];
    if (!state.pendingDefenseBattles) state.pendingDefenseBattles = [];
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const idx = buildIndexes(rawData, state.mode);

    // シナリオ2：護佐丸・阿麻和利の乱（中南部三つ巴AI）
    if (state.mode === "gosamaru_amawari") {
      for (const f of Object.values(state.factions)) {
        if (!f.alive || f.id === pf) continue;
        const owned = Object.values(state.places).filter((p) => p.owner === f.id);
        if (owned.length === 0) { f.alive = false; continue; }
        let acted = false;
        if (state.turn >= 3 && f.food >= 320) {
          for (const src of owned) {
            if (src.troops < 680) continue;
            const nbs = (idx.adj[src.id] || []).filter((id) => state.places[id] && state.places[id].owner !== f.id && !isInTruce(state, f.id, state.places[id].owner));
            const weak = nbs.map((id) => state.places[id]).sort((a, b) => a.troops - b.troops)[0];
            if (weak && src.troops - 260 >= weak.troops + 140) {
              const sendAmt = src.troops - 260;
              const leaderId = getPlaceOfficers(state, src.id)[0]?.id || getFactionOfficers(state, f.id, false)[0]?.id || null;
              if (weak.owner === pf && interactiveDefense && !state.pendingDefenseBattles.some((b) => b.toId === weak.id)) {
                state.pendingDefenseBattles.push({ id: `def_${state.turn}_${f.id}_${src.id}_${weak.id}`, attackerFaction: f.id, fromId: src.id, toId: weak.id, troops: sendAmt, leaderId, deputyId: null });
                state.lastAiActions.push(`⚔️ 警報！${f.shortName}が${src.name}から${weak.name}へ侵攻！（防衛戦へ！）`);
                state.lastAiEffects.push({ type: "attack", fromId: src.id, toId: weak.id, label: `⚔️ ${f.shortName}侵攻！` });
                acted = true;
                break;
              }
              const r = cmdAttackAuto(state, rawData, { attackerFaction: f.id, targetPlaceId: weak.id, sourcePlaceIds: [src.id], troopsBySource: { [src.id]: sendAmt }, leaderId, deputyId: null }, rng);
              if (r.ok) {
                state.lastAiActions.push(`⚔️ ${f.shortName}：${src.name}から${weak.name}へ出陣！（${r.victory ? "占領！" : "撃退"}）`);
                state.lastAiEffects.push({ type: "attack", fromId: src.id, toId: weak.id, label: r.victory ? "⚔️ 占領！" : "🛡️ 撃退" });
                acted = true;
                break;
              }
            }
          }
        }
        if (!acted) {
          const base = owned.sort((a, b) => a.troops - b.troops)[0];
          if (base && base.troops < 1050 && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; base.troops = Math.min(cmd.maxTroopsPerPlace, base.troops + 150);
            state.lastAiActions.push(`${f.shortName}：${base.name}で徴兵（+150）`);
          } else if (base && base.defense < 84 && f.gold >= 60) {
            f.gold -= 60; base.defense = Math.min(95, base.defense + 4);
          }
        }
      }
      for (const line of state.lastAiActions) addNews(state, line);
      return;
    }

    // シナリオ3：尚真王の時代（離島勢力AI）
    if (state.mode === "shoshin") {
      for (const f of Object.values(state.factions)) {
        if (!f.alive || f.id === pf) continue;
        const owned = Object.values(state.places).filter((p) => p.owner === f.id);
        if (owned.length === 0) { f.alive = false; continue; }
        const base = owned[0];
        const capTroops = f.id === "yaeyama_rebel" ? 1650 : 1080;
        if (base.troops < capTroops && f.gold >= 80 && f.food >= 40 && rng() < 0.65) {
          f.gold -= 80; f.food -= 40; base.troops = Math.min(capTroops, base.troops + 120);
        } else if (base.defense < 84 && f.gold >= 60 && rng() < 0.45) {
          f.gold -= 60; base.defense = Math.min(92, base.defense + 3);
        }
      }
      for (const line of state.lastAiActions) addNews(state, line);
      return;
    }

    // 🔫 薩摩島津軍AI（第3シナリオ最終決戦：北から首里へ猛攻！）
    if (state.factions.satsuma?.alive) {
      const f = state.factions.satsuma;
      const owned = Object.values(state.places).filter((p) => p.owner === "satsuma");
      if (owned.length === 0) {
        f.alive = false;
      } else if (state.turn > (state.flags.satsumaGraceTurn || 0)) {
        for (let act = 0; act < 2; act++) {
          if (state.ending) break;
          let attacked = false;
          const prioOrder = ["shuri", "naha", "nago", "haneji", "urasoe", "nakagusuku", "yamada"];
          for (const src of owned) {
            if (src.troops < 1100 || f.food < 400) continue;
            const nbs = (idx.adj[src.id] || [])
              .filter((id) => state.places[id] && state.places[id].owner === pf)
              .sort((a, b) => (prioOrder.indexOf(a) === -1 ? 99 : prioOrder.indexOf(a)) - (prioOrder.indexOf(b) === -1 ? 99 : prioOrder.indexOf(b)));
            for (const tgtId of nbs) {
              const tgt = state.places[tgtId];
              const sendAmt = src.troops - 420;
              if (sendAmt >= tgt.troops + 120) {
                const leaderId = getPlaceOfficers(state, src.id)[0]?.id || "kabayama";
                if (interactiveDefense && !state.pendingDefenseBattles.some((b) => b.toId === tgtId)) {
                  state.pendingDefenseBattles.push({ id: `def_${state.turn}_satsuma_${src.id}_${tgtId}`, attackerFaction: "satsuma", fromId: src.id, toId: tgtId, troops: sendAmt, leaderId, deputyId: null });
                  state.lastAiActions.push(`🔫 緊急警報！薩摩島津軍が${src.name}から${tgt.name}へ侵攻！（防衛戦へ！）`);
                  state.lastAiEffects.push({ type: "attack", fromId: src.id, toId: tgtId, label: "🔫 薩摩侵攻！" });
                  attacked = true;
                  break;
                }
                const r = cmdAttackAuto(state, rawData, { attackerFaction: "satsuma", targetPlaceId: tgtId, sourcePlaceIds: [src.id], troopsBySource: { [src.id]: sendAmt }, leaderId, deputyId: null }, rng);
                if (r.ok) {
                  state.lastAiActions.push(`🔫 薩摩島津軍：${src.name}から${tgt.name}へ進攻！（${r.victory ? "陥落！！" : "撃退！"}）`);
                  state.lastAiEffects.push({ type: "attack", fromId: src.id, toId: tgtId, label: r.victory ? "🔫 陥落！" : "🛡️ 撃退！" });
                  attacked = true;
                  break;
                }
              }
            }
            if (attacked) break;
          }
          if (attacked) continue;
          const base = owned.sort((a, b) => a.troops - b.troops)[0];
          if (base && base.troops < 2600 && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; base.troops = Math.min(2800, base.troops + 300);
            state.lastAiActions.push(`🔫 薩摩島津軍：${base.name}へ本土より増援（+300）`);
          }
        }
      } else {
        state.lastAiActions.push("🔫 薩摩島津軍：奄美・運天・今帰仁に橋頭堡を築き、次期より南下開始！");
      }
    }

    // 第3シナリオ『琉球群星大乱』：各城主AI（穏やかに軍備・内政・隣接進出）
    if (state.mode === "grand") {
      for (const f of Object.values(state.factions)) {
        if (!f.alive || f.id === pf || f.id === "satsuma") continue;
        const owned = Object.values(state.places).filter((p) => p.owner === f.id);
        if (owned.length === 0) { f.alive = false; continue; }
        const base = owned[0];
        if (base.troops < 1100 && f.gold >= 80 && f.food >= 40 && rng() < 0.65) {
          f.gold -= 80; f.food -= 40; base.troops = Math.min(cmd.maxTroopsPerPlace, base.troops + 150);
        } else if (base.defense < 82 && f.gold >= 60 && rng() < 0.5) {
          f.gold -= 60; base.defense = Math.min(95, base.defense + 4);
        } else if (base.development < 80 && f.gold >= 50) {
          f.gold -= 50; base.development = Math.min(100, base.development + 6);
        }
      }
      for (const line of state.lastAiActions) addNews(state, line);
      return;
    }

    // 🔥 宮古・八重山同盟軍AI（仲宗根軍とオヤケアカハチ軍は固い同盟を結び、互いに攻撃しない）
    if (state.factions.akahachi?.alive) {
      const f = state.factions.akahachi;
      const owned = Object.values(state.places).filter((p) => p.owner === "akahachi");
      if (owned.length === 0) {
        f.alive = false;
      } else if (state.turn > (state.flags.akahachiGraceTurn || 0)) {
        for (let act = 0; act < 2; act++) {
          if (state.ending) break;
          let attacked = false;
          const prioOrder = ["naha", "shimajiri", "shuri", "tomigusuku", "sashiki"];
          for (const src of owned) {
            if (src.troops < 1200 || f.food < 420) continue;
            const nbs = (idx.adj[src.id] || [])
              .filter((id) => state.places[id] && state.places[id].owner === "chuzan")
              .sort((a, b) => (prioOrder.indexOf(a) === -1 ? 99 : prioOrder.indexOf(a)) - (prioOrder.indexOf(b) === -1 ? 99 : prioOrder.indexOf(b)));
            for (const tgtId of nbs) {
              const tgt = state.places[tgtId];
              const sendAmt = Math.min(1300, src.troops - 1600);
              if (sendAmt >= Math.max(550, tgt.troops + 160)) {
                const leaderId = getPlaceOfficers(state, src.id).some((o) => o.id === "oyake_akahachi") ? "oyake_akahachi" : null;
                if (interactiveDefense && !state.pendingDefenseBattles.some((b) => b.toId === tgtId)) {
                  state.pendingDefenseBattles.push({ id: `def_${state.turn}_akahachi_${src.id}_${tgtId}`, attackerFaction: "akahachi", fromId: src.id, toId: tgtId, troops: sendAmt, leaderId, deputyId: null });
                  state.lastAiActions.push(`🔥 警報！八重山・オヤケアカハチ軍が${src.name}から${tgt.name}へ渡海進軍！（防衛戦へ！）`);
                  state.lastAiEffects.push({ type: "attack", fromId: src.id, toId: tgtId, label: "🔥 渡海進軍！" });
                  attacked = true;
                  break;
                }
                const r = cmdAttackAuto(state, rawData, { attackerFaction: "akahachi", targetPlaceId: tgtId, sourcePlaceIds: [src.id], troopsBySource: { [src.id]: sendAmt }, leaderId, deputyId: null }, rng);
                if (r.ok) {
                  state.lastAiActions.push(`🔥 八重山・オヤケアカハチ軍：${src.name}から${tgt.name}へ渡海攻撃！（${r.victory ? "制圧！" : "撃退！"}）`);
                  state.lastAiEffects.push({ type: "attack", fromId: src.id, toId: tgtId, label: r.victory ? "🔥 制圧！" : "🛡️ 撃退！" });
                  if (r.victory) {
                    setSpeech(state, "oyake_akahachi", "オヤケアカハチ", "八重山解放の英傑", `人頭税の苦しみを首里へ知らしめるため、${tgt.name}を押さえた！八重山の民の誇りは屈せぬ！`);
                  }
                  attacked = true;
                  break;
                }
              }
            }
            if (attacked) break;
          }
          if (attacked) continue;
          const yae = state.places.yaeyama;
          if (yae && yae.owner === "akahachi" && yae.troops < 3400 && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; yae.troops = Math.min(3400, yae.troops + 260);
            state.lastAiActions.push("🔥 八重山・オヤケアカハチ軍：島々の義勇兵が八重山へ集結（+260）");
          }
        }
      } else {
        state.lastAiActions.push("🔥 八重山・オヤケアカハチ軍と宮古・仲宗根軍が先島同盟を結び、決起態勢を固めた！");
      }
    }

    if (state.factions.miyako?.alive) {
      const f = state.factions.miyako;
      const miy = state.places.miyako;
      if (!miy || miy.owner !== "miyako") {
        f.alive = false;
      } else if (miy.troops < 1750 && f.gold >= 80 && f.food >= 40) {
        f.gold -= 80; f.food -= 40; miy.troops = Math.min(1800, miy.troops + 180);
        state.lastAiActions.push("⚓ 宮古・仲宗根軍：漲水グスクの海防を増強（+180・八重山と同盟連携）");
      }
    }

    if (state.factions.sanhoku?.alive) {
      const f = state.factions.sanhoku;
      const nk = state.places.nakijin, ku = state.places.kushi, un = state.places.unten;
      const acts = state.turn >= 10 || nk.owner !== "sanhoku" ? 2 : 1;
      for (let i = 0; i < acts; i++) {
        if (nk.owner === "sanhoku" && nk.troops < 1300 && f.gold >= 80 && f.food >= 40) {
          f.gold -= 80; f.food -= 40; nk.troops = Math.min(cmd.maxTroopsPerPlace, nk.troops + 260);
          state.lastAiActions.push("北山：攀安知が今帰仁で兵を増強（+260）");
          unlockPerson(state, ["ato", "akaka", "zenka", "kakui"][state.turn % 4]);
        } else {
          const targetAji = Object.values(state.aji).find((a) => a.isNorthern && !a.conquered && !a.alliedWithChuzan && a.friendship.chuzan >= 55 && a.friendship.chuzan < 80);
          if (targetAji && f.gold >= 60) {
            f.gold -= 60; targetAji.friendship.chuzan = clamp(targetAji.friendship.chuzan - 8, 0, 100);
            state.lastAiActions.push(`北山：攀安知が${targetAji.name}へ引き留め工作（友好-8）`);
          } else if (ku.owner === "sanhoku" && ku.troops < 580 && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; ku.troops += 180;
            state.lastAiActions.push("北山：東岸の久志で徴兵（+180）");
          } else if (un.owner === "sanhoku" && un.troops < 580 && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; un.troops += 180;
            state.lastAiActions.push("北山：運天港の守備を増強（+180）");
          } else if (nk.owner === "sanhoku" && nk.defense < 90 && f.gold >= 60) {
            f.gold -= 60; nk.defense = Math.min(95, nk.defense + 4);
            state.lastAiActions.push("北山：今帰仁城の石垣を補強");
          }
        }
      }
    }

    if (state.factions.sannan?.alive) {
      const f = state.factions.sannan;
      const tomi = state.places.tomigusuku, ito = state.places.itokazu, shima = state.places.shimajiri;
      const acts = state.flags.nakijinConquered ? 2 : 1;
      for (let i = 0; i < acts; i++) {
        if (state.ending) break;
        if (f.tradeCooldowns.ming === 0 && f.gold >= 80 && state.turn % 2 === 1) {
          f.gold -= 80; f.tradeCooldowns.ming = 2;
          const envoyPool = ["uka", "huma", "liang", "kaneiju", "nanto", "kadan", "jitah"];
          unlockPerson(state, envoyPool[Math.floor(state.turn / 2) % envoyPool.length]);
          f.pendingTrades.push({ partnerId: "ming", name: "明へ進貢", rewardGold: 245, rewardFood: 0, rewardPrestige: 8 });
          state.lastAiActions.push("南山：他魯毎が明へ進貢船を派遣");
        } else if (!isInTruce(state, "sannan", "chuzan") && tomi.owner === "sannan" && tomi.troops >= 720 && f.food >= 320) {
          const targets = ["shimazoe", "naha", "shuri"].filter((id) => state.places[id].owner === "chuzan" && state.places[id].troops + 300 <= tomi.troops);
          if (targets.length > 0) {
            const tgt = targets[0];
            const sendAmt = tomi.troops - 200;
            const sannanLeader = getPlaceOfficers(state, "tomigusuku")[0]?.id || (state.officers.taromai?.faction === "sannan" && state.officers.taromai?.active && !state.officers.taromai?.dead ? "taromai" : null);
            if (interactiveDefense && !state.pendingDefenseBattles.some((b) => b.toId === tgt)) {
              state.pendingDefenseBattles.push({
                id: `def_${state.turn}_sannan_tomigusuku_${tgt}`,
                attackerFaction: "sannan",
                fromId: "tomigusuku",
                toId: tgt,
                troops: sendAmt,
                leaderId: sannanLeader,
                deputyId: null
              });
              state.lastAiActions.push(`⚔️ 警報！南山軍が豊見城跡から${state.places[tgt].name}へ侵攻！（防衛戦へ！）`);
              state.lastAiEffects.push({ type: "attack", fromId: "tomigusuku", toId: tgt, label: "⚔️ 敵軍侵攻！" });
              continue;
            }
            const res = cmdAttackAuto(state, rawData, { attackerFaction: "sannan", targetPlaceId: tgt, sourcePlaceIds: ["tomigusuku"], troopsBySource: { tomigusuku: sendAmt }, leaderId: sannanLeader, deputyId: null }, rng);
            if (res.ok) { state.lastAiActions.push(`南山：豊見城跡から${state.places[tgt].name}へ奇襲！（${res.victory ? "占領！" : "撃退"}）`); continue; }
          }
          if (shima.owner === "sannan" && shima.troops < 1200 && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; shima.troops += 240;
            state.lastAiActions.push("南山：島尻大里城で徴兵（+240）");
          } else if (ito.owner === "sannan" && ito.troops < 620 && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; ito.troops += 180;
            state.lastAiActions.push("南山：糸数城跡で徴兵（+180）");
          }
        } else if (shima.owner === "sannan" && shima.troops < 1250 && f.gold >= 80 && f.food >= 40) {
          f.gold -= 80; f.food -= 40; shima.troops += 240;
          state.lastAiActions.push("南山：島尻大里城で徴兵（+240）");
        } else if (tomi.owner === "sannan" && tomi.troops < 780 && f.gold >= 80 && f.food >= 40) {
          f.gold -= 80; f.food -= 40; tomi.troops += 200;
          state.lastAiActions.push("南山：豊見城跡で徴兵（+200）");
        } else if (shima.owner === "sannan" && shima.defense < 88 && f.gold >= 60) {
          f.gold -= 60; shima.defense = Math.min(95, shima.defense + 4);
          state.lastAiActions.push("南山：島尻大里城の石垣を補強");
        }
      }
    }

    for (const a of Object.values(state.aji)) {
      if (a.conquered) continue;
      const pl = state.places[a.placeId];
      const f = state.factions[a.id];
      if (!pl || !f || pl.owner !== a.id) continue;
      if (pl.troops < 520 && f.gold >= 80 && f.food >= 40) { f.gold -= 80; f.food -= 40; pl.troops += 120; }
      else if (pl.defense < 66 && f.gold >= 60) { f.gold -= 60; pl.defense += 4; }
    }
    for (const line of state.lastAiActions) addNews(state, line);
  }

  function maybeTriggerSeasonalDrama(state, rng) {
    if (state.mode !== "historical") return;
    if (state.pendingEvents.length > 0) return;
    if (state.turn < 3 || state.turn === 14 || state.turn === 24 || state.turn % 3 !== 0) return;
    const pool = [
      {
        id: "drama_harvest", portraitId: "shisho",
        condition: () => state.turn % 2 === 1 && state.officers.shisho?.active,
        title: "秋の豊作 — 領民からの献上", badge: "季節の出来事",
        body: "尚思紹「今年は雨が程よく、中南部の田畑が実り豊かじゃ。この恵みをどう活かすか、巴志が決めよ。」",
        note: "兵糧を蓄えるか、民の信望（威信）を高めるか選べます。",
        choices: [{ id: "harvest_food", label: "軍糧として蓄える（兵糧 +180）" }, { id: "harvest_prestige", label: "民へ振る舞い祝う（威信 +7・首里発展 +5）" }]
      },
      {
        id: "drama_katsuren_merchant", portraitId: state.mode === "allstar" ? "amawari" : "aji",
        condition: () => state.places.katsuren.owner === "katsuren" && !state.aji.katsuren?.alliedWithChuzan,
        title: "中城湾の海商 — 勝連からの交易船", badge: "地域の出来事",
        body: "勝連の海商が那覇へ珍しい陶磁器を積んで訪れました。勝連との仲を深める好機です！",
        note: "勝連グスクと協力すると、中城湾（勝連⇔佐敷上）と東海岸の海路が自由に使えます。",
        choices: [{ id: "katsuren_befriend", label: "手厚くもてなす（資金50 → 勝連友好 +18・威信 +4）" }, { id: "katsuren_tax", label: "港の関税を受け取る（資金 +90）" }]
      },
      {
        id: "drama_yanbaru_fog", portraitId: "gosamaru",
        condition: () => !state.flags.nakijinConquered && state.places.yamada.owner === "chuzan",
        title: "やんばるの山霧と築城の工夫", badge: "地形の出来事",
        body: "護佐丸「北部の山々は霧が深く険しい地形です。山田と伊覇の石垣を今のうちに整えておきましょうか？」",
        note: "北部やんばるの山岳拠点は守りに強い一方、攻め込むには兵糧と準備が必要です。",
        choices: [{ id: "fog_fortify", label: "護佐丸に任せる（資金40 → 山田・伊覇の城防 +6）" }, { id: "fog_scout", label: "斥候を放ち情報収集（名護・羽地の友好 +6）" }]
      },
      {
        id: "drama_naha_prosperity", portraitId: "kaiki", sceneImg: "naha_trade",
        condition: () => state.officers.kaiki?.active && state.places.naha.owner === "chuzan",
        title: "賑わう那覇津 — 南方からの珍品", badge: "交易の出来事",
        body: "懐機「那覇津（浮島）に東南アジアの香木や絹を積んだ商船が入港しました。珍品を買い付けますか、利益を得ますか？」",
        note: "贈答用交易品があると南山城への調略成功率が+25%上がります。",
        choices: [{ id: "naha_gift", label: "贈答用の珍品を買い付ける（資金60 → 贈答用交易品＆威信 +5）" }, { id: "naha_profit", label: "市で売り利益を得る（資金 +130）" }]
      },
      {
        id: "drama_yuta_omen", portraitId: "noro_yuta",
        condition: () => true,
        title: "御嶽の風 — 神女・ユタからの助言", badge: "信仰と暮らし",
        body: "神女「御嶽のクバの葉がざわめいています。民の声を聞き、祈りを捧げれば、戦の行く末を照らす兆しが授かるでしょう。」",
        note: "古琉球では公的な神女（ノロ）が祭祀を担い、民間ではユタが人々の悩みや兆しを占う存在として根づきました。",
        choices: [{ id: "yuta_listen", label: "耳を傾け祈る（威信 +5・次の調略成功率 +20%）" }, { id: "yuta_pragmatic", label: "現実の軍備を優先する（資金 +70）" }]
      }
    ];
    const candidates = pool.filter((d) => !state.usedDramaIds.includes(d.id) && d.condition());
    if (candidates.length === 0) return;
    const chosen = candidates[Math.floor(rng() * candidates.length)];
    state.usedDramaIds.push(chosen.id);
    state.pendingEvents.push(chosen);
  }

  function endTurn(state, rawData, rng = Math.random, options = {}) {
    const pf = getPlayerFactionId(state);
    if (state.ending) return state;
    runAiTurn(state, rawData, rng, options);
    if (checkImmediateEnding(state, rawData)) return state;
    if (state.turn >= state.maxTurns) { evaluateFinalEnding(state, rawData); return state; }

    state.turn += 1;
    state.actionsLeft = state.actionsPerTurn;
    state.oracle.usedThisTurn = false;

    for (const o of Object.values(state.officers)) { o.acted = false; o.movedThisTurn = false; }
    for (const pl of Object.values(state.places)) {
      pl.movedTroops = 0;
      if (pl.unstableTurns > 0) pl.unstableTurns -= 1;
      if (pl.schemeTurns > 0) { pl.schemeTurns -= 1; if (pl.schemeTurns === 0) pl.schemeType = null; }
    }

    for (const f of Object.values(state.factions)) {
      if (!f.alive) continue;
      const inc = getFactionIncome(state, f.id);
      f.gold += inc.gold;
      f.food += inc.food;
      for (const other of Object.keys(f.truceUntil)) if (f.truceUntil[other] > 0) f.truceUntil[other] -= 1;
      for (const k of Object.keys(f.tradeCooldowns)) if (f.tradeCooldowns[k] > 0) f.tradeCooldowns[k] -= 1;
      if (f.pendingTrades.length > 0) {
        for (const pt of f.pendingTrades) {
          if (f.id === pf && typeof pt.riskPct === "number" && pt.riskPct > 0) {
            const roll = rng() * 100;
            const envoyOff = pt.officerId ? state.officers[pt.officerId] : null;
            if (roll < pt.riskPct) {
              // 命がけの航海トラブル発生！
              const sev = rng();
              if (sev < 0.55) {
                // 軽度：暴風雨で積荷流出（報酬半減）
                const g = Math.floor((pt.rewardGold || 0) * 0.5);
                const fd = Math.floor((pt.rewardFood || 0) * 0.5);
                const pr = Math.floor((pt.rewardPrestige || 0) * 0.5);
                f.gold += g; f.food += fd; f.prestige = clamp(f.prestige + pr, 0, 100);
                addNews(state, `🌊 暴風雨遭遇（${pt.name}）：積荷が流出するも辛くも帰港！（報酬半減：資金+${g}・兵糧+${fd}）`);
              } else if (sev < 0.90) {
                // 重度：倭寇襲撃・難破漂流（報酬全損・威信-5・使節負傷で今期行動不能）
                f.prestige = clamp(f.prestige - 5, 0, 100);
                if (envoyOff && envoyOff.active && !envoyOff.dead) envoyOff.acted = true;
                addNews(state, `☠️ 航海遭難（${pt.name}）：暴風と倭寇の襲撃で積荷を全損！（威信 -5${envoyOff ? `・${envoyOff.name}負傷で今期療養` : ""}）`);
                state.pendingEvents.push({
                  id: `voyage_wreck_${state.turn}_${pt.partnerId}`,
                  portraitId: envoyOff?.id || "noro_yuta",
                  sceneImg: "naha_trade",
                  title: `🌊 急報 — 交易船「${pt.name}」、東シナ海で難破・漂流！`,
                  badge: "命がけの大航海・遭難",
                  body: `${envoyOff ? `${envoyOff.name}「命からがら小舟で辿り着きましたが、積荷と進貢品はすべて海に呑まれました…」` : "交易船が暴風雨と倭寇の襲撃に遭い、積荷をすべて失ってしまいました。"}\n\n・今回の交易報酬はすべて喪失（威信 -5）${envoyOff ? `\n・${envoyOff.name}は漂流の疲弊により今期は療養（行動不可）` : ""}`,
                  note: "当時の進貢船・交易船は木造帆船で東シナ海や東南アジアへ渡る命がけの航海でした。秋の台風期は特に危険度が高く、世界遺産『園比屋武御嶽石門』の加護でリスクを半減できます。",
                  choices: [{ id: "ok", label: "無事を祈り、態勢を立て直す" }]
                });
              } else {
                // 極稀：大難破（当主・武将2名以下は生還保護、それ以外は殉職リスク！）
                f.prestige = clamp(f.prestige - 8, 0, 100);
                const myActive = getFactionOfficers(state, pf, false);
                const protectedLeader = !envoyOff || envoyOff.id === "hashi" || envoyOff.isScenarioRuler || (envoyOff.isGrandLord && envoyOff.originalFaction === pf) || myActive.length <= 2;
                if (protectedLeader) {
                  if (envoyOff && envoyOff.active && !envoyOff.dead) envoyOff.acted = true;
                  addNews(state, `💀 大難破（${pt.name}）：船団大破・積荷全損！${envoyOff ? `${envoyOff.name}は九死に一生を得て生還` : ""}（威信 -8）`);
                } else {
                  envoyOff.dead = true; envoyOff.active = false; envoyOff.placeId = null;
                  state.statsLog.officersLost = (state.statsLog.officersLost || 0) + 1;
                  addNews(state, `💀 悲報・大難破（${pt.name}）：${envoyOff.name}が荒海に呑まれ殉職…！（報酬全損・威信 -8）`);
                  addTimeline(state, `💀 ${envoyOff.name}、大航海で遭難殉職`, `${pt.name}の帰路、暴風雨による大難破で尊い命を落とす。`);
                  state.pendingEvents.push({
                    id: `voyage_fatal_${state.turn}_${envoyOff.id}`,
                    portraitId: envoyOff.id,
                    sceneImg: "naha_trade",
                    title: `💀 悲報 — ${envoyOff.name}、「${pt.name}」の帰路で遭難殉職`,
                    badge: "命がけの大航海・殉職",
                    body: `激しい暴風雨に見舞われた交易船団が大破し、使節を務めた${envoyOff.name}が荒海に呑まれ帰らぬ人となりました…。\n\n・積荷は全損、王府の威信 -8\n・${envoyOff.name}を失いました`,
                    note: "古琉球の対明進貢・東南アジア交易では、実際に多くの使節や船員が台風や海賊で命を落としました。",
                    choices: [{ id: "ok", label: "深く哀悼し、その志を継ぐ" }]
                  });
                }
              }
              continue;
            }
            // 無事帰港！さらに20%で順風満帆の大儲けボーナス（ハイリターン）
            const windBonus = rng() < 0.20;
            const bMult = windBonus ? 1.30 : 1.0;
            const g = Math.round((pt.rewardGold || 0) * bMult);
            const fd = Math.round((pt.rewardFood || 0) * bMult);
            const pr = (pt.rewardPrestige || 0) + (windBonus ? 3 : 0);
            f.gold += g; f.food += fd; f.prestige = clamp(f.prestige + pr, 0, 100);
            if (pt.grantsGift) f.hasGift = true;
            const gains = [];
            if (g) gains.push(`資金+${g}`);
            if (fd) gains.push(`兵糧+${fd}`);
            if (pr) gains.push(`威信+${pr}`);
            if (pt.grantsGift) gains.push("贈答用交易品");
            addNews(state, windBonus ? `🌟 順風満帆・大交易！（${pt.name}）：追い風で大儲け！${gains.join("・")}` : `⛵ 交易船無事帰港（${pt.name}）：${gains.join("・")}`);
            continue;
          }
          f.gold += pt.rewardGold || 0;
          f.food += pt.rewardFood || 0;
          f.prestige = clamp(f.prestige + (pt.rewardPrestige || 0), 0, 100);
          if (pt.grantsGift) f.hasGift = true;
        }
        f.pendingTrades = [];
      }
    }

    checkScheduledEvents(state, rawData);
    maybeTriggerSeasonalDrama(state, rng);
    checkWorldHeritageUnlocks(state, rawData);

    const cal = turnToCalendar(state.turn, state);
    addNews(state, `━━ ${cal.label}（第${state.turn}/${state.maxTurns}期）開始 ━━`);
    return state;
  }

  function checkScheduledEvents(state, rawData) {
    // シナリオ固有＆追加の歴史イベント（全4シナリオ対応）
    const sd = getScenariosData();
    if (!state.triggeredEvents) state.triggeredEvents = {};
    if (sd && typeof sd.getScenarioScheduledEvents === "function") {
      const sev = sd.getScenarioScheduledEvents(state);
      if (sev && !state.triggeredEvents[sev.id]) {
        state.triggeredEvents[sev.id] = true;
        state.pendingEvents.push({
          id: sev.id,
          portraitId: sev.portraitId || sev.speakerId || "hashi",
          sceneImg: sev.sceneImg || null,
          title: sev.title,
          badge: sev.badge || (state.mode === "gosamaru_amawari" ? "1458年・歴史イベント" : state.mode === "shoshin" ? "尚真王・歴史イベント" : "歴史イベント"),
          body: sev.body,
          note: sev.note || "",
          choices: (sev.choices || []).map((c, idx) => ({ id: c.id || `${sev.id}_c${idx}`, label: c.label, effect: c.effect || null }))
        });
      }
    }
    if (state.mode !== "historical") return;
    if (state.turn === 14 && !state.flags.hashiKing) {
      state.flags.hashiKing = true;
      if (state.mode !== "allstar") {
        state.officers.shisho.active = false;
        state.officers.shisho.retired = true;
        state.officers.shisho.placeId = null;
      }
      state.officers.hashi.title = state.officers.hashi.promotedTitle || "中山王";
      state.officers.hashi.stats.leadership = Math.min(92, state.officers.hashi.stats.leadership + 2);
      state.factions.chuzan.prestige = clamp(state.factions.chuzan.prestige + 10, 0, 100);

      setSpeech(state, "hashi", "尚巴志", "中山王", rawData.gameDesign.scenario.dialogues?.hashi?.king || "中山王を継ぐ！");
      addTimeline(state, "尚巴志が中山王即位", "父・尚思紹の跡を継ぎ、尚巴志が中山王に即位。");

      state.pendingEvents.push({
        id: "hashi_succession_event",
        portraitId: "shisho",
        title: "王位継承 — 尚巴志の中山王即位（1422年）",
        badge: "後世の史書（明への訃報は1424年）",
        body: "尚思紹「巴志よ…あとはお前に託す。琉球の民が安心して暮らせる一つの国を築いてくれ…」\n\n尚巴志が新たな中山王に即位しました！（威信+10、尚巴志の統率+2）。",
        note: "『中山世譜』では1421年没・1422年即位、『明実録』では1424年訃報・1425年冊封と記録されます。",
        choices: [{ id: "ok", label: "父の遺志を継ぎ、統一を果たす" }]
      });

      if (!state.flags.kaikiJoined) {
        state.pendingEvents.push({
          id: "kaiki_arrives_rescue", portraitId: "kaiki",
          title: "新王を補佐する人材 — 懐機（かいき）の登用", badge: "政務補佐の提案",
          body: "懐機「新王・尚巴志様。政務と対外交易の支えとして、この懐機をおそばに置いていただけませぬか。」",
          note: "1418年以降の明進貢で早期加入しますが、王位交代後にも迎えられます。",
          choices: [{ id: "hire_kaiki", label: "懐機を迎える（首里へ配置）" }, { id: "skip_kaiki", label: "今は見送る" }]
        });
      }
      if (!state.officers.chu.active && !state.flags.nakijinConquered) {
        state.officers.chu.active = true;
        state.officers.chu.placeId = "shuri";
        unlockPerson(state, "chu");
      }
    }

    if (state.flags.nakijinConquered && state.places.nakijin.owner === "chuzan" && !state.flags.chuEventDone) {
      state.flags.chuEventDone = true;
      state.officers.chu.active = true;
      unlockPerson(state, "chu");
      state.pendingEvents.push({
        id: "appoint_chu", portraitId: "chu",
        title: "北山監守の任命 — 尚忠（しょうちゅう）の配置", badge: "後世の史書（1422年監守派遣）",
        body: "尚忠「父上！この尚忠に今帰仁の守りをお任せいただければ、北部の民を安んじてみせます。」",
        note: "今帰仁村資料や『中山世譜』では、尚忠が1422年に北山監守に派遣されたと記されます。",
        choices: [
          { id: "warden_nakijin", label: "北山監守として今帰仁へ（即安定化・城防+15・収入+20%）" },
          { id: "keep_shuri", label: "首里に残して南山戦へ備える" }
        ]
      });
    }

    if (state.turn === 24 && !state.flags.ryutanDone && state.places.shuri.owner === "chuzan" && state.officers.kaiki.active) {
      state.flags.ryutanDone = true;
      state.pendingEvents.push({
        id: "ryutan_monument", portraitId: "kaiki",
        title: "首里の外苑整備 — 龍潭（りゅうたん）と安国山（1427年）", badge: "同時代記録（石碑）",
        body: "懐機「王都・首里の威容を整えるため、安国山を築き龍潭の池を造りましょう。」",
        note: "1427年建立の「安国山樹華木之記碑」は尚巴志と懐機の事績を伝える同時代石碑です。",
        choices: [{ id: "build_ryutan", label: "整備する（資金80 → 首里発展+15・威信+10）" }, { id: "skip_ryutan", label: "今は軍費を優先する" }]
      });
    }
  }

  function resolveEventChoice(state, eventId, choiceId, rawData = null) {
    const pf = getPlayerFactionId(state);
    const idx = state.pendingEvents.findIndex((e) => e.id === eventId);
    const evObj = idx >= 0 ? state.pendingEvents[idx] : null;
    if (idx >= 0) state.pendingEvents.splice(idx, 1);
    const ch = state.factions[pf];
    const chosenObj = evObj?.choices?.find((c) => c.id === choiceId);
    if (chosenObj && chosenObj.effect) {
      const eff = chosenObj.effect;
      if (typeof eff.gold === "number") ch.gold = Math.max(0, ch.gold + eff.gold);
      if (typeof eff.food === "number") ch.food = Math.max(0, ch.food + eff.food);
      if (typeof eff.prestige === "number") ch.prestige = clamp(ch.prestige + eff.prestige, 0, 100);
      if (typeof eff.capitalTroops === "number") {
        const capPl = state.places[state.playerHomePlaceId]?.owner === pf ? state.places[state.playerHomePlaceId] : Object.values(state.places).find((p) => p.owner === pf);
        if (capPl) capPl.troops = clamp(capPl.troops + eff.capitalTroops, 0, 2800);
      }
      if (typeof eff.allOwnedDev === "number") {
        for (const p of Object.values(state.places)) if (p.owner === pf) p.development = clamp(p.development + eff.allOwnedDev, 0, 100);
      }
      if (typeof eff.allOwnedDef === "number") {
        for (const p of Object.values(state.places)) if (p.owner === pf) p.defense = clamp(p.defense + eff.allOwnedDef, 0, 95);
      }
      if (typeof eff.allOwnedTroops === "number") {
        for (const p of Object.values(state.places)) if (p.owner === pf) p.troops = clamp(p.troops + eff.allOwnedTroops, 0, 2800);
      }
      if (typeof eff.enemyDefDelta === "number") {
        for (const p of Object.values(state.places)) if (p.owner !== pf) p.defense = clamp(p.defense + eff.enemyDefDelta, 20, 95);
      }
      if (typeof eff.enemyTroopsDelta === "number") {
        for (const p of Object.values(state.places)) if (p.owner !== pf) p.troops = clamp(p.troops + eff.enemyTroopsDelta, 100, 2800);
      }
      if (typeof eff.shuriDev === "number" && state.places.shuri) {
        state.places.shuri.development = clamp(state.places.shuri.development + eff.shuriDev, 0, 100);
      }
      if (typeof eff.shuriDef === "number" && state.places.shuri) {
        state.places.shuri.defense = clamp(state.places.shuri.defense + eff.shuriDef, 0, 95);
      }
      if (typeof eff.miyakoTrust === "number") {
        state.flags.miyakoTrust = clamp((state.flags.miyakoTrust || 0) + eff.miyakoTrust, 0, 100);
      }
      if (eff.annexMiyako && state.places.miyako) {
        state.places.miyako.owner = pf;
        state.places.miyako.unstableTurns = 0;
        if (state.factions.miyako_ally) state.factions.miyako_ally.alive = false;
        if (state.officers.nakasone) {
          state.officers.nakasone.faction = pf;
          state.officers.nakasone.active = true;
          state.officers.nakasone.placeId = "miyako";
          unlockPerson(state, "nakasone");
        }
      }
      if (eff.weakenYaeyama && state.places.yaeyama) {
        state.places.yaeyama.defense = Math.max(40, state.places.yaeyama.defense - 14);
        state.places.yaeyama.troops = Math.max(200, state.places.yaeyama.troops - 220);
        state.places.yaeyama.schemeTurns = 3;
        state.places.yaeyama.schemeType = "generic_unrest";
      }
      if (eff.log) {
        addNews(state, `📜 ${eff.log}`);
        addTimeline(state, evObj?.title || "歴史イベント", eff.log);
      }
      if (eff.annexMiyako && rawData) checkImmediateEnding(state, rawData);
      return;
    }

    if (eventId === "kaiki_arrives_rescue" && choiceId === "hire_kaiki") {
      state.flags.kaikiJoined = true; state.officers.kaiki.active = true; state.officers.kaiki.placeId = "shuri"; unlockPerson(state, "kaiki");
    } else if (eventId === "appoint_chu") {
      if (choiceId === "warden_nakijin") {
        state.flags.chuAppointedWarden = true; state.officers.chu.placeId = "nakijin"; state.officers.chu.title = "北山監守";
        state.places.nakijin.unstableTurns = 0; state.places.nakijin.defense = Math.min(95, state.places.nakijin.defense + 15);
        addTimeline(state, "尚忠を北山監守に任命", "今帰仁グスクの統治と守りを尚忠に託す。");
      } else { state.officers.chu.placeId = "shuri"; }
    } else if (eventId === "ryutan_monument" && choiceId === "build_ryutan" && ch.gold >= 80) {
      ch.gold -= 80; state.places.shuri.development = Math.min(100, state.places.shuri.development + 15); ch.prestige = clamp(ch.prestige + 10, 0, 100);
      addTimeline(state, "首里・龍潭と安国山を整備", "懐機の進言で王都の外苑を整え、記念の石碑を建立。");
    } else if (eventId === "drama_harvest") {
      if (choiceId === "harvest_food") ch.food += 180;
      else { ch.prestige = clamp(ch.prestige + 7, 0, 100); state.places.shuri.development = Math.min(100, state.places.shuri.development + 5); }
    } else if (eventId === "drama_katsuren_merchant") {
      if (choiceId === "katsuren_befriend" && ch.gold >= 50) { ch.gold -= 50; state.aji.katsuren.friendship.chuzan = clamp(state.aji.katsuren.friendship.chuzan + 18, 0, 100); ch.prestige = clamp(ch.prestige + 4, 0, 100); }
      else ch.gold += 90;
    } else if (eventId === "drama_yanbaru_fog") {
      if (choiceId === "fog_fortify" && ch.gold >= 40) { ch.gold -= 40; if (state.places.yamada.owner === "chuzan") state.places.yamada.defense = Math.min(95, state.places.yamada.defense + 6); if (state.places.iha.owner === "chuzan") state.places.iha.defense = Math.min(95, state.places.iha.defense + 6); }
      else { if (state.aji.nago && !state.aji.nago.conquered) state.aji.nago.friendship.chuzan = clamp(state.aji.nago.friendship.chuzan + 6, 0, 100); if (state.aji.haneji && !state.aji.haneji.conquered) state.aji.haneji.friendship.chuzan = clamp(state.aji.haneji.friendship.chuzan + 6, 0, 100); }
    } else if (eventId === "drama_naha_prosperity") {
      if (choiceId === "naha_gift" && ch.gold >= 60) { ch.gold -= 60; ch.hasGift = true; ch.prestige = clamp(ch.prestige + 5, 0, 100); }
      else ch.gold += 130;
    } else if (eventId === "drama_yuta_omen") {
      if (choiceId === "yuta_listen") { ch.prestige = clamp(ch.prestige + 5, 0, 100); state.oracle.schemeBonus = 20; }
      else ch.gold += 70;
    } else if (eventId === "shuri_castle_completed") {
      if (choiceId === "shuri_feast_prestige") {
        ch.prestige = clamp(ch.prestige + 12, 0, 100);
        state.places.shuri.development = Math.min(100, state.places.shuri.development + 10);
        for (const a of Object.values(state.aji)) {
          if (!a.conquered) a.friendship.chuzan = clamp(a.friendship.chuzan + 8, 0, 100);
        }
        addNews(state, "🎉 首里城落成の祝典を開催！（威信 +12・首里発展 +10・全按司友好 +8）");
      } else {
        state.places.shuri.troops = Math.min(2500, state.places.shuri.troops + 350);
        ch.prestige = clamp(ch.prestige + 8, 0, 100);
        addNews(state, "🛡️ 首里城落成に合わせ王城の守備を増強！（首里兵力 +350・威信 +8）");
      }
    }
  }

  function getClearedScenarios() {
    const base = { historical: false, gosamaru_amawari: false, shoshin: false, grand: false };
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(CLEAR_SCENARIOS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return { ...base, ...parsed };
        }
        if (localStorage.getItem(CLEAR_KEY) === "1") {
          return { ...base, historical: true };
        }
      }
    } catch (_) {}
    return base;
  }

  function getScenarioUnlockStatus(clearedOverride = null) {
    const c = clearedOverride || getClearedScenarios();
    return {
      historical: true,
      gosamaru_amawari: !!c.historical,
      shoshin: !!c.historical,
      grand: !!(c.historical && c.gosamaru_amawari && c.shoshin)
    };
  }

  function markScenarioCleared(mode) {
    const targetMode = ["historical", "gosamaru_amawari", "shoshin", "grand"].includes(mode) ? mode : "historical";
    const beforeCleared = getClearedScenarios();
    const beforeUnlock = getScenarioUnlockStatus(beforeCleared);
    const nextCleared = { ...beforeCleared, [targetMode]: true };
    const afterUnlock = getScenarioUnlockStatus(nextCleared);
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(CLEAR_SCENARIOS_KEY, JSON.stringify(nextCleared));
        localStorage.setItem(CLEAR_KEY, "1");
      }
    } catch (_) {}
    const newlyUnlocked = Object.keys(afterUnlock).filter((k) => afterUnlock[k] && !beforeUnlock[k]);
    return { cleared: nextCleared, unlock: afterUnlock, newlyUnlocked };
  }

  function resetClearedScenarios() {
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(CLEAR_SCENARIOS_KEY);
        localStorage.removeItem(CLEAR_KEY);
      }
    } catch (_) {}
  }

  function markGameCleared() {
    markScenarioCleared("historical");
  }
  function hasClearedBefore() {
    const c = getClearedScenarios();
    return !!(c.historical || c.gosamaru_amawari || c.shoshin || c.grand);
  }

  function setEnding(state, rawData, endingId) {
    const sd = getScenariosData();
    const customEndings = {
      ED_SAKISHIMA_TRUE: {
        id: "ED_SAKISHIMA_TRUE",
        rank: "S+ 真・琉球諸島統一",
        name: "万国津梁の琉球 — 沖縄本島・宮古・八重山を一つに",
        summary: "宮古の仲宗根軍・八重山のオヤケアカハチ軍との激闘を乗り越え、沖縄本島から先島諸島まで琉球全土を統一。重税に苦しむ島々の民の声にも耳を傾け、海の王国は新たな時代へ歩み出しました。",
        historicalNote: "1500年のオヤケアカハチの乱では、八重山の民を率いたオヤケアカハチに対し、王府軍と宮古の仲宗根豊見親が渡海して決戦を行いました。八重山では今なお島を守ろうとした英雄として語り継がれています。"
      },
      ED_SATSUMA_TRUE: {
        id: "ED_SATSUMA_TRUE",
        rank: "SSS 琉球独立・薩摩撃退",
        name: "誇り高き琉球王国 — 薩摩島津軍を退け独立を守り抜く",
        summary: "全25城の英傑たちを束ね、鉄砲隊を擁する薩摩島津軍の侵攻を堂々と撃退！古琉球から幕末までの英傑たちの知略と誇りが、独立した万国津梁の王国を守り抜きました。",
        historicalNote: "史実では1609年（慶長14年）、薩摩藩・島津家久が樺山久高・平田増宗ら約3,000の軍勢を派遣し、奄美大島・今帰仁・那覇を経て首里へ侵攻しました。"
      },
      ED_SATSUMA_DEFEAT: {
        id: "ED_SATSUMA_DEFEAT",
        rank: "D 薩摩侵攻・落城",
        name: "島津鉄砲隊の前に屈す — 琉球の苦難",
        summary: "薩摩島津軍の猛攻を支えきれず、拠点が陥落してしまいました。全25城の英傑と兵力を集結し、再び独立を守り抜きましょう。",
        historicalNote: "薩摩の鉄砲隊は強力ですが、全島の兵力と調略・切り札を総動員すれば撃退の道が開けます。"
      },
      ED_GRAND_TIMEOUT: {
        id: "ED_GRAND_TIMEOUT",
        rank: "C 統一ならず（期限到達）",
        name: "群雄割拠のまま時は巡る — 琉球群星大乱",
        summary: "琉球全土の統一まであと一歩に迫りながら、期限までに全25城をまとめ切ることはできませんでした。調略・勧降談判や海路からの多方向包囲を活かして、再び天下統一へ挑みましょう！",
        historicalNote: "琉球群星大乱では全25城を統一すると暫定エンディングを経て、北の海から薩摩・島津軍が襲来する最終決戦へ突入します。"
      }
    };
    const scEnd = sd.SCENARIO_ENDINGS?.[endingId];
    const mappedScEnd = scEnd
      ? { id: scEnd.id, rank: scEnd.tag, name: scEnd.title, summary: scEnd.summary, historicalNote: scEnd.historicalNote }
      : null;
    const def = customEndings[endingId] || mappedScEnd || rawData.gameDesign.scenario.victory.endings.find((e) => e.id === endingId) || {
      id: endingId,
      rank: "終幕",
      name: "琉球三山統一 — 終幕",
      summary: "激動の琉球時代は新たな幕を開けた。",
      historicalNote: "琉球史の歩みを振り返りましょう。"
    };
    state.finishedAtMs = Date.now();
    state.pendingCaptures = [];
    const cal = turnToCalendar(state.turn, state);
    const victoryIds = [
      "ED_UNIFIED_TRUE", "ED_UNIFIED_FORCE", "ED_SAKISHIMA_TRUE",
      "ED_S2_SHURI", "ED_S2_KATSUREN", "ED_S2_NAKAGUSUKU",
      "ED_S3_WIN", "ED_SATSUMA_TRUE"
    ];
    const isVictory = victoryIds.includes(endingId);
    let newlyUnlockedScenarios = [];
    if (isVictory) {
      unlockPerson(state, "sejong");
      const res = markScenarioCleared(state.mode);
      newlyUnlockedScenarios = res.newlyUnlocked || [];
    }
    state.ending = {
      ...def,
      turn: state.turn,
      calendar: cal.label,
      isVictory,
      alliedAjiCount: getNorthernAlliedAjiCount(state),
      earlyUnification: endingId === "ED_UNIFIED_TRUE" && cal.year <= 1425,
      unlockedAllstarNow: newlyUnlockedScenarios.length > 0,
      newlyUnlockedScenarios
    };
    return state.ending;
  }

  // 🌊 沖縄本島統一後：暫定エンディングを経て「宮古・仲宗根軍」＆「八重山・オヤケアカハチ軍」が同盟決起！
  function triggerSakishimaUprising(state, rawData) {
    const gd = getGrandData();
    state.flags.sakishimaAppeared = true;
    state.flags.akahachiInvaded = true;
    state.flags.akahachiGraceTurn = state.turn;
    state.flags.mainIslandUnifiedTurn = state.turn;
    state.flags.provisionalEndingPending = false;
    state.flags.provisionalEndingShown = true;
    state.maxTurns = Math.max(state.maxTurns, state.turn + 18);

    state.factions.miyako = {
      id: "miyako",
      name: "宮古・仲宗根軍",
      shortName: "仲宗根軍",
      color: "#1a7e9e",
      gold: 1600,
      food: 2200,
      prestige: 86,
      hasGift: false,
      alive: true,
      truceUntil: {},
      tradeCooldowns: { ming: 0, siam: 0, muromachi: 0, joseon: 0 },
      pendingTrades: []
    };
    state.factions.akahachi = {
      id: "akahachi",
      name: "八重山解放軍（オヤケアカハチ）",
      shortName: "アカハチ軍",
      color: "#7d0a2b",
      gold: 2600,
      food: 3400,
      prestige: 98,
      hasGift: false,
      alive: true,
      truceUntil: {},
      tradeCooldowns: { ming: 0, siam: 0, muromachi: 0, joseon: 0 },
      pendingTrades: []
    };

    const miyDef = gd.EXTRA_ISLAND_PLACES?.miyako || {
      id: "miyako", name: "宮古島（漲水グスク）", reading: "みやこじま（はりみずぐすく）", area: "先島諸島・宮古",
      px: 90, py: 90, wx: 232, wy: 178, x: 18, y: 23, terrain: "port",
      role: "宮古諸島の海防要衝", siteNote: "仲宗根豊見親ゆかりの漲水港と宮古島。",
      defense: 78, development: 70, goldMult: 1.3, foodMult: 1.1, isTradePort: true, victoryTarget: false
    };
    const yaeDef = gd.EXTRA_ISLAND_PLACES?.yaeyama || {
      id: "yaeyama", name: "八重山（石垣・大浜）", reading: "やえやま（いしがき・おおはま）", area: "先島諸島・八重山",
      px: 90, py: 90, wx: 96, wy: 186, x: 8, y: 24, terrain: "mountain",
      role: "オヤケアカハチの本拠", siteNote: "八重山の民を率いたオヤケアカハチの拠点・石垣島大浜。",
      defense: 92, development: 76, goldMult: 1.35, foodMult: 1.25, isTradePort: true, victoryTarget: false
    };
    state.places.miyako = { ...deepClone(miyDef), owner: "miyako", troops: 1450, defense: 78, movedTroops: 0, unstableTurns: 0, schemeTurns: 0, schemeType: null };
    state.places.yaeyama = { ...deepClone(yaeDef), owner: "akahachi", troops: 3200, defense: 92, movedTroops: 0, unstableTurns: 0, schemeTurns: 0, schemeType: null };

    state.officers.nakasone = {
      id: "nakasone", name: "仲宗根豊見親", reading: "なかそねとぅゆみゃ", faction: "miyako", originalFaction: "miyako",
      placeId: "miyako", active: true, retired: false, dead: false, capturedBy: null, acted: false, movedThisTurn: false,
      title: "宮古島頭・海将", promotedTitle: null,
      stats: { leadership: 87, valor: 83, strategy: 83, governance: 84, diplomacy: 80 },
      trait: { name: "宮古水軍の統率", description: "海路防衛と先島同盟の要" },
      trump: { name: "漲水の大艦隊", desc: "宮古の海を駆ける精鋭水軍の一斉展開！", kind: "universal" },
      role: "先島諸島", isAllstar: true
    };
    state.officers.oyake_akahachi = {
      id: "oyake_akahachi", name: "オヤケアカハチ", reading: "おやけあかはち", faction: "akahachi", originalFaction: "akahachi",
      placeId: "yaeyama", active: true, retired: false, dead: false, capturedBy: null, acted: false, movedThisTurn: false,
      title: "八重山解放の英傑", promotedTitle: null,
      stats: { leadership: 94, valor: 96, strategy: 86, governance: 78, diplomacy: 76 },
      trait: { name: "八重山の誇り", description: "人頭税に苦しむ島の民を解放するため戦う超強敵（特別5合死闘）" },
      trump: { name: "八重山の烈火", desc: "島の民の想いを背負った渾身の反撃！", kind: "universal" },
      role: "先島諸島", isAllstar: true
    };

    state.factions.chuzan.gold += 360;
    state.factions.chuzan.food += 560;
    state.selectedPlaceId = "yaeyama";

    setSpeech(
      state,
      "oyake_akahachi",
      "オヤケアカハチ",
      "八重山解放の英傑",
      "首里の王よ、聞くがいい！重き人頭税と貢納に苦しむ八重山の民を解放するため、我らは宮古・仲宗根軍と手を取り立ち上がった！"
    );
    addTimeline(
      state,
      "🌊 宮古・八重山同盟が決起！",
      "沖縄本島の平和も束の間、人頭税に苦しむ八重山の民を解放するためオヤケアカハチが宮古・仲宗根軍と同盟し決起！"
    );
    addNews(state, "🚨 【緊急急報】先島諸島に宮古（仲宗根軍）・八重山（オヤケアカハチ軍）の同盟勢力が出現！（期限+18期延長）");

    state.pendingEvents.push({
      id: "sakishima_uprising",
      isBossInvasion: true,
      portraitId: "oyake_akahachi",
      sceneImg: "battle_gusuku",
      title: "🌊 急報 — 宮古・八重山同盟、解放を掲げ決起！！",
      badge: "先島諸島・最終局面",
      body:
        "オヤケアカハチ「沖縄本島に平和が訪れようと、南の海では重き人頭税と貢納に苦しむ八重山の民が泣いている！俺は島の民を解放するため、宮古の仲宗根軍と固い同盟を結び立ち上がったのだ！」\n\n" +
        "【先島決戦の状況】\n" +
        "・マップ左上に「宮古島（仲宗根軍・兵1,450）」と「八重山（オヤケアカハチ軍・兵3,200／城防92）」が出現！\n" +
        "・宮古と八重山は固い同盟関係にあり、一方を攻めるともう一方から同盟援軍が駆けつけます。\n" +
        "・那覇津・島尻大里から海路が通じ、軍資（資金+360・兵糧+560）と期限+18期が追加されました。\n" +
        "・オヤケアカハチ本隊は【特別5合死闘】の超強敵！武力だけでなく、調略や勧降談判も駆使して先島諸島と向き合え！",
      note: "オヤケアカハチは1500年頃、八重山の民を過酷な貢納から解放しようとして王府に反旗を翻した英雄として語り継がれています。",
      choices: [{ id: "accept_sakishima", label: "🌊 先島の海へ！宮古・八重山との決戦へ挑む" }]
    });
  }

  // 🔫 第3シナリオ『琉球群星大乱』専用：全25城統一後に薩摩・島津軍が侵攻！
  function triggerSatsumaInvasion(state, rawData) {
    const pf = getPlayerFactionId(state);
    const gd = getGrandData();
    state.flags.satsumaInvaded = true;
    state.flags.satsumaGraceTurn = state.turn;
    state.flags.provisionalEndingPending = false;
    state.flags.provisionalEndingShown = true;
    state.maxTurns = Math.max(state.maxTurns, state.turn + 16);

    const invBases = ["amami", "unten", "nakijin"];
    const safeHome = state.places[state.playerHomePlaceId]?.owner === pf && !invBases.includes(state.playerHomePlaceId)
      ? state.playerHomePlaceId
      : (state.places.shuri?.owner === pf ? "shuri" : Object.values(state.places).find((p) => p.owner === pf && !invBases.includes(p.id))?.id || "shuri");
    for (const o of Object.values(state.officers)) {
      if (o.faction === pf && o.active && invBases.includes(o.placeId)) o.placeId = safeHome;
    }

    state.factions.satsuma = {
      id: "satsuma",
      name: "薩摩・島津軍",
      shortName: "薩摩軍",
      color: "#2b2d42",
      gold: 3000,
      food: 3600,
      prestige: 99,
      hasGift: false,
      alive: true,
      truceUntil: {},
      tradeCooldowns: { ming: 0, siam: 0, muromachi: 0, joseon: 0 },
      pendingTrades: []
    };

    if (state.places.amami) { state.places.amami.owner = "satsuma"; state.places.amami.troops = 2400; state.places.amami.defense = 88; state.places.amami.unstableTurns = 0; }
    if (state.places.unten) { state.places.unten.owner = "satsuma"; state.places.unten.troops = 1500; state.places.unten.defense = 80; state.places.unten.unstableTurns = 0; }
    if (state.places.nakijin) { state.places.nakijin.owner = "satsuma"; state.places.nakijin.troops = 1750; state.places.nakijin.defense = 86; state.places.nakijin.unstableTurns = 0; }

    for (const so of gd.SATSUMA_OFFICERS || []) {
      state.officers[so.id] = {
        id: so.id, name: so.name, reading: so.reading, faction: "satsuma", originalFaction: "satsuma",
        placeId: so.placeId, active: true, retired: false, dead: false, capturedBy: null, acted: false, movedThisTurn: false,
        title: so.title, promotedTitle: null, stats: deepClone(so.stats), trait: deepClone(so.trait), trump: deepClone(so.trump),
        role: so.era, bio: so.bio, isAllstar: true
      };
    }

    state.factions[pf].gold += 450;
    state.factions[pf].food += 700;
    state.selectedPlaceId = "amami";

    setSpeech(state, "kabayama", "樺山久高", "薩摩軍総大将", "島津の命により、三千の兵と鉄砲隊をもって琉球へ押し渡った！全島の防備、見せてみよ！");
    addTimeline(state, "🔫 薩摩・島津軍が琉球へ侵攻！", "全25城統一の直後、北の海から薩摩・島津軍の大軍が奄美・運天・今帰仁へ上陸！");
    addNews(state, "🚨 【緊急警報】薩摩・島津軍が奄美大島・運天港・今帰仁城を占拠！琉球独立を懸けた最終決戦開始（期限+16期延長）！");

    state.pendingEvents.push({
      id: "satsuma_invasion",
      isBossInvasion: true,
      portraitId: "kabayama",
      sceneImg: "battle_gusuku",
      title: "🔫 緊急警報 — 薩摩・島津軍、琉球侵攻開始！！",
      badge: "琉球群星大乱・真の最終決戦",
      body:
        "樺山久高「島津家久公の命により、薩摩の精鋭と鉄砲隊が奄美・今帰仁を押さえた！首里まで一気に攻め上るぞ！」\n\n" +
        "【薩摩撃退戦ルール】\n" +
        "・薩摩・島津軍（樺山久高・平田増宗・島津家久）が奄美大島(兵2,400)・運天港(1,500)・今帰仁城(1,750)を占拠！\n" +
        "・鉄砲隊の猛威による【特別5合死闘】の超強敵！停戦・勧降は不可！\n" +
        "・全25城の英傑たちと兵力を結集し、薩摩軍を3拠点すべてから撃退せよ！（緊急軍資：金+450・糧+700・期限+16期）",
      note: "1609年（慶長14年）の薩摩による琉球侵攻をモチーフにした最終決戦です。",
      choices: [{ id: "accept_satsuma", label: "🔥 琉球の誇りを懸け、薩摩軍を迎え撃つ！" }]
    });
  }

  function checkImmediateEnding(state, rawData) {
    const pf = getPlayerFactionId(state);
    if (state.ending) return true;
    const myPlaces = Object.values(state.places).filter((p) => p.owner === pf);

    // シナリオ2：護佐丸・阿麻和利の乱（中南部11城・3大拠点制圧または敵勢力全滅で勝利、アカハチ乱なし）
    if (state.mode === "gosamaru_amawari") {
      if (myPlaces.length === 0) {
        setEnding(state, rawData, "ED_S2_DEFEAT");
        return true;
      }
      const keyIds = ["shuri", "nakagusuku", "katsuren"];
      const allKeysOwned = keyIds.every((id) => state.places[id]?.owner === pf);
      const allOwned = Object.values(state.places).every((p) => p.owner === pf);
      if (allKeysOwned || allOwned) {
        const winId = pf === "katsuren_amawari" ? "ED_S2_KATSUREN" : pf === "nakagusuku_gosamaru" ? "ED_S2_NAKAGUSUKU" : "ED_S2_SHURI";
        addTimeline(state, "🌟 護佐丸・阿麻和利の乱を制す！", "首里・中城・勝連の三大拠点を掌握し、中南部の覇権を確立する。");
        setEnding(state, rawData, winId);
        return true;
      }
      return false;
    }

    // シナリオ3：尚真王の時代（首里防衛＋4離島平定で勝利、アカハチ乱なし）
    if (state.mode === "shoshin") {
      if (myPlaces.length === 0 || state.places.shuri?.owner !== pf) {
        setEnding(state, rawData, "ED_S3_DEFEAT");
        return true;
      }
      const targets = ["kume", "miyako", "yaeyama", "amami"];
      if (targets.every((id) => state.places[id]?.owner === pf)) {
        addTimeline(state, "🌟 四離島平定・黄金時代の完成！", "久米島・宮古・八重山・奄美を王府のもとへ統合し、琉球王国を完成させる。");
        setEnding(state, rawData, "ED_S3_WIN");
        return true;
      }
      return false;
    }

    if (myPlaces.length === 0 || (state.mode !== "grand" && state.places.shuri?.owner !== pf)) {
      const defeatId = state.flags.satsumaInvaded
        ? "ED_SATSUMA_DEFEAT"
        : (state.mode === "historical" && state.flags.akahachiInvaded)
        ? "ED_AKAHACHI_DEFEAT"
        : "ED_DEFEAT";
      setEnding(state, rawData, defeatId);
      return true;
    }

    // シナリオ4『琉球群星大乱』の統一＆薩摩撃退判定
    if (state.mode === "grand") {
      if (state.flags.satsumaInvaded) {
        const remainSatsuma = Object.values(state.places).filter((p) => p.owner === "satsuma");
        if (remainSatsuma.length === 0) {
          if (state.factions.satsuma) state.factions.satsuma.alive = false;
          addTimeline(state, "🌟 薩摩・島津軍を撃退！", "全25城の英傑の総力で薩摩軍を退け、琉球の独立を守り抜く！");
          setEnding(state, rawData, "ED_SATSUMA_TRUE");
          return true;
        }
        return false;
      }
      const allUnified = Object.values(state.places).every((p) => p.owner === pf);
      if (allUnified && !state.flags.provisionalEndingShown) {
        state.flags.provisionalEndingPending = true;
        return false;
      }
      return false;
    }

    // シナリオ1（historical）専用：先島決起後の勝利判定（宮古・八重山の両拠点を制圧・帰順！）
    if (state.mode === "historical" && state.flags.sakishimaAppeared) {
      const remainSakishima = Object.values(state.places).filter((p) => p.owner === "akahachi" || p.owner === "miyako");
      if (remainSakishima.length === 0) {
        if (state.factions.akahachi) state.factions.akahachi.alive = false;
        if (state.factions.miyako) state.factions.miyako.alive = false;
        addTimeline(state, "🌟 宮古・八重山まで全琉球を統一！", "先島諸島との決戦を越え、沖縄本島・宮古・八重山を一つに結ぶ！");
        setEnding(state, rawData, "ED_SAKISHIMA_TRUE");
        return true;
      }
      return false;
    }

    const req = rawData.gameDesign.scenario.victory.requiredPlaceIds;
    if (req.every((id) => state.places[id]?.owner === pf)) {
      if (state.mode === "historical" && !state.flags.sakishimaAppeared && !state.flags.provisionalEndingShown) {
        state.flags.provisionalEndingPending = true;
        return false;
      }
      const hasNorthernPact = state.flags.firstAjiPactDone || getNorthernAlliedAjiCount(state) >= 1;
      setEnding(state, rawData, hasNorthernPact ? "ED_UNIFIED_TRUE" : "ED_UNIFIED_FORCE");
      return true;
    }
    return false;
  }

  function evaluateFinalEnding(state, rawData) {
    if (checkImmediateEnding(state, rawData)) return;
    if (state.mode === "gosamaru_amawari") {
      setEnding(state, rawData, "ED_S2_TIMEOUT");
      return;
    }
    if (state.mode === "shoshin") {
      setEnding(state, rawData, "ED_S3_TIMEOUT");
      return;
    }
    if (state.flags.satsumaInvaded) {
      setEnding(state, rawData, "ED_SATSUMA_DEFEAT");
      return;
    }
    if (state.mode === "grand") {
      setEnding(state, rawData, "ED_GRAND_TIMEOUT");
      return;
    }
    if (state.flags.akahachiInvaded || state.flags.sakishimaAppeared) {
      setEnding(state, rawData, "ED_AKAHACHI_DEFEAT");
      return;
    }
    if (state.places.nakijin?.owner === "chuzan" && state.places.shimajiri?.owner !== "chuzan") setEnding(state, rawData, "ED_SANNAN_SURVIVED");
    else setEnding(state, rawData, "ED_SANHOKU_SURVIVED");
  }

  function saveState(state) {
    try { if (typeof localStorage !== "undefined") localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (_) {}
  }
  function loadState() {
    try {
      if (typeof localStorage !== "undefined") {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const p = JSON.parse(raw);
        if (p.schemaVersion === 6) {
          const ti = getTacticsItems();
          if (ti && typeof ti.ensureInventory === "function") ti.ensureInventory(p);
          return p;
        }
        return null;
      }
    } catch (_) {}
    return null;
  }

  return {
    CARD_META,
    DIPLO_CARDS,
    TRADE_CARDS,
    getEffStats,
    getPlayerFactionId,
    isRemovedLandEdge,
    turnToCalendar,
    getDeadlineCalendar,
    buildIndexes,
    createInitialState,
    getFactionOfficers,
    getPlaceOfficers,
    isWorldHeritageUnlocked,
    getWorldHeritageStatus,
    checkWorldHeritageUnlocks,
    getOracleCost,
    getPlaceIncome,
    getFactionIncome,
    hasPassageThrough,
    getReachableOwnedPlaces,
    getAttackSources,
    isSeaRoute,
    calcMarchAttrition,
    isInTruce,
    getNorthernAlliedAjiCount,
    evaluateBattle,
    createBattleSession,
    createDefenseBattleSession,
    playBattleRound,
    finalizeBattleSession,
    previewRecruitRate,
    resolveCaptureDecision,
    cmdAttackAuto,
    consultOracle,
    redeploy,
    cmdDevelop,
    cmdRecruit,
    cmdFortify,
    previewNegotiateAji,
    cmdNegotiateAji,
    getTradeVoyageRisk,
    cmdForeignTrade,
    previewTruceRate,
    cmdTruce,
    canVassalize,
    ALL_BATTLE_CARDS,
    createDiploSession,
    probeDiploOpponent,
    applyDiploConcession,
    playDiploRound,
    finalizeDiploSession,
    createTradeSession,
    playTradeRound,
    finalizeTradeSession,
    previewSchemeRate,
    cmdScheme,
    runPlayerAutoStep,
    runPlayerAutoTurn,
    endTurn,
    resolveEventChoice,
    triggerSakishimaUprising,
    triggerSatsumaInvasion,
    triggerAkahachiInvasion: triggerSakishimaUprising,
    getClearedScenarios,
    getScenarioUnlockStatus,
    markScenarioCleared,
    resetClearedScenarios,
    hasClearedBefore,
    saveState,
    loadState
  };
});
