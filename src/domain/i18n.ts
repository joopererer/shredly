import type { JobErrorCode, JobState, Language } from './types';

export interface CopyDictionary {
  appName: string;
  appSubtitle: string;
  milestoneBadge: string;
  modeSimulation: string;
  modeSimulationDesc: string;
  modeTrashLocked: string;
  dropHintTitle: string;
  dropHintSub: string;
  dropActiveTitle: string;
  selectFileBtn: string;
  sampleBtn: string;
  clearPreviewBtn: string;
  shredBtn: string;
  cancelShredBtn: string;
  pauseShredBtn: string;
  resumeShredBtn: string;
  shreddingLabel: string;
  pausedLabel: string;
  shredCompletedTitle: string;
  shredCompletedSub: string;
  binEmptyTitle: string;
  binPendingNote: string;
  binCountLabel: string;
  emptyBinBtn: string;
  emptyBinTooltip: string;
  volumeLabel: string;
  muteToggleLabel: string;
  unmuteToggleLabel: string;
  settingsBtnLabel: string;
  settingsTitle: string;
  settingsCloseLabel: string;
  settingsModeLabel: string;
  settingsSpeedLabel: string;
  settingsMaterialLabel: string;
  settingsReducedMotionLabel: string;
  settingsLanguageLabel: string;
  settingsStatsLabel: string;
  settingsResetStatsBtn: string;
  settingsTestAudioLabel: string;
  settingsTestAudioBtn: string;
  settingsTestAudioNote: string;
  settingsAudioBlocked: string;
  settingsM3Notice: string;
  statusReady: string;
  statusPreviewLoaded: string;
  statusShredding: string;
  statusPaused: string;
  statusCompleted: string;
  statusError: string;
  statusRecycled: string;
  statusSimulated: string;
  keyboardHints: string;
  sampleNames: {
    receipt: string;
    dialog: string;
    wireframe: string;
  };
  jobStates: Record<JobState, string>;
  errors: Record<JobErrorCode, string>;
}

