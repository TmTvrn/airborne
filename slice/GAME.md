# Airborne: the whole game

`PLAN.md` made the slice. This page makes the game. It wins where the two disagree. Director: Claude.

**Promise:** you are a huge, greedy, slightly ashamed anteater-thing in the home of a tiny furious people, and it is the most fun you ever had being unwelcome.

**Shape:** 12 levels in 4 places, a boss at the end of each place, upgrades between levels, three difficulties, an endless mode, a daily run. A first playthrough takes about an hour, getting every leaf several. PC and Steam Deck, mouse and keyboard or controller. One offline build, later in a desktop shell.

**Settled by the owner, do not touch:** camera, wide cone, clearing and bridges, the cast and its colors, purple surroundings, the intruder with windows in its nose, bomb carriers, handmade look with real materials. Phones and accessibility audits are out of scope.

## 1 · What makes it fun

Every second asks one question: **which of my four verbs, and on whom first?**

| Verb | Good at | Bad at | Costs |
|---|---|---|---|
| **Acid** · left mouse | cutting seeds, gliders, swatting shots | armor, range | runs dry |
| **Goop** · right mouse or Space, hold and let go | crowds, armor, slowing ground. The closer it bursts, the wider | flyers, takes a second | time |
| **Vacuum** · F | small ones up close, stripping leaf roofs, refilling. Five in one breath fill the tank | everything big, you cannot shoot | risk |
| **Longshot** · Shift, hold and let go | carriers and pipers far away, parcels above a crowd, a captain before his whistle | anything close | a quarter of the acid, reload |

**The belly** ties them together. Everybody you swallow sits in the belly, up to six, in their own color. The next **fully charged** goop ball with three or more in the belly becomes the **Return**: all of them fly out in one enormous ball, burst, bounce on across the clearing and knock over whoever they hit. Nobody dies in this game: whoever is hit is splattered, falls over, shakes a fist and runs or flaps home.

**The chain** rewards using everything. Each foe dealt with inside 2.5 seconds adds one link. A different verb than last time adds two. Score = points × (1 + chain / 10), at most ×5. Being hit ends the chain. Whoever is dealt with close by (inside 18) counts half as much again.

**Fair:** every hit is announced for at least 0.9 seconds by a shape on the ground or body, a word at the edge and a sound. Never two undodgeable hits inside 0.8 seconds. Everything that can hurt can be stopped by at least two verbs. No hit from outside the picture. With one heart left everybody aims longer, and a boss that has hit you stops to admire it: that is when it is open.

## 2 · Who arrives

Existing: floater, runner, captain, glider, brute, packer, dragon (basket or bomb), hauler with ram. New, one per place, each a **team player** that changes what you must do first:

| Kind | Who | Rule | Answer | Color |
|---|---|---|---|---|
| `roof` | Four runners under one giant leaf, marching in step, knees knocking | acid runs off the leaf. HP 10 as one body, size 3 | vacuum rips the leaf away (0.7 s of pull, `strip`), then four runners stand there exposed. Or one full goop | leaf `#e9e2c0` pale underside, green feet |
| `digger` | A mole-ish little engineer with a spoon | travels under ground as a moving mound, cannot be hit by acid or longshot. Comes up at distance 13, looks about for 1.1 s, throws dirt that hurts | goop on the mound flips it out. Vacuum when it is up | silver gray `#c3c7dc` |
| `piper` | A long-necked musician who stays far back and plays | while it plays, everybody within 16 is 35 percent faster and shielded once (`ward`) | longshot. Or endure | ice blue `#bfe6ff` |
| `netter` | Two on a flying loom, dropping a net | wind 1.6 s, then a net flies at your nose: **plugged** 3 s, no acid and no vacuum, a full goop blows it out at once | swat the net with acid, shoot the loom | plum red-violet is taken by the room, so mint `#7ff0c0` |

**Bosses.** Three phases each, a health bar with a name, a joke per phase, checkpoints at every phase.

