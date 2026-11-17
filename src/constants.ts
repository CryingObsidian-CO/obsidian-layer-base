export const LAYER_EXTENSION = 'layer';

export const VIEW_TYPE_LAYER = 'layer';

export const COMMAND_CREATE_FILE = 'layer-create-file';

/** Takes one edit back in the table or board in front. */
export const COMMAND_UNDO = 'layer-undo';

/** Puts back what the last undo took back. */
export const COMMAND_REDO = 'layer-redo';

/** Snapshots the table in front into the backup folder. */
export const COMMAND_BACKUP = 'layer-backup';

/** Opens the restore picker for the table in front. */
export const COMMAND_RESTORE = 'layer-restore';
