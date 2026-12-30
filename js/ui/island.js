// island.js — מפת האי: איור רקע, שביל, תחנות, דמות ואוצר.
// השכבות נפרדות: האיור (art), השביל וקואורדינטות התחנות (JSON), הדמות (אוואטר) והכפתורים.
// החלפת איור = החלפת קובץ; התאמת מיקומים = עריכת JSON. המנוע לא משתנה.
import { h, img, clear } from './dom.js';
import { snd } from './fx.js';
import { icon } from './icons.js';
import * as store from '../core/store.js';
import * as prog from '../core/progress.js';
import { themeOf } from '../core/content.js';
import { newSession, stationQueue, finaleQueue, quotaFinaleQueue, weakQueue } from '../core/session.js';
import { hasParts, partView, defaultPart, partCounts, trophyOf, allEntries, finaleOfSession } from '../core/parts.js';
import { avatarImg } from './avatars.js';

const VB_W = 300, VB_H = 400; // יחס 3:4 – כמו האיור. קואורדינטות ב-JSON הן באחוזים.

export function applyTheme(el, theme) {
  const c = theme.colors;
  const css = Object.keys(c).map(k => '--' + k + ':' + c[k]).join(';');
  el.setAttribute('style', css);
  // גם על body: חלונות (גיליון, ארגז הכלים) ורקע הדף מקבלים את צבעי האי
  document.body.setAttribute('style', css); document.body.setAttribute('data-themed', '1');
}
/** חזרה לצבעי ברירת המחדל (מפת העולם באיי הלמידה) */
export function clearTheme() { document.body.removeAttribute('style'); document.body.removeAttribute('data-themed'); }

