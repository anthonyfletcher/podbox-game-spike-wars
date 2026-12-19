// The turn: START (banner) -> AIM -> CHARGE -> FLIGHT -> RETREAT -> SETTLE
// -> RESOLVE (damage shown, deaths, win check, sudden death) -> START.

const P_START = 0, P_AIM = 1, P_CHARGE = 2, P_FLIGHT = 3, P_RETREAT = 4;
const P_SETTLE = 5, P_RESOLVE = 6;

var phase = 0, pt = 0, timer = 0, quiet = 0, moved = 0, deaths = 0;
var nextidx = new Int32Array(2), rising_said = 0, fired = 0;
var cbox = new Int32Array(4), trickle = 0;

function begin() {
    round_no = 1;
    cur_team = 0;
    nextidx[0] = 0; nextidx[1] = 0;
    rising_said = 0;
    winner = -1;
    start_turn();
}

function set_phase(p) {
    phase = p;
    pt = 0;
}

function start_turn() {
    active = -1;
    var n = nmembers[cur_team];
    for (var k = 0; k < n; k++) {
        var idx = (nextidx[cur_team] + k) % n;
        var i = members[cur_team * 4 + idx];
        if (crew.on[i] && hp[i] > 0) {
            active = i;
            nextidx[cur_team] = (idx + 1) % n;
            break;
        }
    }
    wind = rnd(1.0) < 0.25 ? 0 : flr((rnd(2.0) - 1) * CFG.wind_max * 10 + 0.5) / 10.0;
    timer = CFG.turn_time;
    power = 0;
    fired = 0;
    controls.reset();
    effects.banner(cast.name_of(active) + "'S TURN");
    sfx(SFX.confirm, 0);
    set_phase(P_START);
}

function cpu_turn() {
    return cur_team == 1 || AUTOPLAY;
}

function update() {
    pt++;
    var me = active;
    // the active Tri's own input, before the world moves
    if (me >= 0 && crew.on[me]) {
        walking[me] = 0;
        if (phase == P_AIM || phase == P_RETREAT || phase == P_CHARGE) {
            if (cpu_turn()) cpu.update(me, phase);
            else controls.update(me, phase);
        }
    }
    var t_after = unitsnow();
    cast.step();
    arms.step(shots, wind, 1);
    fill(cbox, -1);
    moved = cells.step(field, 0, R, null, cbox);
    // water that keeps moving keeps the field awake and dear: after two
    // seconds of only a little of it moving, dry what never settles
    trickle = cbox[0] < 0 || moved > 40 ? 0 : trickle + 1;
    if (trickle > 66 && cbox[0] >= 0) { island.dry(cbox); trickle = 0; }
    island.refresh_some(moved);
    effects.step();
    post_cost = unitsnow() - t_after;

    var alive_me = me >= 0 && crew.on[me];
    switch (phase) {
    case P_START:
        if (pt >= 25) {
            set_phase(P_AIM);
            if (cpu_turn()) cpu.begin(me);
        }
        break;
    case P_AIM:
        if (!controls.picking) timer--;
        if (!alive_me || timer <= 0) set_phase(P_SETTLE);
        break;
    case P_CHARGE:
        timer--;
        if (!alive_me) set_phase(P_SETTLE);
        break;
    case P_FLIGHT:
        if (arms.live(shots) == 0 && pt > 3) set_phase(alive_me ? P_RETREAT : P_SETTLE);
        break;
    case P_RETREAT:
        if (!alive_me || pt >= CFG.retreat_time) set_phase(P_SETTLE);
        break;
    case P_SETTLE:
        settle();
        break;
    case P_RESOLVE:
        resolve();
        break;
    }
}

// Called by the controls and the CPU: the shot goes, the turn moves on
function shoot(me, wpn) {
    sfx(-1, 3);
    fired = 1;
    if (wpn == arms.SKIP) { set_phase(P_SETTLE); return; }
    arms.fire(me, wpn, elev[me], power);
    if (wpn == arms.PRISM) set_phase(P_RETREAT);
    else set_phase(P_FLIGHT);
}

function begin_charge() {
    power = 0;
    sfx(SFX.charge, 3);
    set_phase(P_CHARGE);
}

function settle() {
    var still = arms.live(shots) == 0 && moved < 20;
    for (var i = 0; i < ntris && still; i++)
        if (crew.on[i] && !grounded[i]) still = false;
    quiet = still ? quiet + 1 : 0;
    if (quiet >= 11 || pt > 330) {
        island.refresh_some(1);
        set_phase(P_RESOLVE);
    }
}

function resolve() {
    if (pt == 1) {
        for (var i = 0; i < ntris; i++) {
            if (dmg_pending[i] > 0 && crew.on[i])
                effects.number(crew.x[i] + 3, crew.y[i] - 8, "-" + dmg_pending[i],
                               team[i] == 0 ? 12 : 8);
            dmg_pending[i] = 0;
        }
        deaths = 0;
        return;
    }
    if (pt == 26) {
        for (i = 0; i < ntris; i++) {
            if (!crew.on[i] || hp[i] > 0) continue;
            crew.on[i] = 0;
            deaths++;
            arms.explode(crew.x[i] + 3, crew.y[i] + 3, 4, 0);
            effects.grave(crew.x[i] + 2, crew.y[i] + 3);
            effects.say(cast.name_of(i) + " IS BLUNTED!");
            sfx(SFX.pop, 0);
        }
        return;
    }
    if (pt < 27 || (deaths > 0 && pt < 60)) return;
    var a = cast.living(0), b = cast.living(1);
    if (a == 0 || b == 0) {
        winner = a == 0 && b == 0 ? 2 : a == 0 ? 1 : 0;
        sfx(winner == 0 ? SFX.win : SFX.lose, 0);
        gs = OVER; gs_t = 0;
        return;
    }
    if (round_no >= CFG.sudden_round && water_y > CFG.water_min) {
        island.raise_sea(CFG.water_rise);
        if (!rising_said) { rising_said = 1; effects.banner("WATER RISING!"); }
    }
    if (cur_team == 1) round_no++;
    cur_team = 1 - cur_team;
    start_turn();
}

// Drawn over the world while playing
function draw_over() {
    var me = active;
    if (me >= 0 && crew.on[me]) {
        var x = crew.x[me] + 3, y = crew.y[me] + 3;
        if (phase == P_AIM || phase == P_CHARGE) {
            var a = face[me] > 0 ? elev[me] : 0.5 - elev[me];
            var rx = flr(x + cos(a) * 12), ry = flr(y + sin(a) * 12);
            line(rx - 1, ry, rx + 1, ry, 7);
            line(rx, ry - 1, rx, ry + 1, 7);
            var by = flr(crew.y[me] - 16 + sin(frame() / 33.0) * 1.5);
            trifill(x - 2, by, x + 2, by, x, by + 2, 10);
            hud.held(me, weapon[cur_team]);
        }
    }
    hud.draw_hud();
    if (phase == P_AIM || phase == P_CHARGE || cpu.showing())
        hud.strip(me);
    if (controls.picking && phase == P_AIM) hud.picker();
    effects.draw_text();
}
