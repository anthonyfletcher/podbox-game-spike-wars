// Weapons, shots and explosions. Every thrown or fired thing is an actor
// in a "set": a pool with the script's own arrays beside it. The real
// shots and the CPU's test shots are two sets moved by the same step(), so
// what the CPU predicts is what happens.

const POINTER = 0, WEDGE = 1, SCATTER = 2, SHARD = 3, PRISM = 4, SKIP = 5, SHARDLET = 6;
const GONE = 1, BOOM = 2, SPLASH = 3;

var WNAME = ["POINTER", "WEDGE", "SCATTER", "SHARD", "PRISM", "SKIP"];
var START_AMMO = [-1, -1, -1, 2, 1, -1];
var KR = [9, 10, 3, 8, 16, 0, 5];           // radius, by kind
var KD = [45, 45, 15, 30, 70, 0, 15];       // most damage
var KWIND = [1, 0, 0, 1, 0, 0, 0];
var KCONTACT = [1, 0, 0, 1, 0, 0, 1];
var KCHARGE = [1, 1, 0, 1, 0, 0, 0];

// detonations of real shots, handled after the set has moved
var qx = new FixArray(24), qy = new FixArray(24), qk = new Int32Array(24), qn = 0;

function make_set(n) {
    var p = actors.pool(n);
    p.field = field; p.rules = R; p.gravity = CFG.grav; p.density = 255;
    return {
        p: p, n: n,
        kind: new Int32Array(n), fuse: new Int32Array(n), still: new Int32Array(n),
        age: new Int32Array(n), owner: new Int32Array(n), cand: new Int32Array(n),
        spin: new FixArray(n),
        how: new Int32Array(n), ex: new FixArray(n), ey: new FixArray(n),
        hits: new Int32Array(n * 8), pairs: new Int32Array(n * 4)
    };
}

function clear() {
    for (var i = 0; i < shots.n; i++) shots.p.on[i] = 0;
    for (i = 0; i < probes.n; i++) probes.p.on[i] = 0;
    qn = 0;
}

function live(s) {
    var n = 0;
    for (var i = 0; i < s.n; i++) if (s.p.on[i]) n++;
    return n;
}

// A shot of kind from x, y (its centre) along world angle ang
function launch(s, kind, x, y, ang, pw, owner) {
    var p = s.p;
    var i = actors.spawn(p);
    if (i < 0) return -1;
    var sx = x + cos(ang) * 5, sy = y + sin(ang) * 5;
    target(field);
    if (island.solid(sx, sy)) { sx = x; sy = y; }
    target(SCREEN);
    var sp = CFG.max_speed * pw;
    p.w[i] = 2; p.h[i] = 2;
    p.x[i] = sx - 1; p.y[i] = sy - 1;
    p.dx[i] = cos(ang) * sp; p.dy[i] = sin(ang) * sp;
    s.kind[i] = kind; s.age[i] = 0; s.still[i] = 0; s.owner[i] = owner;
    s.how[i] = 0;
    s.fuse[i] = kind == WEDGE ? fuse_s[team[owner]] * 33 : kind == PRISM ? 99 : 0;
    return i;
}

function finish(s, i, how) {
    var p = s.p;
    s.how[i] = how;
    s.ex[i] = p.x[i] + 1;
    s.ey[i] = p.y[i] + 1;
    p.on[i] = 0;
}