export default {
  render(main, ctx, params) {
    const p = ctx.profile();
    const full = ctx.content.islands[params.island].data;
    const theme = themeOf(ctx.content, full);
    const st = prog.islandState(p.id, full.id);
    // אי עם חלקים: מציגים חלק אחד בכל פעם. ההתקדמות משותפת – רק התצוגה מסוננת.
    if (hasParts(full)) { const want = params.part || defaultPart(full, st); if (st.part !== want) { st.part = want; store.save(); } }
    const isl = partView(full, st.part);
    const wrap = h('div', { class: 'island-screen' }); applyTheme(wrap, theme);
    main.appendChild(wrap);

    const doneCount = isl.stations.filter(s => st.stationsDone.indexOf(s.id) >= 0).length;
    const allDone = isl.stations.every(s => st.stationsDone.indexOf(s.id) >= 0);
    const currentIdx = isl.stations.findIndex(s => st.stationsDone.indexOf(s.id) < 0);

    wrap.appendChild(h('div', { class: 'screen-head' },
      h('button', { class: 'round-btn back', type: 'button', 'aria-label': ctx.homeScreen === 'title' ? 'חזרה למסך הפתיחה' : 'חזרה למפת העולם', onclick: () => { snd.tap(); ctx.go(ctx.homeScreen || 'world'); } }, icon('back')),
      h('div', { class: 'plaque' }, h('h1', { text: isl.title }), h('small', { text: (isl.part ? isl.part.title + ' · ' : '') + (trophyOf(st, isl, isl.finale) ? 'האוצר נפתח! · ' : '') + doneCount + ' מתוך ' + isl.stations.length + ' תחנות' })),
      h('span', { class: 'round-btn', style: 'visibility:hidden', 'aria-hidden': 'true' })));
    if (isl.part) wrap.appendChild(partTabs(ctx, full, st, isl.part.id));

    // --- המפה: איור ← שביל ← תחנות ← דמות ---
    const map = h('div', { class: 'map island' }, img(isl.part && isl.part.map ? theme.art.map.replace(/[^/]+$/, isl.part.map) : theme.art.map, '', 'map-art'));
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + VB_W + ' ' + VB_H); svg.setAttribute('class', 'path-layer'); svg.setAttribute('aria-hidden', 'true');
    const P = isl.map.path.map(q => [q[0] * VB_W / 100, q[1] * VB_H / 100]);
    const target = allDone ? (isl.finale && isl.finale.pos) : (currentIdx >= 0 ? isl.stations[currentIdx].pos : null);
    const cut = target ? nearestIndex(isl.map.path, target) : 0;
    const stone = theme.art && theme.art.station; // ערכה עם אבן דרך (nile): תחנות ושביל מאבנים במקום שביל מצויר
    if (stone) {
      stonePath(isl.map.path, cut, isl.stations.map(s => s.pos).concat(isl.finale ? [isl.finale.pos] : [])).forEach(q =>
        map.appendChild(img(stone, '', 'path-stone' + (q.walked ? ' walked' : ''), null)).setAttribute('style', pos([q.x, q.y])));
    } else {
      [['trail-edge', P], ['trail', P], ['trail walked', P.slice(0, cut + 1)], ['trail-dots', P]].forEach(l => {
        if (l[1].length < 2) return;
        const el = document.createElementNS(svgNS, 'path'); el.setAttribute('d', smooth(l[1])); el.setAttribute('class', l[0]); svg.appendChild(el);
      });
      map.appendChild(svg);
    }

    // ערכה עם מלווה (לואיסה): הדמות הנבחרת והמלווה עומדות יחד על אבן התחנה הפעילה – הן הסימון של המיקום (בלי דגל)
    const comp = stone && theme.art && theme.art.companion;
    isl.stations.forEach((s, i) => {
      const state = st.stationsDone.indexOf(s.id) >= 0 ? 'done' : (i === currentIdx ? 'current' : 'locked');
      const party = comp && state === 'current' && !allDone;
      const label = s.title + ' – ' + (state === 'done' ? 'הושלמה. אפשר להתאמן שוב' : state === 'current' ? 'התחנה הבאה' : 'נעולה');
      map.appendChild(h('button', { class: 'station ' + state + (stone ? ' on-stone' : '') + (party ? ' party' : ''), type: 'button', style: pos(s.pos), 'aria-label': label,
        onclick: () => tapStation(ctx, isl, s, state, wrap) },
        party ? h('span', { class: 'stone-wrap party' }, img(stone, '', 'marker stone'),
            h('span', { class: 'party-av', 'aria-hidden': 'true' }, avatarImg(p.avatar, 'tok')),
            h('span', { class: 'party-comp', 'aria-hidden': 'true' }, img(theme.art.companion, '', 'comp')))
          : stone ? h('span', { class: 'stone-wrap' }, img(stone, '', 'marker stone'), state === 'locked' ? icon('lock', 'st-lock') : icon('flag', 'st-flag ' + state), state === 'done' ? icon('check', 'st-done') : null)
          : img('art/shared/station-' + state + '.svg', '', 'marker'),
        h('span', { class: 'sign' }, state === 'done' ? icon('check', 'st-chk') : null, s.title, state === 'done' && newGemItems(st, s).length ? h('span', { class: 'st-new', 'aria-label': 'יש שאלות חדשות', text: ' ✨' }) : null)));
    });
    if (isl.finale) {
      const fState = trophyOf(st, isl, isl.finale) ? 'open' : (allDone ? 'ready' : 'locked');
      map.appendChild(h('button', { class: 'station finale ' + fState, type: 'button', style: pos(isl.finale.pos),
        'aria-label': isl.finale.title + (fState === 'locked' ? ' – נפתח אחרי כל התחנות' : fState === 'open' ? ' – האוצר נפתח' : ' – מוכן!'),
        onclick: () => tapFinale(ctx, isl, fState, wrap) },
        img('art/shared/chest-' + (fState === 'open' ? 'open' : 'closed') + '.png', '', 'marker chest'),
        h('span', { class: 'sign', text: isl.finale.title })));
    }
    // הדמות עומדת ליד המשטח של התחנה הנוכחית (עוגן: מרכז-תחתית הדמות)
    const at = allDone ? isl.finale.pos : (currentIdx >= 0 ? isl.stations[currentIdx].pos : isl.map.start);
    if (!(comp && !allDone)) map.appendChild(h('div', { class: 'avatar-token', style: pos([at[0] - 8, at[1] + 2]), 'aria-hidden': 'true' }, avatarImg(p.avatar, 'tok')));
    // מלווה משנית (לואיסה): בסוף המסע – ליד הדמות, ליד האוצר
    if (theme.art && theme.art.companion && !(comp && !allDone)) map.appendChild(h('div', { class: 'companion-token', style: pos([at[0] + 8, at[1] + 3]), 'aria-hidden': 'true' }, img(theme.art.companion, '', 'comp')));
    wrap.appendChild(h('div', { class: 'map-frame' }, map));

    // --- פעולות ---
    const acts = h('div', { class: 'isl-acts' });
    if (st.session && !st.session.done) {
      const where = st.session.mode === 'finale' || st.session.finale ? (finaleOfSession(full, st.session) || {}).title : (full.stations.filter(s => s.id === st.session.station)[0] || {}).title;
      acts.appendChild(h('button', { class: 'big-btn btn-sun', type: 'button', onclick: () => { snd.tap(); ctx.go('station', { island: isl.id }); } },
        h('span', { class: 'row-l' }, icon('play'), 'להמשיך מאיפה שעצרת'), h('small', { text: (st.session.mode === 'practice' ? 'אימון: ' : '') + (where || 'מה שקשה לי') })));
    }
    acts.appendChild(h('button', { class: 'big-btn alt', type: 'button', id: 'practice-btn', onclick: () => practiceSheet(ctx, isl, wrap) },
      h('span', { class: 'row-l' }, icon('star'), isl.practiceOpen ? 'תרגול ממוקד' : 'מצב אימון'), h('small', { text: isl.practiceOpen ? 'בוחרים נושא ומתרגלים' : 'בוחרים נושא ומתרגלים שוב' })));
    wrap.appendChild(acts);
    if (params.practice) practiceSheet(ctx, isl, wrap);
  }
};

