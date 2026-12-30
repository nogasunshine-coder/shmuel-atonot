// parts.js — אי עם כמה חלקים (למשל: חלק א׳ ח׳–ט׳, חלק ב׳ י׳–י״א). לוגיקה טהורה, בלי DOM.
//
// כל חלק הוא "תצוגה" של אותו אי: אותו מזהה אי, אותו מפתח שמירה ואותם מזהי תחנות ושאלות.
// לכן ההתקדמות (יהלומים, תחנות שהושלמו, רשימת חיזוק) לא זזה ולא מתאפסת כשמוסיפים חלק.
// אי בלי parts מתנהג בדיוק כמו קודם.
//
// בקובץ האי:
//   parts: [{ id, title, name, trail, stations:[ids], finale:'final' | 'final-all', map:'map.png', start, path }]
//   finale    – האתגר של החלק הראשון (ההישג נשמר ב-trophy, כמו תמיד)
//   finaleAll – האתגר המצטבר: { id, title, pos, count, badge, fixed:[ids], quota:{ch:n}, exclude:[keys], items:[...] }
//               ההישג נשמר ב-trophyAll. לכל תחנה יש ch (פרק) כדי שהמכסה תייצג כל פרק.

export function hasParts(isl) { return Array.isArray(isl.parts) && isl.parts.length > 1; }

export function partOf(isl, partId) {
  if (!hasParts(isl)) return null;
  return isl.parts.filter(p => p.id === partId)[0] || isl.parts[0];
}

/** החלק שבו נמצאת תחנה (או null). */
export function partOfStation(isl, sid) {
  if (!hasParts(isl)) return null;
  return isl.parts.filter(p => p.stations.indexOf(sid) >= 0)[0] || null;
}

/** האתגר של חלק: finale (החלק הראשון) או finaleAll. */
export function finaleOfPart(isl, part) {
  if (!part) return isl.finale;
  return part.finale === (isl.finaleAll && isl.finaleAll.id) ? isl.finaleAll : isl.finale;
}

/** האתגר של סבב (לפי החלק שנשמר בסבב). */
export function finaleOfSession(isl, s) { return finaleOfPart(isl, s && s.part ? partOf(isl, s.part) : null); }

/** האם ההישג של האתגר הזה כבר הושג. */
export function trophyOf(st, isl, fin) { return fin && isl.finaleAll && fin.id === isl.finaleAll.id ? !!st.trophyAll : !!st.trophy; }

/** תצוגת חלק: עותק רדוד של האי עם התחנות, השביל והאתגר של החלק בלבד. */
export function partView(isl, partId) {
  if (!hasParts(isl)) return isl;
  const part = partOf(isl, partId);
  const v = Object.assign({}, isl);
  v.stations = isl.stations.filter(s => part.stations.indexOf(s.id) >= 0);
  v.finale = finaleOfPart(isl, part);
  if (part.path) v.map = { start: part.start || part.path[0], path: part.path };
  v.part = part;
  return v;
}

/** איזה חלק להציג: מה שנבחר בפעם האחרונה; בלי בחירה – החלק הראשון שלא הושלם. */
export function defaultPart(isl, st) {
  if (!hasParts(isl)) return null;
  if (st.part && isl.parts.some(p => p.id === st.part)) return st.part;
  const open = isl.parts.filter(p => p.stations.some(id => st.stationsDone.indexOf(id) < 0))[0];
  return (open || isl.parts[0]).id;
}

/** כמה תחנות הושלמו בחלק. */
export function partCounts(st, part) {
  return { done: part.stations.filter(id => st.stationsDone.indexOf(id) >= 0).length, total: part.stations.length };
}

/** כל השאלות שיכולות להיכנס לרשימת חיזוק – כולל השאלות הקבועות של האתגר המצטבר. */
export function allEntries(isl) {
  const all = [];
  isl.stations.forEach(st => st.items.filter(it => it.type !== 'story').forEach(it => all.push({ key: st.id + '/' + it.id, station: st.id, item: it })));
  if (isl.finaleAll && isl.finaleAll.items) isl.finaleAll.items.forEach(it => all.push({ key: isl.finaleAll.id + '/' + it.id, station: isl.finaleAll.id, item: it }));
  return all;
}
