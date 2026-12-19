# Spike Wars

A turn-based artillery game for the Arcade on an iPod running
[PodBox](https://github.com/anthonyfletcher/podbox). Spike and Team Spike
take on The Obtuse, a CPU team, on an island that every explosion carves
up. Craters below sea level flood.

## Playing it

- **On the iPod:** download `spikewars.pbg` from the latest
  [release](https://github.com/anthonyfletcher/podbox-game-spike-wars/releases),
  copy it into the iPod's `Games` folder, eject, and choose **Arcade** on
  the main menu.
- **In a browser:** <https://anthonyfletcher.github.io/podbox-game-spike-wars/>,
  with the keys or a phone's touch wheel.

| | |
|---|---|
| Wheel | aim |
| Prev, Next | walk |
| Play | jump; twice quickly for a back-flip |
| Select | hold to charge, let go to fire |
| Menu | choose a weapon (hold it for the pause menu) |

The difficulty and the number of Tris a team are on the title screen and
in the pause menu's Settings.

## Changing it

The game is the `spikewars` folder. Open it in the
[Arcade IDE](https://anthonyfletcher.github.io/podbox/ide/) in Chrome or
Edge with **Cart > Open folder**; it saves back into the folder. Every push
builds `spikewars.pbg` (the **Actions** tab, under **Artifacts**) and puts
the web page up to date. Push a tag -- `git tag v2 && git push --tags` --
to attach the `.pbg` to a release of that name.

`SPEC.md` is the game's design: the rules, the numbers and how it keeps
inside an iPod's time. The weapon sprites are drawn by
`python tools/make_sheet.py spikewars/sheet.png`, so change them there
rather than in `sheet.png`.

`auto.sh` builds a copy with the CPU playing both teams and runs it in
`pbgvm`, for long unattended runs. It uses the SDK in `.podbox`, fetched
as `CLAUDE.md` describes:

```sh
sh auto.sh /tmp/sw 3 9000 --units 2>units.txt
```

The [Arcade manual](https://github.com/anthonyfletcher/podbox/blob/master/arcade/manual/README.md)
covers the language and every function. With
[Claude Code](https://claude.com/claude-code), the Arcade skill in
`.claude/skills/podbox-arcade` is loaded when you ask for help with the
game.
