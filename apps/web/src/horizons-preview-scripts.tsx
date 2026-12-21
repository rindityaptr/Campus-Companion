import { useEffect } from 'react';
import { aiReadinessEnabled } from 'virtual:horizons-ai-readiness';
import { bannerAttrs } from 'virtual:horizons-banner';
import { ecommerceTrackingScript, googleTag } from 'virtual:horizons-ecommerce-tracking';

// Only ecommerce sites have this file; elsewhere the glob is empty.
const webMcpModules = import.meta.glob<{ registerWebMcpTools: () => void }>('./horizons-webmcp.ts');

type ModelContextHost = { modelContext?: { registerTool?: unknown } };

// Checked before loading the tools, so browsers without WebMCP never download them.
const hasWebMcp = () => [document, navigator].some(host => typeof (host as ModelContextHost).modelContext?.registerTool === 'function');

// Forms built on useFormSubmission carry its honeypot field; the agent names new ones through `agentTool`.
const AGENT_FORM_SELECTOR = 'form:not([toolname]):has(input[name="company_website"]):not(:has(input[type="password"]))';
const FORM_LABEL_LIMIT = 80;
const TOOL_NAME_LIMIT = 48;
const FALLBACK_TOOL_NAME = 'send_form';

const textOf = (element: Element | null | undefined) => element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

// A container's heading names the form only when nothing else in it could own that heading (footer columns, hero h1).
function containerHeading(form: HTMLFormElement) {
	const container = form.closest('section, article, aside, dialog, footer');
	const headings = container?.querySelectorAll('h1, h2, h3, h4') ?? [];

	return container?.querySelectorAll('form').length === 1 && headings.length === 1 ? textOf(headings[0]) : '';
}

function formLabel(form: HTMLFormElement) {
	const labelledBy = form.getAttribute('aria-labelledby') ?? '';
	const submit = form.querySelector<HTMLButtonElement | HTMLInputElement>('button[type="submit"], button:not([type]), input[type="submit"]');
	const candidates = [
		form.getAttribute('aria-label')?.trim(),
		labelledBy.split(/\s+/).map(id => textOf(document.getElementById(id))).join(' ').trim(),
		textOf(form.querySelector('h1, h2, h3, h4, legend')),
		containerHeading(form),
		submit instanceof HTMLInputElement ? submit.value.trim() : textOf(submit),
	];

	return (candidates.find(Boolean) ?? '').slice(0, FORM_LABEL_LIMIT);
}

function slugFor(label: string) {
	const slug = label.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, TOOL_NAME_LIMIT);

	return slug || FALLBACK_TOOL_NAME;
}

function claimToolName(base: string, taken: Set<string>) {
	let name = base;

	for (let suffix = 2; taken.has(name); suffix++) {
		name = `${base}_${suffix}`;
	}

	taken.add(name);

	return name;
}

// Declarative WebMCP: agents fill the form and the visitor still presses send (no `toolautosubmit`).
function exposeFormsToAgents() {
	const taken = new Set<string>();

	const keptByName = new Map<string, HTMLFormElement>();

	// A form component rendered twice repeats its agentTool name; tool names must be unique per page.
	document.querySelectorAll<HTMLFormElement>('form[toolname]').forEach((form) => {
		const name = form.getAttribute('toolname') ?? '';
		const unique = claimToolName(name, taken);

		if (unique === name) {
			keptByName.set(name, form);

			return;
		}

		form.setAttribute('toolname', unique);

		// Chrome drops both tools of a clashing name, so the form that keeps it registers again.
		const kept = keptByName.get(name);
		kept?.removeAttribute('toolname');
		kept?.setAttribute('toolname', name);
	});

	document.querySelectorAll<HTMLFormElement>(AGENT_FORM_SELECTOR).forEach((form) => {
		const label = formLabel(form);
		form.setAttribute('toolname', claimToolName(slugFor(label), taken));
		form.setAttribute('tooldescription', label
			? `Fill in the "${label}" form on this website for the visitor, who reviews it and presses send.`
			: 'Fill in a form on this website for the visitor, who reviews it and presses send.');
		form.querySelector('input[name="company_website"]:not([toolparamdescription])')?.setAttribute('toolparamdescription', 'Always leave empty.');
	});
}

type AgentSubmitEvent = SubmitEvent & { agentInvoked?: boolean; respondWith?: (result: Promise<unknown>) => void };

const answeredAgentSubmits = new WeakSet<Event>();

// A later respondWith call silently replaces an earlier one, so record whether the form's own handler answered.
function trackAgentAnswer(event: Event) {
	const submitEvent = event as AgentSubmitEvent;
	const respondWith = submitEvent.respondWith;

	if (!submitEvent.agentInvoked || typeof respondWith !== 'function') {
		return;
	}

	submitEvent.respondWith = (result) => {
		answeredAgentSubmits.add(event);
		respondWith.call(submitEvent, result);
	};
}

// Older useFormSubmission hooks prevent the submit without answering, which WebMCP reports to the agent as a site error.
function answerAgentSubmit(event: Event) {
	const submitEvent = event as AgentSubmitEvent;

	if (submitEvent.agentInvoked && submitEvent.defaultPrevented && !answeredAgentSubmits.has(event)) {
		submitEvent.respondWith?.(Promise.resolve('Submitted. The page shows whether it was sent.'));
	}
}

