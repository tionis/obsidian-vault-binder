#!/usr/bin/env node

import process from "node:process";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..");
const fixturesOutput = path.join(repoRoot, "docs", "fixtures", "output");

console.log("--- Integration Tests ---");

console.log("\n1. Building regression fixtures...");
try {
	execSync("npm run build:fixtures", { stdio: "inherit", cwd: repoRoot });
} catch {
	console.error("❌ Failed to build regression fixtures.");
	process.exit(1);
}

console.log("\n2. Validating generated EPUBs with epubchecker...");
try {
	// We use --strict to ensure high quality of generated EPUBs
	execSync(`node scripts/validate-epub.mjs --strict "${fixturesOutput}"`, {
		stdio: "inherit",
		cwd: repoRoot,
	});
	console.log("\n✅ Integration tests passed! ✨");
} catch {
	console.error("\n❌ EPUB validation failed.");
	process.exit(1);
}
