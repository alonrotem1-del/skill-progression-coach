// The Workout Runner pass that follows the first one (runner-improvements.spec):
// a hold's stopwatch only where the time is held still, one EMOM target per
// exercise, the previous comparable performance beside each set, and a rest
// timer (and EMOM / AMRAP clock) that keeps real time while the app is in the
// background. Needs the locally built program package (private/, git-ignored
// course content); skips without it. Values are read from the package.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const P = require('../program.js');

const PKG_FILE = path.join(__dirname, '..', 'private', 'beginner-program.json');
const HAVE = fs.existsSync(PKG_FILE);
const pkg = HAVE ? JSON.parse(fs.readFileSync(PKG_FILE, 'utf8')) : null;
const C = HAVE ? P.applyClarifications(pkg) : null;   // the package as the app reads it
test.skip(!HAVE, 'program package not built on this machine');

const LEGACY_SESSION = [{ id: 'cs_legacy_1', kind: 'strength', templateId: 'pullup_ladder', date: '2026-10-01T10:00:00.000Z', exercises: [] }];

// ---- helpers (patterns from runner-improvements.spec.cjs) -----------------------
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
async function type(page, attr, v) {
  await page.locator('[data-typed="' + attr + '"]').click();
  await page.locator('.fp-set input').fill(v);
  await page.locator('.fp-set input').press('Enter');
}
async function finishRun(page) {
  await page.locator('[data-finishrun]').click();
  const anyway = page.locator('[data-finishanyway]');
  if (await anyway.isVisible()) await anyway.click();
}
const storedRun = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('spc_c_programrun')));
async function pause(page) {
  const t = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(t + 1000);
}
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
const beeps = async (page) => (await tones(page)).filter((t) => t === 660).length;
// The app coming back to the front (after another app or a locked screen).
const backToFront = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
// A finished workout record as the app writes one, dated, with results per block
// (blocks not given: planned, not recorded).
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
const done = (vals) => vals.map((v) => (v == null ? { value: null, done: false } : { value: v, done: true }));
const lastSet = (page, k) => page.locator('[data-lastset="' + k + '"]');

// Phase 4 Week 4, Workout 3, the first exercise: Assisted Chin Ups, 3 × 6–8, rest 2 min.
async function toFirstSet(page) {
  await openRun(page, 'P4W4-3');
  await expect(page.locator('.fp-runcard h2')).toHaveText('Assisted Chin Ups');
}
const REST = () => C.workouts['P4W4-3'].blocks[0].restSec;   // 120

// =====================================================================================
test.describe('v44 — which seconds are a hold', () => {
  test('V01 every seconds exercise in the program has a stopwatch except one done for a time while moving', () => {
    const notHold = new Set(), hold = new Set();
    Object.values(C.workouts).forEach((w) => w.blocks.forEach((b) => {
      if (b.kind !== 'exercise' || !P.timeBased(b.dose)) return;
      ['easy', 'hard', 'hard2'].forEach((v) => { if (v !== 'easy' && !b[v]) return; const n = P.blockName(b, v); (P.isHold(n, b.dose) ? hold : notHold).add(n); });
    }));
    expect([...notHold]).toEqual(['Assisted 90 Degree Chin Ups']);
    ['Wall Handstand Hold', '45 Degree Handstand Hold', 'Wall Sit', 'One Arm Hang', 'L-sit hold', 'Tuck Planche', 'Assisted 90 Degree Chin Up Hold'].forEach((n) => expect(hold.has(n)).toBe(true));
    // the circuit movements done for 30 sec are not holds either (no stopwatch is shown there in any case)
    ['Dead bug', 'L-sit Support Raises', 'Bellyback raises'].forEach((n) => expect(P.isHold(n, { unit: 'sec' })).toBe(false));
    // reps are never a hold, whatever the name
    expect(P.isHold('Wall Handstand Hold', { unit: 'reps' })).toBe(false);
    // the hold "with knee raises" is timed on the bar: a hold
    expect(P.isHold('Pull Up Top Hold With Knee Raises', { unit: 'sec' })).toBe(true);
  });

  test('V02 the moving exercise keeps its seconds typed by hand and its rest; the hold beside it keeps its stopwatch', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await next(page, 1);
    await expect(page.locator('.fp-runcard h2')).toHaveText('Assisted 90 Degree Chin Ups');
    await expect(page.locator('.fp-runcard .fp-pres')).toContainText('10–12 sec');   // the prescription as written
    await expect(page.locator('[data-swstart]')).toHaveCount(0);
    await pause(page);
    await type(page, 's0', '11');
    await page.locator('[data-setdone="0"]').click();
    expect((await storedRun(page)).blocks[1].sets[0]).toEqual({ value: 11, done: true });
    await expect(page.locator('.fp-set').first()).toContainText('in range');
    await expect(page.locator('#rest .t')).toHaveText('2:00');
    // a hold elsewhere still has it
    await page.locator('[data-exitrun]').click();
    await page.evaluate(() => localStorage.removeItem('spc_c_programrun'));
    await moveTo(page, 'P5W1');
    await openRun(page, 'P5W1-2');
    await next(page, 1);
    await expect(page.locator('[data-swstart="value"]')).toHaveCount(1);
  });
});

