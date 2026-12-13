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

  // 回傳作業在指定日期的行事曆狀態；完成後只保留截止日事件。
  function getCalendarEventType(assignment, dateText) {
    if (assignment.completed) {
      return assignment.deadline === dateText ? "completed" : null;
    }
    if (assignment.preparationDays > 0) {
      const startDate = getPreparationStartDate(assignment.deadline, assignment.preparationDays);
      if (dateText === startDate) return "preparation-start";
      if (dateText === assignment.deadline) return "deadline";
      if (dateText > startDate && dateText < assignment.deadline) return "preparation";
      return null;
    }
    return assignment.deadline === dateText ? "deadline" : null;
  }

  // 計算三張圖表共用的摘要；每週統計依週一至週日分週。
  function getStatistics(assignments, referenceDate = new Date(), weekCount = 8) {
    const completed = assignments.filter((item) => item.completed);
    const currentWeekStart = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    const daysSinceMonday = (currentWeekStart.getDay() + 6) % 7;
    currentWeekStart.setDate(currentWeekStart.getDate() - daysSinceMonday);

    const weeklyCompletions = [];
    for (let offset = weekCount - 1; offset >= 0; offset -= 1) {
      const start = new Date(currentWeekStart);
      start.setDate(start.getDate() - offset * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      const startText = toLocalDateString(start);
      const endText = toLocalDateString(end);
      const completedCount = completed.filter((item) => item.completedAt
        && item.completedAt >= startText && item.completedAt <= endText).length;
      weeklyCompletions.push({
        label: `${start.getMonth() + 1}/${start.getDate()}–${end.getMonth() + 1}/${end.getDate()}`,
        count: completedCount
      });
    }

    const courseCounts = Object.entries(assignments.reduce((counts, item) => {
      const course = item.course.trim() || "未指定課程";
      counts[course] = (counts[course] || 0) + 1;
      return counts;
    }, {})).map(([course, count]) => ({ course, count }))
      .sort((a, b) => b.count - a.count || a.course.localeCompare(b.course, "zh-TW"));

    return {
      totalCount: assignments.length,
      completedCount: completed.length,
      pendingCount: assignments.length - completed.length,
      completionRate: assignments.length === 0 ? 0 : Math.round(completed.length / assignments.length * 100),
      courseCounts,
      weeklyCompletions
    };
  }

  return { getPreparationStartDate, isUpcoming, getPage, getCalendarEventType, getStatistics };
})();
