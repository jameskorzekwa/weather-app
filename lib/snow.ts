export type SnowDepth = { depth: number | null; unit: string };

// Share the same narrow validation at the server and presentation boundaries.
export function normalizeSnowDepth(depth: unknown, unit: unknown): SnowDepth {
    if (typeof unit !== 'string' || !['in', 'cm', 'mm'].includes(unit)) {
        return { depth: null, unit: '' };
    }
    const value =
        (typeof depth === 'string' && depth.trim() !== '') ||
        typeof depth === 'number'
            ? Number(depth)
            : NaN;
    return {
        depth: Number.isFinite(value) && value > 0 ? value : null,
        unit
    };
}