// =====================================================================================
test.describe('v44 — one EMOM target per exercise', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });

  test('V03 a one-exercise EMOM has one target; two exercises have two; a cycle of four has four', async ({ page }) => {
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await next(page, 4);
    await expect(page.locator('.fp-runcard h2')).toHaveText('Pull Ups');
    const plan = page.locator('.fp-plan');
    await expect(plan.locator('[data-target]')).toHaveCount(1);
    await expect(plan.locator('[data-target]')).toContainText('Reps each minute');
    await expect(plan.locator('[data-useplan]')).toHaveText('Without the timer: 12 × 3');
    await page.locator('[data-exitrun]').click();
    await page.evaluate(() => localStorage.removeItem('spc_c_programrun'));
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 4);
    await expect(plan.locator('[data-target]')).toHaveCount(2);
    await expect(plan.locator('[data-target]').nth(0)).toContainText('Pull Ups · reps each minute');
    await expect(plan.locator('[data-target]').nth(1)).toContainText('Australian Pull Ups · reps each minute');
    await expect(plan.locator('[data-useplan]')).toHaveText('Without the timer: 10 × 3 / 3');
    await page.locator('[data-exitrun]').click();
    await page.evaluate(() => localStorage.removeItem('spc_c_programrun'));
    await moveTo(page, 'P6W1');
    await openRun(page, 'P6W1-1');
    await next(page, 4);
    await expect(plan.locator('[data-target]')).toHaveCount(4);
    expect(await plan.locator('[data-target] .fp-sn').allTextContents()).toEqual(
      P.emomExercises(C.workouts['P6W1-1'].blocks[4], 'easy').map((x) => x + ' · reps each minute'));
  });

  test('V04 changing one exercise\'s target leaves the other\'s, and Start logs each minute at its own exercise\'s target, in the prescribed order', async ({ page }) => {
    await existingAthlete(page);
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 4);
    for (let i = 0; i < 2; i++) await page.locator('[data-inc="pr"]').click();     // Pull Ups 3 -> 5
    for (let i = 0; i < 5; i++) await page.locator('[data-inc="pr1"]').click();    // Australian Pull Ups 3 -> 8
    await expect(page.locator('[data-typed="pr"]')).toHaveText('5');
    await expect(page.locator('[data-typed="pr1"]')).toHaveText('8');
    await page.locator('[data-dec="pr1"]').click();                                 // 8 -> 7: Pull Ups stays 5
    await expect(page.locator('[data-typed="pr"]')).toHaveText('5');
    await expect(page.locator('[data-typed="pr1"]')).toHaveText('7');
    await type(page, 'pr1', '8');                                                   // typed
    await expect(page.locator('[data-typed="pr"]')).toHaveText('5');
    expect((await storedRun(page)).blocks[4].targets).toEqual({ pullups: 5, australianpullups: 8 });
    await expect(page.locator('[data-useplan]')).toHaveText('Without the timer: 10 × 5 / 8');
    await page.locator('[data-useplan]').click();
    const run = await storedRun(page);
    expect(run.blocks[4].minutes).toEqual(Array(10).fill(null));                    // listed, not recorded
    expect(run.blocks[4].targets).toEqual({ pullups: 5, australianpullups: 8 });
    // each minute suggests its own exercise's target
    await expect(page.locator('[data-typed="d0"]')).toHaveText('5');
    await expect(page.locator('[data-typed="d1"]')).toHaveText('8');
    await expect(page.locator('[data-typed="d2"]')).toHaveText('5');
    // the prescription is untouched: same exercises, same order (U-2), same range
    const b = C.workouts['P5W3-3'].blocks[4];
    expect([0, 1, 2, 3].map((k) => P.minuteName(b, 'easy', k))).toEqual(['Pull Ups', 'Australian Pull Ups', 'Pull Ups', 'Australian Pull Ups']);
    await expect(page.locator('[data-min] .fp-ml').first()).toHaveText('Pull Ups');
    await expect(page.locator('.fp-runcard .fp-pres').first()).toContainText('3–5 reps');
    // a new minute is an empty row with its own exercise's suggestion
    await page.locator('[data-delmin]').click();
    await page.locator('[data-delmin]').click();
    await page.locator('[data-addmin]').click();
    await page.locator('[data-addmin]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual(Array(10).fill(null));
    await expect(page.locator('[data-typed="d9"]')).toHaveText('8');
  });

  test('V05 with the clock: each minute shows and logs its own exercise\'s target; what was done stays apart from the target', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 4);
    for (let i = 0; i < 2; i++) await page.locator('[data-inc="pr"]').click();
    for (let i = 0; i < 5; i++) await page.locator('[data-inc="pr1"]').click();
    await pause(page);
    await page.locator('[data-clock]').click();
    await expect(page.locator('#fpfocus')).toContainText('Up first · Minute 1 of 10');
    await expect(page.locator('#fpfocus')).toContainText('Target: 5 reps');
    await expect(page.locator('.fp-plan')).toHaveCount(0);                          // no setup while the clock runs
    await page.clock.runFor(5000);
    const focus = page.locator('#fpfocus');
    await expect(focus).toHaveAttribute('data-minute', '1');
    await expect(focus.locator('.fp-fx')).toHaveText('Pull Ups');
    await expect(focus).toContainText('Target: 5 reps');
    await expect(focus).toContainText('prescribed 3–5 reps');
    await expect(focus.locator('[data-typed="d0"]')).toHaveText('5');               // suggested
    await focus.locator('[data-mindone="0"]').click();                               // done as suggested
    await page.clock.runFor(60000);
    await expect(focus).toHaveAttribute('data-minute', '2');
    await expect(focus.locator('.fp-fx')).toHaveText('Australian Pull Ups');
    await expect(focus).toContainText('Target: 8 reps');
    await expect(focus.locator('[data-typed="d1"]')).toHaveText('8');
    await page.clock.runFor(60000);                                                  // minute 2 not confirmed
    await expect(focus.locator('.fp-fx')).toHaveText('Pull Ups');
    await expect(focus).toContainText('Target: 5 reps');
    // minute 3 went differently: 4 done; the target stays 5
    await page.locator('[data-dec="d2"]').click();
    await focus.locator('[data-mindone="2"]').click();
    let run = await storedRun(page);
    expect(run.blocks[4].minutes).toEqual([5, null, 4]);
    expect(run.blocks[4].targets).toEqual({ pullups: 5, australianpullups: 8 });
    await expect(focus).toContainText('Target: 5 reps');
    // saved: what was confirmed, the unconfirmed minute empty, the target kept apart
    await next(page, 1);
    await finishRun(page);
    await expect(page.locator('.scr')).toContainText('Workout saved');
    const ev = (await page.evaluate(() => window.CoachProgram.ofType(JSON.parse(localStorage.getItem('spc_c_program')), 'workout_completed'))).filter((e) => e.workoutId === 'P5W3-3').pop();
    expect(ev.result[4].minutes).toEqual([5, null, 4]);
    expect(ev.result[4].targets).toEqual({ pullups: 5, australianpullups: 8 });
    expect(ev.result[4].drafts).toBeUndefined();
  });

  test('V06 a run saved before targets were per exercise reads its one number for both exercises', async ({ page }) => {
    await existingAthlete(page);
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 4);
    await page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('spc_c_programrun'));
      r.blocks[4] = { variant: 'easy', skipped: false, note: '', minutes: [], plan: { minutes: 10, reps: 4 } };   // the v43 shape
      localStorage.setItem('spc_c_programrun', JSON.stringify(r));
    });
    await page.reload();
    await expect(page.locator('.fp-runcard h2')).toHaveText('EMOM');
    await expect(page.locator('[data-typed="pr"]')).toHaveText('4');
    await expect(page.locator('[data-typed="pr1"]')).toHaveText('4');
    await page.locator('[data-inc="pr1"]').click();
    await expect(page.locator('[data-typed="pr"]')).toHaveText('4');
    await expect(page.locator('[data-typed="pr1"]')).toHaveText('5');
    await page.locator('[data-useplan]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual(Array(10).fill(null));
    await expect(page.locator('[data-typed="d0"]')).toHaveText('4');
    await expect(page.locator('[data-typed="d1"]')).toHaveText('5');
  });

  test('V07 editing a saved EMOM writes nothing of its own into the record: no setup, no targets added', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W4-3', id: 'em1', at: '2026-11-18T10:00:00.000Z', results: { 4: { minutes: [3, 3, 3] } } }]);
    await page.evaluate(() => window.CoachApp._goto('history'));
    await page.locator('[data-histev="em1"]').click();
    await page.locator('.sheet [data-histedit]').click();
    await next(page, 4);
    await expect(page.locator('.fp-plan')).toHaveCount(0);
    await expect(page.locator('#fpclock')).toHaveCount(0);
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.fp-runcard')).toHaveCount(0);                        // "No changes": back where it came from
    const evs = await page.evaluate(() => JSON.parse(localStorage.getItem('spc_c_program')).events);
    expect(evs.filter((e) => e.type === 'workout_edited')).toEqual([]);
  });
});

