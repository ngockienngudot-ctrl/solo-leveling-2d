# Solo Leveling: Shadow Awakening (2.5D Pixel-Art Action RPG)

> Tài liệu bàn giao kỹ thuật (Technical Handoff) — tổng hợp kiến trúc, cấu trúc mã nguồn, tiến độ theo từng chương, quy trình xử lý tài nguyên pixel-art và các quy ước kỹ thuật bắt buộc của dự án.

[Nhật ký sửa lỗi và kết quả kiểm thử](BAN_GIAO.md)

---

## 1. Giới thiệu & Cách chạy dự án

### Tổng quan & Tech Stack
**Solo Leveling: Shadow Awakening** là tựa game **Top-down 2.5D Pixel-Art Action RPG / Dungeon Crawler** lấy cảm hứng từ bộ truyện *Solo Leveling*, theo chân Sung Jin-Woo từ một Thợ săn hạng E yếu nhất nhân loại đến khi thức tỉnh **Hệ Thống (The System)** và từng bước chinh phục các hầm ngục.

- **Engine & Ngôn ngữ:** HTML5 `<canvas>` + Vanilla JavaScript (**ES Modules** thuần, không dùng framework hay bundler).
- **UI / HUD Hệ Thống:** HTML5 + CSS3 thuần (`ui/hud.css`) phủ trực tiếp lên `<canvas>` theo phong cách hologram xanh dương phát sáng của Hệ Thống.
- **Tài nguyên nhân vật:** Sử dụng hệ thống **`HP / MP / EXP`** đồng bộ từ `data/quests.json` (không sử dụng Stamina).
- **Xử lý Asset:** Python 3 + thư viện **Pillow (`PIL`)** trong thư mục `scripts/`.

### Cách chạy Local HTTP Server (`http://127.0.0.1:8081`)
Do game sử dụng ES Modules và `fetch('./data/quests.json')`, cần chạy qua HTTP server thay vì mở trực tiếp bằng `file://`:

