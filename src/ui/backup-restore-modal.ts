import { Modal, Setting, type App } from 'obsidian';
import { t } from '../i18n';
import type { BackupKind } from '../model/backup';
import type { BackupEntry } from '../io/backup-store';
import { ConfirmModal } from './confirm-modal';

export interface BackupRestoreOptions {
	entries: BackupEntry[];
	/** A short "rows · columns" line for a backup, read lazily so opening stays quick. */
	describe: (entry: BackupEntry) => Promise<string>;
	onRestore: (entry: BackupEntry) => Promise<void>;
	onDelete: (entry: BackupEntry) => Promise<void>;
}

/** The order the groups are drawn in, most-recent kind of use first. */
const KIND_ORDER: readonly BackupKind[] = [
	'recent',
	'session',
	'archive',
	'restore',
	'manual',
];

/** Lists a table's snapshots grouped by kind, newest first, with restore and delete per row. */
export class BackupRestoreModal extends Modal {
	/** The list the view draws from; deleting an entry drops it here and redraws the groups. */
	private entries: BackupEntry[];

	constructor(
		app: App,
		private readonly config: BackupRestoreOptions,
	) {
		super(app);
		this.entries = [...config.entries];
	}

	onOpen(): void {
		this.render();
	}

	private render(): void {
		const { contentEl } = this;
		contentEl.empty();
		contentEl.addClass('layer-backup-restore');
		new Setting(contentEl).setName(t().restoreTitle).setHeading();

		if (this.entries.length === 0) {
			contentEl.createEl('p', { text: t().restoreEmpty });
			return;
		}

		for (const kind of KIND_ORDER) {
			const items = this.entries.filter((entry) => entry.kind === kind);
			if (items.length === 0) {
				continue;
			}
			const group = contentEl.createDiv({ cls: 'layer-backup-group' });
			group.createDiv({
				cls: 'layer-backup-group-title',
				text: `${this.kindLabel(kind)} · ${items.length}`,
			});
			const list = group.createDiv({ cls: 'layer-backup-list' });
			for (const entry of items) {
				this.renderRow(list, entry);
			}
		}
	}

	private kindLabel(kind: BackupKind): string {
		switch (kind) {
			case 'recent':
				return t().backupKindRecent;
			case 'session':
				return t().backupKindSession;
			case 'archive':
				return t().backupKindArchive;
			case 'restore':
				return t().backupKindRestore;
			case 'manual':
				return t().backupKindManual;
		}
	}

	/** `2026-11-17T20-57-26(-2)` → `2026-11-17 20:57:26`, so the row reads as a time, not a name. */
	private formatStamp(stamp: string): string {
		const [date, time = ''] = stamp.split('T');
		const parts = time.split('-');
		const hh = parts[0] ?? '00';
		const mm = parts[1] ?? '00';
		const ss = parts[2] ?? '00';
		const suffix = parts[3] !== undefined ? ` #${parts[3]}` : '';
		return `${date} ${hh}:${mm}:${ss}${suffix}`;
	}

	private formatSize(bytes: number): string {
		return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
	}

	private label(entry: BackupEntry): string {
		return `${this.kindLabel(entry.kind)} ${this.formatStamp(entry.stamp)}`;
	}

	private renderRow(list: HTMLElement, entry: BackupEntry): void {
		const row = list.createDiv({ cls: 'layer-backup-row' });
		const info = row.createDiv({ cls: 'layer-backup-info' });
		info.createDiv({ cls: 'layer-backup-when', text: this.formatStamp(entry.stamp) });
		const meta = info.createDiv({ cls: 'layer-backup-meta' });
		void this.config
			.describe(entry)
			.then((text) => meta.setText(`${text} · ${this.formatSize(entry.size)}`))
			.catch(() => meta.setText(`${t().restoreUnreadable} · ${this.formatSize(entry.size)}`));

		const actions = row.createDiv({ cls: 'layer-backup-actions' });
		const restore = actions.createEl('button', {
			cls: 'mod-cta',
			text: t().restoreRestoreAction,
		});
		restore.addEventListener('click', () => this.confirmRestore(entry));
		const del = actions.createEl('button', {
			cls: 'mod-warning',
			text: t().restoreDeleteAction,
		});
		del.addEventListener('click', () => this.confirmDelete(entry));
	}

	private confirmRestore(entry: BackupEntry): void {
		new ConfirmModal(this.app, {
			title: t().restoreTitle,
			message: t().restoreConfirm(this.label(entry)),
			confirmText: t().restoreRestoreAction,
			onConfirm: () => {
				void this.config.onRestore(entry).then(() => this.close());
			},
		}).open();
	}

	private confirmDelete(entry: BackupEntry): void {
		new ConfirmModal(this.app, {
			title: t().restoreTitle,
			message: t().restoreDeleteConfirm(this.label(entry)),
			confirmText: t().restoreDeleteAction,
			onConfirm: () => {
				void this.config.onDelete(entry).then(() => {
					/* Drop it and redraw, so the group's count (and an emptied group) updates. */
					this.entries = this.entries.filter((candidate) => candidate.path !== entry.path);
					this.render();
				});
			},
		}).open();
	}

	onClose(): void {
		this.contentEl.empty();
	}
}
