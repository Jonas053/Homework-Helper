/* 負責備份資料格式與匯入檢查，避免不完整 JSON 寫進使用者資料。 */
window.AssignmentBackup = (function () {
  const FORMAT_VERSION = 1;

  function isValidDate(value) {
    if (typeof value !== "string") return false;
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    return date.getUTCFullYear() === year
      && date.getUTCMonth() === month - 1
      && date.getUTCDate() === day;
  }

  function validateAssignment(item, index) {
    const row = index + 1;
    if (!item || typeof item !== "object" || Array.isArray(item)) return `第 ${row} 筆作業不是有效物件。`;
    if (typeof item.id !== "string" || item.id.trim() === "" || item.id.length > 200) return `第 ${row} 筆作業缺少有效的 id。`;
    if (typeof item.title !== "string" || item.title.trim() === "" || item.title.length > 100) return `第 ${row} 筆作業的 title 無效。`;
    if (typeof item.course !== "string" || item.course.trim() === "" || item.course.length > 60) return `第 ${row} 筆作業的 course 無效。`;
    if (typeof item.description !== "string" || item.description.length > 1000) return `第 ${row} 筆作業的 description 無效。`;
    if (!isValidDate(item.deadline)) return `第 ${row} 筆作業的 deadline 必須是有效的 YYYY-MM-DD 日期。`;
    if (item.preparationDays !== null
      && (!Number.isInteger(item.preparationDays) || item.preparationDays < 0 || item.preparationDays > 365)) {
      return `第 ${row} 筆作業的 preparationDays 必須是 null 或 0 到 365 的整數。`;
    }
    if (typeof item.completed !== "boolean") return `第 ${row} 筆作業的 completed 必須是布林值。`;
    if (item.completedAt !== null && !isValidDate(item.completedAt)) {
      return `第 ${row} 筆作業的 completedAt 必須是 null 或有效的 YYYY-MM-DD 日期。`;
    }
    return null;
  }

  function validateBackup(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return { valid: false, error: "JSON 最外層必須是備份物件。" };
    }
    if (data.formatVersion !== FORMAT_VERSION) {
      return { valid: false, error: `不支援的備份格式版本，預期版本為 ${FORMAT_VERSION}。` };
    }
    if (!Array.isArray(data.assignments)) {
      return { valid: false, error: "備份中缺少 assignments 作業陣列。" };
    }

    const ids = new Set();
    for (let index = 0; index < data.assignments.length; index += 1) {
      const item = data.assignments[index];
      const error = validateAssignment(item, index);
      if (error) return { valid: false, error };
      if (ids.has(item.id)) return { valid: false, error: `備份中有重複的作業 id：${item.id}` };
      ids.add(item.id);
    }

    return { valid: true, assignments: data.assignments };
  }

  function createBackup(assignments, exportedAt = new Date().toISOString()) {
    return { formatVersion: FORMAT_VERSION, exportedAt, assignments };
  }

  // 合併時只加入新 ID，重複項目保留使用者目前的版本並回報略過數量。
  function mergeAssignments(existingAssignments, importedAssignments) {
    const existingIds = new Set(existingAssignments.map((item) => item.id));
    const additions = importedAssignments.filter((item) => !existingIds.has(item.id));
    return {
      assignments: [...existingAssignments, ...additions],
      addedCount: additions.length,
      skippedCount: importedAssignments.length - additions.length
    };
  }

  return { createBackup, validateBackup, mergeAssignments };
})();
