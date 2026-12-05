/**
 * ⚠️ WARNING: INTERNAL TYPES
 *
 * These types are INTERNAL and NOT intended for public use.
 * They may CHANGE WITHOUT NOTICE and do NOT follow semver rules.
 *
 * ❌ Do NOT extend or derive types from these.
 *
 * Single-character property names are used intentionally
 * to MINIMIZE bundle size and reduce internal overhead.
 */

import * as React from 'react';
import type { TransitionOptions, TransitionState } from './types';

export const PRE_ENTER = 0;
export const ENTERING = 1;
export const ENTERED = 2;
export const PRE_EXIT = 3;
export const EXITING = 4;
export const EXITED = 5;
export const UNMOUNTED = 6;

/** @internal [INTERNAL ONLY – DO NOT USE] */
export type Status =
  | typeof PRE_ENTER
  | typeof ENTERING
  | typeof ENTERED
  | typeof PRE_EXIT
  | typeof EXITING
  | typeof EXITED
  | typeof UNMOUNTED;

/** @internal [INTERNAL ONLY – DO NOT USE] */
export type State = {
  /** @internal status code */
  $: Status;
} & TransitionState;

export interface Config {
  /** @internal setTimeout Id */
  t?: number;
  /** @internal requestAnimationFrame Id */
  r: number;
}

export interface TransitionStateRef extends Config {
  /** @internal the latest state */
  s: State;
}

export interface TransitionMapRef<TKey> {
  /** @internal the latest state map */
  m: Map<TKey, State>;
  /** @internal the config map */
  c: Map<TKey, Config>;
}

export type SetTimeout = WindowOrWorkerGlobalScope['setTimeout'];

export const STATUS = [
  'preEnter',
  'entering',
  'entered',
  'preExit',
  'exiting',
  'exited',
  'unmounted'
] as const;

export const getState = (status: Status): State => ({
  $: status,
  status: STATUS[status],
  isEnter: status < PRE_EXIT,
  isMounted: status !== UNMOUNTED,
  isResolved: status === ENTERED || status > EXITING
});

export const startOrEnd = (unmounted: boolean | undefined) => (unmounted ? UNMOUNTED : EXITED);

export const getEndStatus = (status: Status, unmountOnExit: boolean | undefined) => {
  switch (status) {
    case ENTERING:
    case PRE_ENTER:
      return ENTERED;

    case EXITING:
    case PRE_EXIT:
      return startOrEnd(unmountOnExit);
  }
};

export const getTimeout = (timeout: TransitionOptions['timeout']) =>
  typeof timeout === 'object' ? [timeout.enter, timeout.exit] : [timeout, timeout];

export const cancel = (config: Config) => {
  clearTimeout(config.t);
  cancelAnimationFrame(config.r);
};

/**
 * An effect which is only used for its cleanup, to cancel what is pending on unmount.
 * An insertion effect is cleaned up on unmount alone, whereas other effects are also cleaned up
 * by StrictMode and while hidden by Activity, where a pending transition has to carry on.
 * It was added in React 18; earlier versions have neither of those, so a plain effect does.
 * It is read from a copy of React, as bundlers reject a missing export on those versions.
 */
export const useUnmount = { ...React }.useInsertionEffect || React.useEffect;

export const nextTick = (callback: () => void, config: Config) => {
  config.r = requestAnimationFrame(() => {
    config.r = requestAnimationFrame(callback);
  });
};