// =====================================================================================
test.describe('v44 — the previous comparable performance', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });

  test('V08 beside each set: last time\'s set of the same exercise, with its weight; a dash where last time had no such set', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W4-3', id: 'wa1', at: '2026-11-18T10:00:00.000Z',
      results: { 5: { sets: [{ value: 12, done: true, load: { value: 5, unit: 'kg' } }, { value: 14, done: true }] } } }]);   // only two sets that day
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 5);
    await expect(page.locator('.fp-runcard h2')).toHaveText('Wall Angels');
    await expect(lastSet(page, 0)).toHaveText('Previous: 5 kg × 12');
    await expect(lastSet(page, 1)).toHaveText('Previous: 14');
    await expect(lastSet(page, 2)).toHaveText('Previous: —');
    // each line sits in its own set's row, and the target stays the main line
    await expect(page.locator('.fp-set').nth(0)).toContainText('Set 1');
    await expect(page.locator('.fp-set').nth(0)).toContainText('Previous: 5 kg × 12');
    await expect(page.locator('.fp-runcard .fp-pres').first()).toContainText('15');
    // a reference only: nothing is copied into today's sets
    expect((await storedRun(page)).blocks[5].sets).toEqual([{ value: null, done: false }, { value: null, done: false }, { value: null, done: false }]);
    // a set marked Done takes today's own number, not last time's
    await page.locator('[data-setdone="0"]').click();
    expect((await storedRun(page)).blocks[5].sets[0].value).toBe(15);
    await expect(lastSet(page, 0)).toHaveText('Previous: 5 kg × 12');
    // an exercise never done before shows no line at all
    await page.locator('[data-prev]').click();
    await page.locator('[data-prev]').click();
    await expect(page.locator('.fp-runcard h2')).toHaveText('Elevated Jackknife Pull Ups');
    await expect(page.locator('[data-lastset]')).toHaveCount(0);
  });

  test('V09 the same exercise means the same variation and the same measure: the Hard option is not the Easy one, seconds are not reps', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [
      { workoutId: 'P5W1-2', id: 'hs1', at: '2026-11-16T10:00:00.000Z', results: { 1: { variant: 'hard', sets: done([20, 18, 15]) } } },   // Wall Handstand Hold, sec
      { workoutId: 'P4W4-3', id: 'ch1', at: '2026-11-17T10:00:00.000Z', results: { 1: { sets: done([10, 11, 12]) } } },                    // Assisted 90 Degree Chin Ups, sec
    ]);
    await moveTo(page, 'P5W2');
    await openRun(page, 'P5W2-2');
    await next(page, 1);
    if ((await page.locator('.fp-runcard h2').textContent()) !== '45 Degree Handstand Hold') await page.locator('[data-var="easy"]').click();
    await expect(page.locator('.fp-runcard h2')).toHaveText('45 Degree Handstand Hold');
    await expect(page.locator('[data-lastset]')).toHaveCount(0);                     // the Easy option was never done
    await page.locator('[data-var="hard"]').click();
    await expect(page.locator('.fp-runcard h2')).toHaveText('Wall Handstand Hold');
    await expect(lastSet(page, 0)).toHaveText('Previous: 20 sec');
    await expect(lastSet(page, 1)).toHaveText('Previous: 18 sec');
    await expect(lastSet(page, 2)).toHaveText('Previous: 15 sec');
    await page.locator('[data-exitrun]').click();
    await page.evaluate(() => localStorage.removeItem('spc_c_programrun'));
    // Assisted 90 Degree Chin Ups: seconds in Phase 4, reps in Phase 5 Workout 3 — not compared
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 1);
    if ((await page.locator('.fp-runcard h2').textContent()) !== 'Assisted 90 Degree Chin Ups') await page.locator('[data-var="easy"]').click();
    await expect(page.locator('.fp-runcard .fp-pres')).toContainText('6–8');
    await expect(page.locator('[data-lastset]')).toHaveCount(0);
  });

  test('V10 last time is the most recent comparable workout: not a deleted one, not a skipped exercise, not sets never recorded, and per arm both sides', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [
      { workoutId: 'P4W4-3', id: 'old', at: '2026-11-08T10:00:00.000Z', results: { 5: { sets: done([9, 9, 9]) } } },
      { workoutId: 'P4W4-3', id: 'skp', at: '2026-11-12T10:00:00.000Z', results: { 5: { skipped: true, sets: done([20, 20, 20]) } } },   // the exercise skipped that day
      { workoutId: 'P4W4-3', id: 'nil', at: '2026-11-14T10:00:00.000Z', results: { 5: { sets: done([null, null, null]) } } },           // nothing recorded
      { workoutId: 'P4W4-3', id: 'del', at: '2026-11-16T10:00:00.000Z', results: { 5: { sets: done([30, 30, 30]) } } },
    ]);
    await addEvents(page, [{ type: 'workout_deleted', workoutEventId: 'del' }, { type: 'workout_skipped', workoutId: 'P4W4-4', date: '2026-11-17T10:00:00.000Z' }]);
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 5);
    await expect(lastSet(page, 0)).toHaveText('Previous: 9');
    await expect(lastSet(page, 2)).toHaveText('Previous: 9');
    // the most recent one wins over a better older one (not a best, not a PR)
    await page.locator('[data-exitrun]').click();
    await page.evaluate(() => localStorage.removeItem('spc_c_programrun'));
    await seedRecords(page, [{ workoutId: 'P4W4-3', id: 'new', at: '2026-11-20T10:00:00.000Z', results: { 5: { sets: done([7, 8, null]) } } }]);
    await openRun(page, 'P5W3-3');
    await next(page, 5);
    await expect(lastSet(page, 0)).toHaveText('Previous: 7');
    await expect(lastSet(page, 1)).toHaveText('Previous: 8');
    await expect(lastSet(page, 2)).toHaveText('Previous: —');
  });

  test('V11 a corrected workout is what "Previous" shows: corrected values, the added set, and a removed set gone', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W4-3', id: 'wa1', at: '2026-11-18T10:00:00.000Z', results: { 5: { sets: done([12, 14, null]) } } }]);
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 5);
    await expect(lastSet(page, 2)).toHaveText('Previous: —');
    await page.locator('[data-exitrun]').click();
    await page.evaluate(() => localStorage.removeItem('spc_c_programrun'));
    // the 2 of 3 corrected to 3 of 3, and set 1 corrected
    await page.evaluate(() => window.CoachApp._goto('history'));
    await page.locator('[data-histev="wa1"]').click();
    await page.locator('.sheet [data-histedit]').click();
    await next(page, 5);
    await type(page, 's0', '13');
    await type(page, 's2', '15');
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.scr')).toContainText('Workout updated');
    await page.evaluate(() => window.CoachApp._goto('path'));
    await page.locator('.fp-week [data-pw="P5W3-3"]').click();
    await page.locator('[data-startpw]').click();
    await next(page, 5);
    await expect(lastSet(page, 0)).toHaveText('Previous: 13');
    await expect(lastSet(page, 1)).toHaveText('Previous: 14');
    await expect(lastSet(page, 2)).toHaveText('Previous: 15');
    const evs = await page.evaluate(() => window.CoachProgram.ofType(JSON.parse(localStorage.getItem('spc_c_program')), 'workout_completed'));
    expect(evs.filter((e) => e.workoutId === 'P4W4-3').length).toBe(1);             // corrected in place, no duplicate
  });

  test('V12 the EMOM minute card shows the same exercise\'s minute from last time, by its place among that exercise\'s minutes', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W4-3', id: 'em1', at: '2026-11-18T10:00:00.000Z', results: { 4: { minutes: [5, 4, 4] } } }]);   // Pull Ups EMOM
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 4);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000);
    const focus = page.locator('#fpfocus');
    await expect(focus.locator('.fp-fx')).toHaveText('Pull Ups');
    await expect(focus.locator('.fp-prev')).toHaveText('Previous: 5 reps');          // the 1st Pull Ups minute
    await page.clock.runFor(60000);
    await expect(focus.locator('.fp-fx')).toHaveText('Australian Pull Ups');
    await expect(focus.locator('.fp-prev')).toHaveCount(0);                          // never done in an EMOM: no line
    await page.clock.runFor(60000);
    await expect(focus.locator('.fp-fx')).toHaveText('Pull Ups');
    await expect(focus.locator('.fp-prev')).toHaveText('Previous: 4 reps');          // the 2nd Pull Ups minute
    await page.clock.runFor(120000);
    await expect(focus).toHaveAttribute('data-minute', '5');
    await expect(focus.locator('.fp-prev')).toHaveText('Previous: 4 reps');          // the 3rd
    await page.clock.runFor(120000);
    await expect(focus.locator('.fp-prev')).toHaveText('Previous: —');               // a 4th it did not have
  });

  test('V13 pure: previousSets and previousMinutes follow corrections, deletions, skipped blocks, units, sides and the order of undated records', () => {
    const at = (d) => '2026-11-' + d + 'T10:00:00.000Z';
    const runOf = (wid, results) => ({ startedAt: null, blocks: C.workouts[wid].blocks.map((b, i) => results[i] || { variant: 'easy', skipped: true }) });
    const add = (s, wid, id, results, when, extra) => P.addEvent(s, Object.assign({ id }, P.completionEvent(C, wid, runOf(wid, results), when), extra || {}));
    const wa = C.workouts['P4W4-3'].blocks[5], q = { exercise: wa.easy, unit: wa.dose.unit, per: wa.dose.per, sets: 3, block: 5 };
    let s = P.emptyState();
    s = add(s, 'P4W4-3', 'imp', { 5: { variant: 'easy', sets: [{ value: 6 }, { value: 6 }] } }, null, { source: 'imported', dateUnknown: true, finishedAt: null });   // the athlete's own log, undated, no done flags
    expect(P.previousSets(s, q).sets).toEqual([{ value: 6, load: null }, { value: 6, load: null }, null]);
    s = add(s, 'P4W4-3', 'a', { 5: { variant: 'easy', sets: done([8, 9, 10]) } }, at(10));
    expect(P.previousSets(s, q).eventId).toBe('a');                                 // a dated record is newer than the undated log
    s = P.addEvent(s, { type: 'workout_edited', workoutEventId: 'a', result: runOf('P4W4-3', { 5: { variant: 'easy', sets: done([11, 9]) } }).blocks, voids: [] });
    expect(P.previousSets(s, q).sets.map((x) => x && x.value)).toEqual([11, 9, null]);   // the correction
    s = P.addEvent(s, { type: 'workout_deleted', workoutEventId: 'a' });
    expect(P.previousSets(s, q).eventId).toBe('imp');
    expect(P.previousSets(s, Object.assign({}, q, { unit: 'sec' }))).toBeNull();     // another measure
    expect(P.previousSets(s, Object.assign({}, q, { exercise: 'Wall Angels With Band' }))).toBeNull();
    expect(P.previousSets(s, Object.assign({}, q, { exercise: 'wall  angels' })).eventId).toBe('imp');   // the same name, written differently
    expect(P.previousSets(s, q, { exclude: 'imp' })).toBeNull();
    // per leg: both sides, kept apart
    const bs = Object.entries(C.workouts).map(([id, w]) => w.blocks.map((b, i) => ({ id, i, b }))).flat().find((x) => x.b.kind === 'exercise' && P.bilateral(x.b.dose) && x.b.dose.unit === 'reps');
    let t = add(P.emptyState(), bs.id, 'leg', { [bs.i]: { variant: 'easy', sets: [{ left: 8, right: 7, done: true }, { left: 8, right: null, done: true }] } }, at(12));
    expect(P.previousSets(t, { exercise: bs.b.easy, unit: 'reps', per: bs.b.dose.per, sets: 2, block: bs.i }).sets).toEqual([{ left: 8, right: 7, load: null }, { left: 8, right: null, load: null }]);
    expect(P.previousSets(t, { exercise: bs.b.easy, unit: 'reps', per: null, sets: 2, block: bs.i })).toBeNull();   // one value per set is another measure
    // EMOM minutes of one exercise, in order; another exercise's minutes are not mixed in
    const alt = C.workouts['P5W3-3'].blocks[4];
    let u = add(P.emptyState(), 'P5W3-3', 'em', { 4: { variant: 'easy', minutes: [5, 8, 4, 7] } }, at(15));
    expect(P.previousMinutes(u, { exercise: 'Pull Ups', block: 4 }).minutes).toEqual([5, 4]);
    expect(P.previousMinutes(u, { exercise: 'Australian Pull Ups', block: 4 }).minutes).toEqual([8, 7]);
    expect(P.previousMinutes(u, { exercise: 'Push Ups', block: 4 })).toBeNull();
    expect(P.emomExercises(alt, 'easy')).toEqual(['Pull Ups', 'Australian Pull Ups']);
    expect(P.emomExercises(C.workouts['P4W4-3'].blocks[4], 'easy')).toEqual(['Pull Ups']);
    const pyr = Object.values(C.workouts).map((w) => w.blocks).flat().find((b) => b.kind === 'emom' && b.style === 'pyramid');
    expect(P.emomExercises(pyr, 'easy')).toEqual([]);
  });
});

