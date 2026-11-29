// Only typed, whitelisted values from the page's validated in-memory state.
import { readSharedResults } from './result-share.js';

export function registerActions(actions) {
  actions.register({
    name: 'read_demo_results',
    description: 'Read a limited, typed summary of current simulated sourcing results. Returns not ready when results are absent, inputs differ or any offer expires. Never initiates discovery, contacts peers, sends form values, reads peer text, makes an order, or verifies real availability.',
    effect: 'read',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    execute: () => readSharedResults(),
  });
}
