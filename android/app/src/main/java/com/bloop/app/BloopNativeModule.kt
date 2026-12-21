package com.bloop.app

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Parcelable
import android.util.Base64
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File

/**
 * Small Android-only helpers Bloop needs and no library covers cleanly:
 *  - share a wish card image straight into WhatsApp (chat or status) or Instagram (story, chats)
 *  - read screenshots other apps shared into Bloop ("share to bloop")
 *  - write a pasted clipboard image to a file so text recognition can read it
 *  - preview the reminder sounds bundled in res/raw
 *  - share contact cards (.vcf) of the people in Bloop
 */
class BloopNativeModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {

  private var player: MediaPlayer? = null

  override fun getName() = "BloopNative"

  private fun installed(pkg: String): Boolean =
    try {
      if (Build.VERSION.SDK_INT >= 33) {
        ctx.packageManager.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
      } else {
        @Suppress("DEPRECATION")
        ctx.packageManager.getPackageInfo(pkg, 0)
      }
      true
    } catch (e: Exception) {
      false
    }

  @ReactMethod
  fun isInstalled(pkg: String, promise: Promise) = promise.resolve(installed(pkg))

  /** When Bloop was first installed on this phone (epoch ms). Updates and cleared data keep it. */
  @ReactMethod
  fun firstInstallTime(promise: Promise) {
    try {
      @Suppress("DEPRECATION")
      val info = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
      promise.resolve(info.firstInstallTime.toDouble())
    } catch (e: Exception) {
      promise.reject("no_install_time", e.message, e)
    }
  }

  /** The installed versionName, e.g. "1.5". */
  @ReactMethod
  fun appVersion(promise: Promise) {
    try {
      @Suppress("DEPRECATION")
      promise.resolve(ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: "")
    } catch (e: Exception) {
      promise.resolve("")
    }
  }

  /** file:// paths become FileProvider content:// uris other apps can read; content:// passes through. */
  private fun shareable(raw: String): Uri {
    val uri = Uri.parse(raw)
    if (uri.scheme == "content") return uri
    val file = File(uri.path ?: raw)
    return FileProvider.getUriForFile(ctx, "${ctx.packageName}.bloopfiles", file)
  }

  private fun whatsappPkg(): String? =
    when {
      installed("com.whatsapp") -> "com.whatsapp"
      installed("com.whatsapp.w4b") -> "com.whatsapp.w4b"
      else -> null
    }

