import type VaultBinderPlugin from "../main";
import { openPluginHelpView } from "../ui/PluginHelpView";

export async function openPluginHelp(plugin: VaultBinderPlugin): Promise<void> {
	await openPluginHelpView(plugin);
}
