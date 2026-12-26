# Balance, measured

The wide table comes from `node tools/balance.mjs <level> --table --seeds 16 --first 40001`: 16 evenings per player on Proper and Ferocious, 8 for the other columns, on seeds nobody tuned on.
With 16 evenings a rate is exact to about 12 points either way, with 8 to about 17. The players are the pilots in `src/sim/pilot.js`, not people.

Order inside a cell is ace / human / clumsy. *Leaves* is how often the skill goal and the funny goal are reached, over all aces and every human who won.
*Without* is an ace who never uses that verb: wins and, in brackets, hits. *Chain* ends at 50. All rates here are single attempts from the start.

| Level | Proper, wins % | Hits | Length | Chain | Who hits the human, % | Leaves, % | Crumbs | Gentle, human | Ferocious, ace / human | No acid | No goop | No vacuum | No longshot |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 rim | 100 / 100 / 100 | 0.0 / 0.1 / 0.6 | 140 s | 50 | runner 100 | 100 / 38 | 40 | 100 | 94 / 6 | 100 (0.4) | 0 (7.1) | 100 (0.4) | 100 (0.1) |
| 2 parcel | 100 / 100 / 31 | 1.3 / 4.7 / 9.1 | 188 s | 50 | ram 41, bomb 19 | 41 / 25 | 65 | 100 | 81 / 0 | 100 (4.3) | 0 (9.0) | 100 (3.9) | 100 (3.0) |
| 3 airship | 100 / 94 / 38 | 0.2 / 3.7 / 7.2 | 110 s | 50 | airship 71, glider 17 | 68 / 61 | 41 | 100 | 69 / 6 | 100 (3.4) | 0 (6.6) | 100 (0.5) | 100 (0.6) |
| 4 roofs | 100 / 94 / 44 | 0.7 / 4.9 / 8.0 | 169 s | 50 | glider 30, brute 22 | 71 / 77 | 72 | 100 | 94 / 38 | 100 (2.4) | 0 (8.0) | 100 (3.4) | 100 (0.8) |
| 5 cellar | 100 / 94 / 56 | 1.6 / 3.9 / 7.1 | 162 s | 50 | brute 56, glider 23 | 48 / 32 | 67 | 100 | 75 / 38 | 100 (3.6) | 0 (6.0) | 88 (3.9) | 100 (1.5) |
| 6 tower | 100 / 94 / 50 | 3.6 / 5.4 / 7.2 | 128 s | 50 | tower 68, glider 24 | 29 / 71 | 43 | 100 | 100 / 0 | 63 (6.3) | 88 (6.6) | 100 (5.3) | 100 (2.4) |
| 7 music | 100 / 100 / 13 | 3.1 / 5.9 / 8.8 | 169 s | 50 | glider 60, runner 13 | 63 / 59 | 51 | 100 | 88 / 25 | 100 (3.3) | 0 (8.0) | 100 (5.9) | 100 (5.8) |
| 8 loom | 100 / 88 / 6 | 2.4 / 6.5 / 9.2 | 165 s | 50 | glider 37, bomb 24 | 77 / 37 | 66 | 100 | 100 / 0 | 50 (7.3) | 0 (9.0) | 100 (4.5) | 100 (2.3) |
| 9 kite | 100 / 94 / 19 | 1.8 / 5.3 / 7.1 | 145 s | 30 | kite 55, glider 33 | 48 / 45 | 28 | 100 | 75 / 0 | 25 (7.5) | 100 (2.9) | 100 (2.5) | 100 (1.8) |
| 10 parade | 100 / 94 / 6 | 1.8 / 6.5 / 9.3 | 144 s | 50 | brute 39, glider 32 | 42 / 87 | 53 | 100 | 100 / 0 | 100 (4.0) | 0 (6.3) | 100 (3.5) | 100 (4.3) |
| 11 kitchen | 100 / 56 / 0 | 2.3 / 9.4 / 11.3 | 166 s | 50 | glider 35, brute 26 | 64 / 84 | 93 | 100 | 88 / 0 | 63 (9.6) | 0 (9.5) | 100 (3.5) | 100 (3.6) |
| 12 double | 100 / 44 / 6 | 0.8 / 7.0 / 7.1 | 129 s | 39 | double 83, runner 9 | 70 / 48 | 34 | 100 | 94 / 13 | 100 (0.9) | 100 (3.1) | 0 (7.6) | 100 (0.1) |

## The curve

How often the human wins one attempt from the start on Proper. 40 evenings a level, seeds 20001, 30001 and 40001 and up, so exact to about 8 points.

