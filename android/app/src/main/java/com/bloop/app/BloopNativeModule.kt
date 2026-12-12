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

  override fun invalidate() {
    player?.release()
    player = null
    super.invalidate()
  }

  companion object {
    private const val CONSUMED = "com.bloop.app.SHARE_CONSUMED"
  }
}
