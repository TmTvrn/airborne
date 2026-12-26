# Balance, measured

Every number comes from `node tools/balance.mjs <level> --table --seeds 16 --first 2001`: 16 evenings per player on Proper, 8 for the other columns, on seeds nobody tuned on.
With 16 evenings a rate is exact to about 12 points either way, with 8 to about 17. The players are the pilots in `src/sim/pilot.js`, not people.

Order inside a cell is ace / human / clumsy. *Leaves* is how often the skill goal and the funny goal are reached, over all aces and every human who won.
*Without* is an ace who never uses that verb: wins and, in brackets, hits. *Chain* ends at 50.

| Level | Proper, wins % | Hits | Length | Chain | Who hits the human, % | Leaves, % | Crumbs | Gentle, human | Ferocious, ace / human | No acid | No goop | No vacuum | No longshot |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 rim | 100 / 100 / 100 | 0.0 / 0.3 / 0.8 | 140 s | 46 | runner 60, captain 40 | 97 / 78 | 34 | 100 | 100 / 100 | 100 (0.5) | 0 (6.0) | 100 (1.3) | 100 (0.0) |
| 2 parcel | 100 / 94 / 44 | 1.4 / 3.6 / 8.4 | 195 s | 49 | ram 44, bomb 18 | 65 / 29 | 54 | 100 | 100 / 50 | 88 (4.8) | 0 (8.1) | 100 (2.5) | 100 (3.9) |
| 3 airship | 100 / 75 / 6 | 1.2 / 4.8 / 7.9 | 130 s | 45 | airship 76, runner 8 | 57 / 32 | 38 | 100 | 75 / 0 | 50 (5.8) | 0 (7.0) | 100 (0.5) | 100 (0.8) |
| 4 roofs | 100 / 100 / 50 | 0.8 / 2.3 / 7.4 | 174 s | 50 | brute 25, glider 25 | 59 / 81 | 64 | 100 | 100 / 75 | 100 (2.0) | 0 (7.9) | 75 (6.1) | 100 (0.8) |
| 5 cellar | 100 / 94 / 56 | 1.1 / 4.4 / 7.8 | 167 s | 50 | brute 39, glider 23 | 52 / 26 | 56 | 100 | 75 / 0 | 100 (4.4) | 0 (6.0) | 100 (4.8) | 100 (0.8) |
| 6 tower | 100 / 75 / 0 | 2.3 / 5.4 / 7.6 | 128 s | 50 | tower 74, glider 14 | 39 / 79 | 38 | 100 | 50 / 13 | 88 (4.9) | 0 (6.3) | 100 (3.9) | 100 (2.8) |
| 7 music | 100 / 94 / 13 | 3.4 / 6.2 / 8.3 | 179 s | 44 | ram 34, glider 30 | 74 / 42 | 36 | 100 | 75 / 38 | 88 (4.1) | 0 (7.1) | 100 (6.5) | 100 (5.1) |
| 8 loom | 100 / 69 / 6 | 2.2 / 7.0 / 9.3 | 178 s | 50 | bomb 33, brute 22 | 56 / 26 | 59 | 100 | 100 / 0 | 63 (6.5) | 0 (8.5) | 88 (4.4) | 100 (2.4) |
| 9 kite | 100 / 56 / 6 | 1.7 / 6.2 / 7.1 | 151 s | 28 | kite 69, glider 17 | 64 / 56 | 28 | 100 | 100 / 50 | 38 (6.6) | 88 (4.8) | 100 (2.6) | 100 (2.4) |
| 10 parade | 100 / 56 / 0 | 1.4 / 6.1 / 8.9 | 149 s | 44 | brute 46, glider 26 | 48 / 72 | 44 | 100 | 88 / 0 | 88 (6.1) | 0 (6.0) | 100 (2.6) | 75 (4.8) |
| 11 kitchen | 100 / 44 / 0 | 2.0 / 9.4 / 10.9 | 184 s | 50 | brute 29, glider 29 | 70 / 57 | 77 | 100 | 88 / 0 | 38 (9.1) | 0 (9.9) | 100 (4.1) | 100 (3.9) |
| 12 double | 100 / 75 / 0 | 0.3 / 5.8 / 6.9 | 152 s | 35 | double 72, glider 16 | 57 / 43 | 34 | 100 | 100 / 38 | 100 (0.9) | 100 (2.3) | 0 (7.8) | 100 (0.4) |

## Against the table in GAME.md, section 6

- **Proper:** the ace always wins. The human is inside his range on parcel, airship, cellar, tower, loom and parade, and on the edge of it on kite (56, wanted 60), kitchen (44, wanted 45) and double (75, wanted 70). He is over it on roofs (100) and music (94). Twelve other evenings of music gave 75, so that one may be luck.
- **Clumsy** should win 30 % in the first two places and wins 6 on airship and none on tower. Gentle is meant for that player and was measured only with the human, who wins 100 % there.
- **Ferocious:** the ace should win 60 to 90 % and still wins 100 % on rim, parcel, roofs, loom, kite and double, and 50 % on tower. A level can have a `bite` of its own for this. More bite did not stop him on rim, roofs, kite and double (tried: 1.6 on rim, 1.35 on roofs and double, 1.3 on kite), so only rim and tower have one. The human wins nothing on airship, cellar, loom, parade and kitchen.
- **A second way:** without acid an ace wins 38 to 100 %. Without the longshot he wins 75 % on parade and always elsewhere, mostly with more hits.
- **Goop remains necessary:** without it only the kite and the double can be won. The double cannot be won without the vacuum.
- **Nobody hits too often**, with exceptions: rams cause 44 % of the hits on parcel, bosses most of them in their own levels. In level 1 there are too few hits to count.