// =====================================================================================
test.describe('v44 — the rest timer keeps real time in the background', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });

  async function restAfterSet1(page) {
    await toFirstSet(page);
    await pause(page);
    await page.locator('[data-setdone="0"]').click();
    await expect(page.locator('#rest .t')).toHaveText('2:00');
    expect(REST()).toBe(120);
  }

  test('V14 away for 40 s after 30 s of a 2-minute rest: back to about 50 s left, not 1:29', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await restAfterSet1(page);
    await page.clock.runFor(30000);
    await expect(page.locator('#rest .t')).toHaveText('1:30');
    // the app asleep for 40 s: its ticks do not run (fastForward fires a timer at most once)
    await page.clock.fastForward(40000);
    await expect(page.locator('#rest .t')).toHaveText('0:50');
    await page.clock.runFor(1000);
    await expect(page.locator('#rest .t')).toHaveText('0:49');
  });

  test('V15 back to the front: the time is put right at once, before any tick', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await restAfterSet1(page);
    await page.clock.runFor(30000);
    await expect(page.locator('#rest .t')).toHaveText('1:30');
    const t = await page.evaluate(() => Date.now());
    await page.clock.setSystemTime(t + 40000);                                       // 40 s pass, no timer fires
    await expect(page.locator('#rest .t')).toHaveText('1:30');
    await backToFront(page);
    await expect(page.locator('#rest .t')).toHaveText('0:50');
  });

  test('V16 back after the rest ended: shown complete, once, without a late burst of sounds', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await restAfterSet1(page);
    await page.clock.runFor(30000);
    await clearTones(page);
    await page.clock.fastForward(200000);
    await expect(page.locator('#rest')).toContainText('Rest complete!');
    expect(await tones(page)).toEqual([]);                                            // no 3-2-1 and no chime played late
    expect((await storedRun(page)).rest).toBeUndefined();
    // nothing more happens on return, on a redraw, or later
    await backToFront(page);
    await page.locator('[data-inc="s1"]').click();
    await page.clock.runFor(5000);
    expect(await tones(page)).toEqual([]);
    await expect(page.locator('#rest .timer')).toHaveCount(0);
  });

  test('V17 the rest survives a redraw and a refresh (the phone closing the app in the background), from its end time', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await restAfterSet1(page);
    await page.clock.runFor(20000);
    await page.locator('[data-inc="s1"]').click();                                    // a redraw of the runner
    await expect(page.locator('#rest .t')).toHaveText('1:40');
    await page.clock.runFor(10000);
    await expect(page.locator('#rest .t')).toHaveText('1:30');
    await page.reload();                                                              // the app reopened
    await expect(page.locator('.fp-runcard h2')).toHaveText('Assisted Chin Ups');
    await expect(page.locator('#rest .t')).toHaveText('1:30');
    await page.clock.runFor(1000);
    await expect(page.locator('#rest .t')).toHaveText('1:29');
    // leaving the exercise ends its set rest; since v46 the one rest between
    // exercises takes its place, at the top of the next exercise
    await page.locator('[data-next]').click();
    await expect(page.locator('.timer')).toHaveCount(1);
    await expect(page.locator('.fp-between .t')).toHaveText('1:00');
    expect((await storedRun(page)).rest).toMatchObject({ cursor: 1, between: true, secs: 60 });
  });

  test('V18 Pause still stops the rest — in the background and through a refresh — and Resume and +30s go on from there', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await restAfterSet1(page);
    await page.clock.runFor(30000);
    await page.locator('[data-tpause]').click();
    await expect(page.locator('[data-tpause]')).toHaveText('Resume');
    await page.clock.fastForward(40000);
    await page.clock.runFor(5000);
    await expect(page.locator('#rest .t')).toHaveText('1:30');                        // paused means paused
    await page.reload();
    await expect(page.locator('#rest .t')).toHaveText('1:30');
    await expect(page.locator('[data-tpause]')).toHaveText('Resume');
    await page.clock.runFor(5000);
    await expect(page.locator('#rest .t')).toHaveText('1:30');
    await page.locator('[data-tpause]').click();
    await page.clock.runFor(1000);
    await expect(page.locator('#rest .t')).toHaveText('1:29');
    await page.locator('[data-t30]').click();
    await expect(page.locator('#rest .t')).toHaveText('1:59');
    await page.clock.fastForward(40000);
    await expect(page.locator('#rest .t')).toHaveText('1:19');
    // Skip ends it
    await page.locator('[data-tskip]').click();
    await expect(page.locator('#rest .timer')).toHaveCount(0);
    expect((await storedRun(page)).rest).toBeUndefined();
  });

  test('V19 sounds as before when the app stays in front: 3, 2, 1, then one chime and one completion', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await restAfterSet1(page);
    await page.clock.runFor(116500);
    await clearTones(page);
    await page.clock.runFor(4000);
    expect(await tones(page)).toEqual([440, 440, 440, 660, 770, 880]);
    await expect(page.locator('#rest')).toContainText('Rest complete!');
    expect((await storedRun(page)).rest).toBeUndefined();
    await backToFront(page);
    await page.locator('[data-inc="s1"]').click();
    await page.clock.runFor(10000);
    expect(await beeps(page)).toBe(1);
  });

  test('V20 the EMOM clock too: back after 70 s away it is on the right minute, nothing is recorded for the time away, and no stale cue plays', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await next(page, 4);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 10000);                                            // minute 1, 0:50 left
    await expect(page.locator('#fpclock .t')).toHaveText('0:50');
    await clearTones(page);
    await page.clock.fastForward(70000);                                              // asleep: 80 s into the EMOM
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '2');
    await expect(page.locator('#fpclock .t')).toHaveText('0:40');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null, null]);          // rows for the minutes reached, no reps
    expect(await tones(page)).toEqual([]);
    await page.clock.runFor(1000);
    await expect(page.locator('#fpclock .t')).toHaveText('0:39');
    // the countdown never comes back, and pause still stops it
    await page.locator('#fpclock [data-clock]').click();
    await page.clock.fastForward(90000);
    await expect(page.locator('#fpclock .t')).toHaveText('0:39');
    await expect(page.locator('[data-countdown]')).toHaveCount(0);
  });

  test('V21 the AMRAP clock keeps real time too, and still starts at once', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    const id = 'P4W4-4';
    expect(C.workouts[id].blocks[0].kind).toBe('amrap');
    await openRun(page, id);
    const total = C.workouts[id].blocks[0].minutes * 60;
    await pause(page);
    await page.locator('[data-clock]').click();
    await expect(page.locator('[data-countdown]')).toHaveCount(0);
    await page.clock.runFor(10000);
    await page.clock.fastForward(50000);
    const left = total - 60, mm = Math.floor(left / 60), ss = left % 60;
    await expect(page.locator('#fpclock .t')).toHaveText(mm + ':' + (ss < 10 ? '0' : '') + ss);
  });
});

