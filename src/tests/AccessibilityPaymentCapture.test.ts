import { NativeModules, Platform } from 'react-native';

import {
  getAccessibilityPaymentCaptureStatus,
  openAccessibilityPaymentCaptureSettings,
  setAccessibilityPaymentCaptureEnabled,
} from '../native/AccessibilityPaymentCapture';

describe('AccessibilityPaymentCapture TypeScript boundary', () => {
  const originalPlatform = Platform.OS;

  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: 'android',
    });
  });

  afterEach(() => {
    delete NativeModules.AccessibilityPaymentCapture;
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: originalPlatform,
    });
  });

  it('stores explicit consent and opens the system-owned settings screen', async () => {
    const enabled = {
      supported: true,
      consentGranted: true,
      serviceEnabled: false,
    };
    const setCaptureEnabled = jest.fn().mockResolvedValue(enabled);
    const openSettings = jest.fn().mockResolvedValue(undefined);
    NativeModules.AccessibilityPaymentCapture = {
      getStatus: jest.fn().mockResolvedValue(enabled),
      setCaptureEnabled,
      openSettings,
    };

    await expect(getAccessibilityPaymentCaptureStatus()).resolves.toEqual(
      enabled,
    );
    await expect(setAccessibilityPaymentCaptureEnabled(true)).resolves.toEqual(
      enabled,
    );
    await expect(
      openAccessibilityPaymentCaptureSettings(),
    ).resolves.toBeUndefined();
    expect(setCaptureEnabled).toHaveBeenCalledWith(true);
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed native status values', async () => {
    NativeModules.AccessibilityPaymentCapture = {
      getStatus: jest.fn().mockResolvedValue({
        supported: true,
        consentGranted: 'yes',
        serviceEnabled: false,
      }),
    };

    await expect(getAccessibilityPaymentCaptureStatus()).rejects.toThrow(
      '无障碍自动记账状态无效',
    );
  });
});
