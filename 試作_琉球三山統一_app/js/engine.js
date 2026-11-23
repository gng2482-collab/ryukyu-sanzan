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

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function turnToCalendar(turn) {
    const year = 1415 + Math.floor(turn / 2);
    const season = turn % 2 === 1 ? "秋" : "春";
    return { year, season, label: `${year}年 ${season}` };
  }

  function buildIndexes(rawData) {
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
    for (const [a, b] of rawData.gameDesign.scenario.edges) {
      if (adj[a] && adj[b]) {
        adj[a].push(b);
        adj[b].push(a);
      }
    }
    for (const [a, b] of rawData.gameDesign.scenario.seaEdges || []) {
      if (adj[a] && adj[b]) {
        adj[a].push(b);
        adj[b].push(a);
        seaAdj[a].push(b);
        seaAdj[b].push(a);
      }
    }

    return { peopleById, placesById, factionsById, sourcesById, titleHoldersById, adj, seaAdj };
  }

  function createInitialState(rawData, options = {}) {
    const mode = options.mode === "allstar" ? "allstar" : "historical";
    const sc = rawData.gameDesign.scenario;
    const idx = buildIndexes(rawData);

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

    const openingTalk =
      mode === "allstar"
        ? "時空を超えて琉球の英雄・女傑たちが集ったぞ！百度踏揚・オギヤカ・尚真・鬼大城と共に、阿麻和利や攀安知ら群雄と覇を競おう！"
        : sc.dialogues?.hashi?.opening || "三山統一の歩みを始めよう！";

    return {
      schemaVersion: 6,
      mode,
      turn: 1,
      maxTurns: sc.turnConfig.maxTurns,
      actionsLeft: mode === "allstar" ? 3 : sc.turnConfig.actionsPerTurn,
      actionsPerTurn: mode === "allstar" ? 3 : sc.turnConfig.actionsPerTurn,
      autoRedeployDoneTurn: 0,
      startedAtMs: Date.now(),
      finishedAtMs: null,
      selectedPlaceId: "nago",
      guideDismissed: false,
      factions,
      places,
      officers,
      aji,
      oracle: {
        usedThisTurn: false,
        battleForesight: null, // "charge" | "defend" | "trick" (次の合戦の第1手を予知)
        schemeBonus: 0,
        tradeBoost: false,
        lastMessage: null
      },
      flags: {
        hashiKing: false,
        investitureDone: false,
        chuAppointedWarden: false,
        chuEventDone: mode === "allstar",
        kaikiJoined: mode === "allstar",
        firstAjiPactDone: false,
        nakijinConquered: false,
        nakijinUsedScheme: false,
        ryutanDone: false,
        siamBoosted: false,
        akahachiInvaded: false,
        akahachiGraceTurn: null,
        mainIslandUnifiedTurn: null,
        weaponBoost: false,
        bookBoost: false,
        shuriCompleted: false,
        whNotified: []
      },
      usedDramaIds: [],
      statsLog: {
        battlesWon: 0,
        battlesLost: 0,
        mingMissions: 0,
        siamMissions: 0,
        tradeSuccessCount: 0,
        tradeGreatCount: 0,
        schemesSucceeded: 0,
        officersRecruited: 0,
        officersExecuted: 0,
        officersLost: 0
      },
      unlockedPeople: Array.from(unlockedPeople),
      lastSpeech: {
        speakerId: "hashi",
        speakerName: "尚巴志",
        speakerTitle: "中山世子",
        text: openingTalk
      },
      playerTimeline: [
        {
          turn: 1,
          label: "1415年 秋",
          title: mode === "allstar" ? "琉球群雄集結" : "三山並立の最終局面",
          detail:
            mode === "allstar"
              ? "時代を超えた琉球の英雄・女傑が集い、統一を懸けた戦いが始まる。"
              : "父・尚思紹が中山王を務める中、世子・尚巴志として三山統一への歩みを始める。"
        }
      ],
      newsLog: [
        mode === "allstar"
          ? "🌟 群雄集結モード開幕！時代を超えた琉球の英傑たちが集結した。"
          : "1415年 秋：三山統一への歩みが始まる。"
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
    const cal = turnToCalendar(state.turn);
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
    const ch = state.factions?.chuzan;
    switch (whId) {
      case "wh_shuri":      return state.places.shuri?.owner === "chuzan";
      case "wh_nakijin":    return state.places.nakijin?.owner === "chuzan";
      case "wh_zakimi":     return state.places.zakimi?.owner === "chuzan";
      case "wh_katsuren":   return state.places.katsuren?.owner === "chuzan" || !!state.aji?.katsuren?.alliedWithChuzan;
      case "wh_nakagusuku": return state.places.nakagusuku?.owner === "chuzan";
      case "wh_sefa":       return state.places.sashiki?.owner === "chuzan";
      case "wh_sonohyan":   return state.places.shuri?.owner === "chuzan" && (ch?.prestige || 0) >= 60;
      case "wh_tamaudun":   return !!state.flags?.hashiKing || (ch?.prestige || 0) >= 78 || (state.officers?.shoshin?.faction === "chuzan" && state.officers?.shoshin?.active);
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
    if (pl.owner === factionId) return true;
    if (factionId === "chuzan" && state.aji[pl.owner]) {
      const ajiObj = state.aji[pl.owner];
      return !ajiObj.conquered && ajiObj.friendship.chuzan >= ajiObj.passageThreshold;
    }
    return false;
  }

  function getReachableOwnedPlaces(state, rawData, fromPlaceId, factionId) {
    const idx = buildIndexes(rawData);
    const visited = new Set([fromPlaceId]);
    const queue = [fromPlaceId];
    const result = [];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nxt of idx.adj[cur] || []) {
        if (visited.has(nxt)) continue;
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
    const idx = buildIndexes(rawData);
    const sources = new Set();
    const visited = new Set([targetPlaceId]);
    const queue = [];

    for (const nb of idx.adj[targetPlaceId] || []) {
      if (state.places[nb].owner === attackerFactionId) sources.add(nb);
      else if (hasPassageThrough(state, nb, attackerFactionId)) {
        visited.add(nb);
        queue.push(nb);
      }
    }
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nb of idx.adj[cur] || []) {
        if (visited.has(nb)) continue;
        if (state.places[nb].owner === attackerFactionId) sources.add(nb);
        else if (hasPassageThrough(state, nb, attackerFactionId)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    return Array.from(sources);
  }

  function isSeaRoute(rawData, srcId, tgtId) {
    const idx = buildIndexes(rawData);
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
      if (isSeaRoute(rawData, sid, targetPlaceId)) hasSea = true;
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
      atkFactor =
        rules.leaderBase +
        (atkLeader.stats.leadership * rules.leaderLeadershipWeight +
          atkLeader.stats.valor * rules.leaderValorWeight) /
          rules.leaderDivisor;
      if (atkLeader.id === "oniufugusuku") atkFactor += 0.06;
    }
    if (atkDeputy) {
      atkFactor +=
        (atkDeputy.stats.leadership * rules.deputyLeadershipWeight +
          atkDeputy.stats.valor * rules.deputyValorWeight) /
        rules.deputyDivisor;
    }
    if (attackerFaction === "chuzan" && state.flags?.weaponBoost) {
      atkFactor += 0.12;
    }
    atkFactor = Math.min(atkFactor, 1.44);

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
      : defenderFaction === "akahachi"
      ? 1.18
      : rules.noOfficerFactor;
    if (defLeader) {
      defFactor =
        rules.leaderBase +
        (defLeader.stats.leadership * rules.leaderLeadershipWeight +
          defLeader.stats.valor * rules.leaderValorWeight) /
          rules.leaderDivisor;
      if (defLeader.id === "hananchi" && targetPlaceId === "nakijin") defFactor += 0.04;
      if (defLeader.id === "oyake_akahachi") defFactor += 0.14;
    }
    if (defDeputy) {
      defFactor +=
        (defDeputy.stats.leadership * rules.deputyLeadershipWeight +
          defDeputy.stats.valor * rules.deputyValorWeight) /
        rules.deputyDivisor;
      if (defDeputy.id === "honbu") defFactor += 0.03;
    }
    defFactor = Math.min(defFactor, defLeader?.id === "oyake_akahachi" ? 1.48 : 1.32);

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
    if (attackerFaction === "chuzan" && state.flags?.weaponBoost) {
      notes.push("⚔️ 室町交易・和刀の調達（中山軍 戦闘力 +0.12！）");
    }

    if (defLeader?.id === "oyake_akahachi") {
      notes.push("🔥 八重山の覇王・オヤケアカハチの威圧（戦闘力 +0.14・特別5合死闘！）");
    } else if (defenderFaction === "akahachi") {
      notes.push("🔥 八重山大艦隊の精鋭守備隊（強固な戦闘力 ×1.18）");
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
    if (honbuInsideActive) {
      effDefenseMult -= 0.38;
      effDefTroops = Math.floor(target.troops * 0.78);
      notes.push("🔥 本部平原の内応（城門開門・副将離脱・守り -0.38・守備兵 -22%）");
    } else if (sannanUnrestActive) {
      effDefenseMult -= 0.28;
      effDefTroops = Math.floor(target.troops * 0.84);
      notes.push("🔥 南山の人心動揺（守り -0.28・守備兵 -16%）");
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
        : defenderFaction === "akahachi"
        ? "oyake_akahachi"
        : defenderFaction === "sanhoku"
        ? "hananchi"
        : "taromai",
      defLeaderName: defLeader
        ? defLeader.name
        : state.aji[defenderFaction]?.name || (defenderFaction === "akahachi" ? "八重山先鋒将" : "城代"),
      defDeputyId: defDeputy ? defDeputy.id : null,
      defDeputyName: defDeputy ? defDeputy.name : null,
      defLeaderObj: defLeader,
      notes
    };
  }

  // ==================== 3合インタラクティブ・カード（じゃんけん）合戦 ====================
  const CARD_META = {
    charge: { id: "charge", name: "⚔️ 突撃", beats: "trick", loses: "defend", desc: "奇策に強い！勢いで敵陣を突き崩す" },
    defend: { id: "defend", name: "🛡️ 堅守・包囲", beats: "charge", loses: "trick", desc: "突撃に強い！受け止めて反撃する" },
    trick:  { id: "trick",  name: "💡 奇襲・計略", beats: "defend", loses: "charge", desc: "堅守に強い！石垣や陣形の死角を突く" }
  };

  function pickEnemyCard(defLeaderId, roundNum, rng, forcedFirstCard = null) {
    if (roundNum === 1 && forcedFirstCard) return forcedFirstCard;
    const r = rng();
    // 武将の個性による出し手の偏り（読み合いが楽しい！）
    if (defLeaderId === "hananchi" || defLeaderId === "honbu" || defLeaderId === "oyake_akahachi") {
      return r < 0.50 ? "charge" : r < 0.78 ? "defend" : "trick";
    }
    if (defLeaderId === "taromai" || defLeaderId === "jana_rizan" || defLeaderId === "amawari") {
      return r < 0.45 ? "trick" : r < 0.80 ? "defend" : "charge";
    }
    return r < 0.48 ? "defend" : r < 0.76 ? "charge" : "trick";
  }

  function createBattleSession(state, rawData, params, rng = Math.random) {
    const {
      attackerFaction = "chuzan",
      targetPlaceId,
      sourcePlaceIds,
      troopsBySource,
      leaderId,
      deputyId
    } = params;

    const fac = state.factions[attackerFaction];
    const target = state.places[targetPlaceId];
    const defenderFaction = target.owner;

    if (attackerFaction === "chuzan" && state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (defenderFaction === attackerFaction) return { ok: false, error: "自領へは出陣できません。" };
    if (isInTruce(state, attackerFaction, defenderFaction)) return { ok: false, error: "停戦中です。" };

    const leader = leaderId ? state.officers[leaderId] : null;
    const deputy = deputyId && deputyId !== leaderId ? state.officers[deputyId] : null;
    if (attackerFaction === "chuzan") {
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
    const isPlayerDefense = !!(params.isPlayerDefense || (attackerFaction !== "chuzan" && defenderFaction === "chuzan" && params.playerControlled));
    let foresightCard = null;
    if ((attackerFaction === "chuzan" || isPlayerDefense) && state.oracle.battleForesight) {
      foresightCard = state.oracle.battleForesight;
      state.oracle.battleForesight = null;
    }

    const defOfficersNow = getPlaceOfficers(state, targetPlaceId);
    const defLeaderObj = defOfficersNow[0] || null;
    const isBossBattle =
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
      round: 0,
      maxRounds: isBossBattle ? 5 : 3,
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
    session.round += 1;

    const isTrump = playerCard === "trump" && !session.trumpUsed;
    if (isTrump) session.trumpUsed = true;
    const effCard = CARD_META[playerCard] ? playerCard : "charge";

    const aiLeaderId = session.isPlayerDefense ? session.leaderId : session.evalRes.defLeaderId;
    const enemyCard = pickEnemyCard(aiLeaderId, session.round, rng, session.foresightCard);

    // じゃんけん判定（プレイヤー視点）
    let matchup = "draw"; // "win" | "lose" | "draw" | "trump"
    if (isTrump) {
      matchup = "trump";
    } else if (CARD_META[effCard]?.beats === enemyCard) {
      matchup = "win";
    } else if (CARD_META[effCard]?.loses === enemyCard) {
      matchup = "lose";
    }

    const atkCrit = rng() < (session.isPlayerDefense ? (session.isBossBattle ? 0.22 : 0.12) : 0.16);
    const defCrit = rng() < (session.isPlayerDefense ? 0.16 : (session.isBossBattle ? 0.24 : 0.11));
    const bossBurst = !!(session.isBossBattle && session.round === 3);
    const atkRand = (0.90 + rng() * 0.22) * (atkCrit ? 1.28 : 1.0);
    const defRand = (0.90 + rng() * 0.20) * (defCrit ? 1.24 : 1.0);

    let atkMult = 1.0, defMult = 1.0;
    if (session.isPlayerDefense) {
      // 防衛戦：プレイヤーが守備側！相性勝ち・切り札で守備側が大幅強化！
      if (matchup === "trump") { defMult = 1.52; atkMult = 0.65; }
      else if (matchup === "win") { defMult = 1.38; atkMult = 0.72; }
      else if (matchup === "lose") { defMult = 0.75; atkMult = 1.28; }
      if (bossBurst) atkMult *= 1.22;
    } else {
      if (matchup === "trump") { atkMult = 1.52; defMult = 0.65; }
      else if (matchup === "win") { atkMult = 1.38; defMult = 0.72; }
      else if (matchup === "lose") { atkMult = 0.75; defMult = 1.28; }
      if (bossBurst) defMult *= 1.24;
    }

    const effAtkPower = (session.atkTroops + session.reinforcementTroops * 0.85) * session.evalRes.atkFactor * atkMult * atkRand;
    const effDefPower = Math.max(40, session.defTroops) * session.evalRes.defFactor * session.evalRes.effDefenseMult * defMult * defRand;

    const ratio = effAtkPower / Math.max(1, effDefPower);
    const defDmgCoeff = session.isBossBattle ? 0.21 : 0.28;
    const atkDmgCoeff = session.isBossBattle ? 0.16 : 0.18;
    const defDmg = Math.min(session.defTroops, Math.max(35, Math.round(session.initDefTroops * defDmgCoeff * clamp(ratio, 0.45, 2.2))));
    const atkDmg = Math.min(session.atkTroops, Math.max(25, Math.round(session.initAtkTroops * atkDmgCoeff * clamp(1 / Math.max(0.35, ratio), 0.40, 2.1))));

    session.defTroops = Math.max(0, session.defTroops - defDmg);
    session.atkTroops = Math.max(0, session.atkTroops - atkDmg);

    session.atkScore += effAtkPower;
    session.defScore += effDefPower;

    const roundEntry = {
      round: session.round,
      playerCard: isTrump ? `🌟 ${session.trump.name}` : CARD_META[effCard].name,
      enemyCard: bossBurst ? `🔥 八重山の烈火（${CARD_META[enemyCard].name}）` : CARD_META[enemyCard].name,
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
    const pres = state.factions.chuzan.prestige || 50;
    const tamaudunBonus = isWorldHeritageUnlocked(state, "wh_tamaudun") ? 12 : 0;
    if (o.originalFaction === "chuzan") return Math.min(96, 90 + Math.floor(tamaudunBonus / 2));
    if (o.id === "oyake_akahachi") return Math.round(clamp(20 + (pres - 50) * 0.28 + tamaudunBonus, 18, 48));
    if (o.id === "hananchi" || o.id === "taromai") return Math.round(clamp(38 + (pres - 50) * 0.36 + tamaudunBonus, 26, 78));
    if (["honbu", "amawari", "nakasone", "jana_rizan"].includes(o.id)) {
      return Math.round(clamp(62 + (pres - 50) * 0.40 + tamaudunBonus, 46, 94));
    }
    return Math.round(clamp(56 + (pres - 50) * 0.35 + tamaudunBonus, 35, 92));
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
    const ch = state.factions.chuzan;

    if (decision === "recruit") {
      if (cap.recruitTried) return { ok: false, error: "すでに登用を断られています。解放か斬首を選んでください。" };
      cap.recruitTried = true;
      const rate = previewRecruitRate(state, officerId);
      const ok = rng() * 100 < rate;
      if (ok) {
        state.pendingCaptures.splice(idx, 1);
        o.faction = "chuzan";
        o.active = true;
        o.dead = false;
        o.retired = false;
        o.capturedBy = null;
        o.acted = true;
        o.placeId = state.places[cap.targetPlaceId]?.owner === "chuzan" ? cap.targetPlaceId : "shuri";
        unlockPerson(state, o.id);
        state.statsLog.officersRecruited = (state.statsLog.officersRecruited || 0) + 1;
        setSpeech(state, o.id, o.name, o.title, `見事な器量よ…この${o.name}、今日より中山のために剣を振るおう！`);
        const msg = `🤝 登用成功！捕虜の${o.name}が中山軍に仲間入りした！`;
        addNews(state, msg);
        addTimeline(state, `${o.name}を登用`, `合戦で捕縛した${o.name}を説得し、中山軍へ迎える。`);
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
      const msg = `🕊️ ${o.name}を解放した！（仁君の評判で威信 +6・全按司友好 +6）`;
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
    const captorName = state.factions[captorFactionId]?.shortName || "敵軍";

    // 主人公・尚巴志は処断されず必ず包囲を突破して生還（ゲーム進行保護）
    if (officer.id === "hashi") {
      officer.placeId = "shuri";
      const msg = `💨 尚巴志は${captorName}の包囲網を単騎突破し、辛くも首里へ生還した！`;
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

    const fac = state.factions[session.attackerFaction];
    const target = state.places[session.targetPlaceId];
    const defenderFaction = session.defenderFaction;
    const leader = session.leaderId ? state.officers[session.leaderId] : null;
    const deputy = session.deputyId ? state.officers[session.deputyId] : null;

    const atkLostTotal = Math.max(0, session.initAtkTroops + session.evalRes.marchLost - session.atkTroops);
    const defLostTotal = Math.max(0, session.initDefTroops - session.defTroops);

    if (session.attackerFaction === "chuzan" && state.flags?.weaponBoost) {
      state.flags.weaponBoost = false;
    }

    function pushCapturedOfficer(o, fromFacId, placeObj) {
      o.active = false;
      o.placeId = null;
      o.capturedBy = "chuzan";
      if (!state.pendingCaptures) state.pendingCaptures = [];
      const quotes = {
        hananchi: "くそっ…この北山王・攀安知を捕らえるとは！首を刎ねるなり好きにせよ！",
        taromai: "南山の誇りは消えぬ…だが、そなたの器量、見届けさせてもらおう。",
        honbu: "運が尽きたか…腕前は見事だった。俺をどうする気だ？",
        amawari: "ははっ、肝高の男たるもの見苦しく命乞いはせぬ！さあ、どうする？",
        oyake_akahachi: "ぐおおっ…八重山の覇王たる俺を追い詰めるとはな！面白え奴だ！"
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
        if (session.attackerFaction === "chuzan") {
          const capProb = o.id === "oyake_akahachi" ? 1.0 : otherDefPlaces.length === 0 ? 0.85 : 0.48;
          if (rng() < capProb) {
            pushCapturedOfficer(o, defenderFaction, target);
          } else if (otherDefPlaces.length > 0) {
            o.placeId = otherDefPlaces[0].id;
            addNews(state, `💨 ${o.name}は${otherDefPlaces[0].name}へ脱出した。`);
          } else {
            o.active = false;
            o.placeId = null;
          }
        } else if (defenderFaction === "chuzan") {
          if (!chuzanCapturedOnce && rng() < 0.42) {
            chuzanCapturedOnce = true;
            handleEnemyCaptureOfChuzanOfficer(state, o, session.attackerFaction, session.targetPlaceId, rng);
          } else if (otherDefPlaces.length > 0) {
            o.placeId = state.places.shuri.owner === "chuzan" ? "shuri" : otherDefPlaces[0].id;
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
      if (session.attackerFaction === "chuzan") {
        state.statsLog.battlesWon += 1;
        if (leader) {
          setSpeech(state, leader.id, leader.name, leader.title, rawData.gameDesign.scenario.dialogues?.[leader.id]?.victory || `${target.name}を落としたぞ！勝どきを上げよ！`);
        }
      } else if (defenderFaction === "chuzan") {
        state.statsLog.battlesLost += 1;
      }
      addNews(state, `${fac.shortName}軍が${target.name}を占領！（自軍損害${atkLostTotal}）`);

      if (session.attackerFaction === "chuzan" && session.targetPlaceId === "nakijin" && !state.flags.nakijinConquered) {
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
      if (session.attackerFaction === "chuzan" && session.targetPlaceId === "tomigusuku") addTimeline(state, "豊見城跡を占領", "南山の西の前衛・豊見城を制圧。");
      if (session.attackerFaction === "chuzan" && session.targetPlaceId === "itokazu") addTimeline(state, "糸数城跡を占領", "南部最大級の山城・糸数城を制圧。");
      if (session.attackerFaction === "chuzan" && session.targetPlaceId === "shimajiri") addTimeline(state, "島尻大里城跡（南山城）を攻略", "南山の本拠・島尻大里城（南山城跡）を制圧。");
    } else {
      state.places[session.usedSources[0]].troops += Math.max(0, session.atkTroops);
      target.troops = Math.max(1, session.defTroops);
      fac.prestige = clamp(fac.prestige - 5, 0, 100);
      if (session.attackerFaction === "chuzan") {
        state.statsLog.battlesLost += 1;
        if (leader) {
          setSpeech(state, leader.id, leader.name, leader.title, rawData.gameDesign.scenario.dialogues?.[leader.id]?.defeat || `${target.name}の守りは堅い！態勢を立て直そう。`);
        }
        const candidates = [deputy, leader].filter((o) => o && o.active && !o.dead);
        if (candidates.length > 0 && rng() < 0.34) {
          const unlucky = candidates[0];
          handleEnemyCaptureOfChuzanOfficer(state, unlucky, defenderFaction, session.targetPlaceId, rng);
        }
      } else if (defenderFaction === "chuzan") {
        // 中山が防衛戦に勝利して敵を撃退！
        state.statsLog.battlesWon += 1;
        state.factions.chuzan.prestige = clamp(state.factions.chuzan.prestige + 4, 0, 100);
        const defOff = getPlaceOfficers(state, session.targetPlaceId)[0];
        setSpeech(state, defOff?.id || "hashi", defOff?.name || "守備隊", defOff?.title || "中山守備軍", `${target.name}を守り抜いたぞ！敵軍は総崩れだ！`);
        if (leader && leader.faction === session.attackerFaction && leader.active && !leader.dead && rng() < 0.45) {
          pushCapturedOfficer(leader, session.attackerFaction, target);
        }
      }
      addNews(state, `${target.name}の合戦：${fac.shortName}軍は撃退された（攻撃-${atkLostTotal} / 防衛-${defLostTotal}）`);
    }

    if (session.attackerFaction === "chuzan") {
      consumeAction(state, session.leaderId);
      if (deputy) deputy.acted = true;
    }

    checkWorldHeritageUnlocks(state, rawData);
    checkImmediateEnding(state, rawData);
    return session;
  }

  // オート合戦（AIやお任せプレイ・早送り用）
  function cmdAttackAuto(state, rawData, params, rng = Math.random) {
    const sess = createBattleSession(state, rawData, params, rng);
    if (!sess.ok) return sess;
    const cards = ["charge", "defend", "trick"];
    while (!sess.finished) {
      let pick = cards[Math.floor(rng() * 3)];
      if (sess.round === 0 && sess.foresightCard) {
        // 予知があれば確実に勝てる手を選ぶ！
        pick = Object.values(CARD_META).find((c) => c.beats === sess.foresightCard)?.id || "charge";
      } else if (sess.round === 1 && !sess.trumpUsed && sess.attackerFaction === "chuzan") {
        pick = "trump"; // 第2合で切り札を切る！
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
    const ch = state.factions.chuzan;
    const cost = getOracleCost(state);
    if (state.oracle.usedThisTurn) return { ok: false, error: "今期はすでに御願（お告げ）を授かっています。" };
    if (ch.gold < cost) return { ok: false, error: `御願のお供え（資金${cost}）が足りません。` };

    ch.gold -= cost;
    state.oracle.usedThisTurn = true;
    const roll = rng();
    let msg = "";
    if (roll < 0.36) {
      const cards = ["charge", "defend", "trick"];
      const seen = cards[Math.floor(rng() * 3)];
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
    return { ok: true, message: msg };
  }

  // ==================== 各種コマンド ====================
  function redeploy(state, rawData, { fromPlaceId, toPlaceId, troops, officerIds }) {
    const from = state.places[fromPlaceId];
    const to = state.places[toPlaceId];
    if (!from || !to || from.owner !== "chuzan" || to.owner !== "chuzan" || fromPlaceId === toPlaceId) {
      return { ok: false, error: "移動元の自領拠点を確認してください。" };
    }
    const reachable = getReachableOwnedPlaces(state, rawData, fromPlaceId, "chuzan");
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
      if (o && o.faction === "chuzan" && o.active && !o.retired && o.placeId === fromPlaceId) {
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
    return { ok: true, fromPlaceId, toPlaceId, moveAmt, message: `${to.name}へ${parts.join("と")}を移動しました（無料）。` };
  }

  function consumeAction(state, officerId) {
    state.actionsLeft = Math.max(0, state.actionsLeft - 1);
    if (officerId && state.officers[officerId]) state.officers[officerId].acted = true;
  }

  function cmdDevelop(state, rawData, placeId, officerId) {
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions.chuzan;
    const pl = state.places[placeId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!pl || pl.owner !== "chuzan" || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.gold < cmd.developGold) return { ok: false, error: `資金が足りません（必要：${cmd.developGold}）。` };
    if (pl.development >= 100) return { ok: false, error: "発展は最大です。" };

    fac.gold -= cmd.developGold;
    let gain = 8 + Math.floor(off.stats.governance / 10);
    if (off.id === "kaiki") gain += 4;
    if (off.id === "ogiyaka") gain += 5;
    const before = pl.development;
    pl.development = clamp(pl.development + gain, 0, 100);
    consumeAction(state, officerId);

    setSpeech(state, off.id, off.name, off.title, rawData.gameDesign.scenario.dialogues?.[off.id]?.develop || `${pl.name}の暮らしが豊かになってきたぞ！`);
    const msg = `${off.name}が${pl.name}を開発！（発展 +${pl.development - before}）`;
    addNews(state, msg);
    return { ok: true, gain: pl.development - before, message: msg };
  }

  function cmdRecruit(state, rawData, placeId, officerId) {
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions.chuzan;
    const pl = state.places[placeId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!pl || pl.owner !== "chuzan" || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.gold < cmd.recruitGold || fac.food < cmd.recruitFood) return { ok: false, error: "資源が足りません。" };
    if (pl.troops >= cmd.maxTroopsPerPlace) return { ok: false, error: "兵力は上限です。" };

    fac.gold -= cmd.recruitGold;
    fac.food -= cmd.recruitFood;
    const gain = 200 + off.stats.leadership * 2;
    const before = pl.troops;
    pl.troops = clamp(pl.troops + gain, 0, cmd.maxTroopsPerPlace);
    consumeAction(state, officerId);

    setSpeech(state, off.id, off.name, off.title, `${pl.name}に精鋭が集結したぞ！いつでも出陣できる！`);
    const msg = `${off.name}が${pl.name}で徴兵！（兵力 +${pl.troops - before}）`;
    addNews(state, msg);
    return { ok: true, gain: pl.troops - before, message: msg };
  }

  function cmdFortify(state, rawData, placeId, officerId) {
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions.chuzan;
    const pl = state.places[placeId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!pl || pl.owner !== "chuzan" || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.gold < cmd.fortifyGold) return { ok: false, error: "資金が足りません。" };

    fac.gold -= cmd.fortifyGold;
    let gain = 6 + Math.floor(off.stats.governance / 12);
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
    if (!state || state.flags.shuriCompleted) return false;
    const shuri = state.places?.shuri;
    if (!shuri || shuri.owner !== "chuzan" || shuri.defense < 95) return false;
    state.flags.shuriCompleted = true;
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
    let gain = 14 + Math.floor(off.stats.diplomacy / 6) + Math.floor(fac.prestige / 20);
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

  function cmdForeignTrade(state, rawData, partnerId, officerId) {
    const trades = rawData.gameDesign.scenario.rules.foreignTrade;
    const trade = trades[partnerId];
    const fac = state.factions.chuzan;
    const off = state.officers[officerId];
    const cal = turnToCalendar(state.turn);

    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (state.places.naha.owner !== "chuzan") return { ok: false, error: "那覇津（浮島）が必要です。" };
    if (!trade || !off || off.acted || !off.active) return { ok: false, error: "条件を確認してください。" };
    if (fac.tradeCooldowns[partnerId] > 0) return { ok: false, error: `あと${fac.tradeCooldowns[partnerId]}期必要です。` };
    if (partnerId === "siam" && cal.year < trade.unlockYear && fac.prestige < trade.unlockPrestige) {
      return { ok: false, error: "暹羅交易の開放条件を満たしていません。" };
    }
    if (fac.gold < trade.costGold) return { ok: false, error: "資金が足りません。" };

    fac.gold -= trade.costGold;
    fac.tradeCooldowns[partnerId] = trade.cooldownTurns;

    let mult = 1.0;
    if (off.id === "shisho") mult = 1.15;
    if (off.id === "kaiki" && (partnerId === "ming" || partnerId === "siam")) mult = 1.25;
    if (state.oracle.tradeBoost) { mult += 0.2; state.oracle.tradeBoost = false; }

    let rewardGold = Math.round(trade.rewardGold * mult);
    if (partnerId === "siam" && state.flags.siamBoosted) rewardGold += 40;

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
      partnerId, name: trade.name, rewardGold, rewardFood: trade.rewardFood, rewardPrestige: trade.rewardPrestige, grantsGift: !!trade.grantsGift, envoyId
    });
    consumeAction(state, officerId);

    setSpeech(state, off.id, off.name, off.title, rawData.gameDesign.scenario.dialogues?.[off.id]?.trade || `那覇津より「${trade.name}」の進貢船が出航したぞ！`);
    const msg = `${off.name}が那覇津から「${trade.name}」を出航！`;
    addNews(state, msg);

    if (partnerId === "ming" && cal.year >= 1418 && !state.flags.kaikiJoined) {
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

    if (partnerId === "ming" && cal.year >= 1425 && state.flags.hashiKing && !state.flags.investitureDone) {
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

  function pickDiploOpponentCard(kind, targetId, rng) {
    const r = rng();
    if (kind === "truce") {
      if (targetId === "sanhoku") return r < 0.52 ? "pressure" : r < 0.78 ? "courtesy" : "profit";
      return r < 0.48 ? "profit" : r < 0.80 ? "courtesy" : "pressure"; // 南山・他魯毎は実利・礼節巧者
    }
    if (targetId === "katsuren") return r < 0.50 ? "profit" : r < 0.78 ? "pressure" : "courtesy";
    if (targetId === "nago" || targetId === "haneji") return r < 0.50 ? "courtesy" : r < 0.78 ? "profit" : "pressure";
    return r < 0.42 ? "pressure" : r < 0.72 ? "courtesy" : "profit";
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
    // 約72%で本当の傾向を示唆、28%で揺さぶり
    const shownId = rng() < 0.72 ? cardId : allIds[Math.floor(rng() * allIds.length)];
    const shown = cards[shownId];
    const counter = Object.values(cards).find((c) => c.beats === shownId);
    const hints = {
      courtesy:  "相手は格式や大義名分を重んじている気配だ…",
      profit:    "相手の視線は交易の利や見返りに向いているようだ…",
      pressure:  "相手は強気な態度でこちらの覚悟を試している…",
      etiquette: "相手方は朝貢の礼法と威厳を厳しく見定めている…",
      treasure:  "相手方の目利きは珍しい産物・香木に惹かれている…",
      haggle:    "相手商人は強気に値踏みし、相場を揺さぶってきそうだ…"
    };
    return {
      text: `${hints[shownId]}（${shown.icon}${shown.name}の気配 → ${counter ? counter.icon + counter.name : ""}が有利）`,
      suggestedCounter: counter?.id || null
    };
  }

  function createDiploSession(state, rawData, { kind, targetId, officerId, withGift = true }, rng = Math.random) {
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions.chuzan;
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (!off || off.acted || !off.active) return { ok: false, error: "行動可能な武将を選んでください。" };

    let cost = 0, targetName = "", opponentPortrait = "aji", opponentTitle = "地域の按司";
    if (kind === "aji") {
      const ajiObj = state.aji[targetId];
      if (!ajiObj || ajiObj.conquered) return { ok: false, error: "交渉対象を確認してください。" };
      cost = withGift ? cmd.negotiateGold : 0;
      targetName = ajiObj.name;
      opponentPortrait = targetId === "katsuren" && state.mode === "allstar" ? "amawari" : "aji";
      opponentTitle = targetId === "katsuren" && state.mode === "allstar" ? "勝連按司・阿麻和利" : ajiObj.name;
    } else if (kind === "truce") {
      if (targetId === "akahachi") return { ok: false, error: "オヤケアカハチ大艦隊は停戦に応じません。" };
      if (isInTruce(state, "chuzan", targetId)) return { ok: false, error: "すでに停戦中です。" };
      cost = cmd.truceGold;
      targetName = state.factions[targetId]?.shortName || targetId;
      opponentPortrait = targetId === "sannan" ? "taromai" : "hananchi";
      opponentTitle = targetId === "sannan" ? "山南王・他魯毎" : "山北王・攀安知";
    } else {
      return { ok: false, error: "不明な外交種別です。" };
    }
    if (fac.gold < cost) return { ok: false, error: `資金が足りません（必要：${cost}）。` };

    fac.gold -= cost;
    const shikinaBonus = isWorldHeritageUnlocked(state, "wh_shikinaen") ? 10 : 0;
    const giftBonus = kind === "aji" ? (withGift ? 14 : 0) : (fac.hasGift ? 12 : 0);
    const statScore = Math.round((off.stats.diplomacy - 65) * 0.45 + (off.stats.strategy - 65) * 0.15 + (fac.prestige - 50) * 0.25);
    let officerBonus = 0;
    if (off.id === "momotofumiagari") officerBonus = 10;
    else if (off.id === "shisho" || off.id === "kaiki" || off.id === "ogiyaka") officerBonus = 8;
    else if (off.id === "hashi") officerBonus = 6;

    const initRapport = clamp(36 + statScore + giftBonus + officerBonus + shikinaBonus, 18, 66);
    const nextEnemyCard = pickDiploOpponentCard(kind, targetId, rng);
    const hint = buildDiploHint(nextEnemyCard, false, rng);

    return {
      ok: true,
      sessionType: "diplo",
      kind,
      targetId,
      targetName,
      withGift,
      cost,
      officerId: off.id,
      officerName: off.name,
      officerTitle: off.title,
      opponentPortrait,
      opponentTitle,
      trumpName: off.id === "momotofumiagari" ? "王女の真心" : off.id === "kaiki" ? "王相の雄弁" : off.id === "ogiyaka" ? "王妃の深謀" : "中山の誠意",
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

  function playDiploRound(session, playerCard, rng = Math.random) {
    if (session.finished) return null;
    session.round += 1;
    const isTrump = playerCard === "trump" && !session.trumpUsed;
    if (isTrump) session.trumpUsed = true;
    const enemyCard = session.nextEnemyCard;

    let matchup = "draw";
    if (isTrump) matchup = "trump";
    else if (DIPLO_CARDS[playerCard]?.beats === enemyCard) matchup = "win";
    else if (DIPLO_CARDS[playerCard]?.loses === enemyCard) matchup = "lose";

    let delta = 0;
    if (matchup === "trump") delta = 30 + Math.floor(rng() * 8);
    else if (matchup === "win") delta = 24 + Math.floor(rng() * 8);
    else if (matchup === "draw") delta = 11 + Math.floor(rng() * 6);
    else delta = -4 + Math.floor(rng() * 6);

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

    if (session.round >= session.maxRounds || session.rapport >= 95) {
      session.finished = true;
      session.grade = session.rapport >= 82 ? "great" : session.rapport >= 52 ? "success" : "fail";
    } else {
      session.nextEnemyCard = pickDiploOpponentCard(session.kind, session.targetId, rng);
      session.hint = buildDiploHint(session.nextEnemyCard, false, rng);
    }
    return entry;
  }

  function finalizeDiploSession(state, rawData, session) {
    if (session.finalized) return session;
    session.finalized = true;
    const fac = state.factions.chuzan;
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
        state.factions.chuzan.truceUntil[session.targetId] = turns;
        state.factions[session.targetId].truceUntil.chuzan = turns;
        if (session.grade === "great") fac.prestige = clamp(fac.prestige + 5, 0, 100);
        session.resultMessage = session.grade === "great"
          ? `🌟 大成功！${enemyName}と3年間（6期）の長期停戦が成立！（威信 +5）`
          : `◎ 成功！${enemyName}と2年間（4期）の停戦が成立！`;
        setSpeech(state, off.id, off.name, off.title, `${enemyName}との停戦が成った！今のうちに戦力を整えよう！`);
      } else {
        session.resultMessage = `💨 談判不調…${enemyName}は停戦に応じなかった。`;
        setSpeech(state, off.id, off.name, off.title, `むう…${enemyName}は容易に首を縦に振らぬか。`);
      }
      addNews(state, session.resultMessage);
    }

    checkWorldHeritageUnlocks(state, rawData);
    return session;
  }

  function createTradeSession(state, rawData, { partnerId, officerId }, rng = Math.random) {
    const trades = rawData.gameDesign.scenario.rules.foreignTrade;
    const trade = trades[partnerId];
    const fac = state.factions.chuzan;
    const off = state.officers[officerId];
    const cal = turnToCalendar(state.turn);

    if (state.actionsLeft <= 0) return { ok: false, error: "行動回数が残っていません。" };
    if (state.places.naha.owner !== "chuzan") return { ok: false, error: "那覇津（浮島）が必要です。" };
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
    const statScore = Math.round((off.stats.diplomacy - 65) * 0.42 + (off.stats.governance - 65) * 0.25 + (fac.prestige - 50) * 0.25);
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
    const trades = rawData.gameDesign.scenario.rules.foreignTrade;
    const trade = trades[session.partnerId];
    const fac = state.factions.chuzan;
    const off = state.officers[session.officerId];
    const cal = turnToCalendar(state.turn);

    let mult = session.grade === "great" ? 1.45 : session.grade === "success" ? 1.0 : 0.65;
    if (off.id === "shisho") mult *= 1.12;
    if (off.id === "kaiki" && (session.partnerId === "ming" || session.partnerId === "siam")) mult *= 1.22;
    if (isWorldHeritageUnlocked(state, "wh_shikinaen")) mult *= 1.10;
    if (state.oracle.tradeBoost) { mult *= 1.20; state.oracle.tradeBoost = false; }

    let rewardGold = Math.round((trade.rewardGold || 0) * mult);
    let rewardFood = Math.round((trade.rewardFood || 0) * (session.grade === "great" ? 1.35 : session.grade === "fail" ? 0.7 : 1.0));
    let rewardPrestige = (trade.rewardPrestige || 0) + (session.grade === "great" ? 6 : session.grade === "fail" ? -2 : 0);
    if (session.partnerId === "siam" && state.flags.siamBoosted) rewardGold += 40;
    let grantsGift = !!trade.grantsGift;

    let specialNote = "";
    if (session.grade === "great") {
      state.statsLog.tradeGreatCount = (state.statsLog.tradeGreatCount || 0) + 1;
      state.statsLog.tradeSuccessCount = (state.statsLog.tradeSuccessCount || 0) + 1;
      if (session.partnerId === "ming") { rewardPrestige += 4; specialNote = "【明帝より厚い下賜・威信大増】"; }
      else if (session.partnerId === "siam") { grantsGift = true; specialNote = "【極上の香木・贈答品を獲得】"; }
      else if (session.partnerId === "muromachi") { state.flags.weaponBoost = true; specialNote = "【⚔️ 和刀を調達！次の合戦 戦闘力+12%】"; }
      else if (session.partnerId === "joseon") { state.flags.bookBoost = true; specialNote = "【📜 兵法典籍を受領！次の調略 +20%】"; }
    } else if (session.grade === "success") {
      state.statsLog.tradeSuccessCount = (state.statsLog.tradeSuccessCount || 0) + 1;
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
      partnerId: session.partnerId, name: trade.name, rewardGold, rewardFood, rewardPrestige: Math.max(0, rewardPrestige), grantsGift, envoyId
    });
    consumeAction(state, session.officerId);

    const gLabel = session.grade === "great" ? "🌟 商談大成功！" : session.grade === "success" ? "◎ 商談成立！" : "💨 商談難航…";
    session.resultMessage = `${gLabel} 「${trade.name}」翌期返礼見込：${rewardGold ? `資金+${rewardGold} ` : ""}${rewardFood ? `兵糧+${rewardFood} ` : ""}${rewardPrestige > 0 ? `威信+${rewardPrestige}` : ""}${specialNote}`;
    setSpeech(state, off.id, off.name, off.title, session.grade === "fail" ? "くっ…相場を読み違えたか。それでも船は那覇津へ戻る！" : `「${trade.name}」の商談が実を結んだぞ！翌期の帰港が楽しみだ！`);
    addNews(state, session.resultMessage);

    // 1418年以降の懐機加入＆1425年以降の冊封イベント（既存同様）
    if (session.partnerId === "ming" && cal.year >= 1418 && !state.flags.kaikiJoined) {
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
    if (session.partnerId === "ming" && cal.year >= 1425 && state.flags.hashiKing && !state.flags.investitureDone) {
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
    const off = state.officers[officerId];
    const fac = state.factions.chuzan;
    if (!off) return 0;
    const oracleBonus = (state.oracle.schemeBonus || 0) + (state.flags?.bookBoost ? 20 : 0);
    if (targetPlaceId === "nakijin") {
      let rate = 38 + (off.stats.strategy - 52) + (fac.prestige - 50) * 0.3 + oracleBonus;
      if (state.aji.haneji?.alliedWithChuzan && !state.aji.haneji.conquered) rate += 15;
      if (off.id === "hashi") rate += 10;
      if (off.id === "ogiyaka") rate += 15;
      return Math.round(clamp(rate, 25, 92));
    }
    if (targetPlaceId === "shimajiri") {
      const isBoss = state.places.shimajiri.owner === "akahachi";
      const enemyPres = isBoss ? 92 : state.factions.sannan.prestige;
      let rate = (isBoss ? 26 : 34) + (off.stats.strategy - 80) + (fac.prestige - enemyPres) * 0.5 + oracleBonus;
      if (useGift && fac.hasGift) rate += 25;
      if (off.id === "hashi") rate += 10;
      if (off.id === "ogiyaka") rate += 15;
      return Math.round(clamp(rate, 18, 86));
    }
    return 0;
  }

  function cmdScheme(state, rawData, targetPlaceId, officerId, useGift = false, rng = Math.random) {
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const fac = state.factions.chuzan;
    const pl = state.places[targetPlaceId];
    const off = state.officers[officerId];
    if (state.actionsLeft <= 0 || !off || off.acted || !off.active) return { ok: false, error: "調略を実行できません。" };
    if (fac.gold < cmd.schemeGold) return { ok: false, error: "資金が足りません。" };
    if (targetPlaceId !== "nakijin" && targetPlaceId !== "shimajiri") return { ok: false, error: "対象外です。" };
    if (pl.owner === "chuzan") return { ok: false, error: "すでに中山領です。" };
    if (targetPlaceId === "nakijin" && !getPlaceOfficers(state, "nakijin").some((o) => o.id === "honbu")) {
      return { ok: false, error: "今帰仁に本部平原がいません。" };
    }

    fac.gold -= cmd.schemeGold;
    const consumeGift = targetPlaceId === "shimajiri" && useGift && fac.hasGift;
    const rate = previewSchemeRate(state, targetPlaceId, officerId, consumeGift);
    if (consumeGift) fac.hasGift = false;
    state.oracle.schemeBonus = 0;
    if (state.flags?.bookBoost) state.flags.bookBoost = false;

    const success = rng() * 100 < rate;
    consumeAction(state, officerId);

    if (success) {
      state.statsLog.schemesSucceeded += 1;
      pl.schemeTurns = cmd.schemeDuration;
      pl.schemeType = targetPlaceId === "nakijin" ? "honbu_inside" : "sannan_unrest";
      const label = targetPlaceId === "nakijin"
        ? "本部平原との内応密約に成功！"
        : pl.owner === "akahachi"
        ? "八重山大艦隊の兵站船を焼き討ち！敵陣を動揺させた！"
        : "南山城下の人心動揺に成功！";
      setSpeech(state, off.id, off.name, off.title, `策が成ったぞ！${label} 今すぐ出陣しよう！`);
      addNews(state, `🔥 調略成功：${label}`);
      return { ok: true, success: true, message: `調略成功！${label}` };
    } else {
      setSpeech(state, off.id, off.name, off.title, "くっ…敵の警戒が厳しく、間者が戻されたか。");
      const msg = `${off.name}の調略は失敗（成功率${rate}%）。`;
      addNews(state, msg);
      return { ok: true, success: false, message: msg };
    }
  }

  // ==================== 🤖 お任せプレイ（1ステップずつ見せる観戦AI） ====================
  function runPlayerAutoStep(state, rawData, rng = Math.random) {
    if (state.ending) {
      return { done: true, stepType: "ending", summary: "終幕に到達しました", focusPlaceId: "shuri", effects: [] };
    }
    const ch = state.factions.chuzan;

    // 0. 捕虜の処遇があれば1名ずつ自動処理（登用優先 → 断られたら解放、アカハチは処断）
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
        focusPlaceId: cap.targetPlaceId || "shuri",
        effects: [{ type: r.outcome === "recruited" ? "diplomacy" : "attack", fromId: cap.targetPlaceId || "shuri", toId: cap.targetPlaceId || "shuri", label: r.outcome === "recruited" ? `🤝 ${o?.name}登用！` : r.outcome === "executed" ? `⚔️ ${o?.name}処断` : `🕊️ ${o?.name}解放` }]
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
          focusPlaceId: "shimajiri",
          effects: [{ type: "attack", fromId: "shimajiri", toId: "shimajiri", label: "🔥 アカハチ大艦隊襲来！" }]
        };
      }
      resolveEventChoice(state, ev.id, ev.choices[0].id);
      return {
        done: false,
        stepType: "event",
        summary: `📜 イベント：${ev.title}`,
        focusPlaceId: state.selectedPlaceId || "shuri",
        effects: []
      };
    }

    const bossPhase = !!state.flags.akahachiInvaded;
    const northPhase = !bossPhase && state.places.nakijin.owner !== "chuzan";
    const frontTargets = bossPhase
      ? (state.places.shuri.troops < 1350
          ? ["shuri", "shimazoe", "naha", "sashiki"]
          : ["shimazoe", "shuri", "tomigusuku", "itokazu", "naha", "sashiki"])
      : northPhase
      ? ["yamada", "iha", "nago"]
      : ["shimazoe", "shuri", "tomigusuku", "sashiki"];
    const activeFront = frontTargets.find((id) => state.places[id].owner === "chuzan") || "shuri";

    // 1. ターン最初の1ステップ：無料再配置で前線へ兵を集結
    if (state.autoRedeployDoneTurn !== state.turn && state.actionsLeft > 0) {
      state.autoRedeployDoneTurn = state.turn;
      let totalMoved = 0;
      let firstFrom = null;
      const cap = bossPhase ? 2600 : 2200;
      for (const pl of Object.values(state.places)) {
        if (pl.owner !== "chuzan" || pl.id === activeFront) continue;
        // ラスボス戦時は首里・那覇・島添大里も守りを残しつつ後方(北部・中部)から大集結！
        const isFrontDefense = bossPhase && ["shuri", "naha", "shimazoe", "sashiki"].includes(pl.id);
        const keep = pl.id === "shuri"
          ? (bossPhase ? 850 : 450)
          : isFrontDefense
          ? 700
          : (pl.id === "shimazoe" || pl.id === "sashiki") && !isInTruce(state, "chuzan", "sannan") && northPhase
          ? 350
          : 100;
        const spare = pl.troops - keep;
        const reachable = getReachableOwnedPlaces(state, rawData, pl.id, "chuzan");
        if (spare >= 150 && reachable.includes(activeFront) && state.places[activeFront].troops < cap) {
          const r = redeploy(state, rawData, {
            fromPlaceId: pl.id,
            toPlaceId: activeFront,
            troops: Math.min(spare, cap - state.places[activeFront].troops),
            officerIds: []
          });
          if (r.ok && r.moveAmt > 0) {
            totalMoved += r.moveAmt;
            if (!firstFrom) firstFrom = pl.id;
          }
        }
      }
      if (totalMoved > 0 && firstFrom) {
        return {
          done: false,
          stepType: "redeploy",
          summary: `🚩 兵力集結：${state.places[activeFront].name}へ合計 +${totalMoved}兵 を移動（無料）`,
          focusPlaceId: activeFront,
          effects: [{ type: "move", fromId: firstFrom, toId: activeFront, label: `🚩 兵集結 +${totalMoved}` }]
        };
      }
    }

    // 2. 行動が残っていれば、1行動だけ実行して返す！
    if (state.actionsLeft > 0) {
      const ready = getFactionOfficers(state, "chuzan", true);
      if (ready.length > 0) {
        const bestDip = [...ready].sort((a, b) => b.stats.diplomacy - a.stats.diplomacy)[0];
        const bestStrat = [...ready].sort((a, b) => b.stats.strategy - a.stats.strategy)[0];
        const bestLead = [...ready].filter((o) => !o.movedThisTurn).sort((a, b) => (b.stats.leadership + b.stats.valor) - (a.stats.leadership + a.stats.valor))[0];
        const bestDep = getFactionOfficers(state, "chuzan", false).filter((o) => !o.movedThisTurn && o.id !== bestLead?.id).sort((a, b) => (b.stats.leadership + b.stats.valor) - (a.stats.leadership + a.stats.valor))[0];

        // 優先1：那覇の港で明へ進貢
        if (state.places.naha.owner === "chuzan" && ch.tradeCooldowns.ming === 0 && ch.gold >= 80 && (ch.gold < (bossPhase ? 950 : 700) || (!bossPhase && state.turn >= 6))) {
          const r = cmdForeignTrade(state, rawData, "ming", bestDip.id);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `⛵ ${r.message}`, focusPlaceId: "naha",
              effects: [{ type: "trade", fromId: "naha", toId: "naha", label: "⛵ 明へ進貢出航！" }]
            };
          }
        }

        // 優先2：北山戦の間、南山と未停戦なら停戦交渉
        if (northPhase && state.factions.sannan.alive && !isInTruce(state, "chuzan", "sannan") && ch.gold >= 80 && state.turn <= 10) {
          const r = cmdTruce(state, rawData, "sannan", bestDip.id, rng);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `🕊️ ${r.message}`, focusPlaceId: "shimajiri",
              effects: [{ type: "diplomacy", fromId: "shuri", toId: "shimajiri", label: r.success ? "🕊️ 南山停戦！" : "🕊️ 停戦不調" }]
            };
          }
        }

        // 優先3：北部按司（名護→羽地）と協力締結まで交渉
        if (northPhase) {
          const targetAji = ["nago", "haneji"].map((id) => state.aji[id]).find((a) => a && !a.conquered && !a.alliedWithChuzan);
          if (targetAji && ch.gold >= 60) {
            const r = cmdNegotiateAji(state, rawData, targetAji.id, bestDip.id, true);
            if (r.ok) {
              return {
                done: false, stepType: "action", summary: `🤝 ${r.message}`, focusPlaceId: targetAji.placeId,
                effects: [{ type: "diplomacy", fromId: "shuri", toId: targetAji.placeId, label: `🤝 友好 +${r.gain}` }]
              };
            }
          }
        }

        // 優先4：今帰仁へ調略（北山戦）または南山城へ調略（ラスボス戦・南山戦）
        if (
          northPhase &&
          state.places.nakijin.schemeTurns === 0 &&
          getPlaceOfficers(state, "nakijin").some((o) => o.id === "honbu") &&
          ch.gold >= 120 &&
          (state.aji.haneji?.alliedWithChuzan || state.aji.nago?.alliedWithChuzan)
        ) {
          const r = cmdScheme(state, rawData, "nakijin", bestStrat.id, false, rng);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `🔥 ${r.message}`, focusPlaceId: "nakijin",
              effects: [{ type: "scheme", fromId: "shuri", toId: "nakijin", label: r.success ? "🔥 内応成功！" : "💨 調略失敗" }]
            };
          }
        }

        if (
          bossPhase &&
          state.places.shimajiri.owner === "akahachi" &&
          state.places.shimajiri.schemeTurns === 0 &&
          ch.gold >= 120 &&
          (state.places.tomigusuku.owner === "chuzan" || state.places.itokazu.owner === "chuzan")
        ) {
          const r = cmdScheme(state, rawData, "shimajiri", bestStrat.id, ch.hasGift, rng);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `🔥 ${r.message}`, focusPlaceId: "shimajiri",
              effects: [{ type: "scheme", fromId: "shuri", toId: "shimajiri", label: r.success ? "🔥 兵站焼き討ち！" : "💨 調略失敗" }]
            };
          }
        }

        // 優先5：攻略対象への出陣判定
        const akahachiBases = bossPhase
          ? Object.values(state.places)
              .filter((p) => p.owner === "akahachi")
              .sort((a, b) => (a.id === "shimajiri" ? 1 : 0) - (b.id === "shimajiri" ? 1 : 0) || a.troops - b.troops)
              .map((p) => p.id)
          : [];
        const candidates = bossPhase
          ? akahachiBases
          : northPhase
          ? ["nakijin", "kushi", "unten"]
          : ["tomigusuku", "itokazu", "shimajiri"];

        if (bestLead) {
          for (const tgtId of candidates) {
            const tgt = state.places[tgtId];
            if (!tgt || tgt.owner === "chuzan" || isInTruce(state, "chuzan", tgt.owner)) continue;
            const srcs = getAttackSources(state, rawData, tgtId, "chuzan");
            if (srcs.length === 0) continue;
            const troopsBySource = {};
            let sumT = 0;
            const used = [];
            for (const sid of srcs) {
              const p = state.places[sid];
              const avail = Math.max(0, p.troops - p.movedTroops);
              const send = Math.max(0, avail - (sid === "shuri" ? (bossPhase ? 900 : 300) : 100));
              if (send >= 150) {
                troopsBySource[sid] = send;
                sumT += send;
                used.push(sid);
              }
            }
            if (sumT < 350) continue;
            const ev = evaluateBattle(state, rawData, {
              attackerFaction: "chuzan", targetPlaceId: tgtId, sourcePlaceIds: used, troops: sumT, leaderId: bestLead.id, deputyId: bestDep?.id || null, tactic: "charge"
            });
            const reqRatio = bossPhase && tgtId === "shimajiri" ? 1.12 : 1.05;
            if (ch.food >= ev.foodCost && (ev.ratio >= reqRatio || (state.turn >= state.maxTurns - 3 && ev.ratio >= 0.85))) {
              const r = cmdAttackAuto(state, rawData, {
                attackerFaction: "chuzan", targetPlaceId: tgtId, sourcePlaceIds: used, troopsBySource, leaderId: bestLead.id, deputyId: bestDep?.id || null
              }, rng);
              if (r.ok) {
                const shortTgt = tgt.name.replace(/グスク|（.*?）/g, "");
                return {
                  done: !!state.ending,
                  stepType: "attack",
                  summary: `⚔️ ${bestLead.name}軍が${tgt.name}へ出陣！ → ${r.victory ? "激戦の末に占領！！" : "敵の堅守に撃退…"}`,
                  focusPlaceId: tgtId,
                  effects: [{ type: "attack", fromId: used[0], toId: tgtId, label: r.victory ? `⚔️ ${shortTgt}占領！` : "🛡️ 撃退" }]
                };
              }
            }
          }
        }

        // 優先6：南山城へ調略（通常の南山戦）
        if (!bossPhase && !northPhase && state.places.shimajiri.owner !== "chuzan" && state.places.shimajiri.schemeTurns === 0 && ch.gold >= 120) {
          const r = cmdScheme(state, rawData, "shimajiri", bestStrat.id, ch.hasGift, rng);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `🔥 ${r.message}`, focusPlaceId: "shimajiri",
              effects: [{ type: "scheme", fromId: "shuri", toId: "shimajiri", label: r.success ? "🔥 人心動揺！" : "💨 調略失敗" }]
            };
          }
        }

        // 優先7：前線拠点で徴兵して軍勢を厚くする（ラスボス戦時は首里と前線を厚くする）
        const recCap = bossPhase ? 2450 : 2200;
        const recOrder = bossPhase
          ? (state.places.shuri.troops < 1450
              ? ["shuri", "shimazoe", "naha", "sashiki", "tomigusuku", "itokazu"]
              : ["shimazoe", "tomigusuku", "itokazu", "shuri", "naha", "sashiki"])
          : [activeFront];
        const recPlace = recOrder.find((id) => state.places[id].owner === "chuzan" && state.places[id].troops < recCap) || activeFront;
        if (ch.gold >= 80 && ch.food >= 120 && state.places[recPlace].troops < recCap) {
          const r = cmdRecruit(state, rawData, recPlace, bestLead ? bestLead.id : ready[0].id);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `⚔️ ${r.message}`, focusPlaceId: recPlace,
              effects: [{ type: "recruit", fromId: recPlace, toId: recPlace, label: `⚔️ 兵 +${r.gain}` }]
            };
          }
        }

        // 優先8：未安定拠点の安定化、または開発
        const unstable = Object.values(state.places).find((p) => p.owner === "chuzan" && p.unstableTurns > 0);
        if (unstable && ch.gold >= 60) {
          const r = cmdFortify(state, rawData, unstable.id, ready[0].id);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `🏰 ${r.message}`, focusPlaceId: unstable.id,
              effects: [{ type: "fortify", fromId: unstable.id, toId: unstable.id, label: `🏰 城防 +${r.gain}` }]
            };
          }
        }
        if (ch.gold >= 50) {
          const devTarget = state.places.naha.development < 95 ? "naha" : "shuri";
          const bestGov = [...ready].sort((a, b) => b.stats.governance - a.stats.governance)[0];
          const r = cmdDevelop(state, rawData, devTarget, bestGov.id);
          if (r.ok) {
            return {
              done: false, stepType: "action", summary: `🌾 ${r.message}`, focusPlaceId: devTarget,
              effects: [{ type: "develop", fromId: devTarget, toId: devTarget, label: `🌾 発展 +${r.gain}` }]
            };
          }
        }
      }
      // 行動できるコマンドが無ければ行動終了してターン送りへ
      state.actionsLeft = 0;
    }

    // 3. ターン終了（敵AI＆翌期へ）
    const prevTurn = state.turn;
    endTurn(state, rawData, rng);
    const aiHighlight = state.lastAiActions.length > 0 ? state.lastAiActions[0] : `${turnToCalendar(state.turn).label} 開始（収入獲得）`;
    return {
      done: !!state.ending,
      doneTurn: true,
      stepType: "end_turn",
      summary: `🕒 第${prevTurn}期終了 ／ ${aiHighlight}`,
      focusPlaceId: state.lastAiEffects?.[0]?.toId || (state.flags.akahachiInvaded ? "shimajiri" : "shuri"),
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
        // 1期自動まとめの場合はそのままイベント処理も進める（UI側で単独ステップを使う場合は止める）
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
    if (!invasion) return { ok: false, error: "侵攻データがありません。" };
    const src = state.places[invasion.fromId];
    const tgt = state.places[invasion.toId];
    if (!src || !tgt || src.owner !== invasion.attackerFaction || tgt.owner !== "chuzan") {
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
    const interactiveDefense = !!options.interactiveDefense;
    state.lastAiActions = [];
    state.lastAiEffects = [];
    if (!state.pendingDefenseBattles) state.pendingDefenseBattles = [];
    const cmd = rawData.gameDesign.scenario.rules.commands;
    const idx = buildIndexes(rawData);

    // 🔥 真のラスボス：オヤケアカハチ大艦隊AI（毎期2行動・首里を目指して容赦なく北上！）
    if (state.factions.akahachi?.alive) {
      const f = state.factions.akahachi;
      const owned = Object.values(state.places).filter((p) => p.owner === "akahachi");
      if (owned.length === 0) {
        f.alive = false;
      } else if (state.turn > (state.flags.akahachiGraceTurn || 0)) {
        for (let act = 0; act < 2; act++) {
          if (state.ending) break;
          let attacked = false;
          const prioOrder = ["shuri", "naha", "shimazoe", "sashiki", "urasoe", "nakagusuku"];
          for (const src of owned) {
            if (src.troops < 1100 || f.food < 420) continue;
            const nbs = (idx.adj[src.id] || [])
              .filter((id) => state.places[id].owner === "chuzan")
              .sort((a, b) => (prioOrder.indexOf(a) === -1 ? 99 : prioOrder.indexOf(a)) - (prioOrder.indexOf(b) === -1 ? 99 : prioOrder.indexOf(b)));
            for (const tgtId of nbs) {
              const tgt = state.places[tgtId];
              const sendAmt = src.troops - 380;
              if (sendAmt >= tgt.troops + 150) {
                const bossHere = getPlaceOfficers(state, src.id).some((o) => o.id === "oyake_akahachi");
                const leaderId = bossHere ? "oyake_akahachi" : null;
                if (interactiveDefense && !state.pendingDefenseBattles.some((b) => b.toId === tgtId)) {
                  state.pendingDefenseBattles.push({
                    id: `def_${state.turn}_akahachi_${src.id}_${tgtId}`,
                    attackerFaction: "akahachi",
                    fromId: src.id,
                    toId: tgtId,
                    troops: sendAmt,
                    leaderId,
                    deputyId: null
                  });
                  state.lastAiActions.push(`🔥 警報！アカハチ大艦隊が${src.name}から${tgt.name}へ侵攻！（防衛戦へ！）`);
                  state.lastAiEffects.push({ type: "attack", fromId: src.id, toId: tgtId, label: "🔥 侵攻警報！" });
                  attacked = true;
                  break;
                }
                const r = cmdAttackAuto(state, rawData, {
                  attackerFaction: "akahachi",
                  targetPlaceId: tgtId,
                  sourcePlaceIds: [src.id],
                  troopsBySource: { [src.id]: sendAmt },
                  leaderId,
                  deputyId: null
                }, rng);
                if (r.ok) {
                  const txt = `🔥 アカハチ大艦隊：${src.name}から${tgt.name}へ猛攻！（${r.victory ? "陥落！！" : "辛くも撃退！"}）`;
                  state.lastAiActions.push(txt);
                  state.lastAiEffects.push({ type: "attack", fromId: src.id, toId: tgtId, label: r.victory ? "🔥 陥落！" : "🛡️ 撃退！" });
                  if (r.victory) {
                    setSpeech(state, "oyake_akahachi", "オヤケアカハチ", "八重山の覇王", `ははは！${tgt.name}も落としたぞ！次は首里の王城を焼き払ってやる！！`);
                  }
                  attacked = true;
                  break;
                }
              }
            }
            if (attacked) break;
          }
          if (attacked) continue;

          const shima = state.places.shimajiri;
          const front = owned.find((p) => p.id !== "shimajiri" && p.troops < 1800);
          if (shima.owner === "akahachi" && shima.troops < 2800 && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; shima.troops = Math.min(2800, shima.troops + 320);
            state.lastAiActions.push("🔥 アカハチ大艦隊：八重山より島尻大里城へ大増援（+320）");
            state.lastAiEffects.push({ type: "recruit", fromId: "shimajiri", toId: "shimajiri", label: "🔥 増援 +320" });
          } else if (front && f.gold >= 80 && f.food >= 40) {
            f.gold -= 80; f.food -= 40; front.troops = Math.min(2000, front.troops + 260);
            state.lastAiActions.push(`🔥 アカハチ大艦隊：${front.name}に精鋭を増強（+260）`);
            state.lastAiEffects.push({ type: "recruit", fromId: front.id, toId: front.id, label: "🔥 増強 +260" });
          } else if (shima.owner === "akahachi" && shima.defense < 95 && f.gold >= 60) {
            f.gold -= 60; shima.defense = Math.min(95, shima.defense + 4);
            state.lastAiActions.push("🔥 アカハチ大艦隊：島尻大里城の要塞化を強化");
          }
        }
      } else {
        state.lastAiActions.push("🔥 アカハチ大艦隊：南部3拠点に陣地を展開、次期より首里へ進軍開始！");
      }
    }

    if (state.factions.sanhoku.alive) {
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

    if (state.factions.sannan.alive) {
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
      if (pl.owner !== a.id) continue;
      if (pl.troops < 520 && f.gold >= 80 && f.food >= 40) { f.gold -= 80; f.food -= 40; pl.troops += 120; }
      else if (pl.defense < 66 && f.gold >= 60) { f.gold -= 60; pl.defense += 4; }
    }
    for (const line of state.lastAiActions) addNews(state, line);
  }

  function maybeTriggerSeasonalDrama(state, rng) {
    if (state.pendingEvents.length > 0) return;
    if (state.turn < 3 || state.turn === 14 || state.turn === 24 || state.turn % 3 !== 0) return;
    const pool = [
      {
        id: "drama_harvest", portraitId: "shisho",
        condition: () => state.turn % 2 === 1 && state.officers.shisho.active,
        title: "秋の豊作 — 領民からの献上", badge: "季節の出来事",
        body: "尚思紹「今年は雨が程よく、中南部の田畑が実り豊かじゃ。この恵みをどう活かすか、巴志が決めよ。」",
        note: "兵糧を蓄えるか、民の信望（威信）を高めるか選べます。",
        choices: [{ id: "harvest_food", label: "軍糧として蓄える（兵糧 +180）" }, { id: "harvest_prestige", label: "民へ振る舞い祝う（威信 +7・首里発展 +5）" }]
      },
      {
        id: "drama_katsuren_merchant", portraitId: state.mode === "allstar" ? "amawari" : "aji",
        condition: () => state.places.katsuren.owner === "katsuren" && !state.aji.katsuren.alliedWithChuzan,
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
        condition: () => state.officers.kaiki.active && state.places.naha.owner === "chuzan",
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
          f.gold += pt.rewardGold || 0;
          f.food += pt.rewardFood || 0;
          f.prestige = clamp(f.prestige + (pt.rewardPrestige || 0), 0, 100);
          if (pt.grantsGift) f.hasGift = true;
          if (f.id === "chuzan") {
            const gains = [];
            if (pt.rewardGold) gains.push(`資金+${pt.rewardGold}`);
            if (pt.rewardFood) gains.push(`兵糧+${pt.rewardFood}`);
            if (pt.rewardPrestige) gains.push(`威信+${pt.rewardPrestige}`);
            if (pt.grantsGift) gains.push("贈答用交易品");
            addNews(state, `⛵ 交易船帰港（${pt.name}）：${gains.join("・")}`);
          }
        }
        f.pendingTrades = [];
      }
    }

    checkScheduledEvents(state, rawData);
    maybeTriggerSeasonalDrama(state, rng);
    checkWorldHeritageUnlocks(state, rawData);

    const cal = turnToCalendar(state.turn);
    addNews(state, `━━ ${cal.label}（第${state.turn}/${state.maxTurns}期）開始 ━━`);
    return state;
  }

  function checkScheduledEvents(state, rawData) {
    if (state.turn === 14 && !state.flags.hashiKing) {
      state.flags.hashiKing = true;
      if (state.mode !== "allstar") {
        state.officers.shisho.active = false;
        state.officers.shisho.retired = true;
        state.officers.shisho.placeId = null;
      }
      state.officers.hashi.title = state.officers.hashi.promotedTitle || "中山王";
      state.officers.hashi.stats.leadership = Math.min(99, state.officers.hashi.stats.leadership + 3);
      state.factions.chuzan.prestige = clamp(state.factions.chuzan.prestige + 10, 0, 100);

      setSpeech(state, "hashi", "尚巴志", "中山王", rawData.gameDesign.scenario.dialogues?.hashi?.king || "中山王を継ぐ！");
      addTimeline(state, "尚巴志が中山王即位", "父・尚思紹の跡を継ぎ、尚巴志が中山王に即位。");

      state.pendingEvents.push({
        id: "hashi_succession_event",
        portraitId: "shisho",
        title: "王位継承 — 尚巴志の中山王即位（1422年）",
        badge: "後世の史書（明への訃報は1424年）",
        body: "尚思紹「巴志よ…あとはお前に託す。琉球の民が安心して暮らせる一つの国を築いてくれ…」\n\n尚巴志が新たな中山王に即位しました！（威信+10、尚巴志の統率+3）。",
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

  function resolveEventChoice(state, eventId, choiceId) {
    const idx = state.pendingEvents.findIndex((e) => e.id === eventId);
    if (idx >= 0) state.pendingEvents.splice(idx, 1);
    const ch = state.factions.chuzan;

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

  function markGameCleared() {
    try { if (typeof localStorage !== "undefined") localStorage.setItem(CLEAR_KEY, "1"); } catch (_) {}
  }
  function hasClearedBefore() {
    try { return typeof localStorage !== "undefined" && localStorage.getItem(CLEAR_KEY) === "1"; } catch (_) { return false; }
  }

  function setEnding(state, rawData, endingId) {
    const def = rawData.gameDesign.scenario.victory.endings.find((e) => e.id === endingId) || {
      id: endingId,
      title: endingId === "ED_ALLSTAR_TRUE" ? "真・琉球群雄統一 — 八重山大艦隊を撃破" : "琉球三山統一 — 終幕",
      summary: "激動の琉球三山時代は新たな幕を開けた。"
    };
    state.finishedAtMs = Date.now();
    state.pendingCaptures = [];
    const cal = turnToCalendar(state.turn);
    state.ending = {
      ...def,
      turn: state.turn,
      calendar: cal.label,
      alliedAjiCount: getNorthernAlliedAjiCount(state),
      earlyUnification: endingId === "ED_UNIFIED_TRUE" && cal.year <= 1425,
      unlockedAllstarNow: (endingId === "ED_UNIFIED_TRUE" || endingId === "ED_UNIFIED_FORCE")
    };
    if (endingId === "ED_UNIFIED_TRUE" || endingId === "ED_UNIFIED_FORCE") {
      unlockPerson(state, "sejong");
      markGameCleared();
    }
    return state.ending;
  }

  // 🔥 群雄集結IFモード専用：沖縄本島統一後にオヤケアカハチ大艦隊が襲来！
  function triggerAkahachiInvasion(state, rawData) {
    state.flags.akahachiInvaded = true;
    state.flags.akahachiGraceTurn = state.turn;
    state.flags.mainIslandUnifiedTurn = state.turn;
    state.maxTurns = Math.max(state.maxTurns, state.turn + 14);

    // 南部3拠点にいた中山武将は安全に首里へ撤収させる
    const invBases = ["shimajiri", "tomigusuku", "itokazu"];
    for (const o of Object.values(state.officers)) {
      if (o.faction === "chuzan" && o.active && invBases.includes(o.placeId)) {
        o.placeId = "shuri";
      }
    }

    // ラスボス勢力・八重山大艦隊が南部3拠点を大軍で電撃占拠！
    const bossFac = state.factions.akahachi;
    bossFac.alive = true;
    bossFac.gold = 2400;
    bossFac.food = 3000;

    state.places.shimajiri.owner = "akahachi";
    state.places.shimajiri.troops = 2650;
    state.places.shimajiri.defense = 92;
    state.places.shimajiri.unstableTurns = 0;
    state.places.shimajiri.schemeTurns = 0;
    state.places.shimajiri.schemeType = null;

    state.places.tomigusuku.owner = "akahachi";
    state.places.tomigusuku.troops = 1200;
    state.places.tomigusuku.defense = 76;
    state.places.tomigusuku.unstableTurns = 0;

    state.places.itokazu.owner = "akahachi";
    state.places.itokazu.troops = 1300;
    state.places.itokazu.defense = 82;
    state.places.itokazu.unstableTurns = 0;

    // 覇王オヤケアカハチ降臨！
    if (state.officers.oyake_akahachi) {
      state.officers.oyake_akahachi.active = true;
      state.officers.oyake_akahachi.retired = false;
      state.officers.oyake_akahachi.dead = false;
      state.officers.oyake_akahachi.capturedBy = null;
      state.officers.oyake_akahachi.faction = "akahachi";
      state.officers.oyake_akahachi.placeId = "shimajiri";
    }

    // 中山側にも全島総動員の緊急軍資金＆首里の近衛守備を急派！
    state.factions.chuzan.gold += 350;
    state.factions.chuzan.food += 550;
    state.places.shuri.troops = Math.max(state.places.shuri.troops, 1050);
    state.places.shuri.defense = Math.min(95, state.places.shuri.defense + 10);
    checkShuriCompletionEvent(state, state.officers?.hashi);

    setSpeech(
      state,
      "oyake_akahachi",
      "オヤケアカハチ",
      "八重山の覇王",
      "沖縄本島を統一しただと？笑わせるな！俺たち八重山大艦隊が、今日この本島ごと塗り替えてやる！！"
    );
    addTimeline(
      state,
      "⚠️ 八重山の覇王・オヤケアカハチ大艦隊襲来！",
      "沖縄本島統一の直後、八重山より超強力なオヤケアカハチ大艦隊が南部3拠点へ強襲上陸！最終決戦へ突入！"
    );
    addNews(state, "🚨 【緊急警報】八重山の覇王・オヤケアカハチ大艦隊が南部3拠点を強襲占拠！最終決戦開始（期限+14期延長）！");

    state.pendingEvents.push({
      id: "akahachi_invasion",
      isBossInvasion: true,
      portraitId: "oyake_akahachi",
      sceneImg: "battle_gusuku",
      title: "⚠️ 緊急警報 — 八重山の覇王・オヤケアカハチ大艦隊 襲来！！",
      badge: "群雄集結・真の最終決戦",
      body:
        "オヤケアカハチ「沖縄本島を平らげたと浮かれるな！八重山の海から俺たち大艦隊が押し寄せたぞ！首里の王城、今すぐ奪い取ってくれる！！」\n\n" +
        "【最終決戦ルール】\n" +
        "・八重山大艦隊（統99・武99）が島尻大里城跡（南山城跡・兵2,650）・豊見城跡(1,200)・糸数城跡(1,300)を一挙に占拠！\n" +
        "・決戦期限を14期延長＆首里の緊急守備強化・軍資（資金+350・兵糧+550）を支給！\n" +
        "・オヤケアカハチ本隊は【特別5合死闘＆奥義発動】の超強敵！沖縄本島全土の兵と歴代英傑の総力を結集し、アカハチ軍の拠点をすべて撃滅せよ！",
      note: "※攻略のコツ：北部・中部の兵を無料で南へ大集結させ、豊見城跡・糸数城跡から崩して「多方向包囲」＋「調略」＋「ユタのお告げ」で総攻撃を仕掛けよう！",
      choices: [{ id: "accept_boss", label: "🔥 全島総動員！オヤケアカハチを迎え撃つ！" }]
    });
  }

  function checkImmediateEnding(state, rawData) {
    if (state.ending) return true;
    if (state.places.shuri.owner !== "chuzan") {
      setEnding(state, rawData, state.flags.akahachiInvaded ? "ED_AKAHACHI_DEFEAT" : "ED_DEFEAT");
      return true;
    }

    // 群雄集結モード：ラスボス襲来後の勝利判定（アカハチ軍の全拠点撃滅！）
    if (state.flags.akahachiInvaded) {
      const remainBoss = Object.values(state.places).filter((p) => p.owner === "akahachi");
      if (remainBoss.length === 0) {
        if (state.factions.akahachi) state.factions.akahachi.alive = false;
        addTimeline(state, "🌟 オヤケアカハチ大艦隊を撃破！", "激闘の末に八重山の覇王を打ち破り、真・琉球群雄統一を達成！");
        setEnding(state, rawData, "ED_ALLSTAR_TRUE");
        return true;
      }
      return false;
    }

    const req = rawData.gameDesign.scenario.victory.requiredPlaceIds;
    if (req.every((id) => state.places[id].owner === "chuzan")) {
      // 群雄集結IFモードなら、沖縄本島統一の瞬間にオヤケアカハチ大艦隊が襲来！！
      if (state.mode === "allstar" && !state.flags.akahachiInvaded) {
        triggerAkahachiInvasion(state, rawData);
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
    if (state.flags.akahachiInvaded) {
      setEnding(state, rawData, "ED_AKAHACHI_DEFEAT");
      return;
    }
    if (state.places.nakijin.owner === "chuzan" && state.places.shimajiri.owner !== "chuzan") setEnding(state, rawData, "ED_SANNAN_SURVIVED");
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
        return p.schemaVersion === 6 ? p : null;
      }
    } catch (_) {}
    return null;
  }

  return {
    CARD_META,
    DIPLO_CARDS,
    TRADE_CARDS,
    turnToCalendar,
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
    cmdForeignTrade,
    previewTruceRate,
    cmdTruce,
    createDiploSession,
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
    hasClearedBefore,
    saveState,
    loadState
  };
});
