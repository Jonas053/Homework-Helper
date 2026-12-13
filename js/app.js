/* 主程式負責畫面互動；資料存取則交給 storage.js。 */
$(function () {
  let assignments = AssignmentStorage.load();
  const $dialog = $("#assignment-dialog");

  // 導覽連結切換功能區，所有區塊仍共用同一個 HTML 頁面。
  $("[data-view]").on("click", function (event) {
    event.preventDefault();
    const viewName = $(this).data("view");
    $(".nav-link").removeClass("is-active");
    $(`.nav-link[data-view='${viewName}']`).addClass("is-active");
    $(".view").removeClass("is-visible").prop("hidden", true);
    $(`#view-${viewName}`).prop("hidden", false).addClass("is-visible");
    window.location.hash = viewName;
  });

  // 日期欄位以本地年月日建立，避免 UTC 時區換算造成日期偏移。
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

  function makeAssignmentCard(assignment) {
    const $card = $("<article>").addClass("assignment-card");
    const $main = $("<div>").addClass("assignment-card-main");
    // 使用 text() 填入使用者輸入，避免把文字當成 HTML 執行。
    $main.append($("<h3>").text(assignment.title));
    $main.append($("<p>").addClass("assignment-course").text(assignment.course));
    const $details = $("<div>").addClass("assignment-card-details");
    $details.append($("<span>").text(`截止 ${formatDate(assignment.deadline)}`));
    if (assignment.preparationDays !== null) {
      $details.append($("<span>").text(`提前 ${assignment.preparationDays} 天準備`));
    }
    $card.append($main, $details);
    if (assignment.description) {
      $card.append($("<p>").addClass("assignment-description").text(assignment.description));
    }
    return $card;
  }

  function renderAssignments() {
    const sorted = [...assignments].sort((a, b) => a.deadline.localeCompare(b.deadline));
    const upcoming = sorted.filter((item) => !item.completed).slice(0, 5);
    $("#all-assignment-list").empty();
    $("#home-assignment-list").empty();

    sorted.forEach((item) => $("#all-assignment-list").append(makeAssignmentCard(item)));
    upcoming.forEach((item) => $("#home-assignment-list").append(makeAssignmentCard(item)));

    $("#assignment-empty").prop("hidden", sorted.length > 0);
    $("#home-empty").prop("hidden", upcoming.length > 0);
    $("#assignment-count-label").text(`共 ${sorted.length} 項作業`);
    $("#total-count").html(`${sorted.length} <small>項</small>`);
    $("#pending-count").html(`${assignments.filter((item) => !item.completed).length} <small>項</small>`);
  }

  // 點擊新增按鈕時開啟表單，預設日期為今天。
  $("[data-action='add']").on("click", function () {
    $("#assignment-form")[0].reset();
    $("#assignment-form [name='deadline']").val(toLocalDateString(new Date()));
    $("#form-error").prop("hidden", true).text("");
    $dialog[0].showModal();
  });

  $("[data-action='close']").on("click", () => $dialog[0].close());

  // 驗證表單並建立符合資料規格的新作業。
  $("#assignment-form").on("submit", function (event) {
    event.preventDefault();
    const formValues = Object.fromEntries(new FormData(this).entries());
    const preparationDays = formValues.preparationDays === "" ? null : Number(formValues.preparationDays);
    if (!Number.isInteger(preparationDays) && preparationDays !== null) {
      $("#form-error").text("提前準備天數請填寫整數。").prop("hidden", false);
      return;
    }

    const newAssignment = {
      id: window.crypto?.randomUUID ? window.crypto.randomUUID() : `assignment-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title: formValues.title.trim(),
      course: formValues.course.trim(),
      description: formValues.description.trim(),
      deadline: formValues.deadline,
      preparationDays,
      completed: false,
      completedAt: null
    };

    if (!newAssignment.title || !newAssignment.course || !newAssignment.deadline) {
      $("#form-error").text("請填寫作業名稱、課程名稱和截止日期。").prop("hidden", false);
      return;
    }

    try {
      assignments.push(newAssignment);
      AssignmentStorage.save(assignments);
      renderAssignments();
      $dialog[0].close();
    } catch (error) {
      assignments = assignments.filter((item) => item.id !== newAssignment.id);
      $("#form-error").text("無法保存資料，請確認瀏覽器允許本機儲存空間。").prop("hidden", false);
      console.error("保存作業失敗：", error);
    }
  });

  // 月份切換在行事曆階段實作，目前先保留清楚的功能提示。
  $("[data-month]").on("click", () => window.alert("月份切換功能會在行事曆階段加入。"));

  const today = new Intl.DateTimeFormat("zh-TW", {
    year: "numeric", month: "long", day: "numeric", weekday: "long"
  }).format(new Date());
  $("#today-label").text(today);
  renderAssignments();
});
