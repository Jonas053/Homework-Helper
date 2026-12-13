/* 主程式負責畫面互動；資料讀寫由 storage.js 統一處理。 */
$(function () {
  let assignments = AssignmentStorage.load();
  let editingId = null;
  let currentPage = 1;
  const selectedAssignmentIds = new Set();
  const pageSize = 10;
  const $dialog = $("#assignment-dialog");
  const todayText = toLocalDateString(new Date());
  let shownMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  // 將本地日期轉成 YYYY-MM-DD，避免 UTC 時區換算造成日期偏移。
  function toLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function formatDate(dateText) {
    const [year, month, day] = dateText.split("-").map(Number);
    return new Intl.DateTimeFormat("zh-TW", { year: "numeric", month: "numeric", day: "numeric" })
      .format(new Date(year, month - 1, day));
  }

  function saveAssignments(nextAssignments) {
    // 先成功寫入瀏覽器儲存空間，再更新畫面所用的資料。
    AssignmentStorage.save(nextAssignments);
    assignments = nextAssignments;
  }

  function makeAssignmentCard(assignment, allowSelection) {
    const $card = $("<article>").addClass("assignment-card").attr("data-id", assignment.id);
    if (allowSelection) {
      $card.append($("<label>").addClass("assignment-select").append(
        $("<input>").attr({ type: "checkbox", "aria-label": `選取${assignment.title}` })
          .attr("data-select-id", assignment.id).prop("checked", selectedAssignmentIds.has(assignment.id))
      ));
    }

    const $body = $("<div>").addClass("assignment-card-body");
    const $main = $("<div>").addClass("assignment-card-main");
    $main.append($("<h3>").text(assignment.title));
    $main.append($("<p>").addClass("assignment-course").text(assignment.course));
    const $details = $("<div>").addClass("assignment-card-details");
    $details.append($("<span>").text(`截止 ${formatDate(assignment.deadline)}`));
    if (assignment.preparationDays !== null) {
      $details.append($("<span>").text(`提前 ${assignment.preparationDays} 天準備`));
    }
    const isOverdue = !assignment.completed && assignment.deadline < todayText;
    const statusText = assignment.completed ? "已完成" : isOverdue ? "已逾期" : "未完成";
    $details.append($("<span>").addClass(`status-badge ${assignment.completed ? "is-complete" : isOverdue ? "is-overdue" : ""}`).text(statusText));
    $body.append($main, $details);
    if (assignment.description) {
      $body.append($("<p>").addClass("assignment-description").text(assignment.description));
    }

    const $actions = $("<div>").addClass("assignment-actions");
    $actions.append($("<button>").attr({ type: "button", "data-action": "toggle", "data-id": assignment.id })
      .addClass("button button-small button-secondary").text(assignment.completed ? "標記未完成" : "標記完成"));
    $actions.append($("<button>").attr({ type: "button", "data-action": "edit", "data-id": assignment.id })
      .addClass("button button-small button-quiet").text("編輯"));
    $actions.append($("<button>").attr({ type: "button", "data-action": "delete", "data-id": assignment.id })
      .addClass("button button-small button-quiet delete-action").text("刪除"));
    $card.append($body, $actions);
    return $card;
  }

  function renderAssignments() {
    const sorted = [...assignments].sort((a, b) => a.deadline.localeCompare(b.deadline));
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 7);
    const weekEndText = toLocalDateString(weekEnd);
    // 準備期間與未來一週重疊，或截止日期在這週內，都列為近期作業。
    const upcoming = sorted.filter((item) => AssignmentUtils.isUpcoming(item, todayText, weekEndText));

    const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
    currentPage = Math.min(currentPage, totalPages);
    const pageStart = (currentPage - 1) * pageSize;
    const visibleAssignments = AssignmentUtils.getPage(sorted, currentPage, pageSize);
    $("#all-assignment-list").empty();
    $("#home-assignment-list").empty();
    visibleAssignments.forEach((item) => $("#all-assignment-list").append(makeAssignmentCard(item, true)));
    upcoming.forEach((item) => $("#home-assignment-list").append(makeAssignmentCard(item, false)));
    renderPagination(totalPages);

    $("#assignment-empty").prop("hidden", sorted.length > 0);
    $("#home-empty").prop("hidden", upcoming.length > 0);
    $("#bulk-toolbar").prop("hidden", sorted.length === 0);
    $("#assignment-count-label").text(`共 ${sorted.length} 項作業，顯示第 ${sorted.length ? pageStart + 1 : 0}–${Math.min(pageStart + pageSize, sorted.length)} 項`);
    $("#total-count").html(`${sorted.length} <small>項</small>`);
    $("#pending-count").html(`${assignments.filter((item) => !item.completed).length} <small>項</small>`);
    const weeklySummary = AssignmentUtils.getStatistics(assignments).weeklyCompletions;
    $("#weekly-completed-count").html(`${weeklySummary[weeklySummary.length - 1].count} <small>項</small>`);
    const visibleIds = visibleAssignments.map((item) => item.id);
    $("#select-all-assignments").prop("checked", visibleIds.length > 0 && visibleIds.every((id) => selectedAssignmentIds.has(id)));
    $("#selected-count-label").text(`已選取 ${selectedAssignmentIds.size} 項`);
    renderCalendar();
    if ($("#view-statistics").hasClass("is-visible")) AssignmentCharts.render(assignments);
  }

  function makeCalendarEvent(assignment, eventType) {
    const labels = {
      "preparation-start": "開始準備",
      preparation: "準備中",
      deadline: "截止",
      completed: "已完成"
    };
    return $("<button>").attr({
      type: "button", "data-calendar-edit": assignment.id,
      "aria-label": `${labels[eventType]}：${assignment.title}（${assignment.course}）`
    }).addClass(`calendar-event event-${eventType}`).text(`${labels[eventType]} · ${assignment.title}`);
  }

  function getCalendarEvents(dateText) {
    return [...assignments]
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .map((assignment) => ({ assignment, eventType: AssignmentUtils.getCalendarEventType(assignment, dateText) }))
      .filter((event) => event.eventType !== null);
  }

  function renderCalendar() {
    const year = shownMonth.getFullYear();
    const month = shownMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const dayCount = new Date(year, month + 1, 0).getDate();
    const leadingDays = firstDay.getDay();
    const cellCount = Math.ceil((leadingDays + dayCount) / 7) * 7;
    const weekdayNames = ["日", "一", "二", "三", "四", "五", "六"];

    $("#calendar-month").text(`${year} 年 ${month + 1} 月`);
    const $grid = $("#calendar-grid").empty();
    weekdayNames.forEach((weekday) => $grid.append($("<span>").addClass("calendar-weekday").text(weekday)));

    for (let index = 0; index < cellCount; index += 1) {
      const date = new Date(year, month, index - leadingDays + 1);
      const dateText = toLocalDateString(date);
      const isCurrentMonth = date.getMonth() === month;
      const $day = $("<div>").addClass(`calendar-day ${isCurrentMonth ? "" : "muted-day"} ${dateText === todayText ? "is-today" : ""}`);
      $day.append($("<span>").addClass("calendar-day-number").text(date.getDate()));
      const $events = $("<div>").addClass("calendar-day-events");
      getCalendarEvents(dateText).forEach(({ assignment, eventType }) => {
        $events.append(makeCalendarEvent(assignment, eventType));
      });
      $day.append($events);
      $grid.append($day);
    }

    // 手機版使用有作業的日期清單，避免月曆格子過窄而看不清作業名稱。
    const $agenda = $("#calendar-agenda").empty();
    $agenda.prop("hidden", false);
    let agendaCount = 0;
    for (let day = 1; day <= dayCount; day += 1) {
      const dateText = toLocalDateString(new Date(year, month, day));
      const events = getCalendarEvents(dateText);
      if (events.length === 0) continue;
      agendaCount += events.length;
      const $dayRow = $("<section>").addClass("agenda-day");
      $dayRow.append($("<h3>").text(formatDate(dateText)));
      const $eventList = $("<div>").addClass("agenda-events");
      events.forEach(({ assignment, eventType }) => $eventList.append(makeCalendarEvent(assignment, eventType)));
      $dayRow.append($eventList);
      $agenda.append($dayRow);
    }
    if (agendaCount === 0) {
      $agenda.append($("<p>").addClass("agenda-empty").text("這個月目前沒有作業行程。"));
    }
  }

  function renderPagination(totalPages) {
    const $pagination = $("#assignment-pagination").empty();
    $pagination.prop("hidden", totalPages <= 1);
    if (totalPages <= 1) return;

    $pagination.append($("<button>").attr({ type: "button", "data-page": currentPage - 1, disabled: currentPage === 1 })
      .addClass("page-button").text("上一頁"));
    $pagination.append($("<span>").addClass("page-indicator").text(`第 ${currentPage} / ${totalPages} 頁`));
    $pagination.append($("<button>").attr({ type: "button", "data-page": currentPage + 1, disabled: currentPage === totalPages })
      .addClass("page-button").text("下一頁"));
  }

  function openForm(assignment = null) {
    editingId = assignment ? assignment.id : null;
    const form = $("#assignment-form")[0];
    form.reset();
    $("#form-error").prop("hidden", true).text("");
    $("#form-title").text(assignment ? "編輯作業" : "新增作業");
    $("#form-eyebrow").text(assignment ? "EDIT ASSIGNMENT" : "NEW ASSIGNMENT");
    $("#form-submit").text(assignment ? "儲存變更" : "儲存作業");
    if (assignment) {
      $(form.elements.title).val(assignment.title);
      $(form.elements.course).val(assignment.course);
      $(form.elements.deadline).val(assignment.deadline);
      $(form.elements.preparationDays).val(assignment.preparationDays ?? "");
      $(form.elements.description).val(assignment.description);
    } else {
      $(form.elements.deadline).val(toLocalDateString(new Date()));
    }
    $dialog[0].showModal();
  }

  function showDataMessage(message, isError = false) {
    $("#data-message").toggleClass("is-error", isError).text(message).prop("hidden", false);
  }

  // 頁面切換仍以同一份 HTML 呈現不同功能區。
  $("[data-view]").on("click", function (event) {
    event.preventDefault();
    const viewName = $(this).data("view");
    $(".nav-link").removeClass("is-active");
    $(`.nav-link[data-view='${viewName}']`).addClass("is-active");
    $(".view").removeClass("is-visible").prop("hidden", true);
    $(`#view-${viewName}`).prop("hidden", false).addClass("is-visible");
    if (viewName === "statistics") AssignmentCharts.render(assignments);
    window.location.hash = viewName;
  });

  $("[data-action='add']").on("click", () => openForm());
  $("[data-action='close']").on("click", () => $dialog[0].close());

  // 匯出包含格式版本與匯出時間的 JSON 備份檔。
  $("[data-action='export']").on("click", function () {
    const backup = AssignmentBackup.createBackup(assignments);
    const file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `course-assignments-${todayText}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showDataMessage(`已匯出 ${assignments.length} 項作業備份。`);
  });

  // 先完整驗證檔案，再合併或覆蓋；失敗時不會改動現有資料。
  $("#import-file").on("change", async function () {
    const input = this;
    const file = input.files[0];
    if (!file) return;
    showDataMessage("正在讀取並檢查備份檔…");

    try {
      const backup = JSON.parse(await file.text());
      const result = AssignmentBackup.validateBackup(backup);
      if (!result.valid) {
        showDataMessage(`匯入失敗：${result.error}`, true);
        return;
      }

      let nextAssignments;
      if ($("#overwrite-existing").prop("checked")) {
        const accepted = window.confirm(`即將以備份中的 ${result.assignments.length} 項作業，取代目前的 ${assignments.length} 項作業。這個動作無法自動復原，確定要繼續嗎？`);
        if (!accepted) {
          showDataMessage("已取消匯入，現有作業沒有變更。");
          return;
        }
        nextAssignments = result.assignments;
      } else {
        const mergeResult = AssignmentBackup.mergeAssignments(assignments, result.assignments);
        nextAssignments = mergeResult.assignments;
        saveAssignments(nextAssignments);
        currentPage = 1;
        selectedAssignmentIds.clear();
        renderAssignments();
        showDataMessage(`匯入完成：新增 ${mergeResult.addedCount} 項，略過 ${mergeResult.skippedCount} 項重複 ID 作業。`);
        return;
      }

      saveAssignments(nextAssignments);
      currentPage = 1;
      selectedAssignmentIds.clear();
      renderAssignments();
      showDataMessage(`已覆蓋匯入 ${nextAssignments.length} 項作業。`);
    } catch (error) {
      showDataMessage("匯入失敗：檔案不是有效 JSON，或本機儲存空間無法寫入。", true);
      console.error("匯入備份失敗：", error);
    } finally {
      input.value = "";
    }
  });

  // 編輯表單沿用新增表單，保留原 ID、完成狀態與完成日期。
  $("#assignment-form").on("submit", function (event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(this).entries());
    const preparationDays = values.preparationDays === "" ? null : Number(values.preparationDays);
    if (preparationDays !== null && (!Number.isInteger(preparationDays) || preparationDays < 0 || preparationDays > 365)) {
      $("#form-error").text("提前準備天數請填寫 0 到 365 的整數。").prop("hidden", false);
      return;
    }

    const editedFields = {
      title: values.title.trim(), course: values.course.trim(), description: values.description.trim(),
      deadline: values.deadline, preparationDays
    };
    if (!editedFields.title || !editedFields.course || !editedFields.deadline) {
      $("#form-error").text("請填寫作業名稱、課程名稱和截止日期。").prop("hidden", false);
      return;
    }

    const nextAssignments = editingId
      ? assignments.map((item) => item.id === editingId ? { ...item, ...editedFields } : item)
      : [...assignments, {
        id: window.crypto?.randomUUID ? window.crypto.randomUUID() : `assignment-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        ...editedFields, completed: false, completedAt: null
      }];

    try {
      saveAssignments(nextAssignments);
      if (!editingId) {
        const sortedNext = [...nextAssignments].sort((a, b) => a.deadline.localeCompare(b.deadline));
        const newIndex = sortedNext.findIndex((item) => item.id === nextAssignments[nextAssignments.length - 1].id);
        currentPage = Math.floor(newIndex / pageSize) + 1;
      }
      renderAssignments();
      $dialog[0].close();
      editingId = null;
    } catch (error) {
      $("#form-error").text("無法保存資料，請確認瀏覽器允許本機儲存空間。").prop("hidden", false);
      console.error("保存作業失敗：", error);
    }
  });

  // 委派事件給清單容器，重畫作業卡片後按鈕仍能正常操作。
  $("#all-assignment-list, #home-assignment-list").on("click", "[data-action]", function () {
    const assignment = assignments.find((item) => item.id === $(this).data("id"));
    if (!assignment) return;
    const action = $(this).data("action");

    if (action === "edit") openForm(assignment);
    if (action === "toggle") {
      const completed = !assignment.completed;
      const updated = { ...assignment, completed, completedAt: completed ? todayText : null };
      saveAssignments(assignments.map((item) => item.id === assignment.id ? updated : item));
      renderAssignments();
    }
    if (action === "delete" && window.confirm(`確定刪除「${assignment.title}」嗎？`)) {
      saveAssignments(assignments.filter((item) => item.id !== assignment.id));
      selectedAssignmentIds.delete(assignment.id);
      renderAssignments();
    }
  });

  // 批次勾選只作用於作業管理清單。
  $("#all-assignment-list").on("change", "[data-select-id]", function () {
    const id = $(this).attr("data-select-id");
    if (this.checked) selectedAssignmentIds.add(id);
    else selectedAssignmentIds.delete(id);
    const visibleIds = $("#all-assignment-list [data-select-id]").map(function () { return this.dataset.selectId; }).get();
    $("#select-all-assignments").prop("checked", visibleIds.length > 0 && visibleIds.every((visibleId) => selectedAssignmentIds.has(visibleId)));
    $("#selected-count-label").text(`已選取 ${selectedAssignmentIds.size} 項`);
  });
  $("#select-all-assignments").on("change", function () {
    $("#all-assignment-list [data-select-id]").each((_, checkbox) => {
      const id = checkbox.dataset.selectId;
      if (this.checked) selectedAssignmentIds.add(id);
      else selectedAssignmentIds.delete(id);
      checkbox.checked = this.checked;
    });
    $("#selected-count-label").text(`已選取 ${selectedAssignmentIds.size} 項`);
  });
  $("#assignment-pagination").on("click", "[data-page]", function () {
    currentPage = Number($(this).attr("data-page"));
    renderAssignments();
  });
  $("[data-action='bulk-delete']").on("click", function () {
    const selectedIds = [...selectedAssignmentIds];
    if (selectedIds.length === 0) {
      window.alert("請先勾選要刪除的作業。");
      return;
    }
    if (!window.confirm(`確定刪除選取的 ${selectedIds.length} 項作業嗎？`)) return;
    const selected = new Set(selectedIds);
    saveAssignments(assignments.filter((item) => !selected.has(item.id)));
    selectedAssignmentIds.clear();
    renderAssignments();
  });

  $("[data-month]").on("click", function () {
    shownMonth.setMonth(shownMonth.getMonth() + Number($(this).attr("data-month")));
    renderCalendar();
  });
  $("#calendar-grid, #calendar-agenda").on("click", "[data-calendar-edit]", function () {
    const assignment = assignments.find((item) => item.id === $(this).attr("data-calendar-edit"));
    if (assignment) openForm(assignment);
  });
  $("#today-label").text(new Intl.DateTimeFormat("zh-TW", {
    year: "numeric", month: "long", day: "numeric", weekday: "long"
  }).format(new Date()));
  renderAssignments();
});
