# Proyek 21 — Antigravity Remote Control Telemetry

Dashboard observabilitas modern (*enterprise observability style*) tanpa dependensi eksternal untuk mensimulasikan pemantauan **Antigravity Remote Control** dari HP (iPhone PWA) ke workstation lokal, dengan tema default **Modern Light** dan opsi **Executive Dark** (`T`).

## Fitur Utama

- **Discord Rich Presence Monitor**: Replika kartu aktivitas Discord (`Playing antigravity` · `Remote Control from iPhone · firstdev` · `Agen bekerja · Gemini 4 Neon` · timer berdetak mulai `5:23:36`) lengkap dengan panel **Configure** untuk mengubah controller, workspace, model, status, reset timer, atau menyalin payload JSON.
- **Throughput & Latency Chart**: Grafik Canvas beresolusi tinggi (*High-DPI*) dengan kurva halus `Tokens/s` dan `RTT ms`, rentang `60S` / `3M`, crosshair hover interaktif, serta ringkasan *Peak Throughput* dan *Average RTT*.
- **Edge Relay Topology**: Peta topologi 4-node (`iPhone PWA`, `SGP1 Edge`, `WIN11 Host`, `Gemini 4`) melalui hub `E2E` dengan animasi paket data melengkung saat perintah dikirim.
- **Execution Pipeline & Remote Command Dispatch**: Kirim prompt kustom atau jalankan *Quick Actions* untuk memicu lonjakan token, packet burst, progres 5 tahap pipeline, dan stream log di terminal.
- **Tema Light & Dark + Web Audio**: Beralih antara tampilan studio terang dan mode gelap eksekutif (`Dark`/`Light`), serta efek suara opsional (`Audio: Off/On`).

## Pintasan Keyboard

- `Space` — Pause / Resume stream telemetri
- `F` — Masuk / keluar mode Fullscreen
- `T` — Ganti tema Light / Dark
- `1` – `4` — Ganti preset simulasi (`Active Ops`, `Deep Swarm`, `Overdrive`, `Standby`)

## Menjalankan Secara Lokal

Dari root repositori (`d:\Github\firstdev`):

```powershell
python -m http.server 8000
```

Kemudian buka di browser:

```text
http://localhost:8000/proyek-21-antigravity-mission-control/
```
