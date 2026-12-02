import {
  compareDateKeys,
  getWeekday,
  isValidDateKey,
  todayKey,
  WEEKDAY_SHORT,
} from "./dates.js";

export const CATEGORY_IDS = Object.freeze(["health", "productivity", "learning", "personal"]);
export const CATEGORY_LABELS = Object.freeze({
  health: "Kesehatan",
  productivity: "Produktivitas",
  learning: "Belajar",
  personal: "Personal",
});

export const TIME_OF_DAY_IDS = Object.freeze(["anytime", "morning", "afternoon", "evening"]);
export const TIME_OF_DAY_LABELS = Object.freeze({
  anytime: "Kapan saja",
  morning: "Pagi",
  afternoon: "Siang",
  evening: "Sore & Malam",
});
export const TIME_OF_DAY_ORDER = Object.freeze({
  morning: 0,
  afternoon: 1,
  evening: 2,
  anytime: 3,
});

export const FREQUENCY_TYPES = Object.freeze(["daily", "weekly"]);
export const FREQUENCY_LABELS = Object.freeze({
  daily: "Setiap hari",
  weekly: "Hari tertentu",
});

export const COLOR_OPTIONS = Object.freeze([
  { id: "sky", label: "Langit", hex: "#0284c7", soft: "#e6f4fe" },
  { id: "teal", label: "Biru Laut", hex: "#0369a1", soft: "#e4f1fb" },
  { id: "cobalt", label: "Kobalt", hex: "#1f4fe0", soft: "#ebf0ff" },
  { id: "amber", label: "Safir", hex: "#1d4ed8", soft: "#e6eeff" },
  { id: "rose", label: "Biru Tua", hex: "#1e40af", soft: "#e3e9fb" },
  { id: "plum", label: "Dongker", hex: "#172554", soft: "#e1e6f4" },
  { id: "pine", label: "Kobalt", hex: "#1f4fe0", soft: "#ebf0ff" },
]);
export const COLOR_MAP = Object.freeze(
  Object.fromEntries(COLOR_OPTIONS.map((color) => [color.id, color])),
);

export const STARTER_TEMPLATES = Object.freeze([
  {
    id: "walk-morning",
    name: "Jalan pagi 20 menit",
    description: "Mulai hari dengan langkah santai dan udara segar.",
    category: "health",
    color: "cobalt",
    timeOfDay: "morning",
    frequency: { type: "daily", days: [] },
  },
  {
    id: "hydrate",
    name: "Minum 8 gelas air",
    description: "Jaga hidrasi tubuh secara bertahap sepanjang hari.",
    category: "health",
    color: "sky",
    timeOfDay: "anytime",
    frequency: { type: "daily", days: [] },
  },
  {
    id: "read-15",
    name: "Membaca 15 menit",
    description: "Luangkan waktu membaca buku tanpa gangguan layar.",
    category: "learning",
    color: "rose",
    timeOfDay: "evening",
    frequency: { type: "daily", days: [] },
  },
  {
    id: "top-three",
    name: "Tulis 3 prioritas kerja",
    description: "Tetapkan tiga fokus utama sebelum membuka pesan.",
    category: "productivity",
    color: "plum",
    timeOfDay: "morning",
    frequency: { type: "weekly", days: [1, 2, 3, 4, 5] },
  },
]);

export const HABIT_LIMITS = Object.freeze({
  name: 60,
  description: 280,
});

const ID_PATTERN = /^[A-Za-z0-9_-]{6,80}$/;
const RESERVED_IDS = new Set(["__proto__", "prototype", "constructor"]);
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T/;

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidTimestamp(value) {
  return (
    typeof value === "string" &&
    TIMESTAMP_PATTERN.test(value) &&
    !Number.isNaN(Date.parse(value))
  );
}

function normaliseDays(rawDays) {
  if (!Array.isArray(rawDays)) return [];
  return [
    ...new Set(
      rawDays
        .filter(
          (value) =>
            typeof value === "number" ||
            (typeof value === "string" && value.trim() !== ""),
        )
        .map(Number),
    ),
  ]
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    .sort((a, b) => a - b);
}

