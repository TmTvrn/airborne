# Outside review of the stage

Watched as a Steam reviewer and as a stop-motion animator would: twelve levels with their bosses and the eight side doors, six frames each, busy and quiet, played by the human pilot (`node bench/reel.cjs out/reel rim,parcel human`). The sets, the puppets and the light hold up at any size. What broke the spell was nearly always **something that was not made of anything**. Worst first. Left is before, right is the game now. Pairs 2, 3, 4 and 6 are the same moment in both builds, the others are different moments.

| # | | What a stranger sees | What it is now | Before and after |
|---|---|---|---|---|
| 1 | Material | **Stains and the footprint are paper cut-outs** lying on the moss, flat green with a hard edge. | Both are part of the floor's own surface (`place/tracks.js`): the pile stays, there is a tide line, crust and stray drops, and lamps and shadows work on top. | ![](review-stage/1-stains.jpg) |
| 2 | Material | **Goop lands as lily pads**, round discs of one size. | A ragged blot with fingers and drops that got further. | ![](review-stage/2-blots.jpg) |
| 3 | Animation | **Goop in the air is bowling pins**, three balls on a string. | One drop that stretches along its flight, tail behind. | ![](review-stage/3-drops.jpg) |
| 4 | Material | **Every blow blows a perfect glass bubble.** Nothing else in this world is perfect. | A torn ring of thin film, redrawn twelve times a second like the puppets. | ![](review-stage/4-rings.jpg) |
| 5 | Light | **Storm puddles are turquoise stickers**, brighter than the warnings. | Dark water near you, pale sky far away, rain rings, no shadows floating on it. | ![](review-stage/5-water.jpg) |
| 6 | Humor | **Bless You, a level about sneezing, has no sneeze.** It borrows the blast of any other hit, and all dust everywhere is the same rice grain. | A bank of cotton wool rolls over the clearing with the wet part ahead of it. Dust everywhere is the same cotton wool, scraps are curled. | ![](review-stage/6-sneeze.jpg) |
| 7 | Readability | **Overlapping puddles show their rims through each other**, so nobody knows where goop ends. | They run together. Thick lips only where the puddle ends, a faint seam inside. | ![](review-stage/7-puddles.jpg) |
| 8 | Readability | **The double's loaded nose is a fried egg.** The most important warning of the finale is a flat yellow disc. | A lump of borrowed goop that turns and swells while it aims. | ![](review-stage/8-double.jpg) |
| 9 | Light | **Lights Out cuts holes into the picture.** Foes in the dark are pure black. | They keep a deep blue shape and their fur. Goop light still makes the difference. | ![](review-stage/9-dark.jpg) |
| 10 | Sound | **Boing asks for the beat and has none.** The ball bounces, the band is almost silent. | Every landing plays the next bar of a march, oom on the floor and pah on the way up, and the band steps back for it. Loudness of 60 seconds went from -20.1 to -17.3, effects now sit level with the warnings. Measured, not heard. | ![](review-stage/10-boing.jpg) (before) |

## Speed afterwards

Measured on a machine shared with other jobs (load 8 to 12 on four cores), so times are upper bounds; draws, triangles and shader counts are exact.

- First 90 seconds of all twelve levels, human pilot: at most 105 draws and 620 000 triangles, no shader compiled during play. Median 2.6 to 6 ms of script. The slow single frames moved about between runs and could not be told apart from the load.
- 48 foes, a boss and a Return at once (heart, 28 passes, the quicker time of each frame counts): 95 of 100 frames under **8.5 ms**, median 5.4. Fewer passes: glade 8.8, storm 9.4, lantern 8.3. **The goal of 8 ms is not proven**; it needs one run on a quiet machine: `node bench/speed.cjs crowd`. Before these changes the same crowd in heart took 11.5 ms (9 passes, similar load).
- What helped: shadows are drawn about forty times a second and wait while the puppets change their pose, calm foes in a crowd move their limbs in turns, no sound is made in advance during a crowd. At most 128 draws and 1.04 million triangles.
- Twelve level changes: geometries, shaders, nodes and listeners stay the same from the second round on.
