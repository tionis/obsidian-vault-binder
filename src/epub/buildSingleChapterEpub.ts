import { buildEpubBook } from "./buildEpubBook";

export interface SingleChapterEpubInput {
	title: string;
	chapterTitle: string;
	chapterXhtml: string;
	language?: string;
	identifier?: string;
	modified?: Date;
}

export function buildSingleChapterEpub(input: SingleChapterEpubInput): Uint8Array {
	return buildEpubBook({
		title: input.title,
		language: input.language,
		identifier: input.identifier,
		modified: input.modified,
		chapters: [
			{
				title: input.chapterTitle,
				xhtml: input.chapterXhtml,
			},
		],
	});
}
