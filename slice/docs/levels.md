# One moment per level

Every level has one moment no other level has. The second is when it happens to an ace on Proper, five evenings (seeds 2 to 6), measured from the start of the level. A person arrives a little later.
Each was looked at in real frames in the full game. What the frames could not show yet is in the last column.

| Level | Moment | Second | What happens | Open in the picture |
|---|---|---|---|---|
| 1 rim | Nobody followed him | 63 | A captain marches off alone, his crowd stands somewhere else. The first pincer from two sides | |
| 2 parcel | Wrong address | 78 to 82 | More than thirty stand in one line across the whole field, while haulers come in above. The best Return of the evening | |
| 3 airship | Sit down | 63 to 78 | The ship drops onto its own crew and sits there. Comes back about every 15 seconds | |
| 4 roofs | Sudden weather | 102 to 108 | A gust rips the roofs off a whole ring at once. Six at once on two evenings of five, three on a third, one on the other two: an ace has often shot the rest already | |
| 5 cellar | The floor gives way | 75 to 81 | Eight big ones sink into the holes together: no attack, no armor | They stand only knee-deep |
| 6 tower | Three volunteers | 82 to 93 | The tower loses its third storey, and everybody on the ground stops to gasp | Nobody has a gasping pose |
| 7 music | An evening of flute | 75 to 85 | A concert on the whole field: the audience stands in rows and listens until you stop the piper | |
| 8 loom | The great net | 110 to 118 | A net as wide as a house. Pop it on its way and it comes down on the knitters | |
| 9 kite | They all agree | 76 to 108 | Seven crews agree for once and fly low through a row of their own people. On all five evenings it took four of them along | |
| 10 parade | They have not seen you | 48 to 51 | The parade marches past and looks ahead. The first shot is yours, and it insults them | |
| 11 kitchen | The dessert trolley | 129 to 134 | Six golden runners cross from both sides while the last course is served | They are not golden yet and look like anybody else |
| 12 double | The deepest breath | 102 to 121 | It breathes in and cannot stop, grows to twice its size, and one full ball ends the evening | |

`w.act` and the events `sitdown`, `leafstorm`, `cavein`, `gasp`, `gold`, `insulted` and `lastBreath` mark them for sound and camera.

## Reasons to look up, and to let them come

- **Passing parcels:** in parcel, roofs, cellar, music, loom, parade and kitchen a Hauler crosses high above a crowd that is waiting in line. Left alone it hurts nobody. Shot down with the longshot at the right moment it lands on all of them.
- **Captains:** snipe one before his whistle and his squad huddles, dazed for 3.4 seconds. One goop ball then has all of them.
- **Steep drops:** floaters that come down close to you, for the vacuum and for wide goop.
- **Second squads** form up right under your nose, at 16 instead of 21.

## Ferocious, level by level

The same evening with another plan. In most squads (`swap`) six runners stay at home and gliders come instead, with helpers in turn (`plot`). Bosses attack three times in a row, every attack announced.

| Level | Helpers | Level | Helpers |
|---|---|---|---|
| rim | piper, two gliders | music | digger |
| parcel | piper, packer, wind | loom | piper |
| airship | piper, wind, two gliders | kite | piper, digger, two gliders |
| roofs | piper, packer, wind | parade | digger |
| cellar | digger | kitchen | piper |
| tower | nobody, but three gliders | double | piper, digger, two gliders |

## Behind the side doors

Eight evenings that change a rule instead of a number. They are in `src/sim/doors.js`, each rule is one file in `src/sim/twists/`, and nobody needs them to reach the end.
*Trap* is what goes wrong when you are greedy, *trick* is what a good player finds out.

| Door | Opens after | The rule | Trap | Trick |
|---|---|---|---|---|
| **All You Can Eat** `buffet` | parcel | Only the vacuum works. Six sizes, from runner to hauler: what you eat decides what fits next | The pink ones are hot, and coughing leaves you without a nose for 1.3 s. A hit costs a size as well as a heart | The draught holds up whoever does not fit yet, so nobody big can aim while you look at him. In the last act only straight ahead, and rams not at all |
| **Boing** `boing` | airship | One huge ball hops wherever you point. Whoever it flattens makes it fatter, an empty bounce makes it thinner, and gone is a heart | Looking at a glider while it lands: it hops where you look | Press goop as it lands and the next hop is twice as wide. You can swat in the air time |
| **Lights Out** `lights` | roofs | Only goop glows. In the dark nobody can be aimed at, and they are quicker. In the last act the light comes on, and goes out again | Shooting at giggles | Light surprises them for 1.5 s. A ball you hold is a lantern |
| **Snowball** `snowball` | cellar | Runners roll into a ball that picks up every small one in its way | It is closer than it looks, and eating it takes time | From 14 on it rolls over brutes, rams and roofs. Goop decides where it goes. Two that meet are one |
| **Pass It On** `fuse` | music | Everybody has a bomb. Goop sweeps, one drop lights, three matches. In the last act volunteers light themselves and run at you | A bang closer than 12 is yours too | Seven in one chain give a match back, sixteen all of them. Whatever is shot out of the sky goes off for nothing |
| **Match Point** `tennis` | loom | The double plays tennis: breathe the ball in, send it back where it is not. Three sets | Every exchange is quicker, and later a stone comes with it, in the last set one before and one after | It watches your nose while you hold the ball. Point left, let go right. A ball caught at the last moment is a smash |
| **Bless You** `bless` | parade | Hold to breathe everybody in, let go to sneeze. Stones hang in the draught and fly back | Too late, and it goes off by itself and costs a heart. Crowds tickle, so it comes sooner than last time | The last fifth takes everything along, all round |
| **Mind the Smallest One** `cake` | kitchen | Somebody small carries the cake across the battle. Nothing of yours may touch him | He stops to look at things. A Return does not | Next to him nobody fights. In the last act he walks up to you |

## Midnight Feast

Ten courses are one round, always in the same rhythm: two light dishes, a chef's surprise, three that mean it, another surprise, a heavy one, the dessert trolley, a guest of honor.
There are twelve dishes, each a small scene (a soufflé that collapses, a salad tossed by the wind, a roast that marches past). None comes twice in a round before all others have been on the table.
Once the second round means it there are two dishes on one plate. A surprise is a scene from behind a side door with its rule, for one course. Match Point stays at home.
From course 21 on they fight as on Ferocious. From course 26 on nobody gives hearts back and after every second course one is gone for good: last orders.

Seven pairs of snacks do something together (`COMBOS` in `src/sim/kit.js`), and every snack is in at least one of them.

## Who does what to whom

`node tools/balance.mjs all --pairs` counts it. Over 72 evenings (human and clumsy, three seeds, all levels) 60 of the 78 pairs of kinds happened.

| How | Who | To whom |
|---|---|---|
| Lands on them | parcel of a hauler, load of a dragon, toolbox of a glider | whoever is below |
| Net comes down early | netter | whoever is below, no attack until they are out |
| Falls over backwards | brute, ram | the row behind |
| Leaf on the head | roof | the nearest neighbour, who then sees nothing |
| Trips, or sinks into the hole | digger | everybody around, big ones deepest |
| Spilled lunch | packer | small ones stop to eat |
| Rides along | floater | on brute, packer, ram and roof |
| Music | piper | everybody who hears it |

Not seen: floater with runner, captain, glider and hauler · captain with runner and roof · glider with hauler and ram · ram with packer, hauler, dragon, digger and netter · hauler with roof, digger and netter · digger with roof and piper.
A captain does lead runners, but that is a plan and not a mishap.
