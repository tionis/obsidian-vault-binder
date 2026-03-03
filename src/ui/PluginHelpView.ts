import { ButtonComponent, ItemView, type WorkspaceLeaf } from "obsidian";
import type VaultBinderPlugin from "../main";
import { openBookManagerView } from "./BookManagerView";

export const PLUGIN_HELP_VIEW_TYPE = "vault-binder-help";

interface HelpSection {
	title: string;
	paragraphs?: string[];
	bullets?: string[];
	codeBlock?: string;
}

const HELP_SECTIONS: HelpSection[] = [
	{
		title: "Core functionality",
		bullets: [
			"Build EPUB from one active note.",
			"Build EPUB from quick tag selection.",
			"Build EPUB from reusable wiki profiles (query-driven).",
			"Build EPUB from reusable story profiles (explicit chapter order).",
			"Embed supported image assets directly into the EPUB package.",
			"Append compact backlinks section for included internal note references.",
			"Auto-increment export versions per note, query, wiki profile, and story profile.",
			"Persist wiki and story profile configs as managed Markdown notes in the configured config folder.",
		],
	},
	{
		title: "Book manager workflow",
		bullets: [
			"Use the Book manager page as the central GUI for creating, duplicating, deleting, and building books.",
			"Use Wiki books for tag-query selection and sorting.",
			"Use Story books for explicit chapter lists and order control.",
			"Set global output folder and config notes folder in plugin settings.",
			"Track build progress from the manager progress panel while export runs asynchronously.",
		],
	},
	{
		title: "Tag query parsing rules",
		paragraphs: [
			"Tag queries are parsed by splitting on commas and whitespace.",
		],
		bullets: [
			"Tokens are normalized to lowercase.",
			"Tokens without leading # are converted to #tag format.",
			"Duplicate query tags are removed.",
			"Require all tags = on means every query tag must be present on the note.",
			"Require all tags = off means any query tag can match.",
			"Hierarchical tag parents are automatically matched: a note with #a/b/c also matches #a and #a/b.",
			"Frontmatter tags and inline tags are both considered.",
		],
	},
	{
		title: "Story note path parsing rules",
		paragraphs: [
			"Story entry note paths are parsed as newline-separated or comma-separated values.",
		],
		bullets: [
			"Plain path format is supported: path/to/note.md or path/to/note.",
			"Wikilink format is supported: [[path/to/note]].",
			"Wikilink alias can override chapter title: [[path/to/note|Chapter title]].",
			"Explicit title override is supported: path/to/note.md => Chapter title.",
			"Aliases and #subpaths are stripped for file resolution.",
			"Leading / is stripped during normalization.",
			"First resolved instance of a file wins; duplicates are ignored and counted.",
			"Unresolved paths are reported in diagnostics and export notice.",
		],
	},
	{
		title: "Audience censorship rules",
		paragraphs: [
			"Each quick export, wiki profile, and story profile has an Audience value. Content can be conditionally included or excluded by audience directives inside Markdown.",
		],
		bullets: [
			"Directive wrappers supported: %% ... %% and <!-- ... -->.",
			"Start token: vault-binder:audience plus rule tokens.",
			"End tokens: /vault-binder:audience or vault-binder:audience:end.",
			"include and only define allow-list audiences.",
			"exclude and hide define deny-list audiences.",
			"Bare tokens are treated as include values.",
			"Directives are stack-based and can be nested.",
			"Directive syntax is single-line marker based; block contents are normal markdown lines between start and end markers.",
		],
		codeBlock: [
			"%% vault-binder:audience include=players %%",
			"Visible only for players",
			"%% /vault-binder:audience %%",
			"",
			"<!-- vault-binder:audience exclude=public -->",
			"GM notes",
			"<!-- /vault-binder:audience -->",
		].join("\n"),
	},
	{
		title: "Link and image resolution rules",
		bullets: [
			"External links starting with http://, https://, mailto:, or tel: are kept as external links.",
			"Internal links are normalized by trimming wikilink wrappers, aliases, subpaths, and leading slash.",
			"Internal link resolver tries decoded URL variants, plus-to-space conversions, and double-decoding for encoded paths.",
			"Internal links resolve only if target note is part of the current exported chapter set.",
			"Image refs are normalized similarly and resolved against embedded image assets.",
			"When an image cannot be resolved, text fallback is rendered and unresolved image count is reported.",
		],
	},
	{
		title: "Rendering rules",
		bullets: [
			"Fancy A Story supported nodes are parsed and rendered to EPUB-safe XHTML.",
			"Notes with no supported nodes use markdown fallback XHTML renderer.",
			"Fallback renderer supports headings, lists, links, code blocks, blockquotes, horizontal rules, and pipe-table parsing.",
			"Table rendering constrains column width and table images to reduce layout blowups in e-readers.",
			"Backlinks section is appended to chapter body when other included chapters link to that chapter.",
		],
	},
	{
		title: "Versioning and output rules",
		bullets: [
			"Export versions are tracked per logical key (note path, query signature, wiki profile ID, story profile ID).",
			"Output file names include version suffix vN and avoid collisions.",
			"All export commands write to the single configured global output folder.",
			"Book config notes are written to the configured config folder as managed Markdown notes.",
		],
	},
	{
		title: "Troubleshooting",
		bullets: [
			"If a build fails, inspect the developer console for [vault-binder] errors.",
			"If no notes match, verify tags are indexed and query tags are normalized as expected.",
			"If story chapters are missing, verify each path resolves in the vault and check diagnostics in Story books.",
			"If images are missing, verify image format/path and whether the reference is resolvable from the note context.",
		],
	},
];

