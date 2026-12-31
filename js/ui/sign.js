// sign.js — שלט מסך הפתיחה: כותרת ותת־כותרת בתוך שלט אחד. רכיב משותף לכל האיים ולמנוע המאוחד.
// לפי העיצוב המאושר של אי הטעמים. הלוגו של NI נשאר מחוץ לשלט.
// • הצבעים מגיעים מהאי: רקע השלט (--wood-l) והנקודות (--wood) כמו קודם. תת־הכותרת בצבע --sign-sub,
//   ובלי הגדרה – בצבע הכהה של האי (--accentDark).
// • הגופן: הכותרת בגופן של האי. תת־כותרת באנגלית יכולה לקבל גופן משלה (--sign-sub-font-en).
// • כיוון: כל שורה מקבלת כיוון לפי השפה – עברית, אנגלית (ltr) או שילוב (dir=auto).
import { h } from './dom.js';

const LATIN = /[A-Za-z]/, HEB = /[\u0590-\u05FF]/;
/** 'he' | 'en' | 'mixed' (שתי השפות) | 'none' */
export function langOf(t) {
  const l = LATIN.test(t || ''), he = HEB.test(t || '');
  return l && he ? 'mixed' : l ? 'en' : he ? 'he' : 'none';
}
function line(cls, text) {
  const k = langOf(text);
  const a = { class: cls + ' ts-' + k, text: text };
  if (k === 'en') { a.dir = 'ltr'; a.lang = 'en'; } else if (k === 'mixed') a.dir = 'auto';
  return h('span', a);
}
/** השלט: <h1 class="logo-title title-sign"> עם שורת כותרת ושורת תת־כותרת (לא חובה). */
export function titleSign(title, subtitle) {
  return h('h1', { class: 'logo-title title-sign' + (subtitle ? ' has-sub' : '') },
    line('ts-title', title), subtitle ? line('ts-sub', subtitle) : null);
}
