# あは（AHA - Aha Experience Maker）— iOS app / TestFlight

`work/aha-mvp/` の Web MVP を **Capacitor 7.6.11（Swift Package Manager）** でラップした iOS プロジェクトです。
App Store Connect のアプリ名は **あは**（英語表記 **AHA - Aha Experience Maker**）、Bundle ID は **`jp.tmaks.aha`**、Version **1.0** / Build **106**。

> **Safari 作業の手順は [`SETUP_SAFARI.md`](./SETUP_SAFARI.md) を見てください。**（GitHub 新規 Private リポ `aha-game` → ASC 新規アプリ → プロファイル → Secrets → ワークフロー貼付 → Actions 手動実行）

## 構成

```
work/aha-ios/
  package.json / package-lock.json  … Capacitor 7.6.11・yaml（テスト用）
  capacitor.config.json             … appId jp.tmaks.aha / appName あは / webDir www
  www/                              … aha-mvp の Web 一式（59ファイル・オフライン完結）
  assets/icon-1024.png              … AppIcon の原本（1024×1024 RGB・透過なし）
  ios/
    App/App.xcodeproj/project.pbxproj … MARKETING_VERSION 1.0 / CURRENT_PROJECT_VERSION 106
    App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme
    App/App/AppDelegate.swift
    App/App/Info.plist              … カメラ/写真(選択・保存)/マイクの日英用途文言、暗号化=false
    App/App/PrivacyInfo.xcprivacy   … データ収集なし（トラッキングなし）
    App/App/Assets.xcassets         … AppIcon（1024 RGB）／Splash（2732 ピンク）
    App/App/Base.lproj              … Main / LaunchScreen
    App/CapApp-SPM                  … capacitor-swift-pm 7.6.11 を exact 参照
  docs/ios-testflight.yml           … 手動署名 TestFlight ワークフロー（.github/ と同一）
  .github/workflows/ios-testflight.yml
  tests/aha-ios.test.mjs            … npm test（静的検証・25項目）
  tests/www-manifest.json           … www の sha256 一覧（aha-mvp との一致証明）
  tools/cap-shim.cjs                … uid が /etc/passwd に無い環境向け Capacitor CLI シム
  tools/sync-from-mvp.mjs           … ローカル専用: ../aha-mvp → www 同期＋manifest 再生成
```

## コマンド

```bash
export PATH=/workspace/work/.tools/node-v22.22.0-linux-x64/bin:$PATH
cd /workspace/work/aha-ios

npm test          # 静的検証（Web資産の欠損・ハッシュ、JSON/YAML、アイコン、Info.plist、pbxproj、Secrets名、ワークフロー契約）
npm run ios:sync  # capacitor sync ios（www → ios/App/App/public）

# aha-mvp を更新したときだけ（ローカル専用: ../aha-mvp が要る）
npm run www:sync  # aha-mvp → www を丸ごとコピーし tests/www-manifest.json を更新
```

- CI（GitHub Actions）は `npm ci` → `npm test` → `npm run ios:sync` → Xcode Archive → IPA 検査 → `altool` で TestFlight へ。
- ワークフローは**手動のみ**（`workflow_dispatch`）。push では走りません。

## ワークフローの要点

| 項目 | 設定 |
|---|---|
| 署名 | 既定 **manual**（配布証明書 `9NQH4S4YRU` の p12＋`AHA App Store CI` プロファイル）。開発証明書の上限に当たらない経路 |
| バージョン | `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` を `project.pbxproj` から**自動読み取り**（1.0 / 101）。`1.0.0` の直書きや `agvtool` は使わない |
| Secrets | 既存 T-maks iOS リポと同一の8名（`APP_STORE_CONNECT_KEY_ID` / `_ISSUER_ID` / `_PRIVATE_KEY` / `IOS_TEAM_ID` / `IOS_DIST_CERT_P12_BASE64` / `IOS_DIST_CERT_PASSWORD` / `IOS_PROVISIONING_PROFILE_NAME` / 任意 `IOS_PROVISIONING_PROFILE_BASE64`） |
| アップロード | `upload` は choice `yes/no`、既定 `yes`。`signing=none` ならアーカイブ検証のみ |
| 検査 | IPA の Bundle ID・表示名（あは）・`CFBundleShortVersionString`（=MARKETING_VERSION）・`CFBundleVersion`（=BUILD_NUMBER）・`PrivacyInfo.xcprivacy`・用途文言4種を確認してから `altool --upload-app` |

## 参照した既存の成功パターン（2026-12 時点で直近成功）

- `signlinkjp/signlinkjp-retrio-game` … 手動署名 manual 既定・Secrets 8名・IPA 検査（2026-12-19 success）
- `signlinkjp/blow-magic` / `signlinkjp/gong-boxing-game` / `signlinkjp/trouble-dribble-maker-game` … `signing` choice（manual/automatic/none）・`upload` choice（yes/no）・archive/ExportOptions の構成（2026-12-23 success）
- `signlinkjp/iai-game` … `project.pbxproj` の `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` を grep で読み取る版管理（2026-12-23 success）

