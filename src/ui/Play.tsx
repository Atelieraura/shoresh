import { Component, Fragment, type ReactNode } from "react";
import { LEVEL_INFO } from "../content/Library.ts";
import { Hebrew } from "../core/Hebrew.ts";
import type { LevelId } from "../core/types.ts";
import { BadgeBook } from "../engine/Badges.ts";
import { BuildExercise, ChoiceExercise, FormExercise, IntroExercise, ListenExercise, MatchExercise, RootExercise, TypingExercise, type Exercise } from "../engine/Exercise.ts";
import type { Answered, PracticeSession, SessionSummary } from "../engine/PracticeSession.ts";
import type { CommitResult } from "../services/AppStore.ts";
import { Icon, Mix, Ring, Speak, Text, router, store } from "./kit.tsx";

interface ViewProps<E extends Exercise> { ex: E; locked: boolean; picked?: unknown; onAnswer(a: unknown): void }
const SPEED_SECONDS = 45;

class IntroView extends Component<{ ex: IntroExercise; onNext(): void }> {
  render(): ReactNode {
    const { ex, onNext } = this.props;
    return (
      <div className="stack">
        <p className="instruction">{ex.letter ? "New letter" : "New word"}</p>
        <div className="card intro arch">
          <Text face="he" text={ex.he} big />
          <span className="tr big">{ex.tr}</span>
          <Speak text={ex.say} />
          <p className="meaning"><Mix text={ex.en} /></p>
          {ex.hint && <p className="hint"><Mix text={ex.hint} /></p>}
          {ex.root && <p className="chip-root">Root <span className="he" dir="rtl" lang="he">{ex.root}</span></p>}
        </div>
        <button className="btn primary" onClick={onNext}>Got it</button>
      </div>
    );
  }
}

class ChoiceView extends Component<ViewProps<ChoiceExercise>> {
  private word() { return store.lib.word(this.props.ex.refs[0]!.id); }
  render(): ReactNode {
    const { ex, locked, picked, onAnswer } = this.props;
    const w = this.word();
    return (
      <div className="stack">
        <p className="instruction"><Mix text={ex.instruction} /></p>
        <div className="card prompt"><Text face={ex.promptFace} text={ex.prompt} big />{ex.show && <Text face="tr" text={ex.show} />}{ex.promptFace !== "en" && w && <Speak text={w.say ?? w.he} />}</div>
        <div className={"opts " + (ex.optionFace === "en" ? "list" : "grid")}>
          {ex.options.map((o) => {
            const st = locked ? (o.id === ex.answerId ? " right" : o.id === picked ? " miss" : " dim") : "";
            return <button key={o.id} disabled={locked} className={"opt" + st} onClick={() => onAnswer(o.id)}><Text face={ex.optionFace} text={o.text} big={ex.optionFace !== "en"} /></button>;
          })}
        </div>
      </div>
    );
  }
}

class ListenView extends Component<ViewProps<ListenExercise>> {
  private off: (() => void) | null = null;
  private timer = 0;
  componentDidMount(): void {
    this.off = store.speech.onChange(() => this.forceUpdate());
    this.timer = window.setTimeout(() => { void store.speech.speak(this.props.ex.say); }, 250);
  }
  componentWillUnmount(): void { window.clearTimeout(this.timer); this.off?.(); }
  render(): ReactNode {
    const { ex, locked, picked, onAnswer } = this.props;
    return (
      <div className="stack">
        <p className="instruction">Listen, then pick what you heard</p>
        <div className="card prompt listen"><Speak text={ex.say} /><Speak text={ex.say} slow />{!store.speech.available && <><Text face="he" text={ex.say} big /><p className="hint">Audio is not available on this device. The word is shown instead.</p></>}</div>
        <div className={"opts " + (ex.optionFace === "en" ? "list" : "grid")}>
          {ex.options.map((o) => {
            const st = locked ? (o.id === ex.answerId ? " right" : o.id === picked ? " miss" : " dim") : "";
            return <button key={o.id} disabled={locked} className={"opt" + st} onClick={() => onAnswer(o.id)}><Text face={ex.optionFace} text={o.text} big={ex.optionFace !== "en"} /></button>;
          })}
        </div>
      </div>
    );
  }
}

