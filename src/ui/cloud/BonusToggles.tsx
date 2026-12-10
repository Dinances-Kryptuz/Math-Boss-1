import { useCallback, useEffect, useState } from 'react';
import type { BonusQuestionRow, Classroom, SchoolCloud } from '../../cloud/types';
import { Card } from '../components';
import { useAction } from './useAsync';

const NEEDED = 3;

/** Turn individual Bonus Questions on or off for this class. The bank is shared; the choice is per class. */
export default function BonusToggles({ cloud, classroom, onUpdated }: { cloud: SchoolCloud; classroom: Classroom; onUpdated: (c: Classroom) => void }) {
  const { busy, error, run } = useAction();
  const [rows, setRows] = useState<BonusQuestionRow[] | null>(null);
  const [available, setAvailable] = useState(true);
  const [showKey, setShowKey] = useState(false);
  const load = useCallback(() => run(async () => {
    const r = await cloud.teacher.bonusList(classroom.id);
    setRows(r.questions);
    setAvailable(r.available);
  }), [cloud, classroom.id, run]);
  useEffect(() => {
    void load();
  }, [load]);

  const save = (ids: string[]) => void run(async () => {
    onUpdated(await cloud.teacher.updateClassroom(classroom.id, { settings: { disabledBonus: ids } }));
    await load();
  });
  const off = (rows ?? []).filter((r) => !r.enabled).map((r) => r.id);
  const left = (rows ?? []).length - off.length;
  return (
    <Card title={`Bonus Questions in ${classroom.name}`}>
      {!available && <p className="error">The question bank could not be read. Ask the spreadsheet owner to check the question bank.</p>}
      <p className="muted small">
        Tick the questions this class may be asked. Three are used each week; keep at least {NEEDED} on or Bonus Questions pause for this class. Turning a question off mid-week can change which questions the week shows.
      </p>
      <div className="row wrap">
        <strong>{left} of {rows?.length ?? 0} on</strong>
        <button disabled={busy || !rows} onClick={() => save([])}>All on</button>
        <button disabled={busy || !rows} onClick={() => setShowKey(!showKey)}>{showKey ? 'Hide answers' : 'Show answers'}</button>
      </div>
      {rows && left < NEEDED && <p className="feedback bad">Only {left} on: Bonus Questions are paused for this class until at least {NEEDED} are on.</p>}
      <ul className="list">
        {(rows ?? []).map((q) => (
          <li key={q.id}>
            <label>
              <input type="checkbox" checked={q.enabled} disabled={busy} onChange={(e) => save(e.target.checked ? off.filter((x) => x !== q.id) : [...off, q.id])} />{' '}
              {q.prompt}
              {showKey && <span className="muted small"> Answer: {q.choices[q.correct]}</span>}
            </label>
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
    </Card>
  );
}
