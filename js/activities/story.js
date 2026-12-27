// story.js — "לומדים עם ג׳רלד": קוראים את הסיפור פסקה אחרי פסקה, עם הסברים למילים קשות. אין כאן תשובה נכונה או שגויה.
import { h, clear } from '../ui/dom.js';
import { para } from '../ui/story.js';

export default {
  type: 'story',
  kindLabel: 'קוראים עם ג׳רלד',
  doneLabel: () => 'קראת את הסיפור! 📖',
  init() { return { shown: 1, wrongs: 0, revealed: false, solved: false }; },
  render(root, item, st, api) {
    const box = h('div', { class: 'story-act' }); root.appendChild(box);
    draw();
    function draw() {
      clear(box);
      box.appendChild(h('h2', { class: 'prompt st-title', text: item.story.title }));
      box.appendChild(h('p', { class: 'how', text: 'מילה צבועה? לוחצים עליה ומקבלים הסבר.' }));
      const paras = item.story.paras;
      paras.slice(0, st.shown).forEach(p => box.appendChild(para(p, item.story.words)));
      if (st.solved) return;
      if (st.shown < paras.length) box.appendChild(h('button', { class: 'next st-more', type: 'button', onclick: () => { st.shown++; api.changed(); draw(); const l = box.querySelectorAll('.st-para'); if (l.length) l[l.length - 1].scrollIntoView({ block: 'nearest' }); } }, 'המשך הסיפור ▼'));
      else box.appendChild(h('button', { class: 'next', type: 'button', onclick: () => { st.solved = true; api.solved(); draw(); } }, 'קראתי! ממשיכים ▶'));
    }
  }
};
