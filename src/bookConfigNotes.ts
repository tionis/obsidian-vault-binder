import { TFile, parseYaml, stringifyYaml } from "obsidian";
import type VaultBinderPlugin from "./main";
import {
	createNewStoryBookEntry,
	createNewStoryBookGroup,
	ensureExportProfiles,
	type EpubExportProfile,
	type EpubChapterSortMode,
	type StoryBookEntry,
	type StoryBookGroup,
	type StoryBookItem,
	type StoryBookProfile,
} from "./settings";
import { normalizeAudienceList } from "./audience";
import { ensureVaultFolderPath, normalizeVaultFolderPath, sanitizeFileName } from "./utils/vaultPaths";

const BOOK_CONFIG_MARKER_KEY = "vaultBinderBookConfig";
const BOOK_CONFIG_KIND_KEY = "kind";
const BOOK_CONFIG_KIND_WIKI = "wiki";
const BOOK_CONFIG_KIND_STORY = "story";

interface ParsedWikiConfig {
	isDefault: boolean;
	profile: EpubExportProfile;
}

interface ParsedStoryConfig {
	isDefault: boolean;
	profile: StoryBookProfile;
}

export async function initializeBookConfigNotes(plugin: VaultBinderPlugin): Promise<void> {
	const loadedFromNotes = await loadBookConfigsFromNotes(plugin);
	if (loadedFromNotes) {
		await plugin.saveSettings();
		return;
	}

	await persistBookConfigsToNotes(plugin);
}

export async function loadBookConfigsFromNotes(plugin: VaultBinderPlugin): Promise<boolean> {
	const configFolder = normalizeVaultFolderPath(plugin.settings.bookConfigFolder);
	if (configFolder.length === 0) {
		return false;
	}

	const files = listMarkdownFilesInFolder(plugin, configFolder);
	if (files.length === 0) {
		return false;
	}

	const wikiProfilesById = new Map<string, EpubExportProfile>();
	const storyProfilesById = new Map<string, StoryBookProfile>();
	let defaultWikiId = "";
	let defaultStoryId = "";

	for (const file of files) {
		const parsed = await parseManagedConfigNote(plugin, file);
		if (!parsed) {
			continue;
		}

		if ("tagQuery" in parsed.profile) {
			if (wikiProfilesById.has(parsed.profile.id)) {
				continue;
			}
			wikiProfilesById.set(parsed.profile.id, parsed.profile);
			if (parsed.isDefault && defaultWikiId.length === 0) {
				defaultWikiId = parsed.profile.id;
			}
			continue;
		}

		if (storyProfilesById.has(parsed.profile.id)) {
			continue;
		}
		storyProfilesById.set(parsed.profile.id, parsed.profile);
		if (parsed.isDefault && defaultStoryId.length === 0) {
			defaultStoryId = parsed.profile.id;
		}
	}

	if (wikiProfilesById.size === 0 && storyProfilesById.size === 0) {
		return false;
	}

	if (wikiProfilesById.size > 0) {
		plugin.settings.exportProfiles = [...wikiProfilesById.values()];
	}
	if (storyProfilesById.size > 0) {
		plugin.settings.storyBookProfiles = [...storyProfilesById.values()];
	}
	if (defaultWikiId.length > 0) {
		plugin.settings.defaultExportProfileId = defaultWikiId;
	}
	if (defaultStoryId.length > 0) {
		plugin.settings.defaultStoryBookProfileId = defaultStoryId;
	}

	ensureExportProfiles(plugin.settings);
	return true;
}

