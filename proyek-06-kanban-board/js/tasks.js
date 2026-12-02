export const STATUSES = Object.freeze(["todo", "in-progress", "done"]);

export const STATUS_LABELS = Object.freeze({
  todo: "To Do",
  "in-progress": "In Progress",
  done: "Done",
});

export const PRIORITIES = Object.freeze(["low", "medium", "high"]);

export const PRIORITY_LABELS = Object.freeze({
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
});

export const PRIORITY_WEIGHT = Object.freeze({
  high: 3,
  medium: 2,
  low: 1,
});

export const SORT_MODES = Object.freeze(["manual", "priority", "due", "updated"]);

export const DUE_FILTERS = Object.freeze(["all", "overdue", "soon", "week", "none"]);

export const LIMITS = Object.freeze({
  title: 120,
  description: 1000,
  label: 40,
  subtasks: 20,
  subtaskTitle: 100,
  wipMax: 50,
});

export const NO_LABEL_FILTER = "__none__";

export const DEFAULT_PREFS = Object.freeze({
  density: "comfortable",
  sortBy: "manual",
  wipLimits: Object.freeze({
    todo: 0,
    "in-progress": 3,
    done: 0,
  }),
});

const LABEL_TONES = Object.freeze([
  "teal",
  "amber",
  "cobalt",
  "plum",
  "olive",
  "terracotta",
]);

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isTimestamp(value) {
  return typeof value === "string" && value.trim() && !Number.isNaN(Date.parse(value));
}

