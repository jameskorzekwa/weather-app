import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

async function loadWatchdog(path: string, card: HTMLElement) {
    history.replaceState(null, '', path);
    document.body.appendChild(card);
    vi.spyOn(customElements, 'get').mockImplementation((name) =>
        name === 'weather-app-card' ? HTMLElement : undefined
    );
    vi.resetModules();
    await import('@/custom_components/weather_app/weather-app-selfheal.js');
}

describe('weather dashboard page-level recovery', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        delete (window as any).__weatherAppSelfHeal;
    });

    afterEach(() => {
        vi.clearAllTimers();
        vi.restoreAllMocks();
        vi.useRealTimers();
        document.body.replaceChildren();
        delete (window as any).__weatherAppSelfHeal;
        history.replaceState(null, '', '/');
    });

    it('re-renders when the configuration error text is inside shadow DOM', async () => {
        const error = document.createElement('hui-error-card');
        error.attachShadow({ mode: 'open' }).textContent = 'Configuration error';
        await loadWatchdog('/weather-wall', error);
        const navigate = vi.spyOn(history, 'pushState');

        await vi.advanceTimersByTimeAsync(41_000);

        expect(navigate).toHaveBeenCalledWith(null, '', '/profile');
        expect(navigate).toHaveBeenCalledWith(null, '', '/weather-wall');
    });

    it('does not recover a healthy weather card', async () => {
        await loadWatchdog('/weather-wall', document.createElement('weather-app-card'));
        const navigate = vi.spyOn(history, 'pushState');
        await vi.advanceTimersByTimeAsync(31_000);
        expect(navigate).not.toHaveBeenCalled();
    });

    it('does not recover the sibling snow-sensor view', async () => {
        await loadWatchdog('/weather-wall/snow-sensor', document.createElement('hui-error-card'));
        const navigate = vi.spyOn(history, 'pushState');
        await vi.advanceTimersByTimeAsync(31_000);
        expect(navigate).not.toHaveBeenCalled();
    });
});
