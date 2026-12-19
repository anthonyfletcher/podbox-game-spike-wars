// The terrain: a cells field, every pixel a material numbered by its
// colour (0 air). The ground is static; the sea is a liquid, so it floods
// any crater it can reach. Everything that reads the field with pget must
// be inside target(field) ... target(SCREEN).

var g = new Int32Array(2);
var hts = new Int32Array(160);
var ix = new Int32Array(2), iy = new Int32Array(2), iw = new Int32Array(2), ih = new Int32Array(2);
var surf = new Int32Array(160);     // each column's water surface row, 120 if none

function rules() {
    var r = cells.rules();
    var solid_ones = [SOIL, ROCK, GRASS, SPECK_A, SPECK_B];
    for (var k = 0; k < solid_ones.length; k++) {
        var m = solid_ones[k];
        r.move[m] = MOVE.STATIC;
        r.density[m] = 255;
        r.flags[m] = CELL.SOLID;
    }
    r.move[WATER] = MOVE.LIQUID;
    r.density[WATER] = 100;
    r.spread[WATER] = 4;
    r.flags[WATER] = CELL.LIQUID;
    return r;
}

// Making an island is heavy (about a million units), so it is done in
// stages, one a tick: begin(), then work() each tick until it returns 1.
// make() runs every stage at once, for init() and the title.
var stage = 0, seed_now = 0, need_now = 0, tries = 0;

function begin(seed, need) {
    seed_now = seed;
    need_now = need;
    tries = 0;
    stage = 0;
}

function work() {
    if (stage == 0) rock();
    else if (stage == 1) shape();
    else if (stage == 2) grass();
    else {
        tries++;
        if (need_now > 0 && tries < 6 && room() < 2 * need_now) {
            seed_now++;
            stage = 0;
            return 0;
        }
        refresh_surface();
        return 1;
    }
    stage++;
    return 0;
}

function make(seed, need) {
    begin(seed, need);
    while (!work()) { }
}

// Rock, with noise bands left as air for caves
function rock() {
    rng.seed(g, seed_now);
    noise.fill(field, 0, 0, 0, 24, 2, seed_now,
               [ROCK, ROCK, ROCK, ROCK, ROCK, AIR, AIR, ROCK]);
}

// The hills, a channel, the soil skin, floating islands and the sea
function shape() {
    var gap = rng.rnd(g, 1.0) < 0.4;
    var gx = 60 + flr(rng.rnd(g, 40.0)), gw = 12 + flr(rng.rnd(g, 11.0));
    for (var x = 0; x < 160; x++) {
        var n = noise.at(x / 50.0, 0.5, seed_now + 1, 3);
        var h = mid(30, 68 + (n - 0.5) * 110, 100);
        if (gap && abs(x - gx) < gw) {
            var k = (1 + cos(abs(x - gx) / (2.0 * gw))) / 2;
            h = h + max(0, water_y + 4 - h) * k;
        }
        hts[x] = flr(h);
    }
    target(field);
    for (x = 0; x < 160; x++) {
        var top = hts[x];
        line(x, 0, x, top - 1, AIR);
        line(x, top, x, min(119, top + 5), SOIL);
        for (var y = top + 6; y < top + 21 && y < 120; y++)
            if (pget(x, y) != AIR) pset(x, y, SOIL);
    }
    var islands = flr(rng.rnd(g, 3.0));
    for (var i = 0; i < islands; i++) {
        var cx = 20 + flr(rng.rnd(g, 120.0)), cy = 34 + flr(rng.rnd(g, 22.0));
        var w = 9 + flr(rng.rnd(g, 7.0)), hh = 3 + flr(rng.rnd(g, 3.0));
        ovalfill(cx - w, cy - hh, cx + w, cy + hh, SOIL);
        ix[i] = cx; iy[i] = cy; iw[i] = w; ih[i] = hh;
    }
    rectfill(0, 0, 159, 15, AIR);
    fill_water(water_y, 119);
    // the backdrop: a dithered sky, and dark earth below the ground's first
    // line and behind the floating islands, seen in caves and craters
    target(back);
    var bands = [SKY_A, SKY_B, SKY_C];
    for (var b = 0; b < 3; b++) {
        rectfill(0, b * 40, 159, b * 40 + 39, bands[b]);
        if (b < 2) {
            fillp(0x5a5a);
            rectfill(0, b * 40 + 32, 159, b * 40 + 39, bands[b] + 256 * bands[b + 1]);
            fillp(0x0501);
            rectfill(0, b * 40 + 26, 159, b * 40 + 31, bands[b] + 256 * bands[b + 1]);
            fillp();
        }
    }
    fillp(0x1248);
    for (x = 0; x < 160; x++) line(x, hts[x] + 2, x, 119, DEEP_A + 256 * DEEP_B);
    for (i = 0; i < islands; i++) ovalfill(ix[i] - iw[i] + 2, iy[i] - ih[i] + 2, ix[i] + iw[i] - 2, iy[i] + ih[i] - 1, DEEP_A + 256 * DEEP_B);
    fillp();
    target(SCREEN);
}

