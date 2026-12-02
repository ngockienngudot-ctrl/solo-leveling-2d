---
name: taste-skill
description: >-
  Use this skill when designing, refining, or polishing the UI/HUD of Solo Leveling:
  Shadow Awakening to achieve high visual taste, crisp System hologram aesthetics,
  clear typographic hierarchy, and clean dark-fantasy contrast without cluttering the canvas.
---

# Taste Skill — System UI & Visual Polish

This skill defines the visual taste, layout discipline, and polish standards for **Solo Leveling: Shadow Awakening**.

## 1. Visual Direction ("System Hologram" + Dark Fantasy)
- **Surfaces:** Deep translucent abyssal panels (`rgba(7, 14, 29, 0.82)` to `rgba(5, 10, 20, 0.9)`) with `backdrop-filter: blur(10px)` and subtle inner top-edge highlight (`rgba(148, 210, 255, 0.14)`).
- **Borders & Framing:** Crisp `1px` cyan-blue hairline borders (`rgba(56, 189, 248, 0.45)`) paired with sharp corner-bracket accents (`::before` / `::after` or SVG/CSS notches) to evoke the System window aesthetic without heavy, muddy drop-shadows.
- **Color Discipline:**
  - Primary System Accent: `#38bdf8` / `#7dd3fc` (cyan-blue)
  - HP / Danger: `#ef4444` -> `#f87171`
  - Stamina / Action: `#0ea5e9` -> `#38bdf8`
  - Shadow / Monarch Accent: `#a855f7`
  - Cooldown / Warning: `#fbbf24`
  - Completed: `#34d399`

## 2. Typography & Readability
- **Micro-headers:** Uppercase, `10px–11px`, `letter-spacing: 0.14em`, muted cyan (`#7dd3fc`) for System tags like `[ HỆ THỐNG — NHIỆM VỤ ]`.
- **Numeric Stability:** Always use `font-variant-numeric: tabular-nums` on HP, Stamina, Level, and cooldown timers so values never jitter horizontally during updates.
- **Contrast:** Primary text `#f8fafc`, secondary `#cbd5e1`, muted `#94a3b8`. Never let glow obscure text legibility.

## 3. Layout & Spatial Taste
- Anchor HUD panels cleanly to viewport corners (`20px–24px` inset) leaving the central 75%+ of the `<canvas>` completely unobstructed.
- Maintain consistent `8px` spacing rhythm inside panels (`padding: 16px`, `gap: 10px–12px`).
- Keep control hints minimal, translucent, and compact so they guide without distracting.

## 4. Micro-Interactions & Feedback
- Smooth bar transitions (`transition: width 100ms ease-out`) with subtle specular sheen on HP/Stamina fills.
- Clear Dash readiness state: show a mini cooldown progress fill or crisp status pill (`Sẵn sàng` vs `Hồi chiêu: X.Xs`).
- Distinct completed-objective styling with emerald diamond marker and subtle opacity reduction.

## 5. Verification Checklist
1. Open the running game in a browser and confirm **0 console errors** and **0 failed network requests**.
2. Inspect HUD panels at desktop viewport: verify balanced proportions, sharp corner accents, aligned tabular numbers, and unobstructed center playfield.