export async function persistBookConfigsToNotes(plugin: VaultBinderPlugin): Promise<void> {
	ensureExportProfiles(plugin.settings);
	const configFolder = normalizeVaultFolderPath(plugin.settings.bookConfigFolder);
	if (configFolder.length === 0) {
		return;
	}

	await ensureVaultFolderPath(plugin, configFolder);
	const managedFiles = await listManagedConfigFiles(plugin, configFolder);
	const expectedPaths = new Set<string>();

	for (const profile of plugin.settings.exportProfiles) {
		const filePath = buildConfigNotePath(configFolder, BOOK_CONFIG_KIND_WIKI, profile.id);
		expectedPaths.add(filePath);
		const content = buildWikiConfigNoteContent(
			profile,
			profile.id === plugin.settings.defaultExportProfileId
		);
		await upsertMarkdownFile(plugin, filePath, content);
	}

	for (const profile of plugin.settings.storyBookProfiles) {
		const filePath = buildConfigNotePath(configFolder, BOOK_CONFIG_KIND_STORY, profile.id);
		expectedPaths.add(filePath);
		const content = buildStoryConfigNoteContent(
			profile,
			profile.id === plugin.settings.defaultStoryBookProfileId
		);
		await upsertMarkdownFile(plugin, filePath, content);
	}

	for (const file of managedFiles) {
		if (expectedPaths.has(file.path)) {
			continue;
		}
		await plugin.app.fileManager.trashFile(file);
	}
}

function listMarkdownFilesInFolder(plugin: VaultBinderPlugin, folderPath: string): TFile[] {
	const prefix = `${folderPath}/`;
	return plugin.app.vault.getMarkdownFiles().filter((file) => file.path.startsWith(prefix));
}

async function listManagedConfigFiles(
	plugin: VaultBinderPlugin,
	configFolder: string
): Promise<TFile[]> {
	const files = listMarkdownFilesInFolder(plugin, configFolder);
	const managed: TFile[] = [];

	for (const file of files) {
		const frontmatter = await readFrontmatterFromFile(plugin, file);
		if (!frontmatter || frontmatter[BOOK_CONFIG_MARKER_KEY] !== true) {
			continue;
		}
		managed.push(file);
	}

	return managed;
}

async function parseManagedConfigNote(
	plugin: VaultBinderPlugin,
	file: TFile
): Promise<ParsedWikiConfig | ParsedStoryConfig | null> {
	const frontmatter = await readFrontmatterFromFile(plugin, file);
	if (!frontmatter || frontmatter[BOOK_CONFIG_MARKER_KEY] !== true) {
		return null;
	}

	const kind =
		typeof frontmatter[BOOK_CONFIG_KIND_KEY] === "string"
			? frontmatter[BOOK_CONFIG_KIND_KEY].trim().toLowerCase()
			: "";
	if (kind === BOOK_CONFIG_KIND_WIKI) {
		return parseWikiConfigFrontmatter(frontmatter);
	}
	if (kind === BOOK_CONFIG_KIND_STORY) {
		return parseStoryConfigFrontmatter(frontmatter);
	}

	return null;
}

function parseWikiConfigFrontmatter(values: Record<string, unknown>): ParsedWikiConfig | null {
	const id = readString(values.id);
	if (id.length === 0) {
		return null;
	}

	const name = readString(values.name) || "New profile";
	const audience = normalizeAudienceList(values.audience);
	const tagQuery = readString(values.tagQuery) || "#lorebook";
	const sortMode = (readString(values.sortMode) || "path-asc") as EpubChapterSortMode;
	const requireAllTags = values.requireAllTags === true;
	const isDefault = values.isDefault === true;

	return {
		isDefault,
		profile: {
			id,
			name,
			audience,
			tagQuery,
			requireAllTags,
			sortMode,
		},
	};
}

function parseStoryConfigFrontmatter(values: Record<string, unknown>): ParsedStoryConfig | null {
	const id = readString(values.id);
	if (id.length === 0) {
		return null;
	}

	const name = readString(values.name) || "New story profile";
	const audience = normalizeAudienceList(values.audience);
	const entries: StoryBookItem[] = parseStoryItems(values.entries);
	const isDefault = values.isDefault === true;

	return {
		isDefault,
		profile: {
			id,
			name,
			audience,
			entries: entries.length > 0 ? entries : [createNewStoryBookEntry()],
		},
	};
}

