// story.js — קטע סיפורי של תחנה: פסקאות קצרות, מילים קשות שאפשר ללחוץ עליהן, וסימון מקור (פסוק / חז״ל / מה שלמדנו בכיתה).
// משמש גם בפעילות "לומדים עם ג׳רלד" וגם בחלון "📖 הסיפור" שנפתח בכל שאלה – בלי קנס.
// פורמט: { title, paras: [{ t: 'טקסט עם [[מילה]] ו-**הדגשה**', layer: 'pshat'|'chazal'|'class', quote: true? }], words: { 'מילה': 'הסבר' } }
import { h, clear, rich } from './dom.js';
import { snd } from './fx.js';

export const LAYER_NAME = { pshat: 'פסוק ופשט', chazal: 'דברי חז״ל', class: 'מה שלמדנו בכיתה' };

/** פסקה אחת: מילים ב-[[...]] הופכות לכפתור שמציג הסבר מתחת לפסקה */
export function para(p, words) {
  const box = h('div', { class: 'st-para' + (p.quote ? ' quote' : '') + (p.layer && p.layer !== 'pshat' ? ' lay-' + p.layer : '') });
  if (p.layer && p.layer !== 'pshat') box.appendChild(h('span', { class: 'st-layer', text: LAYER_NAME[p.layer] }));
  const txt = h('p', { class: 'st-text' });
  const note = h('div', { class: 'st-note', 'aria-live': 'polite' });
  // אות שימוש ("ו", "ל") או סימן פיסוק שצמודים למילה צבועה נשארים איתה באותה שורה (st-glue)
  const parts = p.t.split(/\[\[(.+?)\]\]/), pre = {}, post = {};
  for (let i = 1; i < parts.length; i += 2) {
    parts[i + 1] = parts[i + 1].replace(/^[^\s*\u05D0-\u05EA]+/, m => { post[i] = m; return ''; });
    parts[i - 1] = parts[i - 1].replace(/[^\s*]+$/, m => { pre[i] = m; return ''; });
  }
  parts.forEach((chunk, i) => {
    if (i % 2 === 0) { if (chunk) txt.appendChild(rich(chunk)); return; }
    const w = chunk, ex = words && words[w];
    if (!ex) { txt.appendChild(document.createTextNode((pre[i] || '') + w + (post[i] || ''))); return; }
    txt.appendChild(h('span', { class: 'st-glue' }, pre[i], h('button', { class: 'st-word', type: 'button', 'aria-label': w + ' – מה זה?', text: w, onclick: () => {
      snd.tap(); clear(note); note.appendChild(h('b', { text: w + ': ' })); note.appendChild(document.createTextNode(ex)); note.className = 'st-note on';
    } }), post[i]));
  });
  box.appendChild(txt); box.appendChild(note);
  return box;
}

/** חלון "📖 הסיפור" – פתיחה חוזרת בלי קנס */
export function openStory(story) {
  const back = h('div', { class: 'modal st-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'הסיפור' });
  const sheet = h('div', { class: 'sheet story-sheet' });
  const close = () => { if (back.parentNode) back.parentNode.removeChild(back); };
  sheet.appendChild(h('div', { class: 'tb-head' }, h('span', { class: 'tb-icon', text: '📖' }), h('h2', { text: story.title }),
    h('button', { class: 'round-btn', type: 'button', 'aria-label': 'סגירה', text: '✕', onclick: () => { snd.tap(); close(); } })));
  sheet.appendChild(h('p', { class: 'tb-sub', text: 'אפשר לקרוא שוב כמה שרוצים – זה לא רמז ולא נחשב טעות.' }));
  story.paras.forEach(p => sheet.appendChild(para(p, story.words)));
  sheet.appendChild(h('button', { class: 'next', type: 'button', onclick: () => { snd.tap(); close(); } }, 'חזרה לשאלה'));
  back.appendChild(sheet);
  back.addEventListener('click', e => { if (e.target === back) close(); });
  document.body.appendChild(back);
  const b = sheet.querySelector('.round-btn'); if (b) b.focus();
}
