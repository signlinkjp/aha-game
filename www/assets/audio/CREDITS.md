# 同梱音声の出典・ライセンス（あは）

## opening-aha.mp3 — オープニングの「アハっ！」（日本語・女声）

- 本文: 「あはっ！」を読み上げた短い音声（モノラル 24kHz / MP3 48kbps・約 0.54 秒）
- 音声合成: **Kokoro-82M v1.0**（hexgrad・Apache License 2.0）
  - https://huggingface.co/hexgrad/Kokoro-82M
  - 話者: `jf_alpha`（日本語・女声。`voices-v1.0.bin` に同梱）
  - 推論: `kokoro-onnx`（MIT）＋ `misaki`（Apache License 2.0）
  - 生成後にピッチと音量を整えて（`asetrate` で約 +2.6 半音、ラウドネス -15 LUFS 付近へ正規化）書き出し
- ライセンス根拠: Kokoro-82M のモデル重み・話者ファイルは Apache License 2.0（商用利用・再配布可）。クレジット表示はアプリ内のプライバシー画面（「音声素材」）に記載。
- 生成日: 2026-12-25
- 再生成: Kokoro-82M の `kokoro-v1.0.onnx` / `voices-v1.0.bin` と `jf_alpha` で「あはっ！」を合成し、上記の加工を行う。
