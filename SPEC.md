# SPIKE WARS — Game Design & Build Specification (PodBox Arcade)

**A turn-based artillery game for the PodBox Arcade, starring Spike and his triangle crew. Single player vs CPU.**

Version 2.0 · Written for an implementing developer or LLM. Follow it literally; where something is not specified, choose the simplest option the Arcade offers. The cart lives in its own repository, made from the `podbox-game` template.

---

## 0. How to use this document

1. Build one Arcade cart folder, `spikewars/`, with `cart.json`, `main.js` and the namespace files in §15. Read `api.md` and the manual's reference pages for every call used; the manual's *How fast is it* page explains units.
2. Implement in the order of **§17 Build Order**. Each milestone must run in the IDE without errors before moving on.
3. Every number here is a **starting value**. Put all of them in the `CFG` record (§16).
4. The cart runs at **33 ticks a second** (`"rate": 33`). Every speed is **pixels a tick**, every acceleration **pixels a tick per tick**, every duration **ticks** (33 = 1 s).
5. **Budget:** about **28,500 units a tick** on an iPod Video playing MP3. Keep a quiet tick under 15,000 and the busiest (an explosion, a flood, the CPU thinking) under 26,000. Check with `pbgvm --units` and the IDE's profiler.
6. **Use the engine's systems, not script loops,** for the terrain (a cells field), the Tris and projectiles (actor pools moved by `actors.move`), effects (particle pools) and terrain generation (`noise.fill`). Script does game rules and the few per-pixel jobs §4 lists.
7. Draw everything with primitives (`trifill`, `line`, `rectfill`, `circfill`, `pset`, `print`). No sprite art is needed.

---

## 1. Game summary

| Item | Value |
|---|---|
| Genre | Turn-based artillery |
| Platform | PodBox Arcade: 160×120, a palette of 256, the click wheel and five buttons |
| Players | 1 human vs 1 CPU |
| Teams | 2 teams × 1–4 triangle characters ("Tris"); the player's team is led by **Spike** (§5.7) |
| Arena | One static screen, 160×120, fully destructible terrain, water at the bottom |
| Win | Eliminate every enemy Tri. Draw if both teams are wiped out in the same turn |
| Match length | ~5–10 minutes |

**Core loop:** On your turn you control one Tri: walk, jump, aim with the wheel, pick a weapon, charge and fire. Explosions carve craters, knock Tris around and let the sea flood in. Tris that sink in water die. Then the CPU takes its turn.

**Tone/art:** Bright, chunky, readable. Tris are little isosceles triangles with one eye. **Team Spike** (blue, player) vs **The Obtuse** (red, CPU).

---

## 2. Screens and state machine

A global `gs` indexes a state table (`updates[gs]()`, `draws[gs]()`):

```
TITLE -> SETUP -> PLAY -> OVER -> TITLE
```

### 2.1 Title (`TITLE`)
- Background: `images/start.png`, the 160x120 title art, which carries the game's name. It is blitted with colour 0 opaque.
- Menu in a black panel (22,89)-(137,117) at the foot of the art, lines from y=93, outlined, moved with `wheelsteps()`:
  - `DIFFICULTY  < NORMAL >` — Prev/Next cycle EASY / NORMAL / HARD.
  - `TRIS PER TEAM  < 3 >` — Prev/Next cycle 1..4.
  - `START` — Select begins.
- The two values are the cart's options (§15, `opt.get`/`opt.set`), so the pause menu's Settings and the title always agree.
- Cursor: a small blinking triangle. `click()` on each move.

### 2.2 Setup (`SETUP`)
1. A panel over the old screen, "MAKING THE ISLAND", with a progress bar and the stage under way (raising rock, shaping hills, growing grass, finding room), redrawn each tick.
2. `island.begin(flr(rnd(32767)), tris_per_team)`, then `island.work()` once a tick until it returns 1 (§4.2). Making an island costs about a million units, so it is split into stages of at most ~470,000, one a tick, while the message stays up.
3. Spawn Tris (§5.5), set wind (§6.4), `round = 1`, first team = player.
4. Go to `PLAY`, phase `START`.

### 2.3 Play (`PLAY`) — §7.

### 2.4 Game over (`OVER`)
- Keep drawing the arena (frozen; water and particles still run).
- Box at x 24–135, y 36–76 (fill 0, border 7): `TEAM SPIKE WINS!`, `THE OBTUSE WIN!` or `DRAW!`, and `ROUNDS: n`.
- After 33 ticks, `PRESS SELECT` appears. Select returns to the title.

### 2.5 Pause menu
`menuitem(1, "Restart match", ...)` and `menuitem(2, "Back to title", ...)`. Holding Menu opens the pause menu (the engine does this).

---

## 3. Screen layout & palette

### 3.1 Layout

| Region | Y range | Contents |
|---|---|---|
| HUD bar | 0–7 | Team HP bars, wind, drawn **over** the arena |
| Arena | 0–119 | The terrain field covers the whole 160×120 |
| Water | from `water_y` (initially 108) down | Liquid cells in the field (§4, §12) |
| Weapon strip | 112–119 | Drawn over the water: weapon, ammo, power bar (during aim/charge, both teams) |

Terrain generation keeps the top 16 rows clear of land.

