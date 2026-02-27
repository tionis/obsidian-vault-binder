import { buildEpubBook, type EpubBookAsset } from "./buildEpubBook";

export interface SingleChapterEpubInput {
	title: string;
	chapterTitle: string;
	chapterXhtml: string;
	assets?: EpubBookAsset[];
	creator?: string;
	language?: string;
	identifier?: string;
	modified?: Date;
}

export function buildSingleChapterEpub(input: SingleChapterEpubInput): Uint8Array {
	return buildEpubBook({
		title: input.title,
		creator: input.creator,
		language: input.language,
		identifier: input.identifier,
		modified: input.modified,
		assets: input.assets,
		chapters: [
			{
				title: input.chapterTitle,
				xhtml: input.chapterXhtml,
			},
		],
	});
}
