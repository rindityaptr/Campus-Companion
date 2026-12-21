/**
 * `GET /llms.txt` (llmstxt.org): the site's own index for AI assistants, built
 * from what the site already publishes, so it never needs editing.
 *
 * The page list is the sitemap's, and each entry's title and description are
 * the ones its `meta` export renders. Both are read by rendering those routes
 * in this process, without a network round trip, so keeping the sitemap and
 * each page's `seo()` call accurate is what keeps this file accurate.
 *
 * Typed without `./+types/…` so the file still type-checks on a site whose
 * `routes.ts` serves its own `llms.txt` instead and leaves this one unregistered.
 *
 * Served only when the site owner has AI readiness on; otherwise the path 404s as if
 * the route did not exist.
 */
import { createRequestHandler } from 'react-router';
import { aiReadinessEnabled } from 'virtual:horizons-ai-readiness';
import { siteOrigin } from '@/lib/site-origin.server';

type PageSummary = {
	path: string;
	title: string;
	description: string;
};

type Snapshot = {
	pages: PageSummary[];
	complete: boolean;
};

const LLMS_PATH = '/llms.txt';
const MAX_PAGES = 50;
const RENDER_CONCURRENCY = 5;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const RETRY_TTL_MS = 60 * 1000; // 1 minute
const RENDER_TIMEOUT_MS = 10 * 1000; // 10 seconds
// Resource routes the sitemap may list are not pages, and rendering this route from itself never ends.
const NON_PAGE_PATH = /\.(xml|txt|json|rss|atom)$/i;

// Titles and descriptions are the same on every host the site answers on, so one
// snapshot serves them all and a request's Host header cannot multiply the work.
let cached: { snapshot: Snapshot; expiresAt: number } | undefined;
let inFlight: Promise<Snapshot> | undefined;
let handleRequest: ReturnType<typeof createRequestHandler> | undefined;

const getRequestHandler = () => {
	handleRequest ??= createRequestHandler(() => import('virtual:react-router/server-build'), process.env.NODE_ENV);

	return handleRequest;
};

const ENTITIES: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: '\'',
	nbsp: ' ',
};

const decodeEntities = (text: string): string => text.replace(
	/&(#x[\da-f]+|#\d+|[a-z]+);/gi,
	(entity, code: string) => {
		if (code.startsWith('#x') || code.startsWith('#X')) {
			return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
		}

		if (code.startsWith('#')) {
			return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
		}

		return ENTITIES[code.toLowerCase()] ?? entity;
	},
);

const singleLine = (text: string): string => decodeEntities(text).replace(/\s+/g, ' ').trim();

const readAttribute = (tag: string, name: string): string | undefined => {
	const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));

	return match ? match[2] ?? match[3] : undefined;
};

const readMetaContent = (html: string, name: string): string => {
	for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
		if (readAttribute(tag, 'name')?.toLowerCase() === name) {
			return readAttribute(tag, 'content') ?? '';
		}
	}

	return '';
};

// Every request waits on the one shared build, so a page loader that never settles must not hold it.
const render = async (internalOrigin: string, path: string): Promise<Response> => {
	const signal = AbortSignal.timeout(RENDER_TIMEOUT_MS);
	const timedOut = new Promise<never>((_resolve, reject) => {
		signal.addEventListener('abort', () => reject(signal.reason), { once: true });
	});

	return Promise.race([
		getRequestHandler()(new Request(`${internalOrigin}${path}`, { headers: { Accept: 'text/html' }, signal })),
		timedOut,
	]);
};

