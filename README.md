# Solo Leveling: Shadow Awakening (2.5D Pixel-Art Action RPG)

> Tài liệu bàn giao kỹ thuật (Technical Handoff) — tổng hợp kiến trúc, cấu trúc mã nguồn, tiến độ theo từng chương, quy trình xử lý tài nguyên pixel-art và các quy ước kỹ thuật bắt buộc của dự án.

---

## 1. Giới thiệu & Cách chạy dự án

### Tổng quan & Tech Stack
**Solo Leveling: Shadow Awakening** là tựa game **Top-down 2.5D Pixel-Art Action RPG / Dungeon Crawler** lấy cảm hứng từ bộ truyện *Solo Leveling*, theo chân Sung Jin-Woo từ một Thợ săn hạng E yếu nhất nhân loại đến khi thức tỉnh **Hệ Thống (The System)** và từng bước chinh phục các hầm ngục.

- **Engine & Ngôn ngữ:** HTML5 `<canvas>` + Vanilla JavaScript (**ES Modules** thuần, không dùng framework hay bundler).
- **UI / HUD Hệ Thống:** HTML5 + CSS3 thuần (`ui/hud.css`) phủ trực tiếp lên `<canvas>` theo phong cách hologram xanh dương phát sáng của Hệ Thống.
- **Tài nguyên nhân vật:** Sử dụng hệ thống **`HP / MP / EXP`** đồng bộ từ `data/quests.json` (không sử dụng Stamina).
- **Xử lý Asset:** Python 3 + thư viện **Pillow (`PIL`)** trong thư mục `scripts/`.

### Cách chạy Local HTTP Server (`http://127.0.0.1:8080`)
Do game sử dụng ES Modules và `fetch('./data/quests.json')`, cần chạy qua HTTP server thay vì mở trực tiếp bằng `file://`:

- **Cách 1 (Windows nhanh nhất):** Chạy đúp file `run_game.bat` ở thư mục gốc (tự mở trình duyệt tới `http://127.0.0.1:8080` và khởi động `python -m http.server 8080`).
- **Cách 2 (Terminal / Dev không cache):**
  ```powershell
  python -m http.server 8080
  ```
  *(Khi đang tinh chỉnh mã nguồn/sprite, nên chạy HTTP server kèm header `Cache-Control: no-store` hoặc bật Disable Cache trong DevTools để trình duyệt không giữ bản JS/PNG cũ).*

### Danh sách phím điều khiển
*(Đồng bộ theo `src/input.js` và `ui/prologue.js`)*

| Phím / Thao tác | Chức năng | Ghi chú |
| :--- | :--- | :--- |
| `W` `A` `S` `D` | Di chuyển 8 hướng | Chuẩn hóa vector chéo |
| `Space` | Né tránh (Dodge) / Qua hội thoại / Tập luyện (Hít đất, Gập bụng, Squat) | Bất tử `0.25s`, hồi chiêu `2.0s`, không tốn `MP` |
| `Click Trái` / `J` | Tấn công thường (Combo chém dao) | Hướng đánh theo con trỏ chuột |
| `Q` | Trọng kích (`Heavy Slash`) | Kỹ năng chủ động từ menu `[K]` |
| `E` / `F` | Tương tác NPC, Cửa, Cổng, Nhặt vật phẩm rơi | Hiện gợi ý khi lại gần vùng tương tác |
| `1` | Dùng nhanh `Small Health Potion` | Phục hồi HP trực tiếp ngoài chiến đấu/combat |
| `C` | Bật/tắt bảng **Trạng Thái (Status)** | Xem & cộng điểm chỉ số (`STR`, `AGI`, `VIT`, `INT`, `PER`) |
| `I` | Bật/tắt **Kho Đồ (Inventory)** | Giao diện 2 cột: lưới vật phẩm + chi tiết, mở rương, sử dụng/trang bị |
| `K` | Bật/tắt bảng **Kỹ Năng (Skills)** | Theo dõi kỹ năng bị động/chủ động |
| `Esc` | Đóng các bảng UI đang mở | — |
| `F9` | Bật/tắt **Debug Hitbox Overlay** | Hiển thị collider, cổng chuyển khu, vùng che khuất tại Ga Hapjeong |
| `?` | Bỏ qua nhanh mục tiêu **Chạy bộ 10km** | Phím hỗ trợ test Nhiệm vụ Hàng ngày |
| `Ctrl` + `Shift` + `U` | Mở khóa tạm toàn bộ Chương trên màn hình Chọn Thợ Săn | Hoặc gọi `window.unlockAllChapters()` trong Console |

