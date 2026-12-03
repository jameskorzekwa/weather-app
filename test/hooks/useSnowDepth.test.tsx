import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import useSnowDepth from '@/hooks/useSnowDepth';

describe('snow polling', () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('loads immediately, polls at 60 seconds, clears failures, and recovers', async () => {
        vi.useFakeTimers();
        const fetchMock = vi.fn()
            .mockResolvedValueOnce({ ok: true, json: async () => ({ depth: 6.5, unit: 'in' }) })
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce({ ok: true, json: async () => ({ depth: 7, unit: 'cm' }) })
            .mockResolvedValueOnce({ ok: false });
        vi.stubGlobal('fetch', fetchMock);
        const { result, unmount } = renderHook(() => useSnowDepth());
        await act(async () => {});
        expect(result.current).toEqual({ depth: 6.5, unit: 'in' });
        await act(async () => { await vi.advanceTimersByTimeAsync(59999); });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        await act(async () => { await vi.advanceTimersByTimeAsync(1); });
        expect(result.current.depth).toBeNull();
        await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
        expect(result.current).toEqual({ depth: 7, unit: 'cm' });
        await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
        expect(result.current.depth).toBeNull();
        unmount();
        await vi.advanceTimersByTimeAsync(60000);
        expect(fetchMock).toHaveBeenCalledTimes(4);
    });

    it('aborts an in-flight request on unmount', () => {
        vi.useFakeTimers();
        vi.stubGlobal('fetch', vi.fn().mockImplementation(() => new Promise(() => {})));
        const { unmount } = renderHook(() => useSnowDepth());
        const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
        expect(signal?.aborted).toBe(false);
        unmount();
        expect(signal?.aborted).toBe(true);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('clears a previous value when a request times out', async () => {
        vi.useFakeTimers();
        const fetchMock = vi.fn()
            .mockResolvedValueOnce({ ok: true, json: async () => ({ depth: 6.5, unit: 'in' }) })
            .mockImplementationOnce((_url, options) => new Promise((_resolve, reject) => {
                options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
            }));
        vi.stubGlobal('fetch', fetchMock);
        const { result, unmount } = renderHook(() => useSnowDepth());
        await act(async () => {});
        expect(result.current.depth).toBe(6.5);
        await act(async () => { await vi.advanceTimersByTimeAsync(70000); });
        expect(result.current.depth).toBeNull();
        unmount();
    });
});
