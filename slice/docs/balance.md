# Balance, measured

Every number comes from `node tools/balance.mjs <level> --table --seeds 32`: 32 evenings per player on Proper, 16 for the other columns.
With 32 evenings a rate is exact to about 8 points either way, so 94 and 100 say the same thing. The players are the pilots in `src/sim/pilot.js`, not people.

Order inside a cell is ace / human / clumsy. *Leaves* is how often the skill goal and the funny goal are reached, over all aces and every human who won.
*Without* is an ace who never uses that verb: wins and, in brackets, hits.

| Level | Proper, wins % | Hits | Length | Chain | Who hits the human, % | Leaves, % | Crumbs | Gentle, human | Ferocious, ace / human | No acid | No goop | No vacuum | No longshot |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 rim | 100 / 100 / 100 | 0.0 / 0.4 / 1.1 | 147 s | 127 | runner 58, brute 33 | 97 / 33 | 27 | 100 | 100 / 100 | 100 (0.3) | 0 (6.8) | 100 (1.1) | 100 (0.0) |
| 2 parcel | 100 / 94 / 38 | 1.2 / 3.7 / 8.5 | 201 s | 112 | ram 29, bomb 16 | 45 / 34 | 44 | 100 | 81 / 19 | 94 (7.4) | 0 (7.5) | 94 (3.9) | 100 (2.3) |
| 3 airship | 100 / 100 / 34 | 0.2 / 3.6 / 6.8 | 135 s | 122 | airship 82, glider 7 | 67 / 25 | 33 | 100 | 100 / 75 | 6 (7.8) | 50 (5.1) | 100 (0.6) | 100 (0.4) |
| 4 roofs | 100 / 97 / 63 | 0.4 / 3.4 / 7.5 | 173 s | 132 | brute 35, glider 22 | 41 / 48 | 55 | 100 | 100 / 25 | 31 (8.4) | 0 (7.9) | 63 (6.6) | 100 (0.6) |
| 5 cellar | 100 / 97 / 47 | 0.6 / 3.6 / 8.4 | 159 s | 111 | brute 35, glider 29 | 46 / 59 | 45 | 100 | 100 / 63 | 50 (8.8) | 0 (8.0) | 100 (4.0) | 100 (0.8) |
| 6 tower | 100 / 100 / 38 | 0.7 / 3.5 / 6.5 | 137 s | 180 | tower 50, glider 27 | 59 / 47 | 37 | 100 | 100 / 50 | 50 (6.0) | 88 (4.1) | 100 (0.3) | 100 (0.6) |
| 7 music | 100 / 75 / 6 | 3.1 / 7.5 / 8.8 | 171 s | 60 | glider 31, runner 21 | 59 / 48 | 27 | 100 | 88 / 13 | 13 (9.1) | 0 (7.0) | 81 (8.3) | 100 (3.5) |
| 8 loom | 100 / 81 / 0 | 1.4 / 7.2 / 9.5 | 179 s | 110 | glider 24, brute 23 | 59 / 14 | 51 | 100 | 100 / 6 | 0 (9.1) | 0 (8.9) | 88 (5.6) | 100 (1.9) |
| 9 kite | 100 / 78 / 3 | 0.4 / 5.2 / 7.0 | 172 s | 59 | kite 72, glider 18 | 60 / 65 | 22 | 100 | 100 / 25 | 0 (7.4) | 100 (1.7) | 100 (0.6) | 100 (0.6) |
| 10 parade | 100 / 56 / 0 | 0.5 / 6.5 / 8.8 | 143 s | 60 | brute 45, glider 26 | 58 / 48 | 28 | 100 | 100 / 19 | 0 (8.0) | 0 (7.1) | 69 (5.9) | 100 (1.8) |
| 11 kitchen | 100 / 63 / 0 | 1.3 / 8.8 / 9.5 | 171 s | 95 | glider 26, brute 23 | 63 / 33 | 53 | 100 | 100 / 0 | 0 (7.4) | 0 (9.8) | 88 (4.8) | 100 (3.4) |
| 12 double | 100 / 63 / 0 | 0.2 / 6.3 / 6.7 | 151 s | 69 | double 75, glider 13 | 67 / 31 | 26 | 94 | 100 / 0 | 88 (5.3) | 100 (1.4) | 25 (7.0) | 100 (0.2) |

