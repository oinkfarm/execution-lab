# Execution Lab

[Open the interactive replay](https://oinkfarm.github.io/execution-lab/)

An exchange fills 10 units. A recovery job reads the completed order. The execution stream catches up a few seconds later. Both messages have unique IDs. Why does the ledger say 20?

Step through the messages and compare the exchange, a naive consumer and a reconciled consumer. Each scenario opens at its final state. Use **Reset** then **Step** to inspect each decision.

| Replay | Failure | Check |
| --- | --- | --- |
| [Delayed event](https://oinkfarm.github.io/execution-lab/#delayed) | Snapshot and execution both booked | Represent a completed order once |
| [Partial fills](https://oinkfarm.github.io/execution-lab/#partial) | Two trades plus their summary | Preserve both trades |
| [Duplicate delivery](https://oinkfarm.github.io/execution-lab/#duplicate) | A replayed message | Scope execution identity to the order |
| [API timeout](https://oinkfarm.github.io/execution-lab/#timeout) | Second order after a lost acknowledgement | Look up the first request |
| [History gap](https://oinkfarm.github.io/execution-lab/#missing) | Locally valid, incomplete archive | Compare independent cancellation receipts |
| [Position discrepancy](https://oinkfarm.github.io/execution-lab/#mismatch) | Stream missed a trade | Recover the specific execution |

## Run locally

Use Node.js 22 for the tests and any static HTTP server for the UI.

```sh
node --test engine.test.mjs
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/. The demo runs in the browser with synthetic events. It has no exchange or account connection.

## Model

The [reducer](engine.mjs) tracks integer quantities on a single instrument, in one direction, with a flat starting position. It treats the final, immutable order total as authoritative and retains detailed execution evidence. Conflicting amounts throw an error. A real adapter needs venue-specific ID scope, decimal arithmetic, corrections, fees, persistence and freshness checks.

The timeout example counts orders. Exchange shows orders accepted on the single-request path, naive counts requests issued including the retry, and reconciled counts confirmed orders. The history example counts known cancellations. A missing archived row stays missing even after a receipt establishes the true count.

All six timelines have [step-by-step assertions](engine.test.mjs), including out-of-order delivery and conflicting evidence. To add an example, define its events, specify the expected counts after each step and run the test suite.

Built by [Michael Celary](https://michael-celary.lemonycustard6.chatgpt.site/) with AI assistance. MIT licensed.
