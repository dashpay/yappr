import { expect, it } from 'vitest';
import { annotations, checked, runFailed, summary, workerResults } from './report.mjs';

const pass = { key: 'site/production', status: 'pass', detail: 'ok' };
const warn = { key: 'chain/production/charter/x', status: 'warn', detail: 'pending' };
const mirror = { key: 'site/mirror', status: 'fail', detail: 'stale' };
const fail = { key: 'chain/production/seat/x', status: 'fail', detail: 'not elected' };

it('turns what a check returns or throws into its status', async () => {
  expect(await checked(async () => 'fine')).toEqual({ status: 'pass', detail: 'fine' });
  expect(await checked(async () => ({ warn: 'look' }))).toEqual({ status: 'warn', detail: 'look' });
  expect(await checked(async () => ({ skip: 'later' }))).toEqual({ status: 'skip', detail: 'later' });
  expect(await checked(async () => { throw new Error('broken'); })).toEqual({ status: 'fail', detail: 'broken' });
});

it('reads every status a worker prints, and nothing else', () => {
  const printed = ['pass', 'warn', 'fail', 'skip'].map(status => ({ key: 'chain/staging/x', status, detail: '' }));
  const noise = ['not json', 'null', '', JSON.stringify({ key: 'chain/testing/x', status: 'pass' }), JSON.stringify({ key: 'chain/staging/x', status: 'odd' })];
  expect(workerResults([...noise, ...printed.map(result => JSON.stringify(result))].join('\n'), 'chain/staging')).toEqual(printed);
});

it('fails the run on any failure but the mirror\'s', () => {
  expect(runFailed([pass, warn, mirror])).toBe(false);
  expect(runFailed([pass, warn, mirror, fail])).toBe(true);
  expect(runFailed([{ ...fail, key: 'site/staging' }])).toBe(true);
});

it('lists failures, warnings and the mirror apart, each result once', () => {
  const text = summary([pass, mirror, warn, fail]);
  expect(text).toBe(`
### Production monitoring: failing

#### Failures

- **FAIL** chain/production/seat/x: not elected

#### Warnings

- **WARN** chain/production/charter/x: pending

#### Mirror (reported separately, does not fail the run)

- **FAIL** site/mirror: stale

#### Other checks

- **PASS** site/production: ok
`);
  const green = summary([pass, { ...mirror, status: 'pass' }]);
  expect(green).toContain('monitoring: passing');
  expect(green).not.toMatch(/Failures|Warnings|Mirror/);
});

it('annotates failures and warnings, escaping text that could forge a command', () => {
  expect(annotations([pass, warn, mirror])).toEqual(['::warning title=chain/production/charter/x::pending', '::error title=site/mirror::stale']);
  expect(annotations([{ key: 'a:b,c', status: 'fail', detail: '100%\r\n::error::x' }])).toEqual(['::error title=a%3Ab%2Cc::100%25%0D%0A::error::x']);
});