function parseStoryItems(rawItems: unknown): StoryBookItem[] {
	if (!Array.isArray(rawItems)) {
		return [];
	}

	const items: StoryBookItem[] = [];
	for (const rawItem of rawItems) {
		if (!isRecord(rawItem)) {
			continue;
		}

		const kind = readString(rawItem.kind) || "note";
		if (kind === "group") {
			const id = readString(rawItem.id) || createGeneratedId("story-group");
			const title = readString(rawItem.title) || "New Part";
			const nestedEntries = parseStoryItems(rawItem.entries);
			items.push({
				kind: "group",
				id,
				title,
				entries: nestedEntries,
			});
		} else {
			const id = readString(rawItem.id) || createGeneratedId("story-entry");
			const title = readString(rawItem.title);
			const sceneHeader = readString(rawItem.sceneHeader);
			const partTitle = readString(rawItem.partTitle);
			const notePaths = readNotePaths(rawItem.notePaths);
			items.push({
				kind: "note",
				id,
				title,
				sceneHeader,
				partTitle,
				notePaths,
			});
		}
	}

	return items;
}

function readNotePaths(rawValue: unknown): string {
	if (typeof rawValue === "string") {
		return rawValue.trim();
	}
	if (Array.isArray(rawValue)) {
		return rawValue
			.map((item) => (typeof item === "string" ? item.trim() : ""))
			.filter((item) => item.length > 0)
			.join("\n");
	}
	return "";
}

function buildConfigNotePath(folder: string, kind: string, id: string): string {
	const safeId = sanitizeFileName(id, createGeneratedId("book-config")).replace(/\s+/g, "-");
	return `${folder}/${kind}-${safeId}.md`;
}

function buildWikiConfigNoteContent(profile: EpubExportProfile, isDefault: boolean): string {
	const frontmatter = stringifyYaml({
		[BOOK_CONFIG_MARKER_KEY]: true,
		[BOOK_CONFIG_KIND_KEY]: BOOK_CONFIG_KIND_WIKI,
		id: profile.id,
		name: profile.name,
		audience: profile.audience,
		isDefault,
		tagQuery: profile.tagQuery,
		requireAllTags: profile.requireAllTags,
		sortMode: profile.sortMode,
	}).trimEnd();

	return `---\n${frontmatter}\n---\n\n# ${profile.name}\n\nManaged by vault-binder.\n`;
}

function buildStoryConfigNoteContent(profile: StoryBookProfile, isDefault: boolean): string {
	const frontmatter = stringifyYaml({
		[BOOK_CONFIG_MARKER_KEY]: true,
		[BOOK_CONFIG_KIND_KEY]: BOOK_CONFIG_KIND_STORY,
		id: profile.id,
		name: profile.name,
		audience: profile.audience,
		isDefault,
		entries: serializeStoryItems(profile.entries),
	}).trimEnd();

	return `---\n${frontmatter}\n---\n\n# ${profile.name}\n\nManaged by vault-binder.\n`;
}

function serializeStoryItems(items: StoryBookItem[]): any[] {
	return items.map((item) => {
		if (item.kind === "group") {
			return {
				kind: "group",
				id: item.id,
				title: item.title,
				entries: serializeStoryItems(item.entries),
			};
		}
		return {
			kind: "note",
			id: item.id,
			title: item.title,
			sceneHeader: item.sceneHeader,
			partTitle: item.partTitle,
			notePaths: item.notePaths,
		};
	});
}

async function upsertMarkdownFile(
	plugin: VaultBinderPlugin,
	filePath: string,
	content: string
): Promise<void> {
	const existing = plugin.app.vault.getAbstractFileByPath(filePath);
	if (existing instanceof TFile) {
		await plugin.app.vault.modify(existing, content);
		return;
	}

	await plugin.app.vault.create(filePath, content);
}

async function readFrontmatterFromFile(
	plugin: VaultBinderPlugin,
	file: TFile
): Promise<Record<string, unknown> | null> {
	const content = await plugin.app.vault.cachedRead(file);
	const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
	if (!frontmatterMatch || !frontmatterMatch[1]) {
		return null;
	}

	try {
		const parsed: unknown = parseYaml(frontmatterMatch[1]);
		return isRecord(parsed) ? parsed : null;
	} catch {
		return null;
	}
}

function readString(value: unknown): string {
	return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function createGeneratedId(prefix: string): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return `${prefix}-${crypto.randomUUID()}`;
	}

	return `${prefix}-${Date.now()}`;
}