## Against the table in GAME.md, section 6

- **Proper** is inside it, except that the human wins 97 to 100 % instead of at most 95 % on roofs, cellar, airship and tower. Making them harder cost the clumsy player far more than the human, so they stay.
- **Gentle:** 100 % everywhere, 94 % on the last boss.
- **Ferocious** is softer for the ace than planned (81 to 100 % instead of 60 to 90 %) and harsh for the human (0 to 75 % after level 1). What separates the two is reaction time. The next step should be a person, not a number.
- **Verbs:** without acid, goop or vacuum an ace does clearly worse on most levels. Without the longshot he always wins, but takes about twice the hits on parcel, parade and kitchen, needs far longer on parcel, music and the kite, and misses the leaves for haulers, pipers and the kite. That is weaker than the contract asks.
- **No single verb does everything**, but goop is close: nobody gets through a normal evening without it.
- **Nobody hits too often:** no kind causes more than 40 % of the hits where the level is not about it. Brutes do in the parade, bosses do in their own levels. In level 1 there are too few hits to count.

## Rules that came out of measuring

- A stage holds 36 (`ROOM` in `script.js`). The next group waits outside. Before, whole groups were lost at the limit of 48, and nobody could read the picture.
- Big ones keep an elbow between them, a flock of gliders keeps 1.7 seconds between two dives.
- Whoever flies home does not hold up the next act. Apart from a boss walking in (2.6 s) and the pause between acts (3.4 s), the longest stretch without anybody to answer was under 3 s on every level except parcel (3.8 s) and kitchen (3.5 s), where the only ones on their way are gliders. Those can already be hit with the longshot.
- Up close the tower's stomp can always be stopped, and its bomb is ripe at the same distance at every difficulty. Aces took 2.3 hits there before and 0.7 now: most of those hits had no answer.
- A Return and the double's own goop bend after a boss that walks on.
- Pipers hear goop coming and step aside. The longshot is their answer.

## Snacks

Human wins on Proper with one snack, 24 evenings each, so differences under 15 points mean little. The pilot plays as always and does not build on a snack, which undersells honey, skewer, fizz and mint.

| Price | Nose | Goop | Belly |
|---|---|---|---|
| 60 | Twin Noodle: parade 54 to 75, music 71 to 88 | Old Honey: parade 54 to 75, music 71 to 96 | Rising Dough: parade 54 to 75 |
| 90 | Angry Fizz: no clear effect | Bouncy Dumpling: parade 54 to 88, music 71 to 100 | Cold Mint: no clear effect |
| 120 | Long Skewer: one hit less on music | Pulling Onion: parade 54 to 67, music 71 to 88 | Warm Soda: parade 54 to 79, music 71 to 83 |
| 160 | Pepper Puff: parade 54 to 67, music 71 to 79 | Popcorn: parade 54 to 79 | Clean Bib: parade 54 to 92, music 71 to 100 |

**Crumbs:** a level pays score / 2700 and 15 for each new leaf. Bought cheapest first, the first evening through all twelve levels pays for about eight snacks, and the pantry is empty by the end of the second.

## Midnight Feast

Human 3 to 12 minutes (8 to 24 courses, 8 evenings), ace 20 to 23 minutes (34 to 36 courses, 3 evenings). From course 21 on hearts come back only after every fourth course, from course 31 on not at all.

## Cost

One step of the rules with 48 foes takes 0.1 to 0.2 ms on average. `test/balance.test.mjs` fails above 1 ms.
