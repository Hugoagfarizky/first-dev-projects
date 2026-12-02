import {
  addDays,
  compareDateKeys,
  getHeatmapGrid,
  getLastNDates,
  getWeekday,
  todayKey,
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  WEEKDAY_UI_ORDER,
} from "./dates.js";
import { getCheckinDates, isCheckedIn } from "./checkins.js";
import {
  canCheckIn,
  CATEGORY_IDS,
  CATEGORY_LABELS,
  getActiveHabits,
  getArchivedHabits,
  isArchived,
  isScheduledOn,
} from "./habits.js";

export function percent(completed, total) {
  if (!total) return 0;
  return Math.round((completed / total) * 100);
}

export function getStreaks(habit, checkins, today = todayKey()) {
  if (!habit) return { current: 0, longest: 0 };

  const checkinSet = new Set(getCheckinDates(checkins, habit.id));
  let current = 0;

  if (!isArchived(habit)) {
    let cursor = today;
    let guard = 0;
    while (compareDateKeys(cursor, habit.createdOn) >= 0 && guard < 50_000) {
      if (isScheduledOn(habit, cursor)) {
        if (checkinSet.has(cursor)) {
          current += 1;
        } else if (cursor !== today) {
          break;
        }
      }
      cursor = addDays(cursor, -1);
      guard += 1;
    }
  }

  let longest = 0;
  let running = 0;
  const endKey = isArchived(habit) ? habit.archivedAt : today;
  let cursor = habit.createdOn;
  let guard = 0;

  while (compareDateKeys(cursor, endKey) <= 0 && guard < 50_000) {
    if (isScheduledOn(habit, cursor)) {
      if (checkinSet.has(cursor)) {
        running += 1;
        longest = Math.max(longest, running);
      } else if (!(cursor === today && !isArchived(habit))) {
        running = 0;
      }
    }
    cursor = addDays(cursor, 1);
    guard += 1;
  }

  return { current, longest };
}

function getHabitRange(habit, checkins, startKey, endKey) {
  let targets = 0;
  let completed = 0;
  let cursor = compareDateKeys(startKey, habit.createdOn) < 0 ? habit.createdOn : startKey;

  while (compareDateKeys(cursor, endKey) <= 0) {
    if (isScheduledOn(habit, cursor)) {
      targets += 1;
      if (isCheckedIn(checkins, habit.id, cursor)) completed += 1;
    }
    cursor = addDays(cursor, 1);
  }

  return {
    targets,
    completed,
    percent: percent(completed, targets),
    hasTargets: targets > 0,
  };
}

export function getRangeSummary(habits, checkins, startKey, endKey) {
  const activeHabits = getActiveHabits(habits);
  const perHabit = new Map();
  let targets = 0;
  let completed = 0;

  for (const habit of activeHabits) {
    const summary = getHabitRange(habit, checkins, startKey, endKey);
    perHabit.set(habit.id, summary);
    targets += summary.targets;
    completed += summary.completed;
  }

  return {
    startKey,
    endKey,
    targets,
    completed,
    percent: percent(completed, targets),
    hasTargets: targets > 0,
    perHabit,
  };
}

export function getTodaySummary(habits, checkins, today = todayKey()) {
  const activeHabits = getActiveHabits(habits);
  const scheduled = activeHabits.filter((habit) => isScheduledOn(habit, today));
  const completed = scheduled.filter((habit) => isCheckedIn(checkins, habit.id, today));

  let bestCurrent = null;
  for (const habit of activeHabits) {
    const streaks = getStreaks(habit, checkins, today);
    if (!bestCurrent || streaks.current > bestCurrent.streak) {
      bestCurrent = { habit, streak: streaks.current };
    }
  }

  return {
    activeCount: activeHabits.length,
    scheduledCount: scheduled.length,
    completedCount: completed.length,
    percent: percent(completed.length, scheduled.length),
    scheduled,
    completed,
    bestCurrent,
  };
}

export function getSevenDayActivity(habits, checkins, today = todayKey()) {
  const activeHabits = getActiveHabits(habits);
  return getLastNDates(today, 7).map((dateKey) => {
    const scheduled = activeHabits.filter((habit) => isScheduledOn(habit, dateKey));
    const completed = scheduled.filter((habit) =>
      isCheckedIn(checkins, habit.id, dateKey),
    );
    return {
      dateKey,
      isToday: dateKey === today,
      targets: scheduled.length,
      completed: completed.length,
      percent: scheduled.length ? percent(completed.length, scheduled.length) : null,
      hasTargets: scheduled.length > 0,
    };
  });
}

export function getHabitRecentDays(habit, checkins, today = todayKey(), days = 7) {
  return getLastNDates(today, days).map((dateKey) => {
    const scheduled = isScheduledOn(habit, dateKey);
    const checked = isCheckedIn(checkins, habit.id, dateKey);
    return {
      dateKey,
      isToday: dateKey === today,
      scheduled,
      checked,
      canCheck: canCheckIn(habit, dateKey, today),
    };
  });
}

