import { useState, useCallback, useEffect } from 'react';
import type { TransitionOptions, TransitionResult } from './types';
import type { Status, State, TransitionStateRef } from './internal';
import {
  PRE_ENTER,
  ENTERING,
  ENTERED,
  PRE_EXIT,
  EXITING,
  startOrEnd,
  getState,
  getEndStatus,
  getTimeout,
  nextTick,
  cancel,
  type SetTimeout
} from './internal';

const updateState = (
  status: Status,
  setState: (newState: State) => void,
  ref: TransitionStateRef,
  onChange: TransitionOptions['onStateChange']
) => {
  cancel(ref);
  const state = getState(status);
  setState(state);
  ref.s = state;
  onChange?.({ current: state });
};

export const useTransitionState = ({
  enter = true,
  exit = true,
  preEnter,
  preExit,
  timeout,
  initialEntered,
  mountOnEnter,
  unmountOnExit,
  onStateChange: onChange
}: TransitionOptions = {}): TransitionResult => {
  const [state, setState] = useState(() =>
    getState(initialEntered ? ENTERED : startOrEnd(mountOnEnter))
  );
  const [ref] = useState<TransitionStateRef>({ s: state, r: 0 });
  const [enterTimeout, exitTimeout] = getTimeout(timeout);

  useEffect(() => {
    // Cleanup also runs without a real unmount (StrictMode, Activity), so setup re-arms
    // what the current status is waiting on. It cancels first because toggle may have
    // already armed it before this effect ran.
    cancel(ref);
    ref.a?.(ref.s.$);
    return () => cancel(ref);
  }, [ref]);

  const endTransition = useCallback(() => {
    const status = getEndStatus(ref.s.$, unmountOnExit);
    if (status) updateState(status, setState, ref, onChange);
  }, [onChange, unmountOnExit, ref]);

  const toggle = useCallback(
    (toEnter?: boolean) => {
      const arm = (status: Status) => {
        switch (status) {
          case ENTERING:
            if (enterTimeout! >= 0) ref.t = (setTimeout as SetTimeout)(endTransition, enterTimeout);
            break;

          case EXITING:
            if (exitTimeout! >= 0) ref.t = (setTimeout as SetTimeout)(endTransition, exitTimeout);
            break;

          case PRE_ENTER:
          case PRE_EXIT:
            nextTick(() => transitState((status + 1) as Status), ref);
            break;
        }
      };

      const transitState = (status: Status) => {
        updateState(status, setState, ref, onChange);
        (ref.a = arm)(status);
      };

      const enterStage = ref.s.isEnter;
      if (typeof toEnter !== 'boolean') toEnter = !enterStage;

      if (toEnter) {
        !enterStage && transitState(enter ? (preEnter ? PRE_ENTER : ENTERING) : ENTERED);
      } else {
        enterStage &&
          transitState(exit ? (preExit ? PRE_EXIT : EXITING) : startOrEnd(unmountOnExit));
      }
    },
    [
      ref,
      endTransition,
      onChange,
      enter,
      exit,
      preEnter,
      preExit,
      enterTimeout,
      exitTimeout,
      unmountOnExit
    ]
  );

  return [state, toggle, endTransition];
};
