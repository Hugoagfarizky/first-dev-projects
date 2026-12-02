import {
  formatDate,
  formatLongDate,
  formatShortDate,
  formatWeekday,
} from "./dates.js";
import {
  getCategoryLabel,
  getColor,
  getScheduleLabel,
  getTimeOfDayLabel,
  HABIT_LIMITS,
  isArchived,
  STARTER_TEMPLATES,
} from "./habits.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const RING_RADIUS = 48;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

let toastTimer = null;
let toastRemaining = 0;
let toastStartedAt = 0;
let toastPaused = false;
let toastUndoHandler = null;
let toastTriggerFocus = null;
let announcerTimer = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text) {
  const node = element("button", className);
  node.type = "button";
  if (text) node.textContent = text;
  return node;
}

export function createIcon(name, className = "icon") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `#icon-${name}`);
  svg.append(use);
  return svg;
}

function setText(node, value) {
  if (node) node.textContent = value;
}

function applyAccent(node, habit) {
  const color = getColor(habit);
  node.style.setProperty("--habit-accent", color.hex);
  node.style.setProperty("--habit-soft", color.soft);
}

export function announceStatus(announcer, message, { hasActions = false } = {}) {
  if (!message) return;
  const spoken = hasActions ? `${message} Tindakan tersedia.` : message;

  if (typeof document.ariaNotify === "function") {
    try {
      document.ariaNotify(spoken, { priority: "normal" });
      return;
    } catch {
      // Fall through to live region fallback.
    }
  }

  if (!announcer) return;
  window.clearTimeout(announcerTimer);
  announcer.textContent = "";
  announcerTimer = window.setTimeout(() => {
    announcer.textContent = spoken;
  }, 40);
}

function createCheckButton({ habit, dateKey, checked, disabled = false, context = "hari ini" }) {
  const node = button("check-button");
  node.dataset.action = "toggle-checkin";
  node.dataset.habitId = habit.id;
  node.dataset.date = dateKey;
  node.setAttribute("aria-pressed", String(checked));
  node.setAttribute(
    "aria-label",
    checked
      ? `Batalkan check-in ${habit.name} untuk ${context}`
      : `Tandai ${habit.name} selesai untuk ${context}`,
  );
  node.append(createIcon("check"));
  if (disabled) node.disabled = true;
  return node;
}

function createStaticCheck(checked, label) {
  const node = element("span", "check-button is-static");
  node.setAttribute("aria-hidden", "true");
  node.title = label;
  if (checked) node.classList.add("is-checked");
  node.append(createIcon("check"));
  return node;
}

function menuItem(iconName, label, action, habitId, danger = false) {
  const node = button(`card-menu-item${danger ? " card-menu-danger" : ""}`);
  node.dataset.action = action;
  node.dataset.habitId = habitId;
  node.append(createIcon(iconName));
  node.append(element("span", "", label));
  return node;
}

function createHabitMenu(habit) {
  const details = element("details", "card-menu");
  const summary = element("summary");
  summary.setAttribute("aria-label", `Buka aksi untuk ${habit.name}`);
  summary.append(createIcon("more"));

  const panel = element("div", "card-menu-panel");
  panel.append(element("p", "card-menu-label", habit.name));
  panel.append(menuItem("edit", "Edit kebiasaan", "edit-habit", habit.id));

  if (isArchived(habit)) {
    panel.append(menuItem("restore", "Aktifkan kembali", "restore-habit", habit.id));
  } else {
    panel.append(menuItem("archive", "Arsipkan", "archive-habit", habit.id));
  }

  panel.append(element("div", "card-menu-separator"));
  panel.append(menuItem("trash", "Hapus", "delete-habit", habit.id, true));

  details.append(summary, panel);
  return details;
}

function createStreakChip(streak) {
  const chip = element("span", `streak-chip${streak > 0 ? " is-active" : ""}`);
  chip.title = "Streak saat ini";
  chip.append(createIcon("flame"));
  chip.append(element("span", "", `${streak} hari`));
  return chip;
}

function createSessionBadge(timeOfDay) {
  if (!timeOfDay || timeOfDay === "anytime") return null;
  const badge = element("span", "session-badge");
  badge.append(createIcon("clock"), element("span", "", getTimeOfDayLabel(timeOfDay)));
  return badge;
}

function createHabitRow({ habit, checked, streak, dateKey }) {
  const row = element("article", `habit-row${checked ? " is-done" : ""}`);
  row.dataset.habitId = habit.id;
  row.setAttribute("role", "listitem");
  applyAccent(row, habit);

  row.append(
    createCheckButton({
      habit,
      dateKey,
      checked,
      context: "hari ini",
    }),
  );

  const main = element("div", "habit-row-main");
  const titleLine = element("div", "habit-title-line");
  const title = button("habit-title", habit.name);
  title.dataset.action = "edit-habit";
  title.dataset.habitId = habit.id;
  title.setAttribute("aria-label", `Edit ${habit.name}`);
  titleLine.append(title);
  main.append(titleLine);

  const meta = element("p", "habit-meta");
  meta.append(element("span", "meta-category", getCategoryLabel(habit.category)));
  if (habit.timeOfDay && habit.timeOfDay !== "anytime") {
    meta.append(element("span", "dot-separator"));
    meta.append(element("span", "meta-session", getTimeOfDayLabel(habit.timeOfDay)));
  }
  meta.append(element("span", "dot-separator"));
  meta.append(element("span", "", getScheduleLabel(habit)));
  main.append(meta);

  const side = element("div", "habit-row-side");
  side.append(createStreakChip(streak));
  side.append(createHabitMenu(habit));

  row.append(main, side);
  return row;
}

