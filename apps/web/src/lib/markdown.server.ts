/**
 * Turns a rendered page into Markdown for AI agents that send `Accept: text/markdown`.
 *
 * It reads the page's `<main>` (or `<body>` without the site header, navigation and
 * footer when there is no `<main>`), keeps the structure an agent needs (headings,
 * paragraphs, links, lists, images, tables, code) and drops scripts and styles.
 */

type ElementNode = {
	tag: string;
	attributes: Record<string, string>;
	children: Node[];
	parent?: ElementNode;
};

type Node = ElementNode | string;

const MARKDOWN_TYPE = 'text/markdown';
// Stands in for a `<br>` until whitespace is collapsed, which would otherwise turn it into a space.
const LINE_BREAK = '\uE000';
const HTML_TYPE = 'text/html';

const VOID_TAGS = new Set([
	'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr',
]);
const RAW_TEXT_TAGS = new Set(['script', 'style', 'textarea', 'title']);
const SKIPPED_TAGS = new Set([
	'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'iframe', 'object', 'head',
	'form', 'select', 'textarea', 'input', 'dialog',
]);
const PAGE_CHROME_TAGS = new Set(['header', 'footer', 'aside']);
// Inside these a header or footer belongs to the content (a post's title and date), not the site.
const CONTENT_SECTION_TAGS = new Set(['article', 'section']);
const LINK_TEXT_LIMIT = 100;
const BLOCK_TAGS = new Set([
	'address', 'article', 'body', 'dd', 'details', 'div', 'dl', 'dt', 'fieldset', 'figcaption',
	'figure', 'footer', 'header', 'html', 'main', 'nav', 'section', 'summary', 'aside',
]);
// A start tag of one of these closes an open element of the same kind, as browsers do.
const IMPLICITLY_CLOSED_TAGS: Record<string, string[]> = {
	p: ['p'],
	li: ['li'],
	dt: ['dt', 'dd'],
	dd: ['dt', 'dd'],
	tr: ['tr', 'td', 'th'],
	td: ['td', 'th'],
	th: ['td', 'th'],
	option: ['option'],
};
const NAMED_ENTITIES: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: '\'',
	nbsp: ' ',
	copy: '©',
	reg: '®',
	trade: '™',
	hellip: '…',
	mdash: '—',
	ndash: '–',
	lsquo: '‘',
	rsquo: '’',
	ldquo: '“',
	rdquo: '”',
	laquo: '«',
	raquo: '»',
	middot: '·',
	bull: '•',
	euro: '€',
	pound: '£',
	yen: '¥',
	times: '×',
	deg: '°',
};

