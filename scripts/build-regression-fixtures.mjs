#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const FIXTURE_DATE = new Date("2026-03-03T00:00:00Z");
const FIXTURE_ICON_DATA_URI =
	"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAgMBAQEAfQAAAABJRU5ErkJggg==";

const FIXTURES = [
	{
		id: "encoded-links",
		title: "Regression fixture - Encoded links",
		chapterPaths: [
			"encoded-links.md",
			"Encoded Target.md",
			"Nested/Path With Space.md",
		],
	},
	{
		id: "tables-with-images",
		title: "Regression fixture - Tables with images",
		chapterPaths: ["tables-with-images.md"],
	},
	{
		id: "nested-callouts",
		title: "Regression fixture - Nested callouts",
		chapterPaths: ["nested-callouts.md"],
	},
	{
		id: "mixed-rendering",
		title: "Regression fixture - Mixed rendering modes",
		chapterPaths: ["mixed-supported.md", "mixed-fallback.md"],
	},
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");
const fixturesRoot = path.join(repoRoot, "docs", "fixtures", "notes");
const outputRoot = path.join(repoRoot, "docs", "fixtures", "output");

const jiti = createJiti(import.meta.url);
const { buildEpubBookAsync } = jiti(path.join(repoRoot, "src", "epub", "buildEpubBook.ts"));
const { parseSupportedFancyStoryNodes } = jiti(
	path.join(repoRoot, "src", "features", "fancyAStory", "supportedNodes.ts")
);
const { renderSupportedNodesAsXhtml } = jiti(
	path.join(repoRoot, "src", "epub", "xhtml", "renderSupportedNodes.ts")
);
const { renderPlainMarkdownFallbackAsXhtml } = jiti(
	path.join(repoRoot, "src", "epub", "xhtml", "renderPlainMarkdownFallback.ts")
);

await fs.mkdir(outputRoot, { recursive: true });
await cleanupOutputDirectory(outputRoot);

for (const fixture of FIXTURES) {
	const chapterHrefByPath = new Map();
	const chapterHrefByLookup = new Map();
	for (let index = 0; index < fixture.chapterPaths.length; index += 1) {
		const chapterPath = fixture.chapterPaths[index];
		if (!chapterPath) {
			continue;
		}
		const normalized = normalizeFixturePath(chapterPath);
		const href = `chapter-${index + 1}.xhtml`;
		chapterHrefByPath.set(normalized, href);
		for (const lookup of buildChapterLookupKeys(normalized)) {
			chapterHrefByLookup.set(lookup, href);
		}
	}

	const chapters = [];
	for (const chapterPath of fixture.chapterPaths) {
		const normalizedPath = normalizeFixturePath(chapterPath);
		const absolutePath = path.join(fixturesRoot, normalizedPath);
		const markdown = await fs.readFile(absolutePath, "utf8");
		const title = path.basename(normalizedPath, path.extname(normalizedPath));
		const nodes = parseSupportedFancyStoryNodes(markdown);
		const resolveNoteLink = (linkTarget) =>
			resolveFixtureNoteLink(linkTarget, chapterHrefByLookup);
		const resolveImageRef = (imageRef) => resolveFixtureImageRef(imageRef);

		const xhtml =
			nodes.length > 0
				? renderSupportedNodesAsXhtml(nodes, title, {
						resolveImageRef,
						resolveNoteLink,
					})
				: renderPlainMarkdownFallbackAsXhtml(markdown, title, {
						resolveImageRef,
						resolveNoteLink,
					});

		chapters.push({
			title,
			xhtml,
		});
	}

	const bytes = await buildEpubBookAsync({
		title: fixture.title,
		chapters,
		creator: "vault-binder regression fixtures",
		language: "en",
		identifier: `urn:vault-binder:fixture:${fixture.id}`,
		bookConfigId: `fixture-${fixture.id}`,
		exportedAt: FIXTURE_DATE,
		modified: FIXTURE_DATE,
	});

	const outputPath = path.join(outputRoot, `${fixture.id}.epub`);
	await fs.writeFile(outputPath, bytes);
	console.log(`Wrote ${path.relative(repoRoot, outputPath)}`);
}

console.log(`Generated ${FIXTURES.length} regression fixture EPUB file(s).`);

async function cleanupOutputDirectory(directoryPath) {
	const entries = await fs.readdir(directoryPath, { withFileTypes: true });
	for (const entry of entries) {
		if (!entry.isFile()) {
			continue;
		}
		if (!entry.name.toLowerCase().endsWith(".epub")) {
			continue;
		}
		await fs.unlink(path.join(directoryPath, entry.name));
	}
}

function normalizeFixturePath(value) {
	return value.replace(/\\/g, "/").replace(/^\/+/, "");
}

function buildChapterLookupKeys(chapterPath) {
	const keys = new Set();
	const normalized = normalizeInternalLinkpath(chapterPath);
	if (!normalized) {
		return [];
	}

	keys.add(normalized);
	if (normalized.toLowerCase().endsWith(".md")) {
		keys.add(normalized.slice(0, -3));
	}

	return [...keys];
}

function resolveFixtureNoteLink(linkTarget, chapterHrefByLookup) {
	const trimmed = linkTarget.trim();
	if (!trimmed) {
		return null;
	}

	if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) {
		return trimmed;
	}

	const normalized = normalizeInternalLinkpath(trimmed);
	if (!normalized) {
		return null;
	}

	for (const candidate of buildInternalLinkCandidates(normalized)) {
		const href = chapterHrefByLookup.get(candidate);
		if (href) {
			return href;
		}
	}

	return null;
}

