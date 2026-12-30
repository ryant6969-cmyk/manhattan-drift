// What gets said through the car window: the questions, what you can answer, and what each answer does to the officer in front of you.
const pickR = l => l[Math.random() * l.length | 0], sh = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// how the night has been for them so far. k: how bad, h: what you can read off their face
export const MOOD = { good: { k: -.8, h: ['Seems relaxed', 'In a good mood'] }, ok: { k: 0, h: ['Just doing the job', 'Hard to read'] }, bad: { k: .8, h: ['Not in the mood', 'Tired and annoyed'] }, foul: { k: 1.5, h: ['Having a terrible night', 'One word away from losing it'] } };
const ODDS = { fair: [['good', 5], ['ok', 4], ['bad', 1.4]], strict: [['good', 1], ['ok', 5], ['bad', 4]], hot: [['ok', 2], ['bad', 5], ['foul', 3]], old: [['good', 3.4], ['ok', 3], ['bad', 3], ['foul', .8]] };
export const moodOf = id => { const L = ODDS[id] || ODDS.strict; let r = Math.random() * L.reduce((a, q) => a + q[1], 0); for (const [k, w] of L) if ((r -= w) < 0) return k; return 'ok'; };
// what an answer is worth, before who hears it
const BASE = { honest: -.95, care: -.7, polite: -.45, plain: 0, dumb: .3, excuse: .5, joke: .8, rights: .6, cocky: 1.2, rude: 2, lie: 1.3, bad: 2.6 };
const HEAR = { fair: { honest: -.4, joke: -.6, rights: -.5, dumb: -.2 }, strict: { care: -.4, joke: .5, excuse: .3, rights: -.3 }, hot: { honest: .45, joke: .7, excuse: .4, rights: .8, rude: 1, cocky: .6 }, old: { joke: -1.5, honest: -.1, cocky: -.3 } };
export function weigh(kind, id, mood) { let v = (BASE[kind] ?? 0) + (HEAR[id]?.[kind] || 0); if (mood === 'good') v *= v > 0 ? .7 : 1.3; else if (mood === 'bad') v *= v > 0 ? 1.3 : .75; else if (mood === 'foul') v *= v > 0 ? 1.65 : .5; return v; }
// how he takes it, out loud
export function react(kind, v, id) { if (kind === 'lie' && v > 0) return 'bd3'; if (kind === 'joke') return v < 0 ? pickR(['jk0', 'jk1']) : v < .9 ? pickR(['md0', 'ag3']) : 'bd0'; if (v < -.6) return pickR(['gd0', 'gd1', 'sr1']); if (v < -.15) return pickR(['gd2', 'md0', 'gd1']); if (kind === 'honest') return id === 'hot' ? 'sr2' : 'sr0'; if (v < .35) return pickR(['md0', 'md2']); if (v < 1) return pickR(['md1', 'bd1', 'md2']); if (v < 1.9) return pickR(['bd4', 'ag1', 'bd1']); return pickR(['ag2', 'bd0', 'bd2', 'ag1']); }
const FIRST = {
  speed: ['st2', 'You got any idea how fast you were going?', [['Too fast. That’s on me', 'honest'], ['I didn’t see the sign', 'dumb'], ['Same speed as everybody else', 'excuse'], ['You tell me. You’re the cop', 'rude']]],
  red: ['qq9', 'Tell me what color that light was.', [['Red. I messed up', 'honest'], ['I thought it was yellow', 'excuse'], ['I couldn’t stop in time', 'dumb'], ['What light?', 'cocky']]],
  spin: ['qq8', 'So what’s with all the tire smoke?', [['I got carried away. Sorry', 'honest'], ['The road is slippery', 'excuse'], ['People asked for a show', 'joke'], ['Jealous?', 'rude']]],
  walk: ['qq6', 'What were you doing on the sidewalk?', [['I lost control for a second', 'honest'], ['Somebody cut me off', 'excuse'], ['Taking a shortcut', 'joke'], ['Write it down. I don’t care', 'rude']]],
  wrong: ['qq7', 'Did you see the sign? It’s a one way street.', [['I missed it. Sorry', 'honest'], ['My GPS sent me down here', 'excuse'], ['I was only going one way', 'joke'], ['So?', 'rude']]],
  hit: ['qq5', 'You hit a car back there. Were you gonna stop?', [['I panicked. I’m sorry', 'honest'], ['I was looking for a spot to pull over', 'excuse'], ['They hit me', 'lie'], ['Talk to my lawyer', 'rights']]],
  bolo: ['qq4', 'Somebody called in a car just like this one. Was that you?', [['Yeah. That was me', 'honest'], ['Wrong guy, officer', 'lie'], ['A lot of cars look like this', 'excuse'], ['Prove it', 'rude']]] };
