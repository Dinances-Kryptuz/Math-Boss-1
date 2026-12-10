import { ALL_TOPICS, DEFAULT_SKILLS, DOMAIN_TITLES, type Domain } from '../../game/curriculum';
import type { SkillKey } from '../../game/types';

const DOMAINS: Domain[] = ['RP', 'NS', 'EE', 'G', 'SP', 'FL'];

/** Turn Daily Review topics on or off, grouped by Ohio Grade 6 domain. Students are only ever asked the topics left on. */
export default function TopicPicker({ value, onChange }: { value: SkillKey[]; onChange: (next: SkillKey[]) => void }) {
  const on = new Set<string>(value);
  const set = (codes: string[], checked: boolean) => {
    const next = new Set(on);
    for (const c of codes) (checked ? next.add(c) : next.delete(c));
    onChange(ALL_TOPICS.map((t) => t.code).filter((c) => next.has(c)) as SkillKey[]); // keep the curriculum's order
  };
  return (
    <div className="field">
      <div className="row wrap">
        <strong>Topics students are asked</strong>
        <span className="muted small">{value.length} of {ALL_TOPICS.length} on</span>
        <button type="button" onClick={() => onChange([...DEFAULT_SKILLS])}>All Grade 6 topics</button>
        <button type="button" onClick={() => onChange([])} title="Then tick the ones you want">Clear all</button>
      </div>
      {DOMAINS.map((d) => {
        const topics = ALL_TOPICS.filter((t) => t.domain === d);
        const codes = topics.map((t) => t.code);
        const count = codes.filter((c) => on.has(c)).length;
        return (
          <details key={d} className="topicgroup" open={d !== 'FL' || count > 0}>
            <summary>
              {d === 'FL' ? '' : `${d === 'G' ? '6.G' : `6.${d}`} · `}{DOMAIN_TITLES[d]} <span className="muted small">({count}/{topics.length} on)</span>
            </summary>
            <div className="row">
              <button type="button" onClick={() => set(codes, true)}>All on</button>
              <button type="button" onClick={() => set(codes, false)}>All off</button>
            </div>
            {topics.map((t) => (
              <label key={t.code} className="topicrow">
                <input type="checkbox" checked={on.has(t.code)} onChange={(e) => set([t.code], e.target.checked)} />{' '}
                <strong>{d === 'FL' ? '' : `${t.code} `}{t.title}</strong>
                <span className="muted small">{t.summary}</span>
              </label>
            ))}
          </details>
        );
      })}
    </div>
  );
}
