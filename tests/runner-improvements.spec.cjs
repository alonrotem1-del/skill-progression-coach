// The Workout Runner improvement pass: a stopwatch for time-based holds, a
// warning before finishing with planned sets not recorded, correcting a saved
// workout in place, and an EMOM screen that follows the current minute.
// Needs the locally built program package (private/, git-ignored course
// content); skips without it. Values are read from the package at run time.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const P = require('../program.js');
const Backup = require('../backup.js');

const PKG_FILE = path.join(__dirname, '..', 'private', 'beginner-program.json');
const HAVE = fs.existsSync(PKG_FILE);
const pkg = HAVE ? JSON.parse(fs.readFileSync(PKG_FILE, 'utf8')) : null;
const C = HAVE ? P.applyClarifications(pkg) : null;   // the package as the app reads it
test.skip(!HAVE, 'program package not built on this machine');

const LEGACY_SESSION = [{ id: 'cs_legacy_1', kind: 'strength', templateId: 'pullup_ladder', date: '2026-10-01T10:00:00.000Z', exercises: [] }];

// ---- helpers (patterns from foundation-path.spec.cjs) ---------------------------
// The athlete who used the earlier app: opens on Phase 4 Week 4.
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
async function finishRun(page) {
  await page.locator('[data-finishrun]').click();
  const anyway = page.locator('[data-finishanyway]');
  if (await anyway.isVisible()) await anyway.click();
}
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
const progEvents = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('spc_c_program')).events);
const storedRun = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('spc_c_programrun')));
const records = (page) => page.evaluate(() => window.CoachProgram.ofType(JSON.parse(localStorage.getItem('spc_c_program')), 'workout_completed'));
const record = async (page, id) => (await records(page)).find((e) => e.id === id);
// Stop the page clock flowing with real time, so seconds are exact; time then
// moves only with runFor.
async function pause(page) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);
}
// A stand-in for the speaker: records every tone the app plays.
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

// Phase 5 Week 1, Workout 2, exercise 2 on its Hard option: Wall Handstand Hold, 3 × 5–10 sec.
async function toHold(page) {
  await moveTo(page, 'P5W1');
  await openRun(page, 'P5W1-2');
  await next(page, 1);
  await page.locator('[data-var="hard"]').click();
  await expect(page.locator('.fp-runcard h2')).toHaveText('Wall Handstand Hold');
  await expect(page.locator('.fp-runcard .fp-pres')).toContainText('3 sets × 5–10 sec');
}
// Phase 4 Week 4, Workout 3, block 5: EMOM Pull Ups, 3–5 reps every minute, 12 minutes.
async function toEmom(page) {
  await openRun(page, 'P4W4-3');
  await next(page, 4);
  await expect(page.locator('.fp-runcard h2')).toHaveText('Pull Ups');
}
// The user's real case: Wall Angels (last block of P4W4-3), sets 1 and 2 recorded, set 3 not.
async function wallAnglesTwoOfThree(page) {
  await openRun(page, 'P4W4-3');
  await next(page, 5);
  await expect(page.locator('.fp-runcard h2')).toHaveText('Wall Angels');
  await page.locator('[data-setdone="0"]').click();
  await page.locator('[data-setdone="1"]').click();
  await expect(page.locator('.fp-set.done')).toHaveCount(2);
}
// A finished workout record written the way the app writes one (program.js
// completionEvent over the package the app holds), with results per block;
// blocks not given are left as the runner leaves them: planned, not recorded.
async function seedRecord(page, workoutId, results, id, sheetUrl) {
  await page.evaluate(({ workoutId, results, id, sheetUrl }) => {
    const Pr = window.CoachProgram;
    const pk = Pr.applyClarifications(JSON.parse(localStorage.getItem('spc_c_programpkg')));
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
    const ev = Object.assign({ id }, Pr.completionEvent(pk, workoutId, run, '2026-11-18T10:00:00.000Z'));
    let s = JSON.parse(localStorage.getItem('spc_c_program'));
    s = Pr.addEvent(s, ev);
    localStorage.setItem('spc_c_program', JSON.stringify(s));
    if (sheetUrl) localStorage.setItem('spc_sheet', JSON.stringify({ url: sheetUrl, queue: [] }));
  }, { workoutId, results, id, sheetUrl: sheetUrl || null });
  await page.reload();
  await expect(page.locator('.fp-path, .fp-wh, .fp-runcard').first()).toBeVisible({ timeout: 15000 });
}
const done = (vals) => vals.map((v) => ({ value: v, done: true }));
async function openHistoryEdit(page, id) {
  await page.evaluate(() => window.CoachApp._goto('history'));
  await page.locator('[data-histev="' + id + '"]').click();
  await page.locator('.sheet [data-histedit]').click();
  await expect(page.locator('.fp-editnote')).toBeVisible();
}

// ---- pure helpers (program.js records, as the app writes them) ------------------
const now = () => new Date().toISOString();
const runOf = (wid, results) => ({ startedAt: null, blocks: C.workouts[wid].blocks.map((b, i) => results[i] || { variant: 'easy', skipped: true }) });
const saved = (wid, results, id) => P.addEvent(P.emptyState(), Object.assign({ id }, P.completionEvent(C, wid, runOf(wid, results), now())));
const draftOf = (state, id) => {   // the record's results as the editor holds them: each set knows its place
  const d = JSON.parse(JSON.stringify(P.ofType(state, 'workout_completed').find((e) => e.id === id).result));
  d.forEach((r) => (r.sets || []).forEach((s, k) => { s._k = k; }));
  return d;
};
const confirmDips = (s, id, index) => P.addEvent(s, { type: 'evidence_confirmed', workoutEventId: id, block: 0, index: index || 0, test: 'pbdip',
  apparatus: 'parallel-bars', assistance: 'none', checks: [true, true, true], valid: true, assessor: 'self', date: now() });
const f3 = (s) => P.foundationStatus(s).domains.find((d) => d.id === 'F3');

