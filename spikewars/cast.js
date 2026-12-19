// The Tris: one actor pool moving in the terrain field. actors.move does
// gravity, drag, landing and sinking; this file turns its contacts into
// bounces, fall damage, stepping up ledges and drowning.

var xs = [], ys = [];

function spawn(n) {
    xs = []; ys = [];
    target(field);
    for (var x = 8; x <= 151; x++) {
        var sy = island.spawnable(x);
        if (sy >= 0) { xs.push(x); ys.push(sy); }
    }
    target(SCREEN);
    var px = [], py = [];
    for (var tries = 0; tries < 400 && px.length < 2 * n && xs.length > 0; tries++) {
        var k = flr(rnd(xs.length));
        var ok = true;
        for (var j = 0; j < px.length; j++)
            if (abs(px[j] - xs[k]) < 16) { ok = false; break; }
        if (ok) { px.push(xs[k]); py.push(ys[k]); }
    }
    // random placing can pack the island badly: then take spots spaced
    // evenly from the left, dropping extras at random
    if (px.length < 2 * n) {
        px = []; py = [];
        var last = -100;
        for (k = 0; k < xs.length; k++)
            if (xs[k] - last >= 16) { px.push(xs[k]); py.push(ys[k]); last = xs[k]; }
        while (px.length > 2 * n) {
            k = flr(rnd(px.length));
            px.splice(k, 1); py.splice(k, 1);
        }
    }
    // equal teams, however many spots there are
    n = min(n, flr(px.length / 2));
    while (px.length > 2 * n) { px.pop(); py.pop(); }
    // teams interleaved at random, each on both halves when it can be
    var teams = [];
    for (var a = 0; a < 20; a++) {
        teams = [];
        for (j = 0; j < px.length; j++) teams.push(j < n ? 0 : 1);
        for (j = teams.length - 1; j > 0; j--) {
            var r = flr(rnd(j + 1)), tmp = teams[j];
            teams[j] = teams[r]; teams[r] = tmp;
        }
        if (n < 2 || (halves(px, teams, 0) && halves(px, teams, 1))) break;
    }
    nmembers[0] = 0; nmembers[1] = 0;
    ntris = px.length;
    for (var i = 0; i < ntris; i++) {
        var t = teams[i];
        crew.on[i] = 1;
        crew.x[i] = px[i] - 3; crew.y[i] = py[i] - 7;
        crew.dx[i] = 0; crew.dy[i] = 0;
        crew.w[i] = 7; crew.h[i] = 7; crew.sp[i] = -1;
        team[i] = t; hp[i] = CFG.hp;
        face[i] = px[i] < 80 ? 1 : -1;
        elev[i] = 0.125;
        grounded[i] = 1; was_grounded[i] = 1; fall_y[i] = crew.y[i];
        dmg_pending[i] = 0; walking[i] = 0;
        slot[i] = nmembers[t];
        members[t * 4 + nmembers[t]] = i;
        nmembers[t]++;
    }
}

function halves(px, teams, t) {
    var left = 0, right = 0;
    for (var j = 0; j < px.length; j++)
        if (teams[j] == t) { if (px[j] < 80) left = 1; else right = 1; }
    return left && right;
}

function name_of(i) {
    return NAMES[team[i]][slot[i]];
}

function living(t) {
    var n = 0;
    for (var k = 0; k < nmembers[t]; k++) {
        var i = members[t * 4 + k];
        if (crew.on[i] && hp[i] > 0) n++;
    }
    return n;
}

function team_hp(t) {
    var s = 0;
    for (var k = 0; k < nmembers[t]; k++) {
        var i = members[t * 4 + k];
        if (crew.on[i]) s += hp[i];
    }
    return s;
}

function hurt(i, d) {
    if (d <= 0) return;
    hp[i] = max(0, hp[i] - d);
    dmg_pending[i] += d;
}

function step() {
    for (var i = 0; i < ntris; i++) {
        if (!crew.on[i]) continue;
        crew.dx[i] = mid(-7.3, crew.dx[i], 7.3);
        crew.dy[i] = mid(-7.3, crew.dy[i], 7.3);
        if (crew.y[i] < -40 && crew.dy[i] < 0) crew.dy[i] = 0;
        was_grounded[i] = grounded[i];
        grounded[i] = 0;
    }
    target(field);
    for (i = 0; i < ntris; i++)
        if (crew.on[i] && walking[i] != 0 && was_grounded[i]) walk_step(i);
    target(SCREEN);
    var n = actors.move(crew, 0, 0, hits);
    target(field);
    for (var k = 0; k < n; k++) {
        i = hits[k * 4];
        var side = hits[k * 4 + 1];
        if (side == HIT.DOWN) touch_down(i);
        else if (side == HIT.UP) crew.dy[i] = 0;
        else if (side == HIT.LEFT || side == HIT.RIGHT) crew.dx[i] = -crew.dx[i] * 0.3;
    }
    for (i = 0; i < ntris; i++) {
        if (!crew.on[i]) continue;
        if (!grounded[i] && was_grounded[i]) fall_y[i] = crew.y[i];
        if (crew.x[i] < 0) { crew.x[i] = 0; crew.dx[i] = 0; }
        if (crew.x[i] > 153) { crew.x[i] = 153; crew.dx[i] = 0; }
        lean(i);
        if (crew.y[i] > 116 || pget(crew.x[i] + 3, crew.y[i] + 4) == WATER) drown(i);
    }
    target(SCREEN);
}

