import { NativeModules, Platform } from 'react-native';

export type AccessibilityPaymentCaptureStatus = {
  supported: boolean;
  consentGranted: boolean;
  serviceEnabled: boolean;
};

type NativeAccessibilityPaymentCapture = {
  getStatus(): Promise<AccessibilityPaymentCaptureStatus>;
  setCaptureEnabled(
    enabled: boolean,
  ): Promise<AccessibilityPaymentCaptureStatus>;
  openSettings(): Promise<void>;
};

const unavailableStatus: AccessibilityPaymentCaptureStatus = {
  supported: false,
  consentGranted: false,
  serviceEnabled: false,
};

function nativeModule(): NativeAccessibilityPaymentCapture | undefined {
  if (Platform.OS !== 'android') return undefined;
  return NativeModules.AccessibilityPaymentCapture as
    NativeAccessibilityPaymentCapture | undefined;
}

function isValidStatus(value: AccessibilityPaymentCaptureStatus): boolean {
  return (
    typeof value.supported === 'boolean' &&
    typeof value.consentGranted === 'boolean' &&
    typeof value.serviceEnabled === 'boolean'
  );
}

export async function getAccessibilityPaymentCaptureStatus(): Promise<AccessibilityPaymentCaptureStatus> {
  const module = nativeModule();
  if (module === undefined) return unavailableStatus;
  const status = await module.getStatus();
  if (!isValidStatus(status)) throw new Error('无障碍自动记账状态无效。');
  return status;
}

export async function setAccessibilityPaymentCaptureEnabled(
  enabled: boolean,
): Promise<AccessibilityPaymentCaptureStatus> {
  const module = nativeModule();
  if (module === undefined) throw new Error('当前设备不支持无障碍自动记账。');
  const status = await module.setCaptureEnabled(enabled);
  if (!isValidStatus(status)) throw new Error('无障碍自动记账状态无效。');
  return status;
}

export async function openAccessibilityPaymentCaptureSettings(): Promise<void> {
  const module = nativeModule();
  if (module === undefined) throw new Error('当前设备不支持无障碍自动记账。');
  await module.openSettings();
}
