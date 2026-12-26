// The flow of the whole game: which screen is open, which world is running, and what happens in between.
// Screens are a stack. The rules know nothing about it.
import { LEVELS } from '../sim/levels.js';
import { PLACES } from '../place/moods.js';
import { KIND } from '../core/config.js';
import { SNACKS } from '../sim/kit.js';
import { ACTORS, WARMUP } from '../actors/index.js';
import { makePilot, makeWorld } from '../sim/world.js';
import { makeDarkroom } from '../ui/darkroom.js';
import { makeVitrine } from '../ui/vitrine.js';
import { leaf } from '../ui/parts.js';
import { remark } from '../ui/remarks.js';
import * as campaign from './campaign.js';
import { advice } from './advice.js';
import { deedOf, earned, steam } from './deeds.js';
import { ending, overture, wanted } from './films.js';
import { makeFalls } from './falls.js';
import { makeHighlight } from './highlight.js';
import { missed, reminder, standing } from './goals.js';
import { makePractice } from './practice.js';
import { screen, shell } from './shell.js';
import { makeStreak } from './streak.js';
import { count, noGuests } from './tally.js';

const MILDER = { ferocious: 'proper', proper: 'gentle' }; // offered after being carried out twice
const HELD = ['help', 'cabinet', 'photo']; // screens that want to know what is held, not only what was pressed
const OWN = ['cabinet', 'photo']; // screens that draw a picture of their own instead of the clearing
const MOMENT = 1 / 12; // how far a photographer lets the evening go on at a time: one pose of the puppets
const IRIS = 0.8; // seconds after a film in which the clearing still gets its time, so that the iris opens behind the results
const LINGER = { won: 2.1, lost: 1.5 }; // seconds to enjoy or regret it before the results come

