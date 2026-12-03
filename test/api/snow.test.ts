import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextApiRequest, NextApiResponse } from 'next';
import handler from '@/pages/api/ha/snow';

function response() {
    return {
        setHeader: vi.fn(),
        status: vi.fn().mockReturnThis(),
        json: vi.fn()
    };
}

describe('HA snow proxy', () => {
    beforeEach(() => vi.stubEnv('SUPERVISOR_TOKEN', 'test-private-token'));
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    async function call(state: unknown, unit: unknown = 'in') {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({
                state,
                attributes: { unit_of_measurement: unit, secret: 'private-attribute' }
            })
        }));
        const res = response();
        await handler({ query: { entity: 'sensor.other' } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return res;
    }

    it.each(['in', 'cm', 'mm'])('returns only positive depth and %s unit', async (unit) => {
        const timeout = vi.spyOn(AbortSignal, 'timeout');
        const res = await call('6.5', unit);
        expect(res.json).toHaveBeenCalledWith({ depth: 6.5, unit });
        expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
        expect(fetch).toHaveBeenCalledWith(
            'http://supervisor/core/api/states/sensor.front_yard_snow_depth_sensor_snow_depth',
            expect.objectContaining({ cache: 'no-store', signal: expect.any(AbortSignal) })
        );
        expect(timeout).toHaveBeenCalledWith(8000);
        expect(JSON.stringify(res.json.mock.calls)).not.toMatch(/test-private-token|private-attribute/);
    });

    it.each(['0', '-1', '', ' ', 'unknown', 'unavailable', 'NaN', 'Infinity', '6garbage', null, undefined, true, false, NaN, Infinity, {}, []])(
        'hides invalid state %s', async (state) => {
            const res = await call(state);
            expect(res.json).toHaveBeenCalledWith({ depth: null, unit: 'in' });
        }
    );

    it.each([undefined, null, '<script>', 'feet'])('hides unsupported unit %s', async (unit) => {
        const res = await call('6.5', unit === undefined ? {} : unit);
        expect(res.json).toHaveBeenCalledWith({ depth: null, unit: '' });
    });

    it('returns 503 without contacting HA outside the addon', async () => {
        vi.stubEnv('SUPERVISOR_TOKEN', '');
        vi.stubGlobal('fetch', vi.fn());
        const res = response();
        await handler({} as NextApiRequest, res as unknown as NextApiResponse);
        expect(res.status).toHaveBeenCalledWith(503);
        expect(res.json).toHaveBeenCalledWith({ depth: null, unit: '' });
        expect(fetch).not.toHaveBeenCalled();
    });

    it.each(['timeout', 'http', 'json', 'missing'])('safely handles %s failure', async (failure) => {
        vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => {
            if (failure === 'timeout') throw new DOMException('private-token', 'TimeoutError');
            return {
                ok: failure !== 'http',
                json: async () => {
                    if (failure === 'json') throw new Error('private-token');
                    return null;
                }
            };
        }));
        const res = response();
        await handler({} as NextApiRequest, res as unknown as NextApiResponse);
        expect(res.status).toHaveBeenCalledWith(failure === 'missing' ? 200 : 502);
        expect(res.json).toHaveBeenCalledWith({ depth: null, unit: '' });
    });
});
