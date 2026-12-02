import {
  LIMITS,
  NO_LABEL_FILTER,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  getColumnTasks,
  getLabelTone,
  getTodayISO,
  isTaskOverdue,
  offsetDateISO,
} from "./tasks.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const DUE_FILTER_LABELS = Object.freeze({
  overdue: "Terlambat",
  soon: "Hari ini & besok",
  week: "7 hari ke depan",
  none: "Tanpa tenggat",
});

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

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text) {
  const node = element("button", className);
  node.type = "button";
  if (text !== undefined) node.textContent = text;
  return node;
}

function parseLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function formatDueDate(value, now = new Date()) {
  if (!value) return "";
  const due = parseLocalDate(value);
  const today = getTodayISO(now);
  const tomorrow = offsetDateISO(1, now);
  const yesterday = offsetDateISO(-1, now);

  if (value === today) return "Hari ini";
  if (value === tomorrow) return "Besok";
  if (value === yesterday) return "Kemarin";
  return due.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function formatDateTime(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatLongDate(date = new Date()) {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatShortTime(date = new Date()) {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function linkFieldError(field, shown) {
  if (!field) return;
  const errorId = field.dataset?.error;
  if (!errorId) return;
  const ids = (field.getAttribute("aria-describedby") || "")
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) field.setAttribute("aria-describedby", ids.join(" "));
  else field.removeAttribute("aria-describedby");
}

const NEXT_STATUS = Object.freeze({
  todo: "in-progress",
  "in-progress": "done",
});

const RING_CIRCUMFERENCE = 2 * Math.PI * 25;

function toSafeTransitionName(id) {
  return `card-${String(id).replace(/[^a-zA-Z0-9_-]/g, "_")}`;
}

function createTaskCard(task, options) {
  const { draggable, canReorder, isFirst, isLast, highlighted, subtasksOpen } = options;
  const card = element("article", "task-card");
  card.dataset.taskId = task.id;
  card.dataset.status = task.status;
  card.dataset.priority = task.priority;
  card.style.viewTransitionName = toSafeTransitionName(task.id);
  card.setAttribute("role", "listitem");
  card.draggable = draggable;

  if (!draggable) {
    card.title = "Gunakan urutan manual tanpa filter untuk drag-and-drop.";
  }
  if (task.status === "done") card.classList.add("is-complete");
  if (highlighted) card.classList.add("is-highlighted");

  const top = element("div", "task-card-top");
  const priority = element("span", `priority-badge priority-${task.priority}`);
  priority.append(element("span", "priority-dot"), document.createTextNode(PRIORITY_LABELS[task.priority]));
  top.append(priority);

  const controls = element("div", "task-card-controls");
  const nextStatus = NEXT_STATUS[task.status];
  if (nextStatus) {
    const advanceBtn = button("card-advance-btn");
    advanceBtn.dataset.action = "move";
    advanceBtn.dataset.status = nextStatus;
    advanceBtn.title = `Lanjutkan ke ${STATUS_LABELS[nextStatus]}`;
    advanceBtn.setAttribute("aria-label", `Pindahkan ${task.title} ke ${STATUS_LABELS[nextStatus]}`);
    advanceBtn.append(createIcon("chevron-right", "icon icon-sm"));
    controls.append(advanceBtn);
  }

  const menu = element("details", "card-menu");
  const summary = element("summary", "card-menu-trigger");
  summary.setAttribute("aria-label", `Aksi untuk ${task.title}`);
  summary.append(createIcon("more", "icon icon-sm"));
  menu.append(summary);

  const panel = element("div", "card-menu-panel");
  panel.setAttribute("aria-label", `Aksi tugas ${task.title}`);
  panel.append(element("p", "card-menu-label", "Pindahkan ke"));

  STATUSES.filter((status) => status !== task.status).forEach((status) => {
    const moveBtn = button("card-menu-item");
    moveBtn.dataset.action = "move";
    moveBtn.dataset.status = status;
    moveBtn.append(createIcon("arrow-right", "icon icon-sm"), document.createTextNode(STATUS_LABELS[status]));
    panel.append(moveBtn);
  });

  panel.append(element("div", "card-menu-separator"));
  panel.append(element("p", "card-menu-label", "Urutan kolom"));

  const upBtn = button("card-menu-item");
  upBtn.dataset.action = "move-up";
  upBtn.disabled = !canReorder || isFirst;
  upBtn.append(createIcon("arrow-up", "icon icon-sm"), document.createTextNode("Naikkan"));
  panel.append(upBtn);

  const downBtn = button("card-menu-item");
  downBtn.dataset.action = "move-down";
  downBtn.disabled = !canReorder || isLast;
  downBtn.append(createIcon("arrow-down", "icon icon-sm"), document.createTextNode("Turunkan"));
  panel.append(downBtn);

  panel.append(element("div", "card-menu-separator"));

  const editBtn = button("card-menu-item");
  editBtn.dataset.action = "edit";
  editBtn.append(createIcon("edit", "icon icon-sm"), document.createTextNode("Edit detail"));
  panel.append(editBtn);

  const dupBtn = button("card-menu-item");
  dupBtn.dataset.action = "duplicate";
  dupBtn.append(createIcon("copy", "icon icon-sm"), document.createTextNode("Duplikat tugas"));
  panel.append(dupBtn);

  const deleteBtn = button("card-menu-item card-menu-danger");
  deleteBtn.dataset.action = "delete";
  deleteBtn.append(createIcon("trash", "icon icon-sm"), document.createTextNode("Hapus tugas"));
  panel.append(deleteBtn);

  menu.append(panel);
  controls.append(menu);
  top.append(controls);
  card.append(top);

  const heading = element("h4", "task-card-title");
  const titleBtn = button("task-title-button", task.title);
  titleBtn.dataset.action = "edit";
  heading.append(titleBtn);
  card.append(heading);

  if (task.description) {
    card.append(element("p", "task-description", task.description));
  }

  if (task.subtasks?.length) {
    const doneCount = task.subtasks.filter((item) => item.done).length;
    const totalCount = task.subtasks.length;
    const pct = Math.round((doneCount / totalCount) * 100);

    const subDetails = element("details", "card-subtasks");
    subDetails.dataset.subtasksFor = task.id;
    if (subtasksOpen) subDetails.open = true;

    const subTrigger = element("summary", "card-subtasks-trigger");
    subTrigger.setAttribute("aria-label", `Daftar langkah untuk ${task.title}: ${doneCount} dari ${totalCount} selesai`);

    const subSummary = element("div", "subtask-summary");
    if (doneCount === totalCount) subSummary.classList.add("is-all-done");

    const left = element("span", "subtask-summary-left");
    left.append(
      createIcon("checklist", "icon icon-sm"),
      document.createTextNode(`${doneCount}/${totalCount} langkah`),
    );

    const right = element("span", "subtask-summary-right");
    right.append(
      element("span", "", `${pct}%`),
      createIcon("chevron-down", "icon icon-xs subtask-chevron"),
    );

    subSummary.append(left, right);

    const bar = element("div", "subtask-bar");
    bar.setAttribute("aria-hidden", "true");
    const fill = element("span", "subtask-bar-fill");
    fill.style.width = `${pct}%`;
    bar.append(fill);

    subTrigger.append(subSummary, bar);
    subDetails.append(subTrigger);

    const checklist = element("ul", "card-subtask-list");
    task.subtasks.forEach((item) => {
      const li = element("li", "card-subtask-item");
      if (item.done) li.classList.add("is-done");

      const lbl = element("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = item.done;
      cb.dataset.cardSubtaskToggle = item.id;
      cb.dataset.taskId = task.id;

      lbl.append(cb, element("span", "", item.title));
      li.append(lbl);
      checklist.append(li);
    });

    subDetails.append(checklist);
    card.append(subDetails);
  }

  if (task.label || task.dueDate) {
    const meta = element("div", "task-meta");
    if (task.label) {
      const labelEl = element("span", "task-label");
      labelEl.dataset.tone = getLabelTone(task.label);
      labelEl.title = task.label;
      labelEl.append(
        createIcon("tag", "icon icon-xs"),
        element("span", "task-label-text", task.label),
      );
      meta.append(labelEl);
    }

    if (task.dueDate) {
      const todayISO = getTodayISO();
      const overdue = isTaskOverdue(task, todayISO);
      const isToday = task.dueDate === todayISO && task.status !== "done";
      const dueEl = element("span", "task-due");
      const formatted = formatDueDate(task.dueDate);
      const text = overdue ? `Terlambat · ${formatted}` : formatted;

      dueEl.title = overdue ? `Tenggat terlewat: ${task.dueDate}` : `Tenggat: ${task.dueDate}`;
      dueEl.append(createIcon(overdue ? "alert" : "calendar", "icon icon-xs"), document.createTextNode(text));
      if (overdue) dueEl.classList.add("is-overdue");
      else if (isToday) dueEl.classList.add("is-today");
      meta.append(dueEl);
    }

    card.append(meta);
  }

  return card;
}

export function renderBoard(dom, tasks, visibleTasks, options) {
  const { filtersActive, sortBy, wipLimits, highlightedTaskId, density, expandedSubtasks } = options;
  const canReorder = !filtersActive && sortBy === "manual";
  dom.board.dataset.density = density === "compact" ? "compact" : "comfortable";

  STATUSES.forEach((status) => {
    const visibleColumn = getColumnTasks(visibleTasks, status, sortBy);
    const actualColumn = getColumnTasks(tasks, status, "manual");
    const list = dom.lists[status];
    const empty = dom.empties[status];
    const count = dom.counts[status];
    const columnEl = dom.columns[status];
    const wipBanner = dom.wipBanners[status];
    const limit = wipLimits?.[status] || 0;
    const isExceeded = limit > 0 && actualColumn.length > limit;

    list.replaceChildren(
      ...visibleColumn.map((task, idx) =>
        createTaskCard(task, {
          draggable: canReorder,
          canReorder,
          isFirst: idx === 0,
          isLast: idx === visibleColumn.length - 1,
          highlighted: task.id === highlightedTaskId,
          subtasksOpen: Boolean(expandedSubtasks?.has(task.id)),
        }),
      ),
    );

    const countText = limit > 0 ? `${visibleColumn.length} / ${limit}` : String(visibleColumn.length);
    count.textContent = countText;
    count.setAttribute(
      "aria-label",
      filtersActive
        ? `${visibleColumn.length} dari ${actualColumn.length} tugas ditampilkan`
        : limit > 0
          ? `${actualColumn.length} dari batas WIP ${limit} tugas`
          : `${actualColumn.length} tugas`,
    );
    count.title = filtersActive
      ? `${visibleColumn.length} dari ${actualColumn.length} tugas ditampilkan`
      : limit > 0
        ? `Batas WIP: ${limit} tugas`
        : "";

    columnEl.classList.toggle("is-wip-exceeded", isExceeded);
    columnEl.classList.toggle("has-active", actualColumn.length > 0);
    if (wipBanner) {
      wipBanner.hidden = !isExceeded;
      if (isExceeded) {
        wipBanner.replaceChildren(
          createIcon("alert", "icon icon-xs"),
          element("span", "", `Melebihi batas WIP (${actualColumn.length}/${limit})`),
        );
      } else {
        wipBanner.replaceChildren();
      }
    }

    empty.hidden = visibleColumn.length > 0;
    const text = empty.querySelector("p");
    if (text) {
      text.textContent = filtersActive
        ? "Tidak ada kartu yang cocok dengan filter."
        : "Belum ada tugas di kolom ini.";
    }
  });

  if (dom.clearDoneButton) {
    const doneCount = tasks.filter((task) => task.status === "done").length;
    dom.clearDoneButton.hidden = doneCount === 0;
  }
}

export function renderStats(dom, stats, wipLimits, filters) {
  dom.statTotal.textContent = String(stats.total);
  dom.statTodo.textContent = String(stats.todo);
  dom.statProgress.textContent = String(stats.inProgress);
  dom.statDone.textContent = String(stats.done);
  dom.statDueSoon.textContent = String(stats.dueSoon);
  dom.statHigh.textContent = String(stats.highPriority);
  dom.statPercent.textContent = `${stats.completion}%`;
  dom.completionRatio.textContent = `${stats.done} / ${stats.total} selesai`;

  const wipProgress = wipLimits?.["in-progress"] || 0;
  dom.statProgressCaption.textContent =
    wipProgress > 0 ? `batas WIP ${wipProgress}` : "sedang dikerjakan";

  const wipTodo = wipLimits?.todo || 0;
  dom.statTodoCaption.textContent = wipTodo > 0 ? `batas WIP ${wipTodo}` : "belum dimulai";

  dom.statOverdueCaption.textContent =
    stats.overdue > 0 ? `${stats.overdue} terlambat` : "tidak ada terlambat";
  dom.quickFilterDue.classList.toggle("has-overdue", stats.overdue > 0);
  dom.quickFilterDue.setAttribute("aria-pressed", String(filters.due === "soon" || filters.due === "overdue"));

  dom.quickFilterHigh.classList.toggle("has-high", stats.highPriority > 0);
  dom.quickFilterHigh.setAttribute("aria-pressed", String(filters.priority === "high"));

  const donePct = stats.total === 0 ? 0 : (stats.done / stats.total) * 100;
  const activePct = stats.total === 0 ? 0 : (stats.inProgress / stats.total) * 100;
  dom.completionBar.setAttribute("aria-valuenow", String(stats.completion));
  dom.completionFill.style.width = `${donePct}%`;
  dom.progressActiveFill.style.width = `${activePct}%`;
  if (dom.completionRingFill) {
    const offset = RING_CIRCUMFERENCE * (1 - stats.completion / 100);
    dom.completionRingFill.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    dom.completionRingFill.style.strokeDashoffset = String(offset);
  }
}

export function renderActiveFilterChips(dom, filters) {
  const chips = [];

  if (filters.query.trim()) {
    chips.push({ key: "query", label: `Cari: "${filters.query.trim()}"` });
  }
  if (filters.priority !== "all") {
    chips.push({ key: "priority", label: `Prioritas: ${PRIORITY_LABELS[filters.priority]}` });
  }
  if (filters.label !== "all") {
    const labelText = filters.label === NO_LABEL_FILTER ? "Tanpa label" : filters.label;
    chips.push({ key: "label", label: `Label: ${labelText}` });
  }
  if (filters.due !== "all") {
    chips.push({ key: "due", label: `Tenggat: ${DUE_FILTER_LABELS[filters.due] || filters.due}` });
  }

  dom.activeFilterChips.hidden = chips.length === 0;
  dom.activeFilterChips.replaceChildren(
    ...chips.map((chip) => {
      const wrap = element("span", "filter-chip");
      wrap.append(document.createTextNode(chip.label));
      const removeBtn = button("");
      removeBtn.dataset.removeFilter = chip.key;
      removeBtn.setAttribute("aria-label", `Hapus filter ${chip.label}`);
      removeBtn.append(createIcon("x", "icon icon-sm"));
      wrap.append(removeBtn);
      return wrap;
    }),
  );
}

export function renderLabelOptions(select, labels, selected) {
  const previous = selected || "all";
  const options = [
    new Option("Semua label", "all"),
    new Option("Tanpa label", NO_LABEL_FILTER),
    ...labels.map((label) => new Option(label, label)),
  ];
  select.replaceChildren(...options);
  const values = new Set(options.map((option) => option.value));
  select.value = values.has(previous) ? previous : "all";
  return select.value;
}

export function renderLabelSuggestions(datalist, labels) {
  datalist.replaceChildren(...labels.map((label) => new Option(label, label)));
}

export function renderLabelQuickPicks(container, labels) {
  container.hidden = labels.length === 0;
  container.replaceChildren(
    ...labels.slice(0, 8).map((label) => {
      const chip = button("preset-chip", label);
      chip.dataset.labelPick = label;
      return chip;
    }),
  );
}

export function renderSubtaskEditor(dom, subtasks) {
  const doneCount = subtasks.filter((item) => item.done).length;
  dom.subtaskProgressLabel.textContent = subtasks.length
    ? `${doneCount}/${subtasks.length} selesai`
    : "0 langkah";

  dom.subtaskEditorList.replaceChildren(
    ...subtasks.map((item) => {
      const li = element("li", "subtask-editor-item");
      if (item.done) li.classList.add("is-done");
      li.dataset.subtaskId = item.id;

      const label = element("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = item.done;
      checkbox.dataset.subtaskToggle = item.id;

      label.append(checkbox, element("span", "", item.title));

      const removeBtn = button("subtask-remove-btn");
      removeBtn.dataset.subtaskRemove = item.id;
      removeBtn.setAttribute("aria-label", `Hapus langkah ${item.title}`);
      removeBtn.append(createIcon("x", "icon icon-sm"));

      li.append(label, removeBtn);
      return li;
    }),
  );
}

export function renderSaveState(el, status = "saved", savedAt = null) {
  const labels = {
    saved: savedAt ? `Tersimpan · ${formatShortTime(savedAt)}` : "Tersimpan lokal",
    warning: "Perlu perhatian",
    error: "Gagal menyimpan",
    unavailable: "Penyimpanan diblokir",
  };
  el.dataset.state = status;
  el.replaceChildren(
    createIcon(["warning", "error", "unavailable"].includes(status) ? "alert" : "save", "icon icon-sm"),
    document.createTextNode(labels[status] || labels.saved),
  );
}

export function setTodayLabel(el, date = new Date()) {
  el.textContent = formatLongDate(date);
}

export function showStorageNotice(dom, message, canReset = false) {
  dom.storageBannerMessage.textContent = message;
  dom.storageResetButton.hidden = !canReset;
  dom.storageBanner.hidden = false;
}

export function hideStorageNotice(dom) {
  dom.storageBanner.hidden = true;
  dom.storageBannerMessage.textContent = "";
}

export function renderCharCounters(dom) {
  dom.titleCounter.textContent = `${dom.fields.title.value.length}/${LIMITS.title}`;
  dom.descriptionCounter.textContent = `${dom.fields.description.value.length}/${LIMITS.description}`;
  dom.clearDuePreset.hidden = !dom.fields.dueDate.value;
}

export function getSelectedPriority(dom) {
  const checked = dom.priorityGroup.querySelector('input[name="priority"]:checked');
  return checked ? checked.value : "medium";
}

export function setSelectedPriority(dom, value) {
  const radio = dom.priorityGroup.querySelector(`input[name="priority"][value="${value}"]`);
  if (radio) radio.checked = true;
}

export function populateTaskForm(dom, task, { defaultStatus = "todo", prefillTitle = "" } = {}) {
  dom.taskForm.reset();
  clearFormErrors(dom);

  if (task) {
    dom.taskId.value = task.id;
    dom.fields.title.value = task.title;
    dom.fields.description.value = task.description;
    dom.fields.status.value = task.status;
    setSelectedPriority(dom, task.priority);
    dom.fields.label.value = task.label;
    dom.fields.dueDate.value = task.dueDate;
    dom.taskDialogTitle.textContent = "Edit tugas";
    dom.taskDialogSubtitle.textContent = "Perbarui detail, checklist, status, atau prioritas tugas ini.";
    dom.taskMeta.hidden = false;
    dom.createdAtText.textContent = formatDateTime(task.createdAt);
    dom.updatedAtText.textContent = formatDateTime(task.updatedAt);
    dom.deleteTaskButton.hidden = false;
    dom.submitTaskButton.textContent = "Simpan perubahan";
  } else {
    dom.taskId.value = "";
    dom.fields.title.value = prefillTitle;
    dom.fields.status.value = defaultStatus;
    setSelectedPriority(dom, "medium");
    dom.taskDialogTitle.textContent = "Tugas baru";
    dom.taskDialogSubtitle.textContent = "Tambahkan konteks, prioritas, dan daftar langkah agar pekerjaan mudah dilanjutkan.";
    dom.taskMeta.hidden = true;
    dom.createdAtText.textContent = "-";
    dom.updatedAtText.textContent = "-";
    dom.deleteTaskButton.hidden = true;
    dom.submitTaskButton.textContent = "Buat tugas";
  }

  dom.subtaskDraftInput.value = "";
  renderCharCounters(dom);
}

export function readTaskForm(dom, draftSubtasks = []) {
  return {
    title: dom.fields.title.value,
    description: dom.fields.description.value,
    status: dom.fields.status.value,
    priority: getSelectedPriority(dom),
    label: dom.fields.label.value,
    dueDate: dom.fields.dueDate.value,
    subtasks: draftSubtasks,
  };
}

export function clearFormErrors(dom) {
  Object.entries(dom.fieldErrors).forEach(([field, errorNode]) => {
    errorNode.textContent = "";
    const input = dom.fields[field];
    if (input) {
      input.setAttribute("aria-invalid", "false");
      input.classList.remove("user-invalid-fallback");
      linkFieldError(input, false);
    }
  });
  dom.formError.textContent = "";
  dom.formError.hidden = true;
}

export function showFormErrors(dom, errors) {
  clearFormErrors(dom);

  Object.entries(errors).forEach(([field, message]) => {
    if (field === "form") {
      dom.formError.textContent = message;
      dom.formError.hidden = false;
      return;
    }

    if (dom.fieldErrors[field]) {
      dom.fieldErrors[field].textContent = message;
      const input = dom.fields[field];
      if (input) {
        input.setAttribute("aria-invalid", "true");
        input.classList.add("user-invalid-fallback");
        linkFieldError(input, true);
      }
    }
  });

  const firstField = ["title", "description", "status", "label", "dueDate"].find((field) => errors[field]);
  if (firstField && dom.fields[firstField]) dom.fields[firstField].focus();
  else if (errors.form) dom.formError.focus?.();
}

export function announce(dom, message) {
  if (!message) return;
  if (typeof document.ariaNotify === "function") {
    try {
      document.ariaNotify(message);
      return;
    } catch {
      // Fallback to live region
    }
  }
  dom.srAnnouncer.textContent = "";
  window.setTimeout(() => {
    dom.srAnnouncer.textContent = message;
  }, 40);
}

export function focusTaskTitle(board, taskId) {
  const card = [...board.querySelectorAll(".task-card")].find((item) => item.dataset.taskId === taskId);
  const target = card?.querySelector(".task-title-button");
  if (!target) return false;
  target.focus();
  return true;
}
