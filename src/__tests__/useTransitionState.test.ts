import { Activity, StrictMode, createElement, useEffect, type ReactNode } from 'react';
import { renderHook, act, waitFor, type RenderHookOptions } from '@testing-library/react';
import { STATUS } from './testUtils';
import type { TransitionResult, TransitionOptions, TransitionStatus, TransitionState } from '../';
import { useTransitionState } from '../';

const getOnChangeParams = (status: TransitionStatus) => ({
  current: expect.objectContaining({ status }) as TransitionState
});

class Result {
  readonly result: { current: TransitionResult };

  constructor(result: { current: TransitionResult }) {
    this.result = result;
  }

  get length() {
    return this.result.current.length;
  }

  get state() {
    return this.result.current[0].status;
  }

  get toggleFn() {
    return this.result.current[1];
  }

  get endTransitionFn() {
    return this.result.current[2];
  }

  toggle(toEnter?: boolean) {
    act(() => {
      this.toggleFn(toEnter);
    });
  }

  endTransition() {
    act(() => {
      this.endTransitionFn();
    });
  }
}

const renderTransitionHook = (options: RenderHookOptions<TransitionOptions> = {}) => {
  const render = vi.fn();
  const { result, ...rest } = renderHook((props) => {
    render();
    return useTransitionState(props);
  }, options);

  return { result: new Result(result), render, ...rest };
};

const onChange = vi.fn();

test('should return correct value', () => {
  const { result } = renderTransitionHook();

  expect(result).toHaveLength(3);
  expect(result.state).toBe(STATUS.exited);
  expect(typeof result.toggleFn).toBe('function');
  expect(typeof result.endTransitionFn).toBe('function');
});

test('should toggle state', () => {
  const { result, render } = renderTransitionHook({ initialProps: { onStateChange: onChange } });
  expect(render).toHaveBeenCalledTimes(1);

  result.toggle();
  expect(result.state).toBe(STATUS.entering);
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.entering));

  result.endTransition();
  expect(result.state).toBe(STATUS.entered);
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.entered));

  result.toggle();
  expect(result.state).toBe(STATUS.exiting);
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.exiting));

  result.endTransition();
  expect(result.state).toBe(STATUS.exited);
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.exited));

  expect(render).toHaveBeenCalledTimes(5);
  expect(onChange).toHaveBeenCalledTimes(4);
});

test('should transition to specific state', () => {
  const { result, render } = renderTransitionHook({ initialProps: { onStateChange: onChange } });
  expect(render).toHaveBeenCalledTimes(1);

  result.toggle(true);
  expect(result.state).toBe(STATUS.entering);
  result.toggle(true);
  expect(result.state).toBe(STATUS.entering);
  expect(render).toHaveBeenCalledTimes(2);

  result.toggle(false);
  expect(result.state).toBe(STATUS.exiting);
  result.toggle(false);
  expect(result.state).toBe(STATUS.exiting);
  expect(render).toHaveBeenCalledTimes(3);

  result.toggle(true);
  expect(result.state).toBe(STATUS.entering);
  expect(render).toHaveBeenCalledTimes(4);

  result.endTransition();
  expect(result.state).toBe(STATUS.entered);
  // Call endTransition again intentionally
  result.endTransition();
  expect(result.state).toBe(STATUS.entered);

  expect(render).toHaveBeenCalledTimes(5);
  expect(onChange).toHaveBeenCalledTimes(4);
});

test('should update state after timeout', async () => {
  const { result, render } = renderTransitionHook({
    initialProps: { timeout: 50, onStateChange: onChange }
  });

  result.toggle();
  expect(result.state).toBe(STATUS.entering);
  expect(render).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(result.state).toBe(STATUS.entered));
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.entered));
  expect(render).toHaveBeenCalledTimes(3);

  result.toggle();
  expect(result.state).toBe(STATUS.exiting);
  await waitFor(() => expect(result.state).toBe(STATUS.exited));
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.exited));
  expect(render).toHaveBeenCalledTimes(5);

  result.toggle();
  result.toggle();
  result.toggle();
  expect(result.state).toBe(STATUS.entering);
  await waitFor(() => expect(result.state).toBe(STATUS.entered));
  expect(render).toHaveBeenCalledTimes(9);

  await expect(() =>
    waitFor(() => expect(render).toHaveBeenCalledTimes(10), { timeout: 200 })
  ).rejects.toThrow();
});