const readSitemapPaths = async (internalOrigin: string): Promise<{ paths: string[]; complete: boolean }> => {
	const response = await render(internalOrigin, '/sitemap.xml').catch((error: unknown) => {
		console.warn('[llms.txt] could not render /sitemap.xml', error);

		return null;
	});

	if (!response?.ok) {
		return { paths: ['/'], complete: false };
	}

	const xml = await response.text();
	const sitemapHost = new URL(internalOrigin).host;
	const paths = [...xml.matchAll(/<url>[\s\S]*?<loc>\s*([^<]+?)\s*<\/loc>/g)].flatMap(([, loc]) => {
		try {
			const url = new URL(decodeEntities(loc));

			if (url.host !== sitemapHost || url.pathname === LLMS_PATH || NON_PAGE_PATH.test(url.pathname)) {
				return [];
			}

			return [`${url.pathname}${url.search}`];
		} catch {
			return [];
		}
	});

	return { paths: [...new Set(['/', ...paths])].slice(0, MAX_PAGES), complete: true };
};

const summarizePage = async (internalOrigin: string, path: string): Promise<{ page: PageSummary | null; failed: boolean }> => {
	try {
		const response = await render(internalOrigin, path);
		const isHtml = response.headers.get('Content-Type')?.includes('text/html');

		if (!response.ok || !isHtml) {
			return { page: null, failed: response.status >= 500 };
		}

		const html = await response.text();

		if (/\bnoindex\b/i.test(readMetaContent(html, 'robots'))) {
			return { page: null, failed: false };
		}

		const title = singleLine(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');

		return {
			page: { path, title: title || path, description: singleLine(readMetaContent(html, 'description')) },
			failed: false,
		};
	} catch (error) {
		console.warn(`[llms.txt] could not render ${path}`, error);

		return { page: null, failed: true };
	}
};

const takeSnapshot = async (internalOrigin: string): Promise<Snapshot> => {
	const sitemap = await readSitemapPaths(internalOrigin);
	const pages: PageSummary[] = [];
	let complete = sitemap.complete;

	for (let start = 0; start < sitemap.paths.length; start += RENDER_CONCURRENCY) {
		const batch = sitemap.paths.slice(start, start + RENDER_CONCURRENCY);
		const results = await Promise.all(batch.map(path => summarizePage(internalOrigin, path)));

		for (const { page, failed } of results) {
			complete &&= !failed;

			if (page) {
				pages.push(page);
			}
		}
	}

	return { pages, complete };
};

const getSnapshot = async (internalOrigin: string): Promise<Snapshot> => {
	if (cached && cached.expiresAt > Date.now()) {
		return cached.snapshot;
	}

	inFlight ??= takeSnapshot(internalOrigin)
		.then((snapshot) => {
			cached = { snapshot, expiresAt: Date.now() + (snapshot.complete ? CACHE_TTL_MS : RETRY_TTL_MS) };

			return snapshot;
		})
		.finally(() => {
			inFlight = undefined;
		});

	return inFlight;
};

const escapeLinkText = (text: string): string => text.replace(/[[\]]/g, match => `\\${match}`);

const escapeLinkUrl = (url: string): string => url.replaceAll('(', '%28').replaceAll(')', '%29').replace(/\s/g, encodeURIComponent);

const serialize = (pages: PageSummary[], publicOrigin: string): string => {
	const home = pages.find(page => page.path === '/');
	const siteName = home?.title || new URL(publicOrigin).host;
	const lines = [`# ${siteName}`, ''];

	if (home?.description) {
		lines.push(`> ${home.description}`, '');
	}

	lines.push('## Pages', '');

	for (const page of pages) {
		const description = page.description ? `: ${page.description}` : '';

		lines.push(`- [${escapeLinkText(page.title)}](${escapeLinkUrl(`${publicOrigin}${page.path}`)})${description}`);
	}

	return `${lines.join('\n')}\n`;
};

export async function loader({ request }: { request: Request }) {
	if (!aiReadinessEnabled) {
		throw new Response('Not Found', { status: 404 });
	}

	const snapshot = await getSnapshot(new URL(request.url).origin);
	const maxAgeSeconds = (snapshot.complete ? CACHE_TTL_MS : RETRY_TTL_MS) / 1000;

	return new Response(serialize(snapshot.pages, siteOrigin(request)), {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
			'Cache-Control': `public, max-age=${maxAgeSeconds}`,
		},
	});
}