// One tick of every shot in set s, in wind w. Real shots explode, split
// and sound; test shots only record how and where they ended.
function step(s, w, real) {
    // the pool's and set's arrays as locals: far cheaper in the loops
    var p = s.p, n = s.n, i, k, any = 0;
    var on = p.on, x = p.x, y = p.y, dx = p.dx, dy = p.dy;
    var kind = s.kind, age = s.age, fuse = s.fuse;
    var push = w * CFG.wind_acc;
    for (i = 0; i < n; i++) {
        if (!on[i]) continue;
        any = 1;
        if (KWIND[kind[i]]) dx[i] += push;
        age[i]++;
    }
    if (!any) return;
    var hits_ = s.hits, nh = actors.move(p, 0, 0, hits_);
    for (k = 0; k < nh; k++) {
        i = hits_[k * 4];
        if (!on[i]) continue;
        var side = hits_[k * 4 + 1];
        if (KCONTACT[kind[i]]) { finish(s, i, BOOM); continue; }
        if (side == HIT.LEFT || side == HIT.RIGHT) {
            dx[i] = -dx[i] * 0.45;
            dy[i] *= 0.8;
        } else if (side == HIT.DOWN && dy[i] < 0.8) {
            dy[i] = 0;
            dx[i] *= 0.8;
        } else if (side == HIT.DOWN || side == HIT.UP) {
            if (real && abs(dy[i]) > 0.9) sfx(SFX.tink, 1);
            dy[i] = -dy[i] * 0.45;
            dx[i] *= 0.8;
        }
    }
    var pairs = s.pairs, np = actors.overlaps(p, crew, pairs);
    for (k = 0; k < np; k++) {
        i = pairs[k * 2];
        var j = pairs[k * 2 + 1];
        if (!on[i] || !KCONTACT[kind[i]] || !crew.on[j]) continue;
        if (j == s.owner[i] && age[i] < 5) continue;
        finish(s, i, BOOM);
    }
    target(field);
    for (i = 0; i < n; i++) {
        if (!on[i]) continue;
        var cx = x[i] + 1, cy = y[i] + 1;
        if (cx < -16 || cx > 175 || cy > 121) { finish(s, i, GONE); continue; }
        if (cy >= 0 && pget(cx, cy) == WATER) { finish(s, i, SPLASH); continue; }
        if (fuse[i] > 0) {
            fuse[i]--;
            if (real && fuse[i] % 33 == 0 && fuse[i] > 0) sfx(SFX.fuse, 1);
            if (fuse[i] == 0) finish(s, i, BOOM);
        }
    }
    target(SCREEN);
    if (!real) return;
    qn = 0;
    for (i = 0; i < n; i++) {
        if (s.how[i] == 0 || p.on[i]) continue;
        if (s.how[i] == BOOM && qn < 24) {
            qx[qn] = s.ex[i]; qy[qn] = s.ey[i]; qk[qn] = s.kind[i]; qn++;
        } else if (s.how[i] == SPLASH) {
            sfx(SFX.splash, 1);
            effects.splash(s.ex[i], s.ey[i]);
        }
        s.how[i] = 0;
    }
    for (k = 0; k < qn; k++) {
        explode(qx[k], qy[k], KR[qk[k]], KD[qk[k]]);
        if (qk[k] == SHARD) split(qx[k], qy[k]);
    }
    // the look of flight: grenades tumble as they go, shard bombs turn,
    // and each kind leaves its trail
    var spin = s.spin;
    for (i = 0; i < n; i++) {
        if (!on[i]) continue;
        k = kind[i];
        if (k == WEDGE) spin[i] += dx[i] * 0.05;
        else if (k == SHARD) spin[i] += 0.04;
        effects.trail(k, x[i] + 1, y[i] + 1, dx[i], dy[i]);
    }
}

function split(x, y) {
    for (var k = 0; k < 4; k++) {
        var i = actors.spawn(shots.p);
        if (i < 0) return;
        var p = shots.p;
        p.w[i] = 2; p.h[i] = 2;
        p.x[i] = x - 1; p.y[i] = y - 4;
        p.dx[i] = rnd(4.4) - 2.2; p.dy[i] = -2.2 - rnd(1.8);
        shots.kind[i] = SHARDLET; shots.fuse[i] = 0; shots.age[i] = 10;
        shots.owner[i] = -1; shots.how[i] = 0;
    }
}

// Fire weapon wpn from Tri i at elevation e, power pw
function fire(i, wpn, e, pw) {
    var ang = face[i] > 0 ? e : 0.5 - e;
    var cx = crew.x[i] + 3, cy = crew.y[i] + 3;
    var t = team[i];
    if (ammo[t * 6 + wpn] > 0 && --ammo[t * 6 + wpn] == 0) weapon[t] = POINTER;
    if (wpn == SCATTER) { scatter(i, ang); return; }
    if (wpn == PRISM) {
        var j = launch(shots, PRISM, cx, crew.y[i] + 5, 0, 0, i);
        if (j >= 0) { shots.p.x[j] = cx - 1; shots.p.y[j] = crew.y[i] + 4; }
        sfx(SFX.fuse, 1);
        return;
    }
    launch(shots, wpn, cx, cy, ang, pw, i);
    effects.muzzle(cx + cos(ang) * 6, cy + sin(ang) * 6, ang);
    sfx(SFX.fire, 1);
}

// Scatter: three straight pellets, each stopped by the first ground or Tri
var rx = new FixArray(3), ry = new FixArray(3);

