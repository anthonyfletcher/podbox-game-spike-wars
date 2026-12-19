// Particles, floating text, gravestones, the banner, screen shake and the
// water's wave. Thrown soil is only for show: it does not land as ground,
// where it would wall Tris in.

var soil, flames, smoke, sparks, bubbles;
var shake = 0;
var banner_s = "", banner_t = 0;
const NT = 12, NG = 8;
var tx = new FixArray(NT), ty = new FixArray(NT), tlife = new Int32Array(NT);
var tcol = new Int32Array(NT), tstr = ["", "", "", "", "", "", "", "", "", "", "", ""];
var say_s = "", say_t = 0;
var gx = new FixArray(NG), gy = new FixArray(NG), gdy = new FixArray(NG);
var gon = new Int32Array(NG);
var tracers = new FixArray(12), ntracers = 0, tracer_t = 0;

function setup() {
    soil = particles.pool(200);
    soil.gravity = CFG.grav;
    // fire and smoke are puffs: sprite 53, its rim and core painted by
    // each particle's colour and the next one up
    flames = particles.pool(120);
    flames.gravity = -0.05; flames.drag = 0.12;
    flames.w = 4; flames.h = 4; flames.shade = 2;
    smoke = particles.pool(120);
    smoke.gravity = -0.02; smoke.drag = 0.04;
    smoke.w = 4; smoke.h = 4; smoke.shade = 2;
    sparks = particles.pool(60);
    sparks.gravity = 0.1;
    bubbles = particles.pool(40);
    bubbles.gravity = -0.08;
}

function clear() {
    var pools = [soil, flames, smoke, sparks, bubbles];
    for (var k = 0; k < pools.length; k++) {
        var p = pools[k];
        for (var i = 0; i < p.life.length; i++) p.life[i] = 0;
    }
    for (var i2 = 0; i2 < NT; i2++) tlife[i2] = 0;
    for (i2 = 0; i2 < NG; i2++) gon[i2] = 0;
    shake = 0; banner_t = 0; say_t = 0; ntracers = 0;
    for (i2 = 0; i2 < 4; i2++) rt[i2] = 0;
}

function boom(x, y, r) {
    var n = 6 + r;
    particles.emit(soil, n, x, y - 1, 0, -1.5, 1.8 + r * 0.08, 30, SOIL);
    particles.emit(soil, n / 3, x, y - 1, 0, -1.8, 1.8, 30, GRASS);
    particles.emit(flames, 4 + r, x - 2, y - 2, 0, 0, 0.6 + r * 0.06, 14, 9, PUFF);
    particles.emit(flames, 3 + r / 2, x - 2, y - 2, 0, 0, 0.4 + r * 0.04, 10, 8, PUFF);
    particles.emit(smoke, 3 + r / 3, x - 2, y - 3, 0, -0.4, 0.35 + r * 0.03, 55, 6, PUFF);
    particles.emit(sparks, 6 + r / 2, x, y, 0, -0.8, 1.6 + r * 0.1, 12, 10);
    flash_x = x; flash_y = y; flash_r = r + 2; flash_t = 3;
    ring(x, y, r);
    shake = max(shake, min(8, flr(r / 2)));
}

var flash_x = 0.0, flash_y = 0.0, flash_r = 0, flash_t = 0;
const PUFF = 53, RING_T = 8;
var rx = new FixArray(4), ry = new FixArray(4), rr = new Int32Array(4), rt = new Int32Array(4);

// A blast's fireball and shockwave ring, for RING_T ticks
function ring(x, y, r) {
    for (var k = 0; k < 4; k++)
        if (rt[k] <= 0) { rx[k] = x; ry[k] = y; rr[k] = r; rt[k] = RING_T; return; }
}

// A flash and a puff where a shot leaves, at angle a
function muzzle(x, y, a) {
    var c = cos(a), s = sin(a);
    particles.emit(flames, 3, x + c * 2 - 2, y + s * 2 - 2, c * 0.8, s * 0.8, 0.3, 5, 9, PUFF);
    particles.emit(smoke, 2, x - 2, y - 2, c * 0.3, s * 0.3 - 0.2, 0.2, 22, 6, PUFF);
}

// What a shot leaves behind it as it flies
function trail(k, x, y, dx, dy) {
    if (k == 0) {
        // the rocket: smoke from its tail, a spark of flame
        if (frame() % 2 == 0)
            particles.emit(smoke, 1, x - dx * 0.6 - 2, y - dy * 0.6 - 2, 0, -0.1, 0.1, 18, 6, PUFF);
        particles.emit(sparks, 1, x - dx * 0.4, y - dy * 0.4, -dx * 0.2, -dy * 0.2, 0.3, 4, frame() % 2 == 0 ? 9 : 10);
    } else if (k == 3 || k == 6) {
        // the shard bomb and its shards: a glitter of pink and white
        particles.emit(sparks, 1, x, y, 0, 0, 0.3, 6, frame() % 3 == 0 ? 7 : 14);
    } else if (k == 4 && frame() % 2 == 0) {
        // the prism charge's fuse spits
        particles.emit(sparks, 1, x + 1, y - 6, 0, -0.8, 0.6, 6, frame() % 4 < 2 ? 10 : 9);
    }
}

function splash(x, y) {
    particles.emit(bubbles, 6, x, y, 0, -0.6, 0.6, 14, 12);
    particles.emit(sparks, 6, x, y - 1, 0, -1.8, 0.9, 12, 12);
}

