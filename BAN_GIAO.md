# Nhật ký sửa lỗi và kiểm thử game

## 18/12/2026 — Sửa lỗi mảnh băng Băng Hùng Vương (`frost_yeti`) Chương 7

### Nguyên nhân & Thay đổi
- **Mảnh băng khi đáp đất tự hủy ngay frame 0 (`src/boss.js` dòng 2290–2293):** Khi Băng Hùng Vương đáp đất sau cú nhảy kết thúc chuỗi mưa trụ băng (`Avalanche Leap Slam`) ngay tại tâm mục tiêu, 8 `ice_shard` (`speed = 320`, `r = 14`) trước đây sinh tại đúng tâm `(this.x, this.y)`. Cuối cùng frame đó (`dt = 0.05`), `updateFields` di chuyển mảnh băng ra `16px < (r + 10 = 24px)`, khiến cả 8 mảnh va chạm ngay lập tức với mục tiêu đứng yên và tự xóa (`f.age = f.duration`) trước khi kịp tỏa ra, làm `node scripts/test_chapter7.mjs` dừng tại dòng 197 (`Frost Yeti barrage sequence failed at stage 0`).
- **Đã sửa (`src/boss.js`):** Sinh 8 mảnh `ice_shard` ở vành ngoài bán kính `32px` theo góc bay `sa` (`this.x + Math.cos(sa) * 32`, `this.y + Math.sin(sa) * 32`), giúp mảnh băng tỏa ra `48px` khỏi tâm đáp ngay ở frame đầu (trên `24px` hitbox kể cả khi `ty` bị kẹp biên tại `stage = 18`, `distY = 400`).

### Kiểm tra
- Đã kiểm tra cân bằng cú pháp JS của `src/boss.js` bằng Python (`OK`).
- **Chưa chạy được Node trên máy này:** Cả môi trường sandbox lẫn host đều không có lệnh `node` (`The term 'node' is not recognized`), nhờ đội QA chạy lại `node scripts/test_chapter7.mjs` và bộ test Node để xác nhận pass.

---

## 18/12/2026 — Sửa 3 lỗi Chương 8 và xác nhận tiến trình ARISE sau v37

### Quy tắc cốt truyện
- Chơi lại Chương 1–7 bắt đầu ở thời điểm Jin-Woo chưa chuyển chức. Chương 7 không có chức nghiệp Hoàng Đế Bóng Tối hay phím G, kể cả khi bản lưu đã ghi nhận hoàn thành Chương 8. Đây là hành vi đúng. Không dùng riêng cờ `shadowMonarchAwakened` để mở G khi tải chương cũ.
- Chương 8 mở G sau khi thăng chức. Ba lần G cạnh xác Igris thuộc nghi thức. Sau nghi thức mới dùng G để triệu hồi trong chiến đấu. Khi phát triển Chương 9, cần kế thừa chức nghiệp và kỹ năng từ cuối Chương 8.

### Thay đổi
- **Treo ở lần G đầu tiên.** Điểm cuối của tua bóng tối có thể vượt chiều dài thực, khiến phép lũy thừa sinh `NaN`. Đã giới hạn điểm cuối trong `Game-effect-main/src/fx/shadow/shadow-tendrils.js` và bỏ qua tọa độ không hữu hạn trước vòng lặp vẽ đường trong `Game-effect-main/src/core/painter.js`. Lỗi cũ có thể treo tab dù Console trống.
- **Bảng nhiệm vụ.** `src/chapter8.js` khởi tạo nhiệm vụ lúc chuyển bản đồ, sau lần cập nhật hợp đồng cuối cùng của Chương 7. Đã bỏ giao diện hợp đồng và các mục tiêu Skeleton cũ. `data/quests.json` khai báo các bước nhận nhiệm vụ, vào pháo đài, dọn ba đợt, hạ Igris, trụ trước quân đoàn, sống sót ở sa mạc, săn pháp sư và trích xuất. Khi trở về từ sa mạc, tiến độ tiếp tục trên cùng nhiệm vụ.
- **Lệnh kiểm thử.** `src/main.js`, `src/chapter8.js` và `ui/dialogue.js` dọn hộp thoại và chờ chuyển cảnh đang chạy kết thúc. `window.__jumpToCh8Twist()` vào thẳng cảnh sau khi hạ Igris, có 7 pháp sư và xác Igris. Gọi lại không cộng trùng mũ hay đá. `window.__jumpToIgris()` dành cho trận đấu và `window.__jumpToCh8Arise()` dành cho nghi thức.

### Kết quả kiểm thử
- Chrome qua `http://127.0.0.1:8081/`, phiên riêng 1366×768. Đã thử chọn thẳng Chương 8 và chuyển từ Chương 7 với 19/19 cổng, cấp 18. Bảng nhiệm vụ đúng ở nhà, cả ba đợt 7/8/9 địch, Igris, quân đoàn, sa mạc, bộ đếm pháp sư và nghi thức G. Đã chờ hiệu ứng đầu tiên chạy rồi nhấn tiếp đến lần ba, xác nhận Igris và ba chiến binh xuất hiện. Không ghi nhận lỗi Console, cảnh báo hay yêu cầu mạng thất bại trong các lượt này.
- Đã thử nhảy vào cảnh bảy pháp sư từ màn chọn chương và hộp nhận nhiệm vụ, gọi lặp, nhảy đến nghi thức, tải lại rồi chọn Chương 7. Ô G ẩn và kỹ năng khóa đúng cốt truyện. Các lượt kiểm thử có đặt trước tiến độ, vị trí, HP và thời gian để kiểm tra chuyển cảnh, chưa đánh giá lại độ khó.
- `node scripts/test_chapter8_arise.mjs` đạt 540 khung hình với ba giá trị seed từng gây lỗi (9, 11, 13). Chrome kiểm tra thêm 20 seed ở 60 khung hình/giây mô phỏng. `test_shop.mjs` và `test_cartenon_targets.mjs` đạt.
- **Còn tồn tại riêng ở Chương 7.** `node scripts/test_chapter7.mjs` vẫn dừng tại dòng 197 với `Frost Yeti barrage sequence failed at stage 0`. Đã gặp trước bản sửa này. Chưa sửa đòn đánh hay bài kiểm tra Frost Yeti.

---

## 18/12/2026 — Chương 8 Phân cảnh 3/3: Địa Ngục 7 Pháp Sư, Lách Luật 00:00 & Hoàng Đế Bóng Tối `[G] ARISE` (v37)

### Thay đổi đã triển khai
- **Cú Twist Địa Ngục 7 Pháp Sư & Biển Hiệp Sĩ (`src/enemy.js`, `src/chapter8.js`):**
  + Ngay sau khi nhặt `Mũ Giáp Hiệp Sĩ Đỏ Thẫm` & `Đá Hồi Thành` (hội thoại `c8_igris_defeated`), mở **7 Cổng Đỏ** tại 7 góc Phòng Ngai Vàng `2240×1260` kèm cảnh báo `[ NHIỆM VỤ CHUYỂN CHỨC THỰC SỰ BẮT ĐẦU: HÃY SỐNG SÓT CÀNG LÂU CÀNG TỐT! ]` và thoại `c8_twist_hearthstone`.
  + Bổ sung `SummonerMageEnemy` (`950 HP`, đứng trên vòng ấn ký đỏ cạnh Cổng Đỏ, bắn cầu phép đỏ truy đuổi + vòng nguyền AoE, gọi thêm lính mỗi `4.5s–5.5s`) cùng biển **12–15 quái** (`FortressEnemy`, tách đàn `68px` mềm) và đồng hồ sinh tồn cạnh trên.
- **Lách Luật `00:00 VÙNG TRỪNG PHẠT SA MẠC` & Săn `7/7` Pháp Sư (`src/chapter8.js`, `src/penalty.js`, `src/player.js`):**
  + Khi trụ đủ `30s` (hoặc `HP <= 25%`), đồng hồ điểm `00:00` → `[ THẤT BẠI NHIỆM VỤ HÀNG NGÀY — CHUYỂN ĐẾN VÙNG TRỪNG PHẠT! ]` → thoại `c8_daily_loophole` → chuyển sang `DesertPenaltyMap` sinh tồn áp lực cao **15 giây** trước Rết Khổng Lồ.
  + Vượt qua 15s kích hoạt `[ HOÀN THÀNH HÌNH PHẠT — KÍCH HOẠT HỒI PHỤC TRẠNG THÁI! ]` hồi **100% HP/MP & làm mới toàn bộ hồi chiêu** (`player.refreshAllCooldowns()`), dịch chuyển ngược về Phòng Ngai Vàng cập nhật mục tiêu **`Tiêu diệt toàn bộ 7 Pháp Sư Triệu Hồi (X/7)`** với **mũi tên đỏ chỉ hướng ở rìa màn hình** (`renderScreenOverlay`).
  + Hạ đủ `7/7` Pháp Sư đóng sập 7 Cổng Đỏ, toàn bộ biển Hiệp Sĩ gục xuống thành xác tỏa khói tím-đen (`fallenKnights`), bật `ui/quest-complete`.
- **Thăng Cấp Chức Nghiệp Ẩn & 3 Lần Bấm `[G] ARISE` (`src/chapter8.js`, `src/vfx.js`, `src/sceneManager.js`, `ui/panels.js`):**
  + Chuỗi 3 cửa sổ Hệ Thống (`Pháp Sư Chiêu Hồn` → nứt vỡ lóe sáng → **`Hoàng Đế Bóng Tối`**): cập nhật Chức nghiệp trong `[C]` thành `Hoàng Đế Bóng Tối`, cộng **`+10 INT` & `+150 Max MP`** (`bonusMaxMp`), mở thông báo kỹ năng `[G] ARISE` (`assets/icons/skill_arise.png?v=31`).
  + Tái hiện đúng **3 lần bấm `[G]`** cạnh xác Igris bằng VFX hệ `shadow/` (`dark_explosion`, `shadow_tendrils`, `hex_sigil`, `shadow_flames`, `SHADOW_MONARCH_PALETTE`): Lần 1 & 2 thất bại (`Còn 2 / 1 lần thử`), Lần 3 phát thoại `c8_arise_command`, chớp sáng toàn màn hình và triệu hồi **`Kỵ Sĩ Bóng Tối Igris` (`shadow_igris_sheet.png?v=31` 4 frame)** cùng 3 Chiến Binh Bóng Tối.
- **Kỹ năng `[G] ARISE` sau chuyển chức và AI 4 khung hình cho Shadow Igris**
  + Thêm ô kỹ năng thứ 7 `#slot-arise` (`40 MP`, `18s CD`) trên hotbar, bảng Kỹ năng `[K]` và `.controls-hint`.
  + Sau nghi thức Chương 8, `ShadowArmyManager` triệu hồi Shadow Igris và 2 Chiến Binh Bóng Tối trong 20 giây. Igris có hoạt ảnh 4 khung hình, tàn ảnh tím và sát thương theo INT + ATK. Hết giờ, quân đoàn tan thành khói đen và trở về bóng Jin-Woo. Kỹ năng khóa khi chơi lại Chương 1–7.
  + Hỗ trợ `window.__jumpToCh8Twist()` và `window.__jumpToCh8Arise()` cho QA; đồng bộ ESM `?v=37`.

### Kiểm tra đã chạy & Hạng mục bàn giao QA
- Đã chạy kiểm tra Python: JSON `data/quests.json`, `index.html` (`#slot-arise`, `main.js?v=37`), đồng bộ `?v=37` không trùng lặp trên toàn bộ `src/` & `ui/`, cân bằng cú pháp JS, 7 tọa độ Cổng Pháp Sư trên `IgrisThroneRoomMap` (`2240×1260`), và asset `shadow_igris_sheet.png` / `skill_arise.png`.
- Đã kiểm thử bổ sung trên Chrome và Node. Xem kết quả và giới hạn trong mục sửa lỗi đầu tệp.

---

## 18/12/2026 — Chương 8 Phân cảnh 2/3: Phòng Ngai Vàng & Tử Chiến Hiệp Sĩ Đỏ Thẫm Igris (v36)

### Thay đổi đã triển khai
- **Sprite Boss `assets/sprites/igris_boss_sheet.png` (`scripts/prepare_chapter8_igris.py`):**
  + Vì `assets/sprites/igris_boss_sheet_raw.png` chưa có sẵn trong thư mục nguồn, script tự động chuyển sắc từ `shadow_igris_sheet.png` (`1788×428`, 4 khung căn giữa ngang & sát đáy, hướng gốc quay trái `-1`) sang bộ **giáp thép Đỏ Thẫm**, lưỡi đại kiếm thép sáng và luồng chém đỏ-trắng (khử các đốm tím lơ lửng Frame 2, bảo toàn đường viền đen).
