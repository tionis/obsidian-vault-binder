import {
	parseAudienceCalloutGroupMap,
	parseAudienceList,
} from "../audience";
import {
	parseTopLevelCalloutBlocks,
	type ParsedCalloutBlock,
} from "../features/fancyAStory/calloutBlocks";

export interface CensorshipOptions {
	audience: string;
	audienceCalloutGroupMap: string;
}

export interface CensorshipResult {
	markdown: string;
	hiddenLineCount: number;
}

export function applyAudienceCensorship(
	markdown: string,
	options: CensorshipOptions
): CensorshipResult {
	const selectedGroups = new Set(parseAudienceList(options.audience));
	const groupsByCalloutName = parseAudienceCalloutGroupMap(options.audienceCalloutGroupMap);
	if (groupsByCalloutName.size === 0) {
		return {
			markdown,
			hiddenLineCount: 0,
		};
	}

	const lines = markdown.split(/\r?\n/);
	const blocks = parseTopLevelCalloutBlocks(markdown);
	const blockByStartLine = new Map<number, ParsedCalloutBlock>();
	for (const block of blocks) {
		blockByStartLine.set(block.startLine, block);
	}

	const output: string[] = [];
	let hiddenLineCount = 0;
	let lineNumber = 1;

	while (lineNumber <= lines.length) {
		const block = blockByStartLine.get(lineNumber);
		if (!block) {
			output.push(lines[lineNumber - 1] ?? "");
			lineNumber += 1;
			continue;
		}

		const calloutGroups = groupsByCalloutName.get(block.calloutType);
		if (!calloutGroups) {
			for (let index = block.startLine; index <= block.endLine; index += 1) {
				output.push(lines[index - 1] ?? "");
			}
			lineNumber = block.endLine + 1;
			continue;
		}

		if (shouldIncludeCallout(calloutGroups, selectedGroups)) {
			const unwrapped = unwrapIncludedBlock(block);
			insertSeparatorIfNeeded(output, unwrapped[0] ?? "");
			output.push(...unwrapped);
			insertSeparatorIfNeeded(output, lines[block.endLine] ?? "");
		} else {
			hiddenLineCount += block.endLine - block.startLine + 1;
			insertSeparatorIfNeeded(output, lines[block.endLine] ?? "");
		}

		lineNumber = block.endLine + 1;
	}

	return {
		markdown: output.join("\n"),
		hiddenLineCount,
	};
}

function shouldIncludeCallout(calloutGroups: Set<string>, selectedGroups: Set<string>): boolean {
	for (const group of calloutGroups) {
		if (selectedGroups.has(group)) {
			return true;
		}
	}

	return false;
}

function unwrapIncludedBlock(block: ParsedCalloutBlock): string[] {
	const output: string[] = [];
	const title = block.title?.trim() ?? "";
	if (title.length > 0) {
		output.push(`**${title}**`);
	}

	if (block.bodyLines.length > 0) {
		output.push(...block.bodyLines);
	}

	return output;
}

function insertSeparatorIfNeeded(output: string[], nextLine: string): void {
	const previous = output[output.length - 1] ?? "";
	if (previous.trim().length > 0 && nextLine.trim().length > 0) {
		output.push("");
	}
}
