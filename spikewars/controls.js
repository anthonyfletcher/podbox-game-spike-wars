// The player's controls. The wheel aims (one turn sweeps half a circle,
// the reticle following the finger round); Prev and Next walk; Play
// jumps, twice quickly for a back-flip; Select held charges and fires;
// a short press of Menu opens the weapon picker.

var picking = 0, psel = 0, jumped = -100, step_t = 0;

function reset() {
    picking = 0;
    jumped = -100;
}

function update(me, ph) {
    if (ph == turns.P_CHARGE) {
        if (btn(4) && power < 1) power = min(1.0, power + 1.0 / CFG.charge_time);
        else turns.shoot(me, weapon[cur_team]);
        return;
    }
    if (picking) { pick(); return; }
    walk(me);
    jump(me);
    if (ph != turns.P_AIM) return;
    aim(me, wheel());
    if (btn(2)) {
        picking = 1;
        psel = weapon[cur_team];
        sfx(SFX.move, 0);
        return;
    }
    if (btnp(4)) {
        var w = weapon[cur_team];
        if (arms.KCHARGE[w]) turns.begin_charge();
        else turns.shoot(me, w);
    }
}

function walk(me) {
    if (!grounded[me]) return;
    var d = btn(0) ? -1 : btn(1) ? 1 : 0;
    if (d == 0) return;
    face[me] = d;
    walking[me] = d;
    step_t++;
    if (step_t % 8 == 0) sfx(SFX.step, 0);
}

function jump(me) {
    if (!btnp(3)) return;
    if (frame() - jumped < 12 && !grounded[me]) {
        crew.dy[me] = CFG.flip_vy;
        crew.dx[me] = -face[me] * CFG.flip_vx;
        jumped = -100;
        sfx(SFX.jump, 0);
        return;
    }
    if (!grounded[me]) return;
    crew.dy[me] = CFG.jump_vy;
    crew.dx[me] = face[me] * CFG.jump_vx;
    grounded[me] = 0;
    fall_y[me] = crew.y[me];
    jumped = frame();
    sfx(SFX.jump, 0);
}

// Clockwise turns the aim clockwise on the screen; passing straight up or
// down turns the Tri round. elev is the angle above the way it faces.
function aim(me, clicks) {
    if (clicks == 0) return;
    var e = elev[me] + (face[me] > 0 ? -clicks : clicks) / 192.0;
    if (e > 0.25) { face[me] = -face[me]; e = 0.5 - e; }
    else if (e < -0.25) { face[me] = -face[me]; e = -0.5 - e; }
    elev[me] = e;
}

function usable(k) {
    return ammo[cur_team * 6 + k] != 0;
}

function pick() {
    var st = wheelsteps();
    while (st != 0) {
        var d = st > 0 ? 1 : -1;
        st -= d;
        for (var k = 0; k < 6; k++) {
            psel = (psel + d + 6) % 6;
            if (usable(psel)) break;
        }
        click();
    }
    if (psel == arms.WEDGE) {
        if (btnp(0)) { fuse_s[cur_team] = max(1, fuse_s[cur_team] - 1); click(); }
        if (btnp(1)) { fuse_s[cur_team] = min(5, fuse_s[cur_team] + 1); click(); }
    }
    if (btnp(4) || btn(2)) {
        weapon[cur_team] = psel;
        picking = 0;
        sfx(SFX.confirm, 0);
    }
}