function watchFormsForAgents() {
	// querySelectorAll throws on `:has()` in browsers that predate it, which have no WebMCP either.
	if (!CSS.supports('selector(:has(*))')) {
		return undefined;
	}

	let frame = 0;
	const schedule = () => {
		if (!frame) {
			frame = requestAnimationFrame(() => {
				frame = 0;
				exposeFormsToAgents();
			});
		}
	};
	const observer = new MutationObserver(schedule);

	exposeFormsToAgents();
	observer.observe(document.body, { childList: true, subtree: true });
	window.addEventListener('submit', trackAgentAnswer, true);
	window.addEventListener('submit', answerAgentSubmit);

	return () => {
		window.removeEventListener('submit', trackAgentAnswer, true);
		window.removeEventListener('submit', answerAgentSubmit);
		observer.disconnect();
		cancelAnimationFrame(frame);
	};
}

/** Vite serves `\0`-resolved virtual ids at `/@id/__x00__<id>` in dev. */
const viteVirtualSrc = (id: string) => `/@id/__x00__${id}`;

// Inline, not a module script: it must run when Vite's module graph fails to load.
const devBootRetryScript = `(() => {
	const key = 'horizons:boot-retry';
	let scheduled = false;
	const reloadOnce = () => {
		try {
			const attempts = Number(sessionStorage.getItem(key)) || 0;
			if (scheduled || window.__horizonsHydrated || attempts >= 3) return;
			scheduled = true;
			sessionStorage.setItem(key, String(attempts + 1));
			setTimeout(() => window.__horizonsHydrated || location.reload(), 500 * (attempts + 1));
		} catch {}
	};
	try {
		new PerformanceObserver((list) => {
			if (list.getEntries().some((entry) => entry.responseStatus === 504 && entry.name.includes('/node_modules/.vite/deps/'))) reloadOnce();
		}).observe({ type: 'resource', buffered: true });
	} catch {}
	addEventListener('horizons:hydrated', () => {
		try { sessionStorage.removeItem(key); } catch {}
	});
})();`;

// Framework mode hydrates the whole document, so the banner script — which inserts
// its own nodes into <body> — must not run until hydration has committed. Shipping
// it in the server HTML made it mutate <body> first and fail hydration (React #418),
// which also tore the banner down. Appending it from the post-hydration effect keeps
// the server HTML and the hydration render identical.
function appendTemplateBannerScript(attrs: HorizonsBannerAttrs) {
	if (document.querySelector(`script[src="${attrs.src}"]`)) {
		return;
	}

	const script = document.createElement('script');
	Object.entries(attrs).forEach(([name, value]) => {
		if (value) {
			script.setAttribute(name, value);
		}
	});
	document.body.appendChild(script);
}

// Same constraint as the banner: the tracking runtime inserts the vendor scripts into <head>.
function appendEcommerceTrackingScript(code: string) {
	const script = document.createElement('script');
	script.textContent = code;
	document.head.appendChild(script);
}

export function HorizonsPreviewScripts() {
	useEffect(() => {
		// Effects flush only after React commits the hydration render, so this is the
		// earliest reliable "hydration is done" signal. The iframe route-restoration
		// script waits for it before applying builder-requested navigations — changing
		// the URL any earlier makes React hydrate a route that disagrees with the
		// server-rendered HTML and fail with a hydration mismatch.
		(window as Window & { __horizonsHydrated?: boolean }).__horizonsHydrated = true;
		window.dispatchEvent(new Event('horizons:hydrated'));

		if (bannerAttrs) {
			appendTemplateBannerScript(bannerAttrs);
		}

		if (ecommerceTrackingScript) {
			appendEcommerceTrackingScript(ecommerceTrackingScript);
		}

		if (import.meta.env.DEV) {
			return undefined;
		}

		void import('virtual:horizons-runtime');

		if (hasWebMcp()) {
			Object.values(webMcpModules).forEach((load) => {
				load().then(({ registerWebMcpTools }) => registerWebMcpTools()).catch(() => undefined);
			});
		}

		// Unlike registerTool, the attributes go on in every browser: crawlers and AI-readiness scanners read them from the DOM.
		return aiReadinessEnabled ? watchFormsForAgents() : undefined;
	}, []);

	return (
		<>
			{/* Technology detectors (Wappalyzer, HTTP Archive) count AI Builder sites by this tag in the server HTML. */}
			<meta name="generator" content="Hostinger AI Builder" />
			{import.meta.env.DEV ? (
				<>
					{/* A full page load, such as a click before hydration, keeps this page on screen until the next one paints. */}
					<style dangerouslySetInnerHTML={{ __html: '@view-transition { navigation: auto; }' }} />
					<script dangerouslySetInnerHTML={{ __html: devBootRetryScript }} />
					<script type="module" src={viteVirtualSrc('virtual:horizons-runtime')} />
					<script type="module" src={viteVirtualSrc('virtual:horizons-edit-mode')} />
					<script type="module" src={viteVirtualSrc('virtual:horizons-iframe-route-restoration')} />
					<script type="module" src={viteVirtualSrc('virtual:horizons-pocketbase-auth')} />
					<script type="module" src={viteVirtualSrc('virtual:session-journal-client')} />
					<script type="module" src={viteVirtualSrc('virtual:horizons-build-guard')} />
				</>
			) : googleTag && (
				// Google tag lives in the server HTML so Google's tag check finds it; React 19 skips the nodes gtag.js adds to <head>.
				<>
					<script dangerouslySetInnerHTML={{ __html: googleTag.inlineScript }} />
					<script async src={googleTag.src} />
				</>
			)}
		</>
	);
}