- **Phòng Ngai Vàng Khổng Lồ & Camera Lia (`src/dungeon.js`, `src/camera.js`, `src/chapter8.js`):**
  + Mở rộng `IgrisThroneRoomMap` lên **`2240×1260`** (~`1.63×` khung nhìn `1376×768`) với `Camera.update(..., customSpeed)` bám mượt và khóa biên chuẩn (không hở viền đen), `colliders` chỉ ôm tường/cột/ngai vàng phía trên để trọn sàn đấu trung tâm hoàn toàn trống.
  + **Hoạt cảnh xuất hiện câm kinh điển (`updateLocked`):** Jin-Woo bước dọc thảm đỏ vào sảnh -> camera lia lên **Ngai Vàng Trống** -> **Igris** lặng lẽ bước xuống, không thoại, giơ đại kiếm chỉ thẳng về phía Jin-Woo -> rung màn hình + bật thanh máu giữa cạnh trên **`HIỆP SĨ ĐỎ THẪM IGRIS [CHỈ HUY QUÂN ĐOÀN]`** (`ui/hud.js` hỗ trợ `badgeText` & tên pha đầy đủ).
- **Boss `BloodRedIgrisBoss` 2 Giai Đoạn (`src/boss.js`, `data/quests.json`):**
  + Chiều cao `80px` (`1.74×` Sung Jin-Woo), **Distance-Based Gait (`Frame 0 <-> Frame 1`)** mượt không nhún lò cò, `Frame 2` khi gồng/chỉ kiếm, `Frame 3` khi bổ kiếm kèm **Hitstop `60ms` + Hit Flash + rung camera mạnh**, hiệu ứng đỏ-thép từ `Game-effect-main` (chưa dùng VFX Shadow).
  + Chỉ số `8.200 HP` (`~1.64×` Boss Chương 7), `78 ATK`, `isArmored = true` (tương thích cơ chế `Knight Killer`).
  + **Giai đoạn 1 (`100% -> 55% HP` — `Giai đoạn 1: Kiếm Thuật & Niệm Lực`):** `Crimson Dash Cleave` (4 tàn ảnh đỏ), **Niệm Lực Kéo Hút (`Bàn Tay Kẻ Thống Trị`)** kéo Jin-Woo rồi bổ nứt sàn đá (cắt kéo bằng `[Space]`), và **Liên Hoàn Kiếm Khí 5 Nhánh**.
  + **Giai đoạn 2 (`< 55% HP` — `Giai đoạn 2: Sát Ý Đỏ Thẫm`):** Chuyển pha `0.7s` cắm kiếm tạo xung kích đỏ -> `Zig-Zag Triple Dash`, kiếm khí 5 nhánh 2 đợt so le, và **Bão Kiếm Đỏ Thẫm (`Crimson Judgment`)** khóa 7 đường cắt chữ X pixel chớp nhoáng.
- **Giữ Xác & Chiến Lợi Phẩm Nguyên Tác (`src/boss.js`, `src/inventory.js`, `ui/panels.js`, `src/sceneManager.js`):**
  + Khi `hp <= 0`: khóa `hp = 0`, dọn sạch telegraph/kiếm khí và **giữ nguyên xác Igris nằm gục trên sàn** (`renderCorpse`) cho Phân cảnh 3/3 `ARISE`.
  + Bổ sung slot trang bị `helmet` (`Mũ giáp`) trong `InventoryManager` & `SystemPanels`, rớt **`Mũ Giáp Hiệp Sĩ Đỏ Thẫm [Rank S]`** (`+25 DEF, +100 HP`) + **`Đá Hồi Thành`**, lưu cờ `recordIgrisDefeated()`, phát thoại `c8_igris_defeated`.
  + Bổ sung `window.__jumpToIgris()` hỗ trợ QA vào thẳng Phòng Ngai Vàng kiểm thử nhanh; đồng bộ ESM `?v=36`.

### Kiểm tra đã chạy & Hạng mục bàn giao QA
- Đã chạy `python -B scripts/prepare_chapter8_igris.py` và kiểm tra trực quan `igris_boss_preview.png`.
- Đã chạy script kiểm tra Python: JSON `data/quests.json`, đồng bộ `?v=36` không trùng module, cân bằng cú pháp JS, collider `IgrisThroneRoomMap` (`2240×1260`) sàn trung tâm thông thoáng 100%, và sự tồn tại `assets/sprites/igris_boss_sheet.png`.
- Đã kiểm tra bổ sung trên Chrome sau v37. Igris vào pha 2 và chuyển sang cảnh bảy pháp sư. Các kết quả Node được ghi ở đầu tệp.

---

## 18/12/2026 — Chương 8 Phân cảnh 1/3: Cầu nối 30 tỷ Won, Hộp thoại Chuyển Chức & Đại Sảnh Pháo Đài Hiệp Sĩ (v35)

### Thay đổi đã triển khai
- **Xử lý tài nguyên Chương 8 (`scripts/prepare_chapter8_igris.py`):**
  + Xóa sạch logo Gemini góc dưới-phải trên `assets/maps/job_change_fortress_hall.png` (`2720×1530`) và `assets/maps/igris_throne_room.png` (`2720×1530`).
  + Tách sprite sheet 2×2 `assets/sprites/shadow_igris_sheet_raw.png` -> `assets/sprites/shadow_igris_sheet.png` (`1788×428`, căn giữa ngang & sát đáy) bằng **flood-fill từ 4 biên ngoài từng frame** để bảo toàn 100% đôi mắt trắng phát sáng và vá tinh gọn chấm sao nhỏ sát mũi áo choàng đỏ Frame 3 mà không cắt cụt.
  + Tách nền `assets/sprites/fortress_knight_raw.png` -> `assets/sprites/fortress_knight.png` (`1182×1660`) và vá icon `assets/sprites/skill_arise_raw.png` -> `assets/icons/skill_arise.png` (`256×256` `NEAREST`).
  + **Lưu ý file nguồn còn thiếu:** Chưa có file `assets/sprites/igris_boss_sheet_raw.png` trong dự án nên script log `SKIP` cho `igris_boss_sheet.png` (không ảnh hưởng Phân cảnh 1/3; cần bổ sung ở Phân cảnh 2/3 đấu Boss Igris).
- **Cầu nối cuối Chương 7 → Mở đầu Chương 8 (`src/chapter7.js`, `src/chapter8.js`, `src/sceneManager.js`, `ui/dialogue.js`, `ui/hud.css`):**
  + Khi xong 19/19 cổng + cấp mục tiêu ở Chương 7 (hoặc chọn thẳng Chương 8 ở Menu Chọn Chương, `Ctrl+Shift+U` mở tới Chương 8), chuyển sang **Cảnh Từ Chối Tòa Nhà 30 tỷ Won** (`c8_refuse_building`: Yoo Jin-Ho `SHOCK → CALM`, Han Song-Yi chứng kiến), rồi về căn hộ (`c8_home_before_job`).
  + Hiển thị **Cửa sổ Chuyển Chức Hệ Thống** (`DialogueSystem.showJobChangeModal` với theme tím-xanh `.job-change-theme`) và mở **Cổng Chuyển Chức Đỏ-Tím** (`PORTAL_PALETTES.crimson_purple` trong `src/vfx.js`) giữa căn hộ (`[E / F] Bước vào Cổng Chuyển Chức`).
- **Đại Sảnh Pháo Đài Hiệp Sĩ 2240×1260 & Cơ chế Thiết Giáp (`src/dungeon.js`, `src/enemy.js`, `src/player.js`, `src/chapter8.js`, `src/main.js`, `data/quests.json`):**
  + `FortressHallMap` (`2240×1260`, camera bám mượt nhân vật, 10 chậu lửa xanh-tím dùng `BLUE_PURPLE_FLAME_PALETTE` chỉ giữ ngọn lửa).
  + 3 đợt quân (`waves`: `7 / 8 / 9` địch gồm `heavy_knight`, `fortress_assassin`, `fortress_archer`, `fortress_mage`) với `FortressEnemy` trong `src/enemy.js`, phân tách đám `72px` mềm và telegraph pixel-grid 4×4.
  + **Cơ chế Giáp Nặng + `Knight Killer` (`src/player.js`):** Vũ khí thường đánh vào `isArmored` giảm `-40%` (`0.6×`) và kích hoạt gợi ý mở túi `[I]` một lần (`c8_armor_hint`); trang bị `item_knight_killer` (`armoredBonus > 0`) tăng `+30%` sát thương (`1.3×`) kèm chữ nổi **`PHÁ GIÁP!`**.
  + Dọn xong 3 đợt mở khóa Cánh cổng Sắt khổng lồ (`[E / F] Tiến vào Phòng Ngai Vàng`) chuyển mượt sang `IgrisThroneRoomMap` (`1920×1080`) kèm thoại nhá hàng `c8_throne_preview` cho Phân cảnh 2/3.
- **Đồng bộ ESM `?v=35`:** Toàn bộ module liên kết trong `index.html`, `src/main.js`, `src/chapter7.js`, `src/chapter8.js`, `src/boss.js`, `src/sceneManager.js`, `ui/prologue.js` đều nạp chung `?v=35`.

### Kiểm tra đã chạy & Hạng mục bàn giao QA
- Đã chạy kiểm tra bằng Python: parse `data/quests.json` (`chapter8` + 5 sự kiện `c8_*`), kiểm tra cân bằng ngoặc/imports JS (`?v=35`) và kiểm tra hình học `canStand` trên `FortressHallMap` (`2240×1260`), `IgrisThroneRoomMap` (`1920×1080`) và `Chapter4Map`.
- Đã kiểm tra bổ sung cả hai cách vào Chương 8 trên Chrome sau v37. Xem điều kiện thử nghiệm và kết quả ở đầu tệp.

---

## 17/12/2026 — Chương 7 v34 · Lời thoại sau Boss, cổng thoát và vị trí Ahn Sang-Min

### Ba lỗi đã sửa

- **Lời thoại khi cày tự do** — `src/chapter7.js` kiểm tra số cổng đã hoàn thành trước khi cộng thưởng. Lần đầu từ 18 lên 19 vẫn phát `c7_post_gate_19`. Những lượt bắt đầu khi đã đủ 19 cổng dùng `c7_post_gate_free`, kể cả sau khi tải lại. Jin-Ho nhắc đã thu gom tinh thể và Han không nhắc lại mốc #19 khi thu dọn. Các câu mới và nhãn cổng nằm trong `data/quests.json`. Không thêm trường vào bản lưu.
- **Cổng thoát sau Boss** — Thưởng và tiến độ vẫn được lưu ngay khi thắng. Trong lúc Jin-Ho chạy tới, nhân vật tạm dừng và không thể dịch chuyển bằng T. Cổng xanh chỉ mở sau khi đóng hội thoại. Các lần bấm E/F sớm được xóa, kể cả khi đứng sẵn tại chỗ cổng sẽ xuất hiện. Muốn rời phòng phải nhấn lại E hoặc F. Trong `src/ally.js`, nếu Jin-Ho bị vật cản chặn, hội thoại vẫn bắt đầu sau thời gian đi dự kiến cộng một giây.
- **Ahn Sang-Min** — Trong `src/chapter7.js`, đổi điểm đứng khi đối thoại sang (520, 426) tại công viên và (605, 422) tại bãi công nghiệp, điều chỉnh đường vào ở bãi công nghiệp. Bảng tên Jin-Ho không còn che Ahn. Giữ nguyên nội dung và cờ sự kiện `ahnSangMinEventDone`.

`index.html` và `src/main.js` nạp các mô-đun đã sửa với `?v=34`. Giữ nguyên đồ họa, kỹ năng, sát thương và phần thưởng.

### Kết quả kiểm thử

- Chrome 1366 × 768 trên `127.0.0.1:8081` với bản lưu riêng. Đã đặt mốc tiến độ, vị trí và hạ HP quái trong phiên thử để tái hiện từng trường hợp. Các lượt này ghi nhận 0 lỗi Console, 0 cảnh báo và 0 yêu cầu mạng lỗi.
- Thử giữ F, bấm E và T ngay sau khi thắng tại vị trí cổng ở lượt 1, lượt 19 và lượt cày tự do sau khi tải lại. Không bỏ qua thoại, không tự rời phòng. Cổng mở đúng một lần sau hội thoại và nhận lần bấm E/F mới. Cảnh bất ngờ sau cổng 1 và kết thúc hợp đồng 19/19 vẫn chạy.
- Đã xem cảnh Ahn ở cả hai khu tập kết, kiểm tra đường đi với vùng va chạm và thử chuyển từ cổng 14 sang 15, tải lại rồi qua cổng 16. Sự kiện không lặp. Mô phỏng chặn đường Jin-Ho cũng chỉ kích hoạt hội thoại một lần.
- `node scripts/test_shop.mjs` và `node scripts/test_cartenon_targets.mjs` đạt. `node scripts/test_chapter7.mjs` vẫn dừng tại dòng 197 khi kiểm tra mảnh băng Băng Hùng Vương ở stage 0. Bản này không sửa bài test Boss hoặc lỗi sát thương sát mép đấu trường đã phát hiện ở v33.

---

## 16/12/2026 — Nâng cấp Chương 7 Đợt 3/3: Luân phiên địa điểm Seoul & Sự kiện Ahn Sang-Min Cổng #14 (v33)

