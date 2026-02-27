import { strToU8, type Zippable, zipSync } from "fflate";

export interface EpubBookChapter {
	title: string;
	xhtml: string;
}

export interface EpubBookInput {
	title: string;
	chapters: EpubBookChapter[];
	language?: string;
	identifier?: string;
	modified?: Date;
}

export function buildEpubBook(input: EpubBookInput): Uint8Array {
	if (input.chapters.length === 0) {
		throw new Error("At least one chapter is required to build an EPUB.");
	}

	const language = input.language ?? "en";
	const modifiedDate = input.modified ?? new Date();
	const identifier = input.identifier ?? buildPublicationIdentifier();
	const modified = toEpubModified(modifiedDate);

	const chapterEntries = input.chapters.map((chapter, index) => ({
		title: chapter.title,
		itemId: `chapter-${index + 1}`,
		fileName: `chapter-${index + 1}.xhtml`,
		xhtml: chapter.xhtml,
	}));

	const navXhtml = buildNavXhtml(input.title, chapterEntries);
	const contentOpf = buildContentOpf({
		title: input.title,
		language,
		identifier,
		modified,
		chapters: chapterEntries.map((entry) => ({
			id: entry.itemId,
			href: `text/${entry.fileName}`,
		})),
	});

	const chapterDirectory: Zippable = {};
	for (const chapter of chapterEntries) {
		chapterDirectory[chapter.fileName] = strToU8(chapter.xhtml);
	}

	const archive: Zippable = {
		mimetype: [strToU8("application/epub+zip"), { level: 0 }],
		"META-INF": {
			"container.xml": strToU8(buildContainerXml()),
		},
		"OEBPS": {
			"content.opf": strToU8(contentOpf),
			"nav.xhtml": strToU8(navXhtml),
			text: chapterDirectory,
		},
	};

	return zipSync(archive, { level: 6, mtime: modifiedDate });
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
	language: string;
	identifier: string;
	modified: string;
	chapters: Array<{ id: string; href: string }>;
}): string {
	const manifestItems = args.chapters
		.map(
			(chapter) =>
				`<item id="${escapeXml(chapter.id)}" href="${escapeXml(chapter.href)}" media-type="application/xhtml+xml"/>`
		)
		.join("\n\t\t");
	const spineItems = args.chapters
		.map((chapter) => `<itemref idref="${escapeXml(chapter.id)}"/>`)
		.join("\n\t\t");

	return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="${escapeXml(
		args.language
	)}">
	<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
		<dc:identifier id="pub-id">${escapeXml(args.identifier)}</dc:identifier>
		<dc:title>${escapeXml(args.title)}</dc:title>
		<dc:language>${escapeXml(args.language)}</dc:language>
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
