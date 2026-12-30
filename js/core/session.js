// session.js — לוגיקת סבב (תחנה / אימון / אתגר מסכם). לוגיקה טהורה, בלי DOM, כדי שאפשר לבדוק אותה ב-Node.
//
// הסבב נשמר במלואו אחרי כל שינוי, כולל עותק של כל שאלה בתור (item) ומצב הפעילות (state),
// כך ששאלה שנוצרה ממחולל, סדר התשובות ומה שכבר נוסה משוחזרים בדיוק אחרי יציאה.
//
// זרימה: שלב ראשי → סבב תיקון אחד (רק לשאלות שלא נפתרו עצמאית) → סיום.
// שאלה שגם בסבב התיקון לא נפתרה עצמאית עוברת לרשימת "לחיזוק". התחנה נסגרת בכל מקרה.
//
// options שמורים לעתיד (מצב מבחן): hints / immediateFeedback. כרגע תמיד true.

export const MODES = ['adventure', 'practice', 'finale'];

export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

function clone(o) { return JSON.parse(JSON.stringify(o)); }

function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

/**
 * תור לתחנה.
 * • בלי station.round (או round ≥ מספר השאלות): כל השאלות, בסדר המקורי.
 * • עם round: מאגר. בוחרים שאלה אחת מכל topic (כך כל החומר של התחנה מופיע בכל סבב מסע),
 *   ומשלימים עד round. עדיפות לשאלות שהופיעו פחות פעמים (opts.seen: {key: מספר הופעות}).
 *   במסע – לפי סדר התחנה (סדר הסיפור). באימון – סדר מעורבב.
 */
export function stationQueue(island, stationId, opts) {
  opts = opts || {};
  const rnd = opts.rnd || Math.random, seen = opts.seen || {};
  const st = island.stations.filter(s => s.id === stationId)[0];
  if (!st) throw new Error('תחנה לא קיימת: ' + stationId);
  const all = st.items.map((it, ix) => ({ it: it, ix: ix, key: st.id + '/' + it.id }));
  let chosen = all;
  if (st.round && st.round < all.length) {
    const fresh = list => shuffle(list, rnd).sort((a, b) => (seen[a.key] || 0) - (seen[b.key] || 0)); // פחות נראו – קודם
    const byTopic = {}, topics = [];
    all.forEach(e => { const t = e.it.topic || e.key; if (!byTopic[t]) { byTopic[t] = []; topics.push(t); } byTopic[t].push(e); });
    chosen = topics.map(t => fresh(byTopic[t])[0]);
    const rest = fresh(all.filter(e => chosen.indexOf(e) < 0));
    chosen = chosen.concat(rest.slice(0, Math.max(0, st.round - chosen.length)));
  }
  chosen = opts.mode === 'practice' ? shuffle(chosen, rnd) : chosen.slice().sort((a, b) => a.ix - b.ix);
  return chosen.map(e => ({ key: e.key, station: st.id, item: clone(e.it), pass: 1, state: null }));
}

/** תור לאתגר המסכם: קודם שאלות לחיזוק, ואז שאלות אקראיות מכל התחנות, עד count. */
export function finaleQueue(island, weak, count, rnd) {
  rnd = rnd || Math.random;
  const all = [];
  island.stations.forEach(st => st.items.filter(it => it.type !== 'story').forEach(it => all.push({ key: st.id + '/' + it.id, station: st.id, item: it })));
  const w = all.filter(e => weak.indexOf(e.key) >= 0);
  const rest = shuffle(all.filter(e => weak.indexOf(e.key) < 0), rnd);
  const pickW = shuffle(w, rnd).slice(0, count);
  const chosen = pickW.concat(rest.slice(0, Math.max(0, count - pickW.length)));
  return chosen.map(e => ({ key: e.key, station: e.station, item: clone(e.item), pass: 1, state: null }));
}

/**
 * תור לאתגר המצטבר (finaleAll): השאלות הקבועות + מכסה מכל פרק.
 * • בכל פרק: קודם שאלות לחיזוק, ואז אקראיות. כך כל הפרקים מיוצגים תמיד.
 * • בלי כפילויות: שאלות שהתוכן שלהן כבר נמצא בשאלות הקבועות (exclude) לא נבחרות, ואף שאלה לא נבחרת פעמיים.
 * • השאלות הקבועות משובצות לאורך הסבב (לא כולן בהתחלה), וסדר האירועים הגדול – בסוף.
 */
