package com.bloop.app

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewTreeObserver
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "Bloop"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  /**
   * Seamless launch: the system splash (sky blue, round icon) stays until the JS splash has laid
   * out its first frame, which is drawn to match it exactly; then it is removed at once rather
   * than faded, so the hand-over cannot be seen. Never longer than SPLASH_MAX_MS.
   */
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    SplashGate.ready = false
    val content = findViewById<View>(android.R.id.content)
    val started = System.currentTimeMillis()
    content.viewTreeObserver.addOnPreDrawListener(object : ViewTreeObserver.OnPreDrawListener {
      override fun onPreDraw(): Boolean {
        if (!SplashGate.ready && System.currentTimeMillis() - started < SPLASH_MAX_MS) return false
        content.viewTreeObserver.removeOnPreDrawListener(this)
        return true
      }
    })
    // Pre-draw is only asked again when something changes; nudge it until the splash is released.
    val h = Handler(Looper.getMainLooper())
    h.post(object : Runnable {
      override fun run() {
        content.invalidate()
        if (!SplashGate.ready && System.currentTimeMillis() - started < SPLASH_MAX_MS) h.postDelayed(this, 32)
      }
    })
    if (Build.VERSION.SDK_INT >= 31) splashScreen.setOnExitAnimationListener { it.remove() }
  }

  /** singleTask: a screenshot shared while Bloop is open arrives here. JS reads it on resume. */
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
  }
}

/** Set by JS (BloopNative.splashReady) once its splash is on screen. */
object SplashGate {
  @Volatile var ready = false
}

private const val SPLASH_MAX_MS = 2500L