function touch_down(i) {
    var dy = crew.dy[i], dx = crew.dx[i];
    if (dy > CFG.bounce_vy && abs(dx) > CFG.bounce_vx) {
        crew.dy[i] = -dy * 0.3;
        crew.dx[i] = dx * 0.5;
        return;
    }
    if (!was_grounded[i]) {
        var drop = crew.y[i] - fall_y[i];
        if (drop > CFG.fall_safe)
            hurt(i, min(CFG.fall_max, flr((drop - CFG.fall_safe) / CFG.fall_div)));
    }
    grounded[i] = 1;
    crew.dy[i] = 0;
    crew.dx[i] = 0;
}

// Walking is done here rather than by actors.move: along the ground, up
// steps of up to 3 pixels and down drops of up to 4 a tick, so a Tri
// follows the land. The body is tested as the triangle it is, the footing
// as the row under its base, as actors.move tests it. Inside target(field).
function walk_step(i) {
    var d = walking[i];
    var nx = mid(0, crew.x[i] + d * CFG.walk, 153), y = flr(crew.y[i] + 0.5);
    var up = 0;
    while (!body_fits(nx, y) && up < 3) { y--; up++; }
    if (!body_fits(nx, y)) { crew.dx[i] = 0; return; }
    for (var drop = 0; drop < 5 && !footing(nx, y) && body_fits(nx, y + 1); drop++) y++;
    crew.x[i] = nx;
    crew.y[i] = y;
    // nothing within reach below: it walks off the edge and falls
    crew.dx[i] = footing(nx, y) ? 0 : d * CFG.walk;
}

function body_fits(x, y) {
    var x0 = flr(x) + 3, y0 = flr(y);
    for (var r = 0; r < 7; r++) {
        var h = r >> 1;
        for (var xx = x0 - h; xx <= x0 + h; xx++)
            if (island.solid(xx, y0 + r)) return false;
    }
    return true;
}

function footing(x, y) {
    var x0 = flr(x), yy = flr(y) + 7;
    for (var xx = x0; xx < x0 + 7; xx++)
        if (island.solid(xx, yy)) return true;
    return false;
}

function drown(i) {
    hp[i] = 0;
    crew.on[i] = 0;
    sfx(SFX.splash, 1);
    effects.splash(crew.x[i] + 3, min(crew.y[i] + 4, 118));
    effects.say(name_of(i) + " IS BLUNTED!");
}

// How a Tri sits on the ground: its base takes the slope, each corner on
// the ground under it, and its apex stays over the middle, so it stands
// upright with its feet on the land. The ground is read under its left,
// middle and right columns when it moves and every 8 ticks (craters
// change it); what is drawn eases toward it. Inside target(field).
var foot_l = new FixArray(MAXT), foot_r = new FixArray(MAXT), sink = new FixArray(MAXT);
var want_l = new FixArray(MAXT), want_r = new FixArray(MAXT), want_sink = new FixArray(MAXT);
var seen_x = new FixArray(MAXT), seen_y = new FixArray(MAXT);

function lean(i) {
    var x = flr(crew.x[i]), y = flr(crew.y[i]);
    if (!grounded[i]) {
        want_l[i] = 0; want_r[i] = 0; want_sink[i] = 0;
    } else if (x != seen_x[i] || y != seen_y[i] || (frame() + i) % 8 == 0) {
        seen_x[i] = x;
        seen_y[i] = y;
        var hl = ground(x, y), hc = ground(x + 3, y), hr = ground(x + 6, y);
        // a corner over a drop stays level with the middle
        if (hl > y + 12) hl = hc;
        if (hr > y + 12) hr = hc;
        want_sink[i] = mid(0, hc - (y + 7), 3);
        want_l[i] = mid(-3, hl - hc, 3);
        want_r[i] = mid(-3, hr - hc, 3);
    }
    foot_l[i] += (want_l[i] - foot_l[i]) * 0.35;
    foot_r[i] += (want_r[i] - foot_r[i]) * 0.35;
    sink[i] += (want_sink[i] - sink[i]) * 0.35;
}

// The first ground row in column x below a Tri at y, looking 6 rows down
function ground(x, y) {
    for (var yy = y + 7; yy <= y + 12; yy++)
        if (island.solid(x, yy)) return yy;
    return y + 13;
}

function draw_all() {
    for (var i = 0; i < ntris; i++) {
        if (!crew.on[i]) continue;
        var x = flr(crew.x[i]), y = flr(crew.y[i]), t = team[i];
        var fillc = t == 0 ? 12 : 8, out = t == 0 ? 1 : 2;
        var base = y + 6 + sink[i];
        var ly = base + foot_l[i], ry = base + foot_r[i], ty = base - 6;
        trifill(x, ly, x + 6, ry, x + 3, ty, fillc);
        tri(x, ly, x + 6, ry, x + 3, ty, out);
        if (slot[i] == 0) pset(x + 3, ty - 1, t == 0 ? 10 : 9);
        var blink = (frame() + i * 37) % 100 < 3, f = face[i];
        var ey = base - 2 + (f > 0 ? foot_r[i] : foot_l[i]) * 0.3;
        pset(x + 3 + f, ey, blink ? fillc : 7);
        if (!blink) pset(x + 3 + 2 * f, ey, 0);
        var s = "" + hp[i], hx = x + 4 - flr(textw(s) / 2);
        print(s, hx + 1, y - 7, 0);
        print(s, hx, y - 8, fillc);
    }
}
