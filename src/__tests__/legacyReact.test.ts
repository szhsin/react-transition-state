import { useEffect } from 'react';
import { renderHook, act } from '@testing-library/react';
import { useUnmount } from '../internal';
import { useTransitionState, useTransitionMap } from '../';

// React 16 and 17 have no useInsertionEffect
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useInsertionEffect: undefined
}));

const onChange = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test('should fall back to an effect', () => {
  expect(useUnmount).toBe(useEffect);
});

test('useTransitionState should cancel a pending transition on unmount', () => {
  const { result, unmount } = renderHook(() =>
    useTransitionState({ timeout: 100, onStateChange: onChange })
  );
  act(() => result.current[1]());
  onChange.mockClear();
  unmount();

  expect(vi.getTimerCount()).toBe(0);
  act(() => vi.runAllTimers());
  expect(onChange).not.toHaveBeenCalled();
});

test('useTransitionMap should cancel a pending transition on unmount', () => {
  const { result, unmount } = renderHook(() =>
    useTransitionMap<number>({ timeout: 100, onStateChange: onChange })
  );
  act(() => result.current.setItem(1));
  act(() => result.current.toggle(1));
  onChange.mockClear();
  unmount();

  expect(vi.getTimerCount()).toBe(0);
  act(() => vi.runAllTimers());
  expect(onChange).not.toHaveBeenCalled();
});
