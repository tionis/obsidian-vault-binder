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
			"Write stable output file names and overwrite existing exports with the same name.",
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
			"Use \"Cleanup exports\" to prune old EPUB files from your output folder using a retention policy.",
			"Track build progress from the manager progress panel while export runs asynchronously.",
		],
	},
	{
		title: "Tag query parsing rules",
		paragraphs: [
			"Tag queries are space-separated tokens supporting inclusion, exclusion, and path filters.",
		],
		bullets: [
			"Include tag: #tag (or just tag) - note must have this tag.",
			"Exclude tag: -#tag (or -tag) - note must NOT have this tag.",
			"Include path: path:folder - note path must contain this string.",
			"Exclude path: -path:folder - note path must NOT contain this string.",
			"Require all tags = on means every inclusion tag must be present.",
			"Require all tags = off means any inclusion tag can match.",
			"Hierarchical tag parents are automatically matched: a note with #a/b/c also matches #a and #a/b.",
		],
	},
	{
		title: "Story note path parsing rules",
		paragraphs: [
			"Story profiles support hierarchical organization using Parts/Acts and Notes.",
		],
		bullets: [
			"Add Parts to group notes into nested structures (reflected in EPUB TOC).",
			"Add optional Part header or Scene header to any note entry (prepended to chapter content).",
			"Plain path format is supported: path/to/note.md or path/to/note.",
			"Wikilink format is supported: [[path/to/note]].",
			"Wikilink alias can override chapter title: [[path/to/note|Chapter title]].",
			"Explicit title override is supported: path/to/note.md => Chapter title.",
			"Reorder items using the drag-and-drop handles (⋮⋮).",
			"Unresolved paths are reported in diagnostics and export notice.",
		],
	},
	{
		title: "Audience censorship rules",
		paragraphs: [
			"Each quick export, wiki profile, and story profile has an Audience field. It accepts a comma-separated list of groups (for example: players,public).",
			"Audience filtering is callout-based: map callout names to groups in Book manager, then wrap conditional content in those callouts.",
		],
		bullets: [
			"Configure mapping rows in Book manager using callout=group-list format.",
			"Examples: gm=gm and spoiler=players,gm.",
			"Top-level mapped callout blocks are either included or excluded based on group intersection with the selected audience list.",
			"Included mapped callouts are unwrapped into normal markdown content for export.",
			"Unmapped callouts are left untouched.",
			"If no mapping is configured, audience filtering is effectively disabled.",
		],
		codeBlock: [
			"Settings mapping:",
			"gm=gm",
			"player=players",
			"",
			"In note:",
			"> [!gm] GM only",
			"> Keep this hidden from players.",
			"",
			"For audience \"players\", that block is excluded.",
			"For audience \"gm\", that block content is included.",
		].join("\n"),
	},
	{
		title: "Link and image resolution rules",
		bullets: [
			"External links starting with http://, https://, mailto:, or tel: are kept as external links.",
			"Internal links are normalized by trimming wikilink wrappers, aliases, subpaths, and leading slash.",
			"Internal link resolver tries decoded URL variants, plus-to-space conversions, and double-decoding for encoded paths.",
			"Internal links resolve only if target note is part of the current exported chapter set.",
			"Supported Fancy A Story text and table fields resolve markdown links and wikilinks using the same chapter-link resolver.",
			"Unresolved links in supported nodes render as readable inline fallback markers instead of broken anchors.",
			"Image refs are normalized similarly and resolved against embedded image assets.",
			"When an image cannot be resolved, text fallback is rendered and unresolved image count is reported.",
		],
	},
	{
		title: "Rendering rules",
		bullets: [
			"Fancy A Story supported nodes are parsed and rendered to EPUB-safe XHTML.",
			"Timeline nodes support vertical/horizontal orientations and numbered/plain markers.",
			"Timeline entries honor skip/no-icon/no-fancy metadata.",
			"Notes with no supported nodes use markdown fallback XHTML renderer.",
			"Fallback renderer supports headings, lists, links, code blocks, blockquotes, horizontal rules, and pipe-table parsing.",
			"Table rendering constrains column width and table images to reduce layout blowups in e-readers.",
			"Backlinks section is appended to chapter body when other included chapters link to that chapter.",
		],
	},
	{
		title: "Output rules",
		bullets: [
			"All export commands write to the single configured global output folder.",
			"File names are stable and based on the book name (or active note name).",
			"Existing files with the same name are overwritten.",
			"EPUB metadata includes a book identifier derived from the book config ID when available.",
			"EPUB metadata includes export timestamp (dc:date) and modified timestamp (dcterms:modified).",
			"Book config notes are written to the configured config folder as managed Markdown notes.",
		],
	},
	{
		title: "Sync-safe guidance",
		bullets: [
			"Use a dedicated export folder (default: vault-binder/exports) only for generated EPUB files.",
			"Exports overwrite existing files with the same book name, which keeps artifact growth predictable.",
			"If you do not need EPUB binaries on every device, exclude the export folder from Obsidian Sync.",
			"Keep book config notes in a dedicated config folder (default: vault-binder/book-configs) so managed profile notes stay isolated.",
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
