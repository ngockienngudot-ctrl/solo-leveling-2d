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
| `W` `A` `S` `D` / `Phím Mũi Tên` | Di chuyển 8 hướng | Chuẩn hóa vector chéo, xoay hướng nhìn/đánh thuần bàn phím |
| `J` | Tấn công thường (nhấn hoặc giữ để tung combo 3 nhịp) | Thuần bàn phím + hỗ trợ tự động khóa mục tiêu tầm gần (`Soft Melee Auto-Aim`) |
| `Space` | Né tránh (Dodge) / Qua hội thoại / Tập luyện (Hít đất, Gập bụng, Squat) | Bất tử `0.25s`, hồi chiêu `2.0s`, không tốn `MP` |
| `Q` | Trọng kích (`Heavy Slash`) | Kỹ năng chủ động kèm khóa mục tiêu tầm gần |
| `U` | Đột kích (`Dash Strike`) | Lao chém tốc độ cao `1080 px/s` + VFX `moves/dash-strike` (`12 MP`, hồi `6s`; mở từ Chương 4+) |
| `E` / `F` | Tương tác NPC, Cửa, Cổng, Nhặt vật phẩm rơi | Hiện gợi ý khi lại gần vùng tương tác |
| `1` | Dùng nhanh `Small Health Potion` | Phục hồi HP trực tiếp ngoài chiến đấu/combat |
| `Tab` | Thu gọn / Mở rộng bảng **Nhiệm vụ** (`#quest-panel`) | Mặc định thu gọn thành thanh 1 dòng, chớp sáng xanh khi có cập nhật |
| `C` | Bật/tắt bảng **Trạng Thái (Status)** | Xem & cộng điểm chỉ số (`STR`, `AGI`, `VIT`, `INT`, `PER`) |
| `I` | Bật/tắt **Kho Đồ (Inventory)** | Giao diện 2 cột: lưới vật phẩm + chi tiết, mở rương, sử dụng/trang bị |
| `K` | Bật/tắt bảng **Kỹ Năng (Skills)** | Theo dõi kỹ năng bị động/chủ động |
| `Esc` | Đóng các bảng UI đang mở | — |
| `F9` | Bật/tắt **Debug Hitbox Overlay** | Hiển thị collider, cổng chuyển khu, vùng che khuất tại Ga Hapjeong & 4 bản đồ Chương 4 |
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
│   ├── input.js                # Lắng nghe bàn phím thuần 2 tay (`WASD`/Mũi tên, `[J]` giữ/nhấn, `Space`, `Q/U/E/F/1/C/I/K/Tab/Esc/F9/?`)
│   ├── camera.js               # Camera 2D bám mượt nhân vật và kẹp biên bản đồ (căn giữa nếu map nhỏ hơn viewport)
│   ├── dungeon.js              # Bản đồ 2.5D các khu vực (Double Dungeon kèm 4 ngọn lửa bàn thờ xanh, Bệnh viện, Đường phố, Hang Goblin `PrologueCaveMap`, Hành lang Đền Cartenon `TempleCorridorMap`, Ga Hapjeong, 4 cảnh Chương 4 `Chapter4Map`, Quán Cà Phê Seoul `SeoulCafeMap`, Cổng Lâu Đài Quỷ `DemonCastleMap`) & DroppedItem
│   ├── player.js               # Thực thể Sung Jin-Woo: di chuyển 8 hướng bàn phím, Soft Melee Auto-Aim (`[J]`/`[Q]`/`[U]` Đột kích), tư thế ngồi ghế, biến hình dịch chuyển warp & trói tơ nhện
│   ├── enemy.js                # Quái & PvP: Goblin Hang Động, Sói Răng Thép / Sói Đầu Đàn (Ch.3), Nhện Hang / Nhện Độc Tinh Thể & Hwang Dong-Suk + 4 đàn em PvP (Ch.4)
│   ├── boss.js                 # Boss Tượng Thần (Ch.1 — Tượng Đá chống dồn cục & ưu tiên đuổi NPC Pha 1–2, tách Pha 3 lùi về Tế Đàn & đứng dậy), Boss Rắn Kasaka 24 đốt (Ch.3), Boss Nhện Độc Khổng Lồ (Ch.4) và Boss Cerberus Hạng S 2 giai đoạn (Ch.5)
│   ├── ally.js                 # Tổ đội 7 người chibi Ch.1 (`AllyTeam`: Song Chi-Yul, Kim Sang-Shik, Lee Joo-Hee + 3 thợ săn phụ `raid_hunter_1/2/3`, chia 2 cánh Hang Goblin & AI né tượng) và Tổ đội đột kích Cổng Cấp C Ch.4 (`Chapter4RaidTeam` — Hwang, Jin-Ho & 4 đàn em)
│   ├── penalty.js              # Hầm Ngục Phạt Sa Mạc (2600x2600 seamless), Cát lún, Bão cát, Rết Cát 5 trạng thái trồi/chui cát
│   ├── vfx.js                  # Trình kết xuất VFX pixel-grid + `VfxSpritePlayer` (`Game-effect-main`, `ui/quest-complete`, `moves/dash-strike`, `scifi/warp-out`/`warp-in` không actor mẫu, `fire/candle`, `fire/torch`, `fire/campfire` & `fire/fire-tornado` & `fire/brazier` [flameOnly], `fire/fire-breath`, `fire/fireball`, `fire/fire-ring`, `arcane/portal` [xanh/lục/tím/đỏ]) & `showEmote`
│   ├── inventory.js            # Quản lý túi đồ, số lượng cộng dồn, trang bị vũ khí / giáp / phụ kiện (`accessory`) và đồng bộ chỉ số thật từ quests.json
│   ├── questManager.js         # Quản lý vòng đời nhiệm vụ (bắt đầu, hoàn thành từng mục tiêu, chuyển tiếp nhiệm vụ)
│   └── sceneManager.js         # Chuyển cảnh fade/mở mắt/`transitions/slash-wipe`, hiệu ứng xé lệch khung hình (`applySpatialWarpEffect`), rung màn hình & lưu tiến độ 5 Chương / cờ truyện `sl_story_flags`
├── ui/                         # Lớp giao diện "Hệ Thống" phủ lên Canvas
│   ├── hud.css                 # Style HUD tối giản, lưới 5 thẻ chọn Chương, thanh kỹ năng tới 5 ô icon pixel (thêm `[U]` ở Ch.4+; cast pulse + cooldown ready flash), thanh nhiệm vụ thu gọn & boss bar trên cùng
│   ├── hud.js                  # Cập nhật DOM thanh HP/MP/EXP, thanh Boss, các ô kỹ năng pixel (`triggerSkillCast`), bảng nhiệm vụ thu gọn `[Tab]` và thông báo nhấp nháy `[I]`
│   ├── panels.js               # Bảng [C] Trạng Thái (hiển thị thưởng chỉ số trang bị STR/AGI/SEN & Tốc độ chạy), [I] Kho Đồ 2 cột (Mở Rương/Dùng Chìa Khóa/Trang bị Phụ kiện), [K] Kỹ Năng, Daily Training modal
│   ├── dialogue.js             # Hàng đợi hội thoại FIFO (Dialogue Box), System Notification, màn Thất Bại & Thức Tỉnh Hệ Thống
│   └── prologue.js             # Màn hình Chọn Thợ Săn, Chọn Chương Khởi Đầu, nút Đặt lại tiến độ, Hồ sơ Hunter đóng dấu Rank E
├── scripts/                    # 23 script Python (Pillow) xử lý & tách nền sprite/map/icon pixel-art
│   ├── clean_double_dungeon_map.py  # Làm sạch logo góc, tách cửa & tượng Double Dungeon trên double_dungeon_clean.png
│   ├── extract_allies.py       # Tách nền 3 đồng đội Hunter legacy (hunter_leader, hunter_fighter, hunter_healer)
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
│   ├── prepare_ch1_ch5_cast.py # Xóa góc logo 15%x15%, flood-fill nền trắng & chuẩn hóa kích thước khớp `jinwoo.png` cho `song_chiyul.png`, `lee_joohee.png`, `kim_sangshik.png` và `prisoner_hunter.png`
│   ├── prepare_ch1_extra_hunters.py # Tách nền, xóa góc logo & đồng bộ tỷ lệ chibi cho 3 thợ săn phụ Chương 1 (`raid_hunter_1/2/3.png`)
│   ├── prepare_chapter1_upgrade.py  # Khử 100% ngôi sao Gemini (inverse alpha) trên `ch1_goblin_cave.png` & `ch1_temple_corridor.png`, tách nền `goblin_warrior.png`
│   ├── prepare_chapter3_assets.py   # Chuẩn hóa bản đồ Hapjeong (zone1/zone2/boss_room), 3 tư thế Sói & 4 sprite Kasaka legacy
│   ├── prepare_chapter4_assets.py   # Xóa 100% ngôi sao Gemini trên 4 bản đồ Ch.4, tách nền `cave_in_rocks.png` + 7 sprite & đồng bộ 3 tư thế Boss Nhện (284x272)
│   ├── prepare_chapter5_cerberus.py # Vá mượt xóa ngôi sao Gemini trên 2 bản đồ Ch.5 (`seoul_cafe_meeting.png`, `demon_castle_entrance.png`) & tách nền 6 sprite (`cerberus_boss.png`, `demon_castle_key.png`, `gatekeeper_necklace.png`, `cafe_barista.png`, `cafe_customer_1/2.png`)
│   └── prepare_skill_icons.py       # Vá mượt góc dưới phải xóa 100% logo ngôi sao trên 5 icon chiêu thức (`skill_attack/dash/slash/charge/potion.png`)
├── Game-effect-main/           # Kho thư viện 244 hiệu ứng VFX pixel-art (pixelfx) phục vụ nổ bom, `ui/quest-complete`, `moves/dash-strike`, `scifi/warp-out`/`warp-in`, `fire/brazier`, `fire-breath`, `fire-ring`, `slash-wipe`, `arcane/portal`, đòn chém, sấm sét
│   ├── src/core/               # Lõi dựng frame pixel & hiệu ứng (`fx.js`, `painter.js`, `particles.js`, `sim.js`...)
│   └── src/fx/                 # 21 danh mục hiệu ứng ES Modules (`ui/`, `scifi/`, `arcane/`, `transitions/`, `moves/`, `holy/`, `lightning/`, `explosions/`, `melee/`, `nature/`...)
└── assets/                     # Tài nguyên hình ảnh (Maps, Sprites & Icons)
    ├── double_dungeon.jpg      # Ảnh tham chiếu Double Dungeon gốc
    ├── sprites_raw.jpg         # Sprite sheet thô ban đầu
    ├── icons/                  # 10 file (5 ảnh *_raw.png nguồn & 5 icon kỹ năng sạch `skill_attack/dash/slash/charge/potion.png`)
    ├── maps/                   # 16 ảnh bản đồ (Ch.1–4 + 2 bản đồ Ch.5: `seoul_cafe_meeting.png`, `demon_castle_entrance.png`)
    └── sprites/                # 115+ file (50+ file *_raw.* nguồn gốc & 75+ file *.png sạch đã tách nền, gồm Ch.5: `cerberus_boss.png`, `demon_castle_key.png`, `gatekeeper_necklace.png`, `cafe_barista.png`, `cafe_customer_1/2.png`)