function createRecentStrip(habit, recentDays = []) {
  const strip = element("div", "recent-strip");
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", `Riwayat 7 hari terakhir untuk ${habit.name}`);

  for (const day of recentDays) {
    const weekday = formatWeekday(day.dateKey).slice(0, 2);
    const shortDate = formatShortDate(day.dateKey);

    if (day.canCheck) {
      const cell = button(
        `recent-day${day.checked ? " is-checked" : ""}${day.isToday ? " is-today" : ""}`,
      );
      cell.dataset.action = "toggle-checkin";
      cell.dataset.habitId = habit.id;
      cell.dataset.date = day.dateKey;
      cell.setAttribute("aria-pressed", String(day.checked));
      cell.setAttribute(
        "aria-label",
        day.checked
          ? `Batalkan ${habit.name} pada ${shortDate}`
          : `Tandai ${habit.name} selesai pada ${shortDate}`,
      );
      cell.title = `${shortDate}: ${day.checked ? "Selesai" : "Belum selesai"}`;
      cell.append(
        element("span", "recent-day-label", weekday),
        element("span", "recent-day-box"),
      );
      strip.append(cell);
    } else {
      const cell = element(
        "span",
        `recent-day is-disabled${day.checked ? " is-checked" : ""}${day.isToday ? " is-today" : ""}`,
      );
      cell.title = day.checked
        ? `${shortDate}: Selesai`
        : `${shortDate}: Tidak dijadwalkan`;
      cell.setAttribute(
        "aria-label",
        `${shortDate}, ${day.checked ? "selesai" : "tidak dijadwalkan"}`,
      );
      cell.append(
        element("span", "recent-day-label", weekday),
        element("span", "recent-day-box"),
      );
      strip.append(cell);
    }
  }

  return strip;
}

function createHabitCard({ habit, metrics, checkedToday, scheduledToday, today }) {
  const archived = isArchived(habit);
  const card = element("article", `habit-card${archived ? " is-archived" : ""}`);
  card.dataset.habitId = habit.id;
  card.setAttribute("role", "listitem");
  applyAccent(card, habit);

  const top = element("div", "habit-card-top");
  const badges = element("div", "habit-card-badges");
  badges.append(element("span", "category-badge", getCategoryLabel(habit.category)));
  const sessionBadge = createSessionBadge(habit.timeOfDay);
  if (sessionBadge) badges.append(sessionBadge);
  if (archived) {
    badges.append(element("span", "status-badge", "Diarsipkan"));
  }
  top.append(badges, createHabitMenu(habit));

  const heading = element("h3");
  const title = button("habit-card-title-button", habit.name);
  title.dataset.action = "edit-habit";
  title.dataset.habitId = habit.id;
  title.setAttribute("aria-label", `Edit ${habit.name}`);
  heading.append(title);

  const meta = element("div", "habit-card-meta");
  const schedule = element("span");
  schedule.append(createIcon("calendar"), element("span", "", getScheduleLabel(habit)));
  meta.append(schedule);
  if (archived && habit.archivedAt) {
    const archivedDate = element("span");
    archivedDate.append(
      createIcon("archive"),
      element("span", "", `Diarsipkan ${formatShortDate(habit.archivedAt)}`),
    );
    meta.append(archivedDate);
  }

  const progress = element("div", "card-progress");
  const progressHead = element("div", "card-progress-head");
  const hasTargets = metrics?.range.hasTargets;
  progressHead.append(
    element("span", "", "Konsistensi 30 hari"),
    element("strong", "", hasTargets ? `${metrics.range.percent}%` : "—"),
  );
  const track = element("div", "progress-track");
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", `Konsistensi 30 hari ${habit.name}`);
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", "100");
  track.setAttribute("aria-valuenow", String(hasTargets ? metrics.range.percent : 0));
  const fill = element("span", "progress-fill");
  fill.style.setProperty("--progress", `${hasTargets ? metrics.range.percent : 0}%`);
  track.append(fill);
  progress.append(progressHead, track);

  const footer = element("div", "habit-card-footer");
  footer.append(createStreakChip(metrics?.current || 0));

  if (archived) {
    footer.append(element("span", "card-foot-note", "Riwayat tersimpan"));
  } else if (scheduledToday) {
    const action = button("card-check-action");
    action.dataset.action = "toggle-checkin";
    action.dataset.habitId = habit.id;
    action.dataset.date = today;
    action.setAttribute("aria-pressed", String(checkedToday));
    action.append(
      createIcon("check"),
      element("span", "", checkedToday ? "Selesai" : "Check-in"),
    );
    footer.append(action);
  } else {
    footer.append(element("span", "card-foot-note", "Tidak dijadwalkan hari ini"));
  }

  card.append(top, heading);
  if (habit.description) {
    card.append(element("p", "habit-card-description", habit.description));
  }
  card.append(meta);
  if (metrics?.recentDays?.length) {
    card.append(createRecentStrip(habit, metrics.recentDays));
  }
  card.append(progress, footer);
  return card;
}

