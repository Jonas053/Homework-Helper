/* 純資料計算工具不依賴畫面，方便逐步理解和檢查日期與分頁規則。 */
window.AssignmentUtils = (function () {
  function toLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // 取得準備開始日；未設定準備天數時，只以截止日期作為單日事件。
  function getPreparationStartDate(deadline, preparationDays) {
    const [year, month, day] = deadline.split("-").map(Number);
    const startDate = new Date(year, month - 1, day);
    startDate.setDate(startDate.getDate() - (preparationDays || 0));
    return toLocalDateString(startDate);
  }

  // 近期作業是未完成、未逾期，且準備期間與未來七天有重疊的作業。
  function isUpcoming(assignment, today, weekEnd) {
    return !assignment.completed
      && assignment.deadline >= today
      && getPreparationStartDate(assignment.deadline, assignment.preparationDays) <= weekEnd;
  }

  function getPage(items, page, pageSize) {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }

  return { getPreparationStartDate, isUpcoming, getPage };
})();
