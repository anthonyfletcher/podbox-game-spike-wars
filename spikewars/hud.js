// The HUD, the weapon strip and picker, the title and game over.

var row = 2, t_seen = 0;

function centre(s, y, c) {
    print(s, 80 - flr(textw(s) / 2), y, c);
}

function outlined_at(s, x, y, c) {
    print(s, x - 1, y, 0);
    print(s, x + 1, y, 0);
    print(s, x, y - 1, 0);
    print(s, x, y + 1, 0);
    print(s, x, y, c);
}

function outlined(s, y, c) {
    outlined_at(s, 80 - flr(textw(s) / 2), y, c);
}

function draw_hud() {
    fillp(0x5a5a);
    rectfill(0, 0, 159, 7, 0);
    fillp();
    bar(2, 52, 0, 12);
    bar(107, 157, 1, 8);
    print("W", 56, 2, 6);
    var len = flr(abs(wind) * 24), c = abs(wind) < 0.4 ? 12 : abs(wind) < 0.7 ? 9 : 8;
    if (len > 0) {
        var x1 = 80 + (wind > 0 ? len : -len);
        line(80, 3, x1, 3, c);
        line(80, 4, x1, 4, c);
        var d = wind > 0 ? -2 : 2;
        line(x1 + d, 1, x1, 3, c);
        line(x1 + d, 6, x1, 4, c);
    } else {
        pset(80, 3, 6);
    }
    if (gs == PLAY && turns.phase >= turns.P_START && turns.phase <= turns.P_CHARGE) {
        var secs = ceil(turns.timer / 33.0);
        var tc = secs <= 5 && frame() % 16 < 8 ? 8 : 7;
        var s = "" + secs;
        print(s, 81 - flr(textw(s) / 2), 10, 0);
        print(s, 80 - flr(textw(s) / 2), 9, tc);
    }
}

function bar(x0, x1, t, c) {
    rectfill(x0, 2, x1, 4, 1);
    var full = CFG.hp * nmembers[t];
    if (full <= 0) return;
    var w = flr((x1 - x0 + 1) * cast.team_hp(t) / full);
    if (w > 0) rectfill(x0, 2, x0 + w - 1, 4, c);
}

// The weapon strip: whose turn, the weapon, ammo, fuse, power
function strip(me) {
    rectfill(0, 111, 159, 119, 0);
    var t = cur_team, tc = t == 0 ? 12 : 8;
    if (me >= 0) print(cast.name_of(me), 2, 113, tc);
    var w = weapon[t], a = ammo[t * 6 + w];
    spr(32 + w, 36, 111);
    print(arms.WNAME[w], 46, 113, 7);
    if (a >= 0) print("X" + a, 80, 113, 6);
    if (w == arms.WEDGE) print("FUSE " + fuse_s[t], 96, 113, 6);
    if (turns.phase == turns.P_CHARGE) {
        var pc = power < 0.4 ? 11 : power < 0.7 ? 10 : power < 0.9 ? 9 : 8;
        rect(99, 112, 157, 118, 5);
        if (power > 0) rectfill(100, 113, 100 + flr(power * 56), 117, pc);
    }
}

var DESC = [["A ROCKET: BURSTS WHERE IT HITS.", "THE WIND PUSHES IT."],
            ["A GRENADE: BOUNCES, AND BURSTS", "WHEN ITS FUSE RUNS OUT."],
            ["THREE PELLETS, STRAIGHT AHEAD.", "NO CHARGING: SELECT FIRES."],
            ["A ROCKET THAT BURSTS INTO", "FOUR SHARDS. TWO A MATCH."],
            ["DROPPED AT YOUR FEET. RUN!", "THE BIGGEST BLAST. ONE A MATCH."],
            ["END YOUR TURN.", ""]];

