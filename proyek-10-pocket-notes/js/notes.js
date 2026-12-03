export const LIMITS = Object.freeze({
  title: 120,
  body: 8000,
});

export const FILTERS = Object.freeze(["all", "pinned"]);

function cleanTitle(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function cleanBody(value) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim();
}

function normalizeTimestamp(value) {
  if (typeof value !== "string" || value.trim() === "") return null;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  return new Date(time).toISOString();
}

export function createNoteId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();

  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint32Array(4);
    globalThis.crypto.getRandomValues(bytes);
    return `note-${Date.now().toString(36)}-${Array.from(bytes, (value) =>
      value.toString(36),
    ).join("")}`;
  }

  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeNote(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.id !== "string" || raw.id.trim() === "") return null;

  const title = cleanTitle(raw.title);
  if (!title) return null;

  const createdAt = normalizeTimestamp(raw.createdAt);
  if (!createdAt) return null;

  const updatedAt = normalizeTimestamp(raw.updatedAt) ?? createdAt;

  return {
    id: raw.id.trim(),
    title: title.slice(0, LIMITS.title),
    body: cleanBody(raw.body).slice(0, LIMITS.body),
    pinned: raw.pinned === true,
    createdAt,
    updatedAt,
  };
}

export function validateNoteInput(input = {}) {
  const title = cleanTitle(input.title);
  const body = cleanBody(input.body);
  const errors = {};

  if (!title) {
    errors.title = "Judul catatan wajib diisi.";
  } else if (title.length > LIMITS.title) {
    errors.title = `Judul maksimal ${LIMITS.title} karakter.`;
  }

  if (body.length > LIMITS.body) {
    errors.body = `Isi catatan maksimal ${LIMITS.body} karakter.`;
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors,
    values: { title, body },
  };
}

export function createNote(values, now = new Date()) {
  const timestamp = now.toISOString();
  return {
    id: createNoteId(),
    title: values.title,
    body: values.body,
    pinned: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function applyNoteUpdate(note, values, now = new Date()) {
  return {
    ...note,
    title: values.title,
    body: values.body,
    updatedAt: now.toISOString(),
  };
}

export function toggleNotePin(note, now = new Date()) {
  return {
    ...note,
    pinned: !note.pinned,
    updatedAt: now.toISOString(),
  };
}

export function sortNotes(notes) {
  return [...notes].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) {
      return a.pinned ? -1 : 1;
    }

    const updatedDiff = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    if (updatedDiff !== 0) return updatedDiff;

    const createdDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (createdDiff !== 0) return createdDiff;

    return a.title.localeCompare(b.title, "id-ID");
  });
}

export function createStarterNotes(baseTime = new Date()) {
  const baseMs = baseTime.getTime();
  const minutesAgo = (minutes) => new Date(baseMs - minutes * 60 * 1000).toISOString();

  return [
    {
      id: "starter-welcome",
      title: "Selamat datang di Pocket Notes",
      body: [
        "Semua catatan tersimpan langsung di IndexedDB perangkat ini dan tetap dapat dibuka saat offline.",
        "",
        "Pintasan cepat:",
        "- Tekan / untuk langsung mencari catatan",
        "- Tekan n untuk membuka catatan baru",
        "- Sematkan catatan penting agar selalu berada di urutan teratas",
      ].join("\n"),
      pinned: true,
      createdAt: minutesAgo(180),
      updatedAt: minutesAgo(12),
    },
    {
      id: "starter-weekly-checklist",
      title: "Checklist persiapan rilis pekan ini",
      body: [
        "1. Verifikasi mode offline setelah Service Worker aktif",
        "2. Uji kontras teks dan navigasi keyboard pada dialog",
        "3. Pastikan tata letak kartu rapi di layar ponsel 320px–390px",
        "4. Rapikan salinan catatan rapat sebelum dibagikan ke tim",
      ].join("\n"),
      pinned: true,
      createdAt: minutesAgo(720),
      updatedAt: minutesAgo(48),
    },
    {
      id: "starter-reading-notes",
      title: "Catatan bacaan: Desain antarmuka yang tenang",
      body: [
        "Alat kerja harian paling nyaman ketika kontrolnya mudah dipindai tanpa berteriak meminta perhatian.",
        "",
        "Prinsip utama:",
        "- Jaga ruang putih dan batas komponen tetap jelas agar mata cepat menemukan isi catatan.",
        "- Bedakan tipografi kontrol UI (sans-serif) dengan isi tulisan (serif editorial) supaya membaca terasa natural.",
        "- Sediakan jalur aman saat menutup editor agar draf yang belum disimpan tidak hilang tanpa sengaja.",
        "- Pastikan setiap aksi bisa dijalankan dengan keyboard maupun sentuhan jari.",
      ].join("\n"),
      pinned: false,
      createdAt: minutesAgo(1440),
      updatedAt: minutesAgo(195),
    },
    {
      id: "starter-errands",
      title: "Daftar keperluan & ide akhir pekan",
      body: [
        "- Isi ulang biji kopi Arabika & kertas catatan saku A6",
        "- Rapikan folder arsip dokumen bulan lalu",
        "- Tulis ringkasan buku yang selesai dibaca minggu ini",
      ].join("\n"),
      pinned: false,
      createdAt: minutesAgo(2880),
      updatedAt: minutesAgo(620),
    },
  ];
}

export function matchesQuery(note, query) {
  const needle = String(query ?? "")
    .trim()
    .toLocaleLowerCase("id-ID");
  if (!needle) return true;

  return (
    note.title.toLocaleLowerCase("id-ID").includes(needle) ||
    note.body.toLocaleLowerCase("id-ID").includes(needle)
  );
}

export function filterNotes(notes, { filter = "all", query = "" } = {}) {
  const activeFilter = FILTERS.includes(filter) ? filter : "all";

  return notes.filter((note) => {
    if (activeFilter === "pinned" && !note.pinned) return false;
    return matchesQuery(note, query);
  });
}