export function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function getTodayISO(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function offsetDateISO(days, now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  return getTodayISO(date);
}

function offsetTimestamp(days, hours, now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  date.setHours(date.getHours() + hours);
  return date.toISOString();
}

export function createTaskId(prefix = "task") {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();

  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint32Array(4);
    globalThis.crypto.getRandomValues(bytes);
    return `${prefix}-${Date.now().toString(36)}-${Array.from(bytes, (value) => value.toString(36)).join("")}`;
  }

  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getLabelTone(label) {
  const text = cleanText(label).toLocaleLowerCase("id-ID");
  if (!text) return LABEL_TONES[0];
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return LABEL_TONES[hash % LABEL_TONES.length];
}

export function normalizeSubtasks(rawList) {
  if (!Array.isArray(rawList)) return [];
  const items = [];
  const seen = new Set();

  for (const raw of rawList) {
    if (items.length >= LIMITS.subtasks) break;
    if (!raw || typeof raw !== "object") continue;
    const title = cleanText(raw.title).slice(0, LIMITS.subtaskTitle);
    if (!title) continue;
    const id = cleanText(raw.id) || createTaskId("sub");
    if (seen.has(id)) continue;
    seen.add(id);
    items.push({
      id,
      title,
      done: Boolean(raw.done),
    });
  }

  return items;
}

export function validateTaskInput(input = {}) {
  const values = {
    title: cleanText(input.title),
    description: cleanText(input.description),
    status: cleanText(input.status),
    priority: cleanText(input.priority),
    label: cleanText(input.label),
    dueDate: cleanText(input.dueDate),
    subtasks: normalizeSubtasks(input.subtasks),
  };
  const errors = {};

  if (!values.title) {
    errors.title = "Judul tugas wajib diisi.";
  } else if (values.title.length > LIMITS.title) {
    errors.title = `Judul maksimal ${LIMITS.title} karakter.`;
  }

  if (values.description.length > LIMITS.description) {
    errors.description = `Deskripsi maksimal ${LIMITS.description} karakter.`;
  }

  if (!STATUSES.includes(values.status)) {
    errors.status = "Pilih status tugas yang valid.";
  }

  if (!PRIORITIES.includes(values.priority)) {
    errors.priority = "Pilih prioritas tugas yang valid.";
  }

  if (values.label.length > LIMITS.label) {
    errors.label = `Label maksimal ${LIMITS.label} karakter.`;
  }

  if (values.dueDate && !isValidDateString(values.dueDate)) {
    errors.dueDate = "Tanggal tenggat tidak valid.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values,
  };
}

export function normalizeTask(raw) {
  if (!raw || typeof raw !== "object") return null;

  const id = cleanText(raw.id);
  const title = cleanText(raw.title);
  const description = cleanText(raw.description);
  const status = STATUSES.includes(raw.status) ? raw.status : null;
  const priority = PRIORITIES.includes(raw.priority) ? raw.priority : null;
  const label = cleanText(raw.label);
  const dueDate = cleanText(raw.dueDate);

  if (!id || !title || title.length > LIMITS.title) return null;
  if (description.length > LIMITS.description) return null;
  if (!status || !priority) return null;
  if (label.length > LIMITS.label) return null;
  if (dueDate && !isValidDateString(dueDate)) return null;
  if (!isTimestamp(raw.createdAt) || !isTimestamp(raw.updatedAt)) return null;

  const order = Number.isInteger(raw.order) && raw.order >= 0 ? raw.order : 0;
  const subtasks = normalizeSubtasks(raw.subtasks);

  return {
    id,
    title,
    description,
    status,
    priority,
    label,
    dueDate,
    subtasks,
    createdAt: new Date(raw.createdAt).toISOString(),
    updatedAt: new Date(raw.updatedAt).toISOString(),
    order,
  };
}

export function normalizePrefs(raw) {
  if (!raw || typeof raw !== "object") {
    return {
      density: DEFAULT_PREFS.density,
      sortBy: DEFAULT_PREFS.sortBy,
      wipLimits: { ...DEFAULT_PREFS.wipLimits },
    };
  }

  const density = raw.density === "compact" ? "compact" : "comfortable";
  const sortBy = SORT_MODES.includes(raw.sortBy) ? raw.sortBy : "manual";
  const wipLimits = { ...DEFAULT_PREFS.wipLimits };

  if (raw.wipLimits && typeof raw.wipLimits === "object") {
    for (const status of STATUSES) {
      const value = Number(raw.wipLimits[status]);
      if (Number.isInteger(value) && value >= 0 && value <= LIMITS.wipMax) {
        wipLimits[status] = value;
      }
    }
  }

  return { density, sortBy, wipLimits };
}

function compareManual(a, b) {
  if (a.order !== b.order) return a.order - b.order;
  const createdComparison = a.createdAt.localeCompare(b.createdAt);
  if (createdComparison !== 0) return createdComparison;
  return a.id.localeCompare(b.id);
}

function compareTasks(a, b, sortBy = "manual") {
  if (sortBy === "priority") {
    const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (diff !== 0) return diff;
    return compareManual(a, b);
  }

  if (sortBy === "due") {
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    if (a.dueDate && b.dueDate) {
      const dueDiff = a.dueDate.localeCompare(b.dueDate);
      if (dueDiff !== 0) return dueDiff;
    }
    return compareManual(a, b);
  }

  if (sortBy === "updated") {
    const updatedDiff = b.updatedAt.localeCompare(a.updatedAt);
    if (updatedDiff !== 0) return updatedDiff;
    return compareManual(a, b);
  }

  return compareManual(a, b);
}

export function getColumnTasks(tasks, status, sortBy = "manual") {
  return tasks
    .filter((task) => task.status === status)
    .sort((a, b) => compareTasks(a, b, sortBy));
}

export function getTaskById(tasks, taskId) {
  return tasks.find((task) => task.id === taskId) || null;
}

function nextOrder(tasks, status) {
  const column = getColumnTasks(tasks, status, "manual");
  return column.length ? column[column.length - 1].order + 1 : 0;
}

export function reindexColumn(tasks, status) {
  const column = getColumnTasks(tasks, status, "manual");
  const updates = new Map();
  column.forEach((task, index) => {
    updates.set(task.id, { ...task, order: index });
  });
  return tasks.map((task) => updates.get(task.id) || task);
}

export function addTask(tasks, input, now = Date.now()) {
  const validation = validateTaskInput(input);
  if (!validation.valid) return { tasks, task: null, errors: validation.errors };

  const timestamp = new Date(now).toISOString();
  const task = {
    ...validation.values,
    id: createTaskId(),
    order: nextOrder(tasks, validation.values.status),
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  return {
    tasks: [...tasks, task],
    task,
    errors: {},
  };
}

export function updateTask(tasks, taskId, input, now = Date.now()) {
  const existing = getTaskById(tasks, taskId);
  if (!existing) return { tasks, task: null, errors: { form: "Tugas tidak ditemukan." } };

  const validation = validateTaskInput(input);
  if (!validation.valid) return { tasks, task: null, errors: validation.errors };

  const statusChanged = existing.status !== validation.values.status;
  const remaining = tasks.filter((item) => item.id !== taskId);
  const task = {
    ...existing,
    ...validation.values,
    order: statusChanged ? nextOrder(remaining, validation.values.status) : existing.order,
    updatedAt: new Date(now).toISOString(),
  };

  let nextTasks = tasks.map((item) => (item.id === taskId ? task : item));
  if (statusChanged) {
    nextTasks = reindexColumn(nextTasks, existing.status);
  }

  return {
    tasks: nextTasks,
    task,
    errors: {},
  };
}

export function duplicateTask(tasks, taskId, now = Date.now()) {
  const source = getTaskById(tasks, taskId);
  if (!source) return { tasks, task: null };

  const suffix = " (salinan)";
  const maxBase = LIMITS.title - suffix.length;
  const baseTitle = source.title.length > maxBase ? source.title.slice(0, maxBase).trimEnd() : source.title;
  const timestamp = new Date(now).toISOString();

  const copy = {
    ...source,
    id: createTaskId(),
    title: `${baseTitle}${suffix}`,
    subtasks: source.subtasks.map((item) => ({
      id: createTaskId("sub"),
      title: item.title,
      done: false,
    })),
    order: nextOrder(tasks, source.status),
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  return {
    tasks: [...tasks, copy],
    task: copy,
  };
}

export function toggleTaskSubtask(tasks, taskId, subtaskId, now = Date.now()) {
  const existing = getTaskById(tasks, taskId);
  if (!existing) return { tasks, task: null, changed: false };

  let changed = false;
  const subtasks = existing.subtasks.map((item) => {
    if (item.id !== subtaskId) return item;
    changed = true;
    return { ...item, done: !item.done };
  });

  if (!changed) return { tasks, task: existing, changed: false };

  const updated = {
    ...existing,
    subtasks,
    updatedAt: new Date(now).toISOString(),
  };

  return {
    tasks: tasks.map((item) => (item.id === taskId ? updated : item)),
    task: updated,
    changed: true,
  };
}

export function deleteTask(tasks, taskId) {
  const existing = getTaskById(tasks, taskId);
  if (!existing) return tasks;
  const remaining = tasks.filter((task) => task.id !== taskId);
  return reindexColumn(remaining, existing.status);
}

export function clearColumnTasks(tasks, status) {
  if (!STATUSES.includes(status)) return { tasks, removed: [] };
  const removed = getColumnTasks(tasks, status, "manual");
  if (!removed.length) return { tasks, removed: [] };
  return {
    tasks: tasks.filter((task) => task.status !== status),
    removed,
  };
}

export function moveTask(tasks, taskId, toStatus, targetId = null, position = "end", now = Date.now()) {
  const movingTask = getTaskById(tasks, taskId);
  if (!movingTask || !STATUSES.includes(toStatus) || targetId === taskId) {
    return { tasks, changed: false, movedTask: movingTask };
  }

  const remaining = tasks.filter((task) => task.id !== taskId);
  const destination = getColumnTasks(remaining, toStatus, "manual");
  let insertIndex = destination.length;

  if (targetId) {
    const targetIndex = destination.findIndex((task) => task.id === targetId);
    if (targetIndex >= 0) {
      insertIndex = position === "before" ? targetIndex : targetIndex + 1;
    }
  }

  // Detect no-op reorder within the same column
  if (movingTask.status === toStatus) {
    const currentColumn = getColumnTasks(tasks, toStatus, "manual");
    const currentIndex = currentColumn.findIndex((task) => task.id === taskId);
    if (currentIndex === insertIndex) {
      return { tasks, changed: false, movedTask: movingTask };
    }
  }

  const movedTask = {
    ...movingTask,
    status: toStatus,
    updatedAt: new Date(now).toISOString(),
  };

  destination.splice(insertIndex, 0, movedTask);

  const updates = new Map();
  destination.forEach((task, index) => {
    updates.set(task.id, { ...task, order: index });
  });

  if (movingTask.status !== toStatus) {
    getColumnTasks(remaining, movingTask.status, "manual").forEach((task, index) => {
      updates.set(task.id, { ...task, order: index });
    });
  }

  return {
    tasks: tasks.map((task) => updates.get(task.id) || task),
    changed: true,
    movedTask: updates.get(taskId) || movedTask,
  };
}

export function reorderTaskByOffset(tasks, taskId, delta, now = Date.now()) {
  const task = getTaskById(tasks, taskId);
  if (!task || (delta !== -1 && delta !== 1)) {
    return { tasks, changed: false };
  }

  const column = getColumnTasks(tasks, task.status, "manual");
  const index = column.findIndex((item) => item.id === taskId);
  const targetIndex = index + delta;
  if (index < 0 || targetIndex < 0 || targetIndex >= column.length) {
    return { tasks, changed: false };
  }

  const targetTask = column[targetIndex];
  const position = delta < 0 ? "before" : "after";
  return moveTask(tasks, taskId, task.status, targetTask.id, position, now);
}

export function getLabels(tasks) {
  return [...new Set(tasks.map((task) => task.label).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "id-ID"),
  );
}

export function isTaskOverdue(task, todayISO = getTodayISO()) {
  return Boolean(task.dueDate) && task.dueDate < todayISO && task.status !== "done";
}

export function isTaskDueSoon(task, now = new Date()) {
  if (!task.dueDate || task.status === "done") return false;
  const tomorrowISO = offsetDateISO(1, now);
  return task.dueDate <= tomorrowISO;
}

export function isTaskDueThisWeek(task, now = new Date()) {
  if (!task.dueDate || task.status === "done") return false;
  const todayISO = getTodayISO(now);
  const weekISO = offsetDateISO(7, now);
  return task.dueDate >= todayISO && task.dueDate <= weekISO;
}

export function hasActiveFilters(filters = {}) {
  return (
    Boolean(cleanText(filters.query)) ||
    Boolean(filters.priority && filters.priority !== "all") ||
    Boolean(filters.label && filters.label !== "all") ||
    Boolean(filters.due && filters.due !== "all")
  );
}

export function getVisibleTasks(tasks, filters = {}, now = new Date()) {
  const query = cleanText(filters.query).toLocaleLowerCase("id-ID");
  const priority = filters.priority || "all";
  const label = filters.label || "all";
  const due = filters.due || "all";
  const todayISO = getTodayISO(now);

  return tasks.filter((task) => {
    if (query) {
      const title = task.title.toLocaleLowerCase("id-ID");
      const description = task.description.toLocaleLowerCase("id-ID");
      const taskLabel = task.label.toLocaleLowerCase("id-ID");
      const subtaskMatch = task.subtasks.some((item) =>
        item.title.toLocaleLowerCase("id-ID").includes(query),
      );
      if (
        !title.includes(query) &&
        !description.includes(query) &&
        !taskLabel.includes(query) &&
        !subtaskMatch
      ) {
        return false;
      }
    }

    if (priority !== "all" && task.priority !== priority) return false;

    if (label !== "all") {
      if (label === NO_LABEL_FILTER) {
        if (task.label) return false;
      } else if (task.label !== label) {
        return false;
      }
    }

    if (due !== "all") {
      if (due === "overdue" && !isTaskOverdue(task, todayISO)) return false;
      if (due === "soon" && !isTaskDueSoon(task, now)) return false;
      if (due === "week" && !isTaskDueThisWeek(task, now)) return false;
      if (due === "none" && Boolean(task.dueDate)) return false;
    }

    return true;
  });
}

export function getTaskStats(tasks, now = new Date()) {
  const total = tasks.length;
  const todo = tasks.filter((task) => task.status === "todo").length;
  const inProgress = tasks.filter((task) => task.status === "in-progress").length;
  const done = tasks.filter((task) => task.status === "done").length;
  const highPriority = tasks.filter((task) => task.priority === "high" && task.status !== "done").length;
  const overdue = tasks.filter((task) => isTaskOverdue(task, getTodayISO(now))).length;
  const dueSoon = tasks.filter((task) => isTaskDueSoon(task, now)).length;
  const completion = total === 0 ? 0 : Math.round((done / total) * 100);

  return {
    total,
    todo,
    inProgress,
    done,
    highPriority,
    overdue,
    dueSoon,
    completion,
  };
}

export function parseImportedTasks(rawData) {
  const source = Array.isArray(rawData)
    ? rawData
    : rawData && typeof rawData === "object" && Array.isArray(rawData.tasks)
      ? rawData.tasks
      : null;

  if (!source) {
    return { ok: false, tasks: [], skipped: 0, message: "Format file JSON tidak dikenali." };
  }

  const validTasks = [];
  const seenIds = new Set();
  let skipped = 0;

  source.forEach((item) => {
    const normalized = normalizeTask(item);
    if (!normalized) {
      skipped += 1;
      return;
    }
    const id = seenIds.has(normalized.id) ? createTaskId() : normalized.id;
    seenIds.add(id);
    validTasks.push({ ...normalized, id });
  });

  if (validTasks.length === 0 && source.length > 0) {
    return { ok: false, tasks: [], skipped, message: "Tidak ada tugas valid di dalam file JSON." };
  }

  return { ok: true, tasks: validTasks, skipped, message: "" };
}

export function createSampleTasks(now = new Date()) {
  const samples = [
    {
      title: "Finalisasi proposal klien",
      description: "Rapikan ruang lingkup, estimasi biaya, dan jadwal presentasi untuk klien baru.",
      status: "todo",
      priority: "high",
      label: "Klien",
      dueDate: offsetDateISO(1, now),
      subtasks: [
        { id: createTaskId("sub"), title: "Verifikasi estimasi jam kerja tim", done: true },
        { id: createTaskId("sub"), title: "Lampirkan studi kasus relevan", done: false },
        { id: createTaskId("sub"), title: "Review akhir bersama lead", done: false },
      ],
      createdAt: offsetTimestamp(-4, -2, now),
    },
    {
      title: "Rapikan dokumentasi onboarding",
      description: "Susun ulang langkah onboarding agar anggota tim baru bisa mulai lebih cepat.",
      status: "todo",
      priority: "medium",
      label: "Internal",
      dueDate: offsetDateISO(5, now),
      subtasks: [
        { id: createTaskId("sub"), title: "Perbarui daftar akses repositori", done: true },
        { id: createTaskId("sub"), title: "Tambahkan panduan setup lokal", done: false },
      ],
      createdAt: offsetTimestamp(-3, -1, now),
    },
    {
      title: "Desain ulang halaman harga",
      description: "Bandingkan tiga arah visual dan siapkan prototipe responsif untuk review.",
      status: "in-progress",
      priority: "high",
      label: "Produk",
      dueDate: offsetDateISO(0, now),
      subtasks: [
        { id: createTaskId("sub"), title: "Audit tabel perbandingan paket", done: true },
        { id: createTaskId("sub"), title: "Uji tampilan mobile 390px", done: true },
        { id: createTaskId("sub"), title: "Siapkan salinan FAQ harga", done: false },
      ],
      createdAt: offsetTimestamp(-6, 0, now),
    },
    {
      title: "Riset alat analitik ringan",
      description: "Kumpulkan kebutuhan tim dan bandingkan opsi pelacakan yang ramah privasi.",
      status: "in-progress",
      priority: "low",
      label: "Riset",
      dueDate: "",
      subtasks: [],
      createdAt: offsetTimestamp(-2, -4, now),
    },
    {
      title: "Kirim laporan progres mingguan",
      description: "Ringkas pencapaian pekan ini dan catat keputusan yang perlu ditindaklanjuti.",
      status: "done",
      priority: "medium",
      label: "Operasional",
      dueDate: offsetDateISO(-1, now),
      subtasks: [
        { id: createTaskId("sub"), title: "Kumpulkan metrik sprint", done: true },
        { id: createTaskId("sub"), title: "Kirim ringkasan ke kanal tim", done: true },
      ],
      createdAt: offsetTimestamp(-7, 0, now),
    },
    {
      title: "Perbarui panduan aset merek",
      description: "Ekspor ulang logo vektor dan token warna untuk kebutuhan presentasi.",
      status: "done",
      priority: "low",
      label: "Desain",
      dueDate: "",
      subtasks: [],
      createdAt: offsetTimestamp(-8, -3, now),
    },
  ];

  const orderByStatus = new Map();
  return samples.map((sample) => {
    const order = orderByStatus.get(sample.status) || 0;
    orderByStatus.set(sample.status, order + 1);
    return {
      ...sample,
      id: createTaskId(),
      order,
      createdAt: sample.createdAt,
      updatedAt: sample.createdAt,
    };
  });
}
