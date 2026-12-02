import assert from "node:assert/strict";
import test from "node:test";

import {
  addDays,
  compareDateKeys,
  getHeatmapGrid,
  getMonthGrid,
  msUntilNextMidnight,
} from "../js/dates.js";
import {
  addHabit,
  archiveHabit,
  canCheckIn,
  filterHabits,
  getScheduleLabel,
  isScheduledOn,
  normalizeHabit,
  reactivateHabit,
  sortTodayHabits,
  updateHabit,
  validateHabitInput,
} from "../js/habits.js";
import {
  createCheckinStore,
  isCheckedIn,
  normalizeCheckins,
  setCheckin,
  toggleCheckin,
} from "../js/checkins.js";
import {
  getCategoryBreakdown,
  getHabitRecentDays,
  getHeatmapActivity,
  getOverallStats,
  getStreaks,
  getWeekdayConsistency,
} from "../js/stats.js";
import { getDayDetails, getMonthDays } from "../js/calendar.js";
import {
  createExportPayload,
  loadData,
  parseImportPayload,
  saveData,
  STORAGE_KEY,
} from "../js/storage.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

test("normalizeHabit preserves backward compatibility for legacy v1 records without timeOfDay", () => {
  const legacy = {
    id: "habit-legacy123",
    name: "Baca buku",
    description: "10 halaman",
    category: "learning",
    color: "teal",
    frequency: { type: "daily", days: [] },
    createdOn: "2026-10-01",
    updatedAt: "2026-10-01T08:00:00.000Z",
    archivedAt: null,
  };

  const normalized = normalizeHabit(legacy);
  assert.ok(normalized);
  assert.equal(normalized.timeOfDay, "anytime");
  assert.equal(normalized.name, "Baca buku");
});

test("validateHabitInput rejects invalid name, empty weekly days, and unknown timeOfDay", () => {
  const result = validateHabitInput({
    name: "   ",
    category: "health",
    color: "pine",
    timeOfDay: "midnight",
    frequency: { type: "weekly", days: [] },
  });

  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.ok(result.errors.timeOfDay);
  assert.ok(result.errors.days);
});

test("addHabit, updateHabit, archiveHabit, and reactivateHabit maintain lifecycle invariants", () => {
  const createdAt = new Date(2026, 10, 1, 9, 0, 0);
  const added = addHabit(
    [],
    {
      name: "Jalan pagi",
      description: "20 menit",
      category: "health",
      color: "pine",
      timeOfDay: "morning",
      frequency: { type: "weekly", days: [1, 2, 3, 4, 5] },
    },
    createdAt,
  );

  assert.equal(added.habits.length, 1);
  assert.equal(added.habit.createdOn, "2026-11-01");
  assert.equal(getScheduleLabel(added.habit), "Hari kerja (Sen–Jum)");

  const updated = updateHabit(
    added.habits,
    added.habit.id,
    {
      name: "Jalan pagi cepat",
      description: "25 menit",
      category: "health",
      color: "teal",
      timeOfDay: "morning",
      frequency: { type: "daily", days: [] },
    },
    new Date(2026, 10, 2, 9, 0, 0),
  );
  assert.equal(updated.habit.name, "Jalan pagi cepat");
  assert.equal(updated.habit.frequency.type, "daily");

  const archived = archiveHabit(updated.habits, added.habit.id, "2026-11-05");
  assert.equal(archived.changed, true);
  assert.equal(archived.habit.archivedAt, "2026-11-05");
  assert.equal(canCheckIn(archived.habit, "2026-11-05", "2026-11-05"), false);

  const restored = reactivateHabit(archived.habits, added.habit.id);
  assert.equal(restored.changed, true);
  assert.equal(restored.habit.archivedAt, null);
  assert.equal(canCheckIn(restored.habit, "2026-11-05", "2026-11-05"), true);
});

test("canCheckIn blocks future dates, pre-creation dates, and unscheduled weekdays", () => {
  const habit = {
    id: "habit-mwf001",
    name: "Latihan inti",
    description: "",
    category: "health",
    color: "pine",
    timeOfDay: "morning",
    frequency: { type: "weekly", days: [1, 3, 5] }, // Mon, Wed, Fri
    createdOn: "2026-11-02", // Monday
    updatedAt: "2026-11-02T08:00:00.000Z",
    archivedAt: null,
  };

  assert.equal(canCheckIn(habit, "2026-11-01", "2026-11-10"), false); // Before creation
  assert.equal(canCheckIn(habit, "2026-11-02", "2026-11-10"), true); // Monday
  assert.equal(canCheckIn(habit, "2026-11-03", "2026-11-10"), false); // Tuesday (unscheduled)
  assert.equal(canCheckIn(habit, "2026-11-11", "2026-11-10"), false); // Future
});