### Thay đổi
- **Luân phiên bản đồ khu tập kết & hoạt cảnh di chuyển giữa 19 Cổng (`data/quests.json`, `src/sceneManager.js`, `src/dungeon.js`, `src/chapter7.js`):**
  + Khai báo `chapter7.sites` trong `data/quests.json` luân phiên 8 địa điểm quanh Seoul giữa bãi công nghiệp (`c_rank_gate_staging_industrial.png?v=28`) và công viên (`d_rank_gate_meeting.png`).
  + `ContractMap` hỗ trợ đồng thời 2 bố cục khu tập kết chuẩn `[F9]`: bãi công nghiệp (collider ôm hàng rào, xe tải/xe cứu thương, dải bê tông rìa; bạt cắm trại ở `455, 552`) và công viên (giữ nguyên collider `DRankParkMap`; bạt cắm trại dịch sang khoảng trống `830, 442`).
  + Thêm `SceneManager.startSiteTravelTransition(...)` (`~1.80s`) dựng thẻ thông báo holographic `[ DI CHUYỂN TỚI CỔNG HẠNG C TIẾP THEO (#X / 19) ]` kèm tên khu vực mới và thanh tiến trình quét xanh mỗi khi kết thúc tương tác sau một Cổng đã dọn.
- **Sự kiện cốt truyện Cổng #14 / #15 — Trưởng phòng Hội Bạch Hổ `Ahn Sang-Min` (`data/quests.json`, `src/chapter7.js`, `src/sceneManager.js`, `src/dungeon.js`):**
  + Khi hoàn thành Cổng #14 bước ra ngoài (`cleared >= 14 && cleared < 19 && !ahnSangMinEventDone`), `Ahn Sang-Min [Hội Bạch Hổ]` (`assets/sprites/ahn_sangmin.png?v=28`) xuất hiện từ rìa khu tập kết, tiến tới cạnh tấm bạt và Jin-Woo, chào hỏi lịch thiệp kèm biểu cảm `CALM`.
  + Chạy hội thoại `c7_ahn_sangmin`: Ahn Sang-Min giới thiệu thuộc Phòng Quản lý 2 Hội Bạch Hổ, nghi ngờ Jin-Woo Tái Thức Tỉnh, mời gia nhập kèm danh thiếp và để mắt tới tân binh **Han Song-Yi** (gài tiền đề cho mạch **Cổng Đỏ Tiên Băng**). Jin-Woo từ chối khéo, Yoo Jin-Ho bật `SWEAT` ngạc nhiên, sau đó Ahn rời đi và lưu cờ `ahnSangMinEventDone` vào `sl_c7_save` để chỉ kích hoạt 1 lần duy nhất trước khi cả đội di chuyển sang Cổng #15.
- Đồng bộ `?v=33` trên `index.html`, `ui/prologue.js`, `src/main.js`, `src/chapter7.js`, `src/dungeon.js`, `src/boss.js` và bổ sung test 2 layout Hub + persistence vào `scripts/test_chapter7.mjs`.

### Kiểm thử & Bàn giao
- **Đã chạy:** Script Python kiểm tra tĩnh (`data/quests.json` hợp lệ đủ `sites`, `ahn`, `npc_ahn_sangmin` và 7 câu thoại `c7_ahn_sangmin`, cân bằng ngoặc 8 file JS, không trùng import, đồng bộ `?v=33`, kiểm tra hình học collider xác nhận toàn bộ điểm spawn, cổng, Jin-Ho, 4 NPC trên bạt và đường đi vào/ra của Ahn Sang-Min trên cả 2 map Hub `c_rank_gate_staging_industrial` và `d_rank_gate_meeting` đều thông thoáng không kẹt collider).
- **Chưa chạy tại máy này (nhường bên kiểm thử ngoài):** Chưa chạy `node scripts/test_chapter7.mjs` (máy không cài `node` trong PATH) và chưa chạy kiểm thử trình duyệt Chrome thực tế.

---

## 16/12/2026 — Nâng cấp Chương 7 Đợt 2/3: Bãi tập kết khu công nghiệp, Bạt cắm trại, Yoo Jin-Ho đi cùng & Hoạt cảnh Cổng #1 (v32)

### Thay đổi
- **Xử lý sạch 3 tài nguyên mới (`scripts/prepare_chapter7_part2.py`, `?v=28`):**
  + `assets/maps/c_rank_gate_staging_industrial.png` (`2720×1530`): vá liền mạch góc dưới-phải xóa sạch 100% logo Gemini.
  + `assets/sprites/ahn_sangmin.png` (`662×1574` RGBA, chuẩn bị sẵn cho đợt 3) và `assets/sprites/raid_camp_mat.png` (`2059×1237` RGBA): xóa vùng góc dưới-phải, chạy flood-fill từ viền ngoài tách nền trắng giữ nguyên chi tiết trắng bên trong (áo sơ mi trắng, nắp thùng đá & cốc giấy), khử viền trắng mờ và cắt gọn sắc nét.
- **Khu chờ cắm trại trải bạt ngoài Cổng Hạng C (`src/dungeon.js`, `src/chapter7.js`, `src/main.js`):**
  + Đổi bản đồ khu tập kết `hub` sang `c_rank_gate_staging_industrial.png?v=28` (gỡ `dRankParkMap` khỏi `terrain.hub`, đặt collider bám hàng rào/công trình rìa ngoài giữ trọn sân nhựa trung tâm trống thoáng `[F9]`).
  + Bỏ hoàn toàn bàn ghế gỗ cũ; trải tấm bạt `raid_camp_mat.png?v=28` phẳng trên nền đất phía dưới-trái khu tập kết (không đặt collider đè lên bạt) và xếp **Han Song-Yi** cùng **3 thợ săn dự bị** ngồi nghỉ/trò chuyện (bóng thoại ngẫu nhiên) ngay trên bạt; **Yoo Jin-Ho** đứng sẵn sàng bên cạnh Jin-Woo.
- **Yoo Jin-Ho đồng hành cùng Sung Jin-Woo trong hầm ngục (`src/ally.js`, `src/dungeon.js`, `src/chapter7.js`):**
  + Bổ sung `ContractJinHoAlly`: đi theo bọc hậu ở khoảng cách `82–130px` qua tất cả 5 phòng nhánh (`01–3B`), thỉnh thoảng đánh phụ nhẹ quái áp sát mà không tranh kết liễu, giữ vị trí rìa an toàn và bật `SHOCK`/`SWEAT` cổ vũ khi Boss ra chiêu ở phòng `06`, giảm `90%` sát thương nhận vào và khóa sàn HP `≥ 30%` kèm tự hồi phục để không bị gục giữa hầm ngục.
- **Tương tác sau mỗi hầm ngục & Hoạt cảnh sốc sau Cổng #1 (`src/chapter7.js`, `src/sceneManager.js`, `data/quests.json`):**
  + Sau mỗi lần hạ Boss Phòng `06`: Jin-Ho chạy tới cạnh Jin-Woo bật thoại khen tốc độ, nhắc thu gom tinh thể ma thuật trước khi qua Cổng Thoát (tùy biến theo mốc Cổng 1 / đầu / giữa / cuối / 19).
  + Lần đầu hoàn thành **Cổng #1** bước ra ngoài: cả nhóm dự bị và Han Song-Yi trên tấm bạt đồng loạt bật `SHOCK` (`!!`) + nhảy nhẹ + bóng thoại và chạy hội thoại `c7_gate1_shock` kinh ngạc trước tốc độ solo Cổng Hạng C (lưu trạng thái `gate1ShockSeen` trong `sl_c7_save`).
- Đồng bộ `?v=32` trên `index.html`, `ui/prologue.js`, `src/main.js`, `src/chapter7.js`, `src/dungeon.js`, `src/boss.js` và cập nhật `scripts/test_chapter7.mjs`.

### Kiểm thử & Bàn giao
- **Đã chạy:** `python -B scripts/prepare_chapter7_part2.py`, kiểm tra trực quan ảnh tổng hợp 3 tài nguyên sau xử lý (không còn logo, giữ nguyên chi tiết trắng bên trong), và script Python kiểm tra tĩnh (`data/quests.json` hợp lệ đủ 6 trigger mới, cân bằng ngoặc 8 file JS sửa đổi, không trùng import, đồng bộ `?v=32`, kiểm tra `canStand` không va chạm collider cho vị trí spawn, cổng, Jin-Ho và 4 NPC trên tấm bạt tại `c_rank_gate_staging_industrial.png`).
- **Chưa chạy tại máy này (nhường bên kiểm thử ngoài):** Chưa chạy `node scripts/test_chapter7.mjs` (máy không cài `node` trong PATH) và chưa chạy kiểm thử trình duyệt Chrome thực tế.

---

## 16/12/2026 — Nâng cấp Chương 7 Đợt 1/3: Tương tác cổng [E]/[F], Chuyển cảnh cổng, Độ khó & Tách chiêu 5 Boss (v31)

### Thay đổi
- **Tắt hẳn cơ chế chạm cổng tự dịch chuyển — Bắt buộc nhấn `[E]` hoặc `[F]` (`src/chapter7.js`, `src/dungeon.js`, `data/quests.json`):**
  + Gỡ bỏ hoàn toàn nhánh tự động chuyển phòng (`auto-enter on collision`) khi đi gần cổng ở phòng nhánh (`raid`), cổng ngoài khu tập kết (`hub`), và cửa rời phòng tập (`gym`).
  + `ContractMap.renderPortalLabels(...)` hiển thị rõ gợi ý `[E / F] Bước vào ...` ngay trên đầu cổng đang đứng gần (cả Cổng Hạng C ở Hub lẫn các cổng chuyển phòng/cổng thoát Boss), đồng bộ với prompt HUD và chỉ dịch chuyển khi `input.consumeInteract()`.
- **Hiệu ứng qua cổng & chuyển màn chuẩn Chương 1 (`src/sceneManager.js`, `src/chapter7.js`):**
  + Thêm `SceneManager.startPortalTransition(...)` kích hoạt lóe sáng + rung nhẹ theo màu cổng (`blue` / `red` / `green`), kết hợp hiệu ứng `warp_out` + hạt mana khi rời cổng, màn fade tối kèm khung tiêu đề phát sáng kiểu Hệ Thống trong `renderOverlay(...)` và hạt mana khi đáp sang phòng mới.
- **Nâng độ khó quái, sóng quái & cả 5 Boss Hạng C (`data/quests.json`, `src/boss.js`, `src/elements.js`, `src/chapter7.js`):**
  + Quái thường & Thủ lĩnh 3B: tăng `+35%` HP (`535` / `425` / `475`), `+25%` ATK (`46` / `41` / `44`), tăng số lượng sóng quái (`01`: 4, `2A`: 6, `2B`: 4, `3A`: 8 — mở rộng `spots` spawn lên 8 vị trí trong `src/chapter7.js`).
  + 5 Boss: tăng HP lên `4.800 – 5.400` (`1.6x–1.8x`), tăng ATK (`58–62`) và rút ngắn hồi chiêu:
    * `Hải Xà Chiến Tướng`: *Đinh Ba Thủy Triều* 5 luồng quạt (Phase 2 bắn 2 đợt so le `5 -> 4`), *Xoáy Nước Giam Cầm* 3 vùng rộng `r=112` hút mạnh hơn (`135`), *Đại Hồng Thủy* rộng `1.4x` (`halfW=46`) quét 2 lượt ngược chiều có khe an toàn `±60px`.
    * `Dung Nham Quỷ Vương`: *Búa Dung Nham Nứt Đất* mở rộng thành 5 nhánh hình sao (mỗi nhánh 7 cột `flame_pillar` to hơn, cháy `5.2s`), *Mưa Thiên Thạch Hỏa Ngục* 7–8 điểm, *Cuồng Nộ Núi Lửa* 3 sóng đồng tâm lớn + 2×8 tia lửa tỏa tròn.
    * `Golem Đá Tinh Thể`: *Nện Đất Địa Chấn* 2 vòng xung kích đồng tâm nối tiếp + 12 `earth_spike`, *Bùng Nổ Tinh Thể* bắn 2 đợt × 12 mảnh xoay lệch góc.
- **Tách biệt hoàn toàn `Băng Hùng Vương` khỏi `Lôi Ngưu Vương` (`src/boss.js`, `src/elements.js`):**
  + `Lôi Ngưu Vương`: *Lôi Xung Húc Ngang* thành 2 nhịp húc zic-zac tốc độ cao, *Thiên Lôi Giáng Thế* 8 cột sét chữ thập/chéo, *Lôi Cầu Truy Đuổi* 3 quả cầu phóng `spark_arc`.
  + `Băng Hùng Vương`: xóa mọi hành vi lướt/tăng tốc đuổi, chốt 3 chiêu khống chế băng diện rộng: `freeze` (*Địa Chấn Gai Băng 5 Nhánh*, làm chậm 42% trong `2.0s`), `breath` (*Lốc Bão Tuyết Đóng Băng* `r=225` + 8 mảnh băng lớn xoay tỏa tròn, không lướt/không nhảy), và `rain` Phase 2 `< 55% HP` (đẩy lùi + 2 đợt 6 trụ băng khóa cứng chuyển thẳng sang Nhảy Vồ Tuyệt Đỉnh + 8 mảnh băng).
