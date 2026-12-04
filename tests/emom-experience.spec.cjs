// v46 — the EMOM as a workout clock, EMOM performance feedback, and the rest
// between exercises (4 Dec 2026). Builds on v45: an EMOM minute is recorded only
// by its Done (runner-v44.spec E01-E10). Needs the locally built program package
// (private/, git-ignored course content); skips without it.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const P = require('../program.js');

const PKG_FILE = path.join(__dirname, '..', 'private', 'beginner-program.json');
const HAVE = fs.existsSync(PKG_FILE);
const pkg = HAVE ? JSON.parse(fs.readFileSync(PKG_FILE, 'utf8')) : null;
const C = HAVE ? P.applyClarifications(pkg) : null;
test.skip(!HAVE, 'program package not built on this machine');

const LEGACY_SESSION = [{ id: 'cs_legacy_1', kind: 'strength', templateId: 'pullup_ladder', date: '2026-10-01T10:00:00.000Z', exercises: [] }];

// ---- helpers (as in runner-v44.spec.cjs) -------------------------------------------
async function existingAthlete(page) {
  await page.goto('index.html');
  await page.evaluate((sessions) => {
    localStorage.clear();
    localStorage.setItem('spc_c_profile', JSON.stringify({ onboarded: true, activeWorld: 'muscleup', days: [0, 2, 4], duration: 'normal' }));
    localStorage.setItem('spc_c_sessions', JSON.stringify(sessions));
  }, LEGACY_SESSION);
  await page.reload();
  await expect(page.locator('.fp-node.current')).toBeVisible({ timeout: 15000 });
}
async function addEvents(page, evs) {
  await page.evaluate((list) => {
    let s = JSON.parse(localStorage.getItem('spc_c_program'));
    list.forEach((e) => { s = window.CoachProgram.addEvent(s, e); });
    localStorage.setItem('spc_c_program', JSON.stringify(s));
  }, evs);
  await page.reload();
  await expect(page.locator('.fp-path, .fp-wh, .fp-runcard').first()).toBeVisible({ timeout: 15000 });
}
const moveTo = (page, start) => addEvents(page, [{ type: 'repositioned', start, basis: 'athlete' }]);
async function openRun(page, id) {
  await page.locator('.fp-week [data-pw="' + id + '"]').click();
  await page.locator('[data-startpw]').click();
  await expect(page.locator('.fp-runcard')).toBeVisible();
}
async function next(page, n) { for (let i = 0; i < n; i++) await page.locator('[data-next]').click(); }
async function finishRun(page) {
  await page.locator('[data-finishrun]').click();
  const anyway = page.locator('[data-finishanyway]');
  if (await anyway.isVisible()) await anyway.click();
}
const storedRun = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('spc_c_programrun')));
async function pause(page) { const t = await page.evaluate(() => Date.now()); await page.clock.pauseAt(t + 1000); }
async function speaker(page) {
  await page.addInitScript(() => {
    window.__tones = [];
    const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {} });
    class Ctx {
      constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
      resume() {}
      createGain() { return { gain: param(), connect() {} }; }
      createOscillator() {
        const f = {}; Object.defineProperty(f, 'value', { set: (v) => window.__tones.push(v), get: () => 0 });
        return { frequency: f, type: '', connect() {}, start() {}, stop() {} };
      }
    }
    window.AudioContext = Ctx; window.webkitAudioContext = Ctx;
  });
}
const tones = (page) => page.evaluate(() => window.__tones);
const clearTones = (page) => page.evaluate(() => { window.__tones = []; });
const backToFront = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
// Finished records as the app writes them (blocks not given: planned, not recorded).
async function seedRecords(page, list) {
  await page.evaluate((list) => {
    const Pr = window.CoachProgram;
    const pk = Pr.applyClarifications(JSON.parse(localStorage.getItem('spc_c_programpkg')));
    let s = JSON.parse(localStorage.getItem('spc_c_program'));
    list.forEach(({ workoutId, results, id, at }) => {
      const w = pk.workouts[workoutId];
      const run = { startedAt: null, blocks: w.blocks.map((b, i) => {
        if (results[i]) return Object.assign({ variant: 'easy', skipped: false, note: '' }, results[i]);
        const r = { variant: 'easy', skipped: false, note: '' };
        if (b.kind === 'exercise') r.sets = Array.from({ length: b.sets || 1 }, () => (Pr.bilateral(b.dose) ? { left: null, right: null, done: false } : { value: null, done: false }));
        if (b.kind === 'emom') r.minutes = [];
        if (b.kind === 'amrap') { r.rounds = null; r.partial = null; }
        if (b.kind === 'circuit') { r.rounds = null; r.items = b.items.map(() => null); }
        return r;
      }) };
      s = Pr.addEvent(s, Object.assign({ id }, Pr.completionEvent(pk, workoutId, run, at)));
    });
    localStorage.setItem('spc_c_program', JSON.stringify(s));
  }, list);
  await page.reload();
  await expect(page.locator('.fp-path, .fp-wh, .fp-runcard').first()).toBeVisible({ timeout: 15000 });
}
const at = (d) => '2026-11-' + d + 'T10:00:00.000Z';
const toEmom12 = async (page) => { await openRun(page, 'P4W4-3'); await next(page, 4); await expect(page.locator('.fp-runcard h2')).toHaveText('Pull Ups'); };
const toAlt = async (page) => { await moveTo(page, 'P5W3'); await openRun(page, 'P5W3-3'); await next(page, 4); };
async function startClock(page) { await pause(page); await page.locator('[data-clock]').click(); }
const live = (page) => page.locator('#fpfocus');
const bigTime = (page) => page.locator('#fpfocus #fpclock .t');