const KIND = { drift: 'spin', burn: 'spin', donut: 'spin', race: 'speed', ram: 'hit', ped: 'hit' };
const PAPERS = [['st0', 'License and registration.'], ['st0', 'License and registration.'], ['st5', 'Don’t even start. License and registration.']];
const MORE = [
  () => ['st3', 'Where are we going in such a hurry?', [['Home, officer', 'polite'], ['Nowhere. Just driving', 'plain'], ['To a car meet', 'cocky'], ['That’s my business', 'rude']]],
  () => ['qq0', 'Have you had anything to drink tonight?', [['No. Nothing', 'polite'], ['Just coffee', 'plain'], ['One beer, a while ago', 'bad'], ['Why, you buying?', 'joke']]],
  () => ['qq1', 'Anything in the car I should know about?', [['No, officer', 'polite'], ['Just my gym bag', 'plain'], ['You got a warrant?', 'rights'], ['A very fast engine', 'joke']]],
  past => ['qq2', 'You been pulled over before?', [['Yeah. I have', past ? 'honest' : 'dumb'], ['Never', past ? 'lie' : 'polite'], ['Not by you', 'joke'], ['Check your computer', 'rude']]] ];
// the whole conversation for this stop, in order
export function questions(kind, mood, past, wet, id) { const f = FIRST[KIND[kind] || kind] || FIRST.speed, n = mood === 'good' ? 0 : mood === 'ok' ? (Math.random() < .55 ? 1 : 0) : mood === 'bad' ? 1 : 2, P = id === 'hot' || mood === 'foul' ? PAPERS[2] : PAPERS[0];
  const fix = q => [q[0], q[1], sh(q[2]).map(a => wet && a[0] === 'The road is slippery' ? [a[0], 'plain'] : a)], paper = [P[0], P[1], [['Here you go, officer', 'polite'], ['It’s in the glove box. Can I reach for it?', 'care'], ['I left it at home', 'dumb2'], ['What did I do?', 'excuse']]]; return [f, paper, ...sh(MORE).slice(0, n).map(q => q(past))].map(fix); }
BASE.dumb2 = 1;

// after a chase it is another conversation: why you ran, what you hit, whose car this is, and what is in it
const AFTER = {
  pat: ['bq7', 'You got anything on you I should know about?', [['No. You can check', 'care'], ['Just my phone', 'plain'], ['Don’t touch me', 'rude'], ['Just my good looks', 'joke']]],
  run: ['bq0', 'Why’d you run? You got something in that car?', [['I got scared. I’m sorry', 'honest'], ['I didn’t see you back there', 'lie'], ['I’m late for something', 'excuse'], ['Because you can’t drive', 'rude']]],
  ped: ['bq5', 'You hit somebody back there. Do you even know that?', [['Is he okay? I’m so sorry', 'honest'], ['He walked right out in front of me', 'excuse'], ['I didn’t hit anybody', 'lie'], ['I want a lawyer', 'rights']]],
  ram: ['bq4', 'You hit one of our cars. What do you have to say about that?', [['It was an accident. I’m sorry', 'honest'], ['You hit me', 'lie'], ['Your brakes are slow, huh?', 'joke'], ['Send me the bill', 'rude']]],
  near: ['bq1', 'You know how many people you almost hit back there?', [['No. I should have thought about that', 'honest'], ['I had it under control', 'excuse'], ['Zero', 'cocky'], ['I’m a great driver', 'joke']]],
  car: ['bq2', 'Whose car is this? Is it yours?', [['It’s mine. The papers are in the glove box', 'polite'], ['It’s my friend’s car', 'plain'], ['You tell me', 'rude'], ['I don’t have to answer that', 'rights']]],
  where: ['bq3', 'Where did you think you were going?', [['Nowhere. I just panicked', 'honest'], ['Home', 'plain'], ['To a car meet', 'cocky'], ['Away from you', 'rude']]],
  who: ['bq6', 'Is anybody else in this with you?', [['No. It’s just me', 'polite'], ['No comment', 'rights'], ['Ask them', 'cocky'], ['Only my fans', 'joke']]],
  drink: ['bq8', 'You been drinking? Don’t lie to me.', [['No. Nothing', 'polite'], ['Just coffee', 'plain'], ['One beer, a while ago', 'bad'], ['Not yet', 'joke']]] };
export function grill(why, mood) { const L = [AFTER.pat, AFTER.run]; if (why.includes('ped')) L.push(AFTER.ped); if (why.includes('ram') || why.includes('hit')) L.push(AFTER.ram); const M = sh([AFTER.near, AFTER.car, AFTER.where, AFTER.who, AFTER.drink]); while (L.length < (mood === 'good' ? 4 : mood === 'foul' ? 6 : 5) && M.length) L.push(M.pop()); return L.map(q => [q[0], q[1], sh(q[2])]); }