class RootView extends Component<ViewProps<RootExercise>> {
  render(): ReactNode {
    const { ex, locked, picked, onAnswer } = this.props;
    return (
      <div className="stack">
        <p className="instruction">Which root is hiding in this word?</p>
        <div className="card prompt"><Text face="he" text={ex.word} big /><p className="hint"><Mix text={ex.gloss} /></p></div>
        <div className="opts grid">
          {ex.options.map((o) => <button key={o.id} disabled={locked} className={"opt" + (locked ? (o.id === ex.answerId ? " right" : o.id === picked ? " miss" : " dim") : "")} onClick={() => onAnswer(o.id)}><Text face="he" text={o.text} big /></button>)}
        </div>
      </div>
    );
  }
}

class FormView extends Component<ViewProps<FormExercise>> {
  render(): ReactNode {
    const { ex, locked, picked, onAnswer } = this.props;
    return (
      <div className="stack">
        <p className="instruction">Pick the correct form</p>
        <div className="card prompt"><p className="meaning"><Mix text={ex.prompt} /></p></div>
        <div className="opts grid">
          {ex.options.map((o) => <button key={o} disabled={locked} className={"opt" + (locked ? (o === ex.answer ? " right" : o === picked ? " miss" : " dim") : "")} onClick={() => onAnswer(o)}><Text face="he" text={o} big /></button>)}
        </div>
      </div>
    );
  }
}

class MatchView extends Component<ViewProps<MatchExercise>, { left: string | null; done: string[]; missed: string[]; shake: string | null }> {
  state = { left: null as string | null, done: [] as string[], missed: [] as string[], shake: null as string | null };
  private pickRight(id: string): void {
    const { left, done, missed } = this.state;
    if (!left) return;
    if (left === id) {
      const nd = [...done, id];
      this.setState({ left: null, done: nd });
      store.fx.correct();
      if (nd.length === this.props.ex.pairs.length) window.setTimeout(() => this.props.onAnswer({ missedIds: missed }), 350);
    } else {
      store.fx.wrong();
      this.setState({ left: null, missed: missed.includes(left) ? missed : [...missed, left], shake: id });
      window.setTimeout(() => this.setState({ shake: null }), 400);
    }
  }
  render(): ReactNode {
    const { ex } = this.props, { left, done, shake } = this.state;
    const by = new Map(ex.pairs.map((p) => [p.id, p]));
    return (
      <div className="stack">
        <p className="instruction">Match each Hebrew item to its meaning</p>
        <div className="match">
          {ex.leftOrder.map((leftId, i) => {
            const rightId = ex.rightOrder[i] as string;
            return (
              <Fragment key={leftId + rightId}>
                <button disabled={done.includes(leftId)} className={"opt" + (left === leftId ? " sel" : "") + (done.includes(leftId) ? " gone" : "")} onClick={() => this.setState({ left: leftId })}><Text face="he" text={by.get(leftId)!.he} big /></button>
                <button disabled={done.includes(rightId)} className={"opt" + (done.includes(rightId) ? " gone" : "") + (shake === rightId ? " shake" : "")} onClick={() => this.pickRight(rightId)}><span className="en small-text">{by.get(rightId)!.label}</span></button>
              </Fragment>
            );
          })}
        </div>
      </div>
    );
  }
}