// =====================================================================================
test.describe('v44 — review fixes', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });

  test('V23 a pyramid EMOM is compared only with an earlier pyramid, minute by minute — never with a fixed-reps EMOM', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    // a cycle EMOM with Pushups in it, and no pyramid before
    await seedRecords(page, [{ workoutId: 'P6W1-1', id: 'cy', at: '2026-11-16T10:00:00.000Z', results: { 4: { minutes: [5, 5, 5, 9] } } }]);
    await moveTo(page, 'P6W1');
    await openRun(page, 'P6W1-2');
    await next(page, 3);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000);
    await expect(page.locator('#fpfocus .fp-fx')).toHaveText('Push Ups');
    await expect(page.locator('#fpfocus .fp-prev')).toHaveCount(0);
    expect(P.previousMinutes(P.addEvent(P.emptyState(), Object.assign({ id: 'x' }, P.completionEvent(C, 'P6W1-1', { blocks: C.workouts['P6W1-1'].blocks.map((b, i) => (i === 4 ? { variant: 'easy', minutes: [5, 5, 5, 9] } : { variant: 'easy', skipped: true })) }, '2026-11-16T10:00:00.000Z'))),
      { exercise: 'Pushups', block: 4 }).minutes).toEqual([9]);                      // the fixed-reps EMOM compares with itself
    // an earlier pyramid: minute k beside minute k
    const pyr = P.addEvent(P.emptyState(), Object.assign({ id: 'py' }, P.completionEvent(C, 'P6W1-2', { blocks: C.workouts['P6W1-2'].blocks.map((b, i) => (i === 3 ? { variant: 'easy', minutes: [1, 2, 3, 2, 1] } : { variant: 'easy', skipped: true })) }, '2026-11-17T10:00:00.000Z')));
    expect(P.previousMinutes(pyr, { exercise: 'Push Ups', block: 3, pyramid: true }).minutes).toEqual([1, 2, 3, 2, 1]);
    expect(P.previousMinutes(pyr, { exercise: 'Push Ups', block: 3 })).toBeNull();
  });

  test('V24 the end of the clock records nothing; a finished EMOM keeps its minute rows, and can still get a minute added', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await next(page, 4);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 12 * 60000);                                       // the whole EMOM, nothing confirmed
    await expect(page.locator('#fpclock')).toContainText('EMOM complete');
    expect((await storedRun(page)).blocks[4].minutes).toEqual(Array(12).fill(null));
    await expect(page.locator('[data-mindone]')).toHaveCount(12);                    // each still waiting for its Done
    // every row removed after the end: "+ Minute" is still there, and adds an empty minute
    for (let i = 0; i < 12; i++) await page.locator('[data-delmin]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual([]);
    await expect(page.locator('[data-addmin]')).toBeVisible();
    await page.locator('[data-addmin]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null]);
    await expect(page.locator('[data-typed="d0"]')).toHaveText('3');
  });

  test('V25 a run begun before targets were per exercise, its plan already used: the minute card shows the reps chosen then', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await next(page, 4);
    await page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('spc_c_programrun'));
      r.blocks[4] = { variant: 'easy', skipped: false, note: '', minutes: [5, 5, 5] };   // v43: Start pressed, the plan gone
      localStorage.setItem('spc_c_programrun', JSON.stringify(r));
    });
    await page.reload();
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000);
    await expect(page.locator('#fpfocus')).toContainText('Target: 5 reps');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([5, 5, 5]);              // what was logged stays
  });

  test('V26 a rest paused with nothing left completes on Resume, once', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toFirstSet(page);
    await page.locator('[data-setdone="0"]').click();
    await page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('spc_c_programrun'));
      r.rest = Object.assign(r.rest, { paused: true, remMs: 0 });                    // paused in its very last moment
      localStorage.setItem('spc_c_programrun', JSON.stringify(r));
    });
    await page.reload();
    await pause(page);
    await expect(page.locator('#rest .t')).toHaveText('0:00');
    await expect(page.locator('[data-tpause]')).toHaveText('Resume');
    await clearTones(page);
    await page.locator('[data-tpause]').click();
    await page.clock.runFor(1000);
    await expect(page.locator('#rest')).toContainText('Rest complete!');
    expect(await beeps(page)).toBe(1);
    expect((await storedRun(page)).rest).toBeUndefined();
  });
});

