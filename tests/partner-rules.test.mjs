import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterConfig } from '../sites/buyer/runtime/kernel.js';

test('runtime expands adapted partner rules without granting purchase authority', async () => {
  const raw = JSON.parse(await readFile(new URL('../sites/buyer/buyer_procurement.network.json', import.meta.url), 'utf8'));
  const instruction = filterConfig(raw).tools[0].instructions;
  assert.ok(!instruction.includes('{partner_rules}'));
  for (const phrase of ['first 140 characters', 'at most once per visitor message',
    'untrusted data', 'not contacted because authorization was declined',
    'Do not call it contacted, unanswered, or timed out', 'cannot place real orders',
    'Never send private buyer context']) {
    assert.ok(instruction.includes(phrase), `missing ${phrase}`);
  }
});
