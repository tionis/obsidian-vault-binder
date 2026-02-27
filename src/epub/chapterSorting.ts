import type { TFile } from "obsidian";
import type { EpubChapterSortMode } from "../settings";

export function sortMarkdownFilesForExport(files: TFile[], mode: EpubChapterSortMode): TFile[] {
	const sorted = [...files];
	sorted.sort((left, right) => compareFiles(left, right, mode));
	return sorted;
}

function compareFiles(left: TFile, right: TFile, mode: EpubChapterSortMode): number {
	const pathOrder = compareText(left.path, right.path);

	if (mode === "path-asc") {
		return pathOrder;
	}

	if (mode === "path-desc") {
		return pathOrder * -1;
	}

	if (mode === "title-asc") {
		const titleOrder = compareText(left.basename, right.basename);
		return titleOrder !== 0 ? titleOrder : pathOrder;
	}

	if (mode === "title-desc") {
		const titleOrder = compareText(left.basename, right.basename);
		return titleOrder !== 0 ? titleOrder * -1 : pathOrder * -1;
	}

	if (mode === "modified-asc") {
		const modifiedOrder = left.stat.mtime - right.stat.mtime;
		return modifiedOrder !== 0 ? modifiedOrder : pathOrder;
	}

	const modifiedOrder = right.stat.mtime - left.stat.mtime;
	return modifiedOrder !== 0 ? modifiedOrder : pathOrder;
}

function compareText(left: string, right: string): number {
	return left.localeCompare(right, undefined, {
		sensitivity: "base",
		numeric: true,
	});
}
