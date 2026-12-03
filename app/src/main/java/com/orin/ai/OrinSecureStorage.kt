package com.orin.ai

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class OrinSecureStorage(context: Context) {

    private val prefs = context.getSharedPreferences(
        "orin_secure_storage",
        Context.MODE_PRIVATE
    )

    private val alias = "ORIN_AI_SECURE_KEY_V8"

    private val keyStore = KeyStore
        .getInstance("AndroidKeyStore")
        .apply { load(null) }

    @Synchronized
    private fun getSecretKey(): SecretKey {

        val existing = keyStore.getKey(alias, null)

        if (existing is SecretKey) {
            return existing
        }

        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            "AndroidKeyStore"
        )

        generator.init(
            KeyGenParameterSpec.Builder(
                alias,
                KeyProperties.PURPOSE_ENCRYPT or
                KeyProperties.PURPOSE_DECRYPT
            )
                .setKeySize(256)
                .setBlockModes(
                    KeyProperties.BLOCK_MODE_GCM
                )
                .setEncryptionPaddings(
                    KeyProperties.ENCRYPTION_PADDING_NONE
                )
                .setRandomizedEncryptionRequired(true)
                .build()
        )

        return generator.generateKey()
    }

    @Synchronized
    fun saveKey(provider: String, apiKey: String): Boolean {

        if (provider.isBlank() || apiKey.isBlank()) {
            return false
        }

        return try {

            val cipher = Cipher.getInstance(
                "AES/GCM/NoPadding"
            )

            cipher.init(
                Cipher.ENCRYPT_MODE,
                getSecretKey()
            )

            cipher.updateAAD(
                provider.toByteArray(Charsets.UTF_8)
            )

            val encrypted = cipher.doFinal(
                apiKey.trim().toByteArray(Charsets.UTF_8)
            )

            val iv = Base64.encodeToString(
                cipher.iv,
                Base64.NO_WRAP
            )

            val data = Base64.encodeToString(
                encrypted,
                Base64.NO_WRAP
            )

            prefs.edit()
                .putString("${provider}_iv", iv)
                .putString("${provider}_data", data)
                .commit()

        } catch (e: Exception) {
            false
        }
    }

    @Synchronized
    fun loadKey(provider: String): String {

        return try {

            val iv = prefs.getString(
                "${provider}_iv", null
            ) ?: return ""

            val data = prefs.getString(
                "${provider}_data", null
            ) ?: return ""

            val cipher = Cipher.getInstance(
                "AES/GCM/NoPadding"
            )

            cipher.init(
                Cipher.DECRYPT_MODE,
                getSecretKey(),
                GCMParameterSpec(
                    128,
                    Base64.decode(iv, Base64.NO_WRAP)
                )
            )

            cipher.updateAAD(
                provider.toByteArray(Charsets.UTF_8)
            )

            String(
                cipher.doFinal(
                    Base64.decode(data, Base64.NO_WRAP)
                ),
                Charsets.UTF_8
            )

        } catch (e: Exception) {
            ""
        }
    }

    fun hasKey(provider: String): Boolean {
        return loadKey(provider).isNotBlank()
    }

    @Synchronized
    fun removeKey(provider: String): Boolean {

        return prefs.edit()
            .remove("${provider}_iv")
            .remove("${provider}_data")
            .commit()
    }

    @Synchronized
    fun clearAll(): Boolean {

        return try {

            val cleared = prefs.edit().clear().commit()

            if (cleared && keyStore.containsAlias(alias)) {
                keyStore.deleteEntry(alias)
            }

            cleared

        } catch (e: Exception) {
            false
        }
    }
}
