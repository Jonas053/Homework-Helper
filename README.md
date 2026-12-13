# 課程作業小幫手

以 HTML、CSS、JavaScript、jQuery、LocalStorage 與 Chart.js 製作的個人課程作業管理網站。

## 目前進度

- 第一階段：完成響應式頁面骨架與主頁、作業管理、統計圖表、行事曆的示意版面。
- 第二階段：加入作業資料格式、新增表單與 LocalStorage 保存。
- 第三階段：加入作業編輯、刪除、完成狀態切換與批次刪除。
- 額外調整：近期清單只列出未來一週內的準備期間或截止日期；管理清單每頁顯示 10 筆。
- 第四階段：行事曆可切換月份，依日期顯示準備期間與截止作業。
- 第五階段：以 Chart.js 顯示完成率、課程作業數與每週完成趨勢。
- 第六階段：加入 JSON 備份匯出、格式驗證、合併匯入與確認後覆蓋。
- 後續階段：整體檢查與發布準備。

## 開啟方式

直接以瀏覽器開啟 `index.html`。新增的作業會保存在目前瀏覽器的 LocalStorage。

## 專案結構

- `index.html`：四個主要功能區的頁面結構。
- `css/style.css`：色彩、版面與手機版 RWD 樣式。
- `js/app.js`：導覽切換、作業管理操作與月曆畫面更新。
- `js/storage.js`：以 LocalStorage 讀寫作業資料。
- `js/assignment-utils.js`：準備日期、近期作業範圍與分頁的資料計算。
- `js/statistics.js`：將統計摘要繪製為 Chart.js 圖表。
- `js/data.js`：JSON 備份格式驗證、建立與合併資料。
- `CHANGELOG.md`：以易讀文字記錄每個階段的推進內容。

本專案使用 jQuery 與 Chart.js CDN，因此開啟頁面時需能連上網路才能載入互動程式與圖表套件。
