import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');

describe('Android accessibility payment page capture contract', () => {
  it('is package-scoped, read-only and requires explicit in-app consent', () => {
    const manifest = read('android/app/src/main/AndroidManifest.xml');
    const config = read(
      'android/app/src/main/res/xml/payment_page_accessibility_service.xml',
    );
    const service = read(
      'android/app/src/main/java/com/qingjiai/accessibility/PaymentPageAccessibilityService.kt',
    );
    const settings = read('src/features/settings/SettingsScreen.tsx');

    expect(manifest).toContain('android.permission.BIND_ACCESSIBILITY_SERVICE');
    expect(config).toContain(
      'android:packageNames="com.tencent.mm,com.eg.android.AlipayGphone"',
    );
    expect(config).toContain('android:canRetrieveWindowContent="true"');
    expect(config).toContain('android:canPerformGestures="false"');
    expect(config).toContain('android:isAccessibilityTool="false"');
    expect(service).toContain('if (!preferences.hasConsent()) return');
    expect(service).not.toMatch(/performAction|dispatchGesture|GLOBAL_ACTION/u);
    expect(settings).toContain('开启支付页读取前请确认');
    expect(settings).toContain('同意并继续');
  });

  it('opens review only for allowlisted completed payment pages', () => {
    const classifier = read(
      'android/app/src/main/java/com/qingjiai/accessibility/PaymentPageClassifier.kt',
    );
    const service = read(
      'android/app/src/main/java/com/qingjiai/accessibility/PaymentPageAccessibilityService.kt',
    );
    const smartEntry = read('src/features/smart-entry/SmartEntryScreen.tsx');

    expect(classifier).toContain('"com.tencent.mm" to "微信支付页面"');
    expect(classifier).toContain(
      '"com.eg.android.AlipayGphone" to "支付宝支付页面"',
    );
    expect(classifier).toContain('successCues');
    expect(classifier).toContain('amountPattern');
    expect(service).toContain(
      'appendQueryParameter("source", "accessibility-page")',
    );
    expect(smartEntry).toContain("initialTextSource === 'accessibility-page'");
  });
});