function createWeekChart(container, week, mode = "week") {
  container.replaceChildren();
  const itemClass = mode === "stats" ? "stats-bar-item" : "week-day";
  const trackClass = mode === "stats" ? "stats-bar-track" : "week-bar-track";
  const fillClass = mode === "stats" ? "stats-bar-fill" : "week-bar-fill";
  const labelClass = mode === "stats" ? "stats-bar-label" : "week-day-label";
  const valueClass = mode === "stats" ? "stats-bar-value" : "week-value";

  let targets = 0;
  let completed = 0;

  for (const day of week) {
    targets += day.targets;
    completed += day.completed;
    const item = button(itemClass);
    item.dataset.action = "jump-date";
    item.dataset.date = day.dateKey;
    item.classList.toggle("is-empty", !day.hasTargets);
    item.classList.toggle("is-today", day.isToday);

    const statusCopy = day.hasTargets
      ? `${day.completed} dari ${day.targets} selesai (${day.percent}%)`
      : "Tidak ada kewajiban";
    item.setAttribute(
      "aria-label",
      `Buka ${formatLongDate(day.dateKey)} di kalender: ${statusCopy}`,
    );
    item.title = `${formatShortDate(day.dateKey)}: ${statusCopy}`;

    const track = element("span", trackClass);
    track.setAttribute("aria-hidden", "true");
    const fill = element("span", fillClass);
    fill.style.setProperty("--bar", String(day.percent ?? 0));
    track.append(fill);

    const label = element("span", "week-bar-meta");
    label.append(element("span", labelClass, formatWeekday(day.dateKey)));
    label.append(
      element("span", valueClass, day.hasTargets ? `${day.percent}%` : "—"),
    );
    item.append(track, label);
    container.append(item);
  }

  const rate = targets ? Math.round((completed / targets) * 100) : 0;
  container.setAttribute(
    "aria-label",
    targets
      ? `Grafik ${week.length} hari terakhir, ${completed} dari ${targets} kewajiban selesai, ${rate} persen.`
      : `Grafik ${week.length} hari terakhir, belum ada kewajiban.`,
  );
  return { targets, completed, percent: rate };
}

function renderStarterTemplates(container) {
  container.replaceChildren();
  for (const template of STARTER_TEMPLATES) {
    const card = button("starter-card");
    card.dataset.action = "add-template";
    card.dataset.templateId = template.id;
    applyAccent(card, template);

    const head = element("span", "starter-card-head");
    head.append(
      element("span", "starter-dot"),
      element("span", "starter-name", template.name),
      createIcon("plus", "starter-plus"),
    );

    const meta = element(
      "span",
      "starter-meta",
      `${getCategoryLabel(template.category)} · ${getTimeOfDayLabel(template.timeOfDay)} · ${getScheduleLabel(template)}`,
    );

    card.append(head, meta);
    container.append(card);
  }
}

export function renderDashboard(dom, data) {
  setText(dom.greeting, data.greeting);
  setText(dom.todayLabel, data.todayLabel);
  setText(dom.percent, `${data.summary.percent}%`);

  const offset = RING_CIRCUMFERENCE * (1 - data.summary.percent / 100);
  if (dom.ringCircle) {
    dom.ringCircle.style.strokeDasharray = String(RING_CIRCUMFERENCE.toFixed(2));
    dom.ringCircle.style.strokeDashoffset = String(offset.toFixed(2));
  }
  if (dom.meterFill) {
    dom.meterFill.style.setProperty("--progress", `${data.summary.percent}%`);
  }
  dom.ringCard?.classList.toggle(
    "is-complete",
    data.summary.scheduledCount > 0 && data.summary.percent === 100,
  );
  dom.ring.setAttribute("aria-valuenow", String(data.summary.percent));
  dom.ring.setAttribute(
    "aria-label",
    data.summary.scheduledCount
      ? `Penyelesaian hari ini ${data.summary.percent} persen, ${data.summary.completedCount} dari ${data.summary.scheduledCount} kebiasaan.`
      : "Belum ada kebiasaan yang dijadwalkan hari ini.",
  );

  if (!data.summary.scheduledCount) {
    setText(dom.ringCaption, "Hari ini lapang");
    setText(dom.ringDetail, "Tidak ada kebiasaan yang dijadwalkan. Nikmati jeda ini.");
  } else if (data.summary.percent === 100) {
    setText(dom.ringCaption, "Ritme hari ini lengkap");
    setText(dom.ringDetail, "Semua kebiasaan terjadwal sudah selesai.");
  } else if (data.summary.completedCount > 0) {
    setText(dom.ringCaption, "Sedang merawat ritme");
    setText(
      dom.ringDetail,
      `${data.summary.completedCount} dari ${data.summary.scheduledCount} kebiasaan selesai.`,
    );
  } else {
    setText(dom.ringCaption, "Mulai dari satu langkah");
    setText(
      dom.ringDetail,
      `${data.summary.scheduledCount} kebiasaan menunggu untuk hari ini.`,
    );
  }

  setText(dom.statActive, String(data.summary.activeCount));
  setText(
    dom.statActiveNote,
    data.summary.scheduledCount
      ? `${data.summary.scheduledCount} dijadwalkan hari ini`
      : "Belum ada jadwal hari ini",
  );
  setText(dom.statDone, String(data.summary.completedCount));
  setText(
    dom.statDoneNote,
    `Dari ${data.summary.scheduledCount} yang dijadwalkan`,
  );
  setText(dom.statStreak, String(data.summary.bestCurrent?.streak || 0));
  setText(
    dom.statStreakNote,
    data.summary.bestCurrent?.streak
      ? data.summary.bestCurrent.habit.name
      : "Belum ada streak",
  );

  const weekTotals = createWeekChart(dom.weekChart, data.week, "week");
  setText(dom.statWeek, `${weekTotals.percent}%`);
  setText(
    dom.statWeekNote,
    weekTotals.targets
      ? `${weekTotals.completed} dari ${weekTotals.targets} kewajiban`
      : "Belum ada kewajiban",
  );
  setText(
    dom.weekSummary,
    weekTotals.targets
      ? `${weekTotals.percent}% kewajiban selesai dalam tujuh hari terakhir (${weekTotals.completed}/${weekTotals.targets}).`
      : "Belum ada kewajiban pada tujuh hari terakhir.",
  );

  const hasScheduled = data.summary.scheduledCount > 0;
  dom.todayToolbar.hidden = !hasScheduled;
  if (dom.todaySort.value !== data.todayView.sort) {
    dom.todaySort.value = data.todayView.sort;
  }
  for (const filterBtn of dom.todayFilterButtons) {
    filterBtn.setAttribute(
      "aria-pressed",
      String(filterBtn.dataset.todayFilter === data.todayView.filter),
    );
  }

  dom.todayList.replaceChildren();
  const visibleToday = data.todayItems;
  if (visibleToday.length) {
    dom.todayList.hidden = false;
    dom.todayEmpty.hidden = true;
    dom.starterTemplates.hidden = true;
    for (const item of visibleToday) {
      dom.todayList.append(
        createHabitRow({
          habit: item,
          checked: data.completedIds.has(item.id),
          streak: data.streaks.get(item.id)?.current || 0,
          dateKey: data.today,
        }),
      );
    }
  } else {
    dom.todayList.hidden = true;
    dom.todayEmpty.hidden = false;
    if (data.totalHabitCount === 0) {
      setText(dom.todayEmptyTitle, "Mulai dari satu langkah kecil");
      setText(
        dom.todayEmptyCopy,
        "Belum ada kebiasaan tercatat. Ketik di atas untuk tambah cepat, atau pilih inspirasi di bawah.",
      );
      renderStarterTemplates(dom.starterTemplates);
      dom.starterTemplates.hidden = false;
      dom.todayEmptyButton.hidden = false;
    } else if (hasScheduled && data.todayView.filter !== "all") {
      dom.starterTemplates.hidden = true;
      dom.todayEmptyButton.hidden = true;
      setText(
        dom.todayEmptyTitle,
        data.todayView.filter === "pending"
          ? "Semua kebiasaan hari ini sudah selesai"
          : "Tidak ada kebiasaan di sesi ini",
      );
      setText(
        dom.todayEmptyCopy,
        data.todayView.filter === "pending"
          ? "Tidak ada lagi yang tersisa hari ini. Kamu bisa beralih ke filter Semua."
          : "Coba pilih filter Semua untuk melihat seluruh jadwal hari ini.",
      );
    } else {
      dom.starterTemplates.hidden = true;
      dom.todayEmptyButton.hidden = false;
      setText(dom.todayEmptyTitle, "Hari ini lapang");
      setText(
        dom.todayEmptyCopy,
        "Tidak ada kebiasaan yang dijadwalkan hari ini. Kamu tetap bisa menambah kebiasaan baru.",
      );
    }
  }

  setText(
    dom.todayScheduledLabel,
    data.summary.scheduledCount
      ? `${data.summary.completedCount}/${data.summary.scheduledCount} selesai`
      : "Tidak ada jadwal",
  );
}

