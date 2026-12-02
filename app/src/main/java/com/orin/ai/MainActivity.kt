package com.orin.ai

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.speech.tts.TextToSpeech
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceRequest
import android.webkit.JavascriptInterface
import java.util.Locale

class MainActivity : Activity() {

    private lateinit var webView: WebView
    private var tts: TextToSpeech? = null
    private var voiceReady = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        tts = TextToSpeech(this) { status ->
            voiceReady = status == TextToSpeech.SUCCESS
        }

        webView = WebView(this)
        webView.setBackgroundColor(Color.BLACK)

        webView.webViewClient = object : WebViewClient() {

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                return request.url.toString() !=
                    "file:///android_asset/index.html"
            }
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            allowFileAccessFromFileURLs = false
            allowUniversalAccessFromFileURLs = false
            mixedContentMode = 1
        }

        webView.addJavascriptInterface(
            VoiceEngine(),
            "OrinAndroid"
        )

        setContentView(webView)

        webView.loadUrl(
            "file:///android_asset/index.html"
        )
    }

    inner class VoiceEngine {

        @JavascriptInterface
        fun speak(message: String, language: String) {

            runOnUiThread {

                if (!voiceReady) {
                    android.widget.Toast.makeText(
                        this@MainActivity,
                        "Voice engine not ready",
                        android.widget.Toast.LENGTH_SHORT
                    ).show()
                    return@runOnUiThread
                }

                val locale = if (
                    language.startsWith("bn")
                ) {
                    Locale("bn", "BD")
                } else {
                    Locale.US
                }

                val result = tts?.setLanguage(locale)

                if (
                    result == TextToSpeech.LANG_MISSING_DATA ||
                    result == TextToSpeech.LANG_NOT_SUPPORTED
                ) {
                    android.widget.Toast.makeText(
                        this@MainActivity,
                        "Voice language unavailable",
                        android.widget.Toast.LENGTH_LONG
                    ).show()
                    return@runOnUiThread
                }

                tts?.speak(
                    message.take(500),
                    TextToSpeech.QUEUE_FLUSH,
                    null,
                    "ORIN_AI_VOICE"
                )
            }
        }

        @JavascriptInterface
        fun stopVoice() {
            runOnUiThread {
                tts?.stop()
            }
        }

        @JavascriptInterface
        fun isVoiceReady(): Boolean {
            return voiceReady
        }
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()

        webView.removeJavascriptInterface(
            "OrinAndroid"
        )

        webView.destroy()
        super.onDestroy()
    }
}
