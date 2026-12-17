import { h } from '../util.js';
import { S } from '../db.js';
import { wishForm } from './wishform.js';
import { toast, divider } from '../ui.js';

export default function wish({ nav }) {
  const name = S.members[S.session.mid]?.name || 'bạn';
  const el = h('div.page.bare.wish-page',
    h('span.eyebrow', 'Bước cuối trước khi vào xuân'),
    h('h1.title-xl', { style: { margin: '10px 0 8px' } }, `Chào ${name},`),
    h('p.lead', 'Hãy viết một lời chúc Tết gửi cả nhóm. Mọi người sẽ đọc nó trong hộp thư, và bạn cũng sẽ đọc lời chúc của từng người.'),
    divider(),
    wishForm({ submitLabel: 'Gửi lời chúc và vào xuân', onDone: () => { toast('Đã gửi lời chúc. Chúc mừng năm mới!'); nav('home'); } }));
  return { el };
}
