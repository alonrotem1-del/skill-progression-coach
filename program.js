/*
 * Skill Progression Coach — the Foundation Path (Beginner Program) domain.
 *
 * Pure functions over two inputs:
 *   - the PROGRAM PACKAGE: the authored prescription, built from the source by
 *     tools/build-program.cjs. Never written to by anything here.
 *   - the ATHLETE STATE: an append-only list of events — what the athlete
 *     actually did (enrolment, completed workouts with their real results,
 *     Max Tests, Foundation Exit tests). Never rewrites the prescription.
 *
 * Everything the app shows about "where am I" is DERIVED from these two, so a
 * prescription and a performance can never be confused, and nothing is stored
 * twice.
 *
 * Three kinds of rule live here, and every one is labelled:
 *   SOURCE  — the Beginner Program as Calixpert wrote it (sequence, deloads,
 *             Max Test points, no performance gates between weeks/phases).
 *   SPC     — approved Skill Progression Coach methodology: the Foundation
 *             Exit profile (Stage 5A Calibration v1) and Academy entry
 *             (Stage 4 decision ledger).
 *   SPC-v1  — the product rules for this first usable build (range completion,
 *             what finishing a workout means), as stated in the build brief.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.CoachProgram = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STATE_VERSION = 1;
  var DAY = 24 * 3600 * 1000;

  // ---- SPC: Foundation Exit — Stage 5A Calibration v1 (approved 19 Oct 2026) --
  // Each domain names ONE exact test. Assisted, knee, chair, ring or
  // straight-bar versions are different tests and never stand in for these.
  var TESTS = {
    pullup: { label: 'Pull-ups', unit: 'reps',
      test: 'Overhand standard pull-up on a stable straight bar, unassisted',
      validity: ['Start each rep from straight elbows in a controlled hang', 'Chin clearly above the bar at the top', 'Back to straight elbows every rep', 'No swing, kick, kipping or band; no hanging rest over 3 s between reps'] },
    pushup: { label: 'Push-ups', unit: 'reps',
      test: 'Standard floor push-up on the toes (no knees, no incline)',
      validity: ['Head, trunk and pelvis move together', 'Elbows finish extended', 'Chest to the same fist-height depth every rep, without resting on the floor', 'No sag, piking, bouncing or snaking up'] },
    pbdip: { label: 'Parallel-bar dips', unit: 'reps',
      test: 'Unassisted dips on stable parallel dip bars, bodyweight',
      validity: ['Start and finish with straight elbows in the top support', 'Controlled descent to about 90° elbow bend', 'Shoulders under control', 'No foot contact, hopping or momentum (not chairs, rings or a straight bar)'] },
    deadhang: { label: 'Dead hang', unit: 'sec',
      test: 'Two-hand overhand (pronated) normal hang from a fixed pull-up bar',
      validity: ['Full bodyweight, feet clear of the floor', 'Full, secure grip; no regrip', 'No band or foot support', 'Shoulders controlled without painful collapse; normal breathing'] },
    forearmplank: { label: 'Forearm plank', unit: 'sec',
      test: 'Forearm plank on the toes, on the floor',
      validity: ['Elbows under the shoulders', 'Steady shoulder–hip–ankle line', 'No repeated hip drop or pike; no breath holding', 'Stop the timer when the position is lost'] },
    legs: { label: 'Squats + reverse lunges', unit: 'reps',
      test: '(A) bodyweight squats on a flat floor; (B) bodyweight reverse lunges from standing, each leg',
      validity: ['Squat: thighs about parallel or slightly below, heels down, controlled down and up', 'Lunge: step back, front foot stays planted, rear knee near the floor', 'Lunge: return to standing without bouncing, support or a push from the rear leg', 'Right and left recorded separately'] }
  };
  var F7 = 'A rep or second counts only with the defined range, control without material compensation, and the defined start and finish. Invalid reps simply do not count. Pain or unsafe execution stops the test.';
  var FOUNDATION = [
    { id: 'F1', label: 'Pull', test: 'pullup', need: { value: 5 }, pass: '5 clean consecutive pull-ups' },
    { id: 'F2', label: 'Push', test: 'pushup', need: { value: 15 }, pass: '15 clean consecutive push-ups' },
    { id: 'F3', label: 'Dip / Support', test: 'pbdip', need: { value: 5 }, pass: '5 clean consecutive parallel-bar dips' },
    { id: 'F4', label: 'Hang / Grip', test: 'deadhang', need: { value: 30 }, pass: '30-second controlled dead hang' },
    { id: 'F5', label: 'Core', test: 'forearmplank', need: { value: 60 }, pass: '60-second forearm plank' },
    { id: 'F6', label: 'Lower body', test: 'legs', need: { squats: 12, lungeR: 8, lungeL: 8 }, pass: '12 controlled squats + 8 controlled reverse lunges per leg' }
  ];
  var EXIT_EVIDENCE_DAYS = 45; // SPC v1 pilot rule, for the INITIAL Exit approval only

  // ---- SPC: Academy (Stage 4 decision ledger + Stage 5A §2.2) -----------------
  // Only Ring Muscle-Up and Pistol Squat are part of this build. Their in-goal
  // progression (Stage 5B) is NOT approved and is deliberately absent.
  var ACADEMY_GOALS = [
    { id: 'ring_muscle_up', label: 'Ring Muscle-Up', entry: [{ test: 'pullup', value: 6 }, { test: 'pbdip', value: 6 }],
      entryText: '6 clean overhand pull-ups and 6 clean parallel-bar dips' },
    { id: 'pistol_squat', label: 'Pistol Squat', entry: [], entryText: 'No extra entry test: open once the Foundation is passed' }
  ];
  var ACADEMY_LATER = ['Bar Muscle-Up', 'Handstand', 'L-Sit', 'V-Sit'];

  // ---- state ---------------------------------------------------------------------
  function emptyState() { return { version: STATE_VERSION, events: [] }; }
  function events(state) { return (state && state.events) || []; }
  var _n = 0;
  function newId(prefix) { _n++; return (prefix || 'e') + '_' + Date.now().toString(36) + '_' + _n.toString(36) + '_' + Math.floor(Math.random() * 1e8).toString(36); }
  function addEvent(state, ev) {
    var s = state && state.events ? state : emptyState();
    var e = Object.assign({ id: newId(ev.type), at: new Date().toISOString() }, ev);
    return { version: STATE_VERSION, events: events(s).concat([e]) };
  }
  // A workout saved by mistake is deleted by a 'workout_deleted' event: the log
  // stays append-only, but the workout and any set confirmed from it are gone for
  // everything derived from it. Its id stays known, so importing the same history
  // file again does not bring it back.
  //
  // A workout or a recovery week the athlete did not do can be SKIPPED, on
  // purpose ('workout_skipped' { workoutId }, 'deload_skipped' { nodeId }). A
  // skip lets the path move on — the Beginner Program has no performance gate
  // between weeks — but it is never a completion: it carries no results, it is
  // never evidence, and History shows it as skipped. 'skip_undone' { skipEventId }
  // takes a skip back. A recovery week marked done by mistake is removed by
  // 'deload_deleted' { deloadEventId }, like a workout.
  //
  // A saved workout can be CORRECTED: 'workout_edited' { workoutEventId, result,
  // voids } carries the record's whole corrected result. The record keeps its id,
  // its date and its prescription snapshot; for everything derived from it —
  // outcomes, History, evidence, the sheet — its results are the latest edit's.
  // 'voids' lists the set confirmations (evidence_confirmed) that no longer point
  // at the set they confirmed (the set was removed, moved or became another
  // exercise): they stop counting, and the set can be confirmed again.
  // What deletions, undone skips and corrections do to the log, worked out once
  // per list of events (a new event makes a new list, so this never goes stale)
  // — the Path asks for it thousands of times in one render.
  var _marks = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function marks(state) {
    var evs = events(state), m = _marks && _marks.get(evs);
    if (m) return m;
    m = { workoutGone: {}, deloadGone: {}, skipGone: {}, voided: {}, edits: {}, edited: {} };
    evs.forEach(function (e) {
      if (e.type === 'workout_deleted') m.workoutGone[e.workoutEventId] = true;
      else if (e.type === 'deload_deleted') m.deloadGone[e.deloadEventId] = true;
      else if (e.type === 'skip_undone') m.skipGone[e.skipEventId] = true;
      else if (e.type === 'workout_edited') {
        (m.edits[e.workoutEventId] = m.edits[e.workoutEventId] || []).push(e);
        (e.voids || []).forEach(function (id) { m.voided[id] = true; });
      }
    });
    if (_marks) _marks.set(evs, m);
    return m;
  }
  // A record as it stands: with its latest correction, if any (same object each time).
  function corrected(m, e) {
    var list = m.edits[e.id]; if (!list) return e;
    if (m.edited[e.id]) return m.edited[e.id];
    var last = list[list.length - 1];
    // the stored summary was the original's: outcomes are read from the result (summaryOf)
    return (m.edited[e.id] = Object.assign({}, e, { result: last.result || [], summary: null, editedAt: last.at, edits: list.length }));
  }
  function ofType(state, type) {
    var all = events(state).filter(function (e) { return e.type === type; });
    if (type !== 'workout_completed' && type !== 'evidence_confirmed' && type !== 'deload_completed' && type !== 'workout_skipped' && type !== 'deload_skipped') return all;
    var m = marks(state);
    if (type === 'workout_completed') return all.filter(function (e) { return !m.workoutGone[e.id]; }).map(function (e) { return corrected(m, e); });
    if (type === 'evidence_confirmed') return all.filter(function (e) { return !m.workoutGone[e.workoutEventId] && !m.voided[e.id]; });
    if (type === 'deload_completed') return all.filter(function (e) { return !m.deloadGone[e.id]; });
    return all.filter(function (e) { return !m.skipGone[e.id]; });
  }

  // ---- package -------------------------------------------------------------------
  function validatePackage(pkg) {
    var errors = [];
    if (!pkg || pkg.programId !== 'calixpert-beginner') errors.push('not a Beginner Program package');
    else {
      if (!Array.isArray(pkg.sequence) || !pkg.sequence.length) errors.push('no sequence');
      if (!pkg.workouts || !Object.keys(pkg.workouts).length) errors.push('no workouts');
      if (!pkg.maxTest || !pkg.maxTest.families) errors.push('no Max Test');
      if (!pkg.source || !pkg.source.md5) errors.push('no source fingerprint');
    }
    return { ok: !errors.length, errors: errors };
  }
  // The path is the source sequence, followed by the SPC Foundation Exit.
  function pathNodes(pkg) { return pkg.sequence.concat([{ type: 'exit', id: 'FE', label: 'Foundation Exit' }]); }
  function weekOf(pkg, id) { return pkg.weeks[id]; }
  function requiredOf(pkg, weekId) { return weekOf(pkg, weekId).workouts.filter(function (id) { return !pkg.workouts[id].optional; }); }
  function optionalOf(pkg, weekId) { return weekOf(pkg, weekId).workouts.filter(function (id) { return pkg.workouts[id].optional; }); }

  // ---- position (SOURCE: time/sequence-based, no performance gate) ----------------
  function startNode(state) {
    var starts = events(state).filter(function (e) { return e.type === 'enrolled' || e.type === 'repositioned'; });
    return starts.length ? starts[starts.length - 1].start : null;
  }
  function completions(state, workoutId) {
    return ofType(state, 'workout_completed').filter(function (e) { return e.workoutId === workoutId; });
  }
  // The skip that stands for a workout, or null. A workout done after all is
  // done: its completion counts and the skip no longer matters.
  function skipOf(state, workoutId) {
    return ofType(state, 'workout_skipped').filter(function (e) { return e.workoutId === workoutId; }).pop() || null;
  }
  function deloadSkipOf(state, nodeId) {
    return ofType(state, 'deload_skipped').filter(function (e) { return e.nodeId === nodeId; }).pop() || null;
  }
  // A week is passed when each required workout was done or skipped; a recovery
  // week when it was done or skipped. Passed is not the same as done.
  function nodeComplete(pkg, state, node) {
    if (node.type === 'week') return requiredOf(pkg, node.id).every(function (id) { return completions(state, id).length > 0 || !!skipOf(state, id); });
    if (node.type === 'deload') return ofType(state, 'deload_completed').some(function (e) { return e.nodeId === node.id; }) || !!deloadSkipOf(state, node.id);
    if (node.type === 'maxtest') return ofType(state, 'maxtest_recorded').some(function (e) { return e.nodeId === node.id; });
    if (node.type === 'exit') return ofType(state, 'foundation_exit_passed').length > 0;
    return false;
  }
  // Status of every node: 'placed' (before the athlete's starting point and not
  // done here — NOT the same as done), 'done', 'current', 'upcoming'.
  function pathView(pkg, state) {
    var nodes = pathNodes(pkg), start = startNode(state);
    if (!start) return { enrolled: false, nodes: nodes.map(function (n) { return Object.assign({}, n, { status: 'upcoming' }); }), current: null };
    var startIdx = Math.max(0, nodes.findIndex(function (n) { return n.id === start; }));
    var currentIdx = -1;
    var out = nodes.map(function (n, i) {
      var done = nodeComplete(pkg, state, n);
      var status;
      if (done) status = 'done';
      else if (i < startIdx) status = 'placed';
      else if (currentIdx < 0) { status = 'current'; currentIdx = i; }
      else status = 'upcoming';
      return Object.assign({}, n, { status: status, index: i });
    });
    return { enrolled: true, start: start, startIndex: startIdx, nodes: out, current: currentIdx >= 0 ? out[currentIdx] : null, currentIndex: currentIdx };
  }
  // A workout can be started when its week is the current node (any order inside
  // the week — the source states no order rule). Earlier weeks stay viewable.
  function workoutStatus(pkg, state, workoutId) {
    var w = pkg.workouts[workoutId]; if (!w) return null;
    var view = pathView(pkg, state);
    var node = view.nodes.find(function (n) { return n.id === 'P' + w.phase + 'W' + w.week; });
    var done = completions(state, workoutId).length > 0;
    var reported = done && completions(state, workoutId).every(function (e) { return e.source === 'reported'; });
    var status = done ? 'completed' : skipOf(state, workoutId) ? 'skipped' : node.status === 'current' ? 'available' : node.status === 'placed' ? 'placed' : node.status === 'done' ? 'missed' : 'upcoming';
    return { id: workoutId, status: status, optional: !!w.optional, reported: reported, runs: completions(state, workoutId).length, weekStatus: node.status };
  }
  function weekProgress(pkg, state, weekId) {
    var req = requiredOf(pkg, weekId).map(function (id) { return workoutStatus(pkg, state, id); });
    return { required: req, done: req.filter(function (r) { return r.status === 'completed'; }).length, total: req.length,
      skipped: req.filter(function (r) { return r.status === 'skipped'; }).length,
      optional: optionalOf(pkg, weekId).map(function (id) { return workoutStatus(pkg, state, id); }) };
  }

  // ---- execution outcomes (SPC-v1: a valid value anywhere in the range counts) ----
  // 'met' = at or above the lower bound; for reps the upper bound is never required.
  // 'above' = a time-based value (seconds) over the upper bound: a hold far past
  // its target is not called "in range" (the athlete's correction, 15 Nov 2026).
  // 'below' = logged but under the lower bound; 'not-done' = nothing logged;
  // 'done' = logged where the source gives no numeric target (AMRAP, pyramid).
  function timeBased(dose) { return !!(dose && dose.unit === 'sec'); }
  function valueOutcome(dose, value) {
    if (value == null || value === '') return 'not-done';
    if (!dose || dose.min == null) return 'done';
    if (+value < dose.min) return 'below';
    return timeBased(dose) && dose.max != null && +value > dose.max ? 'above' : 'met';
  }
  function bilateral(dose) { return !!(dose && (dose.per === 'leg' || dose.per === 'arm')); }
  // A set is performed once it was recorded (Done). A planned set left open is
  // not a result: a workout finished before it saves it empty (completionEvent),
  // so nothing is assumed. Sets from the athlete's own log carry no flag.
  function recorded(set) { return !!set && set.done !== false; }
  function setOutcome(dose, set) {
    if (!set) return 'not-done';
    if (bilateral(dose)) {
      if ((set.left == null || set.left === '') && (set.right == null || set.right === '')) return 'not-done';
      var l = valueOutcome(dose, set.left), r = valueOutcome(dose, set.right);
      if (l === 'below' || r === 'below' || l === 'not-done' || r === 'not-done') return 'below';
      return l === 'above' || r === 'above' ? 'above' : 'met';
    }
    return valueOutcome(dose, set.value);
  }
  function blockOutcome(block, result) {
    result = result || {};
    if (block.kind === 'exercise') {
      var sets = result.sets || [];
      var outs = [];
      for (var i = 0; i < (block.sets || sets.length || 1); i++) outs.push(setOutcome(block.dose, sets[i]));
      if (outs.every(function (o) { return o === 'not-done'; })) return 'not-done';
      if (outs.some(function (o) { return o === 'below' || o === 'not-done'; })) return 'below';
      if (outs.some(function (o) { return o === 'above'; })) return 'above';   // none short, at least one over the time
      return block.dose.min == null ? 'done' : 'met';
    }
    if (block.kind === 'emom') {
      var mins = (result.minutes || []).filter(function (v) { return v != null && v !== ''; });
      if (!mins.length) return 'not-done';
      if (block.style === 'pyramid' || !block.perMinute || block.perMinute.min == null) return 'done';
      var enough = !block.minutes || block.minutes.min == null || mins.length >= block.minutes.min;
      return enough && mins.every(function (v) { return +v >= block.perMinute.min; }) ? 'met' : 'below';
    }
    if (block.kind === 'amrap') return result.rounds != null && result.rounds !== '' ? 'done' : 'not-done';
    if (block.kind === 'circuit') {
      var rounds = result.rounds;
      var items = result.items || [];
      var logged = (rounds != null && rounds !== '') || items.some(function (v) { return v != null && v !== ''; });
      if (!logged) return 'not-done';
      var roundsOk = block.rounds == null || (+rounds >= block.rounds);
      var itemsOk = block.items.every(function (it, k) { var o = valueOutcome(it.dose, items[k]); return o === 'met' || o === 'done' || o === 'above'; });
      return roundsOk && itemsOk ? 'met' : 'below';
    }
    return 'not-done';
  }
  function runSummary(workout, run) {
    var s = { met: 0, above: 0, below: 0, done: 0, notDone: 0, blocks: [] };
    workout.blocks.forEach(function (b, i) {
      var r = (run.blocks || [])[i] || {};
      var o = r.skipped ? 'not-done' : blockOutcome(b, r);
      s.blocks.push({ order: b.order, outcome: o, skipped: !!r.skipped });
      if (o === 'met') s.met++; else if (o === 'above') s.above++; else if (o === 'below') s.below++; else if (o === 'done') s.done++; else s.notDone++;
    });
    return s;
  }
  // The outcomes of a stored record, read with today's rules from its own
  // results: the record is never rewritten, and what it shows stays current.
  function summaryOf(pkg, ev) {
    var w = pkg && ev && pkg.workouts[ev.workoutId];
    return w && ev.result ? runSummary(w, { blocks: ev.result }) : (ev && ev.summary) || null;
  }
  // A finished run becomes an immutable completion record. The prescription is
  // referenced (package fingerprint + workout id), and copied by value — its raw
  // text and which exercise every set or EMOM minute was — so history, and any
  // evidence read from it, stays exact even if the package is rebuilt.
  function snapshotUnit(b) {
    if (b.kind === 'exercise') return b.dose.unit;
    if (b.kind === 'emom') return b.perMinute ? b.perMinute.unit : b.style === 'pyramid' ? 'reps' : null; // the source defines pyramid steps in reps
    return null;
  }
  // ---- external load (SPC) ---------------------------------------------------------
  // The Beginner Program prescribes no weights. These are its exercises that are
  // commonly done with one, so the runner offers a weight for them; any other
  // exercise can have one added in the runner. A load is stored per set, as
  // performed: { value, unit: 'kg' }, as the athlete reads it (a Smith machine's
  // 20 kg is 20 kg). A set without one never gets one, and 0 kg is a recorded
  // value, not a missing one. A planned load, where a package has one, is
  // block.load in the same shape and stays in the prescription.
  var LOAD_UNIT = 'kg';
  var LOAD_EXERCISES = ['bulgariansquats', 'sidelunges', 'stepups', 'calfraises', 'hyperextension'];
  function loadRelevant(name) { return LOAD_EXERCISES.indexOf(String(name || '').toLowerCase().replace(/[^a-z]/g, '')) >= 0; }
  function loadText(load) { return load && load.value != null && load.value !== '' ? (+load.value) + ' ' + (load.unit || LOAD_UNIT) : ''; }
  function externalLoad(load) { return !!(load && +load.value > 0); }

  // What a finished run saves: exactly what was recorded. A set never marked
  // Done keeps its place, empty — a number left on its stepper is not a result.
  // An EMOM minute is recorded only by its Done: an empty minute (null) is not a
  // result, and a minute's suggested number while it was open (r.drafts) is not
  // kept; empty minutes after the last recorded one say nothing and are dropped.
  function trimMinutes(r) {
    if (!r || !Array.isArray(r.minutes)) return;
    while (r.minutes.length && (r.minutes[r.minutes.length - 1] == null || r.minutes[r.minutes.length - 1] === '')) r.minutes.pop();
  }
  function openSetsEmpty(blocks) {
    var out = JSON.parse(JSON.stringify(blocks || []));
    out.forEach(function (r) { (r && r.sets || []).forEach(function (s) {
      if (s && s.done === false) { if ('value' in s) s.value = null; if ('left' in s) s.left = null; if ('right' in s) s.right = null; if (s.load) s.load = null; }
    }); if (r) { delete r.drafts; trimMinutes(r); } });
    return out;
  }
  function completionEvent(pkg, workoutId, run, finishedAt) {
    var w = pkg.workouts[workoutId];
    return {
      type: 'workout_completed', workoutId: workoutId, source: 'app',
      startedAt: run.startedAt || null, finishedAt: finishedAt || new Date().toISOString(),
      prescription: JSON.parse(JSON.stringify({ packageMd5: pkg.source.md5, title: w.title, phase: w.phase, week: w.week,
        blocks: w.blocks.map(function (b) { return { order: b.order, kind: b.kind, easy: b.easy || null, hard: b.hard || null, hard2: b.hard2 || null, raw: b.raw || null,
          unit: snapshotUnit(b), per: (b.dose && b.dose.per) || null, load: b.load || null,
          style: b.style || null, exercise: b.exercise || null, hardExercise: b.hardExercise || null, options: b.options || null, parts: b.parts || null,
          items: b.items ? b.items.map(function (it) { return { easy: it.easy, dose: it.dose.raw }; }) : null }; }) })),
      result: openSetsEmpty(run.blocks),
      summary: runSummary(w, { blocks: openSetsEmpty(run.blocks) })
    };
  }

  // A correction of a saved workout: the record's whole corrected result, from
  // the edited blocks. Only what was performed changes — the prescription
  // snapshot, the id and the date stay. Each set of an exercise block being
  // edited carries `_k`, the place it had in the saved record (none for a set
  // added now). A set given a number in a correction is a performed set. A set
  // confirmation keeps counting only while its set is still the same set — same
  // exercise, same place, still recorded — and its number did not go up: the
  // athlete confirmed that many reps, not more. Its value is read from the
  // record as always, so a number corrected down is what counts.
  function editEvent(state, workoutEventId, blocks) {
    var cur = ofType(state, 'workout_completed').filter(function (e) { return e.id === workoutEventId; })[0];
    var before = (cur && cur.result) || [];
    var voids = [];
    var filled = function (v) { return v != null && v !== ''; };
    var result = JSON.parse(JSON.stringify(blocks || []));
    result.forEach(function (r) { (r && r.sets || []).forEach(function (s) {
      if (s && s.done === false && (filled(s.value) || filled(s.left) || filled(s.right))) s.done = true;
    }); if (r) { delete r.drafts; trimMinutes(r); } });
    ofType(state, 'evidence_confirmed').forEach(function (c) {
      if (c.workoutEventId !== workoutEventId) return;
      var ob = before[c.block] || {}, nb = result[c.block] || {};
      var same = !nb.skipped && (nb.variant || 'easy') === (ob.variant || 'easy');
      if (same && nb.sets) {
        var s = nb.sets[c.index], o = (ob.sets || [])[c.index];
        same = !!s && s._k === c.index && recorded(s) && !(o && filled(o.value) && +s.value > +o.value);
      } else if (same && nb.minutes) {
        var v = nb.minutes[c.index], ov = (ob.minutes || [])[c.index];
        same = c.index < nb.minutes.length && filled(v) && !(filled(ov) && +v > +ov);
      } else same = false;
      if (!same) voids.push(c.id);
    });
    result = JSON.parse(JSON.stringify(result, function (k, v) { return k === '_k' ? undefined : v; }));
    return { type: 'workout_edited', workoutEventId: workoutEventId, result: result, voids: voids };
  }

  // ---- Max Test (SOURCE: a benchmark, never a pass/fail gate) ---------------------
  // A recorded result maps onto an SPC test ONLY when it is the very same test
  // (same exercise, grip/apparatus, no assistance) and its validity was confirmed.
  function maxTestToTest(r) {
    if (!r || r.notTested || r.value == null || r.value === '' || !r.valid) return null;
    if (r.family === 'pull' && r.variant === 'Pull Ups' && r.grip === 'overhand' && !r.assisted) return 'pullup';
    if (r.family === 'push' && r.variant === 'Push Ups') return 'pushup';
    if (r.family === 'dip' && r.variant === 'Dips' && r.apparatus === 'parallel-bars') return 'pbdip';
    if (r.family === 'hang' && r.variant === 'Hang On The Bar' && r.grip === 'overhand') return 'deadhang';
    if (r.family === 'plank' && r.variant === 'Plank Hold' && r.plankForm === 'forearm') return 'forearmplank';
    return null;
  }
  function maxTestHistory(state) {
    return ofType(state, 'maxtest_recorded').slice().sort(function (a, b) { return (a.date || a.at) < (b.date || b.at) ? -1 : 1; });
  }

  // ---- SPC: a normal workout set as evidence (Stage 5A §3.1, §3.3) ----------------
  // A set from a normal workout counts for an SPC test only when it IS that test.
  // Each condition is checked here, never assumed:
  //   - the workout record names exactly the test's exercise — no assisted,
  //     negative, knee, incline, chin-up or other variant (exact name only);
  //   - one logged value is one set: a set of a sets-and-reps exercise, or one
  //     EMOM minute (the source defines every EMOM minute as one set). AMRAP
  //     totals and circuit values are not single sets and never count;
  //   - the athlete confirmed, for that set, what the record cannot show: the
  //     grip / apparatus / no assistance, and every validity condition (F7).
  // The value and the date are always read from the workout record; the
  // confirmation never copies them, so a performance has exactly one truth.
  var TRAINING_EQUIV = { pullups: 'pullup', pushups: 'pushup', dips: 'pbdip' };
  var CONFIRM_NEEDS = {
    pullup: { grip: 'overhand', assistance: 'none' },
    pushup: { form: 'toes' },
    pbdip: { apparatus: 'parallel-bars', assistance: 'none' }
  };
  function trainingTest(name) { return TRAINING_EQUIV[String(name || '').toLowerCase().replace(/[^a-z]/g, '')] || null; }
  function minuteExercise(pb, variant, k) {
    if (pb.style === 'single') return pb.options && pb.options.length === 1 ? pb.options[0] : null; // a choice of options: which one was done is not recorded
    if (pb.style === 'alternating') { var half = k % 2 === 0 ? 'odd' : 'even'; var p = (pb.parts || []).filter(function (x) { return x.minutes === half; })[0]; return p ? p.exercise : null; }
    if (pb.style === 'cycle') { var n = (pb.parts || []).length; var q = (pb.parts || []).filter(function (x) { return x.minute === (k % n) + 1; })[0]; return q ? q.exercise : null; }
    if (pb.style === 'pyramid') return variant === 'hard' && pb.hardExercise ? pb.hardExercise : pb.exercise;
    return null;
  }
  // ---- exercise identity (SPC) -----------------------------------------------------
  // The package names exercises; it has no ids. The same exercise is the same name
  // once case, spaces and punctuation are set aside (digits kept: "90 Degree"),
  // plus three spellings the source itself drifts between, named one by one.
  var NAME_ALIASES = { australienpullups: 'australianpullups', pushupwithkneetocuh: 'pushupwithkneetouch', boxwalk: 'boxwalks' };
  function exerciseKey(name) { var k = String(name || '').toLowerCase().replace(/[^a-z0-9]/g, ''); return NAME_ALIASES[k] || k; }
  // A seconds dose is usually a position held still. These are the ones done for
  // a time while moving — partial reps, raises, alternating limbs — so a hold's
  // stopwatch is not offered for them. Assisted 90 Degree Chin Ups: the table
  // writes seconds, the course library and the video describe reps between 90
  // degrees and the top (source contradiction BP-7), so it is read as moving.
  var TIMED_MOVEMENTS = ['assisted90degreechinups', 'deadbug', 'lsitsupportraises', 'bellybackraises'];
  function isHold(name, dose) { return timeBased(dose) && TIMED_MOVEMENTS.indexOf(exerciseKey(name)) < 0; }
  // The exercise of minute k (0-based) of an EMOM, as one name: the part done that
  // minute, or the block's own exercise (one exercise, or a choice of options).
  function minuteName(pb, variant, k) { return minuteExercise(pb, variant, k) || blockName(pb, variant); }
  // How many minutes before an EMOM's exercises come round again.
  function emomPeriod(pb) { return pb.style === 'alternating' ? 2 : pb.style === 'cycle' ? ((pb.parts || []).length || 1) : 1; }
  // The distinct exercises of an EMOM, in the order its minutes bring them (none
  // for a pyramid: it is logged minute by minute).
  function emomExercises(pb, variant) {
    if (!pb || pb.kind !== 'emom' || pb.style === 'pyramid') return [];
    var out = [], keys = [];
    for (var k = 0; k < emomPeriod(pb); k++) { var x = minuteName(pb, variant, k), key = exerciseKey(x); if (keys.indexOf(key) < 0) { keys.push(key); out.push(x); } }
    return out;
  }

  // ---- the previous comparable performance (SPC; a reference, never a rule) ------
  // What the athlete did last time, set by set, for the exercise in front of them:
  // the most recent finished workout that holds the same exercise (same name, so
  // the same variation and assistance), measured the same way (reps or seconds,
  // one value or per arm/leg), with something recorded. Deleted records are not
  // there and a correction is what a record holds (ofType); skipped workouts have
  // no record, skipped exercises and sets never recorded are not performances.
  // Undated records (from the athlete's own log, before the app) are older than
  // any dated one, in program order.
  function recordTime(ev) { return ev.finishedAt || ev.date || null; }
  var _prev = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function prevRecords(state) {   // finished records with results, newest first (cached per log)
    var evs = events(state), hit = _prev && _prev.get(evs); if (hit) return hit;
    var pos = {}; evs.forEach(function (e, i) { pos[e.id] = i; });
    var place = function (ev) { var p = ev.prescription || {}; return (+p.phase || 0) * 100 + (+p.week || 0); };
    var list = ofType(state, 'workout_completed').filter(function (ev) { return ev.prescription && Array.isArray(ev.result); });
    list.sort(function (a, b) {
      var ta = recordTime(a), tb = recordTime(b);
      if (ta && tb && ta !== tb) return new Date(tb) - new Date(ta);
      if (!!ta !== !!tb) return ta ? -1 : 1;
      if (!ta && place(a) !== place(b)) return place(b) - place(a);
      return pos[b.id] - pos[a.id];
    });
    if (_prev) _prev.set(evs, list);
    return list;
  }
  function snapUnit(ev, pb, bi, pkg) {
    if (pb.unit !== undefined) return pb.unit || null;
    var b = pkg && pkg.workouts[ev.workoutId] && pkg.workouts[ev.workoutId].blocks[bi];
    return b ? snapshotUnit(b) : null;
  }
  // q = { exercise, unit, per, sets, block }; opts = { exclude: record id, pkg }.
  // Returns { eventId, date, sets: [ {value} | {left,right}, with load, or null ] }
  // with set k beside set k (null where that set was not recorded or not there).
  function previousSets(state, q, opts) {
    opts = opts || {};
    var key = exerciseKey(q.exercise), side = bilateral({ per: q.per }), list = prevRecords(state);
    var filled = function (v) { return v != null && v !== ''; };
    for (var i = 0; i < list.length; i++) {
      var ev = list[i]; if (ev.id === opts.exclude) continue;
      var hit = null;
      ev.prescription.blocks.forEach(function (pb, bi) {
        var r = ev.result[bi]; if (!r || r.skipped || pb.kind !== 'exercise') return;
        if (exerciseKey(blockName(pb, r.variant || 'easy')) !== key) return;
        if (snapUnit(ev, pb, bi, opts.pkg) !== (q.unit || null) || bilateral({ per: pb.per }) !== side) return;
        var sets = (r.sets || []).map(function (s) {
          if (!recorded(s)) return null;
          var v = side ? (filled(s.left) || filled(s.right) ? { left: filled(s.left) ? +s.left : null, right: filled(s.right) ? +s.right : null } : null)
            : (filled(s.value) ? { value: +s.value } : null);
          if (v) v.load = s.load && filled(s.load.value) ? { value: +s.load.value, unit: s.load.unit || LOAD_UNIT } : null;
          return v;
        });
        if (!sets.some(Boolean)) return;
        if (!hit || bi === q.block) hit = { sets: sets };   // the same exercise twice: the one in the same place
      });
      if (hit) {
        var n = q.sets != null ? q.sets : hit.sets.length, out = [];
        for (var k = 0; k < n; k++) out.push(hit.sets[k] || null);
        return { eventId: ev.id, workoutId: ev.workoutId, date: recordTime(ev), sets: out };
      }
    }
    return null;
  }
  // The same for an EMOM: the minutes of that exercise, in order, from the most
  // recent EMOM that had it. Minute k of today's EMOM sits beside the same
  // occurrence of its exercise (the 2nd Pull Ups minute beside the 2nd). A
  // pyramid (q.pyramid) is compared only with a pyramid, and a fixed-reps EMOM
  // only with a fixed-reps one.
  function previousMinutes(state, q, opts) {
    opts = opts || {};
    var key = exerciseKey(q.exercise), list = prevRecords(state);
    for (var i = 0; i < list.length; i++) {
      var ev = list[i]; if (ev.id === opts.exclude) continue;
      var hit = null;
      ev.prescription.blocks.forEach(function (pb, bi) {
        var r = ev.result[bi]; if (!r || r.skipped || pb.kind !== 'emom' || (pb.style === 'pyramid') !== !!q.pyramid) return;
        var vals = [];
        (r.minutes || []).forEach(function (v, k) { if (exerciseKey(minuteName(pb, r.variant || 'easy', k)) === key) vals.push(v != null && v !== '' ? +v : null); });
        if (!vals.some(function (v) { return v != null; })) return;
        if (!hit || bi === q.block) hit = vals;
      });
      if (hit) return { eventId: ev.id, workoutId: ev.workoutId, date: recordTime(ev), minutes: hit };
    }
    return null;
  }

  // ---- an EMOM's performance, and the previous comparable one (SPC; feedback only) --
  // Only confirmed minutes count: a minute recorded as 0 is a minute done with 0
  // reps; a minute never confirmed is not a minute done, and never a 0. The
  // planned minutes are the athlete's plan (r.plan) when there is one, else the
  // minute rows the EMOM had. A total is "partial" when fewer minutes were
  // confirmed than planned; its average is over the confirmed minutes.
  function round2(x) { return Math.round(x * 100) / 100; }
  function emomStats(pb, r, planned) {
    var v = (r && r.variant) || 'easy', by = [], idx = {}, total = 0, n = 0;
    var slot = function (x) { var key = exerciseKey(x); if (idx[key] == null) { idx[key] = by.length; by.push({ exercise: x, key: key, minutes: 0, total: 0, avg: null }); } return by[idx[key]]; };
    emomExercises(pb, v).forEach(slot);
    ((r && r.minutes) || []).forEach(function (val, k) {
      if (val == null || val === '') return;
      var e = slot(minuteName(pb, v, k)); e.minutes++; e.total += +val; n++; total += +val;
    });
    by.forEach(function (e) { if (e.minutes) e.avg = round2(e.total / e.minutes); });
    var pl = planned != null ? planned : r && r.plan && r.plan.minutes != null ? r.plan.minutes : ((r && r.minutes) || []).length;
    return { planned: pl || null, confirmed: n, total: total, avg: n ? round2(total / n) : null,
      complete: !!n && n >= (pl || 0), byExercise: by };
  }
  // What makes two EMOMs comparable: the same kind of EMOM (one exercise,
  // alternating, cycle, pyramid) with the same exercises (same names, so the same
  // variation and assistance) in the same minute order.
  function emomShape(pb, variant) {
    var v = variant || 'easy';
    if (pb.style === 'pyramid') return 'pyramid|' + exerciseKey(minuteName(pb, v, 0));
    var keys = []; for (var k = 0; k < emomPeriod(pb); k++) keys.push(exerciseKey(minuteName(pb, v, k)));
    return (pb.style || 'single') + '|' + keys.join(',');
  }
  // q = { shape, unit, block }; opts = { exclude: record id, before: ISO time, pkg }.
  // The most recent finished workout with a comparable EMOM that has at least one
  // confirmed minute (corrections applied, deleted records and skipped blocks
  // left out), as its actual results — never its targets.
  function previousEmom(state, q, opts) {
    opts = opts || {};
    var list = prevRecords(state), before = opts.before ? new Date(opts.before) : null;
    for (var i = 0; i < list.length; i++) {
      var ev = list[i]; if (ev.id === opts.exclude) continue;
      if (before && recordTime(ev) && new Date(recordTime(ev)) >= before) continue;
      var hit = null;
      ev.prescription.blocks.forEach(function (pb, bi) {
        var r = ev.result[bi]; if (!r || r.skipped || pb.kind !== 'emom') return;
        if (emomShape(pb, r.variant) !== q.shape || snapUnit(ev, pb, bi, opts.pkg) !== (q.unit || null)) return;
        var st = emomStats(pb, r); if (!st.confirmed) return;
        if (!hit || bi === q.block) hit = st;
      });
      if (hit) return { eventId: ev.id, workoutId: ev.workoutId, date: recordTime(ev), stats: hit };
    }
    return null;
  }
  // Today against the previous comparable EMOM. Totals are compared only when
  // both EMOMs were complete and the same length; otherwise only the average per
  // confirmed minute is, and why is said (a partial EMOM, a different length).
  // Each exercise is compared on its own, by the same rule.
  function emomCompare(today, prev) {
    if (!today || !prev) return null;
    var same = today.complete && prev.complete && today.planned === prev.planned && today.confirmed === prev.confirmed;
    var d = function (a, b) { return a == null || b == null ? null : round2(a - b); };
    var pidx = {}; prev.byExercise.forEach(function (e) { pidx[e.key] = e; });
    return {
      totals: same, partial: !today.complete || !prev.complete, lengthDiffers: today.planned !== prev.planned,
      total: same ? today.total - prev.total : null, avg: d(today.avg, prev.avg),
      byExercise: today.byExercise.map(function (e) {
        var p = pidx[e.key] || { minutes: 0, total: 0, avg: null };
        var sameEx = same && e.minutes === p.minutes;
        return { exercise: e.exercise, key: e.key, today: e, prev: p, total: sameEx ? e.total - p.total : null, avg: d(e.avg, p.avg) };
      })
    };
  }

  // Every single set a workout record holds, with the exercise it was.
  function performedSets(ev) {
    var out = [];
    if (!ev || ev.type !== 'workout_completed' || ev.source !== 'app' || !ev.prescription) return out;
    (ev.prescription.blocks || []).forEach(function (pb, bi) {
      var r = (ev.result || [])[bi] || {};
      if (r.skipped) return;
      if (pb.kind === 'exercise' && !pb.per) {
        var name = r.variant === 'hard2' ? (pb.hard2 || pb.hard || pb.easy) : r.variant === 'hard' && pb.hard ? pb.hard : pb.easy;
        (r.sets || []).forEach(function (s, k) {
          if (s && s.done && s.value != null && s.value !== '') out.push({ block: bi, index: k, exercise: name, unit: pb.unit, value: +s.value, load: s.load || null });
        });
      } else if (pb.kind === 'emom' && pb.style) {
        (r.minutes || []).forEach(function (v, k) {
          var nm = minuteExercise(pb, r.variant, k);
          if (nm && v != null && v !== '') out.push({ block: bi, index: k, exercise: nm, unit: pb.unit, value: +v, minute: k + 1 });
        });
      }
    });
    return out;
  }
  function threshold(test) { var d = FOUNDATION.filter(function (x) { return x.test === test; })[0]; return d ? d.need.value : Infinity; }
  function trainingEvidence(state) {
    var workouts = {}, latest = {};
    ofType(state, 'workout_completed').forEach(function (e) { workouts[e.id] = e; });
    ofType(state, 'evidence_confirmed').forEach(function (c) { latest[c.workoutEventId + '|' + c.block + '|' + c.index] = c; }); // a later answer for the same set replaces an earlier one
    var out = [];
    Object.keys(latest).forEach(function (key) {
      var c = latest[key], w = workouts[c.workoutEventId]; if (!w) return;
      var set = performedSets(w).filter(function (s) { return s.block === c.block && s.index === c.index; })[0];
      var needs = CONFIRM_NEEDS[c.test];
      if (!set || !needs || trainingTest(set.exercise) !== c.test || set.unit !== TESTS[c.test].unit) return;
      if (externalLoad(set.load)) return; // the SPC tests are bodyweight: a weighted set is another test
      if (!Object.keys(needs).every(function (k) { return c[k] === needs[k]; })) return; // another test (e.g. dips on chairs): no evidence for this one
      out.push({ test: c.test, values: { value: set.value }, valid: !!c.valid, date: w.finishedAt || w.at, source: 'workout', eventId: c.id,
        workoutEventId: w.id, workoutId: w.workoutId, exercise: set.exercise, block: set.block, index: set.index, minute: set.minute || null, load: set.load || null, assessor: c.assessor || 'self' });
    });
    return out;
  }
  // Sets that could count for an SPC test and have not been answered yet: the
  // exact exercise, at least the Foundation threshold. The best set of each
  // exercise in a workout is offered once.
  function trainingCandidates(state, opts) {
    opts = opts || {};
    var answered = {};
    ofType(state, 'evidence_confirmed').forEach(function (c) { answered[c.workoutEventId + '|' + c.block + '|' + c.test] = true; });
    var out = [];
    ofType(state, 'workout_completed').forEach(function (w) {
      if (opts.workoutEventId && w.id !== opts.workoutEventId) return;
      if (opts.maxAgeDays != null && ageDays(w.finishedAt || w.at, opts.now) > opts.maxAgeDays) return;
      var best = {};
      performedSets(w).forEach(function (s) {
        var t = trainingTest(s.exercise), key = w.id + '|' + s.block + '|' + t;
        if (!t || s.unit !== TESTS[t].unit || answered[key] || s.value < threshold(t) || externalLoad(s.load)) return;
        if (opts.tests && opts.tests.indexOf(t) < 0) return;
        if (!best[key] || s.value > best[key].value) best[key] = Object.assign({ test: t, workoutEventId: w.id, workoutId: w.workoutId, date: w.finishedAt || w.at }, s);
      });
      Object.keys(best).forEach(function (k) { out.push(best[k]); });
    });
    return out;
  }
  // The tests new evidence can still matter for: all three before the Exit;
  // afterwards only those an Academy entry still needs.
  function evidenceWanted(state) {
    if (!ofType(state, 'foundation_exit_passed').length) return Object.keys(CONFIRM_NEEDS);
    var t = [];
    academyStatus(state).goals.forEach(function (g) { g.needs.forEach(function (n) { if (!n.ok && CONFIRM_NEEDS[n.test] && t.indexOf(n.test) < 0) t.push(n.test); }); });
    return t;
  }

  // ---- evidence for the SPC tests ------------------------------------------------
  function evidence(state) {
    var out = [];
    ofType(state, 'exit_test_recorded').forEach(function (e) {
      out.push({ test: e.test, values: e.values || {}, valid: !!e.valid, date: e.date || e.at, source: 'exit-test', eventId: e.id, assessor: e.assessor || 'self' });
    });
    maxTestHistory(state).forEach(function (e) {
      (e.results || []).forEach(function (r) {
        var t = maxTestToTest(r);
        if (t) out.push({ test: t, values: { value: +r.value }, valid: true, date: e.date || e.at, source: 'max-test', eventId: e.id, assessor: 'self' });
      });
    });
    return out.concat(trainingEvidence(state));
  }
  function meets(need, values) {
    return Object.keys(need).every(function (k) { return values[k] != null && values[k] !== '' && +values[k] >= need[k]; });
  }
  // A confirmed set counts for its Foundation domain when it is valid and still
  // meets the domain's standard — a correction can bring its number below it.
  function evidenceCounts(r) {
    var d = FOUNDATION.filter(function (x) { return r && x.test === r.test; })[0];
    return !!r && !!r.valid && (!d || meets(d.need, r.values || {}));
  }
  function ageDays(date, now) { return Math.floor(((now ? new Date(now) : new Date()) - new Date(date)) / DAY); }

  // ---- SPC: Foundation Exit -------------------------------------------------------
  // All six domains must pass, each with valid (F7) evidence recorded within the
  // last 45 days. Once passed, the milestone stands: it is not revoked by time or
  // by a tired day (Stage 5A §3.1).
  function foundationStatus(state, now) {
    var passedEv = ofType(state, 'foundation_exit_passed')[0] || null;
    var ev = evidence(state);
    var domains = FOUNDATION.map(function (d) {
      var recs = ev.filter(function (r) { return r.test === d.test; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      var qualifying = recs.filter(function (r) { return r.valid && meets(d.need, r.values); });
      var fresh = qualifying.filter(function (r) { return ageDays(r.date, now) <= EXIT_EVIDENCE_DAYS; });
      var state_;
      if (fresh.length) state_ = 'pass';
      else if (qualifying.length) state_ = 'stale';
      else if (recs.length) state_ = 'not-yet';
      else state_ = 'no-evidence';
      return { id: d.id, label: d.label, test: d.test, pass: d.pass, need: d.need, status: state_,
        evidence: fresh[0] || qualifying[0] || recs[0] || null, records: recs.length };
    });
    return { passed: !!passedEv, passedAt: passedEv ? passedEv.at : null,
      allPass: domains.every(function (d) { return d.status === 'pass'; }), domains: domains };
  }

  // ---- SPC: Academy ---------------------------------------------------------------
  // Local entry uses the same exact-test evidence, but NOT the Foundation's 45-day
  // window: that window is for the initial Exit only, and no freshness rule is
  // approved for specialist entry. Shown capability is not expired by time.
  function academyStatus(state) {
    var open = ofType(state, 'foundation_exit_passed').length > 0;
    var ev = evidence(state);
    function best(test) {
      var vals = ev.filter(function (r) { return r.test === test && r.valid; }).map(function (r) { return +r.values.value; });
      return vals.length ? Math.max.apply(null, vals) : null;
    }
    var goals = ACADEMY_GOALS.map(function (g) {
      var needs = g.entry.map(function (n) { var have = best(n.test); return { test: n.test, label: TESTS[n.test].label, need: n.value, have: have, ok: have != null && have >= n.value }; });
      var status = !open ? 'locked-foundation' : needs.every(function (n) { return n.ok; }) ? 'open' : 'locked-entry';
      return { id: g.id, label: g.label, entryText: g.entryText, status: status, needs: needs };
    });
    return { open: open, goals: goals, later: ACADEMY_LATER.slice() };
  }

  // ---- history from the athlete's own log --------------------------------------------
  // A history file carries workouts and Max Tests the athlete logged elsewhere
  // (e.g. a spreadsheet). Importing only ADDS events; an entry whose id is already
  // in the state is skipped, so importing the same file twice changes nothing.
  // Imported workouts keep the prescription snapshot like any other record, are
  // marked source 'imported', and never count as Foundation evidence (that needs
  // a set confirmed in the app).
  var HISTORY_KIND = 'spc-history';
  function importHistory(pkg, state, file) {
    var out = { state: state && state.events ? state : emptyState(), added: { workouts: 0, maxTests: 0 }, skipped: 0, errors: [] };
    if (!file || file.kind !== HISTORY_KIND || !Array.isArray(file.events)) { out.errors.push('not a history file'); return out; }
    var have = {}; events(out.state).forEach(function (e) { have[e.id] = true; });
    file.events.forEach(function (x, i) {
      var where = 'entry ' + (i + 1);
      if (!x || !x.id) { out.errors.push(where + ': no id'); return; }
      if (have[x.id]) { out.skipped++; return; }
      var ev;
      if (x.type === 'workout_completed') {
        var w = pkg.workouts[x.workoutId];
        if (!w) { out.errors.push(where + ': unknown workout ' + x.workoutId); return; }
        var blocks = w.blocks.map(function (b, k) { return (x.result || [])[k] || { variant: 'easy', skipped: true }; });
        ev = completionEvent(pkg, x.workoutId, { startedAt: null, blocks: blocks }, x.date || 'unknown');
        ev.source = 'imported'; ev.finishedAt = x.date || null; ev.dateUnknown = !x.date; ev.note = x.note || null;
        out.added.workouts++;
      } else if (x.type === 'maxtest_recorded') {
        if (!pkg.sequence.some(function (n) { return n.id === x.nodeId && n.type === 'maxtest'; })) { out.errors.push(where + ': unknown Max Test ' + x.nodeId); return; }
        ev = { type: 'maxtest_recorded', nodeId: x.nodeId, date: x.date || null, results: JSON.parse(JSON.stringify(x.results || [])), source: 'imported', note: x.note || null };
        out.added.maxTests++;
      } else { out.errors.push(where + ': not a workout or a Max Test'); return; }
      ev.id = x.id; ev.importedFrom = file.source || null;
      out.state = addEvent(out.state, ev);
      have[x.id] = true;
    });
    return out;
  }

  // ---- USER-APPROVED clarifications (course master, section 8C.1) -----------------
  // The athlete's own decisions where the course disagrees with itself (the table
  // says one thing, the lesson video another). They are NOT Calixpert
  // instructions, and the package — the course as written — is never changed:
  // they are laid over it when the app loads it. Each one names the blocks it
  // covers and what it expects to find there, so a package that differs is left
  // exactly as it is, and applying them twice changes nothing.
  function partsAre(b, odd, even) {
    var parts = b.parts || [];
    var o = parts.filter(function (p) { return p.minutes === 'odd'; })[0], e = parts.filter(function (p) { return p.minutes === 'even'; })[0];
    return parts.length === 2 && !!o && !!e && o.exercise === odd && e.exercise === even;
  }
  var CLARIFICATIONS = [
    { id: 'U-2', topic: 'Order of the minutes',
      text: 'Minute 1: Pull Ups. Minute 2: Australian Pull Ups. Alternate in that order. This is the order narrated in the lesson video; the table writes the reverse ("Even minute = Pull Ups, Odd minute = Australian Pull Ups").',
      applies: function (w, b) { return w.phase === 5 && w.slot === 3 && b.kind === 'emom' && b.style === 'alternating' && partsAre(b, 'Australian Pull Ups', 'Pull Ups'); },
      apply: function (b) { b.parts = [{ minutes: 'odd', exercise: 'Pull Ups' }, { minutes: 'even', exercise: 'Australian Pull Ups' }]; } },
    { id: 'U-5', topic: 'Easy and Hard',
      text: 'Easy: Negative Dips. Hard: Assisted Dips or Dips, depending on ability. The lesson video narrates negative dips; the table writes Easy "Assisted Dips", Hard "Dips".',
      applies: function (w, b) { return w.phase === 3 && (w.slot === 1 || w.slot === 3) && b.order === 1 && b.kind === 'exercise' && b.easy === 'Assisted Dips' && b.hard === 'Dips' && !b.hard2; },
      // a second Hard option: the athlete picks the one that fits, and the record keeps which
      apply: function (b) { b.easy = 'Negative Dips'; b.hard = 'Assisted Dips'; b.hard2 = 'Dips'; } }
  ];
  function applyClarifications(pkg) {
    if (!pkg || !pkg.workouts) return pkg;
    var out = JSON.parse(JSON.stringify(pkg)), applied = [];
    Object.keys(out.workouts).forEach(function (id) {
      var w = out.workouts[id];
      (w.blocks || []).forEach(function (b) {
        CLARIFICATIONS.forEach(function (c) {
          if (!c.applies(w, b)) return;
          b.table = { easy: b.easy || null, hard: b.hard || null, parts: b.parts || null };   // what the table writes
          c.apply(b);
          b.qa = (b.qa || []).concat([c.id]);
          if (applied.indexOf(c.id) < 0) applied.push(c.id);
        });
      });
    });
    var have = {}; (out.qa || []).forEach(function (q) { have[q.id] = true; });
    out.qa = (out.qa || []).concat(CLARIFICATIONS.filter(function (c) { return applied.indexOf(c.id) >= 0 && !have[c.id]; })
      .map(function (c) { return { id: c.id, kind: 'clarification', topic: c.topic, text: c.text }; }));
    out.clarifications = (pkg.clarifications || []).concat(applied);
    return out;
  }

  // ---- one block as logged ---------------------------------------------------------
  function blockName(b, variant) {
    if (b.kind === 'emom' && b.style !== 'pyramid') return b.style === 'single' ? b.exercise : 'EMOM';
    if (b.kind === 'emom') return variant === 'hard' && b.hardExercise ? b.hardExercise : b.exercise;
    if (b.kind === 'amrap') return 'AMRAP';
    if (b.kind === 'circuit') return 'Circuit';
    if (variant === 'hard2') return b.hard2 || b.hard || b.easy;   // the second Hard option (U-5)
    return variant === 'hard' && b.hard ? b.hard : b.easy;
  }
  // Every set or minute, or the rounds; 'plain' leaves out the units. A load shown
  // once when every set had the same one, otherwise set by set.
  function resultVals(b, r, plain) {
    var unit = b.dose && b.dose.unit;
    var u = plain ? '' : b.kind === 'emom' ? ' reps' : unit === 'sec' ? ' sec' : unit === 'reps' ? ' reps' : '';
    if (b.kind === 'exercise') {
      var sets = r.sets || [];
      var vals = sets.map(function (s) { return bilateral(b.dose) ? ('L' + (s.left == null ? '—' : s.left) + '/R' + (s.right == null ? '—' : s.right)) : (s.value == null ? '—' : s.value); });
      var loads = sets.map(function (s) { return loadText(s.load); });
      if (!loads.some(Boolean)) return vals.join(', ') + (sets.length ? u : '');
      if (loads.every(function (l) { return l === loads[0]; })) return loads[0] + ' · ' + vals.join(', ') + u;
      return vals.map(function (v, k) { return (loads[k] ? loads[k] + ' × ' : '') + v; }).join(', ') + u;
    }
    if (b.kind === 'emom') {   // a minute not recorded is a dash, never 0
      var m = (r.minutes || []).map(function (v) { return v == null || v === '' ? '—' : v; });
      return m.length ? m.join(', ') + u + (!plain && r.estimated ? ' (from a total)' : '') : '';
    }
    var rounds = (r.rounds == null ? '—' : r.rounds) + (plain ? '' : ' rounds');
    if (b.kind === 'amrap') return rounds + (r.partial ? ' + ' + r.partial : '');
    if (b.kind === 'circuit') return rounds;
    return '';
  }

  // ---- the athlete's own sheet -----------------------------------------------------
  // One row per block of a finished workout, in codes; tools/sheet-sync.gs turns
  // them into the sheet's own words.
  function blockTotal(b, r) {
    var add = function (list) { return list.reduce(function (a, v) { return a + (+v || 0); }, 0); };
    if (r.skipped) return { n: null, unit: '' };
    if (b.kind === 'exercise') {
      var vals = [];
      (r.sets || []).forEach(function (s) { if (bilateral(b.dose)) vals.push(s.left, s.right); else vals.push(s.value); });
      var unit = b.dose && b.dose.unit;
      return vals.length ? { n: add(vals), unit: unit === 'sec' || unit === 'reps' ? unit : '' } : { n: null, unit: '' };
    }
    if (b.kind === 'emom') return (r.minutes || []).length ? { n: add(r.minutes), unit: 'reps' } : { n: null, unit: '' };
    return r.rounds == null ? { n: null, unit: '' } : { n: r.rounds, unit: 'rounds' };
  }
  function sheetRows(pkg, ev) {
    var w = pkg.workouts[ev.workoutId];
    return w.blocks.map(function (b, i) {
      var r = (ev.result || [])[i] || {}, total = blockTotal(b, r);
      var sum = summaryOf(pkg, ev), o = sum && sum.blocks[i] ? sum.blocks[i].outcome : '';
      return { id: ev.id, date: ev.finishedAt || ev.at, phase: w.phase, week: w.week,
        workout: w.optional ? 'Legs' : w.title.replace(/^Workout \d - /, ''), exercise: blockName(b, r.variant),
        level: r.skipped || !(b.hard || b.hardExercise) ? '' : r.variant === 'hard' || r.variant === 'hard2' ? 'hard' : 'easy',
        actual: r.skipped ? '' : resultVals(b, r, true), total: total.n, unit: total.unit,
        status: r.skipped ? 'skipped' : o, note: r.note || '' };
    });
  }

  // ---- migration of the existing athlete ------------------------------------------
  // The athlete who used the earlier app is mid-program: Beginner Program,
  // Phase 4, with the four required workouts of Week 3 done (as reported), so
  // the path opens at Week 4. Only what was reported is recorded: no set data,
  // and not the optional Legs session. Earlier content becomes "placed past",
  // never fabricated completions.
  function migrationEvents() {
    return [{ type: 'enrolled', programId: 'calixpert-beginner', start: 'P4W3', basis: 'migration',
      note: 'Existing athlete: Beginner Program, Phase 4; the required workouts of Week 3 done (reported).' }]
      .concat(['P4W3-1', 'P4W3-2', 'P4W3-3', 'P4W3-4'].map(function (id) {
        return { type: 'workout_completed', workoutId: id, source: 'reported',
          note: 'Reported by the athlete as done before this build. No set data.' };
      }));
  }

  return {
    STATE_VERSION: STATE_VERSION, TESTS: TESTS, F7: F7, FOUNDATION: FOUNDATION, EXIT_EVIDENCE_DAYS: EXIT_EVIDENCE_DAYS,
    ACADEMY_GOALS: ACADEMY_GOALS, ACADEMY_LATER: ACADEMY_LATER,
    emptyState: emptyState, addEvent: addEvent, ofType: ofType, newId: newId,
    validatePackage: validatePackage, pathNodes: pathNodes, requiredOf: requiredOf, optionalOf: optionalOf,
    startNode: startNode, nodeComplete: nodeComplete, pathView: pathView, workoutStatus: workoutStatus, weekProgress: weekProgress,
    valueOutcome: valueOutcome, setOutcome: setOutcome, blockOutcome: blockOutcome, runSummary: runSummary, bilateral: bilateral,
    timeBased: timeBased, recorded: recorded, minuteExercise: minuteExercise, editEvent: editEvent,
    exerciseKey: exerciseKey, TIMED_MOVEMENTS: TIMED_MOVEMENTS, isHold: isHold, minuteName: minuteName, emomPeriod: emomPeriod, emomExercises: emomExercises,
    previousSets: previousSets, previousMinutes: previousMinutes,
    emomStats: emomStats, emomShape: emomShape, previousEmom: previousEmom, emomCompare: emomCompare, snapshotUnit: snapshotUnit,
    completionEvent: completionEvent, completions: completions, summaryOf: summaryOf, skipOf: skipOf, deloadSkipOf: deloadSkipOf,
    blockName: blockName, resultVals: resultVals, sheetRows: sheetRows,
    CLARIFICATIONS: CLARIFICATIONS, applyClarifications: applyClarifications,
    LOAD_UNIT: LOAD_UNIT, loadRelevant: loadRelevant, loadText: loadText,
    maxTestToTest: maxTestToTest, maxTestHistory: maxTestHistory, evidence: evidence,
    CONFIRM_NEEDS: CONFIRM_NEEDS, trainingTest: trainingTest, performedSets: performedSets, trainingEvidence: trainingEvidence,
    trainingCandidates: trainingCandidates, evidenceWanted: evidenceWanted, evidenceCounts: evidenceCounts,
    HISTORY_KIND: HISTORY_KIND, importHistory: importHistory,
    foundationStatus: foundationStatus, academyStatus: academyStatus, migrationEvents: migrationEvents
  };
});
