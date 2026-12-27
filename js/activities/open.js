// open.js — שאלה פתוחה: עונים בעל פה, חושפים תשובה לדוגמה, ומעריכים בעצמנו. בלי ציון ובלי קנס.
// "אמרתי משהו דומה" או "עוד לא" – בשתיהן ממשיכים. "עוד לא" מחזירה את השאלה בסבב התיקון וברשימת החיזוק.
// היהלום ניתן פעם אחת, בלי קשר לבחירה (נקבע ב-station.js: יהלום על כל שאלה שנפתרה במסע).
import { h, clear, rich } from '../ui/dom.js';
import { LAYER_NAME } from '../ui/story.js';

export default {
  type: 'open',
  kindLabel: 'שאלה פתוחה – עונים בעל פה',
  doneLabel: st => (st.self === 'no' ? 'נחזור על זה עוד מעט 🙂' : 'כל הכבוד! ✓'),
  init() { return { stage: 'think', self: null, wrongs: 0, revealed: false, solved: false }; },
  render(root, item, st, api) {
    const box = h('div', { class: 'open-act' }); root.appendChild(box);
    draw();
    function draw() {
      clear(box);
      box.appendChild(h('h2', { class: 'prompt' }, rich(item.prompt)));
      if (item.teacher) box.appendChild(h('div', { class: 'teacher-tag', text: '📝 משאלות החזרה של המורה' }));
      if (st.stage === 'think') {
        box.appendChild(h('p', { class: 'how', text: 'חשבי על התשובה ואמרי אותה בקול. אחר כך אפשר לראות תשובה לדוגמה.' }));
        box.appendChild(h('button', { class: 'next', type: 'button', onclick: () => { st.stage = 'shown'; api.progress(); draw(); } }, '👀 לחשוף תשובה לדוגמה'));
        return;
      }
      const ans = h('div', { class: 'sample' }, h('b', { text: 'תשובה לדוגמה:' }));
      (item.sample || []).forEach(s => ans.appendChild(h('div', { class: 'sample-line' + (s.layer && s.layer !== 'pshat' ? ' lay-' + s.layer : '') },
        s.layer && s.layer !== 'pshat' ? h('span', { class: 'st-layer', text: LAYER_NAME[s.layer] }) : null, rich(s.t))));
      box.appendChild(ans);
      if (st.solved) return;
      box.appendChild(h('p', { class: 'how', text: 'איך הלך לך?' }));
      box.appendChild(h('div', { class: 'opts two self' },
        h('button', { class: 'opt', type: 'button', onclick: () => done('yes') }, h('span', { class: 'e', text: '✅' }), h('span', { class: 't', text: 'אמרתי משהו דומה' })),
        h('button', { class: 'opt', type: 'button', onclick: () => done('no') }, h('span', { class: 'e', text: '🔁' }), h('span', { class: 't', text: 'עוד לא – אחזור על זה' }))));
    }
    function done(v) { st.self = v; st.wrongs = v === 'no' ? 1 : 0; st.solved = true; api.solved(); draw(); }
  }
};