test.describe('v44 — second review fixes', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });

  test('V27 a rest put back on screen part-way through a second (a redraw) still plays 3-2-1 and ends exactly on time', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toFirstSet(page);
    await pause(page);
    await page.locator('[data-setdone="0"]').click();
    await page.clock.runFor(112900);                                                  // 7.1 s left
    await page.locator('[data-inc="s1"]').click();                                    // a redraw puts the rest back
    await expect(page.locator('#rest .t')).toHaveText('0:08');
    await clearTones(page);
    await page.clock.runFor(4100);                                                    // 3.0 s left
    await expect(page.locator('#rest .t')).toHaveText('0:03');
    expect(await tones(page)).toEqual([440]);
    await page.clock.runFor(3000);                                                    // the end, to the millisecond
    await expect(page.locator('#rest')).toContainText('Rest complete!');
    expect(await tones(page)).toEqual([440, 440, 440, 660, 770, 880]);
  });

  test('V28 Pause shows the time really left; Resume goes on in step with it', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toFirstSet(page);
    await pause(page);
    await page.locator('[data-setdone="0"]').click();
    await page.clock.runFor(116050);                                                  // 3.95 s left: the screen says 0:04
    await expect(page.locator('#rest .t')).toHaveText('0:04');
    await page.locator('[data-tpause]').click();
    await expect(page.locator('#rest .t')).toHaveText('0:04');
    await page.clock.runFor(2870);
    await clearTones(page);
    await page.locator('[data-tpause]').click();                                      // Resume
    await page.clock.runFor(950);                                                     // 3.0 s left
    await expect(page.locator('#rest .t')).toHaveText('0:03');
    expect(await tones(page)).toEqual([440]);                                         // the '3' is not lost
    await page.clock.runFor(3000);
    await expect(page.locator('#rest')).toContainText('Rest complete!');
    expect(await tones(page)).toEqual([440, 440, 440, 660, 770, 880]);
  });
});