export function getHabitProgress(habit, checkins, today = todayKey(), days = 30) {
  const range = getHabitRange(habit, checkins, addDays(today, -(days - 1)), today);
  const streaks = getStreaks(habit, checkins, today);
  return {
    habit,
    range,
    current: streaks.current,
    longest: streaks.longest,
    totalCheckins: getCheckinDates(checkins, habit.id).length,
    recentDays: getHabitRecentDays(habit, checkins, today, 7),
  };
}

function intensityLevel(completed, targets) {
  if (!targets || !completed) return 0;
  const rate = completed / targets;
  if (rate >= 1) return 4;
  if (rate >= 0.67) return 3;
  if (rate >= 0.34) return 2;
  return 1;
}

export function getHeatmapActivity(habits, checkins, today = todayKey(), weeks = 12, habitId = "all") {
  const pool =
    habitId && habitId !== "all"
      ? habits.filter((habit) => habit.id === habitId)
      : getActiveHabits(habits);

  const cells = getHeatmapGrid(today, weeks).map((cell) => {
    if (cell.isFuture) {
      return {
        ...cell,
        targets: 0,
        completed: 0,
        percent: 0,
        level: 0,
        hasTargets: false,
      };
    }
    const scheduled = pool.filter((habit) => isScheduledOn(habit, cell.key));
    const completed = scheduled.filter((habit) => isCheckedIn(checkins, habit.id, cell.key));
    const rate = scheduled.length ? percent(completed.length, scheduled.length) : 0;
    return {
      ...cell,
      targets: scheduled.length,
      completed: completed.length,
      percent: rate,
      level: intensityLevel(completed.length, scheduled.length),
      hasTargets: scheduled.length > 0,
    };
  });

  const activeDays = cells.filter((cell) => !cell.isFuture && cell.completed > 0).length;
  const perfectDays = cells.filter(
    (cell) => !cell.isFuture && cell.targets > 0 && cell.completed === cell.targets,
  ).length;

  return {
    weeks,
    cells,
    activeDays,
    perfectDays,
  };
}

export function getCategoryBreakdown(habits, checkins, today = todayKey(), days = 30) {
  const activeHabits = getActiveHabits(habits);
  const startKey = addDays(today, -(days - 1));

  return CATEGORY_IDS.map((category) => {
    const items = activeHabits.filter((habit) => habit.category === category);
    let targets = 0;
    let completed = 0;
    for (const habit of items) {
      const range = getHabitRange(habit, checkins, startKey, today);
      targets += range.targets;
      completed += range.completed;
    }
    return {
      category,
      label: CATEGORY_LABELS[category],
      habitCount: items.length,
      targets,
      completed,
      percent: percent(completed, targets),
      hasTargets: targets > 0,
    };
  }).filter((entry) => entry.habitCount > 0);
}

export function getWeekdayConsistency(habits, checkins, today = todayKey(), days = 30) {
  const activeHabits = getActiveHabits(habits);
  const buckets = new Map(
    WEEKDAY_UI_ORDER.map((day) => [
      day,
      {
        day,
        shortLabel: WEEKDAY_SHORT[day],
        longLabel: WEEKDAY_LONG[day],
        targets: 0,
        completed: 0,
      },
    ]),
  );

  for (const dateKey of getLastNDates(today, days)) {
    const weekday = getWeekday(dateKey);
    const bucket = buckets.get(weekday);
    if (!bucket) continue;
    for (const habit of activeHabits) {
      if (isScheduledOn(habit, dateKey)) {
        bucket.targets += 1;
        if (isCheckedIn(checkins, habit.id, dateKey)) bucket.completed += 1;
      }
    }
  }

  const rows = WEEKDAY_UI_ORDER.map((day) => {
    const bucket = buckets.get(day);
    return {
      ...bucket,
      percent: percent(bucket.completed, bucket.targets),
      hasTargets: bucket.targets > 0,
    };
  });

  const bestDay = rows.reduce((best, item) => {
    if (!item.hasTargets) return best;
    if (!best) return item;
    if (item.percent > best.percent) return item;
    if (item.percent === best.percent && item.completed > best.completed) return item;
    return best;
  }, null);

  return { rows, bestDay };
}

export function getOverallStats(habits, checkins, today = todayKey()) {
  const activeHabits = getActiveHabits(habits);
  const week = getRangeSummary(activeHabits, checkins, addDays(today, -6), today);
  const month = getRangeSummary(activeHabits, checkins, addDays(today, -29), today);
  const progress = activeHabits.map((habit) => getHabitProgress(habit, checkins, today));
  const heatmap = getHeatmapActivity(habits, checkins, today, 12);
  const categories = getCategoryBreakdown(habits, checkins, today, 30);
  const weekdays = getWeekdayConsistency(habits, checkins, today, 30);

  const bestStreak = progress.reduce((best, item) => {
    if (!best || item.longest > best.longest) return item;
    return best;
  }, null);

  const bestCurrent = progress.reduce((best, item) => {
    if (!best || item.current > best.current) return item;
    return best;
  }, null);

  return {
    activeCount: activeHabits.length,
    archivedCount: getArchivedHabits(habits).length,
    totalCheckins: Object.values(checkins || {}).reduce(
      (total, dates) => total + dates.length,
      0,
    ),
    week,
    month,
    progress,
    heatmap,
    categories,
    weekdays,
    bestStreak,
    bestCurrent,
  };
}
