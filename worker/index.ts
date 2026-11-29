
import { env } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import { configureGemini } from '../server';

// Read the Cloudflare secret directly.
configureGemini(
  (env as { GEMINI_API_KEY?: string }).GEMINI_API_KEY
);

export default httpServerHandler({ port: 3000 });