| Kind | Level | Idea |
|---|---|---|
| `airship` · *The Good Ship Enough* | 3 | A floating village on seven seed-balloons. Phase 1: pop balloons with longshots and acid while it drops parties. Phase 2: it sinks, opens its flaps and shoots broadsides, flap by flap: hit open flaps. Phase 3: the crew throws furniture overboard to stay up. Vacuum the crew, Return them |
| `tower` · *Everyone on Top* | 6 | Brutes, packers and gliders stacked under one enormous bomb, walking at you and leaning. Goop the lowest storey when it lifts a foot, it tips and loses a storey. The bomb sits on the last one and swells |
| `kite` · *The Long Argument* | 9 | A patchwork dragon of seven sewn segments flown by seven crews who disagree. Swoops along marked lanes. Each segment has a stitched knot that glows before it attacks. Cut knots in any order, the body gets shorter, faster and angrier |
| `double` · *You, But Better* | 12 | They have built a wooden puppet of YOU and drive it from inside. It has your nose. It shoots goop (step on nothing: swallow its goop ball with the vacuum and send it back), breathes in your small splats, longshots with a clear glint. Phase 3: its hide falls off and the whole crew paddles naked machinery |

A boss is one foe with `boss: true`, plus parts in `e.parts: [{ id, p: Vector3 (world), r, hp, max, open: 0..1, dead }]` that shots hit first. Bodies draw parts from that list.

## 3 · The twelve levels

About 2.5 to 3.5 minutes each. Every level has **one idea**, taught safely in its first 25 seconds, twisted in the middle and tested at the end. No two levels open the same way.

| # | id | Name | Place | The idea |
|---|---|---|---|---|
| 1 | `rim` | Wipe Your Feet | glade | Acid on seeds, goop on squads, first gulp. Almost cannot be lost |
| 2 | `parcel` | Special Delivery | glade | Longshot: haulers and what happens if you let one through |
| 3 | `airship` | The Good Ship Enough | glade | Boss |
| 4 | `roofs` | Please Take Our Leaf | lantern | Leaf roofs, the vacuum as a tool, first Return |
| 5 | `cellar` | Something Under the Rug | lantern | Diggers, watching ground and sky at once |
| 6 | `tower` | Everyone on Top | lantern | Boss |
| 7 | `music` | Shut the Band Up | storm | Pipers in the back rows, wind gusts that push seeds, goop and gliders sideways |
| 8 | `loom` | A Stitch in Time | storm | Netters, playing without a nose for three seconds |
| 9 | `kite` | The Long Argument | storm | Boss |
| 10 | `parade` | Nobody Told the Brutes | heart | A parade: all heavies in formation, teams protecting each other |
| 11 | `kitchen` | The Last Clean Plate | heart | Everything, in short sharp courses with a menu card before each |
| 12 | `double` | You, But Better | heart | Boss, and the ending |

**Endless** · *Midnight Feast*: courses made from a budget that grows, a boss every tenth course, pick one of three snacks after every second course. **Daily**: the same with the day as seed.

**Places**, all one purple family, dark near and pale far, told apart by light, weather and what hangs there: `glade` (as it is), `lantern` (blue-violet night, hundreds of lanterns, fireflies), `storm` (cold gray-mauve, leaves flying, bridges swaying, distant flashes), `heart` (warm wine and rose gold, inside the oldest tree, honey light).

**Story**, five wordless picture cards with one line each: it smells something wonderful · it follows its nose · they sound the alarm · they build a better monster · the ending. What smelled so good was a cake for the smallest one's birthday. The intruder, stuffed and ashamed, sneezes everybody out, the cake survives, and there is one more plate.

## 4 · Growing

**Leaves:** every level has three: finish it, one skill goal, one funny goal. **Crumbs:** score turns into crumbs. **The pantry:** crumbs buy snacks, three shelves with four each, and two of the bought ones can be packed for a level (three after place 3). Snacks change how you play instead of adding percent: `src/sim/kit.js`.

**Difficulty**, changeable at any time: *Gentle* (8 hearts, slower warnings), *Proper* (6 hearts), *Ferocious* (5 hearts, faster, with a plan: wings instead of crowds, feints, bosses that strike three times. Not more people). Same leaves everywhere, a little crown for Ferocious.

**Losing** costs nothing but the attempt: again at once, or from the last checkpoint with the score of that checkpoint. After the second defeat in one place the game offers one small gift (a heart, a full belly, longer warnings). It says so, and it can be refused. Never on Ferocious or in the feast.