// =====================================================================================
test.describe('Runner improvements — in the app', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });

  // ---- 1. a stopwatch for time-based holds ---------------------------------------
  test('R01 a seconds-based hold shows Start, and the stopwatch counts up from 0', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toHold(page);
    await pause(page);
    await expect(page.locator('[data-swstart]')).toHaveCount(1);
    await expect(page.locator('[data-swstart="value"]')).toContainText('Start');
    await expect(page.locator('.fp-sw')).toContainText('target 5–10 sec');
    // it sits under the first set still to do
    expect(await page.locator('.fp-sw').evaluate((el) => el.previousElementSibling.textContent)).toContain('Set 1');
    await page.locator('[data-swstart="value"]').click();
    await expect(page.locator('[data-swtime]')).toHaveText('0 sec');
    await expect(page.locator('[data-swstop]')).toBeVisible();
    await page.clock.runFor(3000);
    await expect(page.locator('[data-swtime]')).toHaveText('3 sec');
    await page.clock.runFor(4000);
    await expect(page.locator('[data-swtime]')).toHaveText('7 sec');
    // nothing is saved while it runs
    expect((await storedRun(page)).blocks[1].sets[0]).toEqual({ value: null, done: false });
  });

  test('R02 Stop saves the measured seconds into the set, records it, and the rest timer starts as with Done', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toHold(page);
    await pause(page);
    await page.locator('[data-swstart="value"]').click();
    await page.clock.runFor(7000);
    await expect(page.locator('[data-swtime]')).toHaveText('7 sec');
    await page.locator('[data-swstop]').click();
    const first = page.locator('.fp-set').first();
    await expect(first).toHaveClass(/done/);
    await expect(first.locator('[data-typed="s0"]')).toHaveText('7');
    await expect(first).toContainText('in range');
    await expect(first.locator('[data-setdone]')).toHaveCount(0);
    expect((await storedRun(page)).blocks[1].sets[0]).toEqual({ value: 7, done: true });
    // the rest timer, exactly as after Done (rest 2 min)
    await expect(page.locator('#rest .timer')).toContainText('Rest');
    await expect(page.locator('#rest .t')).toHaveText('2:00');
    await page.clock.runFor(1000);
    await expect(page.locator('#rest .t')).toHaveText('1:59');
    // the stopwatch is gone from set 1 and waits on set 2
    await expect(page.locator('[data-swstop]')).toHaveCount(0);
    await expect(page.locator('[data-swstart]')).toHaveCount(1);
    expect(await page.locator('.fp-sw').evaluate((el) => el.previousElementSibling.textContent)).toContain('Set 2');
  });

  test('R03 a hold over its target is saved as held: 29 sec on 5–10 is 29 and "above"; the stopwatch never stops at 10', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toHold(page);
    await pause(page);
    await page.locator('[data-swstart="value"]').click();
    await page.clock.runFor(10000);
    await expect(page.locator('[data-swtime]')).toHaveText('10 sec');
    await page.clock.runFor(2000);
    await expect(page.locator('[data-swtime]')).toHaveText('12 sec');           // past the top of the range, still running
    await expect(page.locator('[data-swstop]')).toBeVisible();
    expect((await storedRun(page)).blocks[1].sets[0].done).toBe(false);
    await page.clock.runFor(17000);
    await expect(page.locator('[data-swtime]')).toHaveText('29 sec');
    await page.locator('[data-swstop]').click();
    const first = page.locator('.fp-set').first();
    await expect(first.locator('[data-typed="s0"]')).toHaveText('29');
    await expect(first).toContainText('above');
    await expect(first).not.toContainText('in range');
    expect((await storedRun(page)).blocks[1].sets[0]).toEqual({ value: 29, done: true });
    // the other two sets by hand, then the saved workout says the same
    await type(page, 's1', '8');
    await page.locator('[data-setdone="1"]').click();
    await type(page, 's2', '20');
    await page.locator('[data-setdone="2"]').click();
    await next(page, pkg.workouts['P5W1-2'].blocks.length - 2);
    await finishRun(page);
    await expect(page.locator('.scr')).toContainText('Workout saved');
    const row = page.locator('.fp-sumrow').nth(1);
    await expect(row).toContainText('29, 8, 20 sec');
    await expect(row).toContainText('above');
    const ev = (await progEvents(page)).find((e) => e.type === 'workout_completed' && e.workoutId === 'P5W1-2');
    expect(ev.result[1].sets.map((s) => s.value)).toEqual([29, 8, 20]);
    expect(ev.summary.blocks[1].outcome).toBe('above');
  });

  test('R04 seconds measured by the stopwatch can still be changed by hand, with the stepper or by typing', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toHold(page);
    await pause(page);
    await page.locator('[data-swstart="value"]').click();
    await page.clock.runFor(7000);
    await page.locator('[data-swstop]').click();
    await expect(page.locator('[data-typed="s0"]')).toHaveText('7');
    await page.locator('[data-inc="s0"]').click();
    await expect(page.locator('[data-typed="s0"]')).toHaveText('8');
    expect((await storedRun(page)).blocks[1].sets[0].value).toBe(8);
    await type(page, 's0', '15');
    expect((await storedRun(page)).blocks[1].sets[0].value).toBe(15);
    await page.locator('[data-dec="s0"]').click();
    await expect(page.locator('[data-typed="s0"]')).toHaveText('14');
    await expect(page.locator('.fp-set').first()).toContainText('above');
    expect((await storedRun(page)).blocks[1].sets[0]).toEqual({ value: 14, done: true });
    // the next set can be typed and recorded with Done without the stopwatch
    await type(page, 's1', '6');
    await page.locator('[data-setdone="1"]').click();
    expect((await storedRun(page)).blocks[1].sets[1]).toEqual({ value: 6, done: true });
    await expect(page.locator('.fp-set').nth(1)).toContainText('in range');
  });

  test('R05 a reps-based exercise has no stopwatch, nor one done for a time while moving; a hold has, per arm too', async ({ page }) => {
    await existingAthlete(page);
    await openRun(page, 'P4W4-3');
    await expect(page.locator('.fp-runcard h2')).toHaveText(/Chin Ups/);           // 6–8 reps
    await expect(page.locator('[data-swstart]')).toHaveCount(0);
    await expect(page.locator('.fp-sw')).toHaveCount(0);
    await next(page, 1);                                                            // Assisted 90 Degree Chin Ups, 10–12 sec: partial reps for a time (BP-7)
    await expect(page.locator('.fp-runcard h2')).toHaveText('Assisted 90 Degree Chin Ups');
    await expect(page.locator('.fp-runcard .fp-pres')).toContainText('10–12 sec');
    await expect(page.locator('[data-swstart]')).toHaveCount(0);
    await expect(page.locator('.fp-sw')).toHaveCount(0);
    await expect(page.locator('[data-typed="s0"]')).toBeVisible();                 // the seconds are entered as before
    await next(page, 1);                                                            // Australian Pull Ups, reps
    await expect(page.locator('[data-swstart]')).toHaveCount(0);
    await next(page, 3);                                                            // Wall Angels, reps
    await expect(page.locator('.fp-runcard h2')).toHaveText('Wall Angels');
    await expect(page.locator('[data-swstart]')).toHaveCount(0);
    // a hold per arm (Phase 6 Week 1, Workout 3, One Arm Hang, sec / arm): one stopwatch per side
    await page.locator('[data-exitrun]').click();
    await page.evaluate(() => localStorage.removeItem('spc_c_programrun'));
    await moveTo(page, 'P6W1');
    await openRun(page, 'P6W1-3');
    await next(page, 5);
    await expect(page.locator('.fp-runcard h2')).toHaveText(/One Arm Hang/);
    await expect(page.locator('[data-swstart="left"]')).toBeVisible();
    await expect(page.locator('[data-swstart="right"]')).toBeVisible();
    await expect(page.locator('[data-swstart="value"]')).toHaveCount(0);
  });

  // ---- 2A. finishing with planned sets not recorded -----------------------------
  test('R06 Finish with a planned set not recorded asks first: the warning and both actions', async ({ page }) => {
    await existingAthlete(page);
    await wallAnglesTwoOfThree(page);
    await page.locator('[data-finishrun]').click();
    const sheet = page.locator('.sheet');
    await expect(sheet.locator('h2')).toHaveText('Some planned sets have not been recorded.');
    await expect(sheet.locator('[data-finishback]')).toHaveText('Return to Workout');
    await expect(sheet.locator('[data-finishanyway]')).toHaveText('Finish Anyway');
    const wa = sheet.locator('.fp-li', { hasText: 'Wall Angels' });
    await expect(wa).toContainText('2 of 3 sets recorded');
    await expect(sheet.locator('.fp-li', { hasText: 'Australian Pull Ups' })).toContainText('0 of 3 sets recorded');
    await expect(sheet.locator('.fp-li', { hasText: 'Pull Ups' }).filter({ hasText: 'minutes' })).toContainText('no minutes recorded');
    expect((await progEvents(page)).filter((e) => e.type === 'workout_completed' && e.workoutId === 'P4W4-3')).toEqual([]);
  });

  test('R07 Return to workout keeps the runner open and the run intact; with everything recorded, Finish saves at once', async ({ page }) => {
    await existingAthlete(page);
    await wallAnglesTwoOfThree(page);
    const before = await storedRun(page);
    await page.locator('[data-finishrun]').click();
    await page.locator('[data-finishback]').click();
    await expect(page.locator('.sheet')).toHaveCount(0);
    await expect(page.locator('.fp-runcard h2')).toHaveText('Wall Angels');
    await expect(page.locator('.fp-set.done')).toHaveCount(2);
    await expect(page.locator('[data-setdone="2"]')).toBeVisible();
    expect(await storedRun(page)).toEqual(before);
    expect((await progEvents(page)).filter((e) => e.type === 'workout_completed' && e.workoutId === 'P4W4-3')).toEqual([]);
    // the athlete records the rest, and Finish no longer asks
    await page.locator('[data-setdone="2"]').click();
    await page.locator('[data-prev]').click();                                     // EMOM
    await page.locator('[data-useplan]').click();
    for (let k = 0; k < 12; k++) await page.locator('[data-mindone="' + k + '"]').click();   // each minute confirmed
    for (let b = 3; b >= 0; b--) {
      await page.locator('[data-prev]').click();
      for (const k of [0, 1, 2]) await page.locator('[data-setdone="' + k + '"]').click();
    }
    await next(page, 5);
    await page.locator('[data-finishrun]').click();
    await expect(page.locator('.scr')).toContainText('Workout saved');
    await expect(page.locator('[data-finishanyway]')).toHaveCount(0);
    expect((await progEvents(page)).filter((e) => e.type === 'workout_completed' && e.workoutId === 'P4W4-3').length).toBe(1);
  });

  test('R08 Finish anyway saves exactly what was recorded: the open set stays open and is not counted, nothing is invented', async ({ page }) => {
    await existingAthlete(page);
    await wallAnglesTwoOfThree(page);
    await page.locator('[data-finishrun]').click();
    await page.locator('[data-finishanyway]').click();
    await expect(page.locator('.scr')).toContainText('Workout saved');
    const saved = (await progEvents(page)).filter((e) => e.type === 'workout_completed' && e.workoutId === 'P4W4-3');
    expect(saved.length).toBe(1);
    const ev = saved[0];
    expect(ev.result[5].sets).toEqual([{ value: 15, done: true }, { value: 15, done: true }, { value: null, done: false }]);
    for (const i of [0, 1, 2, 3]) expect(ev.result[i].sets.every((s) => s.value == null && s.done === false), 'block ' + i).toBe(true);
    expect(ev.result[4].minutes).toEqual([]);
    expect(ev.summary.blocks[5].outcome).toBe('below');
    expect(ev.summary.blocks.slice(0, 5).every((b) => b.outcome === 'not-done')).toBe(true);
    const row = page.locator('.fp-sumrow').nth(5);
    await expect(row).toContainText('15, 15, — reps');
    await expect(row).toContainText('below');
    const sheetRow = await page.evaluate((id) => { const st = JSON.parse(localStorage.getItem('spc_c_program'));
      const pk = window.CoachProgram.applyClarifications(JSON.parse(localStorage.getItem('spc_c_programpkg')));
      return window.CoachProgram.sheetRows(pk, window.CoachProgram.ofType(st, 'workout_completed').find((e) => e.id === id))[5]; }, ev.id);
    expect(sheetRow).toMatchObject({ exercise: 'Wall Angels', actual: '15, 15, —', total: 30, status: 'below' });
    expect(await storedRun(page)).toBe(null);
  });

  // ---- 2B. correcting a saved workout ------------------------------------------
  test('R09 a workout saved with 2 of 3 sets is corrected to 3 of 3 from History: the same record, no duplicate, prescription untouched', async ({ page }) => {
    await existingAthlete(page);
    await wallAnglesTwoOfThree(page);
    await finishRun(page);
    await expect(page.locator('.scr')).toContainText('Workout saved');
    const orig = (await progEvents(page)).find((e) => e.type === 'workout_completed' && e.workoutId === 'P4W4-3');
    await openHistoryEdit(page, orig.id);
    await expect(page.locator('[data-exitrun]')).toContainText('Cancel');
    await next(page, 1);                                                            // the hold: no stopwatch while correcting
    await expect(page.locator('.fp-runcard .fp-pres')).toContainText('sec');
    await expect(page.locator('[data-swstart]')).toHaveCount(0);
    await next(page, 3);                                                            // the EMOM: no clock while correcting
    await expect(page.locator('.fp-runcard h2')).toHaveText('Pull Ups');
    await expect(page.locator('#fpclock, [data-clock]')).toHaveCount(0);
    await next(page, 1);
    await expect(page.locator('.fp-runcard h2')).toHaveText('Wall Angels');
    await page.locator('[data-setdone="2"]').click();
    await expect(page.locator('#rest .timer')).toHaveCount(0);                      // no rest timer either
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.scr .fp-k').first()).toHaveText('Workout updated');
    await expect(page.locator('.fp-sumrow').nth(5)).toContainText('15, 15, 15 reps');
    await expect(page.locator('.fp-sumrow').nth(5)).toContainText('in range');
    const evs = await progEvents(page);
    expect(evs.filter((e) => e.type === 'workout_completed' && e.workoutId === 'P4W4-3').length).toBe(1);   // no second record
    const edits = evs.filter((e) => e.type === 'workout_edited');
    expect(edits.length).toBe(1);
    expect(edits[0].workoutEventId).toBe(orig.id);
    expect(JSON.stringify(edits[0])).not.toContain('"_k"');
    const now = await record(page, orig.id);
    expect(now.result[5].sets).toEqual([{ value: 15, done: true }, { value: 15, done: true }, { value: 15, done: true }]);
    expect(now.prescription).toEqual(orig.prescription);
    expect(now.finishedAt).toBe(orig.finishedAt);
    expect(evs.find((e) => e.id === orig.id)).toEqual(orig);                        // the log stays append-only
    expect(await storedRun(page)).toBe(null);                                       // never written over a workout in progress
    await page.locator('[data-backpath]').click();                                  // Done: back to History
    await expect(page.locator('[data-histev="' + orig.id + '"]')).toContainText('edited');
    await page.locator('[data-histev="' + orig.id + '"]').click();
    await expect(page.locator('.sheet .fp-sumrow', { hasText: 'Wall Angels' })).toContainText('15, 15, 15 reps');
  });

  test('R10 reps, seconds, weight, sets, the variation and a per-leg value are corrected, and the correction survives a reload', async ({ page }) => {
    await existingAthlete(page);
    await seedRecord(page, 'P4W4-3', { 0: { sets: done([5, 6, 6]) }, 1: { sets: done([8, 9, 10]) }, 5: { sets: [...done([15, 15]), { value: null, done: false }] } }, 'rec-10');
    await page.locator('.fp-week [data-pw="P4W4-3"]').click();
    await expect(page.locator('.fp-blocks')).toContainText('You did: 5, 6, 6 reps');
    await page.locator('[data-editpw]').click();
    await expect(page.locator('.fp-editnote')).toBeVisible();
    await page.locator('[data-inc="s0"]').click();                                  // 5 → 6 reps
    await expect(page.locator('[data-typed="s0"]')).toHaveText('6');
    await page.locator('[data-addload]').click();
    await type(page, 's0W', '5');                                                   // and a weight on set 1
    await expect(page.locator('[data-typed="s0W"]')).toHaveText('5');
    await next(page, 1);                                                            // 90 Degree Chin Ups
    await type(page, 's1', '12');                                                   // 9 → 12 sec
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.scr .fp-k').first()).toHaveText('Workout updated');
    await page.locator('[data-backpath]').click();                                  // Done: back to the workout screen
    const blocks = page.locator('.fp-block');
    await expect(blocks.nth(0)).toContainText('You did: 5 kg × 6, 6, 6 reps');
    await expect(blocks.nth(1)).toContainText('You did: 8, 12, 10 sec');
    await expect(page.locator('.fp-done-note')).toContainText('edited');
    await page.reload();
    await expect(page.locator('.fp-node.current')).toBeVisible({ timeout: 15000 });
    const rec = await record(page, 'rec-10');
    expect(rec.result[0].sets[0]).toEqual({ value: 6, done: true, load: { value: 5, unit: 'kg' } });
    expect(rec.result[0].sets[1].load).toBeUndefined();                              // never invented on the other sets
    expect(rec.result[1].sets.map((s) => s.value)).toEqual([8, 12, 10]);
    expect(rec.edits).toBe(1);
    await page.locator('.fp-week [data-pw="P4W4-3"]').click();
    await expect(page.locator('.fp-block').nth(0)).toContainText('You did: 5 kg × 6, 6, 6 reps');
    await expect(page.locator('.fp-block').nth(1)).toContainText('You did: 8, 12, 10 sec');
    await page.evaluate(() => window.CoachApp._goto('history'));
    await page.locator('[data-histev="rec-10"]').click();
    await expect(page.locator('.sheet')).toContainText('5 kg × 6, 6, 6 reps');
    // a second correction: the variation, and sets removed and added
    const usual = await page.evaluate(() => localStorage.getItem('spc_c_programvariants'));
    await page.locator('.sheet [data-histedit]').click();
    await page.locator('[data-var="hard"]').click();                                // it was Chin Ups, not Assisted
    await expect(page.locator('.fp-runcard h2')).toHaveText('Chin Ups');
    await next(page, 5);                                                            // Wall Angels: 15, 15, (open)
    await page.locator('[data-delset="2"]').click();                                // the open set goes
    await expect(page.locator('.fp-runcard .fp-set')).toHaveCount(2);
    await page.locator('[data-addset]').click();                                    // a set added and recorded
    await type(page, 's2', '12');
    await page.locator('[data-setdone="2"]').click();
    await page.locator('[data-addset]').click();                                    // one added and left open
    await expect(page.locator('.fp-runcard .fp-set')).toHaveCount(4);
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.scr .fp-k').first()).toHaveText('Workout updated');
    await expect(page.locator('.fp-sumrow').nth(0)).toContainText('Chin Ups');
    await expect(page.locator('.fp-sumrow').nth(0)).not.toContainText('Assisted');
    await expect(page.locator('.fp-sumrow').nth(5)).toContainText('15, 15, 12, — reps');
    const rec2 = await record(page, 'rec-10');
    expect(rec2.result[0].variant).toBe('hard');
    expect(rec2.result[5].sets).toEqual([...done([15, 15, 12]), { value: null, done: false }]);
    expect(rec2.edits).toBe(2);
    expect((await records(page)).filter((e) => e.workoutId === 'P4W4-3').length).toBe(1);
    expect(await page.evaluate(() => localStorage.getItem('spc_c_programvariants'))).toBe(usual);   // the usual choice stays
    // a value per leg (Legs, Bulgarian Squats, 6–8 / leg)
    await seedRecord(page, 'P4W4-L', { 2: { sets: [1, 2, 3].map(() => ({ left: 8, right: 8, done: true })) } }, 'rec-10L');
    await page.locator('.fp-week [data-pw="P4W4-L"]').click();
    await page.locator('[data-editpw]').click();
    await next(page, 2);
    await expect(page.locator('.fp-runcard h2')).toHaveText('Bulgarian Squats');
    await page.locator('[data-inc="s0L"]').click();
    await page.locator('[data-dec="s1R"]').click();
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.fp-sumrow').nth(2)).toContainText('L9/R8, L8/R7, L8/R8 reps');
    expect((await record(page, 'rec-10L')).result[2].sets.slice(0, 2)).toEqual([{ left: 9, right: 8, done: true }, { left: 8, right: 7, done: true }]);
  });

  test('R11 after a correction the range is read again: below and above become in range, in the summary, History and the sheet', async ({ page }) => {
    await existingAthlete(page);
    const got = [];
    await page.route('https://script.google.com/**', (route) => {
      got.push(JSON.parse(route.request().postData()));
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
    });
    await seedRecord(page, 'P4W4-3', { 0: { sets: done([5, 6, 6]) }, 1: { sets: done([10, 11, 13]) } }, 'rec-11', 'https://script.google.com/macros/s/abc/exec');
    await page.evaluate(() => window.CoachApp._goto('history'));
    const row = page.locator('[data-histev="rec-11"]');
    await expect(row).toContainText('0 in range · 1 above · 1 below');
    await openHistoryEdit(page, 'rec-11');
    await page.locator('[data-inc="s0"]').click();                                  // 5 → 6: in range
    await expect(page.locator('.fp-out')).toContainText('in range');
    await next(page, 1);
    await page.locator('[data-dec="s2"]').click();                                  // 13 → 12 sec: in range
    await expect(page.locator('.fp-out')).toContainText('in range');
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.scr .fp-k').first()).toHaveText('Workout updated');
    for (const i of [0, 1]) {
      await expect(page.locator('.fp-sumrow').nth(i)).toContainText('in range');
      await expect(page.locator('.fp-sumrow').nth(i)).not.toContainText('below');
      await expect(page.locator('.fp-sumrow').nth(i)).not.toContainText('above');
    }
    await page.locator('[data-backpath]').click();
    await expect(row).toContainText('2 in range · 0 below');
    await expect(row).not.toContainText('above');
    await row.click();
    await expect(page.locator('.sheet .fp-sumrow').nth(0)).toContainText('in range');
    await expect(page.locator('.sheet .fp-sumrow').nth(1)).toContainText('10, 11, 12 sec');
    await expect(page.locator('.sheet .fp-sumrow').nth(1)).toContainText('in range');
    // the sheet: its rows of this workout are replaced (deleted, then added again as corrected)
    await expect.poll(() => got.filter((m) => m.add).length).toBe(1);
    const del = got.findIndex((m) => m.del), add = got.findIndex((m) => m.add);
    expect(got[del].del).toBe('rec-11');
    expect(del).toBeLessThan(add);
    expect(got[add].add[0]).toMatchObject({ id: 'rec-11', actual: '6, 6, 6', status: 'met' });
    expect(got[add].add[1]).toMatchObject({ id: 'rec-11', actual: '10, 11, 12', total: 33, status: 'met' });
    const rec = await record(page, 'rec-11');
    expect(rec.summary).toBe(null);                                                 // no stale stored summary
    const sum = await page.evaluate((r) => window.CoachProgram.summaryOf(window.CoachProgram.applyClarifications(JSON.parse(localStorage.getItem('spc_c_programpkg'))), r), rec);
    expect([sum.blocks[0].outcome, sum.blocks[1].outcome, sum.met, sum.above, sum.below]).toEqual(['met', 'met', 2, 0, 0]);
  });

  test('R12 a confirmed Foundation set corrected below the standard no longer passes F3, and nothing still claims it counts', async ({ page }) => {
    const asked = [];
    page.on('dialog', (d) => asked.push(d.message()));
    await existingAthlete(page);
    // Week 4, Workout 2: Dips (Hard), 8 reps on set 1, confirmed for F3 (foundation-path test 13)
    await openRun(page, 'P4W4-2');
    await page.locator('[data-var="hard"]').click();
    await page.locator('[data-inc="s0"]').click();
    await page.locator('[data-setdone="0"]').click();
    await next(page, pkg.workouts['P4W4-2'].blocks.length - 1);
    await finishRun(page);
    await expect(page.locator('.scr')).toContainText('Workout saved');
    await expect(page.locator('.fp-evbox')).toContainText('Dips · 8 reps');
    await page.locator('.fp-evbox [data-evset]').first().click();
    const sheet = page.locator('.sheet');
    await sheet.locator('[data-cf="apparatus"]').selectOption('parallel-bars');
    await sheet.locator('[data-cf="assistance"]').selectOption('none');
    for (const c of await sheet.locator('[data-vchk]').all()) await c.check();
    await sheet.locator('[data-evsave]').click();
    await expect(page.locator('.fp-evbox')).toContainText('Counts for F3');
    const f3 = () => page.evaluate(() => window.CoachProgram.foundationStatus(JSON.parse(localStorage.getItem('spc_c_program'))).domains.find((d) => d.id === 'F3').status);
    expect(await f3()).toBe('pass');
    const wid = (await progEvents(page)).find((e) => e.type === 'workout_completed' && e.workoutId === 'P4W4-2').id;
    // the set was really 4 reps
    await openHistoryEdit(page, wid);
    await expect(page.locator('.fp-runcard h2')).toHaveText('Dips');
    await type(page, 's0', '4');
    await page.locator('[data-saveedit]').click();
    await expect(page.locator('.scr .fp-k').first()).toHaveText('Workout updated');
    expect(asked.filter((m) => /no longer the same set/.test(m))).toEqual([]);      // the same set: its confirmation stands
    const evs = await progEvents(page);
    expect(evs.find((e) => e.type === 'workout_edited').voids).toEqual([]);
    const tev = await page.evaluate(() => window.CoachProgram.trainingEvidence(JSON.parse(localStorage.getItem('spc_c_program'))));
    expect(tev.length).toBe(1);
    expect(tev[0].values.value).toBe(4);                                            // the corrected value, not the stale 8
    expect(await f3()).not.toBe('pass');
    expect(await f3()).toBe('not-yet');
    await expect(page.locator('.fp-evbox')).toContainText('Dips · 4 reps');
    // Nothing on screen may still say the corrected set counts for F3 (4 < 5).
    await expect.soft(page.locator('.fp-evbox'), 'workout summary after the correction').not.toContainText('Counts for F3');
    await page.evaluate(() => window.CoachApp._goto('pexit'));
    const dom = page.locator('.fp-dom', { hasText: 'F3' });
    await expect(dom).not.toContainText('Passed');
    await expect(dom).toContainText('4 reps');
    await page.evaluate(() => window.CoachApp._goto('history'));
    await expect.soft(page.locator('[data-histev="' + wid + '"]'), 'History row after the correction').not.toContainText('counts for F3');
  });

});

