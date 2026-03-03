#!/usr/bin/env node

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import epubchecker from "epubchecker";

const args = process.argv.slice(2);
const options = {
	all: false,
	latest: false,
	root: "",
	strict: false,
	includeWarnings: true,
	includeNotices: true,
	ignorePatterns: [],
};
const targets = [];

for (let index = 0; index < args.length; index += 1) {
	const arg = args[index];
	if (!arg) {
		continue;
	}

	if (arg === "--all") {
		options.all = true;
		continue;
	}

	if (arg === "--help" || arg === "-h") {
		printUsage();
		process.exit(0);
	}

	if (arg === "--latest") {
		options.latest = true;
		continue;
	}

	if (arg === "--strict") {
		options.strict = true;
		continue;
	}

	if (arg === "--no-warnings") {
		options.includeWarnings = false;
		continue;
	}

	if (arg === "--no-notices") {
		options.includeNotices = false;
		continue;
	}

	if (arg === "--root") {
		const next = args[index + 1];
		if (!next || next.startsWith("--")) {
			exitWithError("Missing value for --root.");
		}
		options.root = next;
		index += 1;
		continue;
	}

	if (arg === "--ignore") {
		const next = args[index + 1];
		if (!next || next.startsWith("--")) {
			exitWithError("Missing value for --ignore.");
		}
		options.ignorePatterns.push(next);
		index += 1;
		continue;
	}

	if (arg.startsWith("--")) {
		exitWithError(`Unknown option: ${arg}`);
	}

	targets.push(arg);
}

if (targets.length > 0 && (options.all || options.latest)) {
	exitWithError("Use either explicit paths or --all/--latest, not both.");
}

if (options.all && options.latest) {
	exitWithError("Use only one of --all or --latest.");
}

let epubFiles = [];
if (targets.length > 0) {
	epubFiles = await collectEpubFilesFromTargets(targets);
} else if (options.all || options.latest) {
	const root = resolveRootDirectory(options.root);
	epubFiles = await collectEpubFilesFromDirectory(root);
	if (options.latest) {
		const latest = await findLatestEpub(epubFiles);
		epubFiles = latest ? [latest] : [];
	}
} else {
	printUsage();
	process.exit(1);
}

if (epubFiles.length === 0) {
	exitWithError("No EPUB files found.");
}

console.log(`Validating ${epubFiles.length} EPUB file(s)...`);

let filesWithErrors = 0;
let filesWithWarnings = 0;
const ignoreRegexes = buildIgnoreRegexes(options.ignorePatterns);
for (const file of epubFiles) {
	try {
		const report = await epubchecker(file, {
			includeWarnings: options.includeWarnings,
			includeNotices: options.includeNotices,
			ignore: ignoreRegexes.length > 0 ? ignoreRegexes : undefined,
		});
		const summary = summarizeReport(report);
		const relativeFile = path.relative(process.cwd(), file) || file;
		console.log(
			`${relativeFile}: ${summary.fatal} fatal, ${summary.error} errors, ${summary.warning} warnings, ${summary.info} notices`
		);

		if (summary.fatal + summary.error > 0) {
			filesWithErrors += 1;
			continue;
		}

		if (summary.warning > 0) {
			filesWithWarnings += 1;
		}
	} catch (error) {
		filesWithErrors += 1;
		const message = error instanceof Error ? error.message : String(error);
		console.error(`${file}: validation failed (${message})`);
	}
}

if (filesWithErrors > 0) {
	console.error(`Validation failed for ${filesWithErrors} file(s).`);
	process.exit(1);
}

if (options.strict && filesWithWarnings > 0) {
	console.error(
		`Strict validation failed: ${filesWithWarnings} file(s) contain warnings.`
	);
	process.exit(1);
}

console.log("Validation passed.");

