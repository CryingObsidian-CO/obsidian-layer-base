/** Case-insensitive substring match; an empty query matches nothing. */
export function matchesQuery(text: string, query: string): boolean {
	const needle = query.trim().toLowerCase();
	if (needle === '') {
		return false;
	}
	return text.toLowerCase().includes(needle);
}
