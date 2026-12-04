# Foundation Path — first usable build

The Calixpert Beginner Program as the home of the app: Path → workout →
real results → back to the Path, with Max Tests, the SPC Foundation Exit and a
minimum Academy (Ring Muscle-Up, Pistol Squat).

## 1. Content: built, verified, never committed

The course is third-party, paid material. It is never in this repository.

```
node tools/build-program.cjs  "<path>/calixpert_protocols_master.md"
node tools/verify-program.cjs "<path>/calixpert_protocols_master.md"
```

- `build-program.cjs` reads the Beginner chapter of the master (the per-lesson
  workout tables — the transcriptions of the table images) and writes
  `private/beginner-program.json` (git-ignored). Every row keeps its raw cell
  text, its parsed value and its master line; every workout keeps its lesson URL.
  The source's own documented contradictions and gaps (BP-2…BP-11, Missing
  items) are attached to exactly the rows they concern.
- `verify-program.cjs` is independent of the builder: it re-reads the master,
  compares every row of every week with the chapter's separate "at a glance"
  tables (708 week-cells), and checks the shape (6 phases, 24 weeks, 96 + 24
  workouts, deloads before Phases 4–6, 7 Max Test points), the source
  fingerprint (md5) and every row's master line. Current result: 36/36 pass,
  0 mismatches. `tests/program.spec.cjs` runs it as test 01.
- Delivery: the app reads the package from `private/` when it is served
  locally; on any other device — the phone included — the file is imported once
  (Settings → Program → Import program file) and then lives on the device, so
  the path works offline. There is no hosting, sign-in or sync for it, and the
  service worker never caches `private/`. Backups include the package, so a
  backup file is a private file.

## 2. Data: prescription and performance are separate

| | where | written by |
|---|---|---|
| Authored prescription | the program package (`spc_c_programpkg` on the device) | only the builder / an import |
| What the athlete did | `spc_c_program`: an append-only event list | the app |
| A workout in progress | `spc_c_programrun` | the app; cleared on finish |

Events: `enrolled`, `repositioned`, `workout_completed` (with per-set results,
a summary, and the prescription copied by value — its raw text and which
exercise every set or EMOM minute was), `deload_completed` (a planned recovery
week), `maxtest_recorded`, `exit_test_recorded`, `evidence_confirmed`,
`foundation_exit_passed`, `workout_deleted`. Position, outcomes, Foundation Exit and Academy status
are all derived by `program.js` (pure, Node-tested). All four keys are in the
backup inventory.

**Workout evidence has one truth.** A set that counts for the Foundation Exit is
read from its `workout_completed` record every time — value, exercise and date.
`evidence_confirmed` adds only what the record cannot show (grip / apparatus /
assistance, the validity conditions, the assessor) and points at the set; it
never copies a value.

## 3. Rule register

### SOURCE — the Beginner Program as written
- Sequence: Max Test → Phases 1–6 (deload week before Week 1 of Phases 4–6) →
  Max Test after every phase. 4 required workouts per week + optional legs.
- No performance gates between weeks or phases; the Max Test is a benchmark
  with no pass mark.
- Easy / Hard: both shown; how to choose is "Not specified on site".
- EMOM, alternating EMOM, EMOM cycle, Pyramid EMOM, AMRAP and core-circuit
  definitions are shown verbatim from the program. The EMOM definition makes
  every minute one set.
- The deload guidance is shown verbatim before the week is marked: about 50% of
  normal intensity, last week's workouts or something different, one set fewer,
  about half the reps, or a mix — not to the limit.

### APPROVED SPC methodology
- Foundation Exit, Stage 5A Calibration v1: F1 5 pull-ups · F2 15 push-ups ·
  F3 5 parallel-bar dips · F4 30 s dead hang · F5 60 s forearm plank · F6 12
  squats + 8 reverse lunges per leg · F7 every counted rep/second valid. All six
  required; evidence within 45 days for the initial approval; once passed, never
  revoked. Max Test results count only when they are the very same test.
- Stage 5A §3.1 / §3.3: a normal training result counts when it records the
  actual exercise variant, apparatus / assistance, date, quantitative result and
  credible technique confirmation, and is exactly the test (assisted, banded,
  knee, chair, straight-bar and ring versions are not). Qualifying evidence is
  reused; only missing domains are retested.
