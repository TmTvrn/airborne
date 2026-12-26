// The pantry: twelve snacks on three shelves. Each one changes how a verb is played instead of adding percent.
// The rules ask `w.has(id)`. What each one does stands next to the verb it changes, in nose.js, belly.js and blows.js.
export const SNACKS = [
  { id: 'noodle', shelf: 'nose', name: 'Twin Noodle', line: 'Acid leaves both nostrils. Twice as wide, not quite as far.', price: 60 },
  { id: 'fizz', shelf: 'nose', name: 'Angry Fizz', line: 'Run completely dry and you burp. Everyone close by falls over, and half the acid is back.', price: 90 },
  { id: 'skewer', shelf: 'nose', name: 'Long Skewer', line: 'The longshot is quicker and goes straight through, up close as well. Two or more on one skewer cost no acid.', price: 120 },
  { id: 'pepper', shelf: 'nose', name: 'Pepper Puff', line: 'Whatever you swat out of the air flies back to whoever threw it.', price: 160 },
  { id: 'honey', shelf: 'paws', name: 'Old Honey', line: 'Puddles last twice as long. Small feet do not get out of them, big ones forget what they were aiming at.', price: 60 },
  { id: 'dumpling', shelf: 'paws', name: 'Bouncy Dumpling', line: 'Every goop ball bounces and bursts a second time.', price: 90 },
  { id: 'onion', shelf: 'paws', name: 'Pulling Onion', line: 'A splash drags small ones to its middle. The vacuum says thank you.', price: 120 },
  { id: 'popcorn', shelf: 'paws', name: 'Popcorn', line: 'A fully charged ball bursts into three more.', price: 160 },
  { id: 'dough', shelf: 'belly', name: 'Rising Dough', line: 'Two passengers are enough for a Return.', price: 60 },
  { id: 'mint', shelf: 'belly', name: 'Cold Mint', line: 'The vacuum swallows stones and nets too. They taste of acid.', price: 90 },
  { id: 'soda', shelf: 'belly', name: 'Warm Soda', line: 'Once in every act: a Return that knocks over twelve gives you a heart back.', price: 120 },
  { id: 'bib', shelf: 'belly', name: 'Clean Bib', line: 'With a Return ready, a hit costs you your passengers, not a heart.', price: 160 },
];
/** Two that were made for each other. Whoever has both gets something on top: w.combo(id). Everyone is told as { type: 'combo', id, name, line }. */
export const COMBOS = [
  { id: 'burps', of: ['noodle', 'fizz'], name: 'Stereo', line: 'The burp reaches all the way back, and the tank is full again.' },
  { id: 'pinball', of: ['skewer', 'dumpling'], name: 'Pinball', line: 'The longshot jumps on to three more.' },
  { id: 'spit', of: ['pepper', 'mint'], name: 'Return to Sender', line: 'Stones and nets you breathe in fly straight back, three for one.' },
  { id: 'flypaper', of: ['honey', 'onion'], name: 'Fly Paper', line: 'Puddles keep on pulling for as long as they last.' },
  { id: 'dumplings', of: ['popcorn', 'dumpling'], name: 'Popping Dumplings', line: 'The small balls bounce as well. All of them.' },
  { id: 'fireworks', of: ['popcorn', 'soda'], name: 'Fireworks', line: 'A Return bursts into six more balls.' },
  { id: 'revenge', of: ['dough', 'bib'], name: 'Hard Feelings', line: 'Passengers you lose to a hit jump straight at whoever did it.' },
];
export const SHELVES = [
  { id: 'nose', name: 'For the nose' },
  { id: 'paws', name: 'For the goop' },
  { id: 'belly', name: 'For the belly' },
];
