/* 主程式負責畫面互動；資料讀寫由 storage.js 統一處理。 */
$(function () {
  let assignments = AssignmentStorage.load();
  let editingId = null;
  const $dialog = $("#assignment-dialog");
  const todayText = toLocalDateString(new Date());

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
        $("<input>").attr({ type: "checkbox", "aria-label": `選取${assignment.title}` }).attr("data-select-id", assignment.id)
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
    const upcoming = sorted.filter((item) => !item.completed).slice(0, 5);
    $("#all-assignment-list").empty();
    $("#home-assignment-list").empty();
    sorted.forEach((item) => $("#all-assignment-list").append(makeAssignmentCard(item, true)));
    upcoming.forEach((item) => $("#home-assignment-list").append(makeAssignmentCard(item, false)));

    $("#assignment-empty").prop("hidden", sorted.length > 0);
    $("#home-empty").prop("hidden", upcoming.length > 0);
    $("#bulk-toolbar").prop("hidden", sorted.length === 0);
    $("#assignment-count-label").text(`共 ${sorted.length} 項作業`);
    $("#total-count").html(`${sorted.length} <small>項</small>`);
    $("#pending-count").html(`${assignments.filter((item) => !item.completed).length} <small>項</small>`);
    $("#select-all-assignments").prop("checked", false);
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

  // 頁面切換仍以同一份 HTML 呈現不同功能區。
  $("[data-view]").on("click", function (event) {
    event.preventDefault();
    const viewName = $(this).data("view");
    $(".nav-link").removeClass("is-active");
    $(`.nav-link[data-view='${viewName}']`).addClass("is-active");
    $(".view").removeClass("is-visible").prop("hidden", true);
    $(`#view-${viewName}`).prop("hidden", false).addClass("is-visible");
    window.location.hash = viewName;
  });

  $("[data-action='add']").on("click", () => openForm());
  $("[data-action='close']").on("click", () => $dialog[0].close());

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
      renderAssignments();
    }
  });

  // 批次勾選只作用於作業管理清單。
  $("#all-assignment-list").on("change", "[data-select-id]", function () {
    const allCount = $("#all-assignment-list [data-select-id]").length;
    const checkedCount = $("#all-assignment-list [data-select-id]:checked").length;
    $("#select-all-assignments").prop("checked", allCount > 0 && checkedCount === allCount);
  });
  $("#select-all-assignments").on("change", function () {
    $("#all-assignment-list [data-select-id]").prop("checked", this.checked);
  });
  $("[data-action='bulk-delete']").on("click", function () {
    const selectedIds = $("#all-assignment-list [data-select-id]:checked").map(function () { return this.dataset.selectId; }).get();
    if (selectedIds.length === 0) {
      window.alert("請先勾選要刪除的作業。");
      return;
    }
    if (!window.confirm(`確定刪除選取的 ${selectedIds.length} 項作業嗎？`)) return;
    const selected = new Set(selectedIds);
    saveAssignments(assignments.filter((item) => !selected.has(item.id)));
    renderAssignments();
  });

  $("[data-month]").on("click", () => window.alert("月份切換功能會在行事曆階段加入。"));
  $("#today-label").text(new Intl.DateTimeFormat("zh-TW", {
    year: "numeric", month: "long", day: "numeric", weekday: "long"
  }).format(new Date()));
  renderAssignments();
});
