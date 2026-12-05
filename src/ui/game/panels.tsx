// Presentational building blocks shared by the local demo and the multiplayer screens. They receive plain values and callbacks, and
// decide nothing about gameplay: costs, levels and results all come from the caller (which gets them from the rules or the server).
import { UPGRADE_DEFS, UPGRADE_KEYS, PROJECT_DEFS, PROJECT_KEYS } from '../../game/constants';
import { fmtNum } from '../../game/format';
import type { ProjectKey, UpgradeKey, Upgrades } from '../../game/types';
import { isMaxed, upgradeCost } from '../../game/upgrades';
import type { ReactNode } from 'react';
import { BurstIcon, CheckIcon, CoinIcon, FlagIcon, HammerIcon, ShieldIcon, SwordIcon, TargetIcon, TimerIcon, WallIcon } from './icons';
import { Currency, ProgressBar, StatusPill } from './kit';

export function DailyProgress({ done, unlocked, remaining, active, zeroWeek }: { done: number; unlocked: number; remaining: number; active: boolean; zeroWeek?: boolean }) {
  return (
    <div className="daily-progress">
      <div className="daily-top">
        <StatusPill tone={active ? 'good' : 'warn'}>{active ? 'In the battle' : 'Not in the battle yet'}</StatusPill>
        <span className="daily-rewards" title="Coins for a correct answer">
          <CoinIcon size={16} /> Correct <b>10</b> coins · one try per question
        </span>
      </div>
      {!zeroWeek && (
        <>
          <ProgressBar value={done} max={Math.max(1, unlocked)} tone="green" label={`${done} of ${unlocked} done · ${remaining} left`} />
        </>
      )}
    </div>
  );
}

export interface UpgradeRow {
  key: UpgradeKey;
  level: number;
  cost: number;
  maxed: boolean;
  now: string;
  next: string | null;
}
export const upgradeRows = (u: Upgrades, statText: (key: UpgradeKey, u: Upgrades) => string): UpgradeRow[] =>
  UPGRADE_KEYS.map((key) => {
    const maxed = isMaxed(u, key);
    return { key, level: u[key], cost: upgradeCost(key, u[key]), maxed, now: statText(key, u), next: maxed ? null : statText(key, { ...u, [key]: u[key] + 1 }) };
  });

const UPGRADE_ICONS: Record<UpgradeKey, (p: { size?: number }) => ReactNode> = { damage: SwordIcon, speed: TimerIcon, critChance: TargetIcon, critDamage: BurstIcon };
const PROJECT_ICONS: Record<ProjectKey, (p: { size?: number }) => ReactNode> = { walls: WallIcon, plating: ShieldIcon, banner: FlagIcon, repairs: HammerIcon };

/** Shared card frame for upgrades and projects: icon tile, name, level pill, one benefit line, then the card's own content. */
export function GameCard({ icon, tone, title, pill, benefit, done, children }: { icon: ReactNode; tone: 'red' | 'blue'; title: string; pill: string; benefit: string; done?: boolean; children: ReactNode }) {
  return (
    <article className={`gcard${done ? ' is-done' : ''}`}>
      <div className="gcard-head">
        <span className={`gcard-icon tone-${tone}`} aria-hidden="true">{icon}</span>
        <div className="gcard-title">
          <h3>{title}</h3>
          <p className="gcard-sub">{benefit}</p>
        </div>
        <span className="level">{pill}</span>
      </div>
      {children}
    </article>
  );
}

/** One permanent upgrade: what it gives now, what the next level gives, the price, and one clear Upgrade button. */
export function UpgradeCard({ row, coins, busy, onBuy }: { row: UpgradeRow; coins: number; busy?: boolean; onBuy: (key: UpgradeKey) => void }) {
  const Icon = UPGRADE_ICONS[row.key];
  const short = Math.max(0, row.cost - coins);
  return (
    <GameCard icon={<Icon size={28} />} tone="red" title={UPGRADE_DEFS[row.key].label} pill={`Lv ${row.level}`} benefit={UPGRADE_DEFS[row.key].blurb}>
      <div className="gcard-compare">
        <div><small>Now</small><b>{row.now}</b></div>
        {row.next && (
          <>
            <span className="gcard-arrow" aria-hidden="true">→</span>
            <div className="is-next"><small>Next level</small><b>{row.next}</b></div>
          </>
        )}
      </div>
      {row.maxed ? (
        <div className="gcard-done"><CheckIcon size={20} /> Maxed out</div>
      ) : (
        <>
          <button className="btn btn-buy" disabled={busy || coins < row.cost} onClick={() => onBuy(row.key)} aria-label={`Upgrade ${UPGRADE_DEFS[row.key].label} for ${row.cost} coins`}>
            Upgrade <Currency amount={row.cost} size={18} />
          </button>
          {short > 0 && <p className="gcard-need">Need {fmtNum(short)} more {short === 1 ? 'coin' : 'coins'}</p>}
        </>
      )}
    </GameCard>
  );
}

export function UpgradeGrid({ rows, coins, busy, onBuy }: { rows: UpgradeRow[]; coins: number; busy?: boolean; onBuy: (key: UpgradeKey) => void }) {
  return (
    <div className="card-grid">
      {rows.map((r) => <UpgradeCard key={r.key} row={r} coins={coins} busy={busy} onBuy={onBuy} />)}
    </div>
  );
}