const HEBREW_KEYS = ["\u05E7", "\u05E8", "\u05D0", "\u05D8", "\u05D5", "\u05DF", "\u05DD", "\u05E4", "\u05E9", "\u05D3", "\u05D2", "\u05DB", "\u05E2", "\u05D9", "\u05D7", "\u05DC", "\u05DA", "\u05E3", "\u05D6", "\u05E1", "\u05D1", "\u05D4", "\u05E0", "\u05DE", "\u05E6", "\u05EA", "\u05E5"];
class TypeView extends Component<ViewProps<TypingExercise>, { v: string }> {
  state = { v: "" };
  private add(c: string): void { store.fx.tap(); this.setState({ v: this.state.v + c }); }
  render(): ReactNode {
    const { ex, locked, onAnswer } = this.props;
    const write = ex.mode === "write";
    return (
      <div className="stack">
        <p className="instruction">{ex.instruction}</p>
        <div className="card prompt">
          <Text face={ex.promptFace} text={ex.prompt} big />
          {ex.gloss && <p className="hint"><Mix text={ex.gloss} /></p>}
          {write && <p className="hint">Sounds like <span className="tr">{ex.shown}</span></p>}
        </div>
        <input className={"field" + (write ? " he-field" : "")} dir={write ? "rtl" : "ltr"} lang={write ? "he" : "en"} value={this.state.v} readOnly={locked || write} inputMode={write ? "none" : "text"}
          placeholder={write ? "Tap the keys below" : "Type here"} autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
          onChange={(e) => this.setState({ v: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && this.state.v.trim()) onAnswer(this.state.v); }} />
        {write && (
          <div className="keys" dir="rtl">
            {HEBREW_KEYS.map((k) => <button key={k} type="button" className="key he" disabled={locked} onClick={() => this.add(k)}>{k}</button>)}
            <button type="button" className="key wide" disabled={locked} onClick={() => this.setState({ v: this.state.v.slice(0, -1) })} aria-label="Delete">{"\u232B"}</button>
          </div>
        )}
        <button className="btn primary" disabled={locked || !this.state.v.trim()} onClick={() => onAnswer(this.state.v)}>Check</button>
      </div>
    );
  }
}

class BuildView extends Component<ViewProps<BuildExercise>, { picked: string[] }> {
  state = { picked: [] as string[] };
  render(): ReactNode {
    const { ex, locked, onAnswer } = this.props;
    const tiles = new Map(ex.tiles.map((t) => [t.id, t]));
    const left = ex.tiles.filter((t) => !this.state.picked.includes(t.id));
    const tile = (id: string, inRow: boolean): ReactNode => {
      const t = tiles.get(id)!;
      return <button key={id} disabled={locked} className="tile" onClick={() => this.setState({ picked: inRow ? this.state.picked.filter((x) => x !== id) : [...this.state.picked, id] })}><span className="he" dir="rtl" lang="he">{t.text}</span></button>;
    };
    return (
      <div className="stack">
        <p className="instruction">Build the sentence in Hebrew (right to left)</p>
        <div className="card prompt"><p className="meaning"><Mix text={ex.prompt} /></p></div>
        <div className="row-tiles answer" dir="rtl">{this.state.picked.length === 0 ? <span className="hint" dir="ltr">Tap the words in order</span> : this.state.picked.map((id) => tile(id, true))}</div>
        <div className="row-tiles bank" dir="rtl">{left.map((t) => tile(t.id, false))}</div>
        <button className="btn primary" disabled={locked || this.state.picked.length === 0} onClick={() => onAnswer(this.state.picked.map((id) => tiles.get(id)!.text))}>Check</button>
      </div>
    );
  }
}

interface PlayState { session: PracticeSession | null; answered: Answered | null; picked: unknown; result: (CommitResult & { sum: SessionSummary }) | null; tick: number; left: number }

/** Runs one session at /play/lesson/:id, /play/review, /play/speed or /play/gate/:level. */
export class Play extends Component<{ spec: string[] }, PlayState> {
  state: PlayState = { session: null, answered: null, picked: undefined, result: null, tick: 0, left: SPEED_SECONDS };
  private timer: number | null = null;
  private speedStart = 0;

