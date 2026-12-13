/* 將作業資料轉成 Chart.js 所需格式，並在資料更新時重繪圖表。 */
window.AssignmentCharts = (function () {
  const charts = { completion: null, courses: null, weekly: null };
  const green = "#b7d86b";
  const darkGreen = "#718e3e";
  const pale = "#e9e8e2";
  const ink = "#20211f";

  function clearChart(name) {
    if (charts[name]) {
      charts[name].destroy();
      charts[name] = null;
    }
  }

  function showChartState(canvasId, messageId, hasData, message) {
    const canvas = document.getElementById(canvasId);
    const note = document.getElementById(messageId);
    canvas.hidden = !hasData;
    note.hidden = hasData;
    if (message) note.textContent = message;
  }

  function render(assignments) {
    const summary = AssignmentUtils.getStatistics(assignments);
    document.getElementById("completion-summary").textContent =
      `完成率 ${summary.completionRate}%（${summary.completedCount} / ${summary.totalCount} 項）`;

    const chartLibraryReady = typeof window.Chart === "function";
    showChartState("completion-chart", "completion-empty", chartLibraryReady && summary.totalCount > 0,
      chartLibraryReady ? "新增作業後會顯示完成比例。" : "圖表套件載入失敗，請確認網路連線後重新整理。 ");
    showChartState("course-chart", "course-empty", chartLibraryReady && summary.courseCounts.length > 0,
      chartLibraryReady ? "新增作業後會顯示課程統計。" : "圖表套件載入失敗，請確認網路連線後重新整理。 ");
    const hasWeeklyData = summary.weeklyCompletions.some((week) => week.count > 0);
    showChartState("weekly-chart", "weekly-empty", chartLibraryReady && hasWeeklyData,
      chartLibraryReady ? "最近八週沒有完成紀錄。" : "圖表套件載入失敗，請確認網路連線後重新整理。 ");
    if (!chartLibraryReady) return;

    clearChart("completion");
    clearChart("courses");
    clearChart("weekly");

    if (summary.totalCount > 0) {
      charts.completion = new window.Chart(document.getElementById("completion-chart"), {
        type: "doughnut",
        data: {
          labels: ["已完成", "未完成"],
          datasets: [{ data: [summary.completedCount, summary.pendingCount], backgroundColor: [green, pale], borderColor: "#ffffff", borderWidth: 4 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "68%",
          plugins: { legend: { position: "bottom", labels: { color: ink, usePointStyle: true, padding: 18 } } }
        }
      });

      charts.courses = new window.Chart(document.getElementById("course-chart"), {
        type: "bar",
        data: {
          labels: summary.courseCounts.map((item) => item.course),
          datasets: [{ label: "作業數", data: summary.courseCounts.map((item) => item.count), backgroundColor: darkGreen, borderRadius: 6, maxBarThickness: 28 }]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { beginAtZero: true, ticks: { precision: 0, color: "#858780" }, grid: { color: "#efeee9" } },
            y: { ticks: { color: ink }, grid: { display: false } }
          }
        }
      });
    }

    if (hasWeeklyData) {
      charts.weekly = new window.Chart(document.getElementById("weekly-chart"), {
        type: "line",
        data: {
          labels: summary.weeklyCompletions.map((week) => week.label),
          datasets: [{ label: "完成數", data: summary.weeklyCompletions.map((week) => week.count), borderColor: darkGreen, backgroundColor: green, pointBackgroundColor: green, pointBorderColor: darkGreen, pointRadius: 4, pointHoverRadius: 6, tension: 0.28 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: "#858780", maxRotation: 0, autoSkip: true }, grid: { display: false } },
            y: { beginAtZero: true, ticks: { precision: 0, color: "#858780" }, grid: { color: "#efeee9" } }
          }
        }
      });
    }
  }

  return { render };
})();
