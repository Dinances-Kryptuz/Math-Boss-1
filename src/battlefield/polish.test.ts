import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { BODY, BOSS_BOX, CASTLE_BOX, MAGE_SLOTS, NEAR_CASTLE_LEFT, RANGER_SLOTS, STAGING_SLOTS, WARRIOR_SLOTS, WARRIOR_ZONE, buildArmy, maxSpritesForWidth, type ArmyMember, type Slot } from './layout';
import { classForUid } from './classes';
import { MUZZLE } from './art/characters';
import { statusDisplay, type BattleMode, type StatusInput } from './mode';

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../${p}`, import.meta.url)), 'utf8');

/** Two bodies collide when their footprints (26px wide) are within 26px horizontally and within 18px of the same ground row. */
const collisions = (slots: Slot[]) => {
  const out: string[] = [];
  for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
    if (Math.abs(slots[i].x - slots[j].x) < BODY.halfWidth * 2 && Math.abs(slots[i].y - slots[j].y) < 18) out.push(`${i}-${j}`);
  }
  return out;
};
const members = (n: number, active = n): ArmyMember[] => Array.from({ length: n }, (_, i) => ({ uid: `stu-${i}`, active: i < active }));

describe('intentional placement: no stacked characters', () => {
  it('no two slots of any group sit on top of each other', () => {
    for (const [name, slots] of Object.entries({ WARRIOR_SLOTS, RANGER_SLOTS, MAGE_SLOTS, STAGING_SLOTS })) assert.deepEqual(collisions(slots), [], `${name} overlap`);
  });
  it('warriors use staggered rows and keep clear of the boss so a sword swing cannot reach into it', () => {
    assert.ok(new Set(WARRIOR_SLOTS.map((s) => Math.round(s.y / 10))).size >= 3, 'three rows');
    const nearest = Math.min(...WARRIOR_SLOTS.map((s) => s.x));
    assert.ok(nearest - BOSS_BOX.right >= 50, `nearest warrior is ${nearest - BOSS_BOX.right}px from the boss`);
    assert.ok(WARRIOR_SLOTS.every((s) => s.x >= WARRIOR_ZONE.left && s.x <= WARRIOR_ZONE.right + 6), 'warriors stay between boss and castle');
  });
  it('rangers are spread over wall, balcony, towers and ground, never over the doorway', () => {
    assert.ok(new Set(RANGER_SLOTS.map((s) => s.y)).size >= 4);
    assert.ok(RANGER_SLOTS.every((s) => s.x >= CASTLE_BOX.left - 10), 'rangers stay at the castle (right side)');
    assert.ok(RANGER_SLOTS.every((s) => !(s.y >= 290 && s.x > 845 && s.x < 919)), 'doorway stays clear');
  });
  it('mages stand clear of rangers, warriors and the doorway, with room to cast', () => {
    const maxWarrior = Math.max(...WARRIOR_SLOTS.map((s) => s.x));
    assert.ok(MAGE_SLOTS.every((s) => s.x >= NEAR_CASTLE_LEFT - 30 && s.x < CASTLE_BOX.left), 'mages near the castle');
    assert.ok(Math.min(...MAGE_SLOTS.map((s) => s.x)) - maxWarrior >= 20, 'gap between the warrior and mage groups');
    assert.deepEqual(collisions([...MAGE_SLOTS, ...RANGER_SLOTS]), []);
    assert.deepEqual(collisions([...MAGE_SLOTS, ...WARRIOR_SLOTS]), []);
  });
  it('placement is deterministic: the same class always yields the same sprites and positions', () => {
    const a = buildArmy(members(25), 'stu-3', 28).sprites.map((s) => [s.id, s.x, s.y]);
    const b = buildArmy(members(25), 'stu-3', 28).sprites.map((s) => [s.id, s.x, s.y]);
    assert.deepEqual(a, b);
  });
  it('1, 10, 25 and 40 student classes: no collisions among drawn sprites, caps respected, you always drawn', () => {
    for (const n of [1, 10, 25, 40]) {
      for (const width of [1366, 800, 500, 390]) {
        const cap = maxSpritesForWidth(width);
        const army = buildArmy(members(n, Math.max(1, Math.floor(n * 0.8))), 'stu-0', cap);
        assert.ok(army.sprites.length <= cap);
        assert.ok(army.sprites.some((s) => s.isYou), `current student drawn (${n} @ ${width}px)`);
        assert.equal(army.totalActive + army.totalInactive, n, 'totals still describe the whole class');
        for (const group of ['warrior', 'ranger', 'mage'] as const) {
          assert.deepEqual(collisions(army.sprites.filter((s) => s.active && s.cls === group)), [], `${group} overlap (${n} @ ${width}px)`);
        }
        assert.deepEqual(collisions(army.sprites.filter((s) => !s.active)), []);
        // classes keep their side of the field
        for (const s of army.sprites.filter((x) => x.active)) {
          if (s.cls === 'warrior') assert.ok(s.x > BOSS_BOX.right && s.x < NEAR_CASTLE_LEFT);
          else assert.ok(s.x >= NEAR_CASTLE_LEFT - 30);
          assert.equal(s.cls, classForUid(s.id));
        }
      }
    }
  });
});

describe('projectiles start at the shooter and fly right to left', () => {
  it('muzzle offsets are on the left (facing) side of each ranged character', () => {
    assert.ok(MUZZLE.ranger.x < 0 && MUZZLE.mage.x < 0);
  });
  it('every shot targets the boss, which is left of every shooter', () => {
    const src = read('src/battlefield/Battlefield.tsx');
    assert.match(src, /const dx = TARGET\.x - \(s\.x \+ m\.x\)/);
    assert.match(src, /const dy = TARGET\.y - \(s\.y \+ m\.y\)/);
    const target = BOSS_BOX.right - 18;
    for (const s of [...RANGER_SLOTS, ...MAGE_SLOTS]) assert.ok(target - (s.x + MUZZLE.ranger.x) < 0, 'dx is negative: right to left');
  });
  it('arrow art points left: the head is at negative x and fletching at the origin', () => {
    const art = read('src/battlefield/art/characters.tsx');
    assert.match(art, /M0 0 L-28 0/);
  });
});

describe('status display: compact chip for ordinary battle, banners for meaningful changes', () => {
  const base: StatusInput = { mode: 'fighting', now: 1_000_000, nextAttackAt: 1_000_000 + 17 * 60_000, trainingEndsAt: null, weekEnd: 9e12, castlePct: 100, bossNumber: 2 };
  it('fighting is a small chip and labels the countdown as the next CASTLE attack', () => {
    const d = statusDisplay({ ...base, selfActive: true });
    assert.equal(d.size, 'chip');
    assert.match(d.detail, /^Next castle attack in 17m/);
    assert.doesNotMatch(d.detail, /boss (defeat|spawn)|next boss/i);
  });
  it('a student who has not joined gets a banner, not the chip', () => {
    const d = statusDisplay({ ...base, selfActive: false });
    assert.equal(d.size, 'banner');
    assert.match(d.title, /Join/);
  });
  it('no current student (teacher preview) keeps the chip', () => {
    assert.equal(statusDisplay({ ...base, selfActive: null }).size, 'chip');
  });
  it('preparation, breach, waiting and nearly-over are banners and the preparation timer is the next-boss timer', () => {
    // 'idle' is the final no-spawn window ("Campaign nearly over"); there is no separate "late" mode.
    const meaningful: BattleMode[] = ['preparation', 'breach', 'waiting', 'idle'];
    for (const mode of meaningful) {
      const d = statusDisplay({ ...base, mode, trainingEndsAt: base.now + 3 * 3_600_000, selfActive: true });
      assert.equal(d.size, 'banner', mode);
      assert.ok(d.title.length > 0 && d.detail.length > 0);
    }
    const idle = statusDisplay({ ...base, mode: 'idle', weekEnd: base.now + 5 * 3_600_000, selfActive: true });
    assert.equal(idle.title, 'Campaign nearly over');
    assert.match(idle.detail, /new campaign begins in 5h/i);
    assert.match(statusDisplay({ ...base, mode: 'preparation', trainingEndsAt: base.now + 3 * 3_600_000, selfActive: true }).detail, /Next boss in 3h/);
  });
  it('the chip replaces the large banner in the component (banner only for meaningful changes)', () => {
    const src = read('src/battlefield/Battlefield.tsx');
    assert.match(src, /celebrate \|\| status\.size === 'banner'/);
    assert.match(src, /className="bf-chip"/);
  });
});

describe('polish: animations stay restrained, panels use the shared cards', () => {
  const css = read('src/battlefield/battlefield.css');
  it('boss lunge and warrior steps are small, and only two quick impact marks exist', () => {
    const lunge = /@keyframes bf-lunge[^\n]*translateX\((\d+)px\)/.exec(css);
    assert.ok(lunge && Number(lunge[1]) <= 20, 'boss lunge is gentle');
    const step = /@keyframes bf-step[^\n]*translateX\(-(\d+)px\)/.exec(css);
    assert.ok(step && Number(step[1]) <= 6, 'warrior step stays clear of the boss');
    assert.ok(!/\.impact\.i2/.test(css));
  });
  it('upgrade and project panels use the reusable cards and keep all four of each', () => {
    const panels = read('src/ui/game/panels.tsx');
    assert.match(panels, /export function UpgradeCard/);
    assert.match(panels, /export function ProjectCard/);
    assert.match(panels, /export function GameCard/);
    const defs = read('src/game/constants.ts');
    for (const k of ['damage', 'speed', 'critChance', 'critDamage', 'walls', 'plating', 'banner', 'repairs']) assert.ok(defs.includes(k), k);
  });
  it('the card styles exist in the shared theme', () => {
    const theme = read('src/theme.css');
    for (const c of ['.gcard', '.gcard-compare', '.btn-buy', '.pbar-lg', '.daily-q', '.answer-row']) assert.ok(theme.includes(c), c);
  });
});
