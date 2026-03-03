export function buildVaultBinderIdentifier(bookId: string): string {
	const normalized = bookId.trim();
	if (normalized.length === 0) {
		return `urn:vault-binder:${Date.now()}`;
	}

	return `urn:vault-binder:book:${encodeURIComponent(normalized)}`;
}
