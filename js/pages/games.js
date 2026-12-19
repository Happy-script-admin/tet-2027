// Danh sách trò chơi: trạng thái theo giờ server, lượt còn lại, điểm tốt nhất của bạn.
import { h, fmtZoned, fmtDurText } from '../util.js';
import { S, onStore, serverNow, attemptsOf, attemptsLeft } from '../db.js';
import { ev, games, phase } from '../event.js';
import { computeLeaderboard, bestOf } from '../scoring.js';
import { asset, hasAsset } from '../assets.js';

export const KNOWN = ['envelope', 'memory', 'catch', 'guess', 'hunt'];
const THUMB = { envelope: 'envelope_closed', memory: 'memory_back', catch: 'catch_basket', hunt: 'hunt_item' };
const DATA_KEYS = new Set(['members', 'attempts', 'config', 'state', 'final']);

function setText(node, value) {
  const next = String(value ?? '');
  if (node.textContent !== next) node.textContent = next;
}

function setClass(node, value) {
  if (node.className !== value) node.className = value;
}

export default function gamesPage() {
  const sumTotal = h('b', '0');
  const sumRank = h('b', '—');
  const sumEl = h('div.gl-sum',
    h('div.gl-sum-cell', h('span.eyebrow', 'Tổng điểm'), sumTotal),
    h('div.gl-sum-cell', h('span.eyebrow', 'Thứ hạng'), sumRank));
  const listEl = h('div.gl-list');
  const emptyEl = h('p.muted.center', 'Chủ xị chưa thiết lập trò chơi nào.');
  const el = h('div.page.gl',
    h('span.eyebrow', 'Trò chơi'), h('h1.title-l', 'Thử vận may, thử tay nhanh'),
    h('p.muted.gl-intro', 'Mỗi trò mở theo lịch và có số lượt giới hạn. Điểm tốt nhất của mỗi trò được cộng vào tổng điểm xếp hạng.'),
    sumEl, listEl,
    h('p.center.small.muted', { style: { marginTop: '22px' } }, h('a.link-btn', { href: '#/rules' }, 'Luật chơi và cách tính điểm')));

  const thumb = (id) => {
    if (THUMB[id] && hasAsset(THUMB[id])) return h('img', { src: asset(THUMB[id]), alt: '', draggable: 'false' });
    return h('span.gl-emoji', id === 'guess' ? '🌸' : '🎲');
  };

  // Mỗi game chỉ tạo DOM một lần. Các lần đồng bộ sau chỉ sửa đúng nội dung thay đổi.
  function createCard(g, index) {
    const statusEl = h('span.pill', '');
    const titleEl = h('h2.gl-title', '');
    const descEl = h('p.gl-desc', '');
    const maxScoreEl = h('span', '');
    const timeRangeEl = h('span', '');
    const pipsEl = h('div.g-pips');
    const leftEl = h('span.gl-left', '');
    const bestEl = h('b', '—');
    const buttonEl = h('a.btn.gold.block', { href: '#/game/' + g.id }, 'Chơi ngay');

    const article = h('article.gl-card', { style: { '--i': index } },
      h('div.gl-thumb', thumb(g.id)),
      h('div.gl-main',
        h('div.gl-top', statusEl, titleEl),
        descEl,
        h('div.gl-meta', maxScoreEl, h('span.dot-sep'), timeRangeEl),
        h('div.gl-stats',
          h('div', h('small', 'Lượt'), pipsEl, leftEl),
          h('div', h('small', 'Điểm cao nhất'), bestEl)),
        buttonEl));

    function updateConfig(game, order, tz) {
      article.style.setProperty('--i', String(order));
      setText(titleEl, game.title);
      setText(descEl, game.desc || '');
      setText(maxScoreEl, `Tối đa ${game.maxScore} điểm`);
      setText(timeRangeEl, `${fmtZoned(game.openAt, tz, 'short')} → ${fmtZoned(game.closeAt, tz, 'short')}`);
    }

    function updateStats(game) {
      const attempts = attemptsOf(game.id);
      const used = Object.keys(attempts).length;
      const left = attemptsLeft(game.id);
      const best = bestOf(attempts).best;
      const maxAttempts = Math.max(0, Math.min(5, Number(game.maxAttempts) || 0));

      while (pipsEl.children.length < maxAttempts) pipsEl.append(h('i.g-pip'));
      while (pipsEl.children.length > maxAttempts) pipsEl.lastElementChild.remove();
      [...pipsEl.children].forEach((pip, i) => pip.classList.toggle('on', i < used));

      setText(leftEl, `còn ${left}/${game.maxAttempts}`);
      setText(bestEl, best ? String(best.score) : '—');
    }

    function updateStatus(game, now, tz, currentPhase) {
      const state = game.status;
      const left = attemptsLeft(game.id);
      const playable = KNOWN.includes(game.id);
      let label = 'Chơi ngay';
      let can = true;
      let statusText = '';
      let statusClass = 'pill';

      if (state === 'off') {
        statusText = 'Tạm đóng';
        label = 'Chưa mở';
        can = false;
      } else if (state === 'soon') {
        statusText = 'Sắp mở · ' + fmtDurText(game.openAt - now);
        label = 'Mở lúc ' + fmtZoned(game.openAt, tz, 'short');
        can = false;
        statusClass = 'pill soon';
      } else if (state === 'closed') {
        statusText = 'Đã đóng';
        label = 'Đã đóng';
        can = false;
        statusClass = 'pill closed';
      } else {
        statusText = 'Đang mở · còn ' + fmtDurText(game.closeAt - now);
        statusClass = 'pill open';
      }

      if (can && S.state.locked) { label = 'Sự kiện đã khóa'; can = false; }
      else if (can && currentPhase === 'final') { label = 'Đã chốt kết quả'; can = false; }
      else if (can && left <= 0) { label = 'Đã dùng hết lượt'; can = false; }
      else if (can && !playable) { label = 'Chưa có trò này'; can = false; }

      setText(statusEl, statusText);
      setClass(statusEl, statusClass);
      setText(buttonEl, label);
      if (can) {
        if (buttonEl.getAttribute('href') !== '#/game/' + game.id) buttonEl.setAttribute('href', '#/game/' + game.id);
        setClass(buttonEl, 'btn gold block');
        buttonEl.removeAttribute('aria-disabled');
        buttonEl.removeAttribute('tabindex');
      } else {
        buttonEl.removeAttribute('href');
        setClass(buttonEl, 'btn paper block');
        buttonEl.setAttribute('aria-disabled', 'true');
        buttonEl.setAttribute('tabindex', '-1');
      }
      article.classList.toggle('is-open', state === 'open' && can);
    }

    return {
      el: article,
      updateConfig,
      updateStats,
      updateStatus,
    };
  }

  const cards = new Map();

  function updateSummary() {
    const rows = computeLeaderboard({
      members: S.members,
      attempts: S.attempts,
      games: S.config.games,
      prizes: S.config.prizes,
    });
    const me = rows.find((r) => r.mid === S.session?.mid);
    setText(sumTotal, me ? me.total : 0);
    setText(sumRank, me && me.plays ? '#' + me.rank : '—');
  }

  function updateClock() {
    const now = serverNow();
    const tz = ev().tz;
    const currentPhase = phase(now);
    const list = games(now);
    for (const game of list) {
      cards.get(game.id)?.updateStatus(game, now, tz, currentPhase);
    }
  }

  function syncPage() {
    const now = serverNow();
    const tz = ev().tz;
    const currentPhase = phase(now);
    const list = games(now);
    const wanted = new Set(list.map((game) => game.id));

    // Bỏ riêng những game đã bị Admin xóa; giữ nguyên DOM của các game còn lại.
    for (const [id, view] of cards) {
      if (!wanted.has(id)) {
        view.el.remove();
        cards.delete(id);
      }
    }

    if (!list.length) {
      if (listEl.firstElementChild !== emptyEl) listEl.replaceChildren(emptyEl);
      updateSummary();
      return;
    }
    if (emptyEl.parentNode === listEl) emptyEl.remove();

    // Chỉ chèn game mới hoặc đổi thứ tự khi cấu hình thay đổi.
    list.forEach((game, index) => {
      let view = cards.get(game.id);
      if (!view) {
        view = createCard(game, index);
        cards.set(game.id, view);
      }

      const currentAtIndex = listEl.children[index] || null;
      if (currentAtIndex !== view.el) {
        // Khi Admin đổi thứ tự, không phát lại animation xuất hiện trên các thẻ đã có.
        if (view.el.parentNode === listEl) view.el.classList.add('no-enter');
        listEl.insertBefore(view.el, currentAtIndex);
      }

      view.updateConfig(game, index, tz);
      view.updateStats(game);
      view.updateStatus(game, now, tz, currentPhase);
    });

    updateSummary();
  }

  syncPage();
  const off = onStore((keys) => {
    if (keys.some((key) => DATA_KEYS.has(key))) syncPage();
    else if (keys.includes('clock')) updateClock();
  });
  // Chỉ cập nhật nhãn thời gian/trạng thái; không dựng lại danh sách hay thay thế thẻ DOM.
  const timer = setInterval(updateClock, 1000);

  return {
    el,
    destroy() {
      off?.();
      clearInterval(timer);
      cards.clear();
    },
  };
}