Capacitor 7 は CLI の `--packagemanager SPM` で Swift Package Manager 構成（`ios/App/CapApp-SPM`）を生成しています（CocoaPods の Podfile なし）。

## v1.0.2 の Web 更新（www/ 同期済み・Build 101 のまま）

- BGM を 72 BPM・長調・丸い音色＋ローパスに変更（写真=BGM / 動画=BGM停止＋動画音声は維持）
- 方向ヒント（左右上下の半分、座標判定・RTLでも画像の実左右）、答えの Before/After 比較＋「もう一回問題を見る」（同一シード・同一箇所）
- PRO 購入/復元（`js/pro.js`、商品ID `jp.tmaks.aha.pro`、StoreKit ブリッジ `AhaStoreKit`＋ローカル権利フォールバック、¥300→¥500 自動切替、確認用ローカルロック）
- 20言語×283キー、PRO料金説明の箇条書き化・howto/privacy の段落整理、375/390/PC×標準/大/特大の崩れ0
- 難易度 `DIFFICULTY_PROFILES` テーブル（Easy基準・`very_hard`/`expert`/`master` 拡張枠）
- `npm test` は 25/25 PASS（既存24項目＋v1.0.2静的検証1項目）

## v1.0.3 の Web 更新（www/ 同期済み・Build 102 のまま、次回ビルドは 103 提案）

- **改行修正**：PRO の長文（`pro.room` / `pro.plan` / `pro.planFree1` / `pro.planPro3`）と作成2択ラベルに自然な改行（`\n`＋`white-space: pre-line`）を20言語へ。「通/信」「公開/記念」「ヒ/ント」の途中分断を解消
- **答えの数固定**：`easy=1 / normal=2 / hard=3`（写真・動画とも。`minSpots`/`maxSpots`、将来枠 `very_hard`/`expert`/`master` は維持）
- **本物の動くサンプル動画3本**：`assets/videos/video-{beach,harbor,street}.mp4`（960×540 H.264/yuv420p + AAC、約8秒、各0.6〜1.2MB）。ビーチはAI生成、港と街は512フレームの手続きアニメーション＋効果音合成
- **動画アハ新ルール**：`easy`=じわじわ1／`normal`=じわじわ1＋急に1／`hard`=上記＋じわじわ/急に1（ランダム）。答え画面に「じわじわ変化／急に変化」を20言語で表示。動画出題中はBGM停止＋動画音声を維持
- **BGM**：112 BPM（268ms 8分音符・536ms拍）の明るく弾むC長調ポップ（sine リード＋マリンバ風 triangle＋ベース＋パッド、2600Hz ローパス）
- **クリア／答え合わせの下部3ボタン**：`場所を変えてもう一問`（新シード・同写真同難易度・即開始）／`同じ問題をもう一度`（同一シード・同一箇所）／`戻る`。横向き844×390でも右カラムにスクロールなしで収まる。重複ボタンを整理
- **写真アップロード後の2モード分離**：難易度を選んでから `自分で遊ぶ（ランダムで作成）`（スポット非表示のまま即プレイ）／`出題用に作る（オリジナルで問題作成）`（既存の自動・手動エディタ）
- 20言語×303キー（v1.0.3 で20キー追加）、`npm test` は 25/25 PASS、E2E は 421 PASS / 0 FAIL / console 0 / pageerror 0
- 確認スクショ：`downloads/aha-v103-preview/`

## v1.0.4 の Web 更新（www/ 同期済み・Build 104）

- **変化の自然さ回帰**：難易度パラメータを初期の実測値に戻す（easy r .105/s .95、normal r .080/s .75、hard r .058/s .50、コントラスト倍率 1.00）。答えの数固定（1/2/3）と将来枠（very_hard/expert/master）は維持
- **実写・固定カメラのサンプル動画2本**：`video-harbor.mp4`＝海外テラスカフェ（Gustavo Fring / Pexels 3981581）、`video-street.mp4`＝夜の街角タイムラプス（George Morina / Pexels 6219746）。とも10秒・960×540・H.264/AAC・合成環境音付き。`video-beach.mp4` は維持。出典・ライセンスは `www/assets/videos/CREDITS.md`
- **動画アハ毎回ランダム＋遮蔽トリガー**：動くセルを重み付きランダム抽選し、前回の場所・変化タイプを回避。急に変化は22フレーム差分解析で見つけた遮蔽ピーク（人・車・影が横切る瞬間）の位置・時刻に置かれ、その瞬間に0→1で切り替わる。横切る動きが無い動画は進行42〜60%にフォールバック
- **PRO動画作問画面に固定カメラ撮影の案内**（20言語・3行・`white-space: pre-line`）。375/390・特大文字・横向き844×390で切れ・重なり・横溢れ0
- 20言語×306キー、E2E は 442 PASS / 0 FAIL / console 0 / pageerror 0、`npm test` は 25/25 PASS
- 確認スクショ：`downloads/aha-v104-preview/`

## v1.0.6 の Web 更新（www/ 同期済み・Build 106）

