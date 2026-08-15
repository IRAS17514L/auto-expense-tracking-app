import { NativeModules, Platform } from 'react-native';

import {
  getQuickCaptureOverlayStatus,
  startQuickCaptureOverlay,
  stopQuickCaptureOverlay,
} from '../native/QuickCaptureOverlay';

describe('QuickCaptureOverlay TypeScript boundary', () => {
  const originalPlatform = Platform.OS;

  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: 'android',
    });
  });

  afterEach(() => {
    delete NativeModules.QuickCaptureOverlay;
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: originalPlatform,
    });
  });

  it('starts, stops and validates the native session status', async () => {
    const status = {
      supported: true,
      overlayPermissionGranted: true,
      captureActive: true,
      sessionEndsAt: Date.now() + 60_000,
    };
    const start = jest.fn().mockResolvedValue(undefined);
    const stop = jest.fn().mockResolvedValue({
      ...status,
      captureActive: false,
      sessionEndsAt: 0,
    });
    NativeModules.QuickCaptureOverlay = {
      getStatus: jest.fn().mockResolvedValue(status),
      start,
      stop,
    };

    await expect(getQuickCaptureOverlayStatus()).resolves.toEqual(status);
    await expect(startQuickCaptureOverlay()).resolves.toBeUndefined();
    await expect(stopQuickCaptureOverlay()).resolves.toMatchObject({
      captureActive: false,
    });
    expect(start).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed native status values', async () => {
    NativeModules.QuickCaptureOverlay = {
      getStatus: jest.fn().mockResolvedValue({
        supported: true,
        overlayPermissionGranted: true,
        captureActive: false,
        sessionEndsAt: -1,
      }),
    };
    await expect(getQuickCaptureOverlayStatus()).rejects.toThrow(
      '悬浮识别状态无效',
    );
  });
});
