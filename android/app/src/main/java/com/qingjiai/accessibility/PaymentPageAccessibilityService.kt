package com.qingjiai.accessibility

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import com.qingjiai.MainActivity
import java.security.MessageDigest
import java.util.ArrayDeque

class PaymentPageAccessibilityService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private val inspectPage = Runnable { inspectCurrentPage() }
  private lateinit var preferences: AccessibilityCapturePreferences

  override fun onCreate() {
    super.onCreate()
    preferences = AccessibilityCapturePreferences(this)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (!preferences.hasConsent()) return
    val packageName = event?.packageName?.toString() ?: return
    if (packageName !in ALLOWED_PACKAGES) return
    handler.removeCallbacks(inspectPage)
    handler.postDelayed(inspectPage, PAGE_SETTLE_DELAY_MS)
  }

  override fun onInterrupt() {
    handler.removeCallbacks(inspectPage)
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    super.onDestroy()
  }

  private fun inspectCurrentPage() {
    if (!preferences.hasConsent()) return
    val root = rootInActiveWindow ?: return
    val packageName = root.packageName?.toString() ?: return
    if (packageName !in ALLOWED_PACKAGES) return
    val page = PaymentPageClassifier.classify(packageName, visibleText(root)) ?: return
    val now = System.currentTimeMillis()
    val fingerprint = sha256("$packageName\n${page.text}")
    if (preferences.isDuplicate(fingerprint, now)) return

    try {
      startActivity(
        Intent(
          Intent.ACTION_VIEW,
          Uri.Builder()
            .scheme("qingjiai")
            .authority("entry")
            .appendPath("smart")
            .appendQueryParameter("text", page.text)
            .appendQueryParameter("source", "accessibility-page")
            .build(),
          this,
          MainActivity::class.java,
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
      )
      preferences.remember(fingerprint, now)
    } catch (_: Exception) {
      // A background-launch restriction must not crash the system-owned service.
    }
  }

  private fun visibleText(root: AccessibilityNodeInfo): List<String> {
    val result = mutableListOf<String>()
    val queue = ArrayDeque<AccessibilityNodeInfo>()
    queue.add(root)
    var visited = 0
    while (queue.isNotEmpty() && visited < MAX_VISITED_NODES) {
      val node = queue.removeFirst()
      visited += 1
      if (node.isVisibleToUser) {
        node.text?.toString()?.let(result::add)
        node.contentDescription?.toString()?.let(result::add)
      }
      for (index in 0 until node.childCount) {
        node.getChild(index)?.let(queue::addLast)
      }
    }
    return result
  }

  private fun sha256(value: String): String =
    MessageDigest.getInstance("SHA-256")
      .digest(value.toByteArray(Charsets.UTF_8))
      .joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }

  private companion object {
    val ALLOWED_PACKAGES = setOf("com.tencent.mm", "com.eg.android.AlipayGphone")
    const val PAGE_SETTLE_DELAY_MS = 650L
    const val MAX_VISITED_NODES = 500
  }
}
