/* ==========================================================
   琉球三山統一 — 4シナリオ構成・解放条件・時代別武将・歴史イベント定義
   1. 琉球三山統一（1415年・尚巴志の時代） — 初期解放
   2. 護佐丸・阿麻和利の乱（1458年・中城／勝連／首里の三つ巴） — シナリオ1クリアで解放
   3. 尚真王の時代（1495年・中央集権と先島平定） — シナリオ1クリアで解放
   4. 琉球群星大乱（全25城・英傑選択） — シナリオ1・2・3すべてクリアで解放
   ========================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RyukyuScenariosData = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SCENARIO_ORDER = ["historical", "gosamaru_amawari", "shoshin", "grand"];

  const SCENARIO_META = {
    historical: {
      id: "historical",
      number: 1,
      title: "琉球三山統一",
      subtitle: "1415年・尚巴志の時代",
      shortLabel: "シナリオ1：三山統一",
      eraBadge: "1415年 秋〜",
      startYear: 1415,
      startSeason: "秋",
      maxTurns: 29,
      defaultCam: "all",
      unlockRule: "initial",
      unlockHint: "最初からプレイ可能",
      description: "尚思紹・尚巴志の中山軍を率い、北山・南山を平定して三山統一へ。本島統一後には先島の試練も待ち受ける王道シナリオ。"
    },
    gosamaru_amawari: {
      id: "gosamaru_amawari",
      number: 2,
      title: "護佐丸・阿麻和利の乱",
      subtitle: "1458年・中城／勝連／首里の三つ巴",
      shortLabel: "シナリオ2：護佐丸・阿麻和利",
      eraBadge: "1458年 春〜",
      startYear: 1458,
      startSeason: "春",
      maxTurns: 22,
      defaultCam: "south",
      unlockRule: "clear_historical",
      unlockHint: "シナリオ1「琉球三山統一」クリアで解放",
      description: "舞台を中南部11城に凝縮！首里王府（尚泰久・鬼大城）、勝連（阿麻和利）、中城（護佐丸）の3勢力から選び、琉球最大の政変を勝ち抜け。",
      allowedPlaceIds: [
        "shuri", "naha", "urasoe", "nakagusuku", "katsuren",
        "goeku", "zakimi", "yamada", "iha", "shimazoe", "sashiki"
      ],
      extraSeaEdges: [
        ["katsuren", "sashiki"],
        ["naha", "sashiki"],
        ["katsuren", "naha"]
      ],
      keyCastleIds: ["shuri", "nakagusuku", "katsuren"]
    },
    shoshin: {
      id: "shoshin",
      number: 3,
      title: "尚真王の時代",
      subtitle: "1495年・中央集権と先島平定",
      shortLabel: "シナリオ3：尚真王の時代",
      eraBadge: "1495年 春〜",
      startYear: 1495,
      startSeason: "春",
      maxTurns: 30,
      defaultCam: "all",
      unlockRule: "clear_historical",
      unlockHint: "シナリオ1「琉球三山統一」クリアで解放",
      description: "琉球黄金時代を築いた尚真王となり、王都と海路網（10城）を舞台に中央集権を推進。宮古の仲宗根豊見親と結び、久米島・八重山・奄美の平定を目指す。",
      allowedPlaceIds: [
        "shuri", "naha", "urasoe", "nakagusuku", "nakijin",
        "unten", "kume", "miyako", "yaeyama", "amami"
      ],
      extraSeaEdges: [
        ["naha", "unten"],
        ["naha", "nakijin"],
        ["nakagusuku", "unten"],
        ["naha", "kume"],
        ["naha", "miyako"],
        ["naha", "yaeyama"],
        ["miyako", "yaeyama"],
        ["miyako", "kume"],
        ["unten", "amami"],
        ["nakijin", "amami"]
      ],
      targetIslandIds: ["kume", "miyako", "yaeyama", "amami"]
    },
    grand: {
      id: "grand",
      number: 4,
      title: "琉球群星大乱",
      subtitle: "全25城・英傑選択（全制約解放）",
      shortLabel: "シナリオ4：琉球群星大乱",
      eraBadge: "1415年 秋〜",
      startYear: 1415,
      startSeason: "秋",
      maxTurns: 48,
      defaultCam: "all",
      unlockRule: "clear_all_three",
      unlockHint: "シナリオ1・2・3すべてクリアで解放",
      description: "古琉球から幕末まで全65名の英傑が沖縄本島・離島25城に割拠！すべての制約が解放され、統一後には薩摩侵攻軍との最終決戦が待つ集大成モード。"
    }
  };

  // ==========================================================
  // シナリオ2：護佐丸・阿麻和利の乱（1458年）勢力＆武将データ
  // ==========================================================
  const S2_FACTIONS = [
    {
      id: "shuri_court",
      name: "首里王府（尚泰久）",
      shortName: "首里王府",
      rulerName: "尚泰久",
      leaderId: "shotaikyu",
      capital: "shuri",
      color: "#c83e2b",
      summary: "万国津梁の鐘を掲げる王都・首里。鬼大城の剛勇と金丸の政務で王国の秩序を守り抜く。",
      difficulty: "★☆☆ 標準",
      gold: 480,
      food: 580,
      prestige: 62,
      places: {
        shuri:    { troops: 680, defense: 78, development: 76 },
        naha:     { troops: 340, defense: 58, development: 80 },
        urasoe:   { troops: 360, defense: 64, development: 66 },
        shimazoe: { troops: 340, defense: 60, development: 60 },
        sashiki:  { troops: 320, defense: 56, development: 58 }
      },
      officers: [
        {
          id: "shotaikyu", name: "尚泰久", reading: "しょうたいきゅう", title: "第一尚氏第6代国王",
          placeId: "shuri",
          stats: { leadership: 78, valor: 64, strategy: 82, governance: 86, diplomacy: 88 },
          trait: { id: "bankoku_bell", name: "万国津梁の鐘", description: "大交易時代の気概で威信と外交を高める" },
          trump: { name: "万国津梁の響き", desc: "王の威厳と計略で戦局を引き寄せる！", kind: "universal" },
          bio: "越来王子から第6代国王に即位。「万国津梁の鐘」を鋳造し、仏教興隆と海外交易を進めた。"
        },
        {
          id: "oniufugusuku", name: "鬼大城", reading: "おにうふぐすく", title: "大城賢雄・王府猛将",
          placeId: "urasoe",
          stats: { leadership: 86, valor: 93, strategy: 68, governance: 56, diplomacy: 48 },
          trait: { id: "demon_general", name: "鬼神の剛勇", description: "野戦・突撃で圧倒的な破壊力" },
          trump: { name: "鬼神の大突撃", desc: "圧倒的な武勇で敵陣を粉砕する！", kind: "charge" },
          bio: "百度踏揚を守り抜き、阿麻和利討伐の先陣を切った古琉球屈指の豪傑。"
        },
        {
          id: "shoen", name: "金丸（のちの尚円王）", reading: "かなまる（しょうえん）", title: "御物城御鎖側（財政官）",
          placeId: "naha",
          stats: { leadership: 80, valor: 70, strategy: 86, governance: 90, diplomacy: 86 },
          trait: { id: "kanamaru_rise", name: "金丸の器量", description: "貿易と財政を統べる卓抜した実務力" },
          trump: { name: "御物城の財略", desc: "盤石の兵站と人望で戦局を制す！", kind: "universal" },
          bio: "尚泰久王に重用されて那覇の貿易・財政を司り、のちに第二尚氏王統を開く逸材。"
        },
        {
          id: "momotofumiagari", name: "百度踏揚", reading: "ももとふみあがり", title: "尚泰久王の王女",
          placeId: "shuri",
          stats: { leadership: 68, valor: 52, strategy: 84, governance: 80, diplomacy: 92 },
          trait: { id: "princess_grace", name: "王女の気品", description: "外交談判・勧降に抜群の威力を発揮" },
          trump: { name: "王女の祈りと激励", desc: "味方の士気を高め、全手に対して有利に戦う！", kind: "universal" },
          bio: "尚泰久王の王女。勝連へ輿入れしたのち、動乱の渦中で気丈に首里へ危機を伝えた。"
        }
      ]
    },
    {
      id: "katsuren_amawari",
      name: "勝連（阿麻和利）",
      shortName: "勝連軍",
      rulerName: "阿麻和利",
      leaderId: "amawari",
      capital: "katsuren",
      color: "#c48422",
      summary: "海外交易で栄える肝高の勝連。阿麻和利の奇略と水軍力で中城・首里へ挑む野心派。",
      difficulty: "★★☆ 挑戦",
      gold: 500,
      food: 560,
      prestige: 58,
      places: {
        katsuren: { troops: 740, defense: 78, development: 76 },
        goeku:    { troops: 460, defense: 62, development: 60 },
        iha:      { troops: 420, defense: 60, development: 54 }
      },
      officers: [
        {
          id: "amawari", name: "阿麻和利", reading: "あまわり", title: "勝連按司・肝高の風雲児",
          placeId: "katsuren",
          stats: { leadership: 88, valor: 86, strategy: 89, governance: 84, diplomacy: 87 },
          trait: { id: "kimutaka", name: "肝高の風雲児", description: "勝連の海商力と奇襲戦術が極めて高い" },
          trump: { name: "勝連水軍の奇襲", desc: "電光石火の奇策で敵を翻弄する！", kind: "trick" },
          bio: "前按司・茂知附を倒して勝連を治め、交易で繁栄をもたらした英雄。首里王府と覇を競う。"
        },
        {
          id: "haebaru_aji", name: "南風原按司", reading: "はえばるあじ", title: "勝連の猛将",
          placeId: "goeku",
          stats: { leadership: 80, valor: 84, strategy: 72, governance: 70, diplomacy: 68 },
          trait: { id: "katsuren_spear", name: "勝連の先鋒", description: "中城湾の海戦・陸戦で先陣を切る勇将" },
          trump: { name: "肝高の突進", desc: "勢いある突撃で敵戦線を切り裂く！", kind: "charge" },
          bio: "勝連半島一帯を支え、阿麻和利の進軍で先陣を務める実力者。"
        },
        {
          id: "katsuren_taisho", name: "肝高の海将", reading: "きむたかのかいしょう", title: "勝連水軍頭",
          placeId: "iha",
          stats: { leadership: 82, valor: 85, strategy: 76, governance: 72, diplomacy: 70 },
          trait: { id: "sea_raider", name: "中城湾の潮風", description: "海路の奇襲と機動戦に長けた勝連水軍の要" },
          trump: { name: "潮風の挟撃", desc: "海陸の連携で敵の側面を突き崩す！", kind: "trick" },
          bio: "勝連の海外交易船団と水軍を率い、中城湾の制海権を握る精鋭指揮官。"
        }
      ]
    },
    {
      id: "nakagusuku_gosamaru",
      name: "中城（護佐丸）",
      shortName: "中城軍",
      rulerName: "護佐丸",
      leaderId: "gosamaru",
      capital: "nakagusuku",
      color: "#2b7a52",
      summary: "琉球随一の築城家・護佐丸。座喜味・中城の堅城を守り抜き、阿麻和利の野望と首里の疑念を覆せ。",
      difficulty: "★★☆ 挑戦",
      gold: 460,
      food: 560,
      prestige: 60,
      places: {
        nakagusuku: { troops: 740, defense: 86, development: 72 },
        zakimi:     { troops: 460, defense: 78, development: 62 },
        yamada:     { troops: 420, defense: 66, development: 56 }
      },
      officers: [
        {
          id: "gosamaru", name: "護佐丸", reading: "ごさまる", title: "中城按司・築城の名将",
          placeId: "nakagusuku",
          stats: { leadership: 87, valor: 83, strategy: 78, governance: 82, diplomacy: 64 },
          trait: { id: "master_builder", name: "築城の名手", description: "築城と城防戦に無類の強さを誇る" },
          trump: { name: "鉄壁の石垣陣", desc: "被ダメ大幅カット＆強烈な反撃！", kind: "defend" },
          bio: "山田・座喜味・中城の名城を築いた忠臣。勝連の阿麻和利を抑える要として中城へ移った。"
        },
        {
          id: "moriharu", name: "盛春", reading: "もりはる", title: "護佐丸の嫡男",
          placeId: "zakimi",
          stats: { leadership: 80, valor: 84, strategy: 74, governance: 72, diplomacy: 66 },
          trait: { id: "young_lion", name: "中城の若獅子", description: "父と共に城を守り抜く果敢な武勇" },
          trump: { name: "若獅子の反撃", desc: "父譲りの闘志で敵の先鋒を押し返す！", kind: "charge" },
          bio: "護佐丸の長男。中城の危機にあっても父に従い、最後まで誇りを貫いた若武者。"
        },
        {
          id: "morichika", name: "盛親", reading: "もりちか", title: "護佐丸の遺児・毛氏中興",
          placeId: "yamada",
          stats: { leadership: 78, valor: 76, strategy: 80, governance: 82, diplomacy: 78 },
          trait: { id: "loyal_heir", name: "忠臣の血脈", description: "父の築城術と知略を受け継ぐ" },
          trump: { name: "中城の誇り", desc: "揺るがぬ団結で敵の猛攻を跳ね返す！", kind: "defend" },
          bio: "護佐丸の三男。中城の悲劇を生き延び、のち第二尚氏のもとで毛氏を再興した。"
        }
      ]
    }
  ];

  // ==========================================================
  // シナリオ3：尚真王の時代（1495年）勢力＆武将データ
  // ==========================================================
  const S3_CONFIG = {
    playerFaction: {
      id: "shoshin_court",
      name: "琉球王府（尚真王）",
      shortName: "王府軍",
      rulerName: "尚真王",
      leaderId: "shoshin",
      capital: "shuri",
      color: "#8c3b96",
      gold: 560,
      food: 680,
      prestige: 68,
      places: {
        shuri:      { troops: 720, defense: 82, development: 84 },
        naha:       { troops: 460, defense: 66, development: 86 },
        urasoe:     { troops: 360, defense: 64, development: 68 },
        nakagusuku: { troops: 380, defense: 74, development: 68 },
        nakijin:    { troops: 480, defense: 78, development: 62 },
        unten:      { troops: 440, defense: 62, development: 62 }
      },
      officers: [
        {
          id: "shoshin", name: "尚真王", reading: "しょうしんおう", title: "第二尚氏第3代国王",
          placeId: "shuri",
          stats: { leadership: 86, valor: 70, strategy: 86, governance: 94, diplomacy: 90 },
          trait: { id: "golden_king", name: "中央集権の祖", description: "拠点収入と威信の伸びが抜群" },
          trump: { name: "王府の威光", desc: "統率と威光で敵軍を圧倒する！", kind: "universal" },
          bio: "按司の首里集居と制度整備を成し遂げ、琉球王国の黄金時代を築いた名君。"
        },
        {
          id: "ogiyaka", name: "オギヤカ（宇喜也嘉）", reading: "おぎやか", title: "王母・宮廷の女傑",
          placeId: "shuri",
          stats: { leadership: 68, valor: 44, strategy: 92, governance: 90, diplomacy: 88 },
          trait: { id: "queen_regent", name: "宮廷の女傑", description: "開発と調略に抜群の強さ" },
          trump: { name: "宮廷の妙計", desc: "鋭い知略で敵の守りを一気に崩す！", kind: "trick" },
          bio: "尚円王妃にして尚真王の母。卓越した政治手腕で第二尚氏の黄金期を支えた。"
        },
        {
          id: "kikoe_okimi", name: "聞得大君（月清）", reading: "きこえおおきみ", title: "初代・最高神女",
          placeId: "urasoe",
          stats: { leadership: 64, valor: 40, strategy: 86, governance: 82, diplomacy: 93 },
          trait: { id: "high_priestess", name: "御嶽の祈り", description: "王国の精神的支柱・外交と民心掌握の要" },
          trump: { name: "斎場御嶽の神託", desc: "神女の祈りで味方の士気を極限まで高める！", kind: "universal" },
          bio: "尚真王の妹。初代聞得大君として神女組織を束ね、離島との精神的結びつきを強めた。"
        },
        {
          id: "shoshoi", name: "尚韶威", reading: "しょうしょうい", title: "北山監守（今帰仁王子）",
          placeId: "nakijin",
          stats: { leadership: 84, valor: 82, strategy: 80, governance: 82, diplomacy: 76 },
          trait: { id: "northern_warden", name: "北山監守", description: "今帰仁を拠点に奄美・北方の海を制す" },
          trump: { name: "北山監守の号令", desc: "鍛え上げた北方の精鋭で一気に押し切る！", kind: "charge" },
          bio: "尚真王の三男。今帰仁城の監守として北方を治め、奄美・海上の守りを固めた。"
        },
        {
          id: "osato_aji", name: "大里按司", reading: "おおざとあじ", title: "先島遠征・総大将",
          placeId: "naha",
          stats: { leadership: 85, valor: 86, strategy: 78, governance: 74, diplomacy: 72 },
          trait: { id: "expedition_commander", name: "遠征の大将", description: "那覇津から離島への渡海作戦に優れる" },
          trump: { name: "王府水軍の大進撃", desc: "大船団の勢いで敵陣を突き崩す！", kind: "charge" },
          bio: "1500年の八重山遠征で王府軍の総大将を務めた歴戦の指揮官。"
        }
      ]
    },
    rivalFactions: [
      {
        id: "miyako_ally",
        name: "宮古（仲宗根豊見親）",
        shortName: "宮古・仲宗根",
        rulerName: "仲宗根豊見親",
        capital: "miyako",
        color: "#1b7a8c",
        isNeutralRegional: true,
        initialTrust: 68,
        gold: 420,
        food: 520,
        prestige: 56,
        places: {
          miyako: { troops: 880, defense: 74, development: 66 }
        },
        officers: [
          {
            id: "nakasone", name: "仲宗根豊見親", reading: "なかそねとぅゆみゃ", title: "宮古の智将・海将",
            placeId: "miyako",
            stats: { leadership: 88, valor: 84, strategy: 84, governance: 85, diplomacy: 82 },
            trait: { id: "miyako_admiral", name: "宮古の海将", description: "海路戦と内政に優れた宮古の英雄" },
            trump: { name: "漲水の水軍陣", desc: "堅実な水軍陣形で敵を封じ込める！", kind: "defend" },
            bio: "宮古島をまとめ上げ、尚真王の八重山遠征でも水先案内と先鋒を担った英傑。"
          }
        ]
      },
      {
        id: "yaeyama_rebel",
        name: "八重山（オヤケアカハチ）",
        shortName: "八重山軍",
        rulerName: "オヤケアカハチ",
        capital: "yaeyama",
        color: "#8a1538",
        gold: 460,
        food: 560,
        prestige: 60,
        places: {
          yaeyama: { troops: 1450, defense: 84, development: 64 }
        },
        officers: [
          {
            id: "oyake_akahachi", name: "オヤケアカハチ", reading: "おやけあかはち", title: "八重山の解放者",
            placeId: "yaeyama",
            stats: { leadership: 92, valor: 94, strategy: 84, governance: 78, diplomacy: 76 },
            trait: { id: "yaeyama_liberator", name: "八重山の誇り", description: "重い貢納から民を解放するため立ち上がった不屈の英雄" },
            trump: { name: "八重山の誇り・解放の烈火", desc: "島の民を守る不屈の気迫で敵陣を押し返す！", kind: "universal" },
            bio: "石垣島・大浜を拠点に、王府への貢納を拒んで八重山の独立を掲げた英雄。"
          },
          {
            id: "nagata_ufuya", name: "長田大主", reading: "ながたうふしゅ", title: "石垣の智将",
            placeId: "yaeyama",
            stats: { leadership: 82, valor: 76, strategy: 90, governance: 86, diplomacy: 88 },
            trait: { id: "yaeyama_counsel", name: "八重山の知恵袋", description: "先島の地理と外交に通じた名参謀" },
            trump: { name: "八重山の風読み", desc: "潮目と風を読み切り敵を翻弄する！", kind: "trick" },
            bio: "石垣島の実力者。アカハチと対立して王府への帰順を選び、遠征軍を導いた智将。"
          }
        ]
      },
      {
        id: "kume_aji",
        name: "久米島（宇江城按司）",
        shortName: "久米島勢",
        rulerName: "久米仲城按司",
        capital: "kume",
        color: "#2c8276",
        gold: 380,
        food: 460,
        prestige: 52,
        places: {
          kume: { troops: 860, defense: 78, development: 56 }
        },
        officers: [
          {
            id: "kume_nakagusuku", name: "久米仲城按司", reading: "くめなかぐすくあじ", title: "宇江城の城主",
            placeId: "kume",
            stats: { leadership: 82, valor: 84, strategy: 76, governance: 74, diplomacy: 72 },
            trait: { id: "high_peak", name: "山頂の猛将", description: "標高310mの要害で粘り強く戦う" },
            trump: { name: "久米島の逆落とし", desc: "高所から一気に敵陣へ駆け下る！", kind: "charge" },
            bio: "久米島最高峰の宇江城を拠点とし、西海路の要衝を守った按司。"
          }
        ]
      },
      {
        id: "amami_chief",
        name: "奄美大島（北方諸島）",
        shortName: "奄美勢",
        rulerName: "奄美大親",
        capital: "amami",
        color: "#3d5a80",
        gold: 400,
        food: 480,
        prestige: 54,
        places: {
          amami: { troops: 960, defense: 76, development: 58 }
        },
        officers: [
          {
            id: "amami_ufuya", name: "奄美大親", reading: "あまみうふや", title: "奄美の豪族",
            placeId: "amami",
            stats: { leadership: 84, valor: 86, strategy: 78, governance: 78, diplomacy: 72 },
            trait: { id: "amami_defender", name: "黒潮の防人", description: "北方諸島の荒海と山野を熟知した勇将" },
            trump: { name: "奄美島民の決起", desc: "郷土を守る気迫で敵の先鋒を押し返す！", kind: "defend" },
            bio: "奄美大島を治める有力豪族。王府の北方進出に対して独自の自治を主張する。"
          }
        ]
      }
    ]
  };

  // ==========================================================
  // 歴史イベント定義（シナリオ2・シナリオ3・シナリオ1/4追加イベント）
  // ==========================================================
  function getScenarioScheduledEvents(state) {
    const mode = state.mode;
    const t = state.turn;
    const pf = state.playerFactionId || state.playerFaction || "chuzan";
    const done = state.triggeredEvents || {};

    // --- シナリオ2：護佐丸・阿麻和利の乱 ---
    if (mode === "gosamaru_amawari") {
      if (t === 2 && !done.ev_s2_momoto) {
        return {
          id: "ev_s2_momoto",
          title: "百度踏揚の輿入れ — 政略と警戒",
          speakerId: pf === "katsuren_amawari" ? "amawari" : "momotofumiagari",
          speakerName: pf === "katsuren_amawari" ? "阿麻和利" : "百度踏揚",
          speakerRole: pf === "katsuren_amawari" ? "勝連按司" : "尚泰久の王女",
          body: "首里王府と勝連の緊張を和らげるため、尚泰久王の王女・百度踏揚の輿入れが話題となっている。華やかな祝宴の陰で、中城・勝連・首里それぞれの思惑が交錯する。",
          note: "史実では尚泰久が阿麻和利を懐柔するため百度踏揚を嫁がせ、鬼大城を護衛に付けました。",
          choices: [
            {
              label: "祝宴を開いて威信と交易を広げる（威信+10・資金+180）",
              effect: { prestige: 10, gold: 180, log: "百度踏揚の輿入れの祝宴が広まり、威信と交易益が高まった！" }
            },
            {
              label: "祝宴の裏で密偵を放ち軍備を整える（兵糧+220・本拠兵+180）",
              effect: { food: 220, capitalTroops: 180, log: "政略婚の裏で静かに軍備を整え、決戦への備えを固めた！" }
            }
          ]
        };
      }
      if (t === 4 && !done.ev_s2_bankoku) {
        return {
          id: "ev_s2_bankoku",
          title: "万国津梁の鐘 — 大交易時代の気概",
          speakerId: "shotaikyu",
          speakerName: "尚泰久",
          speakerRole: "第一尚氏第6代国王",
          body: "「琉球国は南海の勝地にして、三韓の秀を集め、大明を以て輔車となし、日域を以て唇歯となす」—— 首里城正殿に掲げる『万国津梁の鐘』の鋳造が進み、島中に大交易の熱気が満ちている。",
          note: "1458年に鋳造された万国津梁の鐘は、琉球がアジア諸国を結ぶ架け橋であることを高らかに謳っています。",
          choices: [
            {
              label: "海外商船を招き、交易路を拡充する（資金+240・全自領の発展+8）",
              effect: { gold: 240, allOwnedDev: 8, log: "万国津梁の気運に乗り、全自領の交易と発展が大きく進んだ！" }
            },
            {
              label: "鐘の威光を掲げて兵を募る（威信+8・本拠兵+240）",
              effect: { prestige: 8, capitalTroops: 240, log: "大交易時代の誇りに呼応し、志願兵が本拠へ集結した！" }
            }
          ]
        };
      }
      if (t === 6 && !done.ev_s2_slander) {
        return {
          id: "ev_s2_slander",
          title: "阿麻和利の讒言 — 中城謀反の報せ",
          speakerId: pf === "nakagusuku_gosamaru" ? "gosamaru" : "amawari",
          speakerName: pf === "nakagusuku_gosamaru" ? "護佐丸" : "阿麻和利",
          speakerRole: pf === "nakagusuku_gosamaru" ? "中城按司" : "勝連按司",
          body: "「中城の護佐丸が兵を鍛え、首里へ反旗を翻す企てあり！」—— 勝連から首里へ衝撃の急報が走った。中城・勝連・首里の三つ巴は、いよいよ後戻りできぬ決戦の局面へ突入する。",
          note: "1458年8月、阿麻和利の讒言を受けた王府軍が中城城を包囲し、護佐丸は王への忠誠を貫いて自害したと伝わります。",
          choices: [
            {
              label: "先手を打って全軍の士気を鼓舞する（本拠兵+260・兵糧+200）",
              effect: { capitalTroops: 260, food: 200, log: "讒言の嵐の中、先手を打って軍勢を鼓舞し決戦態勢を敷いた！" }
            },
            {
              label: "流言を逆手に取り、敵陣の結束を揺さぶる（敵全城の城防-8・資金+150）",
              effect: { enemyDefDelta: -8, gold: 150, log: "巧みな情報戦で敵方の猜疑心を煽り、城防を揺るがせた！" }
            }
          ]
        };
      }
      if (t === 9 && !done.ev_s2_night_raid) {
        return {
          id: "ev_s2_night_raid",
          title: "鬼大城の夜襲と松明（たいまつ）の計",
          speakerId: "oniufugusuku",
          speakerName: "鬼大城",
          speakerRole: "大城賢雄",
          body: "漆黒の夜、中城湾の丘陵に無数の松明が揺らめく。敵の目を欺く奇襲か、あるいは鉄壁の迎撃か—— 名将たちの知略と武勇が夜の戦場で火花を散らす！",
          note: "伝承では、鬼大城が松明を掲げた奇襲と百度踏揚の救出劇で勝連勢を打ち破ったと語られています。",
          choices: [
            {
              label: "夜陰の奇襲を敢行し、敵の兵站を叩く（敵全城の兵-120・威信+8）",
              effect: { enemyTroopsDelta: -120, prestige: 8, log: "松明の計が見事に決まり、敵陣に大きな動揺を与えた！" }
            },
            {
              label: "石垣の守りを固め、反撃の好機を待つ（全自領の城防+8・兵糧+240）",
              effect: { allOwnedDef: 8, food: 240, log: "夜襲に備えて全城の防備を固め、万全の迎撃態勢を築いた！" }
            }
          ]
        };
      }
      if (t === 13 && !done.ev_s2_buddhism) {
        return {
          id: "ev_s2_buddhism",
          title: "名刹建立と民心の安寧",
          speakerId: "shoen",
          speakerName: "金丸",
          speakerRole: "御物城御鎖側",
          body: "戦乱が長引く中、民の心を鎮めるため寺院の建立と市場の整備が提言された。戦費を投じてでも民心を得るか、それとも目前の決戦に資力を集中するか。",
          note: "尚泰久王の時代には広厳寺・普門寺・天龍寺などの名刹が建立され、琉球の文化が花開きました。",
          choices: [
            {
              label: "民の安寧を重んじ、市場と寺を整える（威信+12・全自領の発展+10・資金+180）",
              effect: { prestige: 12, allOwnedDev: 10, gold: 180, log: "民心が大いに安定し、領内の生産と商いが活気づいた！" }
            },
            {
              label: "今は決戦の時！総動員で一気に決着をつける（本拠兵+320・兵糧+260）",
              effect: { capitalTroops: 320, food: 260, log: "決戦に向けて兵と兵糧を集結させ、最終攻勢の構えを整えた！" }
            }
          ]
        };
      }
    }

    // --- シナリオ3：尚真王の時代 ---
    if (mode === "shoshin") {
      if (t === 2 && !done.ev_s3_centralize) {
        return {
          id: "ev_s3_centralize",
          title: "按司の首里集居令と刀狩り",
          speakerId: "shoshin",
          speakerName: "尚真王",
          speakerRole: "第二尚氏第3代国王",
          body: "「各地の按司を首里へ集め、武器を王府の蔵に納めよ。内乱の火種を絶ち、万世の平和と強固な王権を築くのだ！」—— 尚真王による歴史的な中央集権改革が始まった。",
          note: "尚真王は按司の首里集住・武器の没収（刀狩り）・冠位制度の整備を行い、琉球王国の黄金時代を確立しました。",
          choices: [
            {
              label: "中央集権を断行し、王府の財政基盤を固める（威信+12・資金+280・全自領の発展+8）",
              effect: { prestige: 12, gold: 280, allOwnedDev: 8, log: "按司の首里集居令が成功！王府の威信と財力が飛躍的に高まった！" }
            },
            {
              label: "集めた武器と兵を王府水軍へ再編する（本拠兵+300・兵糧+260）",
              effect: { capitalTroops: 300, food: 260, log: "武器と兵を王府の常備水軍へ再編し、離島遠征の戦力を整えた！" }
            }
          ]
        };
      }
      if (t === 4 && !done.ev_s3_kikoe) {
        return {
          id: "ev_s3_kikoe",
          title: "初代・聞得大君の任命と斎場御嶽",
          speakerId: "kikoe_okimi",
          speakerName: "聞得大君（月清）",
          speakerRole: "初代・最高神女",
          body: "尚真王の妹・月清が初代「聞得大君」に任じられ、斎場御嶽で厳かな祈りが捧げられた。神女組織の統合は、本島のみならず久米島・宮古・八重山・奄美の人々の心をも王府へ結びつける。",
          note: "聞得大君を頂点とするノロ制度は、武力だけでなく精神的な絆で琉球王国全土を一つにしました。",
          choices: [
            {
              label: "離島へ使者と神女を遣わし、帰順を呼びかける（威信+10・宮古友好+25・資金+160）",
              effect: { prestige: 10, miyakoTrust: 25, gold: 160, log: "聞得大君の祈りが海を越えて届き、離島の民心が王府へ傾いた！" }
            },
            {
              label: "渡海安全の祈願を行い、遠征軍を鼓舞する（全自領の城防+6・本拠兵+240）",
              effect: { allOwnedDef: 6, capitalTroops: 240, log: "航海安全の神託を得て、王府水軍の士気が大いに高まった！" }
            }
          ]
        };
      }
      if (t === 5 && !done.ev_s3_nakasone && state.places.miyako && state.places.miyako.owner !== pf) {
        return {
          id: "ev_s3_nakasone",
          title: "宮古・仲宗根豊見親の来貢",
          speakerId: "nakasone",
          speakerName: "仲宗根豊見親",
          speakerRole: "宮古の英傑",
          body: "「尚真王の徳望、宮古の海まで届いております。八重山の乱を鎮めるため、この仲宗根豊見親、宮古の水軍ごと王府へ帰順いたしましょう！」—— 宮古の英雄が首里へ名宝を携えて来貢した。",
          note: "史実でも仲宗根豊見親は尚真王へ忠誠を誓い、1500年のオヤケアカハチ討伐で王府軍の先導役を務めました。",
          choices: [
            {
              label: "厚く礼遇し、宮古を王府へ迎え入れる（宮古島が即座に自領化・仲宗根豊見親が仲間入り！）",
              effect: { annexMiyako: true, prestige: 12, log: "仲宗根豊見親が王府へ帰順！宮古島（漲水グスク）と宮古水軍が味方に加わった！" }
            },
            {
              label: "自治を尊重しつつ、莫大な軍資金と兵糧の支援を受ける（資金+350・兵糧+350・宮古友好+20）",
              effect: { gold: 350, food: 350, miyakoTrust: 20, log: "宮古との友好を深め、遠征に向けた潤沢な軍資と兵糧を得た！" }
            }
          ]
        };
      }
      if (t === 8 && !done.ev_s3_tamaudun) {
        return {
          id: "ev_s3_tamaudun",
          title: "白亜の王陵「玉陵」造営なる",
          speakerId: "ogiyaka",
          speakerName: "オギヤカ",
          speakerRole: "王母",
          body: "首里城のすぐ傍らに、第二尚氏歴代国王が眠る壮麗な石造王陵「玉陵（たまうどぅん）」が完成した。白き琉球石灰岩の輝きが、王統の永遠と威厳を島々へ示している。",
          note: "1501年に尚真王が父・尚円王を改葬するために築いた玉陵は、現在も世界遺産として首里に残っています。",
          choices: [
            {
              label: "玉陵碑文を刻み、王統の威信を内外に示す（威信+15・全自領の城防+8）",
              effect: { prestige: 15, allOwnedDef: 8, log: "玉陵の威光が王国全土に響き、威信と城防が大きく向上した！" }
            },
            {
              label: "築城の石工たちを港湾と城の整備へ回す（資金+260・全自領の発展+8）",
              effect: { gold: 260, allOwnedDev: 8, log: "熟練の石工たちが各地の城と港を整え、国力がさらに充実した！" }
            }
          ]
        };
      }
      if (t === 10 && !done.ev_s3_yaeyama_council && state.places.yaeyama && state.places.yaeyama.owner !== pf) {
        return {
          id: "ev_s3_yaeyama_council",
          title: "八重山遠征の軍議と長田大主の密書",
          speakerId: "osato_aji",
          speakerName: "大里按司",
          speakerRole: "先島遠征・総大将",
          body: "「王よ、石垣島の智将・長田大主より密書が届きました。オヤケアカハチの守りは堅固なれど、内応と海路の案内を引き受けるとのこと！」—— 八重山平定の好機が訪れた。",
          note: "1500年の「オヤケアカハチの乱」では、長田大主や仲宗根豊見親の協力が王府軍勝利の決め手となりました。",
          choices: [
            {
              label: "長田大主の密書に応じ、八重山の防備を崩す（八重山の城防-14・八重山の兵-220）",
              effect: { weakenYaeyama: true, log: "長田大主の内応が成功！八重山の防備に大きな綻びが生じた！" }
            },
            {
              label: "大船団の兵站を徹底し、正面決戦に備える（本拠兵+320・兵糧+340）",
              effect: { capitalTroops: 320, food: 340, log: "那覇津に大船団と兵糧を集結させ、八重山遠征の態勢を整えた！" }
            }
          ]
        };
      }
      if (t === 14 && !done.ev_s3_momoura) {
        return {
          id: "ev_s3_momoura",
          title: "百浦添（ももうらそえ）の黄金時代",
          speakerId: "shoshin",
          speakerName: "尚真王",
          speakerRole: "第二尚氏第3代国王",
          body: "首里城正殿「百浦添御殿」の整備に加え、円覚寺・園比屋武御嶽石門が完成し、琉球王国はかつてない文化と繁栄の頂点を迎えている。",
          note: "「百浦添」とは「あらゆる浦々（島々）を支配し、恵みをもたらす」という意味を持つ首里城正殿の古称です。",
          choices: [
            {
              label: "黄金時代の財力で離島平定を完遂する（資金+360・兵糧+360・威信+10）",
              effect: { gold: 360, food: 360, prestige: 10, log: "百浦添の繁栄が王府を満たし、潤沢な軍資と威信がもたらされた！" }
            },
            {
              label: "全軍に恩賞を配り、最終遠征へ送り出す（全自領の兵+100）",
              effect: { allOwnedTroops: 100, log: "王の恩賞に全軍が奮い立ち、各地の兵力が増強された！" }
            }
          ]
        };
      }
    }

    // --- シナリオ1・4 追加の歴史イベント ---
    if (mode === "historical" || mode === "grand") {
      if (t === 7 && !done.ev_extra_ryutan && state.places.shuri?.owner === pf) {
        return {
          id: "ev_extra_ryutan",
          title: "龍潭（りゅうたん）の開削と王都の美",
          speakerId: "kaiki",
          speakerName: "懐機",
          speakerRole: "王相・名参謀",
          body: "首里城の北側に大きな池「龍潭」を掘り、安国山に花木を植える造園計画が持ち上がった。明の冊封使をもてなす王都の象徴となるだろう。",
          note: "1427年に王相・懐機が整備した龍潭と安国山の碑文（安国山樹花木之記）は、首里城の歴史を伝える貴重な史跡です。",
          choices: [
            {
              label: "龍潭を整備して王都の威信を高める（資金-80・威信+12・首里発展+14）",
              effect: { gold: -80, prestige: 12, shuriDev: 14, log: "龍潭が完成！首里城の威信と発展が大きく向上した！" }
            },
            {
              label: "今は戦費を優先し、城の守りに回す（資金+120・首里城防+6）",
              effect: { gold: 120, shuriDef: 6, log: "造園は先送りとし、首里の守備と軍資金を蓄えた。" }
            }
          ]
        };
      }
      if (t === 11 && !done.ev_extra_kume36) {
        return {
          id: "ev_extra_kume36",
          title: "久米三十六姓の献策 — 大海原の航海術",
          speakerId: "kaiki",
          speakerName: "懐機",
          speakerRole: "外交参謀",
          body: "那覇の久米村に暮らす福建渡来の職人・通事たちが、最新の羅針盤と造船術・外交文書の知恵を献上したいと申し出てきた。",
          note: "久米三十六姓は琉球の進貢貿易・造船・外交文書作成を支え、大交易時代の原動力となりました。",
          choices: [
            {
              label: "交易船を新造し、海外の富を呼び込む（資金+260・兵糧+180）",
              effect: { gold: 260, food: 180, log: "久米村の造船・航海術により、交易収入が大きく潤った！" }
            },
            {
              label: "外交文書と諜報網を整え、敵の隙を突く（威信+8・本拠兵+200）",
              effect: { prestige: 8, capitalTroops: 200, log: "久米村の知恵を活かし、外交威信と戦力を高めた！" }
            }
          ]
        };
      }
      if (t === 16 && !done.ev_extra_sakura) {
        const grandLead = Object.values(state.officers || {}).find((o) => o.faction === pf && o.active && o.isGrandLord) || Object.values(state.officers || {}).find((o) => o.faction === pf && o.active);
        return {
          id: "ev_extra_sakura",
          title: "やんばるの寒緋桜（かんひざくら）",
          speakerId: state.mode === "grand" ? (grandLead?.id || "hashi") : "hashi",
          speakerName: state.mode === "grand" ? (grandLead?.name || "総大将") : "尚巴志",
          speakerRole: state.mode === "grand" ? (grandLead?.title || "総大将") : "総大将",
          body: "早春のやんばるに濃い桃色の寒緋桜が咲き誇り、長い戦いに疲れた兵と民の心を和ませている。花見の宴で労をねぎらえば、次なる戦への英気が湧くはずだ。",
          note: "今帰仁城跡や名護城跡は、今も日本一早く咲く寒緋桜の名所として親しまれています。",
          choices: [
            {
              label: "兵と民をねぎらい、士気を一新する（全自領の兵+70・兵糧+220）",
              effect: { allOwnedTroops: 70, food: 220, log: "寒緋桜の下で英気を養い、全軍の兵と士気がみなぎった！" }
            },
            {
              label: "春の市を開き、各地の商いを促す（資金+240・威信+6）",
              effect: { gold: 240, prestige: 6, log: "花見の市が賑わい、軍資金と威信が増した！" }
            }
          ]
        };
      }
    }

    return null;
  }

  // ==========================================================
  // エンディング定義（シナリオ2・シナリオ3）
  // ==========================================================
  const SCENARIO_ENDINGS = {
    ED_S2_SHURI: {
      id: "ED_S2_SHURI",
      title: "万国津梁の王都 — 尚泰久、動乱を鎮む",
      tag: "シナリオ2 クリア ／ 首里王府の勝利",
      summary: "中城・勝連の激動を乗り越え、首里王府は中南部の全要衝を掌握した。万国津梁の鐘の響きとともに、大交易時代の琉球はさらなる繁栄へと歩み出す。",
      historicalNote: "史実の1458年、護佐丸・阿麻和利の乱を乗り切った尚泰久王は、琉球の海外交易と仏教文化を大きく花開かせました。",
      isVictory: true
    },
    ED_S2_KATSUREN: {
      id: "ED_S2_KATSUREN",
      title: "肝高（きむたか）の覇王 — 阿麻和利、首里に立つ",
      tag: "シナリオ2 クリア ／ 勝連の勝利",
      summary: "中城の堅城を抜き、ついに首里城を制した阿麻和利。勝連の海商力と革新の気風が琉球の新たな時代を切り拓き、肝高の名は南海の果てまで轟いた！",
      historicalNote: "勝連の組踊や『おもろさうし』では、阿麻和利は今も民に豊かさをもたらした英雄「肝高の阿麻和利」として讃えられています。",
      isVictory: true
    },
    ED_S2_NAKAGUSUKU: {
      id: "ED_S2_NAKAGUSUKU",
      title: "鉄壁の忠臣 — 護佐丸、乱世を平定す",
      tag: "シナリオ2 クリア ／ 中城の勝利",
      summary: "讒言の嵐を撥ね退け、勝連の野望を砕いた名将・護佐丸。盤石の石垣と揺るがぬ信義のもと、中南部はついに確かな平和を取り戻した！",
      historicalNote: "護佐丸が築いた座喜味城跡・中城城跡は、今も世界遺産として琉球築城術の最高峰を伝えています。",
      isVictory: true
    },
    ED_S2_DEFEAT: {
      id: "ED_S2_DEFEAT",
      title: "中南部の落日 — 本拠陥落",
      tag: "シナリオ2 敗北",
      summary: "本拠を失い、三つ巴の戦いに敗れた。石垣の守りと先手の一撃、歴史イベントの選択を活かして再挑戦しよう！",
      historicalNote: "護佐丸・阿麻和利の乱は、情報戦・城防戦・水軍の機動力が勝敗を分けた琉球史屈指の激動でした。",
      isVictory: false
    },
    ED_S2_TIMEOUT: {
      id: "ED_S2_TIMEOUT",
      title: "決着つかず — 期限到来",
      tag: "シナリオ2 時間切れ",
      summary: "期限までに首里・中城・勝連の3大拠点を統一することができなかった。主力を集中し、一気に勝負を決めてみよう！",
      historicalNote: "1458年の政変はわずか数か月のうちに電撃的に決着しました。",
      isVictory: false
    },
    ED_S3_WIN: {
      id: "ED_S3_WIN",
      title: "百浦添（ももうらそえ）の栄光 — 琉球王国の黄金時代",
      tag: "シナリオ3 クリア ／ 尚真王の偉業",
      summary: "久米島・宮古島・八重山・奄美大島のすべてが王府の威光のもと一つに結ばれた！中央集権と海上ネットワークが完成し、尚真王の治世は琉球史上最高の黄金時代として語り継がれる。",
      historicalNote: "尚真王の50年に及ぶ治世（1477〜1526年）は、玉陵・園比屋武御嶽石門・円覚寺が造営され、先島から奄美まで琉球王国の版図が確立した黄金時代でした。",
      isVictory: true
    },
    ED_S3_DEFEAT: {
      id: "ED_S3_DEFEAT",
      title: "王都の危機 — 首里陥落",
      tag: "シナリオ3 敗北",
      summary: "王都・首里城を失い、中央集権の夢は道半ばで途絶えた。宮古の仲宗根豊見親との連携と本島防衛を固めて再挑戦しよう！",
      historicalNote: "尚真王は王府の体制を固めたうえで、宮古・石垣の協力者を得て先島平定を成し遂げました。",
      isVictory: false
    },
    ED_S3_TIMEOUT: {
      id: "ED_S3_TIMEOUT",
      title: "海原の彼方へ — 期限到来",
      tag: "シナリオ3 時間切れ",
      summary: "期限までに4離島（久米島・宮古島・八重山・奄美大島）の平定を完了できなかった。仲宗根豊見親の帰順や長田大主の内応を活かして再挑戦しよう！",
      historicalNote: "1500年の八重山遠征では、46隻の大船団と3,000名の兵が那覇津から出撃したと伝わります。",
      isVictory: false
    }
  };

  // ==================== 📜 シナリオ別・史料が伝える琉球史年表 ====================
  const SCENARIO_TIMELINES = {
    gosamaru_amawari: [
      { dateLabel: "1453年", label: "志魯・布里の乱", badge: "後世の史書", cls: "ev-later", claim: "第一尚氏第5代・尚金福王の没後、首里城で王位継承争いが発生し城内が焼失。尚泰久が第6代国王となる。" },
      { dateLabel: "1456年頃", label: "護佐丸の中城城移封", badge: "後世の史書", cls: "ev-later", claim: "王府の命により名将・護佐丸が座喜味から中城グスクへ移り、勝連の阿麻和利に備えて壮大な石垣を完成させる。" },
      { dateLabel: "1458年6月", label: "『万国津梁の鐘』鋳造", badge: "同時代記録", cls: "ev-contemporary", claim: "尚泰久王が首里城正殿に掛ける梵鐘を鋳造。「舟楫をもって万国の津梁となす」と海洋交易国家の誇りを刻む。" },
      { dateLabel: "1458年8月", label: "護佐丸・阿麻和利の乱（護佐丸の変）", badge: "後世の史書", cls: "ev-later", claim: "阿麻和利の讒言を受けた王府軍が中城城を包囲。護佐丸は王府への忠義を貫き、戦わずして自害したと伝わる。" },
      { dateLabel: "1458年8〜9月", label: "勝連攻めと阿麻和利の滅亡", badge: "後世の史書", cls: "ev-later", claim: "王女・百度踏揚と鬼大城（夏居数）が勝連から脱出して異変を急報。王府軍が勝連城を攻略し阿麻和利は敗死した。" },
      { dateLabel: "1460年", label: "尚泰久王崩御・尚徳王即位", badge: "同時代記録", cls: "ev-contemporary", claim: "尚泰久王が没し、若き尚徳王が即位。喜界島遠征など強硬策を進める一方、財政官・金丸（のちの尚円王）との対立が深まる。" },
      { dateLabel: "1469年", label: "クーデターと第二尚氏王統の誕生", badge: "後世の史書", cls: "ev-later", claim: "尚徳王の死を機に重臣らが金丸を推戴し、尚円王として即位。以後400年以上続く第二尚氏王統が開かれた。" }
    ],
    shoshin: [
      { dateLabel: "1477年", label: "尚真王即位（母・オギヤカの摂政）", badge: "後世の史書", cls: "ev-later", claim: "わずか12歳で尚真王が第二尚氏第3代国王に即位。母・オギヤカ（宇喜也嘉）が後見し王権基盤を固める。" },
      { dateLabel: "1490年頃", label: "按司の首里集居と中央集権", badge: "同時代記録", cls: "ev-contemporary", claim: "各地の按司（領主）を首里城下に集め、武器を収公し、ハチマチ（冠）による位階制度と間切の行政網を整備。" },
      { dateLabel: "1500年", label: "オヤケアカハチの乱と先島平定", badge: "同時代記録", cls: "ev-contemporary", claim: "八重山でオヤケアカハチが蜂起。王府軍は大里按司らを総大将とし、宮古の仲宗根豊見親の水先案内で46隻・3,000名を派遣し平定。" },
      { dateLabel: "1501年", label: "玉陵（たまうどぅん）築造", badge: "同時代記録", cls: "ev-contemporary", claim: "父・尚円王を改葬するため首里に壮大な王陵「玉陵」を建造。現在も世界遺産として残る。" },
      { dateLabel: "1509年", label: "『百浦添欄干之銘』建立", badge: "同時代記録", cls: "ev-contemporary", claim: "尚真王の治世を讃える石碑を首里城に建立。中央集権・海外交易・仏教振興・祭政一致（聞得大君）の完成を記す。" },
      { dateLabel: "1519年", label: "園比屋武御嶽石門の建立", badge: "同時代記録", cls: "ev-contemporary", claim: "国王が出御や渡海の際に道中安全を祈願する聖地・園比屋武御嶽石門を建造（現・世界遺産）。" },
      { dateLabel: "1522年", label: "与那国島・鬼虎征伐と先島統治確立", badge: "後世の史書", cls: "ev-later", claim: "宮古の仲宗根豊見親が与那国島を平定し、奄美から与那国まで広大な琉球王国の版図が確立した。" }
    ],
    grand: [
      { dateLabel: "1429年", label: "尚巴志による琉球三山統一", badge: "後世の史書", cls: "ev-later", claim: "中山・北山・南山の三山が統一され、首里を王都とする琉球王国が成立。明・東南アジア・日本・朝鮮を結ぶ大交易時代へ。" },
      { dateLabel: "1458年", label: "万国津梁の鐘と護佐丸・阿麻和利の乱", badge: "同時代記録", cls: "ev-contemporary", claim: "首里城に『万国津梁の鐘』が掲げられた同年、中城の護佐丸と勝連の阿麻和利が激突し第一尚氏の転機となる。" },
      { dateLabel: "1500〜1509年", label: "尚真王の黄金時代と先島平定", badge: "同時代記録", cls: "ev-contemporary", claim: "オヤケアカハチの乱を経て先島諸島を統合。按司の首里集居・玉陵築造・聞得大君制度により古琉球の最盛期を迎える。" },
      { dateLabel: "1609年（慶長14年）", label: "薩摩藩による琉球侵攻", badge: "同時代記録", cls: "ev-contemporary", claim: "薩摩藩・島津家久が樺山久高・平田増宗ら約3,000名の軍勢と鉄砲隊を派遣。奄美大島・今帰仁・那覇を経て首里城へ進攻し、尚寧王が和議に応じる。" },
      { dateLabel: "1611年", label: "『掟十五条』と奄美割譲・日中両属の始まり", badge: "同時代記録", cls: "ev-contemporary", claim: "薩摩・江戸へ連行された尚寧王が帰国。奄美諸島は薩摩直轄となり、明（のち清）への進貢を続けつつ薩摩の統制を受ける「両属体制」が始まる。" },
      { dateLabel: "1666〜1673年", label: "羽地朝秀の改革と『中山世鑑』", badge: "同時代記録", cls: "ev-contemporary", claim: "薩摩侵攻後の疲弊から王国を立て直すため、摂政・羽地朝秀（向象賢）が財政・風俗改革を断行し、琉球初の正史『中山世鑑』を編纂。" },
      { dateLabel: "1719〜1752年", label: "尚敬王と蔡温の近世黄金時代", badge: "同時代記録", cls: "ev-contemporary", claim: "三司官・蔡温が治水・林業・農業改革を成功させ、玉城朝薫が宮廷芸能「組踊」を創始。程順則の『六諭衍義』など文教が花開く。" },
      { dateLabel: "1853〜1854年", label: "ペリー艦隊来航と琉米修好条約", badge: "同時代記録", cls: "ev-contemporary", claim: "米国ペリー提督の黒船が那覇へ来航し首里城を訪問。幕末の国際情勢の中、琉球王国は米国・仏国・蘭国と条約を締結した。" },
      { dateLabel: "1872〜1879年", label: "琉球藩設置から琉球処分・沖縄県誕生", badge: "同時代記録", cls: "ev-contemporary", claim: "明治政府により尚泰王が琉球藩王とされたのち、1879年（明治12年）の琉球処分で首里城が明け渡され沖縄県が設置。約450年の琉球王国が幕を閉じた。" }
    ]
  };

  return {
    SCENARIO_ORDER,
    SCENARIO_META,
    S2_FACTIONS,
    S3_CONFIG,
    SCENARIO_ENDINGS,
    SCENARIO_TIMELINES,
    getScenarioScheduledEvents
  };
});
