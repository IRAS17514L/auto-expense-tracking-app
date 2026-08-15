package com.qingjiai.quickcapture

import android.content.Intent
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class QuickCaptureOverlayModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = NAME

  @ReactMethod
  fun getStatus(promise: Promise) {
    try {
      promise.resolve(status())
    } catch (error: Exception) {
      promise.reject(
        "quick-capture-status-failed",
        "Quick capture status could not be read.",
        error,
      )
    }
  }

  @ReactMethod
  fun start(promise: Promise) {
    try {
      reactContext.startActivity(
        Intent(reactContext, QuickCapturePermissionActivity::class.java).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        },
      )
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject(
        "quick-capture-start-failed",
        "Quick capture could not be started.",
        error,
      )
    }
  }

  @ReactMethod
  fun stop(promise: Promise) {
    try {
      QuickCaptureOverlayService.requestStop(reactContext)
      promise.resolve(status())
    } catch (error: Exception) {
      promise.reject(
        "quick-capture-stop-failed",
        "Quick capture could not be stopped.",
        error,
      )
    }
  }

  private fun status() = Arguments.createMap().apply {
    putBoolean("supported", Build.VERSION.SDK_INT >= Build.VERSION_CODES.N)
    putBoolean("overlayPermissionGranted", Settings.canDrawOverlays(reactContext))
    putBoolean("captureActive", QuickCaptureOverlayService.running)
    putDouble("sessionEndsAt", QuickCaptureOverlayService.sessionEndsAt.toDouble())
  }

  companion object {
    const val NAME = "QuickCaptureOverlay"
  }
}