// =====================================================================================
test.describe('v46 — the EMOM clock', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); await page.setViewportSize({ width: 375, height: 812 }); });

  test('X01 the clock of the minute under way is the large, main element: time left, minute X of Y, a bar, one clock only', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await startClock(page);
    await page.clock.runFor(5000 + 18000);                                              // 18 s into minute 1
    await expect(bigTime(page)).toHaveText('0:42');
    await expect(live(page).locator('.fp-ck')).toHaveText('Minute 1 of 12');
    await expect(page.locator('#fpclock')).toHaveCount(1);                               // inside the minute card, not twice
    expect(await page.locator('.fp-mbar i').evaluate((e) => e.style.width)).toBe('70%');
    const sizes = await page.evaluate(() => ({
      t: parseFloat(getComputedStyle(document.querySelector('#fpclock .t')).fontSize),
      fx: parseFloat(getComputedStyle(document.querySelector('#fpfocus .fp-fx')).fontSize),
      num: parseFloat(getComputedStyle(document.querySelector('#fpfocus .stepper .num')).fontSize),
      inc: document.querySelector('#fpfocus [data-inc]').getBoundingClientRect().height,
      done: document.querySelector('#fpfocus [data-mindone]').getBoundingClientRect().height,
      wide: document.documentElement.scrollWidth <= window.innerWidth
    }));
    expect(sizes.t).toBeGreaterThanOrEqual(76);
    expect(sizes.t).toBeGreaterThan(sizes.num);                                        // the timer is the largest
    expect(sizes.num).toBeGreaterThan(sizes.fx);
    expect(sizes.inc).toBeGreaterThanOrEqual(60);                                      // easy to tap
    expect(sizes.done).toBeGreaterThanOrEqual(50);
    expect(sizes.wide).toBe(true);                                                     // no sideways scrolling on a phone
    // one current action: no list of minutes, the target and the reps kept apart
    await expect(page.locator('[data-min]')).toHaveCount(0);
    await expect(live(page).locator('.fp-fx')).toHaveText('Pull Ups');
    await expect(live(page)).toContainText('Target: 3 reps');
    await expect(live(page).locator('[data-typed="d0"]')).toHaveText('3');
    await expect(live(page).locator('.fp-sug')).toHaveCount(1);                          // a suggestion until Done
    await page.clock.runFor(1000);
    await expect(bigTime(page)).toHaveText('0:41');
  });

  test('X02 at each new minute the exercise and its own target change by themselves (alternating EMOM)', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toAlt(page);
    for (let i = 0; i < 2; i++) await page.locator('[data-inc="pr"]').click();         // Pull Ups 5
    for (let i = 0; i < 5; i++) await page.locator('[data-inc="pr1"]').click();        // Australian Pull Ups 8
    await startClock(page);
    await page.clock.runFor(5000);
    const want = [['Pull Ups', '5'], ['Australian Pull Ups', '8'], ['Pull Ups', '5'], ['Australian Pull Ups', '8']];
    for (let k = 0; k < want.length; k++) {
      if (k) await page.clock.runFor(60000);
      await expect(live(page)).toHaveAttribute('data-minute', String(k + 1));
      await expect(live(page).locator('.fp-ck')).toHaveText('Minute ' + (k + 1) + ' of 10');
      await expect(bigTime(page)).toHaveText('1:00');
      await expect(live(page).locator('.fp-fx')).toHaveText(want[k][0]);
      await expect(live(page)).toContainText('Target: ' + want[k][1] + ' reps');
      await expect(live(page).locator('[data-typed="d' + k + '"]')).toHaveText(want[k][1]);
    }
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null, null, null, null]);   // nothing recorded by the clock
  });

  test('X03 Done — or Enter in the typed number — records the minute and leaves the clock running as it was', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await startClock(page);
    await page.clock.runFor(5000 + 30000);
    await expect(bigTime(page)).toHaveText('0:30');
    await clearTones(page);
    await live(page).locator('[data-typed="d0"]').click();
    await live(page).locator('.fp-set input').fill('4');
    await live(page).locator('.fp-set input').press('Enter');                         // Enter confirms
    await expect(live(page).locator('.fp-minrec')).toBeVisible();
    await expect(live(page).locator('[data-mindone]')).toHaveCount(0);
    await expect(live(page).locator('[data-typed="m0"]')).toHaveText('4');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([4]);
    await expect(bigTime(page)).toHaveText('0:30');                                     // not reset, not moved on
    await expect(live(page).locator('[data-clock]')).toHaveText('Pause');               // not paused
    await page.clock.runFor(1000);
    await expect(bigTime(page)).toHaveText('0:29');
    await page.clock.runFor(29000);                                                     // minute 2 on time
    await expect(live(page)).toHaveAttribute('data-minute', '2');
    await live(page).locator('[data-mindone="1"]').click();                             // Done, as suggested
    expect((await storedRun(page)).blocks[4].minutes).toEqual([4, 3]);
    await expect(bigTime(page)).toHaveText('1:00');
    expect(await tones(page)).toEqual([440, 440, 440, 660, 770, 880]);                  // the usual cues, nothing extra
  });

  test('X04 a minute never confirmed stays unrecorded, and a confirmed 0 is a result, not missing data', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await startClock(page);
    await page.clock.runFor(5000);
    for (let i = 0; i < 3; i++) await live(page).locator('[data-dec="d0"]').click();
    await expect(live(page).locator('[data-typed="d0"]')).toHaveText('0');
    await live(page).locator('[data-mindone="0"]').click();                             // minute 1: a real 0
    await expect(live(page).locator('[data-typed="m0"]')).toHaveText('0');
    await expect(live(page).locator('.fp-minrec')).toBeVisible();
    await page.clock.runFor(60000);                                                     // minute 2: left alone
    await page.clock.runFor(60000);
    await live(page).locator('[data-mindone="2"]').click();                             // minute 3: 3
    expect((await storedRun(page)).blocks[4].minutes).toEqual([0, null, 3]);
    await page.locator('[data-emomall]').click();
    await expect(page.locator('[data-min="0"] [data-typed="m0"]')).toHaveText('0');
    await expect(page.locator('[data-min="1"] [data-mindone="1"]')).toBeVisible();      // still to confirm
    const st = P.emomStats(C.workouts['P4W4-3'].blocks[4], { minutes: [0, null, 3] }, 12);
    expect([st.confirmed, st.total, st.avg, st.complete]).toEqual([2, 3, 1.5, false]);
  });

  test('X05 Pause and Resume, and time in the background, keep the clock right and record nothing', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await startClock(page);
    await page.clock.runFor(5000 + 20000);
    await expect(bigTime(page)).toHaveText('0:40');
    await live(page).locator('[data-clock]').click();                                   // Pause
    await expect(live(page).locator('[data-clock]')).toHaveText('Resume');
    await expect(bigTime(page)).toHaveClass(/paused/);
    await page.clock.runFor(30000);
    await expect(bigTime(page)).toHaveText('0:40');
    await live(page).locator('[data-clock]').click();                                   // Resume
    await page.clock.runFor(1000);
    await expect(bigTime(page)).toHaveText('0:39');
    await clearTones(page);
    const t = await page.evaluate(() => Date.now());
    await page.clock.setSystemTime(t + 70000);                                          // away 70 s, no timer fires
    await backToFront(page);
    await expect(live(page)).toHaveAttribute('data-minute', '2');
    await expect(bigTime(page)).toHaveText('0:29');
    await expect(live(page).locator('.fp-ck')).toHaveText('Minute 2 of 12');
    expect(await tones(page)).toEqual([]);                                              // no stale cues
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null, null]);
  });

  test('X06 the 5-second countdown comes first, in the big clock, with its ticks and the minute-1 beep', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await clearTones(page);
    await startClock(page);
    await expect(live(page).locator('[data-countdown]')).toHaveText('5');
    await expect(live(page).locator('.fp-ck')).toHaveText('Minute 1 starts in');
    await expect(live(page)).toContainText('Up first · Minute 1 of 12');
    await expect(live(page).locator('.fp-fx')).toHaveText('Pull Ups');
    await expect(live(page).locator('[data-mindone]')).toHaveCount(0);                  // nothing to confirm yet
    for (const n of ['4', '3', '2', '1']) { await page.clock.runFor(1000); await expect(live(page).locator('[data-countdown]')).toHaveText(n); }
    await page.clock.runFor(1000);
    await expect(bigTime(page)).toHaveText('1:00');
    expect(await tones(page)).toEqual([440, 440, 440, 440, 440, 660, 770, 880]);
  });

  test('X07 View all minutes still corrects a recorded minute and confirms a missed one, then back to the clock', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await startClock(page);
    await page.clock.runFor(5000);
    await live(page).locator('[data-mindone="0"]').click();
    await page.clock.runFor(60000 + 60000);                                             // minute 2 missed; minute 3
    await page.locator('[data-emomall]').click();
    await expect(page.locator('[data-emomall]')).toHaveCount(0);
    await expect(page.locator('#fpclock .t')).toBeVisible();                            // the clock goes on, small
    await page.locator('[data-inc="m0"]').click();                                      // 3 -> 4
    await page.locator('[data-dec="d1"]').click();                                      // minute 2: 2
    await page.locator('[data-mindone="1"]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual([4, 2, null]);
    await page.locator('[data-emomnow]').click();
    await expect(live(page)).toHaveAttribute('data-minute', '3');
    await expect(live(page).locator('.fp-fx')).toHaveText('Pull Ups');
  });
});