function resolveFixtureImageRef(imageRef) {
	const normalized = normalizeImageLinkpath(imageRef);
	if (!normalized) {
		return null;
	}

	if (normalized.toLowerCase() === "fixture-icon.png") {
		return FIXTURE_ICON_DATA_URI;
	}

	return null;
}

function normalizeInternalLinkpath(linkTarget) {
	let candidate = linkTarget.trim();
	if (candidate.startsWith("[[") && candidate.endsWith("]]")) {
		candidate = candidate.slice(2, -2).trim();
	}

	const aliasIndex = candidate.indexOf("|");
	if (aliasIndex >= 0) {
		candidate = candidate.slice(0, aliasIndex).trim();
	}

	const subpathIndex = candidate.indexOf("#");
	if (subpathIndex >= 0) {
		candidate = candidate.slice(0, subpathIndex).trim();
	}

	return candidate.replace(/^\/+/, "").replace(/\\/g, "/");
}

function buildInternalLinkCandidates(linkpath) {
	const candidates = new Set();
	const trimmed = linkpath.trim();
	if (!trimmed) {
		return [];
	}

	for (const base of buildDecodedLinkpathVariants(trimmed)) {
		const normalized = normalizeLinkpathCandidate(base);
		if (!normalized) {
			continue;
		}

		candidates.add(normalized);
		if (normalized.toLowerCase().endsWith(".md")) {
			candidates.add(normalized.slice(0, -3));
		}
	}

	return [...candidates];
}

function buildDecodedLinkpathVariants(value) {
	const variants = new Set([value]);
	const decoded = tryDecodeURIComponent(value);
	if (decoded && decoded !== value) {
		variants.add(decoded);
	}

	const plusAsSpaceEncoded = value.replace(/\+/g, "%20");
	if (plusAsSpaceEncoded !== value) {
		variants.add(plusAsSpaceEncoded);
		const plusDecoded = tryDecodeURIComponent(plusAsSpaceEncoded);
		if (plusDecoded) {
			variants.add(plusDecoded);
		}
	}

	if (decoded) {
		const decodedTwice = tryDecodeURIComponent(decoded);
		if (decodedTwice) {
			variants.add(decodedTwice);
		}
	}

	return [...variants];
}

function normalizeLinkpathCandidate(value) {
	let candidate = value.trim().replace(/^\/+/, "").replace(/\\/g, "/");
	if (candidate.startsWith("./")) {
		candidate = candidate.slice(2);
	}

	const hashIndex = candidate.indexOf("#");
	if (hashIndex >= 0) {
		candidate = candidate.slice(0, hashIndex).trim();
	}

	const queryIndex = candidate.indexOf("?");
	if (queryIndex >= 0) {
		candidate = candidate.slice(0, queryIndex).trim();
	}

	return candidate;
}

function tryDecodeURIComponent(value) {
	try {
		return decodeURIComponent(value);
	} catch {
		return null;
	}
}

function normalizeImageLinkpath(imageRef) {
	const withoutBang = imageRef.trim().startsWith("!") ? imageRef.trim().slice(1) : imageRef.trim();
	const unwrapped =
		withoutBang.startsWith("[[") && withoutBang.endsWith("]]")
			? withoutBang.slice(2, -2)
			: withoutBang;
	const withoutPipe = unwrapped.split("|")[0] ?? "";
	const withoutSubpath = withoutPipe.split("#")[0] ?? "";
	return withoutSubpath.trim().replace(/^\/+/, "").replace(/\\/g, "/");
}