function tracer(x0, y0, x1, y1) {
    if (ntracers >= 3) ntracers = 0;
    var k = ntracers * 4;
    tracers[k] = x0; tracers[k + 1] = y0; tracers[k + 2] = x1;
    tracers[k + 3] = y1 < -50 ? y0 + (y1 + 100) : y1;
    ntracers++;
    tracer_t = 4;
}

function number(x, y, s, c) {
    for (var i = 0; i < NT; i++) {
        if (tlife[i] > 0) continue;
        tx[i] = x - flr(textw(s) / 2); ty[i] = y;
        tstr[i] = s; tcol[i] = c; tlife[i] = 25;
        return;
    }
}

function say(s) {
    say_s = s;
    say_t = 33;
}

function banner(s) {
    banner_s = s;
    banner_t = 25;
}

function grave(x, y) {
    for (var i = 0; i < NG; i++) {
        if (gon[i]) continue;
        gon[i] = 1; gx[i] = x; gy[i] = y; gdy[i] = -1.0;
        return;
    }
}

function step() {
    particles.step(soil);
    particles.step(flames);
    particles.step(smoke);
    particles.step(sparks);
    particles.step(bubbles);
    for (var i = 0; i < 60; i++)
        if (smoke.life[i] > 0) {
            smoke.dx[i] += wind * 0.01;
            if (smoke.life[i] < 20) smoke.c[i] = 5;
        }
    for (i = 0; i < NT; i++)
        if (tlife[i] > 0) { tlife[i]--; ty[i] -= 0.55; }
    if (say_t > 0) say_t--;
    if (banner_t > 0) banner_t--;
    if (flash_t > 0) flash_t--;
    for (var k = 0; k < 4; k++) if (rt[k] > 0) rt[k]--;
    if (tracer_t > 0) tracer_t--; else ntracers = 0;
    if (shake > 0) shake--;
    if (frame() % 20 == 0) {
        var bx = flr(rnd(160.0));
        var s = island.surf[bx];
        if (s < 118) particles.emit(bubbles, 1, bx, s + 6, 0, -0.3, 0.1, 15, 12);
    }
    target(field);
    for (i = 0; i < NG; i++) {
        if (!gon[i]) continue;
        gdy[i] = min(gdy[i] + CFG.grav, 4.0);
        var ny = gy[i] + gdy[i];
        if (gdy[i] > 0 && island.solid(gx[i] + 1, ny + 4)) { gdy[i] = 0; continue; }
        gy[i] = ny;
        if (gy[i] > 122) gon[i] = 0;
    }
    target(SCREEN);
}

function camera_on() {
    if (shake > 0) camera(rnd(3.0) - 1.5, rnd(3.0) - 1.5);
}

// The wave: a line every 4 columns, broken where a column has no water
function draw_water() {
    var t = frame() / 50.0, px = -1, py = 0.0;
    for (var x = 0; x < 164; x += 4) {
        var c = min(x, 159), s = island.surf[c];
        if (s >= 120) { px = -1; continue; }
        var y = s + sin(c / 32.0 + t) * 1.2;
        if (px >= 0 && abs(island.surf[px] - s) < 3) line(px, py, c, y, 12);
        else pset(c, y, 12);
        px = c; py = y;
    }
}

function draw_graves() {
    for (var i = 0; i < NG; i++) {
        if (!gon[i]) continue;
        var x = flr(gx[i]), y = flr(gy[i]);
        rectfill(x, y, x + 2, y + 3, 6);
        pset(x + 1, y + 1, 5);
        line(x, y + 1, x + 2, y + 1, 5);
        pset(x + 1, y + 2, 5);
    }
}

function draw_particles() {
    particles.draw(soil);
    particles.draw(smoke);
    if (flash_t > 1) circfill(flash_x, flash_y, flash_r, 7);
    else if (flash_t == 1) circfill(flash_x, flash_y, flash_r * 0.7, 10);
    for (var j = 0; j < 4; j++) {
        if (rt[j] <= 0) continue;
        var p = (RING_T - rt[j]) / (RING_T * 1.0);
        // the fireball shrinks and cools as the ring grows
        circfill(rx[j], ry[j], rr[j] * 0.8 * (1 - p), p < 0.3 ? 10 : p < 0.6 ? 9 : 8);
        circ(rx[j], ry[j], rr[j] * 0.6 + p * (rr[j] + 6), p < 0.4 ? 7 : p < 0.75 ? 10 : 9);
    }
    particles.draw(flames);
    particles.draw(sparks);
    particles.draw(bubbles);
    for (var k = 0; k < ntracers; k++)
        line(tracers[k * 4], tracers[k * 4 + 1], tracers[k * 4 + 2], tracers[k * 4 + 3],
             tracer_t > 2 ? 7 : tracer_t > 1 ? 10 : 9);
}

function draw_text() {
    for (var i = 0; i < NT; i++) {
        if (tlife[i] <= 0) continue;
        print(tstr[i], tx[i] + 1, ty[i] + 1, 0);
        print(tstr[i], tx[i], ty[i], tcol[i]);
    }
    if (say_t > 0) hud.outlined(say_s, 40, 7);
    if (banner_t > 0) {
        var w = textw(banner_s) * 2;
        var x = 80 - w / 2 - max(0, banner_t - 20) * 16;
        font(FONT.CAPS, 2);
        hud.outlined_at(banner_s, x, 24, 7);
        font(FONT.CAPS);
    }
}
