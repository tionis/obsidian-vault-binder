import { TFile } from "obsidian";
import type { SupportedNode } from "../features/fancyAStory/supportedNodes";
import type VaultBinderPlugin from "../main";
import type { EpubBookAsset } from "./buildEpubBook";

const IMAGE_MEDIA_TYPE_BY_EXTENSION: Record<string, string> = {
	apng: "image/apng",
	avif: "image/avif",
	bmp: "image/bmp",
	gif: "image/gif",
	jpeg: "image/jpeg",
	jpg: "image/jpeg",
	png: "image/png",
	svg: "image/svg+xml",
	tif: "image/tiff",
	tiff: "image/tiff",
	webp: "image/webp",
};

export class EpubImageAssetCollector {
	private readonly plugin: VaultBinderPlugin;
	private readonly assetByVaultPath = new Map<string, EpubBookAsset>();
	private nextAssetIndex = 1;

	constructor(plugin: VaultBinderPlugin) {
		this.plugin = plugin;
	}

	async resolveImageRefsForNodes(
		sourceFile: TFile,
		nodes: SupportedNode[]
	): Promise<{ imageHrefByRef: Map<string, string>; unresolvedRefs: string[] }> {
		const imageRefs = collectImageRefsFromSupportedNodes(nodes);
		return await this.resolveImageRefs(sourceFile, imageRefs);
	}

	async resolveImageRefsForMarkdown(
		sourceFile: TFile,
		markdown: string
	): Promise<{ imageHrefByRef: Map<string, string>; unresolvedRefs: string[] }> {
		const imageRefs = collectImageRefsFromMarkdown(markdown);
		return await this.resolveImageRefs(sourceFile, imageRefs);
	}

	private async resolveImageRefs(
		sourceFile: TFile,
		imageRefs: string[]
	): Promise<{ imageHrefByRef: Map<string, string>; unresolvedRefs: string[] }> {
		const imageHrefByRef = new Map<string, string>();
		const unresolvedRefs: string[] = [];
		for (const imageRef of imageRefs) {
			const normalizedRef = normalizeImageRefKey(imageRef);
			try {
				const href = await this.resolveImageRef(sourceFile, imageRef);
				if (href) {
					for (const key of buildImageRefLookupKeys(imageRef)) {
						imageHrefByRef.set(key, href);
					}
				} else if (normalizedRef) {
					unresolvedRefs.push(normalizedRef);
				}
			} catch (error) {
				if (normalizedRef) {
					unresolvedRefs.push(normalizedRef);
				}
				console.error(
					"[vault-binder] Failed to resolve image ref for EPUB export",
					imageRef,
					sourceFile.path,
					error
				);
			}
		}

		return {
			imageHrefByRef,
			unresolvedRefs: [...new Set(unresolvedRefs)],
		};
	}

	getAssets(): EpubBookAsset[] {
		return [...this.assetByVaultPath.values()];
	}

	private async resolveImageRef(sourceFile: TFile, imageRef: string): Promise<string | null> {
		const normalizedRef = normalizeImageRefKey(imageRef);
		if (!normalizedRef) {
			return null;
		}

		const linkpath = normalizeImageLinkpath(normalizedRef);
		if (!linkpath) {
			return null;
		}

		const resolvedFile = this.plugin.app.metadataCache.getFirstLinkpathDest(
			linkpath,
			sourceFile.path
		);
		if (!resolvedFile) {
			return null;
		}

		const mediaType = getImageMediaType(resolvedFile.extension);
		if (!mediaType) {
			return null;
		}

		let asset = this.assetByVaultPath.get(resolvedFile.path);
		if (!asset) {
			const assetIndex = this.nextAssetIndex;
			this.nextAssetIndex += 1;

			const bytes = new Uint8Array(await this.plugin.app.vault.readBinary(resolvedFile));
			const extension = resolvedFile.extension.toLowerCase();
			asset = {
				id: `image-${assetIndex}`,
				href: `images/image-${assetIndex}.${extension}`,
				mediaType,
				bytes,
			};
			this.assetByVaultPath.set(resolvedFile.path, asset);
		}

		return `../${asset.href}`;
	}
}