- Đồng bộ `?v=31` trên `index.html`, `ui/prologue.js`, `src/main.js`, `src/chapter7.js`, `src/boss.js`, `src/dungeon.js` và cập nhật unit test trong `scripts/test_chapter7.mjs`.

### Kiểm thử & Bàn giao
- **Đã chạy:** Script Python kiểm tra tĩnh (`data/quests.json` hợp lệ, cân bằng ngoặc/ngoặc nhọn các file JS sửa đổi, không trùng import, đồng bộ `?v=31`, kiểm tra cả 8 điểm spawn `spots` đứng được trên cả 5 map nhánh, xác nhận không còn logic chạm cổng tự chuyển map trong `src/chapter7.js`).
- **Chưa chạy tại máy này (nhường bên kiểm thử ngoài):** Chưa chạy `node scripts/test_chapter7.mjs` (máy không cài `node` trong PATH) và chưa chạy kiểm thử trình duyệt Chrome thực tế.

---

## 16/12/2026 — Sửa lỗi Mưa Trụ Băng Băng Hùng Vương & Chống trùng bản đồ Boss Golem (v30)

### Thay đổi
- **Khóa cứng chuỗi `Blizzard Spike Barrage` Phase 2 của `Băng Hùng Vương` (`src/boss.js` — `ContractBoss`):**
  + Đưa `this.barrageFollowup` vào thẳng chuỗi trạng thái chính `if / else if` trong `update(...)` (đặt trước `recovery`, `warning` và nhánh chọn chiêu thường `!p.isStealthed`), đồng thời giữ `this.cooldown = 0` trong suốt lúc ra chiêu `rain` -> Đợt 1 (5 trụ) -> Đợt 2 (5 trụ) cho tới khi kết thúc **Nhảy Vồ Tuyệt Đỉnh (Avalanche Leap Slam)**.
  + Khi Đợt 2 kết thúc (`stage !== 1`), chuyển thẳng sang `warn('breath', ...)` với `fastLeap: true`, `isBarrageFinisher: true` (không qua kiểm tra cooldown/khoảng cách hay `nextSkill()` nên `Địa Chấn Gai Băng` không thể chen ngang); hoàn tất cú nhảy mới đặt cooldown và không cộng trùng `this.index` cho đòn kết thúc.
  + Bảo vệ an toàn `applyKnockback` trong `warn('rain', ...)` cả khi `dist <= 1`, và khóa `this.moving` khi đang chạy `barrageFollowup`.
- **Chống lặp bản đồ hai phòng liên tiếp khi gặp Boss Golem Đá Tinh Thể (`src/sceneManager.js` — `GateContract`):**
  + Bổ sung `buildRoomMaps(random)` chạy ngay khi `begin(...)` (và fallback trong `mapForRoom(...)`): loại bản đồ trùng với Đấu Trường Boss Phòng `06` (cụ thể loại `crystal` / `c_rank_crystal_cavern` khỏi pool của 5 phòng nhánh `01, 2A, 2B, 3A, 3B` mỗi khi Boss là `mana_golem`), chỉ xoay vòng 4 bản đồ còn lại (`ruins`, `amber`, `fork`, `deep`) và đảm bảo mọi cặp phòng kề nhau trên cây (`01↔2A`, `01↔2B`, `2A↔3A`, `2B↔3B`) không bao giờ trùng bản đồ.
- **Cập nhật unit test & cache-bust `?v=30` (`scripts/test_chapter7.mjs`, `index.html`, `ui/prologue.js`, `src/main.js`, `src/chapter7.js`, `src/boss.js`):**
  + Bổ sung kiểm tra `mapForRoom` chống trùng phòng kề và loại `c_rank_crystal_cavern` ở 5 phòng nhánh khi Boss là `mana_golem`, cùng test chuỗi `Blizzard Spike Barrage` (cả tầm gần 90px `stage=0` và tầm xa 400px `stage=18`).

### Kiểm thử & Bàn giao
- **Đã chạy:** Kiểm tra tĩnh & mô phỏng bằng Python (valid `data/quests.json`, cân bằng ngoặc & không trùng import trên các file JS/HTML sửa đổi, đồng bộ cache-bust `?v=30`, mô phỏng 100 cổng `buildRoomMaps` cho 0 lần trùng phòng kề và 0 lần xuất hiện `crystal` ở phòng `01–3B` khi Boss là `mana_golem`).
- **Chưa chạy tại máy này (nhường bên kiểm thử ngoài):** Chưa chạy `node scripts/test_chapter7.mjs` (máy không cài `node` trong PATH) và chưa chạy kiểm thử trình duyệt Chrome thực tế theo yêu cầu để bên kiểm thử chạy.

---

## 16/12/2026 — Bản đồ mới Chương 7, 4 Đấu Trường Boss & Đại tu Băng Hùng Vương (v29)

### Thay đổi
- Xử lý sạch 6 bản đồ mới (`2720×1530`) bằng `scripts/prepare_chapter7_maps.py` (quét `12% × 12%` góc dưới phải, vá liền mạch & pha mềm biên, lưu lại PNG sạch + cache-bust `?v=27`):
  + 2 bản đồ phòng quái thường mới: `assets/maps/c_rank_ancient_ruins.png`, `assets/maps/c_rank_amber_mine.png`.
  + 4 đấu trường Boss riêng theo nguyên tố: `assets/maps/boss_arena_ice.png`, `assets/maps/boss_arena_lightning.png`, `assets/maps/boss_arena_water.png`, `assets/maps/boss_arena_fire.png`.
- Gỡ hoàn toàn bản đồ Ga Hapjeong (`station` / `hapjeong_zone1`) khỏi pool phòng Chương 7 (`data/quests.json`, `src/main.js`, `src/chapter7.js`, `src/dungeon.js`, `scripts/test_chapter7.mjs`) và chuyển sang pool 5 bản đồ rộng thoáng (`ruins`, `amber`, `crystal`, `fork`, `deep`) với collider bám viền chuẩn `[F9]`.
- Gắn Đấu Trường trống rộng riêng cho từng Boss ở Phòng `06` (`data/quests.json` `bossArenas`, `GateContract.mapForRoom(5)` trong `src/sceneManager.js`, `ringArena(...)` colliders rìa ngoài trong `src/dungeon.js`), giữ sàn đấu hoàn toàn trống để di chuyển/né chiêu và mở cổng xanh thoát `arcane/portal` ở cầu đá phía dưới sau khi hạ Boss (`src/chapter7.js`).
- Đại tu toàn diện Boss `Băng Hùng Vương` (`frost_yeti`) trong `data/quests.json`, `src/boss.js`, `src/elements.js`, `src/vfx.js`, `src/player.js`:
  + Tăng chỉ số gốc (`3780 HP`, `55 ATK`, tốc độ `214`, hồi chiêu `0.86s`), thêm Phase 2 **Cuồng Nộ Băng Giá** dưới `55% HP` (tăng tốc + giảm hồi chiêu, hào quang xoáy tuyết).
  + Chuyển động sải bước nặng `32px` kèm nghiêng vai `±0.05 rad`, lún tiếp đất, tia tuyết văng và rung `1.2px`, kết hợp áp sát lượn cánh (`strafe`/`surge`).
  + 3 chiêu thức mới: `freeze` (*Địa Chấn Gai Băng 3 Nhánh* — 3 rãnh pixel + 18 đợt `ice_shatter` nối tiếp, làm chậm 35% trong `2.0s` kèm vòng băng pixel dưới chân Jin-Woo), `breath` (*Nhảy Vồ Bão Tuyết* — khóa vòng thu nhỏ + nhảy parabol + nổ `snowflake_burst` & 6 mảnh `ice_shard`), và `rain` (*Mưa Trụ Băng Liên Hoàn* — đẩy lùi gần + 2 đợt × 5 trụ băng nối tiếp pha Nhảy Vồ Tuyết Tuyệt Đỉnh).
- Đồng bộ cache-bust toàn bộ script/asset Chương 7 lên `?v=29` (`index.html`, `ui/prologue.js`, `src/main.js`, `src/dungeon.js`, `src/chapter7.js`, `src/boss.js`, `src/sceneManager.js`).

### Kiểm thử & Bàn giao
- Đã chạy `python -B scripts/prepare_chapter7_maps.py`: xử lý sạch 6 bản đồ `2720×1530` và kiểm tra trực quan 6 góc bản đồ trên ảnh tổng hợp không còn logo Gemini.
- Đã chạy kiểm tra tĩnh bằng Python (valid `data/quests.json`, tồn tại đầy đủ asset bản đồ/sprite, kiểm tra không trùng khai báo/lỗi cú pháp cơ bản, và kiểm tra hình học collider xác nhận các điểm spawn/boss/rương/cổng của cả 6 bản đồ mới đều đứng trên vùng đi được).
- **Chưa chạy tại máy này (nhường đội kiểm thử ngoài):** Chưa chạy `node scripts/test_chapter7.mjs` (máy không cài `node` trong PATH) và chưa chạy kiểm thử trình duyệt Chrome thực tế theo yêu cầu để bên kiểm thử chạy.

---

## 16/12/2026 — Nâng cấp Rương Pixel, Quái nhỏ, Telegraph Pixel & 5 Boss Chương 7 (v28)

### Thay đổi

- **Rương Kho Báu Pixel (Phòng 2B):**
  - `scripts/prepare_elemental_bosses.py`: Bổ sung `prepare_chest()` tách đôi `assets/sprites/dungeon_chest_sheet_raw.png`, khử nền trắng giữ nguyên viền pixel và tia sáng, căn đáy đồng đều và xuất `assets/sprites/dungeon_chest_sheet.png` (`545×299`, 2 khung đóng/mở).
  - `src/dungeon.js`, `src/chapter7.js`, `src/vfx.js`: Xóa code vẽ rương chữ nhật cũ; vẽ sprite `dungeon_chest_sheet.png?v=26` theo Y-sort kèm bóng elip và tia sáng xanh ở ổ khóa khi đóng (`Frame 0`). Khi bấm `[E]`, rương rung `0.15s` → mở nắp (`Frame 1`), nổ hiệu ứng `sunburst` + `holy_heal` + hạt vàng/xanh và hiện chữ nổi `+Gold`, `+Tinh Thể Ma Thuật`, `+Buff` ngay trên rương.
- **Quái nhỏ Chương 7 (`src/enemy.js` — `ContractEnemy`):**
  - Bổ sung di chuyển có gia tốc/quán tính (`vx`/`vy`), nghiêng thân nhẹ `±0.05 rad` theo sải bước `26px` và bụi chân; lực tách giãn giữ nguyên `66–74px`.
  - Trước khi ra đòn (`0.38s–0.45s`), quái hãm chân, thu nhẹ người lấy đà về sau (pullback), nháy biểu tượng cảnh báo `!` pixel trên đầu + chớp sáng vũ khí và vẽ vùng cảnh báo lưới pixel 4×4 (rãnh lao Sói / quạt chém Goblin, Thằn lằn, Mini-Boss) nạp dần, rồi nhích vọt tới (`lunge`) khi chém và có `0.30s` hồi thế (`0.25s` sau cú vồ Sói).
- **Telegraph Pixel, Chiêu Boss Lửa & Chuyển Động 5 Boss (`src/elements.js`, `src/boss.js`, `src/vfx.js`, `data/quests.json`):**
  - `src/elements.js`: Chuyển toàn bộ vùng báo đòn 5 Boss (`pixelRing`, `pixelLane`, `pixelCone`, `pixelFlood`) sang lưới pixel 4×4 có viền đậm, vạch nạp tiến độ từ tâm ra (hoặc thu vào tâm với ấn ký mục tiêu) và nhấp nháy 2 nhịp cuối trước khi nổ chiêu.
  - Boss Lửa (`magma_ogre`):
    + Chiêu 1 (`rift` — *Búa Dung Nham Nứt Đất*): Phun **18 cột lửa `flame_pillar`** (6 cột dọc mỗi nhánh chữ Y, cách đều `40px`, trễ lan truyền `35ms`, bake bỏ đoạn chờ đầu `skipLead: 0.54` trong `VfxSpritePlayer` để bùng ngay lúc giáng búa) phía trên rãnh cháy xém và dấu `X` pixel.
    + Chiêu 2 (`rock` — đổi tên trong `data/quests.json` thành ***Mưa Thiên Thạch Hỏa Ngục***): Khóa 4 điểm (5 điểm khi dưới 50% HP) ấn ký pixel đỏ thu nhỏ đuổi theo hướng chạy Jin-Woo, sau đó thả thiên thạch `fireball` lao xiên theo từng nhịp `0.14s` kèm `small_explosion`/`big_explosion` khi chạm đất.
  - Đồng bộ phủ VFX theo đúng vùng báo đòn cho 4 Boss còn lại (`earth_spike` quanh vòng `slam`, `ice_spikes` quanh vòng `freeze`, 6 ấn ký khớp trước cho `rain`, `spark_arc` dọc đường lướt `bolt`, `wave_crash` dọc sóng `flood`).
  - **Bước chạy 2 nhịp tự nhiên cho cả 5 Boss (`ContractBoss`):** Chuyển `Frame 0` ↔ `Frame 1` theo quãng đường (`29px` / `34px` cho Boss nặng), nghiêng vai `±0.045 rad`, nén trọng lượng tiếp đất `0.12s` (`scaleX: 1.04`, `scaleY: 0.96`, neo đáy chân) + bụi/tàn nguyên tố dưới chân (kèm rung `1.1px` với Golem & Dung Nham Quỷ Vương), rình rập vòng cung mượt khi hồi chiêu, lùi nhẹ lấy đà lúc gồng (`Frame 2`) và vươn người khi tung đòn (`Frame 3`).