export function renderHabits(dom, data) {
  if (dom.search.value !== data.filters.query) dom.search.value = data.filters.query;
  dom.category.value = data.filters.category;
  dom.time.value = data.filters.timeOfDay;
  dom.sort.value = data.filters.sort;
  dom.clearSearch.hidden = !data.filters.query;
  dom.clearFilters.hidden = !data.hasFilters;
  dom.emptyClear.hidden = !data.hasFilters;

  for (const statusButton of dom.statusButtons) {
    statusButton.setAttribute(
      "aria-pressed",
      String(statusButton.dataset.statusFilter === data.filters.status),
    );
  }

  const filtered = data.filtered;
  const total = data.allHabits.length;
  const archiveOnly =
    data.filters.status === "archived" &&
    !data.filters.query &&
    data.filters.category === "all" &&
    data.filters.timeOfDay === "all";
  let summary;
  if (archiveOnly) {
    summary = `${filtered.length} kebiasaan di arsip`;
  } else if (data.hasFilters) {
    summary = `${filtered.length} dari ${total} kebiasaan`;
  } else if (data.filters.status === "all") {
    summary = `${filtered.length} kebiasaan total`;
  } else {
    summary = `${filtered.length} kebiasaan aktif`;
  }
  setText(dom.summary, summary);

  dom.list.replaceChildren();
  if (!filtered.length) {
    dom.list.hidden = true;
    dom.empty.hidden = false;

    if (!total) {
      setText(dom.emptyTitle, "Belum ada kebiasaan");
      setText(
        dom.emptyCopy,
        "Mulai dengan satu kebiasaan kecil yang ingin kamu rawat.",
      );
    } else if (archiveOnly && !data.allHabits.some((habit) => isArchived(habit))) {
      setText(dom.emptyTitle, "Arsip masih kosong");
      setText(
        dom.emptyCopy,
        "Kebiasaan yang diarsipkan akan muncul di sini beserta riwayatnya.",
      );
    } else if (data.hasFilters) {
      setText(dom.emptyTitle, "Tidak ada yang cocok");
      setText(
        dom.emptyCopy,
        "Coba kata kunci atau filter lain. Kebiasaanmu yang lain tetap aman.",
      );
    } else {
      setText(dom.emptyTitle, "Belum ada kebiasaan aktif");
      setText(
        dom.emptyCopy,
        "Tambahkan kebiasaan baru atau lihat arsip untuk mengaktifkan kembali.",
      );
    }
  } else {
    dom.empty.hidden = true;
    dom.list.hidden = false;
    for (const habit of filtered) {
      dom.list.append(
        createHabitCard({
          habit,
          metrics: data.metrics.get(habit.id),
          checkedToday: data.checkedToday.has(habit.id),
          scheduledToday: data.scheduledToday.has(habit.id),
          today: data.today,
        }),
      );
    }
  }
}