export function makeGame({ root, view, sound, save, makeUi, quality, input: hands, pad, ask, still }) {
  let state = save.load(), world = makeWorld({ seed: 1 }), stack = [], run = null, over = 0, pilot = null, after = null, told = null;
  // The practice corner borrows the stage. The evening it interrupted waits here: { world, run, stack }.
  let practice = null, aside = null;
  const streak = makeStreak(), falls = makeFalls();
  const top = () => stack.at(-1), playing = () => top() === 'play';
  const place = view.scene.userData.place;
  // The clearing is rearranged behind a picture, a moment after the picture has settled.
  let move = null, nights = 0, held = null;
  const moveTo = (id) => { move = { id, wait: 0.45 }; };
  // Behind every full picture the view sews one costume per drawing. Fast machines sew several, and whoever is in a hurry gets the rest at once.
  let chores = WARMUP.length + Object.keys(ACTORS).length + 4;
  function sew(time = 9) { for (const from = performance.now(); chores > 0 && world.state === 'title' && performance.now() - from < time; chores--) view.draw(world, 0); }
  const noise = (what) => sound.on({ type: 'ui', what }, world);

  function keep(next, what) {
    if (next === state) return false;
    state = next; save.write(state); hear(); ui.refresh(what);
    return true;
  }
  const hear = () => { const { master, music, effects, muted } = state.settings; sound.volumes?.({ master: muted ? 0 : master, music, effects }); };

  function show(next, data) {
    stack = next;
    hands.release();
    document.body.classList.toggle('playing', playing());
    ui.show(stack, data);
    sound.on({ type: 'screen', name: top(), place: world.level?.place, boss: !!world.level?.boss }, world);
  }
  const open = (name, data) => show([...stack, name], data);

  /** Shows whichever of these films is wanted, one after the other, then goes on. Without any it goes on at once. */
  function films(ids, then) {
    const [id, ...rest] = wanted(state, ids, view.scene.has);
    if (!id) return then();
    keep(campaign.watched(state, id)); show(['film'], id); view.scene.play(id, { onEnd: () => films(rest, then) });
  }
  /** Sews what an evening is going to show, while its card covers the clearing. */
  const rehearse = (id) => { const l = campaign.eveningOf(id); for (const film of wanted(state, [...overture(id), ...ending(l, true), ...ending(l, false)], view.scene.has)) view.scene.prepare(film); };
  const premiere = (id, opts) => films(overture(id), () => play(id, opts));

  /** Starts a level at once. opts: { kit, mode, seed, from (a saved checkpoint or an act), endless, day, gift } */
  function play(id, opts = {}) {
    const feast = !!(opts.endless || opts.day), seed = opts.seed ?? (opts.day ? campaign.seedOf(opts.day) : (Number(ask.get('seed')) || Date.now()) >>> 0);
    const asked = { seed, level: id ?? 'rim', kit: opts.kit ?? state.packed, mode: opts.mode ?? state.mode, endless: feast, from: opts.from ?? 0, gift: opts.gift ?? null };
    sound.wake(); bank();
    if (!still) sew(Infinity);
    world = makeWorld({ ...asked, defeats: feast ? 0 : falls.at(asked.level, asked.from) });
    world.start();
    run = { id: asked.level, asked, highlight: makeHighlight(), day: opts.day ?? null, feast, first: opts.first ?? opts.from ?? 0, mark: null, open: [], blame: {}, guests: noGuests(), since: structuredClone(world.stats), score: world.score };
    // Some goals are earned on the way ("eat 15"), others can only be lost ("no more than one hit").
    run.limits = feast ? [] : world.level.goals.filter((g, i) => i && g.test(world.stats, world));
    run.open = feast ? [] : world.level.goals.filter((g, i) => i && !campaign.record(state, asked.level).leaves[i] && !g.test(world.stats, world));
    over = nights = 0; move = null;
    show(['play']);
  }

  /** The evening so far, for the statistics. `state` is how it ended. */
  const evening = (how) => ({ stats: { ...world.stats, time: world.t }, since: run.since, blame: run.blame, guests: run.guests, state: how, score: world.score - run.score, health: world.health, courses: world.act, feast: run.feast });
  /** Whatever was done counts, even when somebody walks out in the middle. Once per evening. */
  function bank(how = 'left') {
    if (!run || run.banked || world.t < 3) return;
    run.banked = true; keep({ ...state, tally: count(state.tally, evening(how)) });
  }
  /** What trophies are measured by. During an evening its numbers are already part of it. */
  const moment = (how = '') => ({ state, tally: run && !run.banked && !practice ? count(state.tally, evening('left')) : state.tally, evening: how, daily: !!run?.day, streak: streak.used, practice: !!practice?.finished });
  function applaud(how) {
    const ids = earned(moment(how)); if (!ids.length) return;
    keep(campaign.award(state, ids)); noise('leaf');
    ui.deeds(ids.map(deedOf)); for (const id of ids) shell.deed(steam(id));
  }

  /** The level is over: progress first, then the picture of it. */
  function settle() {
    const { stats, level } = world, won = world.state === 'won', { feast, id } = run, courses = world.course ?? world.act + 1;
    const base = { won, score: world.score, crumbs: world.crumbs || Math.floor(world.score / 150), mode: world.mode };
    const { state: next, gain } = feast ? campaign.finishFeast(state, { ...base, courses, day: run.day }) : campaign.finish(state, { ...base, id, goals: level.goals.map((g) => world.goals.includes(g.id)) });
    if (won) falls.won();
    // The rules offer a parcel as soon as they were told of one defeat. Whether it was the same place both times is known here.
    const back = run.mark?.act ? run.mark : run.first, often = won || feast ? 0 : falls.lost(id, back), gift = often > 1 && world.gift && !world.gift.taken ? world.gift : null;
    bank(world.state); keep({ ...(feast ? next : campaign.approach(next, id, stats)), tally: state.tally }); applaud(world.state);
    after = { next: campaign.nextOf(id), story: gain.story };
    const words = remark({ won, boss: !!level.boss, mode: world.mode, health: world.health, feast, courses, stats }, (world.t * 7.13) % 1);
    if (gift) run.gift = { id: gift.id, from: back };
    const card = { won, feast, level, stats, gain, courses, score: world.score, leaves: campaign.record(state, id).leaves, next: after.next, mark: won || !run.mark?.act ? null : { name: level.acts[run.mark.act]?.name }, remark: words, moment: run.highlight.best, lost: won || feast ? '' : verdict(), gentler: falls.row > 1 && MILDER[world.mode], gift,
      missing: feast ? [] : level.goals.map((g) => (world.goals.includes(g.id) ? '' : missed(g, stats))) };
    films(feast ? [] : ending(level, won), () => show(['play', 'results'], card));
  }
  /** How far it went, whose fault it was and what helps. The useful sentences after a defeat. */
  function verdict() {
    const { acts } = world.level;
    return [`Got as far as “${acts[world.act]?.name}”, ${world.act + 1} of ${acts.length}.`, advice(run.blame)].filter(Boolean);
  }
  /** Once more, from the start or wherever `more` says. A gift lasts for one attempt, so it is not taken along. */
  const retry = (more) => play(run.id, { ...run.asked, seed: undefined, gift: null, from: run.first, first: run.first, ...more });
  const again = () => retry({ day: run.day });
  function branch(id, jump = true) { bank(); applaud(); world = makeWorld({ seed: 1 }); run = null; show(['map'], { id, jump }); }

  const go = {
    // title
    start() { if (campaign.isNew(state)) { rehearse('rim'); tell('smell', () => premiere('rim')); } else branch(); },
    title() { bank(); show(['title']); },
    /** Straight into the next unfinished level. Whoever has been through finds what is still open, with its card. */
    carry() { const { id, kind } = campaign.wish(state); if (kind === 'on') return premiere(id); branch(kind === 'feast' ? undefined : id); if (kind === 'feast') go.feast(); else go.look(id); },
    branch: () => branch(),
    shelf: () => open('shelf'), cabinet: () => open('cabinet'),
    /** A picture of the story once more, from the shelf. */
    recall(id) { const from = stack; told = () => show(from); show([...from, 'story'], id); },
    help: () => open('help'), settings: () => open('settings'), credits: () => open('credits'), quit: shell.quit,
    // map and card
    look(id) { if (campaign.isOpen(state, id)) { open('card', { id }); moveTo(campaign.eveningOf(id).place); rehearse(id); } else noise('no'); },
    feast() { if (campaign.feastOpen(state)) open('card', { id: 'feast' }); else noise('no'); },
    daily() { if (campaign.feastOpen(state)) open('card', { id: 'daily' }); else noise('no'); },
    pantry: () => open('pantry'),
    begin({ id }) { if (id === 'daily') play('rim', { day: campaign.dayOf(new Date()), mode: 'proper', kit: [] }); else if (id === 'feast') play('rim', { endless: true }); else premiere(id); },
    /** Enough of the film. */
    skip: () => view.scene.skip(),
    mode: (id) => keep(campaign.setMode(state, id)),
    pack: (id) => keep(campaign.pack(state, id)),
    snack(id) {
      if (!state.owned.includes(id)) { const bought = campaign.buy(state, id); if (keep(bought, 'bought')) noise('buy'); else noise('no'); } else go.pack(id);
    },
    // during and after a level
    resume: () => show(['play']),
    /** From the pause card or the instructions, and back to where it came from. */
    practice() {
      aside = { world, run, stack, data: held }; run = null; streak.on({ type: 'start' }); sound.wake(); if (!still) sew(Infinity);
      practice = makePractice({ level: aside.run ? world.level.id : 'rim', kit: [] }); world = practice.world; world.start(); over = 0; show(['play']);
    },
    photo: () => open('photo', null),
    album: (picture) => { noise('leaf'); return shell.album(picture); },
    /** The evening goes on by one pose, and this really happens. False when there is nothing left to go on with. */
    moment() {
      if (world.state !== 'play') return false;
      hands.release(); for (let i = 0; i < 5 && world.state === 'play'; i++) step(MOMENT / 5);
      view.draw(world, MOMENT); return world.state === 'play';
    },
    /** The key for it opens and closes the card. */
    toggle() { if (top() === 'pause') { noise('back'); go.resume(); } else go.pause(); },
    pause(on = true) { if (practice && on) return leave(); if (on && playing() && world.state === 'play') open('pause', held = { title: run.feast ? 'Midnight Feast' : world.level.rule ? `${world.level.name}. ${world.level.rule}` : `${world.level.name} · ${world.level.acts[world.act].name}`, mark: !!run.mark?.act }); else if (!on && top() === 'pause') go.resume(); },
    after: {
      next() { if (after.story) tell(after.story, () => (after.next ? branch(after.next.id) : show(['title', 'credits']))); else if (after.next) { branch(after.next.id); go.look(after.next.id); } else branch(run.id); },
      again,
      /** The same evening with fewer elbows, from the last quiet moment if there was one. */
      gentler() { const mode = MILDER[run.asked.mode]; go.mode(mode); retry({ mode, from: run.mark?.act ? run.mark : run.first }); },
      mark: () => retry({ from: run.mark }),
      /** The parcel on the doorstep. */
      gift() { if (run.gift) retry({ from: run.gift.from, gift: run.gift.id }); }, branch: () => branch(run.feast ? undefined : run.id),
    },
    take(id) { (world.pick ?? world.take)?.call(world, id); noise('buy'); show(['play']); },
    /** One thing understood. Without an id everything may be explained once more. */
    learn(id) { state = campaign.learn(state, id); save.write(state); if (!id) ui.refresh(); },
    told() { const then = told; told = null; then?.(); },
    // settings
    set(name, value) { keep(campaign.setSetting(state, name, value)); if (name === 'fullscreen') screen.set(value); if (name === 'quality') quality.apply(); if (name === 'master' || name === 'effects') noise('count'); },
    bind: (action, slot, code) => keep(campaign.bind(state, action, slot, code)),
    unbind: () => keep(campaign.setSetting(state, 'keys', campaign.KEYS)),
    /** Everything is unlearned, and nobody has ever been here. */
    forget() { run = null; keep(campaign.restart(state)); world = makeWorld({ seed: 1 }); show(['title']); },
    mute() { keep(campaign.setSetting(state, 'muted', !state.settings.muted)); if (!sound.volumes) sound.toggle(); const words = state.settings.muted ? 'Sound off' : 'Sound on'; if (playing()) ui.say(words, 0.8); else ui.note(words); },
    back() {
      if (top() === 'title') return;
      if (top() === 'map') return go.title();
      if (top() === 'pause') return go.resume();
      if (top() === 'results') return go.after.branch();
      if (top() === 'offer') return;
      show(stack.slice(0, -1));
    },
  };
  /** Out of the practice corner. The stage is given back as it was left. */
  function leave() {
    practice = null; ({ world, run, stack } = aside); held = aside.data; aside = null;
    if (run) pass({ type: 'restore' }, true);
    show(stack, top() === 'pause' ? held : undefined);
  }
  function tell(id, then) { told = then; keep(campaign.see(state, id)); world = makeWorld({ seed: 1 }); show(['story'], id); }
  // The window knows best: it remembers by itself, and F11 works everywhere.
  const fullscreen = (on) => keep(campaign.setSetting(state, 'fullscreen', on));
  screen.watch(fullscreen);
  /** For the pause card: what is still open and what is safe. */
  function goals() {
    if (!run || run.feast) return '';
    const had = campaign.record(state, run.id).leaves, far = (g) => standing(g, world.stats)?.text ?? '';
    return world.level.goals.map((g, i) => {
      const fits = i > 0 && g.test(world.stats, world), limit = run.limits.includes(g);
      return `<li class="${!had[i] && limit && !fits ? 'off' : ''}">${leaf(had[i] || (fits && !limit))}<span>${g.text}${had[i] ? '' : ` <small>${far(g)}</small>`}</span></li>`;
    }).join('');
  }
  const ui = makeUi({ root, go, state: () => state, sound: noise, goals, moment, vitrine: () => makeVitrine(view), darkroom: () => makeDarkroom(view), reminder: () => (run && !run.feast ? reminder(world.level.goals.filter((g, i) => i && !campaign.record(state, run.id).leaves[i]), world.stats) : ''), coach: () => practice?.line ?? null });

  /** Who came and how they went, for the cabinet. Somebody swallowed is not sent home as well. */
  function greet(e) {
    const list = { arrive: 'met', bossIn: 'met', gone: 'sent', bossDown: 'sent', gulp: e.goop ? null : 'ate' }[e.type], kind = e.foe?.kind;
    if (list && kind && !(e.type === 'arrive' && e.foe.boss)) run.guests[list][kind] = (run.guests[list][kind] ?? 0) + 1;
  }
  function pass(e, see) {
    streak.on(e); practice?.on(e); if (run) { run.highlight.on(e, world); greet(e); }
    // Everybody who draws starts afresh with the stage that comes back. The play screen reads the rest from the world.
    if (e.type === 'restore') { for (const x of [view, place, sound]) x.on({ type: 'start' }, world); return; }
    if (e.type === 'checkpoint') run.mark = structuredClone(world.saved);
    if (e.type === 'ouch') { pad.rumble(0.8, 0.4, 180); if (!run) return ui.on(e, world); const who = KIND[e.by?.kind]?.name; if (who) run.blame[who] = (run.blame[who] ?? 0) + 1; }
    if (e.type === 'boom') pad.rumble(0.5, 0.2, 140);
    if (e.type === 'return') pad.rumble(0.3, 0.7, 220);
    if (e.type === 'won' || e.type === 'lost') over = LINGER[e.type];
    for (const x of see || e.type === 'start' ? [view, place, ui, sound] : [ui]) x.on(e, world);
  }
  let look = 0, asked = null, iris = 0;
  /** Three snacks between two courses. Meanwhile the feast moves on, it wanders through the whole tree. */
  function serve(list) { open('offer', { list: (list.list ?? list).map((x) => x.id ?? x), kit: world.kit }); moveTo(PLACES[++nights % PLACES.length]); }
  /** `see` off keeps effects from piling up while a tool plays ahead without drawing. */
  function step(dt, see = true) {
    pilot?.(world, hands.input, view.camera, dt);
    world.step(dt, hands.input, view.camera, innerWidth, innerHeight);
    for (const e of world.events.splice(0)) pass(e, see);
    if (world.offer && world.offer !== asked && playing()) serve(asked = world.offer);
    if (practice) { practice.draw(dt); if (practice.finished) { applaud(); leave(); } return; }
    if ((look += dt) > 0.4 && world.state === 'play') { run.highlight.watch(world, look); look = 0; applaud(); run.open = run.open.filter((g) => { if (!g.test(world.stats, world)) return true; ui.earn(g.text); noise('leaf'); return false; }); }
    if (over > 0 && (over -= dt) <= 0) settle();
  }
  /** `see` off: everything moves, only the clearing is not drawn. Tools use it to hurry. */
  function frame(dt, see = true) {
    const read = pad.poll(dt);
    if (read) {
      if (read.lost && playing()) go.pause();
      if (playing()) { hands.steer(read, dt, world, view.camera, innerWidth / innerHeight); if (read.pressed.has('pause')) go.pause(); } else if (read.used) { hands.touchedPad(); sound.wake(); if (!ui.busy) ui.pad(read); } else if (HELD.includes(top())) ui.pad(read);
    }
    ui.device(hands.device);
    if (playing()) step(dt);
    // A full picture on top means the clearing is not visible. The view uses that time to sew.
    const covered = world.state === 'title', shake = world.shake;
    iris = top() === 'film' ? IRIS : iris - dt;
    world.shake = shake * state.settings.shake;
    if (covered && see && !still) sew();
    // A film has no other clock than its pictures, so it is always drawn.
    if ((see || top() === 'film') && !OWN.includes(top())) view.draw(world, playing() || iris > 0 ? dt : 0);
    world.shake = shake;
    if (covered && !still && top() === 'title' && !ui.prepare()) place.ahead();
    if (move && !playing() && (move.wait -= dt) <= 0) { place.prepare(move.id, view.camera); move = null; }
    ui.draw(world, dt, view.camera, hands.input);
    sound.draw(world, dt);
  }

  // Whoever looks away gets a pause. The practice corner can wait by itself, nobody there means it.
  const away = () => { if (practice) hands.release(); else go.pause(); };
  addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  addEventListener('pointerdown', () => { sound.wake(); if (state.settings.fullscreen) screen.set(true); });
  addEventListener('keydown', () => sound.wake());
  addEventListener('pagehide', () => bank());
  hear();
  if (shell.here) { fullscreen(screen.full); sound.wake(); }
  // The shell may have missed something, for example an evening without a connection.
  for (const id of state.deeds) shell.deed(steam(id));

  return {
    frame, go, play, step,
    get world() { return world; }, get state() { return state; }, get now() { return top(); },
    playing, settings: () => state.settings,
    /** One step without a picture: the rules and the words move, the clearing waits. */
    skip(dt) { step(dt, false); if (playing()) ui.draw(world, dt, view.camera, hands.input); },
    watch(on = true, skill) { pilot = on ? makePilot(skill ? { skill } : {}) : null; },
    /** Opens any screen directly, for pictures and tests. `data`: level id for map and card, card id for story, { won } for results. */
    screen(name, data) {
      if (name === 'results' || name === 'pause' || name === 'offer' || name === 'play') {
        if (!run) play(data?.id ?? 'rim', { seed: 2 });
        if (name === 'pause') go.pause();
        if (name === 'offer') serve(data ?? SNACKS.slice(2, 5));
        if (name === 'results') { world.goals = data?.won === false ? [] : world.level.goals.map((g) => g.id); world.state = data?.won === false ? 'lost' : 'won'; settle(); }
      } else if (name === 'story') { told = go.title; show(['story'], data ?? 'smell'); } else if (name === 'title') go.title(); else if (name === 'map') branch(data); else if (name === 'card') { branch(data === 'feast' || data === 'daily' ? undefined : data ?? 'rim'); open('card', { id: data ?? 'rim' }); } else { if (!stack.length) go.title(); open(name, data); }
    },
    /** Pretends that the first `n` levels are done. Never saved by tools, because ?still has nowhere to save. */
    progress(n, more = {}) {
      const levels = Object.fromEntries([...LEVELS.slice(0, n), ...(more.doors ?? []).map(campaign.eveningOf)].map((l, i) => [l.id, { leaves: [true, i % 3 !== 1, i % 4 === 0], best: 18400 + i * 7310, crown: i === 2 }]));
      state = campaign.mend({ ...state, levels, crumbs: 340, seen: ['smell'], ...more });
      ui.refresh();
    },
  };
}