const ZH_CN: CopyDictionary = {
  appName: 'Shredly',
  appSubtitle: '碎碎 · 桌面碎纸机',
  milestoneBadge: 'M3 沉浸音效',
  modeSimulation: '纯模拟模式',
  modeSimulationDesc: '当前仅在内存中预览与切割，绝不移动、修改或删除真实文件',
  modeTrashLocked: '清理模式 (M4 启用)',
  dropHintTitle: '拖入截图，或点击下方按钮',
  dropHintSub: '支持 PNG / JPEG / WebP · ≤ 50 MiB · 纯本地内存处理',
  dropActiveTitle: '松开鼠标，将图片送入进纸口',
  selectFileBtn: '选择图片',
  sampleBtn: '示例图片',
  clearPreviewBtn: '移出纸张',
  shredBtn: '开始碎纸',
  cancelShredBtn: '取消碎纸',
  pauseShredBtn: '暂停',
  resumeShredBtn: '继续',
  shreddingLabel: '正在进纸切割…',
  pausedLabel: '已暂停',
  shredCompletedTitle: '碎纸完成（纯模拟）',
  shredCompletedSub: '纸条已落入收集箱，可继续拖入或选择下一张截图',
  binEmptyTitle: '透明收集箱 · 待机中',
  binPendingNote: 'M3 程序化机械/纸张音效与 M2 柔性物理已就绪',
  binCountLabel: '箱内纸条',
  emptyBinBtn: '清空箱体',
  emptyBinTooltip: '仅清空虚拟收集箱中的纸条，不影响真实文件或历史统计',
  volumeLabel: '音量',
  muteToggleLabel: '静音 (M)',
  unmuteToggleLabel: '取消静音 (M)',
  settingsBtnLabel: '设置',
  settingsTitle: '机器设置',
  settingsCloseLabel: '关闭设置',
  settingsModeLabel: '运行模式',
  settingsSpeedLabel: '进纸速度',
  settingsMaterialLabel: '纸张材质 (M2/M6 生效)',
  settingsReducedMotionLabel: '减少动态效果',
  settingsLanguageLabel: '界面语言',
  settingsStatsLabel: '本地统计 (仅计数)',
  settingsResetStatsBtn: '重置统计',
  settingsTestAudioLabel: '音效试听 (合成占位)',
  settingsTestAudioBtn: '试听机械样本',
  settingsTestAudioNote: '仅播放本地短合成样本，不创建任务或修改统计（当前非实录资产）。',
  settingsAudioBlocked: '浏览器限制或 Web Audio 不可用，已自动静音降级，不影响碎纸动画。',
  settingsM3Notice: '当前为 M3 沉浸音效阶段：内置原创程序化机械/纸张合成音；安全回收站授权 (M4) 仍保持锁定。',
  statusReady: '就绪 · 等待进纸',
  statusPreviewLoaded: '已装入进纸口',
  statusShredding: '正在进纸切割',
  statusPaused: '任务已暂停',
  statusCompleted: '模拟碎纸完成',
  statusError: '输入校验未通过',
  statusRecycled: '已回收',
  statusSimulated: '模拟碎纸',
  keyboardHints: '快捷键：Enter 碎纸 · O 选图 · S 示例 · M 静音 · Esc 取消/清除',
  sampleNames: {
    receipt: '示例_消费小票.png',
    dialog: '示例_系统提醒截图.png',
    wireframe: '示例_界面草图.png',
  },
  jobStates: {
    queued: '已就绪',
    feeding: '咬合进纸中',
    shredding: '切割释放中',
    pending_undo: '等待撤销',
    committing: '移入回收站中',
    completed: '已完成',
    cancelled: '已取消',
    failed: '失败',
    unknown: '状态未知',
  },
  errors: {
    INVALID_FILE_TYPE: '仅支持 PNG、JPEG 或 WebP 格式的本地图片文件。',
    FILE_TOO_LARGE: '图片体积超过 50 MiB 上限，已拒绝读取。',
    EMPTY_FILE: '文件为空，无法作为图片加载。',
    IMAGE_DECODE_FAILED: '图片解码失败或文件已损坏，原文件未被改动。',
    DIMENSIONS_TOO_LARGE: '图片像素总数超过 40 MP 上限，已拒绝解码。',
    QUEUE_FULL: '任务队列已满（上限 20 项），请先清理后再导入。',
    BIN_FULL: '虚拟收集箱已满（已达碎片或内存上限），请先清空收集箱后再继续；清空不会影响历史统计或真实文件。',
    DUPLICATE_IMAGE: '该图片已在当前任务中，已自动跳过重复导入。',
    TRASH_NOT_AVAILABLE: '当前阶段仅开放纯模拟模式，真实回收站功能将在 M4 经安全审查后启用。',
    INVALID_STATE_TRANSITION: '无效的任务状态转换。',
    CANCELLED_BY_USER: '已取消当前任务并释放预览资源。',
    UNKNOWN_ERROR: '发生未预期错误，原文件未受影响。',
  },
};

