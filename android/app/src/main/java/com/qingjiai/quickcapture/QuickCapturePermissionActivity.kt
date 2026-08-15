package com.qingjiai.quickcapture

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class QuickCapturePermissionActivity : AppCompatActivity() {
  private var waitingForOverlaySettings = false
  private var overlaySettingsPaused = false
  private var projectionRequested = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (QuickCaptureOverlayService.running) {
      finish()
      return
    }
    if (Settings.canDrawOverlays(this)) {
      requestProjection()
    } else {
      waitingForOverlaySettings = true
      startActivity(
        Intent(
          Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
          Uri.parse("package:$packageName"),
        ),
      )
    }
  }

  override fun onPause() {
    super.onPause()
    if (waitingForOverlaySettings) overlaySettingsPaused = true
  }

  override fun onResume() {
    super.onResume()
    if (!waitingForOverlaySettings || !overlaySettingsPaused) return
    waitingForOverlaySettings = false
    if (Settings.canDrawOverlays(this)) {
      requestProjection()
    } else {
      Toast.makeText(this, "需要悬浮窗权限才能显示快捷记账按钮。", Toast.LENGTH_LONG).show()
      finish()
    }
  }

  private fun requestProjection() {
    if (projectionRequested || isFinishing) return
    projectionRequested = true
    val manager = getSystemService(MediaProjectionManager::class.java)
    startActivityForResult(manager.createScreenCaptureIntent(), REQUEST_PROJECTION)
  }

  @Deprecated("Activity result callback is required by the MediaProjection consent API.")
  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    if (requestCode != REQUEST_PROJECTION) return
    if (resultCode == Activity.RESULT_OK && data != null) {
      ContextCompat.startForegroundService(
        this,
        Intent(this, QuickCaptureOverlayService::class.java).apply {
          action = QuickCaptureOverlayService.ACTION_START
          putExtra(QuickCaptureOverlayService.EXTRA_RESULT_CODE, resultCode)
          putExtra(QuickCaptureOverlayService.EXTRA_RESULT_DATA, data)
        },
      )
      Toast.makeText(this, "悬浮识别已开启，支付后点击“记”即可。", Toast.LENGTH_LONG).show()
    } else {
      Toast.makeText(this, "未授予屏幕识别权限。", Toast.LENGTH_SHORT).show()
    }
    finish()
  }

  companion object {
    private const val REQUEST_PROJECTION = 7301
  }
}
