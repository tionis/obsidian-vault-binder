#!/usr/bin/env node

import process from "node:process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJiti } from "jiti";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");

const jiti = createJiti(import.meta.url);
const { parseTagQuery, isTagQueryEmpty, stringifyTagQuery } = jiti(
	path.join(repoRoot, "src", "epub", "tagQuerySelection.ts")
);
const { applyAudienceCensorship } = jiti(
	path.join(repoRoot, "src", "epub", "audienceCensorship.ts")
);

let failureCount = 0;

function assert(condition, message) {
	if (!condition) {
		console.error(`❌ FAILED: ${message}`);
		failureCount += 1;
	} else {
		console.log(`✅ PASSED: ${message}`);
	}
}

function assertEquals(actual, expected, message) {
	if (JSON.stringify(actual) !== JSON.stringify(expected)) {
		console.error(`❌ FAILED: ${message}`);
		console.error(`   Expected: ${JSON.stringify(expected)}`);
		console.error(`   Actual:   ${JSON.stringify(actual)}`);
		failureCount += 1;
	} else {
		console.log(`✅ PASSED: ${message}`);
	}
}

// --- Tag Query Parsing Tests ---

console.log("\n--- Tag Query Parsing ---");

const q1 = parseTagQuery("#lore, #story");
assertEquals(q1.includeTags, ["#lore", "#story"], "Should parse multiple tags");
assert(!isTagQueryEmpty(q1), "q1 should not be empty");

const q2 = parseTagQuery("#lore -#secret path:notes -path:temp");
assertEquals(q2.includeTags, ["#lore"], "Should parse include tag");
assertEquals(q2.excludeTags, ["#secret"], "Should parse exclude tag");
assertEquals(q2.includePaths, ["notes"], "Should parse include path");
assertEquals(q2.excludePaths, ["temp"], "Should parse exclude path");

const q3 = parseTagQuery("");
assert(isTagQueryEmpty(q3), "Empty query should be empty");

const q4 = parseTagQuery("#lore/sub");
assertEquals(q4.includeTags, ["#lore/sub"], "Should handle hierarchical tags");

const q5 = parseTagQuery("-#lore");
assertEquals(q5.excludeTags, ["#lore"], "Should handle -# prefix for exclusion");

const q6 = parseTagQuery("-lore");
assertEquals(q6.excludeTags, ["#lore"], "Should handle - prefix without # for exclusion");

assertEquals(stringifyTagQuery(q2), "#lore -#secret path:notes -path:temp", "stringifyTagQuery should rebuild query");

// --- Audience Censorship Tests ---

console.log("\n--- Audience Censorship ---");

const map = "gm:gm,secret\nplayer:players";
const md1 = `
# Public Note
This is public.

> [!gm] Hidden for players
> This should only be visible to GMs.
> Even with multiple lines.

> [!player] Visible for players
> This should be visible to players too.
`;

const res1 = applyAudienceCensorship(md1, {
	audience: "players",
	audienceCalloutGroupMap: map
});

console.log("res1.markdown length:", res1.markdown.length);
console.log("res1.hiddenLineCount:", res1.hiddenLineCount);

assert(res1.markdown.includes("Public Note"), "Should include public content");
assert(!res1.markdown.includes("Hidden for players"), "Should hide GM content for players");
if (!res1.markdown.includes("Visible for players")) {
	console.error("ACTUAL OUTPUT START");
	console.error(res1.markdown);
	console.error("ACTUAL OUTPUT END");
}
assert(res1.markdown.includes("Visible for players"), "Should show player content for players");

const res2 = applyAudienceCensorship(md1, {
	audience: "gm",
	audienceCalloutGroupMap: map
});

assert(res2.markdown.includes("Hidden for players"), "Should show GM content for GMs");
assert(!res2.markdown.includes("> [!gm]"), "Should unwrap callout markers");
assert(res2.markdown.includes("**Hidden for players**"), "Should bold title when unwrapped");

const res3 = applyAudienceCensorship(md1, {
	audience: "players,gm",
	audienceCalloutGroupMap: map
});

assert(res3.markdown.includes("Hidden for players"), "Should show GM content if multiple audiences match");

if (failureCount > 0) {
	console.error(`\nTotal failures: ${failureCount}`);
	process.exit(1);
} else {
	console.log("\nAll unit tests passed! ✨");
}
