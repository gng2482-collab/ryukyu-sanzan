/* ==========================================================
   琉球三山統一 — V3 UI
   ・15世紀古琉球マップ＆現実的海路・行軍消耗表示
   ・コマンド実行時の地図ビジュアル演出（進軍・進貢船・使者・数値ポップ）
   ・3合インタラクティブ・カード（じゃんけん＋切り札＋会心）合戦
   ・お任せプレイ（1期／自動進行）
   ・歴代オールスター「琉球群雄集結」IFモード＆凝ったSVG肖像
   ・神女・ユタのお告げシステム
   ========================================================== */
(function () {
  "use strict";

  const Engine = window.RyukyuEngine;
  const BGM = window.RyukyuBGM;
  const TI = window.RyukyuTacticsItems;
  const SG = window.RyukyuSiteGuide;
  let bgmStartedOnce = false;
  let RAW_DATA = null;
  let IDX = null;
  let STATE = null;
  let selectedActorId = null;
  let activeMapFx = [];
  let fxSeq = 0;
  let autoPlayTimer = null;
  let autoSpeedKey = "normal";
  let lastSpectatorText = "";
  let lastResSnap = { gold: null, food: null, prestige: null };

  const AUTO_SPEEDS = {
    slow:   { ms: 2600, label: "🐢 じっくり" },
    normal: { ms: 1650, label: "🚶 ふつう" },
    fast:   { ms: 850,  label: "🏃 はやめ" },
    turbo:  { ms: 340,  label: "⚡ 超高速" }
  };

  // ワイド戦略地図カメラ（1280×780 固定）
  const MAP_W = 1280;
  const MAP_H = 780;
  const MAP_IMG = "試作_琉球三山統一_app/assets/okinawa_wide_map.png?v=1";
  const CAM_PRESETS = {
    all:   { x: 12,  y: 18,  w: 1200, h: 720 },
    south: { x: 20,  y: 235, w: 660,  h: 425 },
    north: { x: 520, y: 35,  w: 690,  h: 445 }
  };
  let camMode = "all";
  let cam = { ...CAM_PRESETS.all };

  function getPlaceXY(pl) {
    if (!pl) return { x: 0, y: 0 };
    return { x: pl.wx ?? pl.px, y: pl.wy ?? pl.py };
  }

  // ==================== 効果音（Web Audio API 琉球音階＆和太鼓） ====================
  let sfxEnabled = true;
  let audioCtx = null;

  function ensureAudio() {
    if (!sfxEnabled) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playTone(freq, dur, type = "triangle", gainVal = 0.14, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(gainVal, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  const SFX = {
    click() { playTone(520, 0.06, "triangle", 0.07); },
    taiko() {
      const ctx = ensureAudio();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.28);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.36);
    },
    clash() {
      playTone(880, 0.08, "sawtooth", 0.08, 0);
      playTone(620, 0.11, "square", 0.06, 0.05);
      this.taiko();
    },
    trump() {
      [392.0, 493.9, 587.3, 784.0].forEach((f, i) => playTone(f, 0.26, "triangle", 0.11, i * 0.055));
      this.taiko();
    },
    oracle() {
      // 神秘的な御嶽の鈴・琉球音階高音
      [523.3, 659.3, 698.5, 987.8, 1046.5].forEach((f, i) => playTone(f, 0.36, "sine", 0.08, i * 0.08));
    },
    diplomacy() {
      [261.6, 329.6, 349.2, 392.0].forEach((f, i) => playTone(f, 0.22, "triangle", 0.09, i * 0.07));
    },
    victory() {
      [261.6, 329.6, 349.2, 392.0, 493.9, 523.3].forEach((f, i) => playTone(f, 0.32, "triangle", 0.12, i * 0.09));
    },
    defeat() {
      [349.2, 329.6, 261.6, 196.0].forEach((f, i) => playTone(f, 0.3, "sawtooth", 0.07, i * 0.12));
    },
    positive() {
      // プラスイベント（吉報・加入・同盟・世界遺産解放・生還）：明るく華やかな琉球上昇チャイム
      [523.25, 659.25, 783.99, 987.77, 1046.50].forEach((f, i) => {
        playTone(f, 0.28, "triangle", 0.11, i * 0.065);
        playTone(f * 2, 0.18, "sine", 0.035, i * 0.065 + 0.01);
      });
    },
    negative() {
      // マイナスイベント（悲報・処断・敵登用・失敗・危機）：重く沈む短調の下降音＋鈍い太鼓
      [349.23, 311.13, 293.66, 220.00].forEach((f, i) => {
        playTone(f, 0.34, "sawtooth", 0.075, i * 0.11);
      });
      const ctx = ensureAudio();
      if (ctx) {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(98, t);
        osc.frequency.exponentialRampToValueAtTime(38, t + 0.38);
        g.gain.setValueAtTime(0.28, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.44);
      }
    },
    bossAlarm() {
      // 強敵襲来・緊急警報
      [220.0, 233.08, 220.0, 164.81].forEach((f, i) => playTone(f, 0.30, "sawtooth", 0.11, i * 0.14));
      this.taiko();
      setTimeout(() => this.taiko(), 240);
    },
    invasion() {
      // 都道府県大戦風の法螺貝＆連打太鼓の開戦インパクト音
      playTone(196.0, 0.45, "sawtooth", 0.13, 0);
      playTone(293.7, 0.55, "sawtooth", 0.12, 0.10);
      this.taiko();
      setTimeout(() => this.taiko(), 180);
      setTimeout(() => this.clash(), 420);
    }
  };

  // ==================== 顔グラフィック（全71名・統一油彩歴史画JPG） ====================
  const PORTRAIT_FILES = {
    hashi: "試作_琉球三山統一_app/assets/portraits/hashi.jpg?v=6",
    shisho: "試作_琉球三山統一_app/assets/portraits/shisho.jpg?v=6",
    gosamaru: "試作_琉球三山統一_app/assets/portraits/gosamaru.jpg?v=6",
    kaiki: "試作_琉球三山統一_app/assets/portraits/kaiki.jpg?v=6",
    chu: "試作_琉球三山統一_app/assets/portraits/chu.jpg?v=6",
    hananchi: "試作_琉球三山統一_app/assets/portraits/hananchi.jpg?v=6",
    honbu: "試作_琉球三山統一_app/assets/portraits/honbu.jpg?v=6",
    taromai: "試作_琉球三山統一_app/assets/portraits/taromai.jpg?v=6",
    aji: "試作_琉球三山統一_app/assets/portraits/aji.jpg?v=6",
    nago: "試作_琉球三山統一_app/assets/portraits/aji.jpg?v=6",
    haneji: "試作_琉球三山統一_app/assets/portraits/aji.jpg?v=6",
    kunigami: "試作_琉球三山統一_app/assets/portraits/aji.jpg?v=6",
    katsuren: "試作_琉球三山統一_app/assets/portraits/aji.jpg?v=6",
    // 群雄集結＋神女・ユタ
    momotofumiagari: "試作_琉球三山統一_app/assets/portraits/momotofumiagari.jpg?v=6",
    ogiyaka: "試作_琉球三山統一_app/assets/portraits/ogiyaka.jpg?v=6",
    shoshin: "試作_琉球三山統一_app/assets/portraits/shoshin.jpg?v=6",
    oniufugusuku: "試作_琉球三山統一_app/assets/portraits/oniufugusuku.jpg?v=6",
    amawari: "試作_琉球三山統一_app/assets/portraits/amawari.jpg?v=7",
    oyake_akahachi: "試作_琉球三山統一_app/assets/portraits/oyake_akahachi.jpg?v=6",
    nakasone: "試作_琉球三山統一_app/assets/portraits/nakasone.jpg?v=6",
    jana_rizan: "試作_琉球三山統一_app/assets/portraits/jana_rizan.jpg?v=6",
    noro_yuta: "試作_琉球三山統一_app/assets/portraits/noro_yuta.jpg?v=6",
    // バッチ1：主要城主・大政治家（10名）
    eiso: "試作_琉球三山統一_app/assets/portraits/eiso.jpg?v=8",
    shunten: "試作_琉球三山統一_app/assets/portraits/shunten.jpg?v=8",
    shoen: "試作_琉球三山統一_app/assets/portraits/shoen.jpg?v=8",
    shotaikyu: "試作_琉球三山統一_app/assets/portraits/shotaikyu.jpg?v=8",
    shonei: "試作_琉球三山統一_app/assets/portraits/shonei.jpg?v=8",
    gima_shinjo: "試作_琉球三山統一_app/assets/portraits/gima_shinjo.jpg?v=8",
    haneji_choshu: "試作_琉球三山統一_app/assets/portraits/haneji_choshu.jpg?v=8",
    saion: "試作_琉球三山統一_app/assets/portraits/saion.jpg?v=8",
    tei_junsoku: "試作_琉球三山統一_app/assets/portraits/tei_junsoku.jpg?v=8",
    giwan_choho: "試作_琉球三山統一_app/assets/portraits/giwan_choho.jpg?v=8",
    // バッチ2：城主（後半）・女性英傑・名君（9名）
    tamagusuku_chokun: "試作_琉球三山統一_app/assets/portraits/tamagusuku_chokun.jpg?v=8",
    makishi_chochu: "試作_琉球三山統一_app/assets/portraits/makishi_chochu.jpg?v=8",
    chinaha_aji: "試作_琉球三山統一_app/assets/portraits/chinaha_aji.jpg?v=8",
    onna_nabe: "試作_琉球三山統一_app/assets/portraits/onna_nabe.jpg?v=8",
    yoshiya_chiru: "試作_琉球三山統一_app/assets/portraits/yoshiya_chiru.jpg?v=8",
    kikoe_okimi: "試作_琉球三山統一_app/assets/portraits/kikoe_okimi.jpg?v=8",
    shosei: "試作_琉球三山統一_app/assets/portraits/shosei.jpg?v=8",
    shokei: "試作_琉球三山統一_app/assets/portraits/shokei.jpg?v=9",
    shotai: "試作_琉球三山統一_app/assets/portraits/shotai.jpg?v=9",
    // バッチ3：古琉球の王・使節・重臣（9名）
    shokinpuku: "試作_琉球三山統一_app/assets/portraits/shokinpuku.jpg?v=8",
    satto_r: "試作_琉球三山統一_app/assets/portraits/satto_r.jpg?v=8",
    bunei_r: "試作_琉球三山統一_app/assets/portraits/bunei_r.jpg?v=8",
    taiki_r: "試作_琉球三山統一_app/assets/portraits/taiki_r.jpg?v=8",
    oooso_r: "試作_琉球三山統一_app/assets/portraits/oooso_r.jpg?v=8",
    shosatto_r: "試作_琉球三山統一_app/assets/portraits/shosatto_r.jpg?v=8",
    samekawa_r: "試作_琉球三山統一_app/assets/portraits/samekawa_r.jpg?v=8",
    shoseni: "試作_琉球三山統一_app/assets/portraits/shoseni.jpg?v=8",
    asato_ufuya: "試作_琉球三山統一_app/assets/portraits/asato_ufuya.jpg?v=8",
    // バッチ4：近世琉球の国王・政治家・学者・名僧（9名）
    noguni_sokan: "試作_琉球三山統一_app/assets/portraits/noguni_sokan.jpg?v=8",
    wang_mao_r: "試作_琉球三山統一_app/assets/portraits/wang_mao_r.jpg?v=8",
    heshikiya_chobin: "試作_琉球三山統一_app/assets/portraits/heshikiya_chobin.jpg?v=8",
    shoboku: "試作_琉球三山統一_app/assets/portraits/shoboku.jpg?v=8",
    shoshitsu: "試作_琉球三山統一_app/assets/portraits/shoshitsu.jpg?v=9",
    saitaku: "試作_琉球三山統一_app/assets/portraits/saitaku.jpg?v=8",
    tei_heitetsu: "試作_琉球三山統一_app/assets/portraits/tei_heitetsu.jpg?v=8",
    kikuin: "試作_琉球三山統一_app/assets/portraits/kikuin.jpg?v=8",
    shoiku: "試作_琉球三山統一_app/assets/portraits/shoiku.jpg?v=8",
    // バッチ5：離島・勝連・中城の武将たち（8名）
    morichika: "試作_琉球三山統一_app/assets/portraits/morichika.jpg?v=8",
    moriharu: "試作_琉球三山統一_app/assets/portraits/moriharu.jpg?v=8",
    haebaru_aji: "試作_琉球三山統一_app/assets/portraits/haebaru_aji.jpg?v=8",
    katsuren_taisho: "試作_琉球三山統一_app/assets/portraits/katsuren_taisho.jpg?v=8",
    kume_nakagusuku: "試作_琉球三山統一_app/assets/portraits/kume_nakagusuku.jpg?v=8",
    kaneshigawa: "試作_琉球三山統一_app/assets/portraits/kaneshigawa.jpg?v=8",
    nagata_ufuya: "試作_琉球三山統一_app/assets/portraits/nagata_ufuya.jpg?v=8",
    keraikedashiro: "試作_琉球三山統一_app/assets/portraits/keraikedashiro.jpg?v=8",
    // バッチ6：薩摩軍・王府遠征将・幕末重臣（8名）
    shimazu_iehisa: "試作_琉球三山統一_app/assets/portraits/shimazu_iehisa.jpg?v=8",
    kabayama_hisataka: "試作_琉球三山統一_app/assets/portraits/kabayama_hisataka.jpg?v=8",
    hirata_masumune: "試作_琉球三山統一_app/assets/portraits/hirata_masumune.jpg?v=8",
    amami_ufuya: "試作_琉球三山統一_app/assets/portraits/amami_ufuya.jpg?v=8",
    onga_choko: "試作_琉球三山統一_app/assets/portraits/onga_choko.jpg?v=8",
    mo_hogi: "試作_琉球三山統一_app/assets/portraits/mo_hogi.jpg?v=8",
    shoshoi: "試作_琉球三山統一_app/assets/portraits/shoshoi.jpg?v=8",
    osato_aji: "試作_琉球三山統一_app/assets/portraits/osato_aji.jpg?v=8",
    // 図鑑（historical.people）の _r なしID向けエイリアス
    satto: "試作_琉球三山統一_app/assets/portraits/satto_r.jpg?v=8",
    bunei: "試作_琉球三山統一_app/assets/portraits/bunei_r.jpg?v=8",
    taiki: "試作_琉球三山統一_app/assets/portraits/taiki_r.jpg?v=8",
    oooso: "試作_琉球三山統一_app/assets/portraits/oooso_r.jpg?v=8",
    shosatto: "試作_琉球三山統一_app/assets/portraits/shosatto_r.jpg?v=8",
    samekawa: "試作_琉球三山統一_app/assets/portraits/samekawa_r.jpg?v=8",
    wang_mao: "試作_琉球三山統一_app/assets/portraits/wang_mao_r.jpg?v=8"
  };

  const CREST_CACHE = new Map();
  function resolveOfficerNameForCrest(id) {
    if (!id) return "琉";
    if (STATE?.officers?.[id]?.name) return STATE.officers[id].name;
    if (IDX?.peopleById?.[id]?.name) return IDX.peopleById[id].name;
    const gd = window.RyukyuGrandData;
    if (gd?.GRAND_LORDS) {
      for (const l of gd.GRAND_LORDS) {
        if (l.officerId === id) return l.name;
        for (const r of l.retainers || []) if (r.id === id) return r.name;
      }
      for (const s of gd.SATSUMA_OFFICERS || []) if (s.id === id) return s.name;
    }
    const sd = window.RyukyuScenariosData;
    if (sd?.S2_FACTIONS) {
      for (const f of sd.S2_FACTIONS) for (const o of f.officers || []) if (o.id === id) return o.name;
    }
    if (sd?.S3_CONFIG) {
      for (const f of [sd.S3_CONFIG.playerFaction, ...(sd.S3_CONFIG.rivalFactions || [])]) {
        for (const o of f?.officers || []) if (o.id === id) return o.name;
      }
    }
    return String(id).slice(0, 2);
  }

  function buildLacquerCrestUri(id) {
    const name = resolveOfficerNameForCrest(id);
    const key = `${id}|${name}`;
    if (CREST_CACHE.has(key)) return CREST_CACHE.get(key);
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    h = Math.abs(h);
    const palettes = [
      ["#2a1416", "#6b2326", "#f0c966"], // 首里朱漆
      ["#122336", "#25496b", "#efd07a"], // 琉球藍
      ["#162b22", "#285943", "#ebd075"], // やんばる深緑
      ["#251833", "#4c2f69", "#f2cf72"], // 紫冠の紫
      ["#2b2013", "#614521", "#f5d378"], // 古琉球金茶
      ["#142a2e", "#245760", "#efd17c"]  // 東シナ海青緑
    ];
    const [bg0, bg1, gold] = palettes[h % palettes.length];
    const clean = name.replace(/（.*?）|\(.*?\)/g, "").trim();
    const label = clean.length <= 2 ? clean : clean.slice(0, 2);
    const sub = clean.length > 2 ? clean.slice(2, 4) : "";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <radialGradient id="g" cx="50%" cy="38%" r="70%">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg0}"/>
        </radialGradient>
      </defs>
      <rect width="120" height="120" fill="url(#g)"/>
      <rect x="4" y="4" width="112" height="112" rx="10" fill="none" stroke="${gold}" stroke-width="2.2" opacity="0.72"/>
      <circle cx="60" cy="60" r="44" fill="rgba(0,0,0,0.22)" stroke="${gold}" stroke-width="2"/>
      <circle cx="60" cy="60" r="39" fill="none" stroke="${gold}" stroke-width="0.9" stroke-dasharray="3 3" opacity="0.75"/>
      <text x="60" y="${sub ? 57 : 69}" text-anchor="middle" fill="#fff7e2" font-family="Hiragino Mincho ProN, Yu Mincho, serif" font-size="${sub ? 27 : 32}" font-weight="900" letter-spacing="2">${label}</text>
      ${sub ? `<text x="60" y="83" text-anchor="middle" fill="${gold}" font-family="Hiragino Mincho ProN, Yu Mincho, serif" font-size="18" font-weight="800" letter-spacing="2">${sub}</text>` : ""}
    </svg>`;
    const uri = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg.replace(/\s+/g, " ").trim());
    CREST_CACHE.set(key, uri);
    return uri;
  }

  const PROBED_PORTRAITS = new Set();
  function probeCustomPortrait(id) {
    if (!id || PORTRAIT_FILES[id] || PROBED_PORTRAITS.has(id) || typeof Image === "undefined") return;
    PROBED_PORTRAITS.add(id);
    const url = `試作_琉球三山統一_app/assets/portraits/${encodeURIComponent(id)}.jpg?v=8`;
    const img = new Image();
    img.onload = () => {
      PORTRAIT_FILES[id] = url;
      if (STATE && typeof renderAll === "function") renderAll();
    };
    img.src = url;
  }

  function getPortraitSrc(id) {
    if (!id) return PORTRAIT_FILES.aji;
    if (PORTRAIT_FILES[id]) return PORTRAIT_FILES[id];
    probeCustomPortrait(id);
    // 名前のある実在人物に他人の顔JPG（aji.jpg等）を使い回さない：専用JPG未配置時は琉球漆・金縁の紋章プレートを表示
    return buildLacquerCrestUri(id);
  }

  function renderPortraitHtml(id, size = 46, cls = "") {
    const src = getPortraitSrc(id);
    if (src) {
      return `<img src="${src}" alt="" class="portrait-img ${cls}" style="width:${size}px;height:${size}px;" />`;
    }
    const ch = (IDX?.peopleById[id]?.name || STATE?.officers[id]?.name || "琉").slice(0, 1);
    return `
      <span class="svg-portrait ${cls}" style="width:${size}px;height:${size}px;">
        <svg viewBox="0 0 44 44" aria-hidden="true">
          <rect width="44" height="44" fill="#243f59"/>
          <circle cx="22" cy="22" r="17" fill="#325575" stroke="#c9922b" stroke-width="2"/>
          <text x="22" y="28" text-anchor="middle" fill="#fffaf0" font-size="16" font-weight="900">${esc(ch)}</text>
        </svg>
      </span>`;
  }

  // 5ステップのインタラクティブ・チュートリアル
  const TUTORIAL_STEPS = [
    {
      step: 1, speakerId: "shisho", speakerName: "尚思紹（中山王）",
      title: "15世紀の沖縄と勝利の目標を知ろう",
      text: "赤丸がわしら中山、青が北山、緑が南山、金色は各地の按司（領主）じゃ。1429年までに★の「首里・今帰仁・南山（島尻大里）」の3城を治め、北部按司と手を組めば三山統一！右上の「🤖 お任せ1手」や「🔮 お告げ」も試せるぞ！",
      nextLabel: "次へ：外交を体験する ▶", focusPlace: null, highlightBtn: null
    },
    {
      step: 2, speakerId: "hashi", speakerName: "尚巴志（中山世子）",
      title: "名護按司と交渉してみよう！",
      text: "北へ進むには、まず玄関口の「名護城跡」と手を結ぶのが王道だ。右パネルの「🤝 贈り物を添えて交渉する」を押してみよう！（自動で名護城跡を選んであるぞ）",
      nextLabel: null, focusPlace: "nago", highlightBtn: "btn-cmd-neg-gift"
    },
    {
      step: 3, speakerId: "shisho", speakerName: "尚思紹（中山王）",
      title: "那覇津（浮島）から明へ進貢しよう！",
      text: "見事！使者が飛び、名護城跡の通行許可が下りたぞ！次は「那覇津（浮島）」で「⚓ 対外交易・進貢」→「明へ進貢」を出航させよう。翌期に資金と威信がどっさり戻るぞ！",
      nextLabel: null, focusPlace: "naha", highlightBtn: "btn-open-trade"
    },
    {
      step: 4, speakerId: "hashi", speakerName: "尚巴志（中山世子）",
      title: "次の期へ進めてみよう！",
      text: "この期の行動（2回）を終えたぞ！右上の「次の期へ ▶」を押して、翌期の収入と相手勢力の動きを見てみよう！",
      nextLabel: null, focusPlace: null, highlightBtn: "btn-end-turn"
    },
    {
      step: 5, speakerId: "gosamaru", speakerName: "護佐丸（山田按司）",
      title: "カード合戦と距離消耗のコツ（完了！）",
      text: "合戦では「⚔️ 突撃・🛡️ 堅守・💡 奇襲」の3すくみ＋武将の切り札で3合勝負します！遠くや長距離海路から攻めると移動中に兵が消耗するので、前線グスクへ兵を寄せてから出陣するのがコツです！",
      nextLabel: "チュートリアル完了・自由に遊ぶ！", focusPlace: "yamada", highlightBtn: null
    }
  ];
  let tutorialStep = 0;

  const SCENE_FILES = {
    battle_gusuku: "試作_琉球三山統一_app/assets/scenes/battle_gusuku.jpg",
    naha_trade: "試作_琉球三山統一_app/assets/scenes/naha_trade.jpg",
    shuri_title: "試作_琉球三山統一_app/assets/scenes/shuri_title.jpg"
  };

  const EVIDENCE_LABELS = {
    contemporary: { text: "同時代記録", cls: "ev-contemporary" },
    later: { text: "後世の史書・系図", cls: "ev-later" },
    tradition: { text: "地域・家系の伝承", cls: "ev-tradition" },
    archaeology: { text: "遺跡・発掘", cls: "ev-archaeology" },
    interpretation: { text: "研究・解説", cls: "ev-interpretation" }
  };

  const PROLOGUE_SLIDES = [
    {
      hero: SCENE_FILES.naha_trade,
      step: "序章 1 / 3 — 14世紀末",
      title: "三つの勢力が並び立つ海上の島・琉球",
      body: "14世紀後半、沖縄本島には各地に按司（あじ：地域の領主）が城（グスク）を築き、やがて北部の険しい山々を背負う「北山（山北）」、中部の「中山」、南部の「南山（山南）」が並び立ちました。1372年に中山王・察度（さっと）が明（中国）と通交を始め、三山は海を越えて交易を競いました。",
      chips: ["察度（さっと）", "泰期（たいき）", "楊載（ようさい）", "怕尼芝（はにじ）", "承察度（しょうさっと）"]
    },
    {
      hero: SCENE_FILES.battle_gusuku,
      step: "序章 2 / 3 — 1406年頃",
      title: "佐敷から興った尚巴志と、中山の王統交代",
      body: "沖縄本島南東の佐敷（さしき）を拠点とした尚巴志（しょうはし）は、1406年頃に旧中山王・武寧（ぶねい）を倒し、父の尚思紹（しょうししょう）を新たな中山王に立てたと後世の史書に伝わります。翌1407年、明は思紹を中山王に冊封（王として公認）しました。",
      chips: ["尚巴志（しょうはし）", "尚思紹（しょうししょう）", "武寧（ぶねい）", "佐敷上グスク", "浦添グスク"]
    },
    {
      hero: SCENE_FILES.battle_gusuku,
      step: "序章 3 / 3 — 1415年 秋（開幕）",
      title: "三山統一への最終局面、始まる",
      body: "南山では政変ののち、他魯毎（たるみー）が1415年に明から山南王に冊封されました。北部のやんばるには難攻不落の今帰仁グスクと北山王・攀安知（はんあんち）。中部には中城湾を望む勝連按司も控えています。陸路も沿岸海路も駆使して、1429年までに琉球統一を目指せ！",
      chips: ["他魯毎（たるみー）", "攀安知（はんあんち）", "本部平原（もとぶていばら）", "護佐丸（ごさまる）", "勝連按司・北部三按司"]
    }
  ];
  let prologueIdx = 0;

  async function loadGameData() {
    if (window.location.protocol !== "file:") {
      try {
        const res = await fetch("試作_琉球三山統一_app/data/ゲームデータ_琉球三山統一_2026-11-23.json?v=9");
        if (res.ok) return await res.json();
      } catch (_) {}
    }
    if (window.RYUKYU_GAME_DATA) return window.RYUKYU_GAME_DATA;
    throw new Error("ゲームデータの読み込みに失敗しました。");
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg) {
    const box = document.getElementById("toast-container");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  // 肌感覚ランク変換
  function troopsRank(n) { return n >= 1100 ? "大軍勢" : n >= 650 ? "精鋭部隊" : n >= 380 ? "中堅の備え" : "手薄"; }
  function defenseRank(n) { return n >= 80 ? "鉄壁の要害" : n >= 65 ? "堅固な石垣" : n >= 50 ? "頼れる城" : "簡易の砦"; }
  function devRank(n) { return n >= 65 ? "大いに栄える" : n >= 45 ? "活気あり" : "開拓の余地"; }

  // ==================== 地図上のコマンド演出アニメーション ====================
  function triggerMapEffects(fxList) {
    if (!fxList || fxList.length === 0) return;
    const now = Date.now();
    for (const fx of fxList) {
      const id = ++fxSeq;
      activeMapFx.push({ ...fx, id, expiresAt: now + 1750 });
    }
    // 顔グラの弾みアニメ
    const wrap = document.getElementById("speech-avatar-wrap");
    if (wrap) {
      wrap.classList.remove("bounce");
      void wrap.offsetWidth;
      wrap.classList.add("bounce");
    }
    setTimeout(() => {
      const t = Date.now();
      activeMapFx = activeMapFx.filter((x) => x.expiresAt > t);
      const fxG = document.getElementById("map-fx-svg");
      if (fxG && activeMapFx.length === 0) fxG.innerHTML = "";
    }, 1820);
  }

  function renderMapFxMarkup() {
    const now = Date.now();
    activeMapFx = activeMapFx.filter((x) => x.expiresAt > now);
    if (activeMapFx.length === 0) return "";

    const palette = {
      develop:   { color: "#3ee089", icon: "🌾" },
      recruit:   { color: "#ff664d", icon: "⚔️" },
      fortify:   { color: "#ffd86b", icon: "🏰" },
      diplomacy: { color: "#ffd966", icon: "📜" },
      trade:     { color: "#7ce6ff", icon: "⛵" },
      scheme:    { color: "#cc78ff", icon: "🔥" },
      attack:    { color: "#ff533d", icon: "⚔️" },
      move:      { color: "#ffbf54", icon: "🚩" },
      oracle:    { color: "#d58cff", icon: "🔮" }
    };

    let out = "";
    activeMapFx.forEach((fx, idx) => {
      const st = palette[fx.type] || { color: "#ffe07a", icon: "✨" };
      const toPl = STATE.places[fx.toId] || STATE.places.shuri;
      const fromPl = fx.fromId ? STATE.places[fx.fromId] : null;
      const pathId = `fxp_${fx.id}`;

      // 移動・進軍・使者・出航・侵攻のライン＋アニメーションアイコン
      const toXY = getPlaceXY(toPl);
      const fromXY = fromPl ? getPlaceXY(fromPl) : null;
      if (fx.type === "invasion" && fromXY && toPl) {
        const mx = (fromXY.x + toXY.x) / 2;
        const my = (fromXY.y + toXY.y) / 2 - 58;
        const d = `M ${fromXY.x},${fromXY.y} Q ${mx},${my} ${toXY.x},${toXY.y}`;
        out += `
          <path id="${pathId}" d="${d}" class="fx-invasion-line" stroke="${fx.color || "#ff4433"}"/>
          <text font-size="38" text-anchor="middle" dominant-baseline="central">⚔️
            <animateMotion dur="0.72s" repeatCount="1" fill="freeze"><mpath href="#${pathId}"/></animateMotion>
          </text>
          <g transform="translate(${toXY.x}, ${toXY.y})">
            <circle r="34" class="fx-burst-ring" stroke="#ff5533" style="animation-delay:0.45s"/>
            <circle r="22" class="fx-burst-ring" stroke="#ffe47a" style="animation-delay:0.55s"/>
          </g>
        `;
        return;
      }
      if (fx.type === "trade" && toPl) {
        const d = `M ${toXY.x},${toXY.y} Q ${toXY.x - 40},${toXY.y - 95} ${Math.max(24, toXY.x - 140)},65`;
        out += `
          <path id="${pathId}" d="${d}" class="fx-travel-line" stroke="${st.color}"/>
          <text font-size="28" text-anchor="middle" dominant-baseline="central">⛵
            <animateMotion dur="1.45s" repeatCount="1" fill="freeze"><mpath href="#${pathId}"/></animateMotion>
          </text>
        `;
      } else if (fromPl && toPl && fromPl.id !== toPl.id && fromXY) {
        const mx = (fromXY.x + toXY.x) / 2;
        const my = (fromXY.y + toXY.y) / 2 - 42;
        const d = `M ${fromXY.x},${fromXY.y} Q ${mx},${my} ${toXY.x},${toXY.y}`;
        out += `
          <path id="${pathId}" d="${d}" class="fx-travel-line" stroke="${st.color}"/>
          <text font-size="25" text-anchor="middle" dominant-baseline="central">${st.icon}
            <animateMotion dur="0.95s" repeatCount="1" fill="freeze"><mpath href="#${pathId}"/></animateMotion>
          </text>
        `;
      }

      // 対象拠点の衝撃波＋パーティクル＋フローティング数値ラベル
      if (toPl) {
        const sparks = [
          { dx: "-34px", dy: "-26px" }, { dx: "34px", dy: "-28px" },
          { dx: "-42px", dy: "8px" },   { dx: "42px", dy: "10px" },
          { dx: "-18px", dy: "-44px" }, { dx: "22px", dy: "-42px" }
        ];
        const yOff = -28 - idx * 24;
        const label = fx.label || st.icon;
        const pillW = Math.max(94, label.length * 14 + 22);
        out += `
          <g transform="translate(${toXY.x}, ${toXY.y})">
            <circle r="24" class="fx-burst-ring" stroke="${st.color}"/>
            ${fx.type === "oracle" || fx.type === "attack" ? `<circle r="14" class="fx-burst-ring" stroke="#fff4b8" style="animation-delay:0.15s"/>` : ""}
            ${sparks.map((sp) => `<circle r="4.5" fill="${st.color}" class="fx-spark" style="--dx:${sp.dx};--dy:${sp.dy};"/>`).join("")}
            <g class="fx-float-group">
              <rect x="${-pillW / 2}" y="${yOff - 16}" width="${pillW}" height="28" rx="14" fill="rgba(14, 30, 48, 0.94)" stroke="${st.color}" stroke-width="2.4"/>
              <text x="0" y="${yOff + 3}" text-anchor="middle" fill="#fffdf5" font-size="14" font-weight="900">${esc(label)}</text>
            </g>
          </g>
        `;
      }
    });
    return out;
  }

  // ==================== 都道府県大戦風・進軍＆侵攻カットイン演出 ====================
  function playInvasionMapEffect({ fromId, toId, kicker, title, sub, isEnemyInvasion = false, onDone }) {
    SFX.invasion();
    const banner = document.getElementById("invasion-banner");
    const stage = document.getElementById("map-stage");
    setCameraPreset("all");
    triggerMapEffects([{
      type: "invasion",
      fromId,
      toId,
      color: isEnemyInvasion ? "#ff2c55" : "#ff8822",
      label: isEnemyInvasion ? "🔥 敵軍侵攻！" : "⚔️ 進軍！"
    }]);
    renderMap();

    if (banner) {
      banner.className = `invasion-banner ${isEnemyInvasion ? "enemy-defense" : "player-attack"}`;
      banner.innerHTML = `
        <div class="invasion-banner-kicker">${esc(kicker)}</div>
        <div class="invasion-banner-title">${esc(title)}</div>
        ${sub ? `<div class="invasion-banner-sub">${esc(sub)}</div>` : ""}
      `;
    }
    if (stage) {
      stage.classList.remove("impact-shake");
      void stage.offsetWidth;
      stage.classList.add("impact-shake");
    }

    setTimeout(() => {
      if (banner) banner.classList.add("hidden");
      if (stage) stage.classList.remove("impact-shake");
      if (typeof onDone === "function") onDone();
    }, 920);
  }

  // ==================== ワイド戦略地図描画＆ズーム操作 ====================
  function applyViewBox() {
    const svg = document.getElementById("map-svg");
    if (svg) svg.setAttribute("viewBox", `${cam.x} ${cam.y} ${cam.w} ${cam.h}`);
  }

  function setCameraPreset(mode) {
    camMode = mode;
    cam = { ...(CAM_PRESETS[mode] || CAM_PRESETS.all) };
    applyViewBox();
    document.querySelectorAll(".zoom-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.cam === mode);
    });
  }

  function initMapPanZoom() {
    const wrap = document.getElementById("map-svg-wrap");
    if (!wrap) return;
    let dragging = false;
    let startX = 0, startY = 0;
    let origCam = null;

    wrap.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      const newW = Math.max(320, Math.min(MAP_W, cam.w * factor));
      const newH = newW * (MAP_H / MAP_W);
      const rect = wrap.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      cam.x = Math.max(0, Math.min(MAP_W - newW, cam.x + (cam.w - newW) * rx));
      cam.y = Math.max(0, Math.min(MAP_H - newH, cam.y + (cam.h - newH) * ry));
      cam.w = newW;
      cam.h = newH;
      camMode = "custom";
      document.querySelectorAll(".zoom-btn").forEach((b) => b.classList.remove("active"));
      applyViewBox();
    }, { passive: false });

    wrap.addEventListener("mousedown", (e) => {
      if (e.target.closest(".node-group") || e.target.closest(".map-controls")) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origCam = { ...cam };
    });

    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const rect = wrap.getBoundingClientRect();
      const dx = (e.clientX - startX) * (cam.w / rect.width);
      const dy = (e.clientY - startY) * (cam.h / rect.height);
      cam.x = Math.max(0, Math.min(MAP_W - cam.w, origCam.x - dx));
      cam.y = Math.max(0, Math.min(MAP_H - cam.h, origCam.y - dy));
      applyViewBox();
    });

    window.addEventListener("mouseup", () => { dragging = false; });
  }

  const MAP_SHORT_NAMES = {
    nejame:     "根謝銘",
    nakijin:    "今帰仁城",
    unten:      "運天港",
    haneji:     "親川(羽地)",
    nago:       "名護城",
    kushi:      "久志",
    yamada:     "山田",
    zakimi:     "座喜味城",
    iha:        "伊覇城",
    goeku:      "越来",
    katsuren:   "勝連城",
    nakagusuku: "中城城",
    urasoe:     "浦添城",
    shuri:      "首里城",
    naha:       "那覇津",
    sashiki:    "佐敷上",
    shimazoe:   "島添大里",
    tomigusuku: "豊見城",
    itokazu:    "糸数城",
    shimajiri:  "南山(島尻大里)",
    miyako:     "宮古島",
    yaeyama:    "八重山",
    kume:       "久米島",
    izena:      "伊是名城",
    amami:      "奄美大島"
  };

  function renderMap() {
    const svg = document.getElementById("map-svg");
    if (!svg || !STATE) return;
    const sc = RAW_DATA.gameDesign.scenario;
    const gd = window.RyukyuGrandData || {};
    const curTut = tutorialStep > 0 ? TUTORIAL_STEPS[tutorialStep - 1] : null;
    const guideTargets = new Set(curTut && curTut.focusPlace ? [curTut.focusPlace] : []);

    // 背景地形図＆defs は初回のみ生成しチラつき防止
    let dynLayer = svg.querySelector("#map-dynamic-layer");
    if (!dynLayer) {
      svg.innerHTML = `
        <defs>
          <clipPath id="cp_map_circle"><circle cx="0" cy="0" r="28"/></clipPath>
          <clipPath id="cp_map_circle_sm"><circle cx="0" cy="0" r="28"/></clipPath>
        </defs>
        <image id="map-bg-image" href="${MAP_IMG}" x="0" y="0" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="none"/>
        <g id="map-region-labels">
          <text x="985" y="212" fill="rgba(255,248,225,0.32)" font-size="22" font-weight="900" letter-spacing="4">やんばる（北山圏）</text>
          <text x="335" y="232" fill="rgba(255,248,225,0.34)" font-size="24" font-weight="900" letter-spacing="5">中山圏</text>
          <text x="75"  y="665" fill="rgba(255,248,225,0.34)" font-size="24" font-weight="900" letter-spacing="5">南山圏</text>
        </g>
        <g id="map-dynamic-layer"></g>
      `;
      dynLayer = svg.querySelector("#map-dynamic-layer");
    }

    let html = "";

    // 先島諸島インセット（マップ左上の東シナ海エリア）＆離島島影
    const hasSakishima = !!(STATE.places.miyako || STATE.places.yaeyama);
    if (hasSakishima) {
      const sakishimaAllied = STATE.mode !== "grand" && STATE.places.miyako?.owner === "miyako" && STATE.places.yaeyama?.owner === "akahachi";
      html += `
        <g id="map-sakishima-inset">
          <rect x="20" y="76" width="268" height="126" rx="14" fill="rgba(12, 36, 58, 0.88)" stroke="${sakishimaAllied ? "#ffd86b" : "#7fd4ff"}" stroke-width="2.4" stroke-dasharray="6 4"/>
          <text x="36" y="98" fill="${sakishimaAllied ? "#ffe696" : "#a8e6ff"}" font-size="13" font-weight="900" letter-spacing="1">${sakishimaAllied ? "🔥 先島諸島（宮古・八重山同盟）" : "🌊 先島諸島（宮古・八重山）"}</text>
          <ellipse cx="86" cy="142" rx="34" ry="18" fill="rgba(86, 138, 86, 0.42)" stroke="rgba(202, 232, 186, 0.45)" stroke-width="1.2"/>
          <ellipse cx="216" cy="136" rx="30" ry="16" fill="rgba(86, 138, 86, 0.42)" stroke="rgba(202, 232, 186, 0.45)" stroke-width="1.2"/>
        </g>
      `;
    }
    if (STATE.places.amami) {
      html += `
        <g id="map-amami-inset">
          <rect x="1038" y="38" width="214" height="122" rx="14" fill="rgba(12, 36, 58, 0.88)" stroke="#7fd4ff" stroke-width="2.2" stroke-dasharray="6 4"/>
          <text x="1050" y="60" fill="#a8e6ff" font-size="12.5" font-weight="900" letter-spacing="1">🌊 北方諸島（奄美大島）</text>
          <ellipse cx="1145" cy="102" rx="36" ry="18" fill="rgba(86, 138, 86, 0.46)" stroke="rgba(210, 240, 200, 0.55)" stroke-width="1.4"/>
        </g>
      `;
    }
    if (STATE.places.kume) html += `<g class="island-badge"><ellipse cx="116" cy="268" rx="28" ry="16" fill="rgba(86, 138, 86, 0.46)" stroke="rgba(210, 240, 200, 0.55)" stroke-width="1.4"/></g>`;
    if (STATE.places.izena) html += `<g class="island-badge"><ellipse cx="964" cy="72" rx="24" ry="14" fill="rgba(86, 138, 86, 0.46)" stroke="rgba(210, 240, 200, 0.55)" stroke-width="1.4"/></g>`;

    // 沿岸海路＋離島・先島海路＋シナリオ固有海路（重複除外）
    const sd = window.RyukyuScenariosData || {};
    const scenarioSea = sd.SCENARIO_META?.[STATE.mode]?.extraSeaEdges || [];
    const rawSeaEdges = [...(sc.seaEdges || []), ...(gd.EXTRA_SEA_EDGES || [["naha", "miyako"], ["shimajiri", "miyako"], ["miyako", "yaeyama"], ["naha", "yaeyama"]]), ...scenarioSea];
    const seenSea = new Set();
    const allSeaEdges = rawSeaEdges.filter(([a, b]) => {
      const k = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seenSea.has(k)) return false;
      seenSea.add(k);
      return true;
    });
    html += `<g id="map-sea-edges">`;
    for (const [aId, bId] of allSeaEdges) {
      const a = STATE.places[aId];
      const b = STATE.places[bId];
      if (!a || !b) continue;
      const aXY = getPlaceXY(a);
      const bXY = getPlaceXY(b);
      const isSakishimaAllyLink =
        ((aId === "miyako" && bId === "yaeyama") || (aId === "yaeyama" && bId === "miyako")) &&
        STATE.mode !== "grand" && STATE.places.miyako?.owner === "miyako" && STATE.places.yaeyama?.owner === "akahachi";
      if (isSakishimaAllyLink) {
        const mx = (aXY.x + bXY.x) / 2, my = (aXY.y + bXY.y) / 2;
        html += `<line x1="${aXY.x}" y1="${aXY.y}" x2="${bXY.x}" y2="${bXY.y}" stroke="#ffd86b" stroke-width="4" stroke-dasharray="7 4"/>`;
        html += `<circle cx="${mx}" cy="${my}" r="12" fill="#7d0a2b" stroke="#ffd86b" stroke-width="1.8"/><text x="${mx}" y="${my + 4}" text-anchor="middle" fill="#fff6cc" font-size="11" font-weight="900">🤝</text>`;
        continue;
      }
      let pathD = "";
      let mx = 0, my = 0;
      if ((aId === "naha" && bId === "nago") || (aId === "nago" && bId === "naha")) {
        const p1 = getPlaceXY(STATE.places.naha), p2 = getPlaceXY(STATE.places.nago);
        pathD = `M ${p1.x},${p1.y} C 310,125 650,95 ${p2.x},${p2.y}`;
        mx = 498; my = 152;
      } else if ((aId === "katsuren" && bId === "kushi") || (aId === "kushi" && bId === "katsuren")) {
        const p1 = getPlaceXY(STATE.places.katsuren), p2 = getPlaceXY(STATE.places.kushi);
        pathD = `M ${p1.x},${p1.y} C 685,540 818,505 ${p2.x},${p2.y}`;
        mx = 740; my = 492;
      } else if ((aId === "katsuren" && bId === "sashiki") || (aId === "sashiki" && bId === "katsuren")) {
        const cx = 470, cy = 572;
        pathD = `M ${aXY.x},${aXY.y} Q ${cx},${cy} ${bXY.x},${bXY.y}`;
        mx = 0.25 * aXY.x + 0.5 * cx + 0.25 * bXY.x;
        my = 0.25 * aXY.y + 0.5 * cy + 0.25 * bXY.y;
      } else {
        const cx = (aXY.x + bXY.x) / 2, cy = (aXY.y + bXY.y) / 2 - 18;
        pathD = `M ${aXY.x},${aXY.y} Q ${cx},${cy} ${bXY.x},${bXY.y}`;
        mx = 0.25 * aXY.x + 0.5 * cx + 0.25 * bXY.x;
        my = 0.25 * aXY.y + 0.5 * cy + 0.25 * bXY.y;
      }
      html += `<path d="${pathD}" class="edge-sea"/>`;
    }
    html += `</g>`;

    // 陸路（不自然な遠距離・湾横断ルートを除外）
    html += `<g id="map-land-edges">`;
    for (const [aId, bId] of sc.edges) {
      if (Engine.isRemovedLandEdge && Engine.isRemovedLandEdge(aId, bId)) continue;
      const a = STATE.places[aId];
      const b = STATE.places[bId];
      if (!a || !b) continue;
      const aXY = getPlaceXY(a);
      const bXY = getPlaceXY(b);
      const involvesAji = !!(STATE.aji[a.owner] || STATE.aji[b.owner]);
      let cls = "edge-land";
      if (involvesAji) {
        const ajiObj = STATE.aji[a.owner] || STATE.aji[b.owner];
        if (ajiObj.alliedWithChuzan) cls = "edge-ally";
        else if (ajiObj.friendship.chuzan < ajiObj.passageThreshold) cls = "edge-blocked";
      }
      html += `<line x1="${aXY.x}" y1="${aXY.y}" x2="${bXY.x}" y2="${bXY.y}" class="${cls}"/>`;
    }
    html += `</g>`;

    const labelOffsets = {
      nejame:     { dx: 72,  dy: 4   },
      nakijin:    { dx: -82, dy: -4  },
      unten:      { dx: 72,  dy: -6  },
      haneji:     { dx: 82,  dy: 2   },
      nago:       { dx: -74, dy: 4   },
      kushi:      { dx: 0,   dy: 46  },
      yamada:     { dx: -68, dy: -16 },
      zakimi:     { dx: -68, dy: -16 },
      iha:        { dx: 70,  dy: 2   },
      goeku:      { dx: 0,   dy: -40 },
      katsuren:   { dx: 10,  dy: 46  },
      nakagusuku: { dx: 0,   dy: 46  },
      urasoe:     { dx: 54,  dy: -36 },
      shuri:      { dx: 0,   dy: -42 },
      naha:       { dx: -72, dy: -16 },
      sashiki:    { dx: 72,  dy: 12  },
      shimazoe:   { dx: 82,  dy: 0   },
      tomigusuku: { dx: -76, dy: 4   },
      itokazu:    { dx: -56, dy: 44  },
      shimajiri:  { dx: 0,   dy: 46  },
      miyako:     { dx: 0,   dy: 46  },
      yaeyama:    { dx: 0,   dy: 46  },
      kume:       { dx: 0,   dy: 46  },
      izena:      { dx: 0,   dy: 46  },
      amami:      { dx: 0,   dy: 46  }
    };

    // 全拠点ノード描画（武将の顔を主役に大きく配置し、兵力は顔の下に小さく表示）
    const playerFacId = Engine.getPlayerFactionId(STATE);
    html += `<g id="map-nodes">`;
    for (const pl of Object.values(STATE.places)) {
      const xy = getPlaceXY(pl);
      const fac = STATE.factions[pl.owner];
      const color = fac ? fac.color : "#777";
      const isPlayerOwned = pl.owner === playerFacId;
      const isSelected = STATE.selectedPlaceId === pl.id;
      const isGuide = guideTargets.has(pl.id);
      const offs = Engine.getPlaceOfficers(STATE, pl.id);
      const ajiObj = STATE.aji[pl.owner];
      const isAlliedAji = ajiObj && ajiObj.alliedWithChuzan;

      const avR = 28;
      const shortName = MAP_SHORT_NAMES[pl.id] || pl.name.replace(/（.*?）/g, "").replace(/グスク跡|城跡|グスク|グシク/g, "");
      const lay = labelOffsets[pl.id] || { dx: 0, dy: 46 };
      const tIcon = pl.terrain === "mountain" ? "⛰" : pl.terrain === "port" ? "⚓" : "";
      const portraitKey = offs.length > 0 ? offs[0].id : (ajiObj ? "aji" : pl.owner);
      const pSrc = getPortraitSrc(portraitKey);

      html += `<g class="node-group" data-place-id="${pl.id}" transform="translate(${xy.x}, ${xy.y})"><title>${esc(pl.name)}（${esc(fac ? fac.name : "")}・兵力 ${pl.troops}／城防 ${pl.defense}）</title>`;

      if (isPlayerOwned) html += `<circle r="${avR + 6}" fill="rgba(255,228,102,0.22)" stroke="#ffe261" stroke-width="3.2"/>`;
      if (isGuide) html += `<circle r="${avR + 8.5}" class="node-guide-ring"/>`;
      if (isSelected) html += `<circle r="${avR + 7}" class="node-selected-ring"/>`;
      if (isAlliedAji) html += `<circle r="${avR + 4.5}" fill="none" stroke="#ffd86b" stroke-width="3"/>`;

      html += `<circle r="${avR + 1.5}" class="node-body" fill="${color}" stroke="${isPlayerOwned ? "#fff39c" : color}" stroke-width="${isPlayerOwned ? 3.2 : 2.8}"/>`;
      if (pSrc) {
        html += `<image href="${pSrc}" x="${-avR}" y="${-avR}" width="${avR * 2}" height="${avR * 2}" clip-path="url(#cp_map_circle_sm)" preserveAspectRatio="xMidYMid slice"/>`;
      }
      html += `<circle r="${avR}" fill="none" stroke="${isPlayerOwned ? "#fff7b0" : "#fffdf5"}" stroke-width="${isPlayerOwned ? 2.4 : 1.6}" opacity="0.9"/>`;

      // 兵力は顔アイコンの下に小さくスッキリ表示
      html += `
        <rect x="-21" y="16" width="42" height="16" rx="8" fill="${color}" stroke="${isPlayerOwned ? "#fff39c" : "#fffdf5"}" stroke-width="${isPlayerOwned ? 1.8 : 1.4}"/>
        <text y="27.5" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="900">${pl.troops}</text>
      `;

      if (offs.length > 1) {
        html += `<circle cx="22" cy="-20" r="8.5" fill="#c83e2b" stroke="#fff" stroke-width="1.4"/><text x="22" y="-16.8" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="900">+${offs.length - 1}</text>`;
      }
      if (pl.victoryTarget && !isPlayerOwned) {
        html += `<text x="0" y="-32" text-anchor="middle" font-size="14" fill="#ffdf6e" stroke="#2d1d04" stroke-width="0.9">★</text>`;
      }
      if (pl.schemeTurns > 0) {
        html += `<circle cx="-24" cy="-18" r="8.5" fill="#6f3699" stroke="#fff" stroke-width="1.4"/>
                 <text x="-24" y="-14.5" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="900">策</text>`;
      }
      if (pl.unstableTurns > 0) {
        html += `<circle cx="-24" cy="14" r="8" fill="#d96b1c" stroke="#fff" stroke-width="1.4"/>
                 <text x="-24" y="17.5" text-anchor="middle" fill="#fff" font-size="9" font-weight="900">乱</text>`;
      }

      const labelText = `${tIcon}${shortName}`;
      const plateW = Math.max(66, labelText.length * 12.6 + 14);
      html += `
        <g class="map-place-label-btn" data-open-site="${pl.id}" transform="translate(${lay.dx}, ${lay.dy})">
          <title>${esc(pl.name)}の史跡絵巻（当時・現在）と観光ガイドを開く</title>
          <rect class="label-plate-rect" x="${-plateW / 2}" y="-12" width="${plateW}" height="20" rx="6" fill="rgba(16, 33, 50, 0.92)" stroke="rgba(248, 224, 166, 0.72)" stroke-width="1.2"/>
          <text y="2.5" text-anchor="middle" fill="#fffaf0" font-size="12" font-weight="800">${esc(labelText)}</text>
        </g>
      `;

      if (ajiObj) {
        const statusTxt = ajiObj.alliedWithChuzan ? `協力(${ajiObj.friendship.chuzan})` : `友好${ajiObj.friendship.chuzan}`;
        html += `
          <g transform="translate(${lay.dx}, ${lay.dy + 19})">
            <rect x="-34" y="-9.5" width="68" height="16" rx="8" fill="${ajiObj.alliedWithChuzan ? "#248250" : "#fff7e2"}" stroke="#c48422" stroke-width="1.4"/>
            <text y="2" text-anchor="middle" fill="${ajiObj.alliedWithChuzan ? "#fff" : "#6c480a"}" font-size="10.5" font-weight="800">${statusTxt}</text>
          </g>
        `;
      }

      html += `</g>`;
    }
    html += `</g>`;

    // コマンド演出オーバーレイ層
    html += `<g id="map-fx-svg">${renderMapFxMarkup()}</g>`;

    dynLayer.innerHTML = html;
    applyViewBox();

    svg.querySelectorAll(".map-place-label-btn").forEach((lbl) => {
      lbl.addEventListener("click", (e) => {
        e.stopPropagation();
        const pid = lbl.dataset.openSite;
        const pl = STATE.places[pid];
        if (!pl) return;
        SFX.click();
        openSitePhotoModal({
          id: pl.id,
          name: pl.name,
          reading: pl.reading,
          area: pl.area,
          siteNote: pl.siteNote,
          isWorldHeritage: ["shuri", "nakijin", "zakimi", "katsuren", "nakagusuku"].includes(pl.id)
        });
      });
    });

    svg.querySelectorAll(".node-group").forEach((g) => {
      g.addEventListener("click", (e) => {
        if (e.target.closest(".map-place-label-btn")) return;
        e.stopPropagation();
        SFX.click();
        STATE.selectedPlaceId = g.dataset.placeId;
        renderAll();
        if (window.innerWidth <= 960) {
          const sp = document.getElementById("side-panel");
          if (sp) {
            sp.classList.add("mobile-open");
            sp.scrollTop = 0;
          }
        }
      });
    });
  }

  // ==================== 上部バー＆軍議セリフバー ====================
  function renderTopAndSpeech() {
    const pf = Engine.getPlayerFactionId(STATE);
    const cal = Engine.turnToCalendar(STATE.turn, STATE);
    const dl = Engine.getDeadlineCalendar(STATE);
    const ch = STATE.factions[pf];
    const inc = Engine.getFactionIncome(STATE, pf);

    document.getElementById("turn-display").innerHTML = `${cal.label} <small>(${STATE.turn}/${STATE.maxTurns}期・期限${dl.compact})</small>`;

    const modeBadge = document.getElementById("mode-badge");
    if (modeBadge) {
      if (STATE.mode === "grand") {
        modeBadge.classList.remove("hidden");
        modeBadge.textContent = "⚔️ 琉球群星大乱";
      } else if (STATE.mode === "gosamaru_amawari") {
        modeBadge.classList.remove("hidden");
        modeBadge.textContent = "🔥 護佐丸・阿麻和利の乱";
      } else if (STATE.mode === "shoshin") {
        modeBadge.classList.remove("hidden");
        modeBadge.textContent = "👑 尚真王の時代";
      } else {
        modeBadge.classList.add("hidden");
      }
    }

    const pipsEl = document.getElementById("action-pips");
    let pips = "";
    for (let i = 0; i < STATE.actionsPerTurn; i++) pips += `<span class="pip ${i < STATE.actionsLeft ? "" : "used"}"></span>`;
    pipsEl.innerHTML = `行動 ${pips} <span>${STATE.actionsLeft}/${STATE.actionsPerTurn}</span>`;

    const updateStatPill = (id, htmlStr, key, val) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = htmlStr;
      const prev = lastResSnap[key];
      if (prev !== null && prev !== val) {
        el.classList.remove("stat-pop-up", "stat-pop-down");
        void el.offsetWidth;
        el.classList.add(val > prev ? "stat-pop-up" : "stat-pop-down");
      }
      lastResSnap[key] = val;
    };
    updateStatPill("res-gold", `資金 <b>${ch.gold}</b> <span class="delta">(+${inc.gold})</span>`, "gold", ch.gold);
    updateStatPill("res-food", `兵糧 <b>${ch.food}</b> <span class="delta">(+${inc.food})</span>`, "food", ch.food);
    updateStatPill("res-prestige", `威信 <b>${ch.prestige}</b>`, "prestige", ch.prestige);

    const alliedNorth = Engine.getNorthernAlliedAjiCount(STATE);
    const hasPact = STATE.flags.firstAjiPactDone || alliedNorth >= 1;
    const isSatsumaPhase = !!STATE.flags.satsumaInvaded;
    const isSakishimaPhase = !isSatsumaPhase && STATE.mode === "historical" && (!!STATE.flags.sakishimaAppeared || !!STATE.flags.akahachiInvaded);
    const isBossPhase = isSatsumaPhase || isSakishimaPhase;
    const satsumaBasesLeft = isSatsumaPhase ? Object.values(STATE.places).filter((p) => p.owner === "satsuma").length : 0;
    const sakishimaBasesLeft = isSakishimaPhase ? Object.values(STATE.places).filter((p) => p.owner === "akahachi" || p.owner === "miyako").length : 0;
    const myCastleCount = Object.values(STATE.places).filter((p) => p.owner === pf).length;
    const totalCastleCount = Object.keys(STATE.places).length;

    // 最終局面中の危機演出＆凡例切替
    const shell = document.getElementById("app-shell");
    if (shell) shell.classList.toggle("boss-crisis", isBossPhase);
    const bossAlert = document.getElementById("boss-alert-bar");
    if (bossAlert) {
      bossAlert.classList.toggle("hidden", !isBossPhase);
      if (isSatsumaPhase) {
        document.getElementById("boss-alert-text").textContent =
          `薩摩・島津軍が琉球へ侵攻中！（残り ${satsumaBasesLeft} 拠点を撃退せよ ／ 期限 ${dl.fullText} まで）`;
      } else if (isSakishimaPhase) {
        document.getElementById("boss-alert-text").textContent =
          `宮古（仲宗根軍）・八重山（オヤケアカハチ軍）同盟が決起中！（先島 残${sakishimaBasesLeft}拠点 ／ 期限 ${dl.fullText} まで）`;
      }
    }
    const legMiy = document.getElementById("legend-miyako");
    if (legMiy) legMiy.classList.toggle("hidden", !(isSakishimaPhase || STATE.mode === "grand" || STATE.mode === "shoshin"));
    const legAka = document.getElementById("legend-akahachi");
    if (legAka) legAka.classList.toggle("hidden", !(isSakishimaPhase || STATE.mode === "grand" || STATE.mode === "shoshin"));
    const legSat = document.getElementById("legend-satsuma");
    if (legSat) legSat.classList.toggle("hidden", !isSatsumaPhase);

    if (STATE.mode === "grand") {
      if (isSatsumaPhase) {
        document.getElementById("goal-strip").innerHTML = `
          <span class="goal-tag done">支配 ${myCastleCount}/${totalCastleCount}城</span>
          <span class="goal-tag" style="background:#2b2d42; color:#ffe6a8;">🔫 薩摩軍 残${satsumaBasesLeft}拠点</span>
        `;
      } else {
        document.getElementById("goal-strip").innerHTML = `
          <span class="goal-tag ${myCastleCount >= totalCastleCount ? "done" : ""}">🏯 支配 ${myCastleCount}/${totalCastleCount}城</span>
          <span class="goal-tag">🕊️ 外交帰順 ${STATE.statsLog.vassalizedCount || 0}城</span>
          ${STATE.flags.shuriCompleted ? `<span class="goal-tag done">🏯 首里城完成</span>` : ""}
        `;
      }
    } else if (STATE.mode === "gosamaru_amawari") {
      document.getElementById("goal-strip").innerHTML = `
        <span class="goal-tag ${STATE.places.shuri?.owner === pf ? "done" : ""}">首里${STATE.places.shuri?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.nakagusuku?.owner === pf ? "done" : ""}">中城${STATE.places.nakagusuku?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.katsuren?.owner === pf ? "done" : ""}">勝連${STATE.places.katsuren?.owner === pf ? "✓" : "×"}</span>
      `;
    } else if (STATE.mode === "shoshin") {
      document.getElementById("goal-strip").innerHTML = `
        <span class="goal-tag ${STATE.places.shuri?.owner === pf ? "done" : ""}">首里${STATE.places.shuri?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.kume?.owner === pf ? "done" : ""}">久米${STATE.places.kume?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.miyako?.owner === pf ? "done" : ""}">宮古${STATE.places.miyako?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.yaeyama?.owner === pf ? "done" : ""}">八重山${STATE.places.yaeyama?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.amami?.owner === pf ? "done" : ""}">奄美${STATE.places.amami?.owner === pf ? "✓" : "×"}</span>
      `;
    } else if (isSakishimaPhase) {
      document.getElementById("goal-strip").innerHTML = `
        <span class="goal-tag ${STATE.places.shuri?.owner === pf ? "done" : ""}">首里防衛${STATE.places.shuri?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.miyako?.owner === pf ? "done" : ""}">宮古${STATE.places.miyako?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.yaeyama?.owner === pf ? "done" : ""}" style="background:#9c1438; color:#ffe6a8;">🔥 八重山${STATE.places.yaeyama?.owner === pf ? "✓" : "×"}</span>
      `;
    } else {
      document.getElementById("goal-strip").innerHTML = `
        <span class="goal-tag ${STATE.places.shuri?.owner === pf ? "done" : ""}">首里${STATE.places.shuri?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.nakijin?.owner === pf ? "done" : ""}">今帰仁${STATE.places.nakijin?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${STATE.places.shimajiri?.owner === pf ? "done" : ""}">南山城${STATE.places.shimajiri?.owner === pf ? "✓" : "×"}</span>
        <span class="goal-tag ${hasPact ? "done" : ""}">北部協力 ${alliedNorth}/1</span>
        ${STATE.flags.shuriCompleted ? `<span class="goal-tag done">🏯 首里城完成</span>` : ""}
      `;
    }

    // 🗡️ 名宝ボタンの所持数表示
    const itemsBtn = document.getElementById("btn-open-items");
    if (itemsBtn && TI) {
      const inv = TI.ensureInventory(STATE);
      itemsBtn.textContent = `🗡️ 名宝(${inv.owned.length})`;
    }

    // 🔮 ユタ／神女のお告げボタン状態（斎場御嶽解放で20金）
    const oracleBtn = document.getElementById("btn-oracle");
    if (oracleBtn) {
      const oCost = Engine.getOracleCost(STATE);
      const hasBuff = !!(STATE.oracle.battleForesight || STATE.oracle.schemeBonus > 0 || STATE.oracle.tradeBoost);
      oracleBtn.disabled = STATE.oracle.usedThisTurn || ch.gold < oCost || !!STATE.ending;
      oracleBtn.textContent = STATE.oracle.usedThisTurn ? "🔮 祈願済" : `🔮 お告げ(${oCost})`;
      oracleBtn.classList.toggle("oracle-active", hasBuff);
    }

    // 🤖 お任せ・自動観戦ボタン＆実況バー状態
    const autoOneBtn = document.getElementById("btn-auto-one");
    const autoPlayBtn = document.getElementById("btn-auto-play");
    if (autoOneBtn) autoOneBtn.disabled = !!STATE.ending || !!autoPlayTimer;
    if (autoPlayBtn) {
      autoPlayBtn.disabled = !!STATE.ending;
      autoPlayBtn.textContent = autoPlayTimer ? "⏹ 観戦停止" : "⏩ 自動観戦";
      autoPlayBtn.classList.toggle("auto-running", !!autoPlayTimer);
    }
    const spBar = document.getElementById("spectator-bar");
    if (spBar) {
      spBar.classList.toggle("hidden", !autoPlayTimer && !lastSpectatorText);
      const spStatus = document.getElementById("spectator-status");
      const spText = document.getElementById("spectator-text");
      if (spStatus) spStatus.textContent = autoPlayTimer ? `📺 自動観戦（${AUTO_SPEEDS[autoSpeedKey].label}）` : "🤖 お任せ結果";
      if (spText && lastSpectatorText) spText.textContent = lastSpectatorText;
      const stopBtn = document.getElementById("btn-spectator-stop");
      if (stopBtn) stopBtn.textContent = autoPlayTimer ? "⏹ 停止" : "× 閉じる";
    }

    const endBtn = document.getElementById("btn-end-turn");
    endBtn.classList.toggle("pulse-cta", STATE.actionsLeft === 0 && !autoPlayTimer);

    const chOfficers = Engine.getFactionOfficers(STATE, pf, false);
    const giftBadge = ch.hasGift ? `<div class="row"><span>珍品</span><b style="color:#ffe39b">贈答用交易品</b></div>` : "";
    const oracleBadges = [];
    if (STATE.oracle.battleForesight) oracleBadges.push(`戦予知(${Engine.CARD_META[STATE.oracle.battleForesight].name})`);
    if (STATE.oracle.schemeBonus > 0) oracleBadges.push(`調略+${STATE.oracle.schemeBonus}%`);
    if (STATE.oracle.tradeBoost) oracleBadges.push("交易+20%");
    const oracleRow = oracleBadges.length > 0 ? `<div class="row"><span>🔮 お告げ</span><b style="color:#e5b8ff">${oracleBadges.join("・")}</b></div>` : "";
    const whUnlocked = Engine.getWorldHeritageStatus(STATE, RAW_DATA).filter((w) => w.unlocked).length;
    const tradeBuffs = [];
    if (STATE.flags?.weaponBoost) tradeBuffs.push("⚔️和刀+12%");
    if (STATE.flags?.bookBoost) tradeBuffs.push("📜兵法+20%");
    const tradeBuffRow = tradeBuffs.length > 0 ? `<div class="row"><span>特産品</span><b style="color:#9ef2c6">${tradeBuffs.join(" ")}</b></div>` : "";

    if (STATE.mode === "grand" || STATE.mode === "gosamaru_amawari" || STATE.mode === "shoshin") {
      const satRow = isSatsumaPhase ? `<div class="row"><span>🔫 薩摩軍</span><b style="color:#ff94a8">侵攻中(残${satsumaBasesLeft}拠点)</b></div>` : "";
      const goalRow = STATE.mode === "gosamaru_amawari"
        ? `<div class="row"><span>勝利目標</span><b>首里・中城・勝連制圧</b></div>`
        : STATE.mode === "shoshin"
        ? `<div class="row"><span>勝利目標</span><b>4離島平定</b></div>`
        : "";
      document.getElementById("map-status-mini").innerHTML = `
        <div class="row"><span>自勢力</span><b>${esc(ch.shortName)}</b></div>
        <div class="row"><span>支配城数</span><b>${myCastleCount} / ${totalCastleCount}城</b></div>
        <div class="row"><span>期限</span><b>${dl.fullText}</b></div>
        ${goalRow}
        <div class="row"><span>配下武将</span><b>${chOfficers.length}名</b></div>
        ${satRow}${giftBadge}${tradeBuffRow}${oracleRow}
      `;
    } else {
      const sanhokuTruce = ch.truceUntil.sanhoku || 0;
      const sannanTruce = ch.truceUntil.sannan || 0;
      const katAlly = STATE.aji.katsuren?.alliedWithChuzan ? `<div class="row"><span>勝連按司</span><b style="color:#a9e8c5">海路同盟(+35金)</b></div>` : "";
      const bossRow = isSakishimaPhase ? `<div class="row"><span>🌊 先島同盟</span><b style="color:#ff94a8">決起中(残${sakishimaBasesLeft}拠点)</b></div>` : "";
      document.getElementById("map-status-mini").innerHTML = `
        <div class="row"><span>中山当主</span><b>${STATE.flags.hashiKing ? "中山王・尚巴志" : "中山王・尚思紹"}</b></div>
        <div class="row"><span>期限</span><b>${dl.fullText}</b></div>
        <div class="row"><span>配下武将</span><b>${chOfficers.length}名</b></div>
        <div class="row"><span>世界遺産</span><b style="color:#ffe39b">${whUnlocked} / 9</b></div>
        <div class="row"><span>対北山</span><b>${!STATE.factions.sanhoku?.alive ? "平定済" : sanhokuTruce > 0 ? `停戦(残${sanhokuTruce}期)` : "対立"}</b></div>
        <div class="row"><span>対南山</span><b>${!STATE.factions.sannan?.alive ? "平定済" : sannanTruce > 0 ? `停戦(残${sannanTruce}期)` : "対立"}</b></div>
        ${bossRow}${katAlly}${giftBadge}${tradeBuffRow}${oracleRow}
      `;
    }

    // チュートリアル進行中のみガイドバー表示（初見の自由プレイでは地図を広く見せる）
    const guideBar = document.getElementById("guide-banner");
    if (tutorialStep > 0) {
      const t = TUTORIAL_STEPS[tutorialStep - 1];
      guideBar.classList.remove("hidden");
      guideBar.innerHTML = `
        <img class="guide-avatar" src="${PORTRAIT_FILES[t.speakerId]}" alt="" />
        <div class="guide-text">
          <div><span class="guide-step-pill">案内 ${t.step} / ${TUTORIAL_STEPS.length}</span><strong>${esc(t.speakerName)}：${esc(t.title)}</strong></div>
          <div style="margin-top:3px;">${esc(t.text)}</div>
        </div>
        <div class="guide-actions">
          ${t.nextLabel ? `<button class="btn-primary" id="btn-tut-next" style="font-size:12.5px; padding:7px 14px;">${esc(t.nextLabel)}</button>` : ""}
          ${t.step < TUTORIAL_STEPS.length ? `<button class="btn-ghost" id="btn-tut-skip" style="font-size:11px; padding:4px 10px;">閉じる</button>` : ""}
        </div>
      `;
      const nextBtn = document.getElementById("btn-tut-next");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          SFX.click();
          if (tutorialStep < TUTORIAL_STEPS.length) advanceTutorial(tutorialStep + 1);
          else {
            tutorialStep = 0;
            STATE.guideDismissed = true;
            toast("案内完了！ここからは自由に三山統一を目指そう！");
            renderAll();
          }
        });
      }
      const skipBtn = document.getElementById("btn-tut-skip");
      if (skipBtn) {
        skipBtn.addEventListener("click", () => { tutorialStep = 0; STATE.guideDismissed = true; renderAll(); });
      }
    } else {
      guideBar.classList.add("hidden");
    }

    endBtn.classList.toggle("tut-highlight", tutorialStep === 4);

    // 武将顔グラフィック付き「軍議・セリフバー」（大きく目立つメッセージ枠＋更新フラッシュ）
    const sp = STATE.lastSpeech || { speakerId: "hashi", speakerName: "尚巴志", speakerTitle: "中山世子", text: "さあ、次の一手を選ぼう。" };
    const avWrap = document.getElementById("speech-avatar-wrap");
    if (avWrap) {
      avWrap.innerHTML = renderPortraitHtml(sp.speakerId, 96);
    }
    document.getElementById("speech-speaker").textContent = `${sp.speakerName}（${sp.speakerTitle}）`;
    const cleanSpeech = String(sp.text || "").replace(/^「+/, "").replace(/」+$/, "");
    const newsTxt = STATE.newsLog[0] || "";
    document.getElementById("speech-text").textContent = `「${cleanSpeech}」`;
    document.getElementById("speech-news").textContent = `【速報】${newsTxt}`;

    const spKey = `${sp.speakerId}|${cleanSpeech}|${newsTxt}`;
    const spBarEl = document.querySelector(".speech-bar");
    if (spBarEl && spBarEl.dataset.lastKey !== spKey) {
      spBarEl.dataset.lastKey = spKey;
      const isNegMsg = /悲報|処断|陥落|撃退された|失敗|不調|難航|襲来|侵攻|奪われた|拒絶/.test(newsTxt + cleanSpeech);
      spBarEl.classList.remove("flash-pos", "flash-neg");
      void spBarEl.offsetWidth;
      spBarEl.classList.add(isNegMsg ? "flash-neg" : "flash-pos");
    }
  }

  // ==================== 右サイドパネル ====================
  function pickBestActor(readyOfficers, statKey) {
    if (readyOfficers.length === 0) return null;
    if (selectedActorId && readyOfficers.some((o) => o.id === selectedActorId)) return selectedActorId;
    return [...readyOfficers].sort((a, b) => b.stats[statKey] - a.stats[statKey])[0].id;
  }

  function renderSidePanel() {
    const panel = document.getElementById("side-panel");
    if (!panel || !STATE) return;

    const pf = Engine.getPlayerFactionId(STATE);
    const homeId = STATE.playerHomePlaceId || "shuri";
    const pl = STATE.places[STATE.selectedPlaceId] || STATE.places[homeId] || STATE.places.shuri;
    const fac = STATE.factions[pl.owner];
    const inc = Engine.getPlaceIncome(STATE, pl.id);
    const offs = Engine.getPlaceOfficers(STATE, pl.id);
    const ajiObj = STATE.aji[pl.owner];
    const readyChuzan = Engine.getFactionOfficers(STATE, pf, true);
    const cmdRules = RAW_DATA.gameDesign.scenario.rules.commands;
    const terrainInfo = RAW_DATA.gameDesign.scenario.rules.terrain[pl.terrain] || { icon: "🏯", name: "丘陵", desc: "" };
    const ch = STATE.factions[pf];

    const tags = [];
    if (pl.id === "shuri" && STATE.flags.shuriCompleted) tags.push(`<span class="tag-good">🏯 首里城完成</span>`);
    if (pl.victoryTarget) tags.push(`<span class="tag-good">★ 勝利対象拠点</span>`);
    if (["shuri", "nakijin", "zakimi", "katsuren", "nakagusuku"].includes(pl.id)) tags.push(`<span class="tag-info">🌐 世界遺産グスク</span>`);
    if (pl.isTradePort) tags.push(`<span class="tag-info">⚓ 港湾・沿岸海路</span>`);
    if (STATE.mode !== "grand" && STATE.flags.sakishimaAppeared && (pl.owner === "miyako" || pl.owner === "akahachi")) {
      tags.push(`<span class="tag-warn">🤝 宮古・八重山同盟</span>`);
    }
    if (pl.unstableTurns > 0) tags.push(`<span class="tag-warn">未安定(残${pl.unstableTurns}期)</span>`);
    if (pl.schemeTurns > 0) tags.push(`<span class="tag-info">🔥 調略発動中(残${pl.schemeTurns}期)</span>`);
    if (pl.movedTroops > 0 && pl.owner === pf) tags.push(`<span class="tag-warn">今期移動兵 ${pl.movedTroops}</span>`);

    const troopsPct = Math.min(100, Math.round((pl.troops / 1800) * 100));
    const defPct = Math.min(100, pl.defense);
    const devPct = Math.min(100, pl.development);

    let html = `
      <div class="mobile-sheet-bar">
        <span style="font-size:13px; font-weight:900; color:var(--ryukyu-indigo);">🏯 ${esc(pl.name)}</span>
        <button class="btn-ghost" id="btn-close-mobile-sheet" style="padding:5px 12px; font-size:12px;">✕ 地図へ戻る</button>
      </div>
      <div class="panel-card">
        <div class="place-header">
          <div>
            <h2 class="place-title">${esc(pl.name)}</h2>
            <span class="place-reading">${pl.reading ? esc(pl.reading) + " ／ " : ""}${esc(pl.area)}</span>
          </div>
          <span class="faction-pill" style="background:${fac.color}">${esc(fac.name)}</span>
        </div>

        <div class="terrain-inline-pill">
          <span>${terrainInfo.icon} <b>${esc(terrainInfo.name)}</b></span>
          <span class="terrain-role-text">${esc(pl.role)}</span>
        </div>

        <div class="feel-meters">
          <div class="feel-card">
            <div class="feel-top"><span>兵力</span><span class="feel-num">${pl.troops}</span></div>
            <div class="mini-bar"><div style="width:${troopsPct}%; background:${fac.color};"></div></div>
            <span class="feel-rank">${troopsRank(pl.troops)}</span>
          </div>
          <div class="feel-card">
            <div class="feel-top"><span>城防</span><span class="feel-num">${pl.defense}</span></div>
            <div class="mini-bar"><div style="width:${defPct}%; background:#506c85;"></div></div>
            <span class="feel-rank">${defenseRank(pl.defense)}</span>
          </div>
          <div class="feel-card">
            <div class="feel-top"><span>発展</span><span class="feel-num">${pl.development}</span></div>
            <div class="mini-bar"><div style="width:${devPct}%; background:#2e8c57;"></div></div>
            <span class="feel-rank">${devRank(pl.development)}</span>
          </div>
        </div>
        <div style="font-size:11px; color:var(--ink-muted); text-align:right;">毎期収入：資金 +${inc.gold} ／ 兵糧 +${inc.food}</div>
        ${tags.length ? `<div class="status-tags">${tags.join("")}</div>` : ""}
    `;

    if (ajiObj) {
      const fVal = ajiObj.friendship.chuzan;
      const statusText = ajiObj.alliedWithChuzan
        ? (ajiObj.isNorthern ? "★ 協力中（北山戦で援軍+300＆城防軽減！）" : "★ 海路同盟中（勝連海路開放＆毎期+35金！）")
        : fVal >= ajiObj.passageThreshold
        ? `通行許可あり（あと ${ajiObj.allyThreshold - fVal} で協力締結）`
        : "様子見（60で通行許可、80で協力締結）";
      html += `
        <div style="margin-top:8px; background:#fff; border:1px solid var(--border-soft); border-radius:9px; padding:7px 9px;">
          <div style="display:flex; justify-content:space-between; font-size:11.5px; font-weight:800;">
            <span>中山への友好度</span><span>${fVal} / 100</span>
          </div>
          <div class="meter-bar">
            <div class="meter-fill" style="width:${fVal}%"></div>
            <div class="meter-mark" style="left:60%"></div>
            <div class="meter-mark" style="left:80%"></div>
          </div>
          <div style="font-size:10.8px; color:var(--ink-muted);">${statusText}</div>
        </div>
      `;
    }

    const preferredStat = pl.owner === pf ? (pl.isTradePort ? "diplomacy" : "governance") : ajiObj ? "diplomacy" : "leadership";
    const prePickedActorId = STATE.actionsLeft > 0 ? pickBestActor(readyChuzan, preferredStat) : null;

    if (offs.length > 0) {
      html += `<div class="officer-chip-list">`;
      for (const o of offs) {
        const isMine = o.faction === pf;
        const isSelActor = isMine && !o.acted && prePickedActorId === o.id;
        const badge = isMine
          ? (o.acted ? `<span class="acted-badge">行動済</span>` : (isSelActor ? `<span class="ready-badge selected-pill">指示中</span>` : `<span class="ready-badge">行動可</span>`))
          : `<span class="acted-badge">${esc(o.title)}</span>`;
        const bioAttr = o.isAllstar ? `data-bio-allstar="${o.id}"` : `data-bio-person="${o.id}"`;
        const selectAttr = isMine ? `data-select-actor="${o.id}" data-actor-acted="${o.acted ? "1" : "0"}"` : "";
        html += `
          <div class="officer-mini-card ${isMine ? "selectable-actor" : ""} ${isSelActor ? "selected-actor" : ""}" ${selectAttr} title="${isMine ? "クリックでこの武将に指示を出す" : "右の列伝ボタンで詳細を見る"}">
            ${renderPortraitHtml(o.id, 62)}
            <div class="officer-mini-info">
              <div class="officer-mini-name">${esc(o.name)} ${o.isAllstar ? `<span class="tag-info" style="font-size:9.5px;">群雄</span>` : ""}${isMine && o.originalFaction && o.originalFaction !== pf ? `<span class="tag-good" style="font-size:9.5px;">登用</span>` : ""} <small style="font-weight:600;color:var(--ink-muted)">${esc(o.title)}</small></div>
              ${(() => {
                const eff = Engine.getEffStats ? Engine.getEffStats(STATE, o) : o.stats;
                const b = TI ? TI.getOfficerBonus(STATE, o.id) : {};
                const eq = TI ? TI.getOfficerItems(STATE, o.id) : [];
                const fmt = (lbl, val, add) => `${lbl}${val}${add > 0 ? `<span class="stat-bonus">(+${add})</span>` : ""}`;
                return `<div class="officer-mini-sub">${fmt("統", eff.leadership, b.leadership)} ${fmt("武", eff.valor, b.valor)} ${fmt("知", eff.strategy, b.strategy)} ${fmt("政", eff.governance, b.governance)} ${fmt("外", eff.diplomacy, b.diplomacy)}</div>` +
                  (eq.length > 0 ? `<div class="officer-mini-sub" style="color:#19643d; font-weight:700;">🗡️ ${eq.map((it) => esc(it.name)).join("・")}</div>` : "");
              })()}
              ${o.trump ? `<div class="officer-mini-sub" style="color:#8b5309;">🌟 切り札：<b>${esc(o.trump.name)}</b></div>` : ""}
            </div>
            <div class="officer-card-right">
              ${badge}
              <button type="button" class="btn-bio-mini" ${bioAttr} title="列伝・史料を見る">📖 列伝</button>
            </div>
          </div>
        `;
      }
      html += `</div>`;
    } else if (ajiObj) {
      html += `
        <div class="officer-chip-list">
          <div class="officer-mini-card">
            ${renderPortraitHtml("aji", 62)}
            <div class="officer-mini-info">
              <div class="officer-mini-name">${esc(ajiObj.name)}</div>
              <div class="officer-mini-sub">地域の領主（名は伝わっていない）</div>
            </div>
            <div class="officer-card-right">
              <button type="button" class="btn-bio-mini" data-bio-titleholder="${ajiObj.titleHolderId}" title="列伝・史料を見る">📖 列伝</button>
            </div>
          </div>
        </div>
      `;
    }
    html += `</div>`;

    // コマンドカード
    html += `<div class="panel-card" id="side-command-card">`;
    if (STATE.actionsLeft === 0) {
      html += `
        <div style="text-align:center; padding:6px 0;">
          <div style="font-size:14px; font-weight:800; color:var(--ryukyu-indigo); margin-bottom:6px;">この期の行動（${STATE.actionsPerTurn}回）を終えました</div>
          <div style="font-size:11.5px; color:var(--ink-muted); margin-bottom:10px;">自領内の兵・武将の移動は行動を消費せずに行えます。</div>
          ${pl.owner === pf ? `<button class="btn-ghost" id="btn-open-redeploy" style="width:100%; margin-bottom:7px;">兵・武将を別の自領へ移す（行動消費なし）</button>` : ""}
          <button class="btn-primary ${tutorialStep === 4 ? "tut-highlight" : ""}" id="btn-panel-end-turn" style="width:100%;">次の期へ進む ▶</button>
        </div>
      `;
    } else {
      const actorId = prePickedActorId;
      selectedActorId = actorId;
      const actor = actorId ? STATE.officers[actorId] : null;

      if (readyChuzan.length > 0 && actor) {
        html += `
          <div class="actor-select-box">
            ${renderPortraitHtml(actor.id, 48)}
            <select id="actor-select">
              ${readyChuzan
                .map((o) => `<option value="${o.id}" ${o.id === actorId ? "selected" : ""}>${esc(o.name)}（統${o.stats.leadership}/知${o.stats.strategy}/政${o.stats.governance}/外${o.stats.diplomacy}）</option>`)
                .join("")}
            </select>
          </div>
        `;
      }

      html += `<div class="cmd-list">`;

      if (pl.owner === pf) {
        const canTradeHere = STATE.mode !== "historical" ? !!pl.isTradePort : pl.id === "naha";
        if (canTradeHere) {
          const mingCd = ch.tradeCooldowns.ming;
          html += `
            <button class="cmd-btn cmd-trade ${tutorialStep === 3 ? "tut-highlight" : ""}" id="btn-open-trade">
              <div class="cmd-head"><span class="cmd-name">⚓ 対外交易・進貢（明・暹羅・室町・朝鮮）</span><span class="cmd-cost">${mingCd === 0 ? "明進貢可" : "交易選択"}</span></div>
              <span class="cmd-preview">明へ進貢船を送り資金と威信を獲得。${STATE.oracle.tradeBoost ? "🔮順風お告げで資金+20%！" : "外交と財力を一気に伸ばそう！"}</span>
            </button>
          `;
        }
        const devGain = actor ? 8 + Math.floor(actor.stats.governance / 10) + (["kaiki", "saion", "gima_shinjo"].includes(actor.id) ? 4 : 0) + (["ogiyaka", "haneji_choshu"].includes(actor.id) ? 5 : 0) : 0;
        const recGain = actor ? 200 + actor.stats.leadership * 2 : 0;
        const fortGain = actor ? 6 + Math.floor(actor.stats.governance / 12) + (actor.id === "gosamaru" ? 5 : 0) + (Engine.isWorldHeritageUnlocked(STATE, "wh_zakimi") ? 3 : 0) : 0;
        const fortMaxed = pl.defense >= 95 && pl.unstableTurns === 0;
        const fortPreview = pl.id === "shuri"
          ? (STATE.flags.shuriCompleted ? "🏯 首里城完成済み！（城防最大 95/95）" : `城防 +${fortGain}（現在 ${pl.defense}/95・最大で首里城完成！）`)
          : (fortMaxed ? "城防は最大（95）に達しています" : `城防 +${fortGain}${pl.unstableTurns > 0 ? " ＋ 未安定を解消！" : ""}`);

        html += `
          <button class="cmd-btn" id="btn-cmd-develop" ${!actor || ch.gold < cmdRules.developGold || pl.development >= 100 ? "disabled" : ""}>
            <div class="cmd-head"><span class="cmd-name">🌾 領地を開発する</span><span class="cmd-cost">資金 ${cmdRules.developGold}</span></div>
            <span class="cmd-preview">発展 +${devGain}（毎期の資金と兵糧が増えます）</span>
          </button>
          <button class="cmd-btn" id="btn-cmd-recruit" ${!actor || ch.gold < cmdRules.recruitGold || ch.food < cmdRules.recruitFood || pl.troops >= cmdRules.maxTroopsPerPlace ? "disabled" : ""}>
            <div class="cmd-head"><span class="cmd-name">⚔️ 兵を集める（徴兵）</span><span class="cmd-cost">金${cmdRules.recruitGold}・糧${cmdRules.recruitFood}</span></div>
            <span class="cmd-preview">兵力 +${recGain}（現在 ${pl.troops}）</span>
          </button>
          <button class="cmd-btn" id="btn-cmd-fortify" ${!actor || ch.gold < cmdRules.fortifyGold || fortMaxed ? "disabled" : ""}>
            <div class="cmd-head"><span class="cmd-name">🏰 石垣を築き守る${pl.unstableTurns > 0 ? "・安定化" : ""}</span><span class="cmd-cost">資金 ${cmdRules.fortifyGold}</span></div>
            <span class="cmd-preview">${fortPreview}</span>
          </button>
          <button class="cmd-btn" id="btn-open-redeploy">
            <div class="cmd-head"><span class="cmd-name">🚶 兵・武将を別の自領へ移す</span><span class="cmd-cost free">行動消費なし</span></div>
            <span class="cmd-preview">前線グスクへ兵を集結させて行軍消耗を抑えよう（資金・行動とも不要）</span>
          </button>
        `;
      } else if (ajiObj) {
        const gainGift = actor ? Engine.previewNegotiateAji(STATE, RAW_DATA, ajiObj.id, actor.id, true) : 0;
        const gainFree = actor ? Engine.previewNegotiateAji(STATE, RAW_DATA, ajiObj.id, actor.id, false) : 0;
        const atkSources = Engine.getAttackSources(STATE, RAW_DATA, pl.id, pf);
        html += `
          <button class="cmd-btn cmd-diplomacy ${tutorialStep === 2 && pl.id === "nago" ? "tut-highlight" : ""}" id="btn-cmd-neg-gift" ${!actor || ch.gold < cmdRules.negotiateGold || ajiObj.friendship.chuzan >= 100 ? "disabled" : ""}>
            <div class="cmd-head"><span class="cmd-name">🤝 贈り物を添えて談判する</span><span class="cmd-cost">資金 ${cmdRules.negotiateGold}・談判</span></div>
            <span class="cmd-preview">駆け引き次第で大成功なら友好大幅増＋返礼！（目安 +${gainGift}）</span>
          </button>
          <button class="cmd-btn cmd-diplomacy" id="btn-cmd-neg-free" ${!actor || ajiObj.friendship.chuzan >= 100 ? "disabled" : ""}>
            <div class="cmd-head"><span class="cmd-name">💬 使者を送り談判する</span><span class="cmd-cost free">資金不要・談判</span></div>
            <span class="cmd-preview">資金を使わずにカード駆け引きで親交を深めます（目安 +${gainFree}）</span>
          </button>
          <button class="cmd-btn cmd-attack" id="btn-open-attack" ${atkSources.length === 0 ? "disabled" : ""}>
            <div class="cmd-head"><span class="cmd-name">⚔️ 武力で攻め込む</span><span class="cmd-cost">カード合戦へ</span></div>
            <span class="cmd-preview">※他按司の友好-15・威信-6（まずは外交での協力がおすすめです）</span>
          </button>
        `;
      } else {
        const enemyFacId = pl.owner;
        const isSatsuma = enemyFacId === "satsuma";
        const isAkahachi = enemyFacId === "akahachi";
        const hasBossOfficer = isSatsuma || (isAkahachi && offs.some((o) => o.id === "oyake_akahachi"));
        const truceLeft = ch.truceUntil[enemyFacId] || 0;
        const atkSources = Engine.getAttackSources(STATE, RAW_DATA, pl.id, pf);
        html += `
          <button class="cmd-btn cmd-attack" id="btn-open-attack" ${truceLeft > 0 || atkSources.length === 0 ? "disabled" : ""}>
            <div class="cmd-head"><span class="cmd-name">${isSatsuma ? `🔫 ${esc(pl.name)} へ決戦出陣` : isAkahachi ? `🔥 ${esc(pl.name)} へ総攻撃` : `⚔️ ${esc(pl.name)} へ出陣`}</span><span class="cmd-cost">${truceLeft > 0 ? `停戦残${truceLeft}期` : hasBossOfficer ? "特別5合死闘" : "カード合戦へ"}</span></div>
            <span class="cmd-preview">${
              truceLeft > 0
                ? "停戦期間中は攻撃できません"
                : atkSources.length > 0
                ? `出陣元：${atkSources.map((id) => STATE.places[id].name.replace(/グスク|（.*?）/g, "")).join("・")}`
                : "進軍路がありません（按司の通行許可、または隣接拠点の制圧が必要）"
            }</span>
          </button>
        `;
        const canScheme = STATE.mode !== "historical" || (pl.id === "nakijin" && offs.some((o) => o.id === "honbu")) || ["shimajiri", "miyako", "yaeyama"].includes(pl.id);
        if (canScheme) {
          const useGift = ch.hasGift;
          const rate = actor ? Engine.previewSchemeRate(STATE, pl.id, actor.id, useGift) : 0;
          const schemeLabel =
            STATE.mode === "historical" && pl.id === "nakijin" && offs.some((o) => o.id === "honbu")
              ? "🔥 調略：本部平原へ密書を送る"
              : isSatsuma
              ? `🔥 調略：薩摩軍の兵站を撹乱${useGift ? "(珍品使用)" : ""}`
              : `🔥 調略・懐柔：${esc(pl.name)}を揺さぶる${useGift ? "(珍品使用)" : ""}`;
          html += `
            <button class="cmd-btn cmd-scheme" id="btn-cmd-scheme" ${!actor || ch.gold < cmdRules.schemeGold || pl.schemeTurns > 0 ? "disabled" : ""}>
              <div class="cmd-head"><span class="cmd-name">${schemeLabel}</span><span class="cmd-cost">資金 ${cmdRules.schemeGold}</span></div>
              <span class="cmd-preview">${pl.schemeTurns > 0 ? "調略・懐柔成功中！合戦＆勧降談判が大幅有利！" : `見込み成功率：${rate}%${STATE.oracle.schemeBonus > 0 ? `（🔮お告げ+${STATE.oracle.schemeBonus}%込）` : ""}`}</span>
            </button>
          `;
        }
        if (!isSatsuma) {
          const vCheck = Engine.canVassalize ? Engine.canVassalize(STATE, RAW_DATA, pl.id) : { ok: true, cost: 180 };
          const vCost = vCheck.cost || 180;
          html += `
            <button class="cmd-btn cmd-diplomacy" id="btn-cmd-vassalize" ${!actor || !vCheck.ok || ch.gold < vCost ? "disabled" : ""}>
              <div class="cmd-head"><span class="cmd-name">📜 勧降・帰順談判（3合の駆け引き）</span><span class="cmd-cost">資金 ${vCost}・談判</span></div>
              <span class="cmd-preview">${vCheck.ok ? (pl.schemeTurns > 0 ? "🔥調略効果あり！決裂すると威信-4＆敵城強化のリスクあり" : "条件達成！3合の心理戦と譲歩交渉で開城を迫る（失敗リスク有）") : `🔒 ${esc(vCheck.reason)}`}</span>
            </button>
          `;
        }
        if (isSatsuma || (isAkahachi && STATE.mode !== "grand")) {
          html += `
            <button class="cmd-btn cmd-diplomacy" disabled>
              <div class="cmd-head"><span class="cmd-name">${isSatsuma ? "🔫 薩摩島津軍は停戦・勧降不可" : "🔥 八重山解放軍は停戦不可"}</span><span class="cmd-cost">決戦</span></div>
              <span class="cmd-preview">${isSatsuma ? "全島の英傑と兵を結集し、薩摩の鉄砲隊を撃退せよ！" : "武力で決戦に臨むか、知略を尽くして勧降談判で向き合おう！"}</span>
            </button>
          `;
        } else {
          html += `
            <button class="cmd-btn cmd-diplomacy" id="btn-cmd-truce" ${!actor || truceLeft > 0 || ch.gold < cmdRules.truceGold ? "disabled" : ""}>
              <div class="cmd-head"><span class="cmd-name">🕊️ ${esc(fac.shortName)}と停戦談判に臨む</span><span class="cmd-cost">資金 ${cmdRules.truceGold}・談判</span></div>
              <span class="cmd-preview">${truceLeft > 0 ? `停戦中（残${truceLeft}期）` : "2合の駆け引きで停戦を勝ち取れ！（大成功なら3年間停戦＆威信+5）"}</span>
            </button>
          `;
        }
      }
      html += `</div>`;
    }
    html += `</div>`;
    panel.innerHTML = html;

    const sel = document.getElementById("actor-select");
    if (sel) sel.addEventListener("change", () => { selectedActorId = sel.value; renderSidePanel(); });

    panel.querySelectorAll("[data-select-actor]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest(".btn-bio-mini")) return;
        const oid = el.dataset.selectActor;
        const offObj = STATE.officers[oid];
        if (el.dataset.actorActed === "1") {
          SFX.click();
          toast(`${offObj?.name || "この武将"}は今期行動済みです（次期から行動できます）`);
          return;
        }
        if (STATE.actionsLeft <= 0) {
          SFX.click();
          toast("今期の行動はすべて終えています（「次の期へ進む」か兵移動を行えます）");
          return;
        }
        SFX.click();
        selectedActorId = oid;
        renderSidePanel();
        const cmdCard = document.getElementById("side-command-card");
        if (cmdCard) {
          cmdCard.classList.remove("cmd-focus-flash");
          void cmdCard.offsetWidth;
          cmdCard.classList.add("cmd-focus-flash");
          cmdCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        toast(`🧭 ${offObj?.name || "武将"}を選択しました — 下から指示を選んでください`);
      });
    });
    panel.querySelectorAll("[data-bio-person]").forEach((el) => {
      el.addEventListener("click", (e) => { e.stopPropagation(); SFX.click(); openBioModal("all", el.dataset.bioPerson); });
    });
    panel.querySelectorAll("[data-bio-allstar]").forEach((el) => {
      el.addEventListener("click", (e) => { e.stopPropagation(); SFX.click(); openBioModal("allstar", el.dataset.bioAllstar); });
    });
    panel.querySelectorAll("[data-bio-titleholder]").forEach((el) => {
      el.addEventListener("click", (e) => { e.stopPropagation(); SFX.click(); openBioModal("aji", el.dataset.bioTitleholder); });
    });

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("click", fn); };
    bind("btn-open-site-photo", () => {
      SFX.click();
      openSitePhotoModal({
        id: pl.id,
        name: pl.name,
        reading: pl.reading,
        area: pl.area,
        siteNote: pl.siteNote,
        isWorldHeritage: ["shuri", "nakijin", "zakimi", "katsuren", "nakagusuku"].includes(pl.id)
      });
    });
    bind("btn-close-mobile-sheet", () => {
      SFX.click();
      panel.classList.remove("mobile-open");
    });
    bind("btn-panel-end-turn", handleEndTurn);
    bind("btn-open-redeploy", () => { SFX.click(); openRedeployModal(pl.id); });
    bind("btn-open-trade", () => { SFX.click(); openTradeModal(selectedActorId); });
    bind("btn-open-attack", () => { SFX.click(); openAttackModal(pl.id); });
    bind("btn-cmd-develop", () => {
      const r = Engine.cmdDevelop(STATE, RAW_DATA, pl.id, selectedActorId);
      handleActionResult(r, pl.id, "positive", r.ok ? [{ type: "develop", fromId: pl.id, toId: pl.id, label: `🌾 発展 +${r.gain}` }] : []);
    });
    bind("btn-cmd-recruit", () => {
      const r = Engine.cmdRecruit(STATE, RAW_DATA, pl.id, selectedActorId);
      handleActionResult(r, pl.id, "taiko", r.ok ? [{ type: "recruit", fromId: pl.id, toId: pl.id, label: `⚔️ 兵力 +${r.gain}` }] : []);
    });
    bind("btn-cmd-fortify", () => {
      const r = Engine.cmdFortify(STATE, RAW_DATA, pl.id, selectedActorId);
      handleActionResult(r, pl.id, "positive", r.ok ? [{ type: "fortify", fromId: pl.id, toId: pl.id, label: `🏰 城防 +${r.gain}` }] : []);
    });
    bind("btn-cmd-neg-gift", () => {
      const sess = Engine.createDiploSession(STATE, RAW_DATA, { kind: "aji", targetId: pl.owner, officerId: selectedActorId, withGift: true });
      if (!sess.ok) { toast(sess.error); return; }
      SFX.diplomacy();
      openNegotiationModal(sess, { fromId: homeId, toId: pl.id, placeId: pl.id, type: "diplomacy" });
    });
    bind("btn-cmd-neg-free", () => {
      const sess = Engine.createDiploSession(STATE, RAW_DATA, { kind: "aji", targetId: pl.owner, officerId: selectedActorId, withGift: false });
      if (!sess.ok) { toast(sess.error); return; }
      SFX.diplomacy();
      openNegotiationModal(sess, { fromId: homeId, toId: pl.id, placeId: pl.id, type: "diplomacy" });
    });
    bind("btn-cmd-truce", () => {
      const sess = Engine.createDiploSession(STATE, RAW_DATA, { kind: "truce", targetId: pl.owner, officerId: selectedActorId, withGift: false });
      if (!sess.ok) { toast(sess.error); return; }
      SFX.diplomacy();
      openNegotiationModal(sess, { fromId: homeId, toId: pl.id, placeId: pl.id, type: "diplomacy" });
    });
    bind("btn-cmd-vassalize", () => {
      const sess = Engine.createDiploSession(STATE, RAW_DATA, { kind: "vassalize", targetId: pl.owner, targetPlaceId: pl.id, officerId: selectedActorId, withGift: false });
      if (!sess.ok) { toast(sess.error); return; }
      SFX.diplomacy();
      openNegotiationModal(sess, { fromId: homeId, toId: pl.id, placeId: pl.id, type: "diplomacy" });
    });
    bind("btn-cmd-scheme", () => {
      const useGift = STATE.factions[pf].hasGift;
      const r = Engine.cmdScheme(STATE, RAW_DATA, pl.id, selectedActorId, useGift);
      handleActionResult(r, pl.id, r.success ? "positive" : "negative", r.ok ? [{ type: "scheme", fromId: homeId, toId: pl.id, label: r.success ? "🔥 調略成功！" : "💨 調略失敗" }] : []);
    });
  }

  function advanceTutorial(nextStep) {
    tutorialStep = nextStep;
    const t = TUTORIAL_STEPS[tutorialStep - 1];
    if (t && t.focusPlace && STATE.places[t.focusPlace]) {
      STATE.selectedPlaceId = t.focusPlace;
      if (t.focusPlace === "nago") setCameraPreset("north");
      else if (t.focusPlace === "naha") setCameraPreset("south");
      else setCameraPreset("all");
    }
    renderAll();
  }

  function handleActionResult(res, placeId, soundType = "click", fxList = []) {
    if (!res.ok) { toast(res.error); return; }
    if (SFX[soundType]) SFX[soundType]();
    STATE.guideDismissed = true;
    selectedActorId = null;
    triggerMapEffects(fxList);
    toast(res.message);
    Engine.saveState(STATE);

    if (tutorialStep === 2 && placeId === "nago") {
      advanceTutorial(3);
    } else if (tutorialStep === 3 && placeId === "naha") {
      advanceTutorial(4);
    } else {
      renderAll();
    }
    processEventQueue();
  }

  function handleEndTurn() {
    if (STATE.ending) return;
    SFX.taiko();
    Engine.endTurn(STATE, RAW_DATA, Math.random, { interactiveDefense: true });
    selectedActorId = null;
    Engine.saveState(STATE);
    if (tutorialStep === 4) {
      advanceTutorial(5);
    } else {
      renderAll();
    }
    if (STATE.ending) {
      stopAutoPlay();
      openEndingModal();
    } else {
      if (STATE.lastAiActions.length > 0 && (!STATE.pendingDefenseBattles || STATE.pendingDefenseBattles.length === 0)) {
        toast(STATE.lastAiActions[0]);
      }
      processEventQueue();
    }
  }

  // ==================== 🤖 お任せステップ観戦（4段階速度切替） & 🔮 ユタのお告げ ====================
  function handleConsultOracle() {
    if (!STATE || STATE.ending) return;
    stopAutoPlay();
    const res = Engine.consultOracle(STATE);
    if (!res.ok) { toast(res.error); return; }
    SFX.oracle();
    STATE.guideDismissed = true;
    triggerMapEffects([{ type: "oracle", fromId: "shuri", toId: "shuri", label: "🔮 お告げ授かる！" }]);
    toast(res.message);
    Engine.saveState(STATE);
    renderAll();
  }

  function syncSpeedControls() {
    const sel = document.getElementById("auto-speed-select");
    if (sel) sel.value = autoSpeedKey;
    document.querySelectorAll(".sp-btn[data-speed]").forEach((b) => {
      b.classList.toggle("active", b.dataset.speed === autoSpeedKey);
    });
  }

  function setAutoSpeed(key) {
    if (!AUTO_SPEEDS[key]) return;
    autoSpeedKey = key;
    syncSpeedControls();
    if (autoPlayTimer) {
      clearInterval(autoPlayTimer);
      autoPlayTimer = setInterval(() => {
        if (!STATE || STATE.ending) { stopAutoPlay(); return; }
        runAutoStepUi(true);
      }, AUTO_SPEEDS[autoSpeedKey].ms);
    }
    if (STATE) renderTopAndSpeech();
    toast(`観戦速度を「${AUTO_SPEEDS[key].label}」に変更しました`);
  }

  function runAutoStepUi(isContinuous = false) {
    if (!STATE || STATE.ending) { stopAutoPlay(); return; }
    tutorialStep = 0;
    STATE.guideDismissed = true;

    const wasBoss = !!STATE.flags.akahachiInvaded;
    const step = Engine.runPlayerAutoStep(STATE, RAW_DATA);

    if (step.focusPlaceId && STATE.places[step.focusPlaceId]) {
      STATE.selectedPlaceId = step.focusPlaceId;
    }
    lastSpectatorText = step.summary || "";

    const fx = (step.effects || []).slice(0, 3);
    if (step.stepType === "boss_event" || (!wasBoss && STATE.flags.akahachiInvaded)) {
      SFX.trump();
      if (BGM) { BGM.setMode("boss"); syncBgmButtons(); }
    } else if (step.stepType === "attack" || fx.some((e) => e.type === "attack")) {
      SFX.clash();
    } else if (step.stepType === "end_turn") {
      SFX.taiko();
    } else {
      SFX.diplomacy();
    }

    triggerMapEffects(fx);
    Engine.saveState(STATE);
    renderAll();

    if (step.pauseForEvent) {
      stopAutoPlay();
      processEventQueue();
      return;
    }

    if (STATE.ending) {
      stopAutoPlay();
      openEndingModal();
    } else if (!isContinuous && STATE.pendingEvents.length > 0 && STATE.pendingEvents[0].isBossInvasion) {
      processEventQueue();
    }
  }

  function stopAutoPlay() {
    if (autoPlayTimer) {
      clearInterval(autoPlayTimer);
      autoPlayTimer = null;
      if (STATE) renderTopAndSpeech();
    }
  }

  function toggleAutoPlay() {
    if (!STATE || STATE.ending) return;
    if (autoPlayTimer) {
      stopAutoPlay();
      toast("⏹ 自動観戦を停止しました。ここから手動で操作できます。");
      return;
    }
    SFX.taiko();
    closeModal();
    toast(`📺 1手ずつ自動観戦を開始！（速度：${AUTO_SPEEDS[autoSpeedKey].label}）`);
    runAutoStepUi(true);
    if (STATE && !STATE.ending && !STATE.pendingEvents.some((e) => e.isBossInvasion)) {
      autoPlayTimer = setInterval(() => {
        if (!STATE || STATE.ending) { stopAutoPlay(); return; }
        runAutoStepUi(true);
      }, AUTO_SPEEDS[autoSpeedKey].ms);
      renderTopAndSpeech();
    }
  }

  // ==================== モーダル共通＆歴史イベント ====================
  function showModal(title, bodyHtml, footerHtml, wide = false, closable = true, headerTone = "") {
    const root = document.getElementById("modal-root");
    const toneCls = headerTone ? `tone-${headerTone}` : "";
    root.innerHTML = `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal-box ${wide ? "wide" : ""}">
          <div class="modal-header ${toneCls}">
            <h3>${title}</h3>
            ${closable ? `<button class="modal-close" id="modal-close-x" aria-label="閉じる">×</button>` : ""}
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
        </div>
      </div>
    `;
    if (closable) {
      document.getElementById("modal-close-x").addEventListener("click", closeModal);
      document.getElementById("modal-backdrop").addEventListener("click", (e) => { if (e.target.id === "modal-backdrop") closeModal(); });
    }
  }
  function closeModal() { document.getElementById("modal-root").innerHTML = ""; }

  function getEventTone(ev) {
    if (!ev) return "positive";
    if (ev.isBossInvasion) return "boss";
    if (ev.tone === "negative") return "negative";
    const id = String(ev.id || "");
    const txt = `${ev.title || ""} ${ev.badge || ""}`;
    if (id.startsWith("captured_exec_") || id.startsWith("captured_def_") || /悲報|衝撃|処断|敵軍登用|陥落|挫折|危機|敗北/.test(txt)) {
      return "negative";
    }
    return "positive";
  }

  // ==================== 捕虜の処遇モーダル（登用・逃がす・斬る） ====================
  function openCaptureModal() {
    if (!STATE || !STATE.pendingCaptures || STATE.pendingCaptures.length === 0) return;
    stopAutoPlay();
    const cap = STATE.pendingCaptures[0];
    const offObj = STATE.officers[cap.officerId] || {};
    const capName = cap.name || offObj.name || "敵将";
    const capTitle = cap.title || offObj.title || "";
    const capStats = cap.stats || offObj.stats || {};
    const capPlace = cap.placeName || STATE.places[cap.targetPlaceId]?.name || "";
    const fromFac = STATE.factions[cap.fromFaction]?.shortName || cap.fromFaction;

    function renderCap(refusalMsg = "") {
      const rate = cap.recruitRate ?? Engine.previewRecruitRate(STATE, cap.officerId);
      const st = capStats;
      const quoteText = refusalMsg || cap.quote || "運が尽きたか…好きなようにせよ。";
      const body = `
        <div class="capture-hero-card">
          ${renderPortraitHtml(cap.portraitId || cap.officerId, 116)}
          <div style="flex:1; min-width:0;">
            <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap; margin-bottom:4px;">
              <span class="tag-warn">⛓️ 敵将捕縛</span>
              <span style="font-size:11.5px; color:#f7d98b;">${esc(capPlace)}の戦い ／ 元・${esc(fromFac)}</span>
            </div>
            <div style="font-size:21px; font-weight:900; color:#fffdf5;">${esc(capName)} <small style="font-size:13px; color:#dce7f2;">（${esc(capTitle)}）</small></div>
            <div style="font-size:12px; color:#c8dced; margin-top:3px;">統率 <b>${st.leadership ?? "-"}</b> ／ 武勇 <b>${st.valor ?? "-"}</b> ／ 知略 <b>${st.strategy ?? st.intel ?? "-"}</b> ／ 政治 <b>${st.governance ?? st.politics ?? "-"}</b> ／ 外交 <b>${st.diplomacy ?? "-"}</b></div>
            <div class="capture-quote-box">「${esc(quoteText)}」</div>
          </div>
        </div>
        <div style="font-size:13px; color:var(--ink-muted); margin-bottom:4px;">
          ${cap.recruitTried
            ? "登用を拒まれました。この武将を「逃がす」か「斬る」か選んでください。"
            : "捕らえた敵将の処遇を決めてください。"}
        </div>
        <div class="capture-action-grid">
          <button class="capture-btn cap-recruit" id="btn-cap-recruit" ${cap.recruitTried ? "disabled" : ""}>
            <span class="cap-title">🤝 登用する（${rate}%）</span>
            <span class="cap-desc">${cap.recruitTried ? "登用は拒絶された" : "中山の配下として迎え入れる。失敗時は逃がす／斬るを選択。"}</span>
          </button>
          <button class="capture-btn cap-release" id="btn-cap-release">
            <span class="cap-title">🕊️ 逃がす（解放）</span>
            <span class="cap-desc">寛大さを示し <b>威信+6・各地の按司友好+6</b>（敵将は帰還）</span>
          </button>
          <button class="capture-btn cap-execute" id="btn-cap-execute">
            <span class="cap-title">⚔️ 斬る（処刑）</span>
            <span class="cap-desc">以後の戦に二度と現れない（<b>威信-8</b>）</span>
          </button>
        </div>
      `;
      showModal(`⛓️ 捕虜の処遇 — ${esc(capName)}`, body, "", false, false);

      const handleChoice = (action) => {
        const res = Engine.resolveCaptureDecision(STATE, RAW_DATA, cap.officerId, action);
        if (!res.ok) { toast(res.error); return; }
        if (res.outcome === "recruit_failed" || res.outcome === "refused") {
          SFX.negative();
          Engine.saveState(STATE);
          toast(res.message);
          renderCap(res.quote || "断る！わしの誇りは売らぬ。斬るなり逃がすなり好きにせよ！");
          return;
        }
        if (res.outcome === "recruited" || res.outcome === "released") SFX.positive();
        else SFX.negative();
        closeModal();
        Engine.saveState(STATE);
        toast(res.message);
        renderAll();
        processEventQueue();
      };

      const bRec = document.getElementById("btn-cap-recruit");
      if (bRec) bRec.addEventListener("click", () => handleChoice("recruit"));
      document.getElementById("btn-cap-release").addEventListener("click", () => handleChoice("release"));
      document.getElementById("btn-cap-execute").addEventListener("click", () => handleChoice("execute"));
    }

    SFX.taiko();
    renderCap();
  }

  // ==================== 🌊 暫定エンディング → 急転カットイン演出＆第3シナリオ城主選択 ====================
  function openProvisionalEndingModal() {
    stopAutoPlay();
    const isGrand = STATE.mode === "grand";
    const pf = Engine.getPlayerFactionId(STATE);
    const cal = Engine.turnToCalendar(STATE.turn, STATE);
    if (BGM) {
      BGM.setMode("ending");
      if (!bgmStartedOnce && BGM.isEnabled()) { BGM.start("ending"); bgmStartedOnce = true; }
      syncBgmButtons();
      if (BGM.isEnabled()) BGM.playJingle("victory");
    } else {
      SFX.victory();
    }

    const title = isGrand ? "終幕 — 琉球全土統一" : "終幕 — 琉球三山統一";
    const heading = isGrand
      ? `${esc(STATE.factions[pf]?.shortName || "")}、琉球25城を統一！`
      : "三山統一 — 沖縄本島に平和が訪れた";
    const summary = isGrand
      ? `${cal.label}、古琉球から幕末までの英傑たちが割拠した全25城がついに一つに結ばれました。戦乱は終わり、海の王国に穏やかな日々が訪れたかに見えました……`
      : `${cal.label}、首里・今帰仁・南山の三城が一つに結ばれ、永きにわたる三山分立の時代はついに幕を閉じました。沖縄本島の民は戦のない平和を喜んだのです……`;

    const body = `
      <div class="provisional-banner">
        <span class="ending-rank">★ ${isGrand ? "全25城統一" : "沖縄本島統一"} ★</span>
        <h2 style="margin:6px 0 8px; font-size:24px;">${heading}</h2>
        <p style="margin:0; font-size:14px; line-height:1.8;">${summary}</p>
        <div style="margin-top:8px; font-size:11.5px; color:#ffe6a0;">🎵 統一エンディング曲：『万国津梁の調べ』</div>
      </div>
      <div class="ending-stats">
        <div class="feel-card"><div class="feel-top"><span>達成時期</span><span class="feel-num" style="font-size:13.5px;">${esc(cal.label)}</span></div></div>
        <div class="feel-card"><div class="feel-top"><span>経過期数</span><span class="feel-num" style="font-size:13.5px;">第${STATE.turn}期</span></div></div>
        <div class="feel-card"><div class="feel-top"><span>合戦戦績</span><span class="feel-num" style="font-size:13.5px;">${STATE.statsLog.battlesWon}勝${STATE.statsLog.battlesLost}敗</span></div></div>
        <div class="feel-card"><div class="feel-top"><span>外交帰順</span><span class="feel-num" style="font-size:13.5px;">${STATE.statsLog.vassalizedCount || 0}城</span></div></div>
      </div>
    `;
    showModal(title, body, `<button class="btn-primary" id="btn-prov-next">平和の時代を見届ける ▶</button>`, true, false, "positive");
    document.getElementById("btn-prov-next").addEventListener("click", () => {
      SFX.click();
      closeModal();
      playUprisingRevealSequence(isGrand ? "satsuma" : "sakishima");
    });
  }

  function playUprisingRevealSequence(type) {
    const el = document.getElementById("sakishima-cutin");
    const finishTrigger = () => {
      if (type === "satsuma") Engine.triggerSatsumaInvasion(STATE, RAW_DATA);
      else Engine.triggerSakishimaUprising(STATE, RAW_DATA);
      if (BGM) { BGM.setMode("boss"); syncBgmButtons(); }
      Engine.saveState(STATE);
      setCameraPreset("all");
      renderAll();
    };
    if (!el) {
      finishTrigger();
      processEventQueue();
      return;
    }
    el.className = "sakishima-cutin";
    el.innerHTML = `
      <div class="cutin-kicker">EPILOGUE</div>
      <h2 class="cutin-headline">${type === "satsuma" ? "こうして、琉球全土に永き平和が訪れた……" : "こうして、沖縄本島に永き平和が訪れた……"}</h2>
    `;
    setTimeout(() => {
      SFX.bossAlarm();
      el.className = `sakishima-cutin ${type === "satsuma" ? "satsuma-flash" : "alert-flash"}`;
      el.innerHTML = `
        <div class="cutin-kicker" style="background:#ff5544; color:#fff;">⚠️ 緊急急報 ⚠️</div>
        <h2 class="cutin-headline">……と思った、その時！！</h2>
      `;
    }, 1700);

    setTimeout(() => {
      SFX.invasion();
      finishTrigger();
      if (type === "satsuma") {
        el.innerHTML = `
          <div class="cutin-kicker" style="background:#ffbe4f; color:#1c0b05;">🔫 北の海より大艦隊襲来</div>
          <h2 class="cutin-headline">薩摩・島津軍、琉球侵攻！！</h2>
          <div class="cutin-cast-row">
            <div class="cutin-cast-card">
              ${renderPortraitHtml("kabayama_hisataka", 74)}
              <div><div style="font-weight:900; font-size:16px;">樺山久高・平田増宗</div><div style="font-size:12px; color:#ffe39b;">薩摩侵攻軍・鉄砲隊（奄美・運天・今帰仁を占拠）</div></div>
            </div>
            <div class="cutin-cast-card">
              ${renderPortraitHtml("shimazu_iehisa", 74)}
              <div><div style="font-weight:900; font-size:16px;">島津家久</div><div style="font-size:12px; color:#ffe39b;">薩摩藩主・総力侵攻（特別5合死闘）</div></div>
            </div>
          </div>
          <div class="cutin-sub">全25城の統一を喜んだのも束の間、北の海から薩摩・島津軍の大軍が押し寄せた！
全琉球の英傑たちを結集し、独立を守り抜け！</div>
          <button class="btn-primary" id="btn-cutin-go" style="font-size:16px; padding:13px 30px;">🔥 薩摩軍を迎え撃つ！</button>
        `;
      } else {
        el.innerHTML = `
          <div class="cutin-kicker" style="background:#ffbe4f; color:#1c0b05;">🌊 南の海・先島諸島より決起</div>
          <h2 class="cutin-headline">宮古・八重山同盟、立ち上がる！！</h2>
          <div class="cutin-cast-row">
            <div class="cutin-cast-card">
              ${renderPortraitHtml("oyake_akahachi", 74)}
              <div><div style="font-weight:900; font-size:16px;">オヤケアカハチ</div><div style="font-size:12px; color:#ffe39b;">八重山解放の英傑（兵3,200／城防92・特別5合死闘）</div></div>
            </div>
            <div class="cutin-cast-card">
              ${renderPortraitHtml("nakasone", 74)}
              <div><div style="font-weight:900; font-size:16px;">仲宗根豊見親</div><div style="font-size:12px; color:#ffe39b;">宮古・仲宗根軍（兵1,450・八重山と固く同盟）</div></div>
            </div>
          </div>
          <div class="cutin-sub">重い人頭税と貢納に苦しむ八重山の民を解放するため、オヤケアカハチが宮古の仲宗根軍と同盟を結び立ち上がった！
マップ左上に先島諸島が出現！武力か外交・知略か――琉球の未来を懸けた決戦が始まる！</div>
          <button class="btn-primary" id="btn-cutin-go" style="font-size:16px; padding:13px 30px;">🌊 先島諸島との決戦へ！</button>
        `;
      }
      document.getElementById("btn-cutin-go").addEventListener("click", () => {
        SFX.click();
        el.classList.add("hidden");
        el.innerHTML = "";
        renderAll();
        processEventQueue();
      });
    }, 3400);
  }

  function openGrandLordSelectModal() {
    stopAutoPlay();
    const lords = window.RyukyuGrandData?.GRAND_LORDS || [];
    if (lords.length === 0) { toast("琉球群星大乱のデータが見つかりません。"); return; }
    const placeMap = {};
    for (const p of RAW_DATA.historical.places) placeMap[p.id] = p.name;
    for (const [k, v] of Object.entries(window.RyukyuGrandData?.EXTRA_ISLAND_PLACES || {})) placeMap[k] = v.name;

    const cards = lords.map((l) => {
      const pName = placeMap[l.placeId] || l.placeId;
      const retNames = (l.retainers || []).map((r) => r.name).join("・");
      return `
        <button class="lord-card" data-grand-lord="${esc(l.factionId)}">
          <div class="lord-card-head">
            ${renderPortraitHtml(l.officerId, 56)}
            <div style="flex:1; min-width:0;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:4px;">
                <b style="font-size:14.5px; color:var(--ryukyu-indigo);">${esc(l.name)}</b>
                <span class="faction-pill" style="background:${l.color}; font-size:10px;">${esc(pName.replace(/（.*?）/g, ""))}</span>
              </div>
              <div style="font-size:11px; color:var(--ink-muted);">${esc(l.title)} ／ ${esc(l.era)}</div>
              <div style="font-size:11px; font-weight:700; color:#5a4626;">統${l.stats.leadership} 武${l.stats.valor} 知${l.stats.strategy} 政${l.stats.governance} 外${l.stats.diplomacy}</div>
            </div>
          </div>
          <div class="lord-retainer-strip"><b>配下：</b>${esc(retNames)}</div>
        </button>
      `;
    }).join("");

    const body = `
      <p style="margin:0 0 10px; font-size:13px; color:var(--ink-muted);">
        古琉球から幕末までの英傑62名が全25城（本島20城＋久米島・伊是名島・奄美大島・宮古島・八重山）に割拠！<br>
        好きな城主を1人選んでスタートしよう。武力統一だけでなく、<b>「調略・懐柔」＋「勧降・帰順談判」</b>による外交統一も可能です！
      </p>
      <div class="lord-select-grid">${cards}</div>
    `;
    showModal("👑 琉球群星大乱 — 主人公（城主）を選ぶ（全25勢力）", body, `<button class="btn-ghost" id="gl-cancel">タイトルへ戻る</button>`, true, true);
    document.getElementById("gl-cancel").addEventListener("click", closeModal);
    document.querySelectorAll("[data-grand-lord]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fid = btn.dataset.grandLord;
        closeModal();
        maybeEnterFullscreenOnStart();
        SFX.trump();
        startNewGame(false, false, "grand", { playerFactionId: fid });
      });
    });
  }

  function processEventQueue() {
    if (STATE.ending) { stopAutoPlay(); openEndingModal(); return; }
    // 1. 敵軍侵攻による防衛戦があれば最優先で侵攻カットイン → 防衛戦シアターへ！
    if (STATE.pendingDefenseBattles && STATE.pendingDefenseBattles.length > 0) {
      stopAutoPlay();
      const inv = STATE.pendingDefenseBattles.shift();
      const defSess = Engine.createDefenseBattleSession(STATE, RAW_DATA, inv);
      Engine.saveState(STATE);
      if (defSess.ok) {
        const atkFacName = STATE.factions[inv.attackerFaction]?.shortName || "敵軍";
        const fromName = STATE.places[inv.fromId]?.name || "";
        const toName = STATE.places[inv.toId]?.name || "";
        STATE.selectedPlaceId = inv.toId;
        renderAll();
        playInvasionMapEffect({
          fromId: inv.fromId,
          toId: inv.toId,
          kicker: `🔥 緊急警報 — ${atkFacName}軍 侵攻！`,
          title: `${fromName} ➔ ${toName}`,
          sub: `${defSess.leaderName}率いる兵${defSess.initAtkTroops}が襲来！防衛戦へ突入！`,
          isEnemyInvasion: true,
          onDone: () => openCardBattleModal(defSess)
        });
        return;
      }
      processEventQueue();
      return;
    }
    // 2. 捕縛した敵将の戦後処遇（登用・解放・処断）を暫定エンディングより先に必ず済ませる！
    if (STATE.pendingCaptures && STATE.pendingCaptures.length > 0) {
      openCaptureModal();
      return;
    }
    // 3. 戦後処理がすべて終わってから、暫定エンディング（統一BGM→先島／薩摩急転）へ！
    if (STATE.flags?.provisionalEndingPending && !STATE.flags?.provisionalEndingShown) {
      openProvisionalEndingModal();
      return;
    }
    // 3. 歴史・季節・祝賀イベント（プラス／マイナス／警報で効果音＆配色を切替）
    if (STATE.pendingEvents.length === 0) return;
    const ev = STATE.pendingEvents[0];
    const tone = getEventTone(ev);
    if (ev.isCelebration) {
      if (BGM && BGM.isEnabled()) BGM.playJingle("victory");
      else SFX.victory();
    } else if (tone === "boss") {
      SFX.bossAlarm();
      if (BGM) { BGM.setMode("boss"); syncBgmButtons(); }
    } else if (tone === "negative") {
      SFX.negative();
    } else {
      SFX.positive();
    }
    const sceneHtml = ev.sceneImg && SCENE_FILES[ev.sceneImg] ? `<img src="${SCENE_FILES[ev.sceneImg]}" alt="" class="scene-banner-img"/>` : "";
    const portraitHtml = ev.portraitId ? renderPortraitHtml(ev.portraitId, 106) : "";
    const body = `
      ${sceneHtml}
      <div style="display:flex; gap:14px; align-items:flex-start; margin-bottom:12px;">
        ${portraitHtml}
        <div style="flex:1;">
          <div style="margin-bottom:6px;"><span class="ev-badge ev-later">${esc(ev.badge || "歴史イベント")}</span></div>
          <div style="font-size:14.5px; line-height:1.75; white-space:pre-line;">${esc(ev.body)}</div>
        </div>
      </div>
      <div style="background:var(--bg-panel-sub); border-left:4px solid var(--ryukyu-gold); padding:9px 12px; border-radius:8px; font-size:12px; color:var(--ink-muted);">${esc(ev.note || "")}</div>
    `;
    const footer = ev.choices.map((c, i) => `<button class="${i === 0 ? "btn-primary" : "btn-ghost"}" data-ev-choice="${c.id}">${esc(c.label)}</button>`).join("");
    showModal(esc(ev.title), body, footer, false, false, tone === "negative" || tone === "boss" ? "negative" : "positive");

    document.querySelectorAll("[data-ev-choice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        SFX.click();
        Engine.resolveEventChoice(STATE, ev.id, btn.dataset.evChoice, RAW_DATA);
        closeModal();
        Engine.saveState(STATE);
        renderAll();
        processEventQueue();
      });
    });
  }

  // ==================== 再配置・交易モーダル ====================
  function openRedeployModal(fromPlaceId) {
    stopAutoPlay();
    const pf = Engine.getPlayerFactionId(STATE);
    const from = STATE.places[fromPlaceId];
    const targets = Engine.getReachableOwnedPlaces(STATE, RAW_DATA, fromPlaceId, pf);
    if (targets.length === 0) { toast("移動できるつながった自領がありません。"); return; }
    const offs = Engine.getPlaceOfficers(STATE, fromPlaceId).filter((o) => o.faction === pf);
    const body = `
      <p style="margin-top:0; font-size:13px; color:var(--ink-muted);"><b>${esc(from.name)}</b>（兵${from.troops}）から、陸路・海路でつながる自領へ戦力を移します（行動消費なし・資金不要）。</p>
      <div class="form-row">
        <label>移動先の拠点</label>
        <select id="rd-target">
          ${targets.map((id) => `<option value="${id}">${esc(STATE.places[id].name)}（現在兵 ${STATE.places[id].troops}）</option>`).join("")}
        </select>
      </div>
      <div class="form-row">
        <label>移す兵力：<b id="rd-troops-val">0</b>（最大 ${from.troops}）</label>
        <input type="range" id="rd-troops" min="0" max="${from.troops}" step="50" value="${Math.min(300, Math.floor(from.troops / 50) * 50)}"/>
      </div>
      ${offs.length > 0 ? `<div class="form-row"><label>一緒に移す武将</label>${offs.map((o) => `<label style="font-weight:700; display:flex; align-items:center; gap:8px; margin-bottom:5px;"><input type="checkbox" class="rd-off" value="${o.id}"/> ${renderPortraitHtml(o.id, 32)} ${esc(o.name)}（統${o.stats.leadership}・武${o.stats.valor}）</label>`).join("")}</div>` : ""}
      <div style="font-size:11.5px; color:#9e470c;">※この期に移動させた兵・武将は、次の期から出陣できます。前線へ寄せておくと遠征消耗を防げます！</div>
    `;
    showModal("兵・武将の再配置（行動消費なし）", body, `<button class="btn-ghost" id="rd-cancel">やめる</button><button class="btn-primary" id="rd-exec">移動する</button>`);
    const sl = document.getElementById("rd-troops");
    document.getElementById("rd-troops-val").textContent = sl.value;
    sl.addEventListener("input", () => (document.getElementById("rd-troops-val").textContent = sl.value));
    document.getElementById("rd-cancel").addEventListener("click", closeModal);
    document.getElementById("rd-exec").addEventListener("click", () => {
      const toId = document.getElementById("rd-target").value;
      const officerIds = Array.from(document.querySelectorAll(".rd-off:checked")).map((c) => c.value);
      const res = Engine.redeploy(STATE, RAW_DATA, { fromPlaceId, toPlaceId: toId, troops: Number(sl.value), officerIds });
      if (!res.ok) { toast(res.error); return; }
      SFX.click();
      closeModal();
      triggerMapEffects([{ type: "move", fromId: fromPlaceId, toId, label: res.moveAmt > 0 ? `🚩 兵 +${res.moveAmt}` : "🚩 武将移動" }]);
      toast(res.message);
      Engine.saveState(STATE);
      renderAll();
    });
  }

  function openTradeModal(actorId) {
    stopAutoPlay();
    const pf = Engine.getPlayerFactionId(STATE);
    const trades = RAW_DATA.gameDesign.scenario.rules.foreignTrade;
    const ch = STATE.factions[pf];
    const cal = Engine.turnToCalendar(STATE.turn, STATE);
    const actor = STATE.officers[actorId];
    if (!actor) { toast("行動可能な武将がいません。"); return; }

    let mult = 1.0;
    if (actor.id === "shisho") mult = 1.15;
    if (actor.id === "kaiki") mult = 1.25;
    if (STATE.oracle.tradeBoost) mult += 0.2;

    const cards = Object.values(trades).map((t) => {
      const cd = ch.tradeCooldowns[t.id] || 0;
      const lockedSiam = t.id === "siam" && cal.year < t.unlockYear && ch.prestige < t.unlockPrestige;
      const disabled = cd > 0 || lockedSiam || ch.gold < t.costGold;
      const voyage = Engine.getTradeVoyageRisk ? Engine.getTradeVoyageRisk(STATE, t.id, actor.id) : { riskPct: 16, rewardMult: 1.45, seasonNote: "", shrineProtected: false };
      const useMult = ((t.id === "ming" || t.id === "siam") ? mult : (STATE.oracle.tradeBoost ? 1.2 : 1.0)) * voyage.rewardMult;
      const estGold = t.rewardGold > 0 ? Math.round(t.rewardGold * useMult) + (t.id === "siam" && STATE.flags.siamBoosted ? 60 : 0) : 0;
      const estFood = t.rewardFood > 0 ? Math.round(t.rewardFood * voyage.rewardMult) : 0;
      const estPres = (t.rewardPrestige || 0) + 4;
      const rewards = [];
      if (estGold > 0) rewards.push(`資金+${estGold}`);
      if (estFood > 0) rewards.push(`兵糧+${estFood}`);
      if (estPres > 0) rewards.push(`威信+${estPres}`);
      if (t.grantsGift) rewards.push("贈答用交易品");
      const riskColor = voyage.riskPct >= 22 ? "#b02424" : voyage.riskPct >= 14 ? "#a85a08" : "#1b6b46";
      return `
        <div class="panel-card" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:12px;">
          <div>
            <div style="font-size:14.5px; font-weight:900; color:var(--ryukyu-indigo);">${esc(t.name)} <small style="color:var(--ink-muted)">（${esc(t.partnerName)}）</small></div>
            <div style="font-size:12px; color:var(--ink-muted); margin:2px 0;">${esc(t.desc)}</div>
            <div style="font-size:12px; font-weight:800; color:#19643d;">💰 ハイリターン成果：${rewards.join(" ／ ")}（順風でさらに+30%）</div>
            <div style="font-size:11.5px; font-weight:800; color:${riskColor}; margin-top:2px;">🌊 航海リスク：${voyage.riskPct}%（${esc(voyage.seasonNote)}${voyage.shrineProtected ? "・⛩️園比屋武御嶽の加護で半減" : "・暴風/倭寇/難破の危険あり"}）</div>
            ${lockedSiam ? `<div style="font-size:11px; color:#9e470c;">※1422年以降、または威信60以上で開放</div>` : ""}
            ${cd > 0 ? `<div style="font-size:11px; color:#9e470c;">※再派遣まであと${cd}期</div>` : ""}
          </div>
          <button class="btn-primary" style="white-space:nowrap; font-size:13px; padding:8px 14px;" data-trade-id="${t.id}" ${disabled ? "disabled" : ""}>出航（金${t.costGold}）</button>
        </div>
      `;
    }).join("");

    showModal(
      `那覇津（浮島） — 対外交易・進貢（担当：${esc(actor.name)}）`,
      `<img src="${SCENE_FILES.naha_trade}" alt="" class="scene-banner-img"/>
       <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px; font-size:13px;">
         ${renderPortraitHtml(actor.id, 66)}
         <div><b>${esc(actor.name)}</b>「風向きは良好です！どの国へ船を出しましょうか？」<br>
           <span style="color:var(--ink-muted)">現在資金 <b>${ch.gold}</b> ／ 威信 <b>${ch.prestige}</b>${STATE.oracle.tradeBoost ? ` ／ <b style="color:#7834a6;">🔮 順風お告げ(+20%)適用中！</b>` : ""}</span>
         </div>
       </div>
       ${cards}`,
      `<button class="btn-ghost" id="tr-close">閉じる</button>`
    );
    document.getElementById("tr-close").addEventListener("click", closeModal);
    document.querySelectorAll("[data-trade-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.tradeId;
        const sess = Engine.createTradeSession(STATE, RAW_DATA, { partnerId: tid, officerId: actorId });
        if (!sess.ok) { toast(sess.error); return; }
        closeModal();
        SFX.diplomacy();
        openNegotiationModal(sess, { fromId: "naha", toId: "naha", placeId: "naha", type: "trade", label: `⛵ ${trades[tid].name}` });
      });
    });
  }

  // ==================== 📜 外交・交易の駆け引き談判シアター ====================
  function openNegotiationModal(session, fxConfig) {
    const isTrade = session.sessionType === "trade";
    const cardsObj = isTrade ? Engine.TRADE_CARDS : Engine.DIPLO_CARDS;
    const cardList = Object.values(cardsObj);
    let lastRound = null;

    function finishNego() {
      if (!session.finalized) {
        if (isTrade) Engine.finalizeTradeSession(STATE, RAW_DATA, session);
        else Engine.finalizeDiploSession(STATE, RAW_DATA, session);
        STATE.guideDismissed = true;
        selectedActorId = null;
        Engine.saveState(STATE);
        if (session.grade === "great") {
          if (BGM && BGM.isEnabled()) BGM.playJingle("victory");
          else SFX.positive();
        } else if (session.grade === "success") {
          SFX.positive();
        } else {
          SFX.negative();
        }
        const fxLabel = session.grade === "great"
          ? (isTrade ? "🌟 商談大成功！" : "🌟 談判大成功！")
          : session.grade === "success"
          ? (isTrade ? "⛵ 商談成立！" : "🤝 談判成立！")
          : "💨 不調…";
        triggerMapEffects([{ type: fxConfig.type || "diplomacy", fromId: fxConfig.fromId, toId: fxConfig.toId, label: fxLabel }]);
        renderAll();
      }
    }

    function renderNego() {
      const oppPortrait = isTrade ? "kaiki" : (session.opponentPortrait || "aji");
      const titleText = isTrade
        ? `⛵ 交易商談シアター — ${session.tradeName}`
        : `📜 外交談判シアター — ${session.targetName}`;
      const phaseLabel = session.finished
        ? (session.grade === "great" ? "🌟 大成功！！ 相手を完全に唸らせた！" : session.grade === "success" ? "◎ 成立！ 交渉がまとまった！" : "💨 難航… 十分な成果は得られなかった")
        : `第 ${session.round + 1} 合 ／ 全 ${session.maxRounds} 合 — 相手の手を読んで納得させよ！`;
      const phaseBg = session.finished
        ? (session.grade === "great" ? "#b88212" : session.grade === "success" ? "#248c55" : "#8c2c20")
        : isTrade ? "#1a6885" : "#8a358e";

      const probedCardObj = (!isTrade && session.probedCard) ? cardsObj[session.probedCard] : null;
      const probedCounterId = probedCardObj ? (cardList.find((c) => c.beats === session.probedCard)?.id || null) : null;

      const diploDeckBar = !isTrade
        ? (() => {
            const rem = Array.isArray(session.enemyDeck) ? session.enemyDeck : [];
            const used = Array.isArray(session.enemyUsedCards) ? session.enemyUsedCards : [];
            const pills = cardList.map((c) => {
              const isUsed = used.includes(c.id);
              const isProbed = session.probedCard === c.id;
              return `<span style="display:inline-block; padding:2px 7px; border-radius:999px; font-size:11px; margin-right:4px; ${
                isUsed ? "background:rgba(255,255,255,0.08); color:#9fb3c8; text-decoration:line-through;"
                : isProbed ? "background:#b88212; color:#fff; font-weight:900; border:1px solid #ffe482;"
                : "background:rgba(255,255,255,0.16); color:#fff; font-weight:700;"
              }">${c.icon}${esc(c.name)}${isUsed ? "(済)" : isProbed ? " ★次の手!" : ""}</span>`;
            }).join("");
            return `
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:6px; background:rgba(12,26,42,0.55); border:1px solid rgba(255,224,140,0.28); border-radius:9px; padding:6px 10px; margin:6px 0; font-size:11.5px;">
                <div><span style="color:#ffe49e; font-weight:900;">気質：${esc(session.personalityLabel || "")}</span> ／ 相手の手札(残${rem.length}枚・重複なし)：${pills}</div>
                ${!session.finished && !session.pendingDemand ? `<button class="btn-ghost" id="btn-diplo-probe" style="padding:3px 9px; font-size:11.5px;" ${session.probeUsed ? "disabled" : ""}>${session.probeUsed ? "🔍 ゆさぶり使用済" : "🔍 ゆさぶり（1回・次の手を暴く）"}</button>` : ""}
              </div>
            `;
          })()
        : "";

      const probeBannerHtml = probedCardObj && !session.finished && !session.pendingDemand
        ? `<div class="foresight-banner" style="margin:6px 0;">🔍 <b>ゆさぶり成功！</b> 相手の次の手は「<b>${probedCardObj.icon} ${esc(probedCardObj.name)}</b>」と見抜いた！相性勝ちの「<b>${probedCounterId ? esc(cardsObj[probedCounterId].name) : ""}</b>」で畳みかけよう！</div>`
        : "";

      const clashHtml = lastRound
        ? `<div class="clash-result-banner ${lastRound.matchup}">
             <div>第${lastRound.round}合：<b>${esc(lastRound.playerCard)}</b> vs 相手 <b>${esc(lastRound.enemyCard)}</b></div>
             <div style="font-size:12.5px; margin-top:2px;">${
               lastRound.matchup === "trump" ? "🌟 切り札炸裂！相手の心を大きく動かした！"
               : lastRound.matchup === "win" ? "💥 読み勝ち！相手の懐に鮮やかに踏み込んだ！"
               : lastRound.matchup === "lose" ? "⚠️ 読み外れ…相手にかわされてしまった！"
               : "🤝 互角の応酬！着実に話が進んでいる！"
             }（納得度 ${lastRound.delta >= 0 ? "+" : ""}${lastRound.delta}）</div>
           </div>`
        : `<div class="nego-hint-box">💡 <b>相手の気配：</b>${esc(session.hint?.text || "")}${session.shikinaBonus ? " ／ <b>🌐 識名園恩恵(+10)</b>" : ""}</div>`;

      const nextHintHtml = !session.finished && lastRound && !probedCardObj
        ? `<div class="nego-hint-box">💡 <b>次の一手の気配：</b>${esc(session.hint?.text || "")}</div>`
        : "";

      const rivalryText = isTrade
        ? "⛵ 朝貢の礼 ＞ 💎 珍品披露 ＞ ⚖️ 相場駆け引き ＞ ⛵ 朝貢の礼 ／ 🌟 切り札は1回限り大有利！"
        : "📜 礼節・大義 ＞ 🎁 実利・贈物 ＞ 🔥 威圧・気迫 ＞ 📜 礼節・大義 ／ 相手は3種を1回ずつ使用！";

      const handHtml = !session.finished
        ? `${diploDeckBar}${probeBannerHtml}<div class="card-rivalry-bar">${rivalryText}</div>
           ${session.pendingDemand
             ? `<div class="theater-log-box" style="margin-top:10px; border-color:#ffd970; background:rgba(90,42,14,0.45);">
                  <div style="font-weight:900; color:#ffe48a; margin-bottom:6px;">⚖️ 相手からの条件要求（駆け引きのヤマ場！）</div>
                  <div style="margin-bottom:10px;">${esc(session.pendingDemand.label)}</div>
                  <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                    <button class="btn-primary" id="btn-demand-accept">🤝 要求を呑む（${esc(session.pendingDemand.costLabel)} → 納得度+${session.pendingDemand.gain}）</button>
                    <button class="btn-ghost" id="btn-demand-refuse">🔥 突っぱねる（威信+2 ／ 納得度-6）</button>
                  </div>
                </div>`
             : `<div class="card-hand-grid">
             ${cardList.map((c) => `
               <button class="battle-card-btn ${probedCounterId === c.id ? "card-hint-best" : ""}" data-nego-card="${c.id}">
                 <span class="card-icon">${c.icon}</span>
                 <span class="card-title">${esc(c.name)}</span>
                 <span class="card-sub">${esc(c.desc)}</span>
               </button>
             `).join("")}
             <button class="battle-card-btn card-trump" data-nego-card="trump" ${session.trumpUsed ? "disabled" : ""}>
               <span class="card-icon">🌟</span>
               <span class="card-title">${esc(session.trumpName)}</span>
               <span class="card-sub">${session.trumpUsed ? "使用済み" : "1回限りの切り札！<br>手堅く納得度+15〜19"}</span>
             </button>
           </div>`}`
        : `<div class="theater-log-box" style="margin-top:10px; border-color:${session.grade === "great" ? "#ffe482" : session.grade === "success" ? "#78f0ab" : "#ff9b8a"};">
             ${esc(session.resultMessage || "")}
           </div>`;

      const okMark = isTrade ? 52 : 58;
      const greatMark = isTrade ? 82 : 85;
      const body = `
        <div class="nego-theater ${isTrade ? "trade-mode" : ""}">
          <div style="text-align:center;"><span class="theater-phase-badge" style="background:${phaseBg};">${esc(phaseLabel)}</span></div>
          <div class="nego-duel-row">
            <div class="nego-side">
              ${renderPortraitHtml(session.officerId, 96)}
              <div style="font-weight:900; font-size:14px;">${esc(session.officerName)}</div>
              <div style="font-size:11.5px; color:#d0e2f2;">${esc(session.officerTitle)}</div>
            </div>
            <div style="font-size:24px; font-weight:900; color:#ffdf6e;">🤝</div>
            <div class="nego-side">
              ${isTrade ? `<img src="試作_琉球三山統一_app/assets/scenes/trade_${encodeURIComponent(session.partnerId)}.jpg?v=2" alt="${esc(session.partnerName)}" class="portrait-img" style="width:96px;height:96px;object-fit:cover;" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${SCENE_FILES.naha_trade}';}" />` : renderPortraitHtml(oppPortrait, 96)}
              <div style="font-weight:900; font-size:14px;">${esc(isTrade ? session.partnerName : session.targetName)}</div>
              <div style="font-size:11.5px; color:#d0e2f2;">${esc(session.opponentTitle)}</div>
            </div>
          </div>
          <div class="nego-meter-wrap">
            <div class="nego-meter-head">
              <span>${isTrade ? "商談評価" : "相手の納得度"}：<b>${session.rapport} / 100</b></span>
              <span style="font-size:11px; color:#ffe6a0;">${okMark}以上＝成功 ／ ${greatMark}以上＝🌟大成功</span>
            </div>
            <div class="nego-meter-track">
              <div class="nego-meter-fill" style="width:${session.rapport}%"></div>
              <div class="nego-mark" style="left:${okMark}%" title="成功ライン"></div>
              <div class="nego-mark" style="left:${greatMark}%" title="大成功ライン"></div>
            </div>
          </div>
          ${clashHtml}
          ${session.pendingDemand ? "" : nextHintHtml}
          ${handHtml}
        </div>
      `;

      const footer = session.finished
        ? `<button class="btn-primary" id="nego-done">盤面へ戻る</button>`
        : `<button class="btn-ghost" id="nego-auto">⚡ お任せ談判</button>`;

      showModal(titleText, body, footer, true, false);

      const probeBtn = document.getElementById("btn-diplo-probe");
      if (probeBtn) {
        probeBtn.addEventListener("click", () => {
          const r = Engine.probeDiploOpponent(session);
          if (!r.ok) { toast(r.error); return; }
          SFX.positive();
          renderNego();
        });
      }

      const acceptBtn = document.getElementById("btn-demand-accept");
      if (acceptBtn) {
        acceptBtn.addEventListener("click", () => {
          const r = Engine.applyDiploConcession(STATE, session, true);
          if (!r.ok) { toast(r.error); return; }
          SFX.diplomacy();
          if (session.finished) finishNego();
          renderNego();
        });
      }
      const refuseBtn = document.getElementById("btn-demand-refuse");
      if (refuseBtn) {
        refuseBtn.addEventListener("click", () => {
          Engine.applyDiploConcession(STATE, session, false);
          SFX.click();
          if (session.finished) finishNego();
          renderNego();
        });
      }

      document.querySelectorAll("[data-nego-card]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.dataset.negoCard;
          lastRound = isTrade ? Engine.playTradeRound(session, cid) : Engine.playDiploRound(session, cid);
          if (cid === "trump") SFX.trump();
          else SFX.diplomacy();
          if (session.finished) finishNego();
          renderNego();
        });
      });

      const autoBtn = document.getElementById("nego-auto");
      if (autoBtn) {
        autoBtn.addEventListener("click", () => {
          while (!session.finished) {
            if (session.pendingDemand) {
              const r = Engine.applyDiploConcession(STATE, session, true);
              if (!r.ok) Engine.applyDiploConcession(STATE, session, false);
              continue;
            }
            const pick = !session.trumpUsed && session.round === 0
              ? "trump"
              : (session.hint?.suggestedCounter || cardList[0].id);
            lastRound = isTrade ? Engine.playTradeRound(session, pick) : Engine.playDiploRound(session, pick);
          }
          finishNego();
          renderNego();
        });
      }

      const doneBtn = document.getElementById("nego-done");
      if (doneBtn) {
        doneBtn.addEventListener("click", () => {
          SFX.click();
          closeModal();
          toast(session.resultMessage || "");
          if (tutorialStep === 2 && fxConfig.placeId === "nago") advanceTutorial(3);
          else if (tutorialStep === 3 && fxConfig.placeId === "naha") advanceTutorial(4);
          else renderAll();
          processEventQueue();
        });
      }
    }

    renderNego();
  }

  // ==================== 出陣軍議＆3合インタラクティブ・カード（じゃんけん）合戦 ====================
  function openAttackModal(targetPlaceId) {
    stopAutoPlay();
    const pf = Engine.getPlayerFactionId(STATE);
    const sources = Engine.getAttackSources(STATE, RAW_DATA, targetPlaceId, pf);
    const target = STATE.places[targetPlaceId];
    const readyOfficers = Engine.getFactionOfficers(STATE, pf, true).filter((o) => !o.movedThisTurn);
    const deputyCandidates = Engine.getFactionOfficers(STATE, pf, false).filter((o) => !o.movedThisTurn);

    if (sources.length === 0) { toast("進軍ルートがありません。"); return; }
    if (readyOfficers.length === 0) { toast("出陣可能な武将がいません（今期移動した武将は次期から出陣できます）。"); return; }

    sources.sort((a, b) => (STATE.places[b].troops - STATE.places[b].movedTroops) - (STATE.places[a].troops - STATE.places[a].movedTroops));
    const sortedLeaders = [...readyOfficers].sort((a, b) => (b.stats.leadership + b.stats.valor) - (a.stats.leadership + a.stats.valor));

    const sourceAmounts = {};
    sources.forEach((sid, idx) => {
      const avail = Math.max(0, STATE.places[sid].troops - STATE.places[sid].movedTroops);
      sourceAmounts[sid] = idx === 0 ? Math.max(0, avail - 100) : 0;
    });

    const body = `
      <div id="battle-preview-area"></div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
        <div class="form-row">
          <label>主将を選ぶ（切り札カードが使える！）</label>
          <select id="atk-leader">
            ${sortedLeaders.map((o) => `<option value="${o.id}">${esc(o.name)}（統${o.stats.leadership} 武${o.stats.valor} ／ 🌟${esc(o.trump?.name || "突撃")}）</option>`).join("")}
          </select>
        </div>
        <div class="form-row">
          <label>副将を選ぶ（任意・戦力アップ）</label>
          <select id="atk-deputy">
            <option value="">なし</option>
            ${deputyCandidates.map((o) => `<option value="${o.id}" ${o.id !== sortedLeaders[0].id && (o.id === "gosamaru" || o.id === "oniufugusuku") ? "selected" : ""}>${esc(o.name)}（統${o.stats.leadership} 武${o.stats.valor}）</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="form-row">
        <label>出陣元の兵力（2拠点以上から同時出陣すると「多方向包囲」で相手の守り -0.10！）</label>
        ${sources.map((sid) => {
          const p = STATE.places[sid];
          const avail = Math.max(0, p.troops - p.movedTroops);
          const mInfo = Engine.calcMarchAttrition(STATE, RAW_DATA, [sid], targetPlaceId);
          const distTag = mInfo.attritionRate > 0
            ? `<span class="tag-warn" style="margin-left:5px;">${mInfo.isSea ? "⚓海路" : "🥾遠征"} 消耗-${Math.round(mInfo.attritionRate * 100)}%</span>`
            : `<span class="tag-good" style="margin-left:5px;">近距離</span>`;
          return `
            <div style="background:var(--bg-panel-sub); border:1px solid var(--border-soft); border-radius:9px; padding:7px 10px; margin-bottom:5px;">
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:12.5px;">
                <span><b>${esc(p.name)}</b>${distTag}（出陣可 ${avail}）</span>
                <span>出陣：<b id="src-val-${sid}">${sourceAmounts[sid]}</b></span>
              </div>
              <input type="range" class="atk-src-slider" data-sid="${sid}" min="0" max="${avail}" step="50" value="${sourceAmounts[sid]}"/>
            </div>
          `;
        }).join("")}
      </div>
      <div style="font-size:12px; color:var(--ink-muted); background:#fff8e8; border:1px solid var(--border-strong); border-radius:8px; padding:7px 10px;">
        ⚔️ <b>5合カード合戦：</b>5種の戦術カード（各1回限り）＋武将切り札で読み合い！毎合、双方に反撃ダメージが入ります。
      </div>
    `;

    showModal(`出陣軍議 — ${esc(target.name)} 攻略戦`, body, `<button class="btn-ghost" id="atk-cancel">やめる</button><button class="btn-primary" id="atk-go">⚔️ 出陣・カード合戦へ！</button>`, true);

    function refreshPreview() {
      const leaderId = document.getElementById("atk-leader").value;
      let deputyId = document.getElementById("atk-deputy").value;
      if (deputyId === leaderId) deputyId = "";
      let totalTroops = 0;
      const usedSources = [];
      for (const sid of sources) {
        const v = Number(sourceAmounts[sid] || 0);
        if (v > 0) { totalTroops += v; usedSources.push(sid); }
      }
      const ev = Engine.evaluateBattle(STATE, RAW_DATA, {
        attackerFaction: pf, targetPlaceId, sourcePlaceIds: usedSources, troops: totalTroops, leaderId, deputyId: deputyId || null, tactic: "charge"
      });

      const sum = Math.max(1, ev.attackPower + ev.defensePower);
      const atkPct = Math.round((ev.attackPower / sum) * 100);
      const leaderObj = STATE.officers[leaderId];
      let advisorMsg = "";
      let verdictColor = "#1b7a46";
      if (ev.ratio >= 1.25) {
        advisorMsg = "勝機は十分！カード勝負で油断せず押し切ろう！";
      } else if (ev.ratio >= 0.96) {
        advisorMsg = "互角以上の好勝負だ！読み合いと切り札で一気に城を落とせるぞ！";
      } else if (ev.ratio >= 0.78) {
        advisorMsg = "相手がやや優勢だが、相性勝ちや切り札がハマれば逆転の目もある！";
        verdictColor = "#b86e14";
      } else {
        advisorMsg = "このままでは苦戦必至！前線へ兵を集めるか、按司との協力・調略を整えてから挑もう！";
        verdictColor = "#c83e2b";
      }

      const marchBanner = ev.marchLost > 0
        ? `<div class="march-warning-box"><span style="font-size:18px;">⚠️</span><div><b>${esc(ev.march.label)}</b><br>出陣兵 ${totalTroops} → 移動中の消耗 <b>-${ev.marchLost}</b> → 現地到着 <b>${ev.arrivalTroops}</b>（前線グスクへ再配置してから攻めると消耗を減らせます）</div></div>`
        : `<div class="march-safe-box">✅ <b>近距離進軍</b>：移動による兵力消耗はありません（現地到着 ${ev.arrivalTroops}）</div>`;

      const oracleBanner = STATE.oracle.battleForesight
        ? `<div class="foresight-banner" style="margin-bottom:8px;">🔮 ユタのお告げ発動中！開戦時に敵の第1手が予知されます！</div>`
        : "";

      const foodOk = STATE.factions[pf].food >= ev.foodCost;
      document.getElementById("atk-go").disabled = totalTroops < 50 || !foodOk;

      document.getElementById("battle-preview-area").innerHTML = `
        ${oracleBanner}
        ${marchBanner}
        <div class="advisor-box">
          ${renderPortraitHtml(leaderId, 74)}
          <div style="flex:1;">
            <div style="font-size:12px; font-weight:900; color:${verdictColor};">${esc(leaderObj.name)}の戦況見立て ／ 🌟切り札：${esc(leaderObj.trump?.name || "全軍突撃")}</div>
            <div style="font-size:13px; font-weight:700;">「${advisorMsg}」</div>
          </div>
          ${renderPortraitHtml(ev.defLeaderId, 74)}
        </div>
        <div class="battle-compare">
          <div class="battle-side">
            <div style="font-size:12px; color:var(--bingata-red); font-weight:800;">${esc(STATE.factions[pf].shortName)}軍（到着戦力）</div>
            <div class="power-num" style="color:var(--bingata-red)">${ev.attackPower}</div>
            <div style="font-size:11.5px; color:var(--ink-muted)">到着兵${ev.arrivalTroops}${ev.reinforcementTroops ? `＋援軍${ev.reinforcementTroops}` : ""}</div>
          </div>
          <div class="battle-vs">VS<div style="font-size:11.5px; color:${foodOk ? "#19643d" : "#c83e2b"};">必要兵糧 ${ev.foodCost} / 所持 ${STATE.factions[pf].food}</div></div>
          <div class="battle-side">
            <div style="font-size:12px; color:var(--ryukyu-indigo); font-weight:800;">${esc(STATE.factions[target.owner].shortName)}軍（防衛）</div>
            <div class="power-num" style="color:var(--ryukyu-indigo)">${ev.defensePower}</div>
            <div style="font-size:11.5px; color:var(--ink-muted)">兵${target.troops}（${esc(ev.defLeaderName)}${ev.defDeputyName ? "・" + esc(ev.defDeputyName) : ""}）</div>
          </div>
        </div>
        <div class="power-bar-track">
          <div class="power-bar-atk" style="width:${atkPct}%"></div>
          <div class="power-bar-def" style="width:${100 - atkPct}%"></div>
        </div>
        <div class="breakdown-list">${ev.notes.map((n) => `・${esc(n)}`).join("<br>")}</div>
      `;
    }

    document.getElementById("atk-leader").addEventListener("change", refreshPreview);
    document.getElementById("atk-deputy").addEventListener("change", refreshPreview);
    document.querySelectorAll(".atk-src-slider").forEach((sl) => {
      sl.addEventListener("input", () => {
        sourceAmounts[sl.dataset.sid] = Number(sl.value);
        document.getElementById(`src-val-${sl.dataset.sid}`).textContent = sl.value;
        refreshPreview();
      });
    });
    document.getElementById("atk-cancel").addEventListener("click", closeModal);
    document.getElementById("atk-go").addEventListener("click", () => {
      const leaderId = document.getElementById("atk-leader").value;
      let deputyId = document.getElementById("atk-deputy").value;
      if (deputyId === leaderId) deputyId = null;
      const usedSources = sources.filter((sid) => (sourceAmounts[sid] || 0) > 0);
      const sess = Engine.createBattleSession(STATE, RAW_DATA, {
        attackerFaction: pf, targetPlaceId, sourcePlaceIds: usedSources, troopsBySource: sourceAmounts, leaderId, deputyId
      });
      if (!sess.ok) { toast(sess.error); return; }
      STATE.guideDismissed = true;
      selectedActorId = null;
      closeModal();
      const fromName = STATE.places[usedSources[0]]?.name || "自領";
      playInvasionMapEffect({
        fromId: usedSources[0],
        toId: targetPlaceId,
        kicker: `⚔️ ${STATE.factions[pf].shortName}軍 出陣！`,
        title: `${fromName} ➔ ${target.name}`,
        sub: `${sess.leaderName}${sess.deputyName ? "・" + sess.deputyName : ""} 率いる兵${sess.initAtkTroops}が攻め込む！`,
        isEnemyInvasion: false,
        onDone: () => openCardBattleModal(sess)
      });
    });

    refreshPreview();
  }

  // ==================== 🗡️ 琉球の名宝・装備モーダル ====================
  function openItemsModal() {
    if (!TI || !STATE) { toast("名宝データを読み込み中です。"); return; }
    stopAutoPlay();
    const pf = Engine.getPlayerFactionId(STATE);
    const inv = TI.ensureInventory(STATE);
    const officers = Engine.getFactionOfficers(STATE, pf, false);
    let selectedOffId = officers[0]?.id || null;

    function renderItemsUi() {
      const fac = STATE.factions[pf];
      const canSearch = inv.searchedTurn !== STATE.turn && fac.gold >= 60 && inv.owned.length < TI.ITEMS_CATALOG.length;
      const selOff = officers.find((o) => o.id === selectedOffId) || officers[0] || null;
      if (selOff) selectedOffId = selOff.id;

      const offListHtml = officers.map((o) => {
        const eff = Engine.getEffStats(STATE, o);
        const b = TI.getOfficerBonus(STATE, o.id);
        const eq = TI.getOfficerItems(STATE, o.id);
        const fmt = (l, v, a) => `${l}${v}${a > 0 ? `<span class="stat-bonus">+${a}</span>` : ""}`;
        return `
          <button class="items-off-btn ${o.id === selectedOffId ? "active" : ""}" data-item-off="${o.id}">
            ${renderPortraitHtml(o.id, 46)}
            <div style="flex:1; min-width:0;">
              <div style="font-size:13px; font-weight:900; color:var(--ryukyu-indigo);">${esc(o.name)} <small style="color:var(--ink-muted); font-weight:600;">${eq.length}/2装備</small></div>
              <div style="font-size:10.5px; color:var(--ink-muted);">${fmt("統", eff.leadership, b.leadership)} ${fmt("武", eff.valor, b.valor)} ${fmt("知", eff.strategy, b.strategy)} ${fmt("政", eff.governance, b.governance)} ${fmt("外", eff.diplomacy, b.diplomacy)}</div>
              ${eq.length > 0 ? `<div style="font-size:10.5px; color:#19643d; font-weight:800;">🗡️ ${eq.map((x) => esc(x.name)).join("・")}</div>` : ""}
            </div>
          </button>
        `;
      }).join("");

      const itemsHtml = TI.ITEMS_CATALOG.map((it) => {
        const owned = inv.owned.includes(it.id);
        const ownerId = owned ? TI.getItemOwner(STATE, it.id) : null;
        const ownerName = ownerId ? (STATE.officers[ownerId]?.name || "装備中") : null;
        const isEqBySel = ownerId && ownerId === selectedOffId;
        return `
          <div class="item-card ${it.rarity === "SSR" ? "ssr" : ""} ${owned ? "" : "locked"}">
            <div class="item-card-top">
              ${TI.renderItemIconSvg(it.iconKind, 46)}
              <div style="flex:1; min-width:0;">
                <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                  <span class="rarity-pill rarity-${it.rarity}">${it.rarity}</span>
                  <b style="font-size:13.5px; color:var(--ryukyu-indigo);">${owned ? esc(it.name) : "？？？"}</b>
                </div>
                <div style="font-size:10.5px; color:var(--ink-muted);">${owned ? `${esc(it.category)} ／ ${esc(it.reading)}` : esc(it.obtainHint)}</div>
              </div>
            </div>
            <div class="item-bonus-strip">✨ ${esc(TI.formatBonusShort(it.bonuses))}</div>
            <div style="font-size:11.2px; color:var(--ink-main); line-height:1.45;">${owned ? esc(it.desc) : "入手すると詳細が解放され、武将に装備して能力値を補正できます。"}</div>
            ${owned ? `
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:auto;">
                <span style="font-size:11px; font-weight:800; color:${ownerId ? "#19643d" : "var(--ink-muted)"};">${ownerId ? `装備中：${esc(ownerName)}` : "未装備"}</span>
                <div style="display:flex; gap:5px;">
                  ${isEqBySel
                    ? `<button class="btn-ghost" data-unequip-item="${it.id}" style="font-size:11px; padding:4px 9px;">外す</button>`
                    : selOff
                    ? `<button class="btn-primary" data-equip-item="${it.id}" style="font-size:11px; padding:4px 10px;">${esc(selOff.name)}に装備</button>`
                    : ""}
                </div>
              </div>
            ` : ""}
          </div>
        `;
      }).join("");

      const body = `
        <div class="wh-summary-bar" style="margin-bottom:10px;">
          <div><b>🗡️ 琉球の名宝・装備</b>（所持 <b>${inv.owned.length} / ${TI.ITEMS_CATALOG.length}</b> 種 ／ 各武将2個まで装備可）</div>
          <button class="btn-primary" id="btn-search-treasure" style="font-size:12px; padding:6px 13px;" ${canSearch ? "" : "disabled"}>
            ${inv.owned.length >= TI.ITEMS_CATALOG.length ? "✨ 全名宝コンプリート！" : inv.searchedTurn === STATE.turn ? "🔍 今期探索済" : "🔍 名宝を探索する（資金60）"}
          </button>
        </div>
        <div class="items-modal-layout">
          <div class="items-officer-col">
            <div style="font-size:11.5px; font-weight:800; color:var(--ink-muted); margin-bottom:2px;">装備させる武将を選ぶ</div>
            ${offListHtml}
          </div>
          <div class="items-grid">${itemsHtml}</div>
        </div>
      `;
      showModal("🗡️ 琉球の名宝・装備（能力値補正）", body, `<button class="btn-secondary" id="items-close">閉じる</button>`, true);
      document.getElementById("items-close").addEventListener("click", closeModal);

      const sBtn = document.getElementById("btn-search-treasure");
      if (sBtn) {
        sBtn.addEventListener("click", () => {
          const r = TI.searchTreasure(STATE);
          if (!r.ok) { toast(r.error); return; }
          SFX.positive();
          Engine.saveState(STATE);
          toast(r.message);
          renderAll();
          renderItemsUi();
        });
      }
      document.querySelectorAll("[data-item-off]").forEach((b) => {
        b.addEventListener("click", () => { SFX.click(); selectedOffId = b.dataset.itemOff; renderItemsUi(); });
      });
      document.querySelectorAll("[data-equip-item]").forEach((b) => {
        b.addEventListener("click", () => {
          const r = TI.equipItem(STATE, selectedOffId, b.dataset.equipItem);
          if (!r.ok) { toast(r.error); return; }
          SFX.positive();
          Engine.saveState(STATE);
          toast(r.message);
          renderAll();
          renderItemsUi();
        });
      });
      document.querySelectorAll("[data-unequip-item]").forEach((b) => {
        b.addEventListener("click", () => {
          const r = TI.unequipItem(STATE, b.dataset.unequipItem);
          SFX.click();
          Engine.saveState(STATE);
          toast(r.message);
          renderAll();
          renderItemsUi();
        });
      });
    }
    renderItemsUi();
  }

  // ==================== ⚔️ 三國志V（3DS）風 ヘクス戦術マップ合戦シアター（駒移動・経過アニメーション対応） ====================
  function openTacticalHexBattleModal(session) {
    if (BGM) {
      const bMode = session.isBossBattle || STATE.flags.akahachiInvaded || STATE.flags.satsumaInvaded ? "boss" : "battle";
      BGM.setMode(bMode);
      if (!bgmStartedOnce && BGM.isEnabled()) { BGM.start(bMode); bgmStartedOnce = true; }
      syncBgmButtons();
    }

    const tac = TI.createTacticalState(STATE, RAW_DATA, session);
    const HEX_R = 42;
    const HEX_W = Math.sqrt(3) * HEX_R;
    const HEX_H = HEX_R * 2;
    const OFF_X = 56;
    const OFF_Y = 52;

    let isAnimating = false;
    let animToken = 0;
    let phaseBanner = `🚩 第1ターン — 自軍フェイズ`;
    let activeUnitId = null;
    let moveTrail = [];
    let posOverride = null;
    let defeatedGhosts = [];

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    function hexCenter(c, r) {
      return {
        x: OFF_X + c * HEX_W + (r % 2 === 1 ? HEX_W / 2 : 0),
        y: OFF_Y + r * (HEX_H * 0.75)
      };
    }
    function hexPoints(cx, cy, rad) {
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 180) * (60 * i - 30);
        pts.push(`${(cx + rad * Math.cos(ang)).toFixed(1)},${(cy + rad * Math.sin(ang)).toFixed(1)}`);
      }
      return pts.join(" ");
    }

    async function animatePathMove(unit, path, sideColor, myTok) {
      if (!path || path.length <= 1) return;
      moveTrail = path.map((p) => ({ ...p, color: sideColor }));
      activeUnitId = unit.id;
      for (let i = 0; i < path.length; i++) {
        if (animToken !== myTok) return;
        posOverride = { unitId: unit.id, c: path[i].c, r: path[i].r };
        if (i > 0) SFX.click();
        renderTac(false);
        await sleep(175);
      }
      posOverride = null;
    }

    async function showDefeatGhost(ghost, myTok) {
      if (!ghost) return;
      defeatedGhosts = [ghost];
      renderTac(true);
      await sleep(720);
      if (animToken !== myTok) return;
      defeatedGhosts = [];
      renderTac(false);
    }

    async function runAnimatedEnemyTurn() {
      if (isAnimating || tac.finished) return;
      isAnimating = true;
      const myTok = ++animToken;
      tac.lastFx = [];
      moveTrail = [];
      defeatedGhosts = [];
      phaseBanner = `🛡️ 第${tac.turn}ターン — 敵軍行動中…`;
      SFX.taiko();
      renderTac(false);
      await sleep(420);

      const enemies = tac.units.filter((u) => u.side === "enemy" && u.troops > 0);
      for (const u of enemies) { u.acted = false; u.moved = false; }

      for (const u of enemies) {
        if (animToken !== myTok || tac.finished || u.troops <= 0) break;
        activeUnitId = u.id;
        tac.selectedUnitId = u.id;
        tac.lastFx = [];
        phaseBanner = `🛡️ 敵軍行動：${u.name}（${u.subLabel}）`;
        renderTac(false);
        await sleep(240);

        const mv = TI.planAndMoveEnemyUnit(tac, u);
        if (mv.moved && mv.path && mv.path.length > 1) {
          phaseBanner = `🥾 ${u.name}が進軍！`;
          await animatePathMove(u, mv.path, "#72c8ff", myTok);
          if (animToken !== myTok) return;
          await sleep(140);
        }
        if (tac.finished || u.troops <= 0) break;

        const act = TI.executeEnemyAction(tac, u);
        if (act.actionType === "trump") {
          phaseBanner = `🌟 ${u.name}の切り札発動！！`;
          SFX.trump();
        } else if (act.actionType === "attack") {
          phaseBanner = `⚔️ ${u.name} → ${act.targetName}へ攻撃（-${act.dmg}）`;
          SFX.clash();
        } else if (act.actionType === "fire") {
          phaseBanner = act.success ? `🔥 ${u.name}の火計が炸裂！` : `💨 ${u.name}の火計は失敗`;
          if (act.success) SFX.clash(); else SFX.negative();
        } else if (act.actionType === "rally") {
          phaseBanner = `🥁 ${u.name}が味方を鼓舞！`;
          SFX.positive();
        } else {
          phaseBanner = `⏭ ${u.name}は待機`;
        }
        renderTac(act.actionType === "attack" || act.actionType === "trump" || (act.actionType === "fire" && act.success));
        await sleep(520);
        if (animToken !== myTok) return;

        if (act.defeatedUnit) {
          phaseBanner = `💥 ${act.defeatedUnit.name}、撃破！！`;
          await showDefeatGhost(act.defeatedUnit, myTok);
          if (animToken !== myTok) return;
        }
        moveTrail = [];
        tac.lastFx = [];
        await sleep(160);
      }

      if (animToken !== myTok) return;
      const burns = TI.finishEnemyTurnPhase(tac);
      for (const b of burns) {
        if (b.defeated) {
          phaseBanner = `🔥 延焼により${b.name}が撃破された！`;
          await showDefeatGhost(b, myTok);
          if (animToken !== myTok) return;
        }
      }
      activeUnitId = null;
      moveTrail = [];
      posOverride = null;
      isAnimating = false;
      if (tac.finished) {
        phaseBanner = tac.victory ? "⚔️ 決着！" : "🛡️ 決着！";
        finishAndSync();
      } else {
        phaseBanner = `🚩 第${tac.turn}ターン — 自軍フェイズ`;
      }
      renderTac(false);
    }

    function finishAndSync() {
      if (!session.finalized) {
        TI.syncTacticalToSession(tac, session);
        Engine.finalizeBattleSession(STATE, RAW_DATA, session);
        Engine.saveState(STATE);
        const playerWon = session.isPlayerDefense ? !session.victory : session.victory;
        triggerMapEffects([{
          type: "attack",
          fromId: session.usedSources[0],
          toId: session.targetPlaceId,
          label: session.isPlayerDefense
            ? (playerWon ? `🛡️ ${session.targetName.replace(/（.*?）/g, "")}死守！` : "🔥 陥落…")
            : (playerWon ? `⚔️ ${session.targetName.replace(/（.*?）/g, "")}占領！` : "🛡️ 撃退された")
        }]);
        renderAll();
        if (BGM && BGM.isEnabled()) BGM.playJingle(playerWon ? "victory" : "defeat");
        else if (playerWon) SFX.victory();
        else SFX.defeat();
      }
    }

    function renderTac(doShake = false) {
      const selUnit = tac.units.find((u) => u.id === tac.selectedUnitId && u.troops > 0) ||
        tac.units.find((u) => u.side === "player" && u.troops > 0 && !u.acted) ||
        tac.units.find((u) => u.side === "player" && u.troops > 0) || null;
      if (selUnit && !isAnimating) tac.selectedUnitId = selUnit.id;

      const isPlayerSel = !isAnimating && selUnit && selUnit.side === "player" && !selUnit.acted && !tac.finished;
      const reachList = isPlayerSel && tac.actionMode === "move" ? TI.getReachableHexes(tac, selUnit) : [];
      const reachSet = new Set(reachList.map((h) => `${h.c},${h.r}`));

      const extraRange = tac.actionMode === "fire" ? Math.max(0, 2 - (TI.FORMATIONS[selUnit?.formation]?.range || 1)) : tac.actionMode === "trump" ? Math.max(0, 2 - (TI.FORMATIONS[selUnit?.formation]?.range || 1)) : 0;
      const atkList = isPlayerSel ? TI.getAttackableUnits(tac, selUnit, extraRange) : [];
      const atkSet = new Set(atkList.map((u) => `${u.c},${u.r}`));

      const playerUnits = tac.units.filter((u) => u.side === "player" && u.troops > 0);
      const enemyUnits = tac.units.filter((u) => u.side === "enemy" && u.troops > 0);
      const playerTotal = playerUnits.reduce((s, u) => s + u.troops, 0);
      const enemyTotal = enemyUnits.reduce((s, u) => s + u.troops, 0);
      const allPlayerActed = playerUnits.every((u) => u.acted);
      const playerWon = session.isPlayerDefense ? !tac.victory : tac.victory;

      // SVG ヘクスマップ描画
      let svgHtml = `<defs><clipPath id="tac_cp_av"><circle cx="0" cy="0" r="16"/></clipPath></defs>`;
      const terrainIcons = { plain: "", forest: "🌲", hill: "⛰", water: "🌊", gate: "🏯" };

      for (let r = 0; r < tac.rows; r++) {
        for (let c = 0; c < tac.cols; c++) {
          const tile = tac.grid[r][c];
          const tInfo = TI.TERRAINS[tile.terrain] || TI.TERRAINS.plain;
          const { x, y } = hexCenter(c, r);
          const key = `${c},${r}`;
          const isSelHex = selUnit && selUnit.c === c && selUnit.r === r;
          const cls = [
            "hex-poly",
            reachSet.has(key) ? "reachable" : "",
            atkSet.has(key) ? "attackable" : "",
            isSelHex ? "selected" : ""
          ].filter(Boolean).join(" ");

          svgHtml += `
            <g data-hex-c="${c}" data-hex-r="${r}">
              <polygon points="${hexPoints(x, y, HEX_R - 1.5)}" fill="${tInfo.color}" fill-opacity="0.88" class="${cls}">
                <title>${tInfo.name}（防御×${tInfo.def.toFixed(2)}）</title>
              </polygon>
              ${terrainIcons[tile.terrain] ? `<text x="${x}" y="${y - 17}" text-anchor="middle" font-size="13" opacity="0.85" pointer-events="none">${terrainIcons[tile.terrain]}</text>` : ""}
              ${tile.fireTurns > 0 ? `<text x="${x + 17}" y="${y - 15}" text-anchor="middle" font-size="15" pointer-events="none">🔥</text>` : ""}
              ${reachSet.has(key) ? `<circle cx="${x}" cy="${y}" r="7" fill="rgba(92,242,164,0.45)" stroke="#96ffca" stroke-width="1.8" pointer-events="none"/>` : ""}
            </g>
          `;
        }
      }

      // 移動軌跡ライン（駒がどこからどこへ動いたかを明確に表示）
      if (moveTrail.length >= 2) {
        const pts = moveTrail.map((p) => { const xy = hexCenter(p.c, p.r); return `${xy.x.toFixed(1)},${xy.y.toFixed(1)}`; }).join(" ");
        const trailCol = moveTrail[0].color || "#ffe47a";
        svgHtml += `<polyline points="${pts}" fill="none" stroke="${trailCol}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="9 6" opacity="0.9" pointer-events="none"/>`;
        for (const step of moveTrail) {
          const xy = hexCenter(step.c, step.r);
          svgHtml += `<circle cx="${xy.x}" cy="${xy.y}" r="5" fill="${trailCol}" opacity="0.85" pointer-events="none"/>`;
        }
      }

      // 部隊ユニット描画
      for (const u of tac.units) {
        if (u.troops <= 0) continue;
        const drawC = (posOverride && posOverride.unitId === u.id) ? posOverride.c : u.c;
        const drawR = (posOverride && posOverride.unitId === u.id) ? posOverride.r : u.r;
        const { x, y } = hexCenter(drawC, drawR);
        const isP = u.side === "player";
        const col = isP ? "#c83e2b" : "#1f5182";
        const form = TI.FORMATIONS[u.formation] || TI.FORMATIONS.gyorin;
        const pSrc = getPortraitSrc(u.portraitId);
        const moralePct = Math.max(0, Math.min(100, u.morale));
        const isActNow = activeUnitId === u.id;
        const ringCol = isActNow ? "#fff38a" : u.id === tac.selectedUnitId ? "#ffe47a" : isP ? "#ff9b82" : "#8cc8ff";

        svgHtml += `
          <g class="tac-unit-group ${u.acted && !isActNow ? "acted" : ""} ${isActNow ? "acting-now" : ""}" data-unit-id="${u.id}" data-hex-c="${u.c}" data-hex-r="${u.r}" transform="translate(${x},${y})">
            ${isActNow ? `<circle r="27" fill="none" stroke="#ffe47a" stroke-width="3" stroke-dasharray="5 3" class="tac-active-halo"/>` : ""}
            <circle r="20" fill="${col}" stroke="${ringCol}" stroke-width="${isActNow || u.id === tac.selectedUnitId ? 3.5 : 2.2}"/>
            ${pSrc
              ? `<image href="${pSrc}" x="-16" y="-16" width="32" height="32" clip-path="url(#tac_cp_av)" preserveAspectRatio="xMidYMid slice"/>`
              : `<text y="5" text-anchor="middle" fill="#fff" font-size="13" font-weight="900">${esc(u.name.slice(0, 1))}</text>`}
            <circle cx="15" cy="-14" r="9" fill="#13263a" stroke="#ffd86b" stroke-width="1.4"/>
            <text x="15" y="-10.5" text-anchor="middle" font-size="10">${form.icon}</text>
            <rect x="-24" y="13" width="48" height="15" rx="7" fill="${col}" stroke="#fffdf5" stroke-width="1.2"/>
            <text y="23.5" text-anchor="middle" fill="#fff" font-size="10.5" font-weight="900">${u.troops}</text>
            <rect x="-18" y="29.5" width="36" height="3.5" rx="2" fill="rgba(0,0,0,0.65)"/>
            <rect x="-18" y="29.5" width="${Math.round(36 * moralePct / 100)}" height="3.5" rx="2" fill="${moralePct >= 60 ? "#4ee094" : moralePct >= 30 ? "#f5c445" : "#ff5b4d"}"/>
          </g>
        `;
      }

      // 撃破された部隊の消滅演出（いきなり消えず「💥 撃破！」を見せてからフェードアウト）
      for (const g of defeatedGhosts) {
        const { x, y } = hexCenter(g.c, g.r);
        svgHtml += `
          <g class="tac-defeat-ghost" transform="translate(${x},${y})" pointer-events="none">
            <circle r="25" fill="rgba(200,32,24,0.45)" stroke="#ffcf66" stroke-width="3"/>
            <text y="-4" text-anchor="middle" font-size="22">💥</text>
            <rect x="-46" y="8" width="92" height="20" rx="10" fill="rgba(120,16,22,0.95)" stroke="#ffd86b" stroke-width="1.6"/>
            <text y="22" text-anchor="middle" fill="#fff8d6" font-size="11" font-weight="900">${esc(g.name.slice(0, 6))} 撃破!</text>
          </g>
        `;
      }

      // 斬撃・矢・火計・数値ポップFX
      for (const fx of tac.lastFx || []) {
        const pFrom = hexCenter(fx.fromC, fx.fromR);
        const pTo = hexCenter(fx.toC, fx.toR);
        if (fx.kind === "slash" || fx.kind === "trump") {
          svgHtml += `<line x1="${pTo.x - 24}" y1="${pTo.y - 22}" x2="${pTo.x + 24}" y2="${pTo.y + 22}" class="tac-slash-line"/>`;
          svgHtml += `<line x1="${pTo.x + 24}" y1="${pTo.y - 22}" x2="${pTo.x - 24}" y2="${pTo.y + 22}" class="tac-slash-line"/>`;
        } else if (fx.kind === "arrow") {
          svgHtml += `<line x1="${pFrom.x}" y1="${pFrom.y}" x2="${pTo.x}" y2="${pTo.y}" stroke="#ffe999" stroke-width="3.5" stroke-dasharray="8 5" class="tac-slash-line"/>`;
        } else if (fx.kind === "fire") {
          svgHtml += `<circle cx="${pTo.x}" cy="${pTo.y}" r="28" fill="rgba(255,94,36,0.48)" stroke="#ffd86b" stroke-width="3" class="tac-slash-line"/>`;
        }
        svgHtml += `
          <g class="tac-fx-pop" transform="translate(${pTo.x}, ${pTo.y - 24})">
            <rect x="-50" y="-14" width="100" height="24" rx="12" fill="rgba(12,24,38,0.95)" stroke="#ffd86b" stroke-width="1.8"/>
            <text y="2" text-anchor="middle" fill="#fffdf5" font-size="12" font-weight="900">${esc(fx.label)}</text>
          </g>
        `;
      }

      // 右サイドバー（選択部隊＋陣形＋コマンド＋ログ）
      let unitPanelHtml = "";
      if (tac.finished) {
        unitPanelHtml = `
          <div class="tac-unit-card" style="border-color:${playerWon ? "#6ef0a6" : "#ff8675"}; text-align:center;">
            <div style="font-size:17px; font-weight:900; color:${playerWon ? "#8df5ba" : "#ff9e8f"}; margin-bottom:4px;">
              ${playerWon ? "🎉 勝利！！" : "🛡️ 敗北・撤退…"}
            </div>
            <div style="font-size:12.5px; color:#f4ebd8;">
              自軍残存兵：<b>${playerTotal}</b> ／ 敵軍残存兵：<b>${enemyTotal}</b>
            </div>
          </div>
        `;
      } else if (selUnit) {
        const sForm = TI.FORMATIONS[selUnit.formation] || TI.FORMATIONS.gyorin;
        const sTile = TI.TERRAINS[tac.grid[selUnit.r][selUnit.c].terrain] || TI.TERRAINS.plain;
        const canTrump = isPlayerSel && selUnit.trump && !selUnit.trumpUsed && selUnit.morale >= 25;
        unitPanelHtml = `
          <div class="tac-unit-card">
            <div style="display:flex; align-items:center; gap:9px; margin-bottom:6px;">
              ${renderPortraitHtml(selUnit.portraitId, 52)}
              <div style="flex:1; min-width:0;">
                <div style="font-size:13.5px; font-weight:900; color:#fffaf0;">${esc(selUnit.name)} <small style="color:#ffd86b;">(${esc(selUnit.subLabel)})</small></div>
                <div style="font-size:11px; color:#c8ddf0;">兵 <b>${selUnit.troops}</b>/${selUnit.maxTroops} ／ 士気 <b>${selUnit.morale}</b> ／ 地形：${sTile.name}</div>
                <div style="font-size:10.5px; color:#ffe39b;">${sForm.icon}${sForm.name}（攻×${sForm.atk.toFixed(2)} 防×${sForm.def.toFixed(2)} 移${sForm.move} 射${sForm.range}）</div>
              </div>
            </div>
            ${isPlayerSel ? `
              <div style="font-size:10.5px; color:#c9ddf0; margin-bottom:3px;">陣形変更（行動消費なし）：</div>
              <div class="formation-row">
                ${Object.values(TI.FORMATIONS).map((f) => `
                  <button class="form-chip ${selUnit.formation === f.id ? "active" : ""}" data-tac-form="${f.id}" title="${esc(f.desc)}">${f.icon}${f.name}</button>
                `).join("")}
              </div>
              <div class="tac-cmd-grid" style="margin-top:8px;">
                <button class="tac-cmd-btn ${tac.actionMode === "move" ? "active" : ""}" id="tac-mode-move" ${selUnit.moved ? "disabled" : ""}>🥾 移動</button>
                <button class="tac-cmd-btn ${tac.actionMode === "attack" ? "active" : ""}" id="tac-mode-atk">${sForm.range >= 2 ? "🏹 弓射・攻撃" : "⚔️ 攻撃"}</button>
                <button class="tac-cmd-btn ${tac.actionMode === "fire" ? "active" : ""}" id="tac-mode-fire">🔥 火計(射2)</button>
                <button class="tac-cmd-btn" id="tac-do-rally">🥁 鼓舞(+18)</button>
                ${selUnit.trump ? `
                  <button class="tac-cmd-btn trump-btn ${tac.actionMode === "trump" ? "active" : ""}" id="tac-mode-trump" ${canTrump ? "" : "disabled"}>
                    🌟 ${esc(selUnit.trump.name)}（士気25・${selUnit.trumpUsed ? "使用済" : "威力1.36倍"}）
                  </button>
                ` : ""}
                <button class="tac-cmd-btn" id="tac-do-wait" style="grid-column:span 2;">⏭ 待機（士気+5）</button>
              </div>
            ` : `<div style="font-size:11.5px; color:#c8ddf0; text-align:center; padding:6px 0;">${isAnimating ? "⚔️ 行動経過を再生中…" : selUnit.side === "player" ? "この部隊は今ターン行動済みです（他部隊を選択かターン終了）" : "敵部隊を確認中（自軍部隊をクリックして操作）"}</div>`}
          </div>
        `;
      }

      const body = `
        <div class="tactical-shell ${doShake ? "shake" : ""}">
          <div class="tactical-topbar">
            <span class="tac-turn-pill">第 ${Math.min(tac.turn, tac.maxTurns)} / ${tac.maxTurns} ターン</span>
            <div class="tac-force-summary">
              <span style="color:#ff9e8f;">🚩 自軍 <b>${playerTotal}</b></span>
              <span style="color:#8fd3ff;">🛡️ 敵軍 <b>${enemyTotal}</b></span>
            </div>
            <span style="font-size:11.5px; color:#ffe6a0;">${session.isPlayerDefense ? "🛡️ 城門死守または敵全滅で勝利" : "🏯 敵全滅または右端の城門占拠で勝利"}</span>
          </div>
          <div class="tac-phase-strip ${isAnimating ? "enemy-phase" : ""}">${esc(phaseBanner)}</div>
          <div class="tactical-main">
            <div class="hex-board-wrap">
              <svg id="tac-hex-svg" viewBox="0 0 605 375">${svgHtml}</svg>
              <div style="font-size:11px; color:#cfe3f5; text-align:center; margin-top:4px;">
                💡 緑枠＝移動可能 ／ 赤枠＝攻撃・火計対象 ／ 2部隊以上で囲むと【包囲ボーナス】発生！
              </div>
            </div>
            <div class="tactical-sidebar">
              ${unitPanelHtml}
              <div class="tac-log-box">
                ${tac.logs.map((l) => `<div class="tac-log-line">${esc(l)}</div>`).join("")}
              </div>
            </div>
          </div>
        </div>
      `;

      const footer = tac.finished
        ? `<button class="btn-primary" id="tac-done">盤面へ戻る</button>`
        : `
          <button class="btn-ghost" id="tac-auto" ${isAnimating ? "disabled" : ""}>⚡ 委任オート決着</button>
          <button class="btn-primary ${allPlayerActed && !isAnimating ? "tut-highlight" : ""}" id="tac-end-turn" ${isAnimating ? "disabled" : ""}>▶ ターン終了（敵軍行動）</button>
        `;

      showModal(`${session.isBossBattle ? "🔥 最終決戦・戦術合戦" : session.isPlayerDefense ? "🛡️ 防衛戦・戦術合戦" : "⚔️ 戦術合戦"} — ${esc(session.targetName)}`, body, footer, true, false);

      // ヘクス＆ユニットクリック処理
      const handleHexClick = async (c, r) => {
        if (tac.finished || isAnimating) return;
        const clickedUnit = TI.getUnitAt(tac, c, r);
        const curSel = tac.units.find((u) => u.id === tac.selectedUnitId && u.troops > 0);
        const isCurPlayer = curSel && curSel.side === "player" && !curSel.acted;

        // 敵をクリック → 攻撃／火計／必殺技
        if (clickedUnit && clickedUnit.side === "enemy" && isCurPlayer) {
          const tgtSnap = { id: clickedUnit.id, name: clickedUnit.name, c: clickedUnit.c, r: clickedUnit.r, portraitId: clickedUnit.portraitId, side: clickedUnit.side };
          if (tac.actionMode === "fire") {
            const res = TI.performFirePlot(tac, curSel.id, clickedUnit.id);
            if (!res.ok) { toast(res.error || "火計を実行できません"); return; }
            if (res.success) SFX.clash(); else SFX.negative();
            phaseBanner = res.success ? `🔥 ${curSel.name}の火計が${tgtSnap.name}に炸裂！` : `💨 ${curSel.name}の火計は失敗`;
          } else if (tac.actionMode === "trump") {
            const res = TI.performAttack(tac, curSel.id, clickedUnit.id, true);
            if (!res.ok) { toast(res.error || "必殺技を発動できません"); return; }
            SFX.trump();
            phaseBanner = `🌟 ${curSel.name}の切り札『${curSel.trump.name}』！`;
          } else {
            const res = TI.performAttack(tac, curSel.id, clickedUnit.id, false);
            if (!res.ok) { toast(res.error || "射程外です（移動するか鶴翼陣形で弓射しよう）"); return; }
            SFX.clash();
            phaseBanner = `⚔️ ${curSel.name} → ${tgtSnap.name}へ攻撃（-${res.dmg}）`;
          }
          tac.actionMode = "move";
          moveTrail = [];
          if (clickedUnit.troops <= 0) {
            isAnimating = true;
            const myTok = ++animToken;
            phaseBanner = `💥 ${tgtSnap.name}、撃破！！`;
            await showDefeatGhost(tgtSnap, myTok);
            isAnimating = false;
          }
          if (tac.finished) finishAndSync();
          renderTac(true);
          return;
        }

        // 味方ユニットをクリック → 選択切替
        if (clickedUnit && clickedUnit.side === "player") {
          SFX.click();
          tac.selectedUnitId = clickedUnit.id;
          tac.actionMode = clickedUnit.moved ? "attack" : "move";
          tac.lastFx = [];
          moveTrail = [];
          renderTac(false);
          return;
        }

        // 緑の移動可能ヘクスをクリック → 1マスずつ軌跡付き移動アニメ
        if (!clickedUnit && isCurPlayer && tac.actionMode === "move" && reachSet.has(`${c},${r}`)) {
          const path = TI.getHexPath ? TI.getHexPath(tac, curSel, c, r) : [{ c: curSel.c, r: curSel.r }, { c, r }];
          const mv = TI.moveUnit(tac, curSel.id, c, r);
          if (mv.ok) {
            isAnimating = true;
            const myTok = ++animToken;
            phaseBanner = `🥾 ${curSel.name}が移動中…`;
            tac.lastFx = [];
            await animatePathMove(curSel, path, "#ffe47a", myTok);
            if (animToken !== myTok) return;
            isAnimating = false;
            activeUnitId = null;
            tac.actionMode = "attack";
            phaseBanner = `🚩 第${tac.turn}ターン — ${curSel.name}の攻撃・行動を選択`;
            if (tac.finished) finishAndSync();
            renderTac(false);
          }
          return;
        }

        // 敵ユニットの情報確認
        if (clickedUnit && clickedUnit.side === "enemy") {
          SFX.click();
          tac.selectedUnitId = clickedUnit.id;
          renderTac(false);
        }
      };

      document.querySelectorAll("#tac-hex-svg [data-hex-c]").forEach((el) => {
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          handleHexClick(Number(el.dataset.hexC), Number(el.dataset.hexR));
        });
      });

      document.querySelectorAll("[data-tac-form]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!selUnit || isAnimating) return;
          SFX.click();
          TI.changeFormation(tac, selUnit.id, btn.dataset.tacForm);
          renderTac(false);
        });
      });

      const bindTac = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("click", fn); };
      bindTac("tac-mode-move", () => { if (isAnimating) return; SFX.click(); tac.actionMode = "move"; renderTac(false); });
      bindTac("tac-mode-atk", () => { if (isAnimating) return; SFX.click(); tac.actionMode = "attack"; renderTac(false); });
      bindTac("tac-mode-fire", () => { if (isAnimating) return; SFX.click(); tac.actionMode = "fire"; renderTac(false); });
      bindTac("tac-mode-trump", () => { if (isAnimating) return; SFX.click(); tac.actionMode = "trump"; renderTac(false); });
      bindTac("tac-do-rally", () => {
        if (!selUnit || isAnimating) return;
        SFX.positive();
        TI.performRally(tac, selUnit.id);
        tac.actionMode = "move";
        phaseBanner = `🥁 ${selUnit.name}の鼓舞！`;
        renderTac(false);
      });
      bindTac("tac-do-wait", () => {
        if (!selUnit || isAnimating) return;
        SFX.click();
        TI.waitUnit(tac, selUnit.id);
        tac.actionMode = "move";
        moveTrail = [];
        const nextReady = tac.units.find((u) => u.side === "player" && u.troops > 0 && !u.acted);
        if (nextReady) tac.selectedUnitId = nextReady.id;
        renderTac(false);
      });
      bindTac("tac-end-turn", () => { runAnimatedEnemyTurn(); });
      bindTac("tac-auto", () => {
        if (isAnimating) return;
        animToken++;
        SFX.clash();
        TI.autoResolveTacticalBattle(tac);
        finishAndSync();
        renderTac(true);
      });
      bindTac("tac-done", () => {
        animToken++;
        SFX.click();
        if (BGM) { BGM.setMode(STATE.flags.akahachiInvaded || STATE.flags.satsumaInvaded ? "boss" : "map"); syncBgmButtons(); }
        closeModal();
        processEventQueue();
      });
    }

    renderTac(false);
  }

  // 5合・使い切り手札のカード合戦シアター
  function openCardBattleModal(session) {
    if (BGM) {
      const bMode = session.isBossBattle || STATE.flags.akahachiInvaded ? "boss" : "battle";
      BGM.setMode(bMode);
      if (!bgmStartedOnce && BGM.isEnabled()) { BGM.start(bMode); bgmStartedOnce = true; }
      syncBgmButtons();
    }
    const ev = session.evalRes;
    const atkIcons = (n) => n > 0 ? "🚩".repeat(Math.max(1, Math.min(8, Math.ceil(n / 250)))) : "💨";
    const defIcons = (n) => n > 0 ? "🛡️".repeat(Math.max(1, Math.min(8, Math.ceil(n / 250)))) : "🏳️";

    let lastRoundResult = null;

    function finishAndSync() {
      if (!session.finalized) {
        Engine.finalizeBattleSession(STATE, RAW_DATA, session);
        Engine.saveState(STATE);
        const playerWon = session.isPlayerDefense ? !session.victory : session.victory;
        triggerMapEffects([{
          type: "attack",
          fromId: session.usedSources[0],
          toId: session.targetPlaceId,
          label: session.isPlayerDefense
            ? (playerWon ? `🛡️ ${session.targetName.replace(/（.*?）/g, "")}死守！` : "🔥 陥落…")
            : (playerWon ? `⚔️ ${session.targetName.replace(/（.*?）/g, "")}占領！` : "🛡️ 撃退された")
        }]);
        renderAll();
        if (BGM && BGM.isEnabled()) {
          BGM.playJingle(playerWon ? "victory" : "defeat");
        } else {
          if (playerWon) SFX.victory();
          else SFX.defeat();
        }
      }
    }

    function renderBattleUi(doShake = false) {
      const atkPct = Math.max(0, Math.min(100, Math.round((session.atkTroops / Math.max(1, session.initAtkTroops)) * 100)));
      const defPct = Math.max(0, Math.min(100, Math.round((session.defTroops / Math.max(1, session.initDefTroops)) * 100)));
      const isDef = !!session.isPlayerDefense;
      const playerWon = isDef ? !session.victory : session.victory;

      const phaseLabel = session.finished
        ? isDef
          ? (playerWon ? `★ 防衛成功！ ${session.targetName}を守り抜いた！ ★` : `無念 — ${session.targetName}を奪われた…`)
          : (playerWon ? `★ 中山軍の勝利！ ${session.targetName}を占領！ ★` : `決着 — ${session.targetName}の守りに阻まれた`)
        : `${session.isBossBattle ? "🔥 最終決戦・" : isDef ? "🛡️ 防衛戦・" : ""}第 ${session.round + 1} 合 ／ 全 ${session.maxRounds} 合 — カードを選んで戦え！`;
      const phaseBg = session.finished ? (playerWon ? "#248c55" : "#8c2c20") : session.isBossBattle ? "#7d0a2b" : isDef ? "#1b588c" : "var(--bingata-red)";

      // ユタのお告げ予知ヒント（第1合のみ）
      let bestCounterCards = [];
      let foresightHtml = "";
      if (!session.finished && session.round === 0 && session.foresightCard) {
        bestCounterCards = Object.values(Engine.CARD_META).filter((c) => Array.isArray(c.beats) && c.beats.includes(session.foresightCard)).map((c) => c.id);
        const counterNames = bestCounterCards.map((id) => Engine.CARD_META[id]?.name || id).join("・");
        foresightHtml = `<div class="foresight-banner">🔮 ユタのお告げ予知：敵の先陣は「${esc(Engine.CARD_META[session.foresightCard]?.name || "")}」の兆し！相性勝ちの「${esc(counterNames)}」で迎え撃とう！</div>`;
      }

      // 直近ラウンドの激突バナー
      let clashHtml = "";
      if (lastRoundResult) {
        const r = lastRoundResult;
        const mLabel =
          r.matchup === "trump" ? "🌟 武将切り札炸裂！！敵陣を大きく突き崩した！"
          : r.matchup === "win" ? "💥 相性勝ち！！我が軍の戦術がズバリ的中！"
          : r.matchup === "lose" ? "⚠️ 相性不利…敵の反撃を受けた！"
          : "⚔️ 互角の激突！一歩も譲らぬ攻防！";
        const critStr = `${r.atkCrit ? " ⚡味方・会心の一撃！" : ""}${r.defCrit ? " ⚡敵・会心反撃！" : ""}`;
        const bossBurstBanner = r.bossBurst
          ? `<div class="boss-burst-banner">🔥 オヤケアカハチ奥義『八重山の烈火』発動！！敵軍の猛攻が激化！！</div>`
          : "";
        clashHtml = `
          ${bossBurstBanner}
          <div class="clash-result-banner ${r.matchup}">
            <div>第${r.round}合：<b>${esc(r.playerCard)}</b> vs 敵 <b>${esc(r.enemyCard)}</b></div>
            <div style="font-size:12.5px; margin-top:2px;">${mLabel}${critStr}（敵損害 -${r.defDmg} ／ 自軍損害 -${r.atkDmg}）</div>
          </div>
        `;
      } else {
        const introHint = isDef
          ? `🛡️ ${STATE.factions[session.attackerFaction]?.shortName || "敵"}軍が${session.targetName}へ襲来！守備陣で敵を撃退せよ！`
          : ev.honbuInsideActive
          ? "🔥 本部平原の内応が発動！城門が開き守備隊が混乱している！"
          : ev.sannanUnrestActive
          ? "🔥 南山城下が動揺！今こそ一気に攻め落とす好機！"
          : ev.alliedAjis.length > 0
          ? `🚩 ${ev.alliedAjis.join("・")}の援軍（+${ev.reinforcementTroops}）が駆けつけた！`
          : `${session.leaderName}「全軍、${session.targetName}を落とすぞ！最初の一手を選べ！」`;
        clashHtml = `<div class="theater-log-box">${esc(introHint)}</div>`;
      }

      // ラウンド履歴ピル
      const histHtml = session.roundsLog.length > 0
        ? `<div class="round-history-bar">${session.roundsLog.map((r) => {
            const sym = r.matchup === "trump" ? "🌟切り札" : r.matchup === "win" ? "◎勝" : r.matchup === "lose" ? "×負" : "△分";
            return `<span class="round-pill ${r.matchup}">第${r.round}合 ${sym} (${r.playerCard.replace(/🌟 /, "")} vs ${r.enemyCard})</span>`;
          }).join("")}</div>`
        : "";

      // カード選択手札（決着前）または結果サマリ（決着後）
      let handOrSummaryHtml = "";
      if (!session.finished) {
        const allCards = Engine.ALL_BATTLE_CARDS || ["charge", "defend", "trick", "archer", "fire"];
        const usedPlayer = new Set(session.playerUsedCards || []);
        const usedEnemy = new Set(session.enemyUsedCards || []);
        const remEnemyCount = Array.isArray(session.enemyHand) ? session.enemyHand.length : allCards.filter((id) => !usedEnemy.has(id)).length;
        const enemyHandPills = allCards.map((cid) => {
          const cm = Engine.CARD_META[cid];
          const isUsed = usedEnemy.has(cid);
          return `<span style="display:inline-block; padding:2px 7px; border-radius:999px; font-size:11px; margin-right:4px; ${
            isUsed ? "background:rgba(255,255,255,0.08); color:#9fb3c8; text-decoration:line-through;" : "background:rgba(255,255,255,0.16); color:#fff; font-weight:700;"
          }">${esc(cm.name)}${isUsed ? "(済)" : ""}</span>`;
        }).join("");

        handOrSummaryHtml = `
          <div class="card-rivalry-bar">🃏 5種各1回限り（各カード2種に勝ち・2種に弱い） ／ 敵の残り手札(${remEnemyCount}/5)：${enemyHandPills}</div>
          <div class="card-hand-grid" style="grid-template-columns: repeat(3, 1fr);">
            ${allCards.map((cid) => {
              const cm = Engine.CARD_META[cid];
              const isUsed = usedPlayer.has(cid);
              const titleText = cm.name.replace(/^[^\s]+\s+/, "");
              const parts = cm.desc.split("／");
              return `
                <button class="battle-card-btn ${!isUsed && bestCounterCards.includes(cid) ? "card-hint-best" : ""}" data-card="${cid}" ${isUsed ? "disabled style='opacity:0.42;'" : ""}>
                  <span class="card-icon">${cm.icon}</span>
                  <span class="card-title">${esc(titleText)}</span>
                  <span class="card-sub">${isUsed ? "使用済" : `${esc(parts[0] || "")}<br>${esc(parts[1] || "")}`}</span>
                </button>
              `;
            }).join("")}
            <button class="battle-card-btn card-trump" data-card="trump" ${session.trumpUsed ? "disabled style='opacity:0.42;'" : ""}>
              <span class="card-icon">🌟</span>
              <span class="card-title">${esc(session.trump.name)}</span>
              <span class="card-sub">${session.trumpUsed ? "使用済" : "1戦1回の切り札！<br>全手に有利"}</span>
            </button>
          </div>
        `;
      } else {
        const atkLostTotal = Math.max(0, session.initAtkTroops + ev.marchLost - session.atkTroops);
        const defLostTotal = Math.max(0, session.initDefTroops - session.defTroops);
        handOrSummaryHtml = `
          <div class="theater-log-box" style="margin-top:10px; border-color:${playerWon ? "#78f0ab" : "#ff9b8a"};">
            ${isDef
              ? (playerWon
                  ? `🛡️ <b>防衛大勝利！${esc(session.targetName)}を守り抜いた！</b><br>残存守備兵 ${session.defTroops}（自軍損害 -${defLostTotal} ／ 敵損害 -${atkLostTotal}）`
                  : `🔥 <b>無念…${esc(session.targetName)}が陥落した…</b><br>敵残存兵 ${session.atkTroops}（自軍損害 -${defLostTotal} ／ 敵損害 -${atkLostTotal}）`)
              : (playerWon
                  ? `🎉 <b>大勝利！${esc(session.targetName)}に中山の朱旗が翻った！</b><br>残存兵 ${session.atkTroops}（行軍含め総損害 -${atkLostTotal} ／ 敵損害 -${defLostTotal}）`
                  : `🛡️ <b>撃退された…</b> 堅城の守りは厚く、中山軍は態勢を立て直すため撤退した。<br>生還兵 ${session.atkTroops}（総損害 -${atkLostTotal} ／ 敵損害 -${defLostTotal}）`)}
          </div>
        `;
      }

      const atkPortrait = session.leaderId || (session.attackerFaction === "sannan" ? "taromai" : session.attackerFaction === "sanhoku" ? "hananchi" : session.attackerFaction === "akahachi" ? "oyake_akahachi" : "aji");
      const atkRoleTag = isDef ? `<span class="tag-warn" style="margin-bottom:3px;">敵・侵攻軍</span>` : `<span class="tag-good" style="margin-bottom:3px;">あなた・攻撃軍</span>`;
      const defRoleTag = isDef ? `<span class="tag-good" style="margin-bottom:3px;">あなた・守備軍</span>` : `<span class="tag-info" style="margin-bottom:3px;">敵・防衛軍</span>`;

      const body = `
        <div class="battle-theater ${doShake ? "shake" : ""}" id="theater-box">
          <div class="theater-bg"></div>
          <div class="theater-overlay">
            <div style="text-align:center;">
              <span class="theater-phase-badge" style="background:${phaseBg};">${esc(phaseLabel)}</span>
            </div>
            ${foresightHtml}
            <div class="theater-duel">
              <div class="duel-side">
                ${atkRoleTag}
                <div class="duel-portraits">
                  ${renderPortraitHtml(atkPortrait, 116)}
                  ${session.deputyId ? renderPortraitHtml(session.deputyId, 76, "deputy") : ""}
                </div>
                <div style="font-weight:900; font-size:14px;">${esc(session.leaderName)}${session.deputyName ? "・" + esc(session.deputyName) : ""}</div>
                <div class="troop-icons">${atkIcons(session.atkTroops + session.reinforcementTroops)}</div>
                <div class="theater-bar-wrap"><div class="theater-bar-fill" style="width:${atkPct}%; background:#e6553d;"></div></div>
                <div style="font-size:12px;">兵 <b>${session.atkTroops}</b> / ${session.initAtkTroops}${session.reinforcementTroops ? `（+援軍${session.reinforcementTroops}）` : ""}</div>
              </div>

              <div style="font-size:26px; font-weight:900; color:#ffdf6e; text-shadow:0 2px 10px #000;">VS</div>

              <div class="duel-side">
                ${defRoleTag}
                <div class="duel-portraits">
                  ${renderPortraitHtml(ev.defLeaderId, 116)}
                  ${ev.defDeputyId ? renderPortraitHtml(ev.defDeputyId, 76, "deputy") : ""}
                </div>
                <div style="font-weight:900; font-size:14px;">${esc(ev.defLeaderName)}${ev.defDeputyName ? "・" + esc(ev.defDeputyName) : ""}</div>
                <div class="troop-icons">${defIcons(session.defTroops)}</div>
                <div class="theater-bar-wrap"><div class="theater-bar-fill" style="width:${defPct}%; background:#3b82b8;"></div></div>
                <div style="font-size:12px;">兵 <b>${session.defTroops}</b> / ${session.initDefTroops}</div>
              </div>
            </div>
            ${clashHtml}
            ${histHtml}
            ${handOrSummaryHtml}
          </div>
        </div>
        <div class="breakdown-list">${ev.notes.map((n) => `・${esc(n)}`).join("<br>")}</div>
      `;

      const footer = session.finished
        ? `<button class="btn-primary" id="cb-done">盤面へ戻る</button>`
        : `<button class="btn-ghost" id="cb-auto-finish">⚡ 残りをオート決着</button>`;

      showModal(`${session.isBossBattle ? "🔥 最終決戦（特別5合死闘）" : isDef ? "🛡️ 防衛戦シアター" : "合戦シアター"} — ${esc(session.targetName)}`, body, footer, true, false);

      document.querySelectorAll("[data-card]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cardId = btn.dataset.card;
          lastRoundResult = Engine.playBattleRound(session, cardId);
          if (cardId === "trump" || lastRoundResult?.bossBurst) SFX.trump();
          else SFX.clash();
          if (session.finished) finishAndSync();
          renderBattleUi(true);
        });
      });

      const autoBtn = document.getElementById("cb-auto-finish");
      if (autoBtn) {
        autoBtn.addEventListener("click", () => {
          const allCards = Engine.ALL_BATTLE_CARDS || ["charge", "defend", "trick", "archer", "fire"];
          while (!session.finished) {
            const avail = (Array.isArray(session.playerHand) && session.playerHand.length > 0) ? session.playerHand : allCards;
            let pick = avail[Math.floor(Math.random() * avail.length)];
            if (session.round === 0 && session.foresightCard) {
              const counter = Object.values(Engine.CARD_META).find((c) => avail.includes(c.id) && Array.isArray(c.beats) && c.beats.includes(session.foresightCard));
              if (counter) pick = counter.id;
            } else if (!session.trumpUsed && session.round === 1) {
              pick = "trump";
            }
            lastRoundResult = Engine.playBattleRound(session, pick);
          }
          finishAndSync();
          renderBattleUi(true);
        });
      }

      const doneBtn = document.getElementById("cb-done");
      if (doneBtn) {
        doneBtn.addEventListener("click", () => {
          SFX.click();
          if (BGM) { BGM.setMode(STATE.flags.akahachiInvaded ? "boss" : "map"); syncBgmButtons(); }
          closeModal();
          processEventQueue();
        });
      }
    }

    renderBattleUi(false);
  }

  // ==================== 🎨 史跡絵巻（当時・推測復元図 ⇔ 現代の史跡風景）＆沖縄観光ガイドモーダル ====================
  function openSitePhotoModal(siteInfo, returnBioTab = null) {
    if (!SG) { toast("史跡ガイドを読み込み中です。"); return; }
    stopAutoPlay();
    const guide = SG.getGuide(siteInfo.id, siteInfo);
    const initLinks = SG.buildLinks(guide);
    const SA = window.RyukyuSiteArt;
    let activeEra = "past";

    const renderArtData = (era) => {
      const customPath = `試作_琉球三山統一_app/assets/sites/${encodeURIComponent(guide.id)}_${era}.jpg?v=2`;
      const plObj = STATE?.places?.[guide.id];
      const isPort = plObj?.terrain === "port" || /港|津|宮古|八重山|奄美/.test(guide.name || "");
      const fallbackScene = guide.id === "shuri"
        ? SCENE_FILES.shuri_title
        : isPort
        ? SCENE_FILES.naha_trade
        : SCENE_FILES.battle_gusuku;
      const eraFilter = era === "now" ? "filter:brightness(1.06) saturate(1.12);" : "filter:sepia(0.14) contrast(1.05);";
      return {
        svgHtml: `<img class="site-photo-img loaded" src="${customPath}" alt="${esc(guide.name)}" style="width:100%;height:100%;object-fit:cover;${eraFilter}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${fallbackScene}';}" />`,
        credit: era === "past" ? "🏯 城跡からの推測復元イメージ（油彩画）" : "🌺 現在の沖縄史跡（油彩風景）",
        eraPill: era === "past" ? "🏯 15世紀・当時の推測復元図" : "🌺 現在の史跡・観光風景",
        caption: guide.catchphrase || ""
      };
    };

    const initArt = renderArtData("past");

    const body = `
      <div class="site-era-toggle-bar">
        <button type="button" class="site-era-btn active" id="btn-era-past">🏯 当時の姿（城跡からの推測復元図）</button>
        <button type="button" class="site-era-btn" id="btn-era-now">🌺 現在の史跡（沖縄観光風景）</button>
      </div>

      <div class="site-photo-hero oil-frame era-past" id="site-photo-hero">
        <div id="site-art-stage" class="site-art-stage">${initArt.svgHtml}</div>
        <span id="site-photo-credit" class="site-photo-credit">${esc(initArt.credit)}</span>
        <div class="site-photo-overlay">
          <div class="site-photo-badges">
            ${guide.isWorldHeritage ? `<span class="site-photo-badge wh">🌐 世界遺産</span>` : ""}
            ${guide.area ? `<span class="site-photo-badge">📍 ${esc(guide.area)}</span>` : ""}
            <span class="site-photo-badge" id="site-era-pill">${esc(initArt.eraPill)}</span>
          </div>
          <h2 class="site-photo-title">${esc(guide.name)}${guide.reading ? `<span class="site-photo-reading">${esc(guide.reading)}</span>` : ""}</h2>
          <div class="site-photo-catch" id="site-era-caption">${esc(initArt.caption)}</div>
        </div>
      </div>

      <div class="tourism-card-grid">
        <div class="tourism-card full-span">
          <div class="tourism-card-title">✨ 旅したくなる見どころ（${esc(guide.catchphrase)}）</div>
          <ul class="tourism-highlights-list">
            ${(guide.highlights || []).map((h) => `<li>${esc(h)}</li>`).join("")}
          </ul>
        </div>
        <div class="tourism-card">
          <div class="tourism-card-title">🌅 おすすめの時期・時間帯</div>
          <div class="tourism-card-body">${esc(guide.bestTime)}</div>
        </div>
        <div class="tourism-card">
          <div class="tourism-card-title">🚗 アクセス目安</div>
          <div class="tourism-card-body">${esc(guide.access)}</div>
        </div>
        <div class="tourism-card full-span">
          <div class="tourism-card-title">🌺 あわせて巡りたい周辺スポット・グルメ</div>
          <div class="tourism-card-body">${esc(guide.nearby)}</div>
        </div>
      </div>

      <div id="site-wiki-extract" class="site-wiki-extract ${guide.siteNote ? "" : "hidden"}">
        <b>🏛️ 歴史メモ：</b>${esc(guide.siteNote || "")}
      </div>

      <div class="tourism-action-bar">
        <a id="site-link-maps" class="tourism-link-btn maps" href="${esc(initLinks.mapUrl)}" target="_blank" rel="noopener noreferrer">🗺️ Googleマップで場所を見る</a>
        <a id="site-link-photos" class="tourism-link-btn photos" href="${esc(initLinks.photoSearchUrl)}" target="_blank" rel="noopener noreferrer">📸 現地の写真をGoogleで見る</a>
        <a id="site-link-wiki" class="tourism-link-btn wiki" href="${esc(initLinks.wikiUrl)}" target="_blank" rel="noopener noreferrer">📖 Wikipediaで詳しく読む</a>
      </div>
    `;

    const footer = `
      ${returnBioTab ? `<button class="btn-ghost" id="site-back-bio">← 図鑑へ戻る</button>` : ""}
      <button class="btn-primary" id="site-photo-close">閉じる</button>
    `;
    showModal(`🎨 沖縄史跡絵巻＆観光ガイド — ${esc(guide.name)}`, body, footer, true);
    document.getElementById("site-photo-close").addEventListener("click", () => { SFX.click(); closeModal(); });
    const backBtn = document.getElementById("site-back-bio");
    if (backBtn) backBtn.addEventListener("click", () => { SFX.click(); openBioModal(returnBioTab); });

    const applyEraView = (era) => {
      activeEra = era;
      const artData = renderArtData(era);
      const heroEl = document.getElementById("site-photo-hero");
      const stageEl = document.getElementById("site-art-stage");
      const credEl = document.getElementById("site-photo-credit");
      const pillEl = document.getElementById("site-era-pill");
      const capEl = document.getElementById("site-era-caption");
      const bPast = document.getElementById("btn-era-past");
      const bNow = document.getElementById("btn-era-now");
      if (!heroEl || !stageEl) return;

      const isPast = era === "past";
      if (bPast) bPast.classList.toggle("active", isPast);
      if (bNow) bNow.classList.toggle("active", !isPast);
      heroEl.classList.toggle("era-past", isPast);
      heroEl.classList.toggle("era-now", !isPast);
      stageEl.innerHTML = artData.svgHtml;
      if (credEl) credEl.textContent = artData.credit;
      if (pillEl) pillEl.textContent = artData.eraPill;
      if (capEl) capEl.textContent = artData.caption;
    };

    document.getElementById("btn-era-past").addEventListener("click", () => { SFX.click(); applyEraView("past"); });
    document.getElementById("btn-era-now").addEventListener("click", () => { SFX.click(); applyEraView("now"); });
  }

  // ==================== 📖 琉球図鑑（人物列伝・世界遺産9資産・沖縄の城跡30選）・年表・遊び方 ====================
  function collectScenarioBioGroups() {
    const dedup = (arr) => {
      const m = new Map();
      for (const o of arr) if (o && o.id && !m.has(o.id)) m.set(o.id, o);
      return [...m.values()];
    };
    const s2 = [];
    const s3 = [];
    const grand = [];

    const sd = window.RyukyuScenariosData;
    if (sd) {
      for (const f of sd.S2_FACTIONS || []) {
        for (const o of f.officers || []) {
          s2.push({
            id: o.id, name: o.name, reading: o.reading || "",
            title: o.title || "", era: o.era || "1458年（護佐丸・阿麻和利の乱）",
            factionLabel: f.name || "",
            badgeText: "🔥 本編・シナリオ2",
            stats: o.stats, trait: o.trait, trump: o.trump, bio: o.bio || ""
          });
        }
      }
      const s3cfg = sd.S3_CONFIG;
      if (s3cfg) {
        for (const f of [s3cfg.playerFaction, ...(s3cfg.rivalFactions || [])].filter(Boolean)) {
          for (const o of f.officers || []) {
            s3.push({
              id: o.id, name: o.name, reading: o.reading || "",
              title: o.title || "", era: o.era || "1500年前後（尚真王の時代）",
              factionLabel: f.name || "",
              badgeText: "👑 本編・シナリオ3",
              stats: o.stats, trait: o.trait, trump: o.trump, bio: o.bio || ""
            });
          }
        }
      }
    }

    const gd = window.RyukyuGrandData;
    if (gd) {
      for (const l of gd.GRAND_LORDS || []) {
        grand.push({
          id: l.officerId, name: l.name, reading: l.reading || "",
          title: l.title || "", era: l.era || "",
          factionLabel: l.factionName || l.shortName || "",
          badgeText: "⚔️ 琉球群星大乱・城主",
          stats: l.stats, trait: l.trait, trump: l.trump, bio: l.bio || ""
        });
        for (const r of l.retainers || []) {
          grand.push({
            id: r.id, name: r.name, reading: r.reading || "",
            title: r.title || "", era: r.era || l.era || "",
            factionLabel: l.factionName || l.shortName || "",
            badgeText: "⚔️ 琉球群星大乱",
            stats: r.stats, trait: r.trait, trump: r.trump, bio: r.bio || ""
          });
        }
      }
      for (const s of gd.SATSUMA_OFFICERS || []) {
        grand.push({
          id: s.id, name: s.name, reading: s.reading || "",
          title: s.title || s.role || "", era: "1609年（慶長琉球侵攻）",
          factionLabel: "薩摩・島津軍",
          badgeText: "🔫 琉球群星大乱・薩摩軍",
          stats: s.stats, trait: s.trait, trump: s.trump, bio: s.bio || ""
        });
      }
    }
    return { s2: dedup(s2), s3: dedup(s3), grand: dedup(grand) };
  }

  function openBioModal(initialTab = "main", focusId = null) {
    stopAutoPlay();
    const { s2: s2Officers, s3: s3Officers, grand: grandOfficers } = collectScenarioBioGroups();
    const s1People = RAW_DATA.historical.people.filter((p) => p.tier === "main");
    let activeTab = initialTab === "allstar" ? "grand" : initialTab;
    let showAllOverride = false;
    let activeId = focusId;
    if (focusId) {
      const personObj = RAW_DATA.historical.people.find((p) => p.tier !== "pending" && p.id === focusId);
      const inS1 = s1People.some((p) => p.id === focusId);
      const inS2 = s2Officers.some((o) => o.id === focusId);
      const inS3 = s3Officers.some((o) => o.id === focusId);
      const inGrand = grandOfficers.some((o) => o.id === focusId);
      if (STATE?.mode === "gosamaru_amawari" && inS2) activeTab = "s2";
      else if (STATE?.mode === "shoshin" && inS3) activeTab = "s3";
      else if (STATE?.mode === "grand" && inGrand) activeTab = "grand";
      else if (inS1) activeTab = "main";
      else if (inS2) activeTab = "s2";
      else if (inS3) activeTab = "s3";
      else if (inGrand) activeTab = "grand";
      else if (personObj) activeTab = personObj.tier;
    }
    const tabs = [
      { id: "main", label: `本編S1：三山統一(${s1People.length})` },
      { id: "s2", label: `本編S2：護佐丸・阿麻和利(${s2Officers.length})` },
      { id: "s3", label: `本編S3：尚真王・先島(${s3Officers.length})` },
      { id: "grand", label: `⚔️ 琉球群星大乱(${grandOfficers.length})` },
      { id: "heritage", label: "🌐 世界遺産(9)" },
      { id: "castles", label: "🏯 沖縄の城跡(30)" },
      { id: "aji", label: "地域の按司(5)" },
      { id: "prologue", label: "序章・回想(11)" },
      { id: "archive", label: "交易・使節(27)" },
      { id: "external", label: "国外の相手(6)" }
    ];

    function getItems() {
      if (activeTab === "s2") {
        return s2Officers.map((o) => ({
          kind: "grand", id: o.id, name: o.name, reading: o.reading, unlocked: true, raw: o
        }));
      }
      if (activeTab === "s3") {
        return s3Officers.map((o) => ({
          kind: "grand", id: o.id, name: o.name, reading: o.reading, unlocked: true, raw: o
        }));
      }
      if (activeTab === "grand") {
        return grandOfficers.map((o) => ({
          kind: "grand", id: o.id, name: o.name, reading: o.reading, unlocked: true, raw: o
        }));
      }
      if (activeTab === "aji") {
        return RAW_DATA.historical.titleHolders.map((t) => ({ kind: "titleHolder", id: t.id, name: t.title, reading: null, unlocked: true, raw: t }));
      }
      return RAW_DATA.historical.people
        .filter((p) => p.tier !== "pending" && (activeTab === "all" || p.tier === activeTab))
        .map((p) => ({ kind: "person", id: p.id, name: p.name, reading: p.reading, unlocked: showAllOverride || !STATE || STATE.unlockedPeople.includes(p.id), raw: p }));
    }

    function renderSourceLink(sid) {
      const s = IDX.sourcesById[sid];
      if (!s) return `[${sid}]`;
      return `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" style="color:#1e5684; text-decoration:underline; margin-right:6px;">[${esc(s.id)}: ${esc(s.title)}]</a>`;
    }

    function renderDetail(item) {
      if (!item) return `<p style="color:var(--ink-muted)">左の一覧から選んでください。</p>`;
      if (item.kind === "grand") {
        const o = item.raw;
        return `
          <div style="display:flex; align-items:center; gap:14px; margin-bottom:12px;">
            ${renderPortraitHtml(o.id, 112)}
            <div>
              <span class="ev-badge ev-interpretation">${esc(o.badgeText || "⚔️ 歴代英傑")}</span>
              <h3 style="margin:4px 0 2px; font-size:20px; color:var(--ryukyu-indigo);">${esc(o.name)}</h3>
              <div style="font-size:12.5px; color:var(--ink-muted);">${o.reading ? `${esc(o.reading)} ／ ` : ""}${esc(o.title || "")}${o.factionLabel ? `（${esc(o.factionLabel)}）` : ""}</div>
            </div>
          </div>
          ${o.stats ? `
          <div style="margin:10px 0;">
            ${o.trait ? `<div style="font-size:11.5px; color:var(--ink-muted); margin-bottom:4px;">ゲーム能力値 ／ 特性：<b>${esc(o.trait.name)}</b>（${esc(o.trait.description)}）</div>` : ""}
            <div class="stat-bars">
              <div class="stat-bar-item"><span>統率</span><strong>${o.stats.leadership}</strong></div>
              <div class="stat-bar-item"><span>武勇</span><strong>${o.stats.valor}</strong></div>
              <div class="stat-bar-item"><span>知略</span><strong>${o.stats.strategy}</strong></div>
              <div class="stat-bar-item"><span>政治</span><strong>${o.stats.governance}</strong></div>
              <div class="stat-bar-item"><span>外交</span><strong>${o.stats.diplomacy}</strong></div>
            </div>
          </div>` : ""}
          ${o.trump ? `
          <div style="background:#fff7e2; border:1.5px solid var(--ryukyu-gold); border-radius:9px; padding:8px 11px; font-size:12.5px; margin-bottom:10px;">
            🌟 <b>武将切り札：${esc(o.trump.name)}</b> — ${esc(o.trump.desc)}
          </div>` : ""}
          <div style="font-size:13px; line-height:1.75;">
            ${o.era ? `<div><b>活躍年代：</b>${esc(o.era)}</div>` : ""}
            <p style="margin-top:8px;">${esc(o.bio || "琉球の歴史を彩った英傑のひとり。")}</p>
          </div>
        `;
      }
      if (item.kind === "allstar") {
        const o = item.raw;
        const facName = IDX.factionsById[o.factionId]?.name || (o.factionId === "katsuren" ? "勝連按司" : o.factionId);
        return `
          <div style="display:flex; align-items:center; gap:14px; margin-bottom:12px;">
            ${renderPortraitHtml(o.personId, 108)}
            <div>
              <span class="ev-badge ev-interpretation">🌟 群雄集結モード</span>
              <h3 style="margin:4px 0 2px; font-size:20px; color:var(--ryukyu-indigo);">${esc(o.name)}</h3>
              <div style="font-size:12.5px; color:var(--ink-muted);">${esc(o.reading)} ／ ${esc(o.title)}（参戦勢力：${esc(facName)}）</div>
            </div>
          </div>
          <div style="margin:10px 0;">
            <div style="font-size:11.5px; color:var(--ink-muted); margin-bottom:4px;">ゲーム能力値 ／ 特性：<b>${esc(o.trait.name)}</b>（${esc(o.trait.description)}）</div>
            <div class="stat-bars">
              <div class="stat-bar-item"><span>統率</span><strong>${o.stats.leadership}</strong></div>
              <div class="stat-bar-item"><span>武勇</span><strong>${o.stats.valor}</strong></div>
              <div class="stat-bar-item"><span>知略</span><strong>${o.stats.strategy}</strong></div>
              <div class="stat-bar-item"><span>政治</span><strong>${o.stats.governance}</strong></div>
              <div class="stat-bar-item"><span>外交</span><strong>${o.stats.diplomacy}</strong></div>
            </div>
          </div>
          <div style="background:#fff7e2; border:1.5px solid var(--ryukyu-gold); border-radius:9px; padding:8px 11px; font-size:12.5px; margin-bottom:10px;">
            🌟 <b>武将切り札：${esc(o.trump.name)}</b> — ${esc(o.trump.desc)}
          </div>
          <div style="font-size:13px; line-height:1.75;">
            <div><b>実際の活躍年代：</b>${esc(o.era)}</div>
            <p style="margin-top:8px;">${esc(o.bio)}</p>
          </div>
        `;
      }
      if (!item.unlocked) {
        return `<div style="padding:24px; text-align:center; background:var(--bg-panel-sub); border-radius:12px;">
          <div style="font-size:17px; font-weight:900; color:var(--ryukyu-indigo); margin-bottom:8px;">？ まだ登場していません</div>
          <p style="font-size:13px; color:var(--ink-muted);">対外交易やイベントを進めると史料上の人物列伝が解放されます。</p>
          <button class="btn-ghost" id="btn-bio-reveal-all">史料閲覧モード（全件表示）にする</button>
        </div>`;
      }
      if (item.kind === "titleHolder") {
        const t = item.raw;
        const evHtml = t.evidence.map((e) => {
          const b = EVIDENCE_LABELS[e.type] || { text: e.type, cls: "ev-interpretation" };
          return `<div style="margin-bottom:8px; font-size:13px;"><span class="ev-badge ${b.cls}">${b.text}</span>${esc(e.claim)}<div style="font-size:11px; margin-top:2px;">${e.sourceIds.map(renderSourceLink).join(" ")}</div></div>`;
        }).join("");
        return `
          <div style="display:flex; align-items:center; gap:14px; margin-bottom:12px;">
            ${renderPortraitHtml("aji", 104)}
            <div><h3 style="margin:0; font-size:20px; color:var(--ryukyu-indigo);">${esc(t.title)}</h3><div style="font-size:12px; color:var(--ink-muted);">個人名：<b>名は伝わっていない（役職名のみで記録）</b></div></div>
          </div>
          <p style="font-size:13px;"><b>活動時期：</b>${esc(t.dates)}</p>
          <p style="font-size:13px;"><b>確認事項：</b>${esc(t.note)}</p>
          <h4 style="margin:10px 0 6px; font-size:13.5px; color:var(--ryukyu-indigo);">史料が伝えること</h4>${evHtml}
        `;
      }

      const p = item.raw;
      const rosterEntry = RAW_DATA.gameDesign.scenario.roster.find((r) => r.personId === p.id);
      const readingText = p.reading ? esc(p.reading) : `<span style="color:#9e470c">読みは伝わっていない</span>`;
      let pendingMemo = "";
      if (p.id === "shosatto") {
        const w = IDX.peopleById.wenshadao;
        pendingMemo = `<div style="background:#fff6ea; border:1px solid #e6c697; border-radius:8px; padding:8px 10px; font-size:12px; margin-top:10px;"><b>【別伝の記録】温沙道（読みは伝わっていない）：</b>${esc(w.evidence[0].claim)}（${esc(w.uncertainty)}）</div>`;
      } else if (p.id === "jitatsu") {
        const s = IDX.peopleById.shitatsu;
        pendingMemo = `<div style="background:#fff6ea; border:1px solid #e6c697; border-radius:8px; padding:8px 10px; font-size:12px; margin-top:10px;"><b>【別伝の記録】石達魯（読みは伝わっていない）：</b>${esc(s.evidence[0].claim)}（${esc(s.uncertainty)}）</div>`;
      }
      const statsHtml = rosterEntry ? `
        <div style="margin:10px 0;">
          <div style="font-size:11.5px; color:var(--ink-muted); margin-bottom:4px;">ゲーム能力値 ／ 特性：<b>${esc(rosterEntry.trait.name)}</b>（${esc(rosterEntry.trait.description)}）</div>
          <div class="stat-bars">
            <div class="stat-bar-item"><span>統率</span><strong>${rosterEntry.stats.leadership}</strong></div>
            <div class="stat-bar-item"><span>武勇</span><strong>${rosterEntry.stats.valor}</strong></div>
            <div class="stat-bar-item"><span>知略</span><strong>${rosterEntry.stats.strategy}</strong></div>
            <div class="stat-bar-item"><span>政治</span><strong>${rosterEntry.stats.governance}</strong></div>
            <div class="stat-bar-item"><span>外交</span><strong>${rosterEntry.stats.diplomacy}</strong></div>
          </div>
          ${rosterEntry.trump ? `<div style="font-size:12px; color:#8b5309; margin-top:4px;">🌟 <b>切り札：${esc(rosterEntry.trump.name)}</b>（${esc(rosterEntry.trump.desc)}）</div>` : ""}
        </div>` : "";
      const evHtml = p.evidence.map((e) => {
        const b = EVIDENCE_LABELS[e.type] || { text: e.type, cls: "ev-interpretation" };
        return `<div style="margin-bottom:8px; font-size:13px;"><span class="ev-badge ${b.cls}">${b.text}</span>${esc(e.claim)}<div style="font-size:11px; margin-top:2px;">${e.sourceIds.map(renderSourceLink).join(" ")}</div></div>`;
      }).join("");
      const placesNames = (p.placeIds || []).map((id) => IDX.placesById[id]?.name || id).join("、") || "伝わっていない";

      return `
        <div style="display:flex; align-items:center; gap:14px; margin-bottom:10px;">
          ${renderPortraitHtml(p.id, 108)}
          <div>
            <h3 style="margin:0; font-size:20px; color:var(--ryukyu-indigo);">${esc(p.name)}</h3>
            <div style="font-size:12.5px; color:var(--ink-muted);">${readingText} ／ ${esc(IDX.factionsById[p.factionId]?.name || p.factionId)}</div>
          </div>
        </div>
        ${statsHtml}
        <div style="font-size:13px; line-height:1.7; margin-bottom:10px;">
          <div><b>役職・役割：</b>${esc(p.historicalRole)}</div>
          <div><b>活動時期：</b>${esc(p.dates)}</div>
          <div><b>ゆかりの地：</b>${esc(placesNames)}</div>
          ${p.relationships ? `<div><b>親族・関係：</b>${esc(p.relationships)}</div>` : ""}
          ${p.aliases && p.aliases.length ? `<div><b>異表記・異名：</b>${esc(p.aliases.join("、"))}</div>` : ""}
        </div>
        <h4 style="margin:10px 0 6px; font-size:13.5px; color:var(--ryukyu-indigo);">史料が伝えること</h4>
        ${evHtml}
        ${p.uncertainty ? `<div style="background:var(--bg-panel-sub); border-left:3.5px solid var(--ryukyu-gold); padding:8px 10px; border-radius:6px; font-size:12px; color:var(--ink-muted); margin-top:8px;"><b>異説・史料上の注意：</b>${esc(p.uncertainty)}</div>` : ""}
        ${pendingMemo}
      `;
    }

    function renderHeritageTab() {
      const sites = STATE
        ? Engine.getWorldHeritageStatus(STATE, RAW_DATA)
        : (RAW_DATA.gameDesign.worldHeritageSites || []).map((s) => ({ ...s, unlocked: true }));
      const unlockedCnt = sites.filter((s) => s.unlocked).length;
      const kindBadge = { gusuku: "🏯 グスク（マップ拠点）", sacred: "⛩️ 聖地・御嶽", mausoleum: "🏛️ 王陵", garden: "🌿 迎賓庭園" };
      return `
        <div class="wh-summary-bar">
          <div><b>🌐 世界遺産「琉球王国のグスク及び関連遺産群」全9資産</b></div>
          <div>${STATE ? `現在解放：<b>${unlockedCnt} / 9</b>（解放するとゲーム内で恩恵が発動）` : "全9資産（5グスク＋4関連遺産）を収録"}</div>
        </div>
        <div style="font-size:11.5px; color:var(--ink-muted); margin-bottom:8px;">💡 各カードをタップすると<b>史跡絵巻（当時・現在）と沖縄観光ガイド</b>が開きます！</div>
        <div class="wh-grid">
          ${sites.map((s) => `
            <div class="wh-card site-clickable ${s.unlocked ? "unlocked" : "locked"}" data-site-id="${esc(s.id)}" data-site-name="${esc(s.name)}" data-site-reading="${esc(s.reading || "")}" data-site-area="${esc(s.location || "")}" data-site-note="${esc(s.desc || "")}" data-site-wh="1" role="button" tabindex="0">
              <div class="wh-head">
                <div>
                  <div class="wh-title">${esc(s.name)} <small style="font-size:11px; color:var(--ink-muted); font-weight:600;">${esc(s.reading)}</small></div>
                  <div style="font-size:11px; color:var(--ink-muted);">${esc(s.location)} ／ ${kindBadge[s.kind] || ""}</div>
                </div>
                <span class="${s.unlocked ? "tag-good" : "tag-warn"}">${s.unlocked ? "✓ 解放中" : "未解放"}</span>
              </div>
              <div class="wh-bonus">✨ ${esc(s.bonusLabel)}</div>
              <div style="font-size:11.5px; color:var(--ink-main); line-height:1.55;">${esc(s.desc)}</div>
              <div style="font-size:10.8px; color:var(--ink-muted);"><b>年代：</b>${esc(s.era)} ／ <b>条件：</b>${esc(s.unlockDesc)}</div>
              <div class="site-card-photo-hint">🎨 史跡絵巻（当時・現在）＆観光ガイド ▶</div>
            </div>
          `).join("")}
        </div>
      `;
    }

    function renderCastlesTab() {
      const mapSites = RAW_DATA.gameDesign.scenario.points.map((pt) => {
        const hist = IDX.placesById[pt.placeId] || {};
        const isWh = ["shuri", "nakijin", "zakimi", "katsuren", "nakagusuku"].includes(pt.placeId);
        return { id: pt.placeId, name: hist.name || pt.placeId, reading: hist.reading || "", area: hist.area || "", note: pt.siteNote || hist.siteNote || pt.role || "", onMap: true, isWh };
      });
      const islandSites = Object.values(window.RyukyuGrandData?.EXTRA_ISLAND_PLACES || {}).map((p) => ({
        id: p.id, name: p.name, reading: p.reading || "", area: p.area || "", note: p.siteNote || p.role || "", onMap: true, isWh: false
      }));
      const extraSites = (RAW_DATA.gameDesign.extraCastleSites || []).map((c) => ({
        id: c.id, name: c.name, reading: c.reading, area: c.area, note: `${c.designation} ／ ${c.siteNote}`, onMap: false, isWh: false
      }));
      const allMapSites = [...mapSites, ...islandSites];
      return `
        <div style="font-size:11.5px; color:var(--ink-muted); margin-bottom:8px;">💡 気になる城跡をタップすると<b>史跡絵巻（当時・現在）と沖縄観光ガイド</b>が開きます！</div>
        <h4 style="margin:0 0 8px; color:var(--ryukyu-indigo);">🗺️ マップ登場の城跡・港・離島（全${allMapSites.length}拠点 — 世界遺産5グスク完全収録）</h4>
        <div class="castle-grid" style="margin-bottom:14px;">
          ${allMapSites.map((c) => `
            <div class="castle-item site-clickable ${c.isWh ? "wh-gusuku" : ""}" data-site-id="${esc(c.id)}" data-site-name="${esc(c.name)}" data-site-reading="${esc(c.reading)}" data-site-area="${esc(c.area)}" data-site-note="${esc(c.note)}" data-site-wh="${c.isWh ? "1" : "0"}" role="button" tabindex="0">
              <div style="display:flex; justify-content:space-between; gap:6px; align-items:center; margin-bottom:2px;">
                <b style="font-size:13.5px; color:var(--ryukyu-indigo);">${esc(c.name)}</b>
                ${c.isWh ? `<span class="tag-good">🌐 世界遺産</span>` : `<span class="tag-info">${esc(c.area)}</span>`}
              </div>
              <div style="font-size:11px; color:var(--ink-muted); line-height:1.5;">${esc(c.note)}</div>
              <div class="site-card-photo-hint">🎨 史跡絵巻・観光ガイド ▶</div>
            </div>
          `).join("")}
        </div>
        <h4 style="margin:0 0 8px; color:var(--ryukyu-indigo);">🏛️ 沖縄本島の主な名城・城跡（図鑑収録 ${extraSites.length}城跡）</h4>
        <div class="castle-grid">
          ${extraSites.map((c) => `
            <div class="castle-item site-clickable" data-site-id="${esc(c.id)}" data-site-name="${esc(c.name)}" data-site-reading="${esc(c.reading)}" data-site-area="${esc(c.area)}" data-site-note="${esc(c.note)}" data-site-wh="0" role="button" tabindex="0">
              <div style="display:flex; justify-content:space-between; gap:6px; align-items:center; margin-bottom:2px;">
                <b style="font-size:13.5px; color:var(--ryukyu-indigo);">${esc(c.name)}</b>
                <span class="tag-warn">${esc(c.area)}</span>
              </div>
              <div style="font-size:11px; color:var(--ink-muted); line-height:1.5;">${esc(c.note)}</div>
              <div class="site-card-photo-hint">🎨 史跡絵巻・観光ガイド ▶</div>
            </div>
          `).join("")}
        </div>
      `;
    }

    function refreshBio() {
      const isSpecialTab = activeTab === "heritage" || activeTab === "castles";
      let contentHtml = "";
      const unlockedCount = STATE ? STATE.unlockedPeople.length : 52;
      if (activeTab === "heritage") {
        contentHtml = renderHeritageTab();
      } else if (activeTab === "castles") {
        contentHtml = renderCastlesTab();
      } else {
        const items = getItems();
        if (!activeId || !items.some((i) => i.id === activeId)) activeId = items[0]?.id || null;
        const current = items.find((i) => i.id === activeId);
        contentHtml = `
          <div class="bio-layout">
            <div class="bio-list">
              ${items.map((i) => {
                const thumbId = i.kind === "titleHolder" ? "aji" : i.id;
                const thumbHtml = i.unlocked
                  ? renderPortraitHtml(thumbId, 28)
                  : `<span style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:#e8dfd0;color:#8a7759;font-weight:900;font-size:12px;flex:0 0 28px;">？</span>`;
                return `<button class="bio-item ${i.id === activeId ? "active" : ""} ${!i.unlocked ? "locked" : ""}" data-bio-id="${i.id}"><span style="display:flex;align-items:center;gap:7px;min-width:0;">${thumbHtml}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${i.unlocked ? esc(i.name) : "？？？"}</span></span><small style="color:var(--ink-muted);flex:0 0 auto;">${i.unlocked ? (i.reading ? esc(i.reading) : "読み不明") : "未解放"}</small></button>`;
              }).join("")}
            </div>
            <div class="bio-detail">${renderDetail(current)}</div>
          </div>
        `;
      }
      const body = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
          <div class="tab-bar" style="margin-bottom:0;">
            ${tabs.map((t) => `<button class="tab-btn ${t.id === activeTab ? "active" : ""}" data-bio-tab="${t.id}">${t.label}</button>`).join("")}
          </div>
          ${!isSpecialTab ? `<label style="font-size:12px; color:var(--ink-muted); display:flex; align-items:center; gap:5px;">
            <input type="checkbox" id="bio-show-all" ${showAllOverride ? "checked" : ""}/> 全件表示（現在解放 ${unlockedCount}件）
          </label>` : ""}
        </div>
        ${contentHtml}
      `;
      showModal("📖 琉球図鑑 — 人物列伝・世界遺産・沖縄の城跡", body, `<button class="btn-secondary" id="bio-close">閉じる</button>`, true);
      document.getElementById("bio-close").addEventListener("click", closeModal);
      const showAllEl = document.getElementById("bio-show-all");
      if (showAllEl) showAllEl.addEventListener("change", (e) => { showAllOverride = e.target.checked; refreshBio(); });
      document.querySelectorAll("[data-bio-tab]").forEach((b) => b.addEventListener("click", () => { activeTab = b.dataset.bioTab; activeId = null; refreshBio(); }));
      document.querySelectorAll("[data-bio-id]").forEach((b) => b.addEventListener("click", () => {
        const nextId = b.dataset.bioId;
        if (nextId === activeId) return;
        activeId = nextId;
        const itemsNow = getItems();
        const currentNow = itemsNow.find((i) => i.id === activeId);
        document.querySelectorAll("[data-bio-id]").forEach((el) => el.classList.toggle("active", el.dataset.bioId === activeId));
        const detailEl = document.querySelector(".bio-detail");
        if (detailEl) {
          detailEl.innerHTML = renderDetail(currentNow);
          detailEl.scrollTop = 0;
          const revInner = detailEl.querySelector("#btn-bio-reveal-all");
          if (revInner) revInner.addEventListener("click", () => { showAllOverride = true; refreshBio(); });
        } else {
          refreshBio();
        }
      }));
      document.querySelectorAll("[data-site-id]").forEach((el) => {
        el.addEventListener("click", () => {
          SFX.click();
          openSitePhotoModal({
            id: el.dataset.siteId,
            name: el.dataset.siteName,
            reading: el.dataset.siteReading,
            area: el.dataset.siteArea,
            siteNote: el.dataset.siteNote,
            isWorldHeritage: el.dataset.siteWh === "1"
          }, activeTab);
        });
      });
      const rev = document.getElementById("btn-bio-reveal-all");
      if (rev) rev.addEventListener("click", () => { showAllOverride = true; refreshBio(); });
    }
    refreshBio();
  }

  function buildParallelTimelineHtml() {
    const playerItems = STATE.playerTimeline.map((e) => `<div class="tl-entry"><span class="tl-year">${esc(e.label)}</span><b>${esc(e.title)}</b><div style="color:var(--ink-muted); margin-top:2px;">${esc(e.detail)}</div></div>`).join("");
    const sd = window.RyukyuScenariosData;
    const customTl = sd?.SCENARIO_TIMELINES?.[STATE.mode];
    const histItems = Array.isArray(customTl) && customTl.length > 0
      ? customTl.map((t) => `<div class="tl-entry"><span class="tl-year">${esc(t.dateLabel)}</span><b>${esc(t.label)}</b><span class="ev-badge ${t.cls || "ev-contemporary"}" style="margin-left:4px;">${esc(t.badge || "史料")}</span><div style="color:var(--ink-muted); margin-top:2px;">${esc(t.claim)}</div></div>`).join("")
      : RAW_DATA.historical.timeline.filter((t) => t.year >= 1406).map((t) => {
          const ev = t.evidence[0];
          const b = EVIDENCE_LABELS[ev.type] || { text: ev.type, cls: "ev-interpretation" };
          return `<div class="tl-entry"><span class="tl-year">${esc(t.dateLabel)}</span><b>${esc(t.label)}</b><span class="ev-badge ${b.cls}" style="margin-left:4px;">${b.text}</span><div style="color:var(--ink-muted); margin-top:2px;">${esc(ev.claim)}</div></div>`;
        }).join("");
    const tlTitle = STATE.mode === "grand"
      ? "史料が伝える琉球史（三山統一〜1609年薩摩侵攻・琉球処分）"
      : STATE.mode === "gosamaru_amawari"
      ? "史料が伝える琉球史（護佐丸・阿麻和利の乱〜第二尚氏）"
      : STATE.mode === "shoshin"
      ? "史料が伝える琉球史（尚真王の中央集権・先島平定）"
      : "史料が伝える琉球史（三山統一の時代）";
    return `<div class="timeline-compare"><div class="tl-col"><h4>あなたの琉球史</h4>${playerItems}</div><div class="tl-col"><h4>${esc(tlTitle)}</h4>${histItems}</div></div>`;
  }

  function openTimelineModal() {
    stopAutoPlay();
    showModal("年表の比較 — あなたの琉球史 vs 史料年表", buildParallelTimelineHtml(), `<button class="btn-secondary" id="tl-close">閉じる</button>`, true);
    document.getElementById("tl-close").addEventListener("click", closeModal);
  }

  function openHelpModal() {
    stopAutoPlay();
    const body = `
      <div style="display:grid; gap:10px; font-size:13px; line-height:1.7;">
        <div class="panel-card">
          <strong style="color:var(--bingata-red);">1. 勝利の目標</strong><br>
          1429年末までに、★印の3城（<b>首里城跡・今帰仁城跡・島尻大里城跡</b>）をすべて中山の領土にすれば三山統一です。各地の城跡をクリックすると右パネルから行動できます。
        </div>
        <div class="panel-card">
          <strong style="color:var(--ryukyu-indigo);">2. 合戦・外交・交易の駆け引き</strong><br>
          ・<b>合戦（攻め・防衛）</b>：「突撃 ＞ 奇襲 ＞ 堅守」の3すくみ＋武将切り札で戦います。敵将を捕らえたら登用・解放・斬首を選べます。<br>
          ・<b>外交・海外交易</b>：按司交渉・停戦・那覇津からの進貢も2合の駆け引き勝負です。大成功すると多額の返礼や特産品（和刀・兵法典籍）を得られます。
        </div>
        <div class="panel-card">
          <strong style="color:#6d2e8c;">3. 世界遺産の恩恵と便利な機能</strong><br>
          ・琉球の世界遺産（全9資産）を解放すると、お告げ費用軽減・行軍消耗半減・登用率UPなどの恩恵が働きます（<b>📖 図鑑</b>で確認できます）。<br>
          ・迷ったときは上部の<b>「🤖 お任せ1手」「⏩ 自動観戦」「🔰 案内」</b>も使えます。
        </div>
      </div>
    `;
    showModal("遊び方", body, `<button class="btn-primary" id="help-close">わかった！</button>`);
    document.getElementById("help-close").addEventListener("click", closeModal);
  }

  function openScenario2FactionSelectModal() {
    stopAutoPlay();
    const sd = window.RyukyuScenariosData;
    const list = sd?.S2_FACTIONS || [];
    if (list.length === 0) { startNewGame(false, false, "gosamaru_amawari"); return; }
    const cards = list.map((f) => {
      const offNames = (f.officers || []).map((o) => o.name).join("・");
      const castles = Object.keys(f.places || {}).length;
      return `
        <button class="s2-faction-card" data-s2-faction="${esc(f.id)}">
          <div style="display:flex; align-items:center; gap:10px;">
            ${renderPortraitHtml(f.leaderId, 62)}
            <div>
              <span class="faction-pill" style="background:${f.color}; font-size:10.5px;">${esc(f.difficulty || "")}</span>
              <div style="font-size:15.5px; font-weight:900; color:var(--ryukyu-indigo); margin-top:3px;">${esc(f.name)}</div>
              <div style="font-size:11.2px; color:var(--ink-muted);">初期領地：${castles}城</div>
            </div>
          </div>
          <div style="font-size:12px; color:var(--ink-main); line-height:1.55;">${esc(f.summary)}</div>
          <div style="font-size:11.2px; color:#5a4626; background:var(--bg-panel-sub); padding:5px 8px; border-radius:7px;"><b>登場武将：</b>${esc(offNames)}</div>
        </button>
      `;
    }).join("");
    const body = `
      <p style="margin:0 0 12px; font-size:13px; color:var(--ink-muted);">
        1458年 春〜1468年 秋（全22期） ／ 舞台は<b>中南部11城</b>！<br>
        首里・中城・勝連の三大拠点をすべて掌握した勢力が勝者となります。どの勢力で挑みますか？
      </p>
      <div class="s2-faction-grid">${cards}</div>
    `;
    showModal("🔥 シナリオ2：護佐丸・阿麻和利の乱 — 勢力を選ぶ", body, `<button class="btn-ghost" id="s2-cancel">タイトルへ戻る</button>`, true, true);
    document.getElementById("s2-cancel").addEventListener("click", closeModal);
    document.querySelectorAll("[data-s2-faction]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fid = btn.dataset.s2Faction;
        closeModal();
        maybeEnterFullscreenOnStart();
        SFX.trump();
        startNewGame(false, false, "gosamaru_amawari", { playerFactionId: fid });
      });
    });
  }

  function openEndingModal() {
    stopAutoPlay();
    const ed = STATE.ending;
    if (!ed) return;
    const sd = window.RyukyuScenariosData || {};
    const isWinEd = !!ed.isVictory || ["ED_UNIFIED_TRUE", "ED_UNIFIED_FORCE", "ED_SAKISHIMA_TRUE", "ED_S2_SHURI", "ED_S2_KATSUREN", "ED_S2_NAKAGUSUKU", "ED_S3_WIN", "ED_SATSUMA_TRUE"].includes(ed.id);
    if (BGM) {
      if (isWinEd) {
        BGM.setMode("ending");
        if (!bgmStartedOnce && BGM.isEnabled()) { BGM.start("ending"); bgmStartedOnce = true; }
        syncBgmButtons();
      }
      if (BGM.isEnabled()) BGM.playJingle(isWinEd ? "victory" : "defeat");
    } else if (isWinEd) SFX.positive();
    else SFX.negative();
    const elapsedSec = Math.max(1, Math.round(((STATE.finishedAtMs || Date.now()) - STATE.startedAtMs) / 1000));
    const mins = Math.floor(elapsedSec / 60), secs = elapsedSec % 60;
    const scMeta = sd.SCENARIO_META?.[STATE.mode];
    const modeLabel = scMeta ? ` ／ ${scMeta.title}` : "";
    const earlyBox = ed.earlyUnification
      ? `<div style="background:#e3f5eb; border:1.5px solid #2b8a57; border-radius:10px; padding:9px 12px; font-size:12.5px; margin-bottom:10px;"><b>★ 早期統一達成（${esc(ed.calendar)}）！</b> 1422年頃事実上統一説にも重なる鮮やかな統一です！</div>`
      : "";
    const newlyList = (ed.newlyUnlockedScenarios || []).map((k) => sd.SCENARIO_META?.[k]?.title || k);
    const unlockBox = newlyList.length > 0
      ? `<div style="background:linear-gradient(90deg,#f5ebff,#fff3d6); border:2px solid #8a358e; border-radius:11px; padding:10px 13px; font-size:13px; margin-bottom:12px;"><b>🎉 新シナリオ解放！！</b><br>「<b>${esc(newlyList.join("」「"))}</b>」がタイトル画面からプレイできるようになりました！</div>`
      : "";
    const body = `
      <div class="ending-banner">
        <span class="ending-rank">${esc(ed.rank)}${modeLabel}</span>
        <h2>${esc(ed.name)}</h2>
        <p style="margin:0; font-size:14px;">${esc(ed.summary)}</p>
      </div>
      ${earlyBox}
      ${unlockBox}
      <div class="ending-stats">
        <div class="feel-card"><div class="feel-top"><span>決着</span><span class="feel-num" style="font-size:13.5px;">${esc(ed.calendar)}</span></div></div>
        <div class="feel-card"><div class="feel-top"><span>経過</span><span class="feel-num" style="font-size:13.5px;">${ed.turn}期(${mins}分${secs}秒)</span></div></div>
        <div class="feel-card"><div class="feel-top"><span>戦績</span><span class="feel-num" style="font-size:13.5px;">${STATE.statsLog.battlesWon}勝${STATE.statsLog.battlesLost}敗</span></div></div>
        <div class="feel-card"><div class="feel-top"><span>外交帰順</span><span class="feel-num" style="font-size:13.5px;">${STATE.statsLog.vassalizedCount || 0}城</span></div></div>
      </div>
      <div style="background:var(--bg-panel-sub); border-left:4px solid var(--ryukyu-gold); padding:10px 12px; border-radius:8px; font-size:12.5px; margin-bottom:12px;"><b>史料メモ：</b>${esc(ed.historicalNote)}</div>
      ${buildParallelTimelineHtml()}
    `;
    const footer = `
      <button class="btn-ghost" id="ed-bio">人物列伝を読む</button>
      <button class="btn-secondary" id="ed-title">🏠 タイトルへ戻る（シナリオ選択）</button>
      <button class="btn-primary" id="ed-retry">このシナリオをもう一度</button>
    `;
    showModal(`終幕 — ${esc(scMeta?.title || "琉球三山統一")}`, body, footer, true, false);
    document.getElementById("ed-bio").addEventListener("click", () => openBioModal("main"));
    document.getElementById("ed-title").addEventListener("click", () => { closeModal(); renderTitleScreen(); });
    document.getElementById("ed-retry").addEventListener("click", () => {
      const curMode = STATE.mode;
      closeModal();
      if (curMode === "grand") openGrandLordSelectModal();
      else if (curMode === "gosamaru_amawari") openScenario2FactionSelectModal();
      else startNewGame(false, false, curMode);
    });
  }

  // ==================== 全画面表示ヘルパー（解除ボタン＋フローティング解除対応） ====================
  function isFullscreen() {
    return !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  function syncFullscreenUi() {
    const fs = isFullscreen();
    const topBtn = document.getElementById("btn-fullscreen-top");
    if (topBtn) {
      topBtn.textContent = fs ? "🗗 全画面解除" : "🖥️ 全画面";
      topBtn.classList.toggle("fs-active", fs);
    }
    const titleBar = document.getElementById("title-fs-bar");
    const titleBtn = document.getElementById("btn-title-fullscreen");
    if (titleBar) titleBar.classList.toggle("is-fullscreen", fs);
    if (titleBtn) titleBtn.textContent = fs ? "🗗 全画面を解除する" : "🖥️ 全画面にする";
    const floatBtn = document.getElementById("btn-fs-float-exit");
    if (floatBtn) floatBtn.classList.toggle("hidden", !fs);
  }

  function exitFullscreenSafe() {
    const fn =
      document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.mozCancelFullScreen ||
      document.msExitFullscreen;
    if (fn) {
      try {
        const p = fn.call(document);
        if (p && typeof p.then === "function") {
          p.then(syncFullscreenUi).catch(() => syncFullscreenUi());
        } else {
          setTimeout(syncFullscreenUi, 120);
        }
      } catch (_) {
        syncFullscreenUi();
      }
    }
  }

  function toggleFullscreen() {
    if (isFullscreen()) {
      exitFullscreenSafe();
    } else {
      const el = document.documentElement;
      const fn =
        el.requestFullscreen ||
        el.webkitRequestFullscreen ||
        el.mozRequestFullScreen ||
        el.msRequestFullscreen;
      if (fn) {
        try {
          const p = fn.call(el);
          if (p && typeof p.then === "function") {
            p.then(syncFullscreenUi).catch(() => syncFullscreenUi());
          } else {
            setTimeout(syncFullscreenUi, 120);
          }
        } catch (_) {
          syncFullscreenUi();
        }
      }
    }
  }

  function maybeEnterFullscreenOnStart() {
    const chk = document.getElementById("chk-auto-fullscreen");
    if (chk && chk.checked && !isFullscreen()) {
      toggleFullscreen();
    }
  }

  // ==================== タイトル・序章・起動 ====================
  function syncBgmButtons() {
    if (!BGM) return;
    const on = BGM.isEnabled();
    const topBtn = document.getElementById("btn-bgm-toggle");
    if (topBtn) {
      topBtn.textContent = on ? `🎵 BGM ON` : `🔇 BGM OFF`;
      topBtn.title = on ? `再生中：${BGM.getTrackName()}（クリックでOFF）` : "BGMはOFFです（クリックでON）";
      topBtn.classList.toggle("active", on);
    }
    const titleBtn = document.getElementById("btn-title-bgm");
    if (titleBtn) {
      if (!bgmStartedOnce) {
        titleBtn.textContent = "🎵 BGM";
      } else {
        titleBtn.textContent = on ? `🎵 BGM ON` : "🔇 BGM OFF";
      }
    }
  }

  function ensureBgmStarted(mode = "map") {
    if (!BGM) return;
    bgmStartedOnce = true;
    BGM.setMode(mode);
    if (BGM.isEnabled()) BGM.start(mode);
    syncBgmButtons();
  }

  function renderTitleScreen() {
    stopAutoPlay();
    lastSpectatorText = "";
    lastResSnap = { gold: null, food: null, prestige: null };
    const sp = document.getElementById("side-panel");
    if (sp) sp.classList.remove("mobile-open");
    if (BGM) BGM.setMode("map");
    syncBgmButtons();
    syncFullscreenUi();
    const saved = Engine.loadState();
    const contBtn = document.getElementById("btn-continue");
    const hasSavedProgress = saved && !saved.ending && (saved.turn > 1 || saved.actionsLeft < saved.actionsPerTurn || !!saved.guideDismissed);
    if (hasSavedProgress) {
      const cal = Engine.turnToCalendar(saved.turn, saved);
      contBtn.classList.remove("hidden");
      const mTag = saved.mode === "grand" ? "・群星大乱" : saved.mode === "gosamaru_amawari" ? "・護佐丸/阿麻和利" : saved.mode === "shoshin" ? "・尚真王" : "";
      contBtn.textContent = `続きから再開（${cal.label}・第${saved.turn}期${mTag}）`;
    } else contBtn.classList.add("hidden");

    // 4シナリオ選択カードの描画（解放状態・クリアバッジ・期限年号表示）
    const grid = document.getElementById("title-scenario-grid");
    const sd = window.RyukyuScenariosData;
    if (grid && sd && sd.SCENARIO_ORDER) {
      const cleared = Engine.getClearedScenarios ? Engine.getClearedScenarios() : { historical: false, gosamaru_amawari: false, shoshin: false, grand: false };
      const unlocked = Engine.getScenarioUnlockStatus ? Engine.getScenarioUnlockStatus(cleared) : { historical: true, gosamaru_amawari: false, shoshin: false, grand: false };
      grid.innerHTML = sd.SCENARIO_ORDER.map((sid) => {
        const m = sd.SCENARIO_META[sid];
        if (!m) return "";
        const isOpen = !!unlocked[sid];
        const isCleared = !!cleared[sid];
        const dl = Engine.getDeadlineCalendar({ startYear: m.startYear, startSeason: m.startSeason, maxTurns: m.maxTurns });
        const statusHtml = isCleared
          ? `<span class="scenario-status-pill cleared">✓ クリア済</span>`
          : isOpen
          ? `<span class="scenario-status-pill open">▶ プレイ可</span>`
          : `<span class="scenario-status-pill locked">🔒 未解放</span>`;
        return `
          <button type="button" class="scenario-card ${isCleared ? "cleared" : ""} ${!isOpen ? "locked" : ""}" data-scenario-id="${esc(sid)}" data-scenario-open="${isOpen ? "1" : "0"}">
            <div class="scenario-card-top">
              <span class="scenario-num-pill">シナリオ ${m.number}</span>
              ${statusHtml}
            </div>
            <div class="scenario-card-title">${esc(m.title)}</div>
            <div class="scenario-card-sub">${esc(m.subtitle)}</div>
            <div class="scenario-card-meta">期間：${esc(m.eraBadge)}（期限 ${esc(dl.fullText)}）</div>
            ${!isOpen ? `<div class="scenario-card-lock-hint">🔒 ${esc(m.unlockHint)}</div>` : `<div class="scenario-card-meta">${esc(m.description)}</div>`}
          </button>
        `;
      }).join("");

      grid.querySelectorAll("[data-scenario-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sid = btn.dataset.scenarioId;
          const isOpen = btn.dataset.scenarioOpen === "1";
          const m = sd.SCENARIO_META[sid];
          if (!isOpen) {
            SFX.negative();
            toast(`🔒 ${m?.unlockHint || "前のシナリオをクリアすると解放されます"}`);
            return;
          }
          SFX.click();
          if (sid === "historical") {
            maybeEnterFullscreenOnStart();
            SFX.taiko();
            startNewGame(false, false, "historical");
          } else if (sid === "gosamaru_amawari") {
            openScenario2FactionSelectModal();
          } else if (sid === "shoshin") {
            maybeEnterFullscreenOnStart();
            SFX.trump();
            startNewGame(false, false, "shoshin");
          } else if (sid === "grand") {
            openGrandLordSelectModal();
          }
        });
      });
    }

    document.getElementById("title-screen").classList.remove("hidden");
    document.getElementById("prologue-screen").classList.add("hidden");
  }

  function renderPrologueSlide() {
    const s = PROLOGUE_SLIDES[prologueIdx];
    document.getElementById("prologue-hero").src = s.hero;
    document.getElementById("prologue-step").textContent = s.step;
    document.getElementById("prologue-title").textContent = s.title;
    document.getElementById("prologue-body").textContent = s.body;
    document.getElementById("prologue-chips").innerHTML = s.chips.map((c) => `<span class="chip">${esc(c)}</span>`).join("");
    document.getElementById("btn-prologue-next").textContent = prologueIdx === PROLOGUE_SLIDES.length - 1 ? "1415年 秋・本編へ進む ▶" : "次へ ▶";
  }

  function startNewGame(withPrologue = true, withTutorial = false, mode = "historical", extraOpts = {}) {
    stopAutoPlay();
    lastSpectatorText = "";
    lastResSnap = { gold: null, food: null, prestige: null };
    ensureBgmStarted("map");
    STATE = Engine.createInitialState(RAW_DATA, { mode, ...extraOpts });
    selectedActorId = null;
    activeMapFx = [];
    tutorialStep = withTutorial ? 1 : 0;
    setCameraPreset(STATE.defaultCam || "all");
    Engine.saveState(STATE);
    if (withPrologue) {
      prologueIdx = 0;
      document.getElementById("title-screen").classList.add("hidden");
      document.getElementById("prologue-screen").classList.remove("hidden");
      renderPrologueSlide();
    } else {
      document.getElementById("title-screen").classList.add("hidden");
      document.getElementById("prologue-screen").classList.add("hidden");
      renderAll();
      if (mode === "grand") {
        SFX.trump();
        toast("⚔️ 琉球群星大乱 開幕！全25城・全制約解放で琉球統一を目指そう！");
      } else if (mode === "gosamaru_amawari") {
        SFX.trump();
        toast("🔥 1458年 護佐丸・阿麻和利の乱 開幕！首里・中城・勝連の三大拠点を制せ！");
      } else if (mode === "shoshin") {
        SFX.trump();
        toast("👑 1495年 尚真王の時代 開幕！久米島・宮古・八重山・奄美の4離島を平定せよ！");
      }
    }
  }

  function renderAll() {
    renderTopAndSpeech();
    renderMap();
    renderSidePanel();
  }

  async function init() {
    try {
      RAW_DATA = await loadGameData();
      IDX = Engine.buildIndexes(RAW_DATA);
    } catch (err) {
      alert(err.message);
      return;
    }

    initMapPanZoom();
    renderTitleScreen();
    document.addEventListener("fullscreenchange", syncFullscreenUi);
    document.addEventListener("webkitfullscreenchange", syncFullscreenUi);
    window.addEventListener("resize", syncFullscreenUi);

    const titleFsBtn = document.getElementById("btn-title-fullscreen");
    if (titleFsBtn) titleFsBtn.addEventListener("click", () => { SFX.click(); toggleFullscreen(); });
    const topFsBtn = document.getElementById("btn-fullscreen-top");
    if (topFsBtn) topFsBtn.addEventListener("click", () => { SFX.click(); toggleFullscreen(); });
    const floatFsExitBtn = document.getElementById("btn-fs-float-exit");
    if (floatFsExitBtn) floatFsExitBtn.addEventListener("click", () => { SFX.click(); exitFullscreenSafe(); });

    document.getElementById("btn-start-tut").addEventListener("click", () => { maybeEnterFullscreenOnStart(); SFX.taiko(); startNewGame(false, true, "historical"); });
    document.getElementById("btn-start-new").addEventListener("click", () => { maybeEnterFullscreenOnStart(); SFX.taiko(); startNewGame(true, true, "historical"); });
    document.getElementById("btn-start-quick").addEventListener("click", () => { maybeEnterFullscreenOnStart(); SFX.taiko(); startNewGame(false, false, "historical"); });
    document.getElementById("btn-continue").addEventListener("click", () => {
      const saved = Engine.loadState();
      if (saved) {
        maybeEnterFullscreenOnStart();
        SFX.click();
        ensureBgmStarted(saved.flags?.akahachiInvaded || saved.flags?.satsumaInvaded ? "boss" : "map");
        STATE = saved;
        tutorialStep = 0;
        document.getElementById("title-screen").classList.add("hidden");
        renderAll();
        processEventQueue();
      }
    });
    const titleBgmBtn = document.getElementById("btn-title-bgm");
    if (titleBgmBtn) {
      titleBgmBtn.addEventListener("click", () => {
        if (!BGM) return;
        if (!bgmStartedOnce) {
          bgmStartedOnce = true;
          BGM.setEnabled(true);
          BGM.start("map");
        } else {
          BGM.toggle();
        }
        syncBgmButtons();
      });
    }
    document.getElementById("btn-title-bio").addEventListener("click", () => openBioModal("main"));
    document.getElementById("btn-title-help").addEventListener("click", openHelpModal);

    document.getElementById("btn-prologue-skip").addEventListener("click", () => {
      SFX.click();
      document.getElementById("prologue-screen").classList.add("hidden");
      renderAll();
    });
    document.getElementById("btn-prologue-next").addEventListener("click", () => {
      SFX.click();
      if (prologueIdx < PROLOGUE_SLIDES.length - 1) { prologueIdx += 1; renderPrologueSlide(); }
      else { document.getElementById("prologue-screen").classList.add("hidden"); renderAll(); }
    });

    document.querySelectorAll(".zoom-btn").forEach((b) => {
      b.addEventListener("click", () => { SFX.click(); setCameraPreset(b.dataset.cam); });
    });

    const itemsBtn = document.getElementById("btn-open-items");
    if (itemsBtn) itemsBtn.addEventListener("click", () => { SFX.click(); openItemsModal(); });
    document.getElementById("btn-oracle").addEventListener("click", handleConsultOracle);
    document.getElementById("btn-auto-one").addEventListener("click", () => runAutoStepUi(false));
    document.getElementById("btn-auto-play").addEventListener("click", toggleAutoPlay);
    const speedSel = document.getElementById("auto-speed-select");
    if (speedSel) {
      speedSel.addEventListener("change", (e) => { SFX.click(); setAutoSpeed(e.target.value); });
    }
    document.querySelectorAll(".sp-btn[data-speed]").forEach((b) => {
      b.addEventListener("click", () => { SFX.click(); setAutoSpeed(b.dataset.speed); });
    });
    const spStopBtn = document.getElementById("btn-spectator-stop");
    if (spStopBtn) {
      spStopBtn.addEventListener("click", () => {
        if (autoPlayTimer) {
          stopAutoPlay();
          toast("⏹ 自動観戦を停止しました。");
        } else {
          lastSpectatorText = "";
          if (STATE) renderTopAndSpeech();
        }
      });
    }
    const topBgmBtn = document.getElementById("btn-bgm-toggle");
    if (topBgmBtn) {
      topBgmBtn.addEventListener("click", () => {
        if (!BGM) return;
        if (!bgmStartedOnce) {
          bgmStartedOnce = true;
          BGM.setEnabled(true);
          BGM.start("map");
        } else {
          BGM.toggle();
        }
        syncBgmButtons();
        toast(BGM.isEnabled() ? `🎵 琉球音階BGM ON（${BGM.getTrackName()}）` : "🔇 BGMをOFFにしました");
      });
    }
    document.getElementById("btn-sfx-toggle").addEventListener("click", (e) => {
      sfxEnabled = !sfxEnabled;
      e.target.textContent = sfxEnabled ? "🔊 効果音" : "🔇 消音";
      if (sfxEnabled) SFX.click();
    });
    document.getElementById("btn-end-turn").addEventListener("click", handleEndTurn);
    document.getElementById("btn-open-tut").addEventListener("click", () => {
      SFX.click();
      startNewGame(false, true, "historical");
      toast("チュートリアルを最初から開始しました！");
    });
    document.getElementById("btn-open-bio").addEventListener("click", () => { SFX.click(); openBioModal("main"); });
    document.getElementById("btn-open-timeline").addEventListener("click", () => { SFX.click(); openTimelineModal(); });
    document.getElementById("btn-open-help").addEventListener("click", () => { SFX.click(); openHelpModal(); });
    document.getElementById("btn-back-title").addEventListener("click", () => { Engine.saveState(STATE); renderTitleScreen(); });

    const menuBtn = document.getElementById("btn-top-menu");
    const menuDrop = document.getElementById("top-menu-dropdown");
    if (menuBtn && menuDrop) {
      menuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        SFX.click();
        const isOpen = !menuDrop.classList.contains("hidden");
        menuDrop.classList.toggle("hidden", isOpen);
        menuBtn.setAttribute("aria-expanded", String(!isOpen));
      });
      menuDrop.querySelectorAll(".menu-item-btn").forEach((item) => {
        item.addEventListener("click", () => {
          if (item.id === "btn-bgm-toggle" || item.id === "btn-sfx-toggle") return;
          menuDrop.classList.add("hidden");
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
      document.addEventListener("click", (e) => {
        if (!menuDrop.classList.contains("hidden") && !e.target.closest(".top-menu-wrap")) {
          menuDrop.classList.add("hidden");
          menuBtn.setAttribute("aria-expanded", "false");
        }
      });
    }

    const mobOpenBtn = document.getElementById("btn-mobile-panel-open");
    if (mobOpenBtn) {
      mobOpenBtn.addEventListener("click", () => {
        SFX.click();
        const sp = document.getElementById("side-panel");
        if (sp) {
          sp.classList.add("mobile-open");
          sp.scrollTop = 0;
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