## The side doors

Same seeds and columns. Snowball and Match Point changed after that and were measured again from seed 5001. Nobody has to win here to reach the end, so they are kinder than their place.

| Door | Proper, wins % | Hits | Length | Chain | Who hits the human, % | Leaves, % | Crumbs | Gentle, human | Ferocious, ace / human |
|---|---|---|---|---|---|---|---|---|---|
| 2 buffet | 100 / 100 / 100 | 1.3 / 1.6 / 1.4 | 168 s | 41 | glider 100 | 66 / 88 | 35 | 100 | 100 / 100 |
| 3 boing | 100 / 94 / 6 | 1.1 / 5.1 / 7.6 | 135 s | 20 | runner 37, captain 27 | 58 / 26 | 16 | 100 | 100 / 0 |
| 4 lights | 100 / 100 / 100 | 0.0 / 1.6 / 3.9 | 111 s | 35 | runner 36, glider 20 | 69 / 91 | 23 | 100 | 100 / 100 |
| 5 snowball | 100 / 94 / 31 | 1.0 / 3.4 / 6.8 | 140 s | 38 | packer 35, brute 26 | 3 / 6 | 23 | 100 | 88 / 38 |
| 7 fuse | 100 / 100 / 100 | 0.0 / 1.1 / 1.6 | 112 s | 33 | brute 47, glider 29 | 28 / 91 | 15 | 100 | 100 / 100 |
| 8 tennis | 100 / 100 / 94 | 0.0 / 1.1 / 3.3 | 194 s | 18 | double 47, glider 41 | 59 / 56 | 27 | 100 | 100 / 100 |
| 10 bless | 100 / 100 / 19 | 1.3 / 2.2 / 6.2 | 139 s | 32 | glider 89, brute 11 | 53 / 47 | 20 | 100 | 100 / 100 |
| 11 cake | 100 / 94 / 56 | 2.7 / 4.6 / 6.4 | 129 s | 32 | runner 66, glider 11 | 3 / 32 | 35 | 100 | 100 / 38 |

- **Too kind:** All You Can Eat, Lights Out, Pass It On and Match Point are won by everybody, on Ferocious as well. What is left to do there are the leaves. Ferocious hardly changes them, probably because it shortens warnings and these four are not about warnings.
- **Too hard for clumsy:** Boing (6 %) and Bless You (19 %) need a sense of time. Gentle was not measured with him.
- **Never touch him** (cake) is reached in 3 % and both leaves of Snowball in 3 and 6 %. Those are for people who come back.
- A leaf for smashes was dropped: whoever reacts late plays the most of them, so clumsy had 50 and the ace 20. Now it asks for short rallies.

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

All 12 snacks alone and all 66 pairs, played by the human on kitchen, loom, tower and parcel, 12 evenings each. Counted are hits per 150 seconds, because wins say little with so few evenings. Without a snack: 5.3 hits, 75 % won.

| | First sweep | After the change, other seeds |
|---|---|---|
| Strongest: Pepper Puff + Clean Bib | 1.9 | 5.0 |
| Angry Fizz + Clean Bib | 2.1 | 5.1 |
| Rising Dough + Clean Bib | 2.8 | 4.2 |
| Most useless: Long Skewer + Warm Soda | 6.1 | 5.4 |
| Long Skewer | 6.0 | 5.4 |
| Old Honey + Pulling Onion | 5.9 | 4.8 |
| No snack, on those other seeds | | 5.7 |

- **Clean Bib** was in all six of the strongest pairs, because any passenger at all paid for a hit. Now it takes a full Return.
- **Long Skewer** aims in 0.42 seconds and works up close. **Old Honey** makes warnings twice as long for whoever stands in it.
- The second column is 24 evenings, the middle ones without a change were not played again. The pilot plays as always and builds on nothing, so what a person gets out of a pair is not in these numbers.

**Crumbs:** two shoppers who always bought the cheapest snack owned 9 and 10 of twelve after the first evening through all levels and all twelve during the second.

## Midnight Feast

Measured on seeds 3001 and up after the last change.

| | Evenings | Courses, middle | Minutes, middle | Shortest and longest |
|---|---|---|---|---|
| Ace | 10 | 34 | 16 | 11 and 18 |
| Human | 12 | 25 | 12 | 4 and 17 |
| Clumsy | 12 | 10 | 4 | 3 and 5 |

The goal was 10 to 15 minutes for a good player. The clumsy one nearly always ends at course 10, the first guest of honor.

## Cost

One step of the rules with 48 foes takes 0.1 to 0.2 ms on average. `test/balance.test.mjs` fails above 1 ms.
