// The pantry: twelve snacks on three shelves. Each one changes how a verb is played instead of adding percent.
// The rules ask `w.has(id)`. What each one does stands next to the verb it changes, in nose.js, belly.js and blows.js.
export const SNACKS = [
  { id: 'noodle', shelf: 'nose', name: 'Twin Noodle', line: 'Acid leaves both nostrils. Twice as wide, not quite as far.', price: 60 },
  { id: 'fizz', shelf: 'nose', name: 'Angry Fizz', line: 'Run completely dry and you burp. Everyone close by falls over, and half the acid is back.', price: 90 },
  { id: 'skewer', shelf: 'nose', name: 'Long Skewer', line: 'The longshot goes straight through. Two or more on one skewer cost no acid.', price: 120 },
  { id: 'pepper', shelf: 'nose', name: 'Pepper Puff', line: 'Whatever you swat out of the air flies back to whoever threw it.', price: 160 },
  { id: 'dumpling', shelf: 'paws', name: 'Bouncy Dumpling', line: 'Every goop ball bounces and bursts a second time.', price: 60 },
  { id: 'honey', shelf: 'paws', name: 'Old Honey', line: 'Puddles last twice as long, and small feet do not get out of them.', price: 90 },
  { id: 'onion', shelf: 'paws', name: 'Pulling Onion', line: 'A splash drags small ones to its middle. The vacuum says thank you.', price: 120 },
  { id: 'popcorn', shelf: 'paws', name: 'Popcorn', line: 'A fully charged ball bursts into three more.', price: 160 },
  { id: 'dough', shelf: 'belly', name: 'Rising Dough', line: 'Two passengers are enough for a Return.', price: 60 },
  { id: 'mint', shelf: 'belly', name: 'Cold Mint', line: 'The vacuum swallows stones and nets too. They taste of acid.', price: 90 },
  { id: 'bib', shelf: 'belly', name: 'Clean Bib', line: 'With somebody in the belly, a hit costs you your passengers, not a heart.', price: 120 },
  { id: 'soda', shelf: 'belly', name: 'Warm Soda', line: 'Once in every act: a Return that knocks over twelve gives you a heart back.', price: 160 },
];
export const SHELVES = [
  { id: 'nose', name: 'For the nose' },
  { id: 'paws', name: 'For the goop' },
  { id: 'belly', name: 'For the belly' },
];