const TOKEN_PATTERN = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/?([a-zA-Z][\w:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/gi;
const ATTRIBUTE_PATTERN = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const parseQuality = (parameters: string[]): number => {
	const quality = parameters.find(parameter => parameter.trim().startsWith('q='));
	const value = quality ? Number(quality.trim().slice(2)) : 1;

	return Number.isFinite(value) ? value : 0;
};

/**
 * True when the request's `Accept` header ranks Markdown at least as high as HTML. Only an
 * explicit `text/markdown` counts, so browsers, which send `text/html` and `*\/*`, never match.
 */
export const prefersMarkdown = (request: Request): boolean => {
	const accept = request.headers.get('accept');

	if (!accept) {
		return false;
	}

	let markdownQuality = 0;
	let htmlQuality: number | undefined;
	let wildcardQuality = 0;

	for (const entry of accept.toLowerCase().split(',')) {
		const [type, ...parameters] = entry.split(';');
		const mediaType = type.trim();

		if (mediaType === MARKDOWN_TYPE) {
			markdownQuality = Math.max(markdownQuality, parseQuality(parameters));
		} else if (mediaType === HTML_TYPE) {
			htmlQuality = Math.max(htmlQuality ?? 0, parseQuality(parameters));
		} else if (mediaType === '*/*' || mediaType === 'text/*') {
			wildcardQuality = Math.max(wildcardQuality, parseQuality(parameters));
		}
	}

	return markdownQuality > 0 && markdownQuality >= (htmlQuality ?? wildcardQuality);
};

const decodeEntities = (text: string): string => text.replace(/&(#x[\da-f]+|#\d+|[a-z]+\d*);/gi, (entity, name: string) => {
	if (name.startsWith('#')) {
		const codePoint = name[1] === 'x' || name[1] === 'X'
			? Number.parseInt(name.slice(2), 16)
			: Number.parseInt(name.slice(1), 10);

		return codePoint > 0 && codePoint <= 0x10FFFF ? String.fromCodePoint(codePoint) : entity;
	}

	const key = name.toLowerCase();

	return Object.hasOwn(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : entity;
});

const parseAttributes = (source: string): Record<string, string> => {
	const attributes: Record<string, string> = {};

	for (const match of source.matchAll(ATTRIBUTE_PATTERN)) {
		attributes[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
	}

	return attributes;
};

const closeElement = (current: ElementNode, tag: string): ElementNode => {
	let element: ElementNode | undefined = current;

	while (element && element.tag !== tag) {
		element = element.parent;
	}

	return element?.parent ?? current;
};

const closeImplicitly = (current: ElementNode, tag: string): ElementNode => {
	const closes = IMPLICITLY_CLOSED_TAGS[tag];

	if (!closes) {
		return current;
	}

	let element: ElementNode | undefined = current;

	// Stop at a list or table so a nested list item does not close its parent's item.
	while (element && !['ul', 'ol', 'table', 'dl', 'select'].includes(element.tag)) {
		if (closes.includes(element.tag) && element.parent) {
			return element.parent;
		}

		element = element.parent;
	}

	return current;
};

const parseHtml = (html: string): ElementNode => {
	const root: ElementNode = { tag: '#root', attributes: {}, children: [] };
	let current = root;
	let lastIndex = 0;
	let rawTextTag: string | undefined;

	for (const match of html.matchAll(TOKEN_PATTERN)) {
		const [token, rawTag = '', attributes = '', selfClosing] = match;
		const tag = rawTag.toLowerCase();
		const isEndTag = token.startsWith('</');

		if (rawTextTag && !(isEndTag && tag === rawTextTag)) {
			continue;
		}

		const text = html.slice(lastIndex, match.index);

		if (text && !rawTextTag) {
			current.children.push(decodeEntities(text));
		} else if (text && rawTextTag) {
			current.children.push(text);
		}

		lastIndex = match.index + token.length;

		if (!tag) {
			continue;
		}

		if (isEndTag) {
			rawTextTag = undefined;
			current = closeElement(current, tag);
			continue;
		}

		current = closeImplicitly(current, tag);

		const element: ElementNode = { tag, attributes: parseAttributes(attributes), children: [], parent: current };

		current.children.push(element);

		if (VOID_TAGS.has(tag) || selfClosing) {
			continue;
		}

		current = element;

		if (RAW_TEXT_TAGS.has(tag)) {
			rawTextTag = tag;
		}
	}

	const rest = html.slice(lastIndex);

	if (rest) {
		current.children.push(rawTextTag ? rest : decodeEntities(rest));
	}

	return root;
};

const findElement = (node: ElementNode, predicate: (element: ElementNode) => boolean): ElementNode | undefined => {
	for (const child of node.children) {
		if (typeof child === 'string') {
			continue;
		}

		if (predicate(child)) {
			return child;
		}

		const found = findElement(child, predicate);

		if (found) {
			return found;
		}
	}

	return undefined;
};

const textContent = (node: Node): string => typeof node === 'string'
	? node
	: node.children.map(textContent).join('');

// `hidden="until-found"` content (collapsed accordion panels) is still on the page for find-in-page.
const isHidden = (element: ElementNode): boolean => ('hidden' in element.attributes && element.attributes.hidden !== 'until-found')
	|| element.attributes['aria-hidden'] === 'true'
	|| /display\s*:\s*none/i.test(element.attributes.style ?? '');

const escapeText = (text: string): string => text.replace(/([\\`*_[\]])/g, '\\$1');

const collapseWhitespace = (text: string): string => text.replace(/\s+/g, ' ');

const resolveUrl = (url: string, baseUrl: string): string => {
	if (!url || url.startsWith('#') || /^(?:mailto|tel|data|javascript):/i.test(url)) {
		return url;
	}

	try {
		return new URL(url, baseUrl).href;
	} catch {
		return url;
	}
};

type RenderContext = {
	baseUrl: string;
	skipPageChrome: boolean;
	inContentSection: boolean;
	listDepth: number;
	// Set while rendering a link that wraps blocks (a card): its first heading or paragraph carries the link.
	blockLink?: { href: string; used: boolean };
};

const renderChildren = (element: ElementNode, context: RenderContext): string => element.children
	.map(child => renderNode(child, context))
	.join('');

// Headings, table cells and link text are one line, so only paragraphs keep their `<br>`s.
const renderInline = (element: ElementNode, context: RenderContext, keepLineBreaks = false): string => {
	const content = renderChildren(element, context);

	return collapseWhitespace(keepLineBreaks ? content : content.replaceAll(LINE_BREAK, ' ')).trim();
};

const isFence = (line: string): boolean => /^[\s>]*```/.test(line);

// Collapses runs of blank lines outside fenced code, whose blank lines are part of the code.
const collapseBlankLines = (markdown: string): string => {
	let inFence = false;
	let previousBlank = false;

	return markdown.split('\n').filter((line) => {
		if (isFence(line)) {
			inFence = !inFence;
			previousBlank = false;

			return true;
		}

		const blank = !inFence && !line.trim();
		const keep = !(blank && previousBlank);

		previousBlank = blank;

		return keep;
	}).join('\n');
};

const indentListItem = (content: string, indent: string): string => {
	let inFence = false;

	return content.split('\n').map((line, lineIndex) => {
		const fence = isFence(line);
		const insideCode = inFence || fence;

		if (fence) {
			inFence = !inFence;
		}

		// A nested list already carries its own indent; everything else aligns under the marker.
		if (lineIndex === 0 || !line || (!insideCode && /^\s/.test(line))) {
			return line;
		}

		return `${indent}  ${line}`;
	}).join('\n');
};

const containsBlock = (element: ElementNode): boolean => Boolean(findElement(element, child => BLOCK_TAGS.has(child.tag)
	|| /^h[1-6]$/.test(child.tag)
	|| ['p', 'ul', 'ol', 'table', 'pre', 'blockquote'].includes(child.tag)));

const linkBlockText = (text: string, context: RenderContext): string => {
	if (!text || !context.blockLink || context.blockLink.used) {
		return text;
	}

	context.blockLink.used = true;

	return `[${text}](${context.blockLink.href})`;
};

const renderBlockLink = (element: ElementNode, context: RenderContext, href: string): string => {
	const blockLink = { href, used: false };
	const content = renderChildren(element, { ...context, blockLink });

	if (blockLink.used) {
		return block(content);
	}

	const text = collapseWhitespace(textContent(element)).trim().slice(0, LINK_TEXT_LIMIT);

	return `${block(content)}${text ? block(`[${escapeText(text)}](${href})`) : ''}`;
};

const wrapInline = (content: string, marker: string): string => {
	const trimmed = content.trim();

	if (!trimmed) {
		return content;
	}

	const leading = content.startsWith(' ') ? ' ' : '';
	const trailing = content.endsWith(' ') ? ' ' : '';

	return `${leading}${marker}${trimmed}${marker}${trailing}`;
};

const block = (content: string): string => {
	const trimmed = content.trim();

	return trimmed ? `\n\n${trimmed}\n\n` : '';
};

const renderList = (element: ElementNode, context: RenderContext): string => {
	const ordered = element.tag === 'ol';
	const start = Number.parseInt(element.attributes.start ?? '1', 10) || 1;
	const indent = '  '.repeat(context.listDepth);
	const items = element.children.filter((child): child is ElementNode => typeof child !== 'string' && child.tag === 'li');

	const lines = items.map((item, index) => {
		const marker = ordered ? `${start + index}.` : '-';
		const content = indentListItem(
			collapseBlankLines(renderChildren(item, { ...context, listDepth: context.listDepth + 1 })).trim(),
			indent,
		);

		return `${indent}${marker} ${content}`;
	});

	return context.listDepth > 0 ? `\n${lines.join('\n')}\n` : block(lines.join('\n'));
};

const collectTableRows = (node: ElementNode, context: RenderContext, rows: string[][]): string[][] => {
	for (const child of node.children) {
		if (typeof child === 'string') {
			continue;
		}

		if (child.tag === 'tr') {
			rows.push(child.children
				.filter((cell): cell is ElementNode => typeof cell !== 'string' && (cell.tag === 'td' || cell.tag === 'th'))
				.map(cell => renderInline(cell, context).replace(/\|/g, '\\|')));
		} else if (child.tag !== 'table') {
			collectTableRows(child, context, rows);
		}
	}

	return rows;
};

const renderTable = (element: ElementNode, context: RenderContext): string => {
	const rows = collectTableRows(element, context, []);
	const width = Math.max(0, ...rows.map(row => row.length));

	if (!width) {
		return '';
	}

	const padded = rows.map(row => [...row, ...Array.from({ length: width - row.length }, () => '')]);
	const [header, ...body] = padded;
	const lines = [
		`| ${header.join(' | ')} |`,
		`| ${header.map(() => '---').join(' | ')} |`,
		...body.map(row => `| ${row.join(' | ')} |`),
	];

	return block(lines.join('\n'));
};

const renderElement = (element: ElementNode, context: RenderContext): string => {
	const { tag } = element;

	const isPageChrome = context.skipPageChrome
		&& (tag === 'nav' || (PAGE_CHROME_TAGS.has(tag) && !context.inContentSection));

	if (SKIPPED_TAGS.has(tag) || isHidden(element) || isPageChrome) {
		return '';
	}

	const headingLevel = /^h([1-6])$/.exec(tag)?.[1];

	if (headingLevel) {
		const text = linkBlockText(renderInline(element, context), context);

		return text ? block(`${'#'.repeat(Number(headingLevel))} ${text}`) : '';
	}

	switch (tag) {
		case 'p':
			return block(linkBlockText(renderInline(element, context, true), context));
		case 'button':
			// Tab and accordion triggers sit side by side without whitespace between them.
			return ` ${renderInline(element, context)} `;
		case 'br':
			return LINE_BREAK;
		case 'hr':
			return block('---');
		case 'strong':
		case 'b':
			return wrapInline(renderChildren(element, context), '**');
		case 'em':
		case 'i':
			return wrapInline(renderChildren(element, context), '_');
		case 'del':
		case 's':
			return wrapInline(renderChildren(element, context), '~~');
		case 'code': {
			const code = collapseWhitespace(textContent(element));
			const fence = code.includes('`') ? '``' : '`';

			return code.trim() ? `${fence}${code}${fence}` : '';
		}
		case 'pre': {
			const code = textContent(element).replace(/^\n/, '').replace(/\s+$/, '');
			const language = /language-([\w-]+)/.exec(findElement(element, child => child.tag === 'code')?.attributes.class ?? '')?.[1] ?? '';

			return code ? block(`\`\`\`${language}\n${code}\n\`\`\``) : '';
		}
		case 'a': {
			const href = resolveUrl(element.attributes.href ?? '', context.baseUrl);
			const isNavigable = href && !href.startsWith('#') && !/^javascript:/i.test(href);

			if (containsBlock(element)) {
				return isNavigable ? renderBlockLink(element, context, href) : block(renderChildren(element, context));
			}

			const text = renderInline(element, context);

			if (!isNavigable) {
				return text;
			}

			return text ? `[${text}](${href})` : '';
		}
		case 'img': {
			const src = resolveUrl(element.attributes.src ?? '', context.baseUrl);

			if (!src || src.startsWith('data:')) {
				return '';
			}

			return `![${escapeText(collapseWhitespace(element.attributes.alt ?? '').trim())}](${src})`;
		}
		case 'ul':
		case 'ol':
			return renderList(element, context);
		case 'blockquote': {
			const content = collapseBlankLines(renderChildren(element, context)).trim();

			return block(content.split('\n').map(line => (line ? `> ${line}` : '>')).join('\n'));
		}
		case 'table':
			return renderTable(element, context);
		default: {
			const childContext = CONTENT_SECTION_TAGS.has(tag) ? { ...context, inContentSection: true } : context;

			return BLOCK_TAGS.has(tag) || CONTENT_SECTION_TAGS.has(tag)
				? block(renderChildren(element, childContext))
				: renderChildren(element, childContext);
		}
	}
};

function renderNode(node: Node, context: RenderContext): string {
	if (typeof node === 'string') {
		return escapeText(collapseWhitespace(node));
	}

	return renderElement(node, context);
}

const tidyLines = (lines: string[]): string[] => {
	let inFence = false;

	return lines.map((line) => {
		if (isFence(line)) {
			inFence = !inFence;

			return line;
		}

		// Whitespace between two blocks leaves one space at the start of the next; list indents are even.
		return inFence ? line : line.replace(/[ \t]+$/, '').replace(/^ (?=\S)/, '').replace(/(\S) {2,}/g, '$1 ');
	});
};

const tidy = (markdown: string): string => collapseBlankLines(tidyLines(markdown.split('\n')).join('\n'))
	.replaceAll(`${LINE_BREAK} `, LINE_BREAK)
	.replaceAll(LINE_BREAK, '\\\n')
	.trim();

/**
 * Converts a full HTML document to Markdown, resolving relative links and images against `url`.
 */
export const htmlToMarkdown = (html: string, url: string): string => {
	const document = parseHtml(html);
	const main = findElement(document, element => element.tag === 'main' || element.attributes.role === 'main');
	const body = findElement(document, element => element.tag === 'body') ?? document;
	const content = main ?? body;
	const markdown = tidy(renderNode(content, { baseUrl: url, skipPageChrome: !main, inContentSection: false, listDepth: 0 }));

	if (findElement(content, element => element.tag === 'h1')) {
		return `${markdown}\n`;
	}

	const titleElement = findElement(document, element => element.tag === 'title');
	const title = titleElement ? collapseWhitespace(decodeEntities(textContent(titleElement))).trim() : '';

	return title ? `# ${escapeText(title)}\n\n${markdown}\n` : `${markdown}\n`;
};