// =====================================================================================
test.describe('v46 — EMOM performance summary (pure)', () => {
  const runOf = (wid, results) => ({ startedAt: null, blocks: C.workouts[wid].blocks.map((b, i) => results[i] || { variant: 'easy', skipped: true }) });
  const add = (s, wid, id, results, when) => P.addEvent(s, Object.assign({ id }, P.completionEvent(C, wid, runOf(wid, results), when)));
  const single = () => C.workouts['P4W4-3'].blocks[4];
  const alt = () => C.workouts['P5W3-3'].blocks[4];
  const qOf = (b, v, i) => ({ shape: P.emomShape(b, v || 'easy'), unit: P.snapshotUnit(b), block: i });

  test('X08 totals count confirmed minutes only; a partial EMOM says so; the average is over the confirmed minutes', () => {
    const b = single();
    let st = P.emomStats(b, { minutes: [7, 6, 7, 7, 6, 6, 5, 6], plan: { minutes: 8 } });
    expect(st).toMatchObject({ planned: 8, confirmed: 8, total: 50, avg: 6.25, complete: true });
    st = P.emomStats(b, { minutes: [7, null, 0, 6, '', 6], plan: { minutes: 8 } });
    expect(st).toMatchObject({ planned: 8, confirmed: 4, total: 19, avg: 4.75, complete: false });   // 0 counts as a minute done; empty ones do not
    st = P.emomStats(b, { minutes: [null, null], plan: { minutes: 8 } });
    expect(st).toMatchObject({ confirmed: 0, total: 0, avg: null, complete: false });
    st = P.emomStats(b, { minutes: [3, 3, 3] });                                        // no plan (an older record): its rows
    expect(st).toMatchObject({ planned: 3, complete: true });
    const two = P.emomStats(alt(), { minutes: [5, 8, 4, null, 5, 7], plan: { minutes: 10 } });
    expect(two.byExercise.map((e) => [e.exercise, e.minutes, e.total, e.avg])).toEqual([['Pull Ups', 3, 14, 4.67], ['Australian Pull Ups', 2, 15, 7.5]]);
    expect(two).toMatchObject({ confirmed: 5, total: 29, avg: 5.8, complete: false });
  });

  test('X09 the previous comparable EMOM: same exercises and structure, actual results, corrections applied, deleted and skipped left out', () => {
    let s = P.emptyState();
    s = add(s, 'P4W4-3', 'one', { 4: { variant: 'easy', minutes: [3, 3, 4, 3, 3, 4, 3, 3, 4, 3, 3, 4], plan: { minutes: 12 }, targets: { pullups: 5 } } }, at(10));
    s = add(s, 'P5W3-3', 'two', { 4: { variant: 'easy', minutes: [5, 8, 5, 8], plan: { minutes: 10 } } }, at(12));
    const p1 = P.previousEmom(s, qOf(single(), 'easy', 4));
    expect(p1.eventId).toBe('one');                                                     // the alternating EMOM is not comparable
    expect(p1.stats).toMatchObject({ confirmed: 12, total: 40, avg: 3.33 });            // what was done, not the target of 5
    expect(P.previousEmom(s, qOf(alt(), 'easy', 4)).eventId).toBe('two');
    s = P.addEvent(s, { type: 'workout_edited', workoutEventId: 'one', result: runOf('P4W4-3', { 4: { variant: 'easy', minutes: [4, 4], plan: { minutes: 12 } } }).blocks, voids: [] });
    expect(P.previousEmom(s, qOf(single(), 'easy', 4)).stats).toMatchObject({ confirmed: 2, total: 8, complete: false });   // the correction
    s = add(s, 'P4W4-3', 'skip', { 4: { variant: 'easy', skipped: true, minutes: [9, 9] } }, at(14));
    s = add(s, 'P4W4-3', 'none', { 4: { variant: 'easy', minutes: [null, null], plan: { minutes: 12 } } }, at(15));
    expect(P.previousEmom(s, qOf(single(), 'easy', 4)).eventId).toBe('one');           // a skipped EMOM, or one with nothing confirmed, is not a performance
    s = P.addEvent(s, { type: 'workout_deleted', workoutEventId: 'one' });
    expect(P.previousEmom(s, qOf(single(), 'easy', 4))).toBeNull();
    expect(P.previousEmom(s, Object.assign(qOf(alt(), 'easy', 4), { unit: 'sec' }))).toBeNull();   // another measure
    // a pyramid only with a pyramid of the same exercise: Easy and Hard are different exercises
    const pid = Object.keys(C.workouts).find((id) => C.workouts[id].blocks.some((b) => b.kind === 'emom' && b.style === 'pyramid' && b.hardExercise));
    const pi = C.workouts[pid].blocks.findIndex((b) => b.kind === 'emom' && b.style === 'pyramid'), pb = C.workouts[pid].blocks[pi];
    let u = add(P.emptyState(), pid, 'pe', { [pi]: { variant: 'easy', minutes: [1, 2, 3, 2, 1] } }, at(16));
    expect(P.previousEmom(u, qOf(pb, 'easy', pi)).stats.total).toBe(9);
    expect(P.previousEmom(u, qOf(pb, 'hard', pi))).toBeNull();
    expect(P.emomShape(pb, 'easy')).not.toBe(P.emomShape(single(), 'easy'));
    // "before" leaves out records from that time on (a saved workout looks only further back)
    expect(P.previousEmom(u, qOf(pb, 'easy', pi), { before: at(16) })).toBeNull();
    expect(P.previousEmom(u, qOf(pb, 'easy', pi), { exclude: 'pe' })).toBeNull();
  });

  test('X10 totals are compared only between two complete EMOMs of the same length; otherwise the average per confirmed minute', () => {
    const b = single(), st = (m, pl) => P.emomStats(b, { minutes: m, plan: { minutes: pl } });
    let c = P.emomCompare(st([7, 7, 7, 7, 7, 7, 6, 6], 8), st([7, 6, 7, 7, 6, 6, 5, 6], 8));
    expect(c).toMatchObject({ totals: true, total: 4, avg: 0.5, partial: false, lengthDiffers: false });
    c = P.emomCompare(st([7, 7, 7, 7, 7, 7, 6, 6, 6, 6], 10), st([7, 6, 7, 7, 6, 6, 5, 6], 8));
    expect(c).toMatchObject({ totals: false, total: null, lengthDiffers: true, avg: 0.35 });
    c = P.emomCompare(st([7, 7, 7, null, 7, 7], 8), st([7, 6, 7, 7, 6, 6, 5, 6], 8));
    expect(c).toMatchObject({ totals: false, total: null, partial: true, avg: 0.75 });
    const a = (m) => P.emomStats(alt(), { minutes: m, plan: { minutes: 4 } });
    c = P.emomCompare(a([5, 8, 5, 8]), a([4, 9, 4, 9]));
    expect(c.total).toBe(0);                                                             // the same total...
    expect(c.byExercise.map((e) => [e.exercise, e.total])).toEqual([['Pull Ups', 2], ['Australian Pull Ups', -2]]);   // ...but not the same work
  });
});