function renderCalendarHabitSelect(select, habits, currentValue) {
  select.replaceChildren();
  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "Semua kebiasaan";
  select.append(allOption);

  const active = habits.filter((habit) => !isArchived(habit));
  const archived = habits.filter(isArchived);

  if (active.length) {
    const group = document.createElement("optgroup");
    group.label = "Kebiasaan aktif";
    for (const habit of active) {
      const opt = document.createElement("option");
      opt.value = habit.id;
      opt.textContent = habit.name;
      group.append(opt);
    }
    select.append(group);
  }

  if (archived.length) {
    const group = document.createElement("optgroup");
    group.label = "Arsip";
    for (const habit of archived) {
      const opt = document.createElement("option");
      opt.value = habit.id;
      opt.textContent = `${habit.name} (Arsip)`;
      group.append(opt);
    }
    select.append(group);
  }

  const exists = currentValue === "all" || habits.some((habit) => habit.id === currentValue);
  select.value = exists ? currentValue : "all";
}

export function renderCalendar(dom, data) {
  setText(dom.monthLabel, data.monthLabel);
  renderCalendarHabitSelect(dom.habitFilter, data.allHabits, data.habitFilter);
  dom.grid.replaceChildren();

  for (const cell of data.days) {
    const details = cell.details;
    const dayButton = button("calendar-day");
    dayButton.dataset.action = "select-date";
    dayButton.dataset.date = cell.key;
    dayButton.tabIndex = cell.key === data.selectedDate ? 0 : -1;
    dayButton.classList.toggle("is-outside", !cell.inMonth);
    dayButton.classList.toggle("is-today", details.isToday);
    dayButton.classList.toggle("is-selected", cell.key === data.selectedDate);
    dayButton.classList.toggle("is-future", details.isFuture);
    dayButton.classList.toggle("has-activity", details.anyActivity);
    dayButton.classList.toggle("has-progress", details.completed > 0);
    dayButton.classList.toggle(
      "is-complete",
      details.targets > 0 && details.completed === details.targets,
    );
    dayButton.classList.toggle(
      "has-archived",
      details.archivedCompleted > 0 && details.completed === 0,
    );
    dayButton.style.setProperty("--day-progress", String(details.percent));
    dayButton.setAttribute("aria-pressed", String(cell.key === data.selectedDate));
    if (details.isToday) dayButton.setAttribute("aria-current", "date");

    let label = formatLongDate(cell.key);
    if (details.targets) {
      label += `, ${details.completed} dari ${details.targets} kebiasaan selesai`;
    } else {
      label += ", tidak ada jadwal aktif";
    }
    if (details.archivedCompleted) {
      label += `, ${details.archivedCompleted} riwayat arsip selesai`;
    }
    if (details.isFuture && details.targets) {
      label += ", belum bisa check-in";
    }
    dayButton.setAttribute("aria-label", label);
    dayButton.append(element("span", "day-number", String(cell.day)));
    dayButton.append(element("span", "day-dot"));
    if (details.targets) {
      dayButton.append(
        element("span", "day-count", `${details.completed}/${details.targets}`),
      );
    }
    const progress = element("span", "day-progress");
    progress.setAttribute("aria-hidden", "true");
    progress.append(element("span"));
    dayButton.append(progress);
    dom.grid.append(dayButton);
  }

  const selected = data.selectedDetails;
  setText(
    dom.selectedLabel,
    selected.isToday
      ? `Hari ini, ${formatDate(selected.dateKey, { weekday: "long" })}`
      : formatLongDate(selected.dateKey),
  );

  const checkablePending = selected.active.filter((item) => item.canCheck && !item.checked);
  dom.checkAll.hidden = selected.isFuture || checkablePending.length === 0;
  dom.checkAll.dataset.date = selected.dateKey;

  let summary;
  if (selected.targets) {
    summary = `${selected.completed} dari ${selected.targets} kebiasaan selesai (${selected.percent}%).`;
    if (selected.isFuture) summary += " Tanggal ini belum terjadi, jadi check-in belum tersedia.";
  } else if (selected.archived.length) {
    summary = "Tidak ada jadwal aktif. Riwayat arsip pada tanggal ini tetap ditampilkan.";
  } else {
    summary = "Tidak ada jadwal pada tanggal ini. Tidak ada yang perlu diperbaiki.";
  }
  setText(dom.selectedSummary, summary);

  dom.dayList.replaceChildren();
  const items = [
    ...selected.active.map((item) => ({ ...item, archived: false })),
    ...selected.archived.map((item) => ({ ...item, archived: true })),
  ];

  if (items.length) {
    dom.dayEmpty.hidden = true;
    dom.dayList.hidden = false;
    for (const item of items) {
      const { habit, checked, archived, canCheck } = item;
      const row = element(
        "article",
        `day-item${checked ? " is-checked" : ""}${archived ? " is-archived" : ""}`,
      );
      row.dataset.habitId = habit.id;
      applyAccent(row, habit);

      if (archived) {
        row.append(
          createStaticCheck(
            checked,
            checked ? "Selesai, riwayat arsip" : "Tidak selesai, riwayat arsip",
          ),
        );
      } else {
        row.append(
          createCheckButton({
            habit,
            dateKey: selected.dateKey,
            checked,
            disabled: !canCheck,
            context: selected.isToday ? "hari ini" : formatShortDate(selected.dateKey),
          }),
        );
      }

      const main = element("div", "day-item-main");
      const title = element("div", "day-item-title");
      title.append(element("span", "", habit.name));
      if (archived) title.append(element("span", "archive-badge", "Arsip"));
      const meta = element("div", "day-item-meta");
      meta.append(
        element("span", "", getCategoryLabel(habit.category)),
        element("span", "", getScheduleLabel(habit)),
      );
      if (archived) {
        meta.append(
          element(
            "span",
            "visually-hidden",
            checked ? "Selesai, riwayat arsip" : "Belum selesai, riwayat arsip",
          ),
        );
      }
      if (!archived && !canCheck) {
        meta.append(
          element(
            "span",
            "",
            selected.isFuture ? "Belum bisa check-in" : "Tanggal sebelum kebiasaan dibuat",
          ),
        );
      }
      main.append(title, meta);
      row.append(main);
      dom.dayList.append(row);
    }
  } else {
    dom.dayList.hidden = true;
    dom.dayEmpty.hidden = false;
    setText(
      dom.dayEmptyCopy,
      selected.isFuture
        ? "Tanggal ini belum terjadi dan tidak ada kebiasaan yang dijadwalkan."
        : "Hari ini bebas dari kewajiban. Tidak ada yang perlu diperbaiki.",
    );
  }

  if (selected.isFuture && selected.active.length) {
    dom.dayList.append(
      element(
        "p",
        "day-note",
        "Tanggal ini belum terjadi. Check-in akan tersedia saat harinya tiba.",
      ),
    );
  }
  if (selected.archived.length) {
    dom.dayList.append(
      element(
        "p",
        "day-note",
        "Kebiasaan arsip ditampilkan sebagai riwayat dan tidak dapat diubah.",
      ),
    );
  }
}