test('should set enter and exit timeout separately', async () => {
  const { result, render, rerender } = renderTransitionHook({
    initialProps: { timeout: { enter: 50 } }
  });

  result.toggle();
  expect(result.state).toBe(STATUS.entering);
  await waitFor(() => expect(result.state).toBe(STATUS.entered));

  result.toggle();
  expect(result.state).toBe(STATUS.exiting);
  await expect(() =>
    waitFor(() => expect(result.state).toBe(STATUS.exited), { timeout: 200 })
  ).rejects.toThrow();
  result.endTransition();
  expect(result.state).toBe(STATUS.exited);
  expect(render).toHaveBeenCalledTimes(5);

  rerender({ timeout: { exit: 50 } });
  result.toggle();
  expect(result.state).toBe(STATUS.entering);
  await expect(() =>
    waitFor(() => expect(result.state).toBe(STATUS.entered), { timeout: 200 })
  ).rejects.toThrow();
  result.endTransition();
  expect(result.state).toBe(STATUS.entered);

  result.toggle();
  expect(result.state).toBe(STATUS.exiting);
  await waitFor(() => expect(result.state).toBe(STATUS.exited));
  expect(render).toHaveBeenCalledTimes(10);
});

test('should disable enter or exit phase', () => {
  const { result, render, rerender } = renderTransitionHook({
    initialProps: { enter: false }
  });

  result.toggle();
  expect(result.state).toBe(STATUS.entered);
  result.toggle();
  expect(result.state).toBe(STATUS.exiting);
  result.endTransition();
  expect(result.state).toBe(STATUS.exited);

  rerender({ exit: false });
  result.toggle();
  expect(result.state).toBe(STATUS.entering);
  result.endTransition();
  expect(result.state).toBe(STATUS.entered);
  result.toggle();
  expect(result.state).toBe(STATUS.exited);

  rerender({ enter: false, exit: false });
  result.toggle();
  expect(result.state).toBe(STATUS.entered);
  result.toggle();
  expect(result.state).toBe(STATUS.exited);

  expect(render).toHaveBeenCalledTimes(11);
});

test('should enable preEnter or preExit state', async () => {
  const { result, render } = renderTransitionHook({
    initialProps: { preEnter: true, preExit: true, onStateChange: onChange }
  });

  result.toggle();
  expect(result.state).toBe(STATUS.preEnter);
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.preEnter));
  await waitFor(() => expect(result.state).toBe(STATUS.entering));
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.entering));
  result.endTransition();
  expect(result.state).toBe(STATUS.entered);

  result.toggle();
  expect(result.state).toBe(STATUS.preExit);
  await waitFor(() => expect(result.state).toBe(STATUS.exiting));
  result.endTransition();
  expect(result.state).toBe(STATUS.exited);

  expect(render).toHaveBeenCalledTimes(7);
});

test('should skip entering or exiting state', () => {
  const { result, render } = renderTransitionHook({
    initialProps: { preEnter: true, preExit: true }
  });

  result.toggle();
  expect(result.state).toBe(STATUS.preEnter);
  result.endTransition();
  expect(result.state).toBe(STATUS.entered);

  result.toggle();
  expect(result.state).toBe(STATUS.preExit);
  result.endTransition();
  expect(result.state).toBe(STATUS.exited);

  expect(render).toHaveBeenCalledTimes(5);
});

test('should start from entered when initialEntered is set', () => {
  const { result, render } = renderTransitionHook({
    initialProps: { initialEntered: true }
  });
  expect(result.state).toBe(STATUS.entered);
  expect(render).toHaveBeenCalledTimes(1);

  result.toggle();
  expect(result.state).toBe(STATUS.exiting);
});

test('should start from unmounted when mountOnEnter is set', () => {
  const { result, render } = renderTransitionHook({
    initialProps: { mountOnEnter: true }
  });
  expect(result.state).toBe(STATUS.unmounted);
  expect(render).toHaveBeenCalledTimes(1);

  result.toggle();
  expect(result.state).toBe(STATUS.entering);
});