- **Cách 1 (Windows)** — Nhấp đúp vào `run_game.bat` ở thư mục gốc. Giữ cửa sổ lệnh mở khi chơi. Nếu trình duyệt mở trước khi máy chủ sẵn sàng, nhấn F5.
- **Cách 2 (Terminal)** — Chạy lệnh sau ở thư mục gốc rồi mở [game trên cổng 8081](http://127.0.0.1:8081/).
  ```powershell
  python -m http.server 8081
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
| `T` | Phòng tập Seoul ở Chương 7 | Vào phòng hoặc về khu tập kết. Khóa trong trận Boss. |
| `R` | Tàng Hình (`Stealth`) | Ẩn mình hoàn toàn `5s` (`20 MP`, hồi `10s`; `+25%` tốc độ, mất dấu địch & đòn phá ẩn gây chí mạng **Ám Sát x2.0**; mở sau khi hấp thụ Đá Kỹ Năng ở Chương 6) |
| `E` / `F` | Tương tác NPC, Cửa, Cổng, Nhặt vật phẩm rơi | Hiện gợi ý khi lại gần vùng tương tác |
| `1` | Bình Hồi Máu | Hồi 50% HP tối đa |
| `2` | Bình Hồi Mana | Hồi 60 MP, có hiệu ứng hạt xanh |
| `B` | Mở nhanh Cửa Hàng Hệ Thống | Cũng có thể bấm nút cửa hàng ngay cạnh GOLD trong bảng `[C]` |
| `Tab` | Thu gọn / Mở rộng bảng **Nhiệm vụ** (`#quest-panel`) | Mặc định thu gọn thành thanh 1 dòng, chớp sáng xanh khi có cập nhật |
| `C` | Bật/tắt bảng **Trạng Thái (Status)** | Xem & cộng điểm chỉ số (`STR`, `AGI`, `VIT`, `INT`, `PER`) |
| `I` | Bật/tắt **Kho Đồ (Inventory)** | Giao diện 2 cột: lưới vật phẩm + chi tiết, mở rương, sử dụng/trang bị |
| `K` | Bật/tắt bảng **Kỹ Năng (Skills)** | Theo dõi kỹ năng bị động/chủ động |
| `Esc` | Đóng các bảng UI đang mở | — |
| `F9` | Bật/tắt **Debug Hitbox Overlay** | Hiển thị collider, cổng chuyển khu, vùng che khuất tại Ga Hapjeong & 4 bản đồ Chương 4 |
| `?` | Bỏ qua nhanh mục tiêu **Chạy bộ 10km** | Phím hỗ trợ test Nhiệm vụ Hàng ngày |
| `Ctrl` + `Shift` + `U` | Mở khóa tạm toàn bộ Chương trên màn hình Chọn Thợ Săn | Hoặc gọi `window.unlockAllChapters()` trong Console |

---

### Cửa Hàng Hệ Thống

Nhấn `[C]` rồi bấm **🛒 CỬA HÀNG HỆ THỐNG** cạnh số GOLD. Trong **MUA ĐỒ**, chọn một trong bốn nhóm. Mỗi lần bấm **MUA** nhận một món. Mở **BÁN VẬT LIỆU** để xem giá bán và số lượng đang có. Mỗi lần bấm **BÁN** trừ đúng một đơn vị. Không thể bán trang bị, chìa khóa hay đá kỹ năng.

| Nhóm | Mặt hàng | Mua (Gold) | Bán (Gold) | Công dụng |
| --- | --- | ---: | ---: | --- |
| Vũ khí | Dao Găm Thép Đen | 180 | — | +15 ATK |
| Vũ khí | Dao Găm Diệt Hiệp Sĩ (Knight Killer) | 740 | — | +35 ATK, Phá Giáp tăng 25% sát thương lên mục tiêu mặc giáp |
| Giáp | Áo Khoác Thợ Săn Gia Cố | 240 | — | +12 DEF, +40 HP tối đa |
| Giáp | Giáp Thợ Săn Bóng Đêm | 850 | — | +28 DEF, +100 HP tối đa, giảm thêm 10% sát thương nhận vào |
| Tiêu hao | Bình Hồi Máu | 35 | — | `[1]` hồi 50% HP tối đa |
| Tiêu hao | Bình Hồi Mana | 45 | — | `[2]` hồi 60 MP |
| Vật liệu | Tinh Thể Ma Thuật | 650 | 450 | Rơi từ nhện hạng C với xác suất 12% và chắc chắn nhận khi hạ Boss Nhện |
| Vật liệu | Đá Cường Hóa Vũ Khí | 300 | 150 | Dùng trong `[I]` để nhận +5 ATK, cộng dồn và giữ khi đổi vũ khí |
| Vật liệu | Nanh Goblin | — | 5 | Thu được khi hạ Goblin trong hang mở đầu |

- **Trang bị.** Trong `[I]`, chọn món rồi bấm **TRANG BỊ**. Ba ô Vũ khí, Giáp và Phụ kiện hoạt động độc lập. Mua xong cần mặc đồ để nhận chỉ số. Thay giáp thay đổi HP tối đa, không hồi HP miễn phí. Kiểm tra tổng chỉ số bằng `[C]`.
- **Bình hồi phục.** Hai ô trên thanh kỹ năng dùng chung số lượng với túi đồ, tối đa 20 bình mỗi loại. Không mất bình nếu HP hoặc MP đã đầy. Cả hai phím đều hỗ trợ bàn phím số.
- **Tiến trình.** Đi tiếp giữa các chương giữ nguyên Gold, kho và ATK cường hóa. Chọn trực tiếp Chương 1–6 khởi tạo lại theo bộ đồ từng chương. Chọn Chương 7 ưu tiên bản lưu tự động trên trình duyệt.
- **Dữ liệu và kiểm tra.** Giá, chỉ số, hiệu ứng và tỉ lệ rơi ở [quests.json](data/quests.json). Chạy `python scripts/prepare_shop_assets.py` với Pillow để tạo lại icon. Chạy `node scripts/test_shop.mjs` để kiểm tra giao dịch, trang bị và sát thương.

## 2. Cấu trúc dự án

```text
game 2/
├── index.html                  # Điểm vào chính, chứa <canvas>, màn Chọn Thợ Săn/Chương và khung HUD/Modal
├── run_game.bat                # Script Windows mở http://127.0.0.1:8081 và chạy python http.server
├── AGENTS.md                   # Quy tắc kiến trúc & kỹ thuật cốt lõi dành cho agent phát triển
├── README.md                   # Tài liệu bàn giao kỹ thuật dự án (file này)
├── data/                       # Nguồn dữ liệu duy nhất (Single Source of Truth)
│   ├── quests.json             # Dữ liệu chuẩn: chỉ số, kỹ năng, vật phẩm, quái/boss, NPC, hội thoại, nhiệm vụ
│   └── story.md                # Game Design Document & Story Bible tổng thể
├── src/                        # Lõi game 2.5D (ES Modules)
│   ├── main.js                 # Vòng lặp chính rAF (dt <= 0.05), điều phối cảnh, chiến đấu, sự kiện và lưu phiên RAM
│   ├── input.js                # Lắng nghe bàn phím thuần 2 tay (`WASD`/Mũi tên, `[J]` giữ/nhấn, `Space`, `Q/U/R/E/F/1/C/I/K/Tab/Esc/F9/?`)
│   ├── camera.js               # Camera 2D bám mượt nhân vật và kẹp biên bản đồ (căn giữa nếu map nhỏ hơn viewport)
│   ├── dungeon.js              # Bản đồ 2.5D các khu vực (Đền Cartenon, Bệnh viện, Đường phố, Hang Goblin, Ga Hapjeong, 4 cảnh Ch.4, Quán Cà Phê & Lâu Đài Quỷ Ch.5, Công viên Cổng D `DRankParkMap`, Ngã ba Goblin `DRankForkMap` & Hang Cụt `KangAmbushMap` Ch.6) & DroppedItem
│   ├── cafeSeating.js          # Dáng ngồi của Jin-Woo, Jin-Ho và khách quán cà phê Chương 5
│   ├── player.js               # Thực thể Sung Jin-Woo: di chuyển 8 hướng, Soft Melee Auto-Aim (`[J]`/`[Q]`/`[U]`), Tàng Hình `[R]` (+25% tốc độ, mất dấu & chí mạng `ÁM SÁT x2.0`), xuất huyết, ngồi ghế & warp
│   ├── enemy.js                # Quái & PvP: Goblin Hang Động, Sói Răng Thép / Sói Đầu Đàn (Ch.3), Nhện Hang / Nhện Độc Tinh Thể & Hwang Dong-Suk + đồng bọn PvP (`isHuman: true`, giữ xác `CORPSE`, Ch.4)
│   ├── boss.js                 # Boss Tượng Thần (Ch.1), Boss Rắn Kasaka 24 đốt (Ch.3), Boss Nhện Độc Khổng Lồ (Ch.4), Boss Cerberus Hạng S (Ch.5) và Boss Sát thủ Hạng B `KangTaeShikBoss` (giữ xác `CORPSE`, Ch.6)
│   ├── statueMotion.js         # Chuyển động từng khớp của tám tượng cận vệ và Tượng Thần ở Chương 1
│   ├── ally.js                 # Tổ đội 7 người chibi Ch.1 (`AllyTeam`, giữ xác lớp sàn `fallen`) và Tổ đội đột kích Cổng Cấp C Ch.4 (`Chapter4RaidTeam`)
│   ├── penalty.js              # Hầm Ngục Phạt Sa Mạc (2600x2600 seamless), Cát lún, Bão cát, Rết Cát 5 trạng thái trồi/chui cát
│   ├── vfx.js                  # Trình kết xuất VFX pixel-grid + `VfxSpritePlayer` (`Game-effect-main`, `ui/quest-complete`, `moves/dash-strike`, `scifi/warp-out`/`warp-in`, `holy/heal-aoe`/`heal`/`halo`, `fire/*`, `arcane/portal`) & `showEmote`
│   ├── inventory.js            # Quản lý túi đồ, số lượng cộng dồn, trang bị vũ khí / giáp / phụ kiện (`accessory`) và đồng bộ chỉ số thật từ quests.json
│   ├── questManager.js         # Quản lý vòng đời nhiệm vụ (bắt đầu, hoàn thành từng mục tiêu, chuyển tiếp nhiệm vụ)
│   ├── chapter7.js             # Cảnh gia đình, khu tập kết, phòng tập và sáu phòng mỗi cổng
│   ├── elements.js             # Thời tiết, vùng cảnh báo và hiệu ứng năm hệ
│   └── sceneManager.js         # Chuyển cảnh fade/mở mắt/`transitions/slash-wipe`, hiệu ứng xé lệch khung hình, rung màn hình & hợp đồng 19 cổng, đồng hồ tập và lưu mốc mở chương / cờ truyện `sl_story_flags`
├── ui/                         # Lớp giao diện "Hệ Thống" phủ lên Canvas
│   ├── hud.css                 # HUD, cửa hàng, lưới chọn chương, thanh kỹ năng tới 7 ô [J][Space][Q][U][R][1][2], nhiệm vụ và thanh HP boss
│   ├── hud.js                  # Cập nhật DOM thanh HP/MP/EXP, thanh Boss, 6 ô kỹ năng pixel (kèm hiệu ứng sáng tím `Tàng Hình [R]`), bảng nhiệm vụ thu gọn `[Tab]` và thông báo nhấp nháy `[I]`
│   ├── panels.js               # Bảng [C] Trạng Thái, [I] Kho Đồ 2 cột (Mở Rương/Dùng Chìa Khóa/Hấp thụ Đá Kỹ Năng/Trang bị), [K] Kỹ Năng (`Tàng Hình [R]`), Daily Training modal
│   ├── dialogue.js             # Hàng đợi hội thoại FIFO (Dialogue Box), System Notification / `[ TIN NHẮN — HIỆP HỘI THỢ SĂN ]` / `[ MỞ KHÓA KỸ NĂNG MỚI ]`, màn Thất Bại & Thức Tỉnh Hệ Thống
│   └── prologue.js             # Màn hình Chọn Thợ Săn, Chọn Chương Khởi Đầu, nút Đặt lại tiến độ, Hồ sơ Hunter đóng dấu Rank E
├── scripts/                    # 23 script Python (Pillow) xử lý & tách nền sprite/map/icon pixel-art
│   ├── clean_double_dungeon_map.py  # Làm sạch logo góc, tách cửa & tượng Double Dungeon trên double_dungeon_clean.png
│   ├── extract_allies.py       # Tách nền 3 đồng đội Hunter legacy (hunter_leader, hunter_fighter, hunter_healer)
│   ├── extract_chapter3_items.py    # Tách nền system_chest.png và tạo pixel-art sắc nét dungeon_key.png
│   ├── extract_civilians.py    # Cắt sprite sheet civilians_sheet_raw.png (2x4) thành 8 dân thường civ_1..civ_8.png
│   ├── extract_doctor.py       # Tách nền bác sĩ doctor_raw.png -> doctor.png
│   ├── extract_double_dungeon.py    # Tách nền cổng temple_door_open.png và 2 sắc thái Tượng Thần (calm/smile)
│   ├── extract_family.py       # Xử lý ảnh gia đình, gọi prepare_jinah.py và xuất mother_bed.png
│   ├── prepare_jinah.py        # Tách nền Sung Jin-Ah từ lưới pixel, giữ cổ áo và tất trắng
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
│   ├── prepare_chapter6_kang.py     # Khử 100% ngôi sao Gemini trên 3 bản đồ Ch.6, tách nền `kang_taeshik.png` (116px) & `stealth_rune_stone.png`, xóa góc icon `skill_stealth.png` (256x256)
│   ├── prepare_skill_icons.py       # Vá mượt góc dưới phải xóa 100% logo ngôi sao trên 5 icon chiêu thức (`skill_attack/dash/slash/charge/potion.png`)
│   ├── prepare_chapter7_grinding.py # Làm sạch 2 bản đồ và 4 sprite Chương 7
│   ├── prepare_elemental_bosses.py # Tách và căn đáy 20 tư thế Boss Chương 7
│   └── test_chapter7.mjs            # Kiểm tra hợp đồng, đồng hồ, đường đi và Boss
├── Game-effect-main/           # Kho thư viện 244 hiệu ứng VFX pixel-art (pixelfx)
│   ├── src/core/               # Lõi dựng frame pixel & hiệu ứng (`fx.js`, `painter.js`, `particles.js`, `sim.js`...)
│   └── src/fx/                 # 21 danh mục hiệu ứng ES Modules (`ui/`, `scifi/`, `arcane/`, `transitions/`, `moves/`, `holy/`, `lightning/`, `explosions/`, `melee/`, `nature/`...)
└── assets/                     # Tài nguyên hình ảnh (Maps, Sprites & Icons)
    ├── double_dungeon.jpg      # Ảnh tham chiếu Double Dungeon gốc
    ├── sprites_raw.jpg         # Sprite sheet thô ban đầu
    ├── icons/                  # 12 file (6 ảnh *_raw.png nguồn & 6 icon kỹ năng sạch `skill_attack/dash/slash/charge/stealth/potion.png`)
    ├── maps/                   # Bản đồ Chương 1–7, gồm phòng tập Seoul và Hang Tinh Thể
    └── sprites/                # 120+ file (55+ file *_raw.* nguồn gốc & 80+ file *.png sạch, gồm Ch.6: `kang_taeshik.png`, `stealth_rune_stone.png`)
```

---

## 3. Tiến độ đã hoàn thiện (theo từng Chương)

### Màn hình Khởi tạo & Chọn Chương Khởi Đầu (Đã hoàn thiện)
- **Chọn Thợ Săn (`ui/prologue.js`, `index.html`):** Thẻ **Sung Jin-Woo (E-Rank)** mở sẵn; 2 thẻ Thợ săn bí ẩn còn lại ở trạng thái khóa để mở rộng sau.
- **Chọn Chương Khởi Đầu (Mở khóa tuần tự):** 7 thẻ chọn nằm giữa thẻ nhân vật và nút `[ BẮT ĐẦU HÀNH TRÌNH ]`:
  - **Chương 1: Hầm Ngục Kép** (mở mặc định).
  - **Chương 2: Thức Tỉnh Hệ Thống** (mở sau khi vượt Chương 1).
  - **Chương 3: Ga Hapjeong** (mở sau khi hoàn thành Chương 2).
  - **Chương 4: Hang Nhện Cấp C** (mở sau khi hoàn thành Chương 3).
  - **Chương 5: Lâu Đài Quỷ** (mở sau khi hoàn thành Chương 4).
  - **Chương 6: Sát Thủ Kang Tae-Shik** (mở sau khi hoàn thành Chương 5).
  - **Chương 7 — Hợp đồng 19 cổng** (mở khi qua Cổng Thoát Xanh sau trận Kang).
- Lưu tiến độ mở khóa vào `localStorage` dưới key `sl_unlocked_chapter`, kèm nút `[ Đặt lại tiến độ ]` và phím tắt Dev `Ctrl + Shift + U` / `window.unlockAllChapters()`.
- Khi chọn nhảy thẳng Chương 2–7 khi chưa có bản lưu, game tự đồng bộ loadout trang bị, cấp độ, chỉ số cơ bản, vị trí spawn và trạng thái nhiệm vụ tương ứng.

### Chương 1 — Mở Đầu & Đền Cartenon (Double Dungeon)
- **Phòng bệnh Gia đình (`FamilyHospitalRoomMap`):** Hoạt cảnh thăm mẹ và em gái Jin-Ah trước khi đi đột kích.
- **Đường phố, Hồ sơ Thợ săn & Quảng trường Cổng (`StreetPlazaMap`, `PortalPlazaMap`, `ui/prologue.js`):** Cutscene hồ sơ Hunter kèm đóng dấu **RANK E**, quy tụ **đầy đủ đội hình 7 người chibi đồng bộ** (`Jin-Woo`, `Song Chi-Yul`, `Lee Joo-Hee`, `Kim Sang-Shik` + 3 thợ săn phụ `raid_hunter_1/2/3.png` — xóa hoàn toàn sprite lệch tông cũ).
- **Hang Động Goblin — Chia 2 Cánh & Tập Hợp 7 Người (`PrologueCaveMap`, `src/ally.js`):** Bước vào `ch1_goblin_cave.png` (2.5D chuẩn hóa `(0.0 -> 1.0)`, hỗ trợ `[F9]` Debug Overlay, 4 đuốc tường `fire/torch`, 3 vũng nước), **Song Chi-Yul** chỉ huy 3 thợ săn phụ chạy sang nhánh phải để giữ trận chiến gọn **4 người cốt lõi** trước 6 **Goblin Hang Động** (`goblin_warrior.png`: Phản Công gồng đỏ `0.35s`, đẩy lùi, vây đánh & nhảy né; **Lee Joo-Hee** tự chạy lại hồi máu khi Jin-Woo `< 75% HP`). Hạ sạch Goblin xong, 3 thợ săn phụ quay lại hội quân đủ **7 người**, bật biểu cảm `THINK` (`?!`) thắc mắc tại sao Cổng vẫn chưa đóng và bỏ phiếu mở đường hầm bí mật `[E]`.
- **Hành Lang Gạch Đá Đền Cartenon (`TempleCorridorMap`):** Cả **7 người** cùng tiến dọc hành lang `ch1_temple_corridor.png` tối om (`0.94`, cả 7 hiện `SWEAT`); khi bước vượt `ny < 0.74`, hệ thống khóa ngắn `1.2s` kích hoạt **Vụt Sáng Liên Hoàn Domino** (8 nến `fire/candle` #015 + 6 đuốc mỗi `0.22s`), đồng loạt bật `SHOCK` (`!!`) trước Cánh Cửa Đá Khổng Lồ để nhấn `[E]` bước vào Double Dungeon.
- **Đền Cartenon / Double Dungeon (`Dungeon`, `StatueOfGodBoss`):**
  - Cửa đá nam đóng rầm cắt đường lui; cả **7 người** thăm dò phiến đá và tập hợp thành vòng cung quanh **Tế Đàn** (`THINK`) trước khi đánh thức boss.
  - **Tượng thức tỉnh.** Sau khi nhóm đọc ba quy tắc, tám cận vệ rời bệ và đuổi theo các thợ săn bằng bước ngắn, nhanh và sát sàn. Mỗi chân nhấc tối đa 3,2 px. Vai và hông chuyển động nhẹ, chân chạm đất chỉ làm bụi đá bật lên. Xem [statueMotion.js](src/statueMotion.js).
  - **Truy đuổi ở pha 2.** Sau màn đuổi theo đội thợ săn ở pha 1, mỗi tượng chọn lại mục tiêu khi vào pha 2, sau mỗi 2,5–4 giây hoặc khi mục tiêu gục, rời sân hay vượt ngưỡng 640 px. Jin-Woo có 50% cơ hội được chọn mỗi lượt. Phần còn lại chia đều cho các NPC còn sống đang bị dưới hai tượng truy đuổi. Nếu không còn NPC hợp lệ, tượng chọn Jin-Woo. Nếu không tượng nào nhắm Jin-Woo, hai tượng gần nhất lập tức chuyển sang đuổi cậu. Các tượng biết vòng qua mép tế đàn và vẫn tách đội hình qua ba lượt xử lý khoảng cách (`minSep = 118px`).
  - **Né đòn.** Vùng đỏ hình quạt hoặc hình tròn báo trước 0,42 giây và cố định trong suốt đòn đánh, kể cả khi tượng vừa đổi mục tiêu. Dùng phím hướng di chuyển cùng `[Space]` để lướt khỏi vùng đỏ và `[1]` để uống bình HP nếu còn. Ba thợ săn phụ gục và để lại xác trên sàn. Song Chi-Yul, Lee Joo-Hee và Kim Sang-Shik tiếp tục né đến pha 3.
  - **Kiểm tra AI.** Các tham số nằm trong `guardian_targeting` ở pha 2 của `boss_statue_of_god` trong [quests.json](data/quests.json). Chạy `node scripts/test_cartenon_targets.mjs` tại thư mục gốc để kiểm tra xác suất, đổi mục tiêu, giới hạn hai tượng, đường đi vòng tế đàn và khóa hướng đòn đánh.
  - **Tượng Thần rời ngai.** Ở pha cuối, tượng chống tay, nâng hông và duỗi gối. Các ngón tay khép dần thành nắm đấm. Khi chân trái bước lên, tay phải gập khuỷu và vung về trước, rồi hai bên đổi vai ở bước kế tiếp. Cổ tay chuyển động trễ hơn vai một chút. Vạt áo rủ xuống và chuyển động theo chân.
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
  1. **Cảnh 1 — Căn hộ nhà Jin-Woo (`jinwoo_apartment.png`):** Sung Jin-Ah đứng cạnh bàn ăn, cao 48 px so với 53 px của Jin-Woo. Chặn cứng collider cánh cửa gỗ đáy dưới, đặt vùng `[E]` ra cửa ngay trên tấm thảm xanh kèm mũi tên pixel xanh nhấp nhô (không hộp vàng); `[E]` Trò chuyện (`SHOCK` trên Jin-Ah) & ăn cơm hồi 100% HP/MP -> đổ chuông **điện thoại reo ngoài đời thật** (`playPhoneRingSound()` + bong bóng `PHONE`, hộp thoại `[ CUỘC GỌI ĐẾN — MÔI GIỚI ĐỘT KÍCH ]` thù lao 2 triệu won, không dùng khung thông báo Hệ Thống) -> mở cửa ra Công trường.
  2. **Cảnh 2 — Công trường hoàng hôn (`construction_site_gate.png`):** Collider 2.5D cho giàn giáo, hàng rào, đống đất/cát/gạch, máy trộn bê tông, ống cống; gỡ `foregroundZones` chắn cổng để Cổng Hầm Ngục Cấp C (`arcane/portal` tím) và Jin-Woo hiển thị trọn vẹn 100% không bị cắt, nhãn cổng nằm gọn bên trên; thêm hiệu ứng ánh nước hoàng hôn lấp lánh, gợn sóng & tiếng nước nhẹ khi lội qua 2 vũng nước trung tâm; hoạt cảnh chào hỏi nhóm **Hwang Dong-Suk** (`hwang_dongsuk.png`, `CALM` khinh thường) & **Yoo Jin-Ho** (`yoo_jinho.png`, `SWEAT` lúng túng) cùng 4 đàn em.
  3. **Cảnh 3 — Đường Hầm Tinh Thể (`crystal_cave_tunnel.png`):** Chặn 30% đáy + che khuất 2.5D 70% thân trên 2 cột đá lớn; Cổng sang Phòng Boss dùng `arcane/portal` xanh đưa vào Y-sort lùi vào lòng sàn hang sạch che khuất (`renderPortalLabels` vẽ nhãn trên cùng); cả đội 6 người (`Chapter4RaidTeam`) cùng chiến đấu tiêu diệt 5 **Nhện Hang Cận Chiến** và 3 **Nhện Độc Tinh Thể**.
  4. **Cảnh 4 — Phòng Boss Hang Tinh Thể (`spider_boss_room.png`):**
     - **Phản bội & Nổ Bom #1:** Hwang dẫn 4 đàn em chạy thoát rồi kích nổ bom phá sập cửa hầm — hiển thị sprite `assets/sprites/cave_in_rocks.png` (`280x197`, tách nền sắc nét) che kín 100% vòm cửa phía nam kèm collider cứng; Jin-Ho đứng bên trong sàn đá phía trên đống đá (`SHOCK` -> `ANGRY` quát lớn), Jin-Woo (`CALM`) trấn tĩnh trước khi Boss Nhện tỉnh giấc.
     - **Boss Nhện Độc Khổng Lồ (`SpiderBoss` trong `src/boss.js`):** Quy mô ~3.8x Jin-Woo với 3 tư thế đồng bộ đáy `284x272`, 4 chiêu thức: Nhảy Vồ Đập Sàn (tách bóng đổ parabol + `ground_slam`), Cào Bổ 2 nhịp (`claw_swipe` + tàn ảnh), Phun 3 Tơ Trói (-65% tốc độ 1.5s, nhấn `[Space]` cắt tơ `"CẮT TƠ!"`) xen 3 Axit (`acid_splash` + vũng `toxic_puddle`), và gọi thêm 3 Nhện con dưới 55% HP.
     - **Nghi ngờ "Kẻ Mạo Cấp" -> Nổ Bom #2 -> Nhiệm Vụ Khẩn Cấp PvP -> Ăn Mừng Chiến Thắng:** Sau khi hạ Boss (lên cấp với `holy_pillar` & nhận `Tinh Thể Ma Thuật Cấp C`), Jin-Ho hiện `SHOCK` -> `THINK` (`?!`) nghi Jin-Woo là *"Kẻ Mạo Cấp"* -> Nhóm Hwang kích nổ bom phá đá quay lại, cả 5 tên đứng thành vòng cung gọn bên trong sàn đấu trường đồng loạt giật lùi kèm `SHOCK` (`!!`) rồi lộ sát ý -> Hệ Thống bật **Nhiệm Vụ Khẩn Cấp** đấu PvP với **Hwang Dong-Suk** và đồng bọn (`isHuman: true`, khi gục `0 HP` chuyển trạng thái `CORPSE` nằm nguyên trên sàn hang thay vì tan biến) -> Chiến thắng: **Yoo Jin-Ho (`jinho_celebrate`)** chạy lại cạnh Jin-Woo, bật **hoạt ảnh nhảy nhót ăn mừng** kèm pháo lấp lánh (`spawnCelebrationSparkles`) và biểu cảm `CELEBRATE`/`HAPPY` trong suốt thời gian trò chuyện trước khi bước qua Cổng Thoát Cấp C (`arcane/portal` xanh lá).

### Chương 5 — Thẩm Vấn Công Trường, Quán Cà Phê Seoul & Cổng Lâu Đài Quỷ (`Boss Cerberus Hạng S`)
- **Cảnh 1 — Thẩm vấn tại Công trường (`chapter5_interrogation`, `construction_site_gate.png`):** Ngay sau khi rời Cổng Hạng C (cổng đã đóng), **2 Thanh tra Bộ phận Giám sát Hiệp Hội Thợ Săn** bước tới chất vấn vụ 8 thợ săn nhóm Hwang Dong-Suk thiệt mạng; **Yoo Jin-Ho** đứng ra che chắn bằng bộ trang bị bố mua cho -> 2 Thanh tra ghi nhận rồi đi khuất -> Jin-Ho hẹn Jin-Woo ra quán cà phê gần đó nói chuyện riêng.
- **Cảnh 2 — Quán Cà Phê Seoul sống động (`SeoulCafeMap` — `seoul_cafe_meeting.png`, `1360x765`):**
  - Thu ngân đứng tại quầy, nhân viên pha chế đi lại trong sảnh. Năm khách dùng ba tư thế trong [cafeSeating.js](src/cafeSeating.js). Khách phía sau bàn đặt hai tay gần nhau trên bàn. Khách ngồi bên hông gập gối ở mép đệm, đặt tay lên đùi hoặc tựa tay lên bàn.
  - **Cuộc hẹn với Yoo Jin-Ho.** Đến bàn hai người ngay dưới bồn cây bên phải lối đi chính. Nhấn `E` hoặc `F` gần ghế trống bên trái. Jin-Woo đi vòng tới ghế, ngồi đối diện Jin-Ho qua bàn. Camera tiến gần khi hai người bàn thỏa thuận 19 Cổng hạng C và tòa nhà 30 tỷ won.
  - **Kiểm tra hình ảnh.** Khi camera tiến gần, Jin-Woo đặt tay trên đùi, Jin-Ho đưa tay tới mép bàn. Phần thân ngắn, gối gập và hai bàn chân lệch nhau. Đến câu thoại thứ ba, dấu “!!” xuất hiện nhưng Jin-Woo vẫn ngồi đúng trên đệm.
  - Khi hết hội thoại, Jin-Woo đứng dậy ra lối đi phía dưới bàn, nhận Chìa Khóa Hạng S. Mở túi đồ bằng `I` để dùng chìa khóa và kích hoạt Cổng Đỏ tại cửa quán.
- **Cảnh 3 — Đấu Trường Cổng Lâu Đài Quỷ (`DemonCastleMap` — `demon_castle_entrance.png`, `1360x765`):**
  - Sân đá nứt dung nham với collider tường thành/chậu lửa đá, **5 ngọn lửa chậu đá** dùng `fire/campfire` chế độ `flameOnly: true` (lọc bỏ hoàn toàn củi, than & dải sáng sàn) cháy gọn trong miệng chậu, tàn lửa bay ngang & ánh sáng đỏ dung nham.
  - **Boss Hạng S `CerberusBoss` (`cerberus_run_sheet.png?v=18`, `drawHeight: 188`, `radius: 58`):** Sprite sheet chạy 4 frame thật căn đáy chuẩn (bỏ hẳn nhún nhảy lò cò) với bóng elip bám sát 4 chân; nhảy rơi chạm sàn xong mới bật cảnh báo đỏ; nội suy vận tốc mượt + va chạm trượt tường `X/Y` + rình rập `PROWL` (`9–13 FPS`, phát bụi đá ở frame tiếp đất) -> gồng `frame 3` rung nhẹ -> lao vồ `frame 0 -> 1` kèm 3 tàn ảnh đỏ-cam; vùng cảnh báo Dark Fantasy Pixel Magic (`stomp_windup`, `lunge_windup`, `breath_windup`) + vết cháy dấu `X` nứt dung nham sắc nét ở Phase 2 Cuồng Nộ, tự động kiểm tra ngưỡng & chết ngay ở `0 HP`.
- **Rớt & Trang Bị Phụ Kiện Thật (`Vòng Cổ Người Gác Cổng Địa Ngục`):** Hạ Cerberus nổ `ui/quest-complete`, nhận `+1100 EXP`, `Chìa Khóa Vào Lâu Đài Quỷ` và rơi vật lý **`Vòng Cổ Người Gác Cổng Địa Ngục`** (`gatekeeper_necklace.png`) -> Nhặt `[E]`, mở Kho đồ `[I]` bấm **`[ TRANG BỊ ]`** (`accessory` slot) cộng thẳng **+20 AGI (tăng Tốc độ chạy)**, **+20 SEN (tăng Tỷ lệ chí mạng)** và **+30 HP Tối Đa** hiển thị xanh lá trong `[C]`.
- **Rút lui & Về nhà nói chuyện cùng Em Gái (`chapter5_home_epilogue` -> Chương 6):** Rút lui qua Cổng Thoát Xanh (`ui/quest-complete`) đưa Jin-Woo trở về thẳng **Căn hộ (`jinwoo_apartment.png`)** (giữ nguyên toàn bộ cấp độ, chỉ số, trang bị `Vòng Cổ Người Gác Cổng Địa Ngục` & Kho đồ — không văng ra Menu chính) -> nói chuyện với **Sung Jin-Ah** -> điện thoại reo `[ CUỘC GỌI / TIN NHẮN — HIỆP HỘI THỢ SĂN ]` tự động chuyển tiếp sang **Công viên Chương 6**.

### Chương 6 — Cổng Hạng D & Sát Thủ Kang Tae-Shik (`[R] Tàng Hình`)
- **Cảnh 1 — Công Viên Tập Kết Cổng Hạng D (`DRankParkMap` — `d_rank_gate_meeting.png?v=19`, `1376x768`):**
  - Địa hình 2.5D `[F9]` tối ưu: collider gọn khít từng thân cây, băng ghế, cột đèn, hàng rào và mép đường — mở thông hoàn toàn các lối đi dạo góc **dưới-trái**, **dưới-phải** và quảng trường trung tâm, chừa trọn Cổng Lam Hạng D (`arcane/portal` xanh dương).
  - **Tái ngộ nhóm sống sót Đền Cartenon:** Hội ngộ `Song Chi-Yul`, `Lee Joo-Hee` (`SHOCK`), `Kim Sang-Shik` (`SWEAT`), `Kang Tae-Shik` (`CALM`), **3 tù nhân** (`[Tù nhân 1/2/3]`) và **2 Thợ săn phụ** (`raid_hunter_1/2.png`) trước khi bước vào Cổng Hạng D.
- **Cảnh 2 — Ngã Ba Hang Động Goblin Chia 3 Đường (`DRankForkMap` — `d_rank_dungeon_fork.png?v=19`, `1376x768`):**
  - Địa hình 2.5D `[F9]` gồm 2 dải vách đá ngăn nhánh, cầu thang đá bên phải (`stairZones`), `foregroundZones` chỉ nằm ở thân trên 2 cột đá, 4 đống lửa trại (`fire/campfire` `flameOnly`) & 4 đuốc tường sạch chân đế.
  - **Kịch bản chia 3 nhánh & Đánh quái xong mới nghe hét:** Vừa bước vào hang, Kang dẫn **3 tù nhân** rẽ vào **nhánh trên-trái**, **Kim Sang-Shik cùng 2 Thợ săn phụ** đi kiểm tra **lối giữa**, còn đúng **3 người (`Jin-Woo`, `Song Chi-Yul`, `Lee Joo-Hee`)** ở lại **nhánh phải** dọn sạch **6 Goblin Hang Động** (`goblin_warrior.png`). Chỉ sau khi tiêu diệt con Goblin cuối cùng của nhánh mới vang tiếng hét thất thanh + rung màn hình + `SHOCK`, mở lối (nhãn cổng căn gọn không cắt mép) sang Hang cụt.
- **Cảnh 3 — Hang Cụt, Giao Chiến 4 Nhịp Song Chi-Yul (+ Lee Joo-Hee) vs. Kang & Boss Solo (`KangAmbushMap` — `kang_ambush_chamber.png?v=19`, `1376x768`):**
  - **Lật mặt & Hoạt cảnh Giao chiến 4 nhịp gay cấn (`~10.5s`):** Trên sàn lộ xác 3 tù nhân + 2 thợ săn lối giữa cùng **Kim Sang-Shik nằm thoi thóp**.
    1. *Nhịp 1:* **Song Chi-Yul** tung 3 cầu lửa `fire/fireball` + luồng quạt lửa `fire/fire-breath`; **Kang Tae-Shik** lướt zic-zac 5 tàn ảnh né đòn và phóng phi dao bạc phản công.
    2. *Nhịp 2:* Kang lướt chém trúng Song (`-84!`, flash đỏ + rung màn hình); **Lee Joo-Hee** lập tức kích hoạt bộ **`holy/heal-aoe` (#145) + `holy/heal` (#144) + `holy/halo` (#143)** (đã tách sạch nhân vật mẫu `noActor: true`, bỏ hoàn toàn dây nối thẳng) giúp Song hồi phục đứng dậy phản công.
    3. *Nhịp 3:* Song dồn lực tung bão lửa **`fire/fire-tornado`** + 5 cầu lửa ép góc; Kang thực hiện **3 nhịp lướt cắt chéo** xé màn lửa.
    4. *Nhịp 4:* Kang đánh gục Song (`-96!`) rồi lao thẳng tới kết liễu **Lee Joo-Hee** -> **Sung Jin-Woo** bứt tốc đứng chắn ngay trước mặt Joo-Hee (`ĐỠ ĐÒN!!`, chớp sáng + rung màn hình đẩy bật Kang lại) -> kích hoạt `[ NHIỆM VỤ KHẨN CẤP ]`.
  - **Trận Boss Solo chuẩn nguyên tác (Tắt AI đồng đội & Giãn nhãn tên):** Khi đấu Boss, **Song Chi-Yul** và **Lee Joo-Hee** rút về góc dưới-phải đứng giãn cách rõ ràng (~`137px`, tuyệt đối không đè nhãn tên), tắt hoàn toàn bắn phép/hồi máu phụ và liên tục run rẩy (`SHOCK`/`SWEAT`) quan sát.
  - **Boss `KangTaeShikBoss [RANK B]` (`2250 HP`, 2 Giai đoạn tách biệt, giữ xác `CORPSE`):**
    + **Giai đoạn 1 (`100% -> 55% HP` — `Khinh Thường`):** Tuyệt đối chưa dùng Tàng Hình; tấn công dồn dập bằng **Lao Chém Tốc Độ** (`940 px/s`), **Liên Hoàn Đâm 3 Nhát** và **Phi 5 Dao Găm Bạc**.
    + **Chuyển Pha (`<= 55% HP`):** Nhảy lùi bật `SHOCK`, bùng aura tím-đỏ kèm lời thoại *"Tên Hạng E này... tốc độ gì thế?! Được lắm, ta sẽ không nương tay nữa!"*.
    + **Giai đoạn 2 (`< 55% HP` — `Sát Thủ Nghiêm Túc — Tàng Hình`):** Mở khóa **Tàng Hình Đột Kích** (`alpha: 0.06`, lóe bụi chân tím vòng ra sau lưng đâm `ÁM SÁT!` + gây Xuất huyết), kết hợp **Lao Chém Kép 2 nhịp** và **Phi 6 Dao Găm Bạc**; khi tụt `0 HP` chuyển sang trạng thái **`CORPSE`** nằm gục trên lớp sàn bên cạnh `Đá Kỹ Năng: Tàng Hình` (dọn sạch dao, collider & thanh máu).
- **Mở khóa `[R] Tàng Hình` & Kết cục Kim Sang-Shik / Chia tay Lee Joo-Hee:**
  - Nhặt **`Đá Kỹ Năng: Tàng Hình`** (`stealth_rune_stone.png?v=19`, thu nhỏ gọn `drawHeight: 26px` kèm cột sáng tím-xanh, `[E]`) -> **Lee Joo-Hee** chạy tới **đứng sát cạnh Kim Sang-Shik (~36px)** tỏa vòng **`holy/heal-aoe` (#145) + `holy/halo` (#143)** (không còn dây nối) cố cứu chữa -> Mở `[I]` bấm **`[ SỬ DỤNG / HẤP THỤ ]`** kích hoạt banner **`[ MỞ KHÓA KỸ NĂNG MỚI ]`**, mở khóa trong `[K]`, `.controls-hint` lẫn **ô kỹ năng thứ 6 `[R]`** (`skill_stealth.png?v=19`, `20 MP`, hồi `10s`, kéo dài `5s`, `+25%` tốc độ, mất dấu & phá ẩn **ÁM SÁT x2.0**).
  - Sau khi hấp thụ Tàng Hình, nghe lời trăn trối của Kim Sang-Shik rồi nhấn `E` tại Cổng Thoát Xanh phía bắc. Jin-Woo, Song Chi-Yul và Lee Joo-Hee trở ra công viên. Game giữ nguyên nhân vật và chuyển thẳng sang Chương 7.

---

### Chương 7 — Hợp đồng 19 cổng hạng C

**Bắt đầu hoặc tiếp tục.** Sau trận Kang, đi qua Cổng Thoát Xanh để ra công viên. Jin-Woo chào Song và Joo-Hee, về nhà gặp Jin-Ah rồi gọi cho Jin-Ho. Chơi tiếp từ Chương 6 giữ nguyên nhân vật hiện tại. Chọn trực tiếp Chương 7 trên màn hình đầu sẽ đọc bản lưu. Khi chưa có bản lưu, nhân vật bắt đầu ở cấp 12 với 2.600 Gold và Tàng Hình.

Han Song-Yi gia nhập ngay lần đầu đến khu tập kết. Tới băng ghế bên phải và nhấn `E` để trò chuyện. Lời thoại đổi khi đạt 5, 10, 15 và 19 cổng. Jin-Ho, Han và nhóm dự bị ở ngoài. Jin-Woo vào hầm một mình.

#### Sơ đồ cây & Di chuyển qua Cổng Vật Lý

Đến cổng xanh phía trên và nhấn `E` để bước thẳng vào **01 · Tiền đồn cửa vào** (không dùng bảng modal toàn màn hình). Khi đang ở trong hầm ngục, **Minimap Sơ Đồ Cây (`#gate-minimap`, `188px`)** ghim cố định ở góc trên bên phải ngay dưới thanh nhiệm vụ 1 dòng, hiển thị nút đang đứng (trắng-xanh nhấp nháy), phòng đã dọn (xanh ngọc `✓`), phòng đã mở và biểu tượng Boss `06` (khóa khi `< 5/5`, sáng rực đỏ-vàng khi đủ `5/5`).

Dọn sạch toàn bộ quái trong phòng để mở sáng các **Cổng Chuyển Phòng vật lý (`arcane/portal`)** theo cấu trúc cây (`[← 2A]`, `[→ 2B]`, `[↑ 3A]`, `[↑ 3B]`, `[↓ Về ...]`); bước chạm vào cổng hoặc nhấn `E` để đi sang phòng kế tiếp hoặc quay lại nhánh kia. Đủ `5/5` phòng trước sẽ hiện `[ PHONG ẤN PHÒNG BOSS ĐÃ MỞ! ]` và mở **Cổng Đỏ `[★ 06: Sảnh Boss Nguyên Tố]`**. Mỗi phòng chỉ nhận thưởng một lần trong lượt đó.

| Phòng | Điều kiện hoàn thành | Phần thưởng ngoài tiền và EXP của quái |
|---|---|---|
| 01 · Tiền đồn | Hạ 4 quái mở màn | Mở cả bốn nhánh |
| 2A · Ổ quái tinh anh | Hạ 6 quái mạnh | 90 EXP và 110 Gold |
| 2B · Kho báu và bẫy | Né vòng đỏ, hạ 4 quái, đến rương và nhấn `E`/`F` | 2 tinh thể và ngẫu nhiên +20% ATK hoặc +15% tốc độ |
| 3A · Hầm phục kích | Hạ 8 quái | 135 EXP, 1 bình HP và 1 bình MP |
| 3B · Đền chinh phục | Hạ thủ lĩnh nhỏ | 180 Gold, 2 tinh thể và hồi 50% HP/MP tối đa |
| 06 · Sảnh Boss nguyên tố | Đủ 5/5 phòng trước rồi hạ Boss | 3 tinh thể, EXP, Gold và **đúng một cổng** |

Sau tiền đồn, có thể chọn bốn nhánh theo bất kỳ thứ tự nào và nhấn `E`/`F` tại cổng để chuyển phòng kèm hiệu ứng năng lượng cổng (không tự chuyển khi chạm). Nên đi 2B sớm để tận dụng bùa và để dành 3B trước Boss nếu cần hồi phục. Mỗi quái thường cho 10 EXP và 9 Gold. Bán tinh thể ở cửa hàng trước khi chạm giới hạn 99. Dùng `F9` để kiểm tra địa hình.

Mỗi chu kỳ gồm Di Tích Đá Ngầm, Hang Mỏ Hổ Phách, Hang Tinh Thể Ma Thuật, Hang Động Ngã Ba và Hang Đá Sâu, xáo trộn độc lập với Boss. Không lặp bản đồ hai phòng liền nhau; riêng khi Boss Phòng `06` là **Golem Đá Tinh Thể**, `c_rank_crystal_cavern` được loại khỏi pool 5 phòng nhánh (`01` → `3B`) và chỉ xoay vòng 4 bản đồ còn lại để bảo đảm vào Phòng Boss luôn sang đấu trường mới. Cả hợp đồng gồm **19 lượt thắng, tổng cộng 114 phòng**. Phòng `06` mở đấu trường trống riêng theo hệ Boss (`boss_arena_ice`, `boss_arena_lightning`, `boss_arena_water`, `boss_arena_fire`, `c_rank_crystal_cavern`); hạ Boss sẽ hiện hiệu ứng hoàn thành, xóa bùa và mở cổng xanh ở lối nam để quay về khu tập kết. Sau 19/19 có thể tiếp tục cày tự do.

#### Năm Boss nguyên tố

Mỗi nhóm năm cổng gặp đủ năm Boss. Hai cổng liên tiếp luôn khác Boss. Cổng 1 bắt đầu ở mức **4.800 – 5.000 HP, 58 ATK** (riêng **Băng Hùng Vương** ở mức **5.400 HP, 62 ATK**), thưởng 245 EXP và 355 Gold. Mỗi số cổng tăng thêm 4% HP, 2,6% ATK, 4,5% EXP và Gold tính trên giá trị gốc. Dưới 50% HP (dưới 55% HP với Băng Hùng Vương), Boss thêm chiêu thứ ba vào chu kỳ.

| Boss và môi trường | Hai chiêu đầu | Chiêu dưới ngưỡng HP |
|---|---|---|
| Golem Đá Tinh Thể · hạt mana | Nện đất 2 vòng xung kích đồng tâm + 12 gai tinh thể và lao húc theo rãnh | Dưới 50%: Hai đợt 12 mảnh tinh thể xoay lệch góc |
| Băng Hùng Vương · tuyết và sương | Địa chấn gai băng 5 nhánh (30 đợt nổ băng, làm chậm 42% trong 2,0 giây) và Lốc bão tuyết `r=225` tung 8 mảnh băng lớn | Dưới 55% (Cuồng Nộ Băng Giá): Đẩy lùi + 2 đợt 6 trụ băng khóa cứng chuyển thẳng sang Nhảy vồ tuyết + 8 mảnh băng |
| Lôi Ngưu Vương · tĩnh điện | Hai nhịp lôi xung húc zic-zac và 8 cột sét chữ thập/chéo | Dưới 50%: Ba lôi cầu đuổi theo phóng `spark_arc` |
| Hải Xà Chiến Tướng · bọt nước và thủy triều | Năm luồng thủy triều hình quạt (Phase 2 bắn 2 đợt 5→4) và 3 xoáy hút máu rộng | Dưới 50%: Đại hồng thủy rộng `1.4x` quét 2 lượt ngược chiều, né qua khe giữa |
| Dung Nham Quỷ Vương · tro và hơi nóng | Năm nhánh hình sao phun 35 cột `flame_pillar` cháy `5.2s` và **Mưa Thiên Thạch Hỏa Ngục** 7–8 điểm `fireball` | Dưới 50%: Ba nhịp sóng lửa đồng tâm lớn + 2×8 tia lửa tỏa tròn |

### Khu tập kết Chương 7 — Luân phiên địa điểm Seoul, Bạt cắm trại & Sự kiện Ahn Sang-Min (`v33`)

Khu tập kết ngoài Cổng Hạng C luân phiên tự động sau mỗi cổng đã dọn qua 8 địa điểm ở Seoul giữa bãi công nghiệp `c_rank_gate_staging_industrial.png?v=28` (bạt cắm trại `raid_camp_mat.png?v=28` ở bãi nhựa dưới-trái) và công viên `d_rank_gate_meeting.png` (bạt cắm trại dịch sang quảng trường phải-giữa) kèm thẻ di chuyển holographic `~1.8s` (`[ DI CHUYỂN TỚI CỔNG HẠNG C TIẾP THEO (#X / 19) ]`). **Han Song-Yi** cùng 3 thợ săn dự bị ngồi nghỉ/trò chuyện trên bạt, còn **Yoo Jin-Ho** (`ContractJinHoAlly`) đi cùng Sung Jin-Woo qua cả 5 phòng nhánh (`01–3B`) lẫn Sảnh Boss (`06`). Riêng ở mốc hoàn thành **Cổng #1**, cả đội trên bạt đồng loạt bật `SHOCK` (`!!`); và ở mốc **Cổng #14 → #15**, Trưởng phòng Quản lý 2 Hội Bạch Hổ **Ahn Sang-Min** (`ahn_sangmin.png?v=28`) đích thân tới quan sát, mời gia nhập hội và để mắt tới Han Song-Yi (mở tiền đề cho Cổng Đỏ Tiên Băng, lưu cờ `ahnSangMinEventDone`).

> **Chiến đấu Chương 7 (`v33`):** Mọi cổng vào/chuyển phòng/thoát cổng đều bắt buộc bấm `[E]` hoặc `[F]` kèm gợi ý trên đầu cổng và hiệu ứng chuyển màn năng lượng cổng chuẩn Chương 1. Quái thường (`+35%` HP, `+25%` ATK) dùng di chuyển có gia tốc/nghiêng bước chân, thu đà bật `!` pixel + vùng báo đòn lưới pixel 4×4 và nhích lướt chém. Toàn bộ 5 Boss (`4.800–5.400` HP gốc) dùng telegraph lưới pixel 4×4; **Băng Hùng Vương** tách hẳn khỏi lối đánh lướt của **Lôi Ngưu Vương** sang khống chế băng diện rộng. Rương Phòng 2B dùng `assets/sprites/dungeon_chest_sheet.png?v=26`.

#### Phòng tập và lưu tiến độ

- Nhấn `T` hoặc nút Phòng tập khi đang tự do điều khiển. Rời hầm trước Boss sẽ bỏ lượt phòng đang làm và xóa bùa. Đang đánh Boss thì khóa dịch chuyển. Nếu gục, nhấn `Enter` để về khu tập kết. Rời phòng tập bằng `T` hoặc cửa dưới giữa phòng.
- Thảm trái để chống đẩy, thảm dưới để gập bụng, trước giàn tạ để squat và làn đỏ để chạy. Mỗi trạm nhấn `E` rồi bấm `J` hoặc `Space` sáu nhịp cách nhau khoảng 0,6 giây. Đủ 100 chống đẩy, 100 gập bụng, 100 squat và 10 km nhận 1.200 EXP, 350 Gold, 3 điểm tiềm năng và hồi đầy HP/MP. Hồi nhiệm vụ sau 10 phút thực.
- Bản lưu `sl_c7_save` trong localStorage chứa `completedCRankGates`, cấp đích, `gate1ShockSeen`, `ahnSangMinEventDone`, nhân vật, điểm, Gold, kho, trang bị, ATK vĩnh viễn, lượt xáo trộn và thời hạn tập. Mốc `sl_dailyQuestResetAt` dùng giờ thực. Tải lại rồi chọn Chương 7 để về khu tập kết. Số phòng đã đi trong cổng dở, bùa và nhịp tập dở không được lưu. Boss của cổng dở vẫn như trước.
- Dùng cùng trình duyệt và [địa chỉ 127.0.0.1:8081](http://127.0.0.1:8081/). Đổi cổng hoặc dùng localhost sẽ dùng vùng lưu riêng. Nút **Đặt lại tiến độ** xóa cả bản lưu Chương 7 và thời hạn phòng tập.
- Mở Chương 8 khi đạt **19/19** và **cấp ≥ max(18, cấp lúc vào Chương 7 + 6)** hoặc chọn trực tiếp ở màn Chọn Chương (`Ctrl + Shift + U` mở tới Chương 8).

### Chương 8 — Phân cảnh 1/3: Nhiệm Vụ Chuyển Chức & Đại Sảnh Pháo Đài (`v35`)

- **Cầu nối từ Chương 7 (`src/chapter8.js`, `src/chapter7.js`, `data/quests.json`):** Khi hoàn thành hợp đồng 19/19 cổng + cấp mục tiêu (hoặc chọn Chương 8 từ Menu), game chuyển sang cảnh **Từ chối tòa nhà 30 tỷ Won** (`c8_refuse_building` cùng Yoo Jin-Ho `SHOCK → CALM` và Han Song-Yi), rồi trở về căn hộ (`c8_home_before_job`) nhận **Cửa sổ Thông Báo Chuyển Chức** tím-xanh (`DialogueSystem.showJobChangeModal` — `.job-change-theme`) và mở **Cổng Chuyển Chức Đỏ-Tím** (`PORTAL_PALETTES.crimson_purple`, tương tác `[E / F]`).
- **Đại Sảnh Pháo Đài Hiệp Sĩ (`FortressHallMap` `2240×1260`):** Màn chơi phóng rộng với camera bám mượt nhân vật, 10 ngọn lửa chậu đá xanh-tím (`BLUE_PURPLE_FLAME_PALETTE`), 3 đợt quân (`7 / 8 / 9` địch: Hiệp Sĩ Thiết Giáp Nặng `heavy_knight`, Sát Thủ Bóng Đêm `fortress_assassin`, Cung Thủ `fortress_archer`, Pháp Sư `fortress_mage`) cùng telegraph lưới pixel và tách đám `72px`.
- **Cơ chế Giáp Nặng & `Knight Killer` (`src/player.js`, `src/enemy.js`):** Vũ khí thường đánh vào địch `isArmored` bị giảm `-40%` sát thương (`0.6×`) và bật gợi ý `c8_armor_hint`; trang bị `item_knight_killer` từ Túi đồ `[I]` tăng `+30%` sát thương (`1.3×`) kèm chữ nổi **`PHÁ GIÁP!`**. Dọn xong 3 đợt mở Cổng Ngai Vàng (`[E / F]`) bước vào `IgrisThroneRoomMap` (`1920×1080`, `c8_throne_preview`) chuẩn bị cho Phân cảnh 2/3.
- **Chương 8 — Phân cảnh 2/3: Phòng Ngai Vàng & Boss Hiệp Sĩ Đỏ Thẫm Igris (`v36`, `src/boss.js`, `src/dungeon.js`, `src/chapter8.js`, `src/inventory.js`):**
  + **Phòng Ngai Vàng (`IgrisThroneRoomMap` `2240×1260`):** Phóng rộng `1.63×` với camera bám mượt + hoạt cảnh câm (lia lên Ngai Vàng Trống -> Igris bước xuống chỉ kiếm -> bật thanh máu `[CHỈ HUY QUÂN ĐOÀN]`).
  + **Boss `BloodRedIgrisBoss` (`8.200 HP`, `78 ATK`, cao `80px` = `1.74×` Jin-Woo):** Sprite 4 frame `igris_boss_sheet.png?v=31` dùng Distance-Based Gait, Hitstop `60ms`, hiệu ứng đỏ-thép; Giai đoạn 1 (`Crimson Dash Cleave`, `Bàn Tay Kẻ Thống Trị` kéo hút + bổ nứt sàn, `Liên Hoàn Kiếm Khí 5 Nhánh`) -> Giai đoạn 2 `<55% HP` (`Zig-Zag Triple Dash`, 2 đợt kiếm khí so le, `Bão Kiếm Đỏ Thẫm` 7 chữ X).
  + **Kết thúc trận & Loot:** Giữ nguyên xác Igris nằm gục trên sàn đấu (`renderCorpse`), cộng vào Túi đồ `[I]` **`Mũ Giáp Hiệp Sĩ Đỏ Thẫm [Rank S]`** (`+25 DEF, +100 HP`, mở slot trang bị `Mũ giáp`) và **`Đá Hồi Thành`**, lưu cờ `igrisDefeated` / `readyForChapter8Scene3` cho Phân cảnh 3/3.
- **Chương 8 — Phân cảnh 3/3: Địa Ngục 7 Pháp Sư, Lách Luật 00:00 & Hoàng Đế Bóng Tối `[G] ARISE` (`v37`, `src/chapter8.js`, `src/enemy.js`, `src/ally.js`, `src/player.js`, `src/vfx.js`, `ui/hud.js`):**
  + **Twist Địa Ngục & Vùng Trừng Phạt `00:00`:** Sau khi hạ Igris, 7 Cổng Đỏ & `SummonerMageEnemy` kèm biển 12–15 Hiệp Sĩ xuất hiện (`[ HÃY SỐNG SÓT CÀNG LÂU CÀNG TỐT! ]`). Khi trụ 30s hoặc `HP ≤ 25%`, đồng hồ điểm `00:00` đẩy Jin-Woo sang Sa Mạc Vùng Trừng Phạt `15s` rồi kích hoạt hồi đầy **100% HP/MP + Reset toàn bộ Hồi chiêu**, quay lại Phòng Ngai Vàng có mũi tên đỏ chỉ hướng săn sạch `7/7` Pháp Sư.
  + **Thăng Cấp Ẩn & 3 Lần `[G] ARISE`:** Chuỗi bảng `Pháp Sư Chiêu Hồn → Hoàng Đế Bóng Tối` (`+10 INT`, `+150 Max MP`, hiển thị Chức nghiệp trong `[C]`), kích hoạt VFX `shadow/` từ `Game-effect-main` qua 3 lần bấm `[G]` thu phục `Kỵ Sĩ Bóng Tối Igris` (`shadow_igris_sheet.png?v=31` 4 frame) cùng 3 Chiến Binh Bóng Tối.
  + **Kỹ Năng `[G] ARISE` Toàn Cục:** Ô kỹ năng thứ 7 (`40 MP`, `18s CD`, icon `skill_arise.png?v=31`) triệu hồi `Shadow Igris` (4-frame Distance-Based Gait + cleave `SHADOW_MONARCH_PALETTE`) và `2` Chiến Binh Bóng Tối trong `20s` xuyên suốt mọi chương.
- **Asset Chương 8 (`scripts/prepare_chapter8_igris.py`):** Đã vá sạch logo Gemini trên `job_change_fortress_hall.png` & `igris_throne_room.png`, tách nền `fortress_knight.png`, xử lý `skill_arise.png` (`256×256`), trích xuất `shadow_igris_sheet.png` bảo toàn đôi mắt trắng, và tự động chuyển sắc thành bộ giáp thép Đỏ Thẫm `igris_boss_sheet.png` (`1788×428`).

### Chuyển động và va chạm trong chiến đấu

Jin-Woo nghiêng theo hướng chạy, thở nhẹ khi đứng, bám chân khi co giãn và có bụi bước chân. `Space` để lại tối đa ba tàn ảnh. `J` nhích tới kèm vệt chém. Đòn cuối combo và đòn phá Tàng Hình dừng hình 55 ms khi trúng, `Q` 60 ms và `U` 65 ms. Đòn nặng của Boss cũng có dừng hình. Đòn trượt không kích hoạt dừng hình. Mục tiêu chớp trắng với bộ đếm 80 ms, có lực đẩy, tia lửa và rung giảm dần theo hướng va chạm.

### Tạo ảnh và kiểm thử Chương 7

- Chạy `python -B scripts/prepare_elemental_bosses.py` với Pillow và NumPy để chuyển năm ảnh nguồn 2×2 thành năm dải ngang bốn khung `*_boss_sheet.png?v=25`, đồng thời tách đôi `assets/sprites/dungeon_chest_sheet_raw.png` thành dải rương đóng/mở `assets/sprites/dungeon_chest_sheet.png?v=26`. Thứ tự khung Boss gồm thủ thế, sải bước, gồng và tung đòn. Mỗi dải dùng ô đồng kích thước, căn giữa ngang và sát đáy. Ảnh nguồn quay trái, Canvas lật khi Boss hướng phải.
- `python -B scripts/prepare_chapter7_maps.py` xử lý xóa logo Gemini góc dưới phải cho 2 bản đồ phòng mới (`c_rank_ancient_ruins.png`, `c_rank_amber_mine.png`) và 4 đấu trường Boss (`boss_arena_ice.png`, `boss_arena_lightning.png`, `boss_arena_water.png`, `boss_arena_fire.png`, nạp `?v=27`). `python -B scripts/prepare_chapter7_part2.py` xử lý sạch logo cho bãi tập kết `c_rank_gate_staging_industrial.png` và tách nền giữ chi tiết trắng cho `ahn_sangmin.png`, `raid_camp_mat.png` (`?v=28`). `python -B scripts/prepare_chapter7_grinding.py` vẫn dùng cho bản đồ cũ, Han, lính và ảnh đơn cũ. Màu thời tiết và vùng báo chiêu lưới pixel 4×4 được vẽ bằng Canvas trong `src/elements.js`.
- Chạy `node scripts/test_chapter7.mjs`, `node scripts/test_shop.mjs` và `node scripts/test_cartenon_targets.mjs`. Để thử nhanh trong trình duyệt, nhấn `Ctrl + Shift + U` ở màn chọn nhân vật, chọn Chương 7 rồi đến Cổng Xanh.

---

## 4. Hệ thống Asset & Quy ước xử lý ảnh

### Sung Jin-Ah ở bệnh viện và căn hộ

Chương 1, 4, 5 và 7 dùng chung `assets/sprites/sung_jinah.png?v=23`. Cấu hình `npc_sister` trong [quests.json](data/quests.json) quy định đường dẫn và tỷ lệ 0,9. Khi hiển thị, Jin-Ah cao 42 px cạnh Jin-Woo 46 px ở Chương 1 và 7, hoặc 48 px cạnh Jin-Woo 53 px ở Chương 4 và 5. Cảnh trở về cuối Chương 5 và cuộc gọi đầu Chương 7 dùng chung vị trí cạnh bàn ăn.

Để tạo lại ảnh, chạy `python -B scripts/prepare_jinah.py` với Pillow. Script giữ nguyên `sung_jinah_raw.png`, làm trắng góc dưới phải 15% × 15% trên bản xử lý, lấy màu giữa các ô của lưới 128 × 128 rồi tách nền và cắt gọn thành PNG 48 × 98 px. Khi thay bố cục ảnh gốc, cần kiểm tra lại các điểm ở khe tay, khe chân, cổ áo và tất trong script.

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

Các hạng mục đã có khung dữ liệu hoặc tài nguyên nền cho giai đoạn kế tiếp (Chương 9 / Cổng Đỏ Tiên Băng & Quân đoàn Bóng tối mở rộng):
- **Mở rộng Quân đoàn Bóng tối (Red Gate / Demon Castle Return):** Hiện đã có sẵn **8 sprite bóng tối đã tách nền** còn lại trong `assets/sprites/` (`beru.png`, `tank.png`, `iron.png`, `tusk.png`, `kaisel.png`, `bellion.png`, `greed.png`, `jima.png`), sẵn sàng gắn vào `ShadowArmyManager` cho Chương 9+ (Cổng Đỏ Hội Bạch Hổ / Baruka / Jeju).
- **Mở khóa 2 thẻ Thợ săn bí ẩn còn lại:** Bổ sung nhân vật có thể chơi hoặc chế độ chơi mới ở màn hình Chọn Thợ Săn.
- **Âm thanh (SFX / BGM) & Lưu trạng thái chi tiết:** Hiện game chưa tích hợp nhạc nền BGM/SFX đầy đủ cho từng kỹ năng mới và lưu toàn bộ trạng thái nhân vật giữa các lần tải trang.
