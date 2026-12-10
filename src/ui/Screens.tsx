import { type CSSProperties, type ReactNode } from "react";
import { LETTERS } from "../content/alphabet.ts";
import { LEVEL_INFO } from "../content/Library.ts";
import { LEVELS, type LevelId, type Note } from "../core/types.ts";
import { BadgeBook } from "../engine/Badges.ts";
import { DAILY_GOALS } from "../engine/Rewards.ts";
import type { VoiceStatus } from "../services/HebrewSpeech.ts";
import { Hud, Icon, Logo, Mix, Ring, Speak, Text, View, install, router, store } from "./kit.tsx";

function NoteBlock({ note }: { note: Note }): ReactNode {
  return (
    <section className="card note">
      <h3>{note.title}</h3>
      {note.paragraphs.map((p, i) => <p key={i}><Mix text={p} /></p>)}
      {note.table && (
        <div className="scroll"><table><thead><tr>{note.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{note.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Mix text={c} /></td>)}</tr>)}</tbody></table></div>
      )}
    </section>
  );
}

export class Welcome extends View<object, { goal: number }> {
  state = { goal: 80 };
  render(): ReactNode {
    return (
      <div className="screen center welcome">
        <Logo size={96} />
        <h1 className="display">Shoresh</h1>
        <p className="lead">Learn Hebrew from the root. Letters, vowels, words, grammar and the root system, with spaced review that adapts to you.</p>
        <div className="goals" role="radiogroup" aria-label="Daily goal">
          {DAILY_GOALS.map((g) => (
            <button key={g.xp} role="radio" aria-checked={this.state.goal === g.xp} className={"goal" + (this.state.goal === g.xp ? " on" : "")} onClick={() => this.setState({ goal: g.xp })}>
              <b>{g.name}</b><span>{g.note}</span>
            </button>
          ))}
        </div>
        <button className="btn primary" onClick={() => { store.completeOnboarding(this.state.goal); router.go("/", true); }}>Start learning</button>
        {install.ios && !install.standalone && <p className="hint">On iPhone: tap the Share button, then Add to Home Screen.</p>}
      </div>
    );
  }
}