// =====================================================================================
test.describe('v46 — EMOM performance summary on screen', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); await page.setViewportSize({ width: 375, height: 812 }); });

  test('X11 before starting: the previous comparable EMOM, as it was done', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W3-3', id: 'prev12', at: at(20), results: { 4: { minutes: [3, 3, 4, 3, 3, 4, 3, 3, 4, 3, 3, 4], plan: { minutes: 12 } } } }]);
    await toEmom12(page);
    const box = page.locator('[data-emomprev]');
    await expect(box).toContainText('Previous EMOM');
    await expect(box).toContainText('12 minutes · 40 reps · 3.33 per minute');
    await page.locator('[data-clock]').click();
    await expect(box).toHaveCount(0);                                                   // the clock screen stays clean
  });

  test('X12 after the clock: today beside the previous EMOM, with the change in reps when both are complete and the same length', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W3-3', id: 'prev12', at: at(20), results: { 4: { minutes: Array(12).fill(3), plan: { minutes: 12 } } } }]);
    await toEmom12(page);
    await startClock(page);
    await page.clock.runFor(5000);
    for (let k = 0; k < 12; k++) {
      if (k) await page.clock.runFor(60000);
      await live(page).locator('[data-inc="d' + k + '"]').click();                      // 4 each minute
      await live(page).locator('[data-mindone="' + k + '"]').click();
    }
    await page.clock.runFor(60000);
    await expect(page.locator('#fpclock')).toContainText('EMOM complete');
    const sum = page.locator('[data-emomsum]');
    await expect(sum).toContainText('Today vs previous EMOM');
    await expect(sum.locator('tr').nth(1)).toContainText('12');
    await expect(sum.locator('tr').nth(2)).toContainText('36 reps');
    await expect(sum.locator('tr').nth(2)).toContainText('48 reps');
    await expect(sum).toContainText('Change: +12 reps (+1 per minute)');
    // and on the saved workout, against the same previous one
    await next(page, 1);
    await finishRun(page);
    await expect(page.locator('.scr [data-emomsum]')).toContainText('Change: +12 reps');
  });

  test('X13 an incomplete EMOM is labelled partial; its average says over how many minutes; totals are not compared', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W3-3', id: 'prev12', at: at(20), results: { 4: { minutes: Array(12).fill(3), plan: { minutes: 12 } } } }]);
    await toEmom12(page);
    await page.locator('[data-useplan]').click();
    for (let k = 0; k < 6; k++) { await page.locator('[data-inc="d' + k + '"]').click(); await page.locator('[data-mindone="' + k + '"]').click(); }
    const sum = page.locator('[data-emomsum]');
    await expect(sum.locator('tr').nth(1)).toContainText('6 of 12 · partial');
    await expect(sum.locator('tr').nth(2)).toContainText('24 reps');
    await expect(sum.locator('tr').nth(2)).toContainText('÷6');
    await expect(sum).toContainText('Today is partial: totals are not compared, only the average per confirmed minute.');
    await expect(sum).toContainText('Average per confirmed minute: +1.');
    await expect(sum).not.toContainText('Change:');
    expect((await storedRun(page)).blocks[4].minutes.filter((v) => v != null)).toEqual([4, 4, 4, 4, 4, 4]);   // the summary changes nothing
  });

  test('X14 a two-exercise EMOM: each exercise on its own, before and after, and on the saved workout', async ({ page }) => {
    await existingAthlete(page);
    await moveTo(page, 'P5W3');
    await seedRecords(page, [{ workoutId: 'P5W2-3', id: 'prevAlt', at: at(20), results: { 4: { minutes: [3, 4, 3, 4, 3, 4, 3, 4, 3, 4], plan: { minutes: 10 } } } }]);
    await openRun(page, 'P5W3-3');
    await next(page, 4);
    const before = page.locator('[data-emomprev]');
    await expect(before).toContainText('10 minutes · 35 reps · 3.5 per minute');
    await expect(before).toContainText('Pull Ups: 5 min · 15 reps · 3 per minute');
    await expect(before).toContainText('Australian Pull Ups: 5 min · 20 reps · 4 per minute');
    for (let i = 0; i < 2; i++) await page.locator('[data-inc="pr"]').click();         // targets 5 / 3
    await page.locator('[data-useplan]').click();
    for (let k = 0; k < 10; k++) await page.locator('[data-mindone="' + k + '"]').click();   // 5, 3, 5, 3 ...
    const sum = page.locator('[data-emomsum]');
    const rows = sum.locator('tr');
    await expect(rows.nth(3)).toContainText('Pull Ups');
    await expect(rows.nth(3)).toContainText('15 reps');
    await expect(rows.nth(3)).toContainText('25 reps');
    await expect(rows.nth(3)).toContainText('+10 reps');
    await expect(rows.nth(4)).toContainText('Australian Pull Ups');
    await expect(rows.nth(4)).toContainText('20 reps');
    await expect(rows.nth(4)).toContainText('15 reps');
    await expect(rows.nth(4)).toContainText('−5 reps');
    await expect(sum).toContainText('Each exercise is compared on its own.');
    await next(page, 1);
    await finishRun(page);
    const saved = page.locator('.scr [data-emomsum]');
    await expect(saved.locator('tr').nth(3)).toContainText('+10 reps');
    await expect(saved.locator('tr').nth(4)).toContainText('−5 reps');
  });

  test('X15 a corrected earlier EMOM is what later comparisons use', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W3-3', id: 'prev12', at: at(20), results: { 4: { minutes: Array(12).fill(3), plan: { minutes: 12 } } } }]);
    await page.evaluate(() => {
      const Pr = window.CoachProgram; let s = JSON.parse(localStorage.getItem('spc_c_program'));
      const ev = Pr.ofType(s, 'workout_completed').find((e) => e.id === 'prev12');
      const res = JSON.parse(JSON.stringify(ev.result)); res[4].minutes = Array(12).fill(5);
      s = Pr.addEvent(s, Pr.editEvent(s, 'prev12', res));
      localStorage.setItem('spc_c_program', JSON.stringify(s));
    });
    await page.reload();
    await expect(page.locator('.fp-node.current')).toBeVisible({ timeout: 15000 });
    await toEmom12(page);
    await expect(page.locator('[data-emomprev]')).toContainText('12 minutes · 60 reps · 5 per minute');
  });
});