export function quotaFinaleQueue(island, fin, weak, rnd) {
  rnd = rnd || Math.random; weak = weak || [];
  const ex = fin.exclude || [];
  const fixed = (fin.fixed || []).map(id => fin.items.filter(it => it.id === id)[0]).filter(Boolean)
    .map(it => ({ key: fin.id + '/' + it.id, station: fin.id, item: it }));
  const picks = [];
  Object.keys(fin.quota || {}).forEach(ch => {
    const pool = [];
    island.stations.filter(st => String(st.ch) === ch).forEach(st => st.items.forEach(it => {
      const key = st.id + '/' + it.id;
      if (it.type !== 'story' && ex.indexOf(key) < 0) pool.push({ key: key, station: st.id, item: it });
    }));
    const w = shuffle(pool.filter(e => weak.indexOf(e.key) >= 0), rnd), rest = shuffle(pool.filter(e => weak.indexOf(e.key) < 0), rnd);
    w.concat(rest).slice(0, fin.quota[ch]).forEach(e => picks.push(e));
  });
  let q = shuffle(picks, rnd);
  const last = fixed.length ? fixed[0] : null; // הראשונה ברשימת הקבועות (סדר האירועים) – בסוף הסבב
  const mid = fixed.slice(1);
  mid.forEach((e, k) => { const at = Math.round((k + 1) * q.length / (mid.length + 1)); q.splice(at, 0, e); });
  if (last) q.push(last);
  return q.map(e => ({ key: e.key, station: e.station, item: clone(e.item), pass: 1, state: null }));
}

/** תור "מה שקשה לי": כל השאלות שברשימת החיזוק (entries מ-parts.allEntries), בסדר מעורבב. */
export function weakQueue(entries, weak, rnd) {
  return shuffle(entries.filter(e => weak.indexOf(e.key) >= 0), rnd || Math.random)
    .map(e => ({ key: e.key, station: e.station, item: clone(e.item), pass: 1, state: null }));
}

export function newSession(o) {
  return {
    id: uid(), mode: o.mode, island: o.island, station: o.station || null, part: o.part || null,
    queue: o.queue, i: 0, phase: 'main', missed: [], results: {}, newGems: 0,
    options: { hints: true, immediateFeedback: true },
    startedAt: new Date().toISOString(), done: false
  };
}

export function current(s) { return s.queue[s.i] || null; }

/**
 * מסיים את השאלה הנוכחית ומקדם את הסבב.
 * outcome: independent | after-hint | after-reveal
 * מחזיר { weakAdd:[], weakRemove:[], finished:boolean, enteredFix:boolean }
 */
export function complete(s, outcome) {
  const e = current(s);
  const fx = { weakAdd: [], weakRemove: [], finished: false, enteredFix: false };
  if (!e) return fx;
  e.outcome = outcome;
  const firstPass = s.phase === 'main';
  s.results[e.key] = s.results[e.key] || [];
  s.results[e.key].push(outcome);
  if (s.mode === 'finale') {
    if (outcome === 'independent') fx.weakRemove.push(e.key); else fx.weakAdd.push(e.key);
  } else if (firstPass) {
    if (outcome === 'independent') fx.weakRemove.push(e.key);
    else s.missed.push(e.key);
  } else {
    // סבב התיקון
    if (outcome === 'independent') fx.weakRemove.push(e.key); else fx.weakAdd.push(e.key);
  }
  s.i++;
  if (s.i >= s.queue.length) {
    if (s.mode !== 'finale' && s.phase === 'main' && s.missed.length) {
      s.phase = 'fix';
      const again = s.queue.filter(q => s.missed.indexOf(q.key) >= 0 && q.pass === 1);
      // שאלה שנוצרה ממחולל חוזרת עם מספרים חדשים (מאותו מפרט). אחרי טעות חישוב – גם תרגיל על העובדה עצמה.
      again.forEach(q => s.queue.push({ key: q.key, station: q.station, item: clone(q.spec || q.item), pass: 2, state: null }));
      s.queue.filter(q => q.pass === 1 && q.followSpec).forEach(q => s.queue.push({ key: q.key + '~f', station: q.station, item: clone(q.followSpec), pass: 2, state: null, follow: true }));
      fx.enteredFix = true;
    } else {
      s.done = true;
      fx.finished = true;
    }
  }
  return fx;
}

/** כמה שאלות יש בשלב הנוכחי, ואיפה אנחנו בו – לפס ההתקדמות. */
export function phaseProgress(s) {
  const inPhase = s.queue.filter(q => (s.phase === 'main' ? q.pass === 1 : q.pass === 2));
  const startIdx = s.phase === 'main' ? 0 : s.queue.findIndex(q => q.pass === 2);
  return { total: inPhase.length, index: Math.min(s.i - startIdx, inPhase.length) };
}
