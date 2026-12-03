import { ApiError } from "./api.js";

const STORAGE_KEY = "taskflow.preview.tasks.v1";
const VALID_STATUSES = new Set(["todo", "in_progress", "done"]);
const VALID_PRIORITIES = new Set(["low", "medium", "high"]);
const PRIORITY_WEIGHT = Object.freeze({ high: 3, medium: 2, low: 1 });
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

let memoryFallback = null;

function shiftDateKey(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function isoHoursAgo(hoursAgo) {
  return new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
}

function createId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, "0");
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-8${hex().slice(1)}-${hex()}${hex()}${hex()}`;
}

function createSeedTasks() {
  return [
    {
      id: "8a4f2c10-6d3b-4e91-9b12-104c8f22a001",
      title: "Audit kontrak endpoint PATCH /api/v1/tasks/:id",
      description:
        "Pastikan payload parsial hanya memperbarui field yang dikirim, menolak properti di luar daftar yang diizinkan, serta mengembalikan envelope error 400 VALIDATION_ERROR dengan detail per field.\n\nPeriksa juga pembaruan kolom updated_at agar selalu meningkat secara monotonik saat dua request masuk berdekatan.",
      status: "in_progress",
      priority: "high",
      due_date: shiftDateKey(0),
      created_at: isoHoursAgo(18),
      updated_at: isoHoursAgo(3),
    },
    {
      id: "c19d7e44-2b85-4a3e-8f41-902b6d74e002",
      title: "Verifikasi indeks SQLite untuk filter status dan prioritas",
      description:
        "Jalankan EXPLAIN QUERY PLAN pada query daftar tugas dengan kombinasi filter status, prioritas, dan pengurutan due_date agar performa tetap cepat saat ribuan baris tersimpan.",
      status: "todo",
      priority: "high",
      due_date: shiftDateKey(-2),
      created_at: isoHoursAgo(42),
      updated_at: isoHoursAgo(42),
    },
    {
      id: "3f80b12a-91c4-47d0-a615-44d8e910b003",
      title: "Rapikan aksesibilitas pengumuman error formulir modal",
      description:
        "Hubungkan aria-invalid dan aria-describedby secara dinamis saat field mengalami kesalahan input, sehingga pembaca layar tidak mengumumkan pesan error sebelum pengguna berinteraksi.",
      status: "todo",
      priority: "medium",
      due_date: shiftDateKey(2),
      created_at: isoHoursAgo(28),
      updated_at: isoHoursAgo(12),
    },
    {
      id: "e5614a09-77f2-4c18-b203-77a1c539d004",
      title: "Tambahkan mode preview statis saat backend tidak aktif",
      description:
        "Simpan data contoh di localStorage agar pengguna tetap dapat mencoba alur CRUD, pencarian, dan filter ketika halaman dibuka melalui hosting statis.",
      status: "in_progress",
      priority: "medium",
      due_date: shiftDateKey(5),
      created_at: isoHoursAgo(9),
      updated_at: isoHoursAgo(2),
    },
    {
      id: "91bc4d33-0e5a-4f72-9c88-33e7a108c005",
      title: "Uji ketahanan SQL injection pada parameter pencarian q",
      description:
        "Pastikan karakter wildcard % dan _ di-escape dengan benar dan seluruh query menggunakan prepared statements.",
      status: "done",
      priority: "high",
      due_date: shiftDateKey(-4),
      created_at: isoHoursAgo(96),
      updated_at: isoHoursAgo(30),
    },
    {
      id: "5d29f8e1-4c76-48ab-8132-55b4e291f006",
      title: "Perbarui dokumentasi skema dan struktur folder di README",
      description:
        "Selaraskan daftar endpoint /api/v1/tasks, nama kolom snake_case, dan panduan menjalankan mode lokal vs preview statis.",
      status: "done",
      priority: "low",
      due_date: null,
      created_at: isoHoursAgo(72),
      updated_at: isoHoursAgo(24),
    },
    {
      id: "74a8c312-1b90-4d6e-9a04-66f3b025a007",
      title: "Uji tampilan responsif pada viewport 320px hingga 1440px",
      description:
        "Periksa target sentuh minimum pada tombol kartu, dropdown status, dan paginasi agar nyaman digunakan pada perangkat sentuh.",
      status: "todo",
      priority: "low",
      due_date: shiftDateKey(9),
      created_at: isoHoursAgo(54),
      updated_at: isoHoursAgo(54),
    },
  ];
}

function readTasks() {
  if (memoryFallback) return memoryFallback.map((item) => ({ ...item }));
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedTasks();
      writeTasks(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("Invalid preview store");
    return parsed;
  } catch {
    if (!memoryFallback) memoryFallback = createSeedTasks();
    return memoryFallback.map((item) => ({ ...item }));
  }
}

function writeTasks(tasks) {
  const snapshot = tasks.map((item) => ({ ...item }));
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    memoryFallback = null;
  } catch {
    memoryFallback = snapshot;
  }
}

function isValidDateKey(value) {
  if (typeof value !== "string") return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

function validateFields(payload, { partial = false } = {}) {
  const details = [];
  const next = {};

  if (!partial || "title" in payload) {
    const raw = typeof payload.title === "string" ? payload.title.trim().replace(/\s+/g, " ") : "";
    if (!raw) details.push({ field: "title", message: "Judul wajib diisi." });
    else if (raw.length > 200) details.push({ field: "title", message: "Judul maksimal 200 karakter." });
    else next.title = raw;
  }

  if (!partial || "description" in payload) {
    const desc = payload.description == null ? "" : String(payload.description).trim();
    if (desc.length > 2000) details.push({ field: "description", message: "Deskripsi maksimal 2000 karakter." });
    else next.description = desc;
  }

  if (!partial || "status" in payload) {
    const status = payload.status === undefined && !partial ? "todo" : payload.status;
    if (!VALID_STATUSES.has(status)) {
      details.push({ field: "status", message: "Status harus salah satu dari: todo, in_progress, done." });
    } else {
      next.status = status;
    }
  }

  if (!partial || "priority" in payload) {
    const priority = payload.priority === undefined && !partial ? "medium" : payload.priority;
    if (!VALID_PRIORITIES.has(priority)) {
      details.push({ field: "priority", message: "Prioritas harus salah satu dari: low, medium, high." });
    } else {
      next.priority = priority;
    }
  }

  if (!partial || "due_date" in payload) {
    const due = payload.due_date === undefined || payload.due_date === "" ? null : payload.due_date;
    if (due !== null && !isValidDateKey(due)) {
      details.push({ field: "due_date", message: "Tenggat harus tanggal valid berformat YYYY-MM-DD." });
    } else {
      next.due_date = due;
    }
  }

  if (partial && Object.keys(next).length === 0 && details.length === 0) {
    details.push({ field: "body", message: "Payload pembaruan tidak boleh kosong." });
  }

  if (details.length) {
    throw new ApiError("Input tidak valid.", {
      status: 400,
      code: "VALIDATION_ERROR",
      details,
    });
  }

  return next;
}

function compareTasks(left, right, sort, order) {
  const dir = order === "asc" ? 1 : -1;

  if (sort === "priority") {
    const diff = (PRIORITY_WEIGHT[left.priority] - PRIORITY_WEIGHT[right.priority]) * dir;
    if (diff !== 0) return diff;
  } else if (sort === "due_date") {
    const leftNull = left.due_date === null;
    const rightNull = right.due_date === null;
    if (leftNull !== rightNull) return leftNull ? 1 : -1;
    if (left.due_date !== right.due_date) {
      return left.due_date < right.due_date ? -1 * dir : 1 * dir;
    }
  } else {
    if (left.created_at !== right.created_at) {
      return left.created_at < right.created_at ? -1 * dir : 1 * dir;
    }
  }

  if (left.created_at !== right.created_at) {
    return left.created_at > right.created_at ? -1 : 1;
  }
  return left.id.localeCompare(right.id);
}

function computeSummary(tasks) {
  const summary = { total: tasks.length, todo: 0, in_progress: 0, done: 0 };
  for (const task of tasks) {
    if (task.status in summary) summary[task.status] += 1;
  }
  return summary;
}

export const previewStore = {
  listTasks(params = {}) {
    const allTasks = readTasks();
    const q = typeof params.q === "string" ? params.q.trim().toLowerCase() : "";
    const status = params.status || "";
    const priority = params.priority || "";
    const sort = ["created_at", "priority", "due_date"].includes(params.sort)
      ? params.sort
      : "created_at";
    const order = params.order === "asc" ? "asc" : "desc";
    const limit = Math.max(1, Math.min(50, Number(params.limit) || 8));
    const page = Math.max(1, Number(params.page) || 1);

    const filtered = allTasks
      .filter((task) => {
        if (q && !task.title.toLowerCase().includes(q)) return false;
        if (status && task.status !== status) return false;
        if (priority && task.priority !== priority) return false;
        return true;
      })
      .sort((a, b) => compareTasks(a, b, sort, order));

    const total = filtered.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const offset = (page - 1) * limit;

    return {
      data: filtered.slice(offset, offset + limit),
      pagination: {
        page,
        limit,
        total,
        total_pages: totalPages,
      },
      summary: computeSummary(allTasks),
    };
  },

  getTask(id) {
    const task = readTasks().find((item) => item.id === id);
    if (!task) {
      throw new ApiError("Tugas tidak ditemukan.", { status: 404, code: "NOT_FOUND" });
    }
    return { data: { ...task } };
  },

  createTask(payload) {
    const validated = validateFields(payload, { partial: false });
    const now = new Date().toISOString();
    const task = {
      id: createId(),
      ...validated,
      created_at: now,
      updated_at: now,
    };
    const tasks = readTasks();
    tasks.push(task);
    writeTasks(tasks);
    return { data: { ...task } };
  },

  updateTask(id, changes) {
    const tasks = readTasks();
    const index = tasks.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new ApiError("Tugas tidak ditemukan.", { status: 404, code: "NOT_FOUND" });
    }
    const validated = validateFields(changes, { partial: true });
    const existing = tasks[index];
    let updatedAt = new Date().toISOString();
    if (updatedAt <= existing.updated_at) {
      updatedAt = new Date(Date.parse(existing.updated_at) + 1).toISOString();
    }
    const updated = {
      ...existing,
      ...validated,
      updated_at: updatedAt,
    };
    tasks[index] = updated;
    writeTasks(tasks);
    return { data: { ...updated } };
  },

  deleteTask(id) {
    const tasks = readTasks();
    const next = tasks.filter((item) => item.id !== id);
    if (next.length === tasks.length) {
      throw new ApiError("Tugas tidak ditemukan.", { status: 404, code: "NOT_FOUND" });
    }
    writeTasks(next);
    return null;
  },

  resetSeed() {
    const seed = createSeedTasks();
    writeTasks(seed);
    return seed;
  },

  health() {
    return {
      data: {
        status: "preview",
        database: "localStorage",
        uptime_seconds: 0,
      },
    };
  },
};
