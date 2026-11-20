# Project 12 — Soundwave Studio (Local Audio Visualizer)

Soundwave Studio is a local audio player with real-time spectrum and waveform visualization. Pick an audio file from your device, then watch the frequency spectrum or waveform move with the sound.

## Main features

- **Local file only** — audio is read from the user's device through a file picker. No upload, no network request for the audio itself.
- **Real-time spectrum** — FFT-based bar visualization with low/mid/high energy indicators.
- **Waveform** — time-domain oscilloscope view.
- **Playback controls** — play/pause, seek, volume, mute, and keyboard shortcuts.
- **Privacy note** — audio is processed locally and never uploaded.
- **Responsive** layout for desktop and mobile.
- **Accessibility** — ARIA labels, keyboard support, `prefers-reduced-motion`.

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
    ├── player-ui.js      # Player controls and file handling
    └── visualizer.js     # Canvas rendering (spectrum/waveform)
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

The audio element feeds an `AudioContext` through a `MediaElementAudioSourceNode`, then an `AnalyserNode` (FFT size 2048, smoothing 0.82), then the destination. The analyser provides frequency and time-domain data for visualization.

### Visualization modes

- **Spectrum** — bar chart of FFT magnitude, colored by frequency band (low/mid/high), with peak hold.
- **Waveform** — time-domain oscilloscope line.

### Energy indicators

Three bars show relative energy for low (40–250 Hz), mid (250 Hz–2 kHz), and high (2–8 kHz) bands, computed as the average FFT magnitude in each range.

### Playback

- Play/pause, seek bar, volume slider, mute toggle.
- Space bar plays/pauses when focus is not on a control.
- Time display in `m:ss`.

### Privacy

Audio is read from the user's device via a file picker and played locally. It is never uploaded or stored. `localStorage` only stores visualization mode and volume preferences.

## Testing

This repository includes no automated test suite. Suggested manual checks:

1. Open the app and confirm the empty state shows.
2. Pick an audio file and confirm playback, seek, volume, and mute work.
3. Switch between spectrum and waveform modes.
4. Check the energy indicators respond to the audio.
5. Test on desktop and phone widths.
6. Check keyboard shortcuts (space to play/pause).
7. Enable `prefers-reduced-motion` and confirm animations reduce.

This documentation update did not run browser tests.

## Limitations

- Audio is played in the browser from a locally selected file and is not uploaded or stored on a backend.
- `localStorage` only stores visualization mode and volume preferences, not audio files.
- Audio format and feature support depend on the browser and available codecs.
- Audio testing through speakers/headphones, browsers other than Chrome, and physical devices has not been done.
- No formal privacy or compatibility audit.
- No backend, database, analytics, telemetry, CDN, or external fonts.

## Attribution

None — this project uses no external data sources or third-party services requiring attribution.
