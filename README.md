# 🐦 Flappy Neon — Modern Flappy Bird Clone

A production-quality, visually polished Flappy Bird clone built with
**HTML5 Canvas · CSS3 · Tailwind CSS · Bootstrap 5 · Vanilla JavaScript**
No game engines. No external JS frameworks. Pure browser magic.

---

## 📁 Folder Structure

```
flappy-bird/
├── index.html   ← Semantic HTML, Bootstrap 5 layout, Tailwind config
├── style.css    ← Custom CSS: glassmorphism, neon effects, animations
├── script.js    ← Game engine, audio, state management, UI controller
└── README.md    ← This file
```

---

## 🚀 Running Locally

Simply open `index.html` in any modern browser — no build step required.

```bash
# Option A: double-click index.html in your file manager

# Option B: quick local server (Python)
python3 -m http.server 8080
# then open http://localhost:8080

# Option C: VS Code Live Server extension
# Right-click index.html → "Open with Live Server"
```

> **Note:** Web Audio requires a user interaction before the browser allows
> sound. Click/tap anywhere first — this is automatic during gameplay.

---

## 🎮 Controls

| Action        | Keyboard          | Mouse / Touch      |
|---------------|-------------------|--------------------|
| Flap / Start  | Space / ↑ / W     | Click / Tap canvas |
| Pause         | P / Escape        | Pause button (⏸)   |
| Resume        | P / Escape        | Resume button      |
| Mobile Flap   | —                 | Blue ⌃ button (bottom-right) |

---

## ✨ Features

### Game Mechanics
- Gravity, smooth flap physics, rotation based on velocity
- Infinite randomly generated pipe pairs with random heights
- Infinite scrolling ground with tile pattern
- Precise AABB collision detection
- Dynamic speed increase over time (capped per difficulty)

### Game States
- Start Screen → Playing → Paused → Game Over → Restart

### Scoring & Combos
- +1 score per pipe cleared
- Combo bonus popup every 5 consecutive pipes
- Per-difficulty high scores saved to LocalStorage

### Difficulty Levels
| Level  | Pipe Gap | Start Speed |
|--------|----------|-------------|
| Easy   | 200 px   | 2.8 px/frame |
| Medium | 165 px   | 3.6 px/frame |
| Hard   | 135 px   | 4.8 px/frame |

### Bird Skins
- 🐦 Cyan (default) · 🦜 Pink · 🦅 Gold · 🦚 Green
- Each with unique gradient colours on the canvas

### Visual Effects
- Neon cyberpunk aesthetic with CSS glow/shadow
- Parallax city silhouette background (3 layers)
- Animated star canvas (night mode)
- Bird trail animation (canvas)
- DOM particle burst on collision
- Glitch text animation on Game Over
- Glassmorphism UI panels

### Audio (Web Audio API — synthesised, no files needed)
- Jump sound · Score chime · Combo fanfare · Collision crunch · Achievement jingle
- Sound toggle persisted in LocalStorage

### Day / Night Theme Toggle
- Night: neon-on-dark cyberpunk
- Day: sky-blue with green pipes

### Achievements (9 total)
Unlocked in-game with toast notifications:
First Flight · Ten Pipes · 50 Pipes! · Speed Demon · Combo Master · Century

### Accessibility
- ARIA labels on all interactive elements
- `aria-live` regions for score and achievement announcements
- Full keyboard navigation
- `prefers-reduced-motion` respected by browser

---

## 🏗 Architecture

```
Game (controller)
├── FlappyGame (engine)   — canvas render, physics, collision
│   ├── Bird              — physics object
│   └── Pipe[]            — array of pipe pairs
├── UI                    — screen transitions, DOM updates
├── Audio                 — Web Audio API synthesis
├── BgCanvas              — animated star background
├── State                 — single source of truth
└── Store                 — LocalStorage persistence
```

---

## ⚡ Performance Notes

- `requestAnimationFrame` loop with `dt` capping (50 ms max) avoids spiral-of-death on tab refocus
- Off-screen pipes removed immediately — array stays ≤ 4 elements
- DOM particles spawn only on collision, self-remove via `animationend`
- Background canvas runs its own independent rAF loop
- No memory leaks: `cancelAnimationFrame` called before each new loop start
- Targets 60 FPS on mid-range mobile hardware

---

## 🌐 Browser Compatibility

| Browser        | Status  |
|----------------|---------|
| Chrome 90+     | ✅ Full  |
| Firefox 88+    | ✅ Full  |
| Safari 14+     | ✅ Full  |
| Edge 90+       | ✅ Full  |
| iOS Safari 14+ | ✅ Full  |
| Android Chrome | ✅ Full  |

> `roundRect` canvas API requires Chrome 99+ / Firefox 112+ / Safari 15.4+.
> A polyfill is included automatically by modern browsers.

---

## 🔮 Future Improvement Ideas

- [ ] Service Worker for full offline PWA support
- [ ] IndexedDB leaderboard (top 10 scores with names)
- [ ] Multiplayer local co-op (split-screen two birds)
- [ ] Power-ups: shield bubble, slow-motion, magnet
- [ ] Weather effects: rain particles, snow drift, fog overlay
- [ ] Sprite sheet animation instead of canvas-drawn bird
- [ ] WebGL renderer for richer visual effects
- [ ] Haptic feedback on mobile via Vibration API
- [ ] Procedurally generated pipe themes (ice, lava, space)
