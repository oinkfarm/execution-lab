// Each replay starts from an empty account. Quantities are integer units.
// Execution IDs are unique within an order. A final snapshot covers the entire order.
export const scenarios = {
  delayed: {
    label: 'Delayed exchange event', title: 'One fill, two records',
    intro: 'A final order snapshot arrives before the execution it describes.',
    events: [
      { kind: 'match', order: 'A', qty: 10, text: 'The exchange fills order A for 10 units.' },
      { kind: 'final', order: 'A', qty: 10, text: 'The order lookup reports 10 units filled.' },
      { kind: 'fill', order: 'A', id: 'E1', qty: 10, text: 'Execution E1 arrives for the same 10 units.' }
    ],
    lesson: 'The recovery record and E1 have different IDs. Both describe order A in full. Counting both invents a second position.'
  },
  partial: {
    label: 'Partial fills', title: 'Two fills, one order',
    intro: 'The exchange splits an order across two trades, then sends a summary.',
    events: [
      { kind: 'trade', order: 'A', id: 'E1', qty: 4, text: 'E1 fills 4 units of order A.' },
      { kind: 'trade', order: 'A', id: 'E2', qty: 6, text: 'E2 fills the remaining 6 units.' },
      { kind: 'final', order: 'A', qty: 10, text: 'The final snapshot reports 10 units in total.' }
    ],
    lesson: 'Keep both execution IDs. The summary covers their combined quantity. Deduplicating every record by order ID would discard six legitimate units.'
  },
  duplicate: {
    label: 'Duplicate delivery', title: 'A message arrives twice',
    intro: 'A reconnect replays an execution the ledger has already seen.',
    events: [
      { kind: 'trade', order: 'A', id: 'E1', qty: 7, text: 'Execution E1 fills 7 units on A.' },
      { kind: 'fill', order: 'A', id: 'E1', qty: 7, text: 'The stream delivers E1 again.' },
      { kind: 'trade', order: 'B', id: 'E1', qty: 3, text: 'Order B uses its own E1 for 3 units.' }
    ],
    lesson: 'In this synthetic feed, each order has its own execution IDs. The pair of order ID and execution ID identifies a delivery across reconnects.'
  },
  timeout: {
    label: 'API timeout', title: 'Did the order go through?',
    intro: 'The venue accepts the request, but the reply never reaches the client.',
    unit: 'orders',
    events: [
      { kind: 'accept', order: 'A', text: 'The venue accepts request A. The response times out.' },
      { kind: 'retry', order: 'B', text: 'The naive client retries as B. The careful client waits.' },
      { kind: 'lookup', order: 'A', text: 'A lookup by the original client ID confirms A.' }
    ],
    lesson: 'Exchange shows the intended path. The naive client has now placed two orders. The reconciled client resolves the uncertain request before considering another write.'
  },
  missing: {
    label: 'Missing order history', title: 'A perfect copy of an incomplete feed',
    intro: 'Three cancellations have independent receipts. Only two appear in a history export.',
    unit: 'orders',
    events: [
      { kind: 'receipt', ids: ['A','B','C'], text: 'The exchange confirms A, B and C as cancelled.' },
      { kind: 'page', ids: ['A','C'], text: 'History returns A and C. Both pass local checks.' },
      { kind: 'compare', text: 'Compare archived IDs with the cancellation receipts.' }
    ],
    lesson: 'Receipt B proves a gap in the synthetic export. The reconciled count includes B from the independent receipt. Its history row is still missing.'
  },
  mismatch: {
    label: 'Position discrepancy', title: 'The missing four units',
    intro: 'A position check reveals a gap after the execution stream disconnects.',
    events: [
      { kind: 'trade', order: 'A', id: 'E1', qty: 6, text: 'E1 fills 6 units on A.' },
      { kind: 'match', order: 'B', qty: 4, text: 'Order B fills offline. The exchange position is now 10.' },
      { kind: 'recover', order: 'B', id: 'E2', qty: 4, text: 'An independent execution lookup recovers E2 on B.' }
    ],
    lesson: 'The position tells us how much is missing. The execution lookup tells us which order to book. A balance adjustment alone would lose that history.'
  }
};

export function replay(events) {
  const exchange = new Set();
  const naiveOrders = new Set();
  const knownOrders = new Set();
  const fills = new Map();
  const totals = new Map();
  let venueQty = 0;
  let rawQty = 0;

  return events.map(event => {
    const { kind, order, qty, id, ids, text } = event;
    switch (kind) {
      case 'match':
        venueQty += qty;
        break;
      case 'trade':
      case 'fill':
      case 'recover': {
        if (kind === 'trade') venueQty += qty;
        if (kind !== 'recover') rawQty += qty;
        if (!fills.has(order)) fills.set(order, new Map());
        const executions = fills.get(order);
        if (executions.has(id) && executions.get(id) !== qty) {
          throw new Error('Conflicting quantities for a single execution');
        }
        executions.set(id, qty);
        break;
      }
      case 'final':
        if (totals.has(order) && totals.get(order) !== qty) {
          throw new Error('Conflicting final snapshots');
        }
        rawQty += qty;
        totals.set(order, qty);
        break;
      case 'accept':
        exchange.add(order);
        naiveOrders.add(order);
        break;
      case 'retry':
        naiveOrders.add(order);
        break;
      case 'lookup':
        if (exchange.has(order)) knownOrders.add(order);
        break;
      case 'receipt':
        ids.forEach(value => exchange.add(value));
        break;
      case 'page':
        ids.forEach(value => {
          naiveOrders.add(value);
          knownOrders.add(value);
        });
        break;
      case 'compare':
        exchange.forEach(value => knownOrders.add(value));
        break;
      default:
        throw new Error('Unknown event kind');
    }
    if (exchange.size) {
      return { text, venue: exchange.size, naive: naiveOrders.size, reconciled: knownOrders.size };
    }

    let reconciled = 0;
    for (const key of new Set([...fills.keys(), ...totals.keys()])) {
      const detail = [...(fills.get(key)?.values() ?? [])].reduce((sum, n) => sum + n, 0);
      const total = totals.get(key);
      if (total !== undefined && detail > total) throw new Error('Executions exceed final quantity');
      reconciled += total ?? detail;
    }
    return { text, venue: venueQty, naive: rawQty, reconciled };
  });
}
