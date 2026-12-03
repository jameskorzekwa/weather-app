import { useEffect, useState } from 'react';
import { normalizeSnowDepth, type SnowDepth } from '@/lib/snow';

export default function useSnowDepth() {
    const [snow, setSnow] = useState<SnowDepth>({ depth: null, unit: '' });

    useEffect(() => {
        let disposed = false;
        let controller: AbortController | undefined;
        let timeout: number | undefined;
        const refresh = async () => {
            controller?.abort();
            window.clearTimeout(timeout);
            const request = new AbortController();
            controller = request;
            const requestTimeout = window.setTimeout(() => request.abort(), 10000);
            timeout = requestTimeout;
            try {
                const response = await fetch('api/ha/snow', {
                    cache: 'no-store',
                    signal: request.signal
                });
                if (!response.ok) throw new Error('Snow unavailable');
                const data = await response.json();
                if (!disposed && controller === request) {
                    setSnow(normalizeSnowDepth(data?.depth, data?.unit));
                }
            } catch {
                if (!disposed && controller === request) {
                    setSnow({ depth: null, unit: '' });
                }
            } finally {
                window.clearTimeout(requestTimeout);
            }
        };
        void refresh();
        const interval = window.setInterval(() => void refresh(), 60000);
        return () => {
            disposed = true;
            window.clearInterval(interval);
            window.clearTimeout(timeout);
            controller?.abort();
        };
    }, []);

    return snow;
}
