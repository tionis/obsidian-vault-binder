import { strToU8, type Zippable, zipSync } from "fflate";

export interface SingleChapterEpubInput {
	title: string;
	chapterTitle: string;
	chapterXhtml: string;
	language?: string;
	identifier?: string;
	modified?: Date;
}

export function buildSingleChapterEpub(input: SingleChapterEpubInput): Uint8Array {
	const language = input.language ?? "en";
	const modifiedDate = input.modified ?? new Date();
	const identifier = input.identifier ?? buildPublicationIdentifier();
	const modified = toEpubModified(modifiedDate);

	const chapterPath = "text/chapter-1.xhtml";
	const navXhtml = buildNavXhtml(input.title, input.chapterTitle, chapterPath);
	const contentOpf = buildContentOpf({
		title: input.title,
		language,
		identifier,
		modified,
		chapterPath,
	});

	const archive: Zippable = {
		mimetype: [strToU8("application/epub+zip"), { level: 0 }],
		"META-INF": {
			"container.xml": strToU8(buildContainerXml()),
		},
		"OEBPS": {
			"content.opf": strToU8(contentOpf),
			"nav.xhtml": strToU8(navXhtml),
			text: {
				"chapter-1.xhtml": strToU8(input.chapterXhtml),
			},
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
	chapterPath: string;
}): string {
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
		<item id="chapter-1" href="${escapeXml(args.chapterPath)}" media-type="application/xhtml+xml"/>
	</manifest>
	<spine>
		<itemref idref="chapter-1"/>
	</spine>
</package>`;
}

function buildNavXhtml(title: string, chapterTitle: string, chapterPath: string): string {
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
			<li><a href="${escapeXml(chapterPath)}">${escapeXml(chapterTitle)}</a></li>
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