export interface ProjectRow { key: ProjectKey; level: number; funded: number; cost: number; maxed: boolean }

/** One shared castle project: benefit, a prominent progress bar, what is still needed, and the donation controls (or a clear completed state). */
export function ProjectCard({ row, amount, coins, busy, onAmount, onDonate, onMax }: {
  row: ProjectRow;
  amount: string;
  coins: number;
  busy?: boolean;
  onAmount: (key: ProjectKey, v: string) => void;
  onDonate: (key: ProjectKey) => void;
  onMax: (key: ProjectKey) => void;
}) {
  const def = PROJECT_DEFS[row.key];
  const Icon = PROJECT_ICONS[row.key];
  const left = Math.max(0, row.cost - row.funded);
  return (
    <GameCard icon={<Icon size={28} />} tone="blue" title={def.label} pill={`×${row.level}`} benefit={def.blurb} done={row.maxed}>
      {row.maxed ? (
        <div className="gcard-done"><CheckIcon size={20} /> Complete for this week</div>
      ) : (
        <>
          <ProgressBar large value={row.funded} max={row.cost} tone="blue" label={`${fmtNum(row.funded)} / ${fmtNum(row.cost)}`} />
          <p className="gcard-need">{fmtNum(left)} coins still needed</p>
          <div className="donate-row">
            <input aria-label={`Donation to ${def.label}`} inputMode="numeric" value={amount} onChange={(e) => onAmount(row.key, e.target.value)} />
            <button className="btn btn-buy" disabled={busy} onClick={() => onDonate(row.key)}>Donate</button>
            <button className="btn" disabled={busy || coins < 1} onClick={() => onMax(row.key)} title="Fill in the most you can give">Max</button>
          </div>
        </>
      )}
    </GameCard>
  );
}

export function ProjectGrid({ rows, amounts, coins, busy, onAmount, onDonate, onMax }: {
  rows: ProjectRow[];
  amounts: Record<string, string>;
  coins: number;
  busy?: boolean;
  onAmount: (key: ProjectKey, v: string) => void;
  onDonate: (key: ProjectKey) => void;
  onMax: (key: ProjectKey) => void;
}) {
  return (
    <div className="card-grid">
      {rows.map((r) => <ProjectCard key={r.key} row={r} amount={amounts[r.key] ?? '10'} coins={coins} busy={busy} onAmount={onAmount} onDonate={onDonate} onMax={onMax} />)}
    </div>
  );
}

export { PROJECT_KEYS };

export function JoinPrompt() {
  return (
    <p className="join-prompt" role="note">
      <span className="arrow" aria-hidden="true">↓</span>
      <span>Your character is waiting. Answer a Daily Review question correctly to join this week&apos;s battle. You stay in until Monday.</span>
    </p>
  );
}

export function BattleFacts({ defeated, eta, armor, bonus, bossHit }: { defeated: number; eta: string | null; armor: string; bonus: string; bossHit: string | null }) {
  return (
    <p className="muted small">
      Bosses defeated this week: <strong>{defeated}</strong>
      {eta !== null && <> · About {eta} to defeat at the current class DPS</>} · Armor {armor} · Class DPS bonus +{bonus}
      {bossHit !== null && <> · Boss hits for {bossHit} per hour</>}
    </p>
  );
}

export interface DailyCardProps {
  index: number;
  total: number;
  skill: string;
  difficulty: string;
  prompt: string;
  type: 'choice' | 'number';
  choices?: (string | number)[];
  input: string;
  onInput: (v: string) => void;
  busy?: boolean;
  onSubmit: (raw: string) => void;
  hint?: string;
  feedback: { kind: 'good' | 'bad' | 'info'; text: string } | null;
  error?: string;
  inputRef?: (el: HTMLInputElement | null) => void;
}
/** The Daily Review question area, shared by the demo and the real game. It holds no rules: it shows what it is given and reports the answer. */
export function DailyCard(p: DailyCardProps) {
  return (
    <div className="daily-q">
      <div className="daily-meta">
        <span className="tag">Question {p.index} of {p.total}</span>
        <span className="tag tag-skill">{p.skill} · {p.difficulty}</span>
      </div>
      <p className="question" aria-live="polite">{p.prompt}</p>
      {p.type === 'choice' ? (
        <div className="choices">{p.choices!.map((ch) => <button key={ch} className="btn" disabled={p.busy} onClick={() => p.onSubmit(String(ch))}>{ch}</button>)}</div>
      ) : (
        <form className="answer-row" onSubmit={(e) => { e.preventDefault(); p.onSubmit(p.input); }}>
          <input aria-label="Your answer" inputMode="numeric" autoComplete="off" value={p.input} onChange={(e) => p.onInput(e.target.value)} placeholder="Type your answer" ref={p.inputRef} />
          <button type="submit" className="btn btn-primary btn-big" disabled={p.busy || !p.input.trim()}>Submit</button>
        </form>
      )}
      {p.hint && <p className="hint"><strong>Hint:</strong> {p.hint}</p>}
      {p.feedback && <p className={`feedback ${p.feedback.kind}`} role="status">{p.feedback.text}</p>}
      {p.error && <p className="error" role="alert">{p.error}</p>}
      <p className="daily-note">You get one try. If you miss, you will see the steps and get a new question like it.</p>
    </div>
  );
}