function normaliseFrequency(raw) {
  if (!raw || typeof raw !== "object") return null;
  const type = cleanText(raw.type);
  if (!FREQUENCY_TYPES.includes(type)) return null;
  const days = type === "weekly" ? normaliseDays(raw.days) : [];
  if (type === "weekly" && days.length === 0) return null;
  return { type, days };
}

function normaliseTimeOfDay(raw) {
  if (raw === undefined || raw === null || raw === "") return "anytime";
  const value = cleanText(raw);
  return TIME_OF_DAY_IDS.includes(value) ? value : null;
}

export function createHabitId() {
  if (globalThis.crypto?.randomUUID) return `habit-${globalThis.crypto.randomUUID()}`;
  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint32Array(4);
    globalThis.crypto.getRandomValues(bytes);
    return `habit-${Date.now().toString(36)}-${Array.from(bytes, (value) =>
      value.toString(36),
    ).join("")}`;
  }
  return `habit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function validateHabitInput(input = {}) {
  const rawFrequency = input.frequency;
  const frequencyType = cleanText(rawFrequency?.type);
  const frequency = FREQUENCY_TYPES.includes(frequencyType)
    ? {
        type: frequencyType,
        days: frequencyType === "weekly" ? normaliseDays(rawFrequency.days) : [],
      }
    : null;
  const timeOfDay = normaliseTimeOfDay(input.timeOfDay);
  const values = {
    name: cleanText(input.name),
    description: cleanText(input.description),
    category: cleanText(input.category),
    color: cleanText(input.color),
    timeOfDay: timeOfDay || "anytime",
    frequency,
  };
  const errors = {};

  if (!values.name) {
    errors.name = "Nama kebiasaan wajib diisi.";
  } else if (values.name.length > HABIT_LIMITS.name) {
    errors.name = `Nama maksimal ${HABIT_LIMITS.name} karakter.`;
  }

  if (values.description.length > HABIT_LIMITS.description) {
    errors.description = `Deskripsi maksimal ${HABIT_LIMITS.description} karakter.`;
  }

  if (!CATEGORY_IDS.includes(values.category)) {
    errors.category = "Pilih kategori yang valid.";
  }

  if (!COLOR_MAP[values.color]) {
    errors.color = "Pilih warna kebiasaan.";
  }

  if (!timeOfDay) {
    errors.timeOfDay = "Pilih sesi waktu yang valid.";
  }

  if (!values.frequency) {
    errors.frequency = "Pilih frekuensi yang valid.";
  } else if (values.frequency.type === "weekly" && values.frequency.days.length === 0) {
    errors.days = "Pilih minimal satu hari untuk jadwal mingguan.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values,
  };
}

export function normalizeHabit(raw) {
  if (!raw || typeof raw !== "object") return null;

  const id = cleanText(raw.id);
  const name = cleanText(raw.name);
  const description = cleanText(raw.description);
  const category = cleanText(raw.category);
  const color = cleanText(raw.color);
  const timeOfDay = normaliseTimeOfDay(raw.timeOfDay);
  const frequency = normaliseFrequency(raw.frequency);
  const createdOn = cleanText(raw.createdOn);
  const archivedAt =
    raw.archivedAt === null || raw.archivedAt === undefined
      ? null
      : cleanText(raw.archivedAt);

  if (!ID_PATTERN.test(id) || RESERVED_IDS.has(id)) return null;
  if (!name || name.length > HABIT_LIMITS.name) return null;
  if (description.length > HABIT_LIMITS.description) return null;
  if (!CATEGORY_IDS.includes(category) || !COLOR_MAP[color]) return null;
  if (!timeOfDay) return null;
  if (!frequency) return null;
  if (!isValidDateKey(createdOn)) return null;
  if (archivedAt && !isValidDateKey(archivedAt)) return null;
  if (archivedAt && compareDateKeys(archivedAt, createdOn) < 0) return null;
  if (!isValidTimestamp(raw.updatedAt)) return null;

  return {
    id,
    name,
    description,
    category,
    color,
    timeOfDay,
    frequency,
    createdOn,
    updatedAt: new Date(raw.updatedAt).toISOString(),
    archivedAt,
  };
}

export function getHabitById(habits, habitId) {
  return habits.find((habit) => habit.id === habitId) || null;
}

export function isArchived(habit) {
  return Boolean(habit?.archivedAt);
}

export function addHabit(habits, input, now = new Date()) {
  const validation = validateHabitInput(input);
  if (!validation.valid) {
    return { habits, habit: null, errors: validation.errors };
  }

  const habit = {
    ...validation.values,
    id: createHabitId(),
    createdOn: todayKey(now),
    updatedAt: now.toISOString(),
    archivedAt: null,
  };

  return {
    habits: [...habits, habit],
    habit,
    errors: {},
  };
}

export function updateHabit(habits, habitId, input, now = new Date()) {
  const existing = getHabitById(habits, habitId);
  if (!existing) {
    return { habits, habit: null, errors: { form: "Kebiasaan tidak ditemukan." } };
  }

  const validation = validateHabitInput(input);
  if (!validation.valid) {
    return { habits, habit: null, errors: validation.errors };
  }

  const habit = {
    ...existing,
    ...validation.values,
    updatedAt: now.toISOString(),
  };

  return {
    habits: habits.map((item) => (item.id === habitId ? habit : item)),
    habit,
    errors: {},
  };
}

export function archiveHabit(habits, habitId, dateKey = todayKey(), now = new Date()) {
  const existing = getHabitById(habits, habitId);
  if (!existing || existing.archivedAt) {
    return { habits, habit: existing, changed: false };
  }
  const habit = {
    ...existing,
    archivedAt: dateKey,
    updatedAt: now.toISOString(),
  };
  return {
    habits: habits.map((item) => (item.id === habitId ? habit : item)),
    habit,
    changed: true,
  };
}

export function reactivateHabit(habits, habitId, now = new Date()) {
  const existing = getHabitById(habits, habitId);
  if (!existing || !existing.archivedAt) {
    return { habits, habit: existing, changed: false };
  }
  const habit = {
    ...existing,
    archivedAt: null,
    updatedAt: now.toISOString(),
  };
  return {
    habits: habits.map((item) => (item.id === habitId ? habit : item)),
    habit,
    changed: true,
  };
}

export function deleteHabit(habits, habitId) {
  return habits.filter((habit) => habit.id !== habitId);
}

export function isScheduledOn(habit, dateKey) {
  if (!habit || compareDateKeys(dateKey, habit.createdOn) < 0) return false;
  if (habit.archivedAt && compareDateKeys(dateKey, habit.archivedAt) > 0) return false;
  if (habit.frequency.type === "daily") return true;
  return habit.frequency.days.includes(getWeekday(dateKey));
}

export function canCheckIn(habit, dateKey, today = todayKey()) {
  return (
    Boolean(habit) &&
    !isArchived(habit) &&
    compareDateKeys(dateKey, habit.createdOn) >= 0 &&
    compareDateKeys(dateKey, today) <= 0 &&
    isScheduledOn(habit, dateKey)
  );
}

export function getScheduleLabel(habit) {
  if (!habit) return "";
  if (habit.frequency.type === "daily") return "Setiap hari";
  const days = [...habit.frequency.days].sort(
    (a, b) => ((a + 6) % 7) - ((b + 6) % 7),
  );
  if (days.length === 5 && days.join(",") === "1,2,3,4,5") return "Hari kerja (Sen–Jum)";
  if (days.length === 2 && days.join(",") === "6,0") return "Akhir pekan (Sab–Min)";
  return days.map((day) => WEEKDAY_SHORT[day]).join(", ");
}

export function getScheduleDays(habit) {
  return habit?.frequency.type === "weekly" ? [...habit.frequency.days] : [];
}

export function getCategoryLabel(category) {
  return CATEGORY_LABELS[category] || "Lainnya";
}

export function getTimeOfDayLabel(timeOfDay) {
  return TIME_OF_DAY_LABELS[timeOfDay] || TIME_OF_DAY_LABELS.anytime;
}

export function getColor(habitOrId) {
  const id = typeof habitOrId === "string" ? habitOrId : habitOrId?.color;
  return COLOR_MAP[id] || COLOR_OPTIONS[0];
}

export function getActiveHabits(habits) {
  return habits.filter((habit) => !isArchived(habit));
}

export function getArchivedHabits(habits) {
  return habits.filter(isArchived);
}

export function filterHabits(habits, filters = {}, metrics = null) {
  const query = cleanText(filters.query).toLocaleLowerCase("id-ID");
  const category = filters.category || "all";
  const status = filters.status || "active";
  const timeOfDay = filters.timeOfDay || "all";
  const sort = filters.sort || "created";

  return habits
    .filter((habit) => {
      if (query) {
        const haystack = `${habit.name} ${habit.description || ""}`.toLocaleLowerCase("id-ID");
        if (!haystack.includes(query)) return false;
      }
      if (category !== "all" && habit.category !== category) return false;
      if (timeOfDay !== "all" && (habit.timeOfDay || "anytime") !== timeOfDay) return false;
      if (status === "active" && isArchived(habit)) return false;
      if (status === "archived" && !isArchived(habit)) return false;
      return true;
    })
    .sort((a, b) => {
      if (isArchived(a) !== isArchived(b)) return isArchived(a) ? 1 : -1;
      if (sort === "name") {
        return a.name.localeCompare(b.name, "id-ID");
      }
      if (sort === "streak" && metrics) {
        const diff = (metrics.get(b.id)?.current || 0) - (metrics.get(a.id)?.current || 0);
        if (diff !== 0) return diff;
      }
      if (sort === "consistency" && metrics) {
        const diff =
          (metrics.get(b.id)?.range.percent || 0) - (metrics.get(a.id)?.range.percent || 0);
        if (diff !== 0) return diff;
      }
      if (sort === "timeOfDay") {
        const diff =
          (TIME_OF_DAY_ORDER[a.timeOfDay || "anytime"] ?? 3) -
          (TIME_OF_DAY_ORDER[b.timeOfDay || "anytime"] ?? 3);
        if (diff !== 0) return diff;
      }
      const created = compareDateKeys(a.createdOn, b.createdOn);
      if (created !== 0) return created;
      return a.name.localeCompare(b.name, "id-ID");
    });
}

export function sortTodayHabits(
  habits,
  { completedIds = new Set(), streaks = new Map(), filter = "all", sort = "timeOfDay" } = {},
) {
  return habits
    .filter((habit) => {
      if (filter === "all") return true;
      if (filter === "pending") return !completedIds.has(habit.id);
      return (habit.timeOfDay || "anytime") === filter;
    })
    .sort((a, b) => {
      const aDone = completedIds.has(a.id);
      const bDone = completedIds.has(b.id);
      if (sort === "pending" && aDone !== bDone) return aDone ? 1 : -1;
      if (sort === "streak") {
        const diff = (streaks.get(b.id)?.current || 0) - (streaks.get(a.id)?.current || 0);
        if (diff !== 0) return diff;
      }
      if (sort === "name") {
        return a.name.localeCompare(b.name, "id-ID");
      }
      const timeDiff =
        (TIME_OF_DAY_ORDER[a.timeOfDay || "anytime"] ?? 3) -
        (TIME_OF_DAY_ORDER[b.timeOfDay || "anytime"] ?? 3);
      if (timeDiff !== 0) return timeDiff;
      if (aDone !== bDone) return aDone ? 1 : -1;
      return a.name.localeCompare(b.name, "id-ID");
    });
}

export function hasHabitFilters(filters = {}) {
  return Boolean(
    cleanText(filters.query) ||
      (filters.category && filters.category !== "all") ||
      (filters.timeOfDay && filters.timeOfDay !== "all") ||
      (filters.status && filters.status !== "active"),
  );
}

export function countActiveHabits(habits) {
  return getActiveHabits(habits).length;
}

export function countArchivedHabits(habits) {
  return getArchivedHabits(habits).length;
}
