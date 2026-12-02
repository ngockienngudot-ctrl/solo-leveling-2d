# AGENTS.md — Solo Leveling: Shadow Awakening (2D)

## 1. Tổng quan & Công nghệ
- **Thể loại:** Top-down 2D Action RPG / Dungeon Crawler.
- **Công nghệ lõi:** HTML5 Canvas + Vanilla JavaScript (ES Modules, không framework/bundler ở giai đoạn MVP).
- **Giao diện (UI/HUD):** HTML/CSS thuần phủ lên trên `<canvas>`, lấy cảm hứng từ giao diện **Hệ Thống** (nền tối bán trong suốt, viền xanh dương phát sáng, chữ trắng, điểm nhấn xanh/tím/đỏ).
- **Vận hành:** Chạy qua local HTTP server để hỗ trợ `fetch('/data/quests.json')` và ES Modules.

## 2. Cấu trúc thư mục
- `/data` — Nguồn dữ liệu duy nhất (Single Source of Truth) cho cốt truyện, nhiệm vụ, chỉ số nhân vật, quái vật, boss và vật phẩm:
  - `data/story.md`: Game Design Document & Story Bible.
  - `data/quests.json`: Dữ liệu JSON chuẩn cho game. Không hardcode dữ liệu quest/chỉ số mở đầu trong code nếu đã có trong JSON.
- `/ui` — Giao diện "Hệ Thống" phủ lên Canvas:
  - `ui/hud.css`: Style cho HUD (thanh HP, Stamina, cấp độ, hộp thông báo nhiệm vụ, trạng thái hồi chiêu).
  - `ui/hud.js`: Module render và cập nhật DOM HUD từ trạng thái game và `/data/quests.json`.
- `/src` — Lõi game 2D:
  - `src/main.js`: Khởi tạo dữ liệu, vòng lặp `requestAnimationFrame`, giới hạn `dt <= 0.05` giây.
  - `src/input.js`: Lắng nghe bàn phím (WASD, Space) và tọa độ chuột.
  - `src/dungeon.js`: Dữ liệu bản đồ tile, render sàn/tường/vật thể và hiệu ứng ánh sáng hầm ngục.
  - `src/player.js`: Thực thể người chơi (di chuyển 8 hướng, xoay theo chuột, Dash/Dodge + Stamina + cooldown, va chạm AABB/circle-tile).
  - `src/camera.js`: Camera 2D bám mượt theo nhân vật và kẹp trong biên bản đồ.

## 3. Quy tắc kỹ thuật bắt buộc
1. **Chặn Delta Time (`dt`):** Luôn giới hạn `dt = Math.min(rawDt, 0.05)` trong vòng lặp chính để tránh nhân vật đi xuyên tường khi người chơi chuyển tab hoặc trình duyệt khựng.
2. **Va chạm tách trục:** Giải quyết va chạm theo trục X và trục Y độc lập để nhân vật trượt mượt dọc theo tường khi di chuyển chéo.
3. **Đồng bộ dữ liệu `/data`:** Mọi tên nhiệm vụ, mô tả, mục tiêu, chỉ số gốc của Sung Jin-Woo (`char_sung_jinwoo`) và thông số kỹ năng (`skill_dodge`) phải đọc từ `data/quests.json`.
4. **Không lỗi Console:** Mọi module phải chạy sạch trên trình duyệt hiện đại mà không có lỗi runtime hay failed network request.
5. **Mở rộng theo giai đoạn:** Giữ các module độc lập, không nhồi logic combat/AI/inventory của các giai đoạn sau vào Giai đoạn 1 khi chưa được yêu cầu.
