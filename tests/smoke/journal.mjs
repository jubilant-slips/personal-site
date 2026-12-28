// The personal journal: the links on the title screen and in the bar, journal.html with no entries, one and several,
// and moving between entries by click, keyboard, touch, address and the browser's Back button.
// The entries are test-only, in a copy of the site: their words are the story's own moments,
// so no journal writing is kept in the repository, and new entries never change these checks.
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { check, open, scrollTo, SITE } from './helpers.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// Listed out of date order on purpose.
const FIXTURES = `[
  { id: 'the-mountains', date: '2018-06-01', title: 'The mountains', item: 'skis', text: told('denver', 0, 1) },
  { id: 'the-holiday-rush', date: '1999-12-01', title: 'The holiday rush', item: 'box', text: told('early-years', 2, 3) },
  { id: 'the-leap', date: '2022-05-01', title: 'The leap', item: 'rubber-duck', text: told('year-off', 0, 3) },
]`;

function copyWith(entries) {
  const dir = mkdtempSync(path.join(tmpdir(), 'journal-'));
  ['journal.html', 'index.html', 'css', 'engine', 'story', 'vendor'].forEach(name => cpSync(path.join(root, name), path.join(dir, name), { recursive: true }));
  writeFileSync(path.join(dir, 'story', 'recipes', 'journal.js'),
    `const told = (id, from, to) => Story.acts.find(a => a.id === id).beats.slice(from, to).map(b => b.text);\nStory.journal(${entries});\n`);
  return { dir, url: pathToFileURL(path.join(dir, 'journal.html')).href };
}

// helpers.open always starts on the story page; the journal is opened from there.
async function openJournal(browser, url, options) {
  const opened = await open(browser, options);
  await opened.page.goto(url);
  await opened.page.waitForSelector('html[data-ready="true"]');
  return opened;
}

const titles = page => page.$$eval('.journal-row-title', t => t.map(x => x.textContent));
const heading = page => page.textContent('.journal-read h2');
const turns = page => page.$$eval('.journal-turn a', a => a.map(x => x.textContent));
const focused = page => page.evaluate(() => document.activeElement.dataset.entry || document.activeElement.textContent);
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const roomPixels = page => page.$eval('.journal-scene', c => c.toDataURL());
const boxes = (page, selectors) => page.evaluate(list => list.map(s => { const r = document.querySelector(s).getBoundingClientRect(); return { left: r.left, top: r.top, bottom: r.bottom, right: r.right, height: r.height }; }), selectors);
const reached = (page, title) => page.waitForFunction(t => document.querySelector('.journal-read h2')?.textContent === t, title, { timeout: 3000 });

