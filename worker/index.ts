import { env } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import { configureGemini } from '../server';
import { createApp as createSchedulerApi } from '../backend/src/api/app.js';

// Read the Cloudflare secret directly.
configureGemini(
  (env as { GEMINI_API_KEY?: string }).GEMINI_API_KEY
);

// Express server: AI routes (/api/ai/*) and /api/health.
const expressHandler = httpServerHandler({ port: 3000 });

// Hono app: scheduling, Cramming Mode, Study Rescue, Scenario Simulator
// and wellness options (backend/, see docs/scheduler-integration-contract.md).
const schedulerApi = createSchedulerApi();
const SCHEDULER_PREFIXES = ['/api/scheduler', '/api/wellness'];

function isSchedulerRoute(pathname: string): boolean {
  return SCHEDULER_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export default {
  fetch(request, workerEnv, ctx) {
    if (isSchedulerRoute(new URL(request.url).pathname)) {
      return schedulerApi.fetch(request, workerEnv, ctx);
    }

    return expressHandler.fetch!(request, workerEnv, ctx);
  },
} satisfies ExportedHandler;
