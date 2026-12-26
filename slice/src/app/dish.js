// What is on the menu today. The same for everybody: the day decides, nobody else is asked.
import { seedOf } from './campaign.js';

const HOW = ['Lukewarm', 'Twice-Baked', 'Reluctant', 'Hand-Thrown', 'Slightly Singed', 'Grandmother’s', 'Upside-Down', 'Furious', 'Badly Hidden', 'Yesterday’s'];
const WHAT = ['Brute', 'Gliders', 'Runner Crumble', 'Digger Pie', 'Hauler', 'Piper Soup', 'Captain', 'Umbrella Salad', 'Dragon', 'Wool Dumplings'];
const WITH = ['in Its Own Excuses', 'on Toast', 'with Regrets', 'under a Napkin', 'and Shouting', 'with One Shoe', 'in Goop Sauce', 'for the Whole Family', 'à la Doormat', 'and No Dessert'];

export function dishOf(day) {
  let s = seedOf(day);
  const pick = (list) => { s = Math.imul(s ^ (s >>> 15), 2246822519) >>> 0; return list[(s >>> 8) % list.length]; };
  return `${pick(HOW)} ${pick(WHAT)} ${pick(WITH)}`;
}