function summarizeReport(report) {
	const messages = Array.isArray(report?.messages) ? report.messages : [];
	let fatal = 0;
	let error = 0;
	let warning = 0;
	let info = 0;

	for (const message of messages) {
		if (message?.severity === "FATAL") {
			fatal += 1;
			continue;
		}
		if (message?.severity === "ERROR") {
			error += 1;
			continue;
		}
		if (message?.severity === "WARNING") {
			warning += 1;
			continue;
		}
		if (message?.severity === "INFO") {
			info += 1;
		}
	}

	return { fatal, error, warning, info };
}

async function collectEpubFilesFromTargets(targetPaths) {
	const files = [];
	for (const targetPath of targetPaths) {
		const resolved = path.resolve(process.cwd(), targetPath);
		const stats = await safeStat(resolved);
		if (!stats) {
			exitWithError(`Path not found: ${targetPath}`);
		}

		if (stats.isFile()) {
			if (resolved.toLowerCase().endsWith(".epub")) {
				files.push(resolved);
			}
			continue;
		}

		if (stats.isDirectory()) {
			const nested = await collectEpubFilesFromDirectory(resolved);
			files.push(...nested);
		}
	}

	return uniqueFiles(files);
}

async function collectEpubFilesFromDirectory(rootDir) {
	const files = [];
	await walkDirectory(rootDir, files);
	return uniqueFiles(files);
}

async function walkDirectory(currentDir, files) {
	const entries = await fs.readdir(currentDir, { withFileTypes: true });
	for (const entry of entries) {
		const name = entry.name;
		if (entry.isDirectory()) {
			if (name === ".git" || name === "node_modules") {
				continue;
			}
			await walkDirectory(path.join(currentDir, name), files);
			continue;
		}

		if (entry.isFile() && name.toLowerCase().endsWith(".epub")) {
			files.push(path.join(currentDir, name));
		}
	}
}

async function findLatestEpub(files) {
	let latest = null;
	let latestMtime = -1;

	for (const file of files) {
		const stats = await safeStat(file);
		if (!stats || !stats.isFile()) {
			continue;
		}

		if (stats.mtimeMs > latestMtime) {
			latestMtime = stats.mtimeMs;
			latest = file;
		}
	}

	return latest;
}

function uniqueFiles(files) {
	return [...new Set(files.map((file) => path.resolve(file)))];
}

async function safeStat(targetPath) {
	try {
		return await fs.stat(targetPath);
	} catch {
		return null;
	}
}

function resolveRootDirectory(rootOption) {
	if (rootOption.trim().length > 0) {
		return path.resolve(process.cwd(), rootOption);
	}

	const detectedVaultRoot = detectVaultRoot(process.cwd());
	return detectedVaultRoot ?? process.cwd();
}

function detectVaultRoot(cwd) {
	const match = cwd.match(/^(.*?)[/\\]\.obsidian[/\\]plugins[/\\][^/\\]+/);
	if (!match?.[1]) {
		return null;
	}

	return match[1];
}

function printUsage() {
	console.log(`Usage:
  npm run validate:epub -- <file-or-directory> [...]
  npm run validate:epub -- --all [--root <directory>]
  npm run validate:epub -- --latest [--root <directory>]

Options:
  --all           Validate all EPUB files under a root directory.
  --latest        Validate only the latest EPUB file under a root directory.
  --root <dir>    Root directory for --all/--latest. Default: detected vault root or cwd.
  --ignore <re>   Ignore matching report IDs/messages. Can be repeated.
  --strict        Fail when warnings are present.
  --no-warnings   Ignore warnings in report output.
  --no-notices    Ignore notices in report output.`);
}

function buildIgnoreRegexes(patterns) {
	const regexes = [];
	for (const pattern of patterns) {
		try {
			regexes.push(new RegExp(pattern));
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			exitWithError(`Invalid --ignore regex "${pattern}": ${message}`);
		}
	}
	return regexes;
}

function exitWithError(message) {
	console.error(message);
	process.exit(1);
}