/** שביל רך: Catmull-Rom → Bezier (תצוגה בלבד) */
/** בורר החלקים: שני שלטים מעל המפה. כל חלק – עם מספר התחנות שהושלמו בו. */
function partTabs(ctx, full, st, cur) {
  const row = h('div', { class: 'part-tabs', role: 'tablist', 'aria-label': 'חלקי המסע' });
  full.parts.forEach(pt => {
    const c = partCounts(st, pt), on = pt.id === cur;
    const fin = partView(full, pt.id).finale;
    row.appendChild(h('button', { class: 'part-tab' + (on ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': on ? 'true' : 'false',
      onclick: () => { if (on) return; snd.tap(); ctx.go('island', { island: full.id, part: pt.id }); } },
      h('b', { text: pt.name || pt.title }),
      h('small', { text: pt.title + ' · ' + (trophyOf(st, full, fin) ? '🏆 ' : c.done === c.total ? '✓ ' : '') + c.done + ' מתוך ' + c.total })));
  });
  return row;
}

function smooth(p) {
  let d = 'M' + p[0][0].toFixed(1) + ',' + p[0][1].toFixed(1);
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    const c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], c2 = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    d += ' C' + c1[0].toFixed(1) + ',' + c1[1].toFixed(1) + ' ' + c2[0].toFixed(1) + ',' + c2[1].toFixed(1) + ' ' + c[0].toFixed(1) + ',' + c[1].toFixed(1);
  }
  return d;
}