const EN: CopyDictionary = {
  appName: 'Shredly',
  appSubtitle: 'Tactile Screenshot Shredder',
  milestoneBadge: 'M3 Audio',
  modeSimulation: 'Simulation Only',
  modeSimulationDesc: 'In-memory preview and slicing only. Never modifies, moves, or deletes files.',
  modeTrashLocked: 'Trash Mode (M4)',
  dropHintTitle: 'Drop a screenshot or pick a file',
  dropHintSub: 'PNG / JPEG / WebP · ≤ 50 MiB · Local memory only',
  dropActiveTitle: 'Release to align paper at feed slot',
  selectFileBtn: 'Choose Image',
  sampleBtn: 'Sample',
  clearPreviewBtn: 'Eject',
  shredBtn: 'Shred',
  cancelShredBtn: 'Cancel',
  pauseShredBtn: 'Pause',
  resumeShredBtn: 'Resume',
  shreddingLabel: 'Feeding & shredding…',
  pausedLabel: 'Paused',
  shredCompletedTitle: 'Shred Completed (Simulation)',
  shredCompletedSub: 'Strips settled in bin. Drop or pick another screenshot.',
  binEmptyTitle: 'Clear Collector Bin · Standby',
  binPendingNote: 'M3 procedural shredder audio & M2 flexible physics active',
  binCountLabel: 'Strips',
  emptyBinBtn: 'Empty Bin',
  emptyBinTooltip: 'Clears virtual strips in the collector bin only. Never touches real files or stats.',
  volumeLabel: 'Volume',
  muteToggleLabel: 'Mute (M)',
  unmuteToggleLabel: 'Unmute (M)',
  settingsBtnLabel: 'Settings',
  settingsTitle: 'Shredder Settings',
  settingsCloseLabel: 'Close Settings',
  settingsModeLabel: 'Operation Mode',
  settingsSpeedLabel: 'Feed Speed',
  settingsMaterialLabel: 'Paper Material (M2/M6)',
  settingsReducedMotionLabel: 'Reduced Motion',
  settingsLanguageLabel: 'Language',
  settingsStatsLabel: 'Local Stats (Counters Only)',
  settingsResetStatsBtn: 'Reset Stats',
  settingsTestAudioLabel: 'Sound Preview (Synthetic)',
  settingsTestAudioBtn: 'Test Shredder Sound',
  settingsTestAudioNote: 'Plays a short offline procedural sample without creating jobs or stats.',
  settingsAudioBlocked: 'Web Audio blocked or unavailable. Visual shredding continues without sound.',
  settingsM3Notice: 'M3 Audio Stage: Offline procedural motor & paper synthesis active; guarded Trash mode (M4) remains locked.',
  statusReady: 'Ready · Idle',
  statusPreviewLoaded: 'Loaded at slot',
  statusShredding: 'Shredding',
  statusPaused: 'Paused',
  statusCompleted: 'Simulation complete',
  statusError: 'Validation failed',
  statusRecycled: 'Recycled',
  statusSimulated: 'Shredded',
  keyboardHints: 'Keys: Enter Shred · O Open · S Sample · M Mute · Esc Cancel/Eject',
  sampleNames: {
    receipt: 'sample_receipt.png',
    dialog: 'sample_system_alert.png',
    wireframe: 'sample_ui_sketch.png',
  },
  jobStates: {
    queued: 'Queued',
    feeding: 'Feeding',
    shredding: 'Shredding',
    pending_undo: 'Pending Undo',
    committing: 'Moving to Trash',
    completed: 'Completed',
    cancelled: 'Cancelled',
    failed: 'Failed',
    unknown: 'Unknown',
  },
  errors: {
    INVALID_FILE_TYPE: 'Only local PNG, JPEG, or WebP images are supported.',
    FILE_TOO_LARGE: 'Image exceeds the 50 MiB safety limit.',
    EMPTY_FILE: 'File is empty and cannot be decoded.',
    IMAGE_DECODE_FAILED: 'Image failed to decode or is corrupted. Original file untouched.',
    DIMENSIONS_TOO_LARGE: 'Image exceeds the 40 MP pixel budget.',
    QUEUE_FULL: 'Queue limit reached (max 20 items).',
    BIN_FULL: 'Collector bin is full (fragment or texture budget reached). Empty the virtual bin to continue; stats and real files are unaffected.',
    DUPLICATE_IMAGE: 'This image is already loaded.',
    TRASH_NOT_AVAILABLE: 'Trash mode is locked in M1; simulation mode only.',
    INVALID_STATE_TRANSITION: 'Invalid job state transition.',
    CANCELLED_BY_USER: 'Cancelled active job and released preview memory.',
    UNKNOWN_ERROR: 'Unexpected error. Original file untouched.',
  },
};

export function getCopy(language: Language): CopyDictionary {
  return language === 'en' ? EN : ZH_CN;
}
