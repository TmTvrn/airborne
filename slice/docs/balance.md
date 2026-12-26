# Balance, measured

Every number comes from `node tools/balance.mjs <level> --table --seeds 16 --first 501`: 16 evenings per player on Proper, 8 for the other columns, on seeds nobody tuned on.
With 16 evenings a rate is exact to about 12 points either way, with 8 to about 17. The players are the pilots in `src/sim/pilot.js`, not people.

Order inside a cell is ace / human / clumsy. *Leaves* is how often the skill goal and the funny goal are reached, over all aces and every human who won.
*Without* is an ace who never uses that verb: wins and, in brackets, hits. *Chain* ends at 50.

| Level | Proper, wins % | Hits | Length | Chain | Who hits the human, % | Leaves, % | Crumbs | Gentle, human | Ferocious, ace / human | No acid | No goop | No vacuum | No longshot |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 rim | 100 / 100 / 100 | 0.1 / 0.3 / 0.9 | 141 s | 46 | brute 75, runner 25 | 100 / 84 | 36 | 100 | 100 / 100 | 100 (0.1) | 0 (6.0) | 100 (1.0) | 100 (0.0) |
| 2 parcel | 100 / 100 / 38 | 1.6 / 4.1 / 8.3 | 194 s | 50 | ram 47, bomb 20 | 53 / 25 | 56 | 100 | 100 / 38 | 75 (5.8) | 0 (7.9) | 100 (2.6) | 100 (3.5) |
| 3 airship | 100 / 75 / 6 | 1.0 / 5.2 / 7.6 | 138 s | 48 | airship 81, runner 6 | 57 / 36 | 41 | 100 | 75 / 0 | 75 (5.0) | 0 (6.9) | 100 (0.5) | 100 (1.1) |
| 4 roofs | 100 / 94 / 63 | 0.9 / 3.4 / 7.1 | 176 s | 50 | brute 31, glider 31 | 77 / 81 | 59 | 100 | 100 / 50 | 100 (2.5) | 0 (9.1) | 88 (6.0) | 100 (1.1) |
| 5 cellar | 100 / 94 / 31 | 1.7 / 4.4 / 7.7 | 166 s | 50 | brute 36, glider 27 | 42 / 39 | 55 | 100 | 75 / 0 | 100 (5.1) | 0 (6.0) | 100 (5.1) | 100 (1.1) |
| 6 tower | 100 / 50 / 19 | 2.9 / 6.4 / 7.2 | 130 s | 49 | tower 71, glider 19 | 33 / 79 | 37 | 100 | 50 / 13 | 50 (5.6) | 0 (6.3) | 100 (4.5) | 100 (2.4) |
| 7 music | 100 / 81 / 25 | 2.8 / 6.3 / 8.1 | 178 s | 41 | ram 29, runner 29 | 72 / 52 | 37 | 100 | 88 / 13 | 88 (3.6) | 0 (7.0) | 100 (6.9) | 100 (4.4) |
| 8 loom | 100 / 81 / 0 | 2.2 / 6.6 / 9.5 | 181 s | 50 | glider 28, brute 26 | 72 / 10 | 61 | 100 | 50 / 0 | 50 (7.3) | 0 (8.3) | 100 (3.5) | 100 (2.5) |
| 9 kite | 100 / 63 / 0 | 1.8 / 6.3 / 6.9 | 159 s | 29 | kite 67, glider 21 | 54 / 50 | 28 | 100 | 100 / 38 | 38 (6.6) | 100 (4.1) | 100 (2.4) | 100 (2.0) |
| 10 parade | 100 / 81 / 6 | 1.3 / 5.5 / 8.8 | 153 s | 50 | glider 40, brute 34 | 66 / 90 | 45 | 100 | 75 / 0 | 75 (4.9) | 0 (6.4) | 100 (2.4) | 100 (2.5) |
| 11 kitchen | 100 / 63 / 0 | 2.4 / 8.8 / 10.8 | 180 s | 50 | brute 26, glider 24 | 65 / 73 | 78 | 100 | 100 / 0 | 63 (8.6) | 0 (10.0) | 100 (3.1) | 100 (3.6) |
| 12 double | 100 / 63 / 0 | 0.3 / 5.9 / 6.7 | 152 s | 34 | double 68, runner 19 | 62 / 27 | 32 | 100 | 100 / 63 | 100 (0.4) | 88 (3.0) | 13 (7.5) | 100 (0.1) |