---

## 2. Cấu trúc dự án

```text
game 2/
├── index.html                  # Điểm vào chính, chứa <canvas>, màn Chọn Thợ Săn/Chương và khung HUD/Modal
├── run_game.bat                # Script Windows mở http://127.0.0.1:8080 và chạy python http.server
├── AGENTS.md                   # Quy tắc kiến trúc & kỹ thuật cốt lõi dành cho agent phát triển
├── README.md                   # Tài liệu bàn giao kỹ thuật dự án (file này)
├── data/                       # Nguồn dữ liệu duy nhất (Single Source of Truth)
│   ├── quests.json             # Dữ liệu chuẩn: chỉ số, kỹ năng, vật phẩm, quái/boss, NPC, hội thoại, nhiệm vụ
│   └── story.md                # Game Design Document & Story Bible tổng thể
├── src/                        # Lõi game 2.5D (ES Modules)
│   ├── main.js                 # Vòng lặp chính rAF (dt <= 0.05), điều phối cảnh, chiến đấu, sự kiện và lưu phiên RAM
│   ├── input.js                # Lắng nghe bàn phím (WASD, Space, J/Q/E/F/1/C/I/K/Esc/F9/?) và tọa độ chuột
│   ├── camera.js               # Camera 2D bám mượt nhân vật và kẹp biên bản đồ (căn giữa nếu map nhỏ hơn viewport)
│   ├── dungeon.js              # Bản đồ 2.5D các khu vực (Double Dungeon, Bệnh viện, Đường phố, Hang Goblin, Ga Hapjeong) & DroppedItem
│   ├── player.js               # Thực thể Sung Jin-Woo: di chuyển 8 hướng, va chạm tách trục, dodge, combo chiến đấu, biểu cảm
│   ├── enemy.js                # Quái thường & Tiểu Boss Chương 3: Sói Răng Thép & Sói Đầu Đàn với hoạt ảnh 3 tư thế
│   ├── boss.js                 # Boss Tượng Thần (3 phase, 8 tượng phụ weapon rig) và Boss Rắn Lam Độc Kasaka (24 đốt đa khớp)
│   ├── ally.js                 # Đồng đội Hunter Chương 1 (Leader, Fighter, Healer) kèm AI giữ cự ly, kỹ năng & hoảng loạn
│   ├── penalty.js              # Hầm Ngục Phạt Sa Mạc (2600x2600 seamless), Cát lún, Bão cát, Rết Cát 5 trạng thái trồi/chui cát
│   ├── vfx.js                  # Trình kết xuất hiệu ứng pixel-grid (3x3/4x4 px), vết chém, gợn nước, bụi cát, nổ dây chuyền & damage text
│   ├── inventory.js            # Quản lý túi đồ, số lượng cộng dồn, trang bị vũ khí/giáp và đồng bộ chỉ số từ quests.json
│   ├── questManager.js         # Quản lý vòng đời nhiệm vụ (bắt đầu, hoàn thành từng mục tiêu, chuyển tiếp nhiệm vụ)
│   └── sceneManager.js         # Chuyển cảnh fade/mở mắt, rung màn hình, chớp sát thương & lưu tiến độ Chương (`sl_unlocked_chapter`)
├── ui/                         # Lớp giao diện "Hệ Thống" phủ lên Canvas
│   ├── hud.css                 # Style toàn bộ HUD, thẻ nhân vật/chương, túi đồ 2 cột, bảng trạng thái, cảnh báo & hội thoại
│   ├── hud.js                  # Cập nhật DOM thanh HP/MP/EXP, cấp độ, hồi chiêu Dodge, danh sách nhiệm vụ và thông báo nhấp nháy [I]
│   ├── panels.js               # Bảng [C] Trạng Thái, [I] Kho Đồ 2 cột (Mở Rương/Dùng Chìa Khóa/Trang bị), [K] Kỹ Năng, Daily Training modal
│   ├── dialogue.js             # Hàng đợi hội thoại FIFO (Dialogue Box), System Notification, màn Thất Bại & Thức Tỉnh Hệ Thống
│   └── prologue.js             # Màn hình Chọn Thợ Săn, Chọn Chương Khởi Đầu, nút Đặt lại tiến độ, Hồ sơ Hunter đóng dấu Rank E
├── scripts/                    # 17 script Python (Pillow) xử lý & tách nền sprite/map pixel-art
│   ├── clean_double_dungeon_map.py  # Làm sạch logo góc, tách cửa & tượng Double Dungeon trên double_dungeon_clean.png
│   ├── extract_allies.py       # Tách nền 3 đồng đội Hunter (hunter_leader, hunter_fighter, hunter_healer)
│   ├── extract_chapter3_items.py    # Tách nền system_chest.png và tạo pixel-art sắc nét dungeon_key.png
│   ├── extract_civilians.py    # Cắt sprite sheet civilians_sheet_raw.png (2x4) thành 8 dân thường civ_1..civ_8.png
│   ├── extract_doctor.py       # Tách nền bác sĩ doctor_raw.png -> doctor.png
│   ├── extract_double_dungeon.py    # Tách nền cổng temple_door_open.png và 2 sắc thái Tượng Thần (calm/smile)
│   ├── extract_family.py       # Tách nền em gái Jin-Ah (sister.png) và Mẹ nằm viện (mother_bed.png)
│   ├── extract_goblins.py      # Tách nền Goblin (goblin.png) và Hobgoblin Chief (hobgoblin_chief.png)
│   ├── extract_kasaka_segments.py   # Tách nền 4 mảnh Rắn Kasaka 24 đốt & đồng bộ khớp cổ/canvas 626x534 cho head & head_open
│   ├── extract_new_assets.py   # Tách nền doctor.png (từ doctor_new_raw.png) và Rết Cát desert_worm.png
│   ├── extract_nurse.py        # Tách nền & khử watermark xám cho nurse_raw.jpg -> nurse.png
│   ├── extract_portals.py      # Tách nền Cổng xanh portal_pixel.png và double_dungeon_door.png
│   ├── extract_sprites.py      # Script tách batch sprite ban đầu từ assets/sprites_raw.jpg
│   ├── extract_statue.py       # Tách nền tượng đá phụ temple_statue.png
│   ├── extract_statue_rig.py   # Tách riêng thân tượng (temple_statue_body_nosword.png) và kiếm (temple_statue_sword.png) để xoay 2D rig
│   ├── extract_venom_fang.py   # Tách nền vũ khí kasaka_venom_fang.png từ kasaka_venom_fang_raw.png
│   └── prepare_chapter3_assets.py   # Chuẩn hóa bản đồ Hapjeong (zone1/zone2/boss_room), 3 tư thế Sói & 4 sprite Kasaka legacy
└── assets/                     # Tài nguyên hình ảnh (Maps & Sprites)
    ├── double_dungeon.jpg      # Ảnh tham chiếu Double Dungeon gốc
    ├── sprites_raw.jpg         # Sprite sheet thô ban đầu
    ├── maps/                   # 10 ảnh bản đồ: prologue_bg.jpg, street_bg.jpg, hospital_yard.png, double_dungeon_clean.png, desert_sand_tile.png, desert_penalty.jpg, hapjeong_zone1.png, hapjeong_zone2.png, hapjeong_boss_room.png, double_dungeon.jpg
    └── sprites/                # 87 file (33 file *_raw.* nguồn gốc & 54 file *.png sạch đã tách nền)
```

