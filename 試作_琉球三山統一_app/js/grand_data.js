/* ==========================================================
   琉球三山統一 — 第3シナリオ「琉球群星大乱」＆離島・全65名英傑・薩摩軍データ
   ・古琉球（舜天・英祖）から幕末（宜湾朝保・牧志朝忠・尚泰王）まで全25城・62名の英傑
   ・城跡のある離島（久米島・伊是名島・奄美大島・宮古島・八重山）を追加
   ・統一後の真の最終決戦：薩摩（島津軍）3将データ（計65名）
   ========================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RyukyuGrandData = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // 地図上で不自然な飛び越え・湾横断になっている陸路を除去
  const REMOVED_LAND_EDGES = [
    ["yamada", "urasoe"],
    ["nakagusuku", "sashiki"],
    ["shuri", "sashiki"],
    ["nejame", "kushi"]
  ];

  // 先島（宮古・八重山）＆離島の海路定義
  const EXTRA_SEA_EDGES = [
    ["naha", "miyako"],
    ["shimajiri", "miyako"],
    ["miyako", "yaeyama"],
    ["naha", "yaeyama"],
    ["naha", "kume"],
    ["miyako", "kume"],
    ["unten", "izena"],
    ["nakijin", "izena"],
    ["nejame", "amami"],
    ["unten", "amami"]
  ];

  // 追加離島拠点（城跡のある離島）
  const EXTRA_ISLAND_PLACES = {
    miyako: {
      id: "miyako",
      name: "宮古島（漲水グスク）",
      reading: "みやこじま（はりみずぐすく）",
      area: "先島（宮古）",
      px: 80, py: 1090, wx: 216, wy: 136, x: 17, y: 18,
      terrain: "port",
      role: "宮古・仲宗根軍の本拠（海路の要衝）",
      siteNote: "宮古島市平良・漲水 ／ 宮古の英傑・仲宗根豊見親が拠点とした海の要衝",
      troops: 1050, defense: 76, development: 64,
      goldMult: 1.35, foodMult: 1.2, isTradePort: true, victoryTarget: true
    },
    yaeyama: {
      id: "yaeyama",
      name: "八重山（石垣・大浜）",
      reading: "やえやま（いしがき・おおはま）",
      area: "先島（八重山）",
      px: 20, py: 1120, wx: 86, wy: 142, x: 7, y: 19,
      terrain: "mountain",
      role: "オヤケアカハチの本拠（八重山の解放を掲げる要害）",
      siteNote: "石垣市大浜 ／ 重い人頭税と貢納に苦しむ八重山の民を解放するため、義の英雄オヤケアカハチが立ち上がった拠点",
      troops: 1250, defense: 82, development: 62,
      goldMult: 1.35, foodMult: 1.2, isTradePort: true, victoryTarget: true
    },
    kume: {
      id: "kume",
      name: "久米島（宇江城城跡）",
      reading: "くめじま（うえぐすくじょうあと）",
      area: "離島（久米島）",
      px: 45, py: 860, wx: 116, wy: 268, x: 9, y: 35,
      terrain: "mountain",
      role: "標高310m・沖縄県内最高所の山城跡",
      siteNote: "久米島町宇江城 ／ 国指定史跡。標高310mの山頂に築かれ、伊敷索按司の長男・久米仲城按司の居城と伝わる",
      troops: 780, defense: 78, development: 54,
      goldMult: 1.2, foodMult: 1.1, isTradePort: true, victoryTarget: false
    },
    izena: {
      id: "izena",
      name: "伊是名島（伊是名城跡）",
      reading: "いぜなじま（いぜなじょうあと）",
      area: "離島（伊是名）",
      px: 380, py: 210, wx: 964, wy: 72, x: 75, y: 9,
      terrain: "mountain",
      role: "三方を断崖と海に囲まれた要塞・尚円王の故地",
      siteNote: "伊是名村伊是名 ／ 尚円王（金丸）の故地であり、尚巴志の祖父・佐銘川大主の居城とも伝わる天然の要害",
      troops: 840, defense: 76, development: 56,
      goldMult: 1.2, foodMult: 1.15, isTradePort: true, victoryTarget: false
    },
    amami: {
      id: "amami",
      name: "奄美大島（赤木名・笠利）",
      reading: "あまみおおしま（あかきな・かさり）",
      area: "北方諸島（奄美）",
      px: 840, py: 120, wx: 1145, wy: 102, x: 90, y: 13,
      terrain: "port",
      role: "古琉球の北方拠点・薩摩との最前線",
      siteNote: "奄美市笠利町周辺 ／ 古琉球期に琉球王府の北方拠点となり、1609年の薩摩侵攻では最初の激戦地となった",
      troops: 900, defense: 74, development: 58,
      goldMult: 1.25, foodMult: 1.15, isTradePort: true, victoryTarget: false
    }
  };

  // 第3シナリオ「琉球群星大乱」：全25城の城主＋配下（計62名）
  const GRAND_LORDS = [
    {
      factionId: "chuzan", placeId: "shuri", shortName: "尚巴志", factionName: "尚巴志軍（首里）", color: "#c83e2b",
      officerId: "hashi", name: "尚巴志", reading: "しょうはし", title: "三山統一の英傑", era: "1372〜1439年（第一尚氏）",
      stats: { leadership: 87, valor: 78, strategy: 84, governance: 81, diplomacy: 83 },
      trait: { id: "unifier", name: "統一の器", description: "外交・調略・戦いの均衡に秀でた指導者" },
      trump: { name: "三山統一の号令", desc: "全手に対して有利＆士気爆発の大打撃！", kind: "universal" },
      bio: "佐敷から興り、中山・北山・南山を一つにまとめた琉球王国の建国者。",
      troops: 860, gold: 450, food: 560, prestige: 58,
      retainers: [
        {
          id: "kaiki", name: "懐機", reading: "かいき", title: "王相・名参謀", era: "15世紀前半（第一尚氏）",
          stats: { leadership: 44, valor: 34, strategy: 84, governance: 90, diplomacy: 91 },
          trait: { id: "prime_minister", name: "王相の才", description: "開発・対外交易・外交談判の達人" },
          trump: { name: "王相の妙計", desc: "敵の防御を崩す高度な奇策！", kind: "trick" },
          bio: "尚巴志を支えて龍潭整備や対明・東南アジア交易を担った名宰相。"
        },
        {
          id: "shokinpuku", name: "尚金福", reading: "しょうきんぷく", title: "長虹堤の王", era: "1398〜1453年（第一尚氏第5代）",
          stats: { leadership: 74, valor: 62, strategy: 76, governance: 86, diplomacy: 80 },
          trait: { id: "chokotei", name: "長虹堤築造", description: "那覇と首里を結ぶ大土木を成した内政力" },
          trump: { name: "浮島連絡の陣", desc: "万全の兵站と築城で戦線を支える！", kind: "defend" },
          bio: "尚巴志の子。浮島だった那覇と安里を結ぶ長虹堤を築いた国王。"
        }
      ]
    },
    {
      factionId: "eiso", placeId: "urasoe", shortName: "英祖", factionName: "英祖王軍（浦添）", color: "#b85c24",
      officerId: "eiso", name: "英祖", reading: "えいそ", title: "てだこ（太陽の子）", era: "1229〜1299年（英祖王統始祖）",
      stats: { leadership: 86, valor: 76, strategy: 88, governance: 92, diplomacy: 86 },
      trait: { id: "sun_king", name: "てだこの威光", description: "内政と民心掌握に優れた古琉球の名君" },
      trump: { name: "太陽の御光", desc: "神聖な威光で味方を鼓舞し敵を圧する！", kind: "universal" },
      bio: "浦添を拠点に英祖王統を開き、浦添ようどれを築いたと伝わる古琉球の英主。",
      troops: 800, gold: 430, food: 550, prestige: 58,
      retainers: [
        {
          id: "satto_r", name: "察度", reading: "さっと", title: "中山王・通交の先駆", era: "1321〜1395年（察度王統）",
          stats: { leadership: 78, valor: 70, strategy: 84, governance: 86, diplomacy: 92 },
          trait: { id: "ming_pioneer", name: "進貢の先駆", description: "1372年に明との通交を開いた外交家" },
          trump: { name: "海上の信義", desc: "交易で培った器量で敵陣を揺るがす！", kind: "trick" },
          bio: "浦添を拠点に明と初めての公式通交を開いた中山王。"
        },
        {
          id: "bunei_r", name: "武寧", reading: "ぶねい", title: "察度王統最後の王", era: "1356〜1406年頃（浦添）",
          stats: { leadership: 72, valor: 68, strategy: 74, governance: 76, diplomacy: 84 },
          trait: { id: "old_chuzan_lord", name: "浦添の格式", description: "明から冊封を受けた中山王の威儀" },
          trump: { name: "浦添城の意地", desc: "旧王都の誇りで敵の攻勢を押し返す！", kind: "defend" },
          bio: "察度の子として1404年に明から冊封を受けた中山王。"
        }
      ]
    },
    {
      factionId: "gima", placeId: "naha", shortName: "儀間真常", factionName: "儀間真常軍（那覇津）", color: "#2b7a9e",
      officerId: "gima_shinjo", name: "儀間真常", reading: "ぎましんじょう", title: "琉球五偉人・産業の父", era: "1557〜1644年（近世琉球）",
      stats: { leadership: 66, valor: 50, strategy: 82, governance: 93, diplomacy: 86 },
      trait: { id: "industry_father", name: "殖産興業の祖", description: "開発・交易の利益が極めて高い" },
      trump: { name: "黒糖と木綿の恵み", desc: "豊かな財力と補給で戦線を押し上げる！", kind: "defend" },
      bio: "野國總管の甘藷を全島へ広め、木綿織と黒糖製法を定着させた琉球五偉人の一人。",
      troops: 740, gold: 560, food: 620, prestige: 56,
      retainers: [
        {
          id: "noguni_sokan", name: "野國總管", reading: "のぐにそうかん", title: "甘藷伝来の恩人", era: "17世紀初頭（嘉手納・野國）",
          stats: { leadership: 64, valor: 54, strategy: 82, governance: 94, diplomacy: 86 },
          trait: { id: "sweet_potato", name: "救荒の恵み", description: "飢饉から民を救った農業と補給の達人" },
          trump: { name: "豊年の備え", desc: "尽きぬ兵糧と士気で長期戦を制す！", kind: "defend" },
          bio: "1605年に中国・福建から甘藷（サツマイモ）を持ち帰り、琉球を飢饉から救った恩人。"
        },
        {
          id: "wang_mao_r", name: "王茂", reading: "おうも", title: "国相兼右長史", era: "15世紀初頭（対明外交）",
          stats: { leadership: 58, valor: 46, strategy: 86, governance: 88, diplomacy: 93 },
          trait: { id: "kume_envoy", name: "久米の外交官", description: "明との通交・交渉に長けた実務家" },
          trump: { name: "通商の妙手", desc: "巧みな弁舌と商才で相手を動かす！", kind: "trick" },
          bio: "1403年・1411年の明実録に見える中山の国相・長史。"
        }
      ]
    },
    {
      factionId: "shisho_fac", placeId: "sashiki", shortName: "尚思紹", factionName: "尚思紹軍（佐敷）", color: "#d15c47",
      officerId: "shisho", name: "尚思紹", reading: "しょうししょう", title: "第一尚氏初代王", era: "1354〜1421年（第一尚氏）",
      stats: { leadership: 66, valor: 48, strategy: 74, governance: 84, diplomacy: 86 },
      trait: { id: "elder_king", name: "老練な王", description: "交易と外交に優れる温厚な君主" },
      trump: { name: "賢王の鼓舞", desc: "自軍の損害を抑えつつ堅実に押し返す！", kind: "defend" },
      bio: "佐敷按司から中山王となり、息子・尚巴志と共に統一の礎を築いた。",
      troops: 740, gold: 430, food: 540, prestige: 55,
      retainers: [
        {
          id: "chu", name: "尚忠", reading: "しょうちゅう", title: "北山監守・第二代王", era: "1391〜1444年（第一尚氏）",
          stats: { leadership: 80, valor: 76, strategy: 76, governance: 84, diplomacy: 74 },
          trait: { id: "northern_warden", name: "北山監守", description: "占領地の統治と拠点収入に優れる" },
          trump: { name: "若武者の先陣", desc: "勢いある突撃で敵陣を突破！", kind: "charge" },
          bio: "尚巴志の次男。北山監守として今帰仁を治め、のち中山王を継いだ。"
        }
      ]
    },
    {
      factionId: "shunten", placeId: "shimazoe", shortName: "舜天", factionName: "舜天王軍（島添大里）", color: "#4e6b9c",
      officerId: "shunten", name: "舜天", reading: "しゅんてん", title: "伝説の初代琉球王", era: "1166〜1237年（舜天王統始祖）",
      stats: { leadership: 87, valor: 90, strategy: 76, governance: 78, diplomacy: 74 },
      trait: { id: "first_king", name: "開闢の武威", description: "武勇と統率を兼ね備えた伝説の王" },
      trump: { name: "源流の強弓", desc: "伝説の剛弓が敵の先陣を射抜く！", kind: "charge" },
      bio: "『中山世鑑』で琉球最初の王と記され、源為朝の子と伝わる伝説の英雄。",
      troops: 840, gold: 420, food: 540, prestige: 58,
      retainers: [
        {
          id: "taiki_r", name: "泰期", reading: "たいき", title: "商売の神・対明使節", era: "14世紀後半（察度王弟）",
          stats: { leadership: 68, valor: 62, strategy: 82, governance: 86, diplomacy: 91 },
          trait: { id: "trade_envoy", name: "進貢の使者", description: "海外交易と交渉を切り拓く先駆者" },
          trump: { name: "商魂の駆け引き", desc: "巧みな策で敵の足を止める！", kind: "trick" },
          bio: "1372年に初めて明へ遣わされた使節。のち読谷・宇座で商売の神として敬われた。"
        }
      ]
    },
    {
      factionId: "gosamaru_fac", placeId: "nakagusuku", shortName: "護佐丸", factionName: "護佐丸軍（中城）", color: "#3d7857",
      officerId: "gosamaru", name: "護佐丸", reading: "ごさまる", title: "築城の名将", era: "15世紀前半〜1458年",
      stats: { leadership: 85, valor: 80, strategy: 74, governance: 80, diplomacy: 58 },
      trait: { id: "master_builder", name: "築城の名手", description: "築城と城防戦に無類の強さを誇る" },
      trump: { name: "鉄壁の石垣陣", desc: "被ダメ大幅カット＆強烈な反撃！", kind: "defend" },
      bio: "山田・座喜味・中城の名城を築き上げた琉球随一の築城家・忠臣。",
      troops: 820, gold: 420, food: 540, prestige: 55,
      retainers: [
        {
          id: "morichika", name: "盛親", reading: "もりちか", title: "護佐丸の遺児", era: "15世紀後半（毛氏豊見城殿内）",
          stats: { leadership: 78, valor: 76, strategy: 78, governance: 80, diplomacy: 76 },
          trait: { id: "loyal_heir", name: "忠臣の血脈", description: "父の築城術と忠義を受け継ぐ" },
          trump: { name: "中城の誇り", desc: "揺るがぬ団結で敵の猛攻を跳ね返す！", kind: "defend" },
          bio: "護佐丸の三男。中城落城の際に乳母に抱かれて落ち延び、のち毛氏を再興した。"
        }
      ]
    },
    {
      factionId: "amawari_fac", placeId: "katsuren", shortName: "阿麻和利", factionName: "阿麻和利軍（勝連）", color: "#c48422",
      officerId: "amawari", name: "阿麻和利", reading: "あまわり", title: "肝高の風雲児", era: "15世紀中頃（勝連按司）",
      stats: { leadership: 87, valor: 86, strategy: 88, governance: 82, diplomacy: 86 },
      trait: { id: "kimutaka", name: "肝高の風雲児", description: "勝連の海商力と奇襲戦術が極めて高い" },
      trump: { name: "勝連水軍の奇襲", desc: "電光石火の奇策で敵を翻弄する！", kind: "trick" },
      bio: "海外交易で勝連に繁栄をもたらし、首里王府と覇を競った英雄。",
      troops: 860, gold: 480, food: 540, prestige: 58,
      retainers: [
        {
          id: "momotofumiagari", name: "百度踏揚", reading: "ももとふみあがり", title: "琉球の王女", era: "15世紀中頃（尚泰久の王女）",
          stats: { leadership: 68, valor: 52, strategy: 84, governance: 80, diplomacy: 91 },
          trait: { id: "princess_grace", name: "王女の気品", description: "外交談判・勧降に抜群の威力を発揮" },
          trump: { name: "王女の祈りと激励", desc: "味方の士気を高め、全手に対して有利に戦う！", kind: "universal" },
          bio: "尚泰久の王女。阿麻和利に嫁ぎ、乱の激動を生き抜いた琉球史屈指の女性英傑。"
        },
        {
          id: "haebaru_aji", name: "南風原按司", reading: "はえばるあじ", title: "勝連の猛将", era: "15世紀中頃（勝連南風原）",
          stats: { leadership: 80, valor: 84, strategy: 72, governance: 70, diplomacy: 68 },
          trait: { id: "katsuren_spear", name: "勝連の先鋒", description: "中城湾の海戦・陸戦で先陣を切る勇将" },
          trump: { name: "肝高の突進", desc: "勢いある突撃で敵戦線を切り裂く！", kind: "charge" },
          bio: "勝連グスクを支えた地域の有力按司。"
        }
      ]
    },
    {
      factionId: "oniufugusuku_fac", placeId: "goeku", shortName: "鬼大城", factionName: "鬼大城軍（越来）", color: "#a63a24",
      officerId: "oniufugusuku", name: "鬼大城", reading: "おにうふぐすく", title: "越来按司・豪傑", era: "15世紀中頃（大城賢雄）",
      stats: { leadership: 86, valor: 94, strategy: 66, governance: 56, diplomacy: 48 },
      trait: { id: "demon_general", name: "鬼神の剛勇", description: "野戦・突撃で圧倒的な破壊力" },
      trump: { name: "鬼神の大突撃", desc: "圧倒的な武勇で敵陣を粉砕する！", kind: "charge" },
      bio: "百度踏揚を守り抜き、戦場を駆けた古琉球屈指の猛将。",
      troops: 840, gold: 400, food: 520, prestige: 52,
      retainers: [
        {
          id: "shotaikyu", name: "尚泰久", reading: "しょうたいきゅう", title: "万国津梁の国王", era: "1415〜1460年（越来王子・第6代王）",
          stats: { leadership: 76, valor: 64, strategy: 80, governance: 84, diplomacy: 86 },
          trait: { id: "bankoku_bell", name: "万国津梁の鐘", description: "大交易時代の気概で威信と外交を高める" },
          trump: { name: "万国津梁の響き", desc: "王の威厳と計略で戦局を引き寄せる！", kind: "universal" },
          bio: "越来王子から第一尚氏第6代王となり、名高い「万国津梁の鐘」を鋳造させた。"
        }
      ]
    },
    {
      factionId: "shoshin_fac", placeId: "zakimi", shortName: "尚真王", factionName: "尚真王軍（座喜味）", color: "#8c3b96",
      officerId: "shoshin", name: "尚真王", reading: "しょうしんおう", title: "黄金時代の名君", era: "1465〜1526年（第二尚氏第3代）",
      stats: { leadership: 84, valor: 68, strategy: 84, governance: 92, diplomacy: 88 },
      trait: { id: "golden_king", name: "中央集権の祖", description: "拠点収入と威信の伸びが抜群" },
      trump: { name: "王府の威光", desc: "統率と威光で敵軍を圧倒する！", kind: "universal" },
      bio: "按司の首里集住と制度整備で琉球王国の黄金時代を築いた名君。",
      troops: 850, gold: 480, food: 580, prestige: 62,
      retainers: [
        {
          id: "shosei", name: "尚清王", reading: "しょうせいおう", title: "海防の名君", era: "1497〜1555年（第二尚氏第4代）",
          stats: { leadership: 81, valor: 72, strategy: 80, governance: 84, diplomacy: 80 },
          trait: { id: "yarazamori", name: "屋良座森城", description: "倭寇から那覇港を守った海防と築城の才" },
          trump: { name: "那覇港の砲陣", desc: "堅牢な海防陣で敵の進軍を砕く！", kind: "defend" },
          bio: "尚真王の第五子。屋良座森城を築き、倭寇の襲来から那覇の海を守り抜いた。"
        },
        {
          id: "kikoe_okimi", name: "聞得大君（月清）", reading: "きこえおおきみ（げっせい）", title: "初代・最高神女", era: "15世紀末〜16世紀初頭（尚真王の妹）",
          stats: { leadership: 62, valor: 38, strategy: 86, governance: 80, diplomacy: 92 },
          trait: { id: "high_priestess", name: "御嶽の祈り", description: "王国の精神的支柱・外交と民心掌握の要" },
          trump: { name: "斎場御嶽の神託", desc: "神女の祈りで味方の士気を極限まで高める！", kind: "universal" },
          bio: "尚真王が整備した神女組織の頂点に立つ初代聞得大君。王国の精神的統合を担った。"
        }
      ]
    },
    {
      factionId: "onnanabe", placeId: "yamada", shortName: "恩納なべ", factionName: "恩納なべ軍（山田）", color: "#b55282",
      officerId: "onna_nabe", name: "恩納なべ", reading: "おんななべ", title: "琉歌の女傑", era: "18世紀前半（尚敬王代）",
      stats: { leadership: 74, valor: 62, strategy: 89, governance: 84, diplomacy: 94 },
      trait: { id: "ryuka_muse", name: "琉歌の調べ", description: "外交と人心掌握で周囲を惹きつける" },
      trump: { name: "万座毛の言霊", desc: "鮮やかな機知と歌の力で敵の勢いを削ぐ！", kind: "trick" },
      bio: "恩納村に生まれ、尚敬王の巡幸で即興の琉歌を詠んだと伝わる稀代の女流歌人。",
      troops: 720, gold: 420, food: 500, prestige: 55,
      retainers: [
        {
          id: "yoshiya_chiru", name: "よしや思鶴", reading: "よしやちる", title: "伝説の琉歌人", era: "17世紀（読谷・恩納ゆかり）",
          stats: { leadership: 64, valor: 50, strategy: 86, governance: 80, diplomacy: 93 },
          trait: { id: "poet_heart", name: "言の葉の響き", description: "人の心を動かす鋭い知略と外交力" },
          trump: { name: "比謝橋の哀歌", desc: "人々の共感を呼び、敵の戦意を和らげる！", kind: "trick" },
          bio: "恩納なべと並び称される琉球最高の女流歌人。透徹した感性で多くの名歌を残した。"
        }
      ]
    },
    {
      factionId: "chokun", placeId: "iha", shortName: "玉城朝薫", factionName: "玉城朝薫軍（伊覇）", color: "#6b5ca5",
      officerId: "tamagusuku_chokun", name: "玉城朝薫", reading: "たまぐすくちょうくん", title: "組踊の創始者", era: "1684〜1734年（尚敬王代）",
      stats: { leadership: 73, valor: 60, strategy: 90, governance: 86, diplomacy: 93 },
      trait: { id: "kumiodori_master", name: "芸能の天才", description: "策謀と冊封使歓待の外交に秀でる" },
      trump: { name: "執心鐘入の妙策", desc: "華麗な演出で敵の意表を突く！", kind: "trick" },
      bio: "冊封使を歓待するため琉球独自の総合舞台芸術「組踊」を創始した天才芸術家。",
      troops: 720, gold: 420, food: 500, prestige: 56,
      retainers: [
        {
          id: "heshikiya_chobin", name: "平敷屋朝敏", reading: "へしきやちょうびん", title: "孤高の文学者", era: "1700〜1734年（勝連・平敷屋）",
          stats: { leadership: 70, valor: 64, strategy: 91, governance: 82, diplomacy: 86 },
          trait: { id: "rebel_poet", name: "筆鋒の鋭さ", description: "権威に屈せぬ知略と機動力" },
          trump: { name: "手水の縁の奇策", desc: "鋭利な発想で敵の陣形を崩す！", kind: "trick" },
          bio: "組踊『手水の縁』や和文物語を著した才人。蔡温の政治に異を唱えた気骨の士。"
        }
      ]
    },
    {
      factionId: "tei", placeId: "nago", shortName: "程順則", factionName: "程順則軍（名護）", color: "#2d6a8e",
      officerId: "tei_junsoku", name: "程順則", reading: "ていじゅんそく", title: "名護聖人・琉球五偉人", era: "1663〜1735年（名護親方）",
      stats: { leadership: 68, valor: 48, strategy: 88, governance: 90, diplomacy: 92 },
      trait: { id: "nago_sage", name: "名護聖人の徳", description: "外交・学問・内政に絶大な力を持つ" },
      trump: { name: "六諭衍義の教え", desc: "深い学識と徳望で敵を圧倒する！", kind: "defend" },
      bio: "名護間切総地頭を務め、琉球初の学校・明倫堂を設立した「名護聖人」。",
      troops: 760, gold: 450, food: 520, prestige: 60,
      retainers: [
        {
          id: "shokei", name: "尚敬王", reading: "しょうけいおう", title: "近世琉球の名君", era: "1700〜1752年（第二尚氏第13代）",
          stats: { leadership: 82, valor: 68, strategy: 88, governance: 93, diplomacy: 92 },
          trait: { id: "culture_bloom", name: "文化爛熟", description: "名臣を束ねて国力を飛躍させる器量" },
          trump: { name: "冠船の威儀", desc: "堂々たる王の風格で敵味方を魅了する！", kind: "universal" },
          bio: "蔡温・程順則・玉城朝薫らを登用し、近世琉球の黄金期を築いた名君。"
        },
        {
          id: "shoboku", name: "尚穆王", reading: "しょうぼくおう", title: "文教の国王", era: "1739〜1794年（第二尚氏第14代）",
          stats: { leadership: 76, valor: 64, strategy: 82, governance: 89, diplomacy: 88 },
          trait: { id: "legal_code", name: "琉球科律", description: "法整備と学問振興で国を安んじた名君" },
          trump: { name: "律令の備え", desc: "統制の取れた陣形で敵の策を封じる！", kind: "defend" },
          bio: "琉球初の成文法『琉球科律』を制定し、王国の統治基盤を固めた国王。"
        }
      ]
    },
    {
      factionId: "haneji_fac", placeId: "haneji", shortName: "羽地朝秀", factionName: "羽地朝秀軍（羽地）", color: "#3b6e52",
      officerId: "haneji_choshu", name: "羽地朝秀", reading: "はねじちょうしゅう", title: "琉球五偉人・改革の摂政", era: "1617〜1676年（向象賢）",
      stats: { leadership: 78, valor: 62, strategy: 89, governance: 91, diplomacy: 86 },
      trait: { id: "reformer_regent", name: "羽地仕置", description: "財政再建と統治改革の達人" },
      trump: { name: "中山世鑑の知略", desc: "緻密な計画で戦況を完全に支配する！", kind: "trick" },
      bio: "薩摩侵攻後の琉球を立て直し、初の正史『中山世鑑』を編纂した名摂政。",
      troops: 780, gold: 460, food: 540, prestige: 58,
      retainers: [
        {
          id: "shoshitsu", name: "尚質王", reading: "しょうしつおう", title: "復興の国王", era: "1629〜1668年（第二尚氏第10代）",
          stats: { leadership: 78, valor: 68, strategy: 82, governance: 88, diplomacy: 86 },
          trait: { id: "wise_patron", name: "人材登用", description: "羽地朝秀に改革を託した明敏な君主" },
          trump: { name: "再興の号令", desc: "乱れた陣容を立て直し反撃へ転じる！", kind: "defend" },
          bio: "羽地朝秀を摂政に抜擢し、戦後の疲弊から琉球を復興へ導いた国王。"
        }
      ]
    },
    {
      factionId: "saion_fac", placeId: "kushi", shortName: "蔡温", factionName: "蔡温軍（久志）", color: "#1c5e54",
      officerId: "saion", name: "蔡温", reading: "さいおん", title: "琉球五偉人・稀代の大政治家", era: "1682〜1762年（具志頭親方）",
      stats: { leadership: 80, valor: 58, strategy: 94, governance: 95, diplomacy: 90 },
      trait: { id: "grand_statesman", name: "林政と経世の極み", description: "政治95・知略94を誇る琉球史上最高の宰相" },
      trump: { name: "独物語の大計", desc: "先を読む完璧な経世の策で敵を翻弄！", kind: "universal" },
      bio: "三司官として羽地大川の改修や山林保護・農政改革を成し遂げた琉球最大の政治家。",
      troops: 800, gold: 500, food: 580, prestige: 62,
      retainers: [
        {
          id: "saitaku", name: "蔡鐸", reading: "さいたく", title: "久米村の碩学・蔡温の父", era: "1645〜1725年（『中山世譜』編纂）",
          stats: { leadership: 68, valor: 54, strategy: 90, governance: 91, diplomacy: 90 },
          trait: { id: "historian", name: "中山世譜の編者", description: "歴史と外交の知識で子・蔡温を支える" },
          trump: { name: "史家の洞察", desc: "相手の動きを見透かし先手を打つ！", kind: "trick" },
          bio: "蔡温の父であり、漢文正史『中山世譜』を編纂した久米村の大学者。"
        },
        {
          id: "tei_heitetsu", name: "鄭秉哲", reading: "ていへいてつ", title: "『球陽』編纂の大学者", era: "1695〜1760年（久米村）",
          stats: { leadership: 64, valor: 50, strategy: 91, governance: 90, diplomacy: 91 },
          trait: { id: "kyuyo_scholar", name: "球陽の博識", description: "蔡温の片腕として政務と史書編纂を担う" },
          trump: { name: "球陽の智謀", desc: "古今の事例を活かし鮮やかな計略を放つ！", kind: "trick" },
          bio: "蔡温のもとで正史『球陽』を編纂した久米村屈指の儒学者。"
        }
      ]
    },
    {
      factionId: "sanhoku", placeId: "nakijin", shortName: "攀安知", factionName: "攀安知軍（今帰仁）", color: "#1e4d7b",
      officerId: "hananchi", name: "攀安知", reading: "はんあんち", title: "北山の猛虎", era: "14世紀末〜1416年頃（山北王）",
      stats: { leadership: 89, valor: 92, strategy: 73, governance: 64, diplomacy: 70 },
      trait: { id: "northern_tiger", name: "北山の猛虎", description: "今帰仁防衛と剛剣の一撃が強力" },
      trump: { name: "千代金丸一閃", desc: "北山王の剛剣が敵先陣を切り裂く！", kind: "charge" },
      bio: "難攻不落の今帰仁城を守り、宝剣・千代金丸を振るったと伝わる山北王。",
      troops: 920, gold: 420, food: 540, prestige: 56,
      retainers: [
        {
          id: "honbu", name: "本部平原", reading: "もとぶていばら", title: "北山の怪力勇将", era: "15世紀初頭（今帰仁）",
          stats: { leadership: 74, valor: 91, strategy: 48, governance: 42, diplomacy: 38 },
          trait: { id: "mighty_warrior", name: "怪力の勇将", description: "副将・前衛で無双の武勇を誇る" },
          trump: { name: "怪力無双の突進", desc: "圧倒的な腕力で正面突破！", kind: "charge" },
          bio: "今帰仁城を守った北山王・攀安知配下の勇将。"
        }
      ]
    },
    {
      factionId: "shonei_fac", placeId: "unten", shortName: "尚寧王", factionName: "尚寧王軍（運天港）", color: "#4a648c",
      officerId: "shonei", name: "尚寧王", reading: "しょうねいおう", title: "激動の国王", era: "1564〜1620年（第二尚氏第7代）",
      stats: { leadership: 82, valor: 72, strategy: 84, governance: 86, diplomacy: 88 },
      trait: { id: "enduring_king", name: "不屈の忍耐", description: "苦境でも民を守り抜く堅守の王" },
      trump: { name: "王統の覚悟", desc: "揺るがぬ意志で敵の猛攻を受け止める！", kind: "defend" },
      bio: "1609年の薩摩侵攻という国難に直面しながらも、琉球王統の存続を守り抜いた国王。",
      troops: 780, gold: 430, food: 520, prestige: 56,
      retainers: [
        {
          id: "kikuin", name: "菊隠宗意", reading: "きくいんそうい", title: "和平の禅僧", era: "1548〜1620年（尚寧王の参謀）",
          stats: { leadership: 68, valor: 50, strategy: 90, governance: 86, diplomacy: 94 },
          trait: { id: "peace_monk", name: "禅僧の胆力", description: "薩摩軍とも堂々渡り合った外交交渉力" },
          trump: { name: "無血の説法", desc: "冷静な見切りで敵の猛攻をいなす！", kind: "defend" },
          bio: "尚寧王の命を受け、薩摩侵攻時に和平交渉の矢面に立った名僧。"
        }
      ]
    },
    {
      factionId: "giwan_fac", placeId: "nejame", shortName: "宜湾朝保", factionName: "宜湾朝保軍（根謝銘）", color: "#5c6b78",
      officerId: "giwan_choho", name: "宜湾朝保", reading: "ぎわんちょうほ", title: "幕末の三司官・琉球五偉人", era: "1823〜1876年（幕末〜明治初期）",
      stats: { leadership: 78, valor: 62, strategy: 90, governance: 92, diplomacy: 95 },
      trait: { id: "bakumatsu_diplomat", name: "国際派三司官", description: "激動の幕末を見据える外交力" },
      trump: { name: "沖縄集の雅策", desc: "洗練された外交と知略で主導権を握る！", kind: "trick" },
      bio: "幕末から明治維新の荒波の中で琉球の安寧を模索し続けた琉球五偉人の一人。",
      troops: 740, gold: 420, food: 500, prestige: 56,
      retainers: [
        {
          id: "shotai", name: "尚泰王", reading: "しょうたいおう", title: "最後の琉球国王", era: "1843〜1901年（第二尚氏第19代）",
          stats: { leadership: 78, valor: 64, strategy: 84, governance: 88, diplomacy: 91 },
          trait: { id: "last_king", name: "命どぅ宝の心", description: "流血を避け民を守る寛容な王の器" },
          trump: { name: "平和の祈願", desc: "民の信頼を集め盤面を安定させる！", kind: "defend" },
          bio: "幕末の開国から琉球処分まで、無血で民を守り抜いた最後の琉球国王。"
        },
        {
          id: "shoiku", name: "尚育王", reading: "しょういくおう", title: "幕末開国前夜の国王", era: "1813〜1847年（第二尚氏第18代）",
          stats: { leadership: 74, valor: 60, strategy: 84, governance: 88, diplomacy: 90 },
          trait: { id: "bakumatsu_prep", name: "異国船応接", description: "欧米艦船の来航に冷静に対処した外交力" },
          trump: { name: "国学の英知", desc: "人材育成の成果で戦局を切り拓く！", kind: "trick" },
          bio: "ペリー来航前夜、西洋列強との接触が増える中で教育と外交を整えた第18代国王。"
        }
      ]
    },
    {
      factionId: "jana_fac", placeId: "tomigusuku", shortName: "謝名利山", factionName: "謝名利山軍（豊見城）", color: "#7a3048",
      officerId: "jana_rizan", name: "謝名利山", reading: "じゃなりざん", title: "不屈の三司官", era: "1549〜1611年（鄭迵）",
      stats: { leadership: 74, valor: 62, strategy: 90, governance: 88, diplomacy: 93 },
      trait: { id: "unyielding", name: "不屈の三司官", description: "大国にも屈せぬ外交と知略" },
      trump: { name: "久米村の智略", desc: "鋭い策で敵の攻撃を無力化！", kind: "trick" },
      bio: "久米村出身の三司官。1609年の薩摩侵攻に対し最後まで毅然と独立を主張した。",
      troops: 780, gold: 430, food: 520, prestige: 58,
      retainers: [
        {
          id: "oooso_r", name: "汪応祖", reading: "おうおうそ", title: "豊見城の築城主", era: "15世紀初頭（山南王）",
          stats: { leadership: 80, valor: 76, strategy: 78, governance: 82, diplomacy: 84 },
          trait: { id: "hari_founder", name: "ハーリーの祖", description: "豊見城を築き海の民を率いた山南王" },
          trump: { name: "漫湖の舟戦", desc: "軽快な水軍戦術で敵を翻弄する！", kind: "charge" },
          bio: "豊見城グスクを築き、爬竜船（ハーリー）を伝えたと語られる山南王。"
        },
        {
          id: "mo_hogi", name: "毛鳳儀（池城安頼）", reading: "もうほうぎ（いけぐすくあんらい）", title: "対明交渉の三司官", era: "1558〜1623年（尚寧王代）",
          stats: { leadership: 72, valor: 62, strategy: 88, governance: 88, diplomacy: 93 },
          trait: { id: "ming_negotiator", name: "進貢継続の執念", description: "薩摩侵攻後も明との朝貢を守った外交力" },
          trump: { name: "池城の弁舌", desc: "粘り強い交渉術で相手の隙を突く！", kind: "trick" },
          bio: "1609年以降、尚寧王と共に上洛し、明との進貢貿易の継続に奔走した三司官。"
        }
      ]
    },
    {
      factionId: "ogiyaka_fac", placeId: "itokazu", shortName: "オギヤカ", factionName: "オギヤカ軍（糸数）", color: "#9c487a",
      officerId: "ogiyaka", name: "オギヤカ", reading: "おぎやか", title: "黄金時代の女傑", era: "15世紀後半（尚円王妃・尚真王母）",
      stats: { leadership: 64, valor: 42, strategy: 91, governance: 89, diplomacy: 86 },
      trait: { id: "queen_regent", name: "宮廷の女傑", description: "開発と調略に抜群の強さ" },
      trump: { name: "宮廷の妙計", desc: "鋭い知略で敵の守りを一気に崩す！", kind: "trick" },
      bio: "尚円王の王妃であり尚真王の母。巧みな政略で第二尚氏の黄金期を導いた。",
      troops: 760, gold: 450, food: 520, prestige: 58,
      retainers: [
        {
          id: "asato_ufuya", name: "安里大親", reading: "あさとうふや", title: "第二尚氏推戴の老臣", era: "15世紀後半（真栄里・安里）",
          stats: { leadership: 74, valor: 64, strategy: 90, governance: 88, diplomacy: 90 },
          trait: { id: "kingmaker", name: "推戴の老練", description: "政局を見極め人心を動かす老練な知略" },
          trump: { name: "老臣の鶴の一声", desc: "一言で敵の足並みを乱す！", kind: "trick" },
          bio: "群臣の前で金丸（尚円王）の即位を推挙し、新王朝の誕生を決定づけた老臣。"
        }
      ]
    },
    {
      factionId: "sannan", placeId: "shimajiri", shortName: "他魯毎", factionName: "他魯毎軍（南山城）", color: "#2b6f4e",
      officerId: "taromai", name: "他魯毎", reading: "たるみー", title: "外交巧者の山南王", era: "15世紀前半（山南王）",
      stats: { leadership: 80, valor: 68, strategy: 82, governance: 77, diplomacy: 90 },
      trait: { id: "diplomat_king", name: "外交巧者", description: "明との交易と停戦外交に優れる" },
      trump: { name: "山南王の策謀", desc: "巧みな駆け引きで攻撃をいなす！", kind: "trick" },
      bio: "1415年に明から冊封を受け、1429年まで南山の威信を保った最後の山南王。",
      troops: 860, gold: 440, food: 540, prestige: 56,
      retainers: [
        {
          id: "shosatto_r", name: "承察度", reading: "しょうさっと", title: "山南王朝の祖", era: "14世紀後半（初代山南王）",
          stats: { leadership: 82, valor: 78, strategy: 80, governance: 80, diplomacy: 86 },
          trait: { id: "sannan_founder", name: "南山の礎", description: "明・朝鮮と通じた南山の開拓者" },
          trump: { name: "嘉手志の守り", desc: "南山の水と城を背に堅守を貫く！", kind: "defend" },
          bio: "1380年に明へ朝貢し、山南王国の基盤を築いた先代王。"
        }
      ]
    },
    {
      factionId: "kume_fac", placeId: "kume", shortName: "伊敷索按司", factionName: "伊敷索軍（久米島）", color: "#2c8276",
      officerId: "chinaha_aji", name: "伊敷索按司", reading: "ちなはあじ", title: "久米島の雄", era: "15世紀（久米島・宇江城）",
      stats: { leadership: 84, valor: 83, strategy: 80, governance: 78, diplomacy: 76 },
      trait: { id: "kume_mountain", name: "宇江城の天険", description: "沖縄最高所の山城を背負う守備力" },
      trump: { name: "宇江城の岩壁", desc: "断崖の山城から敵を一気に押し戻す！", kind: "defend" },
      bio: "久米島の宇江城・具志川城を治めた一族の祖。海の交易路を扼した島の豪族。",
      troops: 780, gold: 420, food: 520, prestige: 52,
      retainers: [
        {
          id: "kume_nakagusuku", name: "久米仲城按司", reading: "くめなかぐすくあじ", title: "宇江城の城主", era: "15世紀末〜16世紀初頭",
          stats: { leadership: 80, valor: 84, strategy: 76, governance: 74, diplomacy: 72 },
          trait: { id: "high_peak", name: "山頂の猛将", description: "標高310mの要害で粘り強く戦う" },
          trump: { name: "久米島の逆落とし", desc: "高所から一気に敵陣へ駆け下る！", kind: "charge" },
          bio: "伊敷索按司の長男。久米島最高峰の宇江城城を築いたと伝わる勇将。"
        }
      ]
    },
    {
      factionId: "shoen_fac", placeId: "izena", shortName: "尚円王", factionName: "尚円王軍（伊是名）", color: "#b57418",
      officerId: "shoen", name: "尚円王（金丸）", reading: "しょうえんおう（かなまる）", title: "第二尚氏王統の始祖", era: "1415〜1476年（伊是名島出身）",
      stats: { leadership: 83, valor: 74, strategy: 86, governance: 89, diplomacy: 87 },
      trait: { id: "kanamaru_rise", name: "金丸の器量", description: "伊是名島から王位へ駆け上がった人望と実務力" },
      trump: { name: "第二尚氏開闢", desc: "揺るがぬ人望と采配で戦局を制す！", kind: "universal" },
      bio: "伊是名島の農民「金丸」から身を起こし、約400年続く第二尚氏王統を開いた英傑。",
      troops: 860, gold: 460, food: 560, prestige: 60,
      retainers: [
        {
          id: "samekawa_r", name: "佐銘川大主", reading: "さめがわうふぬし", title: "伊平屋・伊是名の豪族", era: "14世紀（第一尚氏祖先伝承）",
          stats: { leadership: 82, valor: 84, strategy: 76, governance: 78, diplomacy: 78 },
          trait: { id: "island_chief", name: "離島の海将", description: "伊是名城の断崖を活かした海戦の達人" },
          trump: { name: "伊是名断崖の守り", desc: "三方を海に囲まれた要塞で迎え撃つ！", kind: "defend" },
          bio: "伊平屋・伊是名の豪族で伊是名城跡ゆかりの人物。尚巴志の祖父と伝わる。"
        },
        {
          id: "shoseni", name: "尚宣威王", reading: "しょうせんいおう", title: "尚円王の弟", era: "1430〜1477年（第二尚氏第2代）",
          stats: { leadership: 78, valor: 74, strategy: 80, governance: 84, diplomacy: 82 },
          trait: { id: "humble_regent", name: "譲位の仁徳", description: "兄・尚円王を支えた誠実な王弟" },
          trump: { name: "兄弟の結束", desc: "固い絆で味方の守りを引き締める！", kind: "defend" },
          bio: "尚円王の弟。兄の没後に即位したが、神託に従い甥の尚真へ王位を譲った。"
        }
      ]
    },
    {
      factionId: "makishi_fac", placeId: "amami", shortName: "牧志朝忠", factionName: "牧志朝忠軍（奄美）", color: "#3d5a80",
      officerId: "makishi_chochu", name: "牧志朝忠", reading: "まきしちょうちゅう", title: "幕末の開国派・英語通詞", era: "1818〜1862年（幕末琉球）",
      stats: { leadership: 72, valor: 60, strategy: 88, governance: 84, diplomacy: 93 },
      trait: { id: "bakumatsu_polyglot", name: "万国の通詞", description: "ペリー来航時に英語で渡り合った国際外交力" },
      trump: { name: "開国の先見", desc: "世界を見据えた知略で敵の意表を突く！", kind: "trick" },
      bio: "ペリー来航時に英語を操り外交の矢面に立った、幕末琉球きっての開明派英傑。",
      troops: 880, gold: 450, food: 550, prestige: 56,
      retainers: [
        {
          id: "onga_choko", name: "恩河朝恒", reading: "おんがちょうこう", title: "開明派の三司官", era: "19世紀中頃（幕末琉球）",
          stats: { leadership: 74, valor: 60, strategy: 88, governance: 90, diplomacy: 92 },
          trait: { id: "progressive_minister", name: "開明の三司官", description: "牧志朝忠と連携して難局を切り拓く" },
          trump: { name: "琉仏修好の策", desc: "巧みな国際感覚で戦局を動かす！", kind: "trick" },
          bio: "幕末の琉球王府で開国・近代化を模索し、牧志朝忠と歩調を合わせた三司官。"
        },
        {
          id: "amami_ufuya", name: "奄美大親", reading: "あまみうふや", title: "奄美防戦の指導者", era: "1609年（奄美・津代湊）",
          stats: { leadership: 84, valor: 86, strategy: 78, governance: 78, diplomacy: 72 },
          trait: { id: "amami_defender", name: "津代湊の柵", description: "薩摩軍に真っ向から抗戦した奄美の勇将" },
          trump: { name: "奄美島民の決起", desc: "郷土を守る気迫で敵の先鋒を押し返す！", kind: "defend" },
          bio: "1609年の薩摩侵攻時、奄美大島・津代湊に柵を築き島民を率いて防戦した指導者。"
        }
      ]
    },
    {
      factionId: "miyako", placeId: "miyako", shortName: "仲宗根豊見親", factionName: "仲宗根軍（宮古島）", color: "#1b7a8c",
      officerId: "nakasone", name: "仲宗根豊見親", reading: "なかそねとぅゆみゃ", title: "宮古の智将・海将", era: "15世紀末〜16世紀初頭（宮古島）",
      stats: { leadership: 87, valor: 83, strategy: 83, governance: 84, diplomacy: 80 },
      trait: { id: "miyako_admiral", name: "宮古の海将", description: "海路戦と内政に優れた宮古の英雄" },
      trump: { name: "漲水の水軍陣", desc: "堅実な水軍陣形で敵を封じ込める！", kind: "defend" },
      bio: "宮古島をまとめ上げ、漲水御嶽や石橋を築いた宮古史を代表する名将。",
      troops: 1050, gold: 480, food: 580, prestige: 58,
      retainers: [
        {
          id: "kaneshigawa", name: "金志川豊見親", reading: "かにしがわとぅゆみゃ", title: "宮古の勇将・嫡男", era: "16世紀前半（宮古島）",
          stats: { leadership: 84, valor: 88, strategy: 78, governance: 76, diplomacy: 74 },
          trait: { id: "miyako_vanguard", name: "宮古の先鋒", description: "父・仲宗根豊見親を支える猛将" },
          trump: { name: "漲水の突撃", desc: "荒波を越える勢いで敵陣を突破！", kind: "charge" },
          bio: "仲宗根豊見親の嫡男。父と共に宮古・先島の海を駆けた勇将。"
        }
      ]
    },
    {
      factionId: "akahachi", placeId: "yaeyama", shortName: "オヤケアカハチ", factionName: "アカハチ軍（八重山）", color: "#8a1538",
      officerId: "oyake_akahachi", name: "オヤケアカハチ", reading: "おやけあかはち", title: "八重山の解放者", era: "1500年頃（石垣島・大浜）",
      stats: { leadership: 93, valor: 95, strategy: 84, governance: 78, diplomacy: 76 },
      trait: { id: "yaeyama_liberator", name: "八重山の誇り", description: "重い人頭税から民を解放するため立ち上がった不屈の英雄" },
      trump: { name: "八重山の誇り・解放の烈火", desc: "島の民を守る不屈の気迫で敵陣を押し返す！", kind: "universal" },
      bio: "重い人頭税と貢納に苦しむ八重山の民を解放するため立ち上がった義の英雄。",
      troops: 1200, gold: 480, food: 600, prestige: 60,
      retainers: [
        {
          id: "nagata_ufuya", name: "長田大主", reading: "ながたうふしゅ", title: "石垣の智将", era: "1500年頃（石垣島・波照間）",
          stats: { leadership: 82, valor: 76, strategy: 90, governance: 86, diplomacy: 88 },
          trait: { id: "yaeyama_counsel", name: "八重山の知恵袋", description: "先島の地理と外交に通じた名参謀" },
          trump: { name: "八重山の風読み", desc: "潮目と風を読み切り敵を翻弄する！", kind: "trick" },
          bio: "石垣島の実力者。八重山の民の行く末を案じ、激動の時代を生き抜いた智将。"
        },
        {
          id: "keraikedashiro", name: "慶来慶田城用緒", reading: "けらいけだしろようちょ", title: "西表島の豪族", era: "15世紀末〜16世紀（西表島）",
          stats: { leadership: 84, valor: 86, strategy: 78, governance: 78, diplomacy: 76 },
          trait: { id: "iriomote_hero", name: "西表の海豪", description: "八重山の海を駆ける精強な水軍力" },
          trump: { name: "西表の水軍突撃", desc: "荒海を制する猛攻で敵船団を崩す！", kind: "charge" },
          bio: "西表島・祖納を拠点とした八重山屈指の豪族。"
        }
      ]
    }
  ];

  // 第3シナリオの最終決戦ラスボス：薩摩（島津軍）データ（超強力設定！）
  const SATSUMA_OFFICERS = [
    {
      id: "kabayama_hisataka",
      name: "樺山久高",
      reading: "かばやまひさたか",
      faction: "satsuma",
      originalFaction: "satsuma",
      placeId: "nakijin",
      title: "薩摩侵攻軍・総大将",
      stats: { leadership: 95, valor: 94, strategy: 90, governance: 80, diplomacy: 76 },
      trait: { id: "satsuma_gun", name: "薩摩鉄砲隊", description: "火縄銃と示現流の猛攻（戦闘力+0.22・特別5合死闘）" },
      trump: { name: "島津鉄砲斉射・釣り野伏せ", desc: "圧倒的な鉄砲隊の一斉射撃と伏兵戦術！", kind: "universal" },
      role: "1609年 薩摩軍総大将",
      bio: "慶長14年（1609年）の琉球侵攻で3,000余の薩摩軍を率いた総大将。関ヶ原を生き抜いた歴戦の猛将。",
      isAllstar: true
    },
    {
      id: "hirata_masumune",
      name: "平田増宗",
      reading: "ひらたますむね",
      faction: "satsuma",
      originalFaction: "satsuma",
      placeId: "unten",
      title: "薩摩侵攻軍・副将",
      stats: { leadership: 91, valor: 92, strategy: 86, governance: 76, diplomacy: 72 },
      trait: { id: "satsuma_vanguard", name: "薩摩先鋒", description: "渡海上陸戦と電撃進軍の達人" },
      trump: { name: "示現流一撃必殺", desc: "苛烈な先鋒突撃で敵陣を切り裂く！", kind: "charge" },
      role: "1609年 薩摩軍副将",
      bio: "樺山久高と共に琉球侵攻軍を指揮し、運天港上陸から本島制圧を担った猛将。",
      isAllstar: true
    },
    {
      id: "shimazu_iehisa",
      name: "島津家久",
      reading: "しまづいえひさ",
      faction: "satsuma",
      originalFaction: "satsuma",
      placeId: "amami",
      title: "薩摩藩初代藩主",
      stats: { leadership: 94, valor: 88, strategy: 92, governance: 88, diplomacy: 84 },
      trait: { id: "shimazu_lord", name: "薩摩の雄", description: "島津家の総力を統べる大名" },
      trump: { name: "島津四兄弟の武威", desc: "歴戦の薩摩隼人を率いる圧倒的号令！", kind: "universal" },
      role: "薩摩藩主（島津忠恒）",
      bio: "関ヶ原の戦い後に薩摩藩初代藩主となり、1609年に琉球出兵を命じた戦国大名。",
      isAllstar: true
    }
  ];

  return {
    REMOVED_LAND_EDGES,
    EXTRA_SEA_EDGES,
    EXTRA_ISLAND_PLACES,
    GRAND_LORDS,
    SATSUMA_OFFICERS
  };
});

/* ==========================================================
   琉球三山統一 — 実在史跡・世界遺産 実写写真＆沖縄観光ガイド（全39史跡）
   ========================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports.RyukyuSiteGuide = api;
  }
  if (root) {
    root.RyukyuSiteGuide = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const photoCache = new Map();
  const WIKI_BASE = ["https:", "", "ja.wikipedia.org"].join("/");
  const GOOGLE_BASE = ["https:", "", "www.google.com"].join("/");

  const GUIDE_ENTRIES = {
    shuri: {
      wikiTitle: "首里城",
      altWikiTitles: ["首里城公園", "守礼門"],
      catchphrase: "朱色の王都と石畳の坂道が息づく、琉球450年の心臓部",
      highlights: [
        "正殿復興の歩みとともに味わう、圧巻の琉球石灰岩の城壁・歓会門・瑞泉門",
        "高台の「西のアザナ」から那覇市街・東シナ海・慶良間諸島まで一望する大パノラマ",
        "城下に残る「首里金城町石畳道」の赤瓦とガジュマルが織りなす古都の風情"
      ],
      bestTime: "午前中の爽やかな光、または城壁がライトアップされる夕暮れ〜夜（西のアザナの夕陽も絶景）",
      access: "ゆいレール「首里駅」または「儀保駅」から徒歩約15分（那覇空港から車で約30分）",
      nearby: "玉陵・園比屋武御嶽石門・首里金城町石畳道・龍潭・首里そばの名店街",
      mapQuery: "首里城公園 沖縄",
      fallbackScene: "shuri_title"
    },
    nakijin: {
      wikiTitle: "今帰仁城",
      altWikiTitles: ["今帰仁城跡"],
      catchphrase: "やんばるの深い緑とコバルトブルーの海を抱く、全長1.5kmの天空の城壁",
      highlights: [
        "古生代石灰岩を自然の地形に沿って積み上げた、龍のようにうねる優美な城壁",
        "北山王・攀安知の誇りを伝える主郭からの東シナ海と伊是名・伊平屋島の絶景",
        "1月下旬〜2月上旬に日本一早く咲き誇るカンヒザクラ（寒緋桜）の並木道"
      ],
      bestTime: "1月下旬〜2月上旬の桜まつりシーズン（夜桜ライトアップも人気）／晴天の午前中",
      access: "那覇空港から沖縄自動車道経由・車で約1時間45分（美ら海水族館から車で約15分）",
      nearby: "沖縄美ら海水族館・備瀬のフクギ並木・古宇利島・今帰仁村歴史文化センター",
      mapQuery: "今帰仁城跡 沖縄",
      fallbackScene: "battle_gusuku"
    },
    zakimi: {
      wikiTitle: "座喜味城",
      altWikiTitles: ["座喜味城跡"],
      catchphrase: "名将・護佐丸が築いた、沖縄最古級の石造アーチ門と曲線美の傑作",
      highlights: [
        "くさび石を用いた精巧な石造アーチ門と、計算し尽くされた優美な曲線を描く城壁",
        "城壁の上に登ることができ、残波岬・東シナ海・遠く那覇方面まで見渡せる開放感",
        "併設の「ユンタンザミュージアム」で護佐丸や読谷の歴史・文化をわかりやすく体感"
      ],
      bestTime: "晴れた日の午後〜夕暮れ（石垣が黄金色に染まり、海へ沈む夕日が美しい）",
      access: "那覇空港から車で約1時間（読谷村座喜味・入場無料）",
      nearby: "やちむんの里（読谷の焼き物工房群）・残波岬・体験王国むら咲むら・読谷のカフェ巡り",
      mapQuery: "座喜味城跡 沖縄",
      fallbackScene: "battle_gusuku"
    },
    katsuren: {
      wikiTitle: "勝連城",
      altWikiTitles: ["勝連城跡"],
      catchphrase: "エメラルドグリーンの海と空へ駆け上がる、風雲児・阿麻和利の海城",
      highlights: [
        "360度パノラマで中城湾と太平洋の絶景を見渡す、沖縄屈指の爽快な頂上「一の曲輪」",
        "緑の芝生と白い琉球石灰岩のコントラストが映える、写真映え抜群の階段と城壁",
        "麓の「あまわりパーク」のライブシアター＆最新展示で阿麻和利の物語に没入"
      ],
      bestTime: "晴天の午前〜昼過ぎ（海の色が最も鮮やかなエメラルドグリーンに輝く時間帯）",
      access: "那覇空港から沖縄自動車道・沖縄北IC経由で車で約1時間10分",
      nearby: "海中道路・浜比嘉島・宮城島（果報バンタ）・あまわりパーク",
      mapQuery: "勝連城跡 沖縄",
      fallbackScene: "battle_gusuku"
    },
    nakagusuku: {
      wikiTitle: "中城城",
      altWikiTitles: ["中城城跡"],
      catchphrase: "ペリー提督も驚嘆した、6つの郭が連なる琉球築城術の最高峰",
      highlights: [
        "野面積み・布積み・相方積みと3つの石積み技法がすべて見られる築城の博物館",
        "黒船のペリー提督が「エジプトのピラミッドにも匹敵する精巧さ」と記録したアーチ門",
        "東に中城湾、西に東シナ海を同時に望む、風通しのよい丘陵の散策ルート"
      ],
      bestTime: "朝の澄んだ空気の時間帯、または西日が石垣の陰影を際立たせる午後遅め",
      access: "那覇空港から車で約45分（沖縄自動車道・北中城ICから約10分）",
      nearby: "中村家住宅（国指定重要文化財の古民家）・イオンモール沖縄ライカム・北中城の隠れ家カフェ",
      mapQuery: "中城城跡 沖縄",
      fallbackScene: "battle_gusuku"
    },
    urasoe: {
      wikiTitle: "浦添城",
      altWikiTitles: ["浦添ようどれ", "浦添城跡"],
      catchphrase: "首里以前に栄えた古琉球の王都と、断崖に眠る静謐な王陵「ようどれ」",
      highlights: [
        "英祖王・尚寧王が眠る国指定史跡「浦添ようどれ」の厳かで美しい石造王陵",
        "断崖絶壁の丘陵から西海岸と宜野湾・那覇方面を一望するダイナミックな眺望",
        "「浦添グスク・ようどれ館」で発掘された高麗瓦や古琉球の王都の姿に触れられる"
      ],
      bestTime: "午前中（ようどれの石室に差し込む光が美しく、静かに散策できる）",
      access: "那覇空港から車で約30分／ゆいレール「浦添前田駅」から徒歩約15分",
      nearby: "浦添大公園・港川ステイツサイドタウン（外人住宅カフェ街）・国立劇場おきなわ",
      mapQuery: "浦添城跡 浦添ようどれ 沖縄",
      fallbackScene: "battle_gusuku"
    },
    naha: {
      wikiTitle: "那覇港",
      altWikiTitles: ["波上宮", "福州園", "那覇市"],
      catchphrase: "かつて「浮島」と呼ばれた、アジアの海を結んだ万国津梁の国際貿易港",
      highlights: [
        "中世に海上の島だった那覇と首里を結んだ「長虹堤」の記憶をたどる歴史散策",
        "中国・福州から渡来した久米三十六姓ゆかりの「福州園」や「孔子廟（至聖廟）」",
        "断崖の上に建つ「波上宮」と、港町のにぎわいを今に伝える第一牧志公設市場"
      ],
      bestTime: "昼の散策から夕暮れの那覇港サンセット、夜は国際通り・栄町での沖縄グルメへ",
      access: "那覇空港から車で約10分／ゆいレール「旭橋駅」「県庁前駅」周辺",
      nearby: "福州園・波上宮・対馬丸記念館・国際通り・第一牧志公設市場",
      mapQuery: "福州園 波上宮 那覇",
      fallbackScene: "naha_trade"
    },
    sashiki: {
      wikiTitle: "佐敷城",
      altWikiTitles: ["佐敷上グスク", "南城市"],
      catchphrase: "尚巴志が三山統一の夢を描いた、中城湾を一望するはじまりの丘",
      highlights: [
        "尚思紹・尚巴志父子が拠点とし、琉球統一の第一歩を踏み出した歴史的聖地",
        "第一尚氏ゆかりの「つきしろの宮」が鎮座し、静かな森に包まれた高台の空気感",
        "中城湾の青い海と知念半島を見渡す、南城市ならではの穏やかな絶景"
      ],
      bestTime: "晴れた午前中（中城湾の海が青く輝き、南城市のドライブコースに最適）",
      access: "那覇空港から車で約40分（南城市佐敷）",
      nearby: "斎場御嶽・ニライカナイ橋・知念岬公園・あざまサンサンビーチ・南城の海カフェ",
      mapQuery: "佐敷上グスク 南城市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    shimazoe: {
      wikiTitle: "島添大里城",
      altWikiTitles: ["島添大里城跡", "大里城址公園"],
      catchphrase: "尚巴志が最初に挑んだ堅城、中城湾と南部の海を見下ろす天空の公園",
      highlights: [
        "標高約150mの石灰岩台地から、中城湾・与勝半島・久高島まで見渡す開放的なパノラマ",
        "整然とした琉球石灰岩の城壁と「大里城址公園」の気持ちよい遊歩道",
        "名水「ちんぐぁー（井戸）」など、古琉球の城下暮らしを偲ぶ遺構"
      ],
      bestTime: "晴れた日中の絶景ドライブ、または夜景スポットとしても人気",
      access: "那覇空港から車で約35分（南城市大里）",
      nearby: "おきなわワールド（玉泉洞）・ガンガラーの谷・カフェくるくま・垣花樋川",
      mapQuery: "島添大里城跡 南城市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    tomigusuku: {
      wikiTitle: "豊見城 (琉球)",
      altWikiTitles: ["豊見城城跡", "豊見城市"],
      catchphrase: "ハーリー（爬竜船）発祥の伝承が残る、漫湖を望む南山北部の要衝",
      highlights: [
        "山南王・汪応祖が築き、沖縄伝統の「ハーリー」を伝えたと語られる歴史の舞台",
        "那覇空港からほど近く、豊見城城址公園の丘から漫湖・那覇方面を一望",
        "南山と中山の境界をなした往時の地理関係を実感できるアクセス抜群のスポット"
      ],
      bestTime: "那覇到着日や最終日の立ち寄りに最適／5月の那覇ハーリー時期も歴史ロマン満点",
      access: "那覇空港から車で約15分（豊見城市字豊見城）",
      nearby: "瀬長島ウミカジテラス・DMMかりゆし水族館・イーアス沖縄豊崎・漫湖水鳥湿地センター",
      mapQuery: "豊見城城跡 沖縄",
      fallbackScene: "battle_gusuku"
    },
    shimajiri: {
      wikiTitle: "南山城",
      altWikiTitles: ["島尻大里城", "嘉手志川"],
      catchphrase: "三山時代・最後の決戦の地。金屏風と名水「嘉手志川」の物語が眠る南山の王都",
      highlights: [
        "高嶺小学校の敷地周辺に今も残る、重厚な石垣と「南山神社」の静謐な佇まい",
        "城下に湧き続ける名水「嘉手志川（かでしがー）」— 尚巴志の金屏風伝承の舞台",
        "沖縄本島最南端・糸満の海とサトウキビ畑に囲まれた素朴で力強い風景"
      ],
      bestTime: "晴れた午前〜午後（嘉手志川の澄んだ湧き水と糸満観光をセットで巡るのがおすすめ）",
      access: "那覇空港から車で約30分（糸満市大里・高嶺小学校隣接）",
      nearby: "嘉手志川・糸満お魚センター（海鮮グルメ）・平和祈念公園・琉球ガラス村",
      mapQuery: "南山城跡 糸満市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    itokazu: {
      wikiTitle: "糸数城",
      altWikiTitles: ["糸数城跡"],
      catchphrase: "高さ6m超の巨大な石垣がそびえる、沖縄本島南部最大級の天空の山城",
      highlights: [
        "切石積みと野面積みが共存する、迫力満点の城壁と壮大な城門跡",
        "標高約180mの断崖上から太平洋と南部の緑を一望する、知る人ぞ知る穴場の絶景",
        "観光地化されすぎていないため、600年前のグスクの原風景を静かに味わえる"
      ],
      bestTime: "晴れた午前中（光が石垣に当たり、海の青さと緑のコントラストが最高）",
      access: "那覇空港から車で約40分（南城市玉城糸数）",
      nearby: "玉城城跡・おきなわワールド・ガンガラーの谷・新原（みーばる）ビーチ",
      mapQuery: "糸数城跡 南城市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    yamada: {
      wikiTitle: "山田城 (琉球)",
      altWikiTitles: ["山田グスク", "恩納村"],
      catchphrase: "名将・護佐丸が生まれ育った、恩納村の深い緑に抱かれた静かな古グスク",
      highlights: [
        "護佐丸が座喜味城を築く際に石材を運んだと伝わる、ロマンあふれる歴史遺構",
        "鬱蒼とした亜熱帯の森の中にひっそり佇む石垣と、護佐丸の父祖の墓",
        "恩納村のリゾートビーチエリアのすぐ近くで、沖縄の深い歴史に触れられる穴場"
      ],
      bestTime: "午前中〜昼過ぎ（森の木漏れ日が美しく、歩きやすい靴での散策がおすすめ）",
      access: "那覇空港から車で約55分（沖縄自動車道・石川ICから約15分）",
      nearby: "真栄田岬（青の洞窟）・琉球村・おんなの駅なかゆくい市場・万座毛",
      mapQuery: "山田グスク 恩納村 沖縄",
      fallbackScene: "battle_gusuku"
    },
    iha: {
      wikiTitle: "伊波城",
      altWikiTitles: ["伊波城跡", "伊覇城"],
      catchphrase: "沖縄本島で最も細いくびれ「石川地峡」を見下ろす、北山系按司の山城",
      highlights: [
        "伊波集落の背後にそびえる断崖上のグスクで、金武湾の海を一望する要衝",
        "北山王統の系譜を引く伊覇按司の伝承と、歴史ある石垣・拝所が残る",
        "沖縄の原風景が残る静かな町歩きとリゾートエリアへの好アクセスが魅力"
      ],
      bestTime: "晴れた午前中（金武湾の海景色がクリアに見える）",
      access: "那覇空港から車で約55分（沖縄自動車道・石川ICから約5分）",
      nearby: "ビオスの丘・恩納村リゾートエリア・金武町タコライス発祥の地・石川ビーチ",
      mapQuery: "伊波城跡 うるま市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    goeku: {
      wikiTitle: "越来城",
      altWikiTitles: ["越来グスク", "沖縄市"],
      catchphrase: "尚泰久王と豪傑・鬼大城が駆け抜けた、中部内陸の要衝グスク",
      highlights: [
        "のちに『万国津梁の鐘』を鋳造した尚泰久王（越来王子）と、鬼大城ゆかりの史跡",
        "沖縄市の市街地にありながら静かな緑と拝所が残る、歴史好き必見のスポット",
        "周辺のコザ（沖縄市中心街）のディープな音楽・多文化グルメと合わせて楽しめる"
      ],
      bestTime: "昼間の史跡巡り＋夕方はコザのライブハウスや沖縄そば・タコス巡り",
      access: "那覇空港から車で約45分（沖縄自動車道・沖縄南ICから約10分）",
      nearby: "沖縄こどもの国・東南植物楽園・コザ一番街・プラザハウスショッピングセンター",
      mapQuery: "越来グスク 沖縄市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    nago: {
      wikiTitle: "名護城",
      altWikiTitles: ["名護中央公園", "名護城跡"],
      catchphrase: "名護湾と約2万本の寒緋桜が彩る、やんばるの玄関口",
      highlights: [
        "14世紀の名護按司の居城跡で、現在は「日本さくら名所100選」の名護中央公園",
        "約2万本のカンヒザクラが濃いピンク色に染める1月下旬〜2月の絶景",
        "展望台から見下ろす名護湾と本部半島の雄大な海景色"
      ],
      bestTime: "1月下旬の「名護さくら祭り」シーズンは格別！通年で名護湾の夕陽も美しい",
      access: "那覇空港から沖縄自動車道・許田IC経由で車で約1時間15分",
      nearby: "オリオンハッピーパーク（ビール工場見学）・ナゴパイナップルパーク・道の駅許田・名護そば名店",
      mapQuery: "名護城跡 名護中央公園 沖縄",
      fallbackScene: "battle_gusuku"
    },
    haneji: {
      wikiTitle: "羽地内海",
      altWikiTitles: ["羽地村", "親川グスク", "名護市"],
      catchphrase: "「沖縄の松島」羽地内海を見下ろす、北山攻略の鍵を握った情報の要衝",
      highlights: [
        "穏やかな多島海・羽地内海を見渡す丘陵に築かれた羽地按司の居城跡",
        "北山の動きを中山へ伝えたという史書の逸話が残る、戦略の分岐点",
        "すぐ北には屋我地島・古宇利大橋へと続く沖縄屈指の絶景海ドライブコース"
      ],
      bestTime: "晴れた午前〜昼（羽地内海と古宇利島の海がエメラルド色に輝く）",
      access: "那覇空港から車で約1時間25分（名護市親川・屋我地島手前）",
      nearby: "古宇利島・古宇利オーシャンタワー・屋我地島・羽地ダム・嵐山展望台",
      mapQuery: "親川グスク跡 名護市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    unten: {
      wikiTitle: "運天港",
      altWikiTitles: ["運天", "今帰仁村"],
      catchphrase: "北山王国の外港にして源為朝上陸伝承も残る、歴史が交差する天然の良港",
      highlights: [
        "古宇利島を対岸に望む穏やかな入江で、かつて北山王国の貿易船が行き交った良港",
        "今も伊平屋島・伊是名島へのフェリーが発着する、離島旅のロマンあふれる玄関口",
        "1609年の薩摩軍上陸地でもあり、古琉球から近世までの海のドラマが凝縮"
      ],
      bestTime: "晴れた午前中（フェリーの発着風景と古宇利大橋の遠景が爽快）",
      access: "那覇空港から車で約1時間40分（今帰仁村運天）",
      nearby: "古宇利大橋・ワルミ大橋・今帰仁城跡・運天森園地（大北墓）",
      mapQuery: "運天港 今帰仁村 沖縄",
      fallbackScene: "naha_trade"
    },
    kushi: {
      wikiTitle: "大浦湾",
      altWikiTitles: ["久志村", "名護市"],
      catchphrase: "やんばるの深い森と手つかずの東海岸を望む、秘境の山城跡",
      highlights: [
        "西海岸のにぎわいとは対照的な、素朴で豊かな東海岸やんばるの自然",
        "大浦湾のマングローブ林や美しいサンゴの海を巡るカヤック体験も人気",
        "名護・羽地と中部東岸を結んだ古の街道の面影を感じられるエリア"
      ],
      bestTime: "晴れた日中のやんばるドライブ／干潮・満潮に合わせたマングローブ散策",
      access: "那覇空港から車で約1時間20分（名護市久志・東海岸エリア）",
      nearby: "わんさか大浦パーク・大浦マングローブロード・カヌチャリゾート・二見情話の里",
      mapQuery: "久志グスク 名護市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    nejame: {
      wikiTitle: "根謝銘城",
      altWikiTitles: ["大宜味村", "根謝銘グスク"],
      catchphrase: "世界自然遺産やんばるの森と喜如嘉の里を見下ろす、国頭按司の山城",
      highlights: [
        "自然の急斜面と堀切を活かした、北部・国頭按司の居城に比定される山城跡",
        "麓には国の重要無形文化財「喜如嘉の芭蕉布」の里と長寿の村・大宜味の原風景",
        "シークヮーサー畑と青い海、やんばるの森が織りなす癒やしの風景"
      ],
      bestTime: "秋（9〜11月）のシークヮーサー収穫期、または新緑の春",
      access: "那覇空港から車で約1時間45分（国頭郡大宜味村謝名城）",
      nearby: "喜如嘉の芭蕉布会館・大宜味シークヮーサーパーク・ター滝・辺戸岬",
      mapQuery: "根謝銘グスク 大宜味村 沖縄",
      fallbackScene: "battle_gusuku"
    },
    miyako: {
      wikiTitle: "漲水御嶽",
      altWikiTitles: ["仲宗根豊見親の墓", "宮古島"],
      catchphrase: "ミヤコブルーの海と仲宗根豊見親の誇りが息づく、サンゴ礁の楽園",
      highlights: [
        "宮古島創世神話が伝わり、仲宗根豊見親が石垣を築いた神聖な「漲水御嶽」",
        "国指定史跡「仲宗根豊見親の墓」と、宮古の歴史・海人文化を伝える宮古島市総合博物館",
        "与那覇前浜ビーチや伊良部大橋など、世界屈指の透明度を誇るミヤコブルーの絶景"
      ],
      bestTime: "4〜6月（梅雨前後）と10〜11月（台風が少なく海も穏やかで過ごしやすい）",
      access: "那覇空港から飛行機で約50分（宮古空港から漲水御嶽・平良市街まで車で約15分）",
      nearby: "仲宗根豊見親の墓・伊良部大橋・与那覇前浜ビーチ・池間大橋・宮古そばの名店",
      mapQuery: "漲水御嶽 宮古島 沖縄",
      fallbackScene: "naha_trade"
    },
    yaeyama: {
      wikiTitle: "フルスト原遺跡",
      altWikiTitles: ["オヤケアカハチ", "石垣島"],
      catchphrase: "八重山の義の英雄オヤケアカハチの魂が宿る、碧い海とサンゴの島・石垣",
      highlights: [
        "オヤケアカハチの居城跡と伝わる国指定史跡「フルスト原遺跡」のサンゴ石垣",
        "大浜海岸に立つオヤケアカハチ像と、八重山の民を想う熱い歴史ロマン",
        "川平湾のエメラルドグリーンの海や、竹富島・西表島への離島アイランドホッピング"
      ],
      bestTime: "3〜5月（うりずん）と10〜11月／夜は国内初の星空保護区で満天の天の川",
      access: "那覇空港から飛行機で約1時間（新石垣空港からフルスト原遺跡まで車で約15分）",
      nearby: "フルスト原遺跡・川平湾・竹富島の赤瓦集落・ユーグレナモール・石垣牛グルメ",
      mapQuery: "フルスト原遺跡 石垣島 沖縄",
      fallbackScene: "battle_gusuku"
    },
    kume: {
      wikiTitle: "宇江城城",
      altWikiTitles: ["宇江城城跡", "久米島"],
      catchphrase: "標高310m・沖縄県内最高所！360度すべてが海と空に包まれる天空の城",
      highlights: [
        "沖縄県内で最も高い場所に築かれた国指定史跡の山城で、島全体と水平線を一望",
        "久米島最古級の歴史を秘めた石垣と、晴れの日には遠く沖縄本島まで望む爽快感",
        "「はての浜」の真っ白な砂州と久米島紬、車えびグルメなど離島旅の魅力が満載"
      ],
      bestTime: "晴天の午前〜夕方（夕陽と雲海のような海のグラデーションが圧巻）",
      access: "那覇空港から飛行機で約35分（または泊港からフェリーで約3時間半）／空港から車で約25分",
      nearby: "はての浜・畳石・比屋定バンタ・久米島具志川城跡・久米島紬ユイマール館",
      mapQuery: "宇江城城跡 久米島 沖縄",
      fallbackScene: "battle_gusuku"
    },
    izena: {
      wikiTitle: "伊是名城",
      altWikiTitles: ["伊是名城跡", "伊是名島"],
      catchphrase: "三方を断崖と碧い海に囲まれた要塞、第二尚氏・尚円王（金丸）の故郷",
      highlights: [
        "海抜約100mの切り立った岩山に築かれた「伊是名城跡」と王家ゆかりの「伊是名玉御殿」",
        "尚円王（金丸）生誕の地・諸見集落のフクギ並木と、古琉球のままの穏やかな島時間",
        "観光地化されすぎていない透明な海と、満天の星空に包まれる贅沢な離島旅"
      ],
      bestTime: "4〜10月の晴れた日（運天港からのフェリー旅そのものが絶景クルーズ）",
      access: "今帰仁村・運天港からフェリーで約55分（伊是名村仲田港から車で約10分）",
      nearby: "伊是名玉御殿・尚円王生誕地碑・銘苅家住宅・ギタラ展望台・二見ヶ浦海岸",
      mapQuery: "伊是名城跡 伊是名島 沖縄",
      fallbackScene: "battle_gusuku"
    },
    amami: {
      wikiTitle: "奄美大島",
      altWikiTitles: ["赤木名城", "奄美市"],
      catchphrase: "世界自然遺産の原生林と琉球北方史の舞台が重なる、碧き黒潮の島",
      highlights: [
        "古琉球期に王府の北方拠点が置かれた笠利・赤木名エリアの史跡と美しいサンゴ礁",
        "世界自然遺産のマングローブ原生林カヌーや、アマミノクロウサギに出会うナイトツアー",
        "郷土料理「鶏飯（けいはん）」や大島紬など、琉球と薩摩が交差する独自の島文化"
      ],
      bestTime: "4〜6月・10〜11月（海も森のトレッキングも快適なベストシーズン）",
      access: "奄美空港から笠利・赤木名エリアへ車で約15分（那覇・東京・大阪から直行便あり）",
      nearby: "あやまる岬・黒潮の森マングローブパーク・金作原原生林・奄美パーク・田中一村記念美術館",
      mapQuery: "奄美大島 笠利 赤木名",
      fallbackScene: "naha_trade"
    },
    wh_sefa: {
      wikiTitle: "斎場御嶽",
      altWikiTitles: ["斎場御嶽（せーふぁうたき）"],
      catchphrase: "巨大な岩が織りなす神秘の空間。神の島・久高島を遥拝する琉球最高の聖地",
      highlights: [
        "2枚の巨岩が寄りかかって三角形の空間をつくる象徴的スポット「三庫理（サングーイ）」",
        "三庫理の奥の遥拝所から望む、琉球創世の聖地「久高島」と真っ青な太平洋",
        "聞得大君の就任儀式が行われた「大庫理」「寄満」など、静謐な祈りの空間"
      ],
      bestTime: "開館直後の朝9時台（観光客が少なく、木漏れ日と静寂に包まれた神聖な空気を体感できる）",
      access: "那覇空港から車で約50分（南城市知念・がんじゅう駅南城から徒歩約10分）",
      nearby: "知念岬公園・ニライカナイ橋・久高島（安座真港から高速船15分）・知念城跡",
      mapQuery: "斎場御嶽 南城市 沖縄",
      fallbackScene: "shuri_title"
    },
    wh_sonohyan: {
      wikiTitle: "園比屋武御嶽",
      altWikiTitles: ["園比屋武御嶽石門"],
      catchphrase: "琉球国王が旅の無事を祈った、首里城の隣に佇む精緻な琉球石灰岩の石門",
      highlights: [
        "守礼門から首里城歓会門へ向かう途中にある、琉球石造建築の粋を集めた美しい石門",
        "門の奥は神聖な森（御嶽）となっており、人は通らず礼拝所として敬われてきた歴史",
        "首里城散策とセットで必ず立ち寄りたい、世界遺産構成資産のひとつ"
      ],
      bestTime: "朝〜午前中（守礼門とあわせて撮影しやすく、木陰が心地よい）",
      access: "ゆいレール「首里駅」から徒歩約15分（首里城公園・守礼門すぐ東隣）",
      nearby: "首里城公園・守礼門・玉陵・龍潭・円覚寺跡",
      mapQuery: "園比屋武御嶽石門 那覇 沖縄",
      fallbackScene: "shuri_title"
    },
    wh_tamaudun: {
      wikiTitle: "玉陵",
      altWikiTitles: ["玉陵（たまうどぅん）"],
      catchphrase: "第二尚氏の歴代国王が眠る、白亜の琉球石灰岩が荘厳に輝く王陵",
      highlights: [
        "尚真王が1501年に築いた、沖縄最大の破風墓形式による壮麗な石造王陵",
        "白い珊瑚砂が敷き詰められた前庭と、東室・中室・西室の3つに分かれた墓室の構造美",
        "地下展示室では貴重な厨子甕（蔵骨器）や「玉陵碑文」の解説もじっくり見学可能"
      ],
      bestTime: "晴れた午前中（白い琉球石灰岩と青い空のコントラストが際立つ）",
      access: "ゆいレール「首里駅」から徒歩約15分（首里城・守礼門から徒歩約3分）",
      nearby: "首里城公園・首里金城町石畳道・首里琉染（サンゴ染め体験）・龍潭",
      mapQuery: "玉陵 首里 那覇 沖縄",
      fallbackScene: "shuri_title"
    },
    wh_shikinaen: {
      wikiTitle: "識名園",
      altWikiTitles: ["識名園（しきなえん）"],
      catchphrase: "中国からの冊封使をもてなした、赤瓦の御殿と石橋が映える琉球王家の迎賓庭園",
      highlights: [
        "琉球石灰岩のアーチ石橋と中国風の六角堂、赤瓦の御殿が池に映り込む廻遊式庭園",
        "南国のガジュマルやバナナが揺れる水辺の散策路と、海をあえて見せない巧みな借景",
        "那覇市街にありながら静けさに包まれ、王族の優雅なひとときを追体験できる空間"
      ],
      bestTime: "午前中〜昼下がり（水面への映り込みが美しく、御殿の縁側でそよ風を感じられる）",
      access: "那覇空港から車で約25分／首里城から車で約10分（那覇市真地）",
      nearby: "首里城公園・金城ダム・やちむん通り（壺屋）・那覇の沖縄そば名店",
      mapQuery: "識名園 那覇 沖縄",
      fallbackScene: "shuri_title"
    },
    tamagusuku_ruin: {
      wikiTitle: "玉城城",
      altWikiTitles: ["玉城城跡"],
      catchphrase: "自然の岩をくり抜いた神秘の丸穴城門と、東シナ海・太平洋を望む開闢の古グスク",
      highlights: [
        "琉球の創世神アマミキヨが築いたと伝わる、神秘的な雰囲気の石の丸門（城門）",
        "夏至の朝に城門の穴から太陽の光が差し込む幻想的な光景でも有名",
        "南部の海と久高島・奥武島を見下ろす、心が洗われるような静かな高台"
      ],
      bestTime: "晴れた午前中（特に夏至の早朝は神秘的／普段も人が少なく穴場）",
      access: "那覇空港から車で約40分（南城市玉城）",
      nearby: "奥武島（天ぷら名所）・百名ビーチ・浜辺の茶屋・糸数城跡",
      mapQuery: "玉城城跡 南城市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    chinen_ruin: {
      wikiTitle: "知念城",
      altWikiTitles: ["知念城跡"],
      catchphrase: "切石積みの優雅なアーチ門と、苔むす古城石垣が対をなす南城の隠れた名城",
      highlights: [
        "18世紀に整備された精巧な切石積みのアーチ門と、古琉球の野面積み石垣の見事な対比",
        "斎場御嶽のすぐ近くにあり、琉球国王の東御廻り（あがりうまーい）の巡礼地",
        "緑の芝生と石垣が美しく整備され、静かに写真撮影を楽しめるスポット"
      ],
      bestTime: "斎場御嶽とセットで午前〜昼に巡るのがベスト",
      access: "那覇空港から車で約45分（斎場御嶽から車で約5分）",
      nearby: "斎場御嶽・知念岬公園・ニライカナイ橋・カフェくるくま",
      mapQuery: "知念城跡 南城市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    agena_ruin: {
      wikiTitle: "安慶名城",
      altWikiTitles: ["安慶名城跡"],
      catchphrase: "天然の巨岩と野面積みの石垣が溶け合う、うるま市の重厚な要害グスク",
      highlights: [
        "自然の石灰岩塊をそのまま城壁の一部に取り込んだ、力強く立体的な築城美",
        "自然岩をくり抜いた迫力のある城門跡と、桜の季節の華やかな安慶名中央公園",
        "勝連城跡とあわせて巡りたい、うるま市の歴史ロマンあふれる国指定史跡"
      ],
      bestTime: "1〜2月の桜シーズン、または晴れた午前中",
      access: "那覇空港から車で約1時間（うるま市安慶名・沖縄北ICから約15分）",
      nearby: "勝連城跡・具志川城跡（うるま）・東南植物楽園",
      mapQuery: "安慶名城跡 うるま市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    gushikawa_itoman_ruin: {
      wikiTitle: "具志川城 (糸満市)",
      altWikiTitles: ["具志川城跡 (糸満市)", "具志川城"],
      catchphrase: "本島最南端の青い海へ突き出す断崖の上！波音と潮風に包まれる絶景の海城",
      highlights: [
        "三方を高さ約17mの断崖と真っ青な東シナ海に囲まれた、スリルと絶景のロケーション",
        "海へ通じる不思議な縦穴「ヒーフチミー（火吹き穴）」など独特の遺構",
        "久米島から渡ってきた按司の伝承が残る、写真好きに大人気の隠れ絶景スポット"
      ],
      bestTime: "晴れた昼間（海のエメラルドブルーが断崖の下に広がる）〜サンセット",
      access: "那覇空港から車で約35分（糸満市喜屋武・喜屋武岬近く）",
      nearby: "喜屋武岬・平和祈念公園・ひめゆりの塔・琉球ガラス村・糸満お魚センター",
      mapQuery: "具志川城跡 糸満市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    gushikawa_uruma_ruin: {
      wikiTitle: "具志川城 (うるま市)",
      altWikiTitles: ["具志川城跡 (うるま市)"],
      catchphrase: "与勝半島の付け根を守る、静かな森と石垣の古グスク",
      highlights: [
        "糸満の具志川城と同じ名を持ち、天願川流域の要衝を守った国指定史跡",
        "発掘調査で中国産青磁や古銭が出土し、往時の豊かな交易ぶりを伝える",
        "勝連城跡・海中道路へ向かうドライブ途中に立ち寄れる歴史スポット"
      ],
      bestTime: "晴れた午前〜昼過ぎ",
      access: "那覇空港から車で約1時間（うるま市具志川）",
      nearby: "勝連城跡・安慶名城跡・海中道路",
      mapQuery: "具志川城跡 うるま市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    chibana_ruin: {
      wikiTitle: "知花城",
      altWikiTitles: ["知花城跡", "鬼大城"],
      catchphrase: "琉球随一の猛将・鬼大城（大城賢雄）の居城跡と墓が残る歴史の丘",
      highlights: [
        "阿麻和利討伐で名を馳せた豪傑・鬼大城の居城跡として伝わる沖縄市指定史跡",
        "丘陵上にひっそり佇む「鬼大城の墓」と、往時を偲ぶ石垣・拝所",
        "高台から中部市街地と海を見渡す静かな散策コース"
      ],
      bestTime: "晴れた午前〜午後（歩きやすい靴がおすすめ）",
      access: "那覇空港から車で約50分（沖縄自動車道・沖縄北ICから約5分）",
      nearby: "東南植物楽園・越来グスク跡・ビオスの丘・コザ市街",
      mapQuery: "知花城跡 沖縄市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    chatan_ruin: {
      wikiTitle: "北谷城",
      altWikiTitles: ["北谷城跡", "北谷町"],
      catchphrase: "アメリカンビレッジのすぐ背後に広がる、古琉球の陶磁器が眠る眺望の台地",
      highlights: [
        "西海岸の美しい海を見渡す台地上に築かれた沖縄県指定史跡",
        "発掘調査で中国産青磁・白磁や炭化米が見つかり、古琉球の豊かな暮らしを物語る",
        "にぎやかな北谷・美浜エリアから車でわずかな距離で歴史に浸れるギャップが魅力"
      ],
      bestTime: "昼に史跡を巡り、夕方は北谷サンセットビーチ＆アメリカンビレッジへ",
      access: "那覇空港から車で約40分（中頭郡北谷町吉原）",
      nearby: "美浜アメリカンビレッジ・サンセットビーチ・アラハビーチ・北谷のカフェ",
      mapQuery: "北谷城跡 北谷町 沖縄",
      fallbackScene: "battle_gusuku"
    },
    kakinohana_ruin: {
      wikiTitle: "垣花樋川",
      altWikiTitles: ["垣花城", "南城市"],
      catchphrase: "全国名水百選「垣花樋川」と太平洋の絶景を抱く、南城の癒やしグスク",
      highlights: [
        "眼下に太平洋と久高島が広がる断崖のグスクと、名水百選「垣花樋川（かきのはなひーじゃー）」",
        "石畳の坂を下ると出会える、澄んだ湧き水とクレソンが揺れる美しい水辺の風景",
        "南城市の人気カフェ巡りと組み合わせたい、極上のスロー旅スポット"
      ],
      bestTime: "晴れた午前〜昼（太陽に照らされた湧き水と海の青さが格別）",
      access: "那覇空港から車で約40分（南城市玉城垣花）",
      nearby: "垣花樋川・カフェくるくま・百名ビーチ・玉城城跡・奥武島",
      mapQuery: "垣花樋川 垣花城跡 南城市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    oshiro_ruin: {
      wikiTitle: "大城城",
      altWikiTitles: ["島添大里城", "南城市"],
      catchphrase: "島添大里城の南に連なり、南城の豊かな緑に抱かれた静かな古グスク",
      highlights: [
        "尚巴志ゆかりの島添大里城跡のすぐ南方に位置する、南部の歴史ロマンを感じる城跡",
        "周囲に広がる南城市ののどかな畑と亜熱帯の森が、往時の集落の空気を伝える",
        "南城グスク巡り（佐敷・島添大里・糸数・玉城）のマニアックな隠し玉スポット"
      ],
      bestTime: "晴れた日中の南城グスク巡りドライブで立ち寄るのがおすすめ",
      access: "那覇空港から車で約35分（南城市大里大城）",
      nearby: "島添大里城跡・おきなわワールド・ガンガラーの谷・玉城城跡",
      mapQuery: "大城グスク 南城市 沖縄",
      fallbackScene: "battle_gusuku"
    },
    kyan_ruin: {
      wikiTitle: "喜屋武岬",
      altWikiTitles: ["具志川城 (糸満市)", "糸満市"],
      catchphrase: "沖縄本島最南端・喜屋武岬の断崖と青い水平線を望む、南山圏の海の砦",
      highlights: [
        "沖縄本島最南端のダイナミックな断崖「喜屋武岬（きゃんみさき）」にほど近い沿岸グスク",
        "南山王国の海上見張り拠点として東シナ海と太平洋の合流点を見守った立地",
        "すぐ近くの具志川城跡（糸満）とセットで巡る、最南端の絶景ドライブコース"
      ],
      bestTime: "晴れた昼間〜夕暮れ（水平線に沈む夕陽が壮大）",
      access: "那覇空港から車で約35分（糸満市喜屋武）",
      nearby: "喜屋武岬・具志川城跡（糸満）・平和祈念公園・琉球ガラス村",
      mapQuery: "喜屋武岬 糸満市 沖縄",
      fallbackScene: "naha_trade"
    }
  };

  const ALIAS_MAP = {
    wh_shuri: "shuri",
    wh_nakijin: "nakijin",
    wh_zakimi: "zakimi",
    wh_katsuren: "katsuren",
    wh_nakagusuku: "nakagusuku"
  };

  function getGuide(siteId, fallbackInfo = {}) {
    const key = ALIAS_MAP[siteId] || siteId;
    const base = GUIDE_ENTRIES[key];
    if (base) {
      return {
        id: key,
        ...base,
        name: fallbackInfo.name || base.wikiTitle,
        reading: fallbackInfo.reading || "",
        area: fallbackInfo.area || "",
        siteNote: fallbackInfo.siteNote || "",
        isWorldHeritage: !!fallbackInfo.isWorldHeritage || ["shuri", "nakijin", "zakimi", "katsuren", "nakagusuku", "wh_sefa", "wh_sonohyan", "wh_tamaudun", "wh_shikinaen"].includes(key)
      };
    }
    const cleanName = String(fallbackInfo.name || siteId || "沖縄の史跡").replace(/（.*?）/g, "").trim();
    return {
      id: siteId || cleanName,
      wikiTitle: cleanName.replace(/跡$/, ""),
      altWikiTitles: [cleanName],
      name: fallbackInfo.name || cleanName,
      reading: fallbackInfo.reading || "",
      area: fallbackInfo.area || "沖縄",
      siteNote: fallbackInfo.siteNote || "",
      isWorldHeritage: !!fallbackInfo.isWorldHeritage,
      catchphrase: "琉球の歴史と沖縄の青い空が交差する、実在のグスク・史跡",
      highlights: [
        fallbackInfo.siteNote || "琉球三山時代の面影を残す歴史ある史跡・城跡です。",
        "現地の地形や海との位置関係を肌で感じると、ゲーム内の戦略がよりリアルに蘇ります。"
      ],
      bestTime: "晴れた午前〜午後（沖縄の日差し対策と歩きやすい靴がおすすめ）",
      access: `${fallbackInfo.area || "沖縄県内"}（Googleマップで正確なルートを確認できます）`,
      nearby: "周辺のグスク跡・沖縄そばの名店・海辺の展望スポット",
      mapQuery: `${cleanName} 沖縄`,
      fallbackScene: "battle_gusuku"
    };
  }

  async function fetchWikiSummary(title) {
    if (!title) return null;
    try {
      const url = `${WIKI_BASE}/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) return null;
      const data = await res.json();
      const imgUrl = data?.originalimage?.source || data?.thumbnail?.source || null;
      const thumbUrl = data?.thumbnail?.source || imgUrl;
      return {
        title: data.title || title,
        imgUrl,
        thumbUrl,
        extract: data.extract || "",
        wikiUrl: data?.content_urls?.desktop?.page || `${WIKI_BASE}/wiki/${encodeURIComponent(title)}`
      };
    } catch (_) {
      return null;
    }
  }

  async function fetchWikiSearchImage(query) {
    if (!query) return null;
    try {
      const url = `${WIKI_BASE}/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=4&prop=pageimages|info&inprop=url&pithumbsize=1200`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});
      pages.sort((a, b) => (a.index || 99) - (b.index || 99));
      const withImg = pages.find((p) => p?.thumbnail?.source);
      if (!withImg) return null;
      return {
        title: withImg.title,
        imgUrl: withImg.thumbnail.source,
        thumbUrl: withImg.thumbnail.source,
        extract: "",
        wikiUrl: withImg.fullurl || `${WIKI_BASE}/wiki/${encodeURIComponent(withImg.title)}`
      };
    } catch (_) {
      return null;
    }
  }

  async function fetchSitePhoto(guide) {
    const cacheKey = guide.id || guide.wikiTitle;
    if (photoCache.has(cacheKey)) return photoCache.get(cacheKey);

    const candidates = [guide.wikiTitle, ...(guide.altWikiTitles || [])].filter(Boolean);
    let bestTextOnly = null;

    for (const title of candidates) {
      const info = await fetchWikiSummary(title);
      if (info && info.imgUrl) {
        const result = { ...info, ok: true };
        photoCache.set(cacheKey, result);
        return result;
      }
      if (info && !bestTextOnly) bestTextOnly = info;
    }

    const searchHit = await fetchWikiSearchImage(`${guide.wikiTitle} 沖縄`);
    if (searchHit && searchHit.imgUrl) {
      const result = {
        ...searchHit,
        extract: bestTextOnly?.extract || searchHit.extract || "",
        wikiUrl: bestTextOnly?.wikiUrl || searchHit.wikiUrl,
        ok: true
      };
      photoCache.set(cacheKey, result);
      return result;
    }

    const fallback = {
      ok: false,
      title: bestTextOnly?.title || guide.wikiTitle,
      imgUrl: null,
      thumbUrl: null,
      extract: bestTextOnly?.extract || "",
      wikiUrl: bestTextOnly?.wikiUrl || `${WIKI_BASE}/wiki/Special:Search?search=${encodeURIComponent(guide.wikiTitle)}`
    };
    photoCache.set(cacheKey, fallback);
    return fallback;
  }

  function buildLinks(guide, fetchedWikiUrl) {
    const mapUrl = `${GOOGLE_BASE}/maps/search/?api=1&query=${encodeURIComponent(guide.mapQuery || (guide.name + " 沖縄"))}`;
    const photoSearchUrl = `${GOOGLE_BASE}/search?tbm=isch&q=${encodeURIComponent((guide.mapQuery || guide.name) + " 史跡 風景")}`;
    const wikiUrl = fetchedWikiUrl || `${WIKI_BASE}/wiki/${encodeURIComponent(guide.wikiTitle || guide.name)}`;
    return { mapUrl, photoSearchUrl, wikiUrl };
  }

  return {
    GUIDE_ENTRIES,
    getGuide,
    fetchSitePhoto,
    buildLinks
  };
});
