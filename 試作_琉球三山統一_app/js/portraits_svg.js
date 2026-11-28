/* ==========================================================
   琉球三山統一 — 全武将・油彩調ポートレートSVGジェネレーター
   ・専用JPGがない全武将（琉球群星大乱49名＋薩摩3将＋史料人物）にも、
     歴史的役割・冠・衣装・背景を反映した油彩調の顔グラフィックを自動生成
   ・Data URI 形式で返すため HTML <img> と SVG <image> の両方でそのまま描画可能
   ========================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RyukyuPortraitsSvg = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const cache = new Map();

  // 各武将の個性プロフィール
  // kind: "king" | "scholar" | "warrior" | "woman" | "priestess" | "monk" | "satsuma" | "island"
  const PROFILES = {
    // 第一尚氏・古琉球の王統
    shokinpuku:      { kind: "king",      bg: ["#2a1816", "#6b2b20"], robe: "#9e2a22", accent: "#f2c65a", hair: "#1e1b18", beard: "short",  age: "mid",   skin: "#e5be98" },
    eiso:            { kind: "king",      bg: ["#2d1b10", "#8a4a1c"], robe: "#b5501e", accent: "#ffd966", hair: "#26201c", beard: "full",   age: "mid",   skin: "#e2b890" },
    satto_r:         { kind: "king",      bg: ["#162738", "#2d5778"], robe: "#8c2c24", accent: "#f0c250", hair: "#2b2622", beard: "long",   age: "elder", skin: "#dfb58d" },
    bunei_r:         { kind: "king",      bg: ["#26192c", "#593566"], robe: "#7a2c44", accent: "#e8be58", hair: "#1f1b1a", beard: "thin",   age: "mid",   skin: "#e6c29e" },
    shunten:         { kind: "king",      bg: ["#16243a", "#304f7a"], robe: "#2a4c7d", accent: "#f5cc60", hair: "#1c1a19", beard: "short",  age: "young", skin: "#e0b68c" },
    shotaikyu:       { kind: "king",      bg: ["#2b1518", "#702830"], robe: "#a62b2b", accent: "#f6cf65", hair: "#221e1c", beard: "short",  age: "mid",   skin: "#e4be97" },
    shosei:          { kind: "king",      bg: ["#122a38", "#225773"], robe: "#225478", accent: "#f0c452", hair: "#1f1d1b", beard: "thin",   age: "mid",   skin: "#e3bc95" },
    shokei:          { kind: "king",      bg: ["#24182e", "#5b3275"], robe: "#6e2e85", accent: "#ffd766", hair: "#1d1a1a", beard: "none",   age: "young", skin: "#ecc8a4" },
    shoboku:         { kind: "king",      bg: ["#1b2936", "#3d5e7a"], robe: "#365678", accent: "#f0c85c", hair: "#2a2724", beard: "thin",   age: "mid",   skin: "#e6c29d" },
    shoshitsu:       { kind: "king",      bg: ["#1c2d25", "#38634d"], robe: "#2c6648", accent: "#f2c95e", hair: "#23201e", beard: "short",  age: "mid",   skin: "#e4bd96" },
    shonei:          { kind: "king",      bg: ["#1e2636", "#425270"], robe: "#3c4b6e", accent: "#e6be5a", hair: "#2c2927", beard: "short",  age: "mid",   skin: "#e2bc98" },
    shotai:          { kind: "king",      bg: ["#1e2b38", "#44627d"], robe: "#405875", accent: "#f0cc6a", hair: "#1c1a19", beard: "none",   age: "young", skin: "#ecc9a6" },
    shoiku:          { kind: "king",      bg: ["#212438", "#4b527a"], robe: "#4a4e7d", accent: "#ecc45c", hair: "#201d1c", beard: "thin",   age: "young", skin: "#e8c5a0" },
    oooso_r:         { kind: "king",      bg: ["#192e29", "#2f6656"], robe: "#256652", accent: "#f2c555", hair: "#1e1c1a", beard: "short",  age: "mid",   skin: "#dfb48a" },
    shosatto_r:      { kind: "king",      bg: ["#183024", "#2e6b4a"], robe: "#266141", accent: "#f0c24e", hair: "#2b2724", beard: "full",   age: "elder", skin: "#ddb188" },
    shoen:           { kind: "king",      bg: ["#2e2010", "#7d551e"], robe: "#9e661c", accent: "#ffe078", hair: "#2e2a26", beard: "full",   age: "mid",   skin: "#e0b48a" },
    shoseni:         { kind: "king",      bg: ["#262119", "#5c4e38"], robe: "#7a5b2e", accent: "#f0ca66", hair: "#252220", beard: "thin",   age: "mid",   skin: "#e3bc96" },

    // 琉球五偉人・三司官・久米村文官・学者・芸術家
    gima_shinjo:     { kind: "scholar",   bg: ["#122b38", "#276685"], robe: "#246685", accent: "#f0c858", hair: "#3d3a36", beard: "long",   age: "elder", skin: "#e2ba94", hat: "purple" },
    noguni_sokan:    { kind: "scholar",   bg: ["#1c2e1c", "#3e6e38"], robe: "#396634", accent: "#e8c45e", hair: "#332e2a", beard: "short",  age: "mid",   skin: "#dfb58b", hat: "yellow" },
    wang_mao_r:      { kind: "scholar",   bg: ["#1c2236", "#3b4b75"], robe: "#2e416e", accent: "#f0c455", hair: "#2b2825", beard: "long",   age: "elder", skin: "#e6c39f", hat: "ming" },
    taiki_r:         { kind: "scholar",   bg: ["#182b3a", "#2f5f80"], robe: "#2a5d7a", accent: "#f5cb5c", hair: "#201d1b", beard: "thin",   age: "mid",   skin: "#e3bb93", hat: "yellow" },
    tamagusuku_chokun:{ kind: "scholar",  bg: ["#271a36", "#5c3980"], robe: "#5a3578", accent: "#f6cf68", hair: "#1b1818", beard: "none",   age: "young", skin: "#ecc8a4", hat: "purple" },
    heshikiya_chobin:{ kind: "scholar",   bg: ["#221a2e", "#4b3869"], robe: "#3e335c", accent: "#e8be58", hair: "#1a1818", beard: "none",   age: "young", skin: "#ebd0b0", hat: "yellow" },
    tei_junsoku:     { kind: "scholar",   bg: ["#132836", "#265a78"], robe: "#235370", accent: "#ffd768", hair: "#524f4b", beard: "long",   age: "elder", skin: "#e6c3a0", hat: "purple" },
    haneji_choshu:   { kind: "scholar",   bg: ["#172e22", "#2e6347"], robe: "#285c40", accent: "#f2c85a", hair: "#24211e", beard: "short",  age: "mid",   skin: "#e4be98", hat: "purple" },
    saion:           { kind: "scholar",   bg: ["#0f2b27", "#1e5e54"], robe: "#19574e", accent: "#ffd966", hair: "#383532", beard: "long",   age: "elder", skin: "#e5c09a", hat: "purple" },
    saitaku:         { kind: "scholar",   bg: ["#18292b", "#32585c"], robe: "#2d4f54", accent: "#ecc45c", hair: "#66625c", beard: "long",   age: "elder", skin: "#e3be99", hat: "ming" },
    tei_heitetsu:    { kind: "scholar",   bg: ["#1a2533", "#364d6b"], robe: "#2d4361", accent: "#ecc25a", hair: "#2c2926", beard: "thin",   age: "mid",   skin: "#e5c19c", hat: "ming" },
    giwan_choho:     { kind: "scholar",   bg: ["#202830", "#495b6e"], robe: "#3c4e61", accent: "#f2ca62", hair: "#282624", beard: "short",  age: "mid",   skin: "#e6c29e", hat: "purple" },
    mo_hogi:         { kind: "scholar",   bg: ["#291a24", "#613852"], robe: "#5c2e48", accent: "#f0c65a", hair: "#332f2c", beard: "short",  age: "elder", skin: "#e2ba94", hat: "purple" },
    asato_ufuya:     { kind: "scholar",   bg: ["#2b211a", "#664d38"], robe: "#5e4630", accent: "#ecc45c", hair: "#6e6a64", beard: "long",   age: "elder", skin: "#dfb690", hat: "yellow" },
    makishi_chochu:  { kind: "scholar",   bg: ["#162538", "#33547d"], robe: "#2a4970", accent: "#7fd4ff", hair: "#1d1b1a", beard: "none",   age: "young", skin: "#e9c6a2", hat: "yellow" },
    onga_choko:      { kind: "scholar",   bg: ["#1c2733", "#3d556e"], robe: "#354c63", accent: "#f0c860", hair: "#262321", beard: "thin",   age: "mid",   skin: "#e5c09b", hat: "purple" },

    // 女性英傑・最高神女
    kikoe_okimi:     { kind: "priestess", bg: ["#2b1a36", "#643a7d"], robe: "#f2ece0", accent: "#ffd766", hair: "#1a1717", skin: "#f0d0b4" },
    onna_nabe:       { kind: "woman",     bg: ["#331928", "#7d385c"], robe: "#a83862", accent: "#ffd466", hair: "#1a1717", skin: "#efceb0" },
    yoshiya_chiru:   { kind: "woman",     bg: ["#2a1c30", "#663e75"], robe: "#7a468c", accent: "#f6d272", hair: "#1a1717", skin: "#f2d3b8" },

    // 禅僧
    kikuin:          { kind: "monk",      bg: ["#1f262b", "#45535e"], robe: "#38414a", accent: "#d9a94e", hair: "bald",    beard: "none",   age: "elder", skin: "#e4be99" },

    // 沖縄本島・離島の武将・按司
    moriharu:        { kind: "warrior",   bg: ["#163022", "#2d6b4a"], robe: "#286144", accent: "#f5cb5c", hair: "#1a1817", beard: "none",   age: "young", skin: "#e5be96" },
    morichika:       { kind: "warrior",   bg: ["#182e24", "#32664e"], robe: "#2b5e46", accent: "#f0c452", hair: "#1b1918", beard: "none",   age: "young", skin: "#e3ba92" },
    katsuren_taisho: { kind: "island",    bg: ["#2e2212", "#75521e"], robe: "#8f5c1a", accent: "#ffd866", hair: "#1e1b18", beard: "short",  age: "mid",   skin: "#dca97e" },
    shoshoi:         { kind: "king",      bg: ["#1b1f38", "#3e487a"], robe: "#483a78", accent: "#f5cd62", hair: "#1c1a19", beard: "thin",   age: "young", skin: "#e6c29d" },
    osato_aji:       { kind: "warrior",   bg: ["#2b1a2a", "#663661"], robe: "#6e2e5c", accent: "#f5cb5c", hair: "#211d1b", beard: "full",   age: "mid",   skin: "#dfb289" },
    haebaru_aji:     { kind: "warrior",   bg: ["#332212", "#7a4e1e"], robe: "#8c5218", accent: "#ffd35c", hair: "#1d1a18", beard: "short",  age: "mid",   skin: "#dba97e" },
    chinaha_aji:     { kind: "island",    bg: ["#122e2b", "#246b62"], robe: "#1e5e56", accent: "#f2ca5c", hair: "#24211e", beard: "full",   age: "mid",   skin: "#d8a67b" },
    kume_nakagusuku: { kind: "island",    bg: ["#152b30", "#2a5d69"], robe: "#23525e", accent: "#f0c65a", hair: "#1c1a19", beard: "short",  age: "young", skin: "#dca97e" },
    samekawa_r:      { kind: "island",    bg: ["#2e2012", "#754c20"], robe: "#7a4d1e", accent: "#f5cc60", hair: "#3d3833", beard: "full",   age: "elder", skin: "#d9a77c" },
    amami_ufuya:     { kind: "island",    bg: ["#162638", "#2d5178"], robe: "#28496e", accent: "#f0c455", hair: "#211e1c", beard: "full",   age: "mid",   skin: "#d7a47a" },
    kaneshigawa:     { kind: "island",    bg: ["#102c36", "#1e637a"], robe: "#195970", accent: "#ffd460", hair: "#1b1918", beard: "short",  age: "young", skin: "#dba87c" },
    nagata_ufuya:    { kind: "island",    bg: ["#2e1320", "#6e2240"], robe: "#661e3a", accent: "#f2c65c", hair: "#2d2926", beard: "thin",   age: "mid",   skin: "#deb086" },
    keraikedashiro:  { kind: "island",    bg: ["#291522", "#632846"], robe: "#59223d", accent: "#f0c455", hair: "#1e1b1a", beard: "full",   age: "mid",   skin: "#d6a278" },

    // 薩摩・島津軍（3将）
    kabayama_hisataka:{ kind: "satsuma",  bg: ["#181c26", "#384159"], robe: "#232a3b", accent: "#d94336", hair: "#262321", beard: "short",  age: "mid",   skin: "#e0b68e" },
    hirata_masumune: { kind: "satsuma",   bg: ["#1e1924", "#473754"], robe: "#2b2336", accent: "#e85c42", hair: "#1c1a19", beard: "full",   age: "mid",   skin: "#dca97e" },
    shimazu_iehisa:  { kind: "satsuma",   bg: ["#141a26", "#2e3d5c"], robe: "#1f2b44", accent: "#f2c65a", hair: "#1b1918", beard: "thin",   age: "mid",   skin: "#e4be97" }
  };

  function hashId(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function inferProfile(id, meta = {}) {
    if (PROFILES[id]) return PROFILES[id];
    const h = hashId(String(id || "ryukyu"));
    const title = String(meta.title || meta.historicalRole || "");
    const name = String(meta.name || "");
    const isFemale = /王女|王妃|神女|歌人|女傑|聞得/.test(title + name);
    const isKing = /王|世子/.test(title);
    const isWarrior = /将|武|按司|猛/.test(title);
    const palettes = [
      ["#1a2b3c", "#345978"], ["#2b1c18", "#693b2e"], ["#192e25", "#32634e"],
      ["#251b33", "#523a73"], ["#2c2214", "#6e5229"], ["#172936", "#2d5973"]
    ];
    const robes = ["#8c2e24", "#24527a", "#266146", "#5e3875", "#7a5122", "#354b66"];
    return {
      kind: isFemale ? "woman" : isKing ? "king" : isWarrior ? "warrior" : "scholar",
      bg: palettes[h % palettes.length],
      robe: robes[(h >> 3) % robes.length],
      accent: "#f0c65a",
      hair: (h % 5 === 0) ? "#4a4642" : "#1e1b19",
      beard: isFemale ? "none" : ["none", "thin", "short", "full", "long"][h % 5],
      age: (h % 4 === 0) ? "elder" : (h % 3 === 0) ? "young" : "mid",
      skin: ["#e8c5a0", "#e2ba92", "#dcb087", "#e6c19b"][h % 4],
      hat: (h % 2 === 0) ? "purple" : "yellow"
    };
  }

  function buildPortraitSvg(id, meta = {}) {
    const p = inferProfile(id, meta);
    const uid = String(id || "p").replace(/[^a-zA-Z0-9_]/g, "_");
    const isWoman = p.kind === "woman" || p.kind === "priestess";
    const isSatsuma = p.kind === "satsuma";
    const isMonk = p.kind === "monk";

    // 背景・油彩ライティング
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <radialGradient id="bg_${uid}" cx="50%" cy="38%" r="68%">
          <stop offset="0%" stop-color="${p.bg[1]}"/>
          <stop offset="100%" stop-color="${p.bg[0]}"/>
        </radialGradient>
        <linearGradient id="skin_${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${p.skin}"/>
          <stop offset="100%" stop-color="#c4946c"/>
        </linearGradient>
        <linearGradient id="robe_${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${p.robe}"/>
          <stop offset="100%" stop-color="#141418"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill="url(#bg_${uid})"/>
      <circle cx="60" cy="48" r="44" fill="rgba(255,228,168,0.10)"/>
      <!-- 遠景の石垣・海のほのかなシルエット -->
      <path d="M0 95 Q35 84 65 92 T120 88 L120 120 L0 120 Z" fill="rgba(0,0,0,0.25)"/>
    `;

    // 肩・衣装
    svg += `
      <path d="M12 120 C16 90 34 80 60 80 C86 80 104 90 108 120 Z" fill="url(#robe_${uid})" stroke="rgba(0,0,0,0.35)" stroke-width="1.5"/>
      <!-- 襟の重ね・紅型/金縁 -->
      <path d="M40 82 L60 112 L80 82 L73 80 L60 100 L47 80 Z" fill="${p.accent}" opacity="0.9"/>
      <path d="M44 82 L60 106 L76 82" fill="none" stroke="#fff7dc" stroke-width="1.4" opacity="0.65"/>
    `;

    // 薩摩武将の甲冑肩当て＆丸に十文字
    if (isSatsuma) {
      svg += `
        <path d="M16 96 L36 86 L34 112 L12 114 Z" fill="#2c3342" stroke="${p.accent}" stroke-width="1.6"/>
        <path d="M104 96 L84 86 L86 112 L108 114 Z" fill="#2c3342" stroke="${p.accent}" stroke-width="1.6"/>
        <circle cx="60" cy="108" r="7" fill="none" stroke="#ffd86b" stroke-width="1.6"/>
        <path d="M55 108 H65 M60 103 V113" stroke="#ffd86b" stroke-width="1.6"/>
      `;
    } else if (isMonk) {
      // 袈裟
      svg += `<path d="M32 86 L88 116 L76 120 L24 98 Z" fill="${p.accent}" opacity="0.85"/>`;
    } else if (p.kind === "priestess") {
      // 勾玉の首飾り
      svg += `
        <path d="M43 85 Q60 98 77 85" fill="none" stroke="#48d492" stroke-width="2.4"/>
        <circle cx="60" cy="94" r="4" fill="#3ee089" stroke="#fff8d6" stroke-width="1"/>
      `;
    }

    // 首と顎の影
    svg += `
      <rect x="51" y="68" width="18" height="17" rx="6" fill="#c99a72"/>
      <ellipse cx="60" cy="76" rx="10" ry="5" fill="rgba(75,38,16,0.28)"/>
    `;

    // 後ろ髪（女性・長髪）
    if (isWoman) {
      svg += `<path d="M34 46 C30 68 32 88 38 96 L82 96 C88 88 90 68 86 46 Z" fill="${p.hair}"/>`;
    }

    // 耳
    svg += `
      <ellipse cx="37" cy="54" rx="4.2" ry="6.5" fill="${p.skin}" stroke="rgba(120,70,40,0.35)" stroke-width="1"/>
      <ellipse cx="83" cy="54" rx="4.2" ry="6.5" fill="${p.skin}" stroke="rgba(120,70,40,0.35)" stroke-width="1"/>
    `;

    // 顔輪郭
    const faceRx = isWoman ? 21 : 22.5;
    const faceRy = isWoman ? 25 : 26;
    svg += `<ellipse cx="60" cy="51" rx="${faceRx}" ry="${faceRy}" fill="url(#skin_${uid})" stroke="rgba(90,48,24,0.28)" stroke-width="1.2"/>`;

    // 頬のわずかな血色・陰影
    svg += `
      <ellipse cx="47" cy="58" rx="5.5" ry="3" fill="${isWoman ? "rgba(215,92,98,0.22)" : "rgba(160,82,52,0.14)"}"/>
      <ellipse cx="73" cy="58" rx="5.5" ry="3" fill="${isWoman ? "rgba(215,92,98,0.22)" : "rgba(160,82,52,0.14)"}"/>
    `;

    // 眉・目・鼻・口
    const browY = isWoman ? 44.5 : 43.5;
    const browThick = isWoman ? 1.8 : (p.kind === "warrior" || isSatsuma || p.kind === "island") ? 3.1 : 2.4;
    const browTilt = (p.kind === "warrior" || isSatsuma) ? 2.2 : 0.6;
    svg += `
      <path d="M43 ${browY + browTilt} Q50 ${browY - 2} 56 ${browY + 1}" fill="none" stroke="${p.hair === "bald" ? "#45403c" : p.hair}" stroke-width="${browThick}" stroke-linecap="round"/>
      <path d="M77 ${browY + browTilt} Q70 ${browY - 2} 64 ${browY + 1}" fill="none" stroke="${p.hair === "bald" ? "#45403c" : p.hair}" stroke-width="${browThick}" stroke-linecap="round"/>
      <!-- 目 -->
      <ellipse cx="49.5" cy="50.5" rx="4.2" ry="${isWoman ? 2.7 : 2.3}" fill="#fffdf8"/>
      <ellipse cx="70.5" cy="50.5" rx="4.2" ry="${isWoman ? 2.7 : 2.3}" fill="#fffdf8"/>
      <circle cx="49.8" cy="50.5" r="${isWoman ? 2.2 : 2.0}" fill="#1f1612"/>
      <circle cx="70.2" cy="50.5" r="${isWoman ? 2.2 : 2.0}" fill="#1f1612"/>
      <circle cx="50.6" cy="49.8" r="0.7" fill="#fff"/>
      <circle cx="71.0" cy="49.8" r="0.7" fill="#fff"/>
      <path d="M45 49.5 Q49.5 47.4 54 49.6" fill="none" stroke="#241914" stroke-width="1.2"/>
      <path d="M66 49.6 Q70.5 47.4 75 49.5" fill="none" stroke="#241914" stroke-width="1.2"/>
      <!-- 鼻 -->
      <path d="M60 50 L58.8 59.2 L61.8 59.5" fill="none" stroke="rgba(110,64,38,0.52)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- 口 -->
      <path d="${isWoman ? "M54.5 65 Q60 68.5 65.5 65" : "M53.5 65.8 Q60 67.2 66.5 65.8"}" fill="none" stroke="${isWoman ? "#b8404c" : "#7d4432"}" stroke-width="${isWoman ? 2.2 : 1.8}" stroke-linecap="round"/>
    `;

    // 年齢のほうれい線（年長者）
    if (p.age === "elder") {
      svg += `
        <path d="M47 59 Q49 63 51 66" fill="none" stroke="rgba(110,64,38,0.28)" stroke-width="1"/>
        <path d="M73 59 Q71 63 69 66" fill="none" stroke="rgba(110,64,38,0.28)" stroke-width="1"/>
      `;
    }

    // 髭（男性）
    if (!isWoman && !isMonk && p.beard && p.beard !== "none") {
      const bCol = p.hair === "bald" ? "#45403c" : p.hair;
      if (p.beard === "thin") {
        svg += `<path d="M51 63 Q60 61 69 63" fill="none" stroke="${bCol}" stroke-width="1.7" stroke-linecap="round"/>
                <path d="M56 71 Q60 76 64 71" fill="none" stroke="${bCol}" stroke-width="2" stroke-linecap="round"/>`;
      } else if (p.beard === "short") {
        svg += `<path d="M49 63 Q60 60 71 63" fill="none" stroke="${bCol}" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M50 69 Q60 79 70 69 L67 75 Q60 80 53 75 Z" fill="${bCol}" opacity="0.88"/>`;
      } else if (p.beard === "full") {
        svg += `<path d="M40 58 C42 74 51 82 60 82 C69 82 78 74 80 58 C76 64 70 66 60 66 C50 66 44 64 40 58 Z" fill="${bCol}" opacity="0.88"/>
                <path d="M53.5 65.8 Q60 67 66.5 65.8" fill="none" stroke="#c88d72" stroke-width="1.5"/>`;
      } else if (p.beard === "long") {
        svg += `<path d="M48 63 Q60 60 72 63" fill="none" stroke="${bCol}" stroke-width="2.4" stroke-linecap="round"/>
                <path d="M52 68 C52 82 56 91 60 93 C64 91 68 82 68 68 Q60 72 52 68 Z" fill="${bCol}" opacity="0.9"/>`;
      }
    }

    // 髪型・冠・兜・鉢巻
    if (isMonk) {
      // 剃髪ハイライト
      svg += `<ellipse cx="55" cy="33" rx="10" ry="5" fill="rgba(255,245,230,0.22)"/>`;
    } else if (isWoman) {
      // 琉球からじ結髪＋金簪（ジーファー）
      svg += `
        <path d="M36 46 C36 26 48 22 60 22 C72 22 84 26 84 46 C78 36 70 33 60 33 C50 33 42 36 36 46 Z" fill="${p.hair}"/>
        <ellipse cx="60" cy="21" rx="13" ry="8.5" fill="${p.hair}"/>
        <line x1="40" y1="22" x2="80" y2="18" stroke="${p.accent}" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="80" cy="18" r="3.4" fill="#ffe68c"/>
      `;
    } else if (isSatsuma) {
      // 戦国兜（前立て付き）
      svg += `
        <path d="M32 42 C34 22 46 16 60 16 C74 16 86 22 88 42 Z" fill="#232936" stroke="#8b9ab0" stroke-width="1.5"/>
        <path d="M26 43 Q60 35 94 43 L90 48 Q60 41 30 48 Z" fill="#181d26" stroke="${p.accent}" stroke-width="1.4"/>
        <!-- 金の前立て（角・丸に十文字） -->
        <path d="M60 28 L46 10 L54 22 Z M60 28 L74 10 L66 22 Z" fill="#f5ca54"/>
        <circle cx="60" cy="26" r="5" fill="#1b2230" stroke="#ffd86b" stroke-width="1.5"/>
        <path d="M57 26 H63 M60 23 V29" stroke="#ffd86b" stroke-width="1.4"/>
      `;
    } else if (p.kind === "king") {
      // 琉球国王の玉冠（たまんちゃーぶい）
      svg += `
        <path d="M36 42 C38 30 46 27 60 27 C74 27 82 30 84 42 C78 36 70 34 60 34 C50 34 42 36 36 42 Z" fill="${p.hair}"/>
        <path d="M39 34 L42 15 Q60 9 78 15 L81 34 Q60 29 39 34 Z" fill="#1c191a" stroke="#f5ca52" stroke-width="1.8"/>
        <path d="M43 22 H77 M42 28 H78" stroke="#f5ca52" stroke-width="1.6" stroke-dasharray="3 3"/>
        <circle cx="60" cy="20" r="3.2" fill="#e63e32" stroke="#ffe588" stroke-width="1"/>
        <line x1="34" y1="25" x2="86" y2="25" stroke="#ffd86b" stroke-width="2.4" stroke-linecap="round"/>
      `;
    } else if (p.kind === "scholar") {
      // 紫冠・黄冠（ハチマチ）または明式烏紗帽
      const hatCol = p.hat === "ming" ? "#1e222b" : p.hat === "yellow" ? "#c99528" : "#6b2f78";
      svg += `
        <path d="M36 43 C38 31 48 28 60 28 C72 28 82 31 84 43 C78 37 70 35 60 35 C50 35 42 37 36 43 Z" fill="${p.hair}"/>
        <path d="M37 36 C38 20 48 16 60 16 C72 16 82 20 83 36 Q60 31 37 36 Z" fill="${hatCol}" stroke="#f2ca5c" stroke-width="1.4"/>
        ${p.hat === "ming"
          ? `<path d="M24 31 L39 29 M81 29 L96 31" stroke="#1e222b" stroke-width="4" stroke-linecap="round"/>`
          : `<path d="M39 27 Q60 22 81 27" fill="none" stroke="rgba(255,236,180,0.55)" stroke-width="1.6"/>`}
      `;
    } else {
      // 武将・離島按司（琉球鉢巻・カタカシラ結髪）
      svg += `
        <path d="M35 45 C36 25 48 20 60 20 C72 20 84 25 85 45 C79 36 70 33 60 33 C50 33 41 36 35 45 Z" fill="${p.hair}"/>
        <ellipse cx="60" cy="19" rx="10" ry="6.5" fill="${p.hair}"/>
        <path d="M36 36 Q60 30 84 36 L83 41 Q60 35 37 41 Z" fill="${p.kind === "island" ? "#b8332a" : "#c9922b"}" stroke="#ffe696" stroke-width="1.1"/>
        <line x1="45" y1="20" x2="75" y2="17" stroke="#f5cb5c" stroke-width="2.2" stroke-linecap="round"/>
      `;
    }

    // 油彩額縁風のビネット仕上げ
    svg += `
      <rect x="1.5" y="1.5" width="117" height="117" rx="10" fill="none" stroke="rgba(240,198,90,0.45)" stroke-width="2.5"/>
    </svg>`;

    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg.replace(/\s+/g, " ").trim());
  }

  function getGeneratedPortraitUri(id, meta = {}) {
    const key = `${id}|${meta.title || ""}`;
    if (cache.has(key)) return cache.get(key);
    const uri = buildPortraitSvg(id, meta);
    cache.set(key, uri);
    return uri;
  }

  return {
    getGeneratedPortraitUri,
    PROFILES
  };
});
