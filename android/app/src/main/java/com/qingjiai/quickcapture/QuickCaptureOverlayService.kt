package com.qingjiai.quickcapture

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import com.qingjiai.MainActivity
import com.qingjiai.R
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.min
import kotlin.math.sqrt

class QuickCaptureOverlayService : Service() {
  private val mainHandler = Handler(android.os.Looper.getMainLooper())
  private val capturing = AtomicBoolean(false)
  private val captureRequested = AtomicBoolean(false)
  private lateinit var imageThread: HandlerThread
  private lateinit var imageHandler: Handler
  private lateinit var windowManager: WindowManager
  private var bubble: TextView? = null
  private var bubbleLayout: WindowManager.LayoutParams? = null
  private var mediaProjection: MediaProjection? = null
  private var virtualDisplay: VirtualDisplay? = null
  private var imageReader: ImageReader? = null
  private val stopAtExpiry = Runnable { stopSelf() }
  private val screenOffReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      if (intent?.action == Intent.ACTION_SCREEN_OFF) stopSelf()
    }
  }
  private var screenOffReceiverRegistered = false

  override fun onCreate() {
    super.onCreate()
    imageThread = HandlerThread("qingji-quick-capture").apply { start() }
    imageHandler = Handler(imageThread.looper)
    windowManager = getSystemService(WindowManager::class.java)
    ContextCompat.registerReceiver(
      this,
      screenOffReceiver,
      IntentFilter(Intent.ACTION_SCREEN_OFF),
      ContextCompat.RECEIVER_NOT_EXPORTED,
    )
    screenOffReceiverRegistered = true
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (intent?.action != ACTION_START || !Settings.canDrawOverlays(this)) {
      stopSelf()
      return START_NOT_STICKY
    }
    val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, ActivityResultMissing)
    val resultData = projectionIntent(intent)
    if (resultCode == ActivityResultMissing || resultData == null) {
      stopSelf()
      return START_NOT_STICKY
    }

    startProjectionForeground()
    try {
      startProjection(resultCode, resultData)
      showBubble()
      running = true
      sessionEndsAt = System.currentTimeMillis() + SESSION_DURATION_MS
      mainHandler.removeCallbacks(stopAtExpiry)
      mainHandler.postDelayed(stopAtExpiry, SESSION_DURATION_MS)
    } catch (error: Exception) {
      Toast.makeText(this, "无法启动悬浮识别，请重新授权。", Toast.LENGTH_LONG).show()
      stopSelf()
    }
    return START_NOT_STICKY
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun projectionIntent(intent: Intent): Intent? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra(EXTRA_RESULT_DATA)
    }

  private fun startProjectionForeground() {
    val notificationManager = getSystemService(NotificationManager::class.java)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      notificationManager.createNotificationChannel(
        NotificationChannel(
          CHANNEL_ID,
          "悬浮快捷识别",
          NotificationManager.IMPORTANCE_LOW,
        ).apply {
          description = "显示屏幕识别会话状态"
          setShowBadge(false)
        },
      )
    }
    val stopIntent = PendingIntent.getService(
      this,
      0,
      Intent(this, QuickCaptureOverlayService::class.java).setAction(ACTION_STOP),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val openIntent = packageManager.getLaunchIntentForPackage(packageName)
    val contentIntent = openIntent?.let {
      PendingIntent.getActivity(
        this,
        1,
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
    }
    val notificationBuilder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    val notification = notificationBuilder
      .setSmallIcon(android.R.drawable.ic_menu_camera)
      .setContentTitle("轻记 AI 悬浮识别已开启")
      .setContentText("支付完成后点击悬浮球；5 分钟后自动结束")
      .setOngoing(true)
      .setCategory(Notification.CATEGORY_SERVICE)
      .setContentIntent(contentIntent)
      .addAction(Notification.Action.Builder(null, "停止", stopIntent).build())
      .build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION,
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun startProjection(resultCode: Int, resultData: Intent) {
    val projectionManager = getSystemService(MediaProjectionManager::class.java)
    val projection = requireNotNull(
      projectionManager.getMediaProjection(resultCode, resultData),
    ) { "MediaProjection consent token was rejected." }
    projection.registerCallback(
      object : MediaProjection.Callback() {
        override fun onStop() {
          mainHandler.post { stopSelf() }
        }
      },
      mainHandler,
    )
    mediaProjection = projection

    val metrics = resources.displayMetrics
    val sourceWidth = metrics.widthPixels.coerceAtLeast(1)
    val sourceHeight = metrics.heightPixels.coerceAtLeast(1)
    val scale = min(
      1.0,
      sqrt(MAX_CAPTURE_PIXELS.toDouble() / (sourceWidth.toLong() * sourceHeight.toLong())),
    )
    val width = (sourceWidth * scale).toInt().coerceAtLeast(1)
    val height = (sourceHeight * scale).toInt().coerceAtLeast(1)
    val reader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 2)
    reader.setOnImageAvailableListener({ source ->
      val image = source.acquireLatestImage() ?: return@setOnImageAvailableListener
      image.use {
        if (!captureRequested.compareAndSet(true, false)) return@use
        val bitmap = imageToBitmap(it, width, height)
        recognize(bitmap)
      }
    }, imageHandler)
    imageReader = reader
    virtualDisplay = projection.createVirtualDisplay(
      "QingJiQuickCapture",
      width,
      height,
      metrics.densityDpi,
      DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
      reader.surface,
      null,
      imageHandler,
    )
  }

  private fun imageToBitmap(image: Image, width: Int, height: Int): Bitmap {
    val plane = image.planes.first()
    val rowPadding = plane.rowStride - plane.pixelStride * width
    val paddedWidth = width + rowPadding / plane.pixelStride
    val padded = Bitmap.createBitmap(paddedWidth, height, Bitmap.Config.ARGB_8888)
    padded.copyPixelsFromBuffer(plane.buffer)
    if (paddedWidth == width) return padded
    val cropped = Bitmap.createBitmap(padded, 0, 0, width, height)
    padded.recycle()
    return cropped
  }

  private fun showBubble() {
    val size = dp(58)
    val view = TextView(this).apply {
      text = "记"
      textSize = 18f
      setTextColor(Color.WHITE)
      gravity = Gravity.CENTER
      typeface = Typeface.DEFAULT_BOLD
      contentDescription = "识别当前支付页面"
      elevation = dp(10).toFloat()
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(Color.rgb(47, 111, 98))
        setStroke(dp(2), Color.WHITE)
      }
    }
    val params = WindowManager.LayoutParams(
      size,
      size,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = resources.displayMetrics.widthPixels - size - dp(12)
      y = resources.displayMetrics.heightPixels / 3
    }
    installTouchHandler(view, params)
    windowManager.addView(view, params)
    bubble = view
    bubbleLayout = params
  }

  private fun installTouchHandler(view: View, params: WindowManager.LayoutParams) {
    var downRawX = 0f
    var downRawY = 0f
    var originX = 0
    var originY = 0
    var moved = false
    view.setOnTouchListener { _, event ->
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          downRawX = event.rawX
          downRawY = event.rawY
          originX = params.x
          originY = params.y
          moved = false
          true
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = event.rawX - downRawX
          val dy = event.rawY - downRawY
          if (abs(dx) > dp(5) || abs(dy) > dp(5)) moved = true
          params.x = (originX + dx.toInt()).coerceAtLeast(0)
          params.y = (originY + dy.toInt()).coerceAtLeast(0)
          bubble?.let { windowManager.updateViewLayout(it, params) }
          true
        }
        MotionEvent.ACTION_UP -> {
          if (!moved) requestCapture()
          true
        }
        else -> false
      }
    }
  }

  private fun requestCapture() {
    val keyguard = getSystemService(KeyguardManager::class.java)
    if (keyguard.isKeyguardLocked) {
      Toast.makeText(this, "解锁后再识别支付页面。", Toast.LENGTH_SHORT).show()
      return
    }
    if (!capturing.compareAndSet(false, true)) return
    bubble?.visibility = View.INVISIBLE
    mainHandler.postDelayed({ captureRequested.set(true) }, BUBBLE_HIDE_DELAY_MS)
    mainHandler.postDelayed({
      if (capturing.compareAndSet(true, false)) {
        captureRequested.set(false)
        bubble?.visibility = View.VISIBLE
        Toast.makeText(this, "没有取得屏幕画面，请重新开启悬浮识别。", Toast.LENGTH_LONG).show()
      }
    }, CAPTURE_TIMEOUT_MS)
  }

  private fun recognize(bitmap: Bitmap) {
    val recognizer = TextRecognition.getClient(
      ChineseTextRecognizerOptions.Builder().build(),
    )
    recognizer.process(InputImage.fromBitmap(bitmap, 0))
      .addOnSuccessListener { result ->
        val text = result.text.trim().take(MAX_RESULT_CHARACTERS)
        mainHandler.post {
          finishCapture()
          if (text.isEmpty()) {
            Toast.makeText(
              this,
              "当前页面没有识别到文字，可改用支付通知或分享截图。",
              Toast.LENGTH_LONG,
            ).show()
          } else {
            openReview(text)
          }
        }
      }
      .addOnFailureListener {
        mainHandler.post {
          finishCapture()
          Toast.makeText(this, "本机文字识别失败，请重试。", Toast.LENGTH_LONG).show()
        }
      }
      .addOnCompleteListener {
        bitmap.recycle()
        recognizer.close()
      }
  }

  private fun finishCapture() {
    captureRequested.set(false)
    capturing.set(false)
    bubble?.visibility = View.VISIBLE
  }

  private fun openReview(text: String) {
    val uri = Uri.Builder()
      .scheme("qingjiai")
      .authority("entry")
      .appendPath("smart")
      .appendQueryParameter("text", text)
      .appendQueryParameter("source", "overlay-ocr")
      .build()
    startActivity(
      Intent(Intent.ACTION_VIEW, uri, this, MainActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      },
    )
  }

  private fun dp(value: Int): Int =
    (value * resources.displayMetrics.density).toInt().coerceAtLeast(1)

  override fun onDestroy() {
    running = false
    sessionEndsAt = 0L
    mainHandler.removeCallbacksAndMessages(null)
    bubble?.let {
      try {
        windowManager.removeView(it)
      } catch (_: IllegalArgumentException) {
        // The window may already have been removed after permission revocation.
      }
    }
    bubble = null
    virtualDisplay?.release()
    virtualDisplay = null
    imageReader?.close()
    imageReader = null
    mediaProjection?.stop()
    mediaProjection = null
    if (screenOffReceiverRegistered) {
      unregisterReceiver(screenOffReceiver)
      screenOffReceiverRegistered = false
    }
    imageThread.quitSafely()
    stopForeground(STOP_FOREGROUND_REMOVE)
    super.onDestroy()
  }

  companion object {
    const val ACTION_START = "com.qingjiai.quickcapture.START"
    const val ACTION_STOP = "com.qingjiai.quickcapture.STOP"
    const val EXTRA_RESULT_CODE = "projectionResultCode"
    const val EXTRA_RESULT_DATA = "projectionResultData"
    private const val ActivityResultMissing = Int.MIN_VALUE
    private const val CHANNEL_ID = "qingji_quick_capture"
    private const val NOTIFICATION_ID = 7302
    private const val SESSION_DURATION_MS = 5 * 60 * 1000L
    private const val BUBBLE_HIDE_DELAY_MS = 220L
    private const val CAPTURE_TIMEOUT_MS = 3_000L
    private const val MAX_CAPTURE_PIXELS = 12_000_000L
    private const val MAX_RESULT_CHARACTERS = 2_000

    @Volatile
    var running: Boolean = false
      private set

    @Volatile
    var sessionEndsAt: Long = 0L
      private set

    fun requestStop(context: Context) {
      val wasRunning = running
      running = false
      sessionEndsAt = 0L
      if (wasRunning) {
        context.startService(
          Intent(context, QuickCaptureOverlayService::class.java).setAction(ACTION_STOP),
        )
      } else {
        context.stopService(Intent(context, QuickCaptureOverlayService::class.java))
      }
    }
  }
}
