# Notes for agents

Decisions in `src/` that look arbitrary but are deliberate. Background: pull request #894, issue #892.

## Unmount cleanup

- `useUnmount` cancels pending timers on unmount, and must stay an insertion effect. `useEffect` and `useLayoutEffect` are also cleaned up by StrictMode on mount and by a hidden `<Activity>`. Nothing re-arms a cancelled timer, so the transition gets stuck; the README's toggle-on-mount pattern under StrictMode shows it.
- A transition must carry on while its component is hidden. Re-arming on effect setup, a recorded deadline and an "unmounted" flag were all tried and dropped: they paused or muted hidden content, or took about 200 lines.
- The hook is read from a copy, `{ ...React }.useInsertionEffect`, on purpose. React 16 and 17 lack it and fall back to `useEffect`, and a static reference or named import fails their webpack 5 builds. String concatenation does not help, because rolldown folds it back into a static key.
- The namespace import makes rolldown emit `dist/cjs/_virtual/_rolldown/runtime.cjs`. That file is expected.
- `cancel` calls `cancelAnimationFrame` unconditionally. A guard was added and removed on purpose; an environment without the global has to stub it.

## Accepted limitations

Ask the maintainer before adding code for any of these.

- React 18.0 to 19.1: unmounting behind a Suspense fallback keeps the timer.
- React 17: a timer due in the same tick as the unmount fires once.
- `toggle` after unmount, or a call into the hook from inside `onStateChange`, can leave a timer that nothing cancels.
- Fast Refresh during a transition leaves the status stuck, in development only.
- If a component unmounts mid-transition, `onStateChange` is never called with the final status (`entered`, `exited` or `unmounted`). That is the fix for #892, so do not add the call back.

## Working here

- Tests run on one React version, and `legacyReact.test.ts` only checks that the fallback is chosen. Check older React against the built `dist/`.
- `vi.getTimerCount()` counts animation frames as well as timeouts. React does not re-render hidden `<Activity>` content until it is shown, so assert on `onStateChange` while hidden.
- `dist/` and `types/` are committed. Run `npm ci` first, then `npm run build` and `npm run prepare` after changing `src/`.
- Size matters: the README advertises it.
