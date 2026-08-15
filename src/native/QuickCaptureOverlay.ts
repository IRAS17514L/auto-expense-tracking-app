import { NativeModules, Platform } from 'react-native';

export type QuickCaptureOverlayStatus = {
  supported: boolean;
  overlayPermissionGranted: boolean;
  captureActive: boolean;
  sessionEndsAt: number;
};

type NativeQuickCaptureOverlay = {
  getStatus(): Promise<QuickCaptureOverlayStatus>;
  start(): Promise<void>;
  stop(): Promise<QuickCaptureOverlayStatus>;
};

const unavailableStatus: QuickCaptureOverlayStatus = {
  supported: false,
  overlayPermissionGranted: false,
  captureActive: false,
  sessionEndsAt: 0,
};

function nativeModule(): NativeQuickCaptureOverlay | undefined {
  if (Platform.OS !== 'android') return undefined;
  return NativeModules.QuickCaptureOverlay as
    NativeQuickCaptureOverlay | undefined;
}

function isValidStatus(value: QuickCaptureOverlayStatus): boolean {
  return (
    typeof value.supported === 'boolean' &&
    typeof value.overlayPermissionGranted === 'boolean' &&
    typeof value.captureActive === 'boolean' &&
    Number.isSafeInteger(value.sessionEndsAt) &&
    value.sessionEndsAt >= 0
  );
}

export async function getQuickCaptureOverlayStatus(): Promise<QuickCaptureOverlayStatus> {
  const module = nativeModule();
  if (module === undefined) return unavailableStatus;
  const status = await module.getStatus();
  if (!isValidStatus(status)) throw new Error('悬浮识别状态无效。');
  return status;
}

export async function startQuickCaptureOverlay(): Promise<void> {
  const module = nativeModule();
  if (module === undefined) throw new Error('当前设备不支持悬浮快捷识别。');
  await module.start();
}

export async function stopQuickCaptureOverlay(): Promise<QuickCaptureOverlayStatus> {
  const module = nativeModule();
  if (module === undefined) return unavailableStatus;
  const status = await module.stop();
  if (!isValidStatus(status)) throw new Error('悬浮识别状态无效。');
  return status;
}