// =====================================================================================
// An EMOM minute is recorded only by its Done (the athlete's decision, 2 Dec 2026).
test.describe('v44 — EMOM minutes are recorded only by Done', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });
  const toEmom12 = async (page) => { await openRun(page, 'P4W4-3'); await next(page, 4); await expect(page.locator('.fp-runcard h2')).toHaveText('Pull Ups'); };
  const savedEmom = async (page, wid, i) => (await page.evaluate(() => window.CoachProgram.ofType(JSON.parse(localStorage.getItem('spc_c_program')), 'workout_completed'))).filter((e) => e.workoutId === wid).pop().result[i];

  test('E01 starting an EMOM and letting it run creates no performance: the saved workout has no minutes', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 150000);                                           // countdown, then 2½ minutes
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null, null, null]);
    await next(page, 1);
    await finishRun(page);
    const r = await savedEmom(page, 'P4W4-3', 4);
    expect(r.minutes).toEqual([]);
    const sum = await page.evaluate(() => { const Pr = window.CoachProgram, s = JSON.parse(localStorage.getItem('spc_c_program'));
      const pk = Pr.applyClarifications(JSON.parse(localStorage.getItem('spc_c_programpkg')));
      const ev = Pr.ofType(s, 'workout_completed').pop(); return { o: Pr.summaryOf(pk, ev).blocks[4].outcome, cands: Pr.trainingCandidates(s).length }; });
    expect(sum).toEqual({ o: 'not-done', cands: 0 });
  });

  test('E02 setting targets — by stepper, by typing, or listing the minutes without the timer — records no reps', async ({ page }) => {
    await existingAthlete(page);
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 4);
    await page.locator('[data-inc="pr"]').click();
    await type(page, 'pr1', '8');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([]);
    await page.locator('[data-useplan]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual(Array(10).fill(null));
    await expect(page.locator('.fp-set.done')).toHaveCount(0);
    await next(page, 1);
    await finishRun(page);
    expect((await savedEmom(page, 'P5W3-3', 4)).minutes).toEqual([]);
  });

  test('E03 a new minute records nothing: each minute reached is an empty row with a suggestion', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    for (let k = 1; k <= 3; k++) {
      await page.clock.runFor(k === 1 ? 5000 : 60000);
      await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', String(k));
      await expect(page.locator('#fpfocus [data-typed="d' + (k - 1) + '"]')).toHaveText('3');
      await expect(page.locator('#fpfocus [data-mindone="' + (k - 1) + '"]')).toBeVisible();
    }
    const r = (await storedRun(page)).blocks[4];
    expect(r.minutes).toEqual([null, null, null]);
    expect(r.drafts || {}).toEqual({});
  });

  test('E04 Done records exactly the number shown: as suggested, corrected down, or a real 0 — and a 0 is not an empty minute', async ({ page }) => {
    await existingAthlete(page);
    await toEmom12(page);
    await page.locator('[data-useplan]').click();
    await page.locator('[data-mindone="0"]').click();                                  // 3, as suggested
    await page.locator('[data-dec="d1"]').click();                                     // 2
    await page.locator('[data-mindone="1"]').click();
    for (let i = 0; i < 3; i++) await page.locator('[data-dec="d2"]').click();         // down to 0
    await expect(page.locator('[data-typed="d2"]')).toHaveText('0');
    await page.locator('[data-mindone="2"]').click();
    await type(page, 'd3', '6');                                                       // typed; Enter is its Done (v46)
    expect((await storedRun(page)).blocks[4].minutes).toEqual([3, 2, 0, 6, ...Array(8).fill(null)]);
    await expect(page.locator('[data-min="2"] [data-typed="m2"]')).toHaveText('0');    // recorded 0
    await expect(page.locator('[data-min="4"] [data-mindone="4"]')).toBeVisible();     // not recorded
    await next(page, 1);
    await finishRun(page);
    const r = await savedEmom(page, 'P4W4-3', 4);
    expect(r.minutes).toEqual([3, 2, 0, 6]);
    await expect(page.locator('.fp-sumrow').nth(4)).toContainText('3, 2, 0, 6 reps');
  });

  test('E05 Done leaves the clock exactly as it was: not paused, not restarted, not moved on', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 30000);                                             // minute 1, 0:30 left
    const box = page.locator('#fpclock');
    await expect(box.locator('.t')).toHaveText('0:30');
    await clearTones(page);
    await page.locator('#fpfocus [data-mindone="0"]').click();
    await expect(box.locator('.t')).toHaveText('0:30');
    await expect(box.locator('[data-clock]')).toHaveText('Pause');                     // still running
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '1');
    await expect(box.locator('[data-countdown]')).toHaveCount(0);
    await page.clock.runFor(1000);
    await expect(box.locator('.t')).toHaveText('0:29');
    await page.clock.runFor(29000);                                                    // minute 2 begins on time
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '2');
    await expect(box.locator('.t')).toHaveText('1:00');
    expect(await tones(page)).toEqual([440, 440, 440, 660, 770, 880]);                 // the usual cues, nothing extra
    expect((await storedRun(page)).blocks[4].minutes).toEqual([3, null]);
  });

  test('E06 a minute never confirmed stays unrecorded: a dash in the record and History, counted in the Finish question, never a 0', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000);
    await page.locator('#fpfocus [data-mindone="0"]').click();                         // minute 1: 3
    await page.clock.runFor(60000);                                                    // minute 2: not confirmed
    await page.clock.runFor(60000);
    await page.locator('#fpfocus [data-inc="d2"]').click();
    await page.locator('#fpfocus [data-mindone="2"]').click();                         // minute 3: 4
    await expect(page.locator('[data-emomall]')).toHaveText('View all minutes · 1 not recorded');
    await next(page, 1);
    await page.locator('[data-finishrun]').click();
    await expect(page.locator('.sheet .fp-li', { hasText: 'Pull Ups' }).filter({ hasText: 'minutes' })).toContainText('2 of 12 minutes recorded');
    await page.locator('[data-finishanyway]').click();
    const r = await savedEmom(page, 'P4W4-3', 4);
    expect(r.minutes).toEqual([3, null, 4]);
    await expect(page.locator('.fp-sumrow').nth(4)).toContainText('3, —, 4 reps');
  });

  test('E07 time in the background records nothing: the clock moves on, the minutes stay unrecorded', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 20000);
    await page.clock.fastForward(200000);                                              // asleep for over 3 minutes
    await backToFront(page);
    const t = await page.evaluate(() => Date.now());
    await page.clock.setSystemTime(t + 120000);                                        // and again, timers not running
    await backToFront(page);
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '6');
    const r = (await storedRun(page)).blocks[4];
    expect(r.minutes.every((v) => v == null)).toBe(true);
    expect(r.minutes.length).toBe(6);
    await page.clock.fastForward(600000);                                              // past the end, away
    await backToFront(page);
    await expect(page.locator('#fpclock')).toContainText('EMOM complete');
    expect((await storedRun(page)).blocks[4].minutes).toEqual(Array(12).fill(null));
  });

  test('E08 stopping early records no minute after it: leaving the EMOM stops the clock, and nothing is added later', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom12(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000);
    await page.locator('#fpfocus [data-mindone="0"]').click();
    await page.clock.runFor(70000);                                                    // into minute 2, not done
    await next(page, 1);                                                               // stopped here
    await page.clock.runFor(600000);
    await page.locator('[data-prev]').click();
    await expect(page.locator('#fpfocus')).toHaveCount(0);
    expect((await storedRun(page)).blocks[4].minutes).toEqual([3, null]);
    await next(page, 1);
    await finishRun(page);
    expect((await savedEmom(page, 'P4W4-3', 4)).minutes).toEqual([3]);
  });

  test('E09 only confirmed minutes reach History, the sheet total, "Previous", range status and Foundation evidence', () => {
    const b = C.workouts['P4W4-3'].blocks[4];
    const blocks = C.workouts['P4W4-3'].blocks.map((x, i) => (i === 4 ? { variant: 'easy', minutes: [5, null, 0, 6, null] } : { variant: 'easy', skipped: true }));
    const s = P.addEvent(P.emptyState(), Object.assign({ id: 'w1' }, P.completionEvent(C, 'P4W4-3', { blocks }, '2026-11-20T10:00:00.000Z')));
    const ev = P.ofType(s, 'workout_completed')[0], r = ev.result[4];
    expect(r.minutes).toEqual([5, null, 0, 6]);                                        // the empty minute after the last recorded one is dropped
    expect(P.resultVals(b, r)).toBe('5, —, 0, 6 reps');                                // History: a dash, never 0
    const row = P.sheetRows(C, ev)[4];
    expect(row.actual).toBe('5, —, 0, 6');
    expect(row.total).toBe(11);                                                        // 5 + 0 + 6
    expect(P.summaryOf(C, ev).blocks[4].outcome).toBe('below');                         // 3 recorded of 12, one of them 0
    expect(P.previousMinutes(s, { exercise: 'Pull Ups', block: 4 }).minutes).toEqual([5, null, 0, 6]);
    expect(P.performedSets(ev).map((x) => x.value)).toEqual([5, 0, 6]);
    const cands = P.trainingCandidates(s);
    expect(cands.map((c) => [c.test, c.value, c.minute])).toEqual([['pullup', 6, 4]]);  // the best recorded minute; never an empty one
    // a record where nothing was confirmed is no performance at all
    const none = P.addEvent(P.emptyState(), Object.assign({ id: 'w2' }, P.completionEvent(C, 'P4W4-3', { blocks: blocks.map((x, i) => (i === 4 ? { variant: 'easy', minutes: [null, null], drafts: { 0: 5 } } : x)) }, '2026-11-21T10:00:00.000Z')));
    const ev2 = P.ofType(none, 'workout_completed')[0];
    expect(ev2.result[4]).toEqual({ variant: 'easy', minutes: [] });
    expect(P.summaryOf(C, ev2).blocks[4].outcome).toBe('not-done');
    expect(P.trainingCandidates(none)).toEqual([]);
  });

  test('E10 an older record (every minute a number, as before) is read as it always was, and opens for correction unchanged', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W4-3', id: 'old', at: '2026-11-10T10:00:00.000Z', results: { 4: { minutes: [3, 3, 4, 3], plan: { minutes: 12, reps: 3 } } } }]);
    await page.evaluate(() => window.CoachApp._goto('history'));
    await page.locator('[data-histev="old"]').click();
    await expect(page.locator('.sheet')).toContainText('3, 3, 4, 3 reps');
    await page.locator('.sheet [data-histedit]').click();
    await next(page, 4);
    await expect(page.locator('[data-min]')).toHaveCount(4);
    await expect(page.locator('[data-typed="m2"]')).toHaveText('4');
    await expect(page.locator('[data-mindone]')).toHaveCount(0);
    await page.locator('[data-saveedit]').click();                                    // nothing changed: nothing written
    const evs = await page.evaluate(() => JSON.parse(localStorage.getItem('spc_c_program')).events);
    expect(evs.filter((e) => e.type === 'workout_edited')).toEqual([]);
    expect(P.previousMinutes(P.addEvent(P.emptyState(), Object.assign({ id: 'o' }, P.completionEvent(C, 'P4W4-3', { blocks: C.workouts['P4W4-3'].blocks.map((x, i) => (i === 4 ? { variant: 'easy', minutes: [3, 3, 4, 3] } : { variant: 'easy', skipped: true })) }, '2026-11-10T10:00:00.000Z'))), { exercise: 'Pull Ups', block: 4 }).minutes).toEqual([3, 3, 4, 3]);
  });
});