function renderHeatmap(container, summaryNode, heatmap) {
  container.replaceChildren();
  for (const cell of heatmap.cells) {
    if (cell.isFuture) {
      const spacer = element("span", "heat-cell is-future");
      spacer.setAttribute("aria-hidden", "true");
      container.append(spacer);
      continue;
    }

    const tile = button(`heat-cell${cell.isToday ? " is-today" : ""}`);
    tile.dataset.level = String(cell.level);
    tile.dataset.action = "jump-date";
    tile.dataset.date = cell.key;

    const detail = cell.hasTargets
      ? `${cell.completed} dari ${cell.targets} selesai (${cell.percent}%)`
      : "Tidak ada jadwal";
    tile.title = `${formatShortDate(cell.key)}: ${detail}`;
    tile.setAttribute("aria-label", `${formatLongDate(cell.key)}: ${detail}. Buka di kalender.`);
    container.append(tile);
  }

  setText(
    summaryNode,
    heatmap.activeDays
      ? `${heatmap.activeDays} hari aktif dan ${heatmap.perfectDays} hari sempurna dalam 12 minggu terakhir. Klik tanggal untuk membuka kalender.`
      : "Belum ada aktivitas tercatat pada 12 minggu terakhir.",
  );
}

function renderWeekdayBars(container, bestNode, weekdays) {
  container.replaceChildren();
  for (const row of weekdays.rows) {
    const item = element(
      "div",
      `weekday-stat${weekdays.bestDay?.day === row.day && row.hasTargets ? " is-best" : ""}`,
    );
    item.append(element("span", "weekday-stat-day", row.shortLabel));
    const track = element("div", "progress-track");
    const fill = element("span", "progress-fill");
    fill.style.setProperty("--progress", `${row.hasTargets ? row.percent : 0}%`);
    track.append(fill);
    item.append(track);
    item.append(
      element(
        "strong",
        "weekday-stat-val",
        row.hasTargets ? `${row.percent}%` : "—",
      ),
    );
    container.append(item);
  }

  setText(
    bestNode,
    weekdays.bestDay
      ? `Hari paling konsisten: ${weekdays.bestDay.longLabel} (${weekdays.bestDay.percent}%, ${weekdays.bestDay.completed}/${weekdays.bestDay.targets}).`
      : "Belum cukup data untuk melihat hari paling konsisten.",
  );
}

function renderCategoryList(container, categories) {
  container.replaceChildren();
  if (!categories.length) {
    container.append(
      element("p", "chart-summary", "Belum ada kebiasaan aktif untuk dirangkum per kategori."),
    );
    return;
  }

  for (const entry of categories) {
    const row = element("div", "category-stat");
    const head = element("div", "category-stat-head");
    head.append(
      element("span", "category-stat-name", `${entry.label} (${entry.habitCount})`),
      element(
        "strong",
        "category-stat-val",
        entry.hasTargets ? `${entry.percent}%` : "—",
      ),
    );
    const track = element("div", "progress-track");
    const fill = element("span", "progress-fill");
    fill.style.setProperty("--progress", `${entry.hasTargets ? entry.percent : 0}%`);
    track.append(fill);
    row.append(head, track);
    container.append(row);
  }
}