### 3.2 Palette (the Arcade's default 16, PICO-8 numbering)

| Use | Colour |
|---|---|
| Sky (3 bands top→bottom, dithered between) | 17, 18, 19 (entries set to the colours of 1, 13, 12), in the backdrop image (§4.1) |
| Earth behind caves and craters | 20, 21 (dark browns, dithered), in the backdrop image |
| Grass edge | 11 |
| Soil | 4 |
| Rock, scorch | 5 |
| Specks | 9, 15 |
| Water body (a field material) | 16, a palette entry of its own (§4.1), set with `setpal` in `init()` |
| Water surface line | 12 |
| Player team | fill 12, outline 1 |
| CPU team | fill 8, outline 2 |
| Text | 7, shadow 0 |
| Explosions | 10 → 9 → 8 → 5 |
| Smoke | 6, 5 |

**Mono palette.** On the iPod 4G (`color.greys()` is 4), `init()` sets every entry used to one of the four greys with `setpal`. Map sky to the light greys, terrain to dark grey, water to dark grey with a white surface line. **Team Spike draws white with a black outline; The Obtuse black with a white outline**, so the teams differ in contrast, not hue. Explosions go white. Check it on a 4G: its screen smears moving things, so keep flashes at least 2 ticks.

---

## 4. Terrain: a cells field

### 4.1 Storage

- The terrain is a **cells field**: `field = img(160, 120)`, every pixel a material numbered by its colour. 0 is air.
- Materials and `R = cells.rules()`, made once in `init()`:

| Material | Colour | `move` | `density` | `flags` |
|---|---|---|---|---|
| Soil | 4 | STATIC | 255 | `CELL.SOLID` |
| Rock / scorch | 5 | STATIC | 255 | `CELL.SOLID` |
| Grass | 11 | STATIC | 255 | `CELL.SOLID` |
| Speck | 9, 15 | STATIC | 255 | `CELL.SOLID` |
| Water | 16 (palette entry `0x1f4f8f`, sea blue) | LIQUID, `spread` 4 | 100 | `CELL.LIQUID` |

  Water gets a palette entry of its own (16) so it never collides with the sky's colour 1 or an outline.
- `cells.step(field, 0, R)` every tick of `PLAY` and `OVER`. Settled terrain sleeps in 16×16 chunks and costs ~2,100 units; a flood costs more while it runs (§18 test 14).
- **Reading terrain from script:** with `target(field)` set, `pget(x, y)` is the material (0 off the field). Group script reads inside one `target(field) … target(SCREEN)` span per tick. Helper:

```js
function solid(x, y) {          // call only inside target(field)
    if (x < 0 || x > 159) return true;     // side walls
    if (y < 0) return false;               // open sky above
    var m = pget(x, y);
    return m != 0 && m != WATER;
}
```

- **Drawing:** a second image, `back`, made with each island: the dithered sky, and dark earth below the ground's original surface and behind floating islands, so caves and craters show earth, not sky. `palt(0, false); blit(back, 0, 0); palt();` (it has no clear pixels: ~1,000 units), then `blit(field, 0, 0)` (~6,000).
- **Craters:** `target(field); circfill(x, y, r, 0); target(SCREEN);`. Then the scorched rim: walk the circumference at radius r+1 and r+2 (about 2πr points each, `cos`/`sin`), and `pset` colour 5 only where the pixel is solid. Radius ≤ 16, so this stays under ~3,000 units.
- Water next to a new crater below sea level floods into it by itself. Nothing regrows.

### 4.2 Generator (`island.js`)

Deterministic for a seed; uses `rng.seed`/`rng.rnd` on its own generator so it never disturbs gameplay `rnd`. It runs in stages, one a tick: (1) the rock, (2) the hills, skin, islands, sea and backdrop, (3) grass and specks, (4) the room check, which moves to the next seed and starts again when the island has too little room.

1. **Rock and caves in one call:** `noise.fill(field, 0, 0, 0, 24, 2, seed, [5, 5, 5, 5, 5, 0, 0, 5])` — mostly rock, with noise bands that are air making caves (~460,000 units).
2. **Heightmap** `h[x]`, x = 0..159, from `noise.at(x / 50.0, 0.5, seed + 1, 3)` (0..1): `h[x] = 68 + (noise − 0.5) * 110`, clamped 30..100.
3. **Gap** (40% chance): pick `gx` in 60..100 and lower `h[x]` toward `water_y + 4` over a width of 12–22 px, so a channel splits the island.
4. **Sky:** for each column, `line(x, 0, x, h[x] - 1, 0)` into the field (air above the surface).
5. **Soil skin:** for each column, rows `h[x]` to `h[x] + 5` are set to soil unconditionally (no cave breaks the surface skin), and rows `h[x] + 6` to `h[x] + 20` become soil wherever they are rock. (Script, ~160 × 20 reads; ~60,000 units.)
6. **Floating islands** (0–2): `ovalfill` soil, 18–30 × 6–10, centre y 34..56.
7. **Water:** every air pixel from `water_y` to 119 becomes WATER (script over 12 rows).
8. Post-processing, §4.3.

