import type VaultBinderPlugin from "../main";

export function getPendingExportVersion(plugin: VaultBinderPlugin, key: string): number {
	const current = plugin.settings.exportVersionByKey[key] ?? 0;
	return current + 1;
}

export async function commitExportVersion(
	plugin: VaultBinderPlugin,
	key: string,
	version: number
): Promise<void> {
	const current = plugin.settings.exportVersionByKey[key] ?? 0;
	if (version <= current) {
		return;
	}

	plugin.settings.exportVersionByKey[key] = version;
	await plugin.saveSettings();
}