```

---

## 3. Tiến độ đã hoàn thiện (theo từng Chương)

### Màn hình Khởi tạo & Chọn Chương Khởi Đầu (Đã hoàn thiện)
- **Chọn Thợ Săn (`ui/prologue.js`, `index.html`):** Thẻ **Sung Jin-Woo (E-Rank)** mở sẵn; 2 thẻ Thợ săn bí ẩn còn lại ở trạng thái khóa để mở rộng sau.
- **Chọn Chương Khởi Đầu (Mở khóa tuần tự):** 5 thẻ chọn nằm giữa thẻ nhân vật và nút `[ BẮT ĐẦU HÀNH TRÌNH ]`:
  - **Chương 1: Hầm Ngục Kép** (mở mặc định).
  - **Chương 2: Thức Tỉnh Hệ Thống** (mở sau khi vượt Chương 1).
  - **Chương 3: Ga Hapjeong** (mở sau khi hoàn thành Chương 2).
  - **Chương 4: Hang Nhện Cấp C** (mở sau khi hoàn thành Chương 3).
  - **Chương 5: Lâu Đài Quỷ** (mở sau khi hoàn thành Chương 4).
- Lưu tiến độ mở khóa vào `localStorage` dưới key `sl_unlocked_chapter`, kèm nút `[ Đặt lại tiến độ ]` và phím tắt Dev `Ctrl + Shift + U` / `window.unlockAllChapters()`.
- Khi chọn nhảy thẳng Chương 2–5, game tự đồng bộ loadout trang bị, cấp độ, chỉ số cơ bản, vị trí spawn và trạng thái nhiệm vụ tương ứng.

### Chương 1 — Mở Đầu & Đền Cartenon (Double Dungeon)
- **Phòng bệnh Gia đình (`FamilyHospitalRoomMap`):** Hoạt cảnh thăm mẹ và em gái Jin-Ah trước khi đi đột kích.
- **Đường phố, Hồ sơ Thợ săn & Quảng trường Cổng (`StreetPlazaMap`, `PortalPlazaMap`, `ui/prologue.js`):** Cutscene hồ sơ Hunter kèm đóng dấu **RANK E**, quy tụ **đầy đủ đội hình 7 người chibi đồng bộ** (`Jin-Woo`, `Song Chi-Yul`, `Lee Joo-Hee`, `Kim Sang-Shik` + 3 thợ săn phụ `raid_hunter_1/2/3.png` — xóa hoàn toàn sprite lệch tông cũ).
- **Hang Động Goblin — Chia 2 Cánh & Tập Hợp 7 Người (`PrologueCaveMap`, `src/ally.js`):** Bước vào `ch1_goblin_cave.png` (2.5D chuẩn hóa `(0.0 -> 1.0)`, hỗ trợ `[F9]` Debug Overlay, 4 đuốc tường `fire/torch`, 3 vũng nước), **Song Chi-Yul** chỉ huy 3 thợ săn phụ chạy sang nhánh phải để giữ trận chiến gọn **4 người cốt lõi** trước 6 **Goblin Hang Động** (`goblin_warrior.png`: Phản Công gồng đỏ `0.35s`, đẩy lùi, vây đánh & nhảy né; **Lee Joo-Hee** tự chạy lại hồi máu khi Jin-Woo `< 75% HP`). Hạ sạch Goblin xong, 3 thợ săn phụ quay lại hội quân đủ **7 người**, bật biểu cảm `THINK` (`?!`) thắc mắc tại sao Cổng vẫn chưa đóng và bỏ phiếu mở đường hầm bí mật `[E]`.
- **Hành Lang Gạch Đá Đền Cartenon (`TempleCorridorMap`):** Cả **7 người** cùng tiến dọc hành lang `ch1_temple_corridor.png` tối om (`0.94`, cả 7 hiện `SWEAT`); khi bước vượt `ny < 0.74`, hệ thống khóa ngắn `1.2s` kích hoạt **Vụt Sáng Liên Hoàn Domino** (8 nến `fire/candle` #015 + 6 đuốc mỗi `0.22s`), đồng loạt bật `SHOCK` (`!!`) trước Cánh Cửa Đá Khổng Lồ để nhấn `[E]` bước vào Double Dungeon.
- **Đền Cartenon / Double Dungeon (`Dungeon`, `StatueOfGodBoss`):**
  - Cửa đá nam đóng rầm cắt đường lui; cả **7 người** thăm dò phiến đá và tập hợp thành vòng cung quanh **Tế Đàn** (`THINK`) trước khi đánh thức boss.
  - **AI Tượng Đá Chống Dồn Cục & Ưu Tiên Đuổi NPC (`src/boss.js`, `src/ally.js`):** Pha 1–2 tượng ngồi đổi nét `calm -> smile`; 8 tượng cận vệ dùng **2D weapon rig** với tách giãn **3 lượt (`minSep = 118px`)** tản đều không dồn cục, **ưu tiên truy đuổi toàn bộ dàn NPC (không chủ động đuổi Jin-Woo)**. Dàn NPC chủ động né hướng tượng với `SHOCK`/`SWEAT`: **3 thợ săn phụ (`raid_hunter_1/2/3`)** lần lượt gục ngã trong Pha 2, còn **3 nhân vật cốt lõi** sống sót (Song Chi-Yul chỉ bị thương cánh tay).
  - **Chuyển Pha 2 -> Pha 3 (Lùi về Tế Đàn & 3 Người Thoát Ra):** Kết thúc Pha 2, **4 người sống sót cuối cùng** lùi dần vào vòng tròn Tế Đàn trung tâm trong khi dàn Tượng Đá khép vòng vây -> 4 ngọn lửa xanh bùng sáng & cửa nam hé mở -> **Kim Sang-Shik** chạy trốn trước, tiếp đến **Song Chi-Yul** dìu **Lee Joo-Hee** thoát cửa nam khi Jin-Woo (`CALM`) ở lại -> cửa đóng sầm -> Tượng Thần đứng dậy (`statue_of_god_standing.png`) đánh Jin-Woo về `1 HP` -> **Thức Tỉnh Hệ Thống** & ghi nhận `cartenonSurvivors` vào `sl_story_flags`.

### Chương 2 — Thức Tỉnh Hệ Thống & Hầm Ngục Phạt
- **Cụm Bệnh viện (`HospitalRoomMap`, `HospitalCorridorMap`, `HospitalYardMap`):** Phòng hồi sức (có Bác sĩ), hành lang bệnh viện (có Y tá) và sân bệnh viện rộng với **8 dân thường (`civ_1`..`civ_8`)** đi dạo.
- **Chuỗi biểu cảm thức tỉnh (`src/player.js`, `src/main.js`):** Khi bảng Hệ Thống bật lên lần đầu ở phòng bệnh -> Nhịp 1 **Hoảng hốt (`!!` đỏ/vàng)** lùi bước ngắn kèm thoại bất ngờ -> Nhịp 2 **Khó hiểu (`??` xanh nhạt)** nghi vấn vì sao người khác không nhìn thấy bảng.
- **Nhiệm vụ Hàng ngày (`Daily Training`):** Hộp nhiệm vụ kèm thanh đếm ngược cảnh báo liên tục từ `01:00` về `00:00` khi chưa hoàn thành bài tập (Hít đất, Gập bụng, Squat, Chạy 10km; hỗ trợ phím `?` để skip chạy bộ khi kiểm thử).
- **Hầm Ngục Phạt Sa Mạc (`src/penalty.js`):**
  - Bản đồ `2600x2600` lát gạch cát đối xứng (`desert_sand_tile.png`) liền mạch, vách đá bao quanh, vùng **Cát lún (Quicksand)** làm chậm và hiệu ứng **Bão cát cuồng nộ** ở phút cuối.
  - **Rết Cát Khổng Lồ (Giant Desert Worm)** với AI **5 trạng thái** chui/trồi khỏi hố cát kèm kỹ thuật **pixel clipping** cắt thân theo miệng hố.
  - Cờ `gameState.hasSeenPenaltyIntro` chỉ giữ trong **RAM phiên chơi** (`false` mặc định, luôn reset về `false` khi F5 hoặc chơi mới), bảo đảm người chơi luôn xem lại cảnh hoảng sợ ở lần bị phạt đầu tiên trong lượt chơi đó.

### Chương 3 — Hầm Ngục Tức Thời: Ga Tàu Hapjeong
- **Đồng bộ `Game-effect-main` cho Chương 1–3:**
  - Chuyển cảnh hầm ngục, lên cấp & dịch chuyển Phạt: `transitions/slash-wipe` khi vào Đền Cartenon / Ga Hapjeong / Hầm Tinh Thể / Phòng Boss; `holy/holy-pillar` khi `LEVEL UP!`; `arcane/portal` cho cổng dịch chuyển; `scifi/warp-out` (#081) & `scifi/warp-in` (#080) đã bổ sung cờ `noActor: true` loại bỏ hoàn toàn nhân vật thử nghiệm của PixelFX Studio để chỉ giữ cột sáng/vòng năng lượng/quét scanline bao quanh sprite thật của Sung Jin-Woo; `fire/candle` (#015) & `fire/torch` (`flameOnly: true`) cho hệ thống nến và đuốc Chương 1.
  - Chiến đấu Ch.1–3: `holy/smite`, `holy/holy-pillar`, `lightning/lightning-strike`, `nature/earth-spike`, `moves/earth-stomp` và `heavy_cleave` cho Tượng Thần & dàn Tượng Cận Vệ; `dark_explosion` khi dịch chuyển Hầm Ngục Phạt + `nature/earth-spike` + `dirt_explosion` cho Rết Cát; `moves/dash-strike` cho Trảm Kích `[Q]` của Jin-Woo; `claw_swipe` + `hit_spark` cho Sói Răng Thép; `moves/ground-pound`, `acid_splash`, `toxic_puddle` & `dark_explosion` cho Boss Rắn Kasaka.
- **Bảng Nhiệm Vụ Thu Gọn (`#quest-panel.collapsed`):** Trên toàn bộ Chương 1–4, bảng `[ HỆ THỐNG — NHIỆM VỤ ]` mặc định thu gọn thành thanh 1 dòng hiện mục tiêu đang kích hoạt, bấm chuột hoặc phím `Tab` để mở rộng/thu gọn và tự chớp sáng viền xanh khi có tiến độ mới.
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