## 5 · Contracts

```js
makeWorld({ seed, level, kit, mode, endless, from, defeats, gift })  // defeats: how often this checkpoint was lost before · gift: the accepted w.gift.id · level: id from sim/levels.js · kit: [snack ids] · mode: 'gentle'|'proper'|'ferocious' · from: checkpoint act
LEVELS = [{ id, n, name, place, line, idea, boss?, wind?, acts: [{ name, menu?, list: [[second, what, how many, options?]] }], goals: [{ id, text, test(stats, w) }] }]
w.level   the level          w.mode    w.kit    w.maxHealth
w.belly   { list: [kind, ...], max: 6, ready: list.length >= 3 }
w.chain   { n, t (1..0 time left), verb }      w.score      w.crumbs (at the end)
w.boss    null | { foe, name, phase, phases, hp, max }
w.gift    null | { id: 'heart'|'belly'|'patience', line, taken }. taken false: an offer, there as soon as w.state is 'lost'. How the shell uses it: src/sim/gift.js
w.nose.thin  how wide goop bursts at the distance you aim at, 1.15 close to .7 far. A preview of the splash multiplies by it
w.wind    { x, z } now, w.gust 0..1 (announced 1 s ahead)     w.plug  seconds left with a plugged nose
w.stats   { eaten, splat, hits, sniped, intercepts, returned, bestChain, swatted, stripped, time, verbs: { acid, goop, vacuum, longshot, return, bomb } }
new foe fields: ward (0|1), parts, boss, phase, up (digger 0..1), roof (0..1 leaf still on)
events added: chain, feast (belly just became ready), return, passenger, strip, digup, flip, tune, ward, net, plug, unplug, gust, bossIn, phase, partGone, bossDown, checkpoint, goal,
              gift { id, line } at the start of an evening with one, gloat { foe } a boss admires its hit, cornered on the last heart, awe { foe } a small one stops and looks up,
              headless a squad lost its captain before the whistle, passed a parcel flew by, brave { foe } a volunteer with a lit fuse, bonus id 'mouthful'
level fields: press, bite  how hard Gentle and Proper, Ferocious press · swap, flock, plot, stout  the plan on Ferocious, see levels.js and script.js
```

`gone` now carries `by` and means *splattered*, and `src/fx` shows them leaving.

**Shell** (`src/app/`): `campaign.js` (pure, tested): progress, leaves, crumbs, pantry, settings, migration of old saves. `save.js`: localStorage with a second copy, a broken save never breaks the start. `pad.js`: controller. `src/main.js` only wires. Screens: title, map, level card with snacks, pantry, play, pause, settings, how to play, results, story card, credits.

**Rules never import view code. View code never changes the world.** All randomness in the rules comes from the seed. No picture or sound files: everything is made in code, and the build stays one offline file.

**Speed:** 60 frames on a laptop's built-in graphics at 1080p. Full stage under 150 draws, 1.1 million triangles, 100 MB textures. No single frame over 20 ms after loading: warm everything up while a menu is on screen.

## 6 · Balance is measured

`node tools/balance.mjs [level] [mode]` plays every level without a screen with three pilots, at least six seeds each: **ace** (quick, exact), **human** (0.28 s reaction, aim error, forgets one threat in eight, looks at one thing at a time), **clumsy** (0.5 s, twice the error). It prints wins, hits, length, chain, verbs used. `--tries` plays like people do, up to four attempts from the last checkpoint. The numbers to reach on *Proper*, per attempt from the start unless it says otherwise:

| | Ace | Human | Clumsy |
|---|---|---|---|
| Level 1 | 100 % | 100 % | 85 %+ |
| Levels 2 to 6 | 90 %+ | falling gently from 95 to 80 % | 30 %+, nearly always within four attempts |
| Levels 7 to 12 | 90 %+ | on to about 50 %, a little easier after every boss | 60 %+ within four attempts |

*Gentle*: human 95 %+ everywhere. *Ferocious*: ace 65 to 90 %, human 5 to 35 %. What is reached stands in `docs/balance.md`. From place 2 on, an ace who never uses one of the four verbs has to do clearly worse. Hits spread over kinds: no kind causes more than 40 percent of all hits in a level that is not about it.