## Against the table in GAME.md, section 6

- **Proper:** the ace always wins. The human wins 50 to 94 % from level 3 on and 100 % on the first two.
- **Clumsy** wins 0 to 6 % on airship, loom, kite, parade, kitchen and double. Gentle is meant for that player and was measured only with the human, who wins 100 % there.
- **Ferocious** does not hold its range. The ace should win 60 to 90 % and wins 100 % on rim, parcel, roofs, kite, double and kitchen, but only 50 % on loom and tower. The human wins nothing on airship, cellar, loom, parade and kitchen. A fifth heart would help him, but four are in the contract.
- **A second way:** without acid an ace now wins 38 to 100 % everywhere. Before, airship, kite, loom, parade and kitchen gave him 0 to 6 %. Without the longshot he still always wins, mostly with more hits.
- **Goop remains necessary:** without it only the kite and the double can be won.
- **Nobody hits too often**, with exceptions: rams cause 47 % of the hits on parcel, bosses most of them in their own levels. In level 1 there are too few hits to count.

## The chain

- The first two or three links with a new verb jump, the same verb again gives a half, a third, a quarter. A Return, a parcel shot before it lands and a save at the last moment jump further.
- Five times (`stage` 5) leaks away by itself, faster the higher it is. When time runs out the chain falls one stage instead of ending. A hit ends it.
- Over a level an ace averages 2.5 to 3.9 times and a human 2 to 3.2. In the evenings looked at one by one, five times lasted from no time at all to 41 seconds in total.

## Rules that came out of measuring

- A stage holds 36 (`ROOM` in `script.js`). The next group waits outside. Before, whole groups were lost at the limit of 48, and nobody could read the picture.
- Groups spread over the whole width (`spot()` in `script.js`). `--field` prints who stands where. Closer than 22 there is still only about 15 % of the time spent.
- Big ones keep an elbow between them, a flock of gliders keeps 1.7 seconds between two dives.
- Whoever flies home does not hold up the next act.
- A Return and the double's own goop bend after a boss that walks on.
- Pipers hear goop coming and step aside. The longshot is their answer.
- Ferocious feints, mixes teams and shoots twice instead of sending more. With warnings as short as on Proper an ace won 25 % of cellar, tower and parade, so they are a tenth longer.

## Snacks

Human wins on Proper with one snack, 12 evenings each, so differences under 25 points mean little. Without a snack: tower 50, kitchen 67. The pilot plays as always and does not build on a snack, which undersells honey, skewer, fizz and mint.

| Price | Nose | Goop | Belly |
|---|---|---|---|
| 60 | Twin Noodle: tower 100, kitchen 92 | Old Honey: 67, 58 | Rising Dough: 58, 67 |
| 90 | Angry Fizz: 50, 58 | Bouncy Dumpling: 83, 100 | Cold Mint: 58, 58 |
| 120 | Long Skewer: 58, 83 | Pulling Onion: 58, 83 | Warm Soda: 67, 92 |
| 160 | Pepper Puff: 67, 75 | Popcorn: 83, 92 | Clean Bib: 100, 100 |

Twin Noodle costs the least and helps about as much as Clean Bib. That is worth a look.

**Crumbs:** two shoppers who always bought the cheapest snack owned 9 and 10 of twelve after the first evening through all levels and all twelve during the second.

## Midnight Feast

Human 7 to 19 minutes (16 to 31 courses, 6 evenings), ace 12 and 25 minutes (25 and 38 courses, 2 evenings). From course 21 on hearts come back only after every fourth course, from course 31 on not at all.

## Cost

One step of the rules with 48 foes takes 0.1 to 0.2 ms on average. `test/balance.test.mjs` fails above 1 ms.