function scatter(i, ang) {
    var cx = crew.x[i] + 3, cy = crew.y[i] + 3;
    sfx(SFX.crack, 1);
    effects.muzzle(cx + cos(ang) * 6, cy + sin(ang) * 6, ang);
    for (var k = 0; k < 3; k++) {
        var a = ang + (k - 1) * 0.006;
        ray(cx, cy, a, i, 160);
        rx[k] = ray_x; ry[k] = ray_y;
        effects.tracer(cx, cy, ray_x, ray_y);
    }
    for (k = 0; k < 3; k++) if (ry[k] > -100) explode(rx[k], ry[k], 3, 15);
}

var ray_x = 0.0, ray_y = 0.0, ray_tri = -1;

// Along angle a from x, y up to len pixels: where it first meets a Tri
// other than me, the ground or the water; ray_y -100 when nothing
function ray(x, y, a, me, len) {
    var c = cos(a), s = sin(a), stop = len;
    ray_tri = -1;
    for (var j = 0; j < ntris; j++) {
        if (j == me || !crew.on[j]) continue;
        var dx = crew.x[j] + 3 - x, dy = crew.y[j] + 3 - y;
        var along = dx * c + dy * s, across = abs(dy * c - dx * s);
        if (along > 4 && across < 4 && along < stop) { stop = along; ray_tri = j; }
    }
    target(field);
    for (var d = 4; d < stop; d++) {
        var px = x + c * d, py = y + s * d;
        if (px < 0 || px > 159 || py > 119) { target(SCREEN); ray_x = px; ray_y = -100; return; }
        if (py >= 0 && (island.solid(px, py) || pget(px, py) == WATER)) {
            target(SCREEN);
            ray_x = px; ray_y = py; ray_tri = -1;
            return;
        }
    }
    target(SCREEN);
    if (ray_tri >= 0) { ray_x = x + c * stop; ray_y = y + s * stop; return; }
    ray_x = x + c * stop; ray_y = -100;
}

function explode(x, y, r, maxdmg) {
    island.carve(x, y, r);
    for (var i = 0; i < ntris; i++) {
        if (!crew.on[i]) continue;
        var dx = crew.x[i] + 3 - x, dy = crew.y[i] + 3 - y;
        if (abs(dx) >= r + 4 || abs(dy) >= r + 4) continue;
        var d = sqrt(dx * dx + dy * dy);
        if (d >= r + 4) continue;
        var f = 1 - d / (r + 4.0);
        if (maxdmg > 0) cast.hurt(i, ceil(maxdmg * f));
        var nx = d > 0 ? dx / d : 0, ny = d > 0 ? dy / d : -1;
        var k = CFG.knock * f * (maxdmg / 45.0);
        crew.dx[i] += nx * k;
        crew.dy[i] += ny * k - CFG.knock_up * f * (maxdmg > 0 ? 1 : 0);
        if (grounded[i]) fall_y[i] = crew.y[i];
        grounded[i] = 0;
    }
    for (i = 0; i < shots.n; i++) {
        if (!shots.p.on[i] || shots.fuse[i] <= 0) continue;
        var ddx = shots.p.x[i] + 1 - x, ddy = shots.p.y[i] + 1 - y;
        if (abs(ddx) < r && abs(ddy) < r && ddx * ddx + ddy * ddy < r * r)
            shots.fuse[i] = min(shots.fuse[i], 6);
    }
    effects.boom(x, y, r);
    sfx(r >= 12 ? SFX.boom_big : SFX.boom, 2);
}

function draw_shots() {
    var p = shots.p;
    for (var i = 0; i < shots.n; i++) {
        if (!p.on[i]) continue;
        var x = p.x[i] + 1, y = p.y[i] + 1, k = shots.kind[i];
        if (y < 8) {
            // above the screen: a marker under the HUD
            trifill(x - 2, 10, x + 2, 10, x, 8, 7);
            continue;
        }
        var a = atan2(p.dx[i], p.dy[i]);
        if (k == POINTER) rspr(48, x, y, a);
        else if (k == SHARD) rspr(50, x, y, shots.spin[i]);
        else if (k == SHARDLET) rspr(52, x, y, a);
        else if (k == WEDGE) {
            rspr(49, x, y, shots.spin[i]);
            fuse_label(x, y - 9, shots.fuse[i]);
        } else if (k == PRISM) {
            spr(51, x - 4, y - 6);
            if (frame() % 6 < 3) pset(x + 1, y - 6, 10);
            fuse_label(x, y - 14, shots.fuse[i]);
        }
    }
}

// Seconds left on a fuse, red in the last one
function fuse_label(x, y, f) {
    var s = "" + ceil(f / 33.0);
    print(s, x, y + 1, 0);
    print(s, x - 1, y, f < 33 ? 8 : 7);
}
