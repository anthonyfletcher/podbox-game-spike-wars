// Spike Wars: a turn-based artillery game. Team Spike (the player)
// against The Obtuse (the CPU) on an island that explosions carve up.
//
// main.js holds the shared state and the state table; each other file is
// a part of the game:
//   island.js   the terrain, a cells field: making it, reading it, cutting it
//   cast.js     the Tris: spawning, walking, falling, drowning, drawing
//   arms.js     weapons, shots (an actor pool), explosions
//   turns.js    the turn's phases, resolving deaths, winning, sudden death
//   controls.js the player's buttons and the weapon picker
//   cpu.js      the CPU: test shots in a second pool, scoring, aiming
//   effects.js  particles, floating text, gravestones, shake, the water's wave
//   hud.js      the HUD, the weapon strip, title, banners, game over

const AIR = 0, SOIL = 4, ROCK = 5, SPECK_A = 9, GRASS = 11, SPECK_B = 15;
const WATER = 16, SKY_A = 17, SKY_B = 18, SKY_C = 19, DEEP_A = 20, DEEP_B = 21;
const TITLE = 0, SETUP = 1, PLAY = 2, OVER = 3;
const MAXT = 8;
const AUTOPLAY = 0;              // 1: the CPU plays both teams (for testing)

var CFG = {
    grav: 0.26, air_drag: 0.018,
    max_speed: 7.6, wind_max: 1.0, wind_acc: 0.04,
    walk: 0.9, jump_vy: -3.3, jump_vx: 1.65, flip_vy: -4.5, flip_vx: 0.75,
    bounce_vy: 2.2, bounce_vx: 0.55,
    fall_safe: 24, fall_div: 2, fall_max: 25,
    knock: 4.7, knock_up: 1.45,
    turn_time: 990, retreat_time: 99, charge_time: 33,
    hp: 100, water_y: 108,
    sudden_round: 15, water_rise: 2, water_min: 60,
    tick_units: 25000      // what a tick may spend: an iPod Video playing MP3 has ~28,500
};

var gs = TITLE, gs_t = 0;
var field, R;                       // the terrain and its materials' rules
var back;                           // behind it: the sky, and dark earth where ground was
var crew;                           // the Tris: an actor pool
var shots, probes;                  // real shots, and the CPU's test shots

// per Tri, by actor index
var team = new Int32Array(MAXT), hp = new Int32Array(MAXT);
var face = new Int32Array(MAXT), grounded = new Int32Array(MAXT);
var was_grounded = new Int32Array(MAXT), slot = new Int32Array(MAXT);
var fall_y = new FixArray(MAXT), elev = new FixArray(MAXT);
var dmg_pending = new Int32Array(MAXT), walking = new Int32Array(MAXT);
var ntris = 0, per_team = 3, level = 1;
var members = new Int32Array(8), nmembers = new Int32Array(2);   // team*4 + k

// the match
var water_y = 108, wind = 0.0, round_no = 1, winner = -1;
var cur_team = 0, active = -1, power = 0.0;
var weapon = new Int32Array(2), fuse_s = new Int32Array(2);
var ammo = new Int32Array(12);      // team*6 + weapon; -1 is endless
var hits = new Int32Array(96);
var draw_cost = 12000, post_cost = 5000;    // last tick's, for the CPU's budget

var NAMES = [["SPIKE", "PRONG", "TACK", "NIB"], ["BARB", "JAG", "THORN", "CUSP"]];
var TEAMNAMES = ["TEAM SPIKE", "THE OBTUSE"];

var updates = [title_update, setup_update, play_update, over_update];
var draws = [title_draw, setup_draw, play_draw, over_draw];

function init() {
    colours();
    field = img(160, 120);
    back = img(160, 120);
    R = island.rules();
    crew = actors.pool(MAXT);
    crew.field = field; crew.rules = R; crew.density = 200;
    crew.gravity = CFG.grav; crew.drag = CFG.air_drag;
    shots = arms.make_set(16);
    probes = arms.make_set(64);
    effects.setup();
    menuitem(1, "Restart match", restart);
    menuitem(2, "Back to title", to_title);
    to_title();
}