---

## 3. Tiến độ đã hoàn thiện (theo từng Chương)

### Màn hình Khởi tạo & Chọn Chương Khởi Đầu (Đã hoàn thiện)
- **Chọn Thợ Săn (`ui/prologue.js`, `index.html`):** Thẻ **Sung Jin-Woo (E-Rank)** mở sẵn; 2 thẻ Thợ săn bí ẩn còn lại ở trạng thái khóa để mở rộng sau.
- **Chọn Chương Khởi Đầu (Mở khóa tuần tự):** 3 thẻ chọn nằm giữa thẻ nhân vật và nút `[ BẮT ĐẦU HÀNH TRÌNH ]`:
  - **Chương 1: Hầm Ngục Kép** (mở mặc định).
  - **Chương 2: Thức Tỉnh Hệ Thống** (mở sau khi vượt Chương 1).
  - **Chương 3: Ga Hapjeong** (mở sau khi hoàn thành Chương 2).
- Lưu tiến độ mở khóa vào `localStorage` dưới key `sl_unlocked_chapter`, kèm nút `[ Đặt lại tiến độ ]` và phím tắt Dev `Ctrl + Shift + U` / `window.unlockAllChapters()`.
- Khi chọn nhảy thẳng Chương 2 hoặc Chương 3, game tự đồng bộ loadout trang bị, cấp độ, vị trí spawn và trạng thái nhiệm vụ tương ứng.