- **「物の変化」を既定の出題に追加（従来の「色と明暗」も選択可）**：写真・動画の選択画面に2択のセグメント（`effect.objects`／`effect.tones`）を追加。初期値は「物の変化」で設定は端末保存、リセットで「物の変化」に戻る。`js/objects.js` に同梱写真28対象・動画18対象のレシピ（配置・変化種）を登録し、`still`／`compile`／`draw` で元の画素から形状変化（waist/narrow/flip/knob/bend）、色変化（wine/red/peach/amber/tea/aqua/autumn/stripe/fabric/lights/parasols）、複製（add）、入れ替え（swap）を局所合成
- **入れ替えは2カ所同時**：`pair:1` の対象は両方とも `start:0`、両方タップで正解。夜道動画は提灯2つの同時切り替え（`cut`）と遮蔽トリガー（bollard/post、0.6531付近）に対応。動画の急変説明は `effect.cover`（前を横切る間に変化）／`effect.cut`（一瞬で切り替わる）を使い分け
- **持ち込み写真・動画の端末内解析**：`js/subjects.js` が長辺208px以内へ縮小し、色・輪郭・周囲との差・動きの安定度から候補を抽出（最大36件、クラスラベルや外部送信なし）。6種の処理（swap/add/waist/flip/narrow/material）を抽選し、候補不足時は従来の `AhaAnalyze.autoPick` で補完。共有コードには `U~op~…` の数値レシピを埋め込み復元可能
- **動画の描画負荷対策**：再生中は同一1/30秒区間の再描画を省略、縦横比を保ったまま幅640・高さ1138px上限で描画。答え合わせを早く開いた場合、物の問題は再生区間の96%へ移動して同じ時点比較を保証。`drawLive` は交換元を変更前に読み出し
- **20言語へ4キー追加**（`effect.objects`／`effect.tones`／`effect.cover`／`effect.cut`）。ja の `gallery.autoNote` を入れ替え説明へ更新。全20言語×313キーで一致
- 検証：`objects.cjs`（2,400プラン・46対象の描画・タップ・共有・再抽選）PASS、`uploads.cjs`（420件＋同梱JPG5枚・MP4 3本の持ち込み）PASS、`solve.cjs` PASS、`live.cjs` 9問 PASS、E2E 442 PASS / 0 FAIL、`npm test` は 25/25 PASS
- 変更内容と検証範囲：`work/aha-mvp/QA-v1.0.6.md`・`OBJECT-DESIGN.md`（同梱はしていない）

## v1.0.5 の Web 更新（www/ 同期済み・Build 105）

- **動画アハを「問題を解く」と「出題用に作る」に分離**：初期選択は「問題を解く」。スタート前・再生中とも正解の枠は表示せず位置も動かない。全カ所見つけるか「答えを見る」で答えと種類を表示。再生終了後も回答可。`変わる前`／`変わった後` を同じ時点のフレームで比較、`もう一度`（同じ問題）／`場所を変えてもう一問`／`動画をえらぶ` を追加
- **変化の見え方を自然に**：写真の自動生成は `hue`／`bright` の明暗・色味の小さな変化に限定（手動作問の6種は維持）、`render.js` は硬い円形マスクをやめ非対称フェザー＋輝度アフィニティで輪郭を目立たせない。ease は短いランプ＋長い定速区間。動画は `livePatch`／`drawLive` でフレームの動きを保ったまま色温度・露出を変え、`sudden` は瞬間切替ではなく短い連続フェード（0.16 区間）
- **動画の事前計測を同梱**：`js/video-maps.js`（同梱3本の motion/occ/detail/tones、12×7）を読み込み、端末からの動画のみ実測（解析は5.5秒上限・部分結果でも作問）。同梱動画の☆お気に入りはサムネを静的画像に修正、端末動画は☆非表示
- **PRO/動画まわりのUI整理**：`#videoModes` セグメント、進捗バー `#videoProgress`、`#btnVideoChoose`／`#btnVideoNew`／`#videoCompare` を追加（20言語へ `video.solve`／`video.make`／`video.solveHint` の3キー追加）。急に変化の説明文を「短い間にすっと変わる」へ
- 20言語×309キー、E2E は 442 PASS / 0 FAIL / console 0 / pageerror 0、`live.cjs` 9問 PASS、`solve.cjs` PASS、`npm test` は 25/25 PASS
- 変更内容と検証範囲：`work/aha-mvp/QA-v1.0.5.md`（同梱はしていない）

## 注意

- このフォルダはまだ **GitHub へ push していません**（新規リポ作成はトモアキさんの Safari 権限）。`SETUP_SAFARI.md` 参照。
- ネイティブ側の実機確認（カメラ撮影／写真選択・保存／マイク・動画音声／TestFlight での起動）は macOS ランナーでの初回ビルド後に TestFlight で行います。
- Web 側の既知の違い: `MediaRecorder` の WebM 書き出し（PRO の縦動画書き出し）は iOS WKWebView では対応しない可能性があります（あは Web MVP 側の実装のまま。必要ならビルド後に調整）。
