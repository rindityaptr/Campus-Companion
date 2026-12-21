import type { ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

// A site's own service worker caches the dev server's modules, so after an edit the preview
// hydrates the server's new HTML with the old code. This version removes itself and its caches.
const SERVICE_WORKER_REMOVAL_SCRIPT = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil((async () => {
	await Promise.all((await caches.keys()).map((key) => caches.delete(key)));
	const windows = await self.clients.matchAll({ type: 'window' });
	await self.registration.unregister();
	await Promise.all(windows.map((client) => client.navigate(client.url).catch(() => null)));
})()));
`;

// Vite marks modules `no-cache`, which Safari still reuses on a reload without asking, so the
// preview runs the module from before the edit. Nothing kept means every reload fetches it again.
function storeNoModules(response: ServerResponse) {
	const setHeader = response.setHeader.bind(response);

	response.setHeader = ((name: string, value: number | string | readonly string[]) => setHeader(
		name,
		name.toLowerCase() === 'cache-control' && value === 'no-cache' ? 'no-store' : value,
	)) as typeof response.setHeader;
}

export default function horizonsDevHeadersPlugin(): Plugin {
	return {
		name: 'horizons-dev-headers',
		apply: 'serve',
		configureServer(server) {
			server.middlewares.use((req, res, next) => {
				res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');

				if (req.headers['service-worker'] === 'script') {
					res.setHeader('Content-Type', 'text/javascript');
					res.setHeader('Cache-Control', 'no-store');
					res.end(SERVICE_WORKER_REMOVAL_SCRIPT);

					return;
				}

				storeNoModules(res);
				next();
			});
		},
	};
}
