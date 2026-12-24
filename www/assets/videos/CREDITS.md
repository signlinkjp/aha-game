# Sample video credits / licenses（あは サンプル動画）

アプリ内の動画サンプル3本の出典とライセンス根拠（v1.0.4 / Build 104 で更新）。

## video-beach.mp4（沖縄のビーチ）
- 出典: v1.0.3 でアプリ用に制作したAI生成動画（沖縄ビーチ・波・雲・ヤシ・ボート）。外部素材の流用なし。
- ライセンス: 自社制作（追加クレジット不要）。

## video-harbor.mp4（テラスカフェ / 実写・固定カメラ）
- タイトル: **Person Serving Drinks**（カフェのテラスでウェイターがドリンクを運ぶ）
- 作者: Gustavo Fring
- 出典URL: https://www.pexels.com/video/person-serving-drinks-3981581/
- 元ファイル: https://videos.pexels.com/video-files/3981581/3981581-hd_1280_720_30fps.mp4 （Pexels公式ダウンロードから取得、1280×720 / 30fps / 23.09s）
- 取得日: 2026-12-24
- ライセンス: **Pexels License** — https://www.pexels.com/license/
  - 無料で利用可（商用利用OK）／クレジット表示不要（必須ではない）／改変可
  - NG: 元のまま販売、他ストックサイトへの再配布、商標利用、人物・ブランドの推奨を装う利用
  - 本アプリでは「アプリ内のサンプル動画」として利用（再配布・販売はしない）
- 加工: 10.5〜20.5秒の10秒クリップへトリム → 960×540 / 30fps / H.264(Main, yuv420p) / AAC 96k 44.1kHz へ変換。音声トラックが無いため、`_video_gen/ambient.cjs` で合成したカフェ環境音（`cafe_amb.wav`）を付加。`video-harbor.jpg` は同クリップの4.6秒フレームのサムネイル（480×270）。
- 固定カメラ確認: 三脚固定の実写（背景・テーブル・椅子・カウンターが動かない）。E2Eの「固定カメラ検証」と遮蔽ピーク検証を通過。

## video-street.mp4（夜の街角 / 実写・固定カメラ）
- タイトル: **Time Lapse of Chinatown in London**
- 作者: George Morina
- 出典URL: https://www.pexels.com/video/time-lapse-of-chinatown-in-london-6219746/
- 元ファイル: https://videos.pexels.com/video-files/6219746/6219746-hd_1280_720_30fps.mp4 （Pexels公式ダウンロードから取得、1280×720 / 30fps / 15.57s）
- 取得日: 2026-12-24
- ライセンス: **Pexels License** — https://www.pexels.com/license/ （上記と同じ：商用OK・クレジット不要・改変可）
- 加工: 4.5〜14.5秒の10秒クリップへトリム → 960×540 / 30fps / H.264(Main, yuv420p) / AAC 96k 44.1kHz へ変換。音声トラックが無いため、`_video_gen/ambient.cjs` で合成した夜の街の環境音（`street_amb.wav`）を付加。`video-street.jpg` は同クリップの2.0秒フレームのサムネイル（480×270）。
- 固定カメラ確認: 三脚固定のタイムラプス（建物・看板・ランタン・地面が動かない）。E2Eの「固定カメラ検証」と遮蔽ピーク検証を通過。

## 旧ファイルについて
- v1.0.3 の `video-harbor.mp4`（手続きアニメ「夕暮れの港」）と `video-street.mp4`（手続きアニメ「朝の街」）は v1.0.4 で上記の実写動画2本に差し替え。
- `assets/samples/demo-video.webm` は CI の互換チェック用に残置（アプリからは未参照）。