### Chương 4 — Đột Kích Cổng Cấp C: Hang Nhện Tinh Thể (Hướng A — Bám sát nguyên tác)
- **Tích hợp `Game-effect-main` (`VfxSpritePlayer` trong `src/vfx.js`) & Kỹ năng `[U] Đột kích`:**
  - Kích hoạt kỹ năng **`[U] Đột kích`** (`skill_dash_strike` — icon `skill_charge.png`, `12 MP`, hồi `6s`) tại Chương 4+ với cơ chế lướt chém `1080 px/s` + tự động chọn mục tiêu tầm `260px`, tách riêng lớp vệt chém & va chạm từ **`moves/dash-strike` (#002)** (bỏ diễn viên mẫu/hình nộm gỗ).
  - Tích hợp `VfxSpritePlayer` dựng frame từ `Game-effect-main/src/fx/` giữ sắc nét pixel (`imageSmoothingEnabled = false`) cho combo chém/Trảm Kích `[Q]`/hit-impact/lướt `[Space]` của Jin-Woo, kỹ năng tổ đội PvP, quái/Boss Nhện và **2 phân cảnh kích nổ bom** (`big_explosion` + `dirt_explosion`).
  - Xây dựng `showEmote(entity, type, duration)` (dùng chung tại `src/vfx.js` & `src/sceneManager.js`) với đủ 8 loại bong bóng cảm xúc bật nảy/rung: `SHOCK` (`!!`), `ANGRY` (`#`), `CALM` (`...`), `THINK` (`?!`), `SWEAT` (giọt mồ hôi), `PHONE` (biểu tượng điện thoại rung + `"Reng... Reng..."`), `CELEBRATE` (`★ !!` + confetti sao) và `HAPPY` (`★`).
- **Mạch chuyển tiếp Chương 3 → Chương 4 đúng nguyên tác (`returnToHospitalYardAfterChapter3`):** Sau khi qua Cổng Thoát Xanh cuối Ga Hapjeong, Jin-Woo quay lại **Sân Bệnh Viện (`hospital_yard`)** ngay trước cổng sắt lúc Cổng Không Gian đã đóng lại (`[ HẦM NGỤC TỨC THỜI ĐÃ ĐÓNG LẠI ]`), đọc độc thoại nội tâm xuất viện rồi mới chuyển cảnh về căn hộ.
- **4 Bản đồ 2.5D liên hoàn chuẩn hóa `(0.0 -> 1.0)` (`Chapter4Map`, hỗ trợ `[F9]` Debug Overlay):**
  1. **Cảnh 1 — Căn hộ nhà Jin-Woo (`jinwoo_apartment.png`):** Tái sử dụng sprite `sister.png` Chương 1 (`45px`) với Jin-Woo `renderScale = 1.15` (~`53px`) đứng cao hơn em gái **Sung Jin-Ah** rõ rệt; chặn cứng collider cánh cửa gỗ đáy dưới, đặt vùng `[E]` ra cửa ngay trên tấm thảm xanh kèm mũi tên pixel xanh nhấp nhô (không hộp vàng); `[E]` Trò chuyện (`SHOCK` trên Jin-Ah) & ăn cơm hồi 100% HP/MP -> đổ chuông **điện thoại reo ngoài đời thật** (`playPhoneRingSound()` + bong bóng `PHONE`, hộp thoại `[ CUỘC GỌI ĐẾN — MÔI GIỚI ĐỘT KÍCH ]` thù lao 2 triệu won, không dùng khung thông báo Hệ Thống) -> mở cửa ra Công trường.
  2. **Cảnh 2 — Công trường hoàng hôn (`construction_site_gate.png`):** Collider 2.5D cho giàn giáo, hàng rào, đống đất/cát/gạch, máy trộn bê tông, ống cống; gỡ `foregroundZones` chắn cổng để Cổng Hầm Ngục Cấp C (`arcane/portal` tím) và Jin-Woo hiển thị trọn vẹn 100% không bị cắt, nhãn cổng nằm gọn bên trên; thêm hiệu ứng ánh nước hoàng hôn lấp lánh, gợn sóng & tiếng nước nhẹ khi lội qua 2 vũng nước trung tâm; hoạt cảnh chào hỏi nhóm **Hwang Dong-Suk** (`hwang_dongsuk.png`, `CALM` khinh thường) & **Yoo Jin-Ho** (`yoo_jinho.png`, `SWEAT` lúng túng) cùng 4 đàn em.
  3. **Cảnh 3 — Đường Hầm Tinh Thể (`crystal_cave_tunnel.png`):** Chặn 30% đáy + che khuất 2.5D 70% thân trên 2 cột đá lớn; Cổng sang Phòng Boss dùng `arcane/portal` xanh đưa vào Y-sort lùi vào lòng sàn hang sạch che khuất (`renderPortalLabels` vẽ nhãn trên cùng); cả đội 6 người (`Chapter4RaidTeam`) cùng chiến đấu tiêu diệt 5 **Nhện Hang Cận Chiến** và 3 **Nhện Độc Tinh Thể**.
  4. **Cảnh 4 — Phòng Boss Hang Tinh Thể (`spider_boss_room.png`):**
     - **Phản bội & Nổ Bom #1:** Hwang dẫn 4 đàn em chạy thoát rồi kích nổ bom phá sập cửa hầm — hiển thị sprite `assets/sprites/cave_in_rocks.png` (`280x197`, tách nền sắc nét) che kín 100% vòm cửa phía nam kèm collider cứng; Jin-Ho đứng bên trong sàn đá phía trên đống đá (`SHOCK` -> `ANGRY` quát lớn), Jin-Woo (`CALM`) trấn tĩnh trước khi Boss Nhện tỉnh giấc.
     - **Boss Nhện Độc Khổng Lồ (`SpiderBoss` trong `src/boss.js`):** Quy mô ~3.8x Jin-Woo với 3 tư thế đồng bộ đáy `284x272`, 4 chiêu thức: Nhảy Vồ Đập Sàn (tách bóng đổ parabol + `ground_slam`), Cào Bổ 2 nhịp (`claw_swipe` + tàn ảnh), Phun 3 Tơ Trói (-65% tốc độ 1.5s, nhấn `[Space]` cắt tơ `"CẮT TƠ!"`) xen 3 Axit (`acid_splash` + vũng `toxic_puddle`), và gọi thêm 3 Nhện con dưới 55% HP.
     - **Nghi ngờ "Kẻ Mạo Cấp" -> Nổ Bom #2 -> Nhiệm Vụ Khẩn Cấp PvP -> Ăn Mừng Chiến Thắng:** Sau khi hạ Boss (lên cấp với `holy_pillar` & nhận `Tinh Thể Ma Thuật Cấp C`), Jin-Ho hiện `SHOCK` -> `THINK` (`?!`) nghi Jin-Woo là *"Kẻ Mạo Cấp"* -> Nhóm Hwang kích nổ bom phá đá quay lại, cả 5 tên đứng thành vòng cung gọn bên trong sàn đấu trường đồng loạt giật lùi kèm `SHOCK` (`!!`) rồi lộ sát ý -> Hệ Thống bật **Nhiệm Vụ Khẩn Cấp** đấu PvP với **Hwang Dong-Suk** và 4 đàn em -> Chiến thắng: **Yoo Jin-Ho (`jinho_celebrate`)** chạy lại cạnh Jin-Woo, bật **hoạt ảnh nhảy nhót ăn mừng** kèm pháo lấp lánh (`spawnCelebrationSparkles`) và biểu cảm `CELEBRATE`/`HAPPY` trong suốt thời gian trò chuyện trước khi bước qua Cổng Thoát Cấp C (`arcane/portal` xanh lá).

### Chương 5 — Thẩm Vấn Công Trường, Quán Cà Phê Seoul & Cổng Lâu Đài Quỷ (`Boss Cerberus Hạng S`)
- **Cảnh 1 — Thẩm vấn tại Công trường (`chapter5_interrogation`, `construction_site_gate.png`):** Ngay sau khi rời Cổng Hạng C (cổng đã đóng), **2 Thanh tra Bộ phận Giám sát Hiệp Hội Thợ Săn** bước tới chất vấn vụ 8 thợ săn nhóm Hwang Dong-Suk thiệt mạng; **Yoo Jin-Ho** đứng ra che chắn bằng bộ trang bị bố mua cho -> 2 Thanh tra ghi nhận rồi đi khuất -> Jin-Ho hẹn Jin-Woo ra quán cà phê gần đó nói chuyện riêng.
- **Cảnh 2 — Quán Cà Phê Seoul sống động (`SeoulCafeMap` — `seoul_cafe_meeting.png`, `1360x765`):**
  - Đầy đủ collider 2.5D (quầy pha chế, bồn cây, vách kính, dãy bàn ghế) và `foregroundZones` mép quầy / mép bàn tinh gọn (chỉ che nhẹ ~15% bàn chân dưới gầm bàn, tuyệt đối không che tựa lưng ghế cắt mất thân nhân vật).
  - Dàn NPC vận hành tự nhiên: **Thu ngân** đứng quầy (`[E]` hỏi thăm), **Nhân viên pha chế** đi tuần dọc sảnh quán, **5 Khách hàng** (`cafe_customer_1/2.png`) ngồi nguyên vẹn ở các bàn kèm khói cà phê bốc lên, và **Yoo Jin-Ho** ngồi chờ ở phía phải băng ghế sofa Booth 1.
  - **Cơ chế Ngồi Sofa 2.5D Thoáng Trọn Thân & Đề nghị 30 Tỷ Won:** Nhấn `[E]` gần Booth 1 -> Jin-Woo ngồi xuống nửa trái cùng băng ghế sofa nâu quay mặt sang phải đối diện **Yoo Jin-Ho** (nhìn rõ 100% đầu, vai và thân áo cả hai) -> thoại thỏa thuận dọn **19 Cổng Hạng C** đổi tòa nhà **30 tỷ Won** kèm `SHOCK`/`CALM` -> đứng dậy mượt ra lối đi trống bên trái bàn không kẹt collider -> nhận **`Chìa Khóa Hạng S: Lâu Đài Quỷ`** (`demon_castle_key.png`) kèm hy vọng điều chế **Thánh Thủy Sự Sống** cho mẹ -> mở `[I]` kích hoạt **Cổng Đỏ** (`arcane/portal` tông đỏ-hồng) tại cửa quán.
- **Cảnh 3 — Đấu Trường Cổng Lâu Đài Quỷ (`DemonCastleMap` — `demon_castle_entrance.png`, `1360x765`):**
  - Sân đá nứt dung nham với collider tường thành/chậu lửa đá, **5 ngọn lửa chậu đá** dùng `fire/campfire` chế độ `flameOnly: true` (lọc bỏ hoàn toàn củi, than & dải sáng sàn) cháy gọn trong miệng chậu, tàn lửa bay ngang & ánh sáng đỏ dung nham.
  - **Boss Hạng S `CerberusBoss` (`cerberus_run_sheet.png?v=18`, `drawHeight: 188`, `radius: 58`):** Sprite sheet chạy 4 frame thật căn đáy chuẩn (bỏ hẳn nhún nhảy lò cò) với bóng elip bám sát 4 chân; nhảy rơi chạm sàn xong mới bật cảnh báo đỏ; nội suy vận tốc mượt + va chạm trượt tường `X/Y` + rình rập `PROWL` (`9–13 FPS`, phát bụi đá ở frame tiếp đất) -> gồng `frame 3` rung nhẹ -> lao vồ `frame 0 -> 1` kèm 3 tàn ảnh đỏ-cam; vùng cảnh báo Dark Fantasy Pixel Magic (`stomp_windup`, `lunge_windup`, `breath_windup`) + vết cháy dấu `X` nứt dung nham sắc nét ở Phase 2 Cuồng Nộ, tự động kiểm tra ngưỡng & chết ngay ở `0 HP`.
- **Rớt & Trang Bị Phụ Kiện Thật (`Vòng Cổ Người Gác Cổng Địa Ngục`):** Hạ Cerberus nổ `ui/quest-complete`, nhận `+1100 EXP`, `Chìa Khóa Vào Lâu Đài Quỷ` và rơi vật lý **`Vòng Cổ Người Gác Cổng Địa Ngục`** (`gatekeeper_necklace.png`) -> Nhặt `[E]`, mở Kho đồ `[I]` bấm **`[ TRANG BỊ ]`** (`accessory` slot) cộng thẳng **+20 AGI (tăng Tốc độ chạy)**, **+20 SEN (tăng Tỷ lệ chí mạng)** và **+30 HP Tối Đa** hiển thị xanh lá trong `[C]`.
- **Rút lui & Móc nối Chương 6:** Quan sát Cánh Cổng Lâu Đài Quỷ (`THINK`/`SWEAT`), rút lui qua Cổng Thoát Xanh (`ui/quest-complete`) kèm tin nhắn triệu tập Cổng Hạng D của **Thanh tra Kang Tae-Shik**.

---

## 4. Hệ thống Asset & Quy ước xử lý ảnh

### Quy ước đặt tên
- **Ảnh nguồn (chưa tách nền):** Luôn giữ hậu tố `_raw` (`*_raw.png` hoặc `*_raw.jpg`) trong `assets/sprites/` để có thể chạy lại script bất cứ lúc nào.
- **Ảnh sạch dùng trong game:** Bỏ hậu tố `_raw`, lưu dạng `*.png` nền trong suốt (`alpha = 0`).

### Quy trình chuẩn bằng Python Pillow (`scripts/`)
1. **Khử watermark / góc thừa:** Xóa vùng góc dưới bên phải (thường `12%–15%` kích thước ảnh) về nền trắng tinh trên sprite `*_raw.*`; với 4 bản đồ Chương 4 dùng **exact inverse alpha unblending** (`scripts/prepare_chapter4_assets.py`) để xóa sạch 100% ngôi sao Gemini 4 cánh mà không làm mất chi tiết nền/giàn giáo/tơ nhện bên dưới.
2. **Flood-fill tách nền từ 4 góc / 4 biên:** Tách sạch nền trắng hoặc xám nhạt ngoài viền thành `alpha = 0` mà không làm thủng chi tiết sáng bên trong sprite (riêng `extract_kasaka_segments.py` xử lý thêm các hốc trắng kẹp giữa dải nọc độc xanh lơ ở hàm há miệng).
3. **Cắt gọn & giữ độ sắc nét Pixel-Art:** Trim sát bounding box hoặc căn chỉnh canvas thống nhất; khi cần đổi tỷ lệ luôn dùng `Image.NEAREST` để giữ nguyên viền pixel đen sắc nét, không bị nhòe alpha.
4. **Đồng bộ điểm neo khớp nối (Pivot Alignment):** Các biến thể cùng bộ phận được chuẩn hóa kích thước và điểm neo đồng nhất (như `kasaka_head.png` & `kasaka_head_open.png` trên canvas `626x534` đồng bộ khớp cổ; 3 tư thế Boss Nhện `spider_boss_idle/slam/spit.png` trên canvas `284x272` neo bottom-center; `yoo_jinho.png` cao `116px` khớp `jinwoo.png` & `hwang_dongsuk.png` cao `124px`).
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
   - Tiến độ mở khóa chương (`sl_unlocked_chapter`) và cờ cốt truyện liên chương (`sl_story_flags`, gồm `cartenonSurvivors`) được lưu bền vững trong `localStorage` và dọn sạch khi bấm `[ Đặt lại tiến độ ]`.
7. **Single Source of Truth & Hệ tài nguyên:** Mọi chỉ số, tên nhiệm vụ, mô tả vật phẩm, lời thoại và thông báo hệ thống đọc từ `data/quests.json`; dùng thống nhất **`HP / MP / EXP`** (tuyệt đối không thêm Stamina) và bảo đảm Console trình duyệt sạch lỗi.

---

## 6. Kế hoạch tiếp theo (Roadmap) & Ghi chú tồn đọng

Các hạng mục đã có khung dữ liệu hoặc tài nguyên nền nhưng **chưa triển khai gameplay**:
- **Chương 6 — Cổng Hạng D & Thanh Tra Kang Tae-Shik:** Nhiệm vụ Cổng Hạng D cùng tù nhân thợ săn (**`assets/sprites/prisoner_hunter.png`** đã xử lý tách nền sẵn) và mạch 3 người sống sót Đền Cartenon (`sl_story_flags`).
- **Nhiệm vụ Chuyển Chức (`quest_job_change` trong `data/quests.json`):** Xây dựng lâu đài/điện thờ thử thách và trận đấu Boss **Hiệp Sĩ Đỏ Igris**.
- **Hệ thống Trích Xuất Bóng Tối (`ARISE`) & Triệu hồi Quân đoàn Bóng tối:** Hiện đã có sẵn cấu trúc `shadow_units` (`shadow_igris`) trong `data/quests.json` cùng **9 sprite bóng tối đã tách nền** trong `assets/sprites/` (`igris.png`, `beru.png`, `tank.png`, `iron.png`, `tusk.png`, `kaisel.png`, `bellion.png`, `greed.png`, `jima.png`), sẵn sàng tích hợp AI đồng minh bóng tối khi vào Chương 5+.
- **Mở khóa 2 thẻ Thợ săn bí ẩn còn lại:** Bổ sung nhân vật có thể chơi hoặc chế độ chơi mới ở màn hình Chọn Thợ Săn.
- **Âm thanh (SFX / BGM) & Lưu trạng thái chi tiết:** Hiện game chưa tích hợp nhạc nền BGM/SFX đầy đủ cho từng kỹ năng mới và lưu toàn bộ trạng thái nhân vật giữa các lần tải trang.