- Academy, Stage 4 ledger: globally locked until the Exit; Ring Muscle-Up entry
  6 clean pull-ups + 6 clean parallel-bar dips (SPC reading of "bar dips",
  Stage 5A §2.2), reusing the same evidence; Pistol Squat open after the Exit.
  No in-goal progression (Stage 5B is not approved and is not implemented).

### SPC-v1 product rules (from the build briefs)
- A valid value anywhere in a prescribed range — or above it — counts as done;
  the top of the range is never required.
- Below-range results are kept exactly; nothing is reset, regressed or
  substituted.
- Completing the scheduled training advances the path.
- The existing athlete has done the four required workouts of Phase 4 Week 3
  (reported, no set data; the optional Legs not) and opens at Phase 4 Week 4.
  Earlier content is "placed past", never fabricated as done.
- A normal workout set satisfies an F-domain only when the stored evidence shows
  the exact exercise, apparatus, assistance, technique, value, date (and side
  where relevant), within the 45-day initial window. When it does not, the
  domain stays unproven and a targeted test is offered.
- The deload week shows the program's guidance and is completed with one tap
  ("Deload week completed"), recorded as a planned recovery week.

### IMPLEMENTATION DETAILS — decided here, flagged, not methodology
1. Workouts of the current week can be done in any order (the source gives
   none); "Next" marks the lowest-numbered one not yet done.
2. Finishing a workout completes it for the Path, even with skipped or
   below-range exercises (the athlete confirms first). Not a performance gate.
3. Per-leg / per-arm prescriptions log left and right; in range only if both are.
4. EMOM is in range when at least the lower bound of minutes is logged and every
   logged minute reaches the lower bound of reps. Pyramid EMOM and AMRAP are
   "logged" only (the source sets no target).
5. Circuits log one value per exercise plus the rounds done, not round by round.
6. The deload week has its own screen: the program text, a link to view last
   week's workouts, and one button. No deload workout is generated.
7. A Max Test needs at least one result to be saved; families can be marked
   "not tested".
8. For Max Test → Exit equivalence the app asks for grip (pull, hang),
   apparatus (dips) and plank form, plus a validity tick. "Hang On The Bar" is
   treated as the two-hand hang only when the grip "two hands, overhand" is chosen.
9. Exit and entry tests are self-recorded with the full validity checklist
   (Stage 5A accepts a structured log with technique confirmation); the
   assessor (self / video / witnessed) is stored.
10. Ring Muscle-Up 6 + 6: no freshness window is applied (none is approved) —
    to tests, Max Tests and workout sets alike. The 45-day window applies only
    to evidence for the initial Foundation Exit; a set used for both must be
    within 45 days for the Exit, and once the Exit stands its age no longer
    matters for the Ring Muscle-Up entry. Exactness rules still apply.
11. The Foundation Exit can be recorded at any time (fast-track, Stage 5A).
12. The starting point can be changed in Settings → Program; it never deletes
    anything, earlier content becomes placed past.
13. A brand-new athlete starts at the first Max Test (no placement rule is
    approved).
14. Easy / Hard defaults to the athlete's last choice for that exercise (Easy the
    first time).
15. The earlier weekly-plan app (Today / Goals / legacy plan and runners) is no
    longer reachable; it stays in `app.js` behind `window.__spcLegacyShell`, and
    its suites run with that switch on.
16. Exact exercise names only: in the Beginner Program, "Pull Ups", "Push Ups"
    and "Dips" (any spelling of these) are the Exit-test movements. F4, F5 and F6
    have no exact equivalent in its workouts, so they come from a Max Test of the
    same test or a test recorded for the Exit.
17. One logged value is one set: a set marked done in a sets-and-reps exercise,
    or one EMOM minute (single, alternating, cycle and pyramid, per the source's
    EMOM definition). AMRAP totals and circuit values never count. A minute of an
    EMOM that offers a choice ("Knee Push Ups / Push Ups") does not count,
    because which option was done is not recorded.
18. The athlete answers per set: grip and help (pull-ups), position (push-ups),
    where and help (dips); every validity condition of the test plus "all reps
    consecutive, in this one set"; the assessor. Another grip, apparatus or any
    help → kept as answered, not evidence for that test. A condition left
    unticked → kept as a not-valid record.
19. Offered: the best set of each exercise in a workout, at or above the
    Foundation threshold, once — in the summary right after the workout, on the
    Exit screen (sets from the last 45 days, for domains not yet passed) and on
    the Ring Muscle-Up entry card. After the Exit, only for what an Academy entry
    still needs.
