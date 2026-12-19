// The CPU. It thinks by firing test shots into the probes set, moved by
// arms.step exactly as real shots are: a pipeline, each free probe taking
// the next candidate and each finished one scored at once, run while the
// tick has units to spare. The search is coarse first, then
// a finer one round the best; grenades only when the Pointer finds little.
// Then it walks, aims visibly, charges and fires.

const THINK = 0, WALK = 1, ACT = 2, DONE = 3;
const MAXC = 160, SIM_MAX = 110;
const PASS_COARSE = 0, PASS_FINE = 1, PASS_GRENADE = 2, PASS_END = 3;

var cw = new Int32Array(MAXC), cface = new Int32Array(MAXC);
var ce = new FixArray(MAXC), cp = new FixArray(MAXC), cs = new FixArray(MAXC);
var nc = 0, next_c = 0, pass = 0, simwind = 0.0, crowd = 0;
var st = DONE, total = 0, cycles = 0, walk_t = 0, walk_dir = 1, show_t = 0;
var best = -1, goal_w = 0, goal_e = 0.0, goal_face = 1, goal_pow = 0.5;
var blast_x = 0.0, iter_cost = 4000;

function showing() {
    return st == ACT && show_t > 0;
}

function begin(me) {
    total = 0;
    cycles = 0;
    think(me);
}

function think(me) {
    st = THINK;
    nc = 0; next_c = 0; best = -1;
    for (var i = 0; i < probes.n; i++) probes.p.on[i] = 0;
    simwind = level == 0 && rnd(1.0) < 0.5 ? 0 : wind;
    crowd = huddle(me);
    near_weapons(me);
    pass = PASS_COARSE;
    var es = level == 0 ? 0.08 : 0.055, ps = level == 0 ? 0.25 : 0.15;
    for (var f = -1; f <= 1; f += 2)
        for (var e = -0.1; e <= 0.245; e += es)
            for (var p = 0.3; p <= 1.0; p += ps) add(arms.POINTER, f, e, p);
}

// The next pass, once every probe of this one has landed
function next_pass(me) {
    pick_best();
    if (pass == PASS_COARSE && best >= 0 && cs[best] > 0 && level > 0) {
        pass = PASS_FINE;
        var bf = cface[best], be = ce[best], bp = cp[best];
        var es = level == 2 ? 0.012 : 0.022, ps = level == 2 ? 0.03 : 0.06;
        for (var a = -2; a <= 2; a++)
            for (var b = -2; b <= 2; b++)
                if (a != 0 || b != 0)
                    add(arms.POINTER, bf, mid(-0.25, be + a * es, 0.25), mid(0.1, bp + b * ps, 1.0));
        return;
    }
    if (pass <= PASS_FINE && (best < 0 || cs[best] < 30)) {
        pass = PASS_GRENADE;
        var ges = level == 0 ? 0.08 : 0.055;
        for (var f = -1; f <= 1; f += 2)
            for (var e = -0.1; e <= 0.245; e += ges)
                for (var p = 0.3; p <= 0.9; p += 0.2) add(arms.WEDGE, f, e, p);
        return;
    }
    pass = PASS_END;
}

function add(w, f, e, p) {
    if (nc >= MAXC) return;
    cw[nc] = w; cface[nc] = f; ce[nc] = e; cp[nc] = p; cs[nc] = -1;
    nc++;
}

// Scatter and Prism need no test shot: they are scored where they stand
function near_weapons(me) {
    var mx = crew.x[me] + 3, my = crew.y[me] + 3;
    for (var j = 0; j < ntris; j++) {
        if (!crew.on[j] || team[j] == team[me]) continue;
        var dx = crew.x[j] + 3 - mx, dy = crew.y[j] + 3 - my;
        if (abs(dx) + abs(dy) < 60) {
            var a = atan2(dx, dy);
            arms.ray(mx, my, a, me, 70);
            if (arms.ray_tri == j) {
                var f = dx >= 0 ? 1 : -1;
                var e = f > 0 ? a : 0.5 - a;
                while (e > 0.5) e -= 1;
                while (e < -0.5) e += 1;
                add(arms.SCATTER, f, mid(-0.25, e, 0.25), 0);
                cs[nc - 1] = score_at(me, crew.x[j] + 3, crew.y[j] + 3, 3, 15, false) * 3;
            }
        }
        if (level > 0 && abs(dx) < 12 && abs(dy) < 12 && ammo[team[me] * 6 + arms.PRISM] > 0) {
            add(arms.PRISM, face[me], elev[me], 0);
            cs[nc - 1] = score_at(me, mx, my + 2, 16, 70, true);
        }
    }
}

