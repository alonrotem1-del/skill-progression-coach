/*
 * Skill Progression Coach — UI orchestration (standalone app).
 * STRICTLY ADDITIVE: reads puc_* read-only via CoachStore; writes only spc_c_*;
 * registers NO service worker. Renders entirely from CoachData.
 */
(function () {
  'use strict';
  var Data = window.CoachData, Engine = window.CoachEngine, Progress = window.CoachProgress;
  var Duration = window.CoachDuration, Adapt = window.CoachAdapt, Settings = window.CoachSettings;
  var Week = window.CoachWeek;
  var Daily = window.CoachDaily;
  var Store = window.CoachStore.makeStore();

  var app = document.getElementById('app');
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function h(html){var d=document.createElement('div');d.innerHTML=html;return d.firstElementChild;}
  function on(sel,ev,fn,root){(root||document).querySelectorAll(sel).forEach(function(n){n.addEventListener(ev,fn);});}
  function clone(o){return JSON.parse(JSON.stringify(o));}

  // ---- settings + resolved prescription -------------------------------------
  var _settings=null;
  function settings(){ if(!_settings){ _settings=Settings.migrate(Store.getSettings()); } return _settings; }
  function saveSettings(){ Store.setSettings(settings()); }
  // Today-only workout edits live in memory, keyed by templateId; they never
  // touch the saved defaults unless the user explicitly saves them.
  var todayEdits={};
  function prescriptionFor(t){ return t?Settings.resolvePrescription(t,settings(),todayEdits[t.id]):t; }

  function durationText(t){
    var r=Duration.calcDurationRange(prescriptionFor(t));
    if(!r) return '—';
    return 'About '+(r.minMin===r.maxMin?r.minMin:r.minMin+'–'+r.maxMin)+' min';
  }

  var ICON = {
    muscleup:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><circle cx="12" cy="10.5" r="2.2" fill="currentColor" stroke="none"/><path d="M8 6v3M16 6v3M12 12.5v5M9 17.5h6"/></svg>',
    boulder:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 20 L9 8 L13 15 L17 5 L21 20 Z"/><circle cx="9" cy="8" r="1" fill="currentColor" stroke="none"/><circle cx="17" cy="5" r="1" fill="currentColor" stroke="none"/></svg>',
    check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>',
    lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    star:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.3 6.9.7-5.1 4.7 1.4 6.8L12 17.8 5.9 21.2l1.4-6.8L2.2 9.7l6.9-.7z"/></svg>',
    today:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/></svg>',
    map:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="7" r="2.4"/><circle cx="12" cy="17" r="2.4"/><path d="M8 7l3 8M16 8l-3 7"/></svg>',
    chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    person:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/></svg>',
    center:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
    week:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M7.5 13h2M14.5 13h2M7.5 17h2M14.5 17h2"/></svg>',
    path:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="7" cy="18" r="2.5"/><circle cx="17" cy="6" r="2.5"/><path d="M9.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h5.5"/></svg>',
    academy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 9 12 4l9 5"/><path d="M5 9v9M9.5 9v9M14.5 9v9M19 9v9"/><path d="M3 20h18"/></svg>',
    gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
  };

  // ---- audio ----------------------------------------------------------------
  var audioCtx = null;
  function unlockAudio(){
    if(audioCtx) return;
    try{ audioCtx = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){}
  }
  function playBeep(){
    try{
      if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
      if(audioCtx.state==='suspended') audioCtx.resume();
      var beeps=[{freq:660,start:0,dur:.14},{freq:770,start:.18,dur:.14},{freq:880,start:.36,dur:.24}];
      var t0=audioCtx.currentTime;
      beeps.forEach(function(b){
        var osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
        osc.connect(gain);gain.connect(audioCtx.destination);
        osc.frequency.value=b.freq;osc.type='triangle';
        gain.gain.setValueAtTime(0.45,t0+b.start);
        gain.gain.exponentialRampToValueAtTime(0.001,t0+b.start+b.dur);
        osc.start(t0+b.start);osc.stop(t0+b.start+b.dur);
      });
    }catch(e){}
  }
  function playCountdownTick(){
    try{
      if(!audioCtx) return;
      if(audioCtx.state==='suspended') audioCtx.resume();
      var osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
      osc.connect(gain);gain.connect(audioCtx.destination);
      osc.frequency.value=440;osc.type='sine';
      var t=audioCtx.currentTime;
      gain.gain.setValueAtTime(0.25,t);gain.gain.exponentialRampToValueAtTime(0.001,t+0.1);
      osc.start(t);osc.stop(t+0.1);
    }catch(e){}
  }
  // Distinct, lower single tone marking the moment a timed hold begins —
  // deliberately different from the 3-tone completion chime (playBeep) so the
  // two cues are never confused mid-set.
  function playHoldStart(){
    try{
      if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
      if(audioCtx.state==='suspended') audioCtx.resume();
      var osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
      osc.connect(gain);gain.connect(audioCtx.destination);
      osc.frequency.value=330;osc.type='triangle';
      var t=audioCtx.currentTime;
      gain.gain.setValueAtTime(0.4,t);gain.gain.exponentialRampToValueAtTime(0.001,t+0.3);
      osc.start(t);osc.stop(t+0.3);
    }catch(e){}
  }
  function vibrate(ms){try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
  document.addEventListener('touchstart',unlockAudio,{once:true});
  document.addEventListener('click',unlockAudio,{once:true});

  // ---- app/session state ----------------------------------------------------
  var UI = { screen:'today', worldId:null, sheet:null, workout:null, climb:null, timer:null, timerPaused:false, timerLeft:0, readiness:null, readinessOpen:false, holdTicker:null, goalsView:null, goalId:null };

  function worldsById(id){return Data.worldsById[id];}
  function activeWorld(){return worldsById(UI.worldId);}
  function contentMap(world){var c={};world.nodes.forEach(function(n){c[n.id]=n;});return c;}

  function WS(worldId){
    var st=Store.getState();
    if(!st[worldId]){ st[worldId]={nodes:{},focus:null}; Store.setState(st); }
    return Store.getState()[worldId];
  }
  function saveWS(worldId,ws){ var st=Store.getState(); st[worldId]=ws; Store.setState(st); }

  function statusOf(world,node,ws){ return Engine.statusOf(node,ws.nodes,contentMap(world),ws.focus); }
  function recomputeFocus(world,ws){ if(!ws.focus||!ws.focus.manual){ var f=Engine.autoFocus(world,ws.nodes); ws.focus={primary:f.primary,supporting:f.supporting,manual:false}; } return ws; }

  // ---- canonical world view -------------------------------------------------
  // THE single source of derived user state. Today, Map, and Node Detail all
  // consume this so they can never diverge. If a world has no seeded node state
  // yet (fresh install, or state cleared) but benchmarks exist, node progress is
  // derived here from the stored benchmark fixture — so the map always reflects
  // the same evidence Today does. Non-empty (onboarded) state is preserved.
  function worldView(worldId){
    var world=worldsById(worldId);
    var ws=WS(worldId);
    if(!ws.nodes||!Object.keys(ws.nodes).length){
      ws.nodes=window.CoachStore.seedStates(world,Store.getBench());
      ws.focus=null;
    }
    recomputeFocus(world,ws); saveWS(worldId,ws);
    var cm=contentMap(world);
    var ews=Engine._withContent(ws.nodes,cm);
    var primary=ws.focus.primary?cm[ws.focus.primary]:null;
    var supporting=ws.focus.supporting?cm[ws.focus.supporting]:null;
    var completed=world.nodes.filter(function(n){return Engine.isComplete(n,ews);}).length;
    return {world:world,ws:ws,cm:cm,ews:ews,focus:ws.focus,primary:primary,supporting:supporting,
      completed:completed,total:world.nodes.length};
  }

  // ---- evidence tap (Technical Schema §6) -----------------------------------
  // The one place the new model touches real execution. Every completed set
  // becomes a PerformanceObservation in the durable ledger, ALONGSIDE the
  // existing writes — node state, bench, sessions and history are written
  // exactly as before, and nothing here is read by any decision the athlete
  // sees. The legacy engine remains authoritative until the shadow comparison
  // has earned the replacement its authority.
  //
  // Invariant 07 ("completing a workout writes observations and nothing else")
  // becomes enforceable only when the legacy writes are severed at P8. Until
  // then the duplicate paths coexist on purpose, in one direction each: the new
  // model never derives truth from legacy state, and the legacy engine never
  // consumes anything the new one concludes.

  // Execution identity. Minted ONCE per real execution instance, at the single
  // canonical creation point for each kind of session, and persisted with the
  // runner snapshot — so a reload, a resume or a re-render reuses it rather than
  // starting a second execution. It is not derived from the clock: startedAt
  // records when the work began, while the identity is independent of it, so
  // nothing that depends on the identity depends on a timestamp.
  var _wid = 0;
  function newExecutionId(prefix){
    _wid++;
    return prefix+'_'+Date.now().toString(36)+'_'+_wid.toString(36)+'_'+
      Math.floor(Math.random()*1e9).toString(36);
  }

  // Resolved once the durable store and the interpretation context have
  // finished their boot-time initialisation. The tap waits on it so a workout
  // finished seconds after launch is not recorded as "no context adopted" —
  // that would be a race reported as a fact. Set by the boot block at the
  // bottom of this file; a plain resolved promise until then.
  var newModelBoot = Promise.resolve();
  function whenNewModelReady(){ return newModelBoot; }

  // What the tap managed to do, for on-device diagnostics. Evidence is not
  // athlete-facing authority yet, so a failure must never interrupt a finished
  // workout — but it must not vanish either, so every attempt is counted and
  // the last error is kept.
  var evidenceLog = { attempted:0, appended:0, duplicates:0, failed:0, lastError:null, lastContextId:null };
  function evidenceStatus(){
    return {attempted:evidenceLog.attempted, appended:evidenceLog.appended,
      duplicates:evidenceLog.duplicates, failed:evidenceLog.failed,
      lastError:evidenceLog.lastError, lastContextId:evidenceLog.lastContextId};
  }

  /**
   * Append evidence for one finished execution instance.
   *
   * THE ORDER IS THE POINT, and it is fixed:
   *   1. read the athlete's current Interpretation Context (the adoption head)
   *   2. read that context's durable package — never the network, never a cache
   *   3. evaluate Dependency state against the ledger AS IT STANDS, before any
   *      row of this workout exists in it
   *   4. construct the observations with that context
   *   5. append them
   *
   * Step 3 reads a ledger snapshot taken before step 5 writes anything, so a
   * new row can never participate in the evaluation of its own pre-performance
   * context. That is what keeps `context.unmetDependencies` from being
   * circular, and it is why the ledger is read once rather than per row.
   *
   * Dependency state comes from the ledger, the durable package and the
   * evaluator — never from spc_c_state, the bench, the current Map status or any
   * other legacy value. An empty ledger therefore yields every Dependency
   * unmet, which is the truth about this athlete under the new model.
   *
   * `build` is handed the context and returns rows. The caller has already
   * captured whatever live state it needs, synchronously, so nothing here can
   * observe a runner that has moved on.
   */
  function appendEvidence(build){
    var I=window.CoachIDB, C=window.CoachContext, E=window.CoachEvaluator, EV=window.CoachEvidence;
    if(!I||!C||!E||!EV){
      evidenceLog.failed++; evidenceLog.lastError='evidence modules are not loaded';
      return Promise.resolve(evidenceStatus());
    }
    return whenNewModelReady().then(function(){
      return C.getCurrentContextPackage();
    }).then(function(pkg){
      if(!pkg) throw new Error('no interpretation context is adopted on this device');
      return I.all('ledger').then(function(before){
        var unmet=E.unmetDependencies(before||[],pkg).map(function(d){return d.dependencyId;});
        // One entry per Dependency, whatever sides it was evaluated on: the row
        // records WHICH Dependencies were unmet, not how many ways.
        var seen={}, ids=[];
        unmet.forEach(function(id){ if(!seen[id]){ seen[id]=true; ids.push(id); } });
        var rows=build({contextId:pkg.contextId, bundle:pkg.contentBundle,
          unmetDependencies:ids, now:new Date().toISOString()});
        evidenceLog.lastContextId=pkg.contextId;
        // Per row, so one duplicate cannot cost the rows around it.
        return rows.reduce(function(chain,row){
          return chain.then(function(){
            evidenceLog.attempted++;
            return I.appendUnique('ledger',row).then(function(res){
              // New evidence means the Goal view is out of date. It is a cache,
              // so the only correct thing to do is drop it.
              if(res.appended){ evidenceLog.appended++; invalidateGoals(); }
              else if(res.duplicate) evidenceLog.duplicates++;
            },function(err){
              evidenceLog.failed++;
              evidenceLog.lastError=(err&&err.message)?err.message:String(err);
            });
          });
        },Promise.resolve()).then(function(){ return evidenceStatus(); });
      });
    })['catch'](function(err){
      evidenceLog.failed++;
      evidenceLog.lastError=(err&&err.message)?err.message:String(err);
      return evidenceStatus();
    });
  }

  // The exercise a block is recorded AS in the ledger. Three cases, in order:
  //
  //   1. startExercise stamped the block with the identity the athlete's own
  //      choice resolved to. This is every workout started since identity was
  //      recorded.
  //   2. The workout has no plan item (it began from a legacy template, only
  //      reachable from the archived Skill Map). Its block IS the exercise, and
  //      its id was always honest.
  //   3. A snapshot persisted BEFORE identity was recorded and resumed after.
  //      Resolve only what needs no choice; never default one. A Parallel Bar
  //      Dips workout becomes `pbdip`; a Pistol Squat workout, whose variant was
  //      never asked, resolves to nothing.
  function evidenceIdentityOfBlock(w,block){
    if(block.evidenceExId) return block.evidenceExId;
    if(!w.dailyExId) return block.exId||null;
    var r=Week.evidenceIdentity(w.dailyExId,block.exId,null);
    return r.error?null:r.exerciseId;
  }

  // Capture the live runner state SYNCHRONOUSLY, then append asynchronously.
  //
  // The snapshot is taken here, at the tap, because exerciseResult() and
  // collectExResults() collapse it a few lines later — a ladder to a total and
  // a best, plain sets to a total and a best, a pyramid's extras to a sum — and
  // those summaries cannot be taken apart again. Copying rather than holding a
  // reference means the rows describe the workout as it was at this instant,
  // whatever the rest of completion does to it.
  //
  // The returned promise is deliberately ignored by the completion path: an
  // evidence failure must not block, delay or undo a finished workout.
  function tapWorkoutEvidence(w){
    if(!w||!w.workoutId) return Promise.resolve(evidenceStatus());
    var snapshot;
    try{ snapshot=JSON.parse(JSON.stringify(w)); }catch(e){ return Promise.resolve(evidenceStatus()); }
    // Hand the pure module the identity each block is RECORDED as. The runner's
    // own exId is left alone in the workout (legacy progress reads it); only
    // this copy is retargeted, so nothing the athlete sees or the legacy engine
    // does can change. A block whose identity cannot be established without a
    // guess gets exId null, which the module skips: no row is better than a row
    // under the wrong exercise, because the ledger cannot be corrected later.
    var unresolved=[];
    (snapshot.blocks||[]).forEach(function(b){
      var id=evidenceIdentityOfBlock(snapshot,b);
      if(!id) unresolved.push(b.label||b.exId||'an exercise');
      b.exId=id;
    });
    if(unresolved.length){
      evidenceLog.failed++;
      evidenceLog.lastError='no exercise identity was recorded for '+unresolved.join(', ')+'; nothing was written for it';
    }
    return appendEvidence(function(ctx){
      // The identity travels on the snapshot, and the runner knows no side, so
      // none is claimed. See evidence.js.
      return window.CoachEvidence.fromWorkout(snapshot,ctx);
    });
  }
  function tapClimbEvidence(c,session){
    if(!c||!c.workoutId) return Promise.resolve(evidenceStatus());
    var snapshot;
    try{ snapshot=JSON.parse(JSON.stringify(session)); }catch(e){ return Promise.resolve(evidenceStatus()); }
    var workoutId=c.workoutId;
    return appendEvidence(function(ctx){
      ctx.workoutId=workoutId;
      return window.CoachEvidence.fromClimb(snapshot,ctx);
    });
  }

  // ---- workout state persistence --------------------------------------------
  var WK_KEY = 'spc_c_workout';
  function saveWorkoutState(){
    if(UI.workout) Store.set(WK_KEY, {type:'strength',data:UI.workout});
    else if(UI.climb) Store.set(WK_KEY, {type:'climbing',data:UI.climb});
    else Store.del(WK_KEY);
  }
  function restoreWorkoutState(){
    var saved = Store.get(WK_KEY);
    if(!saved) return false;
    if(saved.type==='strength'){UI.workout=saved.data;recomputeHoldOnLoad(UI.workout);renderStrength();return true;}
    if(saved.type==='climbing'){UI.climb=saved.data;renderClimbing();return true;}
    return false;
  }

  // ---- canonical weekly plan ------------------------------------------------
  // The plan instance (spc_c_plan) is the single source of truth for what to
  // train and when. Today, Week and the Map all read it through resolveDay/
  // resolveWeek. It is SEEDED for this profile (not a universal default) and is
  // migrated additively — existing dayLog/overrides survive a version bump.
  function ensurePlan(){
    var p=Store.getPlan();
    if(!p){ p=Week.seedPlan(); Store.setPlan(p); return p; }
    if(p.version!==Week.PLAN_VERSION){
      // Additive migration: keep the user's runtime state (dayLog/overrides/
      // emphasis/assessments) and add the Weekly Requirements structure.
      p=Week.migratePlan(p); Store.setPlan(p);
    }
    return p;
  }
  function getPlan(){ return ensurePlan(); }
  function savePlan(p){ Store.setPlan(p); }

  // ---- daily workout (the exercise queue for today) -------------------------
  // Persisted separately so it survives refresh / PWA restart / SW update.
  var DAY_KEY='spc_c_day';
  function getDailyRaw(){ return Store.get(DAY_KEY); }
  function saveDaily(d){ Store.set(DAY_KEY,d); }
  function clearDaily(){ Store.del(DAY_KEY); }
  // The daily workout for the current weekday, resuming an in-progress one or
  // (re)building a fresh queue from the resolved plan. `rebuild:true` forces a
  // fresh queue (e.g. after the plan changed).
  function dailyForToday(res){
    var dayId=todayDayId(), key=Daily.dateKey(new Date());
    res=res||Week.resolveDay(getPlan(), dayId, weekCtx());
    var nd=Daily.makeDaily(res, {dateKey:key}); nd.dateKey=key;
    // Reconcile with any stored same-day daily: preserve per-exercise state +
    // results (so completed exercises are never restarted), and the active id.
    var d=getDailyRaw();
    if(d && d.dateKey===key && d.weekday===dayId){
      nd.exercises.forEach(function(e){ var prev=Daily.findEx(d,e.exId); if(prev){ e.state=prev.state; e.result=prev.result; } });
      nd.status=d.status; nd.activeExId=d.activeExId;
    }
    saveDaily(nd); return nd;
  }

  // ---- ad-hoc workout state -------------------------------------------------
  // An ad-hoc (unplanned) workout is a queue that lives beside the scheduled
  // daily so the two never collide. When one is active, the runner + completion
  // + resume code all target it instead of Today's plan.
  var adhoc=null;               // in-memory active ad-hoc daily (mirrors spc_c_adhoc)
  function getAdhoc(){ if(adhoc) return adhoc; adhoc=Store.getAdhoc(); return adhoc; }
  function saveAdhoc(d){ adhoc=d; Store.setAdhoc(d); }
  function clearAdhoc(){ adhoc=null; Store.clearAdhoc(); }
  // The daily entity every runner/completion function should act on: the active
  // ad-hoc queue if one is in progress, otherwise Today's scheduled daily.
  function activeDaily(res){ var a=getAdhoc(); if(a&&a.status==='in_progress') return a; return dailyForToday(res); }
  function persistDaily(d){ if(d && d.adhoc) saveAdhoc(d); else saveDaily(d); }
  // Custom workout templates saved to the user profile.
  function getTemplates(){ return Store.getTemplates(); }
  function saveTemplates(a){ Store.setTemplates(a); }

  // Context the load model + resolver read. `__spcTodayId` is a test/override
  // hook so a session can inspect any weekday deterministically.
  function weekCtx(){
    var r=readiness();
    var sessions=Store.getSessions()||[];
    // Extra (ad-hoc, non-test) pulling/grip load logged this week feeds the
    // Weekly Coach so an unscheduled session still shapes later adaptations.
    var xl=Daily.extraLoad(sessions, Date.now());
    // Plan-assigned exercises completed OFF their recommended day (e.g. a
    // user-assigned Toes-to-Bar done on Sunday) are genuinely additional
    // volume the approved plan never assumed — the same load channel as an
    // ad-hoc extra session.
    var pxl=Daily.planExtraLoad(sessions, getPlan(), Date.now());
    return {
      todayId: (typeof window.__spcTodayId==='number')?window.__spcTodayId:new Date().getDay(),
      readiness:r, pain:!!r.pain, cleanCompletions:cleanCompletions(),
      extraPullScore:xl.pull+pxl.pull, extraGripScore:xl.grip+pxl.grip
    };
  }
  function todayDayId(){ return (typeof window.__spcTodayId==='number')?window.__spcTodayId:new Date().getDay(); }
  function cleanCompletions(){
    var out={}; (Store.getSessions()||[]).forEach(function(s){
      if(s.kind==='strength'&&!s.pain){ out.pullup=(out.pullup||0)+1; }
      if(s.kind==='climbing'){ out.climb=(out.climb||0)+1; }
    });
    return out;
  }

  // ---- boot -----------------------------------------------------------------
  // The Foundation Path is the app. The earlier weekly-plan app (Today, Goals,
  // the legacy plan and its runners) is still in this file and still under
  // test, but only behind the __spcLegacyShell switch the older suites set: no
  // athlete-facing route leads to it any more.
  var LEGACY=!!window.__spcLegacyShell;
  function boot(){
    if(LEGACY) return bootLegacy();
    var p=Store.getProfile();
    var existingAthlete=!!(p&&p.onboarded);
    if(!p) Store.setProfile({onboarded:true,activeWorld:Data.worlds[0].id,days:[],duration:'normal',createdBy:'foundation-path'});
    UI.worldId=(Store.getProfile()||{}).activeWorld||Data.worlds[0].id;
    ensureEnrollment(existingAthlete);
    if(restoreProgramRun()) return loadProgramPackage();
    if(restoreWorkoutState()) return loadProgramPackage();
    var had=getPkg()&&getPkg().source.md5;
    if(had) setScreen('path'); else { UI.screen='boot'; app.innerHTML='<div class="scr"><p class="muted">Loading the program…</p></div>'; }
    return loadProgramPackage().then(function(){
      var now=getPkg()&&getPkg().source.md5;
      // Draw the Path once the package is known, or again if a newer one arrived
      // while the athlete is still looking at it.
      if(UI.screen==='boot'||(UI.screen==='path'&&now!==had)) setScreen('path');
    });
  }
  function bootLegacy(){
    var p=Store.getProfile();
    if(!p||!p.onboarded){ return renderOnboarding(); }
    UI.worldId=p.activeWorld||Data.worlds[0].id;
    ensurePlan(); // seed/migrate the canonical weekly plan for this profile
    if(restoreWorkoutState()) return;
    setScreen('today');
  }

  // ---- shell / nav ----------------------------------------------------------
  // Path = where I am and what to do now, Academy = specialization, Settings
  // (the gear) = control. A workout is a mode, not a destination.
  var PRIMARY=LEGACY?['today','goals']:['path','academy'];
  function shell(inner,active){
    app.innerHTML='';
    var wrap=h('<div></div>');
    // The date + gear bar belongs to the two root screens only; screens pushed
    // on top of them (a goal's detail, the workout chooser) keep their own
    // back header and still highlight the tab they came from.
    var top=(PRIMARY.indexOf(active)>=0&&UI.screen===active)?topBar():'';
    wrap.appendChild(h('<div class="scr">'+top+inner+'</div>'));
    var nav=h('<div class="nav">'+(LEGACY?
      navBtn('today','Today',ICON.today,active)+navBtn('goals','Goals',ICON.chart,active):
      navBtn('path','Path',ICON.path,active)+navBtn('academy','Academy',ICON.academy,active))+'</div>');
    wrap.appendChild(nav);
    app.appendChild(wrap);
    on('.nav button','click',function(e){ setScreen(e.currentTarget.getAttribute('data-s')); },nav);
    on('[data-settings]','click',function(){ setScreen('settings'); },wrap);
    on('[data-tosettings]','click',function(){ settingsView='home'; setScreen('settings'); },wrap);
    return wrap;
  }
  function navBtn(id,label,ic,active){return '<button data-s="'+id+'" class="'+(active===id?'on':'')+'"><span class="ic">'+ic+'</span>'+label+'</button>';}
  function topBar(){
    var d=new Date(), days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],
      months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return '<div class="topbar"><div class="tb-date">'+days[d.getDay()]+', '+d.getDate()+' '+months[d.getMonth()]+'</div>'+
      '<button class="gear" data-settings aria-label="Settings" title="Settings">'+ICON.gear+'</button></div>';
  }
  // Header for every screen reached from Settings: a way back, and a title.
  function backHeader(title){
    return '<div class="wk-top"><div class="between"><button class="link" data-tosettings>&lsaquo; Settings</button><b>'+esc(title)+'</b><span style="width:60px"></span></div></div>';
  }

  function setScreen(name){
    // 'week' and 'profile' are the old names of 'plan' and 'settings'. They stay
    // accepted so every older entry point lands on the same screen, while the
    // screen state only ever holds the canonical name.
    if(name==='week') name='plan';
    if(name==='profile') name='settings';
    // Outside the legacy shell, the old destinations resolve to the new ones:
    // every exit the older runners take ("back to Today") lands on the Path.
    if(!LEGACY&&name==='today') name='path';
    if(!LEGACY&&name==='goals') name='academy';
    UI.screen=name;
    window.scrollTo(0,0); // a full screen swap always starts at the top — the
                           // browser does not reset scroll on innerHTML replacement
    if(name==='path') renderPath();
    else if(name==='academy') renderAcademy();
    else if(name==='pworkout') renderProgramWorkout();
    else if(name==='prun') renderProgramRun();
    else if(name==='psummary') renderProgramSummary();
    else if(name==='pexit') renderFoundationExit();
    else if(name==='pdeload') renderDeload();
    else if(name==='today') renderToday();
    else if(name==='plan') renderWeek();
    else if(name==='goals') renderGoals();
    else if(name==='goal') renderGoalDetail(UI.goalId);
    else if(name==='history') renderHistory();
    // 'map' and 'progress' are archived: callable so nothing that still refers
    // to them breaks, but no screen links to them any more.
    else if(name==='map') renderMap();
    else if(name==='progress') renderProgress();
    else if(name==='settings') renderProfile();
  }

  // ---- onboarding -----------------------------------------------------------
  var OB=null;
  function renderOnboarding(step){
    if(!OB){ OB={step:0, worldId:null, ans:{}, days:[], climbDays:[], duration:'normal'}; }
    if(step!=null) OB.step=step;
    var s=OB.step;
    app.innerHTML='';
    var html;
    if(s===0){
      html='<div class="scr"><div class="hero" style="text-align:center;padding-top:30px">'+
        '<div class="badge" style="background:rgba(56,189,248,.15);color:var(--accent);margin-bottom:10px">First Usable Version</div>'+
        '<h1>Skill Progression Coach</h1>'+
        '<p class="muted">Choose the goal you want to work toward. We\'ll build a progression map and a workout recommendation for today.</p></div>'+
        '<div class="section">Choose your goal</div>'+
        // Climbing is external load in this product, not a goal to coach, so it
        // is not offered. The world still exists in content and in storage.
        Data.worlds.filter(function(w){return w.id!=='boulder';})
          .map(function(w){return worldChoice(w);}).join('')+'</div>';
      app.appendChild(h(html));
      on('[data-world]','click',function(e){ OB.worldId=e.currentTarget.getAttribute('data-world'); renderOnboarding(1); });
    } else if(s===1){
      html=stepLevel();
      app.appendChild(h('<div class="scr">'+html+'</div>'));
      wireLevel();
    } else if(s===2){
      var dayLabels=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      html='<div class="scr"><button class="link" data-back>&lsaquo; Back</button><h2 class="sp">Training Availability</h2>'+
        '<div class="section">Training Days per Week</div><div class="opts" id="days">'+dayLabels.map(function(d,i){return '<button class="pill '+(OB.days.indexOf(i)>=0?'on':'')+'" data-d="'+i+'">'+d+'</button>';}).join('')+'</div>'+
        (OB.worldId==='boulder'?'<div class="section">Climbing Days</div><div class="opts" id="cdays">'+dayLabels.map(function(d,i){return '<button class="pill '+(OB.climbDays.indexOf(i)>=0?'on':'')+'" data-d="'+i+'">'+d+'</button>';}).join('')+'</div>':'')+
        '<div class="section">Preferred Session Length</div><div class="opts" id="dur">'+
        durPill('short','Short (25-35 min)')+durPill('normal','Normal (40-55 min)')+durPill('long','Long (60+ min)')+'</div>'+
        '<button class="btn primary sp" data-next>Continue</button></div>';
      app.appendChild(h(html));
      on('#days .pill','click',function(e){toggleArr(OB.days,+e.currentTarget.dataset.d);e.currentTarget.classList.toggle('on');});
      on('#cdays .pill','click',function(e){toggleArr(OB.climbDays,+e.currentTarget.dataset.d);e.currentTarget.classList.toggle('on');});
      on('#dur .pill','click',function(e){OB.duration=e.currentTarget.dataset.v;document.querySelectorAll('#dur .pill').forEach(function(p){p.classList.remove('on');});e.currentTarget.classList.add('on');});
      on('[data-back]','click',function(){renderOnboarding(1);});
      on('[data-next]','click',function(){ finishOnboarding(); });
    }
  }
  function worldChoice(w){
    return '<div class="card" data-world="'+w.id+'" style="cursor:pointer;display:flex;gap:14px;align-items:center">'+
      '<div class="world-ic" style="--world-accent:'+w.theme.accent+'">'+ICON[w.icon]+'</div>'+
      '<div><div style="font-weight:800;font-size:17px">'+esc(w.name)+'</div>'+
      '<div class="muted small" style="margin-top:2px">'+esc(w.goal)+'</div></div></div>';
  }
  function stepLevel(){
    var back='<button class="link" data-back>&lsaquo; Back</button>';
    if(OB.worldId==='muscleup'){
      return back+'<h2 class="sp">Starting Level — Bar Muscle-Up</h2><p class="muted small">Just what we need to place you on the map.</p>'+
        numQ('pmax','How many strict pull-ups in a row?','0','e.g. 9')+
        yesnoQ('c2b','Can you do Chest-to-Bar?')+
        numQ('dips','How many straight-bar dips in a row?','0','e.g. 8')+
        yesnoQ('sbdip','Dips on a straight bar?')+
        yesnoQ('banded','Tried a banded muscle-up?')+
        painQ()+
        '<button class="btn primary sp" data-next>Continue</button>';
    }
    return back+'<h2 class="sp">Starting Level — Bouldering</h2><p class="muted small">Indoor gym grades are rough estimates.</p>'+
      gradeQ('comfort','Current comfortable grade')+
      gradeQ('highest','Highest grade recently sent')+
      numQ('perweek','Climbing sessions per week','2','e.g. 2')+
      numQ('expmonths','Climbing experience (months)','0','e.g. 6')+
      painQ()+
      '<button class="btn primary sp" data-next>Continue</button>';
  }
  function numQ(k,label,def,ph){return '<div class="section">'+esc(label)+'</div><input class="input" type="number" inputmode="numeric" id="q_'+k+'" placeholder="'+ph+'" value="">';}
  function yesnoQ(k,label){return '<div class="section">'+esc(label)+'</div><div class="opts" data-yn="'+k+'"><button class="pill" data-v="yes">Yes</button><button class="pill" data-v="no">Not yet</button></div>';}
  function gradeQ(k,label){var g=['V0','V1','V2','V3','V4','V5'];return '<div class="section">'+esc(label)+'</div><div class="opts" data-grade="'+k+'">'+g.map(function(v){return '<button class="pill" data-v="'+v+'">'+v+'</button>';}).join('')+'</div>';}
  function painQ(){var a=[['none','None'],['elbow','Elbow'],['shoulder','Shoulder'],['wrist','Wrist'],['finger','Finger']];return '<div class="section">Current pain / discomfort?</div><div class="opts" data-pain="1">'+a.map(function(p){return '<button class="pill" data-v="'+p[0]+'">'+p[1]+'</button>';}).join('')+'</div>';}
  function wireLevel(){
    on('[data-yn] .pill','click',function(e){var g=e.currentTarget.closest('[data-yn]');g.querySelectorAll('.pill').forEach(function(p){p.classList.remove('on');});e.currentTarget.classList.add('on');OB.ans[g.dataset.yn]=e.currentTarget.dataset.v;});
    on('[data-grade] .pill','click',function(e){var g=e.currentTarget.closest('[data-grade]');g.querySelectorAll('.pill').forEach(function(p){p.classList.remove('on');});e.currentTarget.classList.add('on');OB.ans[g.dataset.grade]=e.currentTarget.dataset.v;});
    on('[data-pain] .pill','click',function(e){var g=e.currentTarget.closest('[data-pain]');g.querySelectorAll('.pill').forEach(function(p){p.classList.remove('on');});e.currentTarget.classList.add('on');OB.ans.pain=e.currentTarget.dataset.v;});
    on('[data-back]','click',function(){renderOnboarding(0);});
    on('[data-next]','click',function(){
      ['pmax','dips','perweek','expmonths','comfort','highest'].forEach(function(k){var el=document.getElementById('q_'+k);if(el&&el.value!=='')OB.ans[k]=el.value;});
      renderOnboarding(2);
    });
  }
  function durPill(v,label){return '<button class="pill '+(OB.duration===v?'on':'')+'" data-v="'+v+'">'+esc(label)+'</button>';}
  function toggleArr(a,v){var i=a.indexOf(v);if(i>=0)a.splice(i,1);else a.push(v);}

  function finishOnboarding(){
    var worldId=OB.worldId, world=worldsById(worldId), a=OB.ans;
    var bench=Store.getBench();
    var legacy=Store.readLegacy(); var derived=window.CoachStore.deriveBench(legacy);
    Object.keys(derived).forEach(function(k){bench[k]=Math.max(bench[k]||0,derived[k]);});
    if(a.pmax) bench.pullup_max=Math.max(bench.pullup_max||0,+a.pmax);
    if(a.dips) bench.dips_max=Math.max(bench.dips_max||0,+a.dips);
    Store.setBench(bench);
    var seeded=window.CoachStore.seedStates(world,bench);
    function setCrit(nodeId,token,val){var n=world.nodes.filter(function(x){return x.id===nodeId;})[0];if(!n)return;var c=n.criteria.filter(function(c){return c.unit.indexOf(token)>=0;})[0]||n.criteria[0];if(!seeded[nodeId])seeded[nodeId]={criteria:{}};seeded[nodeId].criteria[c.id]=val;}
    function complete(nodeId){var n=world.nodes.filter(function(x){return x.id===nodeId;})[0];if(!n)return;if(!seeded[nodeId])seeded[nodeId]={criteria:{}};n.criteria.forEach(function(c){seeded[nodeId].criteria[c.id]=c.target;});}
    if(worldId==='muscleup'){
      if(a.c2b==='yes'){complete('mu_fastpull');complete('mu_c2b');}
      if(a.banded==='yes'){complete('mu_bandmu');}
    } else {
      var order=['V0','V1','V2','V3','V4','V5']; var ci=order.indexOf(a.comfort||'V0');
      for(var i=0;i<ci;i++){complete('b_v'+i);}
      if(ci>=0){
        var gn='b_v'+ci; var node=world.nodes.filter(function(x){return x.id===gn;})[0];
        if(node){ setCrit(gn,'problem',1); }
      }
    }
    var ws={nodes:seeded,focus:null}; recomputeFocus(world,ws); saveWS(worldId,ws);
    Data.worlds.forEach(function(w){ if(w.id!==worldId){ var other={nodes:window.CoachStore.seedStates(w,bench),focus:null}; recomputeFocus(w,other); saveWS(w.id,other); }});
    Store.setProfile({onboarded:true, activeWorld:worldId, worlds:{}, ans:a, days:OB.days, climbDays:OB.climbDays, duration:OB.duration, painArea:(a.pain&&a.pain!=='none')?a.pain:null});
    ensurePlan(); // seed this profile's canonical weekly plan
    OB=null; UI.worldId=worldId; setScreen('today');
  }

  // ---- readiness defaults ---------------------------------------------------
  function readiness(){
    if(!UI.readiness){
      var p=Store.getProfile()||{};
      UI.readiness={energy:2, upperFatigue:2, fingerSkin:2, pain:!!p.painArea, time:p.duration||'normal'};
    }
    return UI.readiness;
  }

  // ---- Today (driven by the canonical weekly plan) --------------------------
  // Today shows exactly ONE dominant scheduled session — the plan's session for
  // the current weekday — with its rationale, exercises + priorities, goal/skill
  // links, and any load-driven adaptation clearly labelled. There is no second
  // competing recommendation; the only secondary card is the smaller "lighter /
  // adapted option", clearly subordinate.
  function renderToday(){
    UI.screen='today'; // drawn directly from many flows; it is always the Today root
    var plan=getPlan(), ctx=weekCtx(), dayId=ctx.todayId;
    var res=Week.resolveDay(plan,dayId,ctx);
    var r=readiness();
    var greet=greeting();
    var rdWorld=Data.worldsById.muscleup;
    // No skills count and no focus line. Today's job is "what should I do
    // today"; a progress summary belongs on Goals, and having it here meant the
    // athlete read two status lines before reaching the one button that matters.
    var left=''+
      '<div class="hero"><div class="between"><div><div class="goal">'+esc(res.day.label)+' &middot; '+esc(dayLabelOf(res).session)+'</div>'+
      '<h1>'+greet+'</h1></div></div></div>'+
      adhocResumeBanner()+
      scheduledCard(res,true)+
      adhocActionsCard();
    var altHtml=res.alternative?
      '<div class="section">'+esc(res.alternative.label)+'</div>'+
      '<div class="card tight alt-card"><div class="muted small">'+esc(res.alternative.note)+'</div>'+
      (res.day.type!=='rest'&&res.adapted?'<button class="link" data-useplanned="'+dayId+'">Use the planned session instead</button>':
        (res.day.type!=='rest'&&res.templateId?'<button class="link" data-usealt="'+dayId+'">Use this lighter option</button>':''))+
      '</div>':'';
    var right=''+
      altHtml+
      readinessCard(r,rdWorld)+
      weekStripCard(plan,ctx,dayId);
    var html='<div class="today-grid"><div class="today-left">'+left+'</div><div class="today-right">'+right+'</div></div>';
    var wrap=shell(html,'today');
    on('[data-rk]','click',function(e){var k=e.currentTarget.dataset.rk,v=e.currentTarget.dataset.rv;if(k==='pain'){r.pain=!r.pain;}else if(k==='time'){r.time=v;}else{r[k]=+v;}renderToday();},wrap);
    on('[data-start]','click',function(e){ var d=e.currentTarget.dataset.day; if(d!=null&&d!=='') startDaySession(+d); else startSession(e.currentTarget.dataset.start); },wrap);
    // Today's queue rows show which variant is remembered, so starting from
    // them (or from the primary button above them) may reuse it.
    on('[data-startday]','click',function(e){ startDaySession(+e.currentTarget.dataset.startday,true); },wrap);
    on('[data-exstart]','click',function(e){ startExercise(e.currentTarget.dataset.exstart,{scheduled:true,variantSeen:true}); },wrap);
    on('[data-exvariant]','click',function(e){ openVariantSheet(e.currentTarget.dataset.exvariant,function(){ renderToday(); }); },wrap);
    on('[data-exview]','click',function(e){ openExResult(e.currentTarget.dataset.exview); },wrap);
    on('[data-exredo]','click',function(e){ redoExercise(e.currentTarget.dataset.exredo); },wrap);
    on('[data-exskip]','click',function(e){ skipExercise(e.currentTarget.dataset.exskip); },wrap);
    on('[data-startany]','click',function(){ openWorkoutChooser(); },wrap);
    on('[data-startone]','click',function(){ openExercisePicker(); },wrap);
    on('[data-resumeadhoc]','click',function(){ resumeAdhoc(); },wrap);
    on('[data-discardadhoc]','click',function(){ discardAdhoc(); },wrap);
    on('[data-groupday]','click',function(e){ openDayDetail(+e.currentTarget.dataset.groupday); },wrap);
    on('[data-daydetail]','click',function(e){ openDayDetail(+e.currentTarget.dataset.daydetail); },wrap);
    on('[data-useplanned]','click',function(e){ setDayOverride(+e.currentTarget.dataset.useplanned,'planned'); },wrap);
    on('[data-usealt]','click',function(e){ setDayOverride(+e.currentTarget.dataset.usealt,'alternative'); },wrap);
    on('[data-goweek]','click',function(){ setScreen('plan'); },wrap);
    on('[data-toggle-readiness]','click',function(){ UI.readinessOpen=!UI.readinessOpen; renderToday(); },wrap);
    on('[data-whytoday]','click',function(e){
      var b=e.currentTarget.parentNode.querySelector('.why-body');
      if(b) b.hidden=!b.hidden;
    },wrap);
    on('[data-exmeta]','click',function(e){ openExMetaSheet(e.currentTarget.dataset.exmeta); },wrap);
    on('[data-editwk]','click',function(e){ openWorkoutEditor(e.currentTarget.dataset.editwk,'today'); },wrap);
    on('[data-exdetail]','click',function(e){ openExerciseSheet(e.currentTarget.dataset.exdetail); },wrap);
    on('[data-resettoday]','click',function(e){ delete todayEdits[e.currentTarget.dataset.resettoday]; renderToday(); },wrap);
  }

  // Secondary/tertiary ad-hoc actions under the dominant scheduled card. The
  // plan stays the default; the user can always train independently (Part 1).
  function adhocActionsCard(){
    var a=getAdhoc(); if(a&&a.status==='in_progress') return ''; // banner handles it
    return '<div class="adhoc-actions"><div class="muted small" style="margin-bottom:6px">Feel like training something else?</div>'+
      '<button class="btn ghost" data-startany>Start Any Workout</button>'+
      '<button class="btn ghost sm" data-startone>Start One Exercise</button></div>';
  }
  function adhocResumeBanner(){
    var a=getAdhoc(); if(!a) return '';
    var pg=Daily.progress(a);
    return '<div class="resume-banner"><div class="rb-h"><b>Extra workout in progress</b><span class="hist-badge">'+esc(a.classification==='test'?'Test':(a.classification==='apply'?'Applies to plan':'Extra'))+'</span></div>'+
      '<div class="muted small">'+esc(a.templateName||a.session)+' &middot; '+pg.done+' of '+pg.total+' done</div>'+
      '<div class="rb-acts"><button class="btn sm primary" data-resumeadhoc>Resume</button><button class="btn sm ghost" data-discardadhoc>Discard</button></div></div>';
  }

  // ---- Goals (the product renovation) --------------------------------------
  // The screen that answers WHERE AM I and WHAT IS MISSING, for the two Goals
  // this product is about. It reads the authored content through goals.js and
  // shows short lines: an area, what the athlete has shown, what the bar is.
  //
  // It is DESCRIPTIVE ONLY. Nothing here prescribes, plans or writes state —
  // the legacy engine still owns every decision until the P8 cutover, so a Goal
  // page can be honest about capability without changing what the app does.
  //
  // The data is async (a durable context package and the Evidence ledger), and
  // rendering is not, so the view is computed once and cached on UI. A workout
  // completion clears it; nothing else needs to.
  function invalidateGoals(){ UI.goalsView=null; }

  function loadGoals(then){
    if(UI.goalsView){ then(UI.goalsView); return; }
    var C=window.CoachContext, I=window.CoachIDB, E=window.CoachEvaluator, G=window.CoachGoals;
    if(!C||!I||!E||!G){ then({error:'not_loaded'}); return; }
    var bench=Store.getBench()||{};
    // Wait for the boot-time adoption rather than racing it, exactly as the
    // evidence tap does. Without this, opening Goals during a cold start asks
    // for a context that is still being adopted, gets none, and tells the
    // athlete their goals are "still being set up" when they are not. The gate
    // never rejects, so this can only delay the read, never break it.
    whenNewModelReady().then(function(){
      return C.getCurrentContextPackage();
    }).then(function(pkg){
      if(!pkg) return {error:'no_context'};
      return I.all('ledger').then(function(rows){
        var ledger=(rows||[]).filter(function(r){ return r.kind!=='ActivityObservation'; });
        return { goals:G.view({evaluator:E,pkg:pkg,ledger:ledger,bench:bench}) };
      });
    })['catch'](function(){ return {error:'unavailable'}; })
      // Only a real view is cached. A device that was not ready yet must be
      // allowed to answer differently next time the athlete opens Goals —
      // caching the failure is how "still being set up" becomes permanent.
      .then(function(v){ if(v&&v.goals) UI.goalsView=v; then(v); });
  }

  function goalStateBar(a){
    if(a.state==='done') return '<div class="ga-bar"><i class="done" style="width:100%"></i></div>';
    var pct=(a.percent==null)?0:a.percent;
    return '<div class="ga-bar"><i style="width:'+pct+'%"></i></div>';
  }
  // One area, one line. Name on the left, where they are on the right.
  function goalAreaHtml(a){
    var cls='ga'+(a.state==='done'?' is-done':'')+(a.state==='blocked'?' is-blocked':'');
    if(a.perSide){
      var side=function(x,label){
        if(!x) return '';
        var v=x.current?('<b>'+esc(x.current)+'</b>'):'—';
        return label+' '+v;
      };
      var val=a.state==='done'?'done':(side(a.left,'L')+' &middot; '+side(a.right,'R')+(a.target?' / '+esc(a.target):''));
      return '<div class="'+cls+'"><div class="ga-nm">'+esc(a.name)+'</div><div class="ga-val">'+val+'</div>'+
        (a.left&&a.left.percent!=null?goalStateBar(a.left):'')+
        (a.step?'<div class="ga-sub">'+esc(a.step)+'</div>':'')+'</div>';
    }
    var value=a.state==='done'?'done'
      :(a.current?('<b>'+esc(a.current)+'</b>'+(a.target?' / '+esc(a.target):''))
        :(a.target?'target '+esc(a.target):'—'));
    var sub=[];
    if(a.step) sub.push(a.step);
    if(a.state==='blocked') sub.push('waiting on other work');
    if(a.fromHistory) sub.push('from your earlier training');
    if(!a.current&&a.state==='not_started') sub.push('not measured yet');
    return '<div class="'+cls+'"><div class="ga-nm">'+esc(a.name)+'</div><div class="ga-val">'+value+'</div>'+
      goalStateBar(a)+
      (sub.length?'<div class="ga-sub">'+esc(sub.join(' &middot; ')).replace(/&amp;middot;/g,'&middot;')+'</div>':'')+'</div>';
  }

  function goalCardHtml(g,compact){
    var next=g.complete?'<div class="gc-next"><span class="gc-lab">Done</span>Every area complete.</div>'
      :'<div class="gc-next"><span class="gc-lab">Next up</span><b>'+esc(g.next||'')+'</b></div>';
    return '<div class="goal-card" data-goal="'+esc(g.goalId)+'">'+
      '<div class="gc-top"><h2>'+esc(g.name)+'</h2><span class="gc-count">'+g.areasDone+' of '+g.areasTotal+' areas</span></div>'+
      next+
      (compact?'':'<div class="gc-areas">'+g.areas.map(goalAreaHtml).join('')+'</div>')+
      (compact?'<div class="why"><button data-goalopen="'+esc(g.goalId)+'">See the areas &rsaquo;</button></div>':'')+
      '</div>';
  }

  // History lives here now rather than competing as its own conceptual system.
  // Same data, same rows, same editing — one level down from the question the
  // athlete actually arrived with.
  function historySection(){
    return '<div data-histwrap>'+historyHtml(Store.getSessions()||[])+'</div>';
  }
  function wireHistory(scope){
    function again(){
      var w=scope.querySelector('[data-histwrap]');
      if(w){ w.innerHTML=historyHtml(Store.getSessions()||[]); wireHistory(scope); }
    }
    on('[data-hfilter]','click',function(e){ histFilter=e.currentTarget.dataset.hfilter; again(); },scope);
    on('[data-htoggle]','click',function(e){ var id=e.currentTarget.dataset.htoggle; UI.histOpen=(UI.histOpen===id?null:id); again(); },scope);
    on('[data-hdelete]','click',function(e){ deleteSession(e.currentTarget.dataset.hdelete); },scope);
    on('[data-hexclude]','click',function(e){ toggleExclude(e.currentTarget.dataset.hexclude); },scope);
    on('[data-htest]','click',function(e){ toggleTest(e.currentTarget.dataset.htest); },scope);
  }

  function goalsUnavailableHtml(v){
    if(v&&v.error==='no_context') return '<div class="card tight"><div class="goal-empty">Your goals are still being set up on this device. Reopen the app in a moment.</div></div>';
    return '<div class="card tight"><div class="goal-empty">Goal progress is unavailable on this device right now. Your training data is unaffected.</div></div>';
  }

  function renderGoals(){
    var html='<div class="hero"><h1>Your goals</h1></div><div data-goalbody><div class="card tight"><div class="goal-empty">Loading…</div></div></div>';
    var wrap=shell(html,'goals');
    loadGoals(function(v){
      if(UI.screen!=='goals') return;
      var body=wrap.querySelector('[data-goalbody]');
      if(!body) return;
      var inner=(v&&v.goals&&v.goals.length)
        ? v.goals.map(function(g){ return goalCardHtml(g,true); }).join('')
        : goalsUnavailableHtml(v);
      body.innerHTML=inner;
      on('[data-goalopen]','click',function(e){ UI.goalId=e.currentTarget.dataset.goalopen; setScreen('goal'); },body);
    });
  }

  // History is a record, not a destination: it lives behind the gear, one
  // level below the question the athlete arrived with.
  function renderHistory(){
    var wrap=shell(backHeader('History')+(LEGACY?'':programHistoryHtml()+'<div class="section">Earlier app history</div>')+historySection(),null);
    wireHistory(wrap);
    if(!LEGACY) on('[data-histev]','click',function(e){ historySheet(e.currentTarget.dataset.histev); },wrap);
  }
  // After a history row is deleted, excluded or re-classified, redraw whichever
  // screen the row was on. (Progress is archived but still renders history.)
  function refreshHistoryScreen(){
    if(UI.screen==='progress') renderProgress(); else setScreen('history');
  }

  function renderGoalDetail(goalId){
    var html='<div class="wk-top"><div class="between"><button class="link" data-back>&lsaquo; Goals</button><b></b><span></span></div></div>'+
      '<div data-goalbody><div class="card tight"><div class="goal-empty">Loading…</div></div></div>';
    var wrap=shell(html,'goals');
    on('[data-back]','click',function(){ setScreen('goals'); },wrap);
    loadGoals(function(v){
      if(UI.screen!=='goal') return;
      var body=wrap.querySelector('[data-goalbody]');
      if(!body) return;
      var g=(v&&v.goals||[]).filter(function(x){return x.goalId===goalId;})[0];
      if(!g){ body.innerHTML=goalsUnavailableHtml(v); return; }
      body.innerHTML=goalCardHtml(g,false)+
        // Rationale lives behind a disclosure, never in the main path.
        '<div class="card tight"><div class="why"><button data-why>Why these areas?</button>'+
        '<div class="why-body" hidden>A ring muscle-up and a pistol squat each need several '+
        'capabilities at once, developing at different rates. Each area above is one of them, '+
        'with what you have shown and the bar you are working toward. The area named under '+
        '&ldquo;Next up&rdquo; is the one currently holding the goal back.</div></div></div>';
      on('[data-why]','click',function(e){
        var b=e.currentTarget.parentNode.querySelector('.why-body');
        if(b) b.hidden=!b.hidden;
      },body);
    });
  }

  // ---- Week screen (Part 9) -------------------------------------------------
  // A recognizable Sunday–Saturday training schedule: each day shows its planned
  // session, main + Priority A/B items, supported goals, and live status.
  function renderWeek(){
    var plan=getPlan(), ctx=weekCtx(), todayId=ctx.todayId;
    var week=Week.resolveWeek(plan,ctx);
    var cards=week.map(function(res){
      var d=res.day, cur=d.id===todayId, lbl=dayLabelOf(res);
      var goalName=res.goal?res.goal.name:'';
      var keyItems=res.items.filter(function(it){return it.included&&(it.priority==='A'||it.priority==='B');});
      if(!keyItems.length) keyItems=res.items.filter(function(it){return it.included;}).slice(0,3);
      var itemsHtml=keyItems.map(function(it){return '<div class="wd-item">'+prioPill(it.priority)+'<span>'+esc((it.ex&&it.ex.name)||it.exId)+'</span></div>';}).join('')
        ||'<div class="muted small">'+(d.type==='rest'?'Rest &amp; recovery':(lbl.derived?esc(lbl.sub):'Log what actually appeared'))+'</div>';
      return '<button class="wd-card'+(cur?' today':'')+'" data-daydetail="'+d.id+'">'+
        '<div class="wd-head"><div><div class="wd-day">'+esc(d.label)+(cur?' <span class="wd-now">Today</span>':'')+'</div>'+
        '<div class="wd-session">'+esc(lbl.session)+(lbl.sub?' &middot; '+esc(lbl.sub):'')+'</div></div>'+
        weekStatusBadge(res)+'</div>'+
        (goalName?'<div class="wd-goal muted small">Supports: '+esc(goalName)+'</div>':'')+
        '<div class="wd-items">'+itemsHtml+'</div>'+
        (res.adapted?'<div class="wd-adapt">Adapted — tap for why</div>':'')+
        '</button>';
    }).join('');
    var html=backHeader('This Week')+'<div class="hero"><div class="between"><h1>Your Week</h1><button class="btn sm primary" data-editplan>Edit Plan</button></div>'+
      '<div class="path-summary">Sunday–Saturday · tap any day for the full plan</div></div>'+
      '<div class="week-grid">'+cards+'</div>';
    var wrap=shell(html,null);
    on('[data-daydetail]','click',function(e){ openDayDetail(+e.currentTarget.dataset.daydetail); },wrap);
    on('[data-editplan]','click',function(){ openEditPlan(); },wrap);
  }

  // ---- Edit Plan: Weekly Requirements + Week Assignment Board (Part 5) ------
  var DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  function openEditPlan(){ UI.planEdit=clone(getPlan().requirements); UI.planEditView='requirements'; UI.planAck={}; UI.screen='editplan'; window.scrollTo(0,0); renderEditPlan(); }
  // Group rows by (user-owned) status so the section title never contradicts an
  // edited frequency.
  function planGroupOf(req){
    if(req.flexible) return 'flex';
    if(req.status==='optional') return 'optional';
    if(req.status==='conditional') return 'conditional';
    return 'required';
  }
  var PLAN_GROUP_TITLES={required:'Required',optional:'Optional',conditional:'Conditional',flex:'Flexible group-workout targets'};
  function renderEditPlan(){
    var req=UI.planEdit;
    // Climbing is not an area the athlete plans here any more.
    function planVisible(exId){ return exId!==Week.CLIMB_EX||Week.climbingInProduct(); }
    var ids=Object.keys(req).filter(planVisible).sort(function(a,b){return Week.reqIndex(a)-Week.reqIndex(b);});
    var view=UI.planEditView;
    var tabs='<div class="ep-tabs"><button class="ep-tab '+(view==='requirements'?'on':'')+'" data-eptab="requirements">Exercise Requirements</button>'+
      '<button class="ep-tab '+(view==='board'?'on':'')+'" data-eptab="board">Week Assignment Board</button></div>';
    var body;
    if(view==='board') body=editBoardHtml(req,ids);
    else body=editRequirementsHtml(req,ids);
    var html='<div class="wk-top"><div class="between"><button class="link" data-epcancel>&lsaquo; Cancel</button><b>Edit Plan</b>'+
      '<button class="link" data-epreset>Reset to Approved</button></div></div>'+
      tabs+body+
      '<div class="ep-save"><button class="btn primary" data-epsave>Save Plan</button></div>';
    var wrap=shell(html,null);
    on('[data-eptab]','click',function(e){ UI.planEditView=e.currentTarget.dataset.eptab; renderEditPlan(); },wrap);
    on('[data-epday]','click',function(e){ togglePlanDay(e.currentTarget.dataset.ex,+e.currentTarget.dataset.epday); },wrap);
    on('[data-eptarget]','click',function(e){ bumpPlanTarget(e.currentTarget.dataset.ex,+e.currentTarget.dataset.eptarget); },wrap);
    on('[data-epoptional]','click',function(e){ togglePlanOptional(e.currentTarget.dataset.ex); },wrap);
    on('[data-epstatus]','click',function(e){ togglePlanStatus(e.currentTarget.dataset.epstatus); },wrap);
    on('[data-epkeep]','click',function(e){ keepSelection(e.currentTarget.dataset.epkeep); },wrap);
    on('[data-epreset1]','click',function(e){ resetOneExercise(e.currentTarget.dataset.epreset1); },wrap);
    on('[data-epmeta]','click',function(e){ openExMetaSheet(e.currentTarget.dataset.epmeta); },wrap);
    on('[data-epsave]','click',savePlanEdit,wrap);
    on('[data-epcancel]','click',function(){ UI.planEdit=null; UI.planAck={}; setScreen('plan'); },wrap);
    on('[data-epreset]','click',resetPlanEdit,wrap);
  }
  function editRequirementsHtml(req,ids){
    var groups={required:[],optional:[],conditional:[],flex:[]};
    ids.forEach(function(id){ groups[planGroupOf(req[id])].push(id); });
    return ['required','optional','conditional','flex'].map(function(g){
      if(!groups[g].length) return '';
      return '<div class="section">'+esc(PLAN_GROUP_TITLES[g])+'</div>'+groups[g].map(function(id){return reqRowHtml(id,req[id]);}).join('');
    }).join('');
  }
  // Human day list: 'unassigned' / 'every day' / 'Tue, Fri'.
  function daysText(arr){ arr=arr||[]; if(!arr.length) return 'unassigned'; if(arr.length===7) return 'every day';
    return arr.slice().sort(function(a,b){return a-b;}).map(function(d){return DOW[d];}).join(', '); }
  // Non-blocking assigned-vs-target status (Part 5).
  function assignedStatus(assigned,target){
    if(assigned===target) return assigned+' of '+target+' assigned';
    if(assigned<target) return assigned+' of '+target+' occurrences assigned';
    return assigned+' assigned days for a target of '+target;
  }
  // Which exercises load grip/hang/pulling — used for consecutive-day guidance.
  var HANG_PULL={t2b:1,deadhang:1,pullup_ladder:1,pullup_pyramid:1,highpull:1,light_pullups:1,ringsupport:1,wristroller:1};
  function hasConsecutive(days){ var s=(days||[]).slice().sort(function(a,b){return a-b;}); for(var i=1;i<s.length;i++){ if(s[i]-s[i-1]===1) return true; } return false; }
  // Coaching warnings — explanations, never prohibitions (Part 6).
  function planWarnings(exId,r){
    var out=[]; var recT=r.recTarget!=null?r.recTarget:r.target, recMax=r.recMax!=null?r.recMax:recT;
    if(r.target>recT&&r.target>recMax) out.push('This is above the recommended frequency of '+recT+'× per week and may increase hanging, grip, shoulder or recovery load.');
    else if(r.target>recT) out.push('This is above the recommended frequency of '+recT+'× per week — build up gradually.');
    if(r.status==='required'&&r.target<recT) out.push('This is below the recommended frequency for the current Active Skill and may slow progression.');
    var recDays=r.recDays||[];
    var moved=(r.days||[]).some(function(d){return recDays.indexOf(d)<0;})||recDays.some(function(d){return (r.days||[]).indexOf(d)<0;});
    if(r.recRationale&&moved) out.push(r.recRationale);
    if(HANG_PULL[exId]&&hasConsecutive(r.days)) out.push('This assignment creates several consecutive hanging or pulling days — watch grip and elbow recovery.');
    return out;
  }
  function reqRowHtml(exId,r){
    var meta=Week.EX[exId]||{}, assigned=(r.days||[]).length, target=r.target;
    var recT=r.recTarget!=null?r.recTarget:target, recDays=r.recDays||[];
    var warns=planWarnings(exId,r), acked=(UI.planAck||{})[exId];
    var chips=DOW.map(function(lbl,d){
      var on=(r.days||[]).indexOf(d)>=0, rec=recDays.indexOf(d)>=0;
      return '<button class="ep-chip'+(on?' on':'')+(rec?' rec':'')+'" data-ex="'+esc(exId)+'" data-epday="'+d+'" title="'+(rec?'Recommended':'')+'">'+lbl.charAt(0)+'</button>';
    }).join('');
    var warnHtml='';
    if(warns.length&&!acked){
      warnHtml='<div class="ep-warns">'+warns.map(function(w){return '<div class="ep-warnline">'+esc(w)+'</div>';}).join('')+
        '<button class="link" data-epkeep="'+esc(exId)+'">Keep My Selection</button></div>';
    } else if(warns.length&&acked){
      warnHtml='<div class="ep-warns acked"><span class="muted tiny">&#10003; Your selection is kept ('+warns.length+' coaching note'+(warns.length>1?'s':'')+' acknowledged)</span></div>';
    }
    return '<div class="ep-row">'+
      '<div class="ep-row-h"><button class="ep-name" data-epmeta="'+esc(exId)+'">'+esc(meta.name||exId)+'</button>'+
        prioPill(meta.priority||'D')+'<button class="ep-status link" data-epstatus="'+esc(exId)+'">'+esc(cap(r.status))+'</button>'+
        (r.fixed?'<span class="ep-fixed" title="Context-dependent placement">context</span>':'')+'</div>'+
      '<div class="ep-rec muted small">Recommended: '+recT+'× — '+esc(daysText(recDays))+'</div>'+
      '<div class="ep-your small">Your plan: <b>'+target+'×</b> — '+esc(daysText(r.days))+'</div>'+
      '<div class="ep-controls"><div class="ep-days">'+chips+'</div>'+
        '<div class="ep-target"><button data-ex="'+esc(exId)+'" data-eptarget="-1" aria-label="Fewer">&minus;</button><span>'+target+'×</span><button data-ex="'+esc(exId)+'" data-eptarget="1" aria-label="More">+</button></div></div>'+
      '<div class="ep-count muted small">'+esc(assignedStatus(assigned,target))+'</div>'+
      warnHtml+
      '<button class="link ep-reset1" data-epreset1="'+esc(exId)+'">Reset This Exercise to Recommendation</button>'+
      '</div>';
  }
  function editBoardHtml(req,ids){
    return '<div class="ep-board">'+DOW.map(function(lbl,d){
      var day=Week.DAYS_BY_ID[d];
      var assigned=ids.filter(function(id){return (req[id].days||[]).indexOf(d)>=0;});
      var chips=assigned.map(function(id){var meta=Week.EX[id]||{};return '<div class="ep-bchip">'+prioPill(meta.priority||'D')+'<span>'+esc(meta.name||id)+'</span><button class="ep-bx" data-ex="'+esc(id)+'" data-epday="'+d+'" aria-label="Unassign">&times;</button></div>';}).join('')
        ||'<div class="muted tiny">'+(day.type==='rest'?'Rest':'Nothing assigned')+'</div>';
      return '<div class="ep-bcol"><div class="ep-bday">'+esc(lbl)+' <span class="muted tiny">'+esc(day.session)+'</span></div>'+chips+'</div>';
    }).join('')+'</div>'+
    '<div class="ep-warnings">'+boardWarnings(req,ids)+'</div>';
  }
  function boardWarnings(req,ids){
    var out=[];
    ids.forEach(function(id){
      var r=req[id], meta=Week.EX[id]||{}, assigned=(r.days||[]).length;
      if(r.status==='required'&&assigned<r.target) out.push((meta.name||id)+': assigned '+assigned+' of '+r.target);
      else if(r.status==='optional') out.push((meta.name||id)+': optional, assigned '+(r.days||[]).map(function(d){return DOW[d];}).join(' & ')||'—');
      else if(r.flexible&&assigned<r.target) out.push((meta.name||id)+': flexible target not yet met');
    });
    return out.length?out.map(function(w){return '<div class="ep-warnline">'+esc(w)+'</div>';}).join(''):'<div class="muted small">All required exercises are assigned.</div>';
  }
  function togglePlanDay(exId,dayId){
    var r=UI.planEdit[exId]; if(!r) return;
    // Any weekday is assignable — recommended days are guidance, not a lock (Part 4).
    r.days=r.days||[]; var i=r.days.indexOf(dayId);
    if(i>=0) r.days.splice(i,1); else r.days.push(dayId);
    r.days.sort(function(a,b){return a-b;});
    delete (UI.planAck||{})[exId]; renderEditPlan();
  }
  function bumpPlanTarget(exId,delta){
    var r=UI.planEdit[exId]; if(!r) return;
    // The user owns weekly frequency: 0–7, never clamped to the recommendation (Part 3).
    r.target=Math.max(0,Math.min(7,(r.target||0)+delta));
    delete (UI.planAck||{})[exId]; renderEditPlan();
  }
  function togglePlanOptional(exId){
    var r=UI.planEdit[exId]; if(!r) return;
    r.status=(r.status==='optional')?'required':'optional'; renderEditPlan();
  }
  // Cycle the user-owned status: required → optional → conditional → required.
  function togglePlanStatus(exId){
    var r=UI.planEdit[exId]; if(!r) return;
    r.status=r.status==='required'?'optional':r.status==='optional'?'conditional':'required';
    delete (UI.planAck||{})[exId]; renderEditPlan();
  }
  function keepSelection(exId){ UI.planAck=UI.planAck||{}; UI.planAck[exId]=true; renderEditPlan(); }
  // Reset ONE exercise to its coaching recommendation (target + days + status).
  function resetOneExercise(exId){
    var rec=Week.recommendationFor(exId), r=UI.planEdit[exId]; if(!rec||!r) return;
    if(!confirm('Reset '+(Week.EX[exId]?Week.EX[exId].name:exId)+' to the recommended '+rec.target+'× on '+daysText(rec.days)+'?')) return;
    r.target=rec.target; r.days=rec.days.slice(); r.status=rec.status;
    delete (UI.planAck||{})[exId]; renderEditPlan();
  }
  // Persist EXACTLY what the user selected — only on Save (Part 8).
  function savePlanEdit(){
    var p=getPlan(); p.requirements=clone(UI.planEdit); savePlan(p); UI.planEdit=null; UI.planAck={};
    clearDaily(); // rebuild Today's queue from the saved plan
    toast('Plan saved — Today, Week and the Map now use your updated plan.');
    setScreen('plan');
  }
  // Reset the ENTIRE plan to the approved recommendation (confirm; edits stay
  // pending until Save).
  function resetPlanEdit(){
    if(!confirm('Reset your whole weekly plan to the approved recommendation? Your current frequencies and day assignments will be replaced.')) return;
    UI.planEdit=clone(Week.defaultRequirements()); UI.planAck={};
    toast('Reset to the approved plan — press Save Plan to keep it.'); renderEditPlan();
  }
  function weekStatusBadge(res){
    var st=res.status, label, cls;
    if(st==='completed'){label='Completed';cls='done';}
    else if(st==='adapted'){label='Adapted';cls='adapted';}
    else if(st==='group-pending'){label='Awaiting details';cls='pending';}
    else if(st==='rest'){label='Rest';cls='rest';}
    else {label='Upcoming';cls='upcoming';}
    return '<span class="wd-badge '+cls+'">'+label+'</span>';
  }

  // A day's on-screen description, derived from the athlete's plan rather than
  // from the program template, so it can never contradict the assignments.
  function dayLabelOf(res){
    return (res&&res.contentLabel)||{session:(res&&res.day&&res.day.session)||'',sub:(res&&res.day&&res.day.sub)||''};
  }

  // ---- Day detail (Part 9 / Part 13) — opens as a side panel in landscape ---
  function openDayDetail(dayId){
    var plan=getPlan(), ctx=weekCtx();
    var res=Week.resolveDay(plan,dayId,ctx), d=res.day, ddLbl=dayLabelOf(res);
    var body='<div class="grip"></div>'+
      '<div class="between"><h2>'+esc(d.label)+'</h2>'+weekStatusBadge(res)+'</div>'+
      '<div class="muted small" style="margin-bottom:6px">'+esc(ddLbl.session)+(ddLbl.sub?' &middot; '+esc(ddLbl.sub):'')+'</div>'+
      (res.goal?'<div class="tag gold" style="margin-bottom:6px">'+ICON.star+' '+esc(res.goal.name)+'</div>':'');
    if(res.climbing){ body+=emphasisHtml(plan,dayId); }
    if(res.adapted){
      body+='<div class="adapt-banner"><b>Adapted from your weekly plan</b>'+
        res.adaptations.map(function(a){return '<div class="adapt-cause">'+esc(a.cause)+'</div>';}).join('')+'</div>';
    }
    // full planned exercise list with role/priority/why
    body+='<div class="section">Planned exercises</div>';
    body+=res.items.map(function(it){
      var m=it.ex||{}; var why=m.why&&m.why[d.key]?m.why[d.key]:'';
      return '<div class="dd-ex'+(it.included?'':' ex-off')+'">'+
        '<div class="dd-ex-h">'+prioPill(it.priority)+'<b>'+esc(m.name||it.exId)+'</b><span class="muted small">'+esc(m.role||'')+'</span></div>'+
        (why?'<div class="muted small">'+esc(why)+'</div>':'')+
        (m.conditional?'<div class="muted tiny">Rule: '+esc(m.conditional)+'</div>':'')+
        (it.note?'<div class="muted tiny">'+esc(it.note)+'</div>':'')+
        '</div>';
    }).join('');
    if(d.type==='group'){ body+=groupLogHtml(plan,dayId); }
    // controls (Part 13)
    body+='<div class="section">Actions</div><div class="dd-actions">';
    // Every day resolves into one Daily Workout Queue — the base session
    // (climbing/group), if any, plus whatever exercises are assigned to it —
    // so "Start Workout" is available whenever there is a base session OR at
    // least one executable assigned exercise, regardless of day type.
    if((res.templateId&&d.type!=='group')||res.climbing||d.type==='group'||(res.executable&&res.executable.length)){
      body+='<button class="btn primary" data-startday="'+dayId+'">Start Workout</button>';
    }
    if(d.type!=='rest'){ body+='<button class="btn ghost" data-markdone="'+dayId+'">Mark Completed</button>'; }
    if(res.adapted){ body+='<button class="btn ghost" data-useplanned="'+dayId+'">Restore planned session</button>'; }
    else if(res.alternative&&res.templateId&&d.type!=='group'){ body+='<button class="btn ghost" data-usealt="'+dayId+'">Use lighter alternative</button>'; }
    if(plan.overrides&&plan.overrides[dayId]){ body+='<button class="link" data-clearoverride="'+dayId+'">Clear my override</button>'; }
    body+='</div><button class="btn ghost" data-close>Close</button>';
    showSheet(body,function(sheet){
      on('[data-start]','click',function(e){ closeSheet(); startSession(e.currentTarget.dataset.start); },sheet);
      on('[data-startday]','click',function(e){ closeSheet(); startDaySession(+e.currentTarget.dataset.startday); },sheet);
      on('[data-emph]','click',function(e){ setEmphasis(dayId,e.currentTarget.dataset.emph); },sheet);
      on('[data-gmove]','click',function(e){ toggleGroupMove(dayId,e.currentTarget.dataset.gmove); },sheet);
      on('[data-savegroup]','click',function(){ saveGroupLog(dayId); },sheet);
      on('[data-markdone]','click',function(e){ markDayDone(+e.currentTarget.dataset.markdone); },sheet);
      on('[data-useplanned]','click',function(e){ setDayOverride(+e.currentTarget.dataset.useplanned,'planned'); },sheet);
      on('[data-usealt]','click',function(e){ setDayOverride(+e.currentTarget.dataset.usealt,'alternative'); },sheet);
      on('[data-clearoverride]','click',function(e){ clearDayOverride(+e.currentTarget.dataset.clearoverride); },sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }
  function emphasisHtml(plan,dayId){
    var sel=(plan.emphasis&&plan.emphasis[dayId])||null;
    // The options belong to climbing, not to one weekday, so this works on
    // whichever day climbing is assigned to.
    var opts=Week.CLIMB_EMPHASIS||[];
    return '<div class="section">Session emphasis</div><div class="opts">'+
      opts.map(function(e){return '<button class="pill '+(sel===e.v?'on':'')+'" data-emph="'+e.v+'">'+esc(e.label)+'</button>';}).join('')+'</div>';
  }
  function groupLogHtml(plan,dayId){
    var log=(plan.dayLog&&plan.dayLog[dayId])||{}, moves=(log.group&&log.group.moves)||[];
    return '<div class="section">What actually appeared</div>'+
      '<div class="muted small" style="margin-bottom:6px">Log the real movements — actual load (not the label) shapes the rest of your week.</div>'+
      '<div class="opts group-moves">'+Week.GROUP_MOVES.map(function(m){return '<button class="pill '+(moves.indexOf(m.v)>=0?'on':'')+'" data-gmove="'+m.v+'">'+esc(m.label)+'</button>';}).join('')+'</div>'+
      '<button class="btn primary sp" data-savegroup="'+dayId+'">Save Group Workout Log</button>';
  }

  // ---- plan mutations (Part 13 — never rewrite the program template) --------
  function setEmphasis(dayId,v){ var p=getPlan(); p.emphasis=p.emphasis||{}; p.emphasis[dayId]=v; savePlan(p); openDayDetail(dayId); }
  var _pendingGroup={};
  function toggleGroupMove(dayId,v){
    var p=getPlan(); p.dayLog=p.dayLog||{}; var log=p.dayLog[dayId]||{};
    log.group=log.group||{moves:[]}; var i=log.group.moves.indexOf(v);
    if(i>=0) log.group.moves.splice(i,1); else log.group.moves.push(v);
    p.dayLog[dayId]=log; savePlan(p); openDayDetail(dayId);
  }
  function saveGroupLog(dayId){
    var p=getPlan(); p.dayLog=p.dayLog||{}; var log=p.dayLog[dayId]||{};
    log.group=log.group||{moves:[]}; log.completed=true; p.dayLog[dayId]=log; savePlan(p);
    completeTodayBaseItem(dayId,'_group',{type:'group',name:'Group Workout Log',
      plannedText:'Log actual movements', actualText:(log.group.moves.length)+' movement'+(log.group.moves.length===1?'':'s')+' logged'});
    closeSheet(); toast('Group workout logged — Friday will adjust to the actual pulling load.');
    if(UI.screen==='plan') renderWeek(); else renderToday();
  }
  function markDayDone(dayId){
    var p=getPlan(); p.dayLog=p.dayLog||{}; var log=p.dayLog[dayId]||{}; log.completed=true; p.dayLog[dayId]=log; savePlan(p);
    var baseId=Week.climbsVisibly(p,dayId)?'bouldering':(Week.DAYS_BY_ID[dayId]&&Week.DAYS_BY_ID[dayId].type==='group'?'_group':null);
    if(baseId) completeTodayBaseItem(dayId,baseId,{type:baseId==='bouldering'?'climbing':'group', name:baseId==='bouldering'?'Climbing Session':'Group Workout Log', actualText:'Marked completed'});
    closeSheet(); toast('Marked completed.'); if(UI.screen==='plan') renderWeek(); else renderToday();
  }
  // If `dayId` is TODAY, sync its queue's base item (climbing/group) to
  // completed — so the same session finished via the day-detail sheet or the
  // "Mark Completed" shortcut is reflected in the queue without a stale
  // "in progress"/"not started" row.
  function completeTodayBaseItem(dayId,baseExId,result){
    if(dayId!==todayDayId()) return;
    var daily=dailyForToday(); var e=Daily.findEx(daily,baseExId);
    if(e){ e.state='completed'; e.result=result; }
    daily.activeExId=null; saveDaily(daily);
  }
  function setDayOverride(dayId,mode){
    var p=getPlan(); p.overrides=p.overrides||{}; p.overrides[dayId]=mode; savePlan(p);
    closeSheet(); toast(mode==='planned'?'Restored the planned session for today.':'Using the lighter option for today.');
    if(UI.screen==='plan') renderWeek(); else renderToday();
  }
  function clearDayOverride(dayId){
    var p=getPlan(); if(p.overrides) delete p.overrides[dayId]; savePlan(p);
    closeSheet(); toast('Override cleared — back to the load-based suggestion.');
    if(UI.screen==='plan') renderWeek(); else renderToday();
  }

  // Build the runnable workout for a resolved day from its INCLUDED plan
  // exercises, so the runner matches Today's visible list (Part 6). The Pull-Up
  // Ladder block is taken from the (possibly user-edited) mu_strength ladder so
  // saved/today edits to the ladder still flow through.
  function dayPrescription(res){
    var rt=clone(Week.executablePrescription(res));
    var lad=prescriptionFor(Data.templates.mu_strength);
    var ladBlock=(lad.blocks||[]).filter(function(b){return b.scheme==='ladder';})[0];
    rt.blocks=(rt.blocks||[]).map(function(b){
      if(b.scheme==='ladder'&&ladBlock){ var nb=clone(ladBlock); if(res.ladderRounds!=null) nb.rounds=res.ladderRounds; nb.label=b.label; return nb; }
      return b;
    });
    return rt;
  }
  // A single-exercise runnable prescription (used by the daily queue). The
  // Pull-Up Ladder pulls its block from the (possibly user-edited) mu_strength
  // ladder so saved/today edits still apply.
  function exercisePrescription(exId, res, override){
    var meta=Week.EX[exId]||{};
    var b=override||(meta&&meta.block); if(!b) return null;
    var block=clone(b);
    if(block.scheme==='ladder'&&!override){
      var lad=prescriptionFor(Data.templates.mu_strength);
      var ladBlock=(lad.blocks||[]).filter(function(x){return x.scheme==='ladder';})[0];
      if(ladBlock){ var lbl=block.label; block=clone(ladBlock); block.label=lbl; }
      if(res&&res.ladderRounds!=null) block.rounds=res.ladderRounds;
    }
    return {id:'ex_'+exId, worldId:UI.worldId, kind:'strength', name:meta.name||exId, type:'strength', blocks:[block]};
  }

  // ---- Daily workout: Start / Continue / start-an-exercise / resume ---------
  // "Start / Continue Daily Workout": begin the first unfinished REQUIRED
  // item — the day's base session (climbing/group), if any, comes first, then
  // its assigned exercises — or resume the active one. Never restarts a
  // completed item. Every weekday resolves into ONE queue this way; climbing,
  // group and rest are never mutually-exclusive execution modes that gate out
  // the user's assigned exercises.
  function startDaySession(dayId, variantSeen){
    var res=Week.resolveDay(getPlan(),dayId,weekCtx());
    if(res.goal) UI.worldId=res.goal.world;
    var daily=dailyForToday(res);
    // resume an active item if one is mid-flight
    if(daily.activeExId){ var ae=Daily.findEx(daily,daily.activeExId); if(ae&&ae.state==='in_progress'){ startExercise(daily.activeExId,{variantSeen:!!variantSeen}); return; } }
    // Start/Continue only ever auto-advances through REQUIRED items; once
    // every required one is done or skipped, it opens the review/summary rather
    // than forcing optional/conditional work.
    var next=Daily.firstUnfinishedRequired(daily);
    if(next){ startExercise(next,{variantSeen:!!variantSeen}); return; }
    renderDailySummary();
  }

  // ---- which exercise was it? (E1) ------------------------------------------
  //
  // Some plan items stand for more than one exercise: "Chest-to-Bar / High
  // Pull", the Muscle-Up Transition Drill and the Pistol Squat. The ledger is
  // append-only, so the app asks which one the athlete is doing rather than
  // recording a guess it could never take back.
  //
  // The choice is remembered per plan item, in the profile, so that Backup,
  // Restore and Reset already cover it. It is stored as the variant's own id,
  // never as an exercise id: the id is resolved from the authored table in
  // week.js at the moment a workout starts, so editing that table can never
  // leave a stale identity lying around in storage.
  function getVariantChoice(planId){
    var p=Store.getProfile(), v=p&&p.variants&&p.variants[planId];
    if(!v) return null;
    var vs=Week.variantsOf(planId)||[];
    for(var i=0;i<vs.length;i++){ if(vs[i].id===v) return v; }
    // A remembered choice that is no longer on offer is no choice at all.
    return null;
  }
  function setVariantChoice(planId,variantId){
    var p=Store.getProfile()||{};
    p.variants=p.variants||{};
    p.variants[planId]=variantId;
    Store.setProfile(p);
  }
  function variantLabelOf(planId,variantId){
    var vs=Week.variantsOf(planId)||[];
    for(var i=0;i<vs.length;i++){ if(vs[i].id===variantId) return vs[i].label; }
    return null;
  }
  // `then` runs after the athlete picks; cancelling starts nothing.
  function openVariantSheet(planId,then){
    var vs=Week.variantsOf(planId); if(!vs) return;
    var cur=getVariantChoice(planId);
    var body='<div class="grip"></div><h2>'+esc(Week.variantQuestion(planId))+'</h2>'+
      '<p class="muted small">Your progress is recorded against the one you pick.</p>'+
      vs.map(function(v){
        return '<button class="btn" data-vpick="'+esc(v.id)+'">'+esc(v.label)+
          (v.id===cur?' <span class="muted small">&middot; last time</span>':'')+'</button>';
      }).join('')+
      '<button class="btn ghost" data-close>Cancel</button>';
    showSheet(body,function(sheet){
      on('[data-vpick]','click',function(e){
        setVariantChoice(planId,e.currentTarget.dataset.vpick);
        closeSheet();
        if(then) then();
      },sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }

  // Start (or redo) one specific queue item. Dispatches the day's base session
  // (climbing/group) to its own flow; everything else runs the shared
  // ladder/pyramid/sets/unilateral/hold runner exactly as before.
  //
  // opts.variantSeen: the screen the athlete tapped from already shows which
  // variant is remembered, so it may be reused without asking. Anything else
  // asks again. The default is to ask, so a new way of starting an exercise
  // fails safe instead of silently recording yesterday's answer.
  function startExercise(exId, opts){
    opts=opts||{};
    var dayId=todayDayId(), res=Week.resolveDay(getPlan(),dayId,weekCtx());
    if(res.goal) UI.worldId=res.goal.world;
    var daily=opts.scheduled?dailyForToday(res):activeDaily(res); var e=Daily.findEx(daily,exId);
    if(e&&e.kind==='base'){ startBaseItem(daily,e,opts); return; }
    var rt=exercisePrescription(exId,res,(e&&e.block)||null); if(!rt){ toast('This exercise has no runner yet.'); return; }
    if(e&&e.state==='completed'&&!opts.redo){ return openExResult(exId); }
    // THE IDENTITY GATE. Resolved before anything is built or marked in
    // progress, so cancelling the sheet leaves the day exactly as it was.
    var remembered=getVariantChoice(exId);
    var ident=Week.evidenceIdentity(exId,rt.blocks[0]&&rt.blocks[0].exId,remembered);
    // Ask when there is no choice on record, or when this way of starting did
    // not show the remembered one (and always on a redo, whose row no longer
    // does). Never ask twice for one start: confirmedVariant means the athlete
    // has just answered.
    var mustAsk=!opts.confirmedVariant&&(ident.error==='variant_required'||
      (!!Week.variantsOf(exId)&&(!opts.variantSeen||!!opts.redo)));
    if(mustAsk){
      openVariantSheet(exId,function(){
        var again={}; for(var k in opts){ again[k]=opts[k]; }
        again.confirmedVariant=true;
        startExercise(exId,again);
      });
      return;
    }
    UI.workout=buildWorkout(rt);
    // Stamp the identity the ledger will record. The runner's own exId is left
    // exactly as it was: the legacy engine reads it.
    var blk0=UI.workout.blocks[0];
    if(blk0&&!ident.error){
      blk0.evidenceExId=ident.exerciseId; blk0.variantId=ident.variantId||null;
      if(ident.runnerLabel) blk0.label=ident.runnerLabel;
    }
    UI.workout.dailyExId=exId; UI.workout.dailyId=daily.id; UI.workout.adhoc=!!daily.adhoc;
    UI.workout.plannedRounds=(UI.workout.blocks[0]&&UI.workout.blocks[0].kind==='ladder')?UI.workout.blocks[0].rounds.length:null;
    UI.workout.extraRounds=0; UI.workout.redo=!!opts.redo;
    if(e){ e.state='in_progress'; }
    daily.activeExId=exId; daily.status='in_progress'; persistDaily(daily);
    delete todayEdits.mu_strength;
    saveWorkoutState(); window.scrollTo(0,0); renderStrength();
  }
  // Start (or resume) the day's BASE session — climbing or the group-workout
  // log — as its own queue item, coexisting with whatever exercises the user
  // has assigned to the day. A completed base item reopens the day's details
  // rather than restarting; Redo explicitly begins again.
  function startBaseItem(daily,item,opts){
    opts=opts||{};
    if(item.state==='completed'&&!opts.redo){ openDayDetail(todayDayId()); return; }
    item.state='in_progress'; daily.activeExId=item.exId; daily.status='in_progress';
    persistDaily(daily);
    if(item.baseType==='climbing'){ startClimbing(Data.templates[item.templateId],{dailyLinked:true}); }
    else { openDayDetail(todayDayId()); }
  }
  // Record a finished daily exercise and show the exercise-completion screen.
  function finishDailyExercise(){
    stopTimer(); var w=UI.workout, exId=w.dailyExId, world=worldsById(w.worldId);
    var daily=activeDaily(); var e=Daily.findEx(daily,exId);
    var bl=w.blocks[0];
    // EVIDENCE TAP — before exerciseResult collapses the per-set actuals, and
    // before anything else is written. Purely additive: everything below runs
    // exactly as it did, whatever this does.
    tapWorkoutEvidence(w);
    var result=exerciseResult(w,bl);
    // Apply node/benchmark progress for this single exercise — but never for a
    // Test/excluded ad-hoc workout (Part 13). Extra workouts DO progress.
    var isTest=!!(daily.adhoc&&daily.classification==='test');
    if(!isTest){
      var ws=WS(w.worldId);
      var t={id:'ex_'+exId,type:'strength',difficulty:result.difficulty||'Medium'};
      var session={id:'cs_'+Date.now(),kind:'strength',templateId:t.id,worldId:w.worldId,date:new Date().toISOString(),
        exResults:collectExResults(w),targetNodeIds:[ws.focus.primary,ws.focus.supporting].filter(Boolean),pain:w.pain,hardPull:false,difficulty:t.difficulty,adaptations:[]};
      var pr=Progress.applyStrength(world,ws.nodes,session,Data.exercises);
      ws.nodes=pr.states; recomputeFocus(world,ws); saveWS(w.worldId,ws);
      var bench=Store.getBench(); Object.keys(pr.bench||{}).forEach(function(k){bench[k]=Math.max(bench[k]||0,pr.bench[k]);}); Store.setBench(bench);
    }
    if(e){ e.state='completed'; e.result=result; }
    invalidateGoals();
    daily.activeExId=null; persistDaily(daily);
    UI.workout=null; saveWorkoutState();
    renderExerciseComplete(exId,result,daily);
  }
  // Compute a per-exercise result (planned vs actual) for history + summary.
  function exerciseResult(w,bl){
    var meta=Week.EX[w.dailyExId]||{}, difficulty=lastDifficulty(w);
    if(bl.kind==='ladder'){
      var rounds=bl.rounds.length, reps=0; bl.rounds.forEach(function(rd){rd.steps.forEach(function(s){reps+=s.actual;});});
      return {type:'ladder', exId:w.dailyExId, name:meta.name,
        plannedRounds:w.plannedRounds, actualRounds:rounds, extraRounds:(w.extraRounds||0),
        plannedReps:(w.plannedRounds||0)*6, actualReps:reps, bestReps:maxRep(bl), difficulty:difficulty,
        plannedText:'1–2–3 × '+w.plannedRounds+' rounds', actualText:'1–2–3 × '+rounds+' rounds', state:'completed'};
    }
    if(bl.scheme==='pyramid'){
      // History reads ONLY the frozen planned sequence + actual results —
      // never a hard-coded shape. Extra back-off sets / extra pyramids are
      // tracked separately so they never inflate the ORIGINAL planned volume.
      var plannedCount=bl.plannedSetCount||0, plannedSeq=[];
      for(var pi=0;pi<plannedCount;pi++) plannedSeq.push(plannedCount-pi);
      var actualSeq=[], plannedActualReps=0, extraReps=0, extraBackoffSets=0, extraPyramidSets=0;
      bl.sets.forEach(function(s){
        if(!s.doneFlag) return;
        if(s.extra){ extraReps+=s.actual; if(s.extra==='backoff') extraBackoffSets++; else extraPyramidSets++; }
        else { actualSeq.push(s.actual); plannedActualReps+=s.actual; }
      });
      var totalActualReps=plannedActualReps+extraReps;
      var plannedTotalReps=bl.plannedTotalReps||0;
      return {type:'pyramid', exId:w.dailyExId, name:meta.name,
        startReps:(bl.sets[0]?bl.sets[0].actual:bl.startReps)||null,
        plannedSequence:plannedSeq, plannedSetCount:plannedCount, plannedTotalReps:plannedTotalReps,
        actualSequence:actualSeq, plannedActualReps:plannedActualReps,
        // Use the counts of COMPLETED extra sets (from the loop above), never
        // the raw bl.extraBackoff/extraPyramids counters — those increment as
        // soon as a set is ADDED, so a pending/never-performed extra set must
        // not be reported as completed extra work.
        extraBackoffSets:extraBackoffSets, extraPyramidSets:extraPyramidSets, extraReps:extraReps,
        pyramidDifficulty:bl.pyramidDifficulty||null, restSecs:bl.restSecs,
        actualReps:totalActualReps, bestReps:maxSetRep(bl), difficulty:bl.pyramidDifficulty||difficulty, state:'completed',
        plannedText:(plannedCount?plannedSeq.join('–'):'Pyramid'),
        actualText:actualSeq.join(', ')+(extraReps?' (+'+extraReps+' extra)':'')};
    }
    // sets / hold / unilateral
    var isHold=bl.sets[0]&&bl.sets[0].unit==='sec';
    if(isHold){
      // History and Progress read ONLY the actual measured duration of each
      // completed hold — never the planned target — so a hold stopped early
      // can never be mistaken for (or credited as) a full completion.
      var holdActuals=[], totalHoldSec=0, completedHolds=0, bestSec=0, anyStoppedEarly=false;
      bl.sets.forEach(function(s){
        if(s.skipped) return;
        if(s.doneFlag){
          holdActuals.push(s.actual); totalHoldSec+=s.actual; bestSec=Math.max(bestSec,s.actual); completedHolds++;
          if(s.stoppedEarly) anyStoppedEarly=true;
        }
      });
      return {type:Daily.typeOf(w.dailyExId), exId:w.dailyExId, name:meta.name, sets:bl.sets.length,
        holdActuals:holdActuals, totalHoldSec:totalHoldSec, completedHolds:completedHolds, plannedHolds:bl.sets.length,
        actualReps:0, bestSeconds:bestSec, bestReps:0, stoppedEarly:anyStoppedEarly, difficulty:difficulty, state:'completed',
        plannedText:bl.sets.length+' × '+bl.sets[0].target+' sec',
        actualText:holdActuals.length?holdActuals.map(function(v){return v+' sec';}).join(', '):'No holds completed'};
    }
    var totals=0, best=0; bl.sets.forEach(function(s){ if(s.doneFlag){ totals+=s.actual; best=Math.max(best,s.actual); } });
    return {type:Daily.typeOf(w.dailyExId), exId:w.dailyExId, name:meta.name, sets:bl.sets.length,
      actualReps:totals, bestSeconds:0, bestReps:best, difficulty:difficulty, state:'completed',
      plannedText:setsText(bl), actualText:totals+' total reps'};
  }
  function setsText(bl){ if(bl.sets[0]&&bl.sets[0].unit==='sec') return bl.sets.length+' × '+bl.sets[0].target+'s'; return bl.sets.length+' × '+((bl.sets[0]&&bl.sets[0].target)||'—'); }
  function maxRep(bl){ var m=0; bl.rounds.forEach(function(rd){rd.steps.forEach(function(s){m=Math.max(m,s.actual);});}); return m; }
  function maxSetRep(bl){ var m=0; bl.sets.forEach(function(s){m=Math.max(m,s.actual);}); return m; }
  function lastDifficulty(w){ return (w.lastRoundDifficulty||w.lastSetDifficulty||null); }

  // ---- exercise-completion screen (Part 5) ----------------------------------
  function renderExerciseComplete(exId,result,daily){
    var pg=Daily.progress(daily);
    var nextId=Daily.nextUnfinished(daily,exId);
    var nextEx=nextId?Daily.findEx(daily,nextId):null;
    var dayDone=Daily.isDayComplete(daily);
    var adhocFlow=!!daily.adhoc;
    var title=adhocFlow?(daily.templateName||daily.session):'Today\'s workout';
    var finishLabel=adhocFlow?'Finish Workout':'Finish Today\'s Workout';
    var html='<div class="hero" style="text-align:center;padding-top:16px"><div class="badge" style="background:rgba(61,220,151,.15);color:var(--good);margin-bottom:8px">Exercise Complete</div>'+
      '<h1>'+esc(result.name)+' completed</h1></div>'+
      '<div class="card"><div class="dd-kv"><span>Planned</span><b>'+esc(result.plannedText||'—')+'</b></div>'+
      '<div class="dd-kv"><span>Actual</span><b>'+esc(result.actualText||'—')+'</b></div>'+
      (result.difficulty?'<div class="dd-kv"><span>Difficulty</span><b>'+esc(cap(result.difficulty))+'</b></div>':'')+
      (result.extraRounds?'<div class="dd-kv"><span>Extra rounds</span><b>+'+result.extraRounds+'</b></div>':'')+
      (result.holdActuals?
        '<div class="dd-kv"><span>Best hold</span><b>'+result.bestSeconds+' sec</b></div>'+
        '<div class="dd-kv"><span>Total hold time</span><b>'+result.totalHoldSec+' sec</b></div>'+
        '<div class="dd-kv"><span>Completed</span><b>'+result.completedHolds+' of '+result.plannedHolds+' holds</b></div>'
        :result.plannedSequence?
        '<div class="dd-kv"><span>Planned reps</span><b>'+result.plannedActualReps+' of '+result.plannedTotalReps+'</b></div>'+
        (result.extraBackoffSets?'<div class="dd-kv"><span>Extra</span><b>'+result.extraBackoffSets+' back-off set'+(result.extraBackoffSets>1?'s':'')+'</b></div>':'')+
        (result.extraPyramidSets?'<div class="dd-kv"><span>Extra</span><b>+'+result.extraPyramidSets+' set'+(result.extraPyramidSets>1?'s':'')+' from an additional pyramid</b></div>':'')
        :(result.bestReps?'<div class="dd-kv"><span>Best set</span><b>'+result.bestReps+' reps</b></div>':''))+
      '</div>'+
      '<div class="card tight"><div class="between"><div class="section" style="margin:0">'+esc(title)+'</div>'+
      '<b>'+pg.done+' of '+pg.total+' exercises</b></div><div class="prog"><i style="width:'+(pg.total?Math.round(pg.done/pg.total*100):0)+'%"></i></div>'+
      (nextEx?'<div class="muted small sp">Next: <b>'+esc(nextEx.name)+'</b></div>':'')+'</div>'+
      (nextEx?'<button class="btn primary" data-continue="'+esc(nextId)+'">Continue to '+esc(nextEx.name)+'</button>':'')+
      (dayDone?'<button class="btn '+(nextEx?'ghost':'primary')+'" data-finishday>'+finishLabel+'</button>':'<button class="btn ghost" data-finishnow>Finish for Now</button>')+
      '<button class="btn ghost" data-today>Return to Today</button>';
    window.scrollTo(0,0); app.innerHTML=''; app.appendChild(h('<div class="scr">'+html+'</div>'));
    on('[data-continue]','click',function(e){ startExercise(e.currentTarget.dataset.continue); });
    on('[data-finishday]','click',function(){ if(adhocFlow) renderAdhocComplete(); else finishDay(); });
    on('[data-finishnow]','click',function(){ if(adhocFlow) pauseAdhoc(); setScreen('today'); });
    on('[data-today]','click',function(){ if(adhocFlow) pauseAdhoc(); setScreen('today'); });
  }
  // Persist the whole daily workout as ONE history session and clear it.
  function finishDay(){
    var daily=dailyForToday();
    var exs=daily.exercises.filter(function(e){return e.state==='completed';}).map(function(e){ var r=e.result||{}; r.exId=e.exId; r.name=e.name; r.state='completed'; return r; });
    if(exs.length){
      var totalPull=0; exs.forEach(function(r){ if(r.type==='ladder'||r.type==='pyramid') totalPull+=(r.actualReps||0); });
      var session={id:daily.id, kind:'daily', date:new Date().toISOString(), weekday:daily.weekday, dayKey:daily.dayKey,
        session:daily.session, worldId:UI.worldId, status:'completed', exercises:exs, totalPullReps:totalPull, adaptations:daily.adaptations};
      var sessions=Store.getSessions(); var i=sessions.map(function(s){return s.id;}).indexOf(daily.id);
      if(i>=0) sessions[i]=session; else sessions.push(session);
      Store.setSessions(sessions);
    }
    daily.status='completed'; saveDaily(daily);
    toast('Daily workout saved to your history.');
    setScreen('today');
  }
  function skipExercise(exId){
    var daily=activeDaily(); var e=Daily.findEx(daily,exId); if(!e) return;
    e.state='skipped'; persistDaily(daily); if(daily.adhoc) renderAdhocRunner(); else renderToday();
  }
  function redoExercise(exId){
    if(!confirm('Redo '+ (Week.EX[exId]?Week.EX[exId].name:exId) +'? This starts a fresh attempt.')) return;
    function begin(){
      var daily=activeDaily(); var e=Daily.findEx(daily,exId); if(e){ e.state='not_started'; e.result=null; persistDaily(daily); }
      startExercise(exId,{redo:true,confirmedVariant:true});
    }
    // A fresh attempt may be a different variant, and the completed row no
    // longer shows which one it was. Ask BEFORE resetting the item, so
    // cancelling the question leaves the finished result exactly as it was.
    if(Week.variantsOf(exId)) openVariantSheet(exId,begin); else begin();
  }
  function openExResult(exId){
    var daily=activeDaily(); var e=Daily.findEx(daily,exId); if(!e||!e.result){ toast('No result yet.'); return; }
    var r=e.result;
    var body='<div class="grip"></div><div class="between"><h2>'+esc(r.name||exId)+'</h2><span class="badge" style="background:rgba(61,220,151,.15);color:var(--good)">Completed</span></div>'+
      '<div class="dd-kv"><span>Planned</span><b>'+esc(r.plannedText||'—')+'</b></div>'+
      '<div class="dd-kv"><span>Actual</span><b>'+esc(r.actualText||'—')+'</b></div>'+
      (r.difficulty?'<div class="dd-kv"><span>Difficulty</span><b>'+esc(cap(r.difficulty))+'</b></div>':'')+
      '<button class="btn ghost" data-redo="'+esc(exId)+'">Redo Exercise</button>'+
      '<button class="btn ghost" data-close>Close</button>';
    showSheet(body,function(sheet){
      on('[data-redo]','click',function(ev){ closeSheet(); redoExercise(ev.currentTarget.dataset.redo); },sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }
  function renderDailySummary(){
    var daily=dailyForToday();
    var html='<div class="hero" style="text-align:center;padding-top:20px"><div class="badge" style="background:rgba(61,220,151,.15);color:var(--good);margin-bottom:8px">All Required Done</div><h1>Nice Work!</h1></div>'+
      '<div class="card"><div class="section" style="margin-top:0">'+esc(daily.session)+'</div>'+
      daily.exercises.filter(function(e){return e.state==='completed';}).map(function(e){return '<div class="crit done"><span class="ck">'+ICON.check+'</span><span>'+esc(e.name)+'</span></div>';}).join('')+'</div>'+
      '<button class="btn primary" data-finishday>Finish &amp; Save Today\'s Workout</button>'+
      '<button class="btn ghost" data-today>Return to Today</button>';
    window.scrollTo(0,0); app.innerHTML=''; app.appendChild(h('<div class="scr">'+html+'</div>'));
    on('[data-finishday]','click',finishDay);
    on('[data-today]','click',function(){setScreen('today');});
  }

  // ======= AD-HOC WORKOUTS ("Start Any Workout" / "Start One Exercise") =======
  // The weekly plan guides; it never restricts. An ad-hoc workout is a queue that
  // runs through the SAME runner/completion/resume code as the scheduled daily,
  // then is classified (Extra / Applied to plan / Test) before it is saved.

  function pauseAdhoc(){ var a=getAdhoc(); if(a){ a.status='paused'; saveAdhoc(a); } }
  function resumeAdhoc(){ var a=getAdhoc(); if(!a) return; a.status='in_progress'; saveAdhoc(a);
    if(a.activeExId){ var e=Daily.findEx(a,a.activeExId); if(e&&e.state==='in_progress'){ startExercise(a.activeExId); return; } }
    var next=Daily.firstUnfinishedRequired(a); if(next){ startExercise(next); return; } renderAdhocComplete(); }
  function discardAdhoc(){ if(!confirm('Discard this unplanned workout? Nothing will be saved.')) return; clearAdhoc(); toast('Extra workout discarded.'); setScreen('today'); }

  // Executable exercises the user can pick from the library (those with a runner).
  function libraryExercises(){
    return Object.keys(Week.EX).filter(function(id){ return Week.EX[id].block; })
      .map(function(id){ return {exId:id, name:Week.EX[id].name, priority:Week.EX[id].priority, role:Week.EX[id].role, scheme:Week.EX[id].block.scheme}; });
  }
  // Familiar / saved workouts — only things that actually exist in the app.
  function familiarWorkouts(){
    return [
      {label:'Pull-Up Ladder', items:[{exId:'pullup_ladder'}]},
      {label:'Pull-Up Pyramid', items:[{exId:'pullup_pyramid'}]},
      {label:'Light Pull-Up Practice', items:[{exId:'light_pullups'}]},
      {label:'Pull-Up Max Test', test:true, items:[{exId:'pullup_ladder', name:'Pull-Up Max Test', block:{scheme:'amrap',label:'Pull-Up Max Test',exId:'pullup',sets:1,reps:0,amrap:true}}]},
      {label:'Pistol Squat Practice', items:[{exId:'pistol'}]},
      {label:'Core / Toes-to-Bar', items:[{exId:'t2b'}]},
      {label:'Holds', items:[{exId:'deadhang'}]},
      {label:'Muscle-Up Skill Practice', items:[{exId:'transition_drill'}]},
      {label:'Climbing Session', climbing:'b_project'},
      {label:'Group Workout Log', group:true}
    ];
  }

  // Which of these chosen exercises overlap Today's plan (included & runnable)?
  function planExerciseIds(){
    var d=dailyForToday(); var out={};
    d.exercises.forEach(function(e){ if(e.included&&e.runner!=='none'&&!e.removed&&!e.replaced) out[e.exId]=true; });
    return out;
  }
  function overlapWith(items){ var plan=planExerciseIds(); return items.filter(function(it){ return plan[it.exId]; }).map(function(it){ return it.exId; }); }

  // ---- Start Any Workout: the chooser ---------------------------------------
  function openWorkoutChooser(){
    UI.screen='chooser';
    var fam=familiarWorkouts().map(function(w,i){
      return '<button class="chooser-row" data-fam="'+i+'"><span class="cr-name">'+esc(w.label)+'</span>'+(w.test?'<span class="hist-badge">Test</span>':'')+'<span class="sr-arrow">&rsaquo;</span></button>';
    }).join('');
    var tmpls=getTemplates();
    var saved=tmpls.length?tmpls.map(function(t){
      return '<button class="chooser-row" data-tmpl="'+esc(t.id)+'"><span class="cr-name">'+esc(t.name)+'</span><span class="muted small">'+(t.blocks?t.blocks.length:0)+' ex</span><span class="sr-arrow">&rsaquo;</span></button>';
    }).join(''):'<p class="muted small">No saved workouts yet — build one below.</p>';
    var html='<div class="wk-top"><div class="between"><button class="link" data-back>&lsaquo; Today</button><b>Start Any Workout</b><span style="width:52px"></span></div></div>'+
      '<div class="section" style="margin-top:8px">Saved &amp; Familiar Workouts</div><div class="chooser-list">'+fam+'</div>'+
      '<div class="section">Your Saved Workouts</div><div class="chooser-list">'+saved+'</div>'+
      '<div class="section">Build a Custom Workout</div><div class="card tight"><p class="muted small">Pick exercises from the library, set the order and prescriptions, then start or save it as a reusable workout.</p>'+
      '<button class="btn primary" data-build>Build a Custom Workout</button></div>'+
      '<button class="btn ghost" data-manage>Manage Saved Workouts</button>';
    var wrap=shell(html,'today');
    on('[data-back]','click',function(){ setScreen('today'); },wrap);
    on('[data-fam]','click',function(e){ chooseFamiliar(+e.currentTarget.dataset.fam); },wrap);
    on('[data-tmpl]','click',function(e){ startSavedTemplate(e.currentTarget.dataset.tmpl); },wrap);
    on('[data-build]','click',function(){ openCustomBuilder(); },wrap);
    on('[data-manage]','click',function(){ openTemplateManager(); },wrap);
  }
  function chooseFamiliar(i){
    var w=familiarWorkouts()[i]; if(!w) return;
    if(w.group){ setScreen('today'); openDayDetail(3); toast('Log a group workout from any group day.'); return; }
    if(w.climbing){ classifyThenStart(w, {climbing:w.climbing, session:w.label}); return; }
    classifyThenStart(w, {items:w.items, session:w.label, test:!!w.test});
  }
  function startSavedTemplate(id){
    var t=getTemplates().filter(function(x){return x.id===id;})[0]; if(!t) return;
    var items=(t.blocks||[]).map(function(b){ return {exId:b.exId, block:clone(b.block||b)}; });
    classifyThenStart({items:items}, {items:items, session:t.name, templateName:t.name});
  }

  // ---- Start One Exercise: the library picker -------------------------------
  function openExercisePicker(){
    UI.screen='onepick';
    var rows=libraryExercises().map(function(x){
      return '<button class="chooser-row" data-pick="'+esc(x.exId)+'"><span class="cr-name">'+esc(x.name)+'</span>'+prioPill(x.priority)+'<span class="muted small">'+esc(schemeLabel(x.scheme))+'</span><span class="sr-arrow">&rsaquo;</span></button>';
    }).join('');
    var html='<div class="wk-top"><div class="between"><button class="link" data-back>&lsaquo; Today</button><b>Start One Exercise</b><span style="width:52px"></span></div></div>'+
      '<p class="muted small" style="margin:8px 2px">Choose any exercise to configure and start it now.</p>'+
      '<div class="chooser-list">'+rows+'</div>';
    var wrap=shell(html,'today');
    on('[data-back]','click',function(){ setScreen('today'); },wrap);
    on('[data-pick]','click',function(e){ var id=e.currentTarget.dataset.pick; classifyThenStart({items:[{exId:id}]}, {items:[{exId:id}], session:Week.EX[id].name}); },wrap);
  }
  function schemeLabel(s){ return ({ladder:'Ladder',pyramid:'Pyramid',hold:'Timed hold',amrap:'Max reps',sets:'Sets & reps'})[s]||'Sets'; }

  // ---- overlap classification (Part 4) --------------------------------------
  // Decide how an ad-hoc workout should count BEFORE it starts. No overlap → it
  // is simply an Extra Workout. Overlap → ask the user.
  function classifyThenStart(w, opts){
    opts=opts||{};
    if(opts.climbing){ startClimbing(Data.templates[opts.climbing]); return; }
    var items=opts.items||[];
    if(opts.test){ startAdhoc(items, {classification:'test', session:opts.session, templateName:opts.templateName, reason:'Started as a Max Test — excluded from progress.'}); return; }
    var overlap=overlapWith(items);
    if(!overlap.length){ startAdhoc(items, {classification:'extra', session:opts.session, templateName:opts.templateName, reason:'No overlap with today’s plan.'}); return; }
    var names=overlap.map(function(id){return Week.EX[id]?Week.EX[id].name:id;}).join(', ');
    var body='<div class="grip"></div><h2>How should this workout count?</h2>'+
      '<p class="muted small">It overlaps today’s plan: <b>'+esc(names)+'</b>.</p>'+
      '<button class="btn primary" data-cl="apply">Complete the matching exercises in Today’s Plan</button>'+
      '<button class="btn" data-cl="extra">Record as an extra workout</button>'+
      '<button class="btn ghost" data-cl="test">Test only — exclude from progress</button>'+
      '<button class="btn ghost" data-close>Cancel</button>';
    showSheet(body,function(sheet){
      on('[data-cl]','click',function(e){ var c=e.currentTarget.dataset.cl; closeSheet();
        var reason=c==='apply'?('Applied to today’s plan: '+names+'.'):c==='test'?'Marked as a test — excluded from progress.':'Kept as an extra workout despite overlapping the plan.';
        startAdhoc(items, {classification:c, session:opts.session, templateName:opts.templateName, appliedDay:todayDayId(), reason:reason}); },sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }

  // ---- start / run an ad-hoc workout ----------------------------------------
  function startAdhoc(items, opts){
    opts=opts||{};
    var d=Daily.makeAdhocDaily(items, {classification:opts.classification, session:opts.session||'Custom Workout',
      templateName:opts.templateName, appliedDay:opts.appliedDay});
    d.classReason=opts.reason||''; d.status='in_progress';
    saveAdhoc(d);
    var next=Daily.firstUnfinishedRequired(d)||(d.exercises[0]&&d.exercises[0].exId);
    if(next){ startExercise(next); } else renderAdhocRunner();
  }
  // The ad-hoc queue screen (mirrors Today's queue but for the ad-hoc workout).
  function renderAdhocRunner(){
    var d=getAdhoc(); if(!d){ setScreen('today'); return; }
    d.status='in_progress'; saveAdhoc(d);
    var pg=Daily.progress(d);
    var clsName={extra:'Extra Workout',apply:'Counts toward Today’s Plan',test:'Test — excluded'}[d.classification]||'Extra Workout';
    var html='<div class="wk-top"><div class="between"><button class="link" data-back>&lsaquo; Today</button><b>'+esc(d.templateName||d.session)+'</b><span class="muted small">'+pg.done+'/'+pg.total+'</span></div></div>'+
      '<div class="rec sched"><div class="kick">Unplanned workout</div><div class="name">'+esc(d.templateName||d.session)+'</div>'+
      '<div class="badge" style="background:rgba(122,162,247,.18);color:#a9c0ff;margin:2px 0 6px">'+esc(clsName)+'</div>'+
      (d.classReason?'<div class="muted small">'+esc(d.classReason)+'</div>':'')+
      '<div class="queue">'+queueHtml(d)+'</div>'+
      '<button class="btn primary" data-finishadhoc>Finish Workout</button>'+
      '<button class="btn ghost sm" data-discard>Discard Workout</button></div>';
    var wrap=shell(html,'today');
    on('[data-back]','click',function(){ pauseAdhoc(); setScreen('today'); },wrap);
    on('[data-finishadhoc]','click',renderAdhocComplete,wrap);
    on('[data-discard]','click',discardAdhoc,wrap);
    wireQueue(wrap);
  }
  // Shared wiring for a queue rendered by queueHtml (scheduled or ad-hoc).
  function wireQueue(wrap){
    // These rows show which variant is remembered, so starting from one may reuse it.
    on('[data-exstart]','click',function(e){ startExercise(e.currentTarget.dataset.exstart,{variantSeen:true}); },wrap);
    on('[data-exvariant]','click',function(e){ openVariantSheet(e.currentTarget.dataset.exvariant,function(){ renderAdhocRunner(); }); },wrap);
    on('[data-exview]','click',function(e){ openExResult(e.currentTarget.dataset.exview); },wrap);
    on('[data-exredo]','click',function(e){ redoExercise(e.currentTarget.dataset.exredo); },wrap);
    on('[data-exskip]','click',function(e){ skipExercise(e.currentTarget.dataset.exskip); },wrap);
    on('[data-exmeta]','click',function(e){ openExMetaSheet(e.currentTarget.dataset.exmeta); },wrap);
  }

  // ---- ad-hoc completion + classification (Part 6) --------------------------
  function renderAdhocComplete(){
    var d=getAdhoc(); if(!d){ setScreen('today'); return; }
    var done=d.exercises.filter(function(e){return e.state==='completed';});
    var totalPull=0; done.forEach(function(e){ var r=e.result||{}; if(r.type==='ladder'||r.type==='pyramid') totalPull+=(r.actualReps||0); });
    var overlap=overlapWith(d.exercises.map(function(e){return {exId:e.exId};}));
    var cls=d.classification;
    function opt(v,label){ return '<button class="btn '+(cls===v?'primary':'ghost')+' sm" data-setcls="'+v+'">'+label+'</button>'; }
    var loadNote=cls==='test'?'This workout is excluded from load and Progress.':
      'Contributes to this week’s totals, pull volume and the Weekly Coach.';
    var html='<div class="hero" style="text-align:center;padding-top:16px"><div class="badge" style="background:rgba(61,220,151,.15);color:var(--good);margin-bottom:8px">Workout Complete</div><h1>'+esc(d.templateName||d.session)+'</h1></div>'+
      '<div class="card"><div class="section" style="margin-top:0">Result</div>'+
      done.map(function(e){var r=e.result||{};return '<div class="dd-kv"><span>'+esc(e.name)+'</span><b>'+esc(r.actualText||'done')+'</b></div>';}).join('')+
      (totalPull?'<div class="dd-kv"><span>Total pull-up reps</span><b>'+totalPull+'</b></div>':'')+
      '</div>'+
      '<div class="card tight"><div class="section" style="margin-top:0">How should this count?</div>'+
      '<div class="cls-opts">'+opt('extra','Extra Workout')+(overlap.length?opt('apply','Apply to Today’s Plan'):'')+opt('test','Test / Exclude')+'</div>'+
      '<div class="muted small sp">'+esc(loadNote)+'</div></div>'+
      '<button class="btn primary" data-save>Save Workout</button>'+
      '<button class="btn ghost" data-savetmpl>Save as Reusable Template</button>'+
      '<button class="btn ghost" data-discard>Delete</button>';
    window.scrollTo(0,0); app.innerHTML=''; app.appendChild(h('<div class="scr">'+html+'</div>'));
    on('[data-setcls]','click',function(e){ var a=getAdhoc(); a.classification=e.currentTarget.dataset.setcls; saveAdhoc(a); renderAdhocComplete(); });
    on('[data-save]','click',function(){ finishAdhocWorkout(getAdhoc().classification); });
    on('[data-savetmpl]','click',function(){ saveCurrentAsTemplate(); });
    on('[data-discard]','click',discardAdhoc);
  }

  // Persist the finished ad-hoc workout under its classification, applying to the
  // plan or recording an extra/test session — never both (no double count).
  function finishAdhocWorkout(classification){
    var d=getAdhoc(); if(!d) return setScreen('today');
    var done=d.exercises.filter(function(e){return e.state==='completed';});
    var sessions=Store.getSessions();
    if(classification==='apply'){
      var plan=dailyForToday(); var planIds={}; plan.exercises.forEach(function(e){planIds[e.exId]=e;});
      var matched=[], extra=[];
      done.forEach(function(e){ var pe=planIds[e.exId]; if(pe&&pe.included&&!pe.removed&&!pe.replaced){ pe.state='completed'; pe.result=e.result; matched.push(e.name); } else extra.push(e); });
      saveDaily(plan);
      if(extra.length) recordAdhocSession(sessions, d, extra, 'extra', 'Extra exercises alongside a plan-applied workout.');
      Store.setSessions(sessions);
      toast(matched.length?('Applied to today’s plan: '+matched.join(', ')+'.'):'Saved.');
    } else {
      recordAdhocSession(sessions, d, done, classification, d.classReason);
      Store.setSessions(sessions);
      toast(classification==='test'?'Saved as a test (excluded from progress).':'Extra workout saved to your history.');
    }
    recomputeBenchFromSessions();
    clearAdhoc();
    setScreen('today');
  }
  function recordAdhocSession(sessions, d, exs, classification, reason){
    var results=exs.map(function(e){ var r=e.result||{}; r.exId=e.exId; r.name=e.name; r.state='completed'; return r; });
    var totalPull=0; results.forEach(function(r){ if(r.type==='ladder'||r.type==='pyramid') totalPull+=(r.actualReps||0); });
    var session={ id:d.id+'_'+classification, kind:'daily', origin:'adhoc', classification:classification,
      excluded:classification==='test', assessment:false, date:new Date().toISOString(), weekday:todayDayId(),
      dayKey:'adhoc', session:(d.templateName||(classification==='test'?'Test Workout':'Extra Workout')),
      worldId:UI.worldId, status:'completed', exercises:results, totalPullReps:totalPull, classReason:reason||'', adaptations:[] };
    var i=sessions.map(function(s){return s.id;}).indexOf(session.id);
    if(i>=0) sessions[i]=session; else sessions.push(session);
  }

  // ---- saved templates ------------------------------------------------------
  function currentAdhocBlocks(){
    var d=getAdhoc(); if(!d) return [];
    return d.exercises.map(function(e){ var b=e.block?clone(e.block):clone((Week.EX[e.exId]||{}).block||{}); return {exId:e.exId, name:e.name, block:b}; });
  }
  function saveCurrentAsTemplate(){
    var name=prompt('Name this workout template:', getAdhoc().templateName||'My Workout'); if(!name) return;
    saveTemplate(name, currentAdhocBlocks());
    var a=getAdhoc(); a.templateName=name; saveAdhoc(a);
    toast('Saved "'+name+'" to your workouts.'); renderAdhocComplete();
  }
  function saveTemplate(name, blocks){
    var tmpls=getTemplates();
    tmpls.push({ id:'tmpl_'+Date.now(), name:name, blocks:blocks, createdAt:new Date().toISOString() });
    saveTemplates(tmpls);
  }
  function openTemplateManager(){
    UI.screen='tmplmgr';
    var tmpls=getTemplates();
    var rows=tmpls.length?tmpls.map(function(t){
      return '<div class="tmpl-row"><div class="between"><b>'+esc(t.name)+'</b><span class="muted small">'+(t.blocks?t.blocks.length:0)+' exercises</span></div>'+
        '<div class="tmpl-acts"><button class="link" data-tstart="'+esc(t.id)+'">Start</button>'+
        '<button class="link" data-tdup="'+esc(t.id)+'">Duplicate</button>'+
        '<button class="link" data-tren="'+esc(t.id)+'">Rename</button>'+
        '<button class="link danger" data-tdel="'+esc(t.id)+'">Delete</button></div></div>';
    }).join(''):'<p class="muted small">No saved workouts yet.</p>';
    var html='<div class="wk-top"><div class="between"><button class="link" data-back>&lsaquo; Back</button><b>Saved Workouts</b><span style="width:52px"></span></div></div>'+
      '<p class="muted small" style="margin:8px 2px">Your saved workouts stay separate from the weekly plan. Assign one to a day in Edit Plan if you want it scheduled.</p>'+
      '<div class="tmpl-list">'+rows+'</div>';
    var wrap=shell(html,'today');
    on('[data-back]','click',openWorkoutChooser,wrap);
    on('[data-tstart]','click',function(e){ startSavedTemplate(e.currentTarget.dataset.tstart); },wrap);
    on('[data-tdup]','click',function(e){ var t=getTemplates().filter(function(x){return x.id===e.currentTarget.dataset.tdup;})[0]; if(t){ saveTemplate(t.name+' (copy)', clone(t.blocks)); openTemplateManager(); } },wrap);
    on('[data-tren]','click',function(e){ var id=e.currentTarget.dataset.tren; var t=getTemplates().filter(function(x){return x.id===id;})[0]; if(!t)return; var n=prompt('Rename workout:',t.name); if(n){ var all=getTemplates(); all.forEach(function(x){if(x.id===id)x.name=n;}); saveTemplates(all); openTemplateManager(); } },wrap);
    on('[data-tdel]','click',function(e){ var id=e.currentTarget.dataset.tdel; if(!confirm('Delete this saved workout?'))return; saveTemplates(getTemplates().filter(function(x){return x.id!==id;})); openTemplateManager(); },wrap);
  }

  // ---- custom workout builder (tap-based, no drag & drop) --------------------
  var builder=null;
  function openCustomBuilder(){
    if(!builder) builder={ items:[] };
    UI.screen='builder';
    renderCustomBuilder();
  }
  function renderCustomBuilder(){
    var items=builder.items;
    var list=items.length?items.map(function(it,i){
      var m=Week.EX[it.exId]||{};
      return '<div class="bld-row"><div class="between"><b>'+(i+1)+'. '+esc(m.name||it.exId)+'</b>'+
        '<div class="bld-move"><button class="link" data-up="'+i+'" '+(i===0?'disabled':'')+'>&uarr;</button>'+
        '<button class="link" data-down="'+i+'" '+(i===items.length-1?'disabled':'')+'>&darr;</button>'+
        '<button class="link" data-rm="'+i+'">Remove</button></div></div>'+
        '<div class="muted small">'+esc(blockText(it.block))+' &middot; <button class="link" data-edit="'+i+'">Edit</button></div></div>';
    }).join(''):'<p class="muted small">No exercises yet — add some below.</p>';
    var lib=libraryExercises().map(function(x){ return '<button class="chip-add" data-add="'+esc(x.exId)+'">+ '+esc(x.name)+'</button>'; }).join('');
    var html='<div class="wk-top"><div class="between"><button class="link" data-back>&lsaquo; Chooser</button><b>Build a Workout</b><span style="width:52px"></span></div></div>'+
      '<div class="section" style="margin-top:8px">Your queue</div><div class="bld-list">'+list+'</div>'+
      '<div class="section">Add from the library</div><div class="chip-wrap">'+lib+'</div>'+
      (items.length?'<button class="btn primary" data-start>Start Workout</button>'+
        '<button class="btn ghost" data-savetmpl>Save as Template</button>':'')+
      '<button class="btn ghost sm" data-clear>Clear</button>';
    var wrap=shell(html,'today');
    on('[data-back]','click',openWorkoutChooser,wrap);
    on('[data-add]','click',function(e){ var id=e.currentTarget.dataset.add; builder.items.push({exId:id, block:clone(Week.EX[id].block)}); renderCustomBuilder(); },wrap);
    on('[data-rm]','click',function(e){ builder.items.splice(+e.currentTarget.dataset.rm,1); renderCustomBuilder(); },wrap);
    on('[data-up]','click',function(e){ var i=+e.currentTarget.dataset.up; if(i>0){ var t=builder.items[i-1]; builder.items[i-1]=builder.items[i]; builder.items[i]=t; } renderCustomBuilder(); },wrap);
    on('[data-down]','click',function(e){ var i=+e.currentTarget.dataset.down; if(i<builder.items.length-1){ var t=builder.items[i+1]; builder.items[i+1]=builder.items[i]; builder.items[i]=t; } renderCustomBuilder(); },wrap);
    on('[data-edit]','click',function(e){ editBuilderBlock(+e.currentTarget.dataset.edit); },wrap);
    on('[data-clear]','click',function(){ builder.items=[]; renderCustomBuilder(); },wrap);
    on('[data-start]','click',function(){ var items=clone(builder.items); classifyThenStart({items:items}, {items:items, session:'Custom Workout'}); },wrap);
    on('[data-savetmpl]','click',function(){ var n=prompt('Name this workout template:','My Workout'); if(n){ saveTemplate(n, builder.items.map(function(it){return {exId:it.exId,name:(Week.EX[it.exId]||{}).name,block:clone(it.block)};})); toast('Saved "'+n+'".'); } },wrap);
  }
  function blockText(b){ if(!b) return '';
    if(b.scheme==='ladder') return Settings.stepsText(b.steps||[1,2,3])+' × '+b.rounds+' rounds';
    if(b.scheme==='pyramid') return 'Pyramid '+Duration.pyramidStartReps(b)+'→1';
    if(b.scheme==='hold') return b.sets+' × '+b.seconds+'s hold';
    if(b.scheme==='amrap') return 'Max reps';
    return b.sets+' × '+b.reps+(Week.EX[b.exId]&&Week.EX[b.exId].unilateral?' each side':' reps');
  }
  // Tap-based prescription editor (sets/reps/rounds/hold seconds/rest).
  function editBuilderBlock(i){
    var it=builder.items[i]; if(!it) return; var b=it.block;
    if(b.scheme==='hold'&&b.restSecs==null) b.restSecs=60; // sensible default so the field is editable
    if(b.scheme==='pyramid'){ if(b.startReps==null) b.startReps=Duration.pyramidStartReps(b); if(b.restSecs==null) b.restSecs=90; }
    function step(field,label,min,max,unit){ if(b[field]==null) return '';
      return '<div class="ed-line"><span>'+label+'</span><div class="ep-target"><button data-dec="'+field+'">&minus;</button><b class="edv" data-f="'+field+'">'+b[field]+(unit||'')+'</b><button data-inc="'+field+'">+</button></div></div>'; }
    var fields=b.scheme==='ladder'?[['rounds','Rounds',1,10,'']]
      :b.scheme==='hold'?[['sets','Sets',1,8,''],['seconds','Seconds',5,120,'s'],['restSecs','Rest',10,300,'s']]
      :b.scheme==='pyramid'?[['startReps','Starting reps',1,20,''],['restSecs','Rest',10,300,'s']]
      :b.scheme==='amrap'?[]
      :[['sets','Sets',1,10,''],['reps','Reps',1,30,'']];
    var body='<div class="grip"></div><h2>'+esc(Week.EX[it.exId].name)+'</h2>'+
      (fields.length?fields.map(function(f){return step(f[0],f[1],f[2],f[3],f[4]);}).join(''):'<p class="muted small">This exercise has a fixed structure.</p>')+
      '<button class="btn primary" data-done>Done</button>';
    showSheet(body,function(sheet){
      fields.forEach(function(f){
        on('[data-dec="'+f[0]+'"]','click',function(){ b[f[0]]=Math.max(f[2],(b[f[0]]||f[2])-1); refresh(f[0],f[4]); },sheet);
        on('[data-inc="'+f[0]+'"]','click',function(){ b[f[0]]=Math.min(f[3],(b[f[0]]||f[2])+1); refresh(f[0],f[4]); },sheet);
      });
      function refresh(field,unit){ var el=sheet.querySelector('.edv[data-f="'+field+'"]'); if(el) el.textContent=b[field]+(unit||''); }
      on('[data-done]','click',function(){ closeSheet(); renderCustomBuilder(); },sheet);
    });
  }

  // ---- exercise-metadata sheet (one canonical record, Part 11) --------------
  function openExMetaSheet(exId){
    var m=Week.EX[exId]; if(!m){ if(Data.exercises[exId]) return openExerciseSheet(exId); return; }
    var plan=getPlan(); var req=(plan.requirements&&plan.requirements[exId])||{};
    var goals=m.goals.map(function(g){return Week.GOALS[g]?Week.GOALS[g].name:g;});
    var skills=m.skills.map(function(s){return Week.SKILLS[s]?Week.SKILLS[s].name:s;});
    var assignedDays=(req.days||[]).map(function(id){return Week.DAYS_BY_ID[id];}).filter(Boolean);
    var body='<div class="grip"></div>'+
      '<div class="between"><h2>'+esc(m.name)+'</h2>'+prioPill(m.priority)+'</div>'+
      '<div class="muted small" style="margin-bottom:8px">'+esc(m.role)+(req.status?' &middot; '+esc(cap(req.status)):'')+'</div>'+
      (m.detail?'<p class="muted small" style="margin-bottom:8px">'+esc(m.detail)+'</p>':'')+
      (goals.length?'<div class="dd-kv"><span>Goals</span><b>'+esc(goals.join(', '))+'</b></div>':'')+
      (skills.length?'<div class="dd-kv"><span>Skills</span><b>'+esc(skills.join(', '))+'</b></div>':'')+
      '<div class="dd-kv"><span>Weekly target</span><b>'+(req.target!=null?req.target:1)+'× / week</b></div>'+
      (req.recTarget!=null?'<div class="dd-kv"><span>Recommended</span><b>'+req.recTarget+'× — '+esc((req.recDays||[]).map(function(d){return DOW[d];}).join(', ')||'—')+'</b></div>':'')+
      (m.variations&&m.variations.length?'<div class="section">Variations</div><p class="muted small">'+m.variations.map(esc).join(' &middot; ')+'<br><span class="tiny">Choose the variation that matches your equipment.</span></p>':'')+
      '<div class="section">In your weekly plan</div>'+
      (assignedDays.length?assignedDays.map(function(d){var why=m.why&&m.why[d.key]?m.why[d.key]:'';return '<div class="dd-ex"><div class="dd-ex-h"><b>'+esc(d.label)+'</b><span class="muted small">'+esc(d.session)+'</span></div>'+(why?'<div class="muted small">'+esc(why)+'</div>':'')+'</div>';}).join(''):'<p class="muted small">Not currently assigned to a day.</p>')+
      (m.overlaps&&m.overlaps.length?'<div class="section">Overlaps</div><p class="muted small">'+m.overlaps.map(esc).join(' ')+'</p>':'')+
      (m.sub&&m.sub.length?'<div class="section">Substitutions</div><p class="muted small">'+m.sub.map(function(s){return esc(Week.EX[s]?Week.EX[s].name:s);}).join(', ')+'</p>':'')+
      (m.conditional?'<div class="section">Conditional rule</div><p class="muted small">'+esc(m.conditional)+'</p>':'')+
      (m.nodes&&m.nodes.length?'<div class="section">Skill map nodes</div><p class="muted small">'+m.nodes.map(function(id){return esc(Data.nodeIndex[id]?Data.nodeIndex[id].node.name:id);}).join(', ')+'</p>':'')+
      (m.exDetailId&&Data.exercises[m.exDetailId]?'<button class="btn ghost" data-exdetail="'+esc(m.exDetailId)+'">Full exercise details</button>':'')+
      '<button class="btn ghost" data-close>Close</button>';
    showSheet(body,function(sheet){
      on('[data-exdetail]','click',function(e){ closeSheet(); openExerciseSheet(e.currentTarget.dataset.exdetail); },sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }
  function cap(s){ return String(s||'').charAt(0).toUpperCase()+String(s||'').slice(1); }

  // The dominant scheduled-session card (Part 8 hierarchy).
  function scheduledCard(res,dominant){
    var day=res.day, schedLbl=dayLabelOf(res);
    var hasBase=(res.climbing&&res.climbTemplateId)||day.type==='group';
    var hasExec=!!(res.executable&&res.executable.length);
    // A day resolves into ONE Daily Workout Queue: its base session (climbing/
    // group), if any, plus every exercise the user has assigned to it —
    // climbing/group/rest are never mutually-exclusive execution modes that
    // gate out assigned exercises. Only a true rest day with nothing assigned
    // keeps the minimal recovery card.
    if(day.type==='rest'&&!hasExec){
      return '<div class="rec sched">'+
        '<div class="kick">Scheduled today</div><div class="name">Rest &amp; Recovery</div>'+
        '<div class="why">Saturday is a rest day by default — recovery is part of the plan.</div>'+
        (res.alternative?'<div class="muted small" style="margin-top:8px">'+esc(res.alternative.note)+'</div>':'')+
        '</div>';
    }
    var mainItem=res.items.filter(function(it){return it.included&&it.role===Week.ROLE.MAIN;})[0]||res.items.filter(function(it){return it.included;})[0];
    var why=mainItem&&mainItem.ex&&mainItem.ex.why?mainItem.ex.why[day.key]:'';
    var skillsTouched={};
    res.items.forEach(function(it){ if(it.included&&it.ex){ it.ex.skills.forEach(function(s){skillsTouched[s]=true;}); } });
    var skillTags=Object.keys(skillsTouched).map(function(s){var sk=Week.SKILLS[s];return sk?'<span class="tag'+(sk.active?' gold':'')+'">'+(sk.active?ICON.star+' ':'')+esc(sk.name)+'</span>':'';}).join('');
    var adaptHtml=res.adapted?
      '<div class="adapt-banner"><b>Adapted from your weekly plan</b>'+
      res.adaptations.map(function(a){return '<div class="adapt-cause">'+esc(a.cause)+'</div>';}).join('')+'</div>'
      // Nothing is shown when the session is simply the plan. An adaptation is
      // news; the absence of one is not, and saying so every day taught the
      // athlete to read past the line that matters.
      :'';
    var body, mainBtn, solo=null;
    if(hasBase||hasExec){
      var daily=dailyForToday(res);
      var pg=Daily.progress(daily);
      var restNote=daily.restWarning?'<div class="caution">'+esc(daily.restWarning)+'</div>':'';
      // The queue is the ONE place a scheduled exercise is named. It used to be
      // followed by "Adjust today's sets", which listed the same exercises again
      // with the same prescription — so a one-exercise day printed that exercise
      // twice and offered two different buttons to start it. Adjusting is a
      // secondary action now, not a permanent second copy of the prescription.
      solo=soloRunnable(daily);
      body=restNote+'<div class="queue">'+queueHtml(daily,solo)+'</div>';
      var started=daily.exercises.some(function(e){return e.state==='completed'||e.state==='in_progress'||e.state==='skipped';});
      var allReqDone=Daily.isDayComplete(daily);
      if(solo){
        // One exercise today, so the primary action IS that exercise. Sending
        // the athlete through "Review Today's Workout" to reach the only thing
        // on the card was a detour, and on a day whose single item is optional
        // the day already counts as complete, so that was the label they got.
        mainBtn='<button class="btn primary" data-exstart="'+esc(solo.exId)+'">'+
          esc((solo.state==='in_progress'?'Resume ':'Start ')+solo.name)+'</button>';
      } else {
        var label=allReqDone?'Review Today\'s Workout':(started?'Continue Daily Workout':'Start Daily Workout');
        // Keep the day's own quick action available too (unchanged handlers) —
        // both it and "Start/Continue Daily Workout" reach the same queue, since
        // the base session is simply the queue's first required item.
        var quickBtn=day.type==='group'
          ?'<button class="btn ghost sm" data-groupday="'+day.id+'">'+(res.status==='completed'?'Edit Group Workout Log':'Log Group Workout')+'</button>'
          :(res.climbing&&res.climbTemplateId?'<button class="btn ghost sm" data-start="'+esc(res.climbTemplateId)+'" data-day="'+day.id+'">Start Climbing Session</button>':'');
        mainBtn='<button class="btn primary" data-startday="'+day.id+'">'+label+'</button>'+
          (pg.requiredTotal?'<div class="muted small" style="text-align:center;margin-top:6px">'+pg.requiredDone+' of '+pg.requiredTotal+' required done'+(pg.total>pg.requiredTotal?' &middot; '+pg.done+'/'+pg.total+' total':'')+'</div>':'')+
          quickBtn;
      }
    } else {
      body='<div class="preview">'+planItemsHtml(res)+'</div>';
      mainBtn='<button class="btn" data-daydetail="'+day.id+'">View Session</button>';
    }
    // An open day stays an open day. When the description is DERIVED from what
    // the day happens to hold, repeating that content in the title both
    // contradicts the day type — "Open day · Dead Hang" — and says the same
    // thing as the queue directly below it. The day type alone is the honest
    // title. "Nothing assigned" is kept, because an empty day has no queue to
    // read instead.
    var titleSub=(schedLbl.derived&&(hasBase||hasExec))?'':schedLbl.sub;
    return '<div class="rec sched">'+
      '<div class="kick">Scheduled today</div>'+
      '<div class="name">'+esc(schedLbl.session)+(titleSub?' &middot; '+esc(titleSub):'')+'</div>'+
      // Duration and difficulty describe THE SESSION THE TEMPLATE PRESCRIBES.
      // On a day whose description is derived, the template is not what the
      // athlete is doing, so neither number is about them: an open day holding
      // one optional hold was showing "— High", the duration-less difficulty of
      // the archived climbing Project Session still attached to that weekday.
      (!schedLbl.derived&&res.templateId&&Data.templates[res.templateId]?'<div class="meta"><span>'+durationText(Data.templates[res.templateId])+'</span><span>'+esc(Data.templates[res.templateId].difficulty||'')+'</span></div>':'')+
      // No node name, no skill chips, no rationale prose in the main path. The
      // athlete came here to start training; "Primary contribution: First
      // Muscle-Up" is engine vocabulary, and the skill chips repeated the queue
      // immediately below. The reason is still available, one tap away.
      (why?'<div class="why"><button data-whytoday>Why this?</button><div class="why-body" hidden>'+esc(why)+'</div></div>':'')+
      adaptHtml+
      body+
      mainBtn+
      adjustActionHtml(res,hasBase||hasExec)+
      '</div>';
  }

  // ONE secondary way to change what today prescribes, replacing both the
  // duplicated "Adjust today's sets" list and the separate "Full day details"
  // button that sat beside it. Nothing new is built: a day with a ladder opens
  // the ladder editor that already existed here, and every other day opens the
  // day detail sheet that the Plan screen opens too.
  //
  // A day with nothing scheduled has no sets to adjust, and its primary button
  // is already that same day detail sheet — offering it twice under two names
  // is the duplication this pass exists to remove.
  function adjustActionHtml(res,hasContent){
    if(res.day.type==='rest'||!hasContent) return '';
    return ladderEditHtml(res)||('<button class="btn ghost sm" data-daydetail="'+res.day.id+'">Adjust</button>');
  }
  // A ladder is the one prescription the athlete can genuinely edit for today,
  // so that editor stays reachable from Today. The modified flag stays with it,
  // because a ladder changed for today is news rather than repetition.
  function ladderEditHtml(res){
    if(res.day.type==='group'||res.day.type==='rest'||!res.executable||!res.executable.length) return '';
    var rt=dayPrescription(res);
    if(!(rt.blocks||[]).some(function(b){return b.scheme==='ladder';})) return '';
    var modified=Settings.isModifiedForToday(Data.templates.mu_strength,settings(),todayEdits.mu_strength);
    return (modified?'<div class="modified-flag">&#9679; Ladder modified for today &middot; <button class="link" data-resettoday="mu_strength">Reset to default</button></div>':'')+
      '<button class="btn ghost sm" data-editwk="mu_strength">Edit sets</button>';
  }

  // The single runnable exercise of a one-exercise day, or null. A base session
  // (a climbing session, a group log) is never "the one exercise" — it carries
  // its own action — and a day whose only item is already finished or skipped
  // falls back to the ordinary review path.
  function soloRunnable(daily){
    var runnable=(daily.exercises||[]).filter(function(e){
      return e.included&&e.runner!=='none'&&!e.removed&&!e.replaced;
    });
    if(runnable.length!==1) return null;
    var e=runnable[0];
    if(e.kind==='base'||e.state==='completed'||e.state==='skipped') return null;
    return e;
  }
  // The daily exercise QUEUE (Part 4): every planned exercise with status,
  // prescription and its own Start / Resume / View+Redo / Skip actions.
  //
  // `solo` is the day's single runnable exercise when it has exactly one. The
  // card's primary button already starts that exercise by name, so the row does
  // not repeat the start button — two buttons for the one thing on the screen
  // is the "which do I press?" problem. Skip stays: it is a different action.
  function queueHtml(daily,solo){
    var n=0;
    return daily.exercises.map(function(e){
      var isSolo=!!(solo&&solo.exId===e.exId);
      var isBase=e.kind==='base';
      var runnable=e.included&&e.runner!=='none'&&!e.removed&&!e.replaced;
      if(runnable&&e.state!=='skipped') n++;
      var num=(runnable&&e.state!=='skipped')?(isBase?'&#9733;':n):'&ndash;';
      var chip=e.state==='completed'?'<span class="status-chip sc-required">Completed</span>'
        :e.state==='in_progress'?'<span class="status-chip sc-conditional">In Progress</span>'
        :e.state==='skipped'?'<span class="status-chip sc-skipped">Skipped</span>'
        :statusChip(e.statusLabel);
      var presc=isBase?(e.baseType==='climbing'?'Climbing session':'Log actual movements performed')
        :(runnable?exPrescriptionText(e.exId):'');
      var actions='';
      if(!runnable){ actions='<div class="q-sub muted small">'+esc(e.reason||e.note||'Not today')+'</div>'; }
      else if(e.state==='completed'){
        var viewLabel=isBase?'View':'View', redoLabel=isBase?(e.baseType==='climbing'?'Start Another Session':'Edit Log'):'Redo';
        actions='<div class="q-actions"><button class="link" data-exview="'+esc(e.exId)+'">'+viewLabel+'</button>'+
          '<button class="link" data-exredo="'+esc(e.exId)+'">'+redoLabel+'</button></div>';
      } else if(e.state==='in_progress'){
        var resumeLabel=isBase?(e.baseType==='climbing'?'Resume Climbing':'Continue Log'):'Resume';
        actions=isSolo?''
          :'<div class="q-actions"><button class="btn sm primary" data-exstart="'+esc(e.exId)+'">'+resumeLabel+'</button></div>';
      } else {
        var startLabel=isBase?(e.baseType==='climbing'?'Start Climbing Session':'Log Group Workout'):'Start This Exercise';
        var skipBtn=(!e.required?'<button class="link" data-exskip="'+esc(e.exId)+'">Skip</button>':'');
        actions=isSolo
          ? (skipBtn?'<div class="q-actions">'+skipBtn+'</div>':'')
          : '<div class="q-actions"><button class="btn sm" data-exstart="'+esc(e.exId)+'">'+startLabel+'</button>'+skipBtn+'</div>';
      }
      var nameHtml=isBase?'<span class="q-name">'+esc(e.name)+'</span>':'<button class="q-name" data-exmeta="'+esc(e.exId)+'">'+esc(e.name)+'</button>';
      // Which exercise this item will be recorded as, for the items that stand
      // for more than one. Shown only while it can still be changed: once an
      // item is started or done, the choice is already part of that workout.
      var variantLine='';
      if(runnable&&!isBase&&e.state==='not_started'&&Week.variantsOf(e.exId)){
        var vchoice=getVariantChoice(e.exId);
        variantLine='<div class="q-presc q-variant muted small">'+(vchoice
          ?'<span>'+esc(variantLabelOf(e.exId,vchoice))+' &middot;</span><button class="link vlink" data-exvariant="'+esc(e.exId)+'">change</button>'
          :'<button class="link vlink" data-exvariant="'+esc(e.exId)+'">Which one?</button>')+'</div>';
      }
      return '<div class="q-ex'+(runnable?'':' ex-off')+(e.state==='completed'?' q-done':'')+(isBase?' q-base':'')+'" >'+
        '<div class="q-head"><span class="wk-ex-n'+(runnable?'':' off')+'">'+num+'</span>'+
        nameHtml+prioPill(e.priority)+chip+'</div>'+
        (presc?'<div class="q-presc muted small">'+esc(presc)+'</div>':'')+
        variantLine+
        actions+'</div>';
    }).join('');
  }
  function exPrescriptionText(exId){
    var m=Week.EX[exId], b=m&&m.block; if(!b) return '';
    if(b.scheme==='ladder'){ var lad=prescriptionFor(Data.templates.mu_strength); var lb=(lad.blocks||[]).filter(function(x){return x.scheme==='ladder';})[0]; var r=lb?lb.rounds:b.rounds; return '1–2–3 × '+r+' rounds'; }
    if(b.scheme==='pyramid') return 'Pyramid from '+Duration.pyramidStartReps(b)+' reps (descending to 1)';
    if(b.scheme==='hold') return b.sets+' × '+b.seconds+'s hold';
    if(b.scheme==='amrap') return 'Max reps';
    return b.sets+' × '+b.reps+(m.unilateral?' each side':' reps');
  }
  // "Adjust today's sets" used to live here: a second rendering of the day's
  // exercises, with the same prescription the queue above already gave, whose
  // only unique affordance was the ladder editor. It is gone — ladderEditHtml
  // keeps the editor, and the queue is the single place an exercise is named.

  // Plan exercise list — EVERY planned exercise for the day stays visible with a
  // clear status label (Required / Optional / Conditional / Replaced / Skipped /
  // Removed). Optional and skipped items are never hidden (Part 6).
  function planItemsHtml(res){
    var n=0;
    return res.items.map(function(it){
      var meta=it.ex||{}; var name=meta.name||it.exId;
      var off=!it.included;
      if(it.included) n++;
      var sub=off?(it.reason||it.note||''):(esc(meta.role||'')+(it.note?' &middot; '+esc(it.note):''));
      return '<div class="pl-ex'+(off?' ex-off':'')+'" data-exmeta="'+esc(it.exId)+'"><div class="wk-ex-h">'+
        (it.included?'<span class="wk-ex-n">'+n+'</span>':'<span class="wk-ex-n off">&ndash;</span>')+
        '<span class="wk-ex-nm">'+esc(name)+'</span>'+prioPill(it.priority)+statusChip(it.statusLabel)+
        '<span class="wk-ex-info">Details &rsaquo;</span></div>'+
        (sub?'<div class="wk-ex-struct muted small">'+esc(sub)+'</div>':'')+'</div>';
    }).join('');
  }
  // Priority is an engine ordering concept. The athlete reads the queue in the
  // order it is given, so the letter told them nothing they could act on.
  function prioPill(){ return ''; }
  function statusChip(label){
    if(!label) return '';
    // "Required" on every row is noise; the exceptions are what matter, because
    // only they change what the athlete may do.
    if(label==='Required') return '';
    var cls=label.toLowerCase();
    return '<span class="status-chip sc-'+cls+'">'+esc(label)+'</span>';
  }

  // Compact "this week at a glance" strip (Part 8 secondary / Part 9 teaser).
  function weekStripCard(plan,ctx,todayId){
    var week=Week.resolveWeek(plan,ctx);
    var chips=week.map(function(res){
      var d=res.day, cur=d.id===todayId;
      var st=res.status;
      var cls='wk-day-chip'+(cur?' today':'')+(st==='completed'?' done':'')+(st==='adapted'?' adapted':'')+(d.type==='rest'?' rest':'');
      return '<button class="'+cls+'" data-daydetail="'+d.id+'"><span class="wdc-d">'+esc(d.label.slice(0,3))+'</span>'+
        '<span class="wdc-s">'+esc(shortSession(res))+'</span></button>';
    }).join('');
    return '<div class="card tight"><div class="between"><div class="section" style="margin:0">This Week</div>'+
      '<button class="btn sm" data-goweek>Open Week</button></div><div class="wk-strip">'+chips+'</div></div>';
  }
  function shortSession(res){
    var d=res.day, lbl=dayLabelOf(res);
    if(res.climbing) return 'Climb';
    if(d.type==='rest') return 'Rest';
    if(d.type==='group') return 'Group';
    // A day the athlete has emptied is described as open, not by the session
    // its template used to name.
    if(lbl.derived&&!res.items.length) return 'Open';
    return lbl.sub?lbl.sub.split(' ')[0]:lbl.session.split(' ')[0];
  }
  function greeting(){var hh=new Date().getHours();return hh<12?'Good Morning':hh<18?'Good Afternoon':'Good Evening';}
  function readinessCard(r,world){
    var isClimb=world.id==='boulder';
    var open=UI.readinessOpen;
    return '<div class="card tight"><div class="between" style="cursor:pointer" data-toggle-readiness>'+
      '<div class="section" style="margin:0">Readiness Check</div>'+
      '<span class="muted small">'+(open?'collapse':'expand')+'</span></div>'+
      (open?
        seg('energy','Energy',r.energy,['Low','Medium','High'])+
        seg('upperFatigue','Upper Body Fatigue',r.upperFatigue,['Low','Medium','High'])+
        (isClimb?seg('fingerSkin','Fingers / Skin',r.fingerSkin,['Sensitive','OK','Good']):'')+
        '<div class="rdy-row"><span class="lbl">Pain / Discomfort</span><div class="seg warn"><button data-rk="pain" class="'+(r.pain?'on':'')+'">'+(r.pain?'Yes':'No')+'</button></div></div>'+
        '<div class="rdy-row"><span class="lbl">Available Time</span><div class="seg">'+
          timeBtn('short','Short',r)+timeBtn('normal','Normal',r)+timeBtn('long','Long',r)+'</div></div>'
      :'')+'</div>';
  }
  function seg(k,label,val,opts){return '<div class="rdy-row"><span class="lbl">'+esc(label)+'</span><div class="seg">'+opts.map(function(o,i){return '<button data-rk="'+k+'" data-rv="'+(i+1)+'" class="'+(val===i+1?'on':'')+'">'+esc(o)+'</button>';}).join('')+'</div></div>';}
  function timeBtn(v,label,r){return '<button data-rk="time" data-rv="'+v+'" class="'+(r.time===v?'on':'')+'">'+esc(label)+'</button>';}

  function recCard(t,world,rec,primary,supporting,isAlt){
    if(!t) return '';
    var rt=prescriptionFor(t);
    var foci='';
    if(!isAlt){
      if(primary) foci+='<span class="tag gold">'+ICON.star+' '+esc(primary.name)+'</span>';
      if(supporting) foci+='<span class="tag">'+esc(supporting.name)+'</span>';
    }
    var modified=!isAlt&&Settings.isModifiedForToday(t,settings(),todayEdits[t.id]);
    var hasBlocks=rt.blocks&&rt.blocks.length;
    var body=hasBlocks?'<div class="preview wk-list">'+workoutExerciseList(rt)+'</div>'
      :(t.focus?'<div class="preview"><div class="prev-line"><b>Focus:</b> '+esc(t.focus)+'</div></div>':'');
    return '<div class="rec">'+
      '<div class="kick">'+(isAlt?'Alternative':'Recommended for Today')+' &middot; '+esc(world.name)+'</div>'+
      '<div class="name">'+esc(t.name)+'</div>'+
      '<div class="meta"><span>'+durationText(t)+'</span><span>Intensity: '+esc(t.difficulty||'—')+'</span>'+(t.targetGrade?'<span>Target: '+esc(t.targetGrade)+'</span>':'')+'</div>'+
      (foci?'<div class="foci">'+foci+'</div>':'')+
      (modified?'<div class="modified-flag">&#9679; Modified for today &middot; <button class="link" data-resettoday="'+esc(t.id)+'">Reset to default</button></div>':'')+
      body+
      (rec.why?'<div class="why">'+esc(rec.why)+'</div>':'')+
      (rec.caution?'<div class="caution">'+esc(rec.caution)+'</div>':'')+
      (!isAlt&&hasBlocks?'<button class="btn ghost sm inline-edit" data-editwk="'+esc(t.id)+'">Edit Workout</button>':'')+
      '<button class="btn primary" data-start="'+esc(t.id)+'">Start Workout</button>'+
      '</div>';
  }

  // The full, numbered exercise list for a resolved workout. Each exercise is
  // tappable to open its details (technique, benchmark, alternatives).
  function workoutExerciseList(rt){
    return rt.blocks.map(function(b,i){
      var exObj=Data.exercises[b.exId]||{};
      return '<div class="wk-ex" data-exdetail="'+esc(b.exId||'')+'">'+
        '<div class="wk-ex-h"><span class="wk-ex-n">'+(i+1)+'</span>'+
        '<span class="wk-ex-nm">'+esc(b.label||exObj.name||b.exId)+'</span>'+
        '<span class="wk-ex-info">Details &rsaquo;</span></div>'+
        '<div class="wk-ex-struct">'+esc(blockStructureText(b))+'</div>'+
        (blockRestText(b)?'<div class="wk-ex-rest muted small">'+esc(blockRestText(b))+'</div>':'')+
        '</div>';
    }).join('');
  }
  function blockStructureText(b){
    if(b.scheme==='ladder') return Settings.stepsText(b.steps)+' × '+b.rounds+' complete rounds';
    if(b.scheme==='pyramid') return 'Pyramid from '+Duration.pyramidStartReps(b)+' reps down to 1';
    if(b.scheme==='amrap') return 'Max reps (1 set)';
    if(b.scheme==='hold') return b.sets+' × '+b.seconds+' sec hold';
    return b.sets+' × '+b.reps+' reps';
  }
  function blockRestText(b){
    if(b.scheme==='ladder') return fmt(b.restBetweenStepsSec)+' between steps · '+fmt(b.restBetweenRoundsSec)+' between rounds';
    if(b.scheme==='amrap'||b.restSecs==null) return '';
    return fmt(b.restSecs)+' rest';
  }

  function upcomingCard(){
    return '<div class="card tight between"><div><div class="section" style="margin:0">Skill Map</div><div class="muted small">View the full path and switch worlds</div></div><button class="btn sm primary" data-goto>View Map</button></div>';
  }
  function recentForRec(){
    return (Store.getSessions()||[]).slice(-3).reverse().map(function(s){return {kind:s.kind,date:s.date,hardPull:!!s.hardPull};});
  }

  // ---- Map ------------------------------------------------------------------
  var COLW=150,ROWH=112,PADX=72,PADY=60,NODEW=118;
  function renderMap(){
    var v=worldView(UI.worldId), world=v.world, ws=v.ws, cm=v.cm;
    var maxCol=0,maxRow=0; world.nodes.forEach(function(n){maxCol=Math.max(maxCol,n.col);maxRow=Math.max(maxRow,n.row);});
    var W=PADX*2+maxCol*COLW, H=PADY*2+maxRow*ROWH;
    var primary=v.primary;
    var completed=v.completed;

    var edges='';
    world.nodes.forEach(function(n){
      var reqs=[]; if(n.prereq){(n.prereq.all||[]).forEach(function(id){reqs.push([id,false]);});(n.prereq.any||[]).forEach(function(id){reqs.push([id,true]);});}
      reqs.forEach(function(pr){ edges+=edgePath(cm[pr[0]],n,ws,world,false); });
    });
    (world.supports||[]).forEach(function(e){ if(cm[e[0]]&&cm[e[1]]) edges+=edgePath(cm[e[0]],cm[e[1]],ws,world,true); });

    var nodes=world.nodes.map(function(n){return nodeCard(world,n,ws);}).join('');

    var rail=Data.worlds.slice().sort(function(a,b){return a.order-b.order;}).map(function(w){
      return '<div class="world-ic '+(w.id===UI.worldId?'active':'')+'" data-world="'+w.id+'" style="--world-accent:'+w.theme.accent+'" role="button" aria-label="'+esc(w.name)+'" aria-pressed="'+(w.id===UI.worldId)+'">'+ICON[w.icon]+'</div>';
    }).join('');

    UI.mapW=W; UI.mapH=H; if(UI.mapZoom==null) UI.mapZoom=1;
    var pathSummary='<div class="path-summary mh-portrait-sum">'+completed+'/'+world.nodes.length+' skills'+
      (primary?' &middot; Focus: <b>'+esc(primary.name)+'</b>':'')+
      (world.note?' &middot; '+esc(world.note):'')+'</div>';
    var focusChip=primary?'<span class="mh-focus">Focus: '+esc(primary.name)+'</span>':'';

    // Compact toolbar (landscape) / full head (portrait). Floating controls and
    // an on-demand legend keep permanent chrome minimal so the canvas can own
    // ~85%+ of the short landscape viewport.
    var z=UI.mapZoom;
    var html=''+
      '<div class="map-head">'+
        '<div class="mh-titles"><span class="map-title">'+esc(world.name)+'</span>'+focusChip+'</div>'+
        pathSummary+
      '</div>'+
      '<div class="map-frame"><div class="rail" id="rail">'+rail+'</div>'+
        '<div class="canvas-wrap"><div class="canvas-scroll" id="cscroll">'+
          '<div class="canvas" style="width:'+(W*z)+'px;height:'+(H*z)+'px">'+
            '<div class="canvas-inner" style="width:'+W+'px;height:'+H+'px;transform:scale('+z+')">'+
            '<svg class="edges" width="'+W+'" height="'+H+'">'+edges+'</svg>'+nodes+'</div></div></div>'+
        '</div>'+
        '<div class="map-controls">'+
          '<button class="mc-btn" data-center title="Center on Current Focus" aria-label="Center on Current Focus">'+ICON.center+'</button>'+
          '<button class="mc-btn" data-zoom="in" aria-label="Zoom in">+</button>'+
          '<button class="mc-btn" data-zoom="out" aria-label="Zoom out">&minus;</button>'+
          '<button class="mc-btn" data-zoom="reset" title="Reset view" aria-label="Reset view">&#8634;</button>'+
          '<button class="mc-btn" data-legend aria-label="Legend">?</button>'+
        '</div>'+
        '<div class="legend-pop" id="legendPop" hidden>'+legendItems()+'</div>'+
      '</div>'+
      legend();
    var wrap=shell(html,'map');
    on('#rail .world-ic','click',function(e){ switchWorld(e.currentTarget.dataset.world); },wrap);
    on('.node','click',function(e){ if(wrap.__dragged)return; openSheet(e.currentTarget.dataset.node); },wrap);
    on('[data-center]','click',function(){ centerOnFocus(wrap); },wrap);
    on('[data-zoom]','click',function(e){ zoomMap(wrap,e.currentTarget.dataset.zoom); },wrap);
    on('[data-legend]','click',function(){ var p=wrap.querySelector('#legendPop'); p.hidden=!p.hidden; },wrap);
    setupPan(wrap.querySelector('#cscroll'),wrap);
    centerOnFocus(wrap);
  }
  function zoomMap(wrap,dir){
    var sc=wrap.querySelector('#cscroll'), old=UI.mapZoom||1;
    // keep the current viewport centre stable while zooming
    var cx=(sc.scrollLeft+sc.clientWidth/2)/old, cy=(sc.scrollTop+sc.clientHeight/2)/old;
    var z = dir==='reset'?1 : dir==='in'?Math.min(1.8,old+0.2):Math.max(0.6,old-0.2);
    UI.mapZoom=z;
    var canvas=wrap.querySelector('.canvas'), inner=wrap.querySelector('.canvas-inner');
    canvas.style.width=(UI.mapW*z)+'px'; canvas.style.height=(UI.mapH*z)+'px';
    inner.style.transform='scale('+z+')';
    if(dir==='reset'){ centerOnFocus(wrap); }
    else { sc.scrollLeft=cx*z-sc.clientWidth/2; sc.scrollTop=cy*z-sc.clientHeight/2; }
  }
  function centerOnFocus(wrap){
    var world=activeWorld(), ws=WS(UI.worldId), cm=contentMap(world);
    var primary=ws.focus.primary?cm[ws.focus.primary]:null;
    var sc=wrap.querySelector('#cscroll'), z=UI.mapZoom||1;
    if(primary&&sc){
      sc.scrollLeft = Math.max(0, (PADX+primary.col*COLW)*z - sc.clientWidth*0.5);
      sc.scrollTop = Math.max(0, (PADY+primary.row*ROWH)*z - sc.clientHeight*0.5);
    }
  }
  function nodeXY(n){return {x:PADX+n.col*COLW, y:PADY+n.row*ROWH};}
  function edgePath(src,tgt,ws,world,isSupport){
    if(!src||!tgt) return '';
    var a=nodeXY(src),b=nodeXY(tgt);
    var srcDone=Engine.isComplete(src,ews(ws,world)), tgtStatus=statusOf(world,tgt,ws);
    var lit = srcDone && (tgtStatus==='completed'||tgtStatus==='current'||tgtStatus==='maintenance');
    var toCurrent = srcDone && tgtStatus==='current';
    var locked = tgtStatus==='locked';
    var color, w, dash, opacity, glow='';
    if(isSupport){ color='#22d3a6'; w=2; dash='2,7'; opacity=locked?.25:.5; }
    else if(toCurrent){ color='#f4b740'; w=4.5; dash=''; opacity=1; glow=' filter="url(#glow)"'; }
    else if(lit){ color='#38bdf8'; w=4; dash=''; opacity=.95; }
    else if(locked){ color='#3a5674'; w=2.5; dash='4,7'; opacity=.5; }
    else { color='#4b7aa6'; w=3; dash=''; opacity=.8; }
    var midx=(a.x+b.x)/2;
    var d='M '+a.x+' '+a.y+' C '+midx+' '+a.y+' '+midx+' '+b.y+' '+b.x+' '+b.y;
    return '<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" '+(dash?'stroke-dasharray="'+dash+'"':'')+' stroke-linecap="round" opacity="'+opacity+'"'+glow+'/>';
  }
  function ews(ws,world){ return Engine._withContent(ws.nodes,contentMap(world)); }
  function nodeCard(world,n,ws){
    var st=statusOf(world,n,ws);
    var xy=nodeXY(n);
    var pr=Engine.progressText(n,ws.nodes);
    var dot='';
    if(st==='completed'||st==='maintenance') dot='<div class="dot" style="background:var(--accent);color:#04121f">'+ICON.check+'</div>';
    else if(st==='locked') dot='<div class="dot" style="background:#22364f;color:#8fa5c2">'+ICON.lock+'</div>';
    var focLbl = st==='current'?'<div class="foc-lbl">Current Focus</div>':'';
    var isSupportBranch = (n.type==='support'||n.type==='skill');
    var cls='node '+st+(isSupportBranch&&st==='available'?' spt-mark':'');
    return '<div class="'+cls+'" data-node="'+n.id+'" style="left:'+xy.x+'px;top:'+xy.y+'px" role="button" aria-label="'+esc(n.name)+' — '+esc(statusLabel(st))+'" tabindex="0">'+
      focLbl+dot+
      '<div class="nm">'+esc(n.name)+'</div>'+
      '<div class="sub">'+esc(n.subtitle||'')+'</div>'+
      (pr?'<div class="pr">'+esc(pr)+'</div>':'')+
      '</div>';
  }
  function legendItems(){
    var items=[['current','Current','var(--focus)'],['completed','Completed','var(--accent)'],['available','Available','#2f5b82'],['supporting','Supporting','var(--accent2)'],['locked','Locked','#3a5674']];
    return items.map(function(i){return '<span class="lg"><span class="sw" style="border-color:'+i[2]+'"></span>'+i[1]+'</span>';}).join('');
  }
  function legend(){ return '<div class="legend">'+legendItems()+'</div>'; }
  var STATUS_LABEL={completed:'Completed',current:'Current Focus',available:'Available',supporting:'Supporting Skill',locked:'Locked',maintenance:'Maintenance'};
  function statusLabel(s){return STATUS_LABEL[s]||s;}

  function setupPan(sc,wrap){
    var down=false,sx,sl,st,moved;
    sc.addEventListener('pointerdown',function(e){ if(e.target.closest('.node'))return; down=true;moved=false;sx=e.clientX;sl=sc.scrollLeft;st=sc.scrollTop;sc.classList.add('drag'); e.preventDefault(); });
    sc.addEventListener('pointermove',function(e){ if(!down)return; var dx=e.clientX-sx; if(Math.abs(dx)>4){moved=true;wrap.__dragged=true;} sc.scrollLeft=sl-dx; });
    function up(){ down=false;sc.classList.remove('drag'); setTimeout(function(){wrap.__dragged=false;},30); }
    sc.addEventListener('pointerup',up); sc.addEventListener('pointerleave',up); sc.addEventListener('pointercancel',up);
  }
  function switchWorld(worldId){ if(worldId===UI.worldId)return; UI.worldId=worldId; var p=Store.getProfile()||{}; p.activeWorld=worldId; Store.setProfile(p); UI.readiness=null; renderMap(); }

  // ---- node detail sheet ----------------------------------------------------
  function openSheet(nodeId){
    var v=worldView(UI.worldId), world=v.world, ws=v.ws, cm=v.cm, n=cm[nodeId];
    if(!n) return;
    var st=statusOf(world,n,ws);
    var crits=(n.criteria||[]).map(function(c){var cur=(ws.nodes[nodeId]&&ws.nodes[nodeId].criteria&&ws.nodes[nodeId].criteria[c.id])||0;var done=cur>=c.target;return '<div class="crit '+(done?'done':'')+'"><span class="ck">'+(done?ICON.check:'')+'</span><span>'+esc(c.label)+' — <b>'+cur+'/'+c.target+' '+esc(c.unit)+'</b></span></div>';}).join('');
    var missP=Engine.missingPrereqs(n,ews(ws,world),cm);
    var supports=(world.supports||[]).filter(function(e){return e[1]===nodeId;}).map(function(e){return cm[e[0]];}).filter(Boolean);
    var tmpls=(n.templates||[]).map(function(id){var t=Data.templates[id];if(!t)return '';return '<button class="btn" data-start="'+t.id+'">'+esc(t.name)+' &middot; '+durationText(t)+'</button>';}).join('');
    var canFocus = (st==='available'||st==='supporting') && n.type!=='maintenance';

    var lockNote='';
    if(st==='locked'){
      var lockReasons=missP.map(function(p){return esc(p.name);}).join(', ');
      lockNote='<div class="needs"><b>Locked</b> — complete first: '+lockReasons;
      if(n.prereq&&n.prereq.any){
        var anyNames=n.prereq.any.map(function(id){return esc(cm[id]?cm[id].name:id);}).join(', ');
        lockNote+=' &middot; At least one of: '+anyNames;
      }
      lockNote+='</div>';
    }
    if(n.prereq&&n.prereq.noPain){ lockNote+='<div class="needs small">Requires no active pain.</div>'; }

    var body='<div class="grip"></div>'+
      '<div class="between"><h2>'+esc(n.name)+'</h2><span class="badge" style="background:rgba(56,189,248,.15);color:var(--accent)">'+esc(statusLabel(st))+'</span></div>'+
      '<div class="muted small" style="margin-bottom:8px">'+esc(n.subtitle||'')+'</div>'+
      '<p class="muted">'+esc(n.why||'')+'</p>'+
      '<div class="section">Mastery Criteria</div>'+(crits||'<p class="muted small">&mdash;</p>')+
      lockNote+
      (supports.length?'<div class="section">Supporting Skills</div><p class="muted small">'+supports.map(function(s){return esc(s.name);}).join(' &middot; ')+'</p>':'')+
      nodeWeeklyPlanHtml(nodeId)+
      '<div class="section">Recommended Workouts</div>'+(tmpls||'<p class="muted small">&mdash;</p>')+
      (canFocus?'<button class="btn ghost" data-focus="'+n.id+'">Set as Current Focus</button>':'')+
      '<button class="btn ghost" data-close>Close</button>';
    showSheet(body,function(sheet){
      on('[data-start]','click',function(e){ closeSheet(); startSession(e.currentTarget.dataset.start); },sheet);
      on('[data-focus]','click',function(e){ setFocus(e.currentTarget.dataset.focus); },sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }
  // Map → Week connection (Part 10): which weekly exercises train this node,
  // and on which days. The map explains the program; it never invents a
  // competing session.
  function nodeWeeklyPlanHtml(nodeId){
    var rows=[];
    Object.keys(Week.EX).forEach(function(exId){
      var m=Week.EX[exId];
      if(m.nodes.indexOf(nodeId)<0) return;
      var days=Week.DAYS.filter(function(d){return d.exercises.indexOf(exId)>=0;}).map(function(d){return d.label;});
      if(days.length) rows.push('<div class="dd-kv"><span>'+esc(days.join(' &amp; '))+'</span><b>'+esc(m.name)+'</b></div>');
    });
    // Also surface the active skill note if this node is an active skill.
    var skillNote='';
    Object.keys(Week.SKILLS).forEach(function(sid){var sk=Week.SKILLS[sid];if(sk.node===nodeId&&sk.active)skillNote='<div class="tag gold" style="margin:2px 0 6px">'+ICON.star+' Current Active Skill</div>';});
    if(!rows.length&&!skillNote) return '';
    return '<div class="section">In your weekly plan</div>'+skillNote+rows.join('');
  }
  function setFocus(nodeId){
    var world=activeWorld(), ws=WS(UI.worldId);
    var auto=Engine.autoFocus(world,ws.nodes);
    ws.focus={primary:nodeId, supporting:(auto.supporting!==nodeId?auto.supporting:null), manual:true};
    saveWS(UI.worldId,ws); closeSheet();
    toast('Focus updated — recommendation will adjust. You can change it anytime.');
    if(UI.screen==='map') renderMap(); else renderToday();
  }
  function showSheet(body,wire,onBackdrop){
    closeSheet();
    var back=h('<div class="sheet-back"><div class="sheet">'+body+'</div></div>');
    back.addEventListener('click',function(e){ if(e.target===back){ closeSheet(); if(onBackdrop) onBackdrop(); } });
    document.body.appendChild(back); UI.sheet=back; if(wire) wire(back);
  }
  function closeSheet(){ if(UI.sheet){UI.sheet.remove();UI.sheet=null;} }
  function toast(msg){ var t=h('<div style="position:fixed;bottom:calc(var(--nav-h) + 14px);left:50%;transform:translateX(-50%);background:var(--card2);border:1px solid var(--border);color:var(--text);padding:10px 16px;border-radius:12px;font-size:13px;z-index:95;max-width:90%;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.4)">'+esc(msg)+'</div>'); document.body.appendChild(t); setTimeout(function(){t.style.transition='opacity .3s';t.style.opacity='0';setTimeout(function(){t.remove();},300);},2600); }

  // ---- session start --------------------------------------------------------
  function startSession(templateId){
    var t=Data.templates[templateId]; if(!t) return;
    if(t.kind==='climbing') startClimbing(t); else startStrength(t);
  }

  // ---- strength runner ------------------------------------------------------
  // Workout model: each block is either a LADDER (N complete rounds of a step
  // sequence, e.g. 1-2-3 × 5) or a STRAIGHT block (independent sets/holds). The
  // runner is current-action-first: one target at a time, a compact overview of
  // rounds/sets, difficulty asked at the natural unit boundary (per ROUND for
  // ladders, per SET otherwise), and adaptation applied to the NEXT unit.
  // Build a workout from a RESOLVED prescription. The workout owns this snapshot
  // for its lifetime — later changes to saved defaults never touch it.
  function buildWorkout(rt){
    var blocks=rt.blocks.map(function(b){
      var sets=Duration.genSets(b);
      if(b.scheme==='ladder'){
        var rounds=[];
        sets.forEach(function(s){
          var ri=s.round-1;
          if(!rounds[ri]) rounds[ri]={steps:[],rated:false,difficulty:null,adaptedNote:'',reduced:false};
          rounds[ri].steps.push({target:s.target,actual:s.actual,doneFlag:false});
        });
        return {kind:'ladder',label:b.label,exId:b.exId,note:b.note||'',
          restStepSec:(b.restBetweenStepsSec!=null?b.restBetweenStepsSec:Duration.LADDER_STEP_REST),
          restRoundSec:(b.restBetweenRoundsSec!=null?b.restBetweenRoundsSec:Duration.LADDER_ROUND_REST),
          adaptEnabled:b.adaptEnabled!==false,
          origSteps:(b.steps||[1,2,3]).slice(), rounds:rounds};
      }
      if(b.scheme==='pyramid'){
        // A Pyramid opens with exactly ONE editable set — its descending
        // sequence isn't generated until that first set is completed (see
        // finishPyramidFirstSet). Default value: the last successfully
        // completed Pyramid's starting reps, else the prescribed startReps,
        // else Duration's own default.
        var lastStart=pyramidLastCompletedStart(b.exId);
        var initReps=Duration.pyramidStartReps({startReps:(lastStart!=null?lastStart:b.startReps)});
        return {kind:'straight',scheme:'pyramid',label:b.label,exId:b.exId,note:b.note||'',
          restSecs:(b.restSecs!=null?b.restSecs:Duration.restForType(rt.type)),
          adaptEnabled:false, // a Pyramid's descending structure is frozen — never per-set adapted
          frozen:false, plannedSetCount:null, plannedTotalReps:null,
          extraBackoff:0, extraPyramids:0, pyramidDifficulty:null, pyramidRated:false,
          sets:[{target:initReps,actual:initReps,unit:'reps',doneFlag:false}]};
      }
      return {kind:'straight',scheme:b.scheme,label:b.label,exId:b.exId,note:b.note||'',
        restSecs:(b.restSecs!=null?b.restSecs:Duration.restForType(rt.type)),
        adaptEnabled:b.adaptEnabled!==false,
        sets:sets.map(function(s){return {target:s.target,actual:s.actual,unit:s.unit,amrap:!!s.amrap,doneFlag:false,adapted:''};})};
    });
    // Execution identity, minted here and nowhere else for a strength session:
    // buildWorkout is the canonical creation point, and the snapshot it returns
    // is persisted whole, so resume reuses this id rather than minting a second
    // one for the same real execution.
    return {templateId:rt.id,worldId:UI.worldId,name:rt.name,blocks:blocks,started:Date.now(),pain:false,
      workoutId:newExecutionId('w'),startedAt:new Date().toISOString(),
      adaptations:[],lastRound:null,lastSet:null,lastPyramid:null,pendingOverride:null};
  }
  // "Last successfully completed Pyramid starting value" (Section 1, default
  // priority #1) — scans History for the most recent completed result of
  // this exercise carrying a startReps field. Only new-model results (built
  // by exerciseResult's rewritten pyramid branch) have this field, so old
  // pre-redesign history entries are silently skipped, never misread.
  function pyramidLastCompletedStart(exId){
    var sessions=Store.getSessions()||[];
    var sorted=sessions.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);});
    for(var i=sorted.length-1;i>=0;i--){
      if(sorted[i].excluded) continue;
      var exs=Daily.sessionExercises(sorted[i]);
      for(var j=exs.length-1;j>=0;j--){
        var e=exs[j];
        if(e.exId===exId&&e.state!=='skipped'&&e.startReps!=null) return e.startReps;
      }
    }
    return null;
  }
  function startStrength(t){
    UI.workout=buildWorkout(prescriptionFor(t));   // resolve defaults + today edit into a snapshot
    delete todayEdits[t.id];                         // the edit is now baked into the snapshot
    saveWorkoutState();
    window.scrollTo(0,0); // the Start button may have been below the fold — open at the top
    renderStrength();
  }

  function workoutCounts(w){
    var total=0,done=0;
    w.blocks.forEach(function(bl){
      if(bl.kind==='ladder') bl.rounds.forEach(function(rd){rd.steps.forEach(function(st){total++;if(st.doneFlag)done++;});});
      else bl.sets.forEach(function(s){ if(s.skipped) return; total++;if(s.doneFlag)done++;});
    });
    return {total:total,done:done};
  }
  // First undone step/set across the whole workout, or null when finished.
  // A straight set marked `skipped` (End Exercise bailed past it) is treated as
  // neither pending nor completed — it is simply excluded from both counts and
  // from being offered as "current" again.
  function locateCurrent(w){
    for(var bi=0;bi<w.blocks.length;bi++){
      var bl=w.blocks[bi];
      if(bl.kind==='ladder'){
        for(var ri=0;ri<bl.rounds.length;ri++){
          var rd=bl.rounds[ri];
          for(var si=0;si<rd.steps.length;si++){ if(!rd.steps[si].doneFlag) return {bi:bi,ri:ri,si:si,kind:'ladder'}; }
        }
      } else {
        for(var k=0;k<bl.sets.length;k++){ if(!bl.sets[k].doneFlag&&!bl.sets[k].skipped) return {bi:bi,si:k,kind:'straight'}; }
      }
    }
    return null;
  }

  function renderStrength(){
    var w=UI.workout, t=Data.templates[w.templateId]||{id:w.templateId,name:w.name||'Workout',type:'strength'};
    var counts=workoutCounts(w);
    var pct=counts.total?Math.round(counts.done/counts.total*100):0;
    var cur=locateCurrent(w);
    var allDone=!cur;
    // While a round/set rating is pending, the difficulty prompt takes over — the
    // next action card is hidden so the athlete answers before moving on.
    var ratingPending=(w.lastRound&&!w.lastRound.rated)||(w.lastSet&&!w.lastSet.rated)||(w.lastPyramid&&!w.lastPyramid.rated);
    // While the pre-round rest for a user-added ladder round is running, that
    // round's first step must stay hidden — the rest gates it, it doesn't just
    // advise around it (unlike the normal inter-step/inter-round rests).
    var roundRestPending=!!(w.ladderRest&&cur&&cur.kind==='ladder'&&cur.ri===w.ladderRest.ri);
    // While the pre-pyramid rest for a user-added "Another Pyramid" is running,
    // that pyramid's first set must stay hidden the same way (see
    // maybeResumeSetRest / addAnotherPyramid).
    var setRestPending=!!(w.setRest&&w.setRest.gateSi!=null&&cur&&cur.kind==='straight'&&cur.bi===w.setRest.bi&&cur.si===w.setRest.gateSi);

    // Each block renders into its own wrapper. In landscape, the CURRENT
    // block's "what to do now" (label, cues, target/stepper/done) goes into
    // an explicit left column, while its "supporting info" (next action,
    // round/set overview) and every other block's compact overview go into
    // an explicit right column alongside the rest timer and adaptation
    // prompt — two independently-stacking wrapper divs (like Today's
    // .today-left/.today-right), not a CSS-grid row-sharing trick, so a
    // tall rest timer on the right can never push the left column down.
    // In portrait these two wrappers simply stack, and within .wk-body every
    // block (current or not) still renders in its original document order.
    var body='', side='';
    w.blocks.forEach(function(bl,bi){
      // The cue describes the exercise the athlete SELECTED. The runner's own id
      // (bl.exId) is a legacy identity that several movements share, so keying on
      // it showed the High Pull cue for a chest-to-bar and a bar-transition cue
      // for a ring transition. Keyed on the stamped identity instead, an exercise
      // with no approved cue of its own shows none, which is better than a cue
      // for a different movement. `ex` feeds nothing but the cue.
      var ex=Data.exercises[bl.evidenceExId||bl.exId]||{};
      var isCur=cur&&cur.bi===bi;
      var label='<div class="section">'+esc(bl.label)+(bl.note?' <span class="muted tiny">&middot; '+esc(bl.note)+'</span>':'')+'</div>';
      var overview=(bl.kind==='ladder')?ladderOverview(bl,isCur?cur.ri:-1):straightOverview(bl,isCur?cur.si:-1);
      if(isCur){
        var chunk=label;
        if(!ratingPending&&!roundRestPending&&!setRestPending&&ex.cues) chunk+='<p class="wk-cues muted small" style="margin:-4px 2px 8px">'+esc(ex.cues)+'</p>';
        if(roundRestPending) chunk+=renderLadderRestPendingCard(cur);
        else if(setRestPending) chunk+=renderSetRestPendingCard(w);
        else if(!ratingPending) chunk+=renderCurCard(w,cur,bl);
        body+='<div class="wk-block-wrap wk-block-current">'+chunk+'</div>';
        side+='<div class="wk-block-wrap wk-block-current">'+(ratingPending||roundRestPending||setRestPending?'':curNextHtml(bl,cur))+overview+pyramidProgressHtml(bl)+'</div>';
      } else {
        side+='<div class="wk-block-wrap">'+label+overview+'</div>';
      }
    });

    var html=''+
      '<div class="wk-top"><div class="between"><button class="link" data-cancel>&lsaquo; Cancel</button><b>'+esc(t.name)+'</b><span class="muted small">'+counts.done+'/'+counts.total+'</span></div>'+
      '<div class="prog"><i style="width:'+pct+'%"></i></div></div>'+
      '<div class="wk-runner-body">'+
      '<div class="wk-body">'+body+'</div>'+
      '<div class="wk-side"><div id="rest"></div>'+renderAdaptPrompt(w)+side+'</div>'+
      '<div class="flag"><label class="pill '+(w.pain?'on warnbtn':'')+'" data-painflag><input type="checkbox" style="display:none" '+(w.pain?'checked':'')+'>Pain / Discomfort</label></div>'+
      (allDone&&!ratingPending?finishPanelHtml(w):'')+
      '</div>';
    app.innerHTML=''; app.appendChild(h('<div class="scr wk-runner">'+html+'</div>'));
    wireStrength(w);
    maybeResumeLadderRoundRest(w);
    maybeResumeSetRest(w);
  }
  // A tiny placeholder for the gated left-column slot while a user-added
  // round's pre-round rest is running — the round's own step/stepper stays
  // hidden until the rest ends or is skipped (see maybeResumeLadderRoundRest).
  function renderLadderRestPendingCard(cur){
    return '<div class="cur-card ladder-rest-pending">'+
      '<div class="cur-meta">Resting before Round '+(cur.ri+1)+'</div>'+
      '<p class="muted small sp">Round '+(cur.ri+1)+' will begin automatically when the rest finishes, or you can skip the rest.</p>'+
      '<button class="link" data-endladderrest>End Workout Now</button>'+
    '</div>';
  }
  // The analogous gated placeholder while the pre-extra-set rest for a
  // user-added Back-Off Set or Another Pyramid is running (see
  // addPyramidBackoff / addAnotherPyramid) — driven by the rest's own label
  // so both flows share this one card.
  function renderSetRestPendingCard(w){
    var label=(w.setRest&&w.setRest.label)||'Resting';
    return '<div class="cur-card ladder-rest-pending">'+
      '<div class="cur-meta">'+esc(label)+'</div>'+
      '<p class="muted small sp">The extra set will begin automatically when the rest finishes, or you can skip the rest.</p>'+
      '<button class="link" data-endsetrest>End Workout Now</button>'+
    '</div>';
  }
  // The finish / flexible-extension panel shown when all work is done. A single
  // Ladder or Pyramid block offers Add Round / Add Set so the workout can be
  // extended in the SAME session (Parts 6/7). Never auto-launches a max test.
  function finishPanelHtml(w){
    var single=w.blocks.length===1?w.blocks[0]:null, isDaily=!!w.dailyExId;
    if(single&&single.kind==='ladder'){
      var extra=w.extraRounds||0, planned=w.plannedRounds||single.rounds.length;
      return '<div class="ladder-done card sp"><div class="section" style="margin-top:0">Planned rounds completed</div>'+
        '<div class="dd-kv"><span>Rounds</span><b>'+single.rounds.length+' of '+planned+' planned'+(extra?' (+'+extra+' extra)':'')+'</b></div>'+
        '<div class="dd-kv"><span>Total pull-ups</span><b>'+ladderReps(single)+'</b></div>'+
        (extra>2?'<div class="caution">That\'s '+extra+' extra rounds. Watch your form — stop if fatigue rises. You can still continue deliberately.</div>':'')+
        '<button class="btn primary" data-addround>Add One Full Round</button>'+
        '<button class="btn ghost" data-finishex>Finish '+(isDaily?'Ladder':'&amp; Save Workout')+'</button>'+
        (isDaily?'<button class="btn ghost" data-savedefault="'+single.rounds.length+'">Save '+single.rounds.length+' rounds as my default</button>':'')+
        (isDaily?'<button class="link" data-enddaily>End Daily Workout</button>':'')+'</div>';
    }
    if(single&&single.scheme==='pyramid'){
      var plannedCount=single.plannedSetCount||single.sets.length, plannedTotal=single.plannedTotalReps||0;
      var plannedActual=0, extraActual=0, extraBackoff=single.extraBackoff||0, extraPyramids=single.extraPyramids||0;
      single.sets.forEach(function(s){
        if(!s.doneFlag) return;
        if(s.extra) extraActual+=s.actual; else plannedActual+=s.actual;
      });
      var extraLine=(extraBackoff||extraPyramids)?
        '<div class="dd-kv"><span>Extra work</span><b>'+
          (extraBackoff?extraBackoff+' back-off set'+(extraBackoff>1?'s':''):'')+
          (extraBackoff&&extraPyramids?' + ':'')+
          (extraPyramids?extraPyramids+' extra pyramid'+(extraPyramids>1?'s':''):'')+
          ' ('+extraActual+' extra reps)</b></div>':'';
      return '<div class="ladder-done card sp"><div class="section" style="margin-top:0">Planned pyramid completed</div>'+
        '<div class="dd-kv"><span>Sets</span><b>'+plannedCount+' of '+plannedCount+' planned</b></div>'+
        '<div class="dd-kv"><span>Reps</span><b>'+plannedActual+' of '+plannedTotal+' planned reps</b></div>'+
        extraLine+
        '<button class="btn primary" data-addbackoff>Add Back-Off Set</button>'+
        '<button class="btn primary" data-addpyramid>Add Another Pyramid</button>'+
        '<button class="btn ghost" data-finishex>Finish '+(isDaily?'Pyramid':'&amp; Save Workout')+'</button></div>';
    }
    return '<button class="btn primary sp" data-finish>Finish '+(isDaily?'Exercise':'&amp; Save Workout')+'</button>';
  }
  function ladderReps(bl){ var n=0; bl.rounds.forEach(function(rd){rd.steps.forEach(function(s){n+=s.actual;});}); return n; }
  function onFinishWorkout(){ if(UI.workout&&UI.workout.dailyExId) finishDailyExercise(); else finishStrength(); }
  // Append another full 1–2–3 round to the SAME ladder session (Part 6).
  // Append another full round to the SAME ladder session (Part 6). The new
  // round is appended immediately (so its state — and the completed rounds
  // before it — persist right away), but it stays GATED behind the normal
  // inter-round rest: w.ladderRest is a persisted, timestamp-based pending
  // marker (mirrors w.hold) that keeps the round's first step hidden until
  // that rest ends or is skipped — see maybeResumeLadderRoundRest.
  function addLadderRound(){
    var w=UI.workout, bl=w.blocks[0]; if(!bl||bl.kind!=='ladder') return;
    var steps=(bl.origSteps||[1,2,3]).map(function(t){return {target:t,actual:t,doneFlag:false};});
    bl.rounds.push({steps:steps,rated:false,difficulty:null,adaptedNote:'',reduced:false});
    var newRi=bl.rounds.length-1;
    w.extraRounds=(w.extraRounds||0)+1;
    w.ladderRest={bi:0,ri:newRi,restSecs:bl.restRoundSec,startTs:Date.now(),elapsedMs:0,paused:false};
    saveWorkoutState(); window.scrollTo(0,0); renderStrength();
  }
  function ladderRestElapsedMs(lr){
    if(!lr) return 0;
    if(lr.paused) return lr.elapsedMs||0;
    return (lr.elapsedMs||0)+(Date.now()-lr.startTs);
  }
  function ladderRestRemainingSec(lr){
    return Math.max(0,Math.ceil((lr.restSecs*1000-ladderRestElapsedMs(lr))/1000));
  }
  // Kicks off (or resumes, on refresh/reopen) the visual countdown for a
  // pending added-round rest, reusing the existing rest-timer UNCHANGED —
  // only a label and completion/toggle/extend hooks are threaded through.
  // Guarded on `!UI.timer` so unrelated re-renders (pain-flag toggle, a
  // sibling block's stepper, etc.) never restart — and so never silently
  // un-pause — a rest that's already ticking.
  function maybeResumeLadderRoundRest(w){
    var lr=w.ladderRest; if(!lr) return;
    var bl=w.blocks[lr.bi];
    if(!bl||bl.kind!=='ladder'){ w.ladderRest=null; saveWorkoutState(); return; }
    if(UI.timer) return;
    var remaining=ladderRestRemainingSec(lr);
    if(remaining<=0){ finishLadderRoundRest(w); return; }
    startRest(remaining,{
      label:'Rest before Round '+(lr.ri+1),
      onDone:function(){ finishLadderRoundRest(w); },
      onToggle:function(paused){ ladderRestToggle(w,paused); },
      onAdd30:function(){ if(w.ladderRest){ w.ladderRest.restSecs+=30; saveWorkoutState(); } }
    });
  }
  function ladderRestToggle(w,paused){
    var lr=w.ladderRest; if(!lr) return;
    if(paused){ lr.elapsedMs=ladderRestElapsedMs(lr); lr.paused=true; }
    else { lr.startTs=Date.now(); lr.paused=false; }
    saveWorkoutState();
  }
  // Rest ended (naturally or via Skip Rest): clear the gate so the next
  // render opens the added round's first step normally.
  function finishLadderRoundRest(w){
    w.ladderRest=null;
    saveWorkoutState();
    renderStrength();
  }
  // "End Workout Now" pressed while the pre-round rest is still running: the
  // gated round was never started, so it is removed cleanly rather than left
  // as a phantom "completed" round with its untouched target reps — the
  // existing completed rounds are unaffected and finish normally.
  function endLadderRestEarly(w){
    var lr=w.ladderRest; if(!lr) return;
    var bl=w.blocks[lr.bi];
    bl.rounds.splice(lr.ri,1);
    w.extraRounds=Math.max(0,(w.extraRounds||0)-1);
    w.ladderRest=null;
    stopTimer();
    saveWorkoutState();
    if(w.dailyExId) finishDailyExercise(); else finishStrength();
  }
  // ---- durable, timestamp-based "normal set rest" (Section 3) ---------------
  // Fixes the rest timer disappearing when the reps stepper (or any other
  // unrelated state change — Pain flag, a future set's actual, etc.) triggers
  // a re-render: the OLD code called startRest() once and let the interval's
  // closure hold a reference to that DOM node, so the very next
  // renderStrength() replaced #rest with a fresh empty node the interval
  // never touched again. Instead of a DOM patch, the rest is now persisted
  // workout state (mirrors w.hold / w.ladderRest) that every renderStrength()
  // reconciles the DOM against — never restarting, stopping, un-pausing,
  // adding, or skipping time; only ever re-deriving the correct remaining
  // value from real timestamps.
  function startSetRest(w,bi,secs,label,gateSi){
    w.setRest={bi:bi,restSecs:secs,label:label||'Rest',startTs:Date.now(),elapsedMs:0,paused:false,
      gateSi:(gateSi==null?null:gateSi)};
  }
  function setRestElapsedMs(sr){
    if(!sr) return 0;
    if(sr.paused) return sr.elapsedMs||0;
    return (sr.elapsedMs||0)+(Date.now()-sr.startTs);
  }
  function setRestRemainingSec(sr){
    return Math.max(0,Math.ceil((sr.restSecs*1000-setRestElapsedMs(sr))/1000));
  }
  // Called at the end of EVERY renderStrength() (like maybeResumeLadderRoundRest).
  // Reconciles the #rest DOM to match persisted state: recomputes the correct
  // remaining time from timestamps and (re)renders via the UNCHANGED startRest,
  // passing the current paused flag through so a paused rest never silently
  // resumes just because something else on screen re-rendered.
  function maybeResumeSetRest(w){
    var sr=w.setRest; if(!sr) return;
    var bl=w.blocks[sr.bi]; if(!bl){ w.setRest=null; saveWorkoutState(); return; }
    var remaining=setRestRemainingSec(sr);
    if(remaining<=0&&!sr.paused){ finishSetRest(w); return; }
    startRest(remaining,{
      label:sr.label,
      paused:sr.paused,
      onDone:function(){ finishSetRest(w); },
      onToggle:function(paused){ setRestToggle(w,paused); },
      onAdd30:function(){ if(w.setRest){ w.setRest.restSecs+=30; saveWorkoutState(); } }
    });
  }
  function setRestToggle(w,paused){
    var sr=w.setRest; if(!sr) return;
    if(paused){ sr.elapsedMs=setRestElapsedMs(sr); sr.paused=true; }
    else { sr.startTs=Date.now(); sr.paused=false; }
    saveWorkoutState();
  }
  function finishSetRest(w){
    w.setRest=null;
    stopTimer();
    saveWorkoutState();
    renderStrength();
  }
  // "End Workout Now" pressed while a gated pre-extra-set rest (Back-Off Set
  // or Another Pyramid) is still running: the gated set(s) were never
  // started, so they're removed cleanly rather than left as phantom
  // "completed" work — the already-completed planned Pyramid (and any prior
  // extras) is preserved and finishes normally.
  function endSetRestEarly(w){
    var sr=w.setRest; if(!sr||sr.gateSi==null) return;
    var bl=w.blocks[sr.bi];
    var removed=bl.sets.splice(sr.gateSi);
    var removedExtra=removed.length&&removed[0].extra;
    if(removedExtra==='backoff') bl.extraBackoff=Math.max(0,(bl.extraBackoff||0)-1);
    else if(removedExtra==='pyramid2') bl.extraPyramids=Math.max(0,(bl.extraPyramids||0)-1);
    w.setRest=null;
    stopTimer();
    saveWorkoutState();
    if(w.dailyExId) finishDailyExercise(); else finishStrength();
  }

  // ---- Pyramid completion options (Section 4) --------------------------------
  // Replaces the old "Add One Set" (which reused the pyramid's HIGHEST value,
  // silently turning a finished 6-5-4-3-2-1 into another 6-rep set, and opened
  // it immediately with no rest). The new back-off set defaults to 1 rep and
  // is gated behind the FULL configured Pyramid rest — same gating pattern as
  // Add Another Pyramid / Ladder's Add Full Round — so it never becomes the
  // active set until that rest ends or is skipped.
  function addPyramidBackoff(){
    var w=UI.workout, bl=w.blocks[0]; if(!bl||bl.scheme!=='pyramid'||!bl.frozen) return;
    var startIdx=bl.sets.length;
    bl.sets.push({target:1,actual:1,unit:'reps',doneFlag:false,extra:'backoff'});
    bl.extraBackoff=(bl.extraBackoff||0)+1;
    startSetRest(w,0,bl.restSecs,'Rest before the extra set',startIdx);
    saveWorkoutState(); window.scrollTo(0,0); renderStrength();
  }
  // Appends a full fresh copy of the SAME frozen descending sequence, gated
  // behind the prescribed rest — same gating pattern as Ladder's Add Full
  // Round, reusing the identical durable rest state (just with gateSi set).
  function addAnotherPyramid(){
    var w=UI.workout, bl=w.blocks[0]; if(!bl||bl.scheme!=='pyramid'||!bl.frozen) return;
    var n=bl.plannedSetCount||1, startIdx=bl.sets.length;
    for(var r=n;r>=1;r--){ bl.sets.push({target:r,actual:r,unit:'reps',doneFlag:false,extra:'pyramid2'}); }
    bl.extraPyramids=(bl.extraPyramids||0)+1;
    startSetRest(w,0,bl.restSecs,'Rest before the next Pyramid',startIdx);
    saveWorkoutState(); window.scrollTo(0,0); renderStrength();
  }
  function saveLadderDefault(rounds){
    if(!confirm('Save '+rounds+' rounds as your Pull-Up Ladder default? This changes your saved workout default.')) return;
    var s=settings(); var def=Settings.defaultsForTemplate(Data.templates.mu_strength);
    var cur=(s.workoutDefaults&&s.workoutDefaults.mu_strength)||def;
    (cur.blocks||[]).forEach(function(b){ if(b.scheme==='ladder') b.rounds=rounds; });
    s.workoutDefaults=s.workoutDefaults||{}; s.workoutDefaults.mu_strength=cur; saveSettings();
    toast('Saved '+rounds+' rounds as your default.');
  }

  // The target/stepper/Done card ONLY — the "next action" line is a separate
  // sibling (curNextHtml) so landscape can place it in the right column while
  // the card itself stays in the left column.
  function renderCurCard(w,cur,bl){
    if(cur.kind==='straight'&&bl.scheme==='hold') return renderHoldCard(w,cur,bl);
    if(cur.kind==='ladder'){
      var rd=bl.rounds[cur.ri], st=rd.steps[cur.si];
      return '<div class="cur-card" data-cur-round="'+(cur.ri+1)+'" data-cur-step="'+(cur.si+1)+'">'+
        '<div class="cur-meta">Round '+(cur.ri+1)+' of '+bl.rounds.length+' &middot; Step '+(cur.si+1)+' of '+rd.steps.length+'</div>'+
        '<div class="cur-target">Target <b>'+st.target+'</b> reps</div>'+
        '<div class="set" data-bi="'+cur.bi+'" data-kind="ladder" data-ri="'+cur.ri+'" data-si="'+cur.si+'">'+
          '<div class="stepper big"><button data-step="-1">&minus;</button><span class="num">'+st.actual+'</span><button data-step="1">+</button></div>'+
          '<button class="btn primary cur-done" data-done>Done</button>'+
        '</div>'+
      '</div>';
    }
    var s=bl.sets[cur.si], unit=s.unit==='sec'?'sec':'reps';
    var pyramidUnfrozen=bl.scheme==='pyramid'&&!bl.frozen;
    var setTotal=(bl.scheme==='pyramid'&&bl.plannedSetCount)?bl.plannedSetCount:bl.sets.length;
    var meta=pyramidUnfrozen?'Starting Set &middot; choose your reps':
      (s.extra==='backoff'?'Back-Off Set':s.extra==='pyramid2'?'Extra Pyramid &middot; Set '+(cur.si+1):'Set '+(cur.si+1)+' of '+setTotal);
    return '<div class="cur-card" data-cur-set="'+(cur.si+1)+'">'+
      '<div class="cur-meta">'+meta+'</div>'+
      '<div class="cur-target">'+(s.amrap?'Max reps':pyramidUnfrozen?'Adjust your starting reps below':'Target <b>'+(s.target==null?'—':s.target)+'</b> '+unit)+'</div>'+
      '<div class="set" data-bi="'+cur.bi+'" data-kind="straight" data-si="'+cur.si+'">'+
        '<div class="stepper big"><button data-step="-1">&minus;</button><span class="num">'+s.actual+'</span><button data-step="1">+</button></div>'+
        '<button class="btn primary cur-done" data-done>Done</button>'+
      '</div>'+
      (s.adapted?'<div class="adapt-note muted small">'+esc(s.adapted)+'</div>':'')+
    '</div>';
  }
  // ---- Timed Hold runner: the app IS the workout timer -----------------------
  // A hold's live state (w.hold) is a single-slot object mirroring w.lastRound/
  // w.lastSet — only one hold can be active at a time. Every displayed value is
  // derived by subtracting Date.now() from persisted timestamps (prepStartTs /
  // startTs) plus accumulated elapsedMs, never by decrementing a counter — so a
  // backgrounded tab, a delayed setInterval callback, or a full page refresh all
  // recover the true elapsed time instead of drifting.
  var HOLD_PREP_MS=5000;
  function holdElapsedMs(hd){
    if(!hd) return 0;
    if(hd.phase==='running') return (hd.elapsedMs||0)+(Date.now()-hd.startTs);
    return hd.elapsedMs||0;
  }
  function startHold(w,bi,si){
    w.hold={bi:bi,si:si,phase:'prep',prepStartTs:Date.now()};
    saveWorkoutState(); startHoldTicker(); renderStrengthKeepScroll();
  }
  function cancelHoldPrep(w){ w.hold=null; saveWorkoutState(); stopHoldTicker(); renderStrengthKeepScroll(); }
  function pauseHold(w){ var hd=w.hold; if(!hd||hd.phase!=='running') return;
    hd.elapsedMs=(hd.elapsedMs||0)+(Date.now()-hd.startTs); hd.phase='paused'; saveWorkoutState(); renderStrengthKeepScroll(); }
  function resumeHold(w){ var hd=w.hold; if(!hd||hd.phase!=='paused') return;
    hd.startTs=Date.now(); hd.phase='running'; saveWorkoutState(); renderStrengthKeepScroll(); }
  function toggleHoldPause(w){ var hd=w.hold; if(!hd) return; if(hd.phase==='running') pauseHold(w); else if(hd.phase==='paused') resumeHold(w); }
  function stopHoldEarly(w){
    var hd=w.hold; if(!hd) return;
    var elapsed=holdElapsedMs(hd);
    hd.elapsedMs=elapsed; hd.phase='stopped'; hd.resultSec=Math.round(elapsed/1000); hd.stoppedEarly=true;
    stopHoldTicker(); saveWorkoutState(); renderStrengthKeepScroll();
  }
  function redoHold(w){ w.hold=null; saveWorkoutState(); stopHoldTicker(); renderStrengthKeepScroll(); }
  // Confirm the shown result (natural completion or an early stop) as the
  // set's actual duration, then hand off to the SAME finish path a reps set
  // uses — reusing the shared difficulty-rating + rest-timer infrastructure.
  function confirmHoldResult(w){
    var hd=w.hold; if(!hd) return;
    var bi=hd.bi, si=hd.si, bl=w.blocks[bi];
    bl.sets[si].actual=hd.resultSec!=null?hd.resultSec:bl.sets[si].target;
    bl.sets[si].stoppedEarly=!!hd.stoppedEarly;
    w.hold=null; stopHoldTicker();
    finishStraightSet(w,bi,si);
  }
  function skipHold(w,bi,si){ w.blocks[bi].sets[si].skipped=true; w.hold=null; saveWorkoutState(); renderStrengthKeepScroll(); }
  // End the exercise right now: the in-flight result (if any) is saved as its
  // actual duration, every remaining hold is marked skipped (never counted as
  // the planned target), then the daily exercise / workout finishes.
  function endHoldExerciseNow(w,bi,si,fromResult){
    var bl=w.blocks[bi];
    if(fromResult&&w.hold){
      bl.sets[si].actual=w.hold.resultSec!=null?w.hold.resultSec:bl.sets[si].target;
      bl.sets[si].doneFlag=true; bl.sets[si].stoppedEarly=!!w.hold.stoppedEarly;
    } else if(!bl.sets[si].doneFlag){
      bl.sets[si].skipped=true;
    }
    for(var k=si+1;k<bl.sets.length;k++){ bl.sets[k].skipped=true; }
    w.hold=null; stopHoldTicker(); saveWorkoutState();
    if(w.dailyExId) finishDailyExercise(); else finishStrength();
  }
  function startHoldTicker(){ stopHoldTicker(); UI.holdTicker=setInterval(holdTick,200); holdTick(); }
  function stopHoldTicker(){ if(UI.holdTicker){ clearInterval(UI.holdTicker); UI.holdTicker=null; } }
  function holdTick(){
    var w=UI.workout; if(!w||!w.hold){ stopHoldTicker(); return; }
    var hd=w.hold, bl=w.blocks[hd.bi], target=bl.sets[hd.si].target;
    if(hd.phase==='prep'){
      var remainMs=HOLD_PREP_MS-(Date.now()-hd.prepStartTs);
      var remainSec=Math.max(0,Math.ceil(remainMs/1000));
      if(hd._lastPrepSec!==remainSec){ hd._lastPrepSec=remainSec; if(remainSec>0&&settings().timer.countdown) playCountdownTick(); }
      if(remainMs<=0){
        // The prep phase ends EXACTLY prepStartTs+HOLD_PREP_MS, not "now" — any
        // overshoot (a delayed/coalesced timer callback) must still count
        // toward the hold itself, so fall straight into the running check
        // below within this same tick instead of waiting for the next one.
        hd.phase='running'; hd.startTs=hd.prepStartTs+HOLD_PREP_MS; hd.elapsedMs=0;
        if(settings().timer.sound) playHoldStart();
        if(settings().timer.vibrate) vibrate(80);
        saveWorkoutState();
      } else {
        updateHoldDom(); return;
      }
    }
    if(hd.phase==='running'){
      var elapsed=holdElapsedMs(hd);
      var remaining=target*1000-elapsed;
      var remainSec2=Math.max(0,Math.ceil(remaining/1000));
      if(hd._lastSec!==remainSec2){
        hd._lastSec=remainSec2;
        if(remainSec2<=3&&remainSec2>0&&settings().timer.countdown) playCountdownTick();
      }
      if(remaining<=0){
        hd.phase='complete'; hd.elapsedMs=target*1000; hd.resultSec=target;
        stopHoldTicker();
        if(settings().timer.sound) playBeep();
        if(settings().timer.vibrate) vibrate([100,50,100,50,200]);
        saveWorkoutState();
      }
      updateHoldDom();
    }
  }
  // Restore an active hold across a refresh/PWA restart/backgrounding: the
  // ticker itself is in-memory only, but the timestamps it reads back are
  // persisted, so remaining time is always correct the moment it resumes.
  function recomputeHoldOnLoad(w){
    if(!w||!w.hold) return;
    var hd=w.hold, cur=locateCurrent(w);
    if(!cur||cur.bi!==hd.bi||cur.si!==hd.si){ w.hold=null; return; }
    var bl=w.blocks[hd.bi], target=bl.sets[hd.si].target;
    if(hd.phase==='prep'&&HOLD_PREP_MS-(Date.now()-hd.prepStartTs)<=0){
      hd.phase='running'; hd.startTs=hd.prepStartTs+HOLD_PREP_MS; hd.elapsedMs=0;
    }
    if(hd.phase==='running'){
      if(holdElapsedMs(hd)>=target*1000){ hd.phase='complete'; hd.elapsedMs=target*1000; hd.resultSec=target; }
      else startHoldTicker();
    } else if(hd.phase==='prep'){
      startHoldTicker();
    }
  }
  function updateHoldDom(){
    var w=UI.workout; if(!w||!w.hold) return;
    var old=document.getElementById('holdcard'); if(!old) return;
    var cur=locateCurrent(w); if(!cur||cur.bi!==w.hold.bi||cur.si!==w.hold.si) return;
    var bl=w.blocks[w.hold.bi];
    var tmp=document.createElement('div'); tmp.innerHTML=renderHoldCard(w,cur,bl);
    var neu=tmp.firstElementChild;
    old.replaceWith(neu);
    wireHoldCard(neu);
  }
  function renderHoldCard(w,cur,bl){
    var si=cur.si, s=bl.sets[si];
    var hd=(w.hold&&w.hold.bi===cur.bi&&w.hold.si===si)?w.hold:null;
    var meta='<div class="cur-meta">Hold '+(si+1)+' of '+bl.sets.length+'</div>';
    var body;
    if(!hd){
      var canEdit=(si===0)&&bl.sets.every(function(x){return !x.doneFlag&&!x.skipped;});
      body='<div class="hold-target">Target <b>'+s.target+'</b> seconds</div>'+
        '<button class="btn primary hold-start" data-holdstart>Start Hold</button>'+
        (canEdit?'<button class="link hold-edit-link" data-holdedit>Edit prescription</button>':'')+
        '<div class="hold-idle-acts"><button class="link" data-holdskip>Skip This Hold</button>'+
        '<button class="link" data-holdfinishidle>Finish Exercise</button></div>';
    } else if(hd.phase==='prep'){
      var remainMs=HOLD_PREP_MS-(Date.now()-hd.prepStartTs), n=Math.max(1,Math.ceil(remainMs/1000));
      body='<div class="hold-target">Get ready — target <b>'+s.target+'</b> seconds</div>'+
        '<div class="hold-big">'+n+'</div>'+
        '<button class="btn ghost" data-holdcancel>Cancel</button>';
    } else if(hd.phase==='running'||hd.phase==='paused'){
      var elapsed=holdElapsedMs(hd), remaining=Math.max(0,Math.ceil((s.target*1000-elapsed)/1000));
      var pct=Math.min(100,Math.round(elapsed/(s.target*1000)*100));
      body='<div class="hold-target">Target <b>'+s.target+'</b> seconds</div>'+
        '<div class="hold-big">'+remaining+'</div>'+
        '<div class="hold-progress"><i style="width:'+pct+'%"></i></div>'+
        '<div class="hold-btns"><button class="btn ghost" data-holdpause>'+(hd.phase==='paused'?'Resume':'Pause')+'</button>'+
        '<button class="btn danger" data-holdstop>Stop Early</button></div>';
    } else if(hd.phase==='stopped'){
      body='<div class="hold-result">'+hd.resultSec+' of '+s.target+' seconds completed</div>'+holdConfirmActions(cur,bl,false);
    } else {
      body='<div class="hold-result">Hold complete — '+hd.resultSec+' seconds</div>'+holdConfirmActions(cur,bl,true);
    }
    return '<div class="cur-card hold-card'+(hd&&hd.phase==='prep'?' hold-prep':'')+'" id="holdcard">'+meta+body+'</div>';
  }
  function holdConfirmActions(cur,bl,natural){
    var hasMore=cur.si+1<bl.sets.length;
    var primaryLabel=natural?'Completed Full Hold':(hasMore?'Continue to Next Hold':'Save Result');
    var btns='<button class="btn primary" data-holdconfirm>'+esc(primaryLabel)+'</button>'+
      '<button class="btn ghost" data-holdredo>Redo Hold</button>';
    if(!natural) btns+='<button class="link" data-holdend>End Exercise</button>';
    return '<div class="hold-btns">'+btns+'</div>';
  }
  function wireHoldCard(root){
    var w=UI.workout; if(!w) return;
    on('[data-holdstart]','click',function(){ var cur=locateCurrent(w); if(cur) startHold(w,cur.bi,cur.si); },root);
    on('[data-holdedit]','click',function(){ var cur=locateCurrent(w); if(cur) openHoldPrescriptionEditor(w,w.blocks[cur.bi]); },root);
    on('[data-holdskip]','click',function(){ var cur=locateCurrent(w); if(cur) skipHold(w,cur.bi,cur.si); },root);
    on('[data-holdfinishidle]','click',function(){ var cur=locateCurrent(w); if(cur&&confirm('Finish this exercise now? Remaining holds will be skipped.')) endHoldExerciseNow(w,cur.bi,cur.si,false); },root);
    on('[data-holdcancel]','click',function(){ cancelHoldPrep(w); },root);
    on('[data-holdpause]','click',function(){ toggleHoldPause(w); },root);
    on('[data-holdstop]','click',function(){ stopHoldEarly(w); },root);
    on('[data-holdredo]','click',function(){ redoHold(w); },root);
    on('[data-holdconfirm]','click',function(){ confirmHoldResult(w); },root);
    on('[data-holdend]','click',function(){ var hd=w.hold; if(hd&&confirm('End this exercise now? Remaining holds will be skipped.')) endHoldExerciseNow(w,hd.bi,hd.si,true); },root);
  }
  // Lightweight tap-stepper editor for the CURRENT block's hold prescription
  // (holds / seconds each / rest), reusing the same interaction idiom as
  // editBuilderBlock — offered only before the first hold of the exercise starts.
  function openHoldPrescriptionEditor(w,bl){
    var state={sets:bl.sets.length, seconds:bl.sets[0].target, rest:bl.restSecs};
    var limits={sets:[1,8],seconds:[5,180],rest:[10,300]};
    var step={sets:1,seconds:5,rest:5};
    function line(field,label,unit){
      return '<div class="ed-line"><span>'+label+'</span><div class="ep-target"><button data-dec="'+field+'">&minus;</button><b class="edv" data-f="'+field+'">'+state[field]+(unit||'')+'</b><button data-inc="'+field+'">+</button></div></div>';
    }
    var body='<div class="grip"></div><h2>Edit Hold Prescription</h2>'+
      line('sets','Holds','')+line('seconds','Seconds each','s')+line('rest','Rest between','s')+
      '<button class="btn primary" data-done>Done</button>';
    showSheet(body,function(sheet){
      ['sets','seconds','rest'].forEach(function(f){
        on('[data-dec="'+f+'"]','click',function(){ state[f]=Math.max(limits[f][0],state[f]-step[f]); refresh(f); },sheet);
        on('[data-inc="'+f+'"]','click',function(){ state[f]=Math.min(limits[f][1],state[f]+step[f]); refresh(f); },sheet);
      });
      function refresh(f){ var el=sheet.querySelector('.edv[data-f="'+f+'"]'); if(el) el.textContent=state[f]+((f==='sets')?'':'s'); }
      on('[data-done]','click',function(){ applyHoldPrescription(w,bl,state); closeSheet(); renderStrengthKeepScroll(); },sheet);
    });
  }
  function applyHoldPrescription(w,bl,state){
    var n=Math.max(1,state.sets), sec=Math.max(1,state.seconds);
    bl.sets=[]; for(var i=0;i<n;i++){ bl.sets.push({target:sec,unit:'sec',actual:sec,doneFlag:false}); }
    bl.restSecs=Math.max(0,state.rest);
    saveWorkoutState();
  }

  // The "next action" line, kept as its own sibling element (see above).
  function curNextHtml(bl,cur){
    var nxt=nextStepText(bl,cur);
    if(nxt) return '<div class="cur-next muted small">Next: '+esc(nxt)+'</div>';
    if(cur.kind==='ladder') return '<div class="cur-next muted small">Last step of the ladder</div>';
    return '';
  }
  function nextStepText(bl,cur){
    if(cur.kind==='ladder'){
      var rd=bl.rounds[cur.ri];
      if(cur.si+1<rd.steps.length) return rd.steps[cur.si+1].target+' reps';
      if(cur.ri+1<bl.rounds.length){
        var nr=bl.rounds[cur.ri+1];
        return 'Round '+(cur.ri+2)+' — '+nr.steps.map(function(s){return s.target;}).join('–');
      }
      return '';
    }
    if(cur.si+1<bl.sets.length){
      var ns=bl.sets[cur.si+1], unit=ns.unit==='sec'?'sec':'reps';
      return ns.amrap?'Max reps':(ns.target==null?'':ns.target+' '+unit);
    }
    return '';
  }
  function ladderOverview(bl,curRi){
    var chips=bl.rounds.map(function(rd,ri){
      var stepsTxt=rd.steps.map(function(s){return s.target;}).join('–');
      var allDone=rd.steps.every(function(s){return s.doneFlag;});
      var cls=allDone?'done':(ri===curRi?'current':'upcoming');
      var mark=allDone?'&#10003; ':(ri===curRi?'&#9679; ':'');
      return '<div class="round-chip '+cls+'"><span class="rc-lbl">Round '+(ri+1)+'</span><span class="rc-steps">'+mark+stepsTxt+'</span></div>';
    }).join('');
    return '<div class="round-overview">'+chips+'</div>';
  }
  function straightOverview(bl,curSi){
    var chips=bl.sets.map(function(s,si){
      var lbl=s.extra==='backoff'?'Back-off':s.extra==='pyramid2'?'Extra':'Set '+(si+1);
      if(s.skipped) return '<div class="round-chip skipped"><span class="rc-lbl">'+lbl+'</span><span class="rc-steps">Skipped</span></div>';
      var done=s.doneFlag, unit=s.unit==='sec'?'s':'', val=s.amrap?'Max':(s.target==null?'—':s.target+unit);
      var displayVal=(done&&s.unit==='sec')?s.actual+unit:val;
      var cls=(done?'done':(si===curSi?'current':'upcoming'))+(s.extra?' extra':'');
      var mark=done?'&#10003; ':(si===curSi?'&#9679; ':'');
      return '<div class="round-chip '+cls+'"><span class="rc-lbl">'+lbl+'</span><span class="rc-steps">'+mark+displayVal+'</span></div>';
    }).join('');
    return '<div class="round-overview">'+chips+'</div>';
  }
  // "X of Y planned reps completed" for the current pyramid block — computed
  // from the frozen sequence, never hard-coded, and excludes extra work.
  function pyramidProgressHtml(bl){
    if(bl.scheme!=='pyramid'||!bl.frozen) return '';
    var done=0;
    bl.sets.forEach(function(s){ if(s.doneFlag&&!s.extra) done+=s.actual; });
    return '<div class="muted small sp">'+done+' of '+(bl.plannedTotalReps||0)+' planned reps completed</div>';
  }

  function renderAdaptPrompt(w){
    var out='';
    if((w.lastRound&&!w.lastRound.rated)||(w.lastSet&&!w.lastSet.rated)){
      var label=w.lastRound?'How did that round feel?':'How did that set feel?';
      out+='<div class="adapt-card"><div class="section" style="margin-top:0">'+label+'</div>'+
        '<div class="opts adapt-opts">'+
        '<button class="pill" data-diff="easy">Easy</button>'+
        '<button class="pill" data-diff="appropriate">Right</button>'+
        '<button class="pill" data-diff="hard">Hard</button>'+
        '<button class="pill" data-diff="failed">Failed</button></div></div>';
    }
    // ONE overall rating after the whole (planned) Pyramid — never per-set,
    // and it never changes the frozen sequence or any saved default; it is
    // stored purely for History/coaching to read later.
    if(w.lastPyramid&&!w.lastPyramid.rated){
      out+='<div class="adapt-card"><div class="section" style="margin-top:0">How did the full pyramid feel?</div>'+
        '<div class="opts adapt-opts">'+
        '<button class="pill" data-pyrdiff="easy">Easy</button>'+
        '<button class="pill" data-pyrdiff="appropriate">Right</button>'+
        '<button class="pill" data-pyrdiff="hard">Hard</button>'+
        '<button class="pill" data-pyrdiff="failed">Failed</button></div></div>';
    }
    if(w.pendingOverride){
      var full=w.pendingOverride.full.join('–');
      out+='<div class="adapt-card override"><div class="adapt-note">Next round was reduced. Prefer to keep the full round?</div>'+
        '<button class="btn ghost sm" data-keepfull>Keep full round ('+full+')</button></div>';
    }
    return out;
  }

  function wireStrength(w){
    on('[data-cancel]','click',function(){ if(confirm('Cancel workout? Progress won\'t be saved.')){stopTimer();UI.workout=null;saveWorkoutState();setScreen('today');} });
    on('.set [data-step]','click',function(e){
      var set=e.currentTarget.closest('.set'), ref=stepTargetRef(w,set);
      if(ref){ ref.actual=Math.max(0,ref.actual+(+e.currentTarget.dataset.step)); saveWorkoutState(); renderStrengthKeepScroll(); }
    });
    on('.set [data-done]','click',function(e){ markDone(w,e.currentTarget.closest('.set')); });
    on('[data-diff]','click',function(e){ rateCurrent(w,e.currentTarget.dataset.diff); });
    on('[data-pyrdiff]','click',function(e){ ratePyramid(w,e.currentTarget.dataset.pyrdiff); });
    on('[data-keepfull]','click',function(){ overrideKeepFull(w); });
    on('[data-painflag]','click',function(){ w.pain=!w.pain; saveWorkoutState(); renderStrengthKeepScroll(); });
    on('[data-finish]','click',onFinishWorkout);
    on('[data-finishex]','click',onFinishWorkout);
    on('[data-addround]','click',addLadderRound);
    on('[data-addbackoff]','click',addPyramidBackoff);
    on('[data-addpyramid]','click',addAnotherPyramid);
    on('[data-savedefault]','click',function(e){ saveLadderDefault(+e.currentTarget.dataset.savedefault); });
    on('[data-enddaily]','click',function(){ if(UI.workout&&UI.workout.dailyExId){ finishDailyExercise(); } });
    on('[data-endladderrest]','click',function(){
      var lr=w.ladderRest; if(!lr) return;
      if(confirm('End the workout now? Round '+(lr.ri+1)+' hasn\'t started and will be removed; your '+lr.ri+' completed round'+(lr.ri===1?'':'s')+' will be saved.')) endLadderRestEarly(w);
    });
    on('[data-endsetrest]','click',function(){
      if(!w.setRest) return;
      if(confirm('End the workout now? The extra set hasn\'t started and will be removed; your completed Pyramid will be saved.')) endSetRestEarly(w);
    });
    wireHoldCard();
  }
  function stepTargetRef(w,set){
    var bl=w.blocks[+set.dataset.bi];
    if(set.dataset.kind==='ladder') return bl.rounds[+set.dataset.ri].steps[+set.dataset.si];
    return bl.sets[+set.dataset.si];
  }
  // Mark the current step/set done. Inter-STEP rest starts immediately (no
  // prompt). At a unit boundary (a ladder round's last step, or any straight
  // set) we ask difficulty FIRST; the rest starts only after the rating, so the
  // rest reflects any adaptation and the countdown never fights a re-render.
  function markDone(w,set){
    stopTimer();
    var bi=+set.dataset.bi, bl=w.blocks[bi];
    if(set.dataset.kind==='ladder'){
      var ri=+set.dataset.ri, si=+set.dataset.si, rd=bl.rounds[ri];
      rd.steps[si].doneFlag=true;
      if(w.pendingOverride&&w.pendingOverride.bi===bi&&w.pendingOverride.ri===ri) w.pendingOverride=null;
      var lastStep=si===rd.steps.length-1;
      saveWorkoutState();
      if(lastStep&&bl.adaptEnabled){ w.lastRound={bi:bi,ri:ri,rated:false}; renderStrength(); }  // ask, then rest on rate
      else { renderStrength(); if(locateCurrent(w)) startRest(lastStep?bl.restRoundSec:bl.restStepSec); }
    } else {
      finishStraightSet(w,bi,+set.dataset.si);
    }
  }
  // Complete one straight-block set (reps or timed hold) and route into the
  // shared difficulty-rating + rest flow — the single path every straight set
  // finishes through, whether logged via the reps stepper or the hold timer.
  // A Pyramid's FIRST set is a special case (see finishPyramidFirstSet): it
  // doesn't complete a set from an existing sequence, it CREATES one.
  function finishStraightSet(w,bi,si){
    var bl=w.blocks[bi];
    if(bl.scheme==='pyramid'&&!bl.frozen){ finishPyramidFirstSet(w,bi,si); return; }
    bl.sets[si].doneFlag=true;
    if(bl.scheme==='pyramid'){
      // Never per-set adapted (bl.adaptEnabled is always false — see
      // buildWorkout) — the descending sequence is frozen for the session.
      // The ORIGINAL planned sequence's last set asks ONE overall-difficulty
      // question instead of starting a rest (there's nothing left to rest
      // before); extra back-off/additional-pyramid sets never re-ask it.
      var isLastPlanned=bl.plannedSetCount&&si===bl.plannedSetCount-1&&!bl.sets[si].extra;
      if(isLastPlanned&&!bl.pyramidRated){
        w.lastPyramid={bi:bi,rated:false};
        saveWorkoutState(); renderStrength();
        return;
      }
      if(locateCurrent(w)) startSetRest(w,bi,bl.restSecs);
      saveWorkoutState(); renderStrength();
      return;
    }
    if(bl.adaptEnabled){ w.lastSet={bi:bi,si:si,rated:false}; saveWorkoutState(); renderStrength(); }  // ask, then rest
    else {
      if(locateCurrent(w)) startSetRest(w,bi,bl.restSecs);
      saveWorkoutState(); renderStrength();
    }
  }
  // The Pyramid's first set is completed: freeze the actual entered reps as
  // the starting value and generate the full descending sequence down to 1
  // in one shot. Validated so a zero/negative/NaN/absurd stepper value can
  // never produce a broken or runaway sequence.
  function finishPyramidFirstSet(w,bi,si){
    var bl=w.blocks[bi], first=bl.sets[si];
    var n=Duration.pyramidStartReps({startReps:first.actual});
    first.target=n; first.actual=n; first.doneFlag=true;
    for(var r=n-1;r>=1;r--){ bl.sets.push({target:r,actual:r,unit:'reps',doneFlag:false}); }
    bl.frozen=true; bl.plannedSetCount=bl.sets.length; bl.plannedTotalReps=n*(n+1)/2;
    if(locateCurrent(w)) startSetRest(w,bi,bl.restSecs);
    saveWorkoutState(); renderStrength();
  }
  function firstFailedStep(rd){
    for(var i=0;i<rd.steps.length;i++){ if(rd.steps[i].actual<rd.steps[i].target) return i+1; }
    return rd.steps.length;
  }
  function applyRoundPrescription(rd,steps){
    rd.steps=steps.map(function(tg){return {target:tg,actual:tg,doneFlag:false};});
  }
  function rateCurrent(w,diff){
    if(w.lastRound&&!w.lastRound.rated){
      var bl=w.blocks[w.lastRound.bi], rd=bl.rounds[w.lastRound.ri];
      rd.rated=true; rd.difficulty=diff; w.lastRound.rated=true; w.lastRoundDifficulty=diff;
      var steps=rd.steps.map(function(s){return s.target;});
      var failedAt=diff===Adapt.FAILED?firstFailedStep(rd):null;
      var result=Adapt.adaptNextRound(diff,steps,failedAt);
      w.adaptations.push({type:'round',bi:w.lastRound.bi,ri:w.lastRound.ri,difficulty:diff,result:result});
      var nextRd=bl.rounds[w.lastRound.ri+1];
      if(nextRd){
        applyRoundPrescription(nextRd,result.steps);
        nextRd.adaptedNote=result.explanation; nextRd.reduced=result.reduced;
        w.pendingOverride=result.reduced?{bi:w.lastRound.bi,ri:w.lastRound.ri+1,full:steps.slice()}:null;
      } else { w.pendingOverride=null; }
      if(result.roundRestDelta) bl.restRoundSec=Adapt.applyRestDelta(bl.restRoundSec,result.roundRestDelta);
      w.lastRound=null;
      saveWorkoutState(); renderStrength();
      if(locateCurrent(w)) startRest(bl.restRoundSec);   // inter-round rest AFTER the rating
    } else if(w.lastSet&&!w.lastSet.rated){
      var bl2=w.blocks[w.lastSet.bi], lastSet=bl2.sets[w.lastSet.si];
      var res=Adapt.adaptNext(diff,lastSet);
      w.lastSetDifficulty=diff;
      w.adaptations.push({type:'set',bi:w.lastSet.bi,si:w.lastSet.si,difficulty:diff,result:res});
      var nx=findNextUndoneSet(bl2,w.lastSet.si);
      if(nx!=null){
        var ns=bl2.sets[nx];
        if(res.targetDelta!==0){ ns.target=Adapt.applyTargetDelta(ns.target,res.targetDelta,ns.unit); ns.actual=ns.target||ns.actual; }
        ns.adapted=res.explanation;
      }
      if(res.restDelta!==0) bl2.restSecs=Adapt.applyRestDelta(bl2.restSecs,res.restDelta);
      w.lastSet.rated=true; w.lastSet=null;
      saveWorkoutState(); renderStrength();
      if(locateCurrent(w)) startRest(bl2.restSecs);       // rest AFTER the rating
    }
  }
  // The ONE overall Pyramid-session rating (Section 2). Stored on the block
  // purely as data for History/coaching — it never mutates the completed
  // sequence, any set's target/actual, or a saved default.
  function ratePyramid(w,diff){
    var lp=w.lastPyramid; if(!lp||lp.rated) return;
    var bl=w.blocks[lp.bi];
    bl.pyramidDifficulty=diff; bl.pyramidRated=true; lp.rated=true;
    w.lastPyramid=null;
    saveWorkoutState(); renderStrength();
  }
  function overrideKeepFull(w){
    if(!w.pendingOverride) return;
    var bl=w.blocks[w.pendingOverride.bi], rd=bl.rounds[w.pendingOverride.ri];
    applyRoundPrescription(rd,w.pendingOverride.full);
    rd.adaptedNote='Kept the full round ('+w.pendingOverride.full.join('–')+') by your choice.'; rd.reduced=false;
    w.pendingOverride=null;
    saveWorkoutState(); renderStrengthKeepScroll();
  }
  function findNextUndoneSet(bl,fromSi){
    for(var si=fromSi+1;si<bl.sets.length;si++){ if(!bl.sets[si].doneFlag) return si; }
    return null;
  }
  function renderStrengthKeepScroll(){var y=window.scrollY;renderStrength();window.scrollTo(0,y);}

  // ---- rest timer with audio, countdown, pause, +30s ------------------------
  // `opts` is optional and purely additive — every existing call site passes
  // none and gets EXACTLY the previous behavior (label "Rest", no hooks).
  // `opts.label` overrides the timer's caption; `opts.onDone` fires once when
  // the rest completes naturally OR is skipped; `opts.onToggle`/`opts.onAdd30`
  // let a caller mirror Pause/Resume/+30s into its own persisted state
  // without this shared timer having to know who's using it.
  // The time left is read from the clock (an end time), never counted down tick
  // by tick: a phone that locks, or another app in front, stops the ticks but
  // not the rest, and the screen is right again the moment the app is back.
  // `opts.endAt` (a running rest) / `opts.remMs` (a paused one) put a rest that
  // is already under way back on screen. Time that passed while the app was
  // asleep plays no catch-up ticks, and a rest found over only on return is
  // shown over without its sound; it completes once either way.
  function startRest(secs,opts){
    opts=opts||{};
    stopTimer();
    var el=document.getElementById('rest'); if(!el)return;
    UI.timerPaused=!!opts.paused;
    if(UI.timerPaused) UI.timerRemMs=opts.remMs!=null?opts.remMs:secs*1000;
    else UI.timerRemMs=(opts.endAt!=null?opts.endAt:Date.now()+secs*1000)-Date.now();
    UI.timerEnd=Date.now()+UI.timerRemMs;
    UI.timerLeft=leftNow();
    if(UI.timerLeft<=0&&!UI.timerPaused){ finish(Date.now()-UI.timerEnd>1500); return; }
    render();
    var gen={}; UI.timerGen=gen; UI.timerTick=tick; UI.timerArm=arm; arm();
    // The 1-second tick falls on the end time's own seconds, so the display, the
    // 3-2-1 and the end come on time when a rest is put back on screen part-way
    // through a second (a redraw) or resumed.
    function arm(){
      if(UI.timer) clearInterval(UI.timer);
      var ms=UI.timerPaused?0:((UI.timerEnd-Date.now())%1000+1000)%1000;
      UI.timer=setTimeout(function(){ if(UI.timerGen!==gen) return; UI.timer=setInterval(tick,1000); tick(); },ms);
    }
    function leftNow(){ return Math.max(0,Math.ceil((UI.timerPaused?UI.timerRemMs:UI.timerEnd-Date.now())/1000)); }
    function tick(){
      if(UI.timerGen!==gen||UI.timerPaused) return;
      var left=leftNow(); if(left===UI.timerLeft&&left>0) return;   // the same second: nothing to draw or play (a rest at 0 still completes)
      var late=UI.timerLeft-left>1;                          // several seconds at once: the app was asleep
      UI.timerLeft=left;
      if(left<=3&&left>0&&!late&&settings().timer.countdown) playCountdownTick();
      if(left<=0){ finish(Date.now()-UI.timerEnd>1500); return; }
      render();
    }
    function finish(quiet){
      stopTimer();   // first, so a rest can only complete once
      if(!quiet&&settings().timer.sound) playBeep();
      if(!quiet&&settings().timer.vibrate) vibrate([100,50,100,50,200]);
      el.innerHTML='<div class="timer"><div class="muted small">Rest complete!</div><div class="t ready-pulse">GO</div>'+(opts.doneHtml?'<div class="fp-upnext">'+opts.doneHtml+'</div>':'')+'</div>';
      if(opts.onDone) opts.onDone();
    }
    function render(){
      el.innerHTML='<div class="timer"><div class="muted small">'+esc(opts.label||'Rest')+'</div><div class="t">'+fmt(UI.timerLeft)+'</div>'+(opts.sub?'<div class="fp-upnext">'+opts.sub+'</div>':'')+
        '<div class="timer-btns">'+
        '<button class="link" data-tpause>'+(UI.timerPaused?'Resume':'Pause')+'</button>'+
        '<button class="link" data-t30>+30s</button>'+
        '<button class="link" data-tskip>Skip</button></div></div>';
      wireTimerBtns(el,opts);
    }
  }
  function wireTimerBtns(el,opts){
    opts=opts||{};
    var pauseBtn=el.querySelector('[data-tpause]');
    var addBtn=el.querySelector('[data-t30]');
    var skipBtn=el.querySelector('[data-tskip]');
    if(pauseBtn) pauseBtn.onclick=function(){
      // pausing keeps what was left (and shows it); resuming sets a new end time
      // from it, with the tick in step with it again
      if(UI.timerPaused) UI.timerEnd=Date.now()+UI.timerRemMs; else UI.timerRemMs=Math.max(0,UI.timerEnd-Date.now());
      UI.timerPaused=!UI.timerPaused;
      if(UI.timerPaused){ UI.timerLeft=Math.ceil(UI.timerRemMs/1000); var tp=el.querySelector('.t'); if(tp) tp.textContent=fmt(UI.timerLeft); }
      else if(UI.timerArm) UI.timerArm();
      pauseBtn.textContent=UI.timerPaused?'Resume':'Pause';
      if(opts.onToggle) opts.onToggle(UI.timerPaused);
    };
    if(addBtn) addBtn.onclick=function(){
      UI.timerLeft+=30; UI.timerEnd+=30000; UI.timerRemMs+=30000;
      var t=el.querySelector('.t'); if(t) t.textContent=fmt(UI.timerLeft);
      if(opts.onAdd30) opts.onAdd30();
    };
    if(skipBtn) skipBtn.onclick=function(){stopTimer();el.innerHTML='';if(opts.onDone) opts.onDone();};
  }
  function stopTimer(){ if(UI.timer){clearInterval(UI.timer);UI.timer=null;} UI.timerTick=null; UI.timerArm=null; UI.timerGen=null; }
  // Back from the background (another app, a locked screen): the rest and the
  // EMOM / AMRAP clock are brought up to the real time at once.
  function catchUpTimers(){ if(document.visibilityState==='hidden') return; if(UI.timerTick) UI.timerTick(); if(clock&&clock.tick) clock.tick(); }
  document.addEventListener('visibilitychange',catchUpTimers);
  window.addEventListener('pageshow',catchUpTimers);
  window.addEventListener('focus',catchUpTimers);
  function fmt(s){if(s<0)s=0;var m=Math.floor(s/60),ss=s%60;return m+':'+(ss<10?'0':'')+ss;}

  function collectExResults(w){
    var exRes={};
    function record(id,actual,unit,doneFlag){
      if(!doneFlag&&!actual) return;
      if(!exRes[id]) exRes[id]={};
      if(unit==='sec') exRes[id].bestSeconds=Math.max(exRes[id].bestSeconds||0,actual);
      else exRes[id].bestReps=Math.max(exRes[id].bestReps||0,actual);
    }
    w.blocks.forEach(function(bl){
      if(bl.kind==='ladder') bl.rounds.forEach(function(rd){rd.steps.forEach(function(st){record(bl.exId,st.actual,'reps',st.doneFlag);});});
      else bl.sets.forEach(function(s){record(bl.exId,s.actual,s.unit,s.doneFlag);});
    });
    return exRes;
  }
  function finishStrength(){
    stopTimer(); var w=UI.workout, world=worldsById(w.worldId);
    // Day-assembled workouts use a synthetic template id (day_*) — fall back to
    // a plain strength descriptor so completion/summary still work.
    var t=Data.templates[w.templateId]||{id:w.templateId,type:'strength',difficulty:'Medium',name:'Workout'};
    // EVIDENCE TAP — before collectExResults reduces every block to a best
    // value per exercise.
    tapWorkoutEvidence(w);
    var exRes=collectExResults(w);
    var ws=WS(w.worldId);
    var session={id:'cs_'+Date.now(),kind:'strength',templateId:t.id,worldId:w.worldId,date:new Date().toISOString(),
      exResults:exRes,targetNodeIds:[ws.focus.primary,ws.focus.supporting].filter(Boolean),pain:w.pain,
      hardPull:(t.type==='strength'||t.type==='power'),difficulty:t.difficulty,adaptations:w.adaptations};
    var res=Progress.applyStrength(world,ws.nodes,session,Data.exercises);
    ws.nodes=res.states; recomputeFocus(world,ws); saveWS(w.worldId,ws);
    var bench=Store.getBench(); Object.keys(res.bench||{}).forEach(function(k){bench[k]=Math.max(bench[k]||0,res.bench[k]);}); Store.setBench(bench);
    var sessions=Store.getSessions(); sessions.push(session); Store.setSessions(sessions);
    invalidateGoals();
    UI.workout=null; saveWorkoutState();
    showSummary(world,res,session);
  }

  // ---- climbing logger ------------------------------------------------------
  // `opts.dailyLinked` marks a session started from the Today queue's climbing
  // base item (vs. a freeform Skill Map start) so finishing it can sync that
  // queue item to completed without assuming every climb belongs to today.
  function startClimbing(t,opts){
    opts=opts||{};
    var world=activeWorld(), ws=WS(UI.worldId), cm=contentMap(world);
    var techFocus=[ws.focus.primary,ws.focus.supporting].filter(Boolean).filter(function(id){var n=cm[id];return n&&(n.type==='skill'||n.type==='foundation'||n.type==='strength');});
    // The canonical execution-start point for climbing, so the identity is
    // minted here — once — and persisted with the snapshot for resume.
    UI.climb={templateId:t.id,worldId:UI.worldId,warm:false,problems:[],rpe:3,finger:2,skin:2,techFocus:techFocus,cur:{grade:'V2',style:null,result:null},dailyLinked:!!opts.dailyLinked,
      workoutId:newExecutionId('c'),startedAt:new Date().toISOString()};
    saveWorkoutState();
    window.scrollTo(0,0); // the Start button may have been below the fold — open at the top
    renderClimbing();
  }
  function renderClimbing(){
    var c=UI.climb, t=Data.templates[c.templateId], world=worldsById(c.worldId), cm=contentMap(world);
    var grades=['V0','V1','V2','V3','V4','V5','V6'];
    var probList=c.problems.map(function(p,i){return '<div class="prob"><div class="ph"><b>'+esc(p.grade)+' &middot; '+esc(styleLabel(p.style))+'</b><span class="badge" style="background:rgba(56,189,248,.15);color:var(--accent)">'+esc(resultLabel(p.result))+'</span></div>'+(p.note?'<div class="muted small">'+esc(p.note)+'</div>':'')+'<div><button class="link" data-del="'+i+'">Delete</button></div></div>';}).join('');
    var focusNames=c.techFocus.map(function(id){return cm[id]?cm[id].name:id;});
    // Left = session objective + current problem (the active task): goal,
    // warmup, grade/style/result pickers. Right = logged problems/attempts,
    // rest timer, finger/skin checks + finish. In portrait the two wrapper
    // divs stack in this same order, unchanged from before.
    var left=''+
      '<div class="rec"><div class="kick">Session Goal</div><div class="name" style="font-size:17px">'+esc(t.focus||'')+'</div>'+
      '<div class="meta"><span>Target: '+esc(t.targetGrade||'—')+'</span><span>'+durationText(t)+'</span></div>'+
      (focusNames.length?'<div class="foci"><span class="tag gold">'+ICON.star+' '+esc(focusNames.join(' &middot; '))+'</span></div>':'')+'</div>'+
      '<label class="pill '+(c.warm?'on':'')+'" data-warm style="margin:6px 0">'+(c.warm?'&#10003; ':'')+'Gradual warmup completed</label>'+
      '<div class="section">Current Problem</div><div class="card tight">'+
      '<div class="muted small">Grade</div><div class="grade-pick" data-grades>'+grades.map(function(g){return '<button class="pill '+(c.cur.grade===g?'on':'')+'" data-g="'+g+'">'+g+'</button>';}).join('')+'</div>'+
      '<div class="muted small sp">Style</div><div class="opts" data-styles>'+Data.climbStyles.map(function(s){return '<button class="pill '+(c.cur.style===s.v?'on':'')+'" data-s="'+s.v+'">'+esc(s.label)+'</button>';}).join('')+'</div>'+
      '<div class="muted small sp">Result</div><div class="opts" data-results>'+Data.climbResults.map(function(r){return '<button class="pill '+(c.cur.result===r.v?'on':'')+'" data-r="'+r.v+'">'+esc(r.label)+'</button>';}).join('')+'</div>'+
      '<button class="btn primary sp" data-add '+(c.cur.result?'':'disabled')+'>Add Problem to Log</button></div>';
    var right=''+
      (probList?'<div class="section">Logged Problems</div>'+probList:'')+
      '<div id="rest"></div>'+
      '<div class="section">Session Summary</div><div class="card tight">'+
      seg2('rpe','Overall Effort (RPE)',c.rpe,['1','2','3','4','5'])+
      seg2('finger','Fingers',c.finger,['Sensitive','OK','Good'])+
      seg2('skin','Skin',c.skin,['Sensitive','OK','Good'])+'</div>'+
      '<button class="btn primary" data-finish '+(c.problems.length?'':'disabled')+'>Finish &amp; Save Session</button>';
    var html=''+
      '<div class="wk-top"><div class="between"><button class="link" data-cancel>&lsaquo; Cancel</button><b>'+esc(t.name)+'</b><span class="muted small">'+c.problems.length+' problems</span></div></div>'+
      '<div class="climb-grid"><div class="climb-left">'+left+'</div><div class="climb-right">'+right+'</div></div>';
    app.innerHTML=''; app.appendChild(h('<div class="scr">'+html+'</div>'));
    on('[data-cancel]','click',function(){ if(confirm('Cancel session? Progress won\'t be saved.')){UI.climb=null;saveWorkoutState();setScreen('today');} });
    on('[data-warm]','click',function(){c.warm=!c.warm;saveWorkoutState();renderClimbing();});
    on('[data-grades] .pill','click',function(e){c.cur.grade=e.currentTarget.dataset.g;renderClimbing();});
    on('[data-styles] .pill','click',function(e){c.cur.style=e.currentTarget.dataset.s;renderClimbing();});
    on('[data-results] .pill','click',function(e){c.cur.result=e.currentTarget.dataset.r;renderClimbing();});
    on('[data-add]','click',function(){ if(!c.cur.result)return; c.problems.push({grade:c.cur.grade,style:c.cur.style||'vertical',result:c.cur.result}); c.cur={grade:c.cur.grade,style:null,result:null}; saveWorkoutState();renderClimbing(); });
    on('[data-del]','click',function(e){ c.problems.splice(+e.currentTarget.dataset.del,1); saveWorkoutState();renderClimbing(); });
    on('[data-seg]','click',function(e){c[e.currentTarget.dataset.seg]=+e.currentTarget.dataset.v;saveWorkoutState();renderClimbing();});
    on('[data-finish]','click',finishClimbing);
  }
  function seg2(k,label,val,opts){return '<div class="rdy-row"><span class="lbl">'+esc(label)+'</span><div class="seg">'+opts.map(function(o,i){return '<button data-seg="'+k+'" data-v="'+(i+1)+'" class="'+(val===i+1?'on':'')+'">'+esc(o)+'</button>';}).join('')+'</div></div>';}
  function styleLabel(v){var s=Data.climbStyles.filter(function(x){return x.v===v;})[0];return s?s.label:v;}
  function resultLabel(v){var r=Data.climbResults.filter(function(x){return x.v===v;})[0];return r?r.label:v;}
  function finishClimbing(){
    stopTimer(); var c=UI.climb, world=worldsById(c.worldId), t=Data.templates[c.templateId], ws=WS(c.worldId);
    var hardPull=c.problems.some(function(p){return ['V3','V4','V5','V6'].indexOf(p.grade)>=0;})||t.type==='project'||t.type==='power';
    var session={id:'cc_'+Date.now(),kind:'climbing',templateId:t.id,worldId:c.worldId,date:new Date().toISOString(),
      problems:c.problems,techniqueFocus:c.techFocus,targetNodeIds:[ws.focus.primary,ws.focus.supporting].filter(Boolean),
      rpe:c.rpe,finger:c.finger,skin:c.skin,hardPull:hardPull,difficulty:t.difficulty};
    // EVIDENCE TAP — an ActivityObservation, not a PerformanceObservation: a
    // climb produces real load but no criterion-bearing measurement.
    tapClimbEvidence(c,session);
    var res=Progress.applyClimbing(world,ws.nodes,session);
    ws.nodes=res.states; recomputeFocus(world,ws); saveWS(c.worldId,ws);
    var sessions=Store.getSessions(); sessions.push(session); Store.setSessions(sessions);
    recordClimbLoad(session); // feed the weekly load model (affects Monday etc.)
    if(c.dailyLinked){
      completeTodayBaseItem(todayDayId(),'bouldering',{type:'climbing',name:'Climbing Session',
        plannedText:'Climbing session', actualText:session.problems.length+' problem'+(session.problems.length===1?'':'s')+' logged'});
    }
    UI.climb=null; saveWorkoutState();
    showSummary(world,res,session);
  }

  // Map a completed climbing session onto the weekly plan's climbing day so its
  // difficulty / pulling / grip load can shape Monday and the rest of the week
  // (Part 5). Derived from what the logger already captures — explainable, not
  // invented: RPE → difficulty, hard grades → pulling, sensitive fingers → grip.
  function recordClimbLoad(session){
    var p=getPlan(); p.dayLog=p.dayLog||{};
    var climbDayId=0; // Sunday in the approved plan
    var difficulty=session.rpe>=4?'hard':(session.rpe===3?'moderate':'easy');
    var log=p.dayLog[climbDayId]||{};
    log.completed=true;
    log.climb={ difficulty:difficulty,
      pullingLoad:session.hardPull?'high':'moderate',
      gripLoad:(session.finger!=null&&session.finger<=1)?'high':'moderate',
      elbow:'ok' };
    p.dayLog[climbDayId]=log; savePlan(p);
  }

  // ---- post-session summary + unlock ----------------------------------------
  function showSummary(world,res,session){
    var cm=contentMap(world);
    var unlocked=(res.unlocked||[]).map(function(id){return cm[id];}).filter(Boolean);
    function proceed(){
      var ws=WS(UI.worldId);
      var affected=(session.targetNodeIds||[]).map(function(id){return cm[id];}).filter(Boolean);
      // No "Recommended Next" / max-test suggestion here — a completed volume
      // workout never turns into an assessment (Part 8).
      var html='<div class="hero" style="text-align:center;padding-top:20px"><div class="badge" style="background:rgba(61,220,151,.15);color:var(--good);margin-bottom:8px">Workout Saved</div><h1>Nice Work!</h1></div>'+
        '<div class="card"><div class="section" style="margin-top:0">Progress</div>'+
        (affected.length?affected.map(function(n){return '<div class="crit"><span>'+esc(n.name)+' — '+esc(Engine.progressText(n,ws.nodes))+'</span></div>';}).join(''):'<p class="muted small">Data updated.</p>')+'</div>'+
        (unlocked.length?'<div class="card ok" style="border-color:var(--focus)"><div class="section" style="margin-top:0">New Skills Unlocked</div>'+unlocked.map(function(n){return '<div class="crit done"><span class="ck">'+ICON.check+'</span><span>'+esc(n.name)+'</span></div>';}).join('')+'</div>':'')+
        '<button class="btn primary" data-today>Back to Today</button>';
      window.scrollTo(0,0);
      app.innerHTML=''; app.appendChild(h('<div class="scr">'+html+'</div>'));
      on('[data-today]','click',function(){setScreen('today');});
    }
    if(unlocked.length){
      var box=h('<div class="unlock"><div class="box"><div class="ring">'+ICON.star+'</div><h2>New Skill Unlocked!</h2><p class="muted">'+esc(unlocked[0].name)+(unlocked.length>1?' and '+(unlocked.length-1)+' more':'')+'</p><button class="btn primary" data-ok>Continue</button></div></div>');
      document.body.appendChild(box); box.querySelector('[data-ok]').onclick=function(){box.remove();proceed();};
    } else proceed();
  }

  // ---- Progress -------------------------------------------------------------
  // Progress / History (Round 4). A weekly completion summary keyed to the
  // plan's requirements, plus a chronological, expandable workout history with
  // per-session Delete / Exclude / Mark-as-test controls that recompute stats.
  var histFilter='all';
  function renderProgress(){
    var world=activeWorld(), ws=WS(UI.worldId), cm=contentMap(world);
    var plan=getPlan();
    var allSessions=(Store.getSessions()||[]);
    var completed=world.nodes.filter(function(n){return Engine.isComplete(n,ews(ws,world));});
    var primary=ws.focus.primary?cm[ws.focus.primary]:null;

    // ── weekly completion summary (Part 12) ──
    var sum=Daily.weeklySummary(allSessions,plan,Date.now());
    var sumRows=sum.lines.filter(function(l){return l.target>0||l.done>0;}).map(function(l){
      var met=l.target>0&&l.done>=l.target;
      var pct=l.target>0?Math.min(100,Math.round(l.done/l.target*100)):(l.done?100:0);
      return '<div class="sum-row"><div style="flex:1"><div class="sum-nm">'+esc(l.label)+(l.optional?' <span class="muted tiny">(optional)</span>':'')+'</div>'+
        '<div class="sum-bar"><i class="'+(met?'met':'')+'" style="width:'+pct+'%"></i></div></div>'+
        '<div class="sum-ct'+(met?' met':'')+'">'+l.done+(l.target>0?' / '+l.target:'')+(met?' &#10003;':'')+'</div></div>';
    }).join('');
    var weeklyCard='<div class="section" style="margin-top:0">This Week</div>'+
      '<div class="card tight">'+
      '<div class="between" style="margin-bottom:6px"><b>'+sum.dailySessions+' workout'+(sum.dailySessions===1?'':'s')+' completed</b>'+
      '<span class="muted small">'+sum.pullReps+' pull-up reps'+(sum.ladderRounds?' &middot; '+sum.ladderRounds+' ladder rounds':'')+'</span></div>'+
      (sumRows||'<p class="muted small">No completed exercises yet this week.</p>')+
      '</div>';

    // ── pull-up max over time (kept) ──
    var chart='';
    if(world.id==='muscleup'){
      var bench0=Store.getBench();
      var pts=[];
      allSessions.slice().sort(function(a,b){return new Date(a.date)-new Date(b.date);}).forEach(function(s){
        if(s.excluded) return;
        var best=0; Daily.sessionExercises(s).forEach(function(e){ if((e.type||Daily.typeOf(e.exId))==='ladder'||(e.type||Daily.typeOf(e.exId))==='pyramid'||e.exId==='pullup') best=Math.max(best,e.bestReps||0); });
        if(best>0) pts.push({v:best,d:s.date});
      });
      if(pts.length){var mx=Math.max.apply(null,pts.map(function(p){return p.v;}));chart='<div class="section">Pull-Up Best Set Over Time</div><div class="chart">'+pts.slice(-8).map(function(p){return '<div class="bar" style="height:'+Math.round(p.v/mx*80)+'px"><span>'+p.v+'</span><em>'+new Date(p.d).toLocaleDateString('en-US',{day:'numeric',month:'numeric'})+'</em></div>';}).join('')+'</div>';}
    } else {
      var worldSessions=allSessions.filter(function(s){return s.worldId===UI.worldId&&!s.excluded;});
      var byGrade={}; worldSessions.forEach(function(s){(s.problems||[]).forEach(function(p){if(p.result==='send'||p.result==='flash'){byGrade[p.grade]=(byGrade[p.grade]||0)+1;}});});
      var gs=Object.keys(byGrade).sort(); if(gs.length){var gm=Math.max.apply(null,gs.map(function(g){return byGrade[g];}));chart='<div class="section">Sends by Grade</div><div class="chart">'+gs.map(function(g){return '<div class="bar" style="height:'+Math.round(byGrade[g]/gm*80)+'px"><span>'+byGrade[g]+'</span><em>'+g+'</em></div>';}).join('')+'</div>';}
    }

    // ── exercise progress summaries (Part 15): best per exercise type, all time ──
    var perType={};
    allSessions.forEach(function(s){ if(s.excluded) return; Daily.sessionExercises(s).forEach(function(e){
      if(e.state&&e.state!=='completed') return;
      var t=e.type||Daily.typeOf(e.exId); var o=perType[t]||(perType[t]={count:0,best:0,rounds:0,sec:0});
      o.count++; o.best=Math.max(o.best,e.bestReps||0); o.rounds+=(e.actualRounds||0); o.sec=Math.max(o.sec,e.bestSeconds||0);
    }); });
    var typeNames={ladder:'Pull-Up Ladder',pyramid:'Pull-Up Pyramid',pistol:'Pistol Squat',t2b:'Toes-to-Bar',hold:'Holds',ring:'Ring Support',climbing:'Climbing',pull:'Pulling',push:'Pushing',legs:'Legs',grip:'Grip',skill:'Skill Work',arms:'Arms',other:'Other'};
    var exSummary=Object.keys(perType).map(function(t){var o=perType[t];
      var detail=o.best?('best '+o.best+' reps'):(o.sec?('best '+o.sec+'s'):(o.count+'×'));
      return '<div class="sum-row"><div class="sum-nm">'+esc(typeNames[t]||cap(t))+'</div><div class="muted small" style="text-align:right">'+o.count+' session'+(o.count===1?'':'s')+' &middot; '+detail+'</div></div>';
    }).join('');

    var bench=Store.getBench();
    var left=''+
      weeklyCard+
      '<div class="card tight" style="margin-top:12px"><div class="between"><div><div style="font-size:26px;font-weight:900;color:var(--accent)">'+completed.length+'</div><div class="muted small">Skills Completed</div></div>'+
      '<div><div style="font-size:26px;font-weight:900">'+allSessions.filter(function(s){return !s.excluded;}).length+'</div><div class="muted small">Total Sessions</div></div>'+
      '<div><div style="font-size:26px;font-weight:900">'+sum.dailySessions+'</div><div class="muted small">This Week</div></div></div></div>'+
      chart+
      (exSummary?'<div class="section">By Exercise</div><div class="card tight">'+exSummary+'</div>':'')+
      (world.id==='muscleup'&&bench.pullup_max?'<div class="section">Personal Records</div><table class="kv"><tr><td>Pull-Up Best</td><td>'+bench.pullup_max+'</td></tr>'+(bench.dips_max?'<tr><td>Dip Max</td><td>'+bench.dips_max+'</td></tr>':'')+'</table>':'');

    // ── workout history (Parts 13-14) ──
    var right=historyHtml(allSessions);

    var html=''+
      '<h1>Progress</h1><p class="muted small">'+esc(world.name)+(primary?' &middot; Focus: '+esc(primary.name):'')+'</p>'+
      '<div class="progress-grid"><div class="progress-left">'+left+'</div><div class="progress-right">'+right+'</div></div>'+
      '<p class="footnote muted tiny sp">Data is based on completed workouts and Pull-Up Coach history (read-only). Old standalone entries are labelled.</p>';
    var wrap=shell(html,'progress');
    on('[data-hfilter]','click',function(e){ histFilter=e.currentTarget.dataset.hfilter; renderProgress(); },wrap);
    on('[data-htoggle]','click',function(e){ var id=e.currentTarget.dataset.htoggle; UI.histOpen=(UI.histOpen===id?null:id); renderProgress(); },wrap);
    on('[data-hdelete]','click',function(e){ deleteSession(e.currentTarget.dataset.hdelete); },wrap);
    on('[data-hexclude]','click',function(e){ toggleExclude(e.currentTarget.dataset.hexclude); },wrap);
    on('[data-htest]','click',function(e){ toggleTest(e.currentTarget.dataset.htest); },wrap);
  }
  var WEEKDAY_ABBR=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  var TYPE_LABEL={ladder:'Ladder',pyramid:'Pyramid',pistol:'Pistol',t2b:'T2B',hold:'Hold',ring:'Ring',climbing:'Climb',pull:'Pull',push:'Push',legs:'Legs',grip:'Grip',skill:'Skill',arms:'Arms',assessment:'Test',other:'Other'};
  function historyHtml(allSessions){
    var entries=Daily.historyEntries(allSessions);
    // filter chips: All + the types present
    var typesPresent={}; entries.forEach(function(en){ en.types.forEach(function(t){typesPresent[t]=true;}); });
    var chips=['all'].concat(Object.keys(typesPresent));
    var chipHtml=chips.map(function(t){return '<button class="hist-fchip'+(histFilter===t?' on':'')+'" data-hfilter="'+esc(t)+'">'+esc(t==='all'?'All':(TYPE_LABEL[t]||cap(t)))+'</button>';}).join('');
    var shown=entries.filter(function(en){ return histFilter==='all'||en.types.indexOf(histFilter)>=0; });
    var list=shown.length?shown.map(function(en){ return historyItem(en); }).join(''):'<p class="muted small">No workouts recorded yet.</p>';
    return '<div class="section">Workout History</div>'+
      '<div class="hist-filters">'+chipHtml+'</div>'+list;
  }
  function historyItem(en){
    var open=UI.histOpen===en.id;
    var d=new Date(en.date);
    var dateStr=WEEKDAY_ABBR[en.weekday]+' '+d.toLocaleDateString('en-US',{day:'numeric',month:'short'});
    var tags=en.types.map(function(t){return '<span class="hist-tag">'+esc(TYPE_LABEL[t]||t)+'</span>';}).join('');
    var clsBadge='<span class="hist-badge cls-'+esc(en.classification)+'">'+esc(en.classLabel)+'</span>';
    var badges=clsBadge+(en.excluded&&en.classification!=='test'?'<span class="hist-badge">Excluded</span>':'');
    var body='';
    if(open){
      var exLines=en.exercises.map(function(e){
        var nm=e.name||(Week.EX[e.exId]?Week.EX[e.exId].name:e.exId);
        var val=e.actualText||(e.actualReps!=null?e.actualReps+' reps':(e.reps!=null?e.reps+' reps':''));
        return '<div class="hist-ex"><span>'+esc(nm)+'</span><b>'+esc(val||'—')+'</b></div>';
      }).join('')||'<div class="hist-ex"><span>No exercise detail</span><b>—</b></div>';
      body='<div class="hist-body">'+exLines+
        (en.reason?'<div class="muted small sp">'+esc(en.reason)+'</div>':'')+
        '<div class="hist-actions">'+
        '<button class="link" data-htest="'+esc(en.id)+'">'+(en.classification==='test'?'Make it count':'Mark as test')+'</button>'+
        '<button class="link" data-hexclude="'+esc(en.id)+'">'+(en.excluded?'Include in stats':'Exclude from stats')+'</button>'+
        '<button class="link danger" data-hdelete="'+esc(en.id)+'">Delete</button>'+
        '</div></div>';
    }
    return '<div class="hist-item'+(en.excluded?' excluded':'')+'">'+
      '<div class="hist-h" data-htoggle="'+esc(en.id)+'"><span class="hist-date">'+esc(dateStr)+'</span><span class="hist-nm">'+esc(en.name)+'</span><span class="muted small">'+(open?'&#9652;':'&#9662;')+'</span></div>'+
      (tags||badges?'<div class="hist-tags">'+tags+badges+'</div>':'')+
      body+'</div>';
  }
  function recomputeBenchFromSessions(){
    var b=Daily.recomputeBench(Store.getSessions()||[]);
    var bench=Store.getBench(); bench.pullup_max=b.pullup_max||0; Store.setBench(bench);
  }
  function deleteSession(id){
    if(!confirm('Delete this workout from your history? This cannot be undone.')) return;
    var sessions=(Store.getSessions()||[]).filter(function(s){return s.id!==id;});
    Store.setSessions(sessions); recomputeBenchFromSessions();
    toast('Workout deleted.'); refreshHistoryScreen();
  }
  function toggleExclude(id){
    var sessions=(Store.getSessions()||[]); var s=sessions.filter(function(x){return x.id===id;})[0]; if(!s) return;
    s.excluded=!s.excluded; Store.setSessions(sessions); recomputeBenchFromSessions();
    toast(s.excluded?'Excluded from your stats.':'Included in your stats.'); refreshHistoryScreen();
  }
  function toggleTest(id){
    var sessions=(Store.getSessions()||[]); var s=sessions.filter(function(x){return x.id===id;})[0]; if(!s) return;
    var isTest=(Daily.classify(s)==='test');
    if(isTest){ // make it count again
      s.excluded=false; s.assessment=false;
      s.classification=s._prevClass||(s.origin==='adhoc'?'extra':(s.kind==='daily'?'scheduled':'standalone'));
    } else {
      s._prevClass=s.classification||null; s.classification='test'; s.excluded=true;
    }
    Store.setSessions(sessions); recomputeBenchFromSessions();
    toast(isTest?'This workout now counts again.':'Marked as a test — excluded from progress.'); refreshHistoryScreen();
  }

  // ---- Profile / Settings ---------------------------------------------------
  // The Profile tab is a small settings hub with focused sub-screens rather than
  // one long page. `settingsView` selects the current sub-screen.
  var settingsView='home';
  function renderProfile(){
    if(UI.editor) return renderWorkoutEditor();
    if(settingsView==='goals') return renderGoalsSettings();
    if(settingsView==='workoutDefaults') return renderWorkoutDefaultsList();
    if(settingsView==='timer') return renderTimerSettings();
    if(settingsView==='exercises') return renderExerciseLibrary();
    if(settingsView==='data') return renderDataSettings();
    if(settingsView==='program') return renderProgramSettings();
    return renderSettingsHome();
  }
  function settingsBackHeader(title){
    return '<div class="wk-top"><div class="between"><button class="link" data-sback>&lsaquo; Settings</button><b>'+esc(title)+'</b><span style="width:60px"></span></div></div>';
  }
  function settingsRow(view,title,sub){
    return '<button class="settings-row" data-sview="'+view+'"><div class="sr-main"><div class="sr-title">'+esc(title)+'</div><div class="muted small">'+esc(sub)+'</div></div><span class="sr-arrow">&rsaquo;</span></button>';
  }
  // A row that opens a whole screen of its own rather than a settings sub-view.
  function settingsScreenRow(screen,title,sub){
    return '<button class="settings-row" data-sgo="'+screen+'"><div class="sr-main"><div class="sr-title">'+esc(title)+'</div><div class="muted small">'+esc(sub)+'</div></div><span class="sr-arrow">&rsaquo;</span></button>';
  }
  function renderSettingsHome(){
    if(!LEGACY) return renderPathSettingsHome();
    var html='<div class="wk-top"><div class="between"><button class="link" data-sclose>&lsaquo; Today</button><b>Settings</b><span style="width:60px"></span></div></div>'+
      '<div class="settings-list">'+
      '<div class="section">Training</div>'+
      settingsScreenRow('plan','This Week','Your schedule, and changes to it')+
      settingsRow('goals','Training Days','Which days you train, and for how long')+
      settingsScreenRow('history','History','Every workout you have logged')+
      '<div class="section">Workouts</div>'+
      settingsRow('workoutDefaults','Workout Defaults','Rounds, reps and rests per workout')+
      settingsRow('exercises','Exercise Library','Every exercise, benchmark and alternative')+
      settingsRow('timer','Timer & Alerts','Sound, vibration, countdown ticks')+
      '<div class="section">App</div>'+
      settingsRow('data','Data & Backup','Backup, restore, install, reset')+
      '</div>';
    var wrap=shell(html,null);
    on('[data-sview]','click',function(e){ settingsView=e.currentTarget.dataset.sview; renderProfile(); },wrap);
    on('[data-sgo]','click',function(e){ setScreen(e.currentTarget.dataset.sgo); },wrap);
    on('[data-sclose]','click',function(){ setScreen('today'); },wrap);
  }
  // The Foundation Path's control area. The legacy plan settings (This Week,
  // Training Days, Workout Defaults, Exercise Library) belong to the earlier
  // app and are only offered in the legacy shell.
  function renderPathSettingsHome(){
    var html='<div class="wk-top"><div class="between"><button class="link" data-sclose>&lsaquo; Path</button><b>Settings</b><span style="width:60px"></span></div></div>'+
      '<div class="settings-list">'+
      '<div class="section">Training</div>'+
      settingsRow('program','Program','Beginner Program, your position, the program file')+
      settingsScreenRow('history','History','Every workout and Max Test you have logged')+
      settingsScreenRow('pexit','Foundation Exit','The standard that opens the Academy')+
      '<div class="section">App</div>'+
      settingsRow('timer','Timer & Alerts','Sound, vibration, countdown ticks')+
      settingsRow('data','Data & Backup','Backup, restore, install, reset')+
      '</div>';
    var wrap=shell(html,null);
    on('[data-sview]','click',function(e){ settingsView=e.currentTarget.dataset.sview; renderProfile(); },wrap);
    on('[data-sgo]','click',function(e){ setScreen(e.currentTarget.dataset.sgo); },wrap);
    on('[data-sclose]','click',function(){ setScreen('path'); },wrap);
  }
  function wireSettingsBack(wrap){ on('[data-sback]','click',function(){ settingsView='home'; renderProfile(); },wrap); }

  function renderGoalsSettings(){
    var p=Store.getProfile()||{};
    var dayLabels=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], days=p.days||[];
    // The legacy "goal world" picker is retired from view: the athlete's Goals
    // are the canonical ones on the Goals tab. The legacy world still runs the
    // legacy engine underneath until cutover, it is just no longer a choice.
    var html=settingsBackHeader('Training Days')+
      '<div class="section">Training Days</div><div class="opts" id="days">'+dayLabels.map(function(d,i){return '<button class="pill '+(days.indexOf(i)>=0?'on':'')+'" data-d="'+i+'">'+d+'</button>';}).join('')+'</div>'+
      '<div class="section">Preferred Session Length</div><div class="opts" id="dur">'+['short','normal','long'].map(function(v){return '<button class="pill '+(p.duration===v?'on':'')+'" data-v="'+v+'">'+({short:'Short',normal:'Normal',long:'Long'}[v])+'</button>';}).join('')+'</div>';
    var wrap=shell(html,null); wireSettingsBack(wrap);
    on('#worlds .pill','click',function(e){switchWorldProfile(e.currentTarget.dataset.world);},wrap);
    on('#days .pill','click',function(e){var i=+e.currentTarget.dataset.d;var a=(p.days||[]).slice();var k=a.indexOf(i);if(k>=0)a.splice(k,1);else a.push(i);p.days=a;Store.setProfile(p);renderProfile();},wrap);
    on('#dur .pill','click',function(e){p.duration=e.currentTarget.dataset.v;Store.setProfile(p);UI.readiness=null;renderProfile();},wrap);
  }

  function renderTimerSettings(){
    var tm=settings().timer;
    function tgl(k,label,sub){return '<div class="settings-row static"><div class="sr-main"><div class="sr-title">'+esc(label)+'</div><div class="muted small">'+esc(sub)+'</div></div>'+
      '<button class="toggle '+(tm[k]?'on':'')+'" data-tgl="'+k+'" role="switch" aria-checked="'+(!!tm[k])+'"><span class="knob"></span></button></div>';}
    var html=settingsBackHeader('Timer & Alerts')+
      '<div class="settings-list">'+
      tgl('sound','Beep at end of rest','A three-tone chime when the rest timer finishes')+
      tgl('vibrate','Vibrate at end of rest','Haptic buzz on supported devices')+
      tgl('countdown','Countdown ticks','A tick on the last 3 seconds of each rest and each EMOM minute')+
      '</div>';
    var wrap=shell(html,null); wireSettingsBack(wrap);
    on('[data-tgl]','click',function(e){var k=e.currentTarget.dataset.tgl;settings().timer[k]=!settings().timer[k];saveSettings();renderProfile();},wrap);
  }

  function isStandalone(){
    try{ return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone===true; }catch(e){ return false; }
  }
  function installSection(){
    if(isStandalone()) return '<div class="section">Install</div><div class="card tight"><p class="small">&#10003; Running as an installed app.</p></div>';
    if(window.__spcInstallPrompt) return '<div class="section">Install</div><div class="card tight"><p class="small">Add Skill Progression Coach to your home screen as its own app, separate from Pull-Up Coach.</p><button class="btn primary" data-install>Install Skill Progression Coach</button></div>';
    return '<div class="section">Install</div><div class="card tight"><p class="small">Add Skill Progression Coach to your home screen as its own app. In your browser menu choose <b>Add to Home Screen</b> (on iPhone: Share &rarr; Add to Home Screen).</p></div>';
  }
  function renderDataSettings(){
    var html=settingsBackHeader('Data & Backup')+
      installSection()+
      '<div class="section">Backup</div>'+
      '<div class="card tight"><p class="small">Save a complete backup file of everything this app has stored on this device — your own coach data and the Pull-Up Coach history it reads. Keep it somewhere safe before switching devices, reinstalling, or trying something risky.</p></div>'+
      '<button class="btn ghost" data-backup-export>Export Backup</button>'+
      '<button class="btn ghost" data-backup-restore>Restore Backup&hellip;</button>'+
      '<input type="file" accept="application/json,.json" data-backup-file style="display:none">'+
      '<p class="footnote muted tiny" data-backup-status></p>'+
      '<div class="section">About</div>'+
      '<div class="card tight"><p class="small">This app reads <b>Pull-Up Coach</b> history read-only and writes only its own <code>spc_c_*</code> keys. It never modifies the Pull-Up Coach app. Its own service worker is scoped to <code>/skill-progression-coach/</code> and does not affect Pull-Up Coach.</p></div>'+
      '<button class="btn ghost" data-redo>Re-run Onboarding</button>'+
      '<button class="btn danger" data-reset>Reset Coach Data (spc_c_*)</button>'+
      '<p class="footnote muted tiny">Reset only deletes coach data. Your Pull-Up Coach history and progress are untouched.</p>'+
      '<p class="footnote muted tiny" data-idb-status></p>'+
      '<p class="footnote muted tiny" data-ctx-status></p>'+
      '<p class="footnote muted tiny" data-evidence-status></p>'+
      '<p class="footnote muted tiny" data-shadow-status></p>'+
      '<div data-shadow-report></div>';
    var wrap=shell(html,null); wireSettingsBack(wrap);
    idbStatusLine(wrap);
    ctxStatusLine(wrap);
    evidenceStatusLine(wrap);
    shadowStatusLine(wrap);
    on('[data-install]','click',function(){
      var p=window.__spcInstallPrompt; if(!p) return;
      p.prompt(); if(p.userChoice) p.userChoice.then(function(){ window.__spcInstallPrompt=null; if(settingsView==='data') renderProfile(); });
    },wrap);
    on('[data-redo]','click',function(){OB=null;renderOnboarding(0);},wrap);
    on('[data-reset]','click',function(){if(confirm('Reset all coach data? Pull-Up Coach data is untouched.')){Store.reset();_settings=null;todayEdits={};UI.readiness=null;UI.worldId=null;settingsView='home';boot();}},wrap);
    on('[data-backup-export]','click',function(){ exportBackup(wrap); },wrap);
    on('[data-backup-restore]','click',function(){ var inp=wrap.querySelector('[data-backup-file]'); if(inp) inp.click(); },wrap);
    on('[data-backup-file]','change',function(e){ importBackupFile(e.currentTarget.files&&e.currentTarget.files[0],wrap); e.currentTarget.value=''; },wrap);
  }

  // Durable-store diagnostics. The store holds no athlete data in this phase,
  // so this line is the only way to see on-device whether it stood up.
  function idbStatusLine(wrap){
    var el=wrap.querySelector('[data-idb-status]');
    if(!el) return;
    if(!window.CoachIDB){ el.textContent='Durable storage: module not loaded.'; return; }
    el.textContent='Durable storage: checking…';
    window.CoachIDB.init().then(function(s){
      el.textContent=s.ok
        ? 'Durable storage: ready (schema v'+s.schemaVersion+(s.persisted?', persisted':'')+').'
        : 'Durable storage: unavailable — '+(s.error||'unknown')+'. Your data is unaffected.';
    });
  }

  // Interpretation-context diagnostics. The context is invisible to the athlete
  // in this phase — nothing is evaluated under it yet — so this line is the only
  // way to see on-device that it installed and was adopted.
  function ctxStatusLine(wrap){
    var el=wrap.querySelector('[data-ctx-status]');
    if(!el) return;
    if(!window.CoachContext){ el.textContent='Interpretation context: module not loaded.'; return; }
    el.textContent='Interpretation context: checking…';
    window.CoachContext.init().then(function(s){
      el.textContent=s.ok
        ? 'Interpretation context: '+s.contextId+' installed and adopted ('+s.adoptions+' adoption'+(s.adoptions===1?'':'s')+').'
        : 'Interpretation context: unavailable — '+(s.error||'unknown')+'. Your data is unaffected.';
    });
  }

  // Evidence diagnostics. Nothing the athlete sees is computed from the ledger
  // yet, so this line is the only way to see on-device that the tap ran — and,
  // more importantly, the only way an append failure becomes visible instead of
  // being silently swallowed. A failure never interrupts a finished workout, so
  // it has to surface somewhere, and this is that somewhere.
  function evidenceStatusLine(wrap){
    var el=wrap.querySelector('[data-evidence-status]');
    if(!el) return;
    if(!window.CoachEvidence){ el.textContent='Evidence: module not loaded.'; return; }
    var st=evidenceStatus();
    if(!st.attempted&&!st.failed){ el.textContent='Evidence: nothing recorded yet on this device.'; return; }
    var txt='Evidence: '+st.appended+' recorded';
    if(st.duplicates) txt+=', '+st.duplicates+' already present';
    if(st.failed) txt+=', '+st.failed+' FAILED — '+(st.lastError||'unknown');
    el.textContent=txt+'.';
  }

  // ---- P6b shadow evaluation (DIAGNOSTIC ONLY) ---------------------------
  //
  // Runs the new evaluator over the real ledger and prints how its conclusions
  // compare with what the legacy product currently believes. It is the whole of
  // P6b's athlete-visible surface, and it is deliberately a footnote in a
  // developer panel rather than anything the athlete is asked to act on.
  //
  // NOTHING READS THIS BACK. The snapshot is rendered here and discarded; no
  // planning, Today, Week or adaptation path can reach it, and the guardrail
  // test enforces that. It also runs ONLY when this panel is opened, so normal
  // use neither pays for it nor depends on it, and it writes nothing anywhere.
  function shadowStatusLine(wrap){
    var el=wrap.querySelector('[data-shadow-status]');
    if(!el) return;
    var C=window.CoachContext, I=window.CoachIDB, E=window.CoachEvaluator, SH=window.CoachShadow;
    if(!C||!I||!E||!SH){ el.textContent='Shadow evaluation: module not loaded.'; return; }
    el.textContent='Shadow evaluation: running\u2026';
    whenNewModelReady().then(function(){
      return C.getCurrentContextPackage();
    }).then(function(pkg){
      if(!pkg) throw new Error('no interpretation context is adopted on this device');
      return I.all('ledger').then(function(rows){
        var ledger=(rows||[]).filter(function(r){ return r.kind!=='ActivityObservation'; });
        var world=Data.worldsById.muscleup;
        // Read the legacy state WITHOUT WS(), which would create and save a
        // world entry as a side effect. A diagnostic must not write.
        var all=Store.getState()||{};
        var ws=all[world.id]||{nodes:{}};
        var snap=SH.snapshot({ evaluator:E, pkg:pkg, ledger:ledger,
          legacy:{ nodes:contentMap(world), states:ws.nodes||{}, isComplete:Engine.isComplete } });
        el.textContent='Shadow evaluation (diagnostic, not used by the app): '+SH.summarize(snap)+'.';
        renderShadowReport(wrap,snap);
      });
    })['catch'](function(err){
      el.textContent='Shadow evaluation: unavailable \u2014 '+((err&&err.message)||'unknown')+'. Your data is unaffected.';
    });
  }

  function renderShadowReport(wrap,snap){
    var box=wrap.querySelector('[data-shadow-report]');
    if(!box) return;
    var scored=snap.comparisons.filter(function(c){ return c.mappingStrength==='strong'; });
    var rows=scored.map(function(c){
      return '<div class="dd-kv"><span>'+esc(c.holderKey)+(c.side==='combined'?'':' ('+esc(c.side)+')')+'</span>'+
        '<b>'+esc(c.classification)+(c.reason?' &middot; '+esc(c.reason):'')+'</b></div>';
    }).join('');
    box.innerHTML='<details class="why"><summary>Shadow detail ('+scored.length+' compared)</summary>'+
      '<div class="why-body">'+
      '<p class="muted tiny">Context '+esc(snap.contextId||'none')+' &middot; bundle '+esc(String(snap.contentBundleVersion))+
      ' &middot; '+snap.ledgerRows+' observation'+(snap.ledgerRows===1?'':'s')+' read. '+
      'This compares the migration engine with the legacy engine. The app still uses the legacy engine for everything.</p>'+
      rows+
      '<p class="muted tiny">'+snap.counts[SH_CLASS().NEW_ONLY]+' holders have no legacy counterpart; '+
      snap.legacyOnly.length+' legacy nodes have no new-model counterpart. Neither is a fault.</p>'+
      '</div></details>';
    on('[data-shadow-report] summary','click',function(){},box);
  }
  function SH_CLASS(){ return window.CoachShadow.CLASS; }

  // ---- raw backup storage access ---------------------------------------
  // Deliberately bypasses Store (which refuses to read/write puc_* and
  // non-spc_ keys) — a backup restore must be able to write EXACT raw
  // values back under puc_* and every spc_c_* key, unmodified.
  function backupGetRaw(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function backupSetRaw(k,v){ localStorage.setItem(k,v); }
  function backupRemoveRaw(k){ localStorage.removeItem(k); }

  function backupStatus(wrap,msg){ var el=wrap.querySelector('[data-backup-status]'); if(el) el.textContent=msg||''; }

  // The storage-metadata row a clean device holds. Used only when restoring an
  // older backup that carries no durable data of its own.
  function backupBaselineAthleteRow(){
    var I=window.CoachIDB;
    return I?{id:I.ATHLETE_ID,storageSchemaVersion:I.SCHEMA_VERSION}:null;
  }

  // A backup must cover everything or nothing: if the durable half cannot be
  // read, no file is written at all, because a file that silently omits part of
  // the athlete's data is worse than no file.
  function exportBackup(wrap){
    var I=window.CoachIDB;
    if(!I){ backupStatus(wrap,'This device could not open its storage, so no backup file was created. Nothing was changed.'); return; }
    backupStatus(wrap,'Preparing backup…');
    I._restore.snapshot().then(function(snapshot){
      var env=window.CoachBackup.exportAll(backupGetRaw,{appVersion:(Data&&Data.contentVersion)||null,storage:snapshot});
      var blob=new Blob([JSON.stringify(env,null,2)],{type:'application/json'});
      var url=URL.createObjectURL(blob);
      var a=document.createElement('a');
      var stamp=new Date().toISOString().replace(/[:.]/g,'-');
      a.href=url; a.download='skill-progression-coach-backup-'+stamp+'.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){URL.revokeObjectURL(url);},1000);
      backupStatus(wrap,'Backup exported.');
      toast('Backup file downloaded.');
    })['catch'](function(err){
      backupStatus(wrap,'Could not read all of your data, so no backup file was created — a partial backup would not be safe to restore. ('+((err&&err.message)||'unknown error')+')');
      toast('Backup failed — nothing was exported.');
    });
  }

  function importBackupFile(file,wrap){
    if(!file){ return; }
    backupStatus(wrap,'Reading backup…');
    var reader=new FileReader();
    reader.onerror=function(){ backupStatus(wrap,'Could not read that file.'); };
    reader.onload=function(){
      var env;
      try{ env=JSON.parse(String(reader.result)); }
      catch(e){ backupStatus(wrap,'That file is not valid JSON — nothing was changed.'); return; }
      var v=window.CoachBackup.validateEnvelope(env);
      if(!v.ok){ backupStatus(wrap,'Not a valid Skill Progression Coach backup ('+v.reason+') — nothing was changed.'); return; }
      var I=window.CoachIDB;
      if(!I){ backupStatus(wrap,'This device could not open its storage, so the backup was not restored. Nothing was changed.'); return; }

      var inProgress=window.CoachBackup.hasInProgressState(backupGetRaw);
      var msg='Restore this backup from '+(env.exportedAt||'an earlier export')+'? '+
        'This REPLACES your current coach data and Pull-Up Coach history on this device with the backup’s contents.'+
        (env.formatVersion<2?' This is an older backup, so any training records saved since it was made will be cleared.':'')+
        (inProgress?' Your in-progress workout will be replaced.':'');
      if(!confirm(msg)) { backupStatus(wrap,'Restore cancelled — nothing was changed.'); return; }

      backupStatus(wrap,'Restoring…');
      runRestore(env,I).then(function(){
        backupStatus(wrap,'Backup restored. Reloading…');
        toast('Backup restored.');
        setTimeout(function(){ location.reload(); },400);
      })['catch'](function(err){
        backupStatus(wrap,(err&&err.message)?err.message:'Restore failed.');
        toast('Restore failed — see the message below.');
      });
    };
    reader.readAsText(file);
  }

  // Applies a validated backup as one coherent snapshot.
  //
  // Durable storage goes FIRST, deliberately: IndexedDB replaces atomically in
  // a single transaction, so if that fails localStorage has not been touched at
  // all and there is nothing to undo. Only once the durable side has committed
  // is localStorage written — and if THAT fails, it rolls itself back and the
  // durable side is returned to its pre-import snapshot, leaving the app
  // exactly as it was.
  function runRestore(env,I){
    var B=window.CoachBackup;
    var planned;
    try{ planned=B.plannedStores(env,{baselineAthleteRow:backupBaselineAthleteRow()}); }
    catch(e){ return Promise.reject(e); }
    var preDurable=null;
    return I._restore.snapshot().then(function(snap){
      preDurable=snap;
      return I._restore.replaceAll(planned);
    }).then(function(){
      try{
        B.restoreAll(env,backupGetRaw,backupSetRaw,backupRemoveRaw);
      }catch(lsErr){
        return I._restore.replaceAll(preDurable.stores).then(function(){
          throw lsErr;
        },function(idbErr){
          throw new Error((lsErr.message||String(lsErr))+' Your training records could not be returned to their previous state either: '+(idbErr.message||String(idbErr)));
        });
      }
    });
  }

  // ---- Exercise Library -----------------------------------------------------
  function exerciseMeta(e){
    var worlds={},tracks={},nodes=[];
    (e.related||[]).forEach(function(nid){
      var idx=Data.nodeIndex[nid]; if(!idx) return;
      var w=Data.worldsById[idx.worldId]; if(w) worlds[w.name]=true;
      nodes.push(idx.node.name);
      var br=(w&&w.branches||[]).filter(function(b){return b.id===idx.node.branchId;})[0];
      if(br) tracks[br.name]=true;
    });
    return {worlds:Object.keys(worlds),tracks:Object.keys(tracks),nodes:nodes};
  }
  var MEASURE_LABEL={reps:'Repetitions',sec:'Duration (seconds)',weight:'Added weight',assist:'Assistance',climb:'Climbing result'};
  function benchText(e){
    if(!e.benchKey) return null;
    var v=Store.getBench()[e.benchKey];
    if(v==null) return 'Not yet recorded';
    return e.measure==='sec'?(v+' sec'):(e.measure==='weight'?(v+' kg'):(v+' reps'));
  }
  function defaultsText(e){
    if(!e.defaults) return null;
    if(e.defaults.seconds!=null) return e.defaults.sets+' × '+e.defaults.seconds+' sec';
    return e.defaults.sets+' × '+e.defaults.reps+' reps';
  }
  function renderExerciseLibrary(){
    var cats={};
    Object.keys(Data.exercises).forEach(function(id){var e=Data.exercises[id];(cats[e.category]=cats[e.category]||[]).push(e);});
    var html=settingsBackHeader('Exercise Library')+
      '<p class="muted small" style="margin:0 2px 4px">Only exercises that support the active goals — not a generic gym database.</p>'+
      '<div class="settings-list">';
    Object.keys(cats).forEach(function(cat){
      html+='<div class="section">'+esc(cat)+'</div>';
      cats[cat].forEach(function(e){
        var enabled=Settings.exerciseEnabled(settings(),e.id);
        html+='<button class="settings-row" data-exdetail="'+esc(e.id)+'"><div class="sr-main"><div class="sr-title">'+esc(e.name)+(enabled?'':' <span class="muted small">· off</span>')+'</div><div class="muted small">'+esc(e.purpose||'')+'</div></div><span class="sr-arrow">&rsaquo;</span></button>';
      });
    });
    html+='</div>';
    var wrap=shell(html,null); wireSettingsBack(wrap);
    on('[data-exdetail]','click',function(e){ openExerciseSheet(e.currentTarget.dataset.exdetail); },wrap);
  }
  function openExerciseSheet(exId){
    var e=Data.exercises[exId]; if(!e) return;
    var m=exerciseMeta(e), bench=benchText(e), defs=defaultsText(e), enabled=Settings.exerciseEnabled(settings(),e.id);
    var alts=(e.alternatives||[]).map(function(a){return Data.exercises[a]?Data.exercises[a].name:a;});
    function row(label,val){return val?'<div class="kv-row"><span class="kv-k">'+esc(label)+'</span><span class="kv-v">'+esc(val)+'</span></div>':'';}
    var body='<div class="grip"></div>'+
      '<div class="between"><h2>'+esc(e.name)+'</h2><span class="badge" style="background:rgba(56,189,248,.15);color:var(--accent)">'+esc(e.category)+'</span></div>'+
      '<p class="muted">'+esc(e.purpose||'')+'</p>'+
      '<div class="section">Details</div>'+
      row('Measurement',MEASURE_LABEL[e.measure]||e.measure)+
      row('Current benchmark',bench)+
      row('Default sets',defs)+
      row('Equipment',e.equipment)+
      row('Worlds',m.worlds.join(', '))+
      row('Goal tracks',m.tracks.join(', '))+
      row('Skill nodes',m.nodes.join(', '))+
      row('Approved alternatives',alts.length?alts.join(', '):'None')+
      '<div class="section">Technique</div><p class="muted small">'+esc(e.cues||'')+'</p>'+
      (e.variations&&e.variations.length?'<div class="section">Variations</div><p class="muted small">'+e.variations.map(esc).join(' &middot; ')+'<br><span class="tiny">Select the variation that matches your available equipment.</span></p>':'')+
      '<div class="settings-row static" style="margin-top:10px"><div class="sr-main"><div class="sr-title">Enabled for recommendations</div></div>'+
      '<button class="toggle '+(enabled?'on':'')+'" data-extoggle="'+esc(e.id)+'" role="switch" aria-checked="'+enabled+'"><span class="knob"></span></button></div>'+
      '<button class="btn ghost" data-close>Close</button>';
    showSheet(body,function(sheet){
      on('[data-extoggle]','click',function(ev){var id=ev.currentTarget.dataset.extoggle;var s=settings();if(!s.exercises[id])s.exercises[id]={};s.exercises[id].enabled=!Settings.exerciseEnabled(s,id);saveSettings();closeSheet();openExerciseSheet(id);},sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }

  // ---- Workout Defaults list ------------------------------------------------
  function templateSummaryLine(t){
    var rt=prescriptionFor(t);
    if(!rt.blocks||!rt.blocks.length) return t.focus||(t.targetGrade?('Target '+t.targetGrade):'Climbing session');
    return rt.blocks.map(function(b){return blockStructureText(b);}).join(' · ');
  }
  function renderWorkoutDefaultsList(){
    var html=settingsBackHeader('Workout Defaults')+
      '<p class="muted small" style="margin:0 2px 4px">Defaults are per workout — editing one never changes the others.</p>';
    Data.worlds.forEach(function(w){
      var tmpls=Object.keys(Data.templates).map(function(k){return Data.templates[k];}).filter(function(t){return t.worldId===w.id;});
      var strength=tmpls.filter(function(t){return t.blocks&&t.blocks.length;});
      var climbing=tmpls.filter(function(t){return !t.blocks||!t.blocks.length;});
      if(strength.length){
        html+='<div class="section">'+esc(w.name)+'</div>';
        strength.forEach(function(t){
          var custom=Settings.isCustomDefault(t,settings());
          html+='<button class="settings-row" data-editdef="'+esc(t.id)+'"><div class="sr-main"><div class="sr-title">'+esc(t.name)+(custom?' <span class="chip-mod">customised</span>':'')+'</div><div class="muted small">'+esc(templateSummaryLine(t))+' · '+esc(durationText(t))+'</div></div><span class="sr-arrow">&rsaquo;</span></button>';
        });
      }
      if(climbing.length){
        html+='<div class="section">'+esc(w.name)+' — Climbing Sessions</div>';
        climbing.forEach(function(t){
          html+='<div class="settings-row static"><div class="sr-main"><div class="sr-title">'+esc(t.name)+'</div><div class="muted small">'+esc(t.focus||'')+(t.targetGrade?' · Target '+esc(t.targetGrade):'')+'</div></div></div>';
        });
        html+='<p class="footnote muted tiny">Climbing sessions are goal-driven; duration is never auto-estimated from reps.</p>';
      }
    });
    var wrap=shell(html,null); wireSettingsBack(wrap);
    on('[data-editdef]','click',function(e){ openWorkoutEditor(e.currentTarget.dataset.editdef,'default'); },wrap);
  }

  // ---- Workout editor (defaults OR today-only) ------------------------------
  function openWorkoutEditor(templateId,scope){
    var t=Data.templates[templateId]; if(!t||!t.blocks||!t.blocks.length) return;
    var src=(scope==='today')?prescriptionFor(t).blocks:Settings.effective(t,settings(),null).blocks;
    UI.editor={templateId:templateId,scope:scope,blocks:clone(src)};
    window.scrollTo(0,0); // the trigger button may have been below the fold — open at the top
    renderWorkoutEditor();
  }
  function editorTemplate(){
    var t=Data.templates[UI.editor.templateId], rt={};
    Object.keys(t).forEach(function(k){rt[k]=t[k];});
    rt.blocks=UI.editor.blocks.map(function(b){return Settings.resolvedBlock(b,t.type);});
    return rt;
  }
  function closeEditor(){ UI.editor=null; }
  function renderWorkoutEditor(){
    var ed=UI.editor, t=Data.templates[ed.templateId];
    var rt=editorTemplate();
    var range=Duration.calcDurationRange(rt);
    var durTxt=range?('About '+(range.minMin===range.maxMin?range.minMin:range.minMin+'–'+range.maxMin)+' min'):'—';
    var body=ed.blocks.map(function(b,bi){ return editorBlock(b,bi,ed.blocks.length); }).join('');
    var title=(ed.scope==='today')?'Edit Today’s Workout':'Edit Default';
    var html='<div class="wk-top"><div class="between"><button class="link" data-edcancel>&lsaquo; Cancel</button><b>'+esc(title)+'</b><span class="muted small">'+esc(t.name)+'</span></div></div>'+
      '<div class="ed-dur">Estimated duration: <b>'+esc(durTxt)+'</b></div>'+
      '<div class="ed-body">'+body+'</div>'+
      '<div class="ed-actions">'+
      (ed.scope==='today'?'<button class="btn primary" data-edsavetoday>Use for this workout only</button>':'')+
      '<button class="btn '+(ed.scope==='today'?'ghost':'primary')+'" data-edsavedefault>Save as new default</button>'+
      '<button class="btn ghost" data-edreset>Reset to default</button>'+
      '<button class="btn ghost" data-edcancel2>Cancel changes</button>'+
      '</div>';
    app.innerHTML=''; app.appendChild(h('<div class="scr wk-editor">'+html+'</div>'));
    wireEditor();
  }
  function editorField(label,attr,bi,val,wide){
    return '<label class="ed-field'+(wide?' wide':'')+'"><span class="ed-lbl">'+esc(label)+'</span>'+
      '<input class="ed-in" type="text" inputmode="'+(wide?'text':'numeric')+'" data-ed="'+attr+'" data-bi="'+bi+'" value="'+esc(val)+'"></label>';
  }
  function editorBlock(b,bi,count){
    var ex=Data.exercises[b.exId]||{};
    var alts=(ex.alternatives||[]).filter(function(a){return Data.exercises[a];});
    var head='<div class="ed-block-head"><span class="ed-block-nm">'+esc(b.label||ex.name||b.exId)+'</span>'+
      '<span class="ed-block-ctl">'+
      (alts.length?'<button class="link" data-edreplace="'+bi+'">Replace</button>':'')+
      (bi>0?'<button class="link" data-edup="'+bi+'">↑</button><button class="link" data-eddown="'+bi+'">↓</button><button class="link danger" data-edremove="'+bi+'">Remove</button>':'<span class="muted tiny">primary</span>')+
      '</span></div>';
    var fields='';
    if(b.scheme==='ladder'){
      fields=editorField('Ladder steps','steps',bi,Settings.stepsText(b.steps),true)+
        editorField('Rounds','rounds',bi,b.rounds)+
        editorField('Rest between steps','restStep',bi,fmt(b.restBetweenStepsSec))+
        editorField('Rest between rounds','restRound',bi,fmt(b.restBetweenRoundsSec))+
        editorField('Max target (optional)','maxTarget',bi,b.maxTarget==null?'':b.maxTarget)+
        adaptToggle(b,bi);
    } else if(b.scheme==='pyramid'){
      fields=editorField('Starting reps','startReps',bi,Duration.pyramidStartReps(b))+
        editorField('Rest between sets','rest',bi,fmt(b.restSecs))+
        '<p class="muted small">Descends by one rep each set, e.g. '+Duration.pyramidStartReps(b)+'→1.</p>';
    } else if(b.scheme==='hold'){
      fields=editorField('Sets','sets',bi,b.sets)+
        editorField('Hold duration (sec)','seconds',bi,b.seconds)+
        editorField('Rest between sets','rest',bi,fmt(b.restSecs));
    } else if(b.scheme==='amrap'){
      fields='<p class="muted small">Single max-effort set — no numeric settings.</p>';
    } else {
      fields=editorField('Sets','sets',bi,b.sets)+
        editorField('Repetitions','reps',bi,b.reps)+
        editorField('Rest between sets','rest',bi,fmt(b.restSecs))+
        adaptToggle(b,bi);
    }
    return '<div class="ed-block" data-edblock="'+bi+'">'+head+'<div class="ed-fields">'+fields+'</div></div>';
  }
  function adaptToggle(b,bi){
    var on=b.adaptEnabled!==false;
    return '<div class="ed-field toggle-field"><span class="ed-lbl">Difficulty adaptation</span>'+
      '<button class="toggle '+(on?'on':'')+'" data-edadapt="'+bi+'" role="switch" aria-checked="'+on+'"><span class="knob"></span></button></div>';
  }
  function wireEditor(){
    var ed=UI.editor, t=Data.templates[ed.templateId];
    on('.ed-in','change',function(e){
      var bi=+e.currentTarget.dataset.bi, f=e.currentTarget.dataset.ed, val=e.currentTarget.value, b=ed.blocks[bi];
      if(f==='steps') b.steps=Settings.parseSteps(val);
      else if(f==='rounds') b.rounds=Math.max(1,parseInt(val,10)||1);
      else if(f==='reps') b.reps=Math.max(1,parseInt(val,10)||1);
      else if(f==='sets') b.sets=Math.max(1,parseInt(val,10)||1);
      else if(f==='seconds') b.seconds=Math.max(5,parseInt(val,10)||5);
      else if(f==='restStep') b.restBetweenStepsSec=Math.max(0,Settings.parseSecs(val));
      else if(f==='restRound') b.restBetweenRoundsSec=Math.max(0,Settings.parseSecs(val));
      else if(f==='rest') b.restSecs=Math.max(0,Settings.parseSecs(val));
      else if(f==='maxTarget') b.maxTarget=(val===''?null:Math.max(1,parseInt(val,10)||1));
      else if(f==='startReps') b.startReps=Duration.pyramidStartReps({startReps:parseInt(val,10)});
      renderWorkoutEditor();
    });
    on('[data-edadapt]','click',function(e){var bi=+e.currentTarget.dataset.edadapt;ed.blocks[bi].adaptEnabled=!(ed.blocks[bi].adaptEnabled!==false);renderWorkoutEditor();});
    on('[data-edremove]','click',function(e){var bi=+e.currentTarget.dataset.edremove;if(ed.blocks.length>1){ed.blocks.splice(bi,1);renderWorkoutEditor();}});
    on('[data-edup]','click',function(e){var bi=+e.currentTarget.dataset.edup;if(bi>0){var t2=ed.blocks[bi-1];ed.blocks[bi-1]=ed.blocks[bi];ed.blocks[bi]=t2;renderWorkoutEditor();}});
    on('[data-eddown]','click',function(e){var bi=+e.currentTarget.dataset.eddown;if(bi<ed.blocks.length-1){var t2=ed.blocks[bi+1];ed.blocks[bi+1]=ed.blocks[bi];ed.blocks[bi]=t2;renderWorkoutEditor();}});
    on('[data-edreplace]','click',function(e){ editorReplace(+e.currentTarget.dataset.edreplace); });
    on('[data-edsavetoday]','click',function(){ todayEdits[ed.templateId]={blocks:clone(ed.blocks)}; closeEditor(); setScreen('today'); });
    on('[data-edsavedefault]','click',function(){
      var s=settings(), def=Settings.defaultsForTemplate(t), scope=ed.scope;
      if(JSON.stringify(ed.blocks.map(function(b){return Settings.resolvedBlock(b,t.type);}))===JSON.stringify(def.blocks)) delete s.workoutDefaults[ed.templateId];
      else s.workoutDefaults[ed.templateId]={blocks:clone(ed.blocks)};
      saveSettings(); delete todayEdits[ed.templateId]; closeEditor();
      if(scope==='today'){ setScreen('today'); } else { settingsView='workoutDefaults'; setScreen('settings'); }
    });
    on('[data-edreset]','click',function(){
      var base=(ed.scope==='today')?Settings.effective(t,settings(),null):Settings.defaultsForTemplate(t);
      ed.blocks=clone(base.blocks); renderWorkoutEditor();
    });
    on('[data-edcancel]','click',cancelEditor);
    on('[data-edcancel2]','click',cancelEditor);
  }
  function cancelEditor(){ var scope=UI.editor?UI.editor.scope:'today'; closeEditor(); if(scope==='today'){UI.editorFromToday=false;setScreen('today');} else {settingsView='workoutDefaults';setScreen('settings');} }
  function editorReplace(bi){
    var ed=UI.editor, b=ed.blocks[bi], ex=Data.exercises[b.exId]||{};
    var opts=(ex.alternatives||[]).filter(function(a){return Data.exercises[a];});
    if(!opts.length) return;
    var body='<div class="grip"></div><h2>Replace '+esc(ex.name||b.exId)+'</h2><p class="muted small">Approved alternatives keep the same purpose.</p>'+
      opts.map(function(a){var ae=Data.exercises[a];return '<button class="btn" data-pick="'+esc(a)+'">'+esc(ae.name)+'<div class="muted small" style="font-weight:400">'+esc(ae.purpose||'')+'</div></button>';}).join('')+
      '<button class="btn ghost" data-close>Cancel</button>';
    showSheet(body,function(sheet){
      on('[data-pick]','click',function(e){var a=e.currentTarget.dataset.pick;var ae=Data.exercises[a];b.exId=a;b.label=ae.name;closeSheet();renderWorkoutEditor();},sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }
  function switchWorldProfile(worldId){UI.worldId=worldId;var p=Store.getProfile()||{};p.activeWorld=worldId;Store.setProfile(p);UI.readiness=null;renderProfile();}

  // ==========================================================================
  // FOUNDATION PATH — the Beginner Program as the home of the app.
  // The prescription comes from the program package (built from the source by
  // tools/build-program.cjs, never edited here); what the athlete actually did
  // is an append-only event list (spc_c_program). program.js derives position,
  // outcomes, Foundation Exit and Academy status from the two.
  // ==========================================================================
  var Program=window.CoachProgram;
  var PKG_KEY='spc_c_programpkg', PROG_KEY='spc_c_program', RUN_KEY='spc_c_programrun';
  var PKG_URL='private/beginner-program.json';
  var _pkg=null;
  function getPkg(){
    if(_pkg) return _pkg;
    // The package stays exactly as built; the athlete's approved clarifications
    // are laid over it here, in memory (program.js).
    try{ var s=localStorage.getItem(PKG_KEY); if(s){ var p=JSON.parse(s); if(Program.validatePackage(p).ok) _pkg=Program.applyClarifications(p); } }catch(e){}
    return _pkg;
  }
  function setPkg(p){ _pkg=Program.applyClarifications(p); try{ localStorage.setItem(PKG_KEY,JSON.stringify(p)); }catch(e){} }
  // Local builds serve the package from private/; on a device without it the
  // athlete imports the file once (Settings -> Program). Either way it is kept
  // on the device, so the path works offline.
  function loadProgramPackage(){
    if(!window.fetch) return Promise.resolve(getPkg());
    return fetch(PKG_URL,{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).then(function(p){
      if(p&&Program.validatePackage(p).ok){ var cur=getPkg(); if(!cur||cur.source.md5!==p.source.md5||cur.builtAt!==p.builtAt) setPkg(p); }
      return getPkg();
    })['catch'](function(){ return getPkg(); });
  }
  function progState(){ return Store.get(PROG_KEY)||null; }
  function progAdd(ev){ var s=Program.addEvent(progState()||Program.emptyState(),ev); Store.set(PROG_KEY,s); return s; }
  function ensureEnrollment(existingAthlete){
    if(progState()) return;
    var s=Program.emptyState();
    if(existingAthlete) Program.migrationEvents().forEach(function(e){ s=Program.addEvent(s,e); });
    else s=Program.addEvent(s,{type:'enrolled',programId:'calixpert-beginner',start:'MT0',basis:'new-athlete'});
    Store.set(PROG_KEY,s);
  }
  // Foundation Exit is evaluated whenever new evidence lands; passing it is a
  // milestone that is recorded once and never revoked.
  function checkFoundationPass(){
    var st=progState(); var fs=Program.foundationStatus(st);
    if(!fs.passed&&fs.allPass){ progAdd({type:'foundation_exit_passed',domains:fs.domains.map(function(d){ return {id:d.id,evidence:d.evidence&&d.evidence.eventId}; })}); return true; }
    return false;
  }

  function shortTitle(w){ return w.title.replace(/^Workout \d - /,''); }
  function nodeLabel(pkg,n){
    if(n.type==='week') return 'Phase '+n.phase+' · Week '+n.week;
    if(n.type==='deload') return 'Phase '+n.phase+' · Deload week';
    if(n.type==='maxtest') return n.id==='MT0'?'Max Test · before Phase 1':'Max Test · after Phase '+n.afterPhase;
    if(n.type==='exit') return 'Foundation Exit';
    return n.id;
  }
  function phaseSplit(pkg,p){
    var w=pkg.weeks['P'+p+'W1']; if(!w) return '';
    return w.workouts.filter(function(id){return !pkg.workouts[id].optional;}).map(function(id){return shortTitle(pkg.workouts[id]);}).join(' · ');
  }
  function fmtDate(iso){ try{ var d=new Date(iso); return d.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]; }catch(e){ return ''; } }
  function doseText(d,opts){
    if(!d) return '';
    if(d.min==null) return esc(d.raw||'');
    var v=d.min===d.max?String(d.min):d.min+'–'+d.max;
    var u=d.unit==='sec'?' sec':d.unit==='sec-or-reps'?' sec/reps':(opts&&opts.noReps?'':' reps');
    var per=d.per?' / '+d.per:'';
    return v+u+per;
  }
  function restText(s){ if(s==null) return ''; return s%60===0?(s/60)+' min':(s/60).toFixed(1).replace('.0','')+' min'; }
  function blockPrescription(b){
    if(b.kind==='exercise') return (b.sets!=null?b.sets+' '+b.setsLabel+' × ':'')+doseText(b.dose)+(b.load?' @ '+esc(Program.loadText(b.load)):'')+(b.restSec!=null?' · rest '+restText(b.restSec):'');
    if(b.kind==='emom'){
      if(b.style==='pyramid') return 'Pyramid EMOM · '+esc(b.rule||'');
      var t=b.minutes&&b.minutes.min!=null?(b.minutes.min===b.minutes.max?b.minutes.min:b.minutes.min+'–'+b.minutes.max)+(b.minutes.unitWritten?' min':' (no unit written)'):'';
      return 'EMOM · '+doseText(b.perMinute)+' every minute'+(t?' · '+t:'');
    }
    if(b.kind==='amrap') return 'AMRAP · '+b.minutes+' min, as many rounds as possible';
    if(b.kind==='circuit') return (b.rounds!=null?b.rounds+' rounds':'Circuit')+(b.restRaw?' · '+esc(b.restRaw):'');
    return '';
  }
  function blockName(b,variant){ return Program.blockName(b,variant); }
  function emomPlan(b){
    if(b.style==='alternating') return b.parts.map(function(p){ return '<div class="fp-sub">'+(p.minutes==='odd'?'Odd minutes':'Even minutes')+': <b>'+esc(p.exercise)+'</b></div>'; }).join('');
    if(b.style==='cycle') return b.parts.map(function(p){ return '<div class="fp-sub">Minute '+p.minute+': <b>'+esc(p.exercise)+'</b></div>'; }).join('')+'<div class="fp-sub muted">then start again at minute 1</div>';
    if(b.style==='single'&&b.options&&b.options.length>1) return '<div class="fp-sub">Options: '+b.options.map(esc).join(' / ')+'</div>';
    return '';
  }
  function formatKey(w,b){
    if(b.kind==='amrap') return 'amrap';
    if(b.kind==='circuit') return w.format==='circuit'?'core-circuit':null;
    if(b.kind!=='emom') return null;
    return b.style==='pyramid'?'emom-pyramid':b.style==='alternating'?'emom-alternating':b.style==='cycle'?'emom-cycle':'emom';
  }
  function qaHtml(pkg,ids){
    if(!ids||!ids.length) return '';
    return ids.map(function(id){
      var q=(pkg.qa||[]).filter(function(x){return x.id===id;})[0]; if(!q) return '';
      // An approved clarification is the athlete's decision, not the course's: it
      // says so, and its text says what the table writes.
      if(q.kind==='clarification') return '<details class="fp-qa"><summary>Approved clarification · '+esc(q.topic)+'</summary><div>'+esc(q.text)+'</div><div class="muted">Your decision, not a Calixpert instruction. The course text is unchanged.</div></details>';
      var body=q.kind==='contradiction'
        ?'<div><b>Source A:</b> '+esc(q.sourceA)+'</div><div><b>Source B:</b> '+esc(q.sourceB)+'</div><div class="muted">'+esc(q['class']||'')+' · master line '+q.line+'</div>'
        :'<div>'+esc(q.text)+'</div><div class="muted">master line '+q.line+'</div>';
      return '<details class="fp-qa"><summary>Source note · '+esc(q.topic)+'</summary>'+body+'</details>';
    }).join('');
  }
  function lastVariant(easy){ try{ var m=JSON.parse(localStorage.getItem('spc_c_programvariants')||'{}'); return m[easy]||'easy'; }catch(e){ return 'easy'; } }
  function rememberVariant(easy,v){ try{ var m=JSON.parse(localStorage.getItem('spc_c_programvariants')||'{}'); m[easy]=v; localStorage.setItem('spc_c_programvariants',JSON.stringify(m)); }catch(e){} }

  // ---- Path (home) ----------------------------------------------------------
  function renderPath(){
    UI.screen='path';
    var pkg=getPkg();
    if(!pkg){
      shell('<div class="fp-empty"><h1>Foundation Path</h1><p class="muted">The Beginner Program is not installed on this device yet.</p>'+
        '<p class="small muted">Import the program file once in Settings → Program. It stays on this device and works offline.</p>'+
        '<button class="btn primary" data-goprog>Open Settings → Program</button></div>','path');
      on('[data-goprog]','click',function(){ settingsView='program'; setScreen('settings'); });
      return;
    }
    var st=progState(), v=Program.pathView(pkg,st);
    var run=Store.get(RUN_KEY);
    var cur=v.current;
    var startPhase=(v.nodes[v.startIndex]||{}).phase||1;
    var firstOfStartPhase=v.nodes.findIndex(function(n){ return n.phase===startPhase&&(n.type==='week'||n.type==='deload'); });
    var placedBefore=v.nodes.filter(function(n,i){ return n.status==='placed'&&i<firstOfStartPhase; });
    var html='<div class="fp-head"><div class="fp-k">Beginner Program · Foundation Path</div>'+
      (cur?'<div class="fp-t">'+esc(nodeLabel(pkg,cur))+'</div>':'<div class="fp-t">Foundation complete</div>')+'</div>';
    if(run&&run.workoutId&&pkg.workouts[run.workoutId]){
      html+='<div class="fp-resume"><div><b>Workout in progress</b><div class="small muted">'+esc(nodeLabel(pkg,{type:'week',phase:pkg.workouts[run.workoutId].phase,week:pkg.workouts[run.workoutId].week}))+' · '+esc(shortTitle(pkg.workouts[run.workoutId]))+'</div></div><button class="btn sm primary" data-resumerun>Resume</button></div>';
    }
    html+='<div class="fp-path">';
    if(placedBefore.length){
      var labels=[]; placedBefore.forEach(function(n){ var l=n.type==='maxtest'?(n.id==='MT0'?'Max Test':null):'Phase '+n.phase; if(l&&labels.indexOf(l)<0) labels.push(l); });
      html+='<button class="fp-placed" data-placedinfo><div class="fp-k">Placed past</div><div class="fp-chips">'+labels.map(function(l){return '<span>'+esc(l)+'</span>';}).join('')+'</div>'+
        '<div class="small muted">Not done here, and not marked as done.</div></button>';
    }
    var lastPhase=null, side=0;
    v.nodes.forEach(function(n,i){
      if(i<firstOfStartPhase&&n.status==='placed') return;
      var ph=n.phase||n.afterPhase;
      if(n.type!=='maxtest'&&n.type!=='exit'&&ph&&ph!==lastPhase){
        lastPhase=ph;
        html+='<div class="fp-phase'+(cur&&cur.phase===ph?' now':'')+'"><div class="fp-k">Phase '+ph+(cur&&cur.phase===ph?' · you are here':'')+'</div><div class="fp-ps">'+esc(phaseSplit(pkg,ph))+'</div></div>';
      }
      if(n.type==='exit') html+='<div class="fp-phase"><div class="fp-k">Skill Progression Coach</div><div class="fp-ps">The standard that opens the Academy</div></div>';
      side++;
      html+=nodeHtml(pkg,st,n,side);
      if(n.status==='current'&&n.type==='week') html+=weekPanelHtml(pkg,st,n);
    });
    var ac=Program.academyStatus(st);
    html+='<button class="fp-acad" data-goacademy><div class="fp-k">'+(ac.open?'Open':'🔒 Academy')+'</div><div class="fp-t2">The Academy</div><div class="small muted">'+(ac.open?'Your specialization paths.':'Opens when every Foundation Exit domain has passed.')+'</div></button>';
    html+='</div>';
    var wrap=shell(html,'path');
    on('[data-node]','click',function(e){ openNode(e.currentTarget.dataset.node); },wrap);
    on('[data-pw]','click',function(e){ openProgramWorkout(e.currentTarget.dataset.pw); },wrap);
    on('[data-resumerun]','click',function(){ resumeProgramRun(); },wrap);
    on('[data-goacademy]','click',function(){ setScreen('academy'); },wrap);
    on('[data-placedinfo]','click',function(){ placedSheet(pkg,v); },wrap);
    var c=wrap.querySelector('.fp-node.current'); if(c&&c.scrollIntoView){ try{ c.scrollIntoView({block:'center'}); }catch(e){ c.scrollIntoView(); } }
  }
  function nodeHtml(pkg,st,n,side){
    var icon={done:'✓',current:'★',upcoming:'',placed:'·'}[n.status]||'';
    var kind=n.type;
    var sub='';
    if(n.type==='week'){
      var wp=Program.weekProgress(pkg,st,n.id);
      sub=n.status==='placed'?'placed past':n.status==='current'?wp.done+' of '+wp.total+' done'+(wp.skipped?' · '+wp.skipped+' skipped':''):n.status==='done'?(wp.skipped?wp.done+' done · '+wp.skipped+' skipped':'done'):'';
    } else if(n.type==='maxtest') sub=n.status==='done'?'recorded':n.status==='placed'?'placed past':'benchmark';
    else if(n.type==='deload') sub=n.status==='done'?(Program.ofType(st,'deload_completed').some(function(e){ return e.nodeId===n.id; })?'recovery week done':'recovery week skipped'):n.status==='placed'?'placed past':'about 50% intensity';
    else if(n.type==='exit') sub=n.status==='done'?'passed':'all six domains';
    var lbl=n.type==='week'?'Week '+n.week:n.type==='maxtest'?'Max Test':n.type==='deload'?'Deload week':'Foundation Exit';
    // Passed only by skipping (nothing in it was done): a skip mark, never a check.
    var skippedOnly=n.status==='done'&&(n.type==='deload'?sub==='recovery week skipped':n.type==='week'&&wp.done===0&&wp.skipped>0);
    return '<button class="fp-node '+n.status+(skippedOnly?' skipped':'')+' t-'+kind+' s'+(side%4)+'" data-node="'+n.id+'"><span class="fp-disc"><span class="fp-wc"></span><span class="fp-ic">'+(kind==='exit'&&n.status!=='done'?'🔒':kind==='maxtest'&&n.status!=='done'?'◆':skippedOnly?'↷':icon)+'</span></span>'+
      '<span class="fp-lab">'+esc(lbl)+(n.status==='current'?' · <b>you are here</b>':'')+'<span class="fp-sl">'+esc(sub)+'</span></span></button>';
  }
  function weekPanelHtml(pkg,st,n){
    var wp=Program.weekProgress(pkg,st,n.id);
    var next=wp.required.filter(function(r){return r.status==='available';})[0];
    function row(r){
      var w=pkg.workouts[r.id];
      var chip=r.status==='completed'?'<span class="fp-chip ok">✓ Done'+(r.reported?' (reported)':'')+'</span>':
        r.status==='skipped'?'<span class="fp-chip">Skipped</span>':
        r.optional?'<span class="fp-chip opt">Optional</span>':
        next&&r.id===next.id?'<span class="fp-chip next">Next</span>':'<span class="fp-chip av">Available</span>';
      return '<button class="fp-wrow '+r.status+(r.optional?' optional':'')+'" data-pw="'+r.id+'"><span class="fp-wn">'+(r.optional?'+':w.slot)+'</span><span class="fp-wt">'+esc(r.optional?'Legs':shortTitle(w))+'</span>'+chip+'<span class="sr-arrow">&rsaquo;</span></button>';
    }
    return '<div class="fp-week"><div class="fp-k">This week · '+wp.done+' of '+wp.total+' required done</div>'+wp.required.map(row).join('')+wp.optional.map(row).join('')+'</div>';
  }
  function placedSheet(pkg,v){
    var items=v.nodes.filter(function(n){return n.status==='placed';}).map(function(n){ return '<div class="dd-kv"><span>'+esc(nodeLabel(pkg,n))+'</span><b>placed past</b></div>'; }).join('');
    showSheet('<div class="grip"></div><h2>Placed past</h2><p class="small muted">Your Foundation Path starts at '+esc(nodeLabel(pkg,v.nodes[v.startIndex]))+'. Everything before it is placed past: not done here, and not counted as done. You can still open any of its workouts to look at them.</p>'+items+'<button class="btn ghost" data-close>Close</button>',function(sheet){ on('[data-close]','click',closeSheet,sheet); });
  }
  function openNode(id){
    var pkg=getPkg(), st=progState(), v=Program.pathView(pkg,st);
    var n=v.nodes.filter(function(x){return x.id===id;})[0]; if(!n) return;
    if(n.type==='week') return weekSheet(pkg,st,n);
    if(n.type==='maxtest') return n.status==='current'?renderMaxTest(n.id):maxTestSheet(pkg,st,n);
    if(n.type==='deload') return openDeload(n.id);
    if(n.type==='exit') return setScreen('pexit');
  }
  function weekSheet(pkg,st,n){
    var wp=Program.weekProgress(pkg,st,n.id);
    var why=n.status==='upcoming'?'<p class="small muted">Opens when the path reaches it: the weeks before it are completed in order.</p>':n.status==='placed'?'<p class="small muted">Placed past: not done here, and not counted as done. You can look at the workouts.</p>':'';
    var rows=wp.required.concat(wp.optional).map(function(r){ var w=pkg.workouts[r.id];
      return '<button class="fp-wrow '+r.status+'" data-pw="'+r.id+'"><span class="fp-wn">'+(r.optional?'+':w.slot)+'</span><span class="fp-wt">'+esc(r.optional?'Legs (optional)':shortTitle(w))+'</span><span class="fp-chip '+(r.status==='completed'?'ok':'')+'">'+esc(r.status==='completed'?'✓ Done':r.status==='skipped'?'Skipped':r.status==='available'?'Available':r.status==='placed'?'Placed past':r.status==='missed'?'Not done':'Upcoming')+'</span></button>'; }).join('');
    showSheet('<div class="grip"></div><h2>'+esc(nodeLabel(pkg,n))+'</h2>'+why+rows+'<button class="btn ghost" data-close>Close</button>',function(sheet){
      on('[data-pw]','click',function(e){ closeSheet(); openProgramWorkout(e.currentTarget.dataset.pw); },sheet);
      on('[data-close]','click',closeSheet,sheet);
    });
  }
  // ---- deload week (SOURCE: a planned easy week before Phases 4–6) ------------
  // The program's own guidance, in full, before anything is marked. Completing
  // it is one tap, recorded as a planned recovery week — never as a skipped one.
  function openDeload(id){ UI.pdeload=id; setScreen('pdeload'); }
  function renderDeload(){
    var pkg=getPkg(), st=progState(), v=pkg&&Program.pathView(pkg,st);
    var n=v&&v.nodes.filter(function(x){ return x.id===UI.pdeload&&x.type==='deload'; })[0];
    if(!n) return setScreen('path');
    var done=Program.ofType(st,'deload_completed').filter(function(e){ return e.nodeId===n.id; }).pop();
    var lastWeek=v.nodes.slice(0,n.index).filter(function(x){ return x.type==='week'; }).pop();
    // The text exactly as the program writes it; its "- " lines (the ways to make
    // the week lighter) are shown as a list.
    var body='', list=[];
    function flush(){ if(list.length){ body+='<ul class="fp-ul">'+list.map(function(t){ return '<li>'+esc(t)+'</li>'; }).join('')+'</ul>'; list=[]; } }
    pkg.deload.text.forEach(function(t){ var m=t.match(/^-\s*(.*)$/); if(m) list.push(m[1]); else { flush(); body+='<p>'+esc(t)+'</p>'; } });
    flush();
    var html='<div class="wk-top"><div class="between"><button class="link" data-backpath>&lsaquo; Path</button><b>Phase '+n.phase+'</b><span style="width:50px"></span></div></div>'+
      '<div class="fp-wh"><div class="fp-k">Planned recovery week</div><h1>Deload week</h1><div class="small muted">Before Week 1 of Phase '+n.phase+'</div></div>'+
      '<div class="fp-src">From the program</div><div class="fp-box fp-deload">'+body+'</div>'+
      (lastWeek?'<button class="btn ghost sm" data-lastweek>Last week’s workouts · '+esc(nodeLabel(pkg,lastWeek))+'</button>':'');
    // A deload week not done can be skipped on purpose: the path moves on, and
    // it is never recorded as done (program.js).
    var dskip=done?null:Program.deloadSkipOf(st,n.id);
    if(done) html+='<div class="fp-done-note">✓ Deload week completed '+esc(fmtDate(done.date||done.at))+' · a planned recovery week</div>'+
      '<button class="btn ghost sm" data-deloadtoskip>Not done? Mark it skipped instead</button>';
    else if(dskip) html+='<div class="fp-done-note fp-skipped">Deload week skipped '+esc(fmtDate(dskip.date||dskip.at))+' · not done</div>'+
      '<button class="btn ghost sm" data-unskip="'+esc(dskip.id)+'">Undo skip</button>';
    else if(n.status==='current') html+='<div class="fp-cta"><button class="btn primary" data-deloaddone>Deload week completed</button></div>'+
      '<button class="btn ghost" data-deloadskip>Skip the deload week</button>';
    else html+='<p class="small muted fp-foot">'+(n.status==='placed'?'Placed past.':'Comes before Week 1 of Phase '+n.phase+'.')+'</p>';
    var wrap=shell(html,'path');
    on('[data-backpath]','click',function(){ setScreen('path'); },wrap);
    on('[data-lastweek]','click',function(){ weekSheet(pkg,st,lastWeek); },wrap);
    on('[data-deloaddone]','click',function(){
      progAdd({type:'deload_completed',nodeId:n.id,kind:'planned-recovery',date:new Date().toISOString()});
      toast('Deload week completed.'); setScreen('path');
    },wrap);
    on('[data-deloadskip]','click',function(){
      if(!confirm('Skip the deload week? It is kept as skipped, not as done, and the path moves on.')) return;
      progAdd({type:'deload_skipped',nodeId:n.id,date:new Date().toISOString()});
      toast('Deload week skipped.'); setScreen('path');
    },wrap);
    on('[data-deloadtoskip]','click',function(){
      if(!confirm('Mark the deload week as skipped instead of done? Your place on the path stays.')) return;
      progAdd({type:'deload_deleted',deloadEventId:done.id});
      progAdd({type:'deload_skipped',nodeId:n.id,date:done.date||done.at,correctedFrom:done.id});
      toast('Marked as skipped.'); renderDeload();
    },wrap);
    on('[data-unskip]','click',function(e){
      if(!confirm('Undo the skip? The deload week goes back to not done.')) return;
      progAdd({type:'skip_undone',skipEventId:e.currentTarget.dataset.unskip});
      renderDeload();
    },wrap);
  }

  // ---- workout preview ------------------------------------------------------
  function openProgramWorkout(id){ UI.pworkout=id; setScreen('pworkout'); }
  function renderProgramWorkout(){
    var pkg=getPkg(), id=UI.pworkout, w=pkg&&pkg.workouts[id];
    if(!w){ return setScreen('path'); }
    var st=progState(), ws=Program.workoutStatus(pkg,st,id);
    var comps=Program.completions(st,id);
    var html='<div class="wk-top"><div class="between"><button class="link" data-backpath>&lsaquo; Path</button><b>Phase '+w.phase+' · Week '+w.week+'</b><span style="width:50px"></span></div></div>'+
      '<div class="fp-wh"><div class="fp-k">'+esc(w.optional?'Optional session':'Workout '+w.slot+' of 4')+'</div><h1>'+esc(w.optional?'Legs':shortTitle(w))+'</h1>'+
      '<div class="small muted">'+esc(w.header||'')+' · <a href="'+esc(w.url)+'" target="_blank" rel="noopener">Calixpert lesson ↗</a></div></div>';
    var skip=comps.length?null:Program.skipOf(st,id);
    // A finished workout shows what was done; the prescription stays for a block
    // with no result. A 'reported' mark has no results to show (and nothing to edit).
    var rec=comps.filter(function(e){ return e.source!=='reported'&&e.result&&e.result.length; }).pop();
    if(comps.length){
      var last=comps[comps.length-1];
      html+='<div class="fp-done-note">✓ Done'+(last.source==='reported'?' (reported before this app — no set data)':last.source==='imported'?' (from your log)':' on '+fmtDate(last.finishedAt||last.at))+(last.editedAt?' · edited':'')+(rec?' <button class="link small fp-editlink" data-editpw>Edit workout</button>':'')+'</div>';
    } else if(skip) html+='<div class="fp-done-note fp-skipped">Skipped '+esc(fmtDate(skip.date||skip.at))+' · not done, no results</div>';
    if(w.warmup&&w.warmup.length) html+='<div class="fp-box"><div class="fp-k">Warm-up</div>'+w.warmup.map(function(x){ return '<div class="fp-li">'+esc(x.name)+'<span>'+esc(x.dose)+'</span></div>'; }).join('')+'</div>';
    var recSum=rec?Program.summaryOf(pkg,rec):null;
    html+='<div class="fp-blocks">';
    w.blocks.forEach(function(b,i){
      var chosen=b.hard?lastVariant(b.easy):'easy', rr=rec&&rec.result[i];
      html+='<div class="fp-block"><div class="fp-bn">'+(i+1)+'</div><div class="fp-bb">';
      if(rr){
        var oc=recSum&&recSum.blocks[i]?recSum.blocks[i].outcome:'';
        html+='<div class="fp-ex">'+esc(blockName(b,rr.variant))+'</div>'+(b.kind==='emom'&&b.style!=='pyramid'?emomPlan(b):'')+
          '<div class="fp-pres">'+(rr.skipped?'Skipped':'You did: '+esc(resultVals(b,rr)||'—'))+' '+outcomeChip(oc)+'</div>'+(rr.note?'<div class="small muted">'+esc(rr.note)+'</div>':'');
      } else if(b.kind==='exercise'||(b.kind==='emom'&&b.style==='pyramid')){
        html+=b.hard?'<div class="fp-vars"><span class="'+(chosen==='easy'?'on':'')+'">Easy · '+esc(b.easy.replace(/^Pyramid EMOM:\s*/,''))+'</span><span class="'+(chosen==='hard'||chosen==='hard2'?'on':'')+'">Hard · '+esc(b.hard.replace(/^Pyramid EMOM:\s*/,''))+(b.hard2?' or '+esc(b.hard2):'')+'</span></div>':'<div class="fp-ex">'+esc(blockName(b,'easy'))+'</div>';
      } else if(b.kind==='emom') html+='<div class="fp-ex">'+esc(b.style==='single'?b.exercise:'EMOM')+'</div>'+emomPlan(b);
      else html+='<div class="fp-ex">'+esc(b.kind==='amrap'?'AMRAP':'Circuit')+'</div>';
      if(!rr) html+='<div class="fp-pres">'+blockPrescription(b)+'</div>';
      if(b.items) html+=b.items.map(function(it){ return '<div class="fp-li">'+esc(it.easy)+(it.hard?' / '+esc(it.hard):'')+'<span>'+(rr?'':doseText(it.dose))+'</span></div>'; }).join('');
      var fk=formatKey(w,b); if(fk&&pkg.formats[fk]) html+='<details class="fp-qa"><summary>How this format works</summary><div>'+esc(pkg.formats[fk].text)+'</div></details>';
      html+=qaHtml(pkg,b.qa)+'</div></div>';
    });
    html+='</div>';
    if(w.cooldown) html+='<div class="fp-box"><div class="fp-k">'+esc(w.cooldown.label)+'</div><div class="fp-li">'+esc(w.cooldown.name)+'<span>'+esc(w.cooldown.dose)+'</span></div></div>';
    var wqa=(w.qa||[]).filter(function(q){ return !w.blocks.some(function(b){ return (b.qa||[]).indexOf(q)>=0; }); });
    if(wqa.length) html+='<div class="fp-box">'+qaHtml(pkg,wqa)+'</div>';
    var easyHard=(pkg.globalNotes||[]).filter(function(n){return n.id==='easy-hard';})[0];
    if(w.blocks.some(function(b){return b.hard;})&&easyHard) html+='<p class="tiny muted fp-foot">Easy / Hard: '+esc(easyHard.text)+'</p>';
    // A required workout not done can be skipped on purpose, and a record entered
    // only to move on can become a skip: the path keeps its place, and nothing
    // is recorded as done (program.js).
    var real=comps.filter(function(e){ return e.source!=='reported'; });
    if(comps.length) html+='<div class="fp-cta"><button class="btn danger" data-delpw>Delete this workout</button>'+
      (!w.optional&&real.length<=1?'<button class="btn ghost" data-pwtoskip>Not done? Mark it skipped instead</button>':'')+'</div>';
    if(skip) html+='<button class="btn ghost" data-unskip="'+esc(skip.id)+'">Undo skip</button>';
    if(ws.status==='available') html+='<div class="fp-cta"><button class="btn primary" data-startpw>'+(comps.length?'Start again':'Start workout')+'</button>'+
      (!w.optional&&!comps.length?'<button class="btn ghost" data-skippw>Skip this workout</button>':'')+'</div>';
    else html+='<p class="small muted fp-foot">'+esc(ws.status==='completed'||ws.status==='skipped'?'':ws.status==='placed'?'Placed past — for viewing.':ws.status==='upcoming'?'Opens when the path reaches this week.':'')+'</p>';
    var wrap=shell(html,'path');
    on('[data-backpath]','click',function(){ setScreen('path'); },wrap);
    on('[data-startpw]','click',function(){ startProgramRun(id); },wrap);
    on('[data-delpw]','click',function(){ deleteProgramWorkout(rec||comps[comps.length-1],renderProgramWorkout); },wrap);
    on('[data-editpw]','click',function(){ startEditWorkout(rec,function(){ openProgramWorkout(id); }); },wrap);
    on('[data-skippw]','click',function(){
      if(!confirm('Skip '+(w.optional?'Legs':shortTitle(w))+'? It is kept as skipped, not as done: no results are saved, and the week can move on without it.')) return;
      progAdd({type:'workout_skipped',workoutId:id,date:new Date().toISOString()});
      toast('Workout skipped.'); renderProgramWorkout();
    },wrap);
    on('[data-pwtoskip]','click',function(){
      var counted=real.length?Program.trainingEvidence(st).filter(function(r){ return Program.evidenceCounts(r)&&r.workoutEventId===real[0].id; }).map(function(r){ return domainOf(r.test).id; }):[];
      if(!confirm('Mark this workout as skipped instead? Its recorded results are removed, it is kept as skipped (not done), and your place on the path stays.'+
        (counted.length?'\nThe set it gave for '+counted.join(', ')+' stops counting.':''))) return;
      comps.forEach(function(e){ progAdd({type:'workout_deleted',workoutEventId:e.id}); });
      progAdd({type:'workout_skipped',workoutId:id,date:(real[0]&&(real[0].finishedAt||real[0].at))||new Date().toISOString(),correctedFrom:real[0]?real[0].id:null});
      if(real[0]) sheetQueue([{del:real[0].id}]);
      toast('Marked as skipped.'); renderProgramWorkout();
    },wrap);
    on('[data-unskip]','click',function(e){
      if(!confirm('Undo the skip? The workout goes back to not done.')) return;
      progAdd({type:'skip_undone',skipEventId:e.currentTarget.dataset.unskip});
      renderProgramWorkout();
    },wrap);
  }

  // ---- runner ---------------------------------------------------------------
  function newRun(pkg,id){
    var w=pkg.workouts[id];
    return { workoutId:id, startedAt:new Date().toISOString(), cursor:0,
      blocks:w.blocks.map(function(b){
        var r={ variant:b.hard?lastVariant(b.easy):(b.kind==='emom'&&b.hardExercise?lastVariant(b.easy):'easy'), skipped:false, note:'' };
        if(r.variant==='hard2'&&!b.hard2) r.variant='hard';
        if(b.kind==='exercise'){ r.sets=[]; for(var i=0;i<(b.sets||1);i++) r.sets.push(Program.bilateral(b.dose)?{left:null,right:null,done:false}:{value:null,done:false}); }
        if(b.kind==='emom'){ r.minutes=[]; }
        if(b.kind==='amrap'){ r.rounds=null; r.partial=null; }
        if(b.kind==='circuit'){ r.rounds=null; r.items=b.items.map(function(){return null;}); }
        return r;
      }) };
  }
  // A saved workout being corrected runs in the same screen (UI.prun.edit), but
  // only in memory: it never takes the place of a workout in progress.
  function saveRun(){ if(UI.prun&&UI.prun.edit) return; if(UI.prun) Store.set(RUN_KEY,UI.prun); else Store.del(RUN_KEY); }
  function startProgramRun(id){
    var pkg=getPkg(); var existing=Store.get(RUN_KEY);
    if(existing&&existing.workoutId&&existing.workoutId!==id&&!confirm('Another workout is in progress. Discard it and start this one?')) return;
    UI.prun=(existing&&existing.workoutId===id)?existing:newRun(pkg,id);
    measured={}; UI.emomAll=false;
    saveRun(); stopTimer(); stopClock(); stopHold(); UI.screen='prun'; renderProgramRun();
  }
  function resumeProgramRun(){ var r=Store.get(RUN_KEY); if(!r) return; UI.prun=r; UI.screen='prun'; renderProgramRun(); }
  function restoreProgramRun(){ var r=Store.get(RUN_KEY), pkg=getPkg(); if(!r||!pkg||!pkg.workouts[r.workoutId]) return false; UI.prun=r; UI.screen='prun'; renderProgramRun(); return true; }

  var clock=null;
  function stopClock(){ if(clock){ clearInterval(clock.t); clock=null; } }
  // The EMOM / AMRAP clock keeps the time it has run as a sum of real time
  // (ms banked at each pause, plus the time since it last started), so a locked
  // screen or another app in front never puts it behind; pausing stops it.
  function clockMs(c){ return c.ms+(c.running?Date.now()-c.since:0); }
  function runClock(c,on){ if(!c||c.running===on) return; if(on) c.since=Date.now(); else c.ms=clockMs(c); c.running=on; }
  // The rest after a set belongs to the workout in progress: it is kept with it,
  // by its end time, and put back on screen whenever the runner is drawn — a
  // redraw, a refresh, or the phone closing the app in the background does not
  // lose it. One rest at a time, for the exercise on screen.
  function runRest(secs,label){
    var run=UI.prun; if(!run||run.edit||!secs) return;
    var moved=run.rest&&run.rest.between;   // the rest before the exercise had its own place at the top
    run.rest={cursor:run.cursor,secs:secs,endAt:Date.now()+secs*1000,paused:false,remMs:null,label:label||null};
    saveRun(); if(moved) renderProgramRun({keepScroll:true}); else showRunRest();
  }
  // The rest between two exercises: one minute, started by Next when the
  // exercise left behind has something recorded, on the way to an exercise not
  // reached before (not when going back, nor coming forward again to one already
  // seen). It is the same one rest of the workout (it replaces a rest after a set
  // still running), shown at the top with what comes next; nothing of the next
  // exercise starts by itself.
  var BETWEEN_REST_SEC=60;
  function betweenRest(run){
    run.rest={cursor:run.cursor,secs:BETWEEN_REST_SEC,endAt:Date.now()+BETWEEN_REST_SEC*1000,paused:false,remMs:null,label:'Rest before the next exercise',between:true};
  }
  function somethingRecorded(b,r){
    if(!r||r.skipped) return false;
    if(b.kind==='exercise') return (r.sets||[]).some(function(s){ return s.done; });
    if(b.kind==='emom') return (r.minutes||[]).some(function(v){ return v!=null&&v!==''; });
    if(b.kind==='amrap') return r.rounds!=null&&r.rounds!==''||r.partial!=null&&r.partial!=='';
    if(b.kind==='circuit') return r.rounds!=null&&r.rounds!==''||(r.items||[]).some(function(v){ return v!=null&&v!==''; });
    return false;
  }
  function clearRunRest(){ stopTimer(); if(UI.prun&&UI.prun.rest){ delete UI.prun.rest; saveRun(); } }
  function showRunRest(){
    var run=UI.prun, rs=run&&run.rest; if(!rs||run.edit) return;
    if(rs.cursor!==run.cursor){ delete run.rest; saveRun(); return; }
    var mirror=function(){ rs.paused=!!UI.timerPaused; rs.remMs=UI.timerRemMs; rs.endAt=UI.timerEnd; saveRun(); };
    var sub=null, doneHtml=null;
    if(rs.between){
      var pkg=getPkg(), nb=pkg&&pkg.workouts[run.workoutId].blocks[run.cursor], nr=run.blocks[run.cursor];
      if(nb){ var nm='<b>'+esc(blockName(nb,nr&&nr.variant))+'</b>'; sub='Up next: '+nm+'<div class="small muted">'+blockPrescription(nb)+'</div>'; doneHtml='You can start '+nm+' now.'; }
    }
    startRest(rs.secs,{endAt:rs.endAt,remMs:rs.remMs,paused:rs.paused,label:rs.label||undefined,sub:sub,doneHtml:doneHtml,onToggle:mirror,onAdd30:mirror,
      onDone:function(){ if(UI.prun===run&&run.rest===rs){ delete run.rest; saveRun(); } }});
  }
  // The stopwatch of a time-based set (a hold): it counts up from 0 until Stop,
  // never stopping by itself at the target, and what it measured is the set's
  // seconds. One at a time; leaving the exercise drops it unsaved.
  var hold=null, measured={};
  function stopHold(){ if(hold){ clearInterval(hold.t); hold=null; } }
  function holdSecs(){ return hold?Math.max(0,Math.floor((Date.now()-hold.start)/1000)):0; }
  function swText(s){ return s<60?s+' sec':fmt(s); }
  function measuredOf(k){ var key=UI.prun.cursor+'|'+k; return measured[key]||(measured[key]={}); }
  function stopwatchHtml(b,k,bil){
    var target='target '+doseText(b.dose);
    if(hold&&hold.cursor===UI.prun.cursor&&hold.set===k)
      return '<div class="fp-sw on"><span class="fp-swt" data-swtime>'+swText(holdSecs())+'</span><span class="fp-swl small muted">'+(bil?(hold.side==='left'?'Left':'Right')+' · ':'')+target+'</span><button class="btn sm primary" data-swstop>Stop</button></div>';
    var m=measuredOf(k);
    var btns=bil?(m.left?'':'<button class="btn sm ghost" data-swstart="left">▶ Start left</button>')+(m.right?'':'<button class="btn sm ghost" data-swstart="right">▶ Start right</button>'):
      '<button class="btn sm ghost" data-swstart="value">▶ Start</button>';
    return btns?'<div class="fp-sw">'+btns+'<span class="fp-swl small muted">Stopwatch · '+target+'</span></div>':'';
  }
  // The EMOM clock of the block on screen, and how far it has gone. The minutes
  // the athlete planned (the base) are what "Minute 3 of 8" counts; a pyramid
  // has no planned number.
  function emomTotal(b){ return (b.minutes&&b.minutes.max)||0; }
  function emomFinished(b,c){ var t=emomTotal(b); return !!c&&!!t&&c.elapsed>=t*60; }
  function emomPlanned(b,r){
    if(b.style==='pyramid') return null;
    return r.plan?r.plan.minutes:(r.minutes.length||emomTotal(b)||null);
  }
  // An EMOM minute is recorded only by its Done. Until then its number is a
  // suggestion — its exercise's target, or what the athlete set it to — kept
  // apart (r.drafts) and never a result; a recorded 0 is a result, an empty
  // minute is not. Nothing is recorded by the clock.
  function minuteRecorded(r,k){ var v=(r.minutes||[])[k]; return v!=null&&v!==''; }
  function minuteShown(b,r,k){
    if(minuteRecorded(r,k)) return r.minutes[k];
    var d=r.drafts&&r.drafts[k]; return d!=null?d:emomTargetAt(b,r,k);
  }
  function minuteControls(b,r,k){
    if(minuteRecorded(r,k)) return stepper('m'+k,r.minutes[k])+'<span class="fp-chip ok fp-minrec">recorded</span>';
    return '<span class="fp-sug">'+stepper('d'+k,minuteShown(b,r,k))+'</span><button class="btn sm primary" data-mindone="'+k+'">Done</button>';
  }
  // While the clock runs, the screen is the minute being done now: which minute,
  // its exercise (alternating and cycle EMOMs change it), its target, and its reps
  // to confirm with Done.
  // The clock is the largest thing on it (inside the card, so the whole minute is
  // one place to look at from a distance); below it the exercise, its target,
  // the reps done in big numbers with big − / +, and one big Done. Done (or
  // Enter in the typed number) records the minute and leaves the clock alone.
  function minuteLabel(b,r,k){ var Y=emomPlanned(b,r); return 'Minute '+(k+1)+(Y?(k<Y?' of '+Y:' · past your plan of '+Y):''); }
  function emomFocusHtml(b,r,c){
    var cd=c.countdown>0, k=cd?0:Math.floor(c.elapsed/60);
    var ex=Program.minuteName(b,r.variant,k), tg=emomTargetAt(b,r,k);
    var target=b.style==='pyramid'?esc(b.rule||''):tg!=null?tg+' reps <span class="muted small">· prescribed '+doseText(b.perMinute)+'</span>':doseText(b.perMinute);
    var rec=minuteRecorded(r,k);
    var body=cd?'':'<div class="fp-repk">'+(rec?'Your reps · recorded':'Your reps · press Done when the minute\'s work is done')+'</div>'+
      '<div class="fp-set fp-livereps'+(rec?' done':' fp-sug')+'">'+stepper((rec?'m':'d')+k,minuteShown(b,r,k))+'</div>'+
      (rec?'<div class="fp-chip ok fp-minrec">✓ recorded</div>':'<button class="btn primary fp-done" data-mindone="'+k+'">Done</button>');
    // last time, the same occurrence of this exercise (a reference, not a target);
    // a pyramid is compared only with a pyramid, minute by minute
    var pv=Program.previousMinutes(progState(),{exercise:ex,block:UI.prun.cursor,pyramid:b.style==='pyramid'}), j=0;
    for(var q=0;q<k;q++) if(Program.exerciseKey(Program.minuteName(b,r.variant,q))===Program.exerciseKey(ex)) j++;
    var prev=pv?'<div class="fp-prev">Previous: '+(pv.minutes[j]!=null?pv.minutes[j]+' reps':'—')+'</div>':'';
    return '<div class="fp-focus fp-live" id="fpfocus" data-minute="'+(k+1)+'"><div class="fp-clock" id="fpclock">'+clockHtml(b,r)+'</div>'+
      (cd?'<div class="fp-k">Up first · '+minuteLabel(b,r,0)+'</div>':'')+
      '<div class="fp-fx">'+esc(ex)+'</div><div class="fp-pres">Target: '+target+'</div>'+body+prev+'</div>';
  }
  // The athlete's target for each exercise of an EMOM (reps each minute), kept
  // by exercise: an EMOM that alternates two exercises has a target for each,
  // and changing one leaves the other. Read in order: the target set for that
  // exercise, else the one number of a plan saved before targets were per
  // exercise, else the bottom of the prescribed range. The prescription and
  // what was done each minute (r.minutes) are kept apart from it.
  function emomTarget(b,r,x){
    var base=emomBase(b); if(!base) return null;
    var t=r.targets&&r.targets[Program.exerciseKey(x)];
    if(t!=null) return t;
    if(r.plan&&r.plan.reps!=null) return r.plan.reps;
    // a run begun before targets were kept: the number logged most often for that
    // exercise (the plan it was started with, not one minute corrected since)
    var n={}, best=null;
    for(var k=0;k<(r.minutes||[]).length;k++){
      var v=r.minutes[k]; if(v==null||v===''||Program.exerciseKey(Program.minuteName(b,r.variant,k))!==Program.exerciseKey(x)) continue;
      n[v]=(n[v]||0)+1; if(best==null||n[v]>n[best]) best=v;
    }
    if(best!=null) return +best;
    return base.reps;
  }
  function emomTargetAt(b,r,k){ return emomTarget(b,r,Program.minuteName(b,r.variant,k)); }
  function keepTargets(b,r){
    var cur={}; Program.emomExercises(b,r.variant).forEach(function(x){ cur[Program.exerciseKey(x)]=emomTarget(b,r,x); });
    r.targets=Object.assign(r.targets||{},cur); return r.targets;
  }
  // A minute the clock has reached gets its row, empty — not recorded — so it can
  // be confirmed with Done now or later (View all minutes, after the EMOM). The
  // clock never records reps: not at a new minute, not after time away, not at
  // the end.
  function emomReach(b,r){
    if(r.skipped||!clock||clock.countdown>0) return;
    var T=emomTotal(b), k=Math.floor(clock.elapsed/60);
    if(T) k=Math.min(k,T-1);
    while(r.minutes.length<=k) r.minutes.push(null);
  }
  // What the athlete did last time on this set, as a small reference line.
  function prevText(p,bil,unit){
    if(!p) return '—';
    var v=bil?'L '+(p.left==null?'—':p.left)+' · R '+(p.right==null?'—':p.right):String(p.value);
    return (p.load?Program.loadText(p.load)+' × ':'')+v+(unit==='sec'?' sec':'');
  }
  function stepper(attr,val,step){ return '<div class="stepper"><button data-dec="'+attr+'">−</button><span class="num" data-typed="'+attr+'">'+(val==null||val===''?'—':val)+'</span><button data-inc="'+attr+'">+</button></div>'; }
  function outcomeChip(o){ return o==='met'?'<span class="fp-chip ok">in range</span>':o==='above'?'<span class="fp-chip above">above</span>':o==='below'?'<span class="fp-chip below">below</span>':o==='done'?'<span class="fp-chip ok">logged</span>':''; }

  function renderProgramRun(opts){
    var pkg=getPkg(), run=UI.prun; if(!pkg||!run){ return setScreen('path'); }
    var keepY=opts&&opts.keepScroll?window.scrollY:0;
    UI.screen='prun';
    var ed=!!run.edit;
    var w=pkg.workouts[run.workoutId], i=run.cursor, b=w.blocks[i], r=run.blocks[i];
    var outcome=r.skipped?'':Program.blockOutcome(b,r);
    var html='<div class="wk-top"><div class="between"><button class="link" data-exitrun>&lsaquo; '+(ed?'Cancel':'Exit')+'</button><b>'+(ed?'Edit · ':'')+esc(w.optional?'Legs':shortTitle(w))+'</b><span class="muted small">'+(i+1)+'/'+w.blocks.length+'</span></div>'+
      '<div class="prog"><i style="width:'+Math.round(i/w.blocks.length*100)+'%"></i></div></div>';
    // Correcting a saved workout: what was done changes, never the prescription.
    if(ed) html+='<div class="fp-editnote small">Editing your workout of '+esc(run.edit.date)+'. Only what you did changes; the prescription stays as written.</div>';
    html+='<div class="fp-runcard">';
    // the rest between exercises, at the top of the exercise it leads to
    var between=!ed&&run.rest&&run.rest.between&&run.rest.cursor===i, restSlot=between?'':'<div id="rest"></div>';
    if(between) html+='<div id="rest" class="fp-between"></div>';
    var live=b.kind==='emom'&&!ed&&clock&&clock.block===i&&!emomFinished(b,clock)&&!UI.emomAll;
    if(b.hard||(b.kind==='emom'&&b.hardExercise)){
      // Two Hard options where an approved clarification gives them (U-5): the
      // athlete picks the one that fits, and the record keeps which.
      html+='<div class="fp-vtog"><button class="'+(r.variant==='easy'?'on':'')+'" data-var="easy">Easy</button>'+(b.hard2?
        '<button class="'+(r.variant==='hard'?'on':'')+'" data-var="hard">Hard · '+esc(b.hard)+'</button><button class="'+(r.variant==='hard2'?'on':'')+'" data-var="hard2">Hard · '+esc(b.hard2)+'</button>':
        '<button class="'+(r.variant==='hard'?'on':'')+'" data-var="hard">Hard</button>')+'</div>';
    }
    html+='<h2>'+esc(blockName(b,r.variant))+'</h2><div class="fp-pres">'+blockPrescription(b)+'</div>'+(b.kind==='emom'&&!live?emomPlan(b):'');
    if(b.kind==='exercise'){
      var bil=Program.bilateral(b.dose), withLoad=loadShown(b,r), exName=blockName(b,r.variant);
      // A hold (a seconds dose held still) has a stopwatch, on the next set to do;
      // an exercise done for a time while moving has not (program.js isHold).
      var swAt=-1;
      if(!ed&&!r.skipped&&Program.isHold(exName,b.dose)) for(var q=0;q<r.sets.length;q++) if(!r.sets[q].done){ swAt=q; break; }
      // Last time's sets of the same exercise, measured the same way, set by set
      // (none when it was never done before; a dash for a set it did not have).
      var prev=ed?null:Program.previousSets(progState(),{exercise:exName,unit:b.dose.unit,per:b.dose.per,sets:r.sets.length,block:i},{pkg:pkg});
      r.sets.forEach(function(s,k){
        var o=Program.setOutcome(b.dose,s);
        html+='<div class="fp-set'+(s.done?' done':'')+'"><span class="fp-sn">'+(b.setsLabel==='rounds'?'Round ':'Set ')+(k+1)+'</span>'+
          (withLoad?'<span class="fp-lr fp-load">'+stepper('s'+k+'W',s.load?s.load.value:null)+' '+Program.LOAD_UNIT+'</span>':'')+
          (bil?'<span class="fp-lr">L '+stepper('s'+k+'L',s.left)+'</span><span class="fp-lr">R '+stepper('s'+k+'R',s.right)+'</span>':stepper('s'+k,s.value))+
          (s.done?outcomeChip(o):'<button class="btn sm primary" data-setdone="'+k+'">Done</button>')+
          (ed?'<button class="fp-del" data-delset="'+k+'" aria-label="Remove '+(b.setsLabel==='rounds'?'round ':'set ')+(k+1)+'">×</button>':'')+
          (prev?'<div class="fp-prev" data-lastset="'+k+'">Previous: '+esc(prevText(prev.sets[k],bil,b.dose.unit))+'</div>':'')+'</div>';
        if(k===swAt) html+=stopwatchHtml(b,k,bil);
      });
      if(ed) html+='<button class="btn ghost sm fp-addset" data-addset>+ Add '+(b.setsLabel==='rounds'?'round':'set')+'</button>';
      if(!withLoad) html+='<button class="link small fp-addload" data-addload>+ Weight</button>';
      html+=restSlot;
    } else if(b.kind==='emom'){
      var mins=r.minutes, c=!ed&&clock&&clock.block===i?clock:null, fin=emomFinished(b,c);
      if(!ed&&!live) html+='<div class="fp-clock" id="fpclock">'+clockHtml(b,r)+'</div>';
      // last time's comparable EMOM before it starts; today against it once the
      // clock is over or minutes are recorded without it
      if(!ed&&!live) html+=emomSummaryHtml(b,r,!c&&!mins.length?'before':!c||fin?'after':null);
      if(live){
        var cur=c.countdown>0?0:Math.floor(c.elapsed/60), miss=0;
        for(var q2=0;q2<cur;q2++) if(!minuteRecorded(r,q2)) miss++;
        html+=emomFocusHtml(b,r,c)+'<button class="link small fp-allmin" data-emomall>View all minutes'+(miss?' · '+miss+' not recorded':'')+'</button>';
      } else {
        var now=c&&!fin&&c.countdown<=0?Math.floor(c.elapsed/60):-1;
        // The plan — how many minutes, and the target reps each minute for each of
        // its exercises, from the prescription. Targets guide; they are never
        // results. (Not while the clock already runs.)
        if(!mins.length&&emomBase(b)&&!ed&&!c){
          var pl=r.plan||(r.plan=emomBase(b)), exs=Program.emomExercises(b,r.variant);
          html+='<div class="fp-box fp-plan"><div class="fp-k">Your plan for this EMOM</div>'+
            '<div class="fp-set"><span class="fp-sn fp-wide">Minutes (sets)</span>'+stepper('pm',pl.minutes)+'</div>'+
            exs.map(function(x,j){ return '<div class="fp-set" data-target="'+esc(Program.exerciseKey(x))+'"><span class="fp-sn fp-wide">'+(exs.length>1?esc(x)+' · reps each minute':'Reps each minute')+'</span>'+stepper('pr'+(j||''),emomTarget(b,r,x))+'</div>'; }).join('')+
            '<button class="btn ghost" data-useplan>Without the timer: '+pl.minutes+' × '+exs.map(function(x){ return emomTarget(b,r,x); }).join(' / ')+'</button>'+
            '<p class="tiny muted">Lists the minutes with their targets; each is recorded only when you press its Done.</p></div>';
        }
        // Every minute row: recorded ones can be corrected; the others show their
        // suggestion and a Done. (Correcting a saved workout: numbers as saved.)
        mins.forEach(function(v,k){ var lab=b.style==='alternating'||b.style==='cycle'?(Program.minuteExercise(b,r.variant,k)||''):'';
          html+='<div class="fp-set'+(minuteRecorded(r,k)?' done':'')+(k===now?' now':'')+'" data-min="'+k+'"><span class="fp-sn">Min '+(k+1)+'</span>'+(lab?'<span class="fp-ml">'+esc(lab)+'</span>':'')+(ed?stepper('m'+k,v):minuteControls(b,r,k))+'</div>'; });
        if(mins.length||!emomBase(b)||ed||c) html+='<div class="fp-opts"><button class="btn ghost" data-addmin>+ Minute '+(mins.length+1)+'</button>'+(mins.length?'<button class="btn ghost" data-delmin>Remove minute '+mins.length+'</button>':'')+'</div>';
        if(c&&!fin) html+='<button class="link small fp-allmin" data-emomnow>Back to the current minute</button>';
      }
    } else if(b.kind==='amrap'){
      html+=b.items.map(function(it){ return '<div class="fp-li">'+esc(it.easy)+'<span>'+doseText(it.dose)+'</span></div>'; }).join('');
      if(!ed) html+='<div class="fp-clock" id="fpclock">'+clockHtml(b,r)+'</div>';
      html+='<div class="fp-set"><span class="fp-sn">Rounds</span>'+stepper('rounds',r.rounds)+'</div><div class="fp-set"><span class="fp-sn">Extra reps</span>'+stepper('partial',r.partial)+'</div>';
      var prev=ed?null:lastAmrap(w.id);
      if(prev!=null) html+='<p class="small muted">Last time: '+prev+' rounds. The program says: write it down so you can beat it next time.</p>';
    } else if(b.kind==='circuit'){
      b.items.forEach(function(it,k){ html+='<div class="fp-set"><span class="fp-sn fp-wide">'+esc(it.easy)+'<span class="tiny muted"> '+doseText(it.dose)+'</span></span>'+stepper('c'+k,r.items[k])+'</div>'; });
      html+='<div class="fp-set"><span class="fp-sn">Rounds done</span>'+stepper('rounds',r.rounds)+'</div>';
      if(b.restBetweenRoundsSec&&!ed) html+='<button class="btn ghost" data-roundrest>Rest '+restText(b.restBetweenRoundsSec)+' between rounds</button>'+restSlot;
    }
    // The verdict waits until every set is done; until then, show progress.
    var pending=null;
    if(b.kind==='exercise'&&r.sets.some(function(s){return !s.done;})) pending=r.sets.filter(function(s){return s.done;}).length+' of '+r.sets.length+' '+b.setsLabel+' done';
    if(b.kind==='emom'&&b.minutes&&b.minutes.min!=null){ var recN=r.minutes.filter(function(v){ return v!=null&&v!==''; }).length; if(recN<b.minutes.min) pending=recN+' of '+b.minutes.min+' minutes recorded'; }
    html+='<div class="fp-out">'+(r.skipped?'<span class="fp-chip">skipped</span>':pending?'<span class="small muted">'+esc(pending)+'</span>':outcomeChip(outcome))+'</div>';
    if(ed) html+='<button class="link small" data-skip>'+(r.skipped?'Not skipped: I did this exercise':'Mark this exercise skipped')+'</button>';
    html+=qaHtml(pkg,b.qa);
    html+='</div><div class="fp-nav">'+
      (i>0?'<button class="btn ghost" data-prev>Previous</button>':'')+
      (ed?(i<w.blocks.length-1?'<button class="btn ghost" data-next>Next</button>':'')+'</div><div class="fp-nav fp-save"><button class="btn primary" data-saveedit>Save changes</button>':
      i<w.blocks.length-1?'<button class="btn ghost" data-skip>'+(r.skipped?'Unskip':'Skip')+'</button><button class="btn primary" data-next>Next</button>':
        '<button class="btn ghost" data-skip>'+(r.skipped?'Unskip':'Skip')+'</button><button class="btn primary" data-finishrun>Finish workout</button>')+'</div>';
    app.innerHTML=''; var wrap=h('<div class="scr fp-run">'+html+'</div>'); app.appendChild(wrap); window.scrollTo(0,keepY);
    wireProgramRun(wrap,pkg,w,b,r);
    showRunRest();   // a rest under way stays on screen through every redraw
  }
  function clockHtml(b,r){
    var total=b.kind==='amrap'?b.minutes*60:((b.minutes&&b.minutes.max)||0)*60;
    var c=clock&&clock.block===UI.prun.cursor?clock:null;
    var el=c?c.elapsed:0;
    if(b.kind==='amrap') return '<div class="t">'+fmt(Math.max(0,total-el))+'</div><div class="muted small">AMRAP '+b.minutes+' min</div><button class="link" data-clock>'+(c&&c.running?'Pause':el?'Resume':'Start timer')+'</button>';
    // The 5-second countdown before minute 1 (once, when the clock starts).
    if(c&&c.countdown>0) return UI.emomAll?'<div class="t" data-countdown>'+c.countdown+'</div><div class="muted small">Minute 1 starts in</div><button class="link" data-clock>'+(c.running?'Pause':'Resume')+'</button>':
      '<div class="fp-ck">Minute 1 starts in</div><div class="t'+(c.running?'':' paused')+'" data-countdown>'+c.countdown+'</div><button class="btn ghost sm fp-cbtn" data-clock>'+(c.running?'Pause':'Resume')+'</button>';
    if(emomFinished(b,c)) return '<div class="t">0:00</div><div class="muted small">EMOM complete · '+(total/60)+' min</div>';
    var minute=Math.floor(el/60)+1, left=60-(el%60), Y=c?emomPlanned(b,r):null;
    // the big clock of the minute under way: which minute, the time left in it,
    // a bar of that time, and Pause
    if(c&&!UI.emomAll) return '<div class="fp-ck">'+minuteLabel(b,r,minute-1)+'</div><div class="t'+(c.running?'':' paused')+'">'+fmt(left)+'</div>'+
      '<div class="fp-mbar"><i style="width:'+Math.round(left/60*100)+'%"></i></div><button class="btn ghost sm fp-cbtn" data-clock>'+(c.running?'Pause':'Resume')+'</button>';
    return '<div class="t">'+fmt(left)+'</div><div class="muted small">'+(c?'Minute '+minute+(Y&&minute<=Y?' of '+Y:''):'Every minute on the minute')+'</div><button class="link" data-clock>'+(c&&c.running?'Pause':el?'Resume':'Start timer')+'</button>';
  }
  // ---- EMOM performance feedback (a reference, never a rule) -------------------
  // Before an EMOM: what the previous comparable EMOM came to. After it: today
  // beside it. Only confirmed minutes count; a partial EMOM says so and its
  // average says over how many minutes; totals are compared only between two
  // complete EMOMs of the same length, and each exercise of a two-exercise EMOM
  // on its own. Nothing here feeds PRs, the Foundation or progression.
  function avgText(x){ return x==null?'—':String(x); }
  function emomStatsLines(st,multi){
    var head=(st.complete?st.confirmed+' minutes':'Partial · '+st.confirmed+' of '+(st.planned||st.confirmed)+' minutes confirmed')+' · '+st.total+' reps · '+avgText(st.avg)+' per '+(st.complete?'minute':'confirmed minute')+(st.complete?'':' ('+st.total+' ÷ '+st.confirmed+')');
    return '<div class="fp-sline">'+esc(head)+'</div>'+(multi?st.byExercise.filter(function(e){ return e.minutes; }).map(function(e){
      return '<div class="fp-sline small"><b>'+esc(e.exercise)+'</b>: '+e.minutes+' min · '+e.total+' reps · '+avgText(e.avg)+' per minute</div>'; }).join(''):'');
  }
  function signed(x,unit){ return (x>0?'+':x<0?'−':'±')+Math.abs(x)+(unit?' '+unit:''); }
  function emomCompareHtml(today,prev,date){
    var multi=today.byExercise.length>1, cmp=Program.emomCompare(today,prev);
    var cell=function(st,e){ var x=e||st; if(!x.minutes&&e) return '—'; return x.total+' reps<div class="tiny muted">'+avgText(x.avg)+' / min'+(e?' · '+x.minutes+' min':(st.complete?'':' · ÷'+st.confirmed))+'</div>'; };
    var row=function(lab,a,b,ch){ return '<tr><th>'+lab+'</th><td>'+a+'</td><td>'+b+'</td>'+(ch!=null?'<td class="fp-ch">'+ch+'</td>':'<td></td>')+'</tr>'; };
    var mins=function(st){ return st.confirmed+(st.planned&&st.planned!==st.confirmed?' of '+st.planned:'')+(st.complete?'':' · partial'); };
    var ch=function(c){ return c.total!=null?signed(c.total,'reps'):c.avg!=null?signed(c.avg)+' / min':null; };
    var html='<table class="fp-cmp"><tr><th></th><th>Previous<div class="tiny muted">'+esc(date?fmtDate(date):'your log')+'</div></th><th>Today</th><th></th></tr>'+
      row('Minutes',mins(prev),mins(today),null)+
      row(multi?'All':'Total',cell(prev),cell(today),multi&&!cmp.totals?null:ch(cmp));
    if(multi) cmp.byExercise.forEach(function(e){ html+=row(esc(e.exercise),cell(prev,e.prev),cell(today,e.today),e.prev.minutes&&e.today.minutes?ch(e):null); });
    html+='</table>';
    var notes=[];
    if(cmp.totals&&cmp.total!=null) notes.push('Change: '+signed(cmp.total,'reps')+' ('+signed(cmp.avg)+' per minute).');
    else {
      if(cmp.lengthDiffers) notes.push('Different length ('+(prev.planned||prev.confirmed)+' vs '+(today.planned||today.confirmed)+' minutes): totals are not compared, only the average per confirmed minute.');
      else if(cmp.partial) notes.push((today.complete?'The previous EMOM was':prev.complete?'Today is':'Both are')+' partial: totals are not compared, only the average per confirmed minute.');
      if(cmp.avg!=null) notes.push('Average per confirmed minute: '+signed(cmp.avg)+'.');
    }
    if(multi) notes.push('Each exercise is compared on its own.');
    return html+'<p class="tiny muted">'+esc(notes.join(' '))+'</p>';
  }
  function emomSummaryHtml(b,r,mode){
    if(!mode||b.kind!=='emom') return '';
    var prev=Program.previousEmom(progState(),{shape:Program.emomShape(b,r.variant),unit:Program.snapshotUnit(b),block:UI.prun.cursor},{pkg:getPkg()});
    var multi=Program.emomExercises(b,r.variant).length>1;
    if(mode==='before') return prev?'<div class="fp-box fp-emsum" data-emomprev><div class="fp-k">Previous EMOM · '+esc(prev.date?fmtDate(prev.date):'your log')+'</div>'+emomStatsLines(prev.stats,multi)+'</div>':'';
    var today=Program.emomStats(b,r,emomPlanned(b,r)); if(!today.confirmed) return '';
    return '<div class="fp-box fp-emsum" data-emomsum><div class="fp-k">'+(prev?'Today vs previous EMOM':'Today')+'</div>'+
      (prev?emomCompareHtml(today,prev.stats,prev.date):emomStatsLines(today,multi)+'<p class="tiny muted">No earlier comparable EMOM to compare with.</p>')+'</div>';
  }
  // The EMOM base: the bottom of the prescribed minutes and reps. A pyramid has
  // no fixed reps per minute, so it is logged minute by minute.
  function emomBase(b){
    if(b.kind!=='emom'||b.style==='pyramid'||!b.perMinute||b.perMinute.min==null) return null;
    return { minutes:(b.minutes&&b.minutes.min)||1, reps:b.perMinute.min };
  }
  function lastAmrap(wid){
    var pkg=getPkg(), w=pkg.workouts[wid];
    var same=Program.ofType(progState(),'workout_completed').filter(function(e){ var x=pkg.workouts[e.workoutId]; return x&&x.format==='amrap'&&x.phase===w.phase; });
    for(var k=same.length-1;k>=0;k--){ var bl=(same[k].result||[])[0]; if(bl&&!bl.skipped&&bl.rounds!=null) return bl.rounds; }
    return null;
  }
  // A weight is offered where the exercise is commonly loaded, where the athlete
  // added one, or where a set already has one.
  function loadShown(b,r){
    return !!(r.loadOn||Program.loadRelevant(blockName(b,r.variant))||b.load||(r.sets||[]).some(function(s){ return s.load; }));
  }
  function wireProgramRun(wrap,pkg,w,b,r){
    function rerender(){ saveRun(); renderProgramRun(); }
    // The load an empty set starts from: the set before it, else the planned load;
    // none when there is neither (a load is never invented).
    function loadBase(k){
      for(var j=k-1;j>=0;j--){ var l=r.sets[j].load; if(l) return l.value; }
      return b.load?b.load.value:null;
    }
    // A load is per set; sets still to come that were empty, or were following
    // this one, take the new value too.
    function setLoad(k,v){
      var was=r.sets[k].load?r.sets[k].load.value:null;
      r.sets[k].load=v==null?null:{value:v,unit:Program.LOAD_UNIT};
      for(var j=k+1;j<r.sets.length;j++){
        var s=r.sets[j]; if(s.done) continue;
        if(s.load==null||s.load.value===was) s.load=v==null?null:{value:v,unit:Program.LOAD_UNIT};
      }
      return v;
    }
    function paintLoads(){ r.sets.forEach(function(s,k){ var el=wrap.querySelector('[data-typed="s'+k+'W"]'); if(el&&el.tagName!=='INPUT') el.textContent=s.load?s.load.value:'—'; }); }
    function sideKey(side){ return side==='L'?'left':side==='R'?'right':'value'; }
    // An empty set starts from the set before it; the first from the bottom of the range.
    function setBase(k,key){
      for(var j=k-1;j>=0;j--){ var v=r.sets[j][key]; if(v!=null&&v!=='') return v; }
      return b.dose.min||0;
    }
    function adjust(attr,delta){
      var start=function(cur,dflt){ return (cur==null||cur==='')?dflt:Math.max(0,(+cur)+delta); };
      var m;
      if((m=attr.match(/^s(\d+)W$/))){ var cur=r.sets[+m[1]].load, lb=loadBase(+m[1]);
        setLoad(+m[1],cur==null?(lb==null?0:lb):Math.max(0,cur.value+delta*2.5)); }
      else if((m=attr.match(/^s(\d+)([LR])?$/))){ var s=r.sets[+m[1]], key=sideKey(m[2]); s[key]=start(s[key],setBase(+m[1],key)); if(UI.prun.edit) s.done=true; }   // in a correction, a set given a number is a set done
      else if((m=attr.match(/^m(\d+)$/))) r.minutes[+m[1]]=start(r.minutes[+m[1]],minuteBase(+m[1]));
      else if((m=attr.match(/^d(\d+)$/))){ var dk=+m[1], dv=minuteShown(b,r,dk); (r.drafts=r.drafts||{})[dk]=(dv==null||dv==='')?minuteBase(dk):Math.max(0,(+dv)+delta); }   // a suggestion, not a result
      else if((m=attr.match(/^c(\d+)$/))) r.items[+m[1]]=start(r.items[+m[1]],b.items[+m[1]].dose.min||0);
      else if(attr==='pm') r.plan.minutes=Math.max(1,r.plan.minutes+delta);
      else if((m=attr.match(/^pr(\d*)$/))) setTarget(+m[1]||0,function(v){ return Math.max(0,v+delta); });
      else if(attr==='rounds') r.rounds=start(r.rounds,0);
      else if(attr==='partial') r.partial=start(r.partial,0);
      rerender();
    }
    // A typed value; what stands afterwards is returned (a minute or the plan is never left empty).
    function assign(attr,v){
      var m;
      if((m=attr.match(/^s(\d+)W$/))) return setLoad(+m[1],v);
      if((m=attr.match(/^s(\d+)([LR])?$/))){ if(UI.prun.edit&&v!=null) r.sets[+m[1]].done=true; return r.sets[+m[1]][sideKey(m[2])]=v; }
      if((m=attr.match(/^m(\d+)$/))) return r.minutes[+m[1]]=v==null?r.minutes[+m[1]]:v;
      if((m=attr.match(/^d(\d+)$/))){ var dk=+m[1]; r.drafts=r.drafts||{}; if(v==null) delete r.drafts[dk]; else r.drafts[dk]=v; return minuteShown(b,r,dk); }
      if((m=attr.match(/^c(\d+)$/))) return r.items[+m[1]]=v;
      if(attr==='pm') return r.plan.minutes=v>=1?v:r.plan.minutes;
      if((m=attr.match(/^pr(\d*)$/))) return setTarget(+m[1]||0,function(old){ return v==null?old:v; });
      return r[attr]=v;
    }
    // One EMOM exercise's target (the j-th of its exercises); the others keep
    // theirs. The first one is also the plan's number, as before.
    function setTarget(j,f){
      var x=Program.emomExercises(b,r.variant)[j]; if(x==null) return null;
      var t=keepTargets(b,r), key=Program.exerciseKey(x);
      t[key]=f(emomTarget(b,r,x));
      if(j===0&&r.plan) r.plan.reps=t[key];
      return t[key];
    }
    // An empty minute starts from its exercise's target.
    function minuteBase(k){ var t=emomTargetAt(b,r,k); return t!=null?t:((b.perMinute&&b.perMinute.min)||1); }
    // A typed plan number shows on its Start button at once (no redraw while typing).
    function paintPlan(){ var btn=wrap.querySelector('[data-useplan]'); if(btn&&r.plan) btn.textContent='Without the timer: '+r.plan.minutes+' × '+Program.emomExercises(b,r.variant).map(function(x){ return emomTarget(b,r,x); }).join(' / '); }
    on('[data-inc]','click',function(e){ adjust(e.currentTarget.dataset.inc,1); },wrap);
    on('[data-dec]','click',function(e){ adjust(e.currentTarget.dataset.dec,-1); },wrap);
    // Tap the number to type it. No redraw here: the tap that closes the keyboard
    // may be on Done, and that button has to still be there.
    on('[data-typed]','click',function(e){
      var num=e.currentTarget, attr=num.dataset.typed, shown=num.textContent==='—'?'':num.textContent;
      // a weight takes decimals (7.5), typed with a dot or a comma
      var kg=/W$/.test(attr);
      var field=h(kg?'<input class="num" type="text" inputmode="decimal" value="'+esc(shown)+'">':'<input class="num" type="number" inputmode="numeric" min="0" value="'+esc(shown)+'">');
      var stood, confirmK=null;
      function typed(){
        var raw=field.value.replace(',','.').trim(), v=raw===''||isNaN(+raw)?null:Math.max(0,kg?Math.round(+raw*100)/100:Math.floor(+raw));
        stood=assign(attr,v); saveRun();
      }
      field.addEventListener('input',typed);
      // Enter in an EMOM minute's number not yet recorded is its Done (the clock is not touched)
      field.addEventListener('keydown',function(ev){ if(ev.key!=='Enter') return; var dm=attr.match(/^d(\d+)$/); if(dm&&!UI.prun.edit){ ev.preventDefault(); confirmK=+dm[1]; } field.blur(); });
      field.addEventListener('blur',function(){ typed(); num.textContent=stood==null?'—':stood; field.replaceWith(num); if(kg) paintLoads(); if(/^p[mr]\d*$/.test(attr)) paintPlan(); if(confirmK!=null){ var ck=confirmK; confirmK=null; confirmMinute(ck); } });
      num.replaceWith(field); field.focus(); field.select();
    },wrap);
    // (a correction keeps the athlete's usual choice for the next workouts as it is)
    on('[data-var]','click',function(e){ r.variant=e.currentTarget.dataset['var']; if(!UI.prun.edit) rememberVariant(b.easy,r.variant); rerender(); },wrap);
    on('[data-addload]','click',function(){ r.loadOn=true; rerender(); },wrap);
    // A set is recorded with Done (or by stopping its stopwatch); then the rest
    // timer starts, as always. No rest timer while correcting a saved workout.
    function markDone(k){
      var s=r.sets[k]; if(!s) return;
      // Done while the set's stopwatch runs is the same as Stop: the time measured is kept
      if(hold&&hold.cursor===UI.prun.cursor&&hold.set===k){ s[hold.side]=holdSecs(); if(Program.bilateral(b.dose)) measuredOf(k)[hold.side]=true; stopHold(); }
      if(s.load==null&&loadShown(b,r)){ var lb=loadBase(k); if(lb!=null) s.load={value:lb,unit:Program.LOAD_UNIT}; }
      if(Program.bilateral(b.dose)){ if(s.left==null) s.left=setBase(k,'left'); if(s.right==null) s.right=setBase(k,'right'); } else if(s.value==null) s.value=setBase(k,'value');
      s.done=true; if(UI.prun.rest) clearRunRest();   // a new set: the rest before it is over
      saveRun(); renderProgramRun();
      var more=r.sets.some(function(x){return !x.done;});
      if(more&&b.restSec&&!UI.prun.edit) runRest(b.restSec);
    }
    on('[data-setdone]','click',function(e){ markDone(+e.currentTarget.dataset.setdone); },wrap);
    // The hold's stopwatch: Start counts up from 0 (a rest timer still running
    // stops); Stop saves the seconds measured — past the target too, since the
    // actual hold is the result — and records the set. A set per arm or leg is
    // recorded once both sides were measured; the seconds can always be typed.
    on('[data-swstart]','click',function(e){
      var k=-1; for(var q=0;q<r.sets.length;q++) if(!r.sets[q].done){ k=q; break; }
      if(k<0) return;
      clearRunRest(); stopHold();
      hold={cursor:UI.prun.cursor,set:k,side:e.currentTarget.dataset.swstart,start:Date.now(),t:null};
      hold.t=setInterval(function(){ var el=document.querySelector('[data-swtime]'); if(el) el.textContent=swText(holdSecs()); },250);
      rerender();
    },wrap);
    on('[data-swstop]','click',function(){
      if(!hold) return;
      var k=hold.set, side=hold.side, secs=holdSecs(), s=r.sets[k];
      stopHold();
      if(!s||s.done){ rerender(); return; }
      s[side]=secs;
      if(Program.bilateral(b.dose)){ var m=measuredOf(k); m[side]=true; if(!(m.left&&m.right)){ rerender(); return; } }
      markDone(k);
    },wrap);
    // Correcting a saved workout: a set can be removed, or one added and recorded.
    on('[data-delset]','click',function(e){ r.sets.splice(+e.currentTarget.dataset.delset,1); rerender(); },wrap);
    on('[data-addset]','click',function(){ r.sets.push(Program.bilateral(b.dose)?{left:null,right:null,done:false}:{value:null,done:false}); rerender(); },wrap);
    on('[data-saveedit]','click',function(){ saveEditedWorkout(); },wrap);
    on('[data-emomall]','click',function(){ UI.emomAll=true; rerender(); },wrap);
    on('[data-emomnow]','click',function(){ UI.emomAll=false; rerender(); },wrap);
    // Without the timer: the planned minutes are listed, each with its own
    // exercise's target as a suggestion; none is recorded until its Done.
    on('[data-useplan]','click',function(){ keepTargets(b,r); for(var k=0;k<r.plan.minutes;k++) r.minutes.push(null); rerender(); },wrap);
    // a new minute row is empty: recorded by its Done (or, correcting a saved
    // workout, by the number given to it)
    on('[data-addmin]','click',function(){ r.minutes.push(null); rerender(); },wrap);
    // Done records the number shown as the minute's reps — that number exactly,
    // 0 included — and leaves the clock as it is.
    function confirmMinute(k){
      var v=minuteShown(b,r,k);
      if(v==null||v===''){ toast('Set the reps first.'); return; }
      while(r.minutes.length<k) r.minutes.push(null);
      r.minutes[k]=+v; if(r.drafts) delete r.drafts[k];
      saveRun(); renderProgramRun({keepScroll:true});
    }
    on('[data-mindone]','click',function(e){ confirmMinute(+e.currentTarget.dataset.mindone); },wrap);
    on('[data-delmin]','click',function(){ r.minutes.pop(); rerender(); },wrap);
    on('[data-roundrest]','click',function(){ runRest(b.restBetweenRoundsSec,'Rest between rounds'); },wrap);
    // EMOM / AMRAP clock: a helper only. It beeps each new minute (EMOM) and at
    // the end; what the athlete logs is what counts.
    // An EMOM's screen follows its clock: the countdown, then each new minute,
    // then the end redraw it (the minute, its exercise and its reps); in between
    // only the clock face changes.
    function paintClock(){
      var el=document.getElementById('fpclock'); if(!el||UI.screen!=='prun') return;
      if(b.kind==='emom'&&clock&&clock.block===UI.prun.cursor){
        var key=emomFinished(b,clock)?'end':clock.countdown>0?'cd':'m'+Math.floor(clock.elapsed/60);
        if(clock.painted!==key){
          emomReach(b,r); saveRun();
          var ae=document.activeElement, typing=ae&&ae.tagName==='INPUT'&&app.contains(ae);
          if(!typing){ clock.painted=key; renderProgramRun({keepScroll:true}); return; }   // while a number is being typed, the redraw waits for it
        }
      }
      el.innerHTML=clockHtml(b,r);
      var btn=el.querySelector('[data-clock]'); if(btn) btn.onclick=toggleClock;
    }
    function toggleClock(){
      if(clock&&clock.block===UI.prun.cursor) runClock(clock,!clock.running);
      else {
        stopClock(); clearRunRest();   // one timer at a time: a rest still running ends when the clock starts
        UI.emomAll=false;
        if(b.kind==='emom'&&!r.minutes.length&&!r.plan&&emomBase(b)) r.plan=emomBase(b);
        if(b.kind==='emom'&&emomBase(b)) keepTargets(b,r);
        // An EMOM starts with a 5-second countdown, once, before minute 1: a tick
        // on 5, 4, 3, 2 and 1, then the usual new-minute beep, and minute 1
        // begins at the EMOM's own 0:00. From then on the minutes run on as
        // before, with no countdown between them. (The AMRAP clock starts at once.)
        // Where it is is read from the time it has run (clockMs), so it is right
        // after the app was in the background; the cues of seconds that passed
        // while it was asleep are not played late, all at once.
        var lead=b.kind==='emom'?5000:0, total=b.kind==='amrap'?b.minutes*60:((b.minutes&&b.minutes.max)||0)*60;
        var c=clock={block:UI.prun.cursor,elapsed:0,running:true,t:null,countdown:lead/1000,ms:0,since:Date.now()};
        if(c.countdown&&settings().timer.countdown) playCountdownTick();
        c.tick=function(){
          if(clock!==c||!c.running) return;
          var t=clockMs(c), cd=t<lead?Math.ceil((lead-t)/1000):0, el=Math.max(0,Math.floor((t-lead)/1000));
          if(total) el=Math.min(el,total);
          var steps=(c.countdown-cd)+(el-c.elapsed); if(steps<=0) return;
          var late=steps>1, tm=settings().timer, wasCd=c.countdown>0;
          c.countdown=cd; c.elapsed=el;
          if(wasCd&&cd>0){ if(!late&&tm.countdown) playCountdownTick(); paintClock(); return; }
          if(wasCd&&!el){ if(!late&&tm.sound) playBeep(); if(!late&&tm.vibrate) vibrate([150]); paintClock(); return; }   // minute 1 begins
          // A tick on each of the last 3 seconds of every EMOM minute (and of
          // the AMRAP), like the rest timer, then the usual beep.
          var left=b.kind==='amrap'?total-el:60-(el%60);
          if(!late&&left>0&&left<=3&&(!total||el<total)&&tm.countdown) playCountdownTick();
          if(!late&&b.kind==='emom'&&el%60===0&&(!total||el<total)){ if(tm.sound) playBeep(); if(tm.vibrate) vibrate([150]); }
          if(total>0&&el>=total){ runClock(c,false); if(!late&&tm.sound) playBeep(); if(!late&&tm.vibrate) vibrate([100,50,100,50,200]); }
          paintClock();
        };
        c.t=setInterval(c.tick,250);
      }
      paintClock();
    }
    paintClock();
    on('[data-prev]','click',function(){ clearRunRest(); stopClock(); stopHold(); UI.emomAll=false; UI.prun.cursor--; rerender(); },wrap);
    on('[data-next]','click',function(){
      var run=UI.prun, reach=run.reach!=null?run.reach:run.cursor;
      var rest=!run.edit&&run.cursor+1>reach&&somethingRecorded(b,r);   // onward to an exercise not reached before, from one with something recorded
      clearRunRest(); stopClock(); stopHold(); UI.emomAll=false; run.cursor++;
      if(!run.edit) run.reach=Math.max(reach,run.cursor);
      if(rest) betweenRest(run);
      rerender();
    },wrap);
    on('[data-skip]','click',function(){ stopHold(); if(clock&&clock.block===UI.prun.cursor) stopClock(); r.skipped=!r.skipped; rerender(); },wrap);
    on('[data-exitrun]','click',function(){
      if(UI.prun.edit) return cancelEditedWorkout();
      clearRunRest(); stopClock(); stopHold(); saveRun(); UI.prun=null; setScreen('path');
    },wrap);
    on('[data-finishrun]','click',function(){ finishProgramRun(); },wrap);
  }
  // Finishing with planned sets not recorded asks first, and assumes nothing:
  // "Finish anyway" saves exactly what was recorded (a set left open is not a
  // result), and the workout can be corrected later from History.
  function unrecordedLines(w,run){
    var out=[];
    w.blocks.forEach(function(b,i){
      var r=run.blocks[i]||{}, name=blockName(b,r.variant);
      if(r.skipped){ out.push([name,'skipped']); return; }
      if(b.kind==='exercise'){
        var sets=r.sets||[], done=sets.filter(function(s){ return s.done; }).length;
        if(done<sets.length) out.push([name,done+' of '+sets.length+' '+(b.setsLabel||'sets')+' recorded']);
      } else if(b.kind==='emom'){
        var n=(r.minutes||[]).filter(function(v){ return v!=null&&v!==''; }).length, need=b.minutes&&b.minutes.min;
        if(!n) out.push([name,'no minutes recorded']); else if(need&&n<need) out.push([name,n+' of '+need+' minutes recorded']);
      } else if(Program.blockOutcome(b,r)==='not-done') out.push([name,'no result']);
    });
    return out;
  }
  function finishProgramRun(){
    var pkg=getPkg(), run=UI.prun, w=pkg.workouts[run.workoutId];
    // The EMOM / AMRAP clock waits while the question is open, so nothing is
    // logged behind it; going back to the workout lets it run on.
    var held=clock&&clock.running?clock:null;
    if(held){ runClock(held,false); renderProgramRun({keepScroll:true}); }
    var lines=unrecordedLines(w,run);
    if(!lines.length) return saveProgramRun();
    var resume=function(){ if(held&&clock===held&&UI.prun===run){ runClock(held,true); renderProgramRun({keepScroll:true}); } };
    showSheet('<div class="grip"></div><h2>Some planned sets have not been recorded.</h2>'+
      '<div class="fp-box fp-unrec">'+lines.map(function(l){ return '<div class="fp-li">'+esc(l[0])+'<span>'+esc(l[1])+'</span></div>'; }).join('')+'</div>'+
      '<p class="small muted">Finish Anyway saves exactly what you recorded: nothing is filled in for you. You can correct the workout later from History.</p>'+
      '<button class="btn primary" data-finishback>Return to Workout</button><button class="btn ghost" data-finishanyway>Finish Anyway</button>',function(sheet){
      on('[data-finishback]','click',function(){ closeSheet(); resume(); },sheet);
      on('[data-finishanyway]','click',function(){ closeSheet(); saveProgramRun(); },sheet);
    },resume);
  }
  function saveProgramRun(){
    var pkg=getPkg(), run=UI.prun, w=pkg.workouts[run.workoutId];
    stopTimer(); stopClock(); stopHold();
    var s=progAdd(Program.completionEvent(pkg,run.workoutId,run));
    UI.prun=null; Store.del(RUN_KEY);
    UI.psummaryEdited=null;
    UI.psummary=s.events[s.events.length-1]; setScreen('psummary'); // the stored record, with its id
    sheetQueue([{add:Program.sheetRows(pkg,UI.psummary)}]);
  }

  // ---- correcting a saved workout ---------------------------------------------
  // The record is corrected in place (a 'workout_edited' event, program.js): same
  // workout, same date, its prescription untouched. The draft is the record's
  // results, set by set, in the workout screen.
  function editBlocks(w,ev){
    return w.blocks.map(function(b,i){
      var r=JSON.parse(JSON.stringify((ev.result||[])[i]||{variant:'easy',skipped:true,note:''}));
      if(!r.variant) r.variant='easy';
      if(b.kind==='exercise'){
        if(!Array.isArray(r.sets)){ r.sets=[]; for(var q=0;q<(b.sets||1);q++) r.sets.push(Program.bilateral(b.dose)?{left:null,right:null,done:false}:{value:null,done:false}); }
        r.sets.forEach(function(s){ if(s.done===undefined) s.done=true; });   // a set from the athlete's own log stands as recorded
      }
      if(b.kind==='emom'&&!Array.isArray(r.minutes)) r.minutes=[];
      if(b.kind==='circuit'&&!Array.isArray(r.items)) r.items=b.items.map(function(){ return null; });
      return r;
    });
  }
  function draftText(blocks){ return JSON.stringify(blocks,function(k,v){ return k==='_k'?undefined:v; }); }
  function startEditWorkout(ev,back){
    var pkg=getPkg(), w=pkg&&pkg.workouts[ev.workoutId]; if(!w||!ev.result) return;
    stopTimer(); stopClock(); stopHold(); closeSheet();
    var blocks=editBlocks(w,ev), orig=draftText(blocks);
    blocks.forEach(function(r){ (r.sets||[]).forEach(function(s,k){ s._k=k; }); });   // each set's place in the saved record
    UI.prun={ edit:{ eventId:ev.id, orig:orig, date:ev.dateUnknown?'your log':fmtDate(ev.finishedAt||ev.at), back:back }, workoutId:ev.workoutId, cursor:0, blocks:blocks };
    UI.emomAll=false; UI.screen='prun'; renderProgramRun();
  }
  function cancelEditedWorkout(){
    var run=UI.prun;
    if(draftText(run.blocks)!==run.edit.orig&&!confirm('Discard your changes to this workout?')) return;
    UI.prun=null; run.edit.back();
  }
  function saveEditedWorkout(){
    var run=UI.prun, pkg=getPkg(), st=progState(), back=run.edit.back;
    var cur=Program.ofType(st,'workout_completed').filter(function(e){ return e.id===run.edit.eventId; })[0];
    if(!cur){ UI.prun=null; toast('That workout is no longer in your history.'); return setScreen('path'); }
    if(draftText(run.blocks)===run.edit.orig){ UI.prun=null; toast('No changes.'); return back(); }
    var ev=Program.editEvent(st,cur.id,run.blocks);
    if(ev.voids.length){
      var doms=Program.trainingEvidence(st).filter(function(x){ return Program.evidenceCounts(x)&&ev.voids.indexOf(x.eventId)>=0; }).map(function(x){ return domainOf(x.test).id; });
      if(!confirm('A set you confirmed'+(doms.length?' for '+doms.join(', '):'')+' is no longer the same set after this change, so that confirmation stops counting. You can confirm the set again afterwards.\n\nSave the changes?')) return;
    }
    progAdd(ev); checkFoundationPass();
    var upd=Program.ofType(progState(),'workout_completed').filter(function(e){ return e.id===cur.id; })[0];
    if(cur.source==='app') sheetQueue([{del:cur.id},{add:Program.sheetRows(pkg,upd)}]);   // the sheet's rows of it are replaced
    UI.prun=null; UI.psummary=upd; UI.psummaryEdited={back:back}; setScreen('psummary');
  }
  function resultVals(b,r){ return Program.resultVals(b,r); }
  // What a workout record holds, block by block: the exercise done, every set
  // or minute as logged, and the athlete's own note.
  function resultLines(w,ev){
    var sum=Program.summaryOf(getPkg(),ev);   // outcomes read from the record's own results
    return w.blocks.map(function(b,i){
      var r=(ev.result||[])[i]||{}, o=sum&&sum.blocks[i]?sum.blocks[i].outcome:'';
      return '<div class="fp-sumrow '+o+'"><span>'+esc(blockName(b,r.variant))+'</span><span>'+esc(r.skipped?'skipped':resultVals(b,r)||'—')+' '+outcomeChip(o)+'</span></div>'+
        (r.note?'<div class="fp-note small muted">'+esc(r.note)+'</div>':'');
    }).join('');
  }
  function historySheet(id){
    var pkg=getPkg(), ev=Program.ofType(progState(),'workout_completed').filter(function(e){ return e.id===id; })[0]; if(!pkg||!ev) return;
    var w=pkg.workouts[ev.workoutId];
    showSheet('<div class="grip"></div><div class="fp-k">'+esc(ev.source==='imported'?'From your log':ev.dateUnknown?'':fmtDate(ev.finishedAt||ev.at))+'</div><h2>'+esc('Phase '+w.phase+' · Week '+w.week+' · '+(w.optional?'Legs':shortTitle(w)))+'</h2>'+
      (ev.source==='reported'?'<p class="small muted">Reported before this app — no set data.</p>':'<div class="fp-box">'+resultLines(w,ev)+'</div>')+
      (ev.note?'<p class="small muted">'+esc(ev.note)+'</p>':'')+(ev.editedAt?'<p class="tiny muted">Edited '+esc(fmtDate(ev.editedAt))+'</p>':'')+
      (ev.source!=='reported'&&ev.result?'<button class="btn ghost" data-histedit>Edit workout</button>':'')+'<button class="btn ghost" data-close>Close</button>'+
      '<button class="btn danger fp-histdel" data-histdel>Delete this workout</button>',function(sheet){
      on('[data-close]','click',closeSheet,sheet);
      on('[data-histedit]','click',function(){ var from=UI.screen; startEditWorkout(ev,function(){ setScreen(from); }); },sheet);
      on('[data-histdel]','click',function(){ deleteProgramWorkout(ev,function(){ closeSheet(); refreshHistoryScreen(); }); },sheet);
    });
  }
  // What a deletion changes differs by record: another record of the same workout
  // keeps it done, and a confirmed set stops counting with its workout. A
  // "reported, no set data" mark is not a record of its own once real results
  // exist (History hides it), so it goes with them.
  function deleteProgramWorkout(ev,after){
    var st=progState(), rest=Program.completions(st,ev.workoutId).filter(function(e){ return e.id!==ev.id; });
    var marks=ev.source==='reported'?[]:rest.filter(function(e){ return e.source==='reported'; });
    var others=rest.length-marks.length;
    var counted=Program.trainingEvidence(st).filter(function(r){ return Program.evidenceCounts(r)&&r.workoutEventId===ev.id; }).map(function(r){ return domainOf(r.test).id; });
    if(!confirm('Delete this workout from your history? This cannot be undone.\n\n'+
      (others?'The workout stays done on the Path: another record of it remains.':'It goes back to not done on the Path.')+
      (counted.length?'\nThe set it gave for '+counted.join(', ')+' stops counting.':''))) return;
    marks.concat([ev]).forEach(function(e){ progAdd({type:'workout_deleted',workoutEventId:e.id}); });
    sheetQueue([{del:ev.id}]);
    toast('Workout deleted.'); after();
  }
  // Each EMOM of a saved workout beside the previous comparable one (older than it).
  function savedEmomHtml(pkg,ev){
    var st=progState(), pre=ev.prescription; if(!pre||!Array.isArray(ev.result)) return '';
    return pre.blocks.map(function(pb,i){
      var r=ev.result[i]; if(pb.kind!=='emom'||!r||r.skipped) return '';
      var today=Program.emomStats(pb,r); if(!today.confirmed) return '';
      var prev=Program.previousEmom(st,{shape:Program.emomShape(pb,r.variant),unit:pb.unit!==undefined?pb.unit:(pkg.workouts[ev.workoutId]?Program.snapshotUnit(pkg.workouts[ev.workoutId].blocks[i]):null),block:i},{pkg:pkg,exclude:ev.id,before:ev.finishedAt||ev.date||null});
      var name=esc(Program.blockName(pb,r.variant||'easy'));
      return '<div class="fp-box fp-emsum" data-emomsum><div class="fp-k">'+name+' · '+(prev?'today vs previous EMOM':'EMOM today')+'</div>'+
        (prev?emomCompareHtml(today,prev.stats,prev.date):emomStatsLines(today,Program.emomExercises(pb,r.variant||'easy').length>1)+'<p class="tiny muted">No earlier comparable EMOM to compare with.</p>')+'</div>';
    }).join('');
  }
  function renderProgramSummary(){
    var pkg=getPkg(), ev=UI.psummary; if(!ev){ return setScreen('path'); }
    var w=pkg.workouts[ev.workoutId];
    var lines=resultLines(w,ev);
    var st=progState(), v=Program.pathView(pkg,st);
    // Sets of this workout that can stand in for a Foundation Exit test, and the
    // answers already given for it.
    var cands=Program.trainingCandidates(st,{workoutEventId:ev.id,tests:Program.evidenceWanted(st)});
    var answers=Program.ofType(st,'evidence_confirmed').filter(function(c){ return c.workoutEventId===ev.id; });
    var edited=UI.psummaryEdited;
    var html='<div class="fp-wh" style="text-align:center;padding-top:18px"><div class="fp-k">'+(edited?'Workout updated':'Workout saved')+'</div><h1>'+esc(w.optional?'Legs':shortTitle(w))+'</h1><div class="small muted">Phase '+w.phase+' · Week '+w.week+'</div></div>'+
      '<div class="fp-box">'+lines+'</div>'+savedEmomHtml(pkg,ev)+
      (Program.summaryOf(pkg,ev).below?'<p class="small muted">Results below the prescription are kept exactly as logged. Nothing is reset, and the program carries on as written.</p>':'')+
      (cands.length||answers.length?'<div class="fp-box fp-evbox"><div class="fp-k">Foundation Exit</div>'+answers.map(function(c){ return answerHtml(st,c); }).join('')+cands.map(function(c,k){ return candHtml(c,k,false); }).join('')+'</div>':'')+
      '<p class="small"><b>Next on your path:</b> '+esc(v.current?nodeLabel(pkg,v.current):'—')+'</p>'+
      '<button class="btn primary" data-backpath>'+(edited?'Done':'Back to the Path')+'</button>';
    app.innerHTML=''; var wrap=h('<div class="scr">'+html+'</div>'); app.appendChild(wrap); window.scrollTo(0,0);
    on('[data-backpath]','click',function(){ UI.psummary=null; UI.psummaryEdited=null; if(edited&&edited.back) edited.back(); else setScreen('path'); },wrap);
    on('[data-evset]','click',function(e){ confirmSetSheet(cands[+e.currentTarget.dataset.evset],renderProgramSummary); },wrap);
  }

  // ---- Max Test (a benchmark: recorded, never pass/fail) ---------------------
  function renderMaxTest(nodeId){
    UI.screen='pmaxtest'; UI.pmt=UI.pmt&&UI.pmt.nodeId===nodeId?UI.pmt:{nodeId:nodeId,results:{}};
    var pkg=getPkg(), mt=pkg.maxTest, st=progState(), hist=Program.maxTestHistory(st);
    function lastOf(fam){ for(var k=hist.length-1;k>=0;k--){ var r=(hist[k].results||[]).filter(function(x){return x.family===fam&&!x.notTested;})[0]; if(r) return r.variant+' · '+r.value+' '+(r.unit||'')+' · '+fmtDate(hist[k].date||hist[k].at); } return null; }
    var html='<div class="wk-top"><div class="between"><button class="link" data-backpath>&lsaquo; Path</button><b>Max Test</b><span style="width:50px"></span></div></div>'+
      '<div class="fp-src">From the program</div><p class="small">Five tests in this order: hang, pull, push-up, dip, plank. Pick the variation that fits you today, rest at least two minutes between tests, and write down what you managed. There is no pass mark — it measures where you are.</p>'+
      '<div id="rest"></div><button class="btn ghost" data-mtrest>Rest 2:00</button>';
    mt.families.forEach(function(f){
      var r=UI.pmt.results[f.id]||{family:f.id,variant:f.variants[f.variants.length-1],unit:f.unit,valid:false,notTested:false};
      UI.pmt.results[f.id]=r;
      var last=lastOf(f.id);
      html+='<div class="fp-box fp-mt" data-fam="'+f.id+'"><div class="between"><b>'+esc(f.label)+'</b><label class="small"><input type="checkbox" data-nt '+(r.notTested?'checked':'')+'> not tested</label></div>'+
        (last?'<div class="tiny muted">Last: '+esc(last)+'</div>':'')+
        '<select data-variant class="input">'+f.variants.map(function(v){return '<option'+(v===r.variant?' selected':'')+'>'+esc(v)+'</option>';}).join('')+'<option value="__own"'+(r.variant==='__own'?' selected':'')+'>My own variation…</option></select>'+
        (r.variant==='__own'?'<input class="input" data-own placeholder="Which variation?" value="'+esc(r.own||'')+'">':'')+
        (f.id==='pull'?'<div class="fp-opts"><select data-grip class="input"><option value="">Grip…</option><option value="overhand"'+(r.grip==='overhand'?' selected':'')+'>Overhand</option><option value="underhand"'+(r.grip==='underhand'?' selected':'')+'>Underhand</option><option value="neutral"'+(r.grip==='neutral'?' selected':'')+'>Neutral</option></select><label class="small"><input type="checkbox" data-assist '+(r.assisted?'checked':'')+'> with assistance (band etc.)</label></div>':'')+
        (f.id==='hang'?'<div class="fp-opts"><select data-grip class="input"><option value="">Grip…</option><option value="overhand"'+(r.grip==='overhand'?' selected':'')+'>Two hands, overhand</option><option value="other"'+(r.grip==='other'?' selected':'')+'>Other</option></select></div>':'')+
        (f.id==='dip'?'<div class="fp-opts"><select data-app class="input"><option value="">Where…</option><option value="parallel-bars"'+(r.apparatus==='parallel-bars'?' selected':'')+'>Parallel dip bars</option><option value="two-chairs"'+(r.apparatus==='two-chairs'?' selected':'')+'>Two chairs</option><option value="other"'+(r.apparatus==='other'?' selected':'')+'>Other</option></select></div>':'')+
        (f.id==='plank'?'<div class="fp-opts"><select data-form class="input"><option value="">Plank form…</option><option value="forearm"'+(r.plankForm==='forearm'?' selected':'')+'>On the forearms</option><option value="straight-arm"'+(r.plankForm==='straight-arm'?' selected':'')+'>On straight arms</option></select></div>':'')+
        '<div class="fp-set"><span class="fp-sn">'+(f.unit==='sec'?'Seconds':'Reps')+'</span><input class="input fp-num" type="number" inputmode="numeric" min="0" data-val value="'+(r.value==null?'':r.value)+'"></div>'+
        '<label class="small fp-valid"><input type="checkbox" data-valid '+(r.valid?'checked':'')+'> Every counted '+(f.unit==='sec'?'second held the position':'rep had full range and control (no swing or kip)')+'</label>'+
        '</div>';
    });
    html+='<button class="btn primary" data-mtsave>Save Max Test</button>';
    if(hist.length) html+='<div class="fp-box"><div class="fp-k">Earlier Max Tests</div>'+hist.map(function(e){ return '<div class="fp-li"><span>'+esc(fmtDate(e.date||e.at))+'</span><span>'+(e.results||[]).filter(function(x){return !x.notTested;}).map(function(x){return esc(x.family)+' '+esc(x.value);}).join(' · ')+'</span></div>'; }).join('')+'</div>';
    var wrap=shell(html,'path');
    on('[data-backpath]','click',function(){ setScreen('path'); },wrap);
    on('[data-mtrest]','click',function(){ startRest(120,{label:'Rest before the next test'}); },wrap);
    wrap.querySelectorAll('[data-fam]').forEach(function(box){
      var r=UI.pmt.results[box.dataset.fam];
      function bind(sel,ev,fn){ var el=box.querySelector(sel); if(el) el.addEventListener(ev,fn); }
      bind('[data-variant]','change',function(e){ r.variant=e.target.value; renderMaxTest(nodeId); });
      bind('[data-own]','input',function(e){ r.own=e.target.value; });
      bind('[data-grip]','change',function(e){ r.grip=e.target.value||null; });
      bind('[data-assist]','change',function(e){ r.assisted=e.target.checked; });
      bind('[data-app]','change',function(e){ r.apparatus=e.target.value||null; });
      bind('[data-form]','change',function(e){ r.plankForm=e.target.value||null; });
      bind('[data-val]','input',function(e){ r.value=e.target.value===''?null:+e.target.value; });
      bind('[data-valid]','change',function(e){ r.valid=e.target.checked; });
      bind('[data-nt]','change',function(e){ r.notTested=e.target.checked; });
    });
    on('[data-mtsave]','click',function(){
      var results=mt.families.map(function(f){ var r=Object.assign({},UI.pmt.results[f.id]); if(r.variant==='__own'){ r.variant=r.own||'Own variation'; r.custom=true; } delete r.own; return r; });
      if(!results.some(function(r){ return !r.notTested&&r.value!=null; })){ toast('Enter at least one result, or mark the tests you skipped.'); return; }
      progAdd({type:'maxtest_recorded',nodeId:nodeId,date:new Date().toISOString(),results:results});
      UI.pmt=null;
      var passed=checkFoundationPass();
      toast('Max Test saved.');
      if(passed) return renderAcademyUnlock();
      setScreen('path');
    },wrap);
  }
  function maxTestSheet(pkg,st,n){
    var rec=Program.ofType(st,'maxtest_recorded').filter(function(e){return e.nodeId===n.id;}).pop();
    var body=rec?(rec.results||[]).map(function(r){ return '<div class="dd-kv"><span>'+esc(r.family)+' · '+esc(r.variant)+'</span><b>'+(r.notTested?'not tested':esc(r.value)+' '+esc(r.unit||''))+'</b></div>'; }).join('')+
      '<p class="small muted">Recorded '+esc(fmtDate(rec.date||rec.at))+'. A benchmark only: it does not pass or fail a phase.</p>':
      '<p class="small">'+(n.status==='placed'?'Placed past.':'At the end of this phase.')+' "Take 2-3 days of rest after your last workout" before the test (program text).</p>';
    showSheet('<div class="grip"></div><div class="fp-src">From the program</div><h2>'+esc(nodeLabel(pkg,n))+'</h2>'+body+'<button class="btn ghost" data-close>Close</button>',function(sheet){ on('[data-close]','click',closeSheet,sheet); });
  }

  // ---- a normal workout set as Foundation evidence (SPC Stage 5A §3.1) --------
  // program.js decides what could count and whether it does; this asks the
  // athlete, for one set, what the record cannot show.
  var CONFIRM_FIELDS={
    pullup:[{k:'grip',label:'Grip',opts:[['overhand','Overhand · palms away'],['underhand','Underhand (chin-up grip)'],['neutral','Neutral · palms facing'],['mixed','Mixed']]},
      {k:'assistance',label:'Help',opts:[['none','None'],['band','A band'],['feet','Feet, a jump or a partner']]}],
    pushup:[{k:'form',label:'Position',opts:[['toes','On the toes, hands on the floor'],['knees','On the knees'],['incline','Hands raised (incline)']]}],
    pbdip:[{k:'apparatus',label:'Where',opts:[['parallel-bars','Stable parallel dip bars'],['two-chairs','Two chairs'],['straight-bar','A straight bar'],['rings','Rings'],['other','Somewhere else']]},
      {k:'assistance',label:'Help',opts:[['none','None'],['band','A band'],['feet','Feet on the floor or a box']]}]
  };
  function domainOf(test){ return Program.FOUNDATION.filter(function(d){ return d.test===test; })[0]; }
  function setLabel(s){ return s.minute?'minute '+s.minute:'set '+(s.index+1); }
  function workoutLabel(id){ var w=getPkg().workouts[id]; return w?'Phase '+w.phase+' · Week '+w.week+' · '+(w.optional?'Legs':shortTitle(w)):id; }
  function evidenceSource(ev){ return ev.source==='max-test'?'Max Test':ev.source==='workout'?'workout · '+ev.exercise+', '+setLabel(ev)+' · '+workoutLabel(ev.workoutId):'test'; }
  function candHtml(c,k,withWorkout){
    var d=domainOf(c.test);
    return '<div class="fp-cand"><div><b>'+esc(c.exercise)+' · '+c.value+' reps</b><div class="small muted">'+esc(setLabel(c))+(withWorkout?' · '+esc(workoutLabel(c.workoutId))+' · '+esc(fmtDate(c.date)):'')+'</div>'+
      '<div class="small">Can count for '+d.id+' ('+esc(d.pass)+') if it met that standard.</div></div><button class="btn ghost sm" data-evset="'+k+'">Check</button></div>';
  }
  function answerHtml(st,c){
    var ev=Program.trainingEvidence(st).filter(function(r){ return r.eventId===c.id; })[0], d=domainOf(c.test);
    var w=Program.ofType(st,'workout_completed').filter(function(e){ return e.id===c.workoutEventId; })[0];
    var s=Program.performedSets(w).filter(function(x){ return x.block===c.block&&x.index===c.index; })[0];
    var what=s?esc(s.exercise)+' · '+s.value+' reps · '+esc(setLabel(s)):'';
    var ok=Program.evidenceCounts(ev);
    return '<div class="fp-ans '+(ok?'ok':'')+'">'+what+'<div class="small">'+(ok?'✓ Counts for '+d.id:ev&&ev.valid?'Not counted: below the '+d.id+' standard ('+d.pass+')':ev?'Not counted: not every condition was confirmed':'Not counted: not the same test as '+d.id)+'</div></div>';
  }
  function confirmSetSheet(c,after){
    var T=Program.TESTS[c.test], d=domainOf(c.test);
    var checks=T.validity.concat(['All '+c.value+' reps were consecutive, in this one '+(c.minute?'minute':'set')]);
    var body='<div class="grip"></div><div class="fp-src spc">Skill Progression Coach · Foundation Exit</div><h2>Count this set?</h2>'+
      '<p class="small"><b>'+esc(c.exercise)+' · '+c.value+' reps</b> · '+esc(setLabel(c))+' · '+esc(workoutLabel(c.workoutId))+' · '+esc(fmtDate(c.date))+'</p>'+
      '<p class="small">'+d.id+' needs '+esc(d.pass)+': '+esc(T.test)+'.</p>'+
      CONFIRM_FIELDS[c.test].map(function(f){ return '<div class="fp-set"><span class="fp-sn">'+esc(f.label)+'</span><select class="input fp-cf" data-cf="'+f.k+'"><option value="">Choose…</option>'+f.opts.map(function(o){ return '<option value="'+o[0]+'">'+esc(o[1])+'</option>'; }).join('')+'</select></div>'; }).join('')+
      '<div class="fp-k" style="margin-top:10px">Every counted rep needs all of these</div>'+
      checks.map(function(v,k){ return '<label class="small fp-valid"><input type="checkbox" data-vchk="'+k+'"> '+esc(v)+'</label>'; }).join('')+
      '<select class="input" data-assessor><option value="self">Self-recorded</option><option value="video">On video</option><option value="witnessed">Witnessed</option></select>'+
      '<p class="tiny muted">It counts only if all of this is true. Either way, the workout stays exactly as you logged it.</p>'+
      '<button class="btn primary" data-evsave>Save</button><button class="btn ghost" data-close>Cancel</button>';
    showSheet(body,function(sheet){
      on('[data-close]','click',closeSheet,sheet);
      on('[data-evsave]','click',function(){
        var ans={}; sheet.querySelectorAll('[data-cf]').forEach(function(el){ ans[el.dataset.cf]=el.value||null; });
        if(Object.keys(ans).some(function(k){ return !ans[k]; })){ toast('Answer every question first.'); return; }
        var ticks=[].slice.call(sheet.querySelectorAll('[data-vchk]')).map(function(x){ return x.checked; });
        var need=Program.CONFIRM_NEEDS[c.test], same=Object.keys(need).every(function(k){ return ans[k]===need[k]; });
        progAdd(Object.assign({type:'evidence_confirmed',workoutEventId:c.workoutEventId,block:c.block,index:c.index,test:c.test,
          checks:ticks,valid:ticks.every(Boolean),assessor:sheet.querySelector('[data-assessor]').value,date:new Date().toISOString()},ans));
        closeSheet();
        toast(!same?'Saved — not counted: that is a different test from '+d.id+'.':!ticks.every(Boolean)?'Saved — not counted, because not every condition was ticked.':'Counted for '+d.id+'.');
        if(checkFoundationPass()) return renderAcademyUnlock();
        after();
      },sheet);
    });
  }

  // ---- Foundation Exit (SPC Stage 5A, Calibration v1) ------------------------
  function renderFoundationExit(){
    UI.screen='pexit';
    var st=progState(), fs=Program.foundationStatus(st);
    var stTxt={pass:'Passed','stale':'Older than 45 days','not-yet':'Not yet','no-evidence':'No result yet'};
    // Unanswered workout sets from the evidence window, offered where they could still count.
    var cands=fs.passed?[]:Program.trainingCandidates(st,{maxAgeDays:Program.EXIT_EVIDENCE_DAYS}), shown=[];
    var html='<div class="wk-top"><div class="between"><button class="link" data-backpath>&lsaquo; Path</button><b>Foundation Exit</b><span style="width:50px"></span></div></div>'+
      '<div class="fp-src spc">Skill Progression Coach standard · v1</div>'+
      (fs.passed?'<div class="fp-done-note">✓ Passed on '+esc(fmtDate(fs.passedAt))+' · the Academy is open</div>':
        '<p class="small">All six must pass to open the Academy. A result counts when it is exactly the test described and was done in the last '+Program.EXIT_EVIDENCE_DAYS+' days: a test you record here, a Max Test of the very same test, or a set from a normal workout that you confirm met the standard. Only what is missing needs a test.</p>')+
      '<details class="fp-qa"><summary>What makes a rep count (F7)</summary><div>'+esc(Program.F7)+'</div></details>';
    fs.domains.forEach(function(d){
      var ev=d.evidence, evTxt='';
      if(ev){ var vv=d.test==='legs'?('squats '+ev.values.squats+', lunges R '+ev.values.lungeR+' / L '+ev.values.lungeL):(ev.values.value+' '+Program.TESTS[d.test].unit); evTxt=esc(vv)+' · '+esc(fmtDate(ev.date))+' · '+esc(evidenceSource(ev)); }
      var open=!fs.passed&&d.status!=='pass';
      var mine=open?cands.filter(function(c){ return c.test===d.test; }):[];
      html+='<div class="fp-box fp-dom '+d.status+'"><div class="between"><div><div class="fp-k">'+d.id+' · '+esc(d.label)+'</div><b>'+esc(d.pass)+'</b></div><span class="fp-chip '+(d.status==='pass'?'ok':d.status==='not-yet'?'below':'')+'">'+esc(stTxt[d.status])+'</span></div>'+
        (evTxt?'<div class="small muted">'+evTxt+'</div>':'')+
        mine.map(function(c){ return candHtml(c,shown.push(c)-1,true); }).join('')+
        (open?'<button class="btn ghost sm" data-rectest="'+d.test+'">Record a test</button>':'')+'</div>';
    });
    var wrap=shell(html,'path');
    on('[data-backpath]','click',function(){ setScreen('path'); },wrap);
    on('[data-rectest]','click',function(e){ recordTestSheet(e.currentTarget.dataset.rectest,null); },wrap);
    on('[data-evset]','click',function(e){ confirmSetSheet(shown[+e.currentTarget.dataset.evset],renderFoundationExit); },wrap);
  }
  // One form for every SPC test (Foundation Exit domains, Ring Muscle-Up entry).
  function recordTestSheet(test,purpose){
    var T=Program.TESTS[test], legs=test==='legs';
    var body='<div class="grip"></div><div class="fp-src spc">Skill Progression Coach test</div><h2>'+esc(T.label)+'</h2><p class="small">'+esc(T.test)+'</p>'+
      '<div class="fp-k">Every counted '+(T.unit==='sec'?'second':'rep')+' needs all of these</div>'+
      T.validity.map(function(v,k){ return '<label class="small fp-valid"><input type="checkbox" data-vchk="'+k+'"> '+esc(v)+'</label>'; }).join('')+
      (legs?'<div class="fp-set"><span class="fp-sn">Squats</span><input class="input fp-num" type="number" min="0" data-tv="squats"></div><div class="fp-set"><span class="fp-sn">Reverse lunges · right</span><input class="input fp-num" type="number" min="0" data-tv="lungeR"></div><div class="fp-set"><span class="fp-sn">Reverse lunges · left</span><input class="input fp-num" type="number" min="0" data-tv="lungeL"></div>':
        '<div class="fp-set"><span class="fp-sn">'+(T.unit==='sec'?'Valid seconds':'Valid consecutive reps')+'</span><input class="input fp-num" type="number" min="0" data-tv="value"></div>')+
      '<select class="input" data-assessor><option value="self">Self-recorded</option><option value="video">On video</option><option value="witnessed">Witnessed</option></select>'+
      '<p class="tiny muted">Pain or unsafe movement: stop the test. Only valid reps and seconds are entered.</p>'+
      '<button class="btn primary" data-savetest>Save result</button><button class="btn ghost" data-close>Cancel</button>';
    showSheet(body,function(sheet){
      on('[data-close]','click',closeSheet,sheet);
      on('[data-savetest]','click',function(){
        var values={}; sheet.querySelectorAll('[data-tv]').forEach(function(el){ values[el.dataset.tv]=el.value===''?null:+el.value; });
        if(Object.keys(values).some(function(k){return values[k]==null;})){ toast('Enter every value.'); return; }
        var valid=[].slice.call(sheet.querySelectorAll('[data-vchk]')).every(function(c){return c.checked;});
        progAdd({type:'exit_test_recorded',test:test,values:values,valid:valid,assessor:sheet.querySelector('[data-assessor]').value,date:new Date().toISOString(),purpose:purpose||'foundation-exit'});
        closeSheet();
        if(!valid) toast('Saved — not counted, because not every condition was ticked.'); else toast('Result saved.');
        if(checkFoundationPass()) return renderAcademyUnlock();
        if(UI.screen==='academy') renderAcademy(); else renderFoundationExit();
      },sheet);
    });
  }
  function renderAcademyUnlock(){
    UI.screen='punlock';
    app.innerHTML='';
    var wrap=h('<div class="scr fp-unlock"><div class="fp-k">Foundation Exit passed</div><h1>The Academy is open</h1><p class="muted">You have built the foundation. Now choose where to specialize.</p><button class="btn primary" data-goacademy>Enter the Academy</button></div>');
    app.appendChild(wrap);
    on('[data-goacademy]','click',function(){ setScreen('academy'); },wrap);
  }

  // ---- Academy (minimum: Ring Muscle-Up + Pistol Squat) ----------------------
  function renderAcademy(){
    UI.screen='academy';
    var st=progState(), ac=Program.academyStatus(st), fs=Program.foundationStatus(st), shown=[];
    var html='<div class="fp-head"><div class="fp-k">'+(ac.open?'Open':'Locked')+'</div><div class="fp-t">The Academy</div></div>';
    if(!ac.open){
      var n=fs.domains.filter(function(d){return d.status==='pass';}).length;
      html+='<div class="fp-box"><b>Opens after the Foundation Exit</b><p class="small muted">'+n+' of 6 domains passed. Every domain must pass; there is no partial entry.</p><button class="btn ghost sm" data-goexit>See the Foundation Exit</button></div>';
    }
    ac.goals.forEach(function(g){
      var stt=g.status==='open'?'Open':g.status==='locked-entry'?'Entry check needed':'Locked';
      html+='<div class="fp-box fp-goal '+g.status+'"><div class="between"><b class="fp-t2">'+esc(g.label)+'</b><span class="fp-chip '+(g.status==='open'?'ok':'')+'">'+esc(stt)+'</span></div><div class="small muted">Entry: '+esc(g.entryText)+'</div>';
      if(ac.open&&g.status==='locked-entry') html+=g.needs.map(function(n){
        // the same evidence as the Foundation: a confirmed workout set counts here too
        var cs=n.ok?[]:Program.trainingCandidates(st,{tests:[n.test]}).filter(function(c){ return c.value>=n.need; });
        return '<div class="fp-li">'+esc(n.label)+'<span>'+(n.have==null?'—':n.have)+' / '+n.need+(n.ok?' ✓':'')+'</span></div>'+
          cs.map(function(c){ return candHtml(c,shown.push(c)-1,true); }).join('')+
          (n.ok?'':'<button class="btn ghost sm" data-rectest="'+n.test+'">Record '+esc(n.label.toLowerCase())+'</button>'); }).join('');
      if(g.status==='open') html+='<p class="small">Entry passed. The training inside this goal is still being finalized, so there is nothing to train here yet.</p>';
      html+='</div>';
    });
    html+='<div class="fp-box muted"><div class="fp-k">Later</div><div class="small">'+ac.later.map(esc).join(' · ')+'</div></div>';
    var wrap=shell(html,'academy');
    on('[data-goexit]','click',function(){ setScreen('pexit'); },wrap);
    on('[data-rectest]','click',function(e){ recordTestSheet(e.currentTarget.dataset.rectest,'ring-muscle-up-entry'); },wrap);
    on('[data-evset]','click',function(e){ confirmSetSheet(shown[+e.currentTarget.dataset.evset],renderAcademy); },wrap);
  }

  // ---- the athlete's own Google Sheet ------------------------------------------
  // Workouts done in the app also go to the athlete's sheet, through the script in
  // tools/sheet-sync.gs. The link stays on this device, out of backups (so its key
  // is not an spc_c_ one) and out of this public code. Messages wait here until
  // they are delivered, in order; the
  // script skips a workout it already has, so sending one twice is harmless.
  function sheetConf(){ try{ return JSON.parse(localStorage.getItem('spc_sheet'))||{}; }catch(e){ return {}; } }
  function sheetSave(c){ try{ localStorage.setItem('spc_sheet',JSON.stringify(c)); }catch(e){} }
  function sheetPost(url,msg){
    return fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(msg)})
      .then(function(r){ return r.json(); }).then(function(j){ if(!j||!j.ok) throw new Error((j&&j.error)||'no answer'); });
  }
  // A flush asked for while one is under way (back online while the last try is
  // still failing) runs once that one ends, so nothing waits for the next trigger.
  var sheetBusy=false, sheetAgain=false;
  function sheetFlush(){
    var c=sheetConf(); if(!c.url||!(c.queue||[]).length) return;
    if(sheetBusy){ sheetAgain=true; return; }
    sheetBusy=true; sheetAgain=false;
    sheetPost(c.url,c.queue[0]).then(function(){
      sheetBusy=false; var n=sheetConf(); (n.queue||[]).shift(); sheetSave(n); sheetFlush();
    },function(){ sheetBusy=false; if(sheetAgain) sheetFlush(); });
  }
  function sheetQueue(msgs){ var c=sheetConf(); if(!c.url) return; c.queue=(c.queue||[]).concat(msgs); sheetSave(c); sheetFlush(); }
  // On connecting, everything done in the app so far. Imported workouts came from
  // the athlete's own log, so they are in the sheet already.
  function sheetConnect(url){
    var pkg=getPkg();
    return sheetPost(url,{}).then(function(){
      var all=Program.ofType(progState(),'workout_completed').filter(function(e){ return e.source==='app'&&pkg.workouts[e.workoutId]; });
      sheetSave({url:url,queue:[]}); sheetQueue(all.map(function(e){ return {add:Program.sheetRows(pkg,e)}; }));
      return all.length;
    });
  }
  function sheetBoxHtml(){
    var c=sheetConf(), q=(c.queue||[]).length;
    return '<div class="fp-box"><div class="fp-k">Google Sheet</div>'+(c.url?
      '<b>Connected</b><p class="small muted">Every workout you finish is added to your sheet, and deleted from it if you delete it here.'+(q?' '+q+' waiting to send.':'')+'</p><button class="btn ghost sm" data-sheetoff>Disconnect</button>':
      '<p class="small muted">Add every workout you finish to your own sheet. Paste the link of your sheet\'s script. It stays on this device.</p><input class="input" type="url" placeholder="https://script.google.com/…" data-sheeturl><button class="btn ghost sm" data-sheeton>Connect</button>')+'</div>';
  }
  function wireSheetBox(wrap){
    on('[data-sheeton]','click',function(){
      var url=wrap.querySelector('[data-sheeturl]').value.trim();
      if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)){ toast('That is not a sheet script link.'); return; }
      sheetConnect(url).then(function(n){ toast('Connected'+(n?' · sending '+n+' workout'+(n===1?'':'s'):'')+'.'); renderProgramSettings(); },
        function(){ toast('Could not reach the sheet. Check the link.'); });
    },wrap);
    on('[data-sheetoff]','click',function(){
      if(!confirm('Disconnect the sheet? What is already there stays.')) return;
      sheetSave({}); renderProgramSettings();
    },wrap);
  }

  // ---- Settings → Program ---------------------------------------------------
  function renderProgramSettings(){
    var pkg=getPkg(), st=progState(), v=pkg?Program.pathView(pkg,st):null;
    var html=settingsBackHeader('Program')+
      '<div class="fp-box"><div class="fp-k">Installed program</div>'+(pkg?'<b>'+esc(pkg.publisher+' · '+pkg.title)+'</b><div class="small muted">'+Object.keys(pkg.weeks).length+' weeks · '+Object.values(pkg.workouts).filter(function(w){return !w.optional;}).length+' workouts + '+Object.values(pkg.workouts).filter(function(w){return w.optional;}).length+' optional · source '+esc(pkg.source.md5.slice(0,8))+'</div>':'<div class="small muted">Not installed on this device.</div>')+
      '<input type="file" accept="application/json,.json" data-pkgfile style="display:none"><button class="btn ghost sm" data-pkgimport>Import program file…</button></div>'+
      (v?'<div class="fp-box"><div class="fp-k">Your position</div><b>'+esc(v.current?nodeLabel(pkg,v.current):'Foundation complete')+'</b>'+
        '<p class="small muted">Started at '+esc(nodeLabel(pkg,v.nodes[v.startIndex]))+'. Changing your starting point never deletes what you did; content before it is shown as placed past.</p>'+
        '<select class="input" data-repos>'+v.nodes.filter(function(n){return n.type!=='exit';}).map(function(n){ return '<option value="'+n.id+'"'+(n.id===v.start?' selected':'')+'>'+esc(nodeLabel(pkg,n))+'</option>'; }).join('')+'</select>'+
        '<button class="btn ghost sm" data-reposave>Set starting point</button></div>':'')+
      (pkg?'<div class="fp-box"><div class="fp-k">Workouts from your own log</div><p class="small muted">Add workouts and Max Tests you recorded elsewhere, from a history file. It only adds: nothing on this device is changed or deleted, and importing the same file again adds nothing twice.</p>'+
        '<input type="file" accept="application/json,.json" data-histfile style="display:none"><button class="btn ghost sm" data-histimport>Import workout history…</button></div>'+sheetBoxHtml():'');
    var wrap=shell(html,null); wireSettingsBack(wrap); wireSheetBox(wrap);
    var hist=wrap.querySelector('[data-histfile]');
    on('[data-histimport]','click',function(){ hist.click(); },wrap);
    if(hist) hist.addEventListener('change',function(){
      var f=hist.files&&hist.files[0]; if(!f) return;
      var rd=new FileReader(); rd.onload=function(){
        var data; try{ data=JSON.parse(rd.result); }catch(e){ toast('Could not read that file.'); return; }
        var r=Program.importHistory(pkg,progState(),data);
        if(r.errors.length&&!r.added.workouts&&!r.added.maxTests){ toast('Nothing imported: '+r.errors[0]); return; }
        Store.set(PROG_KEY,r.state); checkFoundationPass();
        toast('Imported '+r.added.workouts+' workout'+(r.added.workouts===1?'':'s')+' and '+r.added.maxTests+' Max Test'+(r.added.maxTests===1?'':'s')+(r.skipped?' · '+r.skipped+' already here':'')+(r.errors.length?' · '+r.errors.length+' not understood':'')+'.');
        renderProgramSettings();
      }; rd.readAsText(f);
    });
    var file=wrap.querySelector('[data-pkgfile]');
    on('[data-pkgimport]','click',function(){ file.click(); },wrap);
    if(file) file.addEventListener('change',function(){
      var f=file.files&&file.files[0]; if(!f) return;
      var rd=new FileReader(); rd.onload=function(){ try{ var p=JSON.parse(rd.result); var vv=Program.validatePackage(p); if(!vv.ok){ toast('Not a program file: '+vv.errors.join(', ')); return; } setPkg(p); toast('Program installed.'); renderProgramSettings(); }catch(e){ toast('Could not read that file.'); } }; rd.readAsText(f);
    });
    on('[data-reposave]','click',function(){
      var to=wrap.querySelector('[data-repos]').value; if(!to||to===v.start) return;
      if(!confirm('Start your path at '+nodeLabel(pkg,v.nodes.filter(function(n){return n.id===to;})[0])+'? Nothing you recorded is deleted.')) return;
      progAdd({type:'repositioned',start:to,basis:'athlete'}); toast('Starting point set.'); renderProgramSettings();
    },wrap);
  }
  function programHistoryHtml(){
    var pkg=getPkg(), st=progState(); if(!pkg||!st) return '';
    // Workouts and deload weeks, newest first; a deload is a planned recovery week.
    // A "reported, no set data" mark gives way to real results for the same
    // workout (from the app or the athlete's log). Undated imports sit at their
    // import time, in the order the log gave them.
    var when=function(e){ return e.finishedAt||e.date||e.at; };
    var all=Program.ofType(st,'workout_completed');
    var withData={}; all.forEach(function(e){ if(e.source!=='reported') withData[e.workoutId]=true; });
    var order={}; st.events.forEach(function(e,k){ order[e.id]=k; });
    // Skips are listed as skipped, never as done; a skip made moot by doing the
    // workout (or the deload week) after all is not listed.
    var deloadsDone={}; Program.ofType(st,'deload_completed').forEach(function(e){ deloadsDone[e.nodeId]=true; });
    var skips=Program.ofType(st,'workout_skipped').filter(function(e){ return !Program.completions(st,e.workoutId).length; })
      .concat(Program.ofType(st,'deload_skipped').filter(function(e){ return !deloadsDone[e.nodeId]; }));
    var items=all.filter(function(e){ return e.source!=='reported'||!withData[e.workoutId]; }).concat(Program.ofType(st,'deload_completed')).concat(skips)
      .sort(function(a,b){ return when(a)<when(b)?1:when(a)>when(b)?-1:order[b.id]-order[a.id]; });
    var counted=Program.trainingEvidence(st).filter(function(r){ return Program.evidenceCounts(r); });
    var mts=Program.maxTestHistory(st).slice().reverse();
    var rows=items.map(function(e){
      if(e.type==='workout_skipped'||e.type==='deload_skipped'){
        var sw=pkg.workouts[e.workoutId]||{}, sn=e.nodeId?(pkg.sequence.filter(function(n){ return n.id===e.nodeId; })[0]||{}):null;
        return '<div class="hist-item fp-skiprow"><div class="hist-h"><span class="hist-date">'+esc(fmtDate(when(e)))+'</span><span class="hist-nm">'+
          esc(sn?'Phase '+sn.phase+' · Deload week':'Phase '+sw.phase+' · Week '+sw.week+' · '+(sw.optional?'Legs':shortTitle(sw)))+'</span></div><div class="small muted">Skipped · not done, no results</div></div>'; }
      if(e.type==='deload_completed'){ var dn=pkg.sequence.filter(function(n){ return n.id===e.nodeId; })[0]||{};
        return '<div class="hist-item"><div class="hist-h"><span class="hist-date">'+esc(fmtDate(when(e)))+'</span><span class="hist-nm">'+esc('Phase '+dn.phase+' · Deload week')+'</span></div><div class="small muted">Planned recovery week, completed</div></div>'; }
      var p=e.prescription||{}; var w=pkg.workouts[e.workoutId]||{};
      var t=p.title||w.title||e.workoutId; var s=Program.summaryOf(pkg,e);
      var ev=counted.filter(function(r){ return r.workoutEventId===e.id; }).map(function(r){ return domainOf(r.test).id; });
      return '<div class="hist-item fp-histev" data-histev="'+esc(e.id)+'"><div class="hist-h"><span class="hist-date">'+esc(e.dateUnknown?'Log':fmtDate(when(e)))+'</span><span class="hist-nm">'+esc('Phase '+(p.phase||w.phase)+' · Week '+(p.week||w.week)+' · '+t)+'</span></div>'+
        '<div class="small muted">'+(e.source==='reported'?'Reported before this app (no set data)':(e.source==='imported'?'From your log · ':'')+(s?s.met+' in range · '+(s.above?s.above+' above · ':'')+s.below+' below · '+(s.done||0)+' logged · '+s.notDone+' no result':''))+(ev.length?' · counts for '+esc(ev.join(', ')):'')+(e.editedAt?' · edited':'')+'</div></div>'; }).join('');
    var mrows=mts.map(function(e){ return '<div class="hist-item"><div class="hist-h"><span class="hist-date">'+esc(fmtDate(e.date||e.at))+'</span><span class="hist-nm">Max Test</span></div><div class="small muted">'+(e.results||[]).map(function(r){ return esc(r.family)+': '+(r.notTested?'—':esc(r.variant)+' '+esc(r.value)); }).join(' · ')+'</div></div>'; }).join('');
    return '<div class="section">Foundation Path</div>'+(rows||'<p class="small muted">No program workouts yet.</p>')+(mrows?'<div class="section">Max Tests</div>'+mrows:'');
  }

  window.addEventListener('online',sheetFlush);
  sheetFlush();

  // ---- go -------------------------------------------------------------------
  // If the install prompt becomes available while the user is on the Data
  // settings screen, refresh it so the Install button appears.
  window.addEventListener('spc-installable',function(){ if(UI.screen==='settings'&&settingsView==='data') renderProfile(); });

  // _evidence is a TEST SEAM, not an API: it exposes the tap so the ordering
  // invariant can be asserted from a real page against real IndexedDB.
  // _goto is a TEST SEAM. The Skill Map and the old Progress screen are archived
  // rather than deleted: the athlete has no route to either, but their rendering
  // is still guarded by the suites that were written for them.
  // _startClimbing joins _goto as a TEST SEAM. The climbing logger is archived
  // from the athlete's experience, not removed, so its real behaviour — the
  // execution identity, the resume path, the saved session — stays under test
  // even though nothing in the product offers a way in.
  window.CoachApp={boot:boot,_UI:UI,_goto:setScreen,
    _startClimbing:function(tid){ startClimbing(Data.templates[tid||(Week.EX[Week.CLIMB_EX]&&Week.EX[Week.CLIMB_EX].templateId)]); },
    _evidence:{status:evidenceStatus,append:appendEvidence,
      tapWorkout:tapWorkoutEvidence,tapClimb:tapClimbEvidence,newId:newExecutionId}};
  boot();

  // Stand up the durable store so it exists on the device (Technical Schema
  // §16). Nothing reads or writes athlete data through it yet — localStorage
  // remains authoritative — so this runs after boot and can never affect it.
  // Then make the approved Interpretation Context durably available and record
  // its adoption (Technical Schema §8, §16). Persist-before-adopt lives inside
  // context.js. Nothing evaluates under it yet, so this too runs after boot and
  // cannot affect it — and it never rejects.
  try{
    if(window.CoachIDB){
      var _idbBoot=window.CoachIDB.init();
      // Held so the evidence tap can wait for it rather than race it. Neither
      // init rejects, and the ['catch'] is belt-and-braces: a tap must never
      // fail because boot is still in flight, and never hang because it broke.
      newModelBoot=window.CoachContext
        ? _idbBoot.then(function(){ return window.CoachContext.init(); })['catch'](function(){})
        : _idbBoot['catch'](function(){});
    }
  }catch(e){}
})();