20. A domain that has passed no longer offers "Record a test".
21. History from the athlete's own log (Settings → Program → Import workout
    history): a `spc-history` file of workouts and Max Tests, added as events
    (source `imported`) with the prescription snapshot like any record. It only
    adds; an entry whose id is already present is skipped. Undated entries stay
    undated. Imported workouts never count as Foundation evidence (no date to
    check the 45-day window against, and no set confirmed in the app). A
    "reported, no set data" mark gives way in History to real results for the
    same workout. The file built from a personal log is personal data and is
    never in this repository.
22. History rows open the workout's results block by block, with notes.
23. A workout saved by mistake is deleted from its own screen on the Path or its
    History sheet, after a confirmation. The latest record with results goes,
    with any "reported, no set data" mark for the same workout. The event list stays append-only: `workout_deleted` points at
    the record, and from then on the workout and any set confirmed from it are
    gone for the path, History and evidence. A Foundation Exit already passed
    stands (never revoked). Importing the same history file again does not bring
    a deleted workout back.
24. A finished workout's screen shows what was done in each block (the latest
    record with results) in place of the prescription; a block with no result,
    and a workout only reported as done, keep the prescription.

25. In the runner, tapping the number between − and + types it. An empty set
    starts from the set before it (+, − and Done alike), the first set from the
    bottom of the range.
26. The athlete's own Google Sheet (Settings → Program): workouts done in the app
    go to a tab of their own, one row per exercise, through `tools/sheet-sync.gs`,
    deployed by the athlete. Deleting a workout deletes its rows. The link is kept
    only on the device (`spc_sheet`, not in backups); messages wait there until
    delivered, and the script skips a workout it already has. Connecting sends what
    was done in the app so far; imported workouts are not sent. One way only: edits
    in the sheet do not come back.

27. External load (weight). Per set, as performed: `set.load = { value, unit: 'kg' }`,
    alongside the reps or seconds and left / right; decimals allowed; 0 kg is a
    value, an absent load is `null` or no field. The runner shows a weight for the
    exercises commonly done with one (`LOAD_EXERCISES` in `program.js`: Bulgarian
    Squats, Side Lunges, Step Ups, Calf Raises, Hyperextension), for any exercise the
    athlete adds one to ("+ Weight"), and where a package block has a planned
    `load`. A set's weight fills the sets still to come; an empty set starts from
    the set before it, else the planned load; none is invented. Machine loads are
    recorded as read, never corrected. The record keeps it per set; summaries,
    History, the workout screen and the sheet show it. Workout evidence keeps the
    set's load; a set with an external load is not the bodyweight SPC test and is
    not offered. EMOM, AMRAP and circuits take no load. Old records without one
    render as before.

28. A Today | Plan | Goals shell with a dated week plan replaced the Path home on
    10 Nov 2026 and was rolled back on 15 Nov at the athlete's request: Path | Academy
    are the app again, with every workout improvement above. The rollback was made
    with new commits (no reset). Kept from that shell: only the backup key
    `spc_c_weekplan`, because backups made in those days carry it and a backup with
    an unknown key is rejected. Its data, if any, stays on the device unused.

29. The athlete's approved clarifications (course master, section 8C.1) are laid
    over the package when the app loads it (`Program.applyClarifications`); the
    package file stays as the course writes it. Each names the blocks it covers and
    what it expects there, so a different package is left alone. Applied:
    U-2, Phase 5 Workout 3 EMOM: minute 1 Pull Ups, minute 2 Australian Pull Ups
    (the video's order; the table writes the reverse). U-5, Phase 3 Workouts 1 and 3,
    exercise 1: Easy Negative Dips; Hard Assisted Dips or Dips, a second Hard option
    (`hard2`) the athlete picks, recorded as done. Both show an "Approved
    clarification" note. U-1, U-4 and U-6 already match the package (seconds for
    Assisted 90 Degree Chin Ups, Reversed Plank, Jumping Muscle Up).
30. EMOM start countdown: starting an EMOM's clock shows a 5-second countdown, once,
    before minute 1 (a tick on 5, 4, 3, 2, 1, then the usual new-minute beep); minute 1
    begins at the EMOM's own 0:00 and the minutes then run on as before, with no
    countdown between them. Resuming after a pause does not repeat it. The AMRAP clock
    is unchanged.
