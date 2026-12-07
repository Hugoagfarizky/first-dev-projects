# Project 12 — Soundwave Studio (Local Audio Visualizer)

Soundwave Studio is a local audio player with real-time spectrum, peak-hold, and waveform visualization. Pick an audio file from your device, drag and drop it onto the studio stage, or run the built-in **Putar Nada Uji (Synth Lokal)** generator to inspect frequency energy and oscilloscope movement directly in the browser.

## Main features

- **Local file & drag-and-drop** — audio is read from the user's device through a file picker or drag-and-drop onto the studio workspace. No upload, no network request for the audio itself.
- **Built-in synth test tone** — generates a 14-second 16-bit PCM WAV track in memory (`demo-synth.js`) across low, mid, and high frequency bands with zero external assets.
- **Real-time spectrum with peak hold** — FFT-based bar visualization colored by frequency band (low warm ivory, mid amber, high signal vermilion) with crisp peak-hold caps and low/mid/high energy meters.
- **Stabilized waveform** — time-domain oscilloscope view using a rising zero-crossing trigger.
- **Playback controls** — play/pause, seek, volume, mute, and keyboard shortcuts (`Space`, `←`/`→`, `M`, `V`).
- **Privacy note** — audio is processed locally and never uploaded.
- **Responsive & accessible** — skip link, ARIA live status, keyboard navigation, touch-friendly target sizes, `prefers-reduced-motion`, and `forced-colors` support.

## Tech stack

- HTML5
- CSS3
- Vanilla JavaScript with ES Modules
- Web Audio API (`AudioContext`, `AnalyserNode`)
- Canvas 2D API
- No framework, no build step, no external assets

## Directory structure

```text
proyek-12-soundwave-studio/
├── index.html
├── style.css
├── README.md
├── assets/
│   └── icon.svg
└── js/
    ├── app.js            # UI orchestration and state
    ├── audio-engine.js   # Web Audio graph and analysis
    ├── demo-synth.js     # In-memory 16-bit PCM WAV test tone generator
    ├── player-ui.js      # Player controls, drag-and-drop, and file handling
    └── visualizer.js     # Canvas rendering (spectrum/peak-hold/waveform)
```

## Running

Because the app uses ES Modules, run it through a local static server.

From the repository root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/proyek-12-soundwave-studio/
```

Alternatively, use a local static server such as Live Server. Opening `index.html` directly via `file://` is not recommended because ES Module imports may be blocked.

No npm dependencies, API key, or backend is required. Audio formats supported depend on the browser.

## How it works

### Audio graph

The audio element feeds an `AudioContext` through a `MediaElementAudioSourceNode`, then an `AnalyserNode` (FFT size 2048, smoothing 0.72), then the destination. The analyser provides frequency and time-domain data for visualization.

### Visualization modes

- **Spectrum** — bar chart of logarithmic FFT magnitude, colored by frequency band (low/mid/high), with peak hold.
- **Waveform** — time-domain oscilloscope line stabilized with a rising zero-crossing trigger.

### Energy indicators

Three bars show relative energy for low (40–250 Hz), mid (250 Hz–2 kHz), and high (2–8 kHz) bands, computed as the average FFT magnitude in each range.

### Playback & shortcuts

- Play/pause, seek bar, volume slider, mute toggle.
- `Space` plays/pauses, `←`/`→` seeks −5s/+5s, `M` toggles mute, and `V` switches between Spectrum and Waveform when focus is not on an interactive control.
- Time display in `m:ss` (or `h:mm:ss` for long files).

### Privacy

Audio is read from the user's device via a file picker/dropzone or synthesized in memory locally. It is never uploaded or stored. `localStorage` only stores visualization mode and volume preferences.

## Testing

This repository includes no automated test suite for Project 12. Manual and browser checks run during polish:

1. Open the app and confirm the empty state shows both file picker and **Putar Nada Uji (Synth Lokal)** actions.
2. Trigger **Putar Nada Uji (Synth Lokal)** or pick a local audio file and confirm playback, seek, volume, mute, and live spectrum/waveform updates work.
3. Switch between Spectrum and Waveform modes (both while playing and while paused) and confirm the canvas stays populated.
4. Check the low/mid/high energy indicators respond to the audio.
5. Test on desktop (`1440×900`, `1280×800`, `1024×768`) and mobile (`768×1024`, `390×844`, `320×568`) widths.
6. Check keyboard navigation and shortcuts (`Space`, `←`/`→`, `M`, `V`).
7. Enable `prefers-reduced-motion` and confirm decorative animations stop and canvas updates throttle calmly.

## Limitations

- Audio is played in the browser from a locally selected file or in-memory test tone and is not uploaded or stored on a backend.
- `localStorage` only stores visualization mode and volume preferences, not audio files.
- Audio format and feature support depend on the browser and available codecs.
- Audio testing through physical speakers/headphones, browsers other than Chromium, and physical mobile devices has not been done.
- No formal privacy or compatibility audit.
- No backend, database, analytics, telemetry, CDN, or external fonts.

## Attribution

None — this project uses no external data sources or third-party services requiring attribution.
