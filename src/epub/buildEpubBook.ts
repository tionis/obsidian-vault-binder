import { strToU8, type AsyncZippable, type Zippable, zip, zipSync } from "fflate";

export interface EpubBookChapter {
	title: string;
	xhtml: string;
}

export interface EpubBookAsset {
	id: string;
	href: string;
	mediaType: string;
	bytes: Uint8Array;
}

export interface EpubBookInput {
	title: string;
	chapters: EpubBookChapter[];
	assets?: EpubBookAsset[];
	creator?: string;
	language?: string;
	identifier?: string;
	bookConfigId?: string;
	exportedAt?: Date;
	modified?: Date;
}

export function buildEpubBook(input: EpubBookInput): Uint8Array {
	if (input.chapters.length === 0) {
		throw new Error("At least one chapter is required to build an EPUB.");
	}

	const { archive, modifiedDate } = buildArchive(input);
	return zipSync(archive, { level: 6, mtime: modifiedDate });
}

export async function buildEpubBookAsync(input: EpubBookInput): Promise<Uint8Array> {
	if (input.chapters.length === 0) {
		throw new Error("At least one chapter is required to build an EPUB.");
	}

	const { archive, modifiedDate } = buildArchive(input);
	return await new Promise((resolve, reject) => {
		zip(archive as AsyncZippable, { level: 6, mtime: modifiedDate }, (error, data) => {
			if (error) {
				reject(error);
				return;
			}

			resolve(data);
		});
	});
}

function buildArchive(input: EpubBookInput): { archive: Zippable; modifiedDate: Date } {
	const language = input.language ?? "en";
	const exportedDate = input.exportedAt ?? new Date();
	const modifiedDate = input.modified ?? exportedDate;
	const identifier = input.identifier ?? buildPublicationIdentifier();
	const modified = toEpubModified(modifiedDate);
	const exportedAt = toEpubModified(exportedDate);
	const assets = input.assets ?? [];

	const chapterEntries = input.chapters.map((chapter, index) => ({
		title: chapter.title,
		itemId: `chapter-${index + 1}`,
		fileName: `chapter-${index + 1}.xhtml`,
		xhtml: chapter.xhtml,
	}));

	const navXhtml = buildNavXhtml(input.title, chapterEntries);
	const contentOpf = buildContentOpf({
		title: input.title,
		creator: input.creator ?? null,
		language,
		identifier,
		bookConfigId: input.bookConfigId ?? null,
		exportedAt,
		modified,
		chapters: chapterEntries.map((entry) => ({
			id: entry.itemId,
			href: `text/${entry.fileName}`,
		})),
		assets: assets.map((asset) => ({
			id: asset.id,
			href: asset.href,
			mediaType: asset.mediaType,
		})),
	});

	const chapterDirectory: Zippable = {};
	for (const chapter of chapterEntries) {
		chapterDirectory[chapter.fileName] = strToU8(chapter.xhtml);
	}

	const oebpsDirectory: Zippable = {
		"content.opf": strToU8(contentOpf),
		"nav.xhtml": strToU8(navXhtml),
		text: chapterDirectory,
	};
	for (const asset of assets) {
		setNestedFile(oebpsDirectory, asset.href, asset.bytes);
	}

	const archive: Zippable = {
		mimetype: [strToU8("application/epub+zip"), { level: 0 }],
		"META-INF": {
			"container.xml": strToU8(buildContainerXml()),
		},
		OEBPS: oebpsDirectory,
	};

	return { archive, modifiedDate };
}

function buildContainerXml(): string {
	return `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
	<rootfiles>
		<rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
	</rootfiles>
</container>`;
}

function buildContentOpf(args: {
	title: string;
	creator: string | null;
	language: string;
	identifier: string;
	bookConfigId: string | null;
	exportedAt: string;
	modified: string;
	chapters: Array<{ id: string; href: string }>;
	assets: Array<{ id: string; href: string; mediaType: string }>;
}): string {
	const chapterManifestItems = args.chapters
		.map(
			(chapter) =>
				`<item id="${escapeXml(chapter.id)}" href="${escapeXml(chapter.href)}" media-type="application/xhtml+xml"/>`
		)
		.join("\n\t\t");
	const assetManifestItems = args.assets
		.map(
			(asset) =>
				`<item id="${escapeXml(asset.id)}" href="${escapeXml(asset.href)}" media-type="${escapeXml(asset.mediaType)}"/>`
		)
		.join("\n\t\t");
	const manifestItems = [chapterManifestItems, assetManifestItems].filter(Boolean).join("\n\t\t");
	const spineItems = args.chapters
		.map((chapter) => `<itemref idref="${escapeXml(chapter.id)}"/>`)
		.join("\n\t\t");
	const creatorTag = args.creator ? `\n\t\t<dc:creator>${escapeXml(args.creator)}</dc:creator>` : "";
	const bookConfigIdTag = args.bookConfigId
		? `\n\t\t<dc:identifier id="vault-binder-book-id">${escapeXml(args.bookConfigId)}</dc:identifier>`
		: "";

	return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="${escapeXml(
		args.language
	)}">
	<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
		<dc:identifier id="pub-id">${escapeXml(args.identifier)}</dc:identifier>
		${bookConfigIdTag}
		<dc:title>${escapeXml(args.title)}</dc:title>
		${creatorTag}
		<dc:language>${escapeXml(args.language)}</dc:language>
		<dc:date>${escapeXml(args.exportedAt)}</dc:date>
		<meta property="dcterms:modified">${escapeXml(args.modified)}</meta>
	</metadata>
	<manifest>
		<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
		${manifestItems}
	</manifest>
	<spine>
		${spineItems}
	</spine>
</package>`;
}

function buildNavXhtml(
	title: string,
	chapters: Array<{ title: string; fileName: string }>
): string {
	const items = chapters
		.map(
			(chapter) =>
				`<li><a href="text/${escapeXml(chapter.fileName)}">${escapeXml(chapter.title)}</a></li>`
		)
		.join("\n\t\t\t");

	return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head>
	<meta charset="utf-8" />
	<title>${escapeXml(title)}</title>
</head>
<body>
	<nav epub:type="toc" id="toc">
		<h1>${escapeXml(title)}</h1>
		<ol>
			${items}
		</ol>
	</nav>
</body>
</html>`;
}

function toEpubModified(date: Date): string {
	return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function buildPublicationIdentifier(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return `urn:uuid:${crypto.randomUUID()}`;
	}

	return `urn:vault-binder:${Date.now()}`;
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

function setNestedFile(root: Zippable, path: string, content: Uint8Array): void {
	const segments = path.split("/").filter(Boolean);
	if (segments.length === 0) {
		throw new Error("EPUB asset path cannot be empty.");
	}

	let cursor = root;
	for (let index = 0; index < segments.length; index += 1) {
		const segment = segments[index];
		if (!segment || segment === "." || segment === "..") {
			throw new Error(`Invalid EPUB asset path segment: ${segment}`);
		}

		const isLeaf = index === segments.length - 1;
		if (isLeaf) {
			cursor[segment] = content;
			return;
		}

		const existing = cursor[segment];
		if (
			!existing ||
			existing instanceof Uint8Array ||
			typeof existing === "string" ||
			Array.isArray(existing)
		) {
			cursor[segment] = {};
		}

		cursor = cursor[segment] as Zippable;
	}
}
