# 同梱音声の出典・ライセンス（あは）

## opening-aha.mp3 — オープニングの「あはっ！」（日本語・女声）

- 本文: 「あはっ！」を読み上げた短い音声（モノラル 24kHz / MP3・0.430 秒・3,116 bytes・−15.1 LUFS・ピーク −1.7 dBFS）
- 音声合成: **VOICEVOX:九州そら**（ノーマル / style id 16）
  - VOICEVOX ENGINE（無料・商用利用可・生成物の再配布可）
  - 音声ライブラリ: 九州そら（東北ずん子プロジェクト）
  - 利用規約: https://zunko.jp/con_ongen_kiyaku.html
  - クレジット表記: **VOICEVOX:九州そら**
- 生成設定（v1.0.10 / Build 110 で差し替えた 3番「rising pop」）:
  - テキスト「あはっ！」／話速 1.08／イントネーション 1.20
  - アクセントの音程を「ア」= −0.20 半音、「ハ」= +0.35 半音に調整し、音程が上がる「あはっ！」へ
  - 生成後の加工: 前後の無音トリム（0.43 秒）、ラウドネス −15.1 LUFS 付近へ音量調整（ピーク上限 −1.5 dBFS 目安）
- ライセンス根拠: VOICEVOX は無料で、商用・非商用を問わず利用でき、生成した音声の再配布も許可されています（VOICEVOX ソフトウェア利用規約 https://voicevox.hiroshiba.jp/term/ および音声ライブラリの利用規約に従います）。
- クレジット表示はアプリ内のプライバシー画面（「音声のクレジット」）に記載。
- 生成日: 2026-12-25（v1.0.9 / Build 109 系で作成 → v1.0.10 / Build 110 で 3番へ差し替え）
- 再生成: VOICEVOX ENGINE を起動し、speaker=16（九州そら ノーマル）で
  `POST /audio_query?speaker=16&text=あはっ！` → モーラの pitch を調整し `speedScale=1.08, intonationScale=1.20` →
  `POST /synthesis?speaker=16` で WAV を得たのち、上記の加工を行う。