/** אבנים קטנות לאורך השביל (Catmull-Rom), במרווח קבוע ביחידות של אחוזי מפה; מדלגים ליד התחנות. */
function stonePath(path, cut, avoid) {
  const out = [], SPACING = 4.4, CLEAR = 5;
  const sx = 1, sy = 0.75; // המפה ביחס 3:4 – מרחק אמיתי
  let acc = SPACING / 2;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i - 1] || path[i], b = path[i], c = path[i + 1], e = path[i + 2] || c;
    const c1 = [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], c2 = [c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6];
    let prev = b;
    for (let k = 1; k <= 24; k++) {
      const t = k / 24, u = 1 - t;
      const p = [u * u * u * b[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * c[0], u * u * u * b[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * c[1]];
      acc += Math.sqrt(Math.pow((p[0] - prev[0]) * sx, 2) + Math.pow((p[1] - prev[1]) * sy, 2)); prev = p;
      if (acc >= SPACING) {
        acc = 0;
        const near = avoid.some(q => Math.sqrt(Math.pow((q[0] - p[0]) * sx, 2) + Math.pow((q[1] - p[1]) * sy, 2)) < CLEAR);
        if (!near) out.push({ x: +p[0].toFixed(1), y: +p[1].toFixed(1), walked: i < cut });
      }
    }
  }
  return out;
}

function pos(q) { return 'left:' + q[0] + '%;top:' + q[1] + '%'; }
function nearestIndex(path, q) { let best = 0, bd = 1e9; path.forEach((p, i) => { const d = (p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]); if (d < bd) { bd = d; best = i; } }); return best; }

function queueFor(ctx, isl, sid, mode) { return stationQueue(isl, sid, { mode: mode, seen: prog.seenMap(ctx.pid, isl.id) }); }

// שלוש רמות לכל מיומנות. ההמלצה לפי ההתקדמות; הילדה (או ההורה) יכולים לבחור אחרת.
const LEVELS = [{ id: 'learn', sup: 3, t: '🤝 לומדים יחד', d: 'ג׳רלד מראה את הדרך, עם ציור' }, { id: 'guided', sup: 2, t: '🧭 מתרגלים עם ג׳רלד', d: 'שלב אחרי שלב, עם רמזים' }, { id: 'solo', sup: 0, t: '🚀 אני יכולה לבד', d: 'כותבים ישר את התשובה' }];
function startSession(ctx, isl, sess, chosen) {
  const st = prog.islandState(ctx.pid, isl.id);
  const stObj = sess.station ? isl.stations.filter(x => x.id === sess.station)[0] : null;
  if (sess.extra) chosen = true; // שאלות חדשות בתחנה שהושלמה – בלי בחירת רמה ובלי סינון
  if (isl.levels && stObj && stObj.skill && !chosen && !stObj.noLevels) {
    const cur = prog.levelOf(prog.skill(ctx.pid, isl.id, stObj.skill).sup).level;
    sheet(null, stObj.title, 'איך נתרגל הפעם? ' + (stObj.about || ''), (isl.levelLabels || LEVELS).map(l => ({ t: l.t + (l.id === cur ? ' ⭐' : ''), sub: l.d + (l.id === cur ? ' · מומלץ עכשיו' : ''), alt: l.id !== cur,
      fn: () => { if (l.id !== cur) prog.setSup(ctx.pid, isl.id, stObj.skill, l.sup); startSession(ctx, isl, sess, true); } })).concat([{ t: 'לא עכשיו', alt: true }]));
    return;
  }
  if (isl.levels && stObj && stObj.skill && !sess.extra) {
    sess.level = prog.levelOf(prog.skill(ctx.pid, isl.id, stObj.skill).sup).level;
    // אי סיפורי: "לומדים" = הסיפור ועוד כמה שאלות קלות; "מבינים" ו"לבד" = כל השאלות, בלי קטע הסיפור בתור
    if (isl.storyLevels) {
      const q = sess.queue.filter(e => (sess.level === 'learn' ? e.item.type === 'story' || e.item.learn : e.item.type !== 'story'));
      if (q.length) sess.queue = q;
    }
  }
  if (isl.part && !sess.part) sess.part = isl.part.id;
  st.session = sess; store.save();
  ctx.go('station', { island: isl.id });
}

/** אם יש סבב פתוח אחר – שואלים לפני שמחליפים אותו */
function confirmReplace(ctx, isl, wrap, sess) {
  const st = prog.islandState(ctx.pid, isl.id);
  if (!st.session || st.session.done) { startSession(ctx, isl, sess); return; }
  sheet(wrap, 'יש סבב שלא הסתיים', 'אם נתחיל עכשיו משהו אחר, הסבב הקודם יתחיל מההתחלה בפעם הבאה. היהלומים שכבר נאספו נשארים.', [
    { t: '▶ להמשיך את הסבב הקודם', fn: () => ctx.go('station', { island: isl.id }) },
    { t: 'להתחיל את החדש', alt: true, fn: () => startSession(ctx, isl, sess) }]);
}