  componentDidMount(): void {
    document.addEventListener("keydown", this.onKey);
    const [mode, id] = this.props.spec;
    const spec = mode === "lesson" && id ? { mode: "lesson" as const, lessonId: id } : mode === "gate" && id ? { mode: "gate" as const, level: id as LevelId } : mode === "speed" ? { mode: "speed" as const } : { mode: "review" as const };
    if (!store.canStart(spec)) { router.go("/", true); return; }
    const session = store.createSession(spec);
    this.setState({ session });
    if (spec.mode === "speed") {
      this.speedStart = Date.now();
      this.timer = window.setInterval(() => {
        const left = Math.max(0, SPEED_SECONDS - (Date.now() - this.speedStart) / 1000);
        this.setState({ left });
        if (left <= 0) this.finish();
      }, 200);
    }
  }
  private onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Enter" || !this.state.answered || this.speed) return;
    if ((e.target as HTMLElement | null)?.closest?.("button, a")) return;
    this.next();
  };
  componentWillUnmount(): void { if (this.timer !== null) window.clearInterval(this.timer); document.removeEventListener("keydown", this.onKey); }

  private get speed(): boolean { return this.state.session?.mode === "speed"; }

  private finish(): void {
    const s = this.state.session;
    if (!s || this.state.result) return;
    if (this.timer !== null) { window.clearInterval(this.timer); this.timer = null; }
    s.forceFinish();
    const sum = s.summary();
    const res = store.commit(sum);
    store.fx.complete();
    this.setState({ answered: null, picked: undefined, result: { ...res, sum } });
  }

  private answer = (a: unknown): void => {
    const s = this.state.session;
    if (!s || this.state.answered || this.state.result) return;
    const r = s.submit(a);
    const v = r.outcome.verdict;
    if (v === "correct") store.fx.correct(); else if (v === "near") store.fx.near(); else store.fx.wrong();
    this.setState({ answered: r, picked: a });
    if (this.speed) window.setTimeout(() => { if (!this.state.result) this.next(); }, 450);
  };
  private next = (): void => {
    const s = this.state.session;
    if (!s || this.state.result) return;
    if (s.current?.kind === "intro") store.fx.tap();
    s.advance();
    if (s.finished) this.finish();
    else this.setState({ answered: null, picked: undefined, tick: this.state.tick + 1 });
  };

  private exercise(ex: Exercise): ReactNode {
    const locked = !!this.state.answered, picked = this.state.picked, key = ex.id;
    if (ex instanceof IntroExercise) return <IntroView key={key} ex={ex} onNext={this.next} />;
    if (ex instanceof ChoiceExercise) return <ChoiceView key={key} ex={ex} locked={locked} picked={picked} onAnswer={this.answer} />;
    if (ex instanceof ListenExercise) return <ListenView key={key} ex={ex} locked={locked} picked={picked} onAnswer={this.answer} />;
    if (ex instanceof RootExercise) return <RootView key={key} ex={ex} locked={locked} picked={picked} onAnswer={this.answer} />;
    if (ex instanceof FormExercise) return <FormView key={key} ex={ex} locked={locked} picked={picked} onAnswer={this.answer} />;
    if (ex instanceof MatchExercise) return <MatchView key={key} ex={ex} locked={locked} onAnswer={this.answer} />;
    if (ex instanceof TypingExercise) return <TypeView key={key} ex={ex} locked={locked} onAnswer={this.answer} />;
    if (ex instanceof BuildExercise) return <BuildView key={key} ex={ex} locked={locked} onAnswer={this.answer} />;
    return null;
  }

  /** What to read aloud after an answer: the word or sentence just practised. */
  private speakText(ex: Exercise): string | null {
    const r = ex.refs[0];
    if (!r) return null;
    if (ex instanceof FormExercise) return ex.answer;
    if (r.kind === "word") { const w = store.lib.word(r.id); return w ? w.say ?? w.he : null; }
    if (r.kind === "sentence") return store.lib.sentence(r.id)?.he ?? null;
    return null;
  }

  private feedback(): ReactNode {
    const a = this.state.answered;
    if (!a || this.speed) return null;
    const v = a.outcome.verdict, ex = a.exercise;
    const heFace = ex instanceof ChoiceExercise ? ex.optionFace === "he" : ex instanceof ListenExercise ? ex.optionFace === "he" : ex instanceof RootExercise || ex instanceof FormExercise || (ex instanceof TypingExercise && ex.mode === "write") || ex instanceof BuildExercise;
    const shown = <span className={heFace ? "he big" : "en"} dir={heFace ? "rtl" : undefined} lang={heFace ? "he" : undefined}>{ex instanceof MatchExercise ? <span className="pre">{a.outcome.correct}</span> : <Mix text={a.outcome.correct} />}</span>;
    const st = this.speakText(ex);
    return (
      <div className={"sheet " + v} role="status">
        <div className="sheet-in">
          <div className="sheet-head"><Icon name={v === "wrong" ? "close" : "check"} /><b>{v === "correct" ? "Correct!" : v === "near" ? "Almost" : "Not quite"}</b>{st && <Speak small text={st} />}{a.xp > 0 && <span className="chip num">+{a.xp}</span>}{a.combo >= 3 && <span className="chip">{a.combo} in a row</span>}</div>
          {v !== "correct" && <div className="sheet-body"><span className="hint">Correct answer</span>{shown}</div>}
          {a.outcome.notes.filter(Boolean).map((n, i) => <p key={i} className="hint"><Mix text={n} /></p>)}
          <button className="btn primary" onClick={this.next}>Continue</button>
        </div>
      </div>
    );
  }

  private summary(): ReactNode {
    const r = this.state.result!, sum = r.sum;
    const speed = sum.mode === "speed";
    const msg = speed ? `You answered ${sum.correct} correctly in ${SPEED_SECONDS} seconds.` : !r.passed ? (sum.mode === "gate" ? "You need 80% to pass the test. Try again." : "One star is needed to open the next lesson.") : sum.mode === "gate" ? "Test passed. The next level is open." : "Nicely done.";
    return (
      <div className="screen center">
        <h1 className="title">{speed ? "Time!" : r.passed ? "Lesson complete" : "Try once more"}</h1>
        <div className="stars">{[1, 2, 3].map((i) => <span key={i} className={i <= sum.stars ? "on" : ""}><Icon name="star" size={44} fill={i <= sum.stars} /></span>)}</div>
        <p className="meaning">{msg}</p>
        <div className="stats3">
          <div><b className="num">{Math.round(sum.accuracy * 100)}%</b><span>Accuracy</span></div>
          <div><b className="num">+{r.xp}</b><span>XP{r.repeatFactor < 1 ? " (repeat)" : ""}</span></div>
          <div><b className="num">{sum.bestCombo}</b><span>Best streak</span></div>
        </div>
        {r.leveledUp && <p className="notice">Level {r.levelAfter.level}: {r.levelAfter.title}</p>}
        {r.goalReached && <p className="notice">Daily goal reached.</p>}
        {r.earnedFreeze && <p className="notice">You earned a streak freeze.</p>}
        {r.unlocked && <p className="notice">{LEVEL_INFO[r.unlocked].title} is now open.</p>}
        {r.newBadges.map((id) => <p key={id} className="notice">New badge: {BadgeBook.byId(id)?.title}</p>)}
        <button className="btn primary" onClick={() => router.go("/", true)}>Back to learning</button>
      </div>
    );
  }

  render(): ReactNode {
    if (this.state.result) return this.summary();
    const s = this.state.session;
    if (!s || !s.current) return <div className="screen center"><div className="spinner" /></div>;
    const sp = this.speed;
    return (
      <div className="screen play">
        <div className="play-top">
          <button className="icon-btn" aria-label="Close" onClick={() => router.back("/")}><Icon name="close" /></button>
          <div className="bar"><i style={{ width: `${Math.round((sp ? this.state.left / SPEED_SECONDS : s.progress) * 100)}%` }} /></div>
          <Ring size={36} stroke={3} progress={sp ? this.state.left / SPEED_SECONDS : s.xpNow / 40}><span className="num tiny">{sp ? Math.ceil(this.state.left) : s.xpNow}</span></Ring>
        </div>
        <h2 className="play-title"><Mix text={s.title} /></h2>
        {this.exercise(s.current)}
        {this.feedback()}
      </div>
    );
  }
}
