import type { NextApiRequest, NextApiResponse } from 'next';
import { normalizeSnowDepth, type SnowDepth } from '@/lib/snow';

// Deliberately fixed: never expose arbitrary HA entities or their attributes.
const SNOW_URL =
    'http://supervisor/core/api/states/sensor.front_yard_snow_depth_sensor_snow_depth';
const unavailable: SnowDepth = { depth: null, unit: '' };

export default async function handler(
    _req: NextApiRequest,
    res: NextApiResponse<SnowDepth>
) {
    res.setHeader('Cache-Control', 'no-store');
    const token = process.env.SUPERVISOR_TOKEN;
    if (!token) {
        res.status(503).json(unavailable);
        return;
    }

    try {
        const upstream = await fetch(SNOW_URL, {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
            signal: AbortSignal.timeout(8000)
        });
        if (!upstream.ok) {
            res.status(502).json(unavailable);
            return;
        }
        const state = await upstream.json();
        res.status(200).json(
            normalizeSnowDepth(state?.state, state?.attributes?.unit_of_measurement)
        );
    } catch {
        // No upstream body, exception message, attributes, or token reaches clients.
        res.status(502).json(unavailable);
    }
}