function tapStation(ctx, isl, s, state, wrap) {
  snd.tap();
  if (state === 'locked') {
    const btns = [{ t: 'הבנתי' }];
    if (isl.practiceOpen) btns.unshift({ t: '🎯 לתרגל את הנושא הזה', fn: () => confirmReplace(ctx, isl, wrap, newSession({ mode: 'practice', island: isl.id, station: s.id, queue: queueFor(ctx, isl, s.id, 'practice') })) });
    sheet(wrap, s.title, 'במסע, התחנה הזאת תיפתח אחרי התחנות שלפניה 🙂' + (isl.practiceOpen ? ' אפשר כבר עכשיו לתרגל אותה – בלי יהלומים, עם כוכב אימון.' : ''), btns);
    return;
  }
  const st = prog.islandState(ctx.pid, isl.id);
  if (state === 'current') {
    if (st.session && !st.session.done && st.session.mode === 'adventure' && st.session.station === s.id) { ctx.go('station', { island: isl.id }); return; }
    confirmReplace(ctx, isl, wrap, newSession({ mode: 'adventure', island: isl.id, station: s.id, queue: queueFor(ctx, isl, s.id, 'adventure') }));
    return;
  }
  // תחנה שהושלמה, ונוספו לה שאלות חדשות: אפשר לאסוף רק אותן – עם יהלומים, בלי לחזור על כל התחנה
  const fresh = newGemItems(st, s);
  if (fresh.length) {
    sheet(wrap, s.title, 'כבר השלמת את התחנה הזאת! נוספו לה ' + (fresh.length === 1 ? 'שאלה חדשה אחת' : fresh.length + ' שאלות חדשות') + ' מדף החזרה. רוצה לאסוף את היהלומים שלהן? 💎', [
      { t: '💎 לשאלות החדשות', fn: () => confirmReplace(ctx, isl, wrap, Object.assign(newSession({ mode: 'adventure', island: isl.id, station: s.id, queue: queueFor(ctx, isl, s.id, 'adventure').filter(e => fresh.indexOf(e.key) >= 0) }), { extra: true })) },
      { t: '⭐ סבב אימון של כל התחנה', alt: true, fn: () => confirmReplace(ctx, isl, wrap, newSession({ mode: 'practice', island: isl.id, station: s.id, queue: queueFor(ctx, isl, s.id, 'practice') })) },
      { t: 'לא עכשיו', alt: true }]);
    return;
  }
  sheet(wrap, s.title, 'כבר השלמת את התחנה הזאת! רוצה סבב אימון? בסופו מקבלים כוכב אימון ⭐', [
    { t: '⭐ סבב אימון', fn: () => confirmReplace(ctx, isl, wrap, newSession({ mode: 'practice', island: isl.id, station: s.id, queue: queueFor(ctx, isl, s.id, 'practice') })) },
    { t: 'לא עכשיו', alt: true }]);
}

/** שאלות בתחנה שעוד אין עליהן יהלום (למשל שאלות שנוספו אחרי שהתחנה הושלמה). */
function newGemItems(st, s) { return s.items.filter(it => it.type !== 'story' && !st.gems[s.id + '/' + it.id]).map(it => s.id + '/' + it.id); }

