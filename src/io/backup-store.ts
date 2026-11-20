import { normalizePath, type App, type TFile } from 'obsidian';
import {
	backupFileName,
	formatBackupStamp,
	parseBackupName,
	pruneList,
	sortNewestFirst,
	type BackupCounts,
	type BackupKind,
} from '../model/backup';
import type { LayerBaseSettings } from '../settings';

/** Default hidden folder the backups live under, at the vault root. */
export const DEFAULT_BACKUP_FOLDER = '.layer-base-backups';

export interface BackupEntry {
	name: string;
	path: string;
	kind: BackupKind;
	stamp: string;
	size: number;
}

/** Reads and writes `.layer` backup snapshots in a hidden folder via `vault.adapter`. */
export class BackupStore {
	/** One write at a time, so two quick presses cannot race for the same file name. */
	private queue: Promise<unknown> = Promise.resolve();

	constructor(
		private readonly app: App,
		private readonly settings: () => LayerBaseSettings,
	) {}

	rootPath(): string {
		const configured = this.settings().backupFolder?.trim() ?? '';
		return normalizePath(configured !== '' ? configured : DEFAULT_BACKUP_FOLDER);
	}

	isBackupPath(path: string): boolean {
		const root = this.rootPath();
		return path === root || path.startsWith(`${root}/`);
	}

	private counts(): BackupCounts {
		const s = this.settings();
		return {
			recent: s.backupRecentCount,
			session: s.backupSessionCount,
			archive: s.backupArchiveCount,
			restore: s.backupRestoreCount,
		};
	}

	/** The backup folder mirrors the table's own folder under the backup root. */
	private folderFor(file: TFile): string {
		const parent = file.parent;
		const relative = parent && !parent.isRoot() ? parent.path : '';
		const root = this.rootPath();
		return normalizePath(relative !== '' ? `${root}/${relative}` : root);
	}

	private async ensureFolder(dir: string): Promise<void> {
		if (dir === '' || dir === '/') {
			return;
		}
		const adapter = this.app.vault.adapter;
		if (await adapter.exists(dir)) {
			return;
		}
		const slash = dir.lastIndexOf('/');
		if (slash > 0) {
			await this.ensureFolder(dir.slice(0, slash));
		}
		try {
			await adapter.mkdir(dir);
		} catch {
			/* Another writer created it between the check and the call. */
		}
	}

	async listBackups(file: TFile): Promise<BackupEntry[]> {
		const adapter = this.app.vault.adapter;
		const dir = this.folderFor(file);
		if (!(await adapter.exists(dir))) {
			return [];
		}
		let files: string[];
		try {
			files = (await adapter.list(dir)).files;
		} catch {
			return [];
		}
		const base = file.basename;
		const entries: BackupEntry[] = [];
		for (const path of files) {
			const name = path.slice(path.lastIndexOf('/') + 1);
			const parsed = parseBackupName(name, base);
			if (parsed === null) {
				continue;
			}
			let size = 0;
			try {
				size = (await adapter.stat(path))?.size ?? 0;
			} catch {
				size = 0;
			}
			entries.push({ name, path, kind: parsed.kind, stamp: parsed.stamp, size });
		}
		return sortNewestFirst(entries);
	}

	async readBackup(entry: BackupEntry): Promise<string> {
		return this.app.vault.adapter.read(entry.path);
	}

	async deleteBackup(entry: BackupEntry): Promise<void> {
		const adapter = this.app.vault.adapter;
		if (await adapter.exists(entry.path)) {
			await adapter.remove(entry.path);
		}
	}

	/** Writes a snapshot; returns its path, or null when nothing was written. */
	async writeBackup(
		file: TFile,
		text: string,
		kind: BackupKind,
		force = false,
	): Promise<string | null> {
		return this.enqueue(() => this.writeBackupNow(file, text, kind, force));
	}

	private enqueue<T>(task: () => Promise<T>): Promise<T> {
		const run = this.queue.then(task, task);
		this.queue = run.then(
			() => undefined,
			() => undefined,
		);
		return run;
	}

	private async writeBackupNow(
		file: TFile,
		text: string,
		kind: BackupKind,
		force: boolean,
	): Promise<string | null> {
		if (text === '') {
			return null;
		}
		const dir = this.folderFor(file);
		const entries = await this.listBackups(file);
		if (!force) {
			const newest = entries.find((entry) => entry.kind === kind);
			if (newest !== undefined && (await this.readBackup(newest)) === text) {
				return null;
			}
		}

		await this.ensureFolder(dir);
		const base = file.basename;
		const baseStamp = formatBackupStamp(new Date());
		const path = await this.createUnique(dir, base, baseStamp, kind, text);
		await this.prune(file);
		return path;
	}

	private async createUnique(
		dir: string,
		base: string,
		baseStamp: string,
		kind: BackupKind,
		text: string,
	): Promise<string> {
		const adapter = this.app.vault.adapter;
		for (let attempt = 1; attempt <= 50; attempt++) {
			const stamp = attempt === 1 ? baseStamp : `${baseStamp}-${attempt}`;
			const path = normalizePath(`${dir}/${backupFileName(base, stamp, kind)}`);
			if (await adapter.exists(path)) {
				continue;
			}
			try {
				await adapter.write(path, text);
				return path;
			} catch (error) {
				if (/already exists/i.test(String(error))) {
					continue;
				}
				throw error;
			}
		}
		throw new Error('Could not find an unused backup name');
	}

	private async prune(file: TFile): Promise<void> {
		const entries = await this.listBackups(file);
		for (const doomed of pruneList(entries, this.counts())) {
			await this.deleteBackup(doomed);
		}
	}
}