export function renderStats(dom, data) {
  const overall = data.overall;
  setText(dom.totalCheckins, String(overall.totalCheckins));
  setText(dom.week, `${overall.week.percent}%`);
  setText(dom.month, `${overall.month.percent}%`);
  setText(
    dom.weekNote,
    overall.week.hasTargets
      ? `${overall.week.completed} dari ${overall.week.targets} kewajiban`
      : "Belum ada kewajiban",
  );
  setText(
    dom.monthNote,
    overall.month.hasTargets
      ? `${overall.month.completed} dari ${overall.month.targets} kewajiban`
      : "Belum ada kewajiban",
  );

  const best = overall.bestStreak;
  const bestLongest = best?.longest || 0;
  setText(dom.bestStreak, String(bestLongest));
  setText(
    dom.bestStreakNote,
    bestLongest && best ? best.habit.name : "Belum ada streak",
  );
  setText(dom.bestNumber, String(bestLongest));
  setText(
    dom.bestName,
    bestLongest && best ? best.habit.name : "Belum ada streak",
  );
  setText(
    dom.bestDetail,
    bestLongest && best
      ? `${best.current} hari berjalan · ${best.range.completed}/${best.range.targets} kewajiban dalam 30 hari.`
      : "Streak dihitung dari hari yang benar-benar dijadwalkan.",
  );

  renderHeatmap(dom.heatmap, dom.heatmapSummary, overall.heatmap);
  renderWeekdayBars(dom.weekdayBars, dom.weekdayBest, overall.weekdays);
  renderCategoryList(dom.categoryList, overall.categories);

  const weekTotals = createWeekChart(dom.weekChart, data.week, "stats");
  setText(
    dom.weekCaption,
    weekTotals.targets
      ? `${weekTotals.completed} dari ${weekTotals.targets}`
      : "0 dari 0",
  );
  setText(
    dom.weekSummary,
    weekTotals.targets
      ? `${weekTotals.percent}% kewajiban selesai dalam tujuh hari terakhir (${weekTotals.completed}/${weekTotals.targets}).`
      : "Belum ada kewajiban pada periode ini.",
  );

  if (dom.progressSort.value !== data.progressSort) {
    dom.progressSort.value = data.progressSort;
  }

  const sortedProgress = [...overall.progress].sort((a, b) => {
    switch (data.progressSort) {
      case "percent-asc":
        return a.range.percent - b.range.percent || a.habit.name.localeCompare(b.habit.name, "id-ID");
      case "streak-desc":
        return b.longest - a.longest || b.current - a.current;
      case "name":
        return a.habit.name.localeCompare(b.habit.name, "id-ID");
      case "percent-desc":
      default:
        return b.range.percent - a.range.percent || b.current - a.current;
    }
  });

  dom.progressList.replaceChildren();
  if (!sortedProgress.length) {
    dom.progressList.hidden = true;
    dom.empty.hidden = false;
  } else {
    dom.progressList.hidden = false;
    dom.empty.hidden = true;
    for (const item of sortedProgress) {
      const row = element("article", "progress-item");
      applyAccent(row, item.habit);
      const title = element("span", "progress-title", item.habit.name);
      const number = element(
        "strong",
        "progress-number",
        item.range.hasTargets ? `${item.range.percent}%` : "—",
      );
      const track = element("div", "progress-track");
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", `Konsistensi 30 hari ${item.habit.name}`);
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", String(item.range.percent));
      const fill = element("span", "progress-fill");
      fill.style.setProperty("--progress", `${item.range.percent}%`);
      track.append(fill);
      const detail = element("div", "progress-detail");
      detail.append(
        element("span", "", `${item.current} hari berjalan`),
        element("span", "", `${item.longest} hari terpanjang`),
        element("span", "", `${item.totalCheckins} total check-in`),
      );
      row.append(title, number, track, detail);
      dom.progressList.append(row);
    }
  }
}

export function renderDataSummary(dom, summary) {
  setText(dom.activeCount, String(summary.activeCount));
  setText(dom.archivedCount, String(summary.archivedCount));
  setText(dom.checkinCount, String(summary.checkinCount));
}

export function renderSaveState(dom, state, text) {
  dom.root.dataset.state = state;
  setText(dom.text, text);
}

export function showStorageNotice(dom, { message, canDownload = false, canReset = false }) {
  setText(dom.message, message);
  dom.download.hidden = !canDownload;
  dom.reset.hidden = !canReset;
  dom.root.hidden = false;
}

export function hideStorageNotice(dom) {
  dom.root.hidden = true;
  dom.download.hidden = true;
  dom.reset.hidden = true;
}

function supportsPopover() {
  return Object.hasOwn(HTMLElement.prototype, "popover");
}

function scheduleToastHide(dom) {
  window.clearTimeout(toastTimer);
  if (toastPaused || toastRemaining <= 0) return;
  toastStartedAt = Date.now();
  toastTimer = window.setTimeout(() => {
    hideToast(dom, { returnFocus: false });
  }, toastRemaining);
}

export function pauseToastTimer() {
  if (toastPaused || !toastTimer) return;
  toastPaused = true;
  window.clearTimeout(toastTimer);
  toastTimer = null;
  toastRemaining = Math.max(800, toastRemaining - (Date.now() - toastStartedAt));
}

export function resumeToastTimer(dom) {
  if (!toastPaused) return;
  toastPaused = false;
  scheduleToastHide(dom);
}

export function showToast(dom, message, tone = "success", { onUndo = null, announcer = null } = {}) {
  // Never surface toast while a modal dialog is open (top-layer a11y rule).
  if (document.querySelector("dialog[open]")) {
    announceStatus(announcer, message);
    return;
  }

  window.clearTimeout(toastTimer);
  toastPaused = false;
  toastUndoHandler = typeof onUndo === "function" ? onUndo : null;
  toastTriggerFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  setText(dom.message, message);
  dom.root.classList.toggle("is-error", tone === "error");
  const use = dom.root.querySelector(".toast-icon use");
  if (use) use.setAttribute("href", tone === "error" ? "#icon-alert" : "#icon-check");

  dom.undo.hidden = !toastUndoHandler;

  if (supportsPopover()) {
    try {
      if (!dom.root.matches(":popover-open")) {
        dom.root.showPopover();
      }
    } catch {
      dom.root.classList.add("is-open-fallback");
    }
  } else {
    dom.root.classList.add("is-open-fallback");
  }

  announceStatus(announcer, message, { hasActions: Boolean(toastUndoHandler) });

  toastRemaining = toastUndoHandler ? 6500 : tone === "error" ? 6500 : 4200;
  scheduleToastHide(dom);
}

export function hideToast(dom, { returnFocus = true } = {}) {
  window.clearTimeout(toastTimer);
  toastTimer = null;
  toastPaused = false;
  toastUndoHandler = null;
  dom.undo.hidden = true;

  const hadFocus = dom.root.contains(document.activeElement);

  if (supportsPopover()) {
    try {
      if (dom.root.matches(":popover-open")) {
        dom.root.hidePopover();
      }
    } catch {
      dom.root.classList.remove("is-open-fallback");
    }
  } else {
    dom.root.classList.remove("is-open-fallback");
  }

  if (returnFocus && hadFocus && toastTriggerFocus?.isConnected) {
    toastTriggerFocus.focus({ preventScroll: true });
  }
  toastTriggerFocus = null;
}

