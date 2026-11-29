// Types for the plain-JavaScript Hono app so TypeScript (worker/index.ts)
// can import it under "strict".
import type { Hono } from 'hono';

export function createApp(): Hono;