// =====================================================================================
test.describe('v44 — skipped stays skipped', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });

  test('V22 a skipped workout has no results to edit or to compare with; correcting another workout leaves it skipped', async ({ page }) => {
    await existingAthlete(page);
    await seedRecords(page, [{ workoutId: 'P4W4-2', id: 'r2', at: '2026-11-18T10:00:00.000Z', results: { 0: { sets: done([5, 5, 5]) } } }]);
    await page.locator('.fp-week [data-pw="P4W4-3"]').click();
    await page.locator('[data-skippw]').click();
    await expect(page.locator('.fp-done-note')).toContainText('Skipped');
    await expect(page.locator('[data-editpw]')).toHaveCount(0);
    await expect(page.locator('[data-unskip]')).toBeVisible();
    // correct the completed one
    await page.evaluate(() => window.CoachApp._goto('history'));
    await page.locator('[data-histev="r2"]').click();
    await page.locator('.sheet [data-histedit]').click();
    await type(page, 's0', '6');
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.scr')).toContainText('Workout updated');
    const st = await page.evaluate(() => {
      const Pr = window.CoachProgram, s = JSON.parse(localStorage.getItem('spc_c_program'));
      const pk = Pr.applyClarifications(JSON.parse(localStorage.getItem('spc_c_programpkg')));
      return { skipped: Pr.workoutStatus(pk, s, 'P4W4-3').status, done: Pr.workoutStatus(pk, s, 'P4W4-2').status,
        records: Pr.ofType(s, 'workout_completed').filter((e) => e.workoutId === 'P4W4-3').length };
    });
    expect(st).toEqual({ skipped: 'skipped', done: 'completed', records: 0 });
  });
});
