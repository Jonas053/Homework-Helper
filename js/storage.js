/* 作業資料只透過這個小模組讀寫，方便日後更換或擴充保存方式。 */
window.AssignmentStorage = (function () {
  const STORAGE_KEY = "course-assignment-manager.assignments.v1";

  // 讀取本機 JSON，並確認最外層是作業陣列。
  function load() {
    try {
      const savedData = window.localStorage.getItem(STORAGE_KEY);
      if (!savedData) return [];

      const assignments = JSON.parse(savedData);
      if (!Array.isArray(assignments)) throw new Error("作業資料格式不正確。");
      return assignments;
    } catch (error) {
      console.error("讀取作業資料失敗：", error);
      return [];
    }
  }

  // 每次變更後以 JSON 覆寫保存，重新開啟頁面時即可還原。
  function save(assignments) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(assignments));
  }

  return { load, save };
})();