### 4.3 Post-processing
1. Clear rows 0–15 to air: `rectfill(0, 0, 159, 15, 0)` on the field.
2. **Grass:** each column, every air→solid transition scanning down (above `water_y`): that pixel and the one below become 11.
3. **Specks:** ~80 random soil pixels become 9 or 15.
4. At least `2 × tris_per_team` valid spawn columns (§5.5); otherwise regenerate with `seed + 1` (5 tries, then use the last).

---

## 5. Characters ("Tris")

### 5.1 Data

The Tris are one actor pool, `tris = actors.pool(8)`, moved in the field:

```js
tris.field = field; tris.rules = R;
tris.gravity = CFG.grav;  tris.drag = CFG.air_drag;
tris.density = 200;        // heavier than water: they sink
```

Each Tri's actor `i` has `w = 7, h = 7`; `x, y` are the hitbox's top left. Script keeps the rest in parallel arrays indexed by `i`:

```js
var team = new Int32Array(8), hp = new Int32Array(8), face = new Int32Array(8);
var grounded = new Int32Array(8), fall_y = new FixArray(8), dmg_pending = new Int32Array(8);
var alive = new Int32Array(8), names = [];   // names[i]: from §5.7
```

Aim is per team's active Tri only (§8), held in `aim` (world angle in turns).

### 5.2 Size & hitbox
- Drawn: base 7 px along the hitbox bottom, apex at the top middle.
- Centre `(x + 3, y + 3)`. Damage hit radius 3.

### 5.3 Drawing (each Tri, in `draw()`)
1. `trifill` in team fill, standing on the ground: the base's corners each on the ground under them (at most 3 px above or below the middle), the apex upright over the middle, the whole set down onto the ground under the middle (at most 3 px). The ground under the left, middle and right columns is read when the Tri moves and every 8 ticks; what is drawn eases toward it, and levels out in the air. A Tri turned to the slope instead rasterises badly at 7 px.
2. `tri(...)` outline in the team's outline colour.
3. Eye: pixel 7 at `(x+3 + face, y+3)`, pupil 0 at `(x+3 + 2*face, y+3)`. Blink every ~100 ticks for 3 ticks (eye in team fill).
4. HP above: `print(hp, …)` centred at y−8, team colour, shadow 0. `FONT.CAPS` is 4 px a character.
5. Active Tri in aim phase: a bobbing down-arrow (3×2, colour 10) at `y − 14 + sin(frame()/33.0) * 1.5`.
6. Dead Tris draw nothing; a gravestone particle replaces them (§11).

### 5.4 Movement (active Tri, aim and retreat phases)

| Action | Behaviour |
|---|---|
| Walk | Prev/Next held, on the ground: done in script, not by `actors.move`. Each tick the Tri moves `CFG.walk` across, then up as far as 3 px until its body (tested as the triangle) fits, then down as far as 4 px until the row under its base has ground. Blocked higher than that, it stands; no ground within 4 px, it walks off and falls. |
| Jump | Play tap (§8), only when grounded: `dy = CFG.jump_vy`, `dx = face * CFG.jump_vx`. |
| Back-flip | Play tapped twice within 12 ticks: `dy = CFG.flip_vy`, `dx = -face * CFG.flip_vx`. |

Clamp each Tri's `x` to 0..153 after moving (the field's sides are walls).

### 5.5 Spawning
1. Candidates x = 8..151: scan down from y=16 to the first solid `sy`. Valid if `sy < water_y − 4` and the 7×7 box above is air.
2. Tris at least 16 px apart, picked at random; if that packs too few, take spots 16 px apart from the left instead, dropping extras at random. The teams are always equal: with too few spots, fewer per team. Teams interleaved at random, each with a Tri on each half when `tris_per_team ≥ 2`.
3. Actor at `x − 3, sy − 7`; `face` toward the centre.

### 5.6 Physics

`actors.move(tris, 0, 0, hits)` each tick does gravity, drag, sweeping against solid cells and buoyancy. Then, from the contacts:

```
HIT.DOWN:   if dy > CFG.bounce_vy and |dx| > CFG.bounce_vx -> dy = -dy*0.3, dx *= 0.5 (still airborne)
            else grounded, dx = 0, dy = 0; fall damage: drop = y - fall_y;
                 if drop > 24, dmg = min(25, flr((drop - 24) / 2))
HIT.UP:     dy = 0
HIT.LEFT/RIGHT (airborne): dx = -dx * 0.3
```

- `grounded` is cleared before each move and set from `HIT.DOWN`, so terrain blown away underneath makes a Tri fall by itself. Record `fall_y = y` on the tick it becomes airborne.
- Cap `|dx|`, `|dy|` at 7.3.
- **Drowning:** if the material at the Tri's centre is WATER: `hp = 0`, splash sound, 6 bubbles (§11), actor off. Resolved at once, not in `RESOLVE`.
- Above y = −40, cap `dy ≥ 0` so they come back.

### 5.7 Cast & names

```js
var NAMES = [["SPIKE", "PRONG", "TACK", "NIB"],      // team spike (player, blue)
             ["BARB", "JAG", "THORN", "CUSP"]];      // the obtuse (cpu, red)
var TEAMNAMES = ["TEAM SPIKE", "THE OBTUSE"];
```

