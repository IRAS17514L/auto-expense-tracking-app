package com.qingjiai.accessibility

import android.content.ComponentName
import android.content.Intent
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class AccessibilityPaymentCaptureModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
  private val preferences = AccessibilityCapturePreferences(reactContext)

  override fun getName(): String = NAME

  @ReactMethod
  fun getStatus(promise: Promise) {
    try {
      promise.resolve(status())
    } catch (error: Exception) {
      promise.reject(
        "accessibility-capture-status-failed",
        "Accessibility capture status could not be read.",
        error,
      )
    }
  }

  @ReactMethod
  fun setCaptureEnabled(enabled: Boolean, promise: Promise) {
    try {
      preferences.setConsent(enabled)
      promise.resolve(status())
    } catch (error: Exception) {
      promise.reject(
        "accessibility-capture-consent-failed",
        "Accessibility capture consent could not be saved.",
        error,
      )
    }
  }

  @ReactMethod
  fun openSettings(promise: Promise) {
    try {
      reactContext.startActivity(
        Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        },
      )
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject(
        "accessibility-settings-unavailable",
        "Accessibility settings are unavailable.",
        error,
      )
    }
  }

  private fun serviceEnabled(): Boolean {
    val target = ComponentName(reactContext, PaymentPageAccessibilityService::class.java)
    val enabled = Settings.Secure.getString(
      reactContext.contentResolver,
      Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
    ).orEmpty()
    return enabled.split(':')
      .mapNotNull(ComponentName::unflattenFromString)
      .any { it == target }
  }

  private fun status() = Arguments.createMap().apply {
    putBoolean("supported", true)
    putBoolean("consentGranted", preferences.hasConsent())
    putBoolean("serviceEnabled", serviceEnabled())
  }

  companion object {
    const val NAME = "AccessibilityPaymentCapture"
  }
}
