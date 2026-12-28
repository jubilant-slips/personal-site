/*
 * The journal page: the list of entries, newest first, and the reader for one of them.
 * The address is the state, journal.html for the list and journal.html#id for an entry,
 * so entries have links that last and the browser's Back button works by itself.
 * Needs: Dom, Pixel, Story, Scenes
 */
(function () {
  'use strict';

  const { el, colorVars } = Dom;

  Pixel.setLook(Story.config && Story.config.look);
  const problems = Story.validateJournal({ sprites: Object.keys(Pixel.ITEMS) });
  // An entry with a mistake is named above the list; the others can still be read.
  const entries = Story.entries().filter(entry => Story.item(entry.item) && Array.isArray(entry.text));
  const words = Story.config.journal;
  const main = document.querySelector('main');
  const view = el('div', { class: 'journal-view' });
  let room = null;
  let shown = '';

  const actOf = item => Story.acts[Story.item(item.id).act];
  const sprite = (item, scale) => Pixel.item(item.sprite, actOf(item).color, scale);
  const when = entry => el('time', {
    class: 'journal-when', datetime: entry.date,
    text: new Date(`${entry.date}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }),
  });
  const canvas = label => el('canvas', { class: 'px journal-scene', width: Scenes.W, height: Scenes.H, role: 'img', 'aria-label': label });

  // The title screen's room, moving unless the reader asks for less motion.
  function titleRoom() {
    const picture = canvas(`${Story.config.name} at his desk with a cup of tea.`);
    room = Scenes.mount(Scenes.get('title-room'), picture, Pixel.GRAY, Story.acts);
    room.render();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) room.start();
    return picture;
  }

  // The scene of the moment that gives the entry's item, as it looks once that moment has played.
  function momentScene(item) {
    const act = actOf(item);
    const at = (act.beats || []).findIndex(beat => beat.item === item.id);
    const nameAt = k => (act.stages && k >= 0 ? act.stages[k] : act.scene);
    const scene = Scenes.get(nameAt(at), act);
    const picture = canvas(`${Story.config.name} in the scene from ${Story.name(act)}: ${act.title}.`);
    const stage = Scenes.mount(scene, picture, act.color, Story.acts);
    (act.beats || []).slice(0, at + 1).forEach((beat, k) => { if (beat.cue && nameAt(k) === nameAt(at)) stage.settle(beat.cue); });
    stage.render();
    Pixel.paint(picture.getContext('2d'), Pixel.heroGrid(act.hero.gear, act.hero), act.color, scene.heroX, Scenes.GROUND - 22, 1);
    return picture;
  }

  function list() {
    if (!entries.length) {
      return el('div', { class: 'journal-empty' }, titleRoom(), el('p', { text: words.empty }));
    }
    return el('div', { class: 'journal-index' }, titleRoom(),
      el('ul', { class: 'journal-list' }, entries.map(entry => {
        const item = Story.item(entry.item);
        return el('li', {}, el('a', { class: 'journal-row', href: `#${entry.id}`, 'data-entry': entry.id, style: colorVars(actOf(item)) },
          el('span', { class: 'journal-slot', 'aria-hidden': 'true' }, sprite(item, 2)),
          el('span', {}, when(entry), el('span', { class: 'journal-row-title', text: entry.title })),
          el('span', { class: 'journal-caret', 'aria-hidden': 'true', text: '›' })));
      })));
  }

  function reader(i) {
    const entry = entries[i];
    const item = Story.item(entry.item);
    const turn = (other, side, label) => (other ? el('a', { class: `btn journal-${side}`, href: `#${other.id}`, text: label }) : null);
    return el('article', { class: 'journal-read', style: colorVars(actOf(item)) },
      el('a', { class: 'journal-all', href: '#', text: `← ${words.all}` }),
      el('div', { class: 'journal-spread' },
        momentScene(item),
        el('div', { class: 'journal-prose' },
          when(entry),
          el('h2', { tabindex: '-1', text: entry.title }),
          entry.text.map(paragraph => el('p', { text: paragraph }))),
        el('div', { class: 'journal-quote' }, sprite(item, 2), el('p', { text: item.line }))),
      entries.length > 1 ? el('nav', { class: 'journal-turn' },
        turn(entries[i - 1], 'newer', `← ${words.newer}`),
        turn(entries[i + 1], 'older', `${words.older} →`)) : null);
  }

  // Draws what the address names. An address that names no entry shows the list.
  function show() {
    const i = entries.findIndex(entry => `#${entry.id}` === location.hash);
    shown = i < 0 ? '' : entries[i].id;
    if (room) { room.stop(); room = null; }
    view.replaceChildren(i < 0 ? list() : reader(i));
    document.title = [i < 0 ? null : entries[i].title, words.title, Story.config.fullName].filter(Boolean).join(' · ');
  }

  // After a move within the page, focus lands on the new entry's title, or back on the row it was opened from.
  function moved() {
    const from = shown;
    show();
    if (shown) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      view.querySelector('h2').focus({ preventScroll: true });
    } else if (from) view.querySelector(`[data-entry="${from}"]`).focus();
  }

  const last = Story.acts.at(-1);
  main.append(el('div', { class: 'journal-frame' },
    el('header', { class: 'journal-top' },
      Pixel.hero('none', last.color, 2),
      el('span', { class: 'journal-name', text: Story.config.fullName }),
      el('a', { class: 'journal-back', href: 'index.html#top', text: `← ${words.back}` })),
    el('div', { class: 'journal-strip', 'aria-hidden': 'true' }, Story.acts.map(act => el('i', { style: `background:${act.color.base}` }))),
    el('h1', { text: words.title }),
    problems.length ? el('ul', { class: 'journal-problems' }, problems.map(problem => el('li', { text: problem }))) : null,
    view));
  show();
  window.addEventListener('hashchange', moved);
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && shown) location.hash = ''; });
  window.JournalPage = { show };
  document.documentElement.dataset.ready = 'true';
})();