// The score of an explosion at x, y for the CPU's Tri me
function score_at(me, x, y, r, m, noself) {
    var s = 0.0;
    for (var j = 0; j < ntris; j++) {
        if (!crew.on[j]) continue;
        var dx = crew.x[j] + 3 - x, dy = crew.y[j] + 3 - y;
        if (abs(dx) >= r + 4 || abs(dy) >= r + 4) continue;
        var d = sqrt(dx * dx + dy * dy);
        if (d >= r + 4) continue;
        var dmg = m * (1 - d / (r + 4.0));
        if (team[j] != team[me]) {
            s += min(dmg, hp[j]) + (dmg >= hp[j] ? 30 : 0);
            if (crew.y[j] > water_y - 12 || crew.x[j] < 10 || crew.x[j] > 143) s += 15;
        } else if (j == me) {
            if (!noself) s -= dmg * 2.5;
        } else {
            s -= dmg * 1.5;
        }
    }
    return s;
}

function update(me, ph) {
    total++;
    if (ph == turns.P_CHARGE) {
        power = min(1.0, power + 1.0 / CFG.charge_time);
        if (power >= goal_pow) turns.shoot(me, goal_w);
        return;
    }
    if (ph == turns.P_RETREAT) { retreat(me); return; }
    var hurry = total > 230 || turns.timer < 99;
    if (st == THINK) {
        simulate(me);
        if (hurry && st == THINK) choose(me, true);
        // look busy: the aim drifts toward the best so far
        if (st == THINK && best >= 0 && cw[best] != arms.PRISM)
            turn_toward(me, cface[best], ce[best], 0.004);
        return;
    }
    if (st == WALK) {
        walk_t--;
        if (grounded[me]) {
            face[me] = walk_dir;
            walking[me] = walk_dir;
        }
        if (walk_t <= 0 || hurry) think(me);
        return;
    }
    if (st == ACT) {
        var there = turn_toward(me, goal_face, goal_e, hurry ? 0.05 : 0.01);
        if (!there) return;
        if (show_t == 0) { weapon[cur_team] = goal_w; sfx(SFX.move, 0); }
        show_t++;
        if (show_t < 12 && !hurry) return;
        st = DONE;
        show_t = 0;
        if (arms.KCHARGE[goal_w]) turns.begin_charge();
        else turns.shoot(me, goal_w);
    }
}

function simulate(me) {
    var cx = crew.x[me] + 3, cy = crew.y[me] + 3;
    var on = probes.p.on, age = probes.age, how = probes.how, live = 64;
    // what is left of the tick once the world has moved and been drawn
    var cap = CFG.tick_units - draw_cost - post_cost;
    iter_cost = max(5000, iter_cost - 200);
    while (unitsnow() + iter_cost < cap) {
        var u0 = unitsnow();
        // free probes take the next candidates
        var launched = 0;
        while (next_c < nc && launched < 8) {
            var c = next_c;
            if (cw[c] == arms.SCATTER || cw[c] == arms.PRISM || cw[c] == arms.SHARD) { next_c++; continue; }
            var ang = cface[c] > 0 ? ce[c] : 0.5 - ce[c];
            var saved = fuse_s[team[me]];
            fuse_s[team[me]] = 3;
            var i = arms.launch(probes, cw[c], cx, cy, ang, cp[c], me);
            fuse_s[team[me]] = saved;
            if (i < 0) break;
            probes.cand[i] = c;
            next_c++;
            launched++;
        }
        if (launched == 0 && live == 0) {
            if (next_c < nc) continue;
            next_pass(me);
            if (pass == PASS_END) { choose(me, false); return; }
            continue;
        }
        arms.step(probes, simwind, 0);
        // score the ones that ended; give up on any flying too long
        live = 0;
        for (i = 0; i < 64; i++) {
            if (on[i]) {
                if (age[i] <= SIM_MAX) { live++; continue; }
                on[i] = 0;
                how[i] = arms.GONE;
            }
            if (how[i] != 0) score_probe(me, i);
        }
        // the dearest recent pass of the loop, forgotten a little each tick
        iter_cost = max(iter_cost, unitsnow() - u0);
    }
}

