// A string between the scenes and whoever makes the noise. The two are built by different hands and never meet,
// so a scene says what happens and the sound listens, if there is any.
//   { type: 'prepare' | 'play', id }   { type: 'cue', cue: [second, sound, how] }   { type: 'skip' }   { type: 'end' }
const ears = new Set();
export const tell = (e) => { for (const f of ears) f(e); };
export function listen(f) { ears.add(f); return () => ears.delete(f); }