| Team | Name | Note |
|---|---|---|
| Team Spike | **Spike** | The hero; always takes the player's **first** turn |
| Team Spike | Prong | Sidekick |
| Team Spike | Tack | Small but sharp |
| Team Spike | Nib | Only with 4 per team |
| The Obtuse | Barb | Leader; takes the CPU's first turn |
| The Obtuse | Jag, Thorn | |
| The Obtuse | Cusp | Only with 4 per team |

- With `n` per team, each team uses its first `n` names.
- **Spike** has a 1-px yellow (10) tip above the apex and a 1-px white highlight down his left edge; **Barb** the same tip in orange (9).
- Names appear in the turn banner and the weapon strip, never over heads.
- On death: "PRONG IS BLUNTED!" centred at y=30 for 33 ticks.

---

## 6. Weapons, projectiles & explosions

### 6.1 Weapons

| # | Name | Icon | Ammo/team | Behaviour | Radius | Max dmg | Wind? |
|---|---|---|---|---|---|---|---|
| 0 | **POINTER** (bazooka) | arrow | ∞ | Charged. Explodes on contact with terrain, a Tri, or water (splash only). | 9 | 45 | Yes |
| 1 | **WEDGE GRENADE** | triangle | ∞ | Charged throw. Bounces (0.45), explodes when its fuse ends: 1–5 s, default 3. | 10 | 45 | No |
| 2 | **SCATTER** | 3 dots | ∞ | No charge. 3 hitscan pellets at aim, aim ± 0.006 turns. Each: first solid pixel or Tri → small explosion. | 3 | 15 each | No |
| 3 | **SHARD BOMB** | triangle + dots | 2 | Like Pointer; on detonation, 4 shards with `dx` ±2.2, `dy` −2.2..−4.0, contact detonation. | 8 / 5 | 30 / 15 | Main only |
| 4 | **PRISM CHARGE** | square + fuse | 1 | Dropped at feet; 3 s fuse; the Tri retreats. | 16 | 70 | No |
| 5 | **SKIP TURN** | "Z" | ∞ | Ends the turn. | — | — | — |

Weapons as data:

```js
var WEAPONS = [
    { n: "POINTER", r: 9,  d: 45, ammo: -1, charge: true, wind: true,  contact: true },
    { n: "WEDGE",   r: 10, d: 45, ammo: -1, charge: true, bounce: 0.45, fuse: 99 },
    { n: "SCATTER", r: 3,  d: 15, ammo: -1, pellets: 3 },
    { n: "SHARD",   r: 8,  d: 30, ammo: 2,  charge: true, wind: true,  contact: true, split: 4 },
    { n: "PRISM",   r: 16, d: 70, ammo: 1,  drop: true, fuse: 99 },
    { n: "SKIP" }
];
// ammo -1 = infinite; each team's ammo copied into teamammo[team][k] at match start
```

### 6.2 Projectiles: one shared actor pool

All thrown and fired objects are actors in `shots = actors.pool(16)`, `w = h = 2`, with `shots.field = field; shots.rules = R; shots.gravity = CFG.grav; shots.density = 255`. Per-shot script state (`kind`, `fuse`, `still`, `age`, `owner`) sits in parallel typed arrays.

**The same two functions move real shots and the CPU's test shots** (§10), so the CPU's predictions match what happens:

```js
function launch(p, i, x, y, ang, power) {   // ang: world angle in turns
    var s = CFG.max_speed * power;
    p.x[i] = x + cos(ang) * 5 - 1;
    p.y[i] = y + sin(ang) * 5 - 1;      // sin(0.25) = -1: up the screen
    p.dx[i] = cos(ang) * s;
    p.dy[i] = sin(ang) * s;
}

function step_shots(p, kinds, fuses, still, n_hits, hits, windnow) {
    // before actors.move: dx += windnow * CFG.wind_acc for kinds with wind
    // actors.move(p, 0, 0, hits)
    // contacts: contact kinds -> detonate at their position
    //           grenades -> HIT.LEFT/RIGHT: dx = -dx*0.45, dy *= 0.8; HIT.DOWN/UP: dy = -dy*0.45, dx *= 0.8
    //                       a "tink" sound if speed > 0.9 (real shots only)
    // after: material at centre is WATER -> splash, off (no crater)
    //        x < -16 or x > 175 -> off, no explosion
    //        fuses: fuse -= 1; 0 -> detonate
    //        grenade slower than 0.09 for 30 ticks: stays, fuse still runs
}
```

