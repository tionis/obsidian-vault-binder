import { buildEpubBook, buildEpubBookAsync, type EpubBookAsset } from "./buildEpubBook";

export interface SingleChapterEpubInput {
	title: string;
	chapterTitle: string;
	chapterXhtml: string;
	assets?: EpubBookAsset[];
	creator?: string;
	language?: string;
	identifier?: string;
	bookConfigId?: string;
	exportedAt?: Date;
	modified?: Date;
}

export function buildSingleChapterEpub(input: SingleChapterEpubInput): Uint8Array {
	return buildEpubBook({
		title: input.title,
		creator: input.creator,
		language: input.language,
		identifier: input.identifier,
		bookConfigId: input.bookConfigId,
		exportedAt: input.exportedAt,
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

export async function buildSingleChapterEpubAsync(
	input: SingleChapterEpubInput
): Promise<Uint8Array> {
	return await buildEpubBookAsync({
		title: input.title,
		creator: input.creator,
		language: input.language,
		identifier: input.identifier,
		bookConfigId: input.bookConfigId,
		exportedAt: input.exportedAt,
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
