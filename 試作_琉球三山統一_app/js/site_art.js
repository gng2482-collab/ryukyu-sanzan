/* ==========================================================
   琉球三山統一 — 史跡絵巻「当時（城跡からの推測復元図）」＆「現在（現代の沖縄観光風景）」
   ・現存する城跡の地形・石垣・門の特徴から、古琉球当時の姿を推測した復元イメージ図と、
     現在の穏やかで美しい沖縄の史跡風景（戦乱や兵士は描かない）を完全別絵として描画
   ========================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RyukyuSiteArt = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // 史跡IDごとの建築・地形特徴マップ
  function getSiteSpec(siteId, guide) {
    const id = siteId || guide?.id || "";
    if (["shuri", "wh_shuri"].includes(id)) {
      return {
        type: "shuri",
        pastNote: "現存する正殿基壇・歓会門・龍潭の配置から推測した15世紀・古琉球王都の復元イメージ図",
        nowNote: "現在の首里城公園・琉球石灰岩の城壁と那覇の青空を望む現代の史跡風景",
        pastPins: [
          { x: 350, y: 82,  label: "推定：朱色の正殿（御庭）" },
          { x: 155, y: 155, label: "歓会門・城壁" },
          { x: 560, y: 162, label: "西のアザナ（見張り台）" }
        ],
        nowPins: [
          { x: 360, y: 120, label: "現存する琉球石灰岩の城壁" },
          { x: 165, y: 190, label: "守礼門・石畳の散策路" }
        ]
      };
    }
    if (["wh_sefa", "wh_sonohyan", "wh_tamaudun", "wh_shikinaen"].includes(id)) {
      const sub = id === "wh_sefa" ? "sefa" : id === "wh_shikinaen" ? "garden" : "tomb";
      return {
        type: "sacred",
        sub,
        pastNote: sub === "sefa"
          ? "現存する三庫理の巨岩と久高島遥拝の地形から推測した古琉球・聞得大君の祈りの場"
          : sub === "garden"
          ? "現存する廻遊式庭園と御殿・石橋から再現した冊封使歓待の迎賓風景"
          : "現存する琉球石灰岩の石門・破風墓から再現した古琉球王家の聖域",
        nowNote: "亜熱帯の緑と木漏れ日に包まれた、静謐な世界遺産史跡の現在の姿",
        pastPins: sub === "sefa"
          ? [{ x: 350, y: 108, label: "三庫理（巨岩の聖地）" }, { x: 565, y: 145, label: "神の島・久高島を遥拝" }]
          : sub === "garden"
          ? [{ x: 280, y: 112, label: "赤瓦の御殿（迎賓殿）" }, { x: 465, y: 185, label: "石造アーチ橋と心字池" }]
          : [{ x: 360, y: 115, label: "琉球石灰岩の王陵・石門" }, { x: 170, y: 185, label: "白砂の祈りの前庭" }],
        nowPins: [{ x: 360, y: 135, label: "世界遺産・保存散策エリア" }]
      };
    }
    if (["naha", "unten", "miyako", "amami", "kyan_ruin"].includes(id) || guide?.fallbackScene === "naha_trade") {
      return {
        type: "port",
        isIsland: ["miyako", "amami"].includes(id),
        pastNote: "現存する港湾地形と御物城・漲水御嶽の遺構から推測した15世紀・大交易港の復元イメージ図",
        nowNote: "透明なエメラルドブルーの海とサンゴ礁が広がる、現代の沖縄・離島の海辺と史跡",
        pastPins: [
          { x: 240, y: 115, label: "推定：交易蔵・番所" },
          { x: 475, y: 158, label: "進貢船（唐船・山原船）" },
          { x: 145, y: 182, label: "石積みの波止場" }
        ],
        nowPins: [
          { x: 360, y: 152, label: "青い海と現代の史跡展望" }
        ]
      };
    }
    if (["katsuren", "zakimi", "nakagusuku", "urasoe", "sashiki", "shimazoe", "tomigusuku", "gushikawa_itoman_ruin", "kume", "izena"].includes(id)) {
      return {
        type: "coastal",
        hasArch: ["zakimi", "nakagusuku", "chinen_ruin"].includes(id),
        pastNote: "現存する曲線石垣・アーチ門・曲輪の段構造から推測した15世紀・海城グスクの復元イメージ図",
        nowNote: "白い琉球石灰岩の曲線城壁と緑の芝生、青い海が一望できる現在の絶景城跡",
        pastPins: [
          { x: 350, y: 82,  label: "推定：主郭の正殿・望楼" },
          { x: 205, y: 148, label: "現存する曲線石垣・城門" },
          { x: 560, y: 175, label: "東シナ海・中城湾の海路監視" }
        ],
        nowPins: [
          { x: 345, y: 126, label: "現存する白い曲線城壁" },
          { x: 545, y: 165, label: "海を一望する展望ポイント" }
        ]
      };
    }
    // 山城・やんばる（今帰仁・名護・山田・糸数・越来・根謝銘・久志・八重山など）
    const hasSakura = ["nago", "nakijin", "agena_ruin"].includes(id);
    return {
      type: "mountain",
      hasSakura,
      pastNote: "現存する野面積み石垣・郭配置・自然の断崖から推測した古琉球・山城グスクの復元イメージ図",
      nowNote: hasSakura
        ? "やんばるの緑と鮮やかなカンヒザクラ（寒緋桜）が彩る、現在の穏やかな城跡公園"
        : "亜熱帯の森と苔むした琉球石灰岩の石垣が静かに佇む、現在の山城史跡風景",
      pastPins: [
        { x: 355, y: 82,  label: "推定：主郭の館・物見櫓" },
        { x: 205, y: 152, label: "現存する野面積みの城壁" },
        { x: 525, y: 150, label: "自然の急斜面と森の防御線" }
      ],
      nowPins: hasSakura
        ? [{ x: 230, y: 132, label: "寒緋桜（1〜2月の見頃）" }, { x: 430, y: 145, label: "現存する石垣と遊歩道" }]
        : [{ x: 355, y: 138, label: "現存する石垣と森の散策路" }]
    };
  }

  function renderPins(pins, isPast) {
    return (pins || []).map((p) => {
      const w = Math.max(88, p.label.length * 10.6 + 18);
      const x = Math.max(w / 2 + 10, Math.min(710 - w / 2, p.x));
      const fill = isPast ? "rgba(42, 22, 10, 0.86)" : "rgba(14, 48, 72, 0.84)";
      const stroke = isPast ? "#f5cb66" : "#8ce6ff";
      return `
        <g transform="translate(${x}, ${p.y})">
          <line x1="0" y1="10" x2="0" y2="26" stroke="${stroke}" stroke-width="1.6" stroke-dasharray="3 2"/>
          <circle cx="0" cy="28" r="3.8" fill="${stroke}" stroke="#1a120a" stroke-width="1"/>
          <rect x="${-w / 2}" y="-10" width="${w}" height="20" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>
          <text y="4" text-anchor="middle" fill="#fffdf5" font-size="10.5" font-weight="800">${p.label}</text>
        </g>
      `;
    }).join("");
  }

  // ==================== 🏯 当時の姿（城跡からの推測復元イメージ図） ====================
  function buildPastSvg(spec) {
    let scene = `
      <defs>
        <linearGradient id="sky_past" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3c2a3e"/>
          <stop offset="42%" stop-color="#a85a3a"/>
          <stop offset="82%" stop-color="#e8aa5e"/>
          <stop offset="100%" stop-color="#f7d288"/>
        </linearGradient>
        <linearGradient id="sea_past" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3a6378"/>
          <stop offset="100%" stop-color="#19354a"/>
        </linearGradient>
        <linearGradient id="wall_past" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e5d7b8"/>
          <stop offset="100%" stop-color="#9e8c68"/>
        </linearGradient>
      </defs>
      <rect width="720" height="300" fill="url(#sky_past)"/>
      <!-- 夕陽と雲 -->
      <circle cx="595" cy="78" r="34" fill="#ffe79e" opacity="0.72"/>
      <ellipse cx="180" cy="58" rx="115" ry="18" fill="#f7c888" opacity="0.32"/>
      <ellipse cx="470" cy="48" rx="95" ry="14" fill="#ffd9a0" opacity="0.28"/>
    `;

    if (spec.type === "port") {
      // 古琉球の大交易港（那覇津・運天港・宮古など）
      scene += `
        <path d="M0 175 Q220 155 440 170 T720 165 L720 300 L0 300 Z" fill="url(#sea_past)"/>
        <!-- 遠景の丘 -->
        <path d="M0 175 Q110 120 250 152 Q320 166 390 176 L0 176 Z" fill="#3a523c"/>
        <!-- 石積みの波止場と御物城（交易蔵） -->
        <path d="M25 225 L295 215 L315 245 L25 262 Z" fill="url(#wall_past)" stroke="#5c4b30" stroke-width="2"/>
        <rect x="85" y="162" width="135" height="52" fill="#d9cbb0" stroke="#5e4930" stroke-width="1.8"/>
        <path d="M72 166 L152 132 L234 166 Z" fill="#a83628" stroke="#591c14" stroke-width="2"/>
        <rect x="230" y="176" width="52" height="38" fill="#cbb99b" stroke="#5e4930" stroke-width="1.5"/>
        <path d="M222 178 L256 156 L290 178 Z" fill="#8c3224"/>
        <!-- 進貢船（唐船）2隻 -->
        <g transform="translate(465, 206)">
          <path d="M-65 0 Q0 24 68 -4 L54 20 Q0 32 -52 18 Z" fill="#5e3418" stroke="#2c1608" stroke-width="2"/>
          <line x1="-8" y1="2" x2="-8" y2="-76" stroke="#42220d" stroke-width="4"/>
          <path d="M-8 -72 Q34 -56 38 -14 Q12 -20 -8 -18 Z" fill="#f5e6c4" stroke="#9e7c44" stroke-width="1.6"/>
          <path d="M-8 -56 H32 M-8 -38 H35" stroke="#9e7c44" stroke-width="1.2"/>
          <line x1="28" y1="-2" x2="28" y2="-50" stroke="#42220d" stroke-width="3"/>
          <path d="M28 -48 Q52 -38 54 -12 L28 -14 Z" fill="#ead4a4" stroke="#9e7c44" stroke-width="1.3"/>
          <path d="M-8 -76 L14 -82 L-8 -68 Z" fill="#c83e2b"/>
        </g>
        <g transform="translate(615, 192) scale(0.62)">
          <path d="M-60 0 Q0 20 62 -4 L48 18 Q0 28 -48 16 Z" fill="#522d14"/>
          <line x1="-6" y1="2" x2="-6" y2="-68" stroke="#3b1e0b" stroke-width="4"/>
          <path d="M-6 -64 Q30 -48 34 -12 L-6 -16 Z" fill="#f0dfb8" stroke="#96743c" stroke-width="1.6"/>
        </g>
      `;
    } else if (spec.type === "sacred") {
      // 聖地・王陵・識名園
      scene += `
        <path d="M0 185 Q180 142 380 165 T720 158 L720 300 L0 300 Z" fill="#2c4d35"/>
        <path d="M0 228 Q260 205 520 220 T720 212 L720 300 L0 300 Z" fill="#3a6142"/>
      `;
      if (spec.sub === "sefa") {
        scene += `
          <path d="M480 182 Q580 170 720 176 L720 215 L480 215 Z" fill="url(#sea_past)"/>
          <ellipse cx="620" cy="184" rx="44" ry="8" fill="#466b4c"/>
          <!-- 三庫理の巨岩 -->
          <path d="M180 250 L290 88 L358 140 L275 255 Z" fill="#8f8978" stroke="#47433a" stroke-width="2.5"/>
          <path d="M470 252 L348 106 L312 146 L395 255 Z" fill="#7a7465" stroke="#47433a" stroke-width="2.5"/>
          <polygon points="315,248 346,144 388,248" fill="#f7dca0" opacity="0.35"/>
        `;
      } else if (spec.sub === "garden") {
        scene += `
          <ellipse cx="385" cy="242" rx="220" ry="44" fill="#2c6878" stroke="#8ab8b0" stroke-width="2"/>
          <!-- 赤瓦御殿 -->
          <rect x="190" y="138" width="165" height="58" fill="#e8dbc2" stroke="#5e4930" stroke-width="2"/>
          <path d="M170 142 L272 104 L375 142 Z" fill="#b53726" stroke="#5e1b12" stroke-width="2"/>
          <!-- 石橋 -->
          <path d="M415 232 Q470 194 525 232 L525 246 Q470 214 415 246 Z" fill="#dcd0b4" stroke="#6e6046" stroke-width="1.8"/>
        `;
      } else {
        scene += `
          <rect x="145" y="198" width="430" height="65" fill="#e6dcc6" opacity="0.88"/>
          <path d="M165 202 L165 138 L555 138 L555 202 Z" fill="url(#wall_past)" stroke="#615239" stroke-width="2.4"/>
          <path d="M275 138 L360 96 L445 138 Z" fill="#c9baa0" stroke="#5e4f38" stroke-width="2"/>
          <path d="M332 202 V166 Q360 146 388 166 V202 Z" fill="#2a221c"/>
        `;
      }
    } else if (spec.type === "shuri") {
      // 15世紀・首里城正殿と重厚な城壁
      scene += `
        <path d="M0 198 Q180 155 360 176 T720 170 L720 300 L0 300 Z" fill="#325236"/>
        <!-- 琉球石灰岩の壮大な曲線城壁 -->
        <path d="M35 268 Q195 205 360 212 T685 256 L685 300 L35 300 Z" fill="url(#wall_past)" stroke="#5c4d35" stroke-width="2.4"/>
        <path d="M105 224 Q360 182 615 220 L615 252 Q360 220 105 252 Z" fill="#dfd2b4" stroke="#6e5c40" stroke-width="2"/>
        <!-- 朱色の首里城正殿（二層入母屋） -->
        <rect x="242" y="138" width="236" height="68" fill="#a8231d" stroke="#47100c" stroke-width="2"/>
        <rect x="274" y="102" width="172" height="42" fill="#b82920" stroke="#47100c" stroke-width="2"/>
        <!-- 屋根（二層） -->
        <path d="M214 144 Q360 120 506 144 L486 124 Q360 104 234 124 Z" fill="#7d2018" stroke="#f0c455" stroke-width="1.6"/>
        <path d="M242 108 L360 66 L478 108 Q360 94 242 108 Z" fill="#8f241c" stroke="#ffd86b" stroke-width="2"/>
        <!-- 金龍柱・唐破風 -->
        <path d="M322 140 Q360 118 398 140 Z" fill="#f2c44d" stroke="#7d2018" stroke-width="1.6"/>
        <rect x="342" y="162" width="36" height="44" fill="#2b120e" stroke="#f0c455" stroke-width="1.5"/>
        <!-- 歓会門（左）＆西のアザナ（右） -->
        <rect x="115" y="182" width="62" height="42" fill="#d8cab0" stroke="#5e4d34" stroke-width="1.8"/>
        <path d="M106 184 L146 160 L186 184 Z" fill="#992a20"/>
        <path d="M134 224 V200 Q146 190 158 200 V224 Z" fill="#2c2118"/>
      `;
    } else {
      // 海城（coastal）＆山城（mountain）の推測復元イメージ図
      const hasSea = spec.type === "coastal";
      if (hasSea) {
        scene += `<path d="M0 165 Q240 154 480 162 T720 156 L720 300 L0 300 Z" fill="url(#sea_past)"/>`;
      }
      // 山・丘陵のシルエット
      scene += `
        <path d="M-10 245 Q140 152 340 132 Q520 118 730 220 L730 300 L-10 300 Z" fill="#2e4d34"/>
        <path d="M-10 278 Q190 198 380 186 Q560 176 730 258 L730 300 L-10 300 Z" fill="#3f6642"/>
        <!-- 現存する曲線石垣（下段＋主郭） -->
        <path d="M95 250 Q235 198 375 202 Q515 206 615 244 L605 278 Q365 244 105 276 Z" fill="url(#wall_past)" stroke="#5c4e36" stroke-width="2.2"/>
        <path d="M185 204 Q355 162 525 198 L518 228 Q355 196 192 228 Z" fill="#e6dabf" stroke="#66563c" stroke-width="2"/>
        <!-- 石造アーチ門 -->
        <path d="M225 256 V228 Q242 214 259 228 V256 Z" fill="#2a2018" stroke="#f0e4c8" stroke-width="1.6"/>
        <!-- 推測復元：主郭の正殿・板葺き／赤瓦の館＆物見櫓 -->
        <rect x="278" y="130" width="154" height="52" fill="#8f3024" stroke="#471610" stroke-width="1.8"/>
        <path d="M254 134 L355 92 L456 134 Q355 120 254 134 Z" fill="#b03a28" stroke="#f2c85c" stroke-width="1.8"/>
        <rect x="336" y="146" width="38" height="36" fill="#2e1912"/>
        <!-- 物見櫓（右郭） -->
        <rect x="462" y="142" width="44" height="44" fill="#b8986c" stroke="#523e24" stroke-width="1.6"/>
        <path d="M452 144 L484 122 L516 144 Z" fill="#7d2c20"/>
        <!-- 古琉球の旗指物（平和な城の威容） -->
        <line x1="215" y1="198" x2="215" y2="152" stroke="#473018" stroke-width="2.4"/>
        <path d="M215 154 L236 160 L215 170 Z" fill="#c83e2b"/>
        <line x1="518" y1="194" x2="518" y2="150" stroke="#473018" stroke-width="2.4"/>
        <path d="M518 152 L539 158 L518 168 Z" fill="#f0b83a"/>
      `;
    }

    // 復元イメージ図のピン＆油彩ビネット枠
    scene += renderPins(spec.pastPins, true);
    scene += `<rect x="0" y="0" width="720" height="300" fill="none" stroke="rgba(245,204,98,0.45)" stroke-width="6"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" class="site-art-svg">${scene}</svg>`;
  }

  // ==================== 🌺 現在の史跡（観光・現代の沖縄風景） ====================
  function buildNowSvg(spec) {
    let scene = `
      <defs>
        <linearGradient id="sky_now" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1976c4"/>
          <stop offset="55%" stop-color="#5db8f0"/>
          <stop offset="100%" stop-color="#cbeeff"/>
        </linearGradient>
        <linearGradient id="sea_now" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1496c8"/>
          <stop offset="50%" stop-color="#28c7d4"/>
          <stop offset="100%" stop-color="#1b7ca8"/>
        </linearGradient>
        <linearGradient id="stone_now" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2ede0"/>
          <stop offset="100%" stop-color="#c2b89e"/>
        </linearGradient>
      </defs>
      <rect width="720" height="300" fill="url(#sky_now)"/>
      <!-- 沖縄の爽やかな入道雲 -->
      <g fill="#ffffff" opacity="0.88">
        <ellipse cx="145" cy="64" rx="58" ry="20"/>
        <ellipse cx="180" cy="54" rx="42" ry="22"/>
        <ellipse cx="555" cy="60" rx="64" ry="20"/>
        <ellipse cx="595" cy="48" rx="44" ry="22"/>
      </g>
    `;

    if (spec.type === "port") {
      // 現在のエメラルドブルーの沖縄・離島の海と史跡公園
      scene += `
        <path d="M0 156 Q220 148 460 154 T720 150 L720 300 L0 300 Z" fill="url(#sea_now)"/>
        <!-- サンゴ礁の浅瀬のきらめき -->
        <ellipse cx="450" cy="215" rx="185" ry="28" fill="#6ff0ea" opacity="0.34"/>
        <!-- 緑の岬と白砂ビーチ -->
        <path d="M0 205 Q150 175 295 215 Q220 265 0 278 Z" fill="#4aa654"/>
        <path d="M0 250 Q160 228 315 245 L280 285 L0 295 Z" fill="#f7ebd2"/>
        <!-- 現代の白い灯台・展望デッキ -->
        <rect x="115" y="168" width="16" height="44" rx="3" fill="#ffffff" stroke="#8aa8bf" stroke-width="1.5"/>
        <rect x="112" y="164" width="22" height="7" fill="#d94234"/>
        <path d="M165 212 H255" stroke="#8a5a32" stroke-width="5" stroke-linecap="round"/>
      `;
    } else if (spec.type === "sacred") {
      // 現在の世界遺産（斎場御嶽・玉陵・識名園）
      scene += `
        <path d="M0 172 Q220 140 460 158 T720 148 L720 300 L0 300 Z" fill="#3a8a48"/>
        <path d="M0 225 Q260 204 540 218 T720 210 L720 300 L0 300 Z" fill="#52ab58"/>
      `;
      if (spec.sub === "sefa") {
        scene += `
          <path d="M470 175 Q600 165 720 172 L720 212 L470 212 Z" fill="url(#sea_now)"/>
          <path d="M195 256 L296 95 L356 146 L278 260 Z" fill="#c7c0ae" stroke="#7d7768" stroke-width="2"/>
          <path d="M465 258 L352 114 L318 152 L398 260 Z" fill="#b3ac9a" stroke="#7d7768" stroke-width="2"/>
          <polygon points="318,255 348,150 388,255" fill="#99e8ff" opacity="0.45"/>
        `;
      } else if (spec.sub === "garden") {
        scene += `
          <ellipse cx="380" cy="245" rx="225" ry="42" fill="#2c9eb5" stroke="#a6e6e0" stroke-width="2"/>
          <rect x="195" y="144" width="155" height="52" fill="#f5ede0" stroke="#7a6850" stroke-width="1.8"/>
          <path d="M178 148 L272 112 L368 148 Z" fill="#c44432"/>
          <path d="M415 234 Q470 198 525 234 L525 248 Q470 216 415 248 Z" fill="#ece4d2" stroke="#8c7e66" stroke-width="1.8"/>
        `;
      } else {
        scene += `
          <rect x="145" y="205" width="430" height="65" fill="#f5efe2"/>
          <path d="M175 208 L175 148 L545 148 L545 208 Z" fill="url(#stone_now)" stroke="#8c826d" stroke-width="2"/>
          <path d="M285 148 L360 108 L435 148 Z" fill="#e6decb" stroke="#8c826d" stroke-width="2"/>
          <path d="M336 208 V174 Q360 156 384 174 V208 Z" fill="#4a443c"/>
        `;
      }
    } else {
      // 現在の城跡（首里・勝連・座喜味・中城・今帰仁・名護など：建物はなく美しい白い城壁と芝生・海・桜！）
      const showSea = spec.type === "coastal" || spec.type === "shuri";
      if (showSea) {
        scene += `<path d="M0 155 Q240 144 480 152 T720 146 L720 300 L0 300 Z" fill="url(#sea_now)"/>`;
      }
      // 明るい緑の芝生丘陵
      scene += `
        <path d="M-10 242 Q150 158 350 142 Q535 130 730 222 L730 300 L-10 300 Z" fill="#469e52"/>
        <path d="M-10 278 Q210 202 390 194 Q570 186 730 258 L730 300 L-10 300 Z" fill="#63bd62"/>
        <!-- 現存する白い琉球石灰岩の曲線石垣（建物なし・晴れやかな城跡！） -->
        <path d="M105 248 Q245 196 380 202 Q515 208 615 244 L605 276 Q370 242 115 274 Z" fill="url(#stone_now)" stroke="#8a7f68" stroke-width="2"/>
        <path d="M195 202 Q360 164 525 198 L518 225 Q360 195 202 225 Z" fill="#f7f2e6" stroke="#968b72" stroke-width="1.8"/>
        <!-- 石造アーチ門＆石段散策路 -->
        <path d="M235 254 V228 Q250 215 265 228 V254 Z" fill="#5e9c68" stroke="#fffdf5" stroke-width="1.8"/>
        <path d="M238 254 L218 298 L272 298 L262 254 Z" fill="#e6dfd0" opacity="0.9"/>
      `;
      // 名護・今帰仁・安慶名などは鮮やかなカンヒザクラ（寒緋桜）を添える！
      if (spec.hasSakura) {
        const trees = [[145, 206], [210, 178], [525, 186], [585, 212]];
        for (const [tx, ty] of trees) {
          scene += `
            <rect x="${tx - 4}" y="${ty}" width="8" height="28" fill="#6b4832"/>
            <circle cx="${tx}" cy="${ty - 8}" r="24" fill="#e65386" opacity="0.92"/>
            <circle cx="${tx - 15}" cy="${ty - 2}" r="16" fill="#f274a0" opacity="0.9"/>
            <circle cx="${tx + 15}" cy="${ty - 2}" r="16" fill="#d94276" opacity="0.9"/>
          `;
        }
      } else {
        // 南国のガジュマル・ハイビスカス風の彩り
        const bushes = [[145, 214], [555, 204]];
        for (const [bx, by] of bushes) {
          scene += `
            <circle cx="${bx}" cy="${by}" r="20" fill="#2c7a42"/>
            <circle cx="${bx + 14}" cy="${by + 4}" r="15" fill="#3b9452"/>
            <circle cx="${bx + 6}" cy="${by - 2}" r="3.5" fill="#ff5454"/>
            <circle cx="${bx - 6}" cy="${by + 5}" r="3.5" fill="#ff5454"/>
          `;
        }
      }
    }

    scene += renderPins(spec.nowPins, false);
    scene += `<rect x="0" y="0" width="720" height="300" fill="none" stroke="rgba(140,224,255,0.45)" stroke-width="6"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" class="site-art-svg">${scene}</svg>`;
  }

  function renderSiteArt(siteId, guide, era = "past") {
    const spec = getSiteSpec(siteId, guide);
    return {
      svgHtml: era === "past" ? buildPastSvg(spec) : buildNowSvg(spec),
      caption: era === "past" ? spec.pastNote : spec.nowNote,
      badge: era === "past" ? "🏯 推測復元イメージ図（15世紀・古琉球）" : "🌺 現在の史跡（沖縄観光風景）"
    };
  }

  return {
    getSiteSpec,
    renderSiteArt
  };
});