- **Cache-bust `?v=28`:** Cập nhật import/asset query `?v=28` tại `index.html`, `src/main.js`, `src/chapter7.js`, `src/boss.js`, `src/dungeon.js`, `src/sceneManager.js`, `ui/prologue.js`.

### Trạng thái kiểm tra

- Đã chạy `python -B scripts/prepare_elemental_bosses.py` thành công và kiểm tra trực quan `assets/sprites/dungeon_chest_sheet.png` (sạch nền trắng, nguyên tia sáng và viền đen pixel).
- Kiểm tra tĩnh (`data/quests.json` + quét trùng khai báo trên `src/*.js`, `ui/*.js`): **đạt** (`JSON + duplicate scan OK`).
- Chưa chạy kiểm thử trực tiếp trên Chrome hay bộ test Node (`test_chapter7.mjs`, `test_shop.mjs`, `test_cartenon_targets.mjs`) trong lượt này do bàn giao cho đội kiểm thử thực hiện riêng (lưu ý `node` chưa có trong `PATH` của máy hiện tại).

## 16/12/2026 — Sửa lỗi chuyển Chương 6 → 7, số cổng trên minimap và máy chủ 8081 (v27)

Đợt này chỉ sửa ba lỗi. Giữ nguyên đồ họa, hiệu ứng, lối chơi, kỹ năng và chỉ số chiến đấu.

### Thay đổi

- **Chuyển chương** — Trong `src/main.js`, bỏ phép gán `player.isStealthed = false` khi nạp cảnh Chương 7. Thuộc tính này chỉ có getter trong `src/player.js`. Phép gán gây `TypeError` cả khi đi từ cuối Chương 6 lẫn khi chọn Chương 7 từ menu. Giữ nguyên `player.stealthTimer = 0` để kết thúc Tàng Hình.
- **Minimap** — Trong `ui/hud.js`, khi phòng Boss đã được ghi nhận (`contract.rooms.has(5)`), hiển thị số cổng vừa hoàn thành. Ví dụ, màn hình thắng cổng đầu vẫn ghi `Cổng #1`. Chỉ khi vào lượt tiếp theo mới hiện `Cổng #2`. Cách tính tiến độ và phần thưởng giữ nguyên.
- **Máy chủ** — Sau khi gặp `ERR_CONNECTION_REFUSED` lúc tải nhiều tài nguyên, đã chuyển sang `ThreadingHTTPServer` trong `scripts/serve_game.py`. Máy chủ chỉ nghe tại `127.0.0.1:8081`, xử lý yêu cầu song song và gửi `Cache-Control: no-store`. Nhấp đúp `run_game.bat` để chạy từ thư mục dự án. Trình duyệt mở sau khi máy chủ sẵn sàng. Nếu cổng đã có máy chủ trả về cùng `index.html`, trình khởi chạy dùng lại máy chủ đó.

### Kiểm thử sau khi sửa