const DX = [0, 46, 68, 46, 0, -46, -68, -46];
export class Path extends View {
  render(): ReactNode {
    const s = this.s, next = s.nextLesson, due = s.dueCount;
    const glyph = next?.words[0]?.he ?? "\u05D0";
    return (
      <div className="screen">
        <Hud />
        {next && (
          <button className="card hero" onClick={() => router.go(`/play/lesson/${next.id}`)}>
            <span className="hero-glyph he" dir="rtl" lang="he" aria-hidden="true">{glyph}</span>
            <span className="eyebrow">{LEVEL_INFO[next.level].title}</span>
            <b className="hero-title">{next.title}</b>
            <span className="hint">{next.goal}</span>
            <span className="btn primary small">Continue</span>
          </button>
        )}
        {due > 0 && s.seenWords.length >= 4 && (
          <button className="card slim" onClick={() => router.go("/play/review")}>
            <Icon name="practice" /><span className="grow"><b>{due} {due === 1 ? "item" : "items"} to review</b><span className="hint">Review before you forget</span></span><Icon name="forward" size={18} />
          </button>
        )}
        {LEVELS.map((lv) => this.level(lv))}
      </div>
    );
  }
  private level(lv: LevelId): ReactNode {
    const s = this.s, p = s.levelProgress(lv), info = LEVEL_INFO[lv];
    const units = s.lib.units.filter((u) => u.level === lv);
    return (
      <section key={lv} className={"level" + (p.unlocked ? "" : " locked")}>
        <div className="level-head">
          <Ring size={50} stroke={4} progress={p.total ? p.done / p.total : 0}><span className="tiny">{lv}</span></Ring>
          <div><h2>{info.title}</h2><p className="hint">{info.blurb}</p></div>
        </div>
        {!p.unlocked && <button className="btn ghost" onClick={() => router.go(`/play/gate/${lv}`)}><Icon name="lock" size={18} /><span>Test out to unlock</span></button>}
        {units.map((u) => (
          <div key={u.id} className="unit">
            <button className="unit-head" onClick={() => router.go(`/note/${u.id}`)}><b>{u.title}</b><span className="link">Guide<Icon name="forward" size={16} /></span></button>
            <ol className="trail">
              {u.lessons.map((l, i) => {
                const st = s.lessonStatus(l.id), stars = s.stars(l.id);
                return (
                  <li key={l.id} style={{ "--dx": `${DX[i % DX.length]}px` } as CSSProperties}>
                    <button className={"node " + st} disabled={st === "locked"} onClick={() => router.go(`/play/lesson/${l.id}`)} aria-label={`${l.title}, ${st}`}>
                      {st === "locked" ? <Icon name="lock" size={24} /> : st === "done" ? <Icon name="check" size={30} /> : <Icon name="play" size={26} fill />}
                    </button>
                    <span className="node-label">{l.title}</span>
                    <span className="mini-stars" role="img" aria-label={`${stars} of 3 stars`}>{[1, 2, 3].map((k) => <Icon key={k} name="star" size={13} fill={k <= stars} />)}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </section>
    );
  }
}

export class Practice extends View {
  render(): ReactNode {
    const s = this.s, n = s.seenWords.length;
    const groups = [["learning", "Learning"], ["known", "Familiar"], ["mastered", "Mastered"]] as const;
    const count = (m: string) => s.seenWords.filter((w) => s.mastery(w.id) === m).length;
    return (
      <div className="screen">
        <Hud />
        <h1 className="title">Practice</h1>
        <button className="card hero" disabled={n < 4} onClick={() => router.go("/play/review")}>
          <span className="eyebrow">{s.dueCount} due now</span>
          <b className="hero-title">{n < 4 ? "Finish a few lessons first" : "Spaced review"}</b>
          <span className="hint">Each item returns just before you would forget it.</span>
          <span className="btn primary small">Start review</span>
        </button>
        <button className="card slim" disabled={n < 4} onClick={() => router.go("/play/speed")}>
          <span className="zap"><Icon name="zap" size={22} /></span>
          <span className="grow"><b>Speed round</b><span className="hint">45 seconds. Answer as many as you can. Best: {s.save.stats.speedBest}</span></span><Icon name="forward" size={18} />
        </button>
        <div className="stats3">{groups.map(([k, label]) => <div key={k}><b className="num">{count(k)}</b><span>{label}</span></div>)}</div>
      </div>
    );
  }
}

type AtlasTab = "letters" | "words" | "notes";
export class Atlas extends View<object, { pick: number }> {
  state = { pick: 0 };
  private get tab(): AtlasTab { const t = router.parts[1]; return t === "words" || t === "notes" ? t : "letters"; }
  render(): ReactNode {
    const tab = this.tab;
    const tabs: [AtlasTab, string][] = [["letters", "Letters"], ["words", "My words"], ["notes", "Guides"]];
    return (
      <div className="screen">
        <Hud />
        <div className="seg" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => router.go("/atlas/" + k, true)}>{l}</button>)}</div>
        {tab === "letters" && this.letters()}
        {tab === "words" && this.words()}
        {tab === "notes" && this.notes()}
      </div>
    );
  }
  private letters(): ReactNode {
    const l = LETTERS[this.state.pick];
    return (
      <>
        {l && <div className="card intro arch"><Text face="he" text={l.he} big /><span className="tr big">{l.name}</span><Speak text={l.say} /><p className="meaning">{l.sound}</p></div>}
        <div className="letters" dir="rtl">{LETTERS.map((x, i) => <button key={x.he + i} className={"letter" + (i === this.state.pick ? " on" : "") + (x.final ? " final" : "")} onClick={() => this.setState({ pick: i })} aria-label={x.name}><span className="he" dir="rtl" lang="he">{x.he}</span></button>)}</div>
        <p className="hint">Hebrew reads right to left, so the alphabet starts at the top right. Fainter letters are the five final forms.</p>
      </>
    );
  }
  private words(): ReactNode {
    const seen = this.s.seenWords.filter((w) => !w.letter);
    if (!seen.length) return <p className="hint">No words yet. Finish your first lesson.</p>;
    return (
      <ul className="wordlist">{seen.map((w) => <li key={w.id}><span className={"mdot " + this.s.mastery(w.id)} /><Text face="he" text={w.he} big /><span className="grow"><b className="tr">{w.tr}</b><span className="hint"><Mix text={w.en} /></span></span><Speak small text={w.say ?? w.he} /></li>)}</ul>
    );
  }
  private notes(): ReactNode {
    return <ul className="notes">{this.s.lib.units.map((u) => <li key={u.id}><button className="card slim" onClick={() => router.go(`/note/${u.id}`)}><span className="grow"><b>{u.note.title}</b><span className="hint">{LEVEL_INFO[u.level].title}</span></span><Icon name="forward" size={18} /></button></li>)}</ul>;
  }
}

export class NoteReader extends View<{ id: string }> {
  render(): ReactNode {
    const u = this.s.lib.unit(this.props.id);
    return (
      <div className="screen">
        <div className="topbar"><button className="icon-btn" onClick={() => router.back("/atlas/notes")} aria-label="Back"><Icon name="back" /></button></div>
        {u ? <><h1 className="title">{u.title}</h1><p className="hint">{u.summary}</p><NoteBlock note={u.note} /></> : <p>Not found.</p>}
      </div>
    );
  }
}

export class You extends View<object, { code: string; msg: string; voiceMsg: string }> {
  state = { code: "", msg: "", voiceMsg: "" };
  private offSpeech: (() => void) | null = null;
  componentDidMount(): void { super.componentDidMount(); this.offSpeech = store.speech.onChange(() => this.forceUpdate()); }
  componentWillUnmount(): void { super.componentWillUnmount(); this.offSpeech?.(); }
  private async testVoice(): Promise<void> {
    this.setState({ voiceMsg: "Playing..." });
    const ok = await store.speech.test();
    this.setState({ voiceMsg: ok ? "Played. If you heard nothing, turn the volume up." : `Could not play audio (${store.speech.lastError || "no voice"}).` });
  }
  private static voiceHint(st: VoiceStatus): string {
    switch (st) {
      case "ready": return "Hebrew voice found on this device.";
      case "unknown": return "This browser does not list its voices. Tap Test the voice to check that Hebrew plays.";
      case "off": return "Sound is off. Turn on Sound effects and voice to hear Hebrew.";
      case "unsupported": return "This browser cannot speak. Listening exercises are skipped.";
      default: return "No working Hebrew voice found, so listening exercises are skipped. iPhone: Settings, Accessibility, Spoken Content, Voices, Hebrew. Android: install Speech Services by Google with Hebrew. Windows: add the Hebrew language pack.";
    }
  }
  private toggle(k: "sound" | "haptics" | "reduceMotion" | "fade"): void { this.s.update((d) => { d.settings[k] = !d.settings[k]; }); }
  render(): ReactNode {
    const s = this.s, d = s.save, lv = s.level;
    const week = s.weekActivity();
    const vs = store.speech.status;
    return (
      <div className="screen">
        <Hud />
        <section className="card profile">
          <Ring size={84} stroke={5} progress={lv.progress}><span className="num lvl">{lv.level}</span></Ring>
          <div><h2>{lv.title}</h2><p className="hint">{lv.into} of {lv.span} XP to the next level</p><p className="hint">Estimated level: {s.band} ({Math.round(d.rating)})</p></div>
        </section>
        <div className="stats3">
          <div><b className="num">{d.xp}</b><span>Total XP</span></div>
          <div><b className="num">{s.knownCount}</b><span>Items learned</span></div>
          <div><b className="num">{d.streak.best}</b><span>Best streak (days)</span></div>
        </div>
        <section><h3>Last 28 days</h3><div className="heat" role="img" aria-label="Activity over the last 28 days">{week.map((x) => <i key={x.key} className={x.xp === 0 ? "" : x.xp < d.goal ? "a" : "b"} />)}</div></section>
        <section><h3>Badges</h3><div className="badges">{BadgeBook.all.map((b) => <div key={b.id} className={"badge" + (d.badges[b.id] ? " on" : "")}><Icon name="star" size={22} fill={!!d.badges[b.id]} /><b>{b.title}</b><span className="hint">{b.desc}</span></div>)}</div></section>
        <section><h3>Daily goal</h3><div className="goals">{DAILY_GOALS.map((g) => <button key={g.xp} className={"goal" + (d.goal === g.xp ? " on" : "")} onClick={() => s.update((x) => { x.goal = g.xp; })}><b>{g.name}</b><span>{g.note}</span></button>)}</div></section>
        <section><h3>Settings</h3>
          <label className="switch"><span>Sound effects and voice</span><input type="checkbox" checked={d.settings.sound} onChange={() => this.toggle("sound")} /></label>
          <label className="switch"><span>Haptics</span><input type="checkbox" checked={d.settings.haptics} onChange={() => this.toggle("haptics")} /></label>
          <label className="switch"><span>Fade vowel points as I improve</span><input type="checkbox" checked={d.settings.fade} onChange={() => this.toggle("fade")} /></label>
          <label className="switch"><span>Reduce motion</span><input type="checkbox" checked={d.settings.reduceMotion} onChange={() => this.toggle("reduceMotion")} /></label>
          <p className="hint">{You.voiceHint(vs)}</p>
          {vs !== "off" && vs !== "unsupported" && <button className="btn ghost" onClick={() => void this.testVoice()}><Icon name="sound" size={18} /><span>Test the voice</span></button>}
          {this.state.voiceMsg && <p className="hint" role="status">{this.state.voiceMsg}</p>}
        </section>
        {!install.standalone && (
          <section className="card note"><h3>Install on your home screen</h3>
            {install.canPrompt ? <button className="btn primary" onClick={() => void install.prompt()}>Install app</button>
              : install.ios ? <p className="inline-icon"><Icon name="share" size={18} /><span>In Safari tap the Share button, then Add to Home Screen.</span></p>
              : <p>Use your browser menu and choose Install app or Add to Home Screen.</p>}
          </section>
        )}
        <section><h3>Backup</h3>
          <div className="row gap"><button className="btn ghost" onClick={() => this.setState({ code: s.exportCode(), msg: "Backup code created. Keep it somewhere safe." })}>Create code</button>
            <button className="btn ghost" onClick={() => this.setState({ msg: s.importCode(this.state.code) ? "Progress restored." : "That code is not valid." })}>Restore</button></div>
          <textarea className="field code" dir="auto" rows={3} value={this.state.code} placeholder="Paste a backup code here" onChange={(e) => this.setState({ code: e.target.value })} />
          {this.state.msg && <p className="hint">{this.state.msg}</p>}
          <button className="btn ghost danger" onClick={() => { if (window.confirm("Erase all progress?")) { s.reset(); router.go("/", true); } }}>Erase progress</button>
        </section>
        <footer className="about">
          <Logo size={34} />
          <span className="he big" dir="rtl" lang="he">{"\u05E9\u05B9\u05C1\u05E8\u05B6\u05E9\u05C1"}</span>
          <p className="hint">Shoresh means root. Every word you learn grows from one.</p>
        </footer>
      </div>
    );
  }
}
