import type VaultBinderPlugin from "../main";
import { BookManagerModal } from "../ui/BookManagerModal";

export function openBookManager(plugin: VaultBinderPlugin): void {
	new BookManagerModal(plugin).open();
}