### Chương 1 — Mở Đầu & Đền Cartenon (Double Dungeon)
- **Phòng bệnh Gia đình (`FamilyHospitalRoomMap`):** Hoạt cảnh thăm mẹ và em gái Jin-Ah trước khi đi đột kích.
- **Đường phố & Hồ sơ Thợ săn (`StreetPlazaMap`, `ui/prologue.js`):** Cutscene hồ sơ Hunter kèm animation đóng dấu **RANK E** giật mạnh vào thẻ.
- **Quảng trường Cổng & Hang Goblin (`PortalPlazaMap`, `PrologueCaveMap`):** Tương tác Cổng xanh, phối hợp 3 đồng đội Hunter (`src/ally.js`: Leader, Fighter, Healer) chiến đấu với Goblin.
- **Đền Cartenon / Double Dungeon (`Dungeon`, `StatueOfGodBoss`):**
  - Cửa đá khổng lồ phía nam đóng rầm cắt đường lui.
  - **Boss Tượng Thần (3 Phase, không dùng laser):** Phase 1–2 tượng ngồi trên ngai đổi nét mặt `statue_of_god_calm.png` -> `statue_of_god_smile.png`; 8 tượng cận vệ bước khỏi bệ đá, dùng **2D weapon rig** (`temple_statue_body_nosword.png` + `temple_statue_sword.png`) vung đại kiếm theo vùng cảnh báo đỏ hình quạt/tròn; Phase 3 Tượng Thần đứng dậy (`statue_of_god_standing.png`) rời ngai tiến xuống tung đòn kết liễu đưa Jin-Woo về `1 HP` để kích hoạt cảnh **Thức Tỉnh Hệ Thống**.