- Chrome trên [127.0.0.1:8081](http://127.0.0.1:8081/) tải trang 6 lần với 1.170 phản hồi HTTP 200. Đã kiểm tra cả hai đường vào Chương 7. Khi chuyển từ Chương 6, cấp độ, EXP, Gold, điểm chỉ số, vật phẩm, trang bị và trạng thái mở khóa Tàng Hình đều được giữ nguyên.
- Đã đi qua hai nhánh, quay lại phòng cũ, mở rương 2B, kiểm tra cổng Boss mở ở 5/5, vào phòng tập và tải lại bản lưu. Đã đối chiếu số cổng trên minimap khi vào và khi thắng ở cả 19 cổng, kiểm tra hội thoại kết thúc, tải lại tiến độ 19/19 và vào chơi tự do. Các lượt kiểm thử này ghi nhận **0 lỗi Console, 0 cảnh báo, 0 ngoại lệ trang và 0 yêu cầu mạng lỗi**.
- Dùng phiên Chrome riêng và tăng tốc kiểm thử bằng cách đặt vị trí nhân vật, hạ HP quái và rút ngắn chuyển cảnh trong phiên thử. Kết quả xác nhận luồng chơi và lưu tiến độ. Chưa đánh giá độ khó bằng cách chơi thủ công đủ 19 cổng.
- Ba bộ kiểm thử tự động đều đạt. Có thể chạy lại bằng `node scripts/test_chapter7.mjs`, `node scripts/test_shop.mjs` và `node scripts/test_cartenon_targets.mjs`.

## 16/12/2026 — Đại tu Minimap Cây Chương 7, Cổng Vật Lý & VFX Nguyên Tố `Game-effect-main`

- **Minimap Sơ Đồ Cây góc trên-phải & Di chuyển Cổng Vật Lý:**
  - `index.html`, `ui/hud.css`, `ui/hud.js` (`?v=26`): Xóa bỏ modal toàn màn hình `#gate-tree`, thay bằng **Minimap Sơ Đồ Cây `#gate-minimap`** (`188px`, nền mờ hologram, nút đang đứng nhấp nháy trắng-xanh, đã dọn xanh ngọc `✓`, chưa dọn viền xanh dương, Boss `06` ổ khóa / sáng rực đỏ-vàng `5/5`, chú thích `Phòng • Đã dọn X/5`) ghim ngay dưới thanh nhiệm vụ 1 dòng.
  - `src/sceneManager.js` (`GateContract`: thêm `current`, `revisit`, `mapForRoom`, `exitsFrom`), `src/dungeon.js` (`ContractMap.portalSlot`, `setExitPortals`, `renderPortalLabels`), `src/chapter7.js`: Bước vào Cổng Xanh vào thẳng `01 Tiền đồn`, dọn sạch quái mở cổng `arcane/portal` vật lý kèm nhãn hướng (`[← 2A]`, `[→ 2B]`, `[↑ 3A/3B]`, `[↓ Về ...]`), bước chạm hoặc `[E]` chuyển phòng & quay lui tự do; đủ `5/5` bật `[ PHONG ẤN PHÒNG BOSS ĐÃ MỞ! ]` và mở Cổng Đỏ Boss `06`.
- **Quái nhỏ & Mini-Boss (`src/enemy.js`, `src/chapter7.js`):** Thêm lực đẩy tách giãn đội hình (`minSep 66–74px`), bỏ hoàn toàn vòng tròn đỏ bệt `drawWarning`, thay bằng rãnh lao Sói / lưỡi liềm hướng chém Goblin & Thằn lằn / cung Heavy Cleave Mini-Boss kích hoạt `sword_slash`, `claw_swipe` (+ 3 tàn ảnh vồ của Sói), `heavy_cleave` + `ground_slam` từ `Game-effect-main`.
- **5 Boss Nguyên Tố (`src/boss.js`, `src/elements.js`, `src/vfx.js`, `Game-effect-main`):** Lọc sạch actor/chân đế mẫu (`lightning/charge-up.js` `noActor`, `lightning/spark-arc.js` `noStand`), thay toàn bộ telegraph đỏ thô bằng ấn ký/rãnh màu nguyên tố, gắn VFX thật từng hệ: Băng (`ice_shatter`, `snowflake_burst`, `frost_breath`, `icicle_fall`, `ice_spikes`), Sét (`lightning_charge`, `spark_arc`, `zap_hit`, `lightning_strike`, `ball_lightning`), Nước (`water_jet`, `whirlpool`, `wave_crash`, `water_splash`), Lửa (`flame_pillar`, `fireball`, `fire_ring`, `big_explosion`, `campfire_flame` + khe nứt lửa), Tinh Thể (`ground_slam`, `mana_burst`, `arcane_orb`, `rune_circle`) — hoàn toàn không dùng `shadow/dark`.

## 16/12/2026 — Chương 7 và chiến đấu toàn game, ảnh Boss v25

**Mốc đang chạy** — Mỗi cổng phải hoàn tất cả sáu phòng. Không còn nhảy tiến độ theo nhật ký. Mục Chương 7 bên dưới ghi lại bản cũ và chỉ dùng để tra lịch sử. Xem [README](README.md) để biết phím, phần thưởng, quy tắc lưu và cách tạo ảnh.

### Các thay đổi

- `scripts/prepare_elemental_bosses.py` dùng Pillow và NumPy. Tách từng ô 2×2 bằng cách dò vùng trắng thông từ bốn góc, xử lý khe nền và viền ngoài, cắt gọn rồi ghép ngang căn giữa đáy. Không xóa mảng 15% ở góc chân. Đã giữ nguyên năm ảnh nguồn, xuất năm dải PNG và kiểm tra hộp bao của 20 tư thế trên nền tối. Mỗi tư thế có chung đường đáy trong dải.
- `src/player.js`, `src/main.js`, `src/sceneManager.js` và `src/vfx.js` xử lý dừng hình ở đòn nặng, tia lửa và rung có hướng. `J` có bước nhích và vệt lưỡi liềm. Lướt có ba tàn ảnh. Lực đẩy địch chia bước nhỏ, xử lý X và Y riêng. Cập nhật chuyển động và chớp trắng trong `src/enemy.js`, `src/dungeon.js`, `src/boss.js` và `src/penalty.js`.
- `ContractBoss` dùng khung 0 thủ thế, 1 chạy hoặc húc, 2 gồng, 3 đánh trong 0,25 giây. Năm hệ gồm Tinh Thể, Băng, Sét, Nước và Lửa. `src/elements.js` vẽ hình học theo vùng gây sát thương và phủ thời tiết sau lớp tiền cảnh. Không nạp nền demo hay hiệu ứng Bóng Tối cho Boss. Dưới 50% HP mới thêm chiêu thứ ba.
- `data/quests.json` chứa danh sách phòng, năm Boss, 15 chiêu, thông số tăng theo cổng, phần thưởng và lời thoại. Cùng mức HP và ATK cơ sở cho năm Boss để số liệu tăng đều dù đổi hệ. `data/story.md` đã chuyển Han sang lần tập kết đầu và cập nhật mạch 19 cổng.
- `GateContract` trong `src/sceneManager.js` kiểm tra khóa độc lập với giao diện. `src/chapter7.js` điều phối chọn phòng, đợt quái, bẫy, rương, bùa, hồi phục, thất bại và chiến thắng. Chỉ mở 06 sau 01 và đủ 2A, 2B, 3A, 3B. Phòng 2B cần mở rương. Chỉ hạ Boss phòng 06 mới tăng đúng 1, tối đa 19. Hai bộ xáo trộn riêng cho bản đồ và Boss. `index.html`, `ui/hud.js`, `ui/hud.css` thay bảng nhật ký bằng sơ đồ có điều hướng bàn phím và chuột.
- Tự lưu trong `sl_c7_save` với trường `completedCRankGates`, trạng thái nhân vật, kho và trang bị, hạn phòng tập, cấp đích, Boss đang chờ và bộ xáo trộn. Chọn thẳng Chương 7 để tiếp tục. Nếu vào từ Chương 6, game dùng nhân vật của hành trình đang chơi. Chỉ lưu tiến độ cổng đã xong. Tải lại giữa hầm sẽ về khu tập kết, phải dọn lại các phòng của cổng đó và không mang theo bùa. Khi đủ cả cấp lẫn 19 cổng, nói chuyện xong sẽ lưu mốc mở 8. Trận Igris chưa triển khai.

### Kiểm thử

1. Chrome ẩn tại `127.0.0.1:8081`, khung 1366 × 768. Dùng chuột đi 01 → 2B → 3B → 2A → 3A → 06. Kiểm tra khóa trước mỗi phòng, mở rương bằng E, bỏ bùa khi thắng. Tải lại ở 1/19 giữ cấp 13 và 3.398 Gold. Chạy năm cổng liên tiếp gặp đủ năm Boss riêng biệt, ghi nhận đủ bốn khung và 15 chiêu. Chỉ số nhân vật ở lượt này có bật miễn sát thương để quan sát.
2. Dùng phím di chuyển và tấn công qua phòng 01, kiểm tra chọn nhánh và rời hầm bằng T. Ghi nhận ba tàn ảnh, vệt chém, bộ đếm chớp 80 ms, dừng hình 55 ms cho đòn kết, 60 ms cho Q và 65 ms cho U. Kiểm tra U riêng bằng cách đặt quái trước mặt.
3. Trong phiên Chrome thử riêng, tăng tốc chuyển cảnh và đặt HP địch về 0 để đi đủ 114 phòng qua logic của trò chơi. Bộ đếm tăng lần lượt 1–19, không cộng lại khi xử lý thắng lần hai. Cuối lượt đạt cấp 26, 491 EXP, 20.498 Gold, mở mốc 8. Đối chiếu sau tải lại khớp cả chỉ số, kho, trang bị và hạn giờ tập mô phỏng. Không có lỗi, cảnh báo Console, ngoại lệ trang hoặc yêu cầu mạng thất bại trong các lượt trên. Chưa chơi thủ công trọn 19 cổng hay kiểm tra lại toàn bộ chiến dịch 1–6.
4. `node scripts/test_chapter7.mjs` kiểm tra 19 cổng và lượt tự do, chống bỏ qua phòng, 1.000 lượt chọn bản đồ, lưu và tải, mốc 600 giây, lối đi, trạng thái làm chậm, năm Boss trên bốn bản đồ và cả bốn tư thế. `node scripts/test_shop.mjs` và `node scripts/test_cartenon_targets.mjs` đều đạt.

## 16/12/2026 — Thay sprite Sung Jin-Ah ở Chương 1, 4, 5 và 7

- Chạy `python -B scripts/prepare_jinah.py` với Pillow để tạo `assets/sprites/sung_jinah.png` từ bản gốc 2048 × 2048. Góc dưới phải 15% × 15% được làm trắng trước khi lấy mẫu ở tâm ô pixel. Chỉ tách vùng có cả ba kênh trên 225, độ lệch dưới 25 và nối tới nền ngoài hoặc điểm ở khe tay, chân. Script kiểm tra cổ áo, hai tất và các khe trước khi xuất ảnh RGBA 48 × 98. `extract_family.py` cũng gọi quy trình mới. Bản gốc và tệp ảnh cũ vẫn được giữ trên đĩa.
- `data/quests.json` khai báo đường dẫn `./assets/sprites/sung_jinah.png?v=23` và hệ số 0,9 ở `npc_sister`. `src/main.js` nạp ảnh một lần. `src/dungeon.js` dùng chung hàm vẽ cho bệnh viện và căn hộ, giữ tỷ lệ ảnh, làm tròn tọa độ và tắt làm mịn. `src/chapter7.js` dùng lại NPC và vị trí trò chuyện trong căn hộ. Đã chuyển hai anh em sang phần sàn trống cạnh đệm để tránh vướng bàn khi về nhà ở Chương 5 và 7.
- Chrome 1366 × 768 trên `127.0.0.1:8081` đã kiểm tra bệnh viện Chương 1, đi bằng phím tới bàn và nhấn E ở Chương 4, nhấn E sau khi về nhà ở Chương 5, tiếp tục tới cuộc gọi Yoo Jin-Ho ở Chương 7. Riêng Chương 5, trình kiểm thử gọi thẳng cảnh về nhà trong phiên Chrome để bỏ qua trận Cerberus. Không thêm lối tắt vào mã game.
- Mỗi cảnh tải đúng một ảnh Jin-Ah v23. Đã soi ảnh phóng to trên nền tối và trong game. Kích thước vẽ là 21 × 42 px ở Chương 1 và 7, 24 × 48 px ở Chương 4 và 5. Hai nhân vật đứng cùng đường chân ở hai cảnh về nhà. Không ghi nhận lỗi, cảnh báo Console, ngoại lệ trang hay yêu cầu mạng lỗi. `node scripts/test_chapter7.mjs` đã chạy thành công.

## 16/12/2026 — Chương 7, hợp đồng 19 cổng hạng C

**Mốc hiện tại** — Chơi được đến hết Chương 7. Các ghi chú cũ về việc trở về menu sau Kang hoặc đánh Igris ở Chương 7 đã được thay thế. [README](README.md) có hướng dẫn chơi và [kịch bản 0.3](data/story.md) đã chuyển phần đề xuất tiếp theo sang Chương 8–13.

### Cách nối và nơi chỉnh

- `src/main.js` chuyển từ Cổng Thoát Xanh sau lời trăn trối của Kim sang `src/chapter7.js`. Dùng lại đối tượng nhân vật và kho. Đi qua công viên chào Song và Joo-Hee, về căn hộ gặp Jin-Ah, gọi Jin-Ho rồi tới khu tập kết. Chọn trực tiếp Chương 7 từ menu dùng bộ khởi đầu cấp 12. Han Song-Yi xuất hiện trước cổng số 5, ngồi cạnh Jin-Ho và có năm câu trả lời theo tiến độ. Chỉ nhân vật chính vào hầm.
- `data/quests.json` chứa cấu hình `chapter7`, hội thoại, mục tiêu và chuỗi `quest_chapter6_kang` → `quest_c7_contract` → `quest_job_change`. `GateContract` trong `src/sceneManager.js` quản lý cấp đích, nhật ký, bộ bốn bản đồ xáo trộn và giờ đặt lại. Không chọn Hang Nhện. Sau 19/19 có thể tiếp tục chơi tự do.
- `ContractMap` trong `src/dungeon.js` dựng địa hình, vùng che, trạm tập, băng ghế, đường đi của quái và lớp kiểm tra `F9`. `src/cafeSeating.js` bổ sung dáng ngồi của Han. `ContractEnemy` và `ContractBoss` trong `src/enemy.js`, `src/boss.js` áp dụng chỉ số theo chặng, vùng báo đòn, va chạm tách trục và kết thúc ở HP ≤ 0. Nhật ký báo số tinh thể nhận thật nếu sát giới hạn 99.
- `index.html`, `ui/prologue.js`, `ui/hud.js`, `ui/hud.css`, `ui/dialogue.js` và `src/input.js` tích hợp chọn chương, nút T, tiến độ bốn bài tập, đồng hồ, nhật ký, thử lại bằng Enter và thông báo chuyển chức. Tái sử dụng cổng và hiệu ứng hoàn thành #211 qua lớp VFX trong suốt.
- Đã chạy `python -B scripts/prepare_chapter7_grinding.py`. Pillow vá trực tiếp góc phải dưới hai bản đồ 2720×1530, giữ nguyên bốn bản gốc `_raw`, xuất Han, người thằn lằn, Golem và Knight Killer với nền trong suốt. Đã soi góc vá, viền và nền trên phông tối. Bản đồ và sprite mới dùng `?v=22`. Đã đồng bộ kiểm thử biểu tượng cửa hàng.

### Kết quả trên Chrome tại 127.0.0.1:8081

| Thử nghiệm | Kết quả quan sát |
|---|---|
| Qua cuối Chương 6 | Tua phần chiến đấu, hấp thụ đá qua kho, nghe trăn trối và dùng E qua cổng. Đối chiếu trước và sau cho kết quả giống nhau về cấp, EXP, điểm, chỉ số, Gold, trang bị, kho và Tàng Hình. |
| Phòng tập | Đặt nhân vật tại từng trạm, nhấn E, J và Space đủ 24 nhịp. Cấp 12 → 13, Gold 2.600 → 2.950, điểm 12 → 20 gồm 5 điểm lên cấp, HP 290/290 và MP 100/100. Đồng hồ hiện 10:00, còn hiệu lực sau khi ra vào. Mô phỏng đồng hồ tiến 600 giây, cả bốn bài về 0. |
| Đánh bằng phím | Mua và mặc giáp, dùng Knight Killer. Điều khiển chiến đấu ở Hang Tinh Thể, thắng bốn quái và thủ lĩnh đỏ, nhận mốc 4/19. |
| Tiến trình tăng tốc | Đặt HP địch về 0 để kiểm tra qua nhiều lượt. Sau một lần tập và năm chặng, tiến độ lần lượt 4, 8, 12, 16, 19, đạt cấp 18 và 6.950 Gold. Lượt không tập dừng ở 19/19 cấp 16, cày thêm hai lượt mới đạt 18 và mở Chương 8 đúng một lần. |
| Các trường hợp khác | T rời đợt quái được, khi có Boss bị chặn. Gục rồi Enter trở lại khu tập kết đầy máu. Kho có 98 tinh thể nhận thêm đúng 1 và báo đầy. Kiểm tra bố cục ở 1366×768, chỉnh bảng tập và thanh Boss. |

Các lượt Chrome ghi nhận **0 lỗi và 0 cảnh báo Console, 0 ngoại lệ trang, 0 yêu cầu thất bại hoặc HTTP từ 400**. Chưa đánh thủ công liên tục cả năm chặng hoặc chờ mười phút thực. Đã chạy thành công `node scripts/test_chapter7.mjs` (1.000 lượt chọn bản đồ, thời hạn 599.999/600.000 ms, đường đi và cả hai Boss trên bốn bản đồ), `node scripts/test_shop.mjs`, `node scripts/test_cartenon_targets.mjs`, kiểm tra cú pháp JS và `git diff --check`.

### Khi làm tiếp Chương 8

Mốc `sl_unlocked_chapter = 8` chỉ ghi sau cuộc bàn giao ở khu tập kết khi đủ 19 cổng và đạt cấp lớn hơn hoặc bằng `max(18, cấp đầu chương + 6)`. Menu còn giới hạn bảy chương chơi được. Cần nối cảnh nhận thử thách sau `c7_finish` và triển khai Igris. Hiện chỉ lưu mốc chương, các cờ truyện và thời hạn `sl_dailyQuestResetAt`. Tải lại trang không khôi phục toàn bộ nhân vật, cổng hay bài tập dở dang.


## 16/12/2026 — Cửa Hàng Hệ Thống, trang bị và bình Mana

### Đã triển khai

- **Cửa hàng.** [index.html](index.html), [panels.js](ui/panels.js) và [hud.css](ui/hud.css) thêm nút cạnh GOLD trong `[C]`, phím nhanh `[B]`, hai chế độ mua và bán, bốn nhóm hàng, số đang có, thông báo giao dịch và nút quay về chỉ số hoặc túi đồ. [inventory.js](src/inventory.js) kiểm tra số dư, giới hạn sở hữu và loại vật phẩm trước khi thay đổi Gold. Mỗi giao dịch thành công phát một tiếng báo nhẹ.
- **Kho và trang bị.** Ba ô Vũ khí, Giáp và Phụ kiện trong `[I]` dùng chung trạng thái `equipped` đã có. [player.js](src/player.js) áp dụng ATK và nội tại Phá Giáp cho đòn thường, đòn yếu, trọng kích và đột kích. Mục tiêu mặc giáp gồm Boss Nhện, Hwang Dong-Suk và kiếm sĩ trong đội Hwang. Sát thương nhận vào được nhân với `100 / (100 + DEF)`, sau đó nhân thêm 0,9 nếu mặc Giáp Bóng Đêm, làm tròn và tối thiểu 1. Số sát thương nổi trong [boss.js](src/boss.js), [enemy.js](src/enemy.js), [dungeon.js](src/dungeon.js) và [penalty.js](src/penalty.js) phản ánh lượng HP thực mất. Đòn kết thúc theo kịch bản Cartenon vẫn đưa Jin-Woo về 1 HP.
- **Bình và cường hóa.** [input.js](src/input.js), [main.js](src/main.js) và [hud.js](ui/hud.js) nối phím `[1]` và `[2]` với kho. Bình hồi 50% HP tối đa hoặc 60 MP và không tiêu hao khi đã đầy. Dùng đá trong `[I]` tăng vĩnh viễn 5 ATK cho nhân vật trong lượt chơi, giữ qua đổi trang bị và lên cấp. Không có công thức tự chuyển tinh thể thành đá. Bắt đầu một lượt mới hoặc tải lại trang vẫn theo cơ chế khởi tạo của game, chưa có lưu kho đồ xuyên phiên.
- **Nguồn Gold.** [sceneManager.js](src/sceneManager.js) và [main.js](src/main.js) cấp Gold và vật liệu theo [quests.json](data/quests.json). Goblin có thể rơi nanh. Nhện thường có 12% cơ hội rơi tinh thể. Boss Nhện cho một tinh thể và 400 Gold. Khi chọn chương trực tiếp từ menu, Chương 4 bắt đầu với 250 Gold, Chương 5 có 650 Gold và Chương 6 có 1.500 Gold. Chương 5 và 6 có thêm một tinh thể từ Boss Nhện. Chuyển chương trong cùng lượt không cấp lại các phần này. Bảng giá nằm trong [README.md](README.md).
- **Asset.** [prepare_shop_assets.py](scripts/prepare_shop_assets.py) dùng Pillow, làm trắng góc phải dưới 15% × 15% trước khi tách nền, xóa trắng cả các vùng kín và phần sáng thừa phía ngoài, cắt sát, thu nhỏ theo pixel gần nhất. Đã chạy cho ba file mới và Knight Killer, giữ nguyên file gốc. Vẽ thêm ba icon cho dao thép đen, áo gia cố và đá cường hóa. Cả tám mặt hàng dùng icon `?v=21`, bình HP dùng lại ảnh có sẵn.

### Kiểm thử trên Chrome ở [127.0.0.1:8081](http://127.0.0.1:8081/)

1. Mở tạm các chương bằng `Ctrl+Shift+U`, chọn Chương 6, qua hội thoại, nhấn `[C]` và bấm cửa hàng. Kiểm tra đủ bốn tab ở 1366×768, kiểm tra lại tab Giáp ở 1024×640 và phím `[B]`.
2. Mua giáp từ 1.500 còn 650 Gold. Mua Knight Killer lúc thiếu tiền hiện thông báo đỏ và không mất Gold. Mua bình MP còn 605, bán tinh thể lên 1.055, mua Knight Killer còn 315 và mua đá còn 15. Ghi nhận năm lần phát âm giao dịch cho năm giao dịch thành công.
3. Trang bị đồng thời Knight Killer, giáp Bóng Đêm và vòng cổ. Khi thay quần áo cũ có 1 DEF, tổng DEF từ 10 lên 37 và HP tối đa từ 270 lên 370. Sau khi thay dao và dùng đá, ATK từ 71 lên 86. Đặt MP về 0 và HP về 10 để thử phím. `[2]` hồi lên 60/90 MP, số bình từ 3 còn 2 và có hạt xanh. `[1]` hồi lên 195/370 HP.
4. Chương 4 dùng vị trí đặt sẵn cạnh các điểm tương tác để vào Hang Nhện. Thử `[2]` trong chiến đấu với MP ban đầu bằng 0, hồi đến trần 50/50. Riêng lượt thử này đặt tỉ lệ rơi thành 100% trong bộ nhớ trình duyệt và đưa HP một nhện về 0 để kiểm tra sự kiện rơi đồ. Nhận một tinh thể rồi bán, số lượng về 0 và Gold từ 205 lên 655. Không thay đổi xác suất trong file để kiểm thử.
5. Các lượt Chrome trên ghi nhận **0 lỗi Console, 0 cảnh báo, 0 ngoại lệ JavaScript, 0 yêu cầu tải thất bại và 0 phản hồi HTTP từ 400 trở lên**. Chưa chơi lại toàn bộ cốt truyện.
6. Chạy `node scripts/test_shop.mjs` và `node scripts/test_cartenon_targets.mjs`. Đã kiểm tra cả kho đầy, mua trùng, bán khi hết hàng, trang bị chưa sở hữu, bảo toàn ATK cường hóa, sát thương và đổi giáp. Với nhân vật kiểm thử có 50 ATK và không chí mạng, đòn combo đầu gây 48 lên địch thường và 59 lên địch giáp do làm tròn sau khi nhân 1,25. Khi có 30 DEF và giáp Bóng Đêm, đòn 100 sát thương làm mất 69 HP.

---

## 16/12/2026 — Chương 1, mục tiêu của tám Tượng Đá ở pha 2 Đền Cartenon

- **Chọn mục tiêu.** [sceneManager.js](src/sceneManager.js) lọc các thợ săn còn sống và còn trên sân, giữ nguyên danh sách để vẽ xác. [enemy.js](src/enemy.js) đếm các mục tiêu còn hiệu lực trước khi phân bổ lượt mới. Mỗi tượng có 50% cơ hội chọn Jin-Woo, phần còn lại chia đều cho NPC còn chỗ. Mỗi NPC chịu tối đa hai tượng. Nếu không ai nhắm Jin-Woo, hai tượng gần cậu nhất chuyển sang truy đuổi. Không còn NPC hợp lệ thì tất cả chọn Jin-Woo.
- **Thời điểm.** [boss.js](src/boss.js) bắt đầu chọn khi vào pha 2, sau đó từng tượng có đồng hồ riêng 2,5–4 giây theo thời gian trong game. Tượng chọn lại ngay khi mục tiêu mất hiệu lực hoặc chạy từ trong ra ngoài phạm vi 640 px. Nếu vừa chọn trúng người ở xa, tượng tiếp tục đuổi để tránh rút lại mỗi khung hình. Tinh chỉnh trong `boss_statue_of_god.phases[1].guardian_targeting` ở [quests.json](data/quests.json).
- **Đường đi và đòn đánh.** Tượng đuổi thẳng Jin-Woo và vòng mép bàn thờ khi bị chắn. `target` lưu người cần truy đuổi, `attackTarget` giữ người đã bị ngắm cho đến hết nhát chém. Vùng đỏ giữ nguyên vị trí và đủ 0,42 giây cảnh báo. Giữ cơ chế né, hồi máu, xác trên sàn và mốc 10,2 giây để những thợ săn phụ chưa bị hạ gục ngã trước khi chuyển pha.
- **Kiểm thử tự động.** Từ thư mục gốc chạy `node scripts/test_cartenon_targets.mjs`. Trong 10.000 lượt rút độc lập, Jin-Woo được chọn 4.994 lần, sáu NPC được chọn 805–866 lần mỗi người. Đã kiểm tra khi tất cả cùng rút trúng NPC, khi mục tiêu vượt ngưỡng, khi không còn NPC và khi đổi người giữa đòn. Một tượng xuất phát ở (750, 800) đi vòng đến gần Jin-Woo ở (750, 1060) và báo đòn sau 1,5 giây. Chạy thêm 100 lượt mô phỏng với nhân vật đứng gần tế đàn và tắt sát thương để theo dõi hết pha. Cả 58.346 lần cập nhật pha 2 đều có tượng nhắm Jin-Woo, không có NPC bị quá hai tượng đuổi và cả 100 lượt đều có đòn nhắm vào cậu.
- **Chrome trên [127.0.0.1:8081](http://127.0.0.1:8081/).** Bỏ qua mở đầu và đặt nhân vật cạnh các điểm tương tác để vào trận. Lượt cuối dùng sát thương bình thường. Trong 1.263 lần cập nhật pha 2, có 1–7 tượng nhắm Jin-Woo, trung bình 4,20/8. Ghi nhận 16 lần đổi người, tối đa hai tượng trên mỗi NPC, không truy đuổi người đã gục. Cảnh báo đầu tiên xuất hiện cạnh tế đàn sau 0,39 giây. Đã lướt bốn lần bằng `[Space]` và dùng `[1]` hồi từ 81 lên 100 HP.
- **Kịch bản và lỗi.** Hai thợ săn phụ gục trong lúc truy đuổi, người còn lại gục ở mốc kịch bản. Cả ba xác còn trên sân khi vào pha 3. Song Chi-Yul, Lee Joo-Hee và Kim Sang-Shik đều thoát. Jin-Woo còn 1 HP sau đòn cuối. Chrome ghi nhận 0 lỗi Console, 0 cảnh báo, 0 ngoại lệ JavaScript, 0 yêu cầu tải thất bại và 0 phản hồi HTTP từ 400 trở lên. Phạm vi kiểm tra là Hầm Ngục Kép Chương 1.

---

## 16/12/2026 — Chương 1, chuyển động tay của Tượng Thần

- **Đã sửa trong [statueMotion.js](src/statueMotion.js).** Tách tay áo thành bắp tay và cẳng tay. `giantArmPose` điều khiển vai, khuỷu và cổ tay. `drawStoneHand` vẽ các ngón tay khép dần khi tượng rời ngai. Khi bước, tay vung ngược chân cùng bên, cổ tay trễ nhẹ so với vai. Cẳng tay phía trước được vẽ sau thân tượng để nắm tay không bị khuất. Giữ nguyên bước chân, tám cận vệ và cơ chế chiến đấu.
- **Cách kiểm tra lại.** Sau khi ba đồng đội thoát khỏi tế đàn, nhìn hai khuỷu tay khi Tượng Thần đứng lên và hai nắm tay khi tượng bước dọc thảm. Cần thấy hai bên luân phiên đưa tay về trước, cổ tay luôn nối với tay áo.
- **Kết quả.** Lượt kiểm thử tự động trên Chrome ở 1680×1200 dùng cổng 8081, bỏ qua phần mở đầu và đặt nhân vật cạnh các điểm tương tác. Đã qua ba pha đến mốc Jin-Woo còn 1 HP. Ghi nhận 22 khung hình khi đứng dậy và 139 khung hình đo hai cổ tay lúc đi. Hai tay luân phiên vung về trước. Console có 0 lỗi, 0 cảnh báo, 0 ngoại lệ JavaScript, 0 yêu cầu tải thất bại và 0 phản hồi HTTP từ 400 trở lên. Phạm vi là Hầm Ngục Kép Chương 1.

---

## 16/12/2026 — Chương 1, chỉnh lại dáng đứng và bước chân

- **Tượng Thần.** Ảnh gốc có hai đầu gối nhô lên dưới áo ngay cả khi tượng đã đứng. [statueMotion.js](src/statueMotion.js) giữ phần thân trên, tay và bàn chân gốc, vẽ lại thân áo dưới bằng các nếp dọc theo hông, gối và cổ chân. Trong 0,8 giây rời ngai, hông nâng lên, gối thu vào và duỗi xuống, hai tay hạ dần. [boss.js](src/boss.js) truyền tiến độ đứng dậy qua `rise`. [main.js](src/main.js) dùng cùng tiến độ để theo dõi chiều cao của tượng.
- **Tám cận vệ.** Giảm độ nhấc chân từ 13 xuống tối đa 3,2 px, thu khoảng cách hai chân, giảm vung tay và độ nảy hông. Mỗi bước ứng với 37–39 px quãng đường, tối đa 4,8 bước/giây. Giảm bụi và bỏ rung camera khi cận vệ đặt chân. Tốc độ đuổi, va chạm, thời gian ra đòn và sát thương giữ nguyên. Những thông số này thay cho mô tả rung theo khoảng cách ở bản trước.
- **Kiểm thử.** Chạy Chrome ở 1680×1200 qua cổng 8081. Dùng nút bỏ qua phần đầu và đặt nhân vật cạnh cửa, hai tượng và tế đàn để thực hiện tương tác. Theo dõi đủ ba pha tới khi Jin-Woo còn 1 HP. Cả 16 chân cận vệ đều bước, độ nhấc cao nhất đo được 3,2 px. Tượng Thần hoàn tất đứng dậy và bước bằng cả hai chân. Ghi nhận 0 lỗi Console, 0 cảnh báo, 0 ngoại lệ và 0 yêu cầu tải thất bại. Chưa kiểm tra lại các chương khác.

---

## 16/12/2026 — Chương 1, tượng thức tỉnh sau ba quy tắc

- **Hình ảnh.** [statueMotion.js](src/statueMotion.js) tách các phần giáp từ sprite có sẵn và lưu vào bộ nhớ để dùng chung. Tám cận vệ có chân trụ, chân nhấc, khớp gối, vai, khuỷu tay và mũ giáp riêng. Tượng Thần có chuyển động bàn chân, tay áo và vạt áo. Khi đổi ảnh gốc, cần kiểm tra các đường cắt trong `guardianParts` và `giantParts`.
- **Tích hợp.** [dungeon.js](src/dungeon.js) và [main.js](src/main.js) điều khiển động tác thức tỉnh trên bệ. [boss.js](src/boss.js) cập nhật nhịp bước sau khi xử lý va chạm và tách đội hình. Bụi đá đi theo chân tiếp đất, chỉ bước cận vệ cách người chơi dưới 235 px mới làm rung camera. Ở pha cuối, camera dịch lên khi Tượng Thần tiến tới. Giữ nguyên các mốc truyện, tốc độ, sát thương và vùng cảnh báo.
- **Cách kiểm tra.** Vào Hầm Ngục Kép, kiểm tra cửa, quan sát hai tượng ở hai phía rồi đọc phiến đá giữa sảnh. Theo dõi lần lượt lúc tượng rời bệ, đổi hướng, khép vòng quanh tế đàn và lúc Tượng Thần rời ngai. Kiểm tra Jin-Woo còn nhìn thấy phía trên thanh kỹ năng.
- **Kết quả trên Chrome, cổng 8081.** Lượt tự động dùng nút bỏ qua phần đầu và đặt nhân vật cạnh các điểm tương tác để rút ngắn đường đi. Sau đó kích hoạt bằng E, đọc quy tắc và theo dõi đến khi Jin-Woo còn 1 HP. Cả 8 tượng đều nhấc đủ hai chân. Đã ghi nhận 4 trạng thái chuyển động, đủ 3 pha, 0 lỗi Console, 0 cảnh báo và 0 yêu cầu tải thất bại. Trong vòng vây, tượng ở phía trước đôi lúc che một phần Jin-Woo do thứ tự vẽ theo trục Y. Chưa kiểm tra lại các chương khác.

---

## 15/12/2026 — Chương 5, cuộc hẹn ở quán cà phê Seoul

### Bản mới nhất — Chỉnh tỉ lệ và tư thế ngồi

- **Vấn đề.** So với hình đứng cao 46 px, dáng ngồi cũ của Jin-Woo chiếm khoảng 66 px từ đỉnh tóc tới đế giày. Thân và cẳng chân dài, hai người có tư thế gần như đối xứng.
- **Thay đổi.** [cafeSeating.js](src/cafeSeating.js) giữ đầu từ sprite gốc, vẽ lại phần thân, tay và chân bằng pixel. Rút ngắn khoảng cách từ cằm tới đệm, gập gối ở mép ghế, đặt hai giày lệch nhau và thêm bóng tiếp xúc. Jin-Woo đặt tay trên đùi, Jin-Ho tựa tay lên mép bàn. Năm khách cũng dùng các dáng mới. [README.md](README.md) ghi cách xem lại ở Chương 5.
- **Lưu ý khi sửa đồ họa.** Gốc tọa độ là tâm đệm. Phần chân bị mép bàn che đã được lược khỏi hình ngồi. [dungeon.js](src/dungeon.js) bỏ ba lớp vẽ đè mặt bàn để tay vẫn hiện trên mép bàn. Nếu đổi ảnh nền hoặc dời ghế, cần đối chiếu lại vị trí đầu gối, bàn tay và giày. Vùng va chạm, đường đi, camera, hội thoại và phần thưởng giữ nguyên.
- **Kiểm thử sau khi chỉnh.** Chạy Chrome qua cổng 8081, xem lại ảnh ở 800×600, 1366×768 và 1920×1080. Nhấn F từ phía trước ghế, kiểm tra hai vị trí qua đủ 5 câu thoại, đứng dậy, nhận một chìa khóa và vào Lâu Đài Quỷ. Ghi nhận 0 lỗi Console, 0 cảnh báo, 0 ngoại lệ JavaScript và 0 yêu cầu tải thất bại. Các phép thử đường đi bên dưới thuộc lượt kiểm thử trước.

### Bản đầu — Bố trí bàn ghế và đường đi

- **Nguyên nhân.** Game vẽ nguyên hình người đứng lên đệm ghế. Hai vị trí của Jin-Woo và Jin-Ho nằm trên cùng một băng ghế.
- **Hình ảnh.** [cafeSeating.js](src/cafeSeating.js) dùng lại phần đầu của các sprite gốc, vẽ riêng dáng ngồi ngang và dáng nhìn từ phía trước. [dungeon.js](src/dungeon.js) đặt năm khách theo ghế, xếp lớp mặt bàn che gối, bố trí hai tách cà phê và điều chỉnh camera hội thoại. [player.js](src/player.js) dùng dáng ngồi riêng cho Jin-Woo.
- **Tương tác.** [main.js](src/main.js) điều khiển đường vào ghế và ra lối đi. [quests.json](data/quests.json) và [README](README.md) đã đổi chỉ dẫn tới bàn cạnh bồn cây bên phải. Thỏa thuận với Jin-Ho và phần thưởng chìa khóa vẫn theo cốt truyện cũ.

### Kiểm thử lại quán cà phê trên Chrome

- **Lỗi ở câu thoại thứ ba.** Hiệu ứng giật mình khiến Jin-Woo lùi vào vùng va chạm của ghế, bị đẩy từ x = 832 về x ≈ 781 và ngồi lơ lửng. [player.js](src/player.js) giữ dấu “!!” và bỏ động tác lùi khi đang ngồi.
- **Lớp đồ họa và giao diện.** [dungeon.js](src/dungeon.js) vẽ lá của hai bồn cây bên phải che chân người đi phía sau. [main.js](src/main.js) và [hud.css](ui/hud.css) tách thông báo khỏi HP và nhiệm vụ trên màn hình nhỏ, đưa hướng dẫn E/F lên trên Cổng Đỏ và bỏ nhãn trùng khi ở gần.
- **Chơi thử qua HTTP cổng 8081.** Dùng E từ bên trái và F từ phía trước. Qua đủ 5 câu thoại, Jin-Woo ở (832, 459), Jin-Ho ở (934, 459), quay mặt vào nhau. Jin-Woo đứng dậy ở (832, 523), nhận một chìa khóa, dùng trong túi đồ và vào được Lâu Đài Quỷ. Đã đi sát quầy thu ngân, bàn ghế và qua lối hẹp sau hai bồn cây.
- **Kiểm tra đường đi.** Mô phỏng 12.012 điểm bắt đầu có tọa độ nguyên hợp lệ trong vùng tương tác với bán kính nhân vật 14 px, bước thời gian 1/60 giây. Tất cả đều đến đúng ghế và trở ra đúng lối đi. Đoạn bước vào chính ghế được phép đi qua vùng va chạm của ghế.
- **Phạm vi.** Kiểm tra ảnh ở 800×600, 1366×768 và 1920×1080. Lượt từ chọn Chương 5 đến khi vào Lâu Đài Quỷ ghi nhận 0 lỗi Console, 0 cảnh báo, 0 ngoại lệ JavaScript, 0 yêu cầu tải thất bại và 0 phản hồi HTTP từ 400 trở lên. Chưa kiểm thử lại các chương khác trong lượt này.

---

## 15/12/2026 — Cập nhật kịch bản từ Cartenon đến Jeju

**Mở [data/story.md](data/story.md), mục 2, để tiếp tục viết.** Bản 0.2 thay phần truyện năm chương cũ. Game hiện chơi đến hết Chương 6. Chương 7–12 mới là bản thảo, chưa có thêm màn chơi hoặc lời thoại trong game.

### Đã viết lại những gì

- **Phần A — Chương 1–6.** Đối chiếu các cảnh trong [src/main.js](src/main.js), nhiệm vụ và hội thoại trong [data/quests.json](data/quests.json) với [README](README.md). Mạch hiện tại đi từ Đền Cartenon, bệnh viện, ga Hapjeong, Hang Nhện Tinh Thể, Cerberus đến Kang Tae-Shik. Kịch bản giữ cả hai hướng hoàn thành bài tập và sống sót ở vùng phạt.
- **Phần B — Chương 7–12.** Chương 7 có bảy cảnh, từ lời hẹn 19 Cổng hạng C với Yoo Jin-Ho đến lúc Igris gia nhập. Chương 8–12 là đề cương cho Cổng Đỏ, Lâu Đài Quỷ, tái thẩm định và hội Hunters, cứu mẹ, rồi đảo Jeju. Lời thoại gợi ý được viết mới. Các mốc tham khảo nằm cuối mục 2.
- **Phần C — Ghi chú nối chương.** Thêm bảng theo dõi những người còn sống, điều Jin-Woo đã biết, thời điểm nhận từng bóng và mã nhiệm vụ đang dùng. Các phần thiết kế gameplay bên dưới vẫn là tài liệu ban đầu. Xem README và mã nguồn khi cần xác định thao tác thực tế.

### Bắt đầu ở đâu khi làm Chương 7

1. Theo đoạn xử lý `obj_c6_farewell_exit` trong [src/main.js](src/main.js). Hiện game hoàn thành nhiệm vụ Kang, phát `dialogue_c6_ch7_teaser` rồi về màn chọn chương. Jin-Woo đã có Tàng Hình, chưa có bóng. Kim đã mất, Joo-Hee về Busan, mẹ còn nằm viện.
2. Dùng cuộc gọi cho Jin-Ho để nối tiếp lời hẹn ở quán cà phê. Thông báo cuối Chương 6 chỉ báo đủ điều kiện. Sau các chuyến hạng C đầu tiên mới vào thử thách. Hạ Igris xong còn phần sinh tồn và nhận chức nghiệp trước khi trích xuất bóng.
3. Khi được yêu cầu triển khai, đối chiếu lại `chapters` và `next_quest` trong JSON. Chương 3 vẫn còn nhánh `quest_goblin_cave`, Chương 5 vẫn trỏ tới `quest_job_change`. Bản ghi chuyển chức còn gắn `chapter_5` và điều kiện `quest_dungeon_raid`. Mạch đang chơi dùng Hapjeong ở Chương 3, Cerberus ở Chương 5 và Kang ở Chương 6.

**Phạm vi** — Lượt này chỉ sửa `data/story.md` và `BAN_GIAO.md`. Giữ nguyên dữ liệu, mã nguồn, gameplay và tiến độ lưu. Không chạy lại game trong lượt biên soạn này. Kết quả kiểm thử bên dưới thuộc lượt sửa lỗi trước.

---

## 15/12/2026 — Khởi động, phím tắt và né tránh

**Kết quả** — Đã sửa và kiểm tra lại bốn lỗi. Các thay đổi nằm trong thư mục dự án. Thư mục đã có thay đổi từ trước nên khi xem `git diff`, chỉ các mục dưới đây thuộc lượt sửa này.

### Cách chạy lại

Nhấp đúp vào `run_game.bat` ở thư mục gốc hoặc chạy `python -m http.server 8081` tại đó. Mở [game trên máy cục bộ](http://127.0.0.1:8081/). Nếu máy chủ đã chạy, chỉ cần mở lại trang. Dùng cửa sổ riêng tư để thử từ đầu mà không ảnh hưởng tiến độ đang lưu.

### Các thay đổi và cách kiểm tra

| Vấn đề trước khi sửa | Thay đổi trong mã nguồn | Kết quả cần thấy khi thử lại |
|---|---|---|
| Mở khóa bằng `Ctrl + Shift + U` khiến nhân vật tự lao đi và mất 12 MP ở Chương 4. | [src/input.js](src/input.js) bỏ qua hai tổ hợp dành cho nhà phát triển `Ctrl + Shift + U` và `Ctrl + Shift + Q` khi ghi nhận lệnh chiến đấu. Bộ xử lý phím tắt riêng vẫn nhận sự kiện. | Nhấn tổ hợp mở khóa ở màn chọn, chọn Chương 4 và đợi hết chuyển cảnh. Nhân vật đứng tại (688, 557), có 50/50 MP, U sẵn sàng. Nhấn U riêng còn 38/50 MP. Nhấn lại khi đang hồi không mất thêm MP. |
| Hướng dẫn ghi 8080 nhưng file chạy dùng 8081. | [README.md](README.md) dùng 8081 cho URL, lệnh Python và mô tả cấu trúc dự án. Giữ nguyên [run_game.bat](run_game.bat). | Truy cập cổng 8081 thấy màn chọn chương. Nếu trình duyệt tự mở sớm hơn máy chủ, nhấn F5 sau khi Python khởi động. |
| Kỹ năng né dùng 0,30 giây trong khi thiết kế ghi 0,25 giây. | [data/quests.json](data/quests.json) đặt `skill_dodge.duration` bằng `game_settings.combat.dodge_duration` là 0,25 giây. [src/player.js](src/player.js) đưa phần dư dưới 0,000000001 giây về 0 để tránh kéo dài thêm một khung hình do sai số số thực. | Nhấn Space để né. Trong lúc né nhân vật được miễn sát thương, MP giữ nguyên, hồi chiêu 2 giây. Khi chỉ có hiệu ứng né, nhân vật nhận sát thương lại ở mốc 0,25 giây. |
| Chrome báo 404 khi tự tìm favicon.ico. | [index.html](index.html) khai báo biểu tượng trang bằng [ảnh Trảm kích có sẵn](assets/icons/skill_slash.png). | Tải lại trang trong phiên mới. Ảnh PNG trả HTTP 200, Console không báo lỗi favicon. |

### Đã kiểm tra

- Chrome 158, Playwright, cửa sổ 1366 × 768, hồ sơ tạm riêng. Server cổng 8081 đã chạy sẵn. Lượt này kiểm tra trang đang phục vụ và đối chiếu nội dung file chạy với README.
- Chương 1 mở hội thoại gia đình, tương tác bằng E và thử nút bỏ qua để vào Hầm Ngục Kép. Chương 2 nhận nhiệm vụ ngày, dùng phím thử `Ctrl + Shift + P` để vào và trở về từ hầm ngục phạt.
- Chương 3 di chuyển, né, đánh thường, dùng Q, mở và đóng các bảng C/I/K bằng Esc, thu gọn và mở rộng nhiệm vụ bằng Tab. Chương 4 đối chiếu phím mở khóa với `window.unlockAllChapters()` và kiểm tra MP khi dùng U.
- Chương 5 qua thẩm vấn tới quán cà phê. Chương 6 nói chuyện với tổ đội, vào cổng hạng D và giao chiến ở ngã ba bằng J/Q/U. Tải lại trang sau khi mở khóa tạm vẫn còn 5 chương khóa.
- Lượt thử cả sáu chương ghi nhận 177 URL khác nhau, không có lỗi JavaScript, cảnh báo Console, HTTP từ 400 trở lên hoặc yêu cầu tải thất bại.
- Kiểm thử riêng hàm cập nhật nhân vật với bước thời gian cố định ở 20, 60, 100 và 144 FPS. Trước khi xử lý phần dư, nhân vật vẫn miễn sát thương ở mốc 0,25 giây tại 20 và 60 FPS. Sau khi sửa, cả bốn mức đều chặn sát thương ở khung ngay trước mốc và nhận sát thương đúng mốc. Đã thử lại trên Chrome tại Hầm Ngục Kép và Ga Hapjeong sau lần sửa này, không phát hiện lỗi.
- Kiểm tra cú pháp 17 module trong `src/` và `ui/`, đọc JSON, xác minh 79 đường dẫn tài nguyên tĩnh và đối chiếu các mã gọi trực tiếp gồm 7 nhiệm vụ, 68 hội thoại, 3 thông báo. Tất cả đều đạt.

### Phạm vi còn lại

Đã vào từng chương bằng chế độ mở khóa tạm. Chưa chơi liền mạch từ đầu tới cuối, chưa đánh hết boss, chưa chờ hết đồng hồ phạt hoặc kiểm tra toàn bộ nhánh lưu tiến độ. Các kịch bản test chạy tạm trong phiên làm việc, không yêu cầu cài thêm thư viện để chơi.