- Angles run **anticlockwise** on the screen (the Arcade's `sin` is upside down): right 0, up 0.25, left 0.5, down 0.75. A Tri's aim is its elevation `e` above the way it faces: world angle `e` facing right, `0.5 − e` facing left.
- **Tri hits:** `actors.overlaps(shots, tris, pairs)` after the move; a contact shot hitting any live Tri detonates, except its firer for its first 5 ticks.
- **Above the screen** shots keep flying (the field reads air there); draw a marker arrow at y=9 at the shot's x.
- **Scatter pellets** are script rays: step 1 px along the line inside `target(field)` up to 160 px, test `solid()` and each live Tri's centre within 4 px.

### 6.3 Explosions

```js
function explode(x, y, r, maxdmg) {
    carve(x, y, r);                          // §4.1, with the scorched rim
    for each live Tri i:
        var dx = cx - x, dy = cy - y;        // its centre
        if (abs(dx) > r + 4 || abs(dy) > r + 4) continue;
        var d = sqrt(dx * dx + dy * dy);
        if (d >= r + 4) continue;
        var f = 1 - d / (r + 4.0);
        var dmg = ceil(maxdmg * f);
        hp[i] = max(0, hp[i] - dmg); dmg_pending[i] += dmg;
        var nx = d > 0 ? dx / d : 0, ny = d > 0 ? dy / d : -1;
        var k = CFG.knock * f * (maxdmg / 45.0);
        tris.dx[i] += nx * k; tris.dy[i] += ny * k - CFG.knock_up * f;
        grounded[i] = 0; fall_y[i] = tris.y[i];
    // chain: other fused shots within r: fuse = min(fuse, 6)
    // effects (§11): flash circle r+2 colour 7 for 2 ticks; fire burst; soil burst; 3 smoke
    // shake = min(8, r / 2) ticks
    // sound: "boom_big" if r >= 12, else "boom"
}
```

A Tri at 0 HP does **not** die at once (except by drowning): deaths are resolved in `RESOLVE` so bodies fly first.

### 6.4 Wind
- Each turn start: `wind = (rnd(2.0) − 1) * CFG.wind_max`, rounded to 0.1; 25% chance of 0.
- HUD: an arrow bar centred at x=80, y=3, length `abs(wind) * 24` px in its direction; colour 12 below 0.4, 9 below 0.7, else 8.
- Smoke drifts with it (§11).

---

## 7. Turn structure

### 7.1 Order
- Teams alternate; each keeps a round-robin index to its next **living** Tri.
- `round` increments after both teams have played.

### 7.2 Phases (`phase` while `PLAY`)

| Phase | What happens | Exits to |
|---|---|---|
| `START` | Pick the active Tri, roll wind, timer = `CFG.turn_time`. Banner "SPIKE'S TURN" for 25 ticks; input ignored meanwhile. | `AIM` |
| `AIM` | Walk, jump, aim, choose weapon, set fuse. Timer runs. Select held on a charge weapon → `CHARGE`; Select on Scatter / Prism / Skip acts at once. CPU: §10. | `CHARGE`, `FLIGHT`, `RETREAT`, `RESOLVE` (timeout) |
| `CHARGE` | `power += 1 / CFG.charge_time`. Select released, or full → fire. | `FLIGHT` |
| `FLIGHT` | Shots move; the active Tri cannot act. Until no shot remains. | `RETREAT` |
| `RETREAT` | `CFG.retreat_time`: walk and jump, no firing. Prism goes straight here (its fuse runs). Skipped if the active Tri is dead. | `SETTLE` |
| `SETTLE` | Until all Tris are grounded or gone, no shots, and `cells.step` moved under 20 cells, for 11 ticks running. Hard timeout 330 ticks. | `RESOLVE` |
| `RESOLVE` | "-N" numbers rise from each Tri with `dmg_pending > 0` for 25 ticks; then each Tri at 0 HP dies: a pop (radius 4, no damage, carves), a gravestone. Win check (§7.3); sudden death (§7.4). | `START` or `OVER` |

### 7.3 Win/lose
Living Tris per team: both 0 → DRAW; player 0 → CPU wins; CPU 0 → player wins. Checked only in `RESOLVE`.

### 7.4 Sudden death
From round 15, each `RESOLVE`: `water_y −= 2` (min 60) and every air pixel in those two rows becomes WATER. "WATER RISING!" banner the first time. All water tests read the field, so drowning follows the real water.

---

## 8. Controls (human player)

`cart.json` sets `"menu_button": "game"`, so a **short press of Menu** is button 2; holding Menu still opens the pause menu.

| Input | `AIM` | `RETREAT` |
|---|---|---|
| **Wheel** | Aim: `aim += wheel() * CFG.aim_per_click` (1/192 turn a click: one turn of the wheel sweeps half a circle). Clockwise turns the reticle clockwise on screen. Clamped to the half-circle on the facing side (from straight down to straight up); facing flips when the aim passes straight up or down. | — |
| **Prev / Next** (held) | Walk left / right (sets facing; the aim mirrors to the new side) | Walk |
| **Select** held | Charge (charge weapons); release fires | — |
| **Select** press | Scatter fires; Prism drops; Skip ends the turn | — |
| **Play** tap | Jump (twice within 12 ticks: back-flip) | Jump |
| **Menu** tap | Open the weapon picker | — |

**Weapon picker** (a panel over the arena; the turn timer stops): the six weapons as 16x16 icons in a row, ammo in a corner, empty ones greyed; under them the chosen one's name and two lines on what it does. `wheelsteps()` moves between them, skipping empty ones; Prev/Next change the grenade's fuse 1..5 s while it is chosen; Select or Menu takes it. `click()` on each step.

**The held weapon:** while aiming, the active Tri holds its weapon's 8x8 picture 5 px out along the aim. The launcher and the shotgun are turned to the aim with `rspr` (flipped upside down facing left); the grenade and the Shard Bomb are held upright; the Prism and Skip upright at its side.

Aiming uses `wheel()`, not `wheelpos()`: the finger's position has only 96 steps (3.75° each), too coarse to aim with.

**Reticle:** a 1-px cross (7) 12 px from the Tri's centre along the aim. While charging, the power bar in the weapon strip: `rectfill(50, 114, 50 + power * 60, 117, c)`, c going 11 → 10 → 9 → 8 with power, outline 5.

**Weapon strip** (y 111–119): the Tri's name (team colour), the weapon's 8x8 picture and name, `X2` for limited ammo, `FUSE 3` for the grenade.

---

## 9. HUD (y 0–7, drawn last)

| Element | Position | Details |
|---|---|---|
| Shaded strip | y 0–7 | `fillp` checker in colour 0, then `fillp()` |
| Player HP | x 2–52, y 2–4 | Background 1, fill 12; width ∝ living team HP / starting total |
| CPU HP | x 107–157, y 2–4 | Fill 8 |
| Wind | centre x 80, y 3 | §6.4; "W" in 6 at x 56 |
| Turn timer | centred x 80, y 9 | Seconds left, 7; 8 flashing when ≤ 5 s |
| Banners | centred, y 30 | "SPIKE'S TURN", "WATER RISING!": outlined, sliding in from the left over 5 ticks |

---

## 10. CPU opponent

The CPU must look like it is playing: it walks, turns its aim visibly, charges the power bar, then fires. Its thinking is spread over ticks. Each tick it may spend `CFG.tick_units` (25,000) less what the last tick's drawing and world update cost, and it stops a loop early enough that its dearest recent loop (`iter_cost`, at least 5,000, forgotten 200 a tick) still fits. Thinking takes 1–5 s; at 7 s it fires its best so far.

### 10.1 Overview
```
cpu_turn: THINK -> (WALK -> THINK, at most twice) -> ACT -> RETREAT
THINK   simulate candidate shots (10.2), score them (10.3)
WALK    if the best score < 5: walk toward the nearest enemy for up to 50 ticks
ACT     face, turn the aim toward the chosen angle at 0.01 turns a tick, open
        the weapon strip on the chosen weapon for 12 ticks, charge to the
        chosen power, fire
RETREAT after Prism, or a target within 16 px: walk away from the blast point
```

### 10.2 Shot search: test shots as a second actor pool

`probes`, a set of 64, made exactly like `shots`. The search is a **pipeline**: each loop, free probes take the next candidates (up to 8 a loop), all live probes move one simulated tick through the same `step()` as real shots, and each probe that has ended is scored at once. A probe still flying after 110 simulated ticks counts as a miss. It never draws and never changes the field.

| Weapon | Candidates |
|---|---|
| Pointer, coarse | both facings × elevation −0.1..0.245 (step 0.055) × power 0.3..1.0 (step 0.15) = 70 |
| Pointer, fine | after the coarse pass, if it found a hit (not on Easy): 5×5 round the best, elevation step 0.022 (Hard 0.012), power step 0.06 (Hard 0.03) |
| Wedge Grenade | only when the best so far scores under 30: both facings × the coarse elevations × power 0.3..0.9 step 0.2, fuse 3 s = 56 |
| Shard Bomb | if ammo, and two enemies stand within 20 px of each other (not on Easy): each Pointer hit scoring over 15 again as a Shard, ×1.4 |
| Scatter | an enemy within 60 px with a clear ray (§6.2's ray) |
| Prism | if ammo, an enemy within 12 px, and walkable ground ≥ 20 px away on the far side |

Rough cost: `actors.move` ~21 units an actor a step, plus ~12 for wind in script: 64 shots of ~80 steps ≈ 170,000 units, about 8 ticks at 20,000. A full NORMAL think is under 1.5 s.

### 10.3 Scoring
For the end point, the weapon's `r` and `m`:
```
score = 0
for each live Tri t (centre within r + 4):
    dmg = m * (1 - d / (r + 4))
    enemy:          score += min(dmg, hp) + (dmg >= hp ? 30 : 0)
    CPU's own team: score -= dmg * 1.5
    itself:         score -= dmg * 2.5
    enemy within 10 px of a drop into water, or y > water_y - 12: score += 15
splashed or left the arena: score = -1
```
Highest wins; ties prefer higher power.

### 10.4 Difficulty

| | Aim error | Power error | Search | Extra |
|---|---|---|---|---|
| EASY | ± 0.03 turns | ± 0.15 | coarser steps (0.08, 0.25), no fine pass | simulates with no wind half the time; never Prism or Shard |
| NORMAL | ± 0.012 | ± 0.06 | as above | — |
| HARD | ± 0.003 | ± 0.02 | a finer fine pass | — |

Error is added after choosing, uniform random.

### 10.5 Fallbacks
- No candidate above 5 after two think/walk cycles: fire the best Pointer anyway; if every candidate was −1, aim 45° toward the nearest enemy at power 0.7.
- Never longer than 230 ticks (7 s) before acting; at 3 s left on the turn timer, fire the current best.

---

## 11. Particles & effects

One pool per behaviour (a pool has one gravity):

| Pool | Size | Setup | Emitted |
|---|---|---|---|
| `soil` | 200 | gravity 0.26 | 8–16 per explosion in soil and grass colours, life 30: for show only. Soil landing as terrain walls Tris in. |
| `flames` | 120 | gravity −0.05, drag 0.12, puffs | per explosion and muzzle, life 5–14 |
| `smoke` | 120 | gravity −0.02, drag 0.04, puffs | per explosion, muzzle and rocket trail; colour 6 then 5; script adds `wind * 0.01` to `dx` |
| `sparks` | 60 | gravity 0.1 | blasts, trails, the Prism's fuse, splashes |
| `bubbles` | 40 | gravity −0.15 | splashes, drowning, 1 every 20 ticks under the surface; killed at the surface |

- `particles.step` each, `particles.draw` each, in `draw()`.
- **Floating text** (damage numbers, death lines) and **gravestones** (3×4 rect 6 with a cross 5, falling until they land) are a short script list, at most 12.
- **Fire and smoke are puffs:** sprite particles of the 4x4 puff (sprite 53, `w = h = 4`, `shade = 2`), so a particle's colour and the next paint its rim and core: fire 9 (orange, yellow core) and 8 (red, orange core), smoke 6 fading to 5.
- **A blast:** a white flash (2 ticks) then yellow (1 tick); a fireball shrinking from 0.8 r through 10, 9, 8 while a shockwave ring grows from 0.6 r to 1.6 r + 6 (white, yellow, orange) over 8 ticks; fire and smoke puffs, sparks and thrown soil, all scaled by r.
- **Firing:** a muzzle flash and a smoke puff where the shot leaves (Scatter too).
- **Shots in flight** (sheet row 3, drawn at their centre with `rspr`): the rocket turned to its way of flight, trailing a smoke puff every other tick and a spark of flame; the grenade tumbling (turned by its sideways speed), seconds left above it, red in the last; the Shard Bomb's crystal turning, its shards turned to their flight, both trailing pink and white glitter; the Prism Charge as a block whose fuse blinks and spits sparks, seconds left above it.

---

## 12. Water
- Water is the field's WATER material (§4): it fills craters it can reach and rises in sudden death.
- After the field: the surface wave, a `line` every 4 columns through `s + sin(x / 32.0 + frame() / 50.0) * 1.2` in colour 12, where `s` is the column's first WATER row near the sea level. Keep those rows in an `Int32Array(160)`; rescanning all 160 costs ~40,000 units, so refresh 16 columns a tick, for 20 ticks after the water last moved.
- A shot reaching water: splash (bubbles, sound), no crater.
- **Water that never settles.** A part-full top layer of a liquid runs between its walls for ever, and a lone drop wanders, keeping the field awake at ~8,000 units a tick. `cells.step` is given a box of what changed; once 66 ticks pass with the field awake and never more than 40 cells moving, `island.dry(box)` turns to air every drop above the sea level in the box, and the first part-full water row at or below it.

---

## 13. Camera & shake
- One screen, no scrolling. `camera(rnd(3.0) − 1.5, rnd(3.0) − 1.5)` while `shake > 0`, before the world; `camera()` before the HUD. `shake −= 1` a tick.

---

## 14. Sound

Effects in `sounds/<name>.json` (sfxr settings, made in the IDE's sound editor), played as `sfx(SFX.<name>, channel)`:

| Name | Use | Suggestion |
|---|---|---|
| `move` | menu and picker step | short high blip |
| `confirm` | menu confirm, turn start | two-note rising blip |
| `step` | every 8 ticks while walking | very short low tick, quiet |
| `jump` | jump | quick rising slide |
| `charge` | while charging, on its own channel; stop with `sfx(-1, 3)` | rising tone |
| `fire` | Pointer / throw | noise whoosh |
| `tink` | grenade bounce | metallic tick |
| `boom` | explosion r < 12 | noise burst |
| `boom_big` | explosion r ≥ 12 | longer, lower burst |
| `splash` | splash, drown | noise falling in pitch |
| `crack` | Scatter | sharp noise |
| `fuse` | each fuse second | click |
| `pop` | Tri death | falling blip |
| `win`, `lose` | game over | 4-note major / minor arpeggio |

Channels: `charge` on 3, explosions on 2, the rest on 0–1.

---

## 15. Cart layout

```
spikewars/
  cart.json
  logo.png       the shelf's 44x44 logo, in the first 16 colours
  images/start.png  the title screen's 160x120 art
  main.js        shared state, CFG, palette, init/update/draw, the state table
  island.js      the field and its rules, making an island in stages, carve,
                 solid, fits, raising the sea, the wave's rows
  cast.js        spawning, the contact handling of 5.6, drowning, drawing Tris
  arms.js        the weapon table, shot sets, launch, step, fire, scatter rays,
                 explode, drawing shots
  turns.js       the phase machine, resolve, win check, sudden death
  controls.js    the player's controls and the weapon picker
  cpu.js         think/walk/act, the probe pipeline, scoring
  effects.js     particle pools, floating text, gravestones, shake, the wave
  hud.js         HUD, weapon strip, picker, the held weapon, title, game over
  sheet.png      weapon icons 16x16 (sprites 0, 2 ... 10) and 8x8 held (32 to
                 37), shots in flight (48 to 52), the particle puff (53)
  sounds/*.json
tools/make_sheet.py   draws sheet.png
```

Each `.js` other than `main.js` is a namespace (`arms.explode(...)`); inside its own file its names are bare. A namespace cannot share a name with a global (the Tris' pool is `crew`, so their file is `cast.js`), and no global may take a system's name (`land` is one). Remember: no closures, no `let`, no arrow functions; `7 / 2` is 3 (write `7 / 2.0`); fractions wrap past 32767; don't name a global `t`, `map`, `score`, `grid`, `path`, `data`, `store`, `frame` or `rate`.

`cart.json`:

```json
{
    "name": "Spike Wars",
    "author": "",
    "version": "1",
    "rate": 33,
    "menu_button": "game",
    "help": "Wheel aims. Prev/Next walk, Play jumps, hold Select to charge and let go to fire. Menu picks a weapon.",
    "options": [
        { "name": "level", "title": "Difficulty", "type": "choice",
          "choices": ["Easy", "Normal", "Hard"], "default": 1 },
        { "name": "crew", "title": "Tris per team", "type": "number",
          "min": 1, "max": 4, "default": 3 }
    ]
}
```

The first CI build writes the cart's `id`.

---

## 16. Tuning (`CFG`)

The rate is 33 ticks a second; these are already converted from per-60-fps values.

```js
var CFG = {
    grav: 0.26,           air_drag: 0.018,
    max_speed: 7.6,       wind_max: 1.0,     wind_acc: 0.04,
    walk: 0.9,            step_up: 2,
    jump_vy: -3.3,        jump_vx: 1.65,
    flip_vy: -4.5,        flip_vx: 0.75,
    bounce_vy: 2.2,       bounce_vx: 0.55,
    fall_safe: 24,        fall_div: 2,       fall_max: 25,
    knock: 4.7,           knock_up: 1.45,
    aim_per_click: 1 / 192.0,
    turn_time: 990,       retreat_time: 99,  charge_time: 33,
    hp: 100,
    water_y: 108,
    sudden_round: 15,     water_rise: 2,     water_min: 60,
    tick_units: 25000      // what a tick may spend: an iPod Video playing MP3 has ~28,500
};
```

---

## 17. Build order

1. **Skeleton:** state table, title menu on the wheel with the two options, empty play, game over.
2. **Terrain:** making the island, the field drawn over the sky, `solid()`, `carve()` with the rim. Test: Select carves a crater at a cursor the wheel moves. Confirm a crater below sea level floods.
3. **Tris:** spawning, drawing, walking with step-up, jumping, falling, fall damage, drowning. Confirm `actors.move` stops them on field cells and that the field's top edge is open sky.
4. **Turns:** phase machine, timer, banners, round-robin (both teams human for now).
5. **Pointer:** wheel aim and reticle, charge bar, `launch`/`step_shots`, wind, explosions with damage and knockback, soil/fire/smoke, shake.
6. **Remaining weapons:** grenade (bounce, fuse), Scatter, Shard, Prism, Skip, the picker, ammo.
7. **Resolve:** damage numbers, deaths, gravestones, win check, sudden death.
8. **CPU:** probe batches, scoring, visible aiming, difficulty, fallbacks.
9. **Sound.**
10. **Mono palette;** check on a 4G.
11. **Budget pass:** `pbgvm --units` over a long CPU-vs-CPU run; the profiler on the busiest ticks; remove debug code.

---

## 18. Acceptance tests

| # | Test | Expected |
|---|---|---|
| 1 | Start 10 matches | Terrain differs; Tris on solid ground above water, ≥ 16 px apart, none inside terrain |
| 2 | Pointer straight up, no wind | Comes back down and hurts the firer |
| 3 | Pointer in strong wind | Curves visibly |
| 4 | Explosion beside a Tri on a ledge | Knocked back, flies, lands or drowns; HP drops as §6.3 |
| 5 | Crater under a standing Tri | It falls; fall damage past 24 px |
| 6 | Grenade, fuse 1 and 5 | ~1 s / ~5 s; bounces off slopes |
| 7 | Scatter at an enemy behind a hill | Pellets hit the hill |
| 8 | Shard Bomb | 4 shards; ammo 2 → 1 → 0, then greyed in the picker |
| 9 | Prism | Dropped, 3 s to retreat, big crater |
| 10 | Timer runs out | Turn passes to the CPU |
| 11 | CPU on NORMAL, 5 turns | Visibly aims and charges; ≥ 2 of 5 shots land within 10 px of a player Tri on open ground |
| 12 | CPU thinking | ≤ 8 s; no tick over budget (`pbgvm --units`: none above 26,000) |
| 13 | Last enemy and own last Tri in one blast | DRAW |
| 14 | A crater opened into the sea | Floods; the busiest flood tick ≤ 26,000 units |
| 15 | Round 15 | Water rises 2 px a resolve; Tris below drown |
| 16 | 4G mono palette | Teams tell apart at a glance; the reticle and HUD readable |
| 17 | Quit mid-match from the pause menu, start again | Offers to carry on; carries on |

---

## 19. Out of scope

- Scrolling or larger maps, multiplayer, saving matches beyond the Arcade's own carry-on.
- Ropes, teleports, air strikes, girders, crates.
- Customising characters or team names.
- High-score boards and achievements.