### Chương 2 — Thức Tỉnh Hệ Thống & Hầm Ngục Phạt
- **Cụm Bệnh viện (`HospitalRoomMap`, `HospitalCorridorMap`, `HospitalYardMap`):** Phòng hồi sức (có Bác sĩ), hành lang bệnh viện (có Y tá) và sân bệnh viện rộng với **8 dân thường (`civ_1`..`civ_8`)** đi dạo.
- **Chuỗi biểu cảm thức tỉnh (`src/player.js`, `src/main.js`):** Khi bảng Hệ Thống bật lên lần đầu ở phòng bệnh -> Nhịp 1 **Hoảng hốt (`!!` đỏ/vàng)** lùi bước ngắn kèm thoại bất ngờ -> Nhịp 2 **Khó hiểu (`??` xanh nhạt)** nghi vấn vì sao người khác không nhìn thấy bảng.
- **Nhiệm vụ Hàng ngày (`Daily Training`):** Hộp nhiệm vụ kèm thanh đếm ngược cảnh báo liên tục từ `01:00` về `00:00` khi chưa hoàn thành bài tập (Hít đất, Gập bụng, Squat, Chạy 10km; hỗ trợ phím `?` để skip chạy bộ khi kiểm thử).
- **Hầm Ngục Phạt Sa Mạc (`src/penalty.js`):**
  - Bản đồ `2600x2600` lát gạch cát đối xứng (`desert_sand_tile.png`) liền mạch, vách đá bao quanh, vùng **Cát lún (Quicksand)** làm chậm và hiệu ứng **Bão cát cuồng nộ** ở phút cuối.
  - **Rết Cát Khổng Lồ (Giant Desert Worm)** với AI **5 trạng thái** chui/trồi khỏi hố cát kèm kỹ thuật **pixel clipping** cắt thân theo miệng hố.
  - Cờ `gameState.hasSeenPenaltyIntro` chỉ giữ trong **RAM phiên chơi** (`false` mặc định, luôn reset về `false` khi F5 hoặc chơi mới), bảo đảm người chơi luôn xem lại cảnh hoảng sợ ở lần bị phạt đầu tiên trong lượt chơi đó.

### Chương 3 — Hầm Ngục Tức Thời: Ga Tàu Hapjeong
- **Luồng mở màn đúng nguyên tác (`src/main.js`, `ui/panels.js`):**
  1. Hoàn thành Nhiệm vụ ngày / Hầm Ngục Phạt -> Hệ Thống thưởng **`Rương Quà Ngẫu Nhiên`** (`item_random_gift_box`) vào Túi đồ; nút `[I]` nhấp nháy xanh dương thu hút mở rương.
  2. Mở Túi đồ `[I]` bấm `[ MỞ RƯƠNG ]` -> nhận **`+50 EXP`** và **`Chìa Khóa Hầm Ngục Tức Thời`** (`item_hapjeong_key`).
  3. Chọn Chìa khóa bấm `[ SỬ DỤNG ]` -> kích hoạt **Cổng xanh** tại cổng nam Sân bệnh viện để bước vào Ga Hapjeong.
- **3 Khu vực 2.5D (`HapjeongSubwayMap`):**
  - `hapjeong_zone1.png` (Sảnh soát vé), `hapjeong_zone2.png` (Sân ga & đường ray vỡ), `hapjeong_boss_room.png` (Phòng Boss ngập nước).
  - Hệ thống collider tường/chướng ngại vật chuẩn hóa `(0.0 -> 1.0)`, cầu thang chuyển tầng, lớp che khuất 2.5D (`occluders`) sau cột bê tông, hiệu ứng gió thổi/đèn đường hầm nhấp nháy, dòng nước chảy & gợn sóng dưới chân, hỗ trợ phím `[F9]` bật Debug Overlay.
- **Tiến trình chiến đấu & RPG:** Combat combo chém + Kỹ năng `Heavy Slash [Q]`, nhận `EXP` lên cấp, cộng điểm `[C]`, quản lý Kho đồ 2 cột `[I]` và xem Kỹ năng `[K]`.
- **Quái & Tiểu Boss (`src/enemy.js`):** Bầy **Sói Răng Thép** và **Tiểu Boss Sói Đầu Đàn** với 3 tư thế đồng bộ (`lycan_wolf.png` -> `lycan_crouch.png` thu mình cảnh báo đỏ -> `lycan_pounce.png` lao vồ).
- **Boss Rắn Lam Độc Kasaka (`KasakaBoss` trong `src/boss.js`):**
  - Kiến trúc **Rắn Đa Đốt Uốn Lượn Vật Lý 24 đốt (`total = 24`)**: `1 Đầu` + `22 đốt Thân` xếp chồng liền khối + `1 Đuôi` gai nhọn uốn sóng hình sin mượt mà (đầu nối ngược hướng thân được xử lý chuẩn góc xoay).
  - **Đầu rắn 2 trạng thái đồng bộ khớp cổ:** Tự động chuyển giữa `kasaka_head.png` (trườn bình thường) và `kasaka_head_open.png` (há ngoác miệng lộ nanh nhỏ giọt nọc độc khi Đớp Lao `lunge`, Phun Độc `spit` và Gầm Rung Chấn `slam`).
  - Vùng đánh yếu tại **Đầu (+20% sát thương)**, thanh máu Boss riêng và chuỗi hiệu ứng **nổ dây chuyền từ Đuôi lên Đầu** khi bị tiêu diệt.