test('should unmount when unmountOnExit is set', () => {
  const { result, render } = renderTransitionHook({
    initialProps: { unmountOnExit: true, onStateChange: onChange }
  });

  result.toggle();
  expect(result.state).toBe(STATUS.entering);
  result.endTransition();
  expect(result.state).toBe(STATUS.entered);

  result.toggle();
  expect(result.state).toBe(STATUS.exiting);
  result.endTransition();
  expect(result.state).toBe(STATUS.unmounted);
  expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(STATUS.unmounted));
  expect(render).toHaveBeenCalledTimes(5);
});

test('returned functions have stable identity across re-renders', () => {
  const onChange = () => {};
  const { result, rerender } = renderTransitionHook({
    initialProps: { onStateChange: onChange }
  });
  const prevToggle = result.toggleFn;
  const prevEndTransition = result.endTransitionFn;

  expect(result.state).toBe(STATUS.exited);
  result.toggle();
  result.endTransition();
  expect(result.state).toBe(STATUS.entered);
  rerender({ onStateChange: onChange });

  expect(result.toggleFn).toBe(prevToggle);
  expect(result.endTransitionFn).toBe(prevEndTransition);
});

const useToggleOnMount = (options: TransitionOptions) => {
  const result = useTransitionState(options);
  const toggle = result[1];
  const toEnter = !options.initialEntered;
  useEffect(() => {
    toggle(toEnter);
  }, [toggle, toEnter]);

  return result;
};

// Renders the hook inside an Activity which can be hidden and shown again
const renderInActivity = (initialProps: TransitionOptions) => {
  let mode: 'visible' | 'hidden' = 'visible';
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(Activity, { mode, children });
  const hook = renderTransitionHook({ initialProps, wrapper });

  return {
    ...hook,
    setMode: (newMode: typeof mode) => {
      mode = newMode;
      hook.rerender(initialProps);
    }
  };
};

describe('pending transition', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // It is waiting on an animation frame in a pre-state, and on a timeout otherwise
  describe.each([
    { initialEntered: false, pre: false },
    { initialEntered: false, pre: true },
    { initialEntered: true, pre: false },
    { initialEntered: true, pre: true }
  ])('initialEntered: $initialEntered, pre-state: $pre', ({ initialEntered, pre }) => {
    const initialProps = {
      initialEntered,
      preEnter: pre,
      preExit: pre,
      timeout: 100,
      onStateChange: onChange
    };
    const end = initialEntered ? STATUS.exited : STATUS.entered;

    test('is cancelled by unmounting', () => {
      const { result, unmount } = renderTransitionHook({ initialProps });
      result.toggle();
      onChange.mockClear();
      unmount();

      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.runAllTimers());
      expect(onChange).not.toHaveBeenCalled();
    });

    // StrictMode cleans up and re-runs effects on mount, which must not cancel anything
    test('finishes in StrictMode when started on mount', () => {
      const { result } = renderHook(useToggleOnMount, { initialProps, wrapper: StrictMode });

      act(() => vi.runAllTimers());
      expect(result.current[0].status).toBe(end);
      expect(onChange).toHaveBeenCalledTimes(pre ? 3 : 2);
    });

    // Hiding an Activity cleans up effects too, without unmounting
    test('carries on while an Activity is hidden', () => {
      const { result, setMode } = renderInActivity(initialProps);
      result.toggle();

      setMode('hidden');
      expect(vi.getTimerCount()).toBe(1);
      act(() => vi.runAllTimers());
      expect(onChange).toHaveBeenLastCalledWith(getOnChangeParams(end));
      expect(onChange).toHaveBeenCalledTimes(pre ? 3 : 2);

      // React renders the hidden content again once it is shown
      setMode('visible');
      expect(result.state).toBe(end);
      expect(onChange).toHaveBeenCalledTimes(pre ? 3 : 2);
    });

    test('is cancelled by unmounting a hidden Activity', () => {
      const { result, setMode, unmount } = renderInActivity(initialProps);
      result.toggle();
      setMode('hidden');
      onChange.mockClear();
      unmount();

      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.runAllTimers());
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
