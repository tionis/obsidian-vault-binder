import type VaultBinderPlugin from "../main";
import { openBookManagerView } from "../ui/BookManagerView";

export async function openBookManager(plugin: VaultBinderPlugin): Promise<void> {
	await openBookManagerView(plugin);
}