```
rim       100 %  ##################################################  wanted 100
parcel    100 %  ##################################################  wanted 95
airship    98 %  #################################################   wanted 88
roofs      95 %  ###############################################     wanted 92
cellar     95 %  ###############################################     wanted 86
tower      85 %  ##########################################          wanted 80
music      93 %  ##############################################      wanted 84
loom       85 %  ##########################################          wanted 76
kite       90 %  #############################################       wanted 68
parade     90 %  #############################################       wanted 72
kitchen    65 %  ################################                    wanted 62
double     60 %  ##############################                      wanted 52
```

It falls from 100 to 60 without a cliff, and it is still flatter than wanted: the middle is up to 22 points too easy (kite, then parade).
More pressure there costs the clumsy player first, and he has priority. The breath after a boss shows after the tower, not after the airship and the kite.
`press` in `levels.js` moves a level on this curve, `pace` its length.

## Within four attempts

Nobody plays one attempt. This is `--tries`: whoever loses goes on from the last checkpoint, at most four attempts in all, without gifts. 16 evenings, seeds 40001 and up.

| Level | Gentle, human / clumsy | Proper, human / clumsy | Ferocious, ace / human |
|---|---|---|---|
| 1 rim | 100 / 100 | 100 / 100 | 100 / 75 |
| 2 parcel | 100 / 100 | 100 / 100 | 100 / 100 |
| 3 airship | 100 / 100 | 100 / 94 | 100 / 100 |
| 4 roofs | 100 / 100 | 100 / 100 | 100 / 100 |
| 5 cellar | 100 / 100 | 100 / 88 | 100 / 100 |
| 6 tower | 100 / 100 | 100 / 100 | 100 / 75 |
| 7 music | 100 / 100 | 100 / 88 | 100 / 100 |
| 8 loom | 100 / 100 | 100 / 88 | 100 / 100 |
| 9 kite | 100 / 100 | 100 / 100 | 100 / 94 |
| 10 parade | 100 / 100 | 100 / 75 | 100 / 100 |
| 11 kitchen | 100 / 100 | 100 / 69 | 100 / 94 |
| 12 double | 100 / 94 | 100 / 63 | 100 / 94 |

The aim for clumsy on Proper was 30 % per attempt on the first six levels (31 to 100 here, 13 to 75 in earlier samples of the same size, airship lowest and softened since) and 60 % within four attempts later (63 to 100).
`--walls` shows which act stops somebody who starts it with full hearts. Before this pass the last acts of music, parade and kitchen and two phases of the double let 8 to 33 % of clumsy players through.

## Ferocious

Five hearts. Not more people: `swap` sends six runners home and a flock of gliders with a helper (`plot`) instead. Bosses attack three times in a row, squads feint, and nobody gives hearts back in front of a boss.
To keep the ace alive and the human busy, single warnings are long (1.7 times), pauses after a hit are long, and more things have to be done at the same time. 32 evenings, seeds 40001 and up. Wanted: ace 65 to 90, human 5 to 35.

| Level | Ace, wins % (hits) | Human, wins % (hits) |
|---|---|---|
| 1 rim | 97 (3.1) | 6 (6.1) |
| 2 parcel | 91 (4.8) | 0 (6.5) |
| 3 airship | 75 (3.4) | 9 (4.9) |
| 4 roofs | 97 (4.3) | 25 (6.1) |
| 5 cellar | 75 (5.0) | 47 (6.0) |
| 6 tower | 100 (2.3) | 0 (5.0) |
| 7 music | 78 (5.6) | 34 (6.3) |
| 8 loom | 97 (4.7) | 13 (6.8) |
| 9 kite | 84 (3.3) | 3 (4.9) |
| 10 parade | 91 (3.8) | 0 (6.8) |
| 11 kitchen | 91 (5.5) | 0 (7.3) |
| 12 double | 97 (2.3) | 6 (4.9) |

Not there yet: the ace is over 90 on rim, parcel, roofs, tower, loom, parade, kitchen and double. The human is under 5 on parcel, tower, kite, parade and kitchen, and over 35 on cellar.
The two pilots are only a few hits apart, so more `bite` on those levels takes the human to zero before it troubles the ace.

## Close by

Share of all time spent by foes closer than 22, human on Proper, `near` in `--curve`. It was about 9 % on ordinary levels before.

rim 10 % · parcel 10 % · airship 35 % · roofs 15 % · cellar 14 % · tower 33 % · music 16 % · loom 15 % · kite 24 % · parade 20 % · kitchen 18 % · double 49 %

Reasons to let them come: goop bursts wider close by, deeds under your nose are worth half as much again, five in one breath fill the tank. Every second squad forms up at 16, and brutes, packers and netters stop closer.

## The side doors