- **Rớt vật phẩm vật lý & Trang bị (`DroppedItem`, `src/dungeon.js`, `src/player.js`):**
  - Tiêu diệt Kasaka rớt **`Nanh Độc Kasaka`** (`item_kasaka_venom_fang`) trực tiếp xuống sàn với cột sáng dọc, hoạt ảnh nhún lơ lửng và hút nam châm khi lại gần (`[E]/[F]` hoặc chạm nhặt).
  - Trang bị trong `[I]` kích hoạt nội tại gây **`Tê liệt`** (khựng tốc độ di chuyển/hành động quái) và **`Xuất huyết`** (rút máu theo giây).

---

## 4. Hệ thống Asset & Quy ước xử lý ảnh

### Quy ước đặt tên
- **Ảnh nguồn (chưa tách nền):** Luôn giữ hậu tố `_raw` (`*_raw.png` hoặc `*_raw.jpg`) trong `assets/sprites/` để có thể chạy lại script bất cứ lúc nào.
- **Ảnh sạch dùng trong game:** Bỏ hậu tố `_raw`, lưu dạng `*.png` nền trong suốt (`alpha = 0`).

### Quy trình chuẩn bằng Python Pillow (`scripts/`)
1. **Khử watermark / góc thừa:** Xóa vùng góc dưới bên phải (thường `12%–14%` kích thước ảnh) về nền trắng tinh nếu ảnh AI sinh ra có ngôi sao/logo mờ.
2. **Flood-fill tách nền từ 4 góc / 4 biên:** Tách sạch nền trắng hoặc xám nhạt ngoài viền thành `alpha = 0` mà không làm thủng chi tiết sáng bên trong sprite (riêng `extract_kasaka_segments.py` xử lý thêm các hốc trắng kẹp giữa dải nọc độc xanh lơ ở hàm há miệng).
3. **Cắt gọn & giữ độ sắc nét Pixel-Art:** Trim sát bounding box hoặc căn chỉnh canvas thống nhất; khi cần đổi tỷ lệ luôn dùng `Image.NEAREST` để giữ nguyên viền pixel đen sắc nét, không bị nhòe alpha.
4. **Đồng bộ điểm neo khớp nối (Pivot Alignment):** Các biến thể cùng bộ phận (ví dụ `kasaka_head.png` và `kasaka_head_open.png`) được chuẩn hóa chung kích thước `626x534` và neo trùng tâm mắt / khớp cổ phía mép trái để khi chuyển sprite tấn công không bị giật hoặc lệch thân.
5. **Sinh sprite pixel-art lập trình (ngoại lệ):** Khi thiếu file nguồn cho vật phẩm nhỏ, `scripts/extract_chapter3_items.py` tự vẽ pixel-art `assets/sprites/dungeon_key.png` kết hợp cùng `system_chest.png` tách từ `system_chest_raw.png`.

---

## 5. Quy ước kỹ thuật bắt buộc (AI Handoff Rules)