function colours() {
    setpal(WATER, 0x1f4f8f);
    setpal(SKY_A, 0x1a2244);
    setpal(SKY_B, 0x7e7aa8);
    setpal(SKY_C, 0x2f9cf0);
    setpal(DEEP_A, 0x2e1c14);
    setpal(DEEP_B, 0x3a2418);
    if (color.greys() != 4) return;
    // the iPod 4G: Team Spike light on dark, The Obtuse dark on light
    var g = [0x000000, 0x000000, 0xffffff, 0x555555, 0x555555, 0x555555,
             0xaaaaaa, 0xffffff, 0x000000, 0xaaaaaa, 0xffffff, 0xaaaaaa,
             0xffffff, 0xaaaaaa, 0xaaaaaa, 0xaaaaaa, 0x000000, 0xaaaaaa,
             0xffffff, 0xffffff, 0x000000, 0x000000];
    for (var i = 0; i < g.length; i++) setpal(i, g[i]);
}

function to_title() {
    gs = TITLE; gs_t = 0;
    water_y = CFG.water_y;
    crew_off();
    island.make(flr(rnd(32767)), 0);
    hud.title_reset();
}

function restart() {
    gs = SETUP; gs_t = 0;
}

function crew_off() {
    for (var i = 0; i < MAXT; i++) crew.on[i] = 0;
    ntris = 0;
}

function update() {
    gs_t++;
    updates[gs]();
}

function draw() {
    var t0 = unitsnow();
    draws[gs]();
    draw_cost = unitsnow() - t0;
}

function title_update() {
    cells.step(field, 0, R);
    effects.step();
    hud.title_update();
}

function title_draw() {
    palt(0, false);
    blit(IMG.start, 0, 0);
    palt();
    hud.title_draw();
}

// SETUP: the message, then the island a stage a tick, then the match
function setup_update() {
    if (gs_t == 1) return;
    if (gs_t == 2) {
        level = opt.get(OPT.level);
        per_team = opt.get(OPT.crew);
        water_y = CFG.water_y;
        crew_off();
        effects.clear();
        arms.clear();
        island.begin(flr(rnd(32767)), per_team);
        return;
    }
    if (!island.work()) return;
    cast.spawn(per_team);
    for (var t = 0; t < 2; t++) {
        for (var k = 0; k < 6; k++) ammo[t * 6 + k] = arms.START_AMMO[k];
        weapon[t] = 0;
        fuse_s[t] = 3;
    }
    turns.begin();
    gs = PLAY; gs_t = 0;
}

var STAGES = ["RAISING ROCK", "SHAPING HILLS", "GROWING GRASS", "FINDING ROOM"];

function setup_draw() {
    var s = gs_t < 3 ? 0 : island.stage;
    rectfill(26, 44, 133, 78, 0);
    rect(26, 44, 133, 78, 7);
    hud.centre("MAKING THE ISLAND", 49, 7);
    rect(33, 58, 126, 64, 5);
    rectfill(34, 59, 34 + flr(92 * s / 4), 63, 11);
    hud.centre(STAGES[min(s, 3)], 69, 6);
}

function play_update() {
    turns.update();
}

function play_draw() {
    world_draw();
    turns.draw_over();
}

function over_update() {
    cells.step(field, 0, R);
    cast.step();
    effects.step();
    if (gs_t > 33 && btnp(4)) to_title();
}

function over_draw() {
    world_draw();
    hud.draw_hud();
    hud.over_draw();
}

// the arena: sky, field, water, Tris, shots, particles
function world_draw() {
    palt(0, false);
    blit(back, 0, 0);
    palt();
    effects.camera_on();
    blit(field, 0, 0);
    effects.draw_water();
    effects.draw_graves();
    cast.draw_all();
    arms.draw_shots();
    effects.draw_particles();
    camera();
}
