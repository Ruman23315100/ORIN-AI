package com.orin.ai

import android.app.Activity
import android.app.AlertDialog
import android.os.Bundle
import android.graphics.Color
import android.speech.tts.TextToSpeech
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.JavascriptInterface
import android.widget.Toast
import android.widget.EditText
import android.text.InputType
import java.util.Locale
import java.net.URL
import java.net.URLEncoder
import javax.net.ssl.HttpsURLConnection
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : Activity() {

    private lateinit var webView: WebView
    private var tts: TextToSpeech? = null
    private var voiceReady = false

    private val secureStorage by lazy {
    OrinSecureStorage(applicationContext)
}

@Volatile
private var forexKey = ""
    override fun onResume() {
        super.onResume()

        if (::webView.isInitialized) {
            webView.onResume()

            webView.postDelayed({
                webView.evaluateJavascript(
                    """
                    if (window.OrinConnection) {
                        window.OrinConnection.reconnect();
                    }
                    """.trimIndent(),
                    null
                )
            }, 1000)
        }
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
forexKey = try {
    secureStorage.loadKey("forex")
} catch (e: Exception) {
    ""
}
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
                    notifyUser("Voice engine not ready")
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

                if (result == null || result < 0) {
                    notifyUser("Voice language unavailable")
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
        fun configureForexKey() {
            runOnUiThread {

                val input = EditText(this@MainActivity)

                input.hint = "Twelve Data API Key"

                input.inputType =
                    InputType.TYPE_CLASS_TEXT or
                    InputType.TYPE_TEXT_VARIATION_PASSWORD

                AlertDialog.Builder(this@MainActivity)
                    .setTitle("FOREX API CONNECTION")
                    .setMessage(
                        "Enter your Twelve Data API key"
                    )
                    .setView(input)
                    .setPositiveButton("SAVE") { _, _ ->

                        val key = input.text
                            .toString()
                            .trim()

                        if (key.isNotEmpty()) {
    if (secureStorage.saveKey("forex", key)) {
        forexKey = key
        notifyUser("Forex API key securely saved")
    } else {
        notifyUser("Secure key storage failed")
    }
} else {
    notifyUser("API key is empty")
}

input.text.clear()
                    }
                            
                    .setNegativeButton("CANCEL", null)
                    .show()
            }
        }

        @JavascriptInterface
        fun hasForexKey(): Boolean {
            return forexKey.isNotEmpty()
        }

        @JavascriptInterface
    fun clearForexKey() {
    if (secureStorage.removeKey("forex")) {
        forexKey = ""
        runOnUiThread {
            notifyUser("Forex API key disconnected")
        }
    } else {
        runOnUiThread {
            notifyUser("Key removal failed")
        }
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
                    put(
                        "receivedAt",
                        System.currentTimeMillis()
                    )
                    put("candles", candles)
                }.toString()

            } catch (e: Exception) {
                errorJson(
                    "Crypto API: ${diagnoseError(e)}"
                )
            } finally {
                connection?.disconnect()
            }
        }

        @JavascriptInterface
        fun getForexCandles(
            pair: String,
            timeframe: String
        ): String {

            val key = forexKey

            if (key.isEmpty()) {
                return errorJson("Forex API key required")
            }

            val symbol = pair.uppercase(Locale.US).trim()

            val allowed = setOf(
                "EUR/USD",
                "GBP/USD",
                "USD/JPY",
                "AUD/USD",
                "USD/CAD",
                "USD/CHF",
                "NZD/USD",
                "EUR/JPY",
                "GBP/JPY",
                "EUR/GBP",
                "XAU/USD",
                "XAG/USD"
            )

            if (symbol !in allowed) {
                return errorJson("Unsupported Forex pair")
            }

            val intervals = mapOf(
                "M1" to "1min",
                "M5" to "5min",
                "M15" to "15min",
                "M30" to "30min",
                "H1" to "1h",
                "H4" to "4h"
            )

            val interval = intervals[timeframe]
                ?: return errorJson(
                    "Forex timeframe not supported"
                )

            var connection: HttpsURLConnection? = null

            return try {

                val encodedSymbol =
                    URLEncoder.encode(symbol, "UTF-8")

                val encodedKey =
                    URLEncoder.encode(key, "UTF-8")

                val endpoint =
                    "https://api.twelvedata.com/time_series" +
                    "?symbol=$encodedSymbol" +
                    "&interval=$interval" +
                    "&outputsize=100" +
                    "&timezone=UTC" +
                    "&apikey=$encodedKey"

                connection = URL(endpoint)
                    .openConnection() as HttpsURLConnection

                connection.requestMethod = "GET"
                connection.connectTimeout = 15000
                connection.readTimeout = 15000
                connection.instanceFollowRedirects = false
                connection.useCaches = false

                connection.setRequestProperty(
                    "Accept",
                    "application/json"
                )

                val code = connection.responseCode

                if (code != 200) {
                    return errorJson(
                        "Forex: ${httpError(code)}"
                    )
                }

                val response = connection.inputStream
                    .bufferedReader()
                    .use { it.readText() }

                val data = JSONObject(response)

                if (
                    data.optString("status") == "error"
                ) {
                    val providerCode =
                        data.optInt("code", 0)

                    return errorJson(
                        "Forex provider: " +
                        httpError(providerCode)
                    )
                }

                val values = data.optJSONArray("values")
                    ?: return errorJson("No Forex data")

                if (values.length() == 0) {
                    return errorJson("Empty Forex data")
                }

                val candles = JSONArray()

                for (i in values.length() - 1 downTo 0) {

                    val candle = values.getJSONObject(i)

                    val datetime = candle.getString(
                        "datetime"
                    )

                    val timestamp = java.time.LocalDateTime
                        .parse(datetime.replace(" ", "T"))
                        .toInstant(java.time.ZoneOffset.UTC)
                        .toEpochMilli()

                    val open = candle.getDouble("open")
                    val high = candle.getDouble("high")
                    val low = candle.getDouble("low")
                    val close = candle.getDouble("close")

                    if (
                        !open.isFinite() ||
                        !high.isFinite() ||
                        !low.isFinite() ||
                        !close.isFinite()
                    ) {
                        return errorJson(
                            "Invalid Forex candle"
                        )
                    }

                    candles.put(
                        JSONArray().apply {
                            put(timestamp)
                            put(open)
                            put(high)
                            put(low)
                            put(close)
                        }
                    )
                }

                JSONObject().apply {
                    put("success", true)
                    put("source", "Twelve Data")
                    put("symbol", symbol)
                    put("timeframe", timeframe)
                    put(
                        "receivedAt",
                        System.currentTimeMillis()
                    )
                    put("candles", candles)
                }.toString()

            } catch (e: Exception) {
                errorJson(
                    "Forex API: ${diagnoseError(e)}"
                )
            } finally {
                connection?.disconnect()
            }
        }
    }

    private fun diagnoseError(e: Exception): String {
        return when (e) {

            is java.net.UnknownHostException ->
                "DNS connection failed"

            is java.net.SocketTimeoutException ->
                "Connection timeout"

            is javax.net.ssl.SSLException ->
                "SSL connection error"

            is java.time.format.DateTimeParseException ->
                "Forex timestamp format error"

            is org.json.JSONException ->
                "Invalid JSON market data"

            is java.net.ConnectException ->
                "Server connection refused"

            is android.os.NetworkOnMainThreadException ->
                "Network thread error"

            is SecurityException ->
                "Network permission error"

            else ->
                e.javaClass.simpleName
        }
    }

    private fun httpError(code: Int): String {
        return when (code) {

            400 -> "HTTP 400 - Invalid request"

            401 -> "HTTP 401 - Check API key"

            403 -> "HTTP 403 - Access or plan restricted"

            404 -> "HTTP 404 - Resource not found"

            429 -> "HTTP 429 - API limit reached"

            500 -> "HTTP 500 - Provider server error"

            502 -> "HTTP 502 - Bad gateway"

            503 -> "HTTP 503 - Service unavailable"

            0 -> "Provider rejected request"

            else -> "API error code $code"
        }
    }

    private fun notifyUser(message: String) {
        Toast.makeText(
            this,
            message,
            Toast.LENGTH_SHORT
        ).show()
    }

    private fun errorJson(message: String): String {
        return JSONObject().apply {
            put("success", false)
            put("error", message)
        }.toString()
    }

    override fun onDestroy() {

        forexKey = ""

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