function score_probe(me, i) {
    var c = probes.cand[i], w = cw[c];
    if (probes.how[i] != arms.BOOM) cs[c] = -1;
    else {
        var s = score_at(me, probes.ex[i], probes.ey[i], arms.KR[w], arms.KD[w], false);
        cs[c] = s;
        // the same shot as a Shard Bomb, where enemies stand close together
        if (w == arms.POINTER && crowd && s > 15 && ammo[team[me] * 6 + arms.SHARD] > 0) {
            add(arms.SHARD, cface[c], ce[c], cp[c]);
            cs[nc - 1] = s * 1.4;
        }
    }
    probes.how[i] = 0;
    if (best < 0 || cs[c] > cs[best]) best = c;
}

// Whether two enemies stand within 20 pixels of each other (not on Easy)
function huddle(me) {
    if (level == 0) return false;
    for (var a = 0; a < ntris; a++) {
        if (!crew.on[a] || team[a] == team[me]) continue;
        for (var b = a + 1; b < ntris; b++)
            if (crew.on[b] && team[b] != team[me] &&
                abs(crew.x[a] - crew.x[b]) + abs(crew.y[a] - crew.y[b]) < 20) return true;
    }
    return false;
}

function pick_best() {
    best = -1;
    for (var c = 0; c < nc; c++) {
        if (cs[c] < 0) continue;
        if (best < 0 || cs[c] > cs[best] || (cs[c] == cs[best] && cp[c] > cp[best])) best = c;
    }
}

function choose(me, now) {
    pick_best();
    for (var i = 0; i < probes.n; i++) probes.p.on[i] = 0;
    if (!now && (best < 0 || cs[best] < 5) && cycles < 2) {
        cycles++;
        st = WALK;
        walk_t = 50;
        walk_dir = nearest_dir(me);
        return;
    }
    if (best < 0) {
        goal_w = arms.POINTER;
        goal_face = nearest_dir(me);
        goal_e = 0.125;
        goal_pow = 0.7;
    } else {
        goal_w = cw[best]; goal_face = cface[best]; goal_e = ce[best]; goal_pow = cp[best];
    }
    var ae = [0.03, 0.012, 0.003], pe = [0.15, 0.06, 0.02];
    goal_e = mid(-0.25, goal_e + (rnd(2.0) - 1) * ae[level], 0.25);
    if (goal_pow > 0) goal_pow = mid(0.1, goal_pow + (rnd(2.0) - 1) * pe[level], 1.0);
    blast_x = crew.x[me];
    st = ACT;
    show_t = 0;
}

function nearest_dir(me) {
    var bestd = 999, dir = face[me];
    for (var j = 0; j < ntris; j++) {
        if (!crew.on[j] || team[j] == team[me]) continue;
        var d = abs(crew.x[j] - crew.x[me]);
        if (d < bestd) { bestd = d; dir = crew.x[j] >= crew.x[me] ? 1 : -1; }
    }
    return dir;
}

// Turns the aim toward face f, elevation e, by at most rate; true there
function turn_toward(me, f, e, rate) {
    if (face[me] != f) {
        face[me] = f;
        return false;
    }
    var d = e - elev[me];
    if (abs(d) <= rate) { elev[me] = e; return true; }
    elev[me] += d > 0 ? rate : -rate;
    return false;
}

// After a Prism, or with an enemy close by: walk away
function retreat(me) {
    if (!grounded[me]) return;
    var near = goal_w == arms.PRISM;
    for (var j = 0; j < ntris && !near; j++)
        if (crew.on[j] && team[j] != team[me] && abs(crew.x[j] - crew.x[me]) < 16) near = true;
    if (!near) return;
    var d = goal_w == arms.PRISM ? (crew.x[me] >= blast_x ? 1 : -1) : -nearest_dir(me);
    if (crew.x[me] < 4) d = 1;
    if (crew.x[me] > 149) d = -1;
    face[me] = d;
    walking[me] = d;
}
