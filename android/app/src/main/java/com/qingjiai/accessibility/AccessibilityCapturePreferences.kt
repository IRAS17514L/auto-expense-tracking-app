package com.qingjiai.accessibility

import android.content.Context

internal class AccessibilityCapturePreferences(context: Context) {
  private val preferences = context.applicationContext.getSharedPreferences(
    PREFERENCES_NAME,
    Context.MODE_PRIVATE,
  )

  fun hasConsent(): Boolean = preferences.getBoolean(KEY_CONSENT, false)

  fun setConsent(enabled: Boolean) {
    check(preferences.edit().putBoolean(KEY_CONSENT, enabled).commit()) {
      "Unable to persist accessibility capture consent."
    }
  }

  fun isDuplicate(fingerprint: String, now: Long): Boolean {
    val previousFingerprint = preferences.getString(KEY_LAST_FINGERPRINT, null)
    val previousAt = preferences.getLong(KEY_LAST_CAPTURED_AT, 0L)
    return previousFingerprint == fingerprint && now - previousAt in 0..DEDUPE_WINDOW_MS
  }

  fun remember(fingerprint: String, now: Long) {
    check(
      preferences.edit()
        .putString(KEY_LAST_FINGERPRINT, fingerprint)
        .putLong(KEY_LAST_CAPTURED_AT, now)
        .commit(),
    ) { "Unable to persist accessibility capture fingerprint." }
  }

  private companion object {
    const val PREFERENCES_NAME = "payment_page_accessibility_capture"
    const val KEY_CONSENT = "consent"
    const val KEY_LAST_FINGERPRINT = "last_fingerprint"
    const val KEY_LAST_CAPTURED_AT = "last_captured_at"
    const val DEDUPE_WINDOW_MS = 10 * 60 * 1_000L
  }
}
