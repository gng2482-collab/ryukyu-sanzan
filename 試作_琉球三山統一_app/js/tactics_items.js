/* ==========================================================
   琉球三山統一 — 名宝アイテム＆三國志V（3DS）風 ヘクス戦術合戦エンジン
   ・琉球の歴史的名宝12種（装備による能力値補正＋専用SVGアイコン）
   ・7×5 ヘクス戦術マップ（地形・5種陣形・士気・包囲・火計・鼓舞・調整済み必殺技）
   ・5〜10ターンかけてじっくり戦う戦略バランス＆敵軍戦術AI
   ========================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RyukyuTacticsItems = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // ==================== 🗡️ 琉球名宝（アイテム）12種 ====================
  const ITEMS_CATALOG = [
    {
      id: "chiyoganemaru",
      name: "千代金丸",
      reading: "ちよがねまる",
      rarity: "SSR",
      category: "名刀",
      bonuses: { valor: 8, leadership: 4 },
      desc: "北山王家に伝わる琉球三大名刀の筆頭。片手打ちの優美な太刀で、装備者の武勇と統率を大きく高める。",
      obtainHint: "今帰仁城の攻略、または名宝探索で入手",
      iconKind: "sword_gold"
    },
    {
      id: "chiganemaru",
      name: "治金丸",
      reading: "ちがねまる",
      rarity: "SSR",
      category: "名刀",
      bonuses: { valor: 7, strategy: 4 },
      desc: "宮古の英雄・仲宗根豊見親ゆかりの宝刀。海の戦でも冴え渡る名剣で、武勇と知略を伸ばす。",
      obtainHint: "宮古島の攻略、または名宝探索で入手",
      iconKind: "sword_blue"
    },
    {
      id: "chatannakiri",
      name: "北谷菜切",
      reading: "ちゃたんなきり",
      rarity: "SR",
      category: "名刀",
      bonuses: { valor: 5, governance: 5 },
      desc: "琉球王府に伝わる由緒ある短刀。護身と政の威厳を兼ね備え、武勇と政治を高める。",
      obtainHint: "初期所持（王府伝来）",
      iconKind: "dagger"
    },
    {
      id: "gusuku_blueprint",
      name: "グスク築城秘伝書",
      reading: "ぐすくちくじょうひでんしょ",
      rarity: "SR",
      category: "兵法書",
      bonuses: { governance: 8, leadership: 5 },
      desc: "琉球石灰岩の野面積み・布積みの極意を記した絵図。築城と内政、守城の統率を高める。",
      obtainHint: "初期所持（築城伝承）",
      iconKind: "scroll_stone"
    },
    {
      id: "bankoku_bell",
      name: "万国津梁の鐘の銘",
      reading: "ばんこくしんりょうのかね",
      rarity: "SSR",
      category: "宝器",
      bonuses: { diplomacy: 10, governance: 6 },
      desc: "琉球が世界の架け橋たることを謳う名文を写した拓本。外交と政務に圧倒的な威光をもたらす。",
      obtainHint: "明への進貢成功、または名宝探索で入手",
      iconKind: "bell"
    },
    {
      id: "tamanchabui",
      name: "玉冠（たまんちゃーぶい）",
      reading: "たまんちゃーぶい",
      rarity: "SSR",
      category: "王宝",
      bonuses: { leadership: 8, diplomacy: 6 },
      desc: "金銀と玉を散りばめた琉球王の象徴たる冠。全軍の士気と諸国への威信を高める。",
      obtainHint: "首里城完成・威信80達成、または名宝探索で入手",
      iconKind: "crown"
    },
    {
      id: "ming_edict",
      name: "大明冊封詔書",
      reading: "たいみんさっぽうしょうしょ",
      rarity: "SR",
      category: "文書",
      bonuses: { diplomacy: 9, strategy: 4 },
      desc: "明皇帝より賜った公認の詔書。諸按司や近隣諸国との談判を有利に導く。",
      obtainHint: "明との進貢交易で入手",
      iconKind: "edict"
    },
    {
      id: "siam_compass",
      name: "南蛮の羅針盤",
      reading: "なんばんのらしんばん",
      rarity: "SR",
      category: "航海具",
      bonuses: { strategy: 7, diplomacy: 6 },
      desc: "暹羅（アユタヤ）より渡来した精巧な羅針盤。海路の知略と大交易の視野を広げる。",
      obtainHint: "暹羅交易、または名宝探索で入手",
      iconKind: "compass"
    },
    {
      id: "sonshi_scroll",
      name: "孫子兵法書",
      reading: "そんしへいほうしょ",
      rarity: "SSR",
      category: "兵法書",
      bonuses: { strategy: 10, leadership: 5 },
      desc: "朝鮮・明を経由して伝わった兵法の極致。合戦の火計・計略と調略の切れ味を高める。",
      obtainHint: "朝鮮交易、または名宝探索で入手",
      iconKind: "scroll_red"
    },
    {
      id: "satsuma_katana",
      name: "堺の業物和刀",
      reading: "さかいのわざものわとう",
      rarity: "SR",
      category: "名刀",
      bonuses: { valor: 7, leadership: 3 },
      desc: "室町・堺の海商より調達した鋭利な日本刀。近接戦での突破力を高める。",
      obtainHint: "室町交易、または名宝探索で入手",
      iconKind: "sword_red"
    },
    {
      id: "aji_kammuri",
      name: "按司の金簪",
      reading: "あじのきんかんざし",
      rarity: "R",
      category: "装飾",
      bonuses: { diplomacy: 6, governance: 5 },
      desc: "有力な按司の証である金細工のジーファー（簪）。地域の領主たちとの信頼を結ぶ。",
      obtainHint: "地域按司との協力締結、または名宝探索で入手",
      iconKind: "hairpin"
    },
    {
      id: "utaki_magatama",
      name: "御嶽の翡翠勾玉",
      reading: "うたきのひすいまがたま",
      rarity: "SR",
      category: "霊宝",
      bonuses: { strategy: 6, diplomacy: 5, leadership: 3 },
      desc: "聖地・御嶽の祈りが込められた翡翠の勾玉。戦場での直感と民の信望を授ける。",
      obtainHint: "お告げの祈願、または名宝探索で入手",
      iconKind: "magatama"
    }
  ];

  const ITEMS_BY_ID = {};
  for (const it of ITEMS_CATALOG) ITEMS_BY_ID[it.id] = it;

  function renderItemIconSvg(iconKind, size = 44) {
    const map = {
      sword_gold: `<rect width="48" height="48" rx="10" fill="#2c1610"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#e8b84b" stroke-width="1.8"/><path d="M12 36 L34 10 L38 14 L16 40 Z" fill="#fff3c4" stroke="#d49b2a" stroke-width="1.4"/><path d="M10 30 L18 38" stroke="#e8b84b" stroke-width="3.2" stroke-linecap="round"/><circle cx="34" cy="14" r="2.2" fill="#fff"/>`,
      sword_blue: `<rect width="48" height="48" rx="10" fill="#0f253a"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#6cc8f0" stroke-width="1.8"/><path d="M12 36 L34 10 L38 14 L16 40 Z" fill="#d8f4ff" stroke="#4ba8d8" stroke-width="1.4"/><path d="M10 30 L18 38" stroke="#ffd86b" stroke-width="3.2" stroke-linecap="round"/>`,
      sword_red: `<rect width="48" height="48" rx="10" fill="#321118"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#ff7a6b" stroke-width="1.8"/><path d="M12 36 L35 10 L38 13 L15 39 Z" fill="#ffe6e0" stroke="#c83e2b" stroke-width="1.4"/><path d="M10 30 L18 38" stroke="#f0be4a" stroke-width="3.2" stroke-linecap="round"/>`,
      dagger: `<rect width="48" height="48" rx="10" fill="#1d2b38"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#c9922b" stroke-width="1.8"/><path d="M15 34 L31 14 L34 17 L18 37 Z" fill="#f0f6fa" stroke="#8aa8bf" stroke-width="1.3"/><path d="M13 29 L19 35" stroke="#d49b2a" stroke-width="3" stroke-linecap="round"/>`,
      scroll_stone: `<rect width="48" height="48" rx="10" fill="#23302b"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#d6b46c" stroke-width="1.8"/><rect x="11" y="13" width="26" height="22" rx="3" fill="#f4e6c4" stroke="#8c6728" stroke-width="1.5"/><path d="M15 19 H33 M15 24 H33 M15 29 H27" stroke="#5b4320" stroke-width="2" stroke-linecap="round"/>`,
      scroll_red: `<rect width="48" height="48" rx="10" fill="#3a1216"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#f2c45a" stroke-width="1.8"/><rect x="11" y="12" width="26" height="24" rx="3" fill="#fff0cc" stroke="#b53324" stroke-width="1.8"/><path d="M16 18 H32 M16 24 H32 M16 30 H28" stroke="#a62418" stroke-width="2.2" stroke-linecap="round"/>`,
      bell: `<rect width="48" height="48" rx="10" fill="#1d2c28"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#e2b44c" stroke-width="1.8"/><path d="M16 35 L18 16 Q24 11 30 16 L32 35 Z" fill="#c89a38" stroke="#ffe599" stroke-width="1.5"/><circle cx="24" cy="12" r="3" fill="#ffe599"/><path d="M14 35 H34" stroke="#ffe599" stroke-width="2.4" stroke-linecap="round"/>`,
      crown: `<rect width="48" height="48" rx="10" fill="#33111d"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#ffd86b" stroke-width="1.8"/><path d="M10 33 L13 17 L20 24 L24 13 L28 24 L35 17 L38 33 Z" fill="#f5c445" stroke="#fff4c4" stroke-width="1.4"/><circle cx="24" cy="27" r="2.6" fill="#d92b3a"/><circle cx="17" cy="28" r="2" fill="#3ee089"/><circle cx="31" cy="28" r="2" fill="#5cc8ff"/>`,
      edict: `<rect width="48" height="48" rx="10" fill="#361c0f"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#f0be4a" stroke-width="1.8"/><rect x="13" y="10" width="22" height="28" rx="3" fill="#ffefc2" stroke="#c83e2b" stroke-width="1.6"/><circle cx="24" cy="29" r="4" fill="#c83e2b"/><path d="M17 16 H31 M17 21 H31" stroke="#6c4212" stroke-width="2" stroke-linecap="round"/>`,
      compass: `<rect width="48" height="48" rx="10" fill="#10273d"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#7fd4ff" stroke-width="1.8"/><circle cx="24" cy="24" r="13" fill="#1a3d5c" stroke="#f0c85a" stroke-width="2"/><polygon points="24,13 27,24 24,22 21,24" fill="#ff5544"/><polygon points="24,35 27,24 24,26 21,24" fill="#e8f6ff"/>`,
      hairpin: `<rect width="48" height="48" rx="10" fill="#2c1d2e"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#f0c45a" stroke-width="1.8"/><path d="M12 36 L32 16" stroke="#f8d26a" stroke-width="3.2" stroke-linecap="round"/><circle cx="33" cy="15" r="5" fill="#ffd86b" stroke="#fff6cc" stroke-width="1.4"/>`,
      magatama: `<rect width="48" height="48" rx="10" fill="#112b26"/><rect x="2" y="2" width="44" height="44" rx="8" fill="none" stroke="#62e0a8" stroke-width="1.8"/><path d="M27 12 C18 12 14 20 17 29 C19 34 26 37 31 33 C27 32 25 28 27 24 C30 22 33 18 31 14 C30 12.5 28.5 12 27 12 Z" fill="#3ee089" stroke="#d8ffea" stroke-width="1.5"/><circle cx="24" cy="18" r="2.2" fill="#112b26"/>`
    };
    return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" style="display:block;flex-shrink:0;">${map[iconKind] || map.sword_gold}</svg>`;
  }

  function ensureInventory(state) {
    if (!state) return null;
    if (!state.inventory) {
      state.inventory = {
        owned: ["chatannakiri", "gusuku_blueprint"],
        equippedByOfficer: {},
        searchedTurn: 0
      };
    }
    if (!Array.isArray(state.inventory.owned)) state.inventory.owned = [];
    if (!state.inventory.equippedByOfficer) state.inventory.equippedByOfficer = {};
    return state.inventory;
  }

  function getItemOwner(state, itemId) {
    const inv = ensureInventory(state);
    if (!inv) return null;
    for (const [oid, list] of Object.entries(inv.equippedByOfficer)) {
      if (Array.isArray(list) && list.includes(itemId)) return oid;
    }
    return null;
  }

  function getOfficerItems(state, officerId) {
    const inv = ensureInventory(state);
    if (!inv || !officerId) return [];
    const ids = inv.equippedByOfficer[officerId] || [];
    return ids.map((id) => ITEMS_BY_ID[id]).filter(Boolean);
  }

  function getOfficerBonus(state, officerId) {
    const bonus = { leadership: 0, valor: 0, strategy: 0, governance: 0, diplomacy: 0 };
    for (const it of getOfficerItems(state, officerId)) {
      for (const [k, v] of Object.entries(it.bonuses || {})) {
        if (k in bonus) bonus[k] += v;
      }
    }
    return bonus;
  }

  function getEffectiveStats(state, officerOrId) {
    const o = typeof officerOrId === "string" ? state?.officers?.[officerOrId] : officerOrId;
    if (!o || !o.stats) return { leadership: 60, valor: 60, strategy: 60, governance: 60, diplomacy: 60 };
    const b = getOfficerBonus(state, o.id);
    return {
      leadership: clamp((o.stats.leadership || 60) + b.leadership, 1, 99),
      valor: clamp((o.stats.valor || 60) + b.valor, 1, 99),
      strategy: clamp((o.stats.strategy || 60) + b.strategy, 1, 99),
      governance: clamp((o.stats.governance || 60) + b.governance, 1, 99),
      diplomacy: clamp((o.stats.diplomacy || 60) + b.diplomacy, 1, 99)
    };
  }

  function grantItem(state, itemId) {
    const inv = ensureInventory(state);
    if (!inv || !ITEMS_BY_ID[itemId]) return null;
    if (inv.owned.includes(itemId)) return null;
    inv.owned.push(itemId);
    return ITEMS_BY_ID[itemId];
  }

  function equipItem(state, officerId, itemId) {
    const inv = ensureInventory(state);
    if (!inv || !ITEMS_BY_ID[itemId]) return { ok: false, error: "名宝が見つかりません。" };
    if (!inv.owned.includes(itemId)) return { ok: false, error: "まだ所持していない名宝です。" };
    const off = state.officers?.[officerId];
    if (!off || !off.active || off.dead) return { ok: false, error: "装備対象の武将を確認してください。" };

    // 他の武将が装備中なら外す
    const prevOwner = getItemOwner(state, itemId);
    if (prevOwner && prevOwner !== officerId) {
      inv.equippedByOfficer[prevOwner] = (inv.equippedByOfficer[prevOwner] || []).filter((id) => id !== itemId);
    }

    const cur = inv.equippedByOfficer[officerId] || [];
    if (cur.includes(itemId)) return { ok: true, message: `${off.name}はすでに「${ITEMS_BY_ID[itemId].name}」を装備中です。` };
    if (cur.length >= 2) return { ok: false, error: `${off.name}はすでに2個装備しています。先に1つ外してください。` };

    inv.equippedByOfficer[officerId] = [...cur, itemId];
    return { ok: true, message: `🗡️ ${off.name}に名宝「${ITEMS_BY_ID[itemId].name}」を装備した！` };
  }

  function unequipItem(state, itemId) {
    const inv = ensureInventory(state);
    if (!inv) return { ok: false, error: "状態エラー" };
    const prevOwner = getItemOwner(state, itemId);
    if (!prevOwner) return { ok: true, message: "すでに外れています。" };
    inv.equippedByOfficer[prevOwner] = (inv.equippedByOfficer[prevOwner] || []).filter((id) => id !== itemId);
    const offName = state.officers?.[prevOwner]?.name || "武将";
    return { ok: true, message: `${offName}から「${ITEMS_BY_ID[itemId]?.name || "名宝"}」を外しました。` };
  }

  function searchTreasure(state, rng = Math.random) {
    const inv = ensureInventory(state);
    const pf = state.playerFactionId || "chuzan";
    const fac = state.factions?.[pf];
    if (!inv || !fac) return { ok: false, error: "探索できません。" };
    if (inv.searchedTurn === state.turn) return { ok: false, error: "今期はすでに名宝探索を行いました（次期に再実行できます）。" };
    if (fac.gold < 60) return { ok: false, error: "探索費用（資金60）が足りません。" };

    const missing = ITEMS_CATALOG.filter((it) => !inv.owned.includes(it.id));
    if (missing.length === 0) return { ok: false, error: "すべての琉球名宝（全12種）を集め終えました！" };

    fac.gold -= 60;
    inv.searchedTurn = state.turn;
    const found = missing[Math.floor(rng() * missing.length)];
    inv.owned.push(found.id);
    return {
      ok: true,
      item: found,
      message: `✨ 名宝発見！「${found.name}」（${formatBonusShort(found.bonuses)}）を手に入れた！`
    };
  }

  function formatBonusShort(bonuses) {
    const labels = { leadership: "統率", valor: "武勇", strategy: "知略", governance: "政治", diplomacy: "外交" };
    return Object.entries(bonuses || {})
      .filter(([, v]) => v > 0)
      .map(([k, v]) => `${labels[k] || k}+${v}`)
      .join(" / ");
  }

  // ==================== ⚔️ 三國志V（3DS）風 ヘクス戦術合戦エンジン ====================
  const COLS = 7;
  const ROWS = 5;

  const FORMATIONS = {
    gyorin:  { id: "gyorin",  name: "魚鱗", icon: "🔺", atk: 1.16, def: 1.05, move: 2, range: 1, forestMove: 2, desc: "突撃と守りのバランスが良い主力陣形" },
    kakuyoku:{ id: "kakuyoku",name: "鶴翼", icon: "🦅", atk: 1.06, def: 1.08, move: 2, range: 2, forestMove: 2, desc: "射程2の弓射・包囲戦に優れる陣形" },
    hoshi:   { id: "hoshi",   name: "鋒矢", icon: "⚡", atk: 1.26, def: 0.88, move: 3, range: 1, forestMove: 2, desc: "高機動・高火力だが防御が薄い突撃陣形" },
    hoen:    { id: "hoen",    name: "方円", icon: "🛡️", atk: 0.88, def: 1.32, move: 1, range: 1, forestMove: 2, desc: "鉄壁の防御を誇り士気が下がりにくい" },
    choda:   { id: "choda",   name: "長蛇", icon: "🐉", atk: 1.02, def: 1.04, move: 3, range: 1, forestMove: 1, desc: "森や丘陵でも移動力が落ちない機動陣形" }
  };

  const TERRAINS = {
    plain:  { id: "plain",  name: "平地",     def: 1.00, moveCost: 1, fireMult: 1.0, arrowBonus: 1.00, color: "#6e8b58" },
    forest: { id: "forest", name: "森・林",   def: 1.15, moveCost: 2, fireMult: 1.45, arrowBonus: 1.00, color: "#2d5d3b" },
    hill:   { id: "hill",   name: "丘陵",     def: 1.20, moveCost: 2, fireMult: 1.0, arrowBonus: 1.15, color: "#8e7b52" },
    water:  { id: "water",  name: "浅瀬・海", def: 0.90, moveCost: 2, fireMult: 0.0, arrowBonus: 1.00, color: "#26688a" },
    gate:   { id: "gate",   name: "城門・本陣",def: 1.25, moveCost: 1, fireMult: 0.8, arrowBonus: 1.10, color: "#7a5e44" }
  };

  // Odd-r offset hex neighbors (row parity)
  function getHexNeighbors(c, r) {
    const even = r % 2 === 0;
    const dirs = even
      ? [[-1, 0], [1, 0], [-1, -1], [0, -1], [-1, 1], [0, 1]]
      : [[-1, 0], [1, 0], [0, -1], [1, -1], [0, 1], [1, 1]];
    const res = [];
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS) res.push({ c: nc, r: nr });
    }
    return res;
  }

  function hexToCube(c, r) {
    const x = c - ((r - (r & 1)) >> 1);
    const z = r;
    const y = -x - z;
    return { x, y, z };
  }

  function hexDist(c1, r1, c2, r2) {
    const a = hexToCube(c1, r1);
    const b = hexToCube(c2, r2);
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
  }

  function buildBattleMap(terrainType) {
    const grid = [];
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) {
        row.push({ c, r, terrain: "plain", fireTurns: 0 });
      }
      grid.push(row);
    }

    // 城門（防衛側本陣）は右端中央 (6, 2)
    grid[2][6].terrain = "gate";
    grid[1][5].terrain = "hill";
    grid[3][5].terrain = "hill";

    if (terrainType === "mountain") {
      // やんばる・山城マップ：森と丘陵が多い
      [[2, 1], [3, 1], [2, 3], [3, 3], [4, 2]].forEach(([c, r]) => (grid[r][c].terrain = "forest"));
      [[3, 0], [4, 1], [4, 3], [3, 4]].forEach(([c, r]) => (grid[r][c].terrain = "hill"));
    } else if (terrainType === "port") {
      // 港湾マップ：上下に浅瀬・海、中央に林と平地
      [[2, 0], [3, 0], [4, 0], [2, 4], [3, 4], [4, 4]].forEach(([c, r]) => (grid[r][c].terrain = "water"));
      [[3, 1], [3, 3]].forEach(([c, r]) => (grid[r][c].terrain = "forest"));
      [[4, 2]].forEach(([c, r]) => (grid[r][c].terrain = "hill"));
    } else {
      // 丘陵・平地マップ（首里・南山・浦添など）
      [[2, 1], [3, 2], [2, 3], [4, 0], [4, 4]].forEach(([c, r]) => (grid[r][c].terrain = "forest"));
      [[3, 0], [4, 1], [4, 3], [3, 4]].forEach(([c, r]) => (grid[r][c].terrain = "hill"));
    }

    return grid;
  }

  function buildTacticalUnits(state, session) {
    const ev = session.evalRes;
    const isPlayerDefense = !!session.isPlayerDefense;
    const atkSide = isPlayerDefense ? "enemy" : "player";
    const defSide = isPlayerDefense ? "player" : "enemy";

    const getEff = (oid, fallbackStats) => {
      if (oid && state.officers?.[oid]) return getEffectiveStats(state, oid);
      return fallbackStats;
    };

    const units = [];
    const atkLeadStats = getEff(session.leaderId, { leadership: 75, valor: 75, strategy: 70, governance: 65, diplomacy: 65 });
    const atkDepStats = getEff(session.deputyId, { leadership: 70, valor: 72, strategy: 68, governance: 62, diplomacy: 62 });
    const defLeadStats = getEff(ev.defLeaderId, { leadership: 76, valor: 74, strategy: 70, governance: 65, diplomacy: 65 });
    const defDepStats = getEff(ev.defDeputyId, { leadership: 70, valor: 70, strategy: 66, governance: 62, diplomacy: 62 });

    // 攻撃側部隊（本陣・先鋒・弓遊撃・＋援軍）
    const totalAtk = Math.max(90, session.initAtkTroops);
    const hasReinforce = (session.reinforcementTroops || 0) > 0;
    const a1 = Math.round(totalAtk * 0.45);
    const a2 = Math.round(totalAtk * 0.30);
    const a3 = Math.max(30, totalAtk - a1 - a2);

    units.push({
      id: "atk_main",
      side: atkSide,
      role: "attacker",
      isMain: true,
      name: session.leaderName,
      subLabel: "本陣隊",
      portraitId: session.leaderId || "hashi",
      c: 0, r: 2,
      troops: a1, maxTroops: a1,
      morale: 92,
      formation: "gyorin",
      stats: atkLeadStats,
      factor: ev.atkFactor || 1.15,
      trump: session.trump || { name: "全軍突撃", desc: "渾身の一撃！" },
      trumpUsed: false,
      acted: false,
      moved: false
    });

    units.push({
      id: "atk_van",
      side: atkSide,
      role: "attacker",
      isMain: false,
      name: session.deputyName || `${session.leaderName}・先鋒`,
      subLabel: "先鋒隊",
      portraitId: session.deputyId || session.leaderId || "gosamaru",
      c: 1, r: 1,
      troops: a2, maxTroops: a2,
      morale: 88,
      formation: "hoshi",
      stats: atkDepStats,
      factor: (ev.atkFactor || 1.15) * 0.96,
      trump: null,
      trumpUsed: true,
      acted: false,
      moved: false
    });

    units.push({
      id: "atk_bow",
      side: atkSide,
      role: "attacker",
      isMain: false,
      name: `${state.factions[session.attackerFaction]?.shortName || "攻撃"}弓隊`,
      subLabel: "弓・遊撃隊",
      portraitId: session.leaderId || "aji",
      c: 1, r: 3,
      troops: a3, maxTroops: a3,
      morale: 85,
      formation: "kakuyoku",
      stats: { ...atkLeadStats, valor: Math.max(60, atkLeadStats.valor - 8) },
      factor: (ev.atkFactor || 1.15) * 0.94,
      trump: null,
      trumpUsed: true,
      acted: false,
      moved: false
    });

    if (hasReinforce) {
      units.push({
        id: "atk_ally",
        side: atkSide,
        role: "attacker",
        isMain: false,
        name: ev.alliedAjis?.[0] ? `${ev.alliedAjis[0]}援軍` : "同盟援軍",
        subLabel: "援軍隊",
        portraitId: "aji",
        c: 0, r: 0,
        troops: session.reinforcementTroops,
        maxTroops: session.reinforcementTroops,
        morale: 90,
        formation: "choda",
        stats: { leadership: 74, valor: 74, strategy: 70, governance: 65, diplomacy: 65 },
        factor: 1.05,
        trump: null,
        trumpUsed: true,
        acted: false,
        moved: false
      });
    }

    // 防衛側部隊（城門本陣・守備先鋒・城壁弓隊）
    const totalDef = Math.max(90, session.defTroops);
    const d1 = Math.round(totalDef * 0.46);
    const d2 = Math.round(totalDef * 0.30);
    const d3 = Math.max(30, totalDef - d1 - d2);
    const defBaseMorale = (ev.honbuInsideActive || ev.sannanUnrestActive) ? 68 : 90;
    const defLeaderObj = state.officers?.[ev.defLeaderId];

    units.push({
      id: "def_main",
      side: defSide,
      role: "defender",
      isMain: true,
      name: ev.defLeaderName,
      subLabel: "城門本陣",
      portraitId: ev.defLeaderId || "aji",
      c: 6, r: 2,
      troops: d1, maxTroops: d1,
      morale: defBaseMorale,
      formation: "hoen",
      stats: defLeadStats,
      factor: (ev.defFactor || 1.1) * Math.min(1.22, 0.86 + (ev.effDefenseMult || 1.1) * 0.20),
      trump: defLeaderObj?.trump || { name: "城壁死守", desc: "城を守り抜く渾身の反撃！" },
      trumpUsed: false,
      acted: false,
      moved: false
    });

    units.push({
      id: "def_van",
      side: defSide,
      role: "defender",
      isMain: false,
      name: ev.defDeputyName || `${ev.defLeaderName}・守備隊`,
      subLabel: "前衛隊",
      portraitId: ev.defDeputyId || ev.defLeaderId || "aji",
      c: 5, r: 1,
      troops: d2, maxTroops: d2,
      morale: defBaseMorale - 2,
      formation: "gyorin",
      stats: defDepStats,
      factor: (ev.defFactor || 1.1) * 1.02,
      trump: null,
      trumpUsed: true,
      acted: false,
      moved: false
    });

    units.push({
      id: "def_bow",
      side: defSide,
      role: "defender",
      isMain: false,
      name: `${state.factions[session.defenderFaction]?.shortName || "守備"}弓隊`,
      subLabel: "城壁弓隊",
      portraitId: ev.defLeaderId || "aji",
      c: 5, r: 3,
      troops: d3, maxTroops: d3,
      morale: defBaseMorale - 4,
      formation: "kakuyoku",
      stats: { ...defLeadStats, valor: Math.max(58, defLeadStats.valor - 8) },
      factor: (ev.defFactor || 1.1) * 0.98,
      trump: null,
      trumpUsed: true,
      acted: false,
      moved: false
    });

    return units;
  }

  function createTacticalState(state, rawData, session) {
    const target = state.places[session.targetPlaceId];
    const grid = buildBattleMap(target?.terrain || "hill");
    const units = buildTacticalUnits(state, session);
    const maxTurns = session.isBossBattle ? 12 : 10;

    const firstPlayerUnit = units.find((u) => u.side === "player" && u.troops > 0);
    const tac = {
      cols: COLS,
      rows: ROWS,
      turn: 1,
      maxTurns,
      phase: "player", // "player" | "enemy" | "finished"
      grid,
      units,
      selectedUnitId: firstPlayerUnit ? firstPlayerUnit.id : null,
      actionMode: "move", // "move" | "attack" | "fire" | "trump"
      lastFx: [],
      logs: [
        `⚔️ ${session.targetName}の戦いが開戦！（最大${maxTurns}ターン ／ 陣形・地形・包囲を駆使して勝利を掴め！）`
      ],
      finished: false,
      victory: false, // attacker wins?
      playerVictory: false
    };

    if (session.evalRes?.honbuInsideActive) {
      tac.logs.unshift("🔥 本部平原の内応発動！守備側の士気が大きく低下している！");
    } else if (session.evalRes?.sannanUnrestActive) {
      tac.logs.unshift("🔥 調略成功！城内の動揺により守備側の士気が低下している！");
    }
    if (session.foresightCard) {
      // ユタのお告げ発動時はプレイヤー全軍の士気+10！
      for (const u of tac.units) if (u.side === "player") u.morale = clamp(u.morale + 10, 0, 100);
      tac.logs.unshift("🔮 ユタのお告げ発動！全軍の士気 +10 で開戦！");
    }

    return tac;
  }

  function getUnitAt(tac, c, r) {
    return tac.units.find((u) => u.troops > 0 && u.c === c && u.r === r) || null;
  }

  function getReachableHexes(tac, unit) {
    if (!unit || unit.troops <= 0 || unit.moved || unit.acted) return [];
    const form = FORMATIONS[unit.formation] || FORMATIONS.gyorin;
    const budget = form.move;
    const best = {};
    const key = (c, r) => `${c},${r}`;
    best[key(unit.c, unit.r)] = budget;
    const queue = [{ c: unit.c, r: unit.r, left: budget }];
    const out = [];

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nb of getHexNeighbors(cur.c, cur.r)) {
        const occ = getUnitAt(tac, nb.c, nb.r);
        if (occ) continue; // 他部隊がいるマスには入れない
        const tile = tac.grid[nb.r][nb.c];
        const tInfo = TERRAINS[tile.terrain] || TERRAINS.plain;
        const cost = (tile.terrain === "forest" || tile.terrain === "hill") ? form.forestMove : tInfo.moveCost;
        const nextLeft = cur.left - cost;
        if (nextLeft < 0) continue;
        const k = key(nb.c, nb.r);
        if (best[k] === undefined || nextLeft > best[k]) {
          best[k] = nextLeft;
          out.push({ c: nb.c, r: nb.r });
          if (nextLeft > 0) queue.push({ c: nb.c, r: nb.r, left: nextLeft });
        }
      }
    }
    return out;
  }

  function getAttackableUnits(tac, unit, extraRange = 0) {
    if (!unit || unit.troops <= 0 || unit.acted) return [];
    const form = FORMATIONS[unit.formation] || FORMATIONS.gyorin;
    const maxRange = form.range + extraRange;
    return tac.units.filter(
      (t) => t.troops > 0 && t.side !== unit.side && hexDist(unit.c, unit.r, t.c, t.r) <= maxRange
    );
  }

  function countSurroundingAllies(tac, targetUnit, attackerSide) {
    let cnt = 0;
    for (const nb of getHexNeighbors(targetUnit.c, targetUnit.r)) {
      const u = getUnitAt(tac, nb.c, nb.r);
      if (u && u.side === attackerSide) cnt += 1;
    }
    return cnt;
  }

  function pushTacLog(tac, text) {
    tac.logs.unshift(text);
    if (tac.logs.length > 18) tac.logs.pop();
  }

  function moveUnit(tac, unitId, toC, toR) {
    const unit = tac.units.find((u) => u.id === unitId);
    if (!unit || unit.troops <= 0 || unit.moved || unit.acted) return { ok: false };
    const reach = getReachableHexes(tac, unit);
    if (!reach.some((h) => h.c === toC && h.r === toR)) return { ok: false };
    unit.c = toC;
    unit.r = toR;
    unit.moved = true;
    const tile = tac.grid[toR][toC];
    if (tile.fireTurns > 0) {
      const burn = Math.max(15, Math.round(unit.troops * 0.06));
      unit.troops = Math.max(1, unit.troops - burn);
      unit.morale = clamp(unit.morale - 6, 0, 100);
      pushTacLog(tac, `🔥 ${unit.name}は炎上中のマスに入り損害 -${burn}！`);
    }
    checkTacticalVictory(tac);
    return { ok: true };
  }

  function changeFormation(tac, unitId, newFormId) {
    const unit = tac.units.find((u) => u.id === unitId);
    if (!unit || unit.troops <= 0 || unit.acted || !FORMATIONS[newFormId]) return { ok: false };
    if (unit.formation === newFormId) return { ok: true };
    unit.formation = newFormId;
    pushTacLog(tac, `🛡️ ${unit.name}が陣形を「${FORMATIONS[newFormId].icon}${FORMATIONS[newFormId].name}」へ変更！`);
    return { ok: true };
  }

  function performAttack(tac, unitId, targetUnitId, useTrump = false, rng = Math.random) {
    const atk = tac.units.find((u) => u.id === unitId);
    const def = tac.units.find((u) => u.id === targetUnitId);
    if (!atk || !def || atk.troops <= 0 || def.troops <= 0 || atk.acted) return { ok: false };

    const dist = hexDist(atk.c, atk.r, def.c, def.r);
    const atkForm = FORMATIONS[atk.formation] || FORMATIONS.gyorin;
    const defForm = FORMATIONS[def.formation] || FORMATIONS.gyorin;
    const maxR = useTrump ? Math.max(2, atkForm.range) : atkForm.range;
    if (dist > maxR) return { ok: false, error: "射程外です。" };

    // 必殺技のバランス調整（士気25消費・1戦1回・威力は約1.35倍に抑制！）
    let trumpActive = false;
    if (useTrump) {
      if (!atk.trump || atk.trumpUsed) return { ok: false, error: "切り札は使用済みです。" };
      if (atk.morale < 25) return { ok: false, error: "切り札の発動には士気25以上が必要です。" };
      atk.trumpUsed = true;
      atk.morale = clamp(atk.morale - 25, 0, 100);
      trumpActive = true;
    }

    const atkTile = TERRAINS[tac.grid[atk.r][atk.c].terrain] || TERRAINS.plain;
    const defTile = TERRAINS[tac.grid[def.r][def.c].terrain] || TERRAINS.plain;
    const isRanged = dist >= 2;

    // 包囲ボーナス（2部隊以上で敵を囲むと+18%ダメージ＆士気削り！）
    const surround = countSurroundingAllies(tac, def, atk.side);
    const flankMult = surround >= 3 ? 1.28 : surround >= 2 ? 1.18 : 1.0;

    // 士気補正
    const atkMoraleMult = 0.72 + (atk.morale / 100) * 0.40;
    const defMoraleMult = 0.76 + (def.morale / 100) * 0.34;

    // 5〜10ターン決着になるように調整したダメージ計算（1撃あたり約13〜24%）
    const atkStatMult = 0.78 + (atk.stats.leadership * 0.55 + atk.stats.valor * 0.45) / 220;
    const defStatMult = 0.78 + (def.stats.leadership * 0.65 + def.stats.valor * 0.35) / 230;
    const arrowMult = isRanged ? 0.86 * atkTile.arrowBonus : 1.0;
    const trumpMult = trumpActive ? 1.36 : 1.0;
    const crit = !trumpActive && rng() < 0.11;
    const rand = 0.92 + rng() * 0.16;

    const rawOff = Math.pow(atk.troops, 0.82) * 3.1 * atk.factor * atkStatMult * atkForm.atk * atkMoraleMult * flankMult * arrowMult * trumpMult * (crit ? 1.22 : 1.0) * rand;
    const rawDef = def.factor * defStatMult * defForm.def * defTile.def * defMoraleMult * (trumpActive ? 0.88 : 1.0);
    const dmg = Math.min(def.troops, Math.max(24, Math.round(rawOff / Math.max(0.6, rawDef))));

    def.troops = Math.max(0, def.troops - dmg);
    const defMoraleDrop = (trumpActive ? 12 : 6) + (surround >= 2 ? 6 : 0) + (crit ? 5 : 0);
    def.morale = clamp(def.morale - defMoraleDrop, 0, 100);
    atk.morale = clamp(atk.morale + 3, 0, 100);

    // 近接戦かつ敵が生存なら反撃ダメージ（控えめ）
    let counterDmg = 0;
    if (!isRanged && def.troops > 0) {
      const cOff = Math.pow(def.troops, 0.80) * 1.45 * def.factor * defStatMult * defForm.atk * defMoraleMult * (0.9 + rng() * 0.2);
      const cDef = atk.factor * atkStatMult * atkForm.def * atkTile.def * atkMoraleMult * (trumpActive ? 1.25 : 1.0);
      counterDmg = Math.min(Math.max(0, atk.troops - 1), Math.max(10, Math.round(cOff / Math.max(0.6, cDef))));
      atk.troops = Math.max(1, atk.troops - counterDmg);
    }

    atk.acted = true;
    atk.moved = true;

    const fxKind = trumpActive ? "trump" : isRanged ? "arrow" : "slash";
    tac.lastFx = [
      { kind: fxKind, fromC: atk.c, fromR: atk.r, toC: def.c, toR: def.r, dmg, counterDmg, label: trumpActive ? `🌟 ${atk.trump.name}! -${dmg}` : `-${dmg}` }
    ];

    const flankTag = surround >= 2 ? "【包囲！】" : "";
    const critTag = crit ? "【会心！】" : "";
    const koTag = def.troops <= 0 ? ` 💥 ${def.name}を撃破！！` : "";
    if (trumpActive) {
      pushTacLog(tac, `🌟 ${atk.name}の切り札『${atk.trump.name}』！${def.name}へ ${dmg} の損害（敵士気-${defMoraleDrop}）${koTag}`);
    } else if (isRanged) {
      pushTacLog(tac, `🏹 ${atk.name}の弓射！${def.name}へ ${dmg} の損害${flankTag}${critTag}${koTag}`);
    } else {
      pushTacLog(tac, `⚔️ ${atk.name}が${def.name}を攻撃！敵 -${dmg}${counterDmg > 0 ? `（反撃 -${counterDmg}）` : ""}${flankTag}${critTag}${koTag}`);
    }

    if (def.troops <= 0) {
      // 部隊撃破で敵全体の士気-8、味方全体の士気+6
      for (const u of tac.units) {
        if (u.troops <= 0) continue;
        if (u.side === def.side) u.morale = clamp(u.morale - 8, 0, 100);
        else u.morale = clamp(u.morale + 6, 0, 100);
      }
    }

    checkTacticalVictory(tac);
    return { ok: true, dmg, counterDmg, trumpActive, isRanged };
  }

  function performFirePlot(tac, unitId, targetUnitId, rng = Math.random) {
    const atk = tac.units.find((u) => u.id === unitId);
    const def = tac.units.find((u) => u.id === targetUnitId);
    if (!atk || !def || atk.troops <= 0 || def.troops <= 0 || atk.acted) return { ok: false };
    if (hexDist(atk.c, atk.r, def.c, def.r) > 2) return { ok: false, error: "火計は距離2以内が対象です。" };

    const tile = tac.grid[def.r][def.c];
    const tInfo = TERRAINS[tile.terrain] || TERRAINS.plain;
    if (tile.terrain === "water") return { ok: false, error: "海上・浅瀬には火計を仕掛けられません。" };

    const rate = clamp(54 + (atk.stats.strategy - def.stats.strategy) * 0.9 + (tile.terrain === "forest" ? 18 : 0), 25, 92);
    const ok = rng() * 100 < rate;
    atk.acted = true;
    atk.moved = true;

    if (ok) {
      tile.fireTurns = 2;
      const baseDmg = Math.round((85 + atk.stats.strategy * 1.45) * tInfo.fireMult);
      const dmg = Math.min(def.troops, Math.max(35, baseDmg));
      def.troops = Math.max(0, def.troops - dmg);
      def.morale = clamp(def.morale - 14, 0, 100);
      tac.lastFx = [{ kind: "fire", fromC: atk.c, fromR: atk.r, toC: def.c, toR: def.r, dmg, label: `🔥 火計 -${dmg}` }];
      pushTacLog(tac, `🔥 火計成功！${atk.name}が${def.name}の陣を焼き払う！（損害 -${dmg}・士気 -14）`);
    } else {
      tac.lastFx = [{ kind: "miss", fromC: atk.c, fromR: atk.r, toC: def.c, toR: def.r, dmg: 0, label: "💨 火計失敗" }];
      pushTacLog(tac, `💨 ${atk.name}の火計は敵に見破られた！（成功率${Math.round(rate)}%）`);
    }
    checkTacticalVictory(tac);
    return { ok: true, success: ok };
  }

  function performRally(tac, unitId) {
    const unit = tac.units.find((u) => u.id === unitId);
    if (!unit || unit.troops <= 0 || unit.acted) return { ok: false };
    unit.acted = true;
    unit.moved = true;
    let count = 0;
    for (const ally of tac.units) {
      if (ally.troops > 0 && ally.side === unit.side && hexDist(unit.c, unit.r, ally.c, ally.r) <= 2) {
        ally.morale = clamp(ally.morale + 18, 0, 100);
        count++;
      }
    }
    tac.lastFx = [{ kind: "rally", fromC: unit.c, fromR: unit.r, toC: unit.c, toR: unit.r, dmg: 0, label: "🥁 士気+18" }];
    pushTacLog(tac, `🥁 ${unit.name}の鼓舞！周囲の味方${count}部隊の士気が +18 回復！`);
    return { ok: true };
  }

  function waitUnit(tac, unitId) {
    const unit = tac.units.find((u) => u.id === unitId);
    if (!unit || unit.troops <= 0) return { ok: false };
    unit.acted = true;
    unit.moved = true;
    // 待機で少し士気回復
    unit.morale = clamp(unit.morale + 5, 0, 100);
    return { ok: true };
  }

  function checkTacticalVictory(tac) {
    if (tac.finished) return true;
    const atkAlive = tac.units.filter((u) => u.role === "attacker" && u.troops > 0);
    const defAlive = tac.units.filter((u) => u.role === "defender" && u.troops > 0);
    const gateOwner = getUnitAt(tac, 6, 2);
    const gateCaptured = gateOwner && gateOwner.role === "attacker";

    if (defAlive.length === 0 || gateCaptured) {
      tac.finished = true;
      tac.phase = "finished";
      tac.victory = true;
      if (gateCaptured && defAlive.length > 0) {
        pushTacLog(tac, "🏯 攻撃軍が城門（本陣）を占拠！！守備軍は総崩れとなった！");
      }
      return true;
    }
    if (atkAlive.length === 0) {
      tac.finished = true;
      tac.phase = "finished";
      tac.victory = false;
      return true;
    }
    if (tac.turn > tac.maxTurns) {
      tac.finished = true;
      tac.phase = "finished";
      // 制限ターン経過時は守備側（籠城側）の防衛成功！
      tac.victory = false;
      pushTacLog(tac, `⌛ ${tac.maxTurns}ターン経過！守備軍が城を守り抜いた！`);
      return true;
    }
    return false;
  }

  function getHexPath(tac, unit, toC, toR) {
    if (!unit || unit.troops <= 0) return [];
    if (unit.c === toC && unit.r === toR) return [{ c: toC, r: toR }];
    const form = FORMATIONS[unit.formation] || FORMATIONS.gyorin;
    const budget = form.move;
    const key = (c, r) => `${c},${r}`;
    const startK = key(unit.c, unit.r);
    const best = { [startK]: budget };
    const parent = {};
    const queue = [{ c: unit.c, r: unit.r, left: budget }];

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const nb of getHexNeighbors(cur.c, cur.r)) {
        const occ = getUnitAt(tac, nb.c, nb.r);
        if (occ) continue;
        const tile = tac.grid[nb.r][nb.c];
        const tInfo = TERRAINS[tile.terrain] || TERRAINS.plain;
        const cost = (tile.terrain === "forest" || tile.terrain === "hill") ? form.forestMove : tInfo.moveCost;
        const nextLeft = cur.left - cost;
        if (nextLeft < 0) continue;
        const k = key(nb.c, nb.r);
        if (best[k] === undefined || nextLeft > best[k]) {
          best[k] = nextLeft;
          parent[k] = { c: cur.c, r: cur.r };
          if (nextLeft > 0) queue.push({ c: nb.c, r: nb.r, left: nextLeft });
        }
      }
    }
    const targetK = key(toC, toR);
    if (best[targetK] === undefined) return [{ c: unit.c, r: unit.r }, { c: toC, r: toR }];
    const path = [];
    let cur = { c: toC, r: toR };
    while (cur) {
      path.unshift(cur);
      const pk = key(cur.c, cur.r);
      if (pk === startK) break;
      cur = parent[pk];
    }
    return path;
  }

  function planAndMoveEnemyUnit(tac, u) {
    if (tac.finished || !u || u.troops <= 0) return { moved: false, path: [] };
    const targets = tac.units.filter((t) => t.side === "player" && t.troops > 0);
    if (targets.length === 0) return { moved: false, path: [] };
    targets.sort((a, b) => hexDist(u.c, u.r, a.c, a.r) - hexDist(u.c, u.r, b.c, b.r) || a.troops - b.troops);
    const nearest = targets[0];

    const reach = getReachableHexes(tac, u);
    const form = FORMATIONS[u.formation] || FORMATIONS.gyorin;
    const inRangeNow = hexDist(u.c, u.r, nearest.c, nearest.r) <= form.range;
    if (!inRangeNow && reach.length > 0) {
      const scored = reach.map((h) => {
        let score = -hexDist(h.c, h.r, nearest.c, nearest.r) * 10;
        const tile = tac.grid[h.r][h.c];
        if (tile.fireTurns > 0) score -= 25;
        if (tile.terrain === "hill" || tile.terrain === "forest") score += 4;
        if (u.role === "defender" && u.isMain) score -= hexDist(h.c, h.r, 6, 2) * 14;
        if (u.role === "attacker") score -= hexDist(h.c, h.r, 6, 2) * 3;
        return { ...h, score };
      }).sort((a, b) => b.score - a.score);
      if (scored[0]) {
        const fromC = u.c, fromR = u.r;
        const path = getHexPath(tac, u, scored[0].c, scored[0].r);
        moveUnit(tac, u.id, scored[0].c, scored[0].r);
        return { moved: true, fromC, fromR, toC: u.c, toR: u.r, path };
      }
    }
    return { moved: false, fromC: u.c, fromR: u.r, toC: u.c, toR: u.r, path: [{ c: u.c, r: u.r }] };
  }

  function executeEnemyAction(tac, u, rng = Math.random) {
    if (tac.finished || !u || u.troops <= 0) return { actionType: "none", defeatedUnit: null };
    const attackables = getAttackableUnits(tac, u);
    if (attackables.length > 0) {
      attackables.sort((a, b) => a.troops - b.troops);
      const tgt = attackables[0];
      const tgtSnap = { id: tgt.id, name: tgt.name, c: tgt.c, r: tgt.r, portraitId: tgt.portraitId, side: tgt.side };
      const tgtTile = tac.grid[tgt.r][tgt.c];
      if (u.stats.strategy >= 75 && tgtTile.terrain === "forest" && tgtTile.fireTurns === 0 && rng() < 0.45) {
        const res = performFirePlot(tac, u.id, tgt.id, rng);
        return { actionType: "fire", targetId: tgt.id, targetName: tgt.name, success: res.success, defeatedUnit: tgt.troops <= 0 ? tgtSnap : null };
      } else {
        const wantTrump = !!(u.trump && !u.trumpUsed && u.morale >= 35 && tac.turn >= 3 && rng() < 0.45);
        const res = performAttack(tac, u.id, tgt.id, wantTrump, rng);
        return { actionType: wantTrump ? "trump" : "attack", targetId: tgt.id, targetName: tgt.name, dmg: res.dmg, counterDmg: res.counterDmg, defeatedUnit: tgt.troops <= 0 ? tgtSnap : null };
      }
    } else if (u.morale < 65) {
      performRally(tac, u.id);
      return { actionType: "rally", defeatedUnit: null };
    } else {
      waitUnit(tac, u.id);
      return { actionType: "wait", defeatedUnit: null };
    }
  }

  function finishEnemyTurnPhase(tac) {
    if (tac.finished) return [];
    const burns = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = tac.grid[r][c];
        if (tile.fireTurns > 0) {
          const occ = getUnitAt(tac, c, r);
          if (occ) {
            const snap = { id: occ.id, name: occ.name, c: occ.c, r: occ.r, portraitId: occ.portraitId, side: occ.side };
            const burn = Math.max(18, Math.round(occ.troops * 0.07));
            occ.troops = Math.max(0, occ.troops - burn);
            occ.morale = clamp(occ.morale - 5, 0, 100);
            pushTacLog(tac, `🔥 延焼により${occ.name}が損害 -${burn}！`);
            burns.push({ ...snap, dmg: burn, defeated: occ.troops <= 0 });
          }
          tile.fireTurns -= 1;
        }
      }
    }

    const gateUnit = getUnitAt(tac, 6, 2);
    if (gateUnit && gateUnit.role === "defender") {
      gateUnit.morale = clamp(gateUnit.morale + 5, 0, 100);
    }

    tac.turn += 1;
    if (!checkTacticalVictory(tac)) {
      for (const u of tac.units) {
        if (u.side === "player" && u.troops > 0) {
          u.acted = false;
          u.moved = false;
        }
      }
      const nextP = tac.units.find((u) => u.side === "player" && u.troops > 0);
      tac.selectedUnitId = nextP ? nextP.id : null;
      tac.phase = "player";
      tac.actionMode = "move";
    }
    return burns;
  }

  function runEnemyTacticalTurn(tac, rng = Math.random) {
    if (tac.finished) return;
    const enemies = tac.units.filter((u) => u.side === "enemy" && u.troops > 0);
    for (const u of enemies) {
      u.acted = false;
      u.moved = false;
    }

    for (const u of enemies) {
      if (tac.finished || u.troops <= 0) break;
      planAndMoveEnemyUnit(tac, u);
      if (tac.finished || u.troops <= 0) break;
      executeEnemyAction(tac, u, rng);
    }

    finishEnemyTurnPhase(tac);
  }

  function autoResolveTacticalBattle(tac, rng = Math.random) {
    let guard = 0;
    while (!tac.finished && guard < 30) {
      guard++;
      // プレイヤー側も自動で賢く行動
      const players = tac.units.filter((u) => u.side === "player" && u.troops > 0 && !u.acted);
      for (const u of players) {
        if (tac.finished || u.troops <= 0) break;
        const targets = tac.units.filter((t) => t.side === "enemy" && t.troops > 0);
        if (targets.length === 0) break;
        targets.sort((a, b) => hexDist(u.c, u.r, a.c, a.r) - hexDist(u.c, u.r, b.c, b.r) || a.troops - b.troops);
        const nearest = targets[0];
        const form = FORMATIONS[u.formation] || FORMATIONS.gyorin;
        if (!u.moved && hexDist(u.c, u.r, nearest.c, nearest.r) > form.range) {
          const reach = getReachableHexes(tac, u);
          if (reach.length > 0) {
            reach.sort((a, b) => hexDist(a.c, a.r, nearest.c, nearest.r) - hexDist(b.c, b.r, nearest.c, nearest.r));
            moveUnit(tac, u.id, reach[0].c, reach[0].r);
          }
        }
        const atks = getAttackableUnits(tac, u);
        if (atks.length > 0) {
          atks.sort((a, b) => a.troops - b.troops);
          const wantTrump = !!(u.trump && !u.trumpUsed && u.morale >= 30 && tac.turn >= 2);
          performAttack(tac, u.id, atks[0].id, wantTrump, rng);
        } else {
          waitUnit(tac, u.id);
        }
      }
      if (!tac.finished) runEnemyTacticalTurn(tac, rng);
    }
    return tac;
  }

  // 戦術合戦の結果を engine.js の session に書き戻す
  function syncTacticalToSession(tac, session) {
    const atkRemain = tac.units
      .filter((u) => u.role === "attacker" && u.id !== "atk_ally")
      .reduce((s, u) => s + Math.max(0, u.troops), 0);
    const defRemain = tac.units
      .filter((u) => u.role === "defender")
      .reduce((s, u) => s + Math.max(0, u.troops), 0);

    session.atkTroops = atkRemain;
    session.defTroops = defRemain;
    session.finished = true;
    session.victory = !!tac.victory;
    session.playerVictory = session.isPlayerDefense ? !tac.victory : !!tac.victory;
    return session;
  }

  return {
    ITEMS_CATALOG,
    ITEMS_BY_ID,
    renderItemIconSvg,
    ensureInventory,
    getItemOwner,
    getOfficerItems,
    getOfficerBonus,
    getEffectiveStats,
    grantItem,
    equipItem,
    unequipItem,
    searchTreasure,
    formatBonusShort,
    FORMATIONS,
    TERRAINS,
    COLS,
    ROWS,
    getHexNeighbors,
    hexDist,
    createTacticalState,
    getUnitAt,
    getReachableHexes,
    getAttackableUnits,
    moveUnit,
    changeFormation,
    performAttack,
    performFirePlot,
    performRally,
    waitUnit,
    getHexPath,
    planAndMoveEnemyUnit,
    executeEnemyAction,
    finishEnemyTurnPhase,
    runEnemyTacticalTurn,
    autoResolveTacticalBattle,
    syncTacticalToSession
  };
});
