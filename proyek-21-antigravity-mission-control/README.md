# Proyek 21 — Antigravity Remote Control Telemetry HUD

Dashboard telemetri taktis (*mission control*) tanpa dependensi eksternal yang mensimulasikan pemantauan **Antigravity Remote Control** dari HP (iPhone PWA) ke workstation lokal, lengkap dengan kartu **Discord Rich Presence** interaktif, osiloskop grafik *real-time*, radar topologi sinyal, dan simulator injeksi prompt.

## Fitur Utama

- **Discord Rich Presence Monitor**: Replika kartu aktivitas Discord (`Playing antigravity` · `Remote Control from iPhone · firstdev` · `Agen bekerja · Gemini 4 Neon` · timer berdetak mulai `5:23:36`) lengkap dengan panel **Edit RPC** untuk mengubah device, workspace, model, status, reset timer, atau menyalin payload JSON.
- **Neural Throughput & Tunnel Latency Oscilloscope**: Grafik Canvas beresolusi tinggi (*High-DPI*) yang menampilkan dual-trace `Tokens/s` dan `Tunnel RTT (ms)` dengan rentang `60S` / `3M` serta *crosshair* interaktif saat hover.
- **Orbital Signal Relay Radar**: Radar topologi 4-node (`IPHONE PWA` → `SGP1 RELAY` → `WIN11 HOST` → `GEMINI 4`) dengan animasi sapuan radar dan *burst* paket saat prompt dikirim.
- **Remote Prompt Injector & Agent Pipeline**: Kirim prompt kustom atau jalankan *Quick-Ops* untuk memicu urutan eksekusi 5 tahap, lonjakan telemetri, pembaruan status Discord Rich Presence, dan stream log di terminal.
- **Web Audio Telemetry Synth**: Efek suara taktis opsional (`SFX: ON/OFF`, muted by default).

## Pintasan Keyboard

- `Space` — Pause / Resume stream telemetri
- `F` — Masuk / keluar mode Fullscreen
- `1` – `4` — Ganti preset simulasi (`ACTIVE OPS`, `DEEP SWARM`, `OVERDRIVE`, `STANDBY`)

## Menjalankan Secara Lokal

Dari root repositori (`d:\Github\firstdev`):

```powershell
python -m http.server 8000
```

Kemudian buka di browser:

```text
http://localhost:8000/proyek-21-antigravity-mission-control/
```
