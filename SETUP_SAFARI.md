# あは（AHA）iOS TestFlight — Safari 最短手順カード

`work/aha-ios/` は「作り終わったローカル一式」です。ここから先、**GitHub 新規リポジトリ作成・App Store Connect（ASC）新規アプリ作成・Secrets 登録・ワークフロー作成・CI 発火**はトモアキさんの Safari 作業です。このカードの順に進めれば最短で TestFlight に届きます。

- 対象アプリ: **あは**（英語表記 **AHA - Aha Experience Maker**）
- Bundle ID: **`jp.tmaks.aha`**
- Version **1.0** / Build **101**（`project.pbxproj` の `MARKETING_VERSION = 1.0` / `CURRENT_PROJECT_VERSION = 101`。ワークフローが自動で読み取るので、直書きの書き換えは不要）
- リポジトリ名（例）: **`aha-game`**（Private）
- SKU: **`aha-game`**
- Team ID: **`TGBNH8WJV6`**
- 配布証明書: `Apple Distribution: Tomoaki Shimabukuro`（id `9NQH4S4YRU`・既存の `distribution-legacy.p12` を流用。**新しく作らない**）
- プロファイル名（新規作成）: **`AHA App Store CI`** ← Secrets の `IOS_PROVISIONING_PROFILE_NAME` に完全一致で

---

## 0. 先に確認済みのこと（2026-12-24 07:0x JST・読み取りのみ）

| 確認 | 結果 | 出どころ |
|---|---|---|
| Bundle ID `jp.tmaks.aha` | **未使用**（ASC の Bundle ID 33件に `jp.tmaks.*` も含めて無し） | ASC API `GET /v1/bundleIds` |
| ASC 既存アプリ31件との名前衝突 | 「あは」「AHA」を含むアプリ **無し** | ASC API `GET /v1/apps` |
| App Store（日本）の完全同名 | **「あは」無し**。「アハ体験 どこが変わった？」(WASABI)・「アハ体験 - 人気脳トレゲーム」等の**アハ体験系は別名で存在**。`AHA - Aha Experience Maker` は 0件 | iTunes Search API (country=jp) |
| 名前の空きの最終確定 | ASC の新規アプリ作成画面で「アプリ名」を入れた瞬間に確認できます（API では事前判定不可） | — |
| 配布証明書 | `9NQH4S4YRU`（DISTRIBUTION・`Apple Distribution: Tomoaki Shimabukuro`・有効期限 2027-12-02）が1枚あり | ASC API `GET /v1/certificates` |
| 開発用証明書 | 9枚（上限付近）。**今回の manual 署名は新規証明書を作らない**ので枠を消費しません | ASC API `GET /v1/certificates` |
| 既存の配布プロファイル | `RETRIO App Store CI` など15件が `IOS_APP_STORE` / ACTIVE。命名は「`〜 App Store CI`」で統一されているので新規は **`AHA App Store CI`** | ASC API `GET /v1/profiles` |

> 「アハ体験」というジャンルのアプリは既にありますが、**名前が「あは」のアプリは見つかりませんでした**。`アハ体験` という一般名詞をアプリ名の主体にしないので衝突リスクは低いです。`AHA - Aha Experience Maker` は 26文字（名前・副題とも30文字以内）。

---

## 1. GitHub に新しい Private リポジトリを作る

1. Safari で https://github.com/new を開く
2. 入力:
   - **Repository name**: `aha-game`
   - **Visibility**: **Private**（あとで Public に変えても OK）
   - README / .gitignore / license は追加しない（空のまま）
3. **Create repository**
4. 作れたら相方に「**aha-game 作った**」と一言。

> 相方が次にやること: `work/aha-ios/` の中身をこのリポジトリの `main` へ push（**ワークフローファイル以外**。GitHub 連携トークンには workflows 権限がないため）。そのあと下の手順 4〜6 を進めてください。

---

## 2. Bundle ID を登録（新規アプリ作成の前に必要）

`jp.tmaks.aha` は ASC にまだ無いので、先に Identifier を作ります。