// The weapon picker: a panel of the six, the chosen one described
function picker() {
    var x0 = 12, y0 = 26, x1 = 147, y1 = 96, sel = controls.psel;
    rectfill(x0, y0, x1, y1, 0);
    rect(x0, y0, x1, y1, 7);
    centre("CHOOSE A WEAPON", y0 + 4, 10);
    for (var k = 0; k < 6; k++) {
        var sx = x0 + 6 + k * 21, sy = y0 + 14, ok = controls.usable(k);
        if (k == sel) rectfill(sx - 2, sy - 2, sx + 17, sy + 17, 1);
        rect(sx - 2, sy - 2, sx + 17, sy + 17, k == sel ? 10 : 5);
        if (!ok) for (var c = 1; c < 16; c++) pal(c, 5);
        spr(k * 2, sx, sy, 2, 2);
        if (!ok) pal();
        var a = ammo[cur_team * 6 + k];
        if (a >= 0) print("" + a, sx + 14, sy + 13, ok ? 7 : 5);
    }
    centre(arms.WNAME[sel], y0 + 38, 7);
    centre(DESC[sel][0], y0 + 47, 6);
    centre(DESC[sel][1], y0 + 54, 6);
    if (sel == arms.WEDGE) centre("FUSE " + fuse_s[cur_team] + "S   PREV/NEXT CHANGE IT", y0 + 63, 10);
    else centre("WHEEL CHOOSES  SELECT TAKES", y0 + 63, 5);
}

// The weapon in the Tri's hands, turned to its aim
function held(me, w) {
    var cx = crew.x[me] + 3, cy = crew.y[me] + 4;
    var a = face[me] > 0 ? elev[me] : 0.5 - elev[me];
    if (w == arms.PRISM || w == arms.SKIP) {
        spr(32 + w, cx + face[me] * 4 - 4, cy - 4, 1, 1, face[me] < 0);
        return;
    }
    // launcher and shotgun turn to the aim; what is thrown is held upright
    // toward it
    if (w == arms.POINTER || w == arms.SCATTER)
        rspr(32 + w, cx + cos(a) * 5, cy + sin(a) * 5, a, 1, 1, 1, face[me] < 0 ? 2 : 0);
    else
        spr(32 + w, cx + cos(a) * 5 - 4, cy + sin(a) * 5 - 4);
}

// The title
var level_names = ["EASY", "NORMAL", "HARD"];

function title_reset() {
    row = 2;
    t_seen = 0;
}

function title_update() {
    t_seen++;
    var st = wheelsteps();
    if (st != 0) { row = mid(0, row + (st > 0 ? 1 : -1), 2); click(); }
    var d = btnp(0) ? -1 : btnp(1) ? 1 : 0;
    if (d != 0 && row == 0) { opt.set(OPT.level, (opt.get(OPT.level) + d + 3) % 3); sfx(SFX.move, 0); }
    if (d != 0 && row == 1) { opt.set(OPT.crew, (opt.get(OPT.crew) - 1 + d + 4) % 4 + 1); sfx(SFX.move, 0); }
    if (btnp(4) && row == 2 && t_seen > 5) { sfx(SFX.confirm, 0); restart(); }
}

function title_draw() {
    rectfill(22, 89, 137, 117, 0);
    rect(22, 89, 137, 117, 5);
    var lines = ["DIFFICULTY  < " + level_names[opt.get(OPT.level)] + " >",
                 "TRIS PER TEAM  < " + opt.get(OPT.crew) + " >",
                 "START"];
    for (var k = 0; k < 3; k++) {
        var y = 93 + k * 9;
        outlined(lines[k], y, k == row ? 10 : 7);
        if (k == row && frame() % 20 < 14) {
            var x = 80 - flr(textw(lines[k]) / 2) - 7;
            trifill(x, y, x, y + 4, x + 3, y + 2, 10);
        }
    }
}

function over_draw() {
    rectfill(24, 36, 135, 76, 0);
    rect(24, 36, 135, 76, 7);
    var s = winner == 0 ? "TEAM SPIKE WINS!" : winner == 1 ? "THE OBTUSE WIN!" : "DRAW!";
    var c = winner == 0 ? 12 : winner == 1 ? 8 : 7;
    centre(s, 44, c);
    centre("ROUNDS: " + round_no, 56, 7);
    if (gs_t > 33) centre("PRESS SELECT", 66, frame() % 30 < 20 ? 10 : 6);
}
