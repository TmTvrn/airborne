# One moment per level

Every level has one moment no other level has. The second is when it happens to an ace on Proper, five evenings (seeds 2 to 6), measured from the start of the level. A person arrives a little later.
Each was looked at in real frames in the full game. What the frames could not show yet is in the last column.

| Level | Moment | Second | What happens | Open in the picture |
|---|---|---|---|---|
| 1 rim | Nobody followed him | 63 to 64 | A captain marches off alone, his crowd stands somewhere else. The first pincer from two sides | |
| 2 parcel | Wrong address | 78 to 82 | More than thirty stand in one line across the whole field, while haulers come in above. The best Return of the evening | |
| 3 airship | Sit down | 72 to 86 | The ship drops onto its own crew and sits there. Comes back about every 15 seconds | |
| 4 roofs | Sudden weather | 102 to 108 | A gust rips the roofs off a whole ring at once. Six at once on two evenings of five, three on a third, one on the other two: an ace has often shot the rest already | |
| 5 cellar | The floor gives way | 75 to 81 | Eight big ones sink into the holes together: no attack, no armor | They stand only knee-deep |
| 6 tower | Three volunteers | 82 to 93 | The tower loses its third storey, and everybody on the ground stops to gasp | Nobody has a gasping pose |
| 7 music | An evening of flute | 81 to 85 | A concert on the whole field: the audience stands in rows and listens until you stop the piper | |
| 8 loom | The great net | 110 to 118 | A net as wide as a house. Pop it on its way and it comes down on the knitters | |
| 9 kite | They all agree | 76 to 108 | Seven crews agree for once and fly low through a row of their own people. Four of five evenings: whoever shoots the nose quickly enough stops it | |
| 10 parade | They have not seen you | 48 to 51 | The parade marches past and looks ahead. The first shot is yours, and it insults them | |
| 11 kitchen | The dessert trolley | 139 to 146 | Six golden runners cross from both sides while the last course is served | They are not golden yet and look like anybody else |
| 12 double | The deepest breath | 116 to 142 | It breathes in and cannot stop, grows to twice its size, and one full ball ends the evening | |

`w.act` and the events `sitdown`, `leafstorm`, `cavein`, `gasp`, `gold`, `insulted` and `lastBreath` mark them for sound and camera.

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
