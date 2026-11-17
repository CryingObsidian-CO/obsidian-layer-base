import { describe, expect, it } from 'vitest';
import {
	backupFileName,
	formatBackupStamp,
	parseBackupName,
	pruneList,
	sortNewestFirst,
	type BackupKind,
} from '../src/model/backup';

const stamp = (value: string): { stamp: string } => ({ stamp: value });
const entry = (stamp: string, kind: BackupKind): { stamp: string; kind: BackupKind } => ({
	stamp,
	kind,
});

describe('backup naming', () => {
	it('formats a stamp without milliseconds or colons', () => {
		const text = formatBackupStamp(new Date('2026-11-16T08:09:10.123Z'));
		expect(text).toBe('2026-11-16T08-09-10');
	});

	it('round-trips a plain name', () => {
		const name = backupFileName('Customers', '2026-11-16T08-09-10', 'recent');
		expect(name).toBe('Customers__2026-11-16T08-09-10__recent.layer');
		expect(parseBackupName(name, 'Customers')).toEqual({
			stamp: '2026-11-16T08-09-10',
			kind: 'recent',
		});
	});

	it('round-trips a base name that itself contains the separator', () => {
		const name = backupFileName('2026__plan', '2026-11-16T08-09-10', 'manual');
		expect(parseBackupName(name, '2026__plan')).toEqual({
			stamp: '2026-11-16T08-09-10',
			kind: 'manual',
		});
	});

	it('ignores a name for another table, another extension, or an unknown kind', () => {
		expect(parseBackupName('Other__2026-11-16T08-09-10__recent.layer', 'Customers')).toBeNull();
		expect(parseBackupName('Customers__2026-11-16T08-09-10__recent.md', 'Customers')).toBeNull();
		expect(parseBackupName('Customers__2026-11-16T08-09-10__bogus.layer', 'Customers')).toBeNull();
		expect(parseBackupName('Customers.layer', 'Customers')).toBeNull();
	});
});

describe('backup ordering and retention', () => {
	it('orders newest first', () => {
		const sorted = sortNewestFirst([stamp('a'), stamp('c'), stamp('b')]);
		expect(sorted.map((item) => item.stamp)).toEqual(['c', 'b', 'a']);
	});

	it('keeps the newest per kind and prunes the rest, never touching manual', () => {
		const entries = [
			entry('1', 'recent'),
			entry('2', 'recent'),
			entry('3', 'recent'),
			entry('1', 'session'),
			entry('2', 'session'),
			entry('1', 'archive'),
			entry('1', 'manual'),
			entry('0', 'manual'),
		];
		const doomed = pruneList(entries, {
			recent: 2,
			session: 1,
			archive: 1,
			restore: 3,
		});
		expect(doomed).toEqual([
			entry('1', 'recent'),
			entry('1', 'session'),
		]);
	});

	it('never prunes a kind whose count is zero', () => {
		const entries = [entry('1', 'restore'), entry('2', 'restore')];
		const doomed = pruneList(entries, {
			recent: 10,
			session: 5,
			archive: 10,
			restore: 0,
		});
		expect(doomed).toEqual([entry('2', 'restore'), entry('1', 'restore')]);
	});
});
