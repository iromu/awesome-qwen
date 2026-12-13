# amqplib — AMQP 0.9.1 Client for Node.js (TypeScript)

## Overview

- **Verified against:** amqplib **v2.4.4** (2026-12-13, npm `latest`). Option names, type
  names and error strings below were read from the published package's `lib/`, `index.d.ts`,
  `lib/properties.d.ts` and `CHANGELOG.md` (gitHead `0e26d78`), and the type surface was
  proven with `tsc --strict`.
- **Installation:** `npm install amqplib`
- **Node.js:** v18+ required (`package.json` `engines.node: ">=18"`)
- **RabbitMQ:** the README states only amqplib `0.10.7`+ is compatible with RabbitMQ
  4.1.0 and later releases; 2.4.4 satisfies that. (Older brokers are not covered by the
  README's compatibility statement.)
- **Language:** JavaScript / TypeScript (built-in TypeScript definitions)
- **License:** MIT
- **GitHub:** https://github.com/amqp-node/amqplib
- **API Reference:** https://amqp-node.github.io/amqplib/
- **Changelog:** https://github.com/amqp-node/amqplib/blob/main/CHANGELOG.md

Does not implement AMQP 1.0 or AMQP 0-10.

> **Security upgrades.** Stay on ≥ 2.4.4. Three advisories shaped the 2.3–2.4 line:
> GHSA-37f9-7m79-6866 (2.3.0: malicious-broker frame DoS → `maxFrameSize` + frameMax
> minimum), GHSA-gfjv-mq5g-xjfw (2.3.2: deeply nested tables overflowed the stack;
> `__proto__` keys hijacked prototypes), and GHSA-87x3-r7m4-7rm7 (2.4.2: incomplete frames
> were re-copied on every socket read — quadratic in frame size).

### What changed since 2.3.1 (verified against CHANGELOG + source)

| Version | Change worth knowing |
|---------|----------------------|
| 2.3.2 | Nested field tables/arrays encode+decode **without recursion** (no depth limit). `__proto__` table keys decode as ordinary own properties. **Upgrade note:** headers received with a `__proto__` key now have it as an own property. |
| 2.3.3 | Numbers below -2^63, `NaN`, `-Infinity`, and non-integers with `|n| < 2^53` now encode as **doubles** in headers/`arguments` instead of throwing `RangeError`. Explicit `timestamp` of 2^64 / explicit `long` of 2^63 encode as the type's largest value. Larger numbers still throw. |
| 2.4.0 | A received table containing a `!` key (as a header/argument/array value) decodes as `{ '!': 'table', value: <the table> }`. New explicit type: `{ '!': 'table', value: {...} }` encodes a table whose keys are literal. **Upgrade note:** consumers reading a `!`-keyed table must read it from `value`. |
| 2.4.1 | Recovery hardening: a connection lost **during `setup`** now counts as a failed connect (emits `connect-failed`, reconnects); throwing event listeners are delivered to `handler-error` and recovery carries on; `close()` during `setup` closes the underlying connection; `null` for `initialDelay`/`maxDelay`/`factor`/`jitter` now uses the **default** (previously read as 0/1); overflowed backoff reports delay `0`, not `NaN`. **Upgrade note:** `initialDelay: null` used to reconnect immediately — pass `0` explicitly for that. |
| 2.4.2 | GHSA-87x3-r7m4-7rm7 fix: incomplete frames are buffered in a doubling buffer instead of being re-copied in full on every read. No API change. |
| 2.4.3 | `channel.close()`/`connection.close()` promises **always settle** once the channel/connection has closed, however the connection ended (socket death, heartbeat timeout, server close before CloseOk — previously the promise could hang forever). Fault-closed channels now emit `error` even if the connection ends first. An interrupted `channel.get` now rejects instead of hanging. Operations issued from a callback on a closing channel throw `IllegalOperationError: Channel closed` instead of being silently sent. **Upgrade note:** a throw while the connection closes its channels is now emitted as a connection `error` just before `close` (previously it could be an uncaught exception). |
| 2.4.4 | Field-table values tagged `L` (signed 64-bit, written by py-amqp — Celery/Kombu — for integers outside the 32-bit range) decode correctly; previously `Unexpected type tag "L"` closed the connection and the poisoned message failed every reconnect. Encoding still uses tag `l`. |

---

## TypeScript Setup

amqplib ships built-in TypeScript definitions (`index.d.ts` + `lib/properties.d.ts`,
`callback_api.d.ts` for the callback API) — no separate `@types/amqplib` package needed.

```typescript
import { connect, ChannelModel, Channel, ConfirmChannel } from 'amqplib';
// or, with esModuleInterop (the package is CommonJS):
import amqplib from 'amqplib';
```

For strict TypeScript projects, ensure `tsconfig.json` has:

```json
{
  "compilerOptions": {
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "target": "ES2020",
    "module": "NodeNext",
    "moduleResolution": "NodeNext"
  }
}
```

> **Naming trap (verified with tsc):** in the promise API the object returned by
> `connect()` is a **`ChannelModel`** (or `RecoveringChannelModel` with recovery). The
> exported `Connection` interface is only `{ readonly serverProperties: ServerProperties }`
> — annotating the connect result as `Connection` is a type error. (`amqplib/callback_api`
> declares its *own* `Connection` interface, which there *is* the model type.)

---

## API Styles

### Promise/Async API (Recommended for TypeScript)

```typescript
import { connect, ChannelModel } from 'amqplib';

const model: ChannelModel = await connect('amqp://localhost');
const channel: Channel = await model.createChannel();
```

`connect` has two overloads (index.d.ts):

```typescript
function connect(url: string | Options.Connect, socketOptions?: SocketOptions): Promise<ChannelModel>;
function connect(url: string | Options.Connect,
                 socketOptions: SocketOptions & { recovery: RecoveryOptions | true }): Promise<RecoveringChannelModel>;
```

### Callback API

```typescript
import amqplib from 'amqplib/callback_api';

amqplib.connect('amqp://localhost', (err: Error | null, connection) => {
  if (err) throw err;
  connection!.createChannel((err: Error | null, channel) => {
    if (err) throw err;
    // ...
  });
});
```

Both APIs provide the same operations. The promise API is recommended for TypeScript.

---

## Connection

### Connect options

The first argument is a URL string or `Options.Connect` (typed in
**`lib/properties.d.ts`**, not `index.d.ts`):

```typescript
interface Options.Connect {
  protocol?: string;       // 'amqp' or 'amqps'
  hostname?: string;
  port?: number;
  username?: string;
  password?: string;
  locale?: string;         // default 'en_US'
  frameMax?: number;       // outgoing frame size to negotiate (URL default: 131072)
  maxFrameSize?: number;   // cap on INCOMING frame payload (since 2.3.0; see below)
  heartbeat?: number;      // 0 disables heartbeats outright (2.0.0 breaking change);
                           // null/undefined accepts the server's suggestion
  vhost?: string;
  channelMax?: number;
  credentials?: { mechanism: string; response(): Buffer; username?: string; password?: string };
}
```

The second argument is `SocketOptions` — it **extends `tls.ConnectionOptions`**, so TLS
settings go directly on it (see TLS below), plus:

```typescript
interface SocketOptions extends tls.ConnectionOptions {
  noDelay?: boolean;
  timeout?: number;
  keepAlive?: boolean;
  keepAliveDelay?: number;
  clientProperties?: Record<string, unknown>;  // e.g. { connection_name: 'my-service' }
  credentials?: { mechanism: string; response(): Buffer; username?: string; password?: string };
}
```

### `maxFrameSize` (v2.3.0+, GHSA-37f9-7m79-6866)

Before 2.3.0 the client trusted the size in an incoming frame header and would buffer —
and repeatedly re-copy (until the 2.4.2 fix) — up to the 4 GiB that header can declare.
`maxFrameSize` bounds accepted frame payload **from the header alone**:

- Default: **64 MiB** (`DEFAULT_MAX_FRAME_SIZE = 64 * 1024 * 1024`), **or the negotiated
  `frameMax` when that is larger** and the option was not set — so raising the broker's
  `frame_max` needs no second option. (An explicitly set value is never raised.)
- `0` disables the limit.
- Validation at `connection.open`: must be an integer that is `0` or ≥ 4096
  (`FRAME_MIN_SIZE`), otherwise the connection fails with
  `TypeError: maxFrameSize must be 0 (no limit) or an integer of at least 4096; got X`.
- An oversized frame is refused with `Frame size N exceeds maxFrameSize M` and the
  connection closes.
- A server `connection.tune` with `frameMax` below 4096 (and not 0) is rejected with
  `Server frameMax N is below the protocol minimum 4096` — that guard is the
  GHSA-37f9-7m79-6866 fix; a non-compliant broker must be fixed, not worked around.
- Also settable as a URL query parameter: `amqp://host?maxFrameSize=1048576`. Only
  `/^\d+$/` values parse; anything else becomes `NaN` and fails validation.

> **Typing trap:** `maxFrameSize` is declared in `lib/properties.d.ts`
> (`Options.Connect`), **not** in `index.d.ts`. Grepping only `index.d.ts` finds nothing —
> that is a false zero, the option exists.

**Upgrade note:** a broker that legitimately sends an unsplit frame larger than the limit
(amqplib #784) now has that connection closed. Raise the value (preferred) or pass
`maxFrameSize: 0` to restore the old behaviour.

### Connection events

Plain `ChannelModel` events (index.d.ts): `close`, `error`, `blocked`, `unblocked`,
`update-secret-ok`, `handler-error`.

```typescript
model.on('error', (err: Error) => { /* protocol/socket errors */ });
model.on('blocked', (reason: string) => { /* broker flow control */ });
model.on('handler-error', (err: Error, eventName: string) => {
  console.error(`Uncaught exception in ${eventName} listener:`, err);
});
```

`connect` / `disconnect` / `connect-failed` / `reconnect-scheduled` / `reconnect-failed`
are events of the **recovering** model only — see the Recovery section.

### TLS Connection

`amqps://` makes amqplib call Node's `tls.connect(socketOptions)` — TLS options are passed
**directly** on the second argument (there is no `tls: () => ...` callback option):

```typescript
import * as fs from 'fs';
import { connect, ChannelModel } from 'amqplib';

const model: ChannelModel = await connect('amqps://localhost', {
  ca: [fs.readFileSync('/path/to/ca.pem')],
  cert: fs.readFileSync('/path/to/client-cert.pem'),
  key: fs.readFileSync('/path/to/client-key.pem'),
  rejectUnauthorized: true,   // default; verify the server certificate
});
```

---

## Opt-in Recovery (Automatic Reconnection)

```typescript
import { connect, ChannelModel, RecoveringChannelModel, RecoveryOptions } from 'amqplib';

interface RecoveryOptions {   // defaults from index.d.ts / lib/recovery.js
  initialDelay?: number;       // ms before first retry. Default: 100
  maxDelay?: number;           // ms cap on the retry delay. Default: 30000
  factor?: number;             // backoff multiplier. Default: 2
  jitter?: number;             // randomization factor 0–1. Default: 0.2
  maxRetries?: number;         // after the first successful connect. Default: Infinity
  initialMaxRetries?: number;  // before the first successful connect (2.2.0+).
                               // Default: the value of maxRetries
  setup?: (model: ChannelModel) => Promise<void>
        | ((model: ChannelModel, done: (err?: Error) => void) => void);
                               // called after each successful (re)connection
  waitForConnect?: boolean;    // 2.1.0+: when false, connect() resolves with the
                               // recovering model immediately, before the first
                               // successful connection. Default: true
  calculateDelay?: (attempt: number) => number;  // 2.2.0+: custom delay strategy
}

const recovering: RecoveringChannelModel =
  await connect(url, { recovery: { initialDelay: 200, maxDelay: 5000, setup } });
```

- The built-in delay genuinely respects `maxDelay`: the exponential base is capped at
  `maxDelay / (1 + jitter)` so the jittered result never exceeds the cap (2.2.0). With
  defaults the steady-state delay spreads over 20–30 s rather than 24–36 s.
- `calculateDelay(attempt)` (attempt starts at 1) **bypasses `maxDelay`** — bound it inside
  your own function. If it throws or returns a non-finite/negative value, recovery gives up
  as if `maxRetries` were exhausted: the initial connect fails with the error and
  `reconnect-failed` is emitted (`calculateDelay must return a finite, non-negative number
  of milliseconds (got X)` is the thrown message).
- `initialMaxRetries` bounds retries *before* the first successful connection separately
  from `maxRetries`, so startup can fail fast while steady-state recovery retries
  indefinitely.
- With `waitForConnect: false`, `connect()` returns before the broker is reachable, so
  `connect`, `connect-failed` and `reconnect-scheduled` listeners can be attached before
  the first attempt, and `close()` can cancel it. Await the first connection with the
  **`waitForConnect(): Promise<this>` method** on the recovering model (option and method
  share the name — they are different things). `createChannel()` can be called straight
  away; channel operations wait for a connection internally.
- **2.4.1:** `null` for `initialDelay`/`maxDelay`/`factor`/`jitter` now uses the default
  (previously `null` was read as 0 — or 1 for `factor`). A connection lost *during*
  `setup` counts as a failed connect (emits `connect-failed`, then reconnects). Throws
  from your event listeners are delivered to a `handler-error` listener on the recovering
  connection and recovery carries on. `close()` called during `setup` closes the
  underlying connection immediately; a second `close()` resolves once the connection has
  closed.
- **Recovering-model events:** `connect(model)`, `disconnect(err)`, `connect-failed(err)`,
  `reconnect-scheduled({ attempt, delay, error })`, `reconnect-failed(err)`, `blocked`,
  `unblocked`, `error`, `update-secret-ok`.
- An `error` listener is **still required** with recovery (README): the recovering
  connection emits `error` before `disconnect`, and without a listener the process exits
  even though recovery would have reconnected.
- Operations attempted after recovery gives up (`reconnect-failed`) reject with that
  failure instead of hanging forever (2.2.0).

```typescript
// Fail fast on a bad broker at boot, then keep retrying at runtime.
const model = await connect(url, {
  recovery: {
    initialDelay: 200, maxDelay: 5000, factor: 2, jitter: 0.2,
    initialMaxRetries: 3,   // give up quickly if we never connected at all
    maxRetries: 1000,       // ~1.4 days at the 20-30s steady-state delay; use Infinity
                            // only if you also alert on 'reconnect-scheduled'
    async setup(m) { /* re-declare topology + re-consume: recovery rebuilds channels */ },
  },
});
model.on('error', (err) => console.error('connection error:', err.message));
```

Bound `maxRetries` deliberately. An unbounded value (`Infinity`) keeps a process limping
while its consumers are silently dead, so pair it with a `reconnect-scheduled` counter and
a `reconnect-failed` alert; otherwise choose a budget long enough to ride out a planned
broker restart and short enough that a genuinely lost broker still surfaces.

---

## Channel Operations

All signatures below are the promise-API surface from `index.d.ts` (verified with tsc).

### Creating channels

```typescript
const channel: Channel = await model.createChannel();
const confirmChannel: ConfirmChannel = await model.createConfirmChannel();
await channel.close();
await model.updateSecret(newSecret: Buffer, reason: string);
```

`createChannel(options?)` / `createConfirmChannel(options?)` take `ChannelOptions`:

```typescript
interface ChannelOptions {
  highWaterMark?: number;  // channel write-buffer high-water mark in encoded frames
                           // (default 1024). publish() returns true once the buffer
                           // is full; the channel then emits 'drain' when it empties.
}
```

### Declaring a queue

```typescript
import { Options, Replies } from 'amqplib';

interface Options.AssertQueue {
  exclusive?: boolean;        // connection-only (default: false)
  durable?: boolean;          // survive broker restart (default: false)
  autoDelete?: boolean;       // delete when last consumer unsubscribes (default: false)
  arguments?: any;            // x-queue-type, x-dead-letter-exchange, ...
  messageTtl?: number;
  expires?: number;
  deadLetterExchange?: string;
  deadLetterRoutingKey?: string;
  maxLength?: number;
  maxPriority?: number;
  overflow?: string;          // 'drop-head' | 'reject-publish' | 'reject-publish-dlx'
  queueMode?: string;
}

const result: Replies.AssertQueue = await channel.assertQueue(
  queue?: string,             // empty/omitted = broker-generated name
  options?: Options.AssertQueue,
);
// Replies.AssertQueue = { queue: string; messageCount: number; consumerCount: number }
```

**Common queue arguments** (broker-side, passed via `arguments`):

```typescript
const queueArgs = {
  'x-queue-type': 'quorum',                   // queue type
  'x-dead-letter-exchange': 'dlx',            // DLX
  'x-dead-letter-routing-key': 'dl-key',      // DLX routing key
  'x-message-ttl': 60000,                     // 60s per-message TTL
  'x-max-length': 10000,                      // max 10,000 messages
  'x-max-length-bytes': 50 * 1024 * 1024,     // 50MB max size
  'x-delivery-limit': 5,                      // max delivery attempts (quorum)
  'x-consumer-timeout': 300000,               // consumer inactivity timeout (quorum)
  'x-max-priority': 10,                       // max priority level
};
```

### Exchanges

```typescript
// type union per index.d.ts:
'direct' | 'topic' | 'headers' | 'fanout' | 'match' | string

interface Options.AssertExchange {
  durable?: boolean;
  internal?: boolean;           // not accepting publisher messages
  autoDelete?: boolean;
  alternateExchange?: string;
  arguments?: any;
}

await channel.assertExchange('orders', 'direct', { durable: true });  // → Replies.AssertExchange { exchange }
await channel.checkExchange('orders');                                // → Replies.Empty
await channel.deleteExchange('orders', { ifUnused: true });           // Options.DeleteExchange { ifUnused? }
```

### Bindings

```typescript
// There is no assertBinding()/unbind() — the real methods are:
await channel.bindQueue('order-processing', 'orders', 'order.created', args?);  // → Replies.Empty
await channel.unbindQueue('order-processing', 'orders', 'order.created');
await channel.bindExchange('destination', 'source', 'pattern', args?);          // exchange-to-exchange
await channel.unbindExchange('destination', 'source', 'pattern');
```

### Queue maintenance

```typescript
await channel.checkQueue('tasks');                       // → Replies.AssertQueue
await channel.purgeQueue('tasks');                       // → Replies.PurgeQueue { messageCount }
await channel.deleteQueue('tasks', { ifUnused: true, ifEmpty: true });
                                                         // → Replies.DeleteQueue { messageCount }
```

### Publishing

```typescript
interface Options.Publish {
  expiration?: string | number;
  userId?: string;
  CC?: string | string[];
  BCC?: string | string[];
  mandatory?: boolean;          // basic.return if unroutable
  persistent?: boolean;
  deliveryMode?: boolean | number;  // 2 = persistent
  contentType?: string;
  contentEncoding?: string;
  headers?: any;
  priority?: number;            // 0-255
  correlationId?: string;
  replyTo?: string;
  messageId?: string;
  timestamp?: number;
  type?: string;
  appId?: string;
}
// NOTE: there is no `immediate` option, and no type named PublisherProperties.

channel.publish(exchange, routingKey, content: Buffer, options?): boolean;
channel.sendToQueue(queue, content: Buffer, options?): boolean;  // shorthand for publish('', queue, ...)
```

- **`content` must be a `Buffer`** — a string throws `TypeError: content is not a buffer`
  (verified in `lib/connection.js`). Use `Buffer.from(...)`.
- **Return value:** `true` when the internal write buffer is full — a backpressure signal.
  Listen for the channel `drain` event and resume.
- Headers/`arguments` tables are subject to the encoding rules in "Field-table encoding
  behavior" below (64 KiB buffer `RangeError`, `!`/`__proto__`/`L` handling).

### Consuming

```typescript
interface Options.Consume {
  consumerTag?: string;
  noLocal?: boolean;
  noAck?: boolean;          // auto-ack (default: false)
  exclusive?: boolean;
  priority?: number;
  arguments?: any;          // consumer arguments (e.g. x-stream-offset for streams)
}
// NOTE: prefetch is NOT a consume option — it is channel.prefetch().
// There is no consumePriority() method.

const ok: Replies.Consume = await channel.consume(
  'tasks',
  (msg: ConsumeMessage | null) => { /* ... */ },
  { consumerTag: 'my-worker' },
);
// Replies.Consume = { consumerTag: string }
```

- `msg === null` means the consumer was cancelled (e.g. queue deleted) — always guard.
- `ConsumeMessage.fields` adds `consumerTag: string` to the common fields.

### Getting a single message (polling)

```typescript
const msg = await channel.get('tasks', { noAck: true });  // Options.Get { noAck? }
// → Promise<GetMessage | false>; GetMessage.fields.messageCount: number
```

Since 2.4.3 a `get` whose message content never fully arrives (channel/connection closed
mid-get) **rejects** instead of hanging.

### Acknowledging — read the defaults

```typescript
channel.ack(message, allUpTo?);            // void
channel.ackAll();                          // void
channel.nack(message, allUpTo?, requeue?); // void  ← signature!
channel.nackAll(requeue?);                 // void
channel.reject(message, requeue?);         // void
```

> **`requeue` defaults to `true` when omitted** (verified in `lib/api_args.js`:
> `requeue === undefined ? true : requeue`). The second argument of `nack` is
> **`allUpTo`, not `requeue`**. So `channel.nack(msg, false)` — a common mistake —
> requeues the message; it does **not** dead-letter it. To send a failed message to a DLX:
>
> ```typescript
> channel.nack(msg, false, false);  // allUpTo=false, requeue=false
> // or equivalently:
> channel.reject(msg, false);
> ```

### QoS (prefetch)

```typescript
await channel.prefetch(count: number, global?: boolean);  // → Replies.Empty
// 0 = unlimited; global=false → per-consumer (RabbitMQ 3.3.0+), true → per-channel
await channel.recover();  // requeue unacked messages (→ Replies.Empty)
```

### Cancelling a consumer

```typescript
const ok: Replies.Cancel = await channel.cancel(consumerTag);  // { consumerTag }
// (2.2.1: the reply is typed Replies.Cancel in both APIs; it used to claim Replies.Empty)
```

### Channel events

`close`, `error`, `drain`, `ack` (`{deliveryTag, multiple}`), `nack`
(`{deliveryTag, multiple, requeue}`), `cancel` (`{consumerTag}`), `delivery`
(`ConsumeMessage`), `return` (`Message`), `handler-error` (`(err, eventName)`).

```typescript
channel.on('error', (err: Error) => { /* protocol errors */ });
channel.on('handler-error', (err: Error, eventName: string) => {
  console.error(`Uncaught exception in ${eventName} handler:`, err);
});
```

Without `handler-error` listeners, throws in user callbacks may silently fail or close
the channel; since 2.4.3 a throw while the connection is closing its channels is emitted
as a connection `error` just before the connection's `close`.

---

## Message shape

```typescript
interface Message {
  content: Buffer;
  fields: MessageFields;          // deliveryTag, redelivered, exchange, routingKey
                                  // (+ messageCount? for get, consumerTag? generally)
  properties: MessageProperties;  // contentType, contentEncoding, headers, deliveryMode,
                                  // priority, correlationId, replyTo, expiration,
                                  // messageId, timestamp, type, userId, appId, clusterId
}
// ConsumeMessage extends Message: fields.consumerTag: string
// GetMessage extends Message:    fields.messageCount: number
```

The message properties (contentType, headers, messageId, ...) live on **`properties`**,
not on `fields` — `fields` carries only the delivery metadata.

`MessagePropertyHeaders` types the dead-letter headers: `x-first-death-exchange`,
`x-first-death-queue`, `x-first-death-reason`, `x-death?: XDeath[]`. Note `XDeath.time`
is typed `{ '!': 'timestamp', value: number }` — the explicit-timestamp wrapper (see
below).

---

## Publisher Confirms

**There is no `channel.confirm()` method** (verified: not in `index.d.ts`, not at runtime
in `lib/`). Confirms come from a **confirm channel**:

```typescript
const confirmChannel = await model.createConfirmChannel();

// Per-message callback form:
confirmChannel.publish('orders', 'order.created', content, { deliveryMode: 2 },
  (err, ok) => { if (err) { /* nack / retry */ } else { /* ack */ } });

// Batch form:
await confirmChannel.waitForConfirms();  // resolves when ALL outstanding are acked
```

- `waitForConfirms()` **always fails with `channel closed`** after the channel closes with
  unconfirmed messages (2.2.1); before that it could report false success.
- The callback API's `waitForConfirms` callback is required in the TS declarations
  (2.2.1).
- Backpressure: `publish` returns `true` when the buffer is full — listen for `drain`.

---

## Field-table encoding behavior (2.3.x–2.4.x)

Verified against `lib/codec.js` at 2.4.4:

- **64 KiB buffer:** an encoded headers/`arguments` table that exceeds the encoding buffer
  throws `RangeError: Encoded field table (headers or arguments) exceeds the N byte
  encoding buffer` from `publish` (since 2.3.1; before that a string/Buffer value crossing
  the boundary was silently truncated and the broker closed the connection with 541
  `INTERNAL_ERROR` after `publish` had returned).
- **Numbers (2.3.3):** values ≥ 2^63, < -2^63, `NaN`, and non-integers with `|n| < 2^53`
  encode as doubles in tables. An explicit `timestamp` of 2^64 or explicit `long` of 2^63
  encodes as the largest value of that type; larger still throws `RangeError`. A received
  table can now be published back without loss.
- **`!` keys (2.4.0):** a received table (as a header/argument/array value) containing a
  `!` key decodes as `{ '!': 'table', value: <the table> }` so it can be told apart from
  an explicit type like `{ '!': 'timestamp', value: 1 }`. To publish a table whose keys
  are literal (possibly including `!`), use the explicit type `{ '!': 'table', value }`.
  A `!` key at the top level of `headers` still decodes as before.
- **`__proto__` (2.3.2):** decoded as an ordinary own property (`Object.defineProperty`),
  never as a prototype mutation.
- **Depth (2.3.2):** nested tables/arrays encode and decode iteratively — no recursion, no
  depth limit (GHSA-gfjv-mq5g-xjfw).
- **`L` tag (2.4.4):** decodes as a signed 64-bit integer alongside `l` (py-amqp/Celery/
  Kombu write large integers with `L`). Encoding always writes `l`.

---

## Complete TypeScript Example

```typescript
import { connect, Channel, ChannelModel, ConfirmChannel, ConsumeMessage } from 'amqplib';

interface Order { orderId: number; status: string; timestamp: number; }

class RabbitMQService {
  private model: ChannelModel | null = null;
  private confirmChannel: ConfirmChannel | null = null;
  private channel: Channel | null = null;

  async connect(url = 'amqp://localhost'): Promise<void> {
    this.model = await connect(url, {
      clientProperties: { connection_name: 'awesome-qwen-app' },
    });

    this.model.on('error', (err) => console.error('Connection error:', err));
    this.model.on('close', () => console.log('Connection closed'));

    this.channel = await this.model.createChannel();
    this.channel.on('error', (err) => console.error('Channel error:', err));
    this.confirmChannel = await this.model.createConfirmChannel();
  }

  async setupTopology(): Promise<void> {
    if (!this.channel) throw new Error('Channel not initialized');

    await this.channel.assertExchange('orders', 'direct', { durable: true });
    await this.channel.assertQueue('order-processing', {
      durable: true,
      arguments: {
        'x-queue-type': 'quorum',
        'x-dead-letter-exchange': 'order-dlx',
        'x-message-ttl': 60000,
        'x-max-length': 10000,
      },
    });
    await this.channel.bindQueue('order-processing', 'orders', 'order.created');

    await this.channel.assertExchange('order-dlx', 'fanout', { durable: true });
    await this.channel.assertQueue('order-failed', { durable: true });
    await this.channel.bindQueue('order-failed', 'order-dlx', '');
  }

  async publishOrder(order: Order): Promise<void> {
    if (!this.confirmChannel) throw new Error('Confirm channel not initialized');

    const backpressured = this.confirmChannel.publish(
      'orders', 'order.created',
      Buffer.from(JSON.stringify(order)),
      { contentType: 'application/json', deliveryMode: 2, messageId: `order-${order.orderId}` },
    );
    if (backpressured) {
      await new Promise<void>((resolve) => {
        this.confirmChannel!.once('drain', () => resolve());
      });
      this.confirmChannel.publish(
        'orders', 'order.created', Buffer.from(JSON.stringify(order)),
        { contentType: 'application/json', deliveryMode: 2 },
      );
    }
    await this.confirmChannel.waitForConfirms();
  }

  async consumeOrders(handler: (order: Order) => Promise<void>): Promise<void> {
    if (!this.channel) throw new Error('Channel not initialized');
    await this.channel.prefetch(10);

    await this.channel.consume('order-processing', async (msg: ConsumeMessage | null) => {
      if (!msg) return;  // consumer cancelled
      try {
        const order: Order = JSON.parse(msg.content.toString());
        await handler(order);
        this.channel!.ack(msg);
      } catch (error) {
        console.error('Failed to process order:', error);
        // allUpTo=false, requeue=false → dead-lettered. (nack(msg, false) would REQUEUE!)
        this.channel!.nack(msg, false, false);
      }
    });
  }

  async close(): Promise<void> {
    // Since 2.4.3 these always settle, even if the connection died mid-close.
    if (this.channel) await this.channel.close();
    if (this.model) await this.model.close();
  }
}
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Connection refused | Ensure RabbitMQ is running (`rabbitmq-server`) |
| Channel exceptions | Check queue/exchange names, permissions, and arguments |
| Buffer full | Check the `true` return of `publish()`/`sendToQueue()`; listen for `drain` |
| Silent failures | Always register `handler-error` listeners on models and channels |
| Missing confirmations | Use `createConfirmChannel()` — there is no `channel.confirm()` in the promise API |
| TypeScript type errors | amqplib ships built-in types; don't install `@types/amqplib` |
| Consumer not receiving messages | Check binding keys, routing keys, and queue durability |
| `Frame size N exceeds maxFrameSize M`, connection closed | Broker sent an unsplit frame above the 64 MiB default; raise `maxFrameSize` (or the URL query param) — prefer raising over `0` (2.3.0+) |
| `Server frameMax N is below the protocol minimum 4096` | Non-compliant broker `connection.tune`; this is the GHSA-37f9-7m79-6866 guard — fix the broker config rather than the client |
| `maxFrameSize must be 0 (no limit) or an integer of at least 4096; got X` | Invalid option value (including a non-numeric URL query param, which parses as `NaN`) |
| `publish()` returns but the broker closes the connection with 541 `INTERNAL_ERROR` | Pre-2.3.1 behavior: an encoded table crossed the 64 KiB buffer and was truncated. From 2.3.1 `publish` throws `RangeError: Encoded field table (headers or arguments) exceeds the N byte encoding buffer` instead |
| Poison messages loop forever despite `nack(msg, false)` | `requeue` defaults to **true** and the 2nd arg is `allUpTo`. Use `nack(msg, false, false)` or `reject(msg, false)` |
| `Unexpected type tag "L"` closes the connection, message requeued, every reconnect fails the same | Producer wrote a `L`-tagged 64-bit integer (py-amqp/Celery/Kombu). Fixed in 2.4.4 — upgrade |
| `Maximum call stack size exceeded` decoding deep message headers | Pre-2.3.2 recursion limit (GHSA-gfjv-mq5g-xjfw). Fixed in 2.3.2 — upgrade |
| Client buffers gigabytes for a slow-dripping frame | Pre-2.4.2 quadratic re-copy (GHSA-87x3-r7m4-7rm7). Fixed in 2.4.2 — upgrade |
| `channel.close()` / `connection.close()` never resolves when the broker dies mid-shutdown | Pre-2.4.3 hang. Fixed in 2.4.3: close settles once the channel/connection has closed, however it ended |
| `IllegalOperationError: Channel closed` from a retry loop in an error callback | 2.4.3: operations issued on a closing channel are refused instead of being silently sent. Re-create the channel/model instead of retrying on it |
| `calculateDelay must return a finite, non-negative number of milliseconds (got X)` | Custom recovery delay returned an invalid value; recovery gives up as if `maxRetries` were exhausted (2.2.0+) |
| `content is not a buffer` TypeError | `publish`/`sendToQueue` content must be a `Buffer`, not a string |
| `waitForConfirms` never calls back / reports false success | Pre-2.2.1 bug; it now always fails with `channel closed` after the channel closes with unconfirmed messages. The callback API's callback is required in the TS declarations |
| `channel.cancel()` gives you `{}` | Pre-2.2.1 typed the reply as `Replies.Empty`; it is now `Replies.Cancel` (`{ consumerTag }`) in both APIs |
| Recovery stops reconnecting after a `setup` failure / process crashes on socket error during setup | Pre-2.4.1 bug; a connect lost during `setup` now counts as a failed connect and recovery continues (2.4.1) |

---

## External Resources

- **Full API Reference:** https://amqp-node.github.io/amqplib/channel_api.html
- **Changelog:** https://github.com/amqp-node/amqplib/blob/main/CHANGELOG.md
- **Repository:** https://github.com/amqp-node/amqplib
- **Issues:** https://github.com/amqp-node/amqplib/issues