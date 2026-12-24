# Fix undo and redo being ignored when the system clock goes backwards

**Status:** not started. Found while investigating flaky e2e tests on
PR #1313, which did not introduce it.

## The bug

The app uses wall-clock time (`Date.now()`, `new Date().getTime()`) to measure
short intervals. When the system clock moves back, `now - last` goes negative,
so the "has enough time passed?" check fails until the clock catches up. For a
jump of 2.5 seconds, **undo and redo do nothing** for about 2.5 seconds, with no
message. History itself is intact.

Who can hit it: anyone whose clock moves back, such as WSL2 or VMs that correct
their clock, NTP corrections, or a manual time change. Setting the clock back by
an hour would block undo for about an hour. How common this is outside WSL2 is
unknown. Daylight saving changes don't trigger it, because these values ignore
time zones.

## Where to fix it

Use `performance.now()`, which never goes backwards, for interval checks:

| Code | Check | Effect of a jump | Priority |
| --- | --- | --- | --- |
| `HistoryService.isLoadStateAllowed_` and `loadState` | `LOAD_STATE_INTERVAL` (50ms), `lastLoadState` | Undo and redo ignored | High |
| `PreviewController.shouldRender_` and `render` | `RENDER_MINIMUM_DELAY` (300ms), `lastRenderTime` | Forced preview refresh delayed | Low |
| `FunctionUtils.throttle` | Interval passed by the caller, used by `CurrentColorsService` | Update delayed, not lost | Low |

`lastLoadState` starts at -1. `performance.now()` starts near 0 when the page
loads, so check the first undo still works.

**Leave these on `Date.now()`:** they are real timestamps, not intervals.

- `BackupService`
- `IndexedDbStorageService` and `LocalStorageService`
- `BaseSelection.time`, which is compared across tabs, and `performance.now()`
  isn't comparable between pages

`DrawingLoop.loop_` already handles this with `Math.max(0, ...)`, from commit
`a6d2a5b` ("Fix preview freezing when the system clock goes backwards"). It keeps
using `Date.now()`, which is fine because it only needs to avoid a negative delta.
Switching the code above to `performance.now()` is simpler than repeating that
clamp, because those checks would otherwise have to handle a negative result too.

## Evidence

All on WSL2. A script comparing wall-clock and monotonic time measured the clock
jumping back about 2.48 seconds every 32 seconds or so.

## How to reproduce

**Check your machine's clock:** run this alongside the tests. It prints a line for
each jump.

```python
import time
wall, mono = time.time(), time.monotonic()
while True:
    time.sleep(0.02)
    w, m = time.time(), time.monotonic()
    drift = (w - wall) - (m - mono)
    if abs(drift) > 0.02:
        print(f"jump {drift * 1000:+.0f}ms", flush=True)
    wall, mono = w, m
```

**Move the clock from a test:** this replaces `Date` before the app loads, then
`window.__jump(-2500)` moves the clock back. It works on any machine.

```ts
await page.addInitScript(() => {
  const RealDate = Date;
  let offset = 0;
  (window as any).__jump = (ms: number) => { offset += ms; };
  class ShiftedDate extends RealDate {
    constructor(...args: any[]) {
      if (args.length) {
        super(...(args as [any]));
      } else {
        super(RealDate.now() + offset);
      }
    }
    static now() { return RealDate.now() + offset; }
  }
  (window as any).Date = ShiftedDate;
});
```

## Plan

1. Write the tests below and confirm they fail on the current code.
2. Switch the code in "Where to fix it" to `performance.now()`.
3. Run the full suite without retries a few times on WSL2, with the clock script
   running, and confirm there are no failures:
   `npx playwright test --retries=0 --reporter=line`

## Tests to add

Follow `.claude/skills/e2e-tests/SKILL.md`. It needs a spec claim, so add for
example `undo-redo.clock-backwards` to the spec.

- Move the clock back between two undo presses: the second undo still applies.

`page.clock` may not suit these: it also fakes `performance.now()`, and after the
fix the app would measure time with it, so check how it behaves. The script above
only replaces `Date`, which is what a real jump affects.

## Cleanup after the fix

- Remove the retry and the `TODO` from the `undo-redo.cap` test in
  `tests/e2e/playwright/integration/undo-redo/test-undo-redo.spec.ts`.
- Remove the clock entry from "Undo and redo" in `docs/known-issues.md`.
- Delete this file.
