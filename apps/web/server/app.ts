/**
 * The Express app React Router runs in, and the realtime server next to it.
 *
 * `server.ts` loads this module through Vite in development and from the
 * server build in production, so everything that should reload with the
 * app's code is imported from here, not from `server.ts`.
 */
import { createRequestHandler } from '@react-router/express';
import express from 'express';
import { createRealtimeServer } from '@/lib/realtime.server';
import { realtime as realtimeDefinition } from '@/realtime/handler.server';

export const app = express();

app.disable('x-powered-by');
// TLS terminates at the proxy, so Express reports `http` here and React Router rejects a form POST
// whose `Origin` says `https`. Only an `Origin` on this same host changes the scheme.
app.use((request, _response, next) => {
	const { host, origin } = request.headers;

	if (host && origin === `https://${host}`) {
		Object.defineProperty(request, 'protocol', { value: 'https' });
	}

	next();
});
app.use(
	createRequestHandler({
		build: () => import('virtual:react-router/server-build'),
		mode: process.env.NODE_ENV,
	}),
);

export const realtime = createRealtimeServer({ definition: realtimeDefinition });
