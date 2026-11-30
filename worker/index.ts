
import { env } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import { configureGemini, configureDatabase } from '../server';

// Configure Gemini API
configureGemini(env.GEMINI_API_KEY);

// Configure Cloudflare D1
configureDatabase(
  env.studysync_db,
  env.SYNC_LIMITER
);

export default httpServerHandler({ port: 3000 });