// Backup and restore (pure: no page).
test.describe('Runner improvements — backup', () => {
  test('R13 a corrected workout survives a backup and its restore, and is read corrected afterwards', () => {
    let s = saved('P4W4-3', { 5: { variant: 'easy', sets: [...done([15, 15]), { value: null, done: false }] } }, 'w13');
    const d = draftOf(s, 'w13');
    d[5].sets[2].value = 15; d[5].sets[2].done = true;
    s = P.addEvent(s, P.editEvent(s, 'w13', d));
    const src = { spc_c_program: JSON.stringify(s) };
    const storage = { schemaVersion: Backup.STORAGE_SCHEMA_VERSION, stores: {} };
    Backup.DURABLE_STORES.forEach((n) => { storage.stores[n] = []; });
    const env = Backup.exportAll((k) => (k in src ? src[k] : null), { storage });
    const dst = {};
    Backup.restoreAll(JSON.parse(JSON.stringify(env)), (k) => (k in dst ? dst[k] : null), (k, v) => { dst[k] = v; }, (k) => { delete dst[k]; });
    const back = JSON.parse(dst.spc_c_program);
    expect(back.events.map((e) => e.type)).toEqual(['workout_completed', 'workout_edited']);
    const recs = P.ofType(back, 'workout_completed');
    expect(recs.length).toBe(1);
    expect(recs[0].id).toBe('w13');
    expect(recs[0].result[5].sets).toEqual(done([15, 15, 15]));
    expect(P.summaryOf(C, recs[0]).blocks[5].outcome).toBe('met');
    // a backup from before corrections existed restores and reads as before
    const old = saved('P4W4-3', { 5: { variant: 'easy', sets: done([15, 15, 15]) } }, 'w13old');
    const env2 = Backup.exportAll((k) => (k === 'spc_c_program' ? JSON.stringify(old) : null), { storage });
    const dst2 = {};
    Backup.restoreAll(JSON.parse(JSON.stringify(env2)), (k) => (k in dst2 ? dst2[k] : null), (k, v) => { dst2[k] = v; }, (k) => { delete dst2[k]; });
    const r2 = P.ofType(JSON.parse(dst2.spc_c_program), 'workout_completed')[0];
    expect(r2.result[5].sets).toEqual(done([15, 15, 15]));
    expect(r2.editedAt).toBeUndefined();
  });

});