  /**
   * target: whatsapp | whatsapp_status | instagram_story | instagram | any
   * Resolves "ok", or "missing" when the app is not installed (JS falls back to the share sheet).
   */
  @ReactMethod
  fun shareImage(imageUri: String, text: String?, target: String, phone: String?, fbAppId: String?, promise: Promise) {
    val activity = ctx.currentActivity
    if (activity == null) {
      promise.reject("no_activity", "Bloop is not in the foreground")
      return
    }
    try {
      val uri = shareable(imageUri)
      val intent: Intent
      var pkg: String? = null
      when (target) {
        "whatsapp", "whatsapp_status" -> {
          pkg = whatsappPkg()
          if (pkg == null) return promise.resolve("missing")
          intent = Intent(Intent.ACTION_SEND).apply {
            type = "image/*"
            putExtra(Intent.EXTRA_STREAM, uri)
            if (!text.isNullOrBlank()) putExtra(Intent.EXTRA_TEXT, text)
            val digits = phone?.filter { it.isDigit() }
            // Opens the person's chat directly when we know their number.
            if (target == "whatsapp" && !digits.isNullOrEmpty()) putExtra("jid", "$digits@s.whatsapp.net")
            setPackage(pkg)
          }
        }
        "instagram_story" -> {
          pkg = "com.instagram.android"
          if (!installed(pkg)) return promise.resolve("missing")
          intent = Intent("com.instagram.share.ADD_TO_STORY").apply {
            setDataAndType(uri, "image/*")
            putExtra("source_application", if (fbAppId.isNullOrBlank()) ctx.packageName else fbAppId)
            if (!fbAppId.isNullOrBlank()) putExtra("com.instagram.platform.extra.APPLICATION_ID", fbAppId)
            setPackage(pkg)
          }
          if (intent.resolveActivity(ctx.packageManager) == null) {
            // Older Instagram: plain image share, which offers Story / Feed / Chats.
            return shareImage(imageUri, text, "instagram", phone, fbAppId, promise)
          }
        }
        "instagram" -> {
          pkg = "com.instagram.android"
          if (!installed(pkg)) return promise.resolve("missing")
          intent = Intent(Intent.ACTION_SEND).apply {
            type = "image/*"
            putExtra(Intent.EXTRA_STREAM, uri)
            setPackage(pkg)
          }
        }
        else -> {
          intent = Intent(Intent.ACTION_SEND).apply {
            type = "image/*"
            putExtra(Intent.EXTRA_STREAM, uri)
            if (!text.isNullOrBlank()) putExtra(Intent.EXTRA_TEXT, text)
          }
        }
      }
      intent.clipData = ClipData.newRawUri("wish", uri)
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      if (pkg != null) activity.grantUriPermission(pkg, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
      val launch = if (pkg == null) Intent.createChooser(intent, "send the wish") else intent
      activity.startActivity(launch)
      promise.resolve("ok")
    } catch (e: ActivityNotFoundException) {
      promise.resolve("missing")
    } catch (e: Exception) {
      promise.reject("share_failed", e.message, e)
    }
  }

  /**
   * Writes contact cards to cache/cards/<fileName> and opens the share sheet for it,
   * so it can go to WhatsApp, Gmail, Nearby Share, or straight into Contacts.
   */
  @ReactMethod
  fun shareVCard(text: String, fileName: String, promise: Promise) {
    val activity = ctx.currentActivity
    if (activity == null) {
      promise.reject("no_activity", "Bloop is not in the foreground")
      return
    }
    try {
      val dir = File(ctx.cacheDir, "cards").apply { mkdirs() }
      val safe = fileName.replace(Regex("[^A-Za-z0-9._-]"), "-").ifBlank { "bloop.vcf" }
      val file = File(dir, safe)
      file.writeText(text, Charsets.UTF_8)
      val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.bloopfiles", file)
      val send = Intent(Intent.ACTION_SEND).apply {
        type = "text/x-vcard"
        putExtra(Intent.EXTRA_STREAM, uri)
        clipData = ClipData.newRawUri(safe, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      activity.startActivity(Intent.createChooser(send, "share contact card"))
      promise.resolve("ok")
    } catch (e: Exception) {
      promise.reject("share_failed", e.message, e)
    }
  }

  /** Images another app shared into Bloop. Each share is handed out once. */
  @ReactMethod
  fun consumeSharedImages(promise: Promise) {
    val out = Arguments.createArray()
    val activity = ctx.currentActivity
    val intent = activity?.intent
    if (intent == null || intent.getBooleanExtra(CONSUMED, false)) {
      promise.resolve(out)
      return
    }
    val isImage = intent.type?.startsWith("image/") == true
    when {
      isImage && intent.action == Intent.ACTION_SEND -> {
        streamOf(intent)?.let { out.pushString(it.toString()) }
      }
      isImage && intent.action == Intent.ACTION_SEND_MULTIPLE -> {
        streamsOf(intent).forEach { out.pushString(it.toString()) }
      }
    }
    intent.putExtra(CONSUMED, true)
    promise.resolve(out)
  }

  @Suppress("DEPRECATION")
  private fun streamOf(intent: Intent): Uri? =
    if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
    else intent.getParcelableExtra<Parcelable>(Intent.EXTRA_STREAM) as? Uri

  @Suppress("DEPRECATION")
  private fun streamsOf(intent: Intent): List<Uri> =
    if (Build.VERSION.SDK_INT >= 33) intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java) ?: emptyList()
    else intent.getParcelableArrayListExtra<Parcelable>(Intent.EXTRA_STREAM)?.mapNotNull { it as? Uri } ?: emptyList()

  /** Clipboard images arrive as base64; text recognition needs a file. */
  @ReactMethod
  fun saveBase64Image(data: String, promise: Promise) {
    try {
      val b64 = data.substringAfter("base64,", data)
      val bytes = Base64.decode(b64, Base64.DEFAULT)
      val file = File(ctx.cacheDir, "pasted-${System.currentTimeMillis()}.png")
      file.writeBytes(bytes)
      promise.resolve(Uri.fromFile(file).toString())
    } catch (e: Exception) {
      promise.reject("save_failed", e.message, e)
    }
  }

  /** Plays res/raw/<name> once ("default" plays the phone's notification sound). */
  @ReactMethod
  fun previewSound(name: String, promise: Promise) {
    try {
      player?.release()
      player = null
      val uri =
        if (name == "default") android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION)
        else {
          val id = ctx.resources.getIdentifier(name, "raw", ctx.packageName)
          if (id == 0) return promise.resolve(false)
          Uri.parse("android.resource://${ctx.packageName}/$id")
        }
      player = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build(),
        )
        setDataSource(ctx, uri)
        setOnCompletionListener { it.release(); if (player === it) player = null }
        prepare()
        start()
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  /**
   * The midnight alarm's channel. Made here, not through notifee, because only a native channel can
   * play on the alarm stream: it rings at alarm volume, also with the phone on silent, and loops
   * (notifee's loopSound) until it is stopped. "default" uses the phone's own alarm tone.
   * Channel sound is fixed at creation, so each sound gets its own channel id.
   */
  @ReactMethod
  fun ensureAlarmChannel(id: String, name: String, sound: String, promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT < 26) return promise.resolve(id)
      val nm = ctx.getSystemService(android.app.NotificationManager::class.java)
      if (nm.getNotificationChannel(id) != null) return promise.resolve(id)
      val uri =
        if (sound == "default") android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_ALARM)
          ?: android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE)
        else Uri.parse("android.resource://${ctx.packageName}/${ctx.resources.getIdentifier(sound, "raw", ctx.packageName)}")
      val ch = android.app.NotificationChannel(id, name, android.app.NotificationManager.IMPORTANCE_HIGH).apply {
        description = "The 12:00 am alarm: full screen, rings until you stop it"
        setSound(uri, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
        enableVibration(true)
        vibrationPattern = longArrayOf(0, 700, 500, 700, 500, 700, 1200)
        enableLights(true)
        lightColor = 0xFFEE4FA8.toInt()
        lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
        setBypassDnd(true)
      }
      nm.createNotificationChannel(ch)
      promise.resolve(id)
    } catch (e: Exception) {
      promise.reject("alarm_channel", e.message, e)
    }
  }

  /** The JS splash has drawn its first frame: let the system splash go (see MainActivity). */
  @ReactMethod
  fun splashReady() {
    SplashGate.ready = true
    ctx.currentActivity?.let { a -> a.runOnUiThread { a.findViewById<android.view.View>(android.R.id.content)?.invalidate() } }
  }

  /** Android 14+ asks the person before an app may open full screen over the lock screen. */
  @ReactMethod
  fun canFullScreen(promise: Promise) {
    if (Build.VERSION.SDK_INT < 34) return promise.resolve(true)
    val nm = ctx.getSystemService(android.app.NotificationManager::class.java)
    promise.resolve(nm.canUseFullScreenIntent())
  }

  @ReactMethod
  fun openFullScreenSettings() {
    if (Build.VERSION.SDK_INT < 34) return
    try {
      val i = Intent(android.provider.Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${ctx.packageName}"))
      i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(i)
    } catch (e: ActivityNotFoundException) {
      val i = Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${ctx.packageName}"))
      i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(i)
    }
  }

  /**
   * While the alarm screen is up, Bloop shows over the lock screen and keeps the screen on.
   * Only then: the rest of the app never shows while the phone is locked.
   */
  @ReactMethod
  fun setAlarmWindow(on: Boolean) {
    val activity = ctx.currentActivity ?: return
    activity.runOnUiThread {
      if (Build.VERSION.SDK_INT >= 27) {
        activity.setShowWhenLocked(on)
        activity.setTurnScreenOn(on)
      } else {
        @Suppress("DEPRECATION")
        val flags = android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or android.view.WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        if (on) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
      }
      val keep = android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
      if (on) activity.window.addFlags(keep) else activity.window.clearFlags(keep)
    }
  }

  private var alarmPlayer: MediaPlayer? = null
  private val alarmStop = android.os.Handler(android.os.Looper.getMainLooper())

  private fun vibrator(): android.os.Vibrator? =
    if (Build.VERSION.SDK_INT >= 31) ctx.getSystemService(android.os.VibratorManager::class.java)?.defaultVibrator
    else @Suppress("DEPRECATION") ctx.getSystemService(android.content.Context.VIBRATOR_SERVICE) as? android.os.Vibrator

  /**
   * Once the alarm screen is up, Bloop rings itself (alarm stream, looped, with vibration) so the
   * loud notification can step down to a quiet one and its heads-up stops covering the screen.
   * Stops on its own after maxMs, like a clock app.
   */
  @ReactMethod
  fun startAlarmSound(sound: String, maxMs: Double, promise: Promise) {
    try {
      stopAlarmNow()
      val uri =
        if (sound == "default") android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_ALARM)
          ?: android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_RINGTONE)
        else Uri.parse("android.resource://${ctx.packageName}/${ctx.resources.getIdentifier(sound, "raw", ctx.packageName)}")
      alarmPlayer = MediaPlayer().apply {
        setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
        setDataSource(ctx, uri)
        isLooping = true
        prepare()
        start()
      }
      val pattern = longArrayOf(0, 700, 500, 700, 500, 700, 1200)
      vibrator()?.let { v ->
        if (Build.VERSION.SDK_INT >= 26) v.vibrate(android.os.VibrationEffect.createWaveform(pattern, 0))
        else @Suppress("DEPRECATION") v.vibrate(pattern, 0)
      }
      alarmStop.postDelayed({ stopAlarmNow() }, maxMs.toLong())
      promise.resolve(true)
    } catch (e: Exception) {
      stopAlarmNow()
      promise.resolve(false)
    }
  }

  private fun stopAlarmNow() {
    alarmStop.removeCallbacksAndMessages(null)
    alarmPlayer?.let { try { it.stop() } catch (_: Exception) {}; it.release() }
    alarmPlayer = null
    vibrator()?.cancel()
  }

  @ReactMethod
  fun stopAlarmSound() = stopAlarmNow()

  /**
   * "Send the wish" from a locked phone: asks for the unlock, and resolves true once the phone is
   * open (at once when it is not locked) or false if the person cancels. The alarm window must
   * stay over the lock screen until this settles, or Android drops the request.
   */
  @ReactMethod
  fun dismissKeyguard(promise: Promise) {
    val activity = ctx.currentActivity ?: return promise.resolve(true)
    val km = ctx.getSystemService(android.app.KeyguardManager::class.java)
    if (km == null || !km.isKeyguardLocked || Build.VERSION.SDK_INT < 26) return promise.resolve(true)
    activity.runOnUiThread {
      km.requestDismissKeyguard(activity, object : android.app.KeyguardManager.KeyguardDismissCallback() {
        override fun onDismissSucceeded() { promise.resolve(true) }
        override fun onDismissCancelled() { promise.resolve(false) }
        override fun onDismissError() { promise.resolve(false) }
      })
    }
  }

  /** After the alarm is stopped on a locked phone, go back to the lock screen like a clock app does. */
  @ReactMethod
  fun leaveIfLocked(promise: Promise) {
    val km = ctx.getSystemService(android.app.KeyguardManager::class.java)
    val locked = km?.isKeyguardLocked == true
    if (locked) ctx.currentActivity?.let { a -> a.runOnUiThread { a.moveTaskToBack(true) } }
    promise.resolve(locked)
  }

  override fun invalidate() {
    stopAlarmNow()
    player?.release()
    player = null
    super.invalidate()
  }

  companion object {
    private const val CONSUMED = "com.bloop.app.SHARE_CONSUMED"
  }
}
