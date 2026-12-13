/* 第一階段只負責版面導覽；作業資料功能會在後續階段加入。 */
$(function () {
  // 點選側邊導覽時切換對應區塊，讓單一 HTML 呈現多個功能頁。
  $("[data-view]").on("click", function (event) {
    event.preventDefault();
    const viewName = $(this).data("view");

    $(".nav-link").removeClass("is-active");
    $(`.nav-link[data-view='${viewName}']`).addClass("is-active");
    $(".view").removeClass("is-visible").prop("hidden", true);
    $(`#view-${viewName}`).prop("hidden", false).addClass("is-visible");
    window.location.hash = viewName;
  });

  // 先用目前日期填入頁首，讓介面骨架看起來更完整。
  const today = new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
  }).format(new Date());
  $("#today-label").text(today);

  // 目前新增按鈕只提示下一階段會接上的功能，避免誤以為已儲存資料。
  $("[data-action='add']").on("click", function () {
    window.alert("新增作業表單會在下一階段加入。這個畫面目前是介面示意。 ");
  });

  // 月份按鈕在骨架階段提供操作回饋，正式月份資料會於行事曆階段實作。
  $("[data-month]").on("click", function () {
    window.alert("月份切換功能會在行事曆階段加入。");
  });
});
