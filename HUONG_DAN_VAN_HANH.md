# 🪢 HƯỚNG DẪN VẬN HÀNH — KÉO CO ĐẠI CHIẾN 2 PHE (TIKTOK LIVE)

---

## 1. Cấu trúc file chính
* `CHAY_GAME.bat` — **Nháy đúp để mở game** (chạy Server ở cổng `3001`, tự mở cửa sổ Game Kéo Co 9:16 + Bảng Điều Khiển).
* `.env` — Lưu cổng (`PORT=3001`) và **EulerStream API Key**.
* `settings.json` — Lưu cấu hình kết nối TikTok, âm thanh, giọng đọc và luật chơi Kéo Co.
* `server.js` — Máy chủ Node.js kết nối TikTok Live, lọc tên nhạy cảm, proxy avatar (`/api/avatar-proxy`), giọng đọc Tiếng Việt (`/api/tts`) và WebSocket đồng bộ thời gian thực.
* `tug.js` — Toàn bộ logic trò chơi Kéo Co 2 phe (chọn đội, tính lực kéo, hiệp đấu, giây cuối nhân hệ số, ăn mừng, tự reset hiệp mới, test nhanh).
* `public/index.html` + `public/style.css` + `public/game.js` — Màn hình game Kéo Co 2D khổ 9:16 (Canvas + HUD + bảng Top 3 mỗi đội + hố bùn + pháo giấy).
* `public/control.html` + `public/control.js` — Bảng điều khiển streamer.
* `public/audio.js` — Nhạc nền (7 bản), hiệu ứng SFX và giọng đọc TTS Tiếng Việt (4 giọng).

---

## 2. Cách chạy & test thử
1. Nháy đúp `CHAY_GAME.bat`.
2. Trên **Bảng Điều Khiển** (`http://127.0.0.1:3001/control.html`):
   * Nhập **ID kênh TikTok đang Live** (không gồm `@`) và bấm **Kết nối**.
   * Dùng mục **3. Test nhanh** để thử vào đội, comment, tặng quà nhỏ/lớn, thả tim, follow, mưa quà hoặc **🔊 Nghe thử giọng đọc** ở mục 4.
   * Dùng các nút **Cho đội 1/2 thắng**, **Đội 1/2 +50/+200**, **Hiệp mới** hoặc **Xóa đội & tỷ số** để điều khiển trận đấu trực tiếp.

---

## 3. Nhúng lên TikTok LIVE Studio / OBS
* URL Browser Source: **`http://127.0.0.1:3001/index.html`**
* Kích thước: **Rộng `1080` × Cao `1920` (9:16)**
* Đổi cổng nếu cần trong file `.env` (`PORT=3001`).

---

## 4. Luật chơi mặc định (tùy chỉnh trong mục 4 Bảng Điều Khiển)
* **Chọn phe bằng comment:**
  * Đội 1 (🔥 ĐỎ): bình luận `1`, `đỏ`, `do`, `red`
  * Đội 2 (🌊 XANH): bình luận `2`, `xanh`, `blue`
  * Có thể đặt thêm **Quà riêng cho từng đội** (tên quà TikTok, ví dụ `Rose`).
* **Tính lực kéo:**
  * Quà tặng = `số xu × Lực kéo / 1 xu` (mặc định `×5`).
  * Comment của thành viên đã chọn đội: `+1` lực kéo (chống spam `3s`).
  * Thả tim: đủ `30` tim cộng `+3` lực kéo cho đội.
  * Follow: `+3` lực kéo.
  * Người chưa chọn đội mà tặng quà / thả tim / follow sẽ tự xếp vào **đội đang thua** (nếu bật).
* **Thắng hiệp & Giây cuối:**
  * Đội kéo đủ **`500`** lực lệch (kéo đối thủ xuống hố bùn) hoặc dẫn trước khi hết `180s` sẽ thắng hiệp.
  * **`30` giây cuối**: mọi lực kéo được **`×2`**.
  * Nếu hết giờ mà hòa sẽ thêm **15 giây hiệp phụ**.
  * Ăn mừng `8s` rồi tự động sang hiệp mới (quà/điểm gửi trong lúc ăn mừng được cộng dồn vào đầu hiệp sau).
