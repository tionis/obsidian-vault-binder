#!/usr/bin/env node

import process from "node:process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");
const snapshotsDir = path.join(repoRoot, "docs", "fixtures", "snapshots");

const jiti = createJiti(import.meta.url);
const { renderSupportedNodesAsXhtml } = jiti(
	path.join(repoRoot, "src", "epub", "xhtml", "renderSupportedNodes.ts")
);
const { renderPlainMarkdownFallbackAsXhtml } = jiti(
	path.join(repoRoot, "src", "epub", "xhtml", "renderPlainMarkdownFallback.ts")
);
const { parseSupportedFancyStoryNodes } = jiti(
	path.join(repoRoot, "src", "features", "fancyAStory", "supportedNodes.ts")
);

await fs.mkdir(snapshotsDir, { recursive: true });

async function runSnapshotTest(name, markdown) {
	const nodes = parseSupportedFancyStoryNodes(markdown);
	const xhtml =
		nodes.length > 0
			? renderSupportedNodesAsXhtml(nodes, name, {
					resolveImageRef: (ref) => `img://${ref}`,
					resolveNoteLink: (link) => `note://${link}`,
				})
			: renderPlainMarkdownFallbackAsXhtml(markdown, name, {
					resolveImageRef: (ref) => `img://${ref}`,
					resolveNoteLink: (link) => `note://${link}`,
				});

	const snapshotPath = path.join(snapshotsDir, `${name}.xhtml`);
	try {
		const existing = await fs.readFile(snapshotPath, "utf8");
		if (existing.trim() !== xhtml.trim()) {
			console.error(`❌ SNAPSHOT FAILED: ${name}`);
			console.error(`   Output changed! Review manually or update snapshot.`);
			process.exit(1);
		} else {
			console.log(`✅ SNAPSHOT PASSED: ${name}`);
		}
	} catch (error) {
		if (error.code === "ENOENT") {
			await fs.writeFile(snapshotPath, xhtml);
			console.log(`🆕 SNAPSHOT CREATED: ${name}`);
		} else {
			throw error;
		}
	}
}

console.log("\n--- XHTML Snapshot Tests ---");

await runSnapshotTest("simple-note", "# Hello\nThis is a simple note.");

await runSnapshotTest("callout-note", `
# Callout Test
> [!info] Info Title
> This is info body.
> With [[Internal Link]] and ![[image.png]].
`);

await runSnapshotTest("story-blocks", `
# Story Blocks
---
name: Story Character
---
This is a story block if parsed.
Wait, supportedNodes handles maps and frontmatter.
`);

await runSnapshotTest("timeline-complex", `
# Timeline
> [!timeline] +horizontal +numbered
> ## Event 1
> Body 1
> ## Event 2
> Body 2
`);

console.log("\nAll snapshot tests passed! ✨");
