package com.orin.ai

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.speech.tts.TextToSpeech
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.JavascriptInterface
import android.widget.Toast
import java.util.Locale
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import org.json.JSONArray
import org.json.JSONObject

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
            mixedContentMode =
                WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }

        webView.addJavascriptInterface(
            OrinEngine(),
            "OrinAndroid"
        )

        setContentView(webView)

        webView.loadUrl(
            "file:///android_asset/index.html"
        )
    }

    inner class OrinEngine {

        @JavascriptInterface
        fun speak(message: String, language: String) {
            runOnUiThread {
                if (!voiceReady) {
                    Toast.makeText(
                        this@MainActivity,
                        "Voice engine not ready",
                        Toast.LENGTH_SHORT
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

                if (result == null ||
                    result < 0
                ) {
                    Toast.makeText(
                        this@MainActivity,
                        "Voice language unavailable",
                        Toast.LENGTH_SHORT
                    ).show()
                    return@runOnUiThread
                }

                tts?.setSpeechRate(0.95f)
                tts?.setPitch(1.0f)

                tts?.speak(
                    message.take(1000),
                    TextToSpeech.QUEUE_FLUSH,
                    null,
                    "ORIN_VOICE"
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
        fun getCryptoCandles(
            pair: String,
            timeframe: String
        ): String {

            val symbol = pair.uppercase(Locale.US)
                .replace("/", "")

            val allowed = mapOf(
                "BTCUSD" to "BTCUSDT",
                "ETHUSD" to "ETHUSDT",
                "SOLUSD" to "SOLUSDT",
                "BNBUSD" to "BNBUSDT",
                "XRPUSD" to "XRPUSDT",
                "BTCUSDT" to "BTCUSDT",
                "ETHUSDT" to "ETHUSDT",
                "SOLUSDT" to "SOLUSDT",
                "BNBUSDT" to "BNBUSDT",
                "XRPUSDT" to "XRPUSDT"
            )

            val market = allowed[symbol]
                ?: return errorJson("Unsupported pair")

            val intervals = mapOf(
                "M1" to "1m",
                "M3" to "3m",
                "M5" to "5m",
                "M15" to "15m",
                "M30" to "30m",
                "H1" to "1h",
                "H4" to "4h"
            )

            val interval = intervals[timeframe]
                ?: return errorJson("Invalid timeframe")

            var connection: HttpsURLConnection? = null

            return try {

                val endpoint =
                    "https://data-api.binance.vision" +
                    "/api/v3/klines?symbol=$market" +
                    "&interval=$interval&limit=100"

                connection = URL(endpoint)
                    .openConnection() as HttpsURLConnection

                connection.requestMethod = "GET"
                connection.connectTimeout = 10000
                connection.readTimeout = 10000
                connection.instanceFollowRedirects = false

                if (connection.responseCode != 200) {
                    return errorJson(
                        "HTTP ${connection.responseCode}"
                    )
                }

                val response = connection.inputStream
                    .bufferedReader()
                    .use { it.readText() }

                val candles = JSONArray(response)

                JSONObject().apply {
                    put("success", true)
                    put("source", "Binance Spot")
                    put("symbol", market)
                    put("timeframe", timeframe)
                    put("receivedAt", System.currentTimeMillis())
                    put("candles", candles)
                }.toString()

            } catch (e: Exception) {
                errorJson("Market connection failed")
            } finally {
                connection?.disconnect()
            }
        }
    }

    private fun errorJson(message: String): String {
        return JSONObject().apply {
            put("success", false)
            put("error", message)
        }.toString()
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()

        if (::webView.isInitialized) {
            webView.removeJavascriptInterface(
                "OrinAndroid"
            )
            webView.destroy()
        }

        super.onDestroy()
    }
}
