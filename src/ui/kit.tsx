import { Component, Fragment, PureComponent, type ReactNode } from "react";
import { Hebrew } from "../core/Hebrew.ts";
import type { Face } from "../engine/Exercise.ts";
import { AppStore } from "../services/AppStore.ts";
import { InstallHelper } from "../services/Install.ts";
import { Router } from "../services/Router.ts";
import { SafeStorage } from "../services/Storage.ts";

export const store = new AppStore(new SafeStorage());
export const router = new Router();
export const install = new InstallHelper();

/** Base class for screens: re-renders whenever progress, the route or the install state changes. */
export abstract class View<P = object, S = object> extends Component<P, S> {
  private off: (() => void)[] = [];
  componentDidMount(): void { this.off = [store.subscribe(() => this.forceUpdate()), router.subscribe(() => this.forceUpdate()), install.onChange(() => this.forceUpdate())]; }
  componentWillUnmount(): void { this.off.forEach((f) => f()); }
  protected get s(): AppStore { return store; }
}

/**
 * English text that may contain Hebrew. Every Hebrew run is wrapped in an isolated right to left span, the correct way
 * to embed Hebrew in left to right prose (otherwise punctuation and neighbouring runs jump to the wrong side).
 */
export class Mix extends PureComponent<{ text: string }> {
  render(): ReactNode {
    return (
      <>
        {Hebrew.segments(this.props.text).map((s, i) => s.he
          ? <bdi key={i} dir="rtl" lang="he" className="he-inline">{s.t}</bdi>
          : <Fragment key={i}>{s.t}</Fragment>)}
      </>
    );
  }
}

export type IconName = "learn" | "practice" | "atlas" | "you" | "flame" | "check" | "close" | "back" | "forward" | "lock" | "star" | "share" | "sound" | "zap" | "play";
/** One 24 grid, 1.75 stroke, glyphs centred on (12,12). */
const ICONS: Record<IconName, ReactNode> = {
  learn: <><path d="M12 22V11" /><path d="M12 14c-4 0-7-2-7-6 4 0 7 2 7 6z" /><path d="M12 11c0-4 3-7 8-7 0 4-3 7-8 7z" /></>,
  practice: <><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></>,
  atlas: <><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></>,
  you: <><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
  flame: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />,
  check: <path d="M20 6 9 17l-5-5" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  back: <path d="m15 18-6-6 6-6" />,
  forward: <path d="m9 18 6-6-6-6" />,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
  share: <><path d="M12 2v13" /><path d="m16 6-4-4-4 4" /><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /></>,
  sound: <><path d="M11 5 6 9H2v6h4l5 4V5z" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></>,
  zap: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />,
  play: <polygon points="6 4 20 12 6 20 6 4" />,
};
export class Icon extends PureComponent<{ name: IconName; size?: number; fill?: boolean }> {
  render(): ReactNode {
    const { name, size = 22, fill } = this.props;
    return (
      <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {ICONS[name]}
      </svg>
    );
  }
}

/** Shoresh mark: the letter shin (three strokes) standing on its roots. */
export class Logo extends PureComponent<{ size?: number }> {
  render(): ReactNode {
    const s = this.props.size ?? 36;
    return (
      <svg className="icon" width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 12v20a16 16 0 0 0 32 0V12M32 12v36" stroke="var(--tekhelet)" strokeWidth="5.5" />
          <path d="M32 48c-.5 5-4 9-11 10.5M32 48v13M32 48c.5 5 4 9 11 10.5" stroke="var(--olive)" strokeWidth="3.5" />
        </g>
      </svg>
    );
  }
}

export class Ring extends PureComponent<{ size: number; stroke: number; progress: number; children?: ReactNode }> {
  render(): ReactNode {
    const { size, stroke, progress, children } = this.props;
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    return (
      <span className="ring" style={{ width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)", display: "block" }}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--tekhelet)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, progress)))} style={{ transition: "stroke-dashoffset .6s var(--ease)" }} />
        </svg>
        <span className="ring-in">{children}</span>
      </span>
    );
  }
}

/** Renders text in one of three faces: Hebrew (right to left, own font), transliteration or English. */
export class Text extends PureComponent<{ face: Face; text: string; big?: boolean }> {
  render(): ReactNode {
    const { face, text, big } = this.props;
    if (face === "he") return <span className={"he" + (big ? " big" : "")} dir="rtl" lang="he">{text}</span>;
    if (face === "tr") return <span className={"tr" + (big ? " big" : "")}>{text}</span>;
    return <span className="en"><Mix text={text} /></span>;
  }
}

/** Speaker button. It only appears when the device has a Hebrew voice. */
export class Speak extends Component<{ text: string; small?: boolean; slow?: boolean }> {
  private off: (() => void) | null = null;
  componentDidMount(): void { this.off = store.speech.onChange(() => this.forceUpdate()); }
  componentWillUnmount(): void { this.off?.(); }
  render(): ReactNode {
    const { text, small, slow } = this.props;
    if (!store.speech.available) return null;
    return (
      <button type="button" className={"speak" + (small ? " sm" : "")} aria-label={slow ? "Play slowly" : "Listen"} onClick={(e) => { e.stopPropagation(); store.speech.speak(text, !!slow); }}>
        <Icon name="sound" size={small ? 18 : 22} />{slow && <i className="slow">0.5x</i>}
      </button>
    );
  }
}

export class TabBar extends View {
  private static readonly TABS: { to: string; label: string; icon: IconName }[] = [
    { to: "/", label: "Learn", icon: "learn" }, { to: "/practice", label: "Practice", icon: "practice" },
    { to: "/atlas", label: "Atlas", icon: "atlas" }, { to: "/you", label: "You", icon: "you" },
  ];
  render(): ReactNode {
    const cur = router.parts[0] ?? "";
    return (
      <nav className="tabbar" aria-label="Main">
        {TabBar.TABS.map((t) => {
          const on = (t.to === "/" ? cur === "" : cur === t.to.slice(1)) || (t.to === "/atlas" && cur === "note");
          const to = t.to === "/atlas" ? "/atlas/" + (router.parts[0] === "atlas" ? router.parts[1] ?? "letters" : "letters") : t.to;
          return (
            <button key={t.to} type="button" className={"tab" + (on ? " on" : "")} aria-current={on ? "page" : undefined} onClick={() => router.go(to, true)}>
              <Icon name={t.icon} size={24} /><span>{t.label}</span>
            </button>
          );
        })}
      </nav>
    );
  }
}

export class Hud extends View {
  render(): ReactNode {
    const s = this.s, p = Math.min(1, s.todayXp / s.save.goal);
    return (
      <header className="hud">
        <div className="brand"><Logo size={42} /><div className="brand-text"><span className="wordmark">Shoresh</span><span className="sub">Hebrew from the root</span></div></div>
        <div className="hud-stats">
          <span className={"hud-stat" + (s.streakDoneToday ? " lit" : "")} aria-label="Day streak"><Icon name="flame" size={20} /><b className="num">{s.streak}</b></span>
          <Ring size={44} stroke={4} progress={p}><span className="num hud-lvl">{s.level.level}</span></Ring>
        </div>
      </header>
    );
  }
}

export class Backdrop extends PureComponent {
  render(): ReactNode {
    return (
      <div className="backdrop" aria-hidden="true">
        <div className="backdrop-tint" />
        <span className="backdrop-letter he" dir="rtl" lang="he">{"\u05E9"}</span>
        <div className="backdrop-grain" />
      </div>
    );
  }
}