test.describe('Runner improvements — the EMOM screen', () => {
  test.beforeEach(async ({ page }) => { page.on('dialog', (d) => d.accept()); });

  // ---- 3 / 4. the EMOM screen follows the current minute -------------------------
  test('R14 the 5-second countdown runs once, before Minute 1 only, with its ticks and the new-minute beep', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toEmom(page);
    await pause(page);
    await clearTones(page);
    const box = page.locator('#fpclock');
    await page.locator('[data-clock]').click();
    await expect(box.locator('[data-countdown]')).toHaveText('5');
    await expect(box).toContainText('Minute 1 starts in');
    await expect(page.locator('#fpfocus')).toContainText('Minute 1 of 12');        // what comes first
    for (const n of ['4', '3', '2', '1']) { await page.clock.runFor(1000); await expect(box.locator('[data-countdown]')).toHaveText(n); }
    expect(await tones(page)).toEqual([440, 440, 440, 440, 440]);
    await page.clock.runFor(1000);
    await expect(box.locator('[data-countdown]')).toHaveCount(0);
    await expect(box).toContainText('Minute 1 of 12');
    expect(await tones(page)).toEqual([440, 440, 440, 440, 440, 660, 770, 880]);
    await clearTones(page);
    await page.clock.runFor(60000);
    await expect(box).toContainText('Minute 2 of 12');
    await expect(box.locator('.t')).toHaveText('1:00');
    await expect(box.locator('[data-countdown]')).toHaveCount(0);
    expect(await tones(page)).toEqual([440, 440, 440, 660, 770, 880]);             // no countdown before minute 2
    await page.clock.runFor(60000);
    await expect(box).toContainText('Minute 3 of 12');
    await expect(box.locator('[data-countdown]')).toHaveCount(0);
  });

  test('R15 Minute 1 starts by itself after the countdown at 1:00, with the target as a suggestion; only Done records it', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom(page);
    await pause(page);
    expect((await storedRun(page)).blocks[4].minutes).toEqual([]);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(4000);
    expect((await storedRun(page)).blocks[4].minutes).toEqual([]);                 // nothing logged during the countdown
    await page.clock.runFor(1000);
    const box = page.locator('#fpclock'), focus = page.locator('#fpfocus');
    await expect(box.locator('.t')).toHaveText('1:00');
    await expect(box).toContainText('Minute 1 of 12');
    await expect(focus).toHaveAttribute('data-minute', '1');
    await expect(focus).toContainText('Minute 1 of 12');
    await expect(focus.locator('[data-typed="d0"]')).toHaveText('3');              // the bottom of 3–5, suggested
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null]);             // a row for minute 1, nothing recorded
    await page.clock.runFor(30000);
    await expect(box.locator('.t')).toHaveText('0:30');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null]);
    await focus.locator('[data-mindone="0"]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual([3]);                // recorded by Done
    await expect(focus).toContainText('recorded');
  });

  test('R16 while the EMOM runs, only the current minute is shown: its exercise, its target and its reps', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom(page);
    await page.locator('[data-useplan]').click();                                   // the 12 minutes listed, none recorded
    await expect(page.locator('[data-min]')).toHaveCount(12);
    await expect(page.locator('.fp-set.done')).toHaveCount(0);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(65000);                                                 // countdown + minute 1 → minute 2
    const focus = page.locator('#fpfocus');
    await expect(focus).toHaveCount(1);
    await expect(focus).toHaveAttribute('data-minute', '2');
    await expect(focus.locator('.fp-fx')).toHaveText('Pull Ups');
    await expect(focus).toContainText('Target: 3 reps');
    await expect(focus.locator('[data-typed="d1"]')).toHaveText('3');
    await expect(focus.locator('[data-mindone="1"]')).toBeVisible();
    await expect(page.locator('.fp-runcard .fp-sn', { hasText: /^Min \d+/ })).toHaveCount(0);   // no list of minute rows
    await expect(page.locator('[data-typed="d0"], [data-typed="d2"]')).toHaveCount(0);
    await expect(page.locator('[data-useplan]')).toHaveCount(0);
    await expect(page.locator('[data-emomall]')).toHaveText('View all minutes · 1 not recorded');
  });

  test('R17 at the next minute the card moves to Minute 2 by itself; the minutes reached get rows, never reps', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000);
    const focus = page.locator('#fpfocus'), box = page.locator('#fpclock');
    await expect(focus).toHaveAttribute('data-minute', '1');
    await page.clock.runFor(59000);
    await expect(focus).toHaveAttribute('data-minute', '1');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null]);
    await page.clock.runFor(1000);
    await expect(focus).toHaveAttribute('data-minute', '2');
    await expect(focus).toContainText('Minute 2 of 12');
    await expect(box).toContainText('Minute 2 of 12');
    await expect(focus.locator('[data-typed="d1"]')).toHaveText('3');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null, null]);
    await page.clock.runFor(59000);
    await expect(box.locator('.t')).toHaveText('0:01');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null, null]);       // minute 3 not reached
    await page.clock.runFor(1000);
    await expect(focus).toHaveAttribute('data-minute', '3');
    expect((await storedRun(page)).blocks[4].minutes).toEqual([null, null, null]);
  });

  test('R18 alternating and cycle EMOMs show the right exercise on every minute', async ({ page }) => {
    test.setTimeout(90000);
    await page.clock.install();
    await existingAthlete(page);
    const fx = page.locator('#fpfocus .fp-fx');
    async function minutes(names) {
      await page.locator('[data-clock]').click();
      await page.clock.runFor(5000);
      for (let k = 0; k < names.length; k++) {
        if (k) await page.clock.runFor(60000);
        await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', String(k + 1));
        await expect(fx, 'minute ' + (k + 1)).toHaveText(names[k]);
      }
    }
    async function leave() {
      await page.locator('[data-exitrun]').click();
      await page.evaluate(() => localStorage.removeItem('spc_c_programrun'));
    }
    // Phase 5 Week 3, Workout 3 (U-2): minute 1 Pull Ups, minute 2 Australian Pull Ups, alternating
    await moveTo(page, 'P5W3');
    await openRun(page, 'P5W3-3');
    await next(page, 4);
    await minutes(['Pull Ups', 'Australian Pull Ups', 'Pull Ups', 'Australian Pull Ups']);
    await expect(page.locator('#fpfocus')).toContainText('Target: 3 reps');
    await expect(page.locator('#fpfocus')).toContainText('Minute 4 of 10');
    await page.locator('[data-emomall]').click();
    await expect(page.locator('[data-min] .fp-ml')).toHaveText(['Pull Ups', 'Australian Pull Ups', 'Pull Ups', 'Australian Pull Ups']);
    await leave();
    // Phase 5 Week 1, Workout 3: U-2 applies to every Phase 5 Workout 3 EMOM (program.spec 42, foundation-path 28)
    await moveTo(page, 'P5W1');
    await openRun(page, 'P5W1-3');
    await next(page, 4);
    await minutes(['Pull Ups', 'Australian Pull Ups']);
    await expect(page.locator('#fpfocus')).toContainText('Target: 3 reps');
    await leave();
    // a cycle EMOM as written (Phase 6 Week 1, Workout 1, block 5): four exercises, then again from minute 1
    await moveTo(page, 'P6W1');
    await openRun(page, 'P6W1-1');
    await next(page, 4);
    const parts = C.workouts['P6W1-1'].blocks[4].parts.map((p) => p.exercise);
    await minutes([...parts, parts[0]]);
  });

  test('R19 pause and resume keep the current minute, and never bring the countdown back', async ({ page }) => {
    await speaker(page);
    await page.clock.install();
    await existingAthlete(page);
    await toEmom(page);
    await pause(page);
    const box = page.locator('#fpclock'), focus = page.locator('#fpfocus');
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 60000 + 20000);                                  // minute 2, 0:40 left
    await expect(focus).toHaveAttribute('data-minute', '2');
    await expect(box.locator('.t')).toHaveText('0:40');
    const logged = (await storedRun(page)).blocks[4].minutes;
    await box.locator('[data-clock]').click();                                      // Pause
    await expect(box.locator('[data-clock]')).toHaveText('Resume');
    await clearTones(page);
    await page.clock.runFor(30000);
    await expect(box.locator('.t')).toHaveText('0:40');
    await expect(focus).toHaveAttribute('data-minute', '2');
    await box.locator('[data-clock]').click();                                      // Resume
    await expect(box.locator('[data-clock]')).toHaveText('Pause');
    await expect(box.locator('[data-countdown]')).toHaveCount(0);
    await expect(box).toContainText('Minute 2 of 12');
    await expect(focus).toHaveAttribute('data-minute', '2');
    await page.clock.runFor(1000);
    await expect(box.locator('.t')).toHaveText('0:39');
    expect(await tones(page)).toEqual([]);                                          // no countdown ticks on resume
    expect((await storedRun(page)).blocks[4].minutes).toEqual(logged);
    await page.clock.runFor(39000);
    await expect(focus).toHaveAttribute('data-minute', '3');
    await expect(box.locator('[data-countdown]')).toHaveCount(0);
  });

  test('R20 "View all minutes" shows every minute row, a minute can be confirmed or corrected there, and "Back to the current minute" returns', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom(page);
    await page.locator('[data-useplan]').click();
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(65000);                                                 // minute 2
    await page.locator('[data-emomall]').click();
    await expect(page.locator('#fpfocus')).toHaveCount(0);
    const rows = page.locator('.fp-runcard [data-min]');
    await expect(rows).toHaveCount(12);
    await expect(page.locator('.fp-runcard .fp-sn', { hasText: /^Min \d+/ })).toHaveCount(12);
    await expect(rows.nth(1)).toHaveClass(/now/);                                   // the minute being done
    await page.locator('[data-inc="d0"]').click();                                  // minute 1 was 4, not 3
    await expect(page.locator('[data-typed="d0"]')).toHaveText('4');
    expect((await storedRun(page)).blocks[4].minutes).toEqual(Array(12).fill(null));   // still a suggestion
    await page.locator('[data-mindone="0"]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual([4, ...Array(11).fill(null)]);
    await page.locator('[data-inc="m0"]').click();                                  // a recorded minute is corrected directly
    expect((await storedRun(page)).blocks[4].minutes).toEqual([5, ...Array(11).fill(null)]);
    await page.clock.runFor(60000);                                                 // the list stays while the clock moves on
    await expect(rows).toHaveCount(12);
    await expect(rows.nth(2)).toHaveClass(/now/);
    await page.locator('[data-emomnow]').click();
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '3');
    await expect(page.locator('.fp-runcard .fp-sn', { hasText: /^Min \d+/ })).toHaveCount(0);
    expect((await storedRun(page)).blocks[4].minutes).toEqual([5, ...Array(11).fill(null)]);
  });

  test('R21 after the last minute the whole EMOM is shown again: "EMOM complete" and every minute row', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 11 * 60000 + 30000);                            // minute 12
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '12');
    await page.clock.runFor(30000);
    await expect(page.locator('#fpclock')).toContainText('EMOM complete');
    await expect(page.locator('#fpfocus')).toHaveCount(0);
    await expect(page.locator('[data-emomall], [data-emomnow]')).toHaveCount(0);
    const rows = page.locator('.fp-runcard [data-min]');
    await expect(rows).toHaveCount(12);
    await expect(rows.first()).toContainText('Min 1');
    await expect(rows.last()).toContainText('Min 12');
    expect((await storedRun(page)).blocks[4].minutes).toEqual(Array(12).fill(null));   // nothing confirmed: nothing recorded
    await expect(page.locator('.fp-out')).toContainText('0 of 12 minutes recorded');
    // confirmed after the EMOM: all 12
    for (let k = 0; k < 12; k++) await page.locator('[data-mindone="' + k + '"]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual(Array(12).fill(3));
    await expect(page.locator('.fp-out')).toContainText('in range');
    await page.clock.runFor(60000);                                                 // and the clock stays stopped
    await expect(page.locator('.fp-runcard .fp-set.done')).toHaveCount(12);
  });

  test('R23 the Finish question stops the EMOM clock while it is open: nothing is logged behind it, and Return lets the clock run on', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-1');
    await next(page, 5);                                                            // the last block: an EMOM
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 60000);                                          // minute 2 begins
    expect((await storedRun(page)).blocks[5].minutes.length).toBe(2);
    await page.locator('#fpfocus [data-mindone="1"]').click();                      // minute 2 confirmed; minute 1 was not
    await page.locator('[data-finishrun]').click();
    await expect(page.locator('.sheet')).toContainText('Some planned sets have not been recorded.');
    await page.clock.runFor(120000);                                                // two minutes with the question open
    expect((await storedRun(page)).blocks[5].minutes.length).toBe(2);               // nothing logged behind it
    await page.locator('[data-finishback]').click();
    await expect(page.locator('#fpclock [data-clock]')).toHaveText('Pause');        // running again
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '2');
    await page.clock.runFor(60000);
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '3');
    await page.locator('[data-finishrun]').click();
    await page.locator('[data-finishanyway]').click();
    await expect(page.locator('.scr')).toContainText('Workout saved');
    const ev = (await page.evaluate(() => JSON.parse(localStorage.getItem('spc_c_program')).events)).filter((e) => e.workoutId === 'P4W4-1').pop();
    const base = C.workouts['P4W4-1'].blocks[5].perMinute.min;
    expect(ev.result[5].minutes).toEqual([null, base]);                              // only the confirmed minute; minute 3 not recorded
  });

  test('R24 Done pressed while the stopwatch runs keeps the time measured, as Stop does', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toHold(page);
    await pause(page);
    await page.locator('[data-swstart="value"]').click();
    await page.clock.runFor(12000);
    await page.locator('[data-setdone="0"]').click();
    await expect(page.locator('.fp-set').first().locator('[data-typed="s0"]')).toHaveText('12');
    expect((await storedRun(page)).blocks[1].sets[0]).toEqual({ value: 12, done: true });
    await expect(page.locator('[data-swstop]')).toHaveCount(0);
  });

  test('R25 a number being typed on the minute card is not cut off when the minute changes', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await toEmom(page);
    await pause(page);
    await page.locator('[data-clock]').click();
    await page.clock.runFor(5000 + 50000);                                          // 0:50 into minute 1
    await page.locator('#fpfocus [data-typed="d0"]').click();
    const field = page.locator('#fpfocus input');
    await field.fill('5');
    await page.clock.runFor(15000);                                                 // minute 2 begins while typing
    await expect(field).toBeVisible();                                              // the field is still there
    await field.blur();                                                             // left without Enter: a suggestion only
    await page.clock.runFor(1000);                                                  // the redraw comes after it
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '2');
    let r = (await storedRun(page)).blocks[4];
    expect(r.minutes).toEqual([null, null]);                                         // typed, not confirmed: not recorded
    expect(r.drafts).toEqual({ 0: 5 });                                              // kept as minute 1's suggestion
    await page.locator('[data-emomall]').click();
    await expect(page.locator('[data-typed="d0"]')).toHaveText('5');
    await page.locator('[data-mindone="0"]').click();
    expect((await storedRun(page)).blocks[4].minutes).toEqual([5, null]);
    // v46: Enter in the number is its minute's Done — the minute it was typed for,
    // even when the next minute began meanwhile
    await page.locator('[data-emomnow]').click();
    await page.clock.runFor(50000);                                                 // 0:50 into minute 2
    await page.locator('#fpfocus [data-typed="d1"]').click();
    await field.fill('7');
    await page.clock.runFor(15000);                                                 // minute 3 begins while typing
    await expect(field).toBeVisible();
    await field.press('Enter');
    r = (await storedRun(page)).blocks[4];
    expect(r.minutes).toEqual([5, 7, null]);
    await expect(page.locator('#fpfocus')).toHaveAttribute('data-minute', '3');
  });

  test('R22 the AMRAP is unchanged: no countdown, no minute card, its clock counts down at once', async ({ page }) => {
    await page.clock.install();
    await existingAthlete(page);
    await openRun(page, 'P4W4-4');
    await pause(page);
    await page.locator('[data-clock]').click();
    await expect(page.locator('#fpclock [data-countdown]')).toHaveCount(0);
    await expect(page.locator('#fpfocus, [data-emomall]')).toHaveCount(0);
    const amrap = pkg.workouts['P4W4-4'].blocks[0];
    await page.clock.runFor(1000);
    const left = amrap.minutes * 60 - 1;
    await expect(page.locator('#fpclock .t')).toHaveText(Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'));
    await expect(page.locator('#fpclock')).not.toContainText('Minute');
  });
});