// =====================================================================================
test.describe('v46 — the rest between exercises', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); await page.setViewportSize({ width: 375, height: 812 }); });
  const NEXT_EX = () => C.workouts['P4W4-3'].blocks[1];

  test('X16 Next after an exercise starts one 1-minute rest that shows what comes next; +30s and Skip work; nothing of the next exercise starts', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await pause(page);
    for (let k = 0; k < 3; k++) await page.locator('[data-setdone="' + k + '"]').click();
    await page.locator('[data-next]').click();
    await expect(page.locator('.fp-runcard h2')).toHaveText(P.blockName(NEXT_EX(), 'easy'));
    const rest = page.locator('.fp-between');
    await expect(rest.locator('.t')).toHaveText('1:00');
    await expect(rest).toContainText('Rest before the next exercise');
    await expect(rest).toContainText('Up next: ' + P.blockName(NEXT_EX(), 'easy'));
    await expect(rest).toContainText('3 sets');
    await expect(page.locator('.timer')).toHaveCount(1);
    await page.clock.runFor(10000);
    await expect(rest.locator('.t')).toHaveText('0:50');
    await rest.locator('[data-t30]').click();
    await expect(rest.locator('.t')).toHaveText('1:20');
    const run = await storedRun(page);
    expect(run.rest).toMatchObject({ cursor: 1, between: true });
    expect(run.blocks[1].sets.every((s) => !s.done)).toBe(true);                       // nothing marked done
    await expect(page.locator('.fp-sw.on')).toHaveCount(0);                             // no stopwatch running
    await rest.locator('[data-tskip]').click();
    await expect(page.locator('.timer')).toHaveCount(0);
    expect((await storedRun(page)).rest).toBeUndefined();
    await page.locator('[data-setdone="0"]').click();                                   // the next exercise can start at once
    await expect(page.locator('#rest .t')).toHaveText('2:00');                         // its own set rest, as written
  });

  test('X17 a set rest still running when Next is pressed gives way to the one between-exercise rest; it ends once, saying the next can start', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await pause(page);
    await page.locator('[data-setdone="0"]').click();
    await expect(page.locator('#rest .t')).toHaveText('2:00');
    await page.clock.runFor(5000);
    await page.locator('[data-next]').click();
    await expect(page.locator('.timer')).toHaveCount(1);
    await expect(page.locator('.fp-between .t')).toHaveText('1:00');
    await clearTones(page);
    await page.clock.runFor(60000);
    await expect(page.locator('.fp-between')).toContainText('Rest complete!');
    await expect(page.locator('.fp-between')).toContainText('You can start ' + P.blockName(NEXT_EX(), 'easy') + ' now.');
    expect((await tones(page)).filter((t) => t === 440).length).toBe(3);                 // one 3-2-1
    expect((await tones(page)).filter((t) => t === 880).length).toBe(1);                 // one completion chime
    await page.clock.runFor(130000);
    expect((await tones(page)).filter((t) => t === 880).length).toBe(1);                 // the old set rest never comes back
    expect((await storedRun(page)).rest).toBeUndefined();
  });

  test('X18 back from another app the rest shows the real time left, and a refresh keeps it', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await pause(page);
    await page.locator('[data-setdone="0"]').click();
    await page.locator('[data-next]').click();
    await expect(page.locator('.fp-between .t')).toHaveText('1:00');
    const t = await page.evaluate(() => Date.now());
    await page.clock.setSystemTime(t + 40000);
    await backToFront(page);
    await expect(page.locator('.fp-between .t')).toHaveText('0:20');
    await page.reload();
    await expect(page.locator('.fp-between .t')).toHaveText(/0:(19|20)/);
    await expect(page.locator('.fp-between')).toContainText('Up next');
  });

  test('X19 no rest going back, coming forward again to an exercise already seen, after an exercise with nothing recorded or skipped, at Finish, or while correcting', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await pause(page);
    await page.locator('[data-next]').click();                                          // nothing recorded on the first
    await expect(page.locator('.timer')).toHaveCount(0);
    await page.locator('[data-skip]').click();                                          // skipped
    await page.locator('[data-next]').click();
    await expect(page.locator('.timer')).toHaveCount(0);
    await page.locator('[data-setdone="0"]').click();
    await page.locator('[data-tskip]').click();
    await page.locator('[data-prev]').click();                                          // back: no rest
    await expect(page.locator('.timer')).toHaveCount(0);
    await page.locator('[data-next]').click();                                          // forward again to the one already seen
    await expect(page.locator('.timer')).toHaveCount(0);
    await page.locator('[data-next]').click();                                          // onward, from an exercise with a set: rest
    await expect(page.locator('.fp-between .t')).toHaveText('1:00');
    await next(page, 2);                                                                 // to the last exercise
    await page.locator('[data-setdone="0"]').click();
    await page.locator('[data-tskip]').click();
    await finishRun(page);                                                               // no rest after the last
    await expect(page.locator('.scr')).toContainText('Workout saved');
    await expect(page.locator('.timer')).toHaveCount(0);
    // correcting the saved workout: Next never starts a rest
    await page.locator('[data-backpath]').click();
    const ev = await page.evaluate(() => window.CoachProgram.ofType(JSON.parse(localStorage.getItem('spc_c_program')), 'workout_completed').pop().id);
    await page.evaluate(() => window.CoachApp._goto('history'));
    await page.locator('[data-histev="' + ev + '"]').click();
    await page.locator('.sheet [data-histedit]').click();
    await page.locator('[data-inc="s1"]').click();
    await page.locator('[data-next]').click();
    await page.locator('[data-next]').click();
    await expect(page.locator('.timer')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('spc_c_programrun'))).toBeNull();   // a correction is not a workout in progress
  });

  test('X20 starting the EMOM clock ends a rest still running (one timer at a time), and EMOM minutes have no rest between them', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await pause(page);
    await next(page, 3);
    await page.locator('[data-setdone="0"]').click();                                   // Jackknife Pull Ups, a set
    await page.locator('[data-next]').click();
    await expect(page.locator('.fp-runcard h2')).toHaveText('Pull Ups');
    await expect(page.locator('.fp-between .t')).toHaveText('1:00');
    await page.locator('[data-clock]').click();
    await expect(page.locator('.timer')).toHaveCount(0);
    expect((await storedRun(page)).rest).toBeUndefined();
    await expect(live(page).locator('[data-countdown]')).toHaveText('5');
    await page.clock.runFor(5000);
    await live(page).locator('[data-mindone="0"]').click();
    await page.clock.runFor(60000);
    await expect(live(page)).toHaveAttribute('data-minute', '2');
    await expect(page.locator('.timer')).toHaveCount(0);
    expect((await storedRun(page)).rest).toBeUndefined();
  });
});