1. **Tắt khử răng cưa Pixel-Art:** Luôn giữ `ctx.imageSmoothingEnabled = false` khi vẽ tile bản đồ, sprite nhân vật, quái, boss và vật phẩm.
2. **Giới hạn Delta Time:** Luôn kẹp `dt = Math.min(rawDt, 0.05)` trong `src/main.js` để tránh xuyên tường khi tụt FPS hoặc đổi tab trình duyệt.
3. **Va chạm tách trục X / Y:** Giải quyết va chạm theo trục X và trục Y độc lập để nhân vật trượt êm dọc mép tường và chướng ngại vật 2.5D.
4. **Y-Sorting & Che khuất 2.5D:** Mọi thực thể (Player, NPC, Quái, từng đốt Boss Kasaka, Vật phẩm rơi) và khối `occluders` phải được sắp xếp theo tọa độ đáy chân (`baseY` / `footY`) trước khi render để đứng đúng trước/sau cột và thân rắn.
5. **Tọa độ địa hình chuẩn hóa `(0.0 -> 1.0)`:** Toàn bộ vùng chặn, cổng chuyển cảnh, cầu thang và khối che khuất của bản đồ Hapjeong định nghĩa theo tỷ lệ chuẩn hóa của ảnh map (dễ kiểm tra trực quan qua phím `F9`).
6. **Phân tách trạng thái RAM vs `localStorage`:**
   - Trạng thái cảnh cắt trong một lượt chơi như `gameState.hasSeenPenaltyIntro` **chỉ lưu trên RAM** (mặc định `false`, reset về `false` khi F5 hoặc bắt đầu hành trình mới) — **không** lưu vào `localStorage`.
   - Chỉ tiến độ mở khóa chương (`sl_unlocked_chapter`) được lưu bền vững trong `localStorage`.
7. **Single Source of Truth & Hệ tài nguyên:** Mọi chỉ số, tên nhiệm vụ, mô tả vật phẩm, lời thoại và thông báo hệ thống đọc từ `data/quests.json`; dùng thống nhất **`HP / MP / EXP`** (tuyệt đối không thêm Stamina) và bảo đảm Console trình duyệt sạch lỗi.

---

## 6. Kế hoạch tiếp theo (Roadmap) & Ghi chú tồn đọng

Các hạng mục đã có khung dữ liệu hoặc tài nguyên nền nhưng **chưa triển khai gameplay**:
- **Chương 4 — Đột kích Hầm Ngục (`quest_dungeon_raid` trong `data/quests.json`):** Thiết kế bản đồ Cổng hạng C, tuyến hội thoại đội đột kích của Hwang Dong-Suk / Yoo Jin-Ho và cơ chế sinh tồn/giao tranh trong hang nhện.
- **Chương 5 — Nhiệm vụ Chuyển Chức (`quest_job_change` trong `data/quests.json`):** Xây dựng lâu đài/điện thờ thử thách và trận đấu Boss **Hiệp Sĩ Đỏ Igris**.
- **Hệ thống Trích Xuất Bóng Tối (`ARISE`) & Triệu hồi Quân đoàn Bóng tối:** Hiện đã có sẵn cấu trúc `shadow_units` (`shadow_igris`) trong `data/quests.json` cùng **9 sprite bóng tối đã tách nền** trong `assets/sprites/` (`igris.png`, `beru.png`, `tank.png`, `iron.png`, `tusk.png`, `kaisel.png`, `bellion.png`, `greed.png`, `jima.png`), sẵn sàng tích hợp AI đồng minh bóng tối khi vào Chương 5+.
- **Mở khóa 2 thẻ Thợ săn bí ẩn còn lại:** Bổ sung nhân vật có thể chơi hoặc chế độ chơi mới ở màn hình Chọn Thợ Săn.
- **Âm thanh (SFX / BGM) & Hoàn thiện cân bằng:** Hiện game chưa tích hợp hệ thống Web Audio / nhạc nền và hiệu ứng âm thanh đòn đánh, bước chân, thông báo Hệ Thống; đồng thời cần kiểm thử hồi quy end-to-end toàn bộ chuỗi Chương 1 -> Chương 3 sau các bản vá gần nhất.