export class PluginHelpView extends ItemView {
	private readonly plugin: VaultBinderPlugin;

	constructor(leaf: WorkspaceLeaf, plugin: VaultBinderPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return PLUGIN_HELP_VIEW_TYPE;
	}

	getDisplayText(): string {
		return "Vault binder help";
	}

	getIcon(): string {
		return "circle-help";
	}

	async onOpen(): Promise<void> {
		this.render();
	}

	async onClose(): Promise<void> {
		this.contentEl.empty();
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass("vault-binder-help");

		contentEl.createEl("h2", { text: "Vault binder help" });
		contentEl.createEl("p", {
			text: "Reference for commands, book workflows, parsing rules, and export behavior.",
		});

		const actions = contentEl.createDiv({ cls: "vault-binder-help-actions" });
		new ButtonComponent(actions).setButtonText("Open book manager").setCta().onClick(() => {
			void openBookManagerView(this.plugin);
		});

		for (const section of HELP_SECTIONS) {
			this.renderSection(contentEl, section);
		}
	}

	private renderSection(container: HTMLElement, section: HelpSection): void {
		const card = container.createDiv({ cls: "vault-binder-help-card" });
		card.createEl("h3", { text: section.title });

		for (const paragraph of section.paragraphs ?? []) {
			card.createEl("p", { text: paragraph });
		}

		if (section.bullets && section.bullets.length > 0) {
			const list = card.createEl("ul");
			for (const bullet of section.bullets) {
				list.createEl("li", { text: bullet });
			}
		}

		if (section.codeBlock) {
			const pre = card.createEl("pre", { cls: "vault-binder-help-code" });
			pre.createEl("code", { text: section.codeBlock });
		}
	}
}

export async function openPluginHelpView(plugin: VaultBinderPlugin): Promise<void> {
	const { workspace } = plugin.app;
	let leaf = workspace
		.getLeavesOfType(PLUGIN_HELP_VIEW_TYPE)
		.find((candidate) => candidate.getRoot() === workspace.rootSplit);
	if (!leaf) {
		leaf = workspace.getLeaf(true);
		await leaf.setViewState({
			type: PLUGIN_HELP_VIEW_TYPE,
			active: true,
		});
	}

	await workspace.revealLeaf(leaf);
}
