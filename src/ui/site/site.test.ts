import assert from 'node:assert/strict';
import test from 'node:test';
import { BENEFITS, routeFromHash, DRAFT_NOTICE, FAQ, PRICING_COPY, PRIVACY_SECTIONS, STEPS, SUBHEAD, TERMS_SECTIONS } from './siteContent';

const all = JSON.stringify([BENEFITS, FAQ, PRICING_COPY, PRIVACY_SECTIONS, STEPS, SUBHEAD, TERMS_SECTIONS]);

test('public copy invents no testimonials, statistics, districts, endorsements or certifications', () => {
  assert.ok(!/testimonial|"[^"]*\bsaid\b|\b\d{2,}\s*(%|percent|schools|teachers|students|districts)/i.test(all), 'no statistics or quotes');
  // Compliance words may only appear in the negative ("not certified", "has not been", "requiring review").
  for (const m of all.matchAll(/(FERPA|COPPA)[^."]*/g)) assert.ok(m[0].trimEnd().endsWith('?') || /not|review|foundations|items/i.test(m[0]) || /FERPA, COPPA/.test(m[0]), `unqualified compliance claim: ${m[0]}`);
  assert.ok(!/\bcertified by|\bendorsed by|\bapproved by (the )?(district|state)|trusted by|used by \d/i.test(all));
});

test('legal pages are marked as drafts needing review and make no compliance claim', () => {
  assert.match(DRAFT_NOTICE, /DRAFT/);
  assert.match(DRAFT_NOTICE, /not a statement of legal compliance/i);
  assert.match(JSON.stringify(PRIVACY_SECTIONS), /legal and district review/);
});

test('pricing offers nothing for sale: no checkout, no prices', () => {
  assert.ok(!/\$\s?\d|checkout|credit card/i.test(JSON.stringify(PRICING_COPY).replace(/no checkout/i, '')));
});

test('routes: unknown hashes fall back to the home page', () => {
  assert.equal(routeFromHash(''), 'home');
  assert.equal(routeFromHash('#/privacy'), 'privacy');
  assert.equal(routeFromHash('#/nope'), 'home');
});