31. Time-based sets (seconds) have three outcomes: below (under the bottom of the
    range), in range, and above (over the top) — 20 sec on 5–10 sec is "above", never
    "in range" (athlete's correction, 15 Nov 2026). Reps keep the SPC-v1 rule: from the
    bottom of the range up counts. A block with no short set and at least one set over
    the time is "above". Displays read a record's outcomes again from its own results
    (`Program.summaryOf`), so a record stored before the correction shows it too and is
    never rewritten. The sheet script maps "above" to its own word (tools/sheet-sync.gs).
32. Skipping, never faking: a required workout or a deload week the athlete did not
    do can be skipped on purpose (workout_skipped { workoutId }, deload_skipped { nodeId }).
    The Beginner Program has no performance gate between weeks, so a skip lets the path
    move on; it is never a completion, carries no results, is never evidence, and History
    lists it as skipped. Undo: skip_undone { skipEventId }. A record entered only to move
    on becomes a skip (workout_deleted / deload_deleted, then the skip) and the place on
    the path stays. All in spc_c_program, already in every backup; older backups restore
    as before (they hold no skips).
33. A hold has a stopwatch: on the next set to do of an exercise held still whose dose
    is in seconds (see item 36), Start counts up from 0 and Stop saves the seconds measured as that set's
    result and records it (the rest timer then starts, as with Done). It never stops by
    itself at the target: 29 sec held on 5–10 sec is saved as 29 (and is "above"). A set
    per arm or leg is recorded once both sides were measured. The seconds can always be
    typed or stepped instead. Prescription, sets, rest and range rules are unchanged.
34. Finishing with planned sets not recorded asks first ("Some planned sets have not
    been recorded." — Return to Workout / Finish Anyway) and assumes nothing: a set
    left open is not a result (`Program.recorded`: done !== false), whatever its fields
    hold, for outcomes, displays and sheet totals. A saved workout can be corrected
    (Edit workout, from History or the workout's screen) in the workout screen: sets
    added, removed or changed (reps, seconds, weight, sides, variation). The correction
    is an event, workout_edited { workoutEventId, result, voids }: the record keeps its
    id, date and prescription snapshot, and everything derived reads the corrected
    result (outcomes, History, evidence, the sheet's rows are replaced). A set
    confirmation whose set is no longer the same set (removed, moved, another
    exercise) is listed in `voids` and stops counting; the set can be confirmed again.
    The draft lives only in memory and never replaces a workout in progress.
35. EMOM, the current minute: while an EMOM's clock runs (after the 5-second
    countdown, which is unchanged), the block shows the minute being done — "Minute X
    of Y" (Y = the minutes planned), its exercise (alternating and cycle EMOMs change
    it, clarification U-2 included), its target and its reps — and moves on by itself
    each minute. Nothing is recorded by the clock (item 40). "View all minutes" shows
    every minute for review, confirmation or correction; when the EMOM ends, the full
    list is shown again. The AMRAP clock is unchanged.
36. Hold or moving: a seconds dose is a hold (stopwatch) unless the exercise is done
    for a time while moving — `Program.TIMED_MOVEMENTS`, by name: Assisted 90 Degree Chin
    Ups (the table writes seconds; the library and the video describe partial reps from
    90 degrees to the top, source contradiction BP-7), and the Phase 6 core circuit's
    Dead bug, L-sit Support Raises and Bellyback raises. Those keep their seconds typed
    by hand, with the same prescription, range and rest.
37. EMOM targets per exercise: before the clock starts, the plan has one reps-each-minute
    target per distinct exercise (one for a single exercise, two for an alternating
    EMOM, four for the Phase 6 cycle), kept as `r.targets` by exercise
    (`Program.exerciseKey`), each changed on its own. Each minute shows its own
    exercise's target ("Target: 5 reps · prescribed 3–5 reps") and suggests it; what
    was done each minute stays in `r.minutes`, apart from the target. A run saved before
    (one `plan.reps`, or its minutes already logged) reads that for every exercise. The
    prescription, the minute order (U-2 included) and the outcome rules are unchanged;
    a pyramid has no target and is entered minute by minute, as before.
38. Previous performance: beside each set, a small "Previous:" line with that set of the
    most recent finished workout that has the same exercise (same name, so the same
    variation and assistance), measured the same way (reps or seconds; one value or per
    arm/leg) and something recorded: its weight with it ("5 kg × 12"), a dash for a
    set it did not have, no line for an exercise never done. Skipped workouts and
    exercises, sets never recorded and deleted records are not performances; a
    corrected record is read corrected; undated records from the athlete's own log are
    older than any dated one. The EMOM minute card shows the same exercise's minute of
    last time by its place among that exercise's minutes (a pyramid only beside a
    pyramid). A reference only: nothing is copied into today's results
    (`Program.previousSets`, `Program.previousMinutes`).
39. Timers in the background: the rest timer and the EMOM / AMRAP clock read real time
    (an end time; the time run, banked at each pause), so another app in front or a
    locked screen does not put them behind; the screen is put right when the app is
    back (visibilitychange). A rest that ended while away is shown complete, once,
    without a late burst of sounds; the cues of seconds slept through are not played.
    The rest after a set is kept with the workout in progress (`run.rest`): it
    survives a redraw and a reload, paused or not. Pause, +30s and Skip mean what they
    meant. The browser does not run timers or play sounds while the app is asleep; no
    notification is added.
40. An EMOM minute is recorded only by its Done (the athlete's decision, 2 Dec 2026):
    targets guide, they are never results. Each minute shows its target as a
    suggestion, changed with − / + or by typing (kept apart, `r.drafts`, never saved);
    Done records the number shown — 0 included — and leaves the clock exactly as it
    is. A minute not confirmed stays empty (`null`): not a result, not 0. The clock
    records nothing — not at a new minute, not for time away, not at the end; it only
    gives the minutes it reached an empty row, to confirm then or later (View all
    minutes, after the EMOM). "Without the timer" lists the planned minutes the same
    way. Only recorded minutes reach History (an empty minute is a dash), the sheet
    total, "Previous", the range status and Foundation evidence; empty minutes after
    the last recorded one are not kept. Limitation: records saved before this rule
    (the base "Start: N × R", in the app since v31) hold minutes that were filled in
    from the plan; they cannot be told apart from minutes counted, so they are read
    as recorded and left as they are.
41. The EMOM as a workout clock (4 Dec 2026): while the clock runs, the screen is
    the minute under way in one card, the clock first and largest (time left in
    the minute, "Minute X of Y", a bar of that time, Pause), then its exercise, its
    own target, the reps in big numbers with big − / +, one big Done and a small
    "Previous". Done, or Enter in the typed number, records the minute and leaves
    the clock alone; v45's rule (item 40) is unchanged. The countdown, the cues,
    Pause, the minute order, the per-exercise targets and View all minutes are as
    before; the list of minutes is not the default view while the clock runs.
42. EMOM performance feedback (a reference, never a rule): before an EMOM, the
    previous comparable one as it was done; after it (clock over, or minutes
    recorded without it) and on the saved workout, today beside it. Comparable:
    the same kind of EMOM with the same exercises in the same minute order, the
    same measure, corrections applied, deleted records and skipped blocks left
    out, at least one confirmed minute. Only confirmed minutes count (a 0 is a
    minute done; an empty minute is not, and never a 0). A total with fewer
    minutes confirmed than planned is "partial", and its average is per confirmed
    minute with its divisor shown. Totals are compared only between two complete
    EMOMs of the same length; otherwise the average per confirmed minute, saying
    why. A two-exercise EMOM is compared exercise by exercise. PRs, the
    Foundation and unlocks do not read it.
43. The rest between exercises: Next starts one 1-minute rest at the top of the
    next exercise, with its name and prescription, +30s, Pause and Skip, when the
    exercise left behind has something recorded and the next one was not reached
    before (not going back, not coming forward again to one already seen, not
    after a skipped or empty exercise, not at Finish, never while correcting a
    saved workout). It is the workout's one rest: it replaces a set rest still
    running, a set's Done or a hold's stopwatch or the EMOM / AMRAP clock ends it,
    and it keeps real time in the background and through a refresh (item 39).
    Nothing of the next exercise starts by itself. The rests the course writes
    between sets are unchanged.
## 4. Not in this build
- **Follow-up before full Academy progression:** unify workout evidence with the
  persistent Evidence Ledger (IndexedDB). Today the Foundation evaluator reads
  workout records and their confirmations directly from `spc_c_program`, and
  nothing is written to the older ledger, so there is no second copy that could
  disagree. The unification decides which store becomes the single source.
- Private hosting, sign-in or sync of the program package (import only).
- A weight in the archived weekly-plan runner and its IndexedDB Evidence Ledger
  (not reachable; see item 15).
- Sync back from the sheet, or a full copy of the data off the device: a backup
  file is still the only copy of everything.
- The readiness check at workout start (READY-6).
- Academy goal content (e.g. the Pistol Mobility Check, Ring MU stages).
- The True Beginner Program (not collected).
- Source contradictions are shown at the rows they concern, never resolved.
