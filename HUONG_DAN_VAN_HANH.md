# 🍉 HƯỚNG DẪN VẬN HÀNH — GAME 3D QUẤN DÂY THUN DƯA HẤU (TIKTOK LIVE)

Thư mục dự án: `D:\UNG DUNG\GAME LIVETREAM TIKTOK\GAME Quấn Dây Thun Dưa Hấu`

---

## 1. Cấu trúc file
* `CHAY_GAME.bat` — **Nháy đúp để mở game** (chạy Server ở cổng `3001`, tự mở cửa sổ Game 3D 9:16 + Bảng Điều Khiển).
* `.env` — Lưu cổng (`PORT=3001`) và **EulerStream API Key** (đã copy sẵn từ game trước).
* `settings.json` — Lưu cấu hình luật chơi, mốc nổ, tốc độ nhân vật, âm thanh, và bảng quy đổi quà tặng.
* `server.js` — Máy chủ Node.js kết nối TikTok Live, proxy giọng đọc Tiếng Việt (`/api/tts`), serve Three.js local (chạy mượt offline).
* `public/index.html` + `public/style.css` + `public/game.js` + `public/audio.js` — Game 3D Three.js hoàn chỉnh (vật lý bóp eo dưa hấu bảo toàn thể tích, nhân vật núp tường run run, nổ tung văng dơ mặt, khép màn đỏ 2s reset, nhạc nền + SFX + TTS).
* `public/control.html` + `public/control.js` — Bảng Điều Khiển Streamer đồng bộ giao diện với *Game Nghệ thuật Đan Dây*.

---

## 2. Cách chạy & test thử
1. Nháy đúp `CHAY_GAME.bat`.
2. Trên **Bảng Điều Khiển** (`http://127.0.0.1:3001/control.html`):
   * Bấm thử các nút ở **mục 2 (Test nhanh)**: `Comment (+1)`, `Hoa Hồng (+5)`, `Tay Tim (+20)`, `Quà VIP (+100)`, `Cứu Dưa (-20)`, hoặc `Test Giọng Đọc`.
   * Dùng nút **`+200 thun` / `+500 thun`** để xem trái dưa **móp eo theo vật lý**, phồng 2 đầu, nứt đỏ, xì nước và nhân vật **sợ sệt run run sau bức tường**.
   * Bấm **`💥 Kích NỔ ngay!`** để xem nhân vật chạy không kịp bị dưa văng dơ hết mặt → màn đỏ khép lại 2s → thay dưa mới!

---

## 3. Nhúng lên TikTok LIVE Studio / OBS
* URL Browser Source: **`http://127.0.0.1:3001/index.html`**
* Kích thước: **Rộng `1080` × Cao `1920` (9:16)**
* Chỉnh cổng nếu cần trong file `.env` (`PORT=3001`).

---

## 4. Tùy chỉnh luật quà tặng
Trong **Bảng Điều Khiển → mục 3**, bạn tự sửa trực tiếp:
* **Số dây thun để nổ dưa** (mặc định `1000`).
* **Bảng quy đổi xu → số dây thun** (`+5`, `+15`, `+40`, `+75`, `+100`...). Có thể nhập **số âm** (ví dụ `-20`) để làm quà "cứu dưa".
* **Tốc độ nhân vật**, **thời gian núp sau tường**, **thời gian khép màn đỏ** (`2s`).
* Bật/tắt & chỉnh âm lượng **Nhạc nền**, **SFX dây & nổ**, **Giọng đọc Tiếng Việt**.
