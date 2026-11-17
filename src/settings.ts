import { App, PluginSettingTab, type SettingDefinitionItem } from 'obsidian';
import { t } from './i18n';
import LayerBasePlugin from './main';
import type { NoteLabelStyle } from './types';

export interface LayerBaseSettings {
	/** Folder for newly created boards; empty means the vault root. */
	defaultFolder: string;
	/** Base name for new boards, suffixed if taken; empty means the name in the reader's language. */
	defaultFileName: string;
	noteLabel: NoteLabelStyle;
	/** Whether the plugin snapshots tables into the backup folder at all. */
	backupEnabled: boolean;
	/** Backup root; empty means the default hidden folder at the vault root. */
	backupFolder: string;
	/** Minutes of no editing before a "recent" snapshot is taken. */
	backupIdleMinutes: number;
	/** Longest a continuous editing streak can go without a forced snapshot. */
	backupMaxIntervalMinutes: number;
	/** How many "recent" snapshots to keep. */
	backupRecentCount: number;
	/** How many session open/close snapshots to keep. */
	backupSessionCount: number;
	/** Every this many recent snapshots, one is also kept as an archive snapshot. */
	backupCascadeEvery: number;
	/** How many archive snapshots to keep. */
	backupArchiveCount: number;
	/** How many pre-restore safety snapshots to keep. */
	backupRestoreCount: number;
}

/** The built-in base name from before it was localized. Saved settings hold a copy, so this exact
 * value is cleared on load; anything else was typed by hand. */
export const LEGACY_DEFAULT_FILE_NAME = 'Untitled board';

export const DEFAULT_SETTINGS: LayerBaseSettings = {
	defaultFolder: '',
	defaultFileName: '',
	noteLabel: 'name',
	backupEnabled: true,
	backupFolder: '',
	backupIdleMinutes: 2,
	backupMaxIntervalMinutes: 15,
	backupRecentCount: 10,
	backupSessionCount: 5,
	backupCascadeEvery: 20,
	backupArchiveCount: 10,
	backupRestoreCount: 3,
};

type SettingsKey = keyof LayerBaseSettings;

export class LayerBaseSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: LayerBasePlugin,
	) {
		super(app, plugin);
	}

	getControlValue(key: string): unknown {
		const value = this.plugin.settings[key as SettingsKey];
		return typeof value === 'string' ? value.trim() : value;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		/* Written through an index rather than the key's own type: a union of keys narrows to what every
		 * one of them accepts, so a plain string would not be assignable to the dropdown's two spellings. */
		const settings = this.plugin.settings as unknown as Record<string, unknown>;
		settings[key] = value;
		await this.plugin.saveSettings();
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const s = t();
		return [
			{
				type: 'group',
				heading: s.settingGroupNewBoards,
				items: [
					{
						name: s.settingFolderName,
						desc: s.settingFolderDesc,
						control: { type: 'folder', key: 'defaultFolder', includeRoot: true },
					},
					{
						name: s.settingFileNameName,
						desc: s.settingFileNameDesc,
						control: {
							type: 'text',
							key: 'defaultFileName',
							placeholder: s.placeholderBoard,
						},
					},
					{
						name: s.settingNoteLabelName,
						desc: s.settingNoteLabelDesc,
						control: {
							type: 'dropdown',
							key: 'noteLabel',
							options: { name: s.noteLabelName, path: s.noteLabelPath },
						},
					},
				],
			},
			{
				type: 'group',
				heading: s.settingGroupBackup,
				items: [
					{
						name: s.settingBackupEnabledName,
						desc: s.settingBackupEnabledDesc,
						control: { type: 'toggle', key: 'backupEnabled' },
					},
					{
						name: s.settingBackupFolderName,
						desc: s.settingBackupFolderDesc,
						control: {
							type: 'text',
							key: 'backupFolder',
							placeholder: s.settingBackupFolderPlaceholder,
						},
					},
					{
						name: s.settingBackupIdleName,
						desc: s.settingBackupIdleDesc,
						control: { type: 'number', key: 'backupIdleMinutes', min: 1, max: 240, step: 1 },
					},
					{
						name: s.settingBackupMaxIntervalName,
						desc: s.settingBackupMaxIntervalDesc,
						control: {
							type: 'number',
							key: 'backupMaxIntervalMinutes',
							min: 1,
							max: 480,
							step: 1,
						},
					},
				],
			},
			{
				type: 'group',
				heading: s.settingGroupBackupRetention,
				items: [
					{
						name: s.settingBackupRecentName,
						desc: s.settingBackupRecentDesc,
						control: { type: 'number', key: 'backupRecentCount', min: 1, max: 200, step: 1 },
					},
					{
						name: s.settingBackupSessionName,
						desc: s.settingBackupSessionDesc,
						control: { type: 'number', key: 'backupSessionCount', min: 0, max: 200, step: 1 },
					},
					{
						name: s.settingBackupCascadeName,
						desc: s.settingBackupCascadeDesc,
						control: { type: 'number', key: 'backupCascadeEvery', min: 1, max: 1000, step: 1 },
					},
					{
						name: s.settingBackupArchiveName,
						desc: s.settingBackupArchiveDesc,
						control: { type: 'number', key: 'backupArchiveCount', min: 0, max: 200, step: 1 },
					},
					{
						name: s.settingBackupRestoreName,
						desc: s.settingBackupRestoreDesc,
						control: { type: 'number', key: 'backupRestoreCount', min: 0, max: 200, step: 1 },
					},
				],
			},
		];
	}
}