export function triggerToastUndo(dom) {
  const handler = toastUndoHandler;
  hideToast(dom, { returnFocus: false });
  if (handler) handler();
}

function setFieldError(errorNode, message) {
  if (!errorNode) return;
  errorNode.textContent = message;
  errorNode.hidden = !message;
}

export function linkFieldError(field, shown) {
  const errorId = field?.dataset?.error;
  if (!errorId) return;
  const ids = (field.getAttribute("aria-describedby") || "")
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) field.setAttribute("aria-describedby", ids.join(" "));
  else field.removeAttribute("aria-describedby");
}

export function updateCharCounters(form) {
  if (form.nameCount) {
    setText(form.nameCount, `${form.name.value.length}/${HABIT_LIMITS.name}`);
  }
  if (form.descriptionCount) {
    setText(form.descriptionCount, `${form.description.value.length}/${HABIT_LIMITS.description}`);
  }
}

export function clearFormErrors(form) {
  for (const errorNode of [
    form.nameError,
    form.categoryError,
    form.timeError,
    form.colorError,
    form.frequencyError,
    form.daysError,
    form.descriptionError,
    form.formError,
  ]) {
    setFieldError(errorNode, "");
  }
  for (const field of [form.name, form.category, form.time, form.description]) {
    if (!field) continue;
    field.setAttribute("aria-invalid", "false");
    linkFieldError(field, false);
  }
  for (const fieldset of [form.colorField, form.frequencyField, form.daysField]) {
    fieldset?.removeAttribute("aria-invalid");
  }
}

export function showFormErrors(form, errors) {
  clearFormErrors(form);
  let focusTarget = null;

  const mark = (key, errorNode, field, target = field) => {
    if (!errors[key]) return false;
    setFieldError(errorNode, errors[key]);
    if (field) {
      field.setAttribute("aria-invalid", "true");
      linkFieldError(field, true);
    }
    if (!focusTarget) focusTarget = target || field;
    return true;
  };

  mark("name", form.nameError, form.name);
  mark("category", form.categoryError, form.category);
  mark("timeOfDay", form.timeError, form.time);
  mark("color", form.colorError, form.colorField, form.colors[0]);
  mark("frequency", form.frequencyError, form.frequencyField, form.frequencyRadios[0]);
  mark("days", form.daysError, form.daysField, form.dayCheckboxes[0]);
  mark("description", form.descriptionError, form.description);

  if (errors.form) {
    form.formError.textContent = errors.form;
    form.formError.hidden = false;
    if (!focusTarget) focusTarget = form.formError;
  }

  focusTarget?.focus();
}

export function syncFrequencyFields(form) {
  const type =
    form.frequencyRadios.find((radio) => radio.checked)?.value || "daily";
  const weekly = type === "weekly";
  form.daysField.hidden = !weekly;
  for (const checkbox of form.dayCheckboxes) {
    checkbox.disabled = !weekly;
  }
  setFieldError(form.daysError, "");
}

function setRadio(form, name, value) {
  const radios = form.form.querySelectorAll(`input[name="${name}"]`);
  for (const radio of radios) radio.checked = radio.value === value;
}

function formatUpdatedAt(habit) {
  const date = new Date(habit.updatedAt);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function populateHabitForm(form, habit, draft = null) {
  form.form.reset();
  clearFormErrors(form);
  form.id.value = habit?.id || "";
  form.name.value = habit?.name ?? draft?.name ?? "";
  form.description.value = habit?.description || "";
  form.category.value = habit?.category || "health";
  form.time.value = habit?.timeOfDay ?? draft?.timeOfDay ?? "anytime";
  const formColor =
    habit?.color === "pine" ? "cobalt" : habit?.color || "cobalt";
  setRadio(form, "color", formColor);
  setRadio(form, "frequency", habit?.frequency.type || "daily");
  const selectedDays = new Set(habit?.frequency.days || []);
  for (const checkbox of form.dayCheckboxes) {
    checkbox.checked = selectedDays.has(Number(checkbox.value));
  }
  syncFrequencyFields(form);
  updateCharCounters(form);

  setText(form.title, habit ? "Sesuaikan ritme" : "Mulai satu ritme");
  setText(
    form.subtitle,
    habit
      ? "Perbarui detail kebiasaan. Riwayat check-in yang sudah ada tetap tersimpan."
      : "Pilih satu langkah kecil yang bisa kamu rawat setiap hari atau pada hari tertentu.",
  );
  setText(form.submitLabel, habit ? "Simpan perubahan" : "Simpan kebiasaan");
  setText(
    form.created,
    habit
      ? `Dibuat ${formatDate(habit.createdOn)} · Terakhir diubah ${formatUpdatedAt(habit)}`
      : "",
  );
}

export function readHabitForm(form) {
  const frequency =
    form.frequencyRadios.find((radio) => radio.checked)?.value || "daily";
  const days = form.dayCheckboxes
    .filter((checkbox) => checkbox.checked)
    .map((checkbox) => Number(checkbox.value));
  return {
    name: form.name.value,
    description: form.description.value,
    category: form.category.value,
    timeOfDay: form.time.value,
    color: form.form.querySelector('input[name="color"]:checked')?.value || "",
    frequency: { type: frequency, days },
  };
}

export function configureConfirmDialog(dom, config) {
  setText(dom.title, config.title);
  setText(dom.message, config.message);
  setText(dom.action, config.actionLabel || "Lanjutkan");
  dom.action.className = `button ${config.danger ? "button-danger" : "button-primary"}`;
  dom.iconUse.setAttribute("href", `#icon-${config.icon || "alert"}`);
}

export function closeAllMenus() {
  for (const details of document.querySelectorAll(".card-menu[open]")) {
    details.open = false;
  }
}
