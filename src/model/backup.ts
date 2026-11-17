/** Backup snapshots of a `.layer` file. Pure naming, ordering and retention decisions;
 * the vault side lives in `io/backup-store.ts`. */

export const BACKUP_KINDS = [
	'recent',
	'session',
	'archive',
	'restore',
	'manual',
] as const;

export type BackupKind = (typeof BACKUP_KINDS)[number];

/** How many of each auto-managed kind to keep; `manual` is never pruned. */
export interface BackupCounts {
	recent: number;
	session: number;
	archive: number;
	restore: number;
}

const EXTENSION = 'layer';
const SEP = '__';

export function isBackupKind(value: string): value is BackupKind {
	return (BACKUP_KINDS as readonly string[]).includes(value);
}

/** A sortable, filename-safe stamp: ISO without milliseconds, colons turned into dashes. */
export function formatBackupStamp(date: Date): string {
	return date.toISOString().replace(/\..+$/, '').replace(/[:]/g, '-');
}

export function backupFileName(base: string, stamp: string, kind: BackupKind): string {
	return `${base}${SEP}${stamp}${SEP}${kind}.${EXTENSION}`;
}

/** Reads the kind and stamp back out of a backup file name. The suffix is matched from the
 * right so a base name containing `__` still round-trips. */
export function parseBackupName(
	fileName: string,
	base: string,
): { stamp: string; kind: BackupKind } | null {
	const suffix = `.${EXTENSION}`;
	if (!fileName.endsWith(suffix)) {
		return null;
	}
	const parts = fileName.slice(0, -suffix.length).split(SEP);
	if (parts.length < 3) {
		return null;
	}
	const kind = parts[parts.length - 1] ?? '';
	const stamp = parts[parts.length - 2] ?? '';
	if (!isBackupKind(kind) || parts.slice(0, -2).join(SEP) !== base) {
		return null;
	}
	return { stamp, kind };
}

/** Newest first. Stamps are fixed-width enough that a plain string compare orders them. */
export function sortNewestFirst<T extends { stamp: string }>(entries: T[]): T[] {
	return [...entries].sort((a, b) => (a.stamp < b.stamp ? 1 : a.stamp > b.stamp ? -1 : 0));
}

/** The entries outside their kind's cap, i.e. the ones to delete. `manual` is never listed. */
export function pruneList<T extends { kind: BackupKind; stamp: string }>(
	entries: T[],
	counts: BackupCounts,
): T[] {
	const limits: [BackupKind, number][] = [
		['recent', counts.recent],
		['session', counts.session],
		['archive', counts.archive],
		['restore', counts.restore],
	];
	const doomed: T[] = [];
	for (const [kind, limit] of limits) {
		const ofKind = sortNewestFirst(entries.filter((entry) => entry.kind === kind));
		doomed.push(...ofKind.slice(Math.max(0, limit)));
	}
	return doomed;
}
