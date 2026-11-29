import test from 'node:test';
import assert from 'node:assert/strict';
import { loadActionModule } from '../sites/buyer/runtime/action-transport.js';

globalThis.location = new URL('http://127.0.0.1:8100/');
const scope = { base: 'http://127.0.0.1:8100', network: 'buyer_procurement' };

test('a manifest with no actions is a valid no-actions site', async () => {
  const registry = { register() {}, catalog() { return []; }, discoveryIssues: [] };
  await assert.doesNotReject(loadActionModule(registry, scope, { networks: [{ name: 'buyer_procurement' }] }));
});

test('a declared but unsupported action protocol fails closed with manifest context', async () => {
  const registry = { register() {}, catalog() { return []; }, discoveryIssues: [] };
  await assert.rejects(
    loadActionModule(registry, scope, { actions: { module: './site-actions.js' } }),
    /Unsupported action protocol at http:\/\/127\.0\.0\.1:8100\/agent-manifest\.json: expected actions\.version=1, received null/
  );
});

test('the supported action protocol remains version 1', async () => {
  const registry = { register() {}, catalog() { return []; }, discoveryIssues: [] };
  await assert.rejects(
    loadActionModule(registry, scope, { actions: { version: 2 } }),
    /expected actions\.version=1, received 2/
  );
});
