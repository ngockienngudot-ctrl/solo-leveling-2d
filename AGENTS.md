# AGENTS.md — Solo Leveling: Shadow Awakening (2D)

## 1. Tổng quan & Công nghệ
- **Thể loại:** Top-down 2D Action RPG / Dungeon Crawler.
- **Công nghệ lõi:** HTML5 Canvas + Vanilla JavaScript (ES Modules, không framework/bundler ở giai đoạn MVP).
- **Giao diện (UI/HUD):** HTML/CSS thuần phủ lên trên `<canvas>`, lấy cảm hứng từ giao diện **Hệ Thống** (nền tối bán trong suốt, viền xanh dương phát sáng, chữ trắng, điểm nhấn xanh/tím/đỏ).
- **Tài nguyên nhân vật:** Sử dụng hệ thống **HP / MP / EXP** (không dùng Stamina) đồng bộ hoàn toàn với `data/quests.json` và `data/story.md`.
- **Vận hành:** Chạy qua local HTTP server để hỗ trợ `fetch('/data/quests.json')` và ES Modules.

## 2. Cấu trúc thư mục
- `/data` — Nguồn dữ liệu duy nhất (Single Source of Truth) cho cốt truyện, nhiệm vụ, chỉ số nhân vật, quái vật, boss và vật phẩm:
  - `data/story.md`: Game Design Document & Story Bible.
  - `data/quests.json`: Dữ liệu JSON chuẩn cho game. Mọi chỉ số, nhiệm vụ, lời thoại, NPC và thông báo hệ thống đều phải đọc từ file này, không hardcode trong code.
- `/ui` — Giao diện "Hệ Thống" phủ lên Canvas:
  - `ui/hud.css`: Style cho HUD (thanh HP, MP, EXP, cấp độ, hộp thông báo nhiệm vụ, trạng thái hồi chiêu, thông báo hệ thống và khung hội thoại).
  - `ui/hud.js`: Module render và cập nhật DOM HUD từ trạng thái game và `/data/quests.json`.
  - `ui/dialogue.js`: Module hiển thị System Notification (`system_messages`) và Dialogue Box (`dialogues`, `npcs`) từ `/data/quests.json`.
- `/src` — Lõi game 2D:
  - `src/main.js`: Khởi tạo dữ liệu, vòng lặp `requestAnimationFrame`, giới hạn `dt <= 0.05` giây.
  - `src/input.js`: Lắng nghe bàn phím (WASD, Space) và tọa độ chuột.
  - `src/dungeon.js`: Dữ liệu bản đồ tile, render sàn/tường/vật thể và hiệu ứng ánh sáng hầm ngục.
  - `src/player.js`: Thực thể người chơi (di chuyển 8 hướng, lật sprite theo chuột, Dodge/Né tránh bất tử `0.25s` + cooldown `2.0s` không tốn MP, va chạm AABB/circle-tile).
  - `src/camera.js`: Camera 2D bám mượt theo nhân vật và kẹp trong biên bản đồ.

## 3. Quy tắc kỹ thuật bắt buộc
1. **Chặn Delta Time (`dt`):** Luôn giới hạn `dt = Math.min(rawDt, 0.05)` trong vòng lặp chính để tránh nhân vật đi xuyên tường khi người chơi chuyển tab hoặc trình duyệt khựng.
2. **Va chạm tách trục:** Giải quyết va chạm theo trục X và trục Y độc lập để nhân vật trượt mượt dọc theo tường khi di chuyển chéo.
3. **Đồng bộ dữ liệu `/data`:** Mọi tên nhiệm vụ, mô tả, mục tiêu, chỉ số gốc của Sung Jin-Woo (`char_sung_jinwoo`), kỹ năng (`skill_dodge`), công thức EXP (`game_settings.exp_formula`), hội thoại và thông báo hệ thống phải đọc từ `data/quests.json` làm nguồn duy nhất.
4. **Không lỗi Console:** Mọi module phải chạy sạch trên trình duyệt hiện đại mà không có lỗi runtime hay failed network request.
5. **Mở rộng theo giai đoạn:** Giữ các module độc lập, không nhồi logic combat/AI/inventory của các giai đoạn sau vào khi chưa được yêu cầu.