1. https://developer.apple.com/account/resources/identifiers/list を開く
2. **＋** → **App IDs** → **App** → Continue
3. 入力:
   - Description: `AHA`
   - Bundle ID: **Explicit** を選び `jp.tmaks.aha`
   - Capabilities: 追加なし（カメラ・写真・マイクは `Info.plist` の用途文言だけで OK）
4. **Continue** → **Register**

---

## 3. App Store Connect で新規アプリを作成

1. https://appstoreconnect.apple.com/apps を開く
2. **＋** → **新規 App**
3. 入力:

| 項目 | 入力値 |
|---|---|
| プラットフォーム | iOS |
| アプリ名 | **`あは`**（30文字以内。ここで空きが確認されます） |
| プライマリ言語 | 日本語 |
| Bundle ID | **`jp.tmaks.aha`**（一覧から選択。手入力しない） |
| SKU | **`aha-game`** |
| ユーザーアクセス | フルアクセス |

4. **作成**

### 作成後に入れておく値（あとで審査提出時に使う）

- **副題（日本語）**: お好みで（例: `じわじわ変わるアハ体験`）
- **English (U.S.) ローカライゼーション**: 副題に **`AHA - Aha Experience Maker`**（26文字）。App名の英語表記を出すなら Name を `AHA` などに。
- **カテゴリ**: 写真／ビデオ（またはエンターテインメント）
- **価格**: 未設定（無料／買い切りの判断はトモアキさん）
- **年齢**: 4+
- **App プライバシー**: **「データを収集していません」**（外部送信・解析 SDK なし。写真・動画・設定はすべて端末内。`PrivacyInfo.xcprivacy` も同じ方針）
- **暗号化**: `ITSAppUsesNonExemptEncryption=false` を `Info.plist` に設定済み → 追加書類不要
- 問い合わせ先: `t.maks.ts@gmail.com`

---

## 4. 配布用プロビジョニングプロファイルを作る

1. https://developer.apple.com/account/resources/profiles/list を開く
2. **＋** → **App Store Connect**（App Store 配布）→ Continue
3. 入力:
   - App ID: **`jp.tmaks.aha`**
   - Certificate: **`Apple Distribution: Tomoaki Shimabukuro (TGBNH8WJV6)`**（id `9NQH4S4YRU`。ここで新規証明書は作らない）
   - Provisioning Profile Name: **`AHA App Store CI`**
4. **Generate** → **Download** → `AHA_App_Store_CI.mobileprovision` がダウンロードされます

> `IOS_PROVISIONING_PROFILE_BASE64` は**空のままで OK** です（ワークフローは名前 `AHA App Store CI` で Xcode に ASC キー経由で取得させます）。base64 を入れたい場合だけ、ダウンロードしたファイルを相方に渡して `base64 -w0` してもらってください。

---

## 5. GitHub Secrets を登録（7件＋任意1件）

https://github.com/signlinkjp/aha-game/settings/secrets/actions → **New repository secret** を繰り返す。

| Secret 名 | 値 | 置き場所・メモ |
|---|---|---|
| `APP_STORE_CONNECT_KEY_ID` | `A3HP7J8LCK` | 固定（既存リポと同じ） |
| `APP_STORE_CONNECT_ISSUER_ID` | `a88c4a38-fcf8-44b6-afe8-0719ff0a8b2b` | 固定 |
| `APP_STORE_CONNECT_PRIVATE_KEY` | AuthKey の `.p8` の中身をそのまま全部 | `notes/apple-asc-secrets.md` / `attachments/2026-11-20/AuthKey_A3HP7J8LCK-*.p8` |
| `IOS_TEAM_ID` | `TGBNH8WJV6` | 固定 |
| `IOS_DIST_CERT_P12_BASE64` | 4,272文字の base64 | `work/asc/signing/p12-legacy-base64.txt` の中身（既存リポと同じ） |
| `IOS_DIST_CERT_PASSWORD` | `.p12` のパスワード | `work/asc/signing/PASSWORD.txt` の中身（既存リポと同じ） |
| `IOS_PROVISIONING_PROFILE_NAME` | **`AHA App Store CI`** | 手順4で付けた名前と完全一致（この1件だけ新規） |
| `IOS_PROVISIONING_PROFILE_BASE64` | （任意・空で OK） | `.mobileprovision` の base64 |

