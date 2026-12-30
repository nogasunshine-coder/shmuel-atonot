// tf.js — נכון או לא נכון. שתי אפשרויות בלבד: אחרי טעות אחת התשובה כבר ידועה, ולכן נחשבת "נחשפה".
// עם item.fix (משפט "לא נכון" מדף החזרה): אחרי הבחירה הנכונה יש שלב תיקון, כמו במבחן –
// אומרים בקול משפט מתוקן, חושפים תיקון לדוגמה וממשיכים. בלי ציון ובלי קנס.
import { h, rich, shake, clear } from '../ui/dom.js';
import { pickHint } from './mc.js';

export default {
  type: 'tf',
  kindLabel: 'נכון או לא נכון?',
  init() { return { tried: [], wrongs: 0, revealed: false, solved: false, picked: false, fix: null }; },
  render(root, item, st, api) {
    const hasFix = !!(item.fix && item.answer === false);
    root.appendChild(h('h2', { class: 'prompt tf-statement' }, rich(item.statement)));
    const grid = h('div', { class: 'opts two tf', role: 'group', 'aria-label': 'נכון או לא נכון' });
    const btns = [true, false].map(v => {
      const k = v ? 't' : 'f';
      const b = h('button', { class: 'opt tf-' + k, type: 'button' }, h('span', { class: 'e', 'aria-hidden': 'true', text: v ? '✔️' : '✖️' }), h('span', { class: 't', text: v ? 'נכון' : 'לא נכון' }));
      const paint = () => {
        const tried = st.tried.indexOf(k) >= 0;
        b.classList.toggle('tried', tried);
        const done = st.solved || st.picked;
        b.classList.toggle('right', done && v === item.answer);
        b.classList.toggle('glow', !done && st.revealed && v === item.answer);
        b.setAttribute('aria-disabled', done || tried ? 'true' : 'false');
      };
      b._paint = paint; paint();
      b.addEventListener('click', () => {
        if (st.solved || st.picked || st.tried.indexOf(k) >= 0) return;
        if (v === item.answer && hasFix) { st.picked = true; st.fix = 'think'; btns.forEach(x => x._paint()); api.progress(); drawFix(); return; }
        if (v === item.answer) { st.solved = true; btns.forEach(x => x._paint()); api.solved(); return; }
        st.tried.push(k); st.wrongs++; st.revealed = true;
        btns.forEach(x => x._paint()); shake(b);
        api.wrong(pickHint(item, st.wrongs));
      });
      return b;
    });
    btns.forEach(b => grid.appendChild(b));
    root.appendChild(grid);
    const fixBox = h('div', { class: 'tf-fix open-act' }); root.appendChild(fixBox);
    if (st.picked) drawFix();
    function drawFix() {
      clear(fixBox);
      fixBox.appendChild(h('p', { class: 'how', text: 'נכון – המשפט לא נכון! עכשיו תקני אותו: אמרי בקול משפט מתוקן ומדויק.' }));
      if (st.fix === 'think') {
        fixBox.appendChild(h('button', { class: 'next', type: 'button', onclick: () => { st.fix = 'shown'; api.progress(); drawFix(); } }, '👀 לחשוף תיקון לדוגמה'));
        return;
      }
      const ans = h('div', { class: 'sample' }, h('b', { text: 'תיקון לדוגמה:' }));
      (item.fix.sample || []).forEach(x => ans.appendChild(h('div', { class: 'sample-line' }, rich(x.t))));
      fixBox.appendChild(ans);
      if (!st.solved) fixBox.appendChild(h('button', { class: 'next', type: 'button', onclick: () => { st.solved = true; api.solved(); } }, 'הבנתי, ממשיכים'));
    }
  }
};