test("getStreaks ignores unscheduled days and preserves running streak if today is not yet completed", () => {
  const habit = {
    id: "habit-mwf002",
    name: "Olahraga",
    description: "",
    category: "health",
    color: "pine",
    timeOfDay: "morning",
    frequency: { type: "weekly", days: [1, 3, 5] }, // Mon, Wed, Fri
    createdOn: "2026-11-02", // Mon
    updatedAt: "2026-11-02T08:00:00.000Z",
    archivedAt: null,
  };

  // Checked Mon Nov 2, Wed Nov 4, Fri Nov 6. Today is Mon Nov 9 (not checked yet).
  const checkins = {
    [habit.id]: ["2026-11-02", "2026-11-04", "2026-11-06"],
  };

  const beforeTodayCheck = getStreaks(habit, checkins, "2026-11-09");
  assert.equal(beforeTodayCheck.current, 3);
  assert.equal(beforeTodayCheck.longest, 3);

  const afterTodayCheck = getStreaks(
    habit,
    setCheckin(checkins, habit.id, "2026-11-09", true),
    "2026-11-09",
  );
  assert.equal(afterTodayCheck.current, 4);
  assert.equal(afterTodayCheck.longest, 4);

  // If Wed Nov 11 is missed and today is Fri Nov 13:
  const afterMiss = getStreaks(habit, checkins, "2026-11-13");
  assert.equal(afterMiss.current, 0);
  assert.equal(afterMiss.longest, 3);
});

test("heatmap, category breakdown, weekday consistency, and recent 7-day strip compute accurately", () => {
  const today = "2026-12-02"; // Wednesday
  const createdOn = addDays(today, -13);
  const h1 = {
    id: "habit-alpha1",
    name: "Minum air",
    description: "8 gelas",
    category: "health",
    color: "teal",
    timeOfDay: "morning",
    frequency: { type: "daily", days: [] },
    createdOn,
    updatedAt: "2026-11-19T08:00:00.000Z",
    archivedAt: null,
  };
  const h2 = {
    id: "habit-beta02",
    name: "Baca artikel",
    description: "",
    category: "learning",
    color: "sky",
    timeOfDay: "evening",
    frequency: { type: "daily", days: [] },
    createdOn,
    updatedAt: "2026-11-19T08:00:00.000Z",
    archivedAt: null,
  };

  const checkins = {
    [h1.id]: [addDays(today, -2), addDays(today, -1), today],
    [h2.id]: [today],
  };

  const heatmap = getHeatmapActivity([h1, h2], checkins, today, 12);
  assert.equal(heatmap.cells.length, 84);
  assert.equal(heatmap.activeDays, 3);
  assert.equal(heatmap.perfectDays, 1);

  const todayCell = heatmap.cells.find((c) => c.key === today);
  assert.equal(todayCell.level, 4);
  assert.equal(todayCell.percent, 100);

  const yesterdayCell = heatmap.cells.find((c) => c.key === addDays(today, -1));
  assert.equal(yesterdayCell.level, 2); // 1/2 = 50%

  const categories = getCategoryBreakdown([h1, h2], checkins, today, 30);
  assert.equal(categories.length, 2);
  assert.equal(categories[0].category, "health");
  assert.equal(categories[0].completed, 3);

  const weekdays = getWeekdayConsistency([h1, h2], checkins, today, 30);
  assert.equal(weekdays.rows.length, 7);
  assert.ok(weekdays.bestDay);

  const recent = getHabitRecentDays(h1, checkins, today, 7);
  assert.equal(recent.length, 7);
  assert.equal(recent[6].isToday, true);
  assert.equal(recent[6].checked, true);

  const overall = getOverallStats([h1, h2], checkins, today);
  assert.equal(overall.totalCheckins, 4);
  assert.equal(overall.heatmap.perfectDays, 1);
});

test("calendar filtering scopes getDayDetails and getMonthDays to selected habit", () => {
  const today = "2026-12-02";
  const h1 = {
    id: "habit-cal001",
    name: "Pagi",
    description: "",
    category: "health",
    color: "pine",
    timeOfDay: "morning",
    frequency: { type: "daily", days: [] },
    createdOn: "2026-12-01",
    updatedAt: "2026-12-01T08:00:00.000Z",
    archivedAt: null,
  };
  const h2 = {
    id: "habit-cal002",
    name: "Malam",
    description: "",
    category: "personal",
    color: "plum",
    timeOfDay: "evening",
    frequency: { type: "daily", days: [] },
    createdOn: "2026-12-01",
    updatedAt: "2026-12-01T08:00:00.000Z",
    archivedAt: null,
  };
  const checkins = { [h1.id]: ["2026-12-02"] };

  const allDetails = getDayDetails([h1, h2], checkins, today, today, "all");
  assert.equal(allDetails.targets, 2);
  assert.equal(allDetails.completed, 1);

  const singleDetails = getDayDetails([h1, h2], checkins, today, today, h1.id);
  assert.equal(singleDetails.targets, 1);
  assert.equal(singleDetails.completed, 1);
  assert.equal(singleDetails.percent, 100);

  const month = getMonthDays([h1, h2], checkins, 2026, 11, today, h2.id);
  assert.equal(month.length, 42);
  const dec2 = month.find((d) => d.key === "2026-12-02");
  assert.equal(dec2.details.targets, 1);
  assert.equal(dec2.details.completed, 0);
});