// Grass on every surface above the sea, two pixels deep; then specks
function grass() {
    target(field);
    for (var x = 0; x < 160; x++) {
        var air = 1;
        for (var y = 16; y < water_y; y++) {
            var m = pget(x, y);
            if (m != AIR && air) {
                pset(x, y, GRASS);
                var below = pget(x, y + 1);
                if (below != AIR && below != WATER) pset(x, y + 1, GRASS);
            }
            air = m == AIR;
        }
    }
    for (var i = 0; i < 80; i++) {
        var sx = flr(rng.rnd(g, 160.0)), sy = 16 + flr(rng.rnd(g, 104.0));
        if (pget(sx, sy) == SOIL) pset(sx, sy, rng.rnd(g, 1.0) < 0.5 ? SPECK_A : SPECK_B);
    }
    target(SCREEN);
}

// Every air pixel in rows y0 to y1 becomes water; inside target(field)
function fill_water(y0, y1) {
    for (var y = y0; y <= y1; y++)
        for (var x = 0; x < 160; x++)
            if (pget(x, y) == AIR) pset(x, y, WATER);
}

// The sea rises by rows (sudden death)
function raise_sea(rows) {
    var y0 = max(CFG.water_min, water_y - rows);
    target(field);
    fill_water(y0, water_y);
    target(SCREEN);
    water_y = y0;
    surf_dirty = 20;
}

// The water left moving for ever within box (x0, y0, x1, y1): stray drops
// above the sea, and a part-full top layer, which runs between its walls
// and never sleeps. Both become air.
function dry(box) {
    var x0 = box[0], x1 = box[2], top = -1;
    target(field);
    for (var y = box[1]; y <= box[3] && top < 0; y++) {
        var wet = 0, air = 0;
        for (var x = x0; x <= x1; x++) {
            var m = pget(x, y);
            if (m == WATER) wet++;
            else if (m == AIR) air++;
        }
        if (wet == 0) continue;
        if (y < water_y || air > 0) {
            for (x = x0; x <= x1; x++) if (pget(x, y) == WATER) pset(x, y, AIR);
            if (y >= water_y) top = y;
        } else {
            top = y;
        }
    }
    target(SCREEN);
}

// How many Tris fit at least 16 pixels apart
function room() {
    var n = 0, last = -100;
    target(field);
    for (var x = 8; x <= 151; x++)
        if (x - last >= 16 && spawnable(x) >= 0) { n++; last = x; }
    target(SCREEN);
    return n;
}

// The ground row a Tri can stand on at column x, or -1; inside target(field)
function spawnable(x) {
    var sy = -1;
    for (var y = 16; y < 120; y++) {
        var m = pget(x, y);
        if (m == WATER) return -1;
        if (m != AIR) { sy = y; break; }
    }
    if (sy < 0 || sy >= water_y - 4) return -1;
    for (var yy = sy - 7; yy < sy; yy++)
        for (var xx = x - 3; xx <= x + 3; xx++)
            if (pget(xx, yy) != AIR) return -1;
    return sy;
}

// inside target(field)
function solid(x, y) {
    if (x < 0 || x > 159) return true;
    if (y < 0 || y > 119) return false;
    var m = pget(x, y);
    return m != AIR && m != WATER;
}

function carve(x, y, r) {
    target(field);
    circfill(x, y, r, AIR);
    // a scorched rim on the ground left round it
    var n = flr(r * 6.3) + 4;
    for (var k = 0; k < n; k++) {
        var a = k / (n * 1.0), c = cos(a), s = sin(a);
        for (var rr = r + 1; rr <= r + 2; rr++) {
            var px = flr(x + c * rr + 0.5), py = flr(y + s * rr + 0.5);
            var m = pget(px, py);
            if (m != AIR && m != WATER) pset(px, py, ROCK);
        }
    }
    target(SCREEN);
}

// The wave's row in each column: the first water within a few rows of the
// sea level, scanning down. refresh_surface() does every column (for
// setup); refresh_some() a slice a tick, while the water is moving.
var surf_at = 0, surf_dirty = 0;

function refresh_surface() {
    surf_at = 0;
    refresh_cols(160);
}

function refresh_some(moved) {
    if (moved > 0) surf_dirty = 20;
    if (surf_dirty <= 0) return;
    surf_dirty--;
    refresh_cols(8);
}

function refresh_cols(n) {
    var y0 = max(16, water_y - 6), y1 = min(120, water_y + 14);
    target(field);
    for (var k = 0; k < n; k++) {
        var x = surf_at, s = 120;
        surf_at = (surf_at + 1) % 160;
        for (var y = y0; y < y1; y++)
            if (pget(x, y) == WATER) { s = y; break; }
        surf[x] = s;
    }
    target(SCREEN);
}