> 既存の公開中アプリと同じ名前の Secrets 8個だけです。**違うのは `IOS_PROVISIONING_PROFILE_NAME` だけ**。

---

## 6. ワークフローを GitHub 画面で貼り付ける

`work/aha-ios/` の push 後、次の2つの URL を使います。

- 📋 **コピー用（blob）**: https://github.com/signlinkjp/aha-game/blob/main/docs/ios-testflight.yml
- ✏️ **新規作成（edit）**: https://github.com/signlinkjp/aha-game/new/main/.github/workflows/ios-testflight.yml

1. ✏️ の URL を開く（ファイル名は `.github/workflows/ios-testflight.yml` のまま）
2. 📋 の URL で中身を全部コピー → ✏️ のエディタに貼り付け
3. **Commit changes**（Commit directly to the `main` branch）

> `docs/ios-testflight.yml` と `.github/workflows/ios-testflight.yml` は**同一内容**です（`npm test` が一致を検査）。1行目は `#` のコメントのまま消さないでください。

---

## 7. Actions を手動実行 → TestFlight

1. https://github.com/signlinkjp/aha-game/actions → 「**あは iOS TestFlight (internal)**」→ **Run workflow**
2. 入力（ほぼ既定のままで OK）:

| 入力 | 値 |
|---|---|
| Use workflow from | Branch: `main` |
| signing | **manual**（既定） |
| bundle_id | 空欄（= `jp.tmaks.aha`） |
| marketing_version | 空欄（= `project.pbxproj` の **1.0**） |
| build_number | 空欄（= `project.pbxproj` の **101**） |
| upload | **yes**（既定 = TestFlight へアップロード） |

3. **Run workflow** → 実行時間は約5分（macos-26 ランナー）
   - 自動チェック: `npm ci` → `npm test` → Capacitor sync → 手動署名 Archive → IPA 検査 → `altool --upload-app`
4. 完了後: App Store Connect → **あは** → TestFlight → **1.0 (101)** が処理中→有効になれば内部テスト開始。内部グループ（例: `あは 内部`）に自分を追加して実機確認。

### うまくいかないときの早見表

| 症状 | 見る場所 |
|---|---|
| `IOS_PROVISIONING_PROFILE_NAME` が違う | 手順4の名前 `AHA App Store CI` と Secrets を完全一致に |
| Bundle ID が無いと言われる | 手順2の Identifier 登録／手順3の App 作成が先に必要 |
| `altool` で「app record not found」 | 手順3の ASC 新規アプリ作成が未完了 |
| Archive で署名失敗 | Secrets 8件の名前（大文字小文字）を確認。`signing` は **manual** のまま |
| バージョン/ビルド番号を変えたい | 次回からは `ios/App/App.xcodeproj/project.pbxproj` の `MARKETING_VERSION` / `CURRENT_PROJECT_VERSION` を上げる（ワークフローの `build_number` 入力で1回だけ上書きも可） |

---

## 参考: このタスクで作ったもの（push 前のローカル）

- `ios/` — Capacitor **7.6.11**（Swift Package Manager 構成）・`App.xcodeproj`・`AppDelegate.swift`・`Info.plist`・`PrivacyInfo.xcprivacy`・`Assets.xcassets`（AppIcon/スプラッシュ）・`CapApp-SPM`
- `www/` — `work/aha-mvp` の Web 一式をそのまま同梱（28ファイル）
- `docs/ios-testflight.yml` = `.github/workflows/ios-testflight.yml` — 手動のみ・**manual 署名既定**・pbxproj から版を自動読み取り・upload 既定 yes
- `tests/aha-ios.test.mjs` — `npm test`（Web資産・ハッシュ一致・JSON/YAML・アイコン1024 RGB透過なし・Info.plist 日英・Privacy Manifest・pbxproj 版・Secrets 名を静的検証）
- `assets/icon-1024.png` — `downloads/aha-icons/03-text-hiragana-aha-pink.png`（1024×1024 RGB・透過なし）をそのまま使用