test("filterHabits and sortTodayHabits filter by timeOfDay, query description, and pending status", () => {
  const habits = [
    {
      id: "habit-s1",
      name: "Jurnal",
      description: "Refleksi malam sebelum tidur",
      category: "personal",
      color: "plum",
      timeOfDay: "evening",
      frequency: { type: "daily", days: [] },
      createdOn: "2026-12-01",
      updatedAt: "2026-12-01T08:00:00.000Z",
      archivedAt: null,
    },
    {
      id: "habit-s2",
      name: "Peregangan",
      description: "Pemanasan ringan",
      category: "health",
      color: "pine",
      timeOfDay: "morning",
      frequency: { type: "daily", days: [] },
      createdOn: "2026-12-01",
      updatedAt: "2026-12-01T08:00:00.000Z",
      archivedAt: null,
    },
  ];

  const byDescription = filterHabits(habits, { query: "refleksi" });
  assert.equal(byDescription.length, 1);
  assert.equal(byDescription[0].id, "habit-s1");

  const sortedToday = sortTodayHabits(habits, {
    completedIds: new Set(["habit-s2"]),
    filter: "all",
    sort: "timeOfDay",
  });
  assert.equal(sortedToday[0].id, "habit-s2"); // morning comes before evening

  const pendingOnly = sortTodayHabits(habits, {
    completedIds: new Set(["habit-s2"]),
    filter: "pending",
    sort: "pending",
  });
  assert.equal(pendingOnly.length, 1);
  assert.equal(pendingOnly[0].id, "habit-s1");
});

test("storage load/save and JSON export/import validate schema and protect against corruption", () => {
  const storage = createMemoryStorage();
  const sampleHabit = {
    id: "habit-backup01",
    name: "Meditasi",
    description: "5 menit napas sadar",
    category: "personal",
    color: "pine",
    timeOfDay: "morning",
    frequency: { type: "daily", days: [] },
    createdOn: "2026-12-01",
    updatedAt: "2026-12-01T08:00:00.000Z",
    archivedAt: null,
  };
  const checkins = { [sampleHabit.id]: ["2026-12-01", "2026-12-02"] };

  assert.equal(saveData({ habits: [sampleHabit], checkins }, storage).ok, true);
  const loaded = loadData(storage);
  assert.equal(loaded.status, "ready");
  assert.equal(loaded.habits.length, 1);
  assert.equal(isCheckedIn(loaded.checkins, sampleHabit.id, "2026-12-02"), true);

  const exported = createExportPayload({ habits: [sampleHabit], checkins });
  const imported = parseImportPayload(exported, "2026-12-02");
  assert.equal(imported.ok, true);
  assert.equal(imported.stats.habitCount, 1);
  assert.equal(imported.stats.checkinCount, 2);

  // Reject future check-in in import
  const badFuture = JSON.stringify({
    version: 1,
    habits: [sampleHabit],
    checkins: { [sampleHabit.id]: ["2026-12-10"] },
  });
  assert.equal(parseImportPayload(badFuture, "2026-12-02").ok, false);

  // Reject corrupt storage
  const corruptStorage = createMemoryStorage({ [STORAGE_KEY]: "{not-json" });
  const corruptLoad = loadData(corruptStorage);
  assert.equal(corruptLoad.status, "corrupt");
  assert.equal(corruptLoad.raw, "{not-json");
});

test("date helpers compute valid grids and positive midnight timeout", () => {
  const grid = getHeatmapGrid("2026-12-02", 12);
  assert.equal(grid.length, 84);
  assert.equal(grid[0].weekday, 1); // Starts on Monday
  assert.equal(grid[grid.length - 1].weekday, 0); // Ends on Sunday
  assert.equal(getMonthGrid(2026, 11).length, 42);
  assert.ok(msUntilNextMidnight(new Date(2026, 11, 2, 23, 59, 0)) >= 1000);
  assert.equal(compareDateKeys("2026-12-01", "2026-12-02") < 0, true);
  assert.equal(toggleCheckin(createCheckinStore(), "habit-x", "2026-12-02").checked, true);
  assert.equal(normalizeCheckins({}, [], "2026-12-02").invalidCount, 0);
});