function tapFinale(ctx, isl, fState, wrap) {
  snd.tap();
  if (fState === 'locked') { sheet(wrap, isl.finale.title, 'האוצר מחכה בסוף השביל. הוא ייפתח אחרי שכל התחנות יושלמו 🗝️', [{ t: 'הבנתי' }]); return; }
  const st = prog.islandState(ctx.pid, isl.id);
  if (st.session && !st.session.done && st.session.mode === 'finale' && (st.session.part || null) === (isl.part ? isl.part.id : null)) { ctx.go('station', { island: isl.id }); return; }
  const fullIsl = ctx.content.islands[isl.id].data;
  const q = isl.finale.quota ? quotaFinaleQueue(fullIsl, isl.finale, prog.weakKeys(ctx.pid, isl.id)) : finaleQueue(isl, prog.weakKeys(ctx.pid, isl.id), isl.finale.count || 8);
  const intro = fState === 'open' ? 'כבר פתחת את האוצר! רוצה לנסות שוב את האתגר? בסופו מקבלים כוכב אימון ⭐' : 'הגעת לסוף השביל! עוד ' + q.length + ' שאלות מכל האי – ואז נפתח את האוצר.';
  sheet(wrap, isl.finale.title, intro, [
    { t: fState === 'open' ? '⭐ לאתגר שוב' : '🗝️ לאתגר!', fn: () => confirmReplace(ctx, isl, wrap, Object.assign(newSession({ mode: fState === 'open' ? 'practice' : 'finale', island: isl.id, station: null, part: isl.part ? isl.part.id : null, queue: q }), { finale: true })) },
    { t: 'לא עכשיו', alt: true }]);
}

function practiceSheet(ctx, isl, wrap) {
  snd.tap();
  const st = prog.islandState(ctx.pid, isl.id);
  // חיזוק לפי החלק המוצג: שאלות התחנות של החלק, ושאלות האתגר שלו
  const fa = isl.finaleAll;
  const entries = allEntries(isl).filter(e => !fa || e.station !== fa.id || isl.finale === fa);
  const allWeak = prog.weakKeys(ctx.pid, isl.id);
  const weak = entries.filter(e => allWeak.indexOf(e.key) >= 0).map(e => e.key);
  const btns = isl.stations.map(s => {
    const ok = isl.practiceOpen || st.stationsDone.indexOf(s.id) >= 0;
    return { t: (s.emoji ? s.emoji + ' ' : '') + s.title + (ok ? '' : ' 🔒'), disabled: !ok,
      fn: () => confirmReplace(ctx, isl, wrap, newSession({ mode: 'practice', island: isl.id, station: s.id, queue: queueFor(ctx, isl, s.id, 'practice') })) };
  });
  if (weak.length) btns.unshift({ t: '💪 לתרגל את מה שקשה לי (' + weak.length + ')', fn: () => {
    const q = weakQueue(entries, weak);
    confirmReplace(ctx, isl, wrap, newSession({ mode: 'practice', island: isl.id, station: null, part: isl.part ? isl.part.id : null, queue: q }));
  } });
  btns.push({ t: 'סגירה', alt: true });
  sheet(wrap, isl.practiceOpen ? 'תרגול ממוקד 🎯' : 'מצב אימון ⭐', isl.practiceOpen ? 'בוחרים נושא ומתרגלים. בכל סבב השאלות מתחלפות, ובסופו מקבלים כוכב אימון ⭐' : 'בוחרים נושא שכבר עברת ומתרגלים שוב. בסוף כל סבב מקבלים כוכב אימון.', btns);
}

/** חלון קטן בתוך הדף (לא alert – לא עובד בכל מקום) */
export function sheet(wrap, title, text, buttons) {
  const back = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
  const close = () => { if (back.parentNode) back.parentNode.removeChild(back); };
  const box = h('div', { class: 'sheet' }, h('h2', { text: title }), h('p', { text: text }));
  buttons.forEach(b => box.appendChild(h('button', { class: 'sheet-btn' + (b.alt ? ' alt' : '') + (b.sub ? ' two-line' : ''), type: 'button', disabled: b.disabled ? true : null,
    onclick: () => { close(); snd.tap(); if (b.fn) b.fn(); } }, b.sub ? [h('b', { text: b.t }), h('small', { text: b.sub })] : b.t)));
  back.appendChild(box);
  back.addEventListener('click', e => { if (e.target === back) close(); });
  document.body.appendChild(back);
  const first = box.querySelector('button:not([disabled])'); if (first) first.focus();
}