// =====================================================================================
// Pure tests of program.js (no page).
test.describe('Runner improvements — the record and its corrections', () => {
  test('U1 a planned set left open is not a result: a finished workout saves it empty, so outcome, values, totals and the sheet ignore it', () => {
    expect(P.recorded({ value: 5, done: true })).toBe(true);
    expect(P.recorded({ value: 5 })).toBe(true);                                    // from the athlete's own log: no flag, counts
    expect(P.recorded({ value: 15, done: false })).toBe(false);                     // a value typed but never recorded
    expect(P.recorded(null)).toBe(false);
    const wa = C.workouts['P4W4-3'].blocks[5];
    const r = { variant: 'easy', sets: [...done([15, 15]), { value: 15, done: false, load: { value: 5, unit: 'kg' } }] };
    const ev = Object.assign({ id: 'u1' }, P.completionEvent(C, 'P4W4-3', runOf('P4W4-3', { 5: r })));
    expect(ev.result[5].sets[2]).toEqual({ value: null, done: false, load: null });   // saved empty: the number on its stepper was never recorded
    expect(r.sets[2].value).toBe(15);                                                // the run itself is not touched
    expect(P.summaryOf(C, ev).blocks[5].outcome).toBe('below');
    expect(ev.summary.blocks[5].outcome).toBe('below');
    expect(P.resultVals(wa, ev.result[5])).toBe('15, 15, — reps');
    expect(P.sheetRows(C, ev)[5]).toMatchObject({ actual: '15, 15, —', total: 30, status: 'below' });
    expect(P.blockOutcome(wa, { variant: 'easy', sets: done([15, 15, 15]) })).toBe('met');
    // a record saved before this rule reads exactly as it did then (nothing changes under the athlete)
    expect(P.blockOutcome(wa, r)).toBe('met');
    expect(P.resultVals(wa, { variant: 'easy', sets: [...done([15, 15]), { value: 15, done: false }] })).toBe('15, 15, 15 reps');
  });

  test('U6 review fixes: a raised confirmed value voids its confirmation; a lowered one keeps it but stops counting below the standard; a numbered set in a correction is a set done', () => {
    const dips = (vals) => ({ variant: 'hard', sets: done(vals) });
    let s = saved('P4W4-2', { 0: dips([8, 6, 6]) }, 'u6');
    s = P.addEvent(s, { type: 'evidence_confirmed', workoutEventId: 'u6', block: 0, index: 0, test: 'pbdip', apparatus: 'parallel-bars', assistance: 'none', valid: true });
    const conf = s.events[1].id;
    // raised: 8 -> 9 was never confirmed
    let d = draftOf(s, 'u6'); d[0].sets[0].value = 9;
    expect(P.editEvent(s, 'u6', d).voids).toEqual([conf]);
    // lowered: 8 -> 4 keeps the confirmation, read at 4, and no longer counts for F3
    d = draftOf(s, 'u6'); d[0].sets[0].value = 4;
    const low = P.editEvent(s, 'u6', d);
    expect(low.voids).toEqual([]);
    const s2 = P.addEvent(s, low);
    const evd = P.trainingEvidence(s2).filter((x) => x.eventId === conf)[0];
    expect(evd.values.value).toBe(4);
    expect(P.evidenceCounts(evd)).toBe(false);
    expect(P.evidenceCounts(P.trainingEvidence(s)[0])).toBe(true);
    // a set added and given a number, or an open set given one, is saved as done; an empty one stays open
    d = draftOf(s, 'u6'); d[0].sets.push({ value: 7, done: false }, { value: null, done: false });
    const add = P.editEvent(s, 'u6', d);
    expect(add.result[0].sets.slice(3)).toEqual([{ value: 7, done: true }, { value: null, done: false }]);
  });

  test('U7 the Path stays fast with corrections: the log is read once per state, and a corrected record is the same object each time', () => {
    let s = saved('P4W4-3', { 0: { variant: 'easy', sets: done([5, 6, 6]) } }, 'u7');
    for (let n = 0; n < 30; n++) { const d = draftOf(s, 'u7'); d[0].sets[0].value = 6 + (n % 3); s = P.addEvent(s, P.editEvent(s, 'u7', d)); }
    const a = P.ofType(s, 'workout_completed')[0], b = P.ofType(s, 'workout_completed')[0];
    expect(a).toBe(b);
    expect(a.edits).toBe(30);
    const t0 = Date.now();
    for (let n = 0; n < 4000; n++) P.completions(s, 'P4W4-3');
    expect(Date.now() - t0).toBeLessThan(1500);
  });

  test('U2 the latest correction is what the record holds; the record keeps its id, date and prescription, and the log is not rewritten', () => {
    let s = saved('P4W4-3', { 0: { variant: 'easy', sets: done([5, 6, 6]) } }, 'w2');
    const orig = JSON.parse(JSON.stringify(s.events[0]));
    const d1 = draftOf(s, 'w2'); d1[0].sets[0].value = 6;
    s = P.addEvent(s, P.editEvent(s, 'w2', d1));
    const d2 = draftOf(s, 'w2'); d2[0].sets.push({ value: 7, done: true });
    s = P.addEvent(s, P.editEvent(s, 'w2', d2));
    const recs = P.ofType(s, 'workout_completed');
    expect(recs.length).toBe(1);
    expect(P.completions(s, 'P4W4-3').length).toBe(1);
    const rec = recs[0];
    expect(rec.id).toBe('w2');
    expect(rec.finishedAt).toBe(orig.finishedAt);
    expect(rec.prescription).toEqual(orig.prescription);
    expect(rec.result[0].sets.map((x) => x.value)).toEqual([6, 6, 6, 7]);
    expect(JSON.stringify(rec.result)).not.toContain('_k');
    expect(rec.summary).toBe(null);
    expect(rec.edits).toBe(2);
    expect(rec.editedAt).toBe(s.events[2].at);
    expect(P.summaryOf(C, rec).blocks[0].outcome).toBe('met');
    expect(P.sheetRows(C, rec)[0]).toMatchObject({ id: 'w2', actual: '6, 6, 6, 7', total: 25, status: 'met' });
    expect(s.events[0]).toEqual(orig);                                              // append-only
    // a deleted workout stays deleted, corrected or not
    const gone = P.addEvent(s, { type: 'workout_deleted', workoutEventId: 'w2' });
    expect(P.ofType(gone, 'workout_completed')).toEqual([]);
  });

  test('U3 a corrected value is the value evidence reads; removing the confirmed set voids its confirmation, and it can be offered again', () => {
    let s = saved('P4W4-2', { 0: { variant: 'hard', sets: done([8, 7, 6]) } }, 'w3');
    s = confirmDips(s, 'w3', 0);
    const conf = P.ofType(s, 'evidence_confirmed')[0];
    expect(f3(s).status).toBe('pass');
    expect(P.trainingCandidates(s, { workoutEventId: 'w3' })).toEqual([]);         // answered
    // 1. the set was 4 reps, not 8: same set, the confirmation stands, the value is 4, F3 no longer passes
    const d = draftOf(s, 'w3'); d[0].sets[0].value = 4;
    const e1 = P.editEvent(s, 'w3', d);
    expect(e1.voids).toEqual([]);
    expect(JSON.stringify(e1.result)).not.toContain('_k');
    s = P.addEvent(s, e1);
    expect(P.trainingEvidence(s).map((x) => x.values.value)).toEqual([4]);
    expect(f3(s).status).toBe('not-yet');
    // 2. the set is removed: the confirmation no longer points at it and stops counting
    const d2 = draftOf(s, 'w3'); d2[0].sets.splice(0, 1);
    const e2 = P.editEvent(s, 'w3', d2);
    expect(e2.voids).toEqual([conf.id]);
    s = P.addEvent(s, e2);
    expect(P.ofType(s, 'evidence_confirmed')).toEqual([]);
    expect(P.trainingEvidence(s)).toEqual([]);
    expect(f3(s).status).toBe('no-evidence');
    // and the block's best remaining set (7, now set 1) can be offered again
    const again = P.trainingCandidates(s, { workoutEventId: 'w3' });
    expect(again.map((c) => [c.test, c.block, c.index, c.value])).toEqual([['pbdip', 0, 0, 7]]);
  });

  test('U4 a confirmation is voided only when its set is no longer the same set', () => {
    const base = () => confirmDips(saved('P4W4-2', { 0: { variant: 'hard', sets: done([8, 7, 6]) } }, 'w4'), 'w4', 0);
    const voids = (change) => { const s = base(); const d = draftOf(s, 'w4'); change(d); return P.editEvent(s, 'w4', d).voids.length; };
    expect(voids((d) => { d[0].sets[1].value = 9; })).toBe(0);                     // another set corrected
    expect(voids((d) => { d[0].sets.push({ value: 5, done: true }); })).toBe(0);   // a set added after it
    expect(voids((d) => { d[0].sets[0].load = { value: 10, unit: 'kg' }; })).toBe(0); // same set (evidence then drops it as weighted)
    expect(voids((d) => { d[0].variant = 'easy'; })).toBe(1);                      // Assisted Dips: another exercise
    expect(voids((d) => { d[0].skipped = true; })).toBe(1);
    expect(voids((d) => { d[0].sets[0].done = false; d[0].sets[0].value = null; })).toBe(1);   // no longer recorded (emptied)
    expect(voids((d) => { d[0].sets[0].done = false; })).toBe(0);                  // a set with a number in a correction is a set done
    expect(voids((d) => { d[0].sets.reverse(); })).toBe(1);                        // moved
    // the weighted set: the confirmation stands but the bodyweight test is not met by it
    const s = base(); const d = draftOf(s, 'w4'); d[0].sets[0].load = { value: 10, unit: 'kg' };
    expect(P.trainingEvidence(P.addEvent(s, P.editEvent(s, 'w4', d)))).toEqual([]);
  });

  test('U5 an older record (imported from a log: no done flags, no summary) is corrected and read with the correction', () => {
    let s = P.addEvent(P.emptyState(), { id: 'log-1', type: 'workout_completed', workoutId: 'P4W1-2', source: 'imported', date: null,
      result: [{ variant: 'hard', sets: [{ value: 5 }, { value: 5 }, { value: 5 }] }] });
    const b0 = C.workouts['P4W1-2'].blocks[0];
    expect(P.summaryOf(C, P.ofType(s, 'workout_completed')[0]).blocks[0].outcome).toBe(P.blockOutcome(b0, { sets: [{ value: 5 }, { value: 5 }, { value: 5 }] }));
    const d = draftOf(s, 'log-1'); d[0].sets[2].value = 3;
    const e = P.editEvent(s, 'log-1', d);
    expect(e.voids).toEqual([]);
    s = P.addEvent(s, e);
    const rec = P.ofType(s, 'workout_completed')[0];
    expect(rec.source).toBe('imported');
    expect(rec.result[0].sets.map((x) => x.value)).toEqual([5, 5, 3]);
    expect(P.resultVals(b0, rec.result[0])).toBe('5, 5, 3 reps');
    expect(P.performedSets(rec)).toEqual([]);                                      // an imported record is still never evidence
  });
});