Same columns, 16 evenings, seeds 40001 and up. Nobody has to win here to reach the end, so they are kinder than their place. Within four attempts everybody wins nearly always (clumsy lowest: 75 % on Bless You, Gentle).

| Door | Proper, wins % | Hits | Length | Chain | Who hits the human, % | Leaves, % | Crumbs | Gentle, human | Ferocious, ace / human |
|---|---|---|---|---|---|---|---|---|---|
| 2 buffet | 100 / 100 / 100 | 2.0 / 3.1 / 3.1 | 161 s | 45 | glider 90, digger 4 | 63 / 25 | 64 | 100 | 100 / 100 |
| 3 boing | 100 / 94 / 63 | 1.1 / 4.0 / 7.0 | 133 s | 18 | runner 34, roof 20 | 61 / 84 | 17 | 100 | 100 / 69 |
| 4 lights | 100 / 94 / 38 | 0.9 / 4.3 / 7.4 | 111 s | 44 | brute 35, glider 31 | 35 / 58 | 30 | 100 | 100 / 81 |
| 5 snowball | 100 / 94 / 69 | 0.1 / 3.1 / 6.0 | 144 s | 45 | packer 51, brute 39 | 13 / 19 | 26 | 100 | 100 / 88 |
| 7 fuse | 100 / 100 / 100 | 0.1 / 2.1 / 2.8 | 107 s | 48 | runner 59, brute 29 | 28 / 66 | 19 | 100 | 100 / 100 |
| 8 tennis | 100 / 100 / 94 | 0.3 / 2.9 / 3.8 | 176 s | 17 | double 89, runner 6 | 47 / 34 | 26 | 100 | 100 / 75 |
| 10 bless | 100 / 100 / 31 | 2.1 / 2.9 / 5.9 | 135 s | 30 | glider 91, brute 7 | 56 / 41 | 22 | 100 | 100 / 100 |
| 11 cake | 100 / 100 / 100 | 1.6 / 2.3 / 3.9 | 127 s | 40 | runner 54, glider 24 | 13 / 28 | 39 | 100 | 100 / 94 |

- **The last acts have teeth**, in hits more than in defeats. The human now loses 3.1 hearts at the buffet (1.6 before), 4.3 in Lights Out (1.6), 2.1 in Pass It On (1.1) and 2.9 in Match Point (1.1). Buffet and Pass It On are still won by everybody.
- **Match Point** takes 176 seconds, it was 194.
- **Never touch him** (cake) is reached by 13 to 15 % of good runs, the Snowball leaves by about 13 to 24 %. They were 3 to 6 %.
- **Ferocious** still changes little behind the doors: an ace always wins. They have no plan of their own there.
- A leaf for smashes was dropped: whoever reacts late plays the most of them. Now it asks for short rallies.

## The chain

- The first two or three links with a new verb jump, the same verb again gives a half, a third, a quarter. A Return, a parcel shot before it lands and a save at the last moment jump further.
- Five times (`stage` 5) leaks away by itself, faster the higher it is. When time runs out the chain falls one stage instead of ending. A hit ends it.
- Over a level an ace averages 2.5 to 3.9 times and a human 2 to 3.2. In the evenings looked at one by one, five times lasted from no time at all to 41 seconds in total.

## Rules that came out of measuring

- A stage holds 36 (`ROOM` in `script.js`). The next group waits outside. Before, whole groups were lost at the limit of 48, and nobody could read the picture.
- Groups spread over the whole width (`spot()` in `script.js`). `--field` prints who stands where. How much of it is close by is a section above.
- Big ones keep an elbow between them, a flock of gliders keeps 1.7 seconds between two dives.
- Whoever flies home does not hold up the next act.
- A Return and the double's own goop bend after a boss that walks on.
- Pipers hear goop coming and step aside. The longshot is their answer.
- Shorter warnings do not make Ferocious good: they hurt the human and the ace alike. Things that have to be done at the same time tell them apart.
- One heart before the end everybody aims longer. That catches runs that would tip over, on every difficulty.

## Snacks

Measured before the last pass over the curve and not repeated since.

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

Measured on seeds 3001 and up, the middle values from the last sample.

| | Evenings | Courses, middle | Minutes, middle | Shortest and longest |
|---|---|---|---|---|
| Ace | 7 | 23 | 11 | 10 and 12 |
| Human | 10 | 22 | 10 | 5 and 11 |
| Clumsy | 6 | 13 | 6 | 5 and 10 |

The goal was 10 to 15 minutes for a good player. From course 21 on they fight as on Ferocious, and that now ends ace and human within a few courses of each other: the feast no longer rewards an ace with a longer evening.

## Cost

One step of the rules with 48 foes takes 0.1 to 0.2 ms on average. `test/balance.test.mjs` fails above 1 ms.
