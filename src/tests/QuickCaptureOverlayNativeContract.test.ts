import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');

describe('Android floating quick capture contract', () => {
  it('uses an explicit overlay plus a short-lived MediaProjection service', () => {
    const manifest = read('android/app/src/main/AndroidManifest.xml');
    const service = read(
      'android/app/src/main/java/com/qingjiai/quickcapture/QuickCaptureOverlayService.kt',
    );
    const permissionActivity = read(
      'android/app/src/main/java/com/qingjiai/quickcapture/QuickCapturePermissionActivity.kt',
    );
    const gradle = read('android/app/build.gradle');
    const label = read('android/app/src/quickCapture/res/values/strings.xml');

    expect(manifest).toContain('android.permission.SYSTEM_ALERT_WINDOW');
    expect(manifest).toContain(
      'android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION',
    );
    expect(manifest).toContain(
      'android:foregroundServiceType="mediaProjection"',
    );
    expect(service).not.toContain('AccessibilityService');
    expect(permissionActivity).toContain('createScreenCaptureIntent()');
    expect(permissionActivity).toContain(
      'Settings.ACTION_MANAGE_OVERLAY_PERMISSION',
    );
    expect(service).toContain('TYPE_APPLICATION_OVERLAY');
    expect(service).toContain('SESSION_DURATION_MS = 5 * 60 * 1000L');
    expect(service).toContain('KeyguardManager');
    expect(service).toContain('Intent.ACTION_SCREEN_OFF');
    expect(service).toContain('ChineseTextRecognizerOptions.Builder()');
    expect(service).not.toMatch(
      /FileOutputStream|compress\(|URLConnection|Http/u,
    );
    expect(gradle).toContain('applicationIdSuffix ".quickcapture"');
    expect(gradle).toContain('versionNameSuffix "-payment-auto-bookkeeping"');
    expect(gradle).toContain('verifyQuickCaptureArtifact');
    expect(label).toContain('轻记 AI · 支付自动记账');
  });

  it('routes recognized text directly to review without persisting an image', () => {
    const service = read(
      'android/app/src/main/java/com/qingjiai/quickcapture/QuickCaptureOverlayService.kt',
    );
    const smartEntry = read('src/features/smart-entry/SmartEntryScreen.tsx');

    expect(service).toContain('appendQueryParameter("source", "overlay-ocr")');
    expect(service).toContain('bitmap.recycle()');
    expect(smartEntry).toContain("initialTextSource === 'overlay-ocr'");
    expect(smartEntry).toContain("parseDescription(text, 'TEXT'");
  });
});
