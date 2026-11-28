/* ==========================================================
   琉球三山統一 — 琉球音階＆合戦オーケストラ BGM シンセサイザー（Web Audio API）
   ・完全オリジナル3曲：
     1) map    : 「首里の風」（琉球音階・三線・琉球笛・島太鼓の穏やかな戦略曲）
     2) battle : 「グスク攻防」（D短調＆琉球戦太鼓・合戦ブラス・疾走三線の重厚な戦曲）
     3) boss   : 「八重山の烈火」（Eフリジアン・怒涛の連打太鼓＆咆哮ホルンの決戦曲）
   ・外部音声ファイル不要（file:// 直開きでも確実に再生）
   ========================================================== */
(function (root) {
  "use strict";

  // 音階周波数テーブル（琉球音階＋短調／フリジアン戦曲対応）
  const N = {
    A2: 110.00, Bb2: 116.54, B2: 123.47,
    C3: 130.81, Cs3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
    C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
    C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Gs5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
    C6: 1046.50, D6: 1174.66, E6: 1318.51
  };

  // ==================== 楽曲データ（1ステップ＝8分音符） ====================

  // 1. 戦略マップ曲「首里の風」（16小節＝128ステップ、BPM 96・C琉球音階）
  const MAP_TRACK = {
    name: "首里の風",
    style: "peace",
    bpm: 96,
    length: 128,
    sanshin: [
      // Bar 1-4
      "C4", null, "E4", "F4", "G4", null, "G4", "F4",
      "E4", null, "F4", "G4", "F4", null, "E4", null,
      "C4", null, "E4", "G4", "B4", null, "C5", null,
      "B4", null, "G4", "F4", "G4", null, null, null,
      // Bar 5-8
      "C5", null, "B4", "G4", "F4", null, "E4", "F4",
      "G4", null, "F4", "E4", "F4", null, "C4", null,
      "E4", null, "F4", "G4", "B4", "G4", "F4", "E4",
      "C4", null, null, null, "G3", null, "C4", null,
      // Bar 9-12（展開部：海と城を望む伸びやかな旋律）
      "G4", null, "B4", "C5", "E5", null, "C5", "B4",
      "C5", null, "G4", "F4", "G4", null, null, null,
      "E5", null, "F5", "G5", "F5", "E5", "C5", "B4",
      "C5", null, "B4", "G4", "G4", null, null, null,
      // Bar 13-16（結び）
      "F4", null, "G4", "B4", "C5", null, "B4", "G4",
      "F4", null, "E4", "C4", "E4", null, "F4", "G4",
      "B4", null, "C5", "B4", "G4", "F4", "E4", "F4",
      "C4", null, "E4", "G4", "C5", null, null, null,
    ],
    flute: [
      ...new Array(64).fill(null),
      "G5", null, null, null, "E5", null, null, null,
      "C5", null, null, "B4", "G4", null, null, null,
      "E5", null, "F5", null, "G5", null, "E5", null,
      "C5", null, null, null, "B4", null, null, null,
      "F5", null, null, null, "E5", null, "C5", null,
      "G4", null, null, null, "C5", null, "E5", null,
      "B4", null, "C5", null, "G4", null, "F4", null,
      "C5", null, null, null, null, null, null, null,
    ],
    brass: new Array(128).fill(null),
    bass: [
      "C3", null, null, null, "G3", null, null, null,
      "F3", null, null, null, "C3", null, null, null,
      "C3", null, null, null, "G3", null, null, null,
      "G3", null, null, null, "G3", null, null, null,
      "C3", null, null, null, "F3", null, null, null,
      "G3", null, null, null, "C3", null, null, null,
      "F3", null, null, null, "G3", null, null, null,
      "C3", null, null, null, "C3", null, null, null,
      "C3", null, null, null, "G3", null, null, null,
      "F3", null, null, null, "G3", null, null, null,
      "C3", null, null, null, "E3", null, null, null,
      "G3", null, null, null, "G3", null, null, null,
      "F3", null, null, null, "C3", null, null, null,
      "F3", null, null, null, "C3", null, null, null,
      "G3", null, null, null, "G3", null, null, null,
      "C3", null, null, null, "C3", null, null, null,
    ],
    perc: [
      "D", null, null, "p", null, null, "p", null
    ]
  };

  // 2. 合戦シアター曲「グスク攻防」（16小節＝128ステップ、BPM 138・D短調／戦国歴史劇風）
  //    A部(1-4): 緊迫した陣太鼓と三線刻み ／ B部(5-8): 勇壮な戦角笛（ブラス）旋律
  //    C部(9-12): 城壁突撃のクライマックス ／ D部(13-16): 鼓動の高まりから再突撃
  const BATTLE_TRACK = {
    name: "グスク攻防",
    style: "battle",
    bpm: 138,
    length: 128,
    // 鋭い三線リフ（戦の緊迫感・Dマイナー＆都節の緊張音Eb/C#）
    sanshin: [
      // Bar 1-4 (A: 対陣・緊迫)
      "D4", "D4", "A4", "D4", "F4", "G4", "A4", "G4",
      "D4", "D4", "Bb4", "A4", "G4", "F4", "E4", "A3",
      "D4", "D4", "A4", "D4", "C5", "Bb4", "A4", "G4",
      "A4", null, "G4", "F4", "E4", "F4", "G4", "A4",
      // Bar 5-8 (B: 進軍・激突)
      "D4", "A4", "F4", "A4", "D4", "A4", "G4", "F4",
      "Bb3", "F4", "D4", "F4", "C4", "G4", "E4", "G4",
      "D4", "A4", "F4", "A4", "Bb3", "F4", "A4", "G4",
      "A3", "E4", "A4", "Cs5", "A4", "G4", "F4", "E4",
      // Bar 9-12 (C: グスク城壁突撃・高揚)
      "D5", "A4", "D5", "F5", "E5", "D5", "C5", "A4",
      "Bb4", "F4", "Bb4", "D5", "C5", "Bb4", "A4", "G4",
      "F4", "A4", "C5", "F5", "E5", "C5", "G4", "C5",
      "A4", "A4", "Bb4", "A4", "G4", "F4", "E4", "A4",
      // Bar 13-16 (D: 決死の攻防・折り返し)
      "D4", "F4", "A4", "D5", "C5", "A4", "G4", "F4",
      "Eb4", "G4", "Bb4", "Eb5", "D5", "Bb4", "A4", "G4",
      "A4", "E4", "A4", "Cs5", "E5", "Cs5", "A4", "G4",
      "D4", "D4", "A4", "F4", "D4", null, "A3", "Cs4",
    ],
    // 勇壮な戦ブラス／弦リード（低〜中音域で歴史シミュレーションの重厚さを演出）
    brass: [
      // Bar 1-4 (抑えた低音ホーンの威圧)
      "D3", null, null, null, "A3", null, null, null,
      "Bb3", null, null, null, "A3", null, "G3", null,
      "F3", null, null, null, "G3", null, null, null,
      "A3", null, null, null, "A3", null, "G3", null,
      // Bar 5-8 (B: 堂々たる主旋律！)
      "D4", null, null, "E4", "F4", null, "G4", "A4",
      "Bb4", null, "A4", "G4", "C5", null, "G4", null,
      "A4", null, "F4", "G4", "Bb4", null, "A4", "G4",
      "A4", null, null, null, "A4", null, null, null,
      // Bar 9-12 (C: 高音域への飛翔)
      "D5", null, null, "C5", "A4", null, "F4", "A4",
      "Bb4", null, null, "C5", "D5", null, "C5", "Bb4",
      "C5", null, "A4", "F4", "G4", null, "C5", null,
      "A4", null, null, "Bb4", "A4", null, "E4", null,
      // Bar 13-16 (D: 激戦の締め)
      "D5", null, "A4", null, "F4", null, "A4", null,
      "Eb5", null, "Bb4", null, "G4", null, "Bb4", null,
      "A4", null, "Cs5", null, "E5", null, "Cs5", null,
      "D5", null, null, null, "D4", null, null, null,
    ],
    // 鋭い戦笛（後半のクライマックスで熱く切り込む）
    flute: [
      ...new Array(32).fill(null),
      // Bar 5-8
      null, null, null, null, "A5", null, "G5", "F5",
      "F5", null, null, null, "G5", null, "E5", null,
      "D5", null, null, "F5", "G5", null, "F5", "E5",
      "E5", null, "A5", null, "E5", null, null, null,
      // Bar 9-12
      "D6", null, null, "C6", "A5", null, "G5", "A5",
      "Bb5", null, null, "A5", "G5", null, "F5", "G5",
      "A5", null, "F5", null, "G5", null, "E5", null,
      "A5", null, "G5", "F5", "E5", null, "Cs5", null,
      // Bar 13-16
      "D5", null, "F5", null, "A5", null, "D6", null,
      "Eb6", null, "D6", "Bb5", "G5", null, null, null,
      "A5", null, "Cs6", null, "E6", null, null, null,
      "D6", null, null, null, null, null, null, null,
    ],
    // 重厚な行軍低音
    bass: [
      "D3", "D3", null, "D3", "A2", null, "D3", null,
      "Bb2", "Bb2", null, "Bb2", "A2", null, "A2", "C3",
      "D3", "D3", null, "D3", "G3", null, "F3", null,
      "A2", null, "A2", null, "A2", "B2", "Cs3", "A2",
      "D3", null, "A2", null, "D3", null, "A2", null,
      "Bb2", null, "F3", null, "C3", null, "G3", null,
      "D3", null, "F3", null, "Bb2", null, "G3", null,
      "A2", "A2", "E3", null, "A2", "A2", "G3", "E3",
      "D3", null, "D3", "A2", "D3", null, "F3", null,
      "Bb2", null, "Bb2", "F3", "C3", null, "G3", null,
      "F3", null, "F3", "C3", "C3", null, "G3", null,
      "A2", "A2", null, "A2", "A2", "G3", "F3", "E3",
      "D3", null, "A2", "D3", "F3", null, "D3", null,
      "Eb3", null, "Bb2", "Eb3", "G3", null, "Eb3", null,
      "A2", "A2", "E3", "A2", "A2", "A2", "Cs3", "E3",
      "D3", "D3", "A2", null, "D3", null, "A2", null,
    ],
    // 16ステップの戦太鼓パターン（W=重低大太鼓, R=縁打ちカー, S=締太鼓, G=銅鑼アクセント）
    perc: [
      "G", null, "R", "S", "W", "S", "W", "R",
      "W", "S", "R", "S", "W", "W", "S", "R",
      "W", null, "R", "S", "W", "S", "W", "R",
      "W", "S", "W", "S", "S", "W", "R", "S"
    ]
  };

  // 3. ラスボス専用曲「八重山の烈火」（16小節＝128ステップ、BPM 148・Eフリジアン＆短調の最終決戦曲）
  const BOSS_TRACK = {
    name: "八重山の烈火",
    style: "boss",
    bpm: 148,
    length: 128,
    sanshin: [
      // Bar 1-4 (怒涛のフリジアン刻み：E-F-G#-A-B)
      "E4", "E4", "F4", "E4", "B4", "E4", "C5", "B4",
      "E4", "E4", "F4", "Gs4", "B4", "Gs4", "F4", "E4",
      "A4", "A4", "C5", "B4", "A4", "G4", "F4", "E4",
      "F4", "E4", "F4", "Gs4", "B4", "C5", "B4", "Gs4",
      // Bar 5-8 (荒波と艦隊の迫力)
      "E5", "B4", "E5", "F5", "E5", "B4", "Gs4", "B4",
      "C5", "G4", "C5", "D5", "C5", "B4", "A4", "G4",
      "F4", "A4", "C5", "F5", "E5", "C5", "B4", "A4",
      "B4", "B4", "C5", "B4", "Gs4", "F4", "E4", "B4",
      // Bar 9-12 (最終激突・高速アルペジオ)
      "E4", "Gs4", "B4", "E5", "F5", "E5", "B4", "Gs4",
      "F4", "A4", "C5", "F5", "E5", "D5", "C5", "A4",
      "G4", "B4", "D5", "G5", "F5", "E5", "D5", "B4",
      "C5", "B4", "A4", "Gs4", "F4", "E4", "Gs4", "B4",
      // Bar 13-16 (覇王の咆哮)
      "E5", "E5", "F5", "E5", "D5", "C5", "B4", "A4",
      "F5", "F5", "E5", "D5", "C5", "B4", "A4", "G4",
      "B4", "Gs4", "B4", "E5", "Gs5", "E5", "B4", "Gs4",
      "E5", "E5", "B4", "Gs4", "E4", null, "F4", "Gs4",
    ],
    brass: [
      // Bar 1-4 (威圧する地鳴りブラス)
      "E3", null, "F3", null, "E3", null, null, null,
      "E3", null, "Gs3", null, "B3", null, null, null,
      "A3", null, null, null, "G3", null, "F3", null,
      "F3", null, "Gs3", null, "B3", null, null, null,
      // Bar 5-8 (覇王のテーマ旋律)
      "E4", null, null, "F4", "Gs4", null, "B4", null,
      "C5", null, "B4", "A4", "G4", null, "E4", null,
      "F4", null, "A4", "C5", "B4", null, "A4", "G4",
      "B4", null, null, null, "B4", null, null, null,
      // Bar 9-12 (嵐の決戦)
      "E5", null, "F5", "E5", "B4", null, "Gs4", null,
      "F5", null, "E5", "D5", "C5", null, "A4", null,
      "D5", null, "C5", "B4", "G4", null, "B4", null,
      "C5", null, "B4", null, "B4", null, "Gs4", null,
      // Bar 13-16 (決死のフィナーレ)
      "E5", null, null, "F5", "E5", null, "C5", null,
      "F5", null, null, "E5", "D5", null, "B4", null,
      "E5", null, "Gs4", "B4", "E5", null, "B4", null,
      "E5", null, null, null, "E4", null, null, null,
    ],
    flute: [
      ...new Array(32).fill(null),
      "E5", null, "F5", null, "Gs5", null, "B5", null,
      "C6", null, null, "B5", "G5", null, null, null,
      "A5", null, "C6", null, "B5", null, "A5", "G5",
      "B5", null, null, null, "E6", null, null, null,
      "E6", null, "F5", "Gs5", "B5", null, "E6", null,
      "F5", null, "A5", "C6", "D6", null, "C6", null,
      "D6", null, "B5", null, "G5", null, "B5", null,
      "C6", null, "B5", "A5", "Gs5", null, null, null,
      "E6", null, "D6", "C6", "B5", null, "A5", null,
      "F5", null, "A5", "C6", "B5", null, "G5", null,
      "Gs5", null, "B5", null, "E6", null, null, null,
      "E6", null, null, null, null, null, null, null,
    ],
    bass: [
      "E3", "E3", "F3", "E3", "E3", "E3", "B2", "E3",
      "E3", "E3", "F3", "E3", "Gs3", "E3", "B2", "E3",
      "A2", "A2", "E3", "A2", "G3", "G3", "F3", "E3",
      "F3", "F3", "Gs3", "F3", "B2", "B2", "E3", "B2",
      "E3", "E3", "B2", "E3", "E3", "E3", "F3", "E3",
      "C3", "C3", "G3", "C3", "G3", "G3", "E3", "C3",
      "F3", "F3", "C3", "F3", "A2", "A2", "G3", "F3",
      "B2", "B2", "F3", "B2", "B2", "C3", "B2", "A2",
      "E3", "E3", "B2", "E3", "F3", "E3", "B2", "E3",
      "F3", "F3", "C3", "F3", "D3", "D3", "A2", "D3",
      "G3", "G3", "D3", "G3", "G3", "F3", "E3", "D3",
      "C3", "C3", "B2", "A2", "B2", "B2", "Gs3", "B2",
      "E3", "E3", "F3", "E3", "C3", "C3", "B2", "A2",
      "F3", "F3", "E3", "D3", "G3", "G3", "F3", "E3",
      "B2", "B2", "E3", "B2", "B2", "B2", "Gs3", "B2",
      "E3", "E3", "B2", "E3", "E3", null, "B2", null,
    ],
    // 怒涛の連打戦太鼓＋銅鑼
    perc: [
      "G", "S", "W", "R", "W", "S", "W", "W",
      "W", "S", "R", "S", "W", "W", "S", "R",
      "W", "S", "W", "R", "W", "S", "W", "W",
      "S", "S", "W", "R", "W", "S", "W", "S"
    ]
  };

  // 4. 統一エンディング曲「万国津梁の調べ」（16小節＝128ステップ、BPM 92・C琉球音階の荘厳で温かい祝賀曲）
  const ENDING_TRACK = {
    name: "万国津梁の調べ",
    style: "ending",
    bpm: 92,
    length: 128,
    sanshin: [
      "C4", null, "E4", "G4", "C5", null, "B4", "G4",
      "F4", null, "G4", "E4", "C4", null, null, null,
      "E4", null, "F4", "G4", "B4", null, "C5", "E5",
      "G5", null, "E5", "C5", "G4", null, null, null,
      "F4", null, "A4", "C5", "E5", null, "C5", "B4",
      "G4", null, "E4", "F4", "G4", null, null, null,
      "C5", null, "B4", "G4", "F4", null, "E4", "G4",
      "C4", null, "E4", "G4", "C5", null, null, null,
      "G4", null, "C5", "E5", "G5", null, "E5", "C5",
      "F5", null, "E5", "C5", "B4", null, "G4", null,
      "E5", null, "G5", "C6", "B5", null, "G5", "E5",
      "C5", null, "B4", "G4", "G4", null, null, null,
      "F4", null, "G4", "B4", "C5", null, "E5", "C5",
      "G4", null, "F4", "E4", "C4", null, "E4", "G4",
      "B4", null, "C5", "E5", "G5", null, "E5", "B4",
      "C5", null, null, null, "C4", null, null, null
    ],
    brass: [
      "C4", null, null, null, null, null, null, null,
      "F3", null, null, null, "C4", null, null, null,
      "E4", null, null, null, "G4", null, null, null,
      "G4", null, null, null, null, null, null, null,
      "F4", null, null, null, "E4", null, null, null,
      "G3", null, null, null, "G4", null, null, null,
      "C4", null, null, null, "G3", null, null, null,
      "C4", null, null, null, null, null, null, null,
      "C4", null, null, null, "E4", null, null, null,
      "F4", null, null, null, "G4", null, null, null,
      "E4", null, null, null, "G4", null, null, null,
      "C5", null, null, null, "G4", null, null, null,
      "F4", null, null, null, "E4", null, null, null,
      "G3", null, null, null, "C4", null, null, null,
      "G4", null, null, null, "B4", null, null, null,
      "C5", null, null, null, "C4", null, null, null
    ],
    flute: [
      "E5", null, null, null, "G5", null, "E5", null,
      "F5", null, "E5", null, "C5", null, null, null,
      null, null, "G5", null, "B5", null, "C6", null,
      "G5", null, null, null, null, null, null, null,
      "A5", null, null, null, "G5", null, "E5", null,
      "G5", null, null, null, "E5", null, null, null,
      "C5", null, "E5", null, "G5", null, "E5", null,
      "C5", null, null, null, null, null, null, null,
      "G5", null, null, "E5", "G5", null, "C6", null,
      "B5", null, "G5", null, "G5", null, null, null,
      "C6", null, null, "B5", "G5", null, "E5", null,
      "C5", null, "E5", null, "G5", null, null, null,
      "F5", null, "G5", null, "E5", null, "C5", null,
      "G4", null, "C5", null, "E5", null, null, null,
      "G5", null, "B5", null, "C6", null, "B5", null,
      "C6", null, null, null, null, null, null, null
    ],
    bass: [
      "C3", null, null, null, "G3", null, null, null,
      "F3", null, null, null, "C3", null, null, null,
      "C3", null, null, null, "E3", null, null, null,
      "G3", null, null, null, "G3", null, null, null,
      "F3", null, null, null, "C3", null, null, null,
      "G3", null, null, null, "C3", null, null, null,
      "F3", null, null, null, "G3", null, null, null,
      "C3", null, null, null, "C3", null, null, null,
      "C3", null, null, null, "G3", null, null, null,
      "F3", null, null, null, "G3", null, null, null,
      "C3", null, null, null, "E3", null, null, null,
      "G3", null, null, null, "G3", null, null, null,
      "F3", null, null, null, "C3", null, null, null,
      "G3", null, null, null, "C3", null, null, null,
      "G3", null, null, null, "G3", null, null, null,
      "C3", null, null, null, "C3", null, null, null
    ],
    perc: [
      "D", null, null, null, "p", null, null, null,
      "D", null, null, "p", null, null, "p", null
    ]
  };

  const TRACKS = { map: MAP_TRACK, battle: BATTLE_TRACK, boss: BOSS_TRACK, ending: ENDING_TRACK };

  // ==================== オーディオエンジン ====================
  let ctx = null;
  let masterGain = null;
  let dryBus = null;
  let wetSend = null;
  let noiseBuf = null;

  let enabled = true;
  let started = false;
  let currentMode = "map";
  let stepIdx = 0;
  let nextStepTime = 0;
  let timerId = null;
  let hiddenPaused = false;

  function initAudio() {
    if (ctx) return ctx;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(enabled ? 0.30 : 0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.88;
    dryBus.connect(masterGain);

    // 首里城ホール残響風ディレイ
    wetSend = ctx.createGain();
    wetSend.gain.value = 0.22;
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.20;
    const fb = ctx.createGain();
    fb.gain.value = 0.25;
    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = "lowpass";
    wetFilter.frequency.value = 1850;

    wetSend.connect(delay);
    delay.connect(wetFilter);
    wetFilter.connect(fb);
    fb.connect(delay);
    wetFilter.connect(masterGain);

    // 撥音・太鼓・銅鑼用のホワイトノイズバッファ（長め0.5秒）
    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    return ctx;
  }

  // 三線（平時は温かく、合戦時は鋭く切れ味のある撥弾き）
  function playSanshin(freq, time, dur = 0.42, vol = 0.32, aggressive = false) {
    if (!ctx) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = aggressive ? "sawtooth" : "triangle";
    osc2.type = aggressive ? "square" : "sawtooth";
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * (aggressive ? 1.003 : 1.0015), time);

    const mix2 = ctx.createGain();
    mix2.gain.value = aggressive ? 0.22 : 0.28;

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(Math.min(aggressive ? 4200 : 3400, freq * (aggressive ? 7.5 : 6.2)), time);
    flt.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.5), time + dur * 0.8);
    flt.Q.value = aggressive ? 3.2 : 2.3;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.005);
    env.gain.exponentialRampToValueAtTime(vol * (aggressive ? 0.18 : 0.26), time + 0.09);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(flt);
    osc2.connect(mix2);
    mix2.connect(flt);
    flt.connect(env);
    env.connect(dryBus);
    env.connect(wetSend);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.03);
    osc2.stop(time + dur + 0.03);

    if (noiseBuf) {
      const click = ctx.createBufferSource();
      click.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = aggressive ? 2900 : 2400;
      bp.Q.value = 2.4;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(vol * (aggressive ? 0.26 : 0.18), time);
      cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.02);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(dryBus);
      click.start(time);
      click.stop(time + 0.026);
    }
  }

  // 合戦オーケストラ・戦ブラス／法螺＆弦（重厚な歴史合戦の主役）
  function playWarBrass(freq, time, dur = 0.52, vol = 0.20) {
    if (!ctx) return;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const oSub = ctx.createOscillator();
    o1.type = "sawtooth";
    o2.type = "sawtooth";
    oSub.type = "triangle";
    o1.frequency.setValueAtTime(freq, time);
    o2.frequency.setValueAtTime(freq * 1.006, time);
    oSub.frequency.setValueAtTime(freq * 0.5, time);

    const gSub = ctx.createGain();
    gSub.gain.value = 0.45;

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.setValueAtTime(Math.max(400, freq * 1.4), time);
    flt.frequency.exponentialRampToValueAtTime(Math.min(2600, freq * 4.8), time + 0.06);
    flt.frequency.exponentialRampToValueAtTime(Math.max(460, freq * 2.1), time + dur);
    flt.Q.value = 1.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.045);
    env.gain.setValueAtTime(vol * 0.82, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    o1.connect(flt);
    o2.connect(flt);
    oSub.connect(gSub);
    gSub.connect(flt);
    flt.connect(env);
    env.connect(dryBus);
    env.connect(wetSend);

    o1.start(time);
    o2.start(time);
    oSub.start(time);
    o1.stop(time + dur + 0.04);
    o2.stop(time + dur + 0.04);
    oSub.stop(time + dur + 0.04);
  }

  // 琉球笛／戦笛（合戦時は鋭い息遣いとビブラート）
  function playFlute(freq, time, dur = 0.72, vol = 0.14, intense = false) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = intense ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, time);

    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = intense ? 6.2 : 5.2;
    vibGain.gain.value = freq * (intense ? 0.010 : 0.006);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.value = intense ? 3400 : 2600;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + (intense ? 0.035 : 0.08));
    env.gain.setValueAtTime(vol * 0.86, time + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(flt);
    flt.connect(env);
    env.connect(dryBus);
    env.connect(wetSend);

    osc.start(time);
    vib.start(time);
    osc.stop(time + dur + 0.04);
    vib.stop(time + dur + 0.04);
  }

  // 低音伴奏（平時は穏やかな琉球箏、合戦時はズシンと響く重低弦）
  function playBass(freq, time, dur = 0.95, vol = 0.22, intense = false) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = intense ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(freq, time);

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.value = intense ? 420 : 620;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(flt);
    flt.connect(env);
    env.connect(dryBus);
    env.connect(wetSend);

    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  // 打楽器（平時：島太鼓 D/p/k、合戦時：重低戦太鼓 W、締太鼓 S、縁打ち R、銅鑼 G）
  function playPerc(kind, time, isBattle = false) {
    if (!ctx) return;
    if (kind === "D" || kind === "W") {
      const heavy = kind === "W";
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(heavy ? 148 : 112, time);
      osc.frequency.exponentialRampToValueAtTime(heavy ? 38 : 44, time + (heavy ? 0.26 : 0.22));
      const env = ctx.createGain();
      env.gain.setValueAtTime(heavy ? 0.42 : 0.20, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + (heavy ? 0.30 : 0.26));
      osc.connect(env);
      env.connect(dryBus);
      osc.start(time);
      osc.stop(time + 0.32);

      // 戦太鼓の皮アタック
      if (heavy && noiseBuf) {
        const slap = ctx.createBufferSource();
        slap.buffer = noiseBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 720;
        bp.Q.value = 1.4;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.18, time);
        sg.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
        slap.connect(bp);
        bp.connect(sg);
        sg.connect(dryBus);
        slap.start(time);
        slap.stop(time + 0.055);
      }
    } else if (kind === "p" || kind === "S") {
      const tight = kind === "S";
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(tight ? 260 : 185, time);
      osc.frequency.exponentialRampToValueAtTime(tight ? 115 : 92, time + 0.09);
      const env = ctx.createGain();
      env.gain.setValueAtTime(tight ? 0.22 : 0.10, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      osc.connect(env);
      env.connect(dryBus);
      osc.start(time);
      osc.stop(time + 0.12);
    } else if ((kind === "k" || kind === "R") && noiseBuf) {
      // 縁打ち・三板（合戦時は鋭いバチの「カッ！」）
      const rim = kind === "R";
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = rim ? 2200 : 3200;
      hp.Q.value = rim ? 4.2 : 3.0;
      const env = ctx.createGain();
      env.gain.setValueAtTime(rim ? 0.20 : (isBattle ? 0.12 : 0.06), time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + (rim ? 0.045 : 0.032));
      src.connect(hp);
      hp.connect(env);
      env.connect(dryBus);
      src.start(time);
      src.stop(time + 0.055);
    } else if (kind === "G" && noiseBuf) {
      // 銅鑼（どら）・戦の大太鼓＋金属響き（セクション頭の迫力演出）
      playPerc("W", time, true);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1350;
      bp.Q.value = 2.6;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.18, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.44);
      src.connect(bp);
      bp.connect(env);
      env.connect(dryBus);
      env.connect(wetSend);
      src.start(time);
      src.stop(time + 0.46);
    }
  }

  function scheduleStep(idx, time) {
    const tr = TRACKS[currentMode] || TRACKS.map;
    const isIntense = tr.style === "battle" || tr.style === "boss";
    const isBoss = tr.style === "boss";
    const i = idx % tr.length;

    const sNote = tr.sanshin[i];
    if (sNote && N[sNote]) {
      playSanshin(
        N[sNote],
        time,
        isIntense ? 0.25 : 0.56,
        isBoss ? 0.26 : isIntense ? 0.24 : 0.32,
        isIntense
      );
    }
    const brNote = tr.brass && tr.brass[i];
    if (brNote && N[brNote]) {
      const isEnding = tr.style === "ending";
      playWarBrass(
        N[brNote],
        time,
        isEnding ? 1.15 : isBoss ? 0.46 : 0.54,
        isEnding ? 0.11 : isBoss ? 0.23 : 0.21
      );
    }
    const fNote = tr.flute[i];
    if (fNote && N[fNote]) {
      playFlute(
        N[fNote],
        time,
        isIntense ? 0.42 : 0.88,
        isBoss ? 0.14 : isIntense ? 0.13 : 0.13,
        isIntense
      );
    }
    const bNote = tr.bass[i];
    if (bNote && N[bNote]) {
      playBass(
        N[bNote],
        time,
        isIntense ? 0.36 : 1.05,
        isBoss ? 0.26 : isIntense ? 0.24 : 0.20,
        isIntense
      );
    }
    const pHit = tr.perc[i % tr.perc.length];
    if (pHit) {
      playPerc(pHit, time, isIntense);
    }
  }

  function schedulerTick() {
    if (!ctx || !started || !enabled || hiddenPaused) return;
    if (ctx.currentTime < jingleUntil) {
      nextStepTime = jingleUntil + 0.08;
      return;
    }
    const tr = TRACKS[currentMode] || TRACKS.map;
    const stepDur = 60 / tr.bpm / 2; // 8分音符
    if (nextStepTime < ctx.currentTime - 0.5) {
      nextStepTime = ctx.currentTime + 0.05;
    }
    while (nextStepTime < ctx.currentTime + 0.22) {
      scheduleStep(stepIdx, nextStepTime);
      stepIdx = (stepIdx + 1) % tr.length;
      nextStepTime += stepDur;
    }
  }

  function start(mode) {
    if (mode && TRACKS[mode]) currentMode = mode;
    const c = initAudio();
    if (!c) return;
    if (c.state === "suspended") c.resume();
    started = true;
    if (!enabled) return;

    const now = c.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.linearRampToValueAtTime(0.30, now + 0.35);

    if (!timerId) {
      nextStepTime = now + 0.06;
      timerId = setInterval(schedulerTick, 60);
    }
  }

  function setMode(mode) {
    if (!TRACKS[mode] || currentMode === mode) return;
    currentMode = mode;
    stepIdx = 0;
    if (ctx && started && enabled) {
      nextStepTime = ctx.currentTime + 0.08;
    }
  }

  function setEnabled(on) {
    enabled = !!on;
    if (!ctx) {
      if (enabled && started) start(currentMode);
      return enabled;
    }
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    if (enabled) {
      if (ctx.state === "suspended") ctx.resume();
      started = true;
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.linearRampToValueAtTime(0.30, now + 0.25);
      nextStepTime = now + 0.06;
      if (!timerId) timerId = setInterval(schedulerTick, 60);
    } else {
      masterGain.gain.setValueAtTime(masterGain.gain.value, now);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.18);
    }
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  function isEnabled() { return enabled; }
  function getTrackName() { return (TRACKS[currentMode] || TRACKS.map).name; }

  // 勝利・敗北の短いファンファーレ／ジングルBGM（ループBGMを一時ダッキングして鳴らす）
  let jingleUntil = 0;
  function playJingle(kind) {
    const c = initAudio();
    if (!c) return;
    if (c.state === "suspended") c.resume();
    const now = c.currentTime + 0.03;
    jingleUntil = now + (kind === "victory" ? 2.55 : 2.35);

    // 進行中BGMを一時ミュートし、ジングル終了後に滑らかに復帰
    if (masterGain && enabled && started) {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.linearRampToValueAtTime(0.32, now + 0.04);
    }

    if (kind === "victory") {
      // 琉球音階（C-E-F-G-B-C）＋勇壮な戦太鼓・ブラスによる2.5秒の勝利ファンファーレ！
      const hits = [
        { t: 0.00, p: "G" }, { t: 0.14, p: "S" }, { t: 0.28, p: "W" },
        { t: 0.56, p: "W" }, { t: 0.84, p: "S" }, { t: 1.12, p: "G" }
      ];
      hits.forEach((h) => playPerc(h.p, now + h.t, true));

      const brassSeq = [
        { t: 0.00, n: "C4", d: 0.24 }, { t: 0.18, n: "E4", d: 0.24 },
        { t: 0.36, n: "G4", d: 0.28 }, { t: 0.58, n: "B4", d: 0.32 },
        { t: 0.88, n: "G4", d: 0.22 }, { t: 1.10, n: "C5", d: 1.15 }
      ];
      brassSeq.forEach((b) => playWarBrass(N[b.n], now + b.t, b.d, 0.24));
      playWarBrass(N.E4, now + 1.10, 1.15, 0.14);
      playWarBrass(N.G4, now + 1.10, 1.15, 0.14);

      const sanSeq = [
        { t: 0.00, n: "C5", d: 0.20 }, { t: 0.16, n: "E5", d: 0.20 },
        { t: 0.32, n: "F5", d: 0.20 }, { t: 0.48, n: "G5", d: 0.24 },
        { t: 0.72, n: "B5", d: 0.26 }, { t: 1.10, n: "C6", d: 0.95 }
      ];
      sanSeq.forEach((s) => playSanshin(N[s.n], now + s.t, s.d, 0.28, false));
      playFlute(N.C6, now + 1.10, 1.15, 0.16, false);
    } else {
      // D短調の哀愁ある敗北・撤退ジングル（約2.2秒）
      playPerc("W", now + 0.00, true);
      playPerc("W", now + 0.65, false);
      const brassSeq = [
        { t: 0.00, n: "A4", d: 0.38 }, { t: 0.36, n: "G4", d: 0.36 },
        { t: 0.72, n: "F4", d: 0.42 }, { t: 1.14, n: "E4", d: 0.36 },
        { t: 1.50, n: "D4", d: 0.85 }
      ];
      brassSeq.forEach((b) => playWarBrass(N[b.n], now + b.t, b.d, 0.19));
      playBass(N.D3, now + 0.00, 0.90, 0.22, false);
      playBass(N.A2, now + 0.90, 0.65, 0.20, false);
      playBass(N.D3, now + 1.50, 0.95, 0.22, false);
      playFlute(N.F5, now + 0.04, 0.55, 0.12, false);
      playFlute(N.E5, now + 0.65, 0.55, 0.12, false);
      playFlute(N.D5, now + 1.25, 0.95, 0.13, false);
    }
  }

  // タブが非表示になったら自動で静音、戻ったら再開
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (!ctx || !masterGain) return;
      if (document.hidden) {
        hiddenPaused = true;
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      } else {
        hiddenPaused = false;
        if (enabled && started) {
          nextStepTime = ctx.currentTime + 0.1;
          masterGain.gain.setTargetAtTime(0.30, ctx.currentTime, 0.12);
        }
      }
    });
  }

  root.RyukyuBGM = {
    start,
    setMode,
    setEnabled,
    toggle,
    isEnabled,
    getTrackName,
    playJingle
  };
})(typeof self !== "undefined" ? self : this);