export default async function journal(browser) {
  console.log('\nThe personal journal');

  // The title screen's link, on the shipped site.
  for (const [width, height] of [[1440, 900], [412, 915], [320, 568]]) {
    const { context, page, errors } = await open(browser, { viewport: { width, height }, reducedMotion: 'reduce' });
    const [hint, link, note] = await boxes(page, ['.intro-hint', '.intro-journal a', '.intro-note a']);
    check(await page.textContent('.intro-journal a') === 'Personal journal →' && hint.bottom <= link.top && link.bottom <= note.top && link.height >= 44 && await noOverflow(page),
      `at ${width} x ${height} Personal journal sits between the scroll hint and the LinkedIn link, tall enough to tap`);
    await page.click('.intro-journal a');
    await page.waitForSelector('.journal-view');
    check(page.url() === new URL('journal.html', SITE).href && context.pages().length === 1 && await page.textContent('h1') === 'Personal journal' && await noOverflow(page),
      `at ${width} x ${height} the link opens journal.html in the same tab, and it fits the width`);
    await page.click('.journal-back');
    await page.waitForSelector('.intro-start');
    check(page.url() === `${new URL(SITE).href}#top` && await page.evaluate(() => window.scrollY) === 0, `at ${width} x ${height} My story returns to the welcome`);
    await page.goBack();
    await page.waitForSelector('.journal-view');
    check(errors.length === 0, `at ${width} x ${height}, no console errors or warnings${errors.length ? ` (${errors.join(' | ')})` : ''}`);
    await context.close();
  }

  // The bar's link, asked for so the journal is reachable from anywhere in the story, on the narrowest
  // phone, a common one and a desktop, and at the widths around each change of the bar's layout.
  for (const [width, height] of [[320, 568], [360, 740], [390, 844], [412, 915], [760, 800], [960, 800], [1100, 800], [1440, 900]]) {
    const phone = width < 760;
    const { context, page, errors } = await open(browser, { viewport: { width, height }, hasTouch: phone, isMobile: phone, reducedMotion: 'reduce' });
    await scrollTo(page, await page.evaluate(() => document.querySelector('#act-denver').getBoundingClientRect().top + window.scrollY));
    const bar = await page.$$eval('.hud-me, .pip, .hud-journal, .hud-hello, .hud-sheet', controls => controls
      .map(c => c.getBoundingClientRect()).filter(r => r.width).map(r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })));
    const crowded = bar.filter((a, i) => a.left < 0 || a.right > width || bar.slice(i + 1).some(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
    check(await page.isVisible('.hud-journal') && crowded.length === 0, `at ${width} x ${height} the bar shows the journal, and no control covers another or leaves the screen`);
    const [badge] = await boxes(page, ['.hud-new']);
    check(badge.right > 0 && badge.right <= width, `at ${width} x ${height} the Sheet button's new-item dot is whole on screen`);
    await page.click('.hud-hello');
    const [menu] = await boxes(page, ['#hello-menu']);
    check(menu.left >= 0 && menu.right <= width, `at ${width} x ${height} the Say hello panel still opens on screen`);
    await page.keyboard.press('Escape');
    if (phone) await page.tap('.hud-journal');
    else {
      await page.focus('.hud-journal');
      await page.keyboard.press('Enter');
    }
    await page.waitForSelector('.journal-view');
    check(page.url() === new URL('journal.html', SITE).href && context.pages().length === 1 && errors.length === 0,
      `at ${width} x ${height} ${phone ? 'a tap' : 'the keyboard'} on it opens the journal from the middle of the story`);
    await context.close();
  }

  const empty = copyWith('[]');
  const one = copyWith(`[{ id: 'the-leap', date: '2022-05-01', title: 'The leap', item: 'rubber-duck', text: told('year-off', 0, 3) }]`);
  const three = copyWith(FIXTURES);
  try {
    for (const [width, height] of [[1440, 900], [320, 568]]) {
      const { context, page, errors } = await openJournal(browser, empty.url, { viewport: { width, height }, reducedMotion: 'reduce' });
      check(await page.textContent('.journal-empty p') === 'No entries yet.' && await page.$('.journal-row') === null && await page.isVisible('.journal-scene') && await noOverflow(page),
        `at ${width} x ${height} a journal with no entries shows the room and No entries yet`);
      const before = await roomPixels(page);
      await page.waitForTimeout(700);
      check(await roomPixels(page) === before, 'with reduced motion the room holds still');
      check(errors.length === 0, 'no console errors or warnings');
      await context.close();
    }
    {
      const { context, page } = await openJournal(browser, empty.url, { viewport: { width: 1440, height: 900 } });
      const before = await roomPixels(page);
      await page.waitForTimeout(700);
      check(await roomPixels(page) !== before, 'with motion on, the room moves as it does on the title screen');
      await context.close();
    }
    {
      const { context, page, errors } = await openJournal(browser, one.url, { viewport: { width: 412, height: 915 } });
      check((await titles(page)).join() === 'The leap', 'a journal with one entry lists it');
      await page.click('.journal-row');
      await reached(page, 'The leap');
      check(await page.$('.journal-turn') === null && await page.isVisible('.journal-all') && errors.length === 0, 'its reader offers All entries and neither Newer nor Older');
      await context.close();
    }

    const { context, page, errors } = await openJournal(browser, three.url, { viewport: { width: 1440, height: 900 } });
    check((await titles(page)).join() === 'The leap,The mountains,The holiday rush', 'entries are listed newest first');
    const [roomBox, listBox] = await boxes(page, ['.journal-scene', '.journal-list']);
    check(roomBox.right <= listBox.left, 'on a desktop the room sits left of the list');
    await page.click('[data-entry="the-leap"]');
    await reached(page, 'The leap');
    const words = await page.evaluate(() => ({ told: Story.acts.find(a => a.id === 'year-off').beats.map(b => b.text), line: Story.item('rubber-duck').line }));
    check(page.url() === `${three.url}#the-leap` && (await page.$$eval('.journal-prose p', p => p.map(x => x.textContent))).join('|') === words.told.join('|')
      && await page.textContent('.journal-quote') === words.line && await page.textContent('.journal-when') === 'May 1, 2022',
      'a row opens its entry at its own address, with its date, its paragraphs and its item line');
    const [scene, prose] = await boxes(page, ['.journal-scene', '.journal-prose']);
    check(scene.right <= prose.left, 'on a desktop the picture sits beside the passage');
    check(await focused(page) === 'The leap', 'focus lands on the entry title');
    check((await turns(page)).join() === 'Older →', 'the newest entry offers Older only');
    await page.click('.journal-older');
    await reached(page, 'The mountains');
    check((await turns(page)).join() === '← Newer,Older →', 'a middle entry offers Newer and Older');
    await page.click('.journal-older');
    await reached(page, 'The holiday rush');
    check((await turns(page)).join() === '← Newer', 'the oldest entry offers Newer only');
    await page.click('.journal-newer');
    await reached(page, 'The mountains');
    await page.goBack();
    await reached(page, 'The holiday rush');
    check(page.url() === `${three.url}#the-holiday-rush`, 'the browser Back button returns to the entry before');
    await page.click('.journal-all');
    await page.waitForSelector('.journal-list');
    check(await focused(page) === 'the-holiday-rush', 'All entries returns to the list with focus on the row of the entry just read');
    await page.goBack();
    await reached(page, 'The holiday rush');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.journal-list');
    check(await focused(page) === 'the-holiday-rush', 'Escape returns to the list the same way');
    await page.focus('[data-entry="the-mountains"]');
    await page.keyboard.press('Enter');
    await reached(page, 'The mountains');
    await page.keyboard.press('Tab');
    check(await focused(page) === '← Newer', 'by keyboard, Enter opens a row and Tab moves on to Newer');
    await page.goBack();
    await page.waitForSelector('.journal-list');
    check(await focused(page) === 'the-mountains', 'Back to the list puts focus on the row it was opened from');
    await page.goto(`${three.url}#the-mountains`);
    await page.reload();
    await page.waitForSelector('html[data-ready="true"]');
    check(await heading(page) === 'The mountains', 'a link to an entry opens it directly from disk');
    await page.goto(`${three.url}#no-such-entry`);
    await page.reload();
    await page.waitForSelector('html[data-ready="true"]');
    check((await titles(page)).length === 3, 'a link that names no entry shows the list');
    check(errors.length === 0, `no console errors or warnings${errors.length ? ` (${errors.join(' | ')})` : ''}`);
    await context.close();

    for (const [width, height] of [[412, 915], [320, 568]]) {
      const { context, page, errors } = await openJournal(browser, three.url, { viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      const [room, list] = await boxes(page, ['.journal-scene', '.journal-list']);
      const fits = await noOverflow(page);
      await page.tap('[data-entry="the-leap"]');
      await reached(page, 'The leap');
      const [scene, prose, quote, all, older] = await boxes(page, ['.journal-scene', '.journal-prose', '.journal-quote', '.journal-all', '.journal-older']);
      check(room.bottom <= list.top && scene.bottom <= prose.top && prose.bottom <= quote.top && fits && await noOverflow(page),
        `at ${width} x ${height} the room stacks above the list, and the picture, passage and quote stack in that order`);
      check(all.height >= 44 && older.height >= 44 && await page.evaluate(() => window.scrollY) === 0, `at ${width} x ${height} an entry opens at its top, with controls tall enough to tap`);
      await page.tap('.journal-older');
      await reached(page, 'The mountains');
      await page.tap('.journal-all');
      await page.waitForSelector('.journal-list');
      const [row] = await boxes(page, ['[data-entry="the-mountains"]']);
      check(row.top >= 0 && row.bottom <= height && errors.length === 0, `at ${width} x ${height} touch moves through the entries, and All entries brings the row just read into view`);
      await context.close();
    }
  } finally {
    [empty, one, three].forEach(copy => rmSync(copy.dir, { recursive: true, force: true }));
  }
}