export function collectImageRefsFromSupportedNodes(nodes: SupportedNode[]): string[] {
	const imageRefs: string[] = [];

	for (const node of nodes) {
		if (node.type === "captionedImage") {
			pushImageRef(imageRefs, node.imageRef);
			continue;
		}

		if (node.type === "heroImage") {
			pushImageRef(imageRefs, node.imageRef);
			continue;
		}

		if (node.type === "polaroid") {
			pushImageRef(imageRefs, node.imageRef);
			continue;
		}

		if (node.type === "annotatedImage") {
			pushImageRef(imageRefs, node.imageRef);
			continue;
		}

		if (node.type === "grid") {
			for (const item of node.items) {
				if (item.type === "image") {
					pushImageRef(imageRefs, item.imageRef);
				}
			}
			continue;
		}

		if (node.type === "masonry") {
			for (const item of node.items) {
				pushImageRef(imageRefs, item.imageRef);
			}
			continue;
		}

		if (node.type === "banner") {
			pushImageRef(imageRefs, node.imageRef);
			continue;
		}

		if (node.type === "footerImage") {
			pushImageRef(imageRefs, node.imageRef);
			continue;
		}

		if (node.type === "dataHeader") {
			pushImageRef(imageRefs, node.iconRef);
			continue;
		}

		if (node.type === "infobox") {
			pushImageRef(imageRefs, node.coverImageRef);
			pushImageRef(imageRefs, node.iconImageRef);
			pushImageRef(imageRefs, node.backgroundImageRef);
			continue;
		}
	}

	return [...new Set(imageRefs)];
}

export function collectImageRefsFromMarkdown(markdown: string): string[] {
	const refs: string[] = [];

	const wikiEmbedRegex = /!\[\[([^\]]+)\]\]/g;
	let wikiMatch: RegExpExecArray | null = null;
	while ((wikiMatch = wikiEmbedRegex.exec(markdown)) !== null) {
		const ref = normalizeImageRefKey(wikiMatch[1] ?? "");
		if (ref) {
			refs.push(ref);
		}
	}

	const markdownImageRegex = /!\[[^\]]*]\(([^)]+)\)/g;
	let markdownMatch: RegExpExecArray | null = null;
	while ((markdownMatch = markdownImageRegex.exec(markdown)) !== null) {
		const target = normalizeMarkdownImageTarget(markdownMatch[1] ?? "");
		if (target) {
			refs.push(target);
		}
	}

	return [...new Set(refs)];
}

function pushImageRef(accumulator: string[], value: string | null): void {
	if (!value) {
		return;
	}

	const normalized = normalizeImageRefKey(value);
	if (normalized) {
		accumulator.push(normalized);
	}
}

function normalizeImageRefKey(value: string): string {
	return value.trim();
}

function normalizeImageLinkpath(imageRef: string): string {
	const withoutBang = imageRef.startsWith("!") ? imageRef.slice(1) : imageRef;
	const unwrapped =
		withoutBang.startsWith("[[") && withoutBang.endsWith("]]")
			? withoutBang.slice(2, -2)
			: withoutBang;
	const withoutPipe = unwrapped.split("|")[0] ?? "";
	const withoutSubpath = withoutPipe.split("#")[0] ?? "";
	return withoutSubpath.trim().replace(/^\/+/, "");
}

function getImageMediaType(extension: string): string | null {
	const normalized = extension.trim().toLowerCase();
	if (!normalized) {
		return null;
	}

	return IMAGE_MEDIA_TYPE_BY_EXTENSION[normalized] ?? null;
}

function buildImageRefLookupKeys(imageRef: string): string[] {
	const keys = new Set<string>();
	const normalized = normalizeImageRefKey(imageRef);
	if (normalized) {
		keys.add(normalized);
	}
	const linkpath = normalizeImageLinkpath(normalized);
	if (linkpath) {
		keys.add(linkpath);
	}
	return [...keys];
}

function normalizeMarkdownImageTarget(value: string): string {
	const trimmed = value.trim();
	if (!trimmed) {
		return "";
	}

	if (trimmed.startsWith("<") && trimmed.endsWith(">")) {
		return trimmed.slice(1, -1).trim();
	}

	const firstWhitespaceIndex = trimmed.search(/\s/);
	if (firstWhitespaceIndex > 0) {
		return trimmed.slice(0, firstWhitespaceIndex).trim();
	}

	return trimmed;
}
