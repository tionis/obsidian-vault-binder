export interface ExportProgressUpdate {
	fraction: number;
	message: string;
}

export interface ExportRunOptions {
	onProgress?: (update: ExportProgressUpdate) => void;
}

export function reportExportProgress(
	options: ExportRunOptions | undefined,
	message: string,
	fraction: number
): void {
	const onProgress = options?.onProgress;
	if (!onProgress) {
		return;
	}

	onProgress({
		message,
		fraction: clampFraction(fraction),
	});
}

function clampFraction(value: number): number {
	if (!Number.isFinite(value)) {
		return 0;
	}
	if (value <= 0) {
		return 0;
	}
	if (value >= 1) {
		return 1;
	}
	return value;
}
