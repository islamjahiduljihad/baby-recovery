package com.babyrecovery.engine

import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import androidx.core.content.FileProvider
import com.facebook.react.bridge.*
import java.io.BufferedInputStream
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors

class BackupManagerModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()

    override fun getName(): String = "BackupManagerModule"

    @ReactMethod
    fun deleteBackup(pathOrUri: String, promise: Promise) {
        executor.execute {
            try {
                if (pathOrUri.startsWith("content://")) {
                    val uri = Uri.parse(pathOrUri)
                    val deleted = DocumentsContract.deleteDocument(reactContext.contentResolver, uri)
                    promise.resolve(deleted)
                    return@execute
                }

                val target = File(pathOrUri)
                if (!target.exists()) {
                    promise.resolve(true)
                    return@execute
                }

                if (target.isFile && target.name.matches(Regex(".*\\.part\\d{3}$"))) {
                    val prefix = target.name.substringBeforeLast(".part")
                    target.parentFile?.listFiles()
                        ?.filter { it.isFile && it.name.startsWith("$prefix.part") }
                        ?.forEach { it.delete() }
                    promise.resolve(true)
                    return@execute
                }

                val deleted = if (target.isDirectory) target.deleteRecursively() else target.delete()
                promise.resolve(deleted)
            } catch (e: Exception) {
                promise.reject("DELETE_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun shareBackup(pathOrUri: String, promise: Promise) {
        try {
            val shareUri: Uri
            val mimeType: String

            if (pathOrUri.startsWith("content://")) {
                shareUri = Uri.parse(pathOrUri)
                mimeType = "*/*"
            } else {
                val file = File(pathOrUri)
                if (!file.exists()) {
                    promise.reject("NOT_FOUND", "Backup file not found on storage")
                    return
                }
                if (file.isDirectory) {
                    promise.reject("IS_DIRECTORY", "Raw folder cannot be shared directly. Use ZIP mode to share.")
                    return
                }
                shareUri = FileProvider.getUriForFile(
                    reactContext,
                    "${reactContext.packageName}.fileprovider",
                    file
                )
                mimeType = if (file.extension.equals("zip", true)) "application/zip" else "application/octet-stream"
            }

            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, shareUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }

            val chooser = Intent.createChooser(sendIntent, "Share BabyRecovery Backup").apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(chooser)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("SHARE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun verifyBackup(pathOrUri: String, expectedSha256: String, promise: Promise) {
        executor.execute {
            try {
                val computed: String
                val sizeBytes: Long

                if (pathOrUri.startsWith("content://")) {
                    val uri = Uri.parse(pathOrUri)
                    val digest = MessageDigest.getInstance("SHA-256")
                    val buf = ByteArray(64 * 1024)
                    var total = 0L
                    reactContext.contentResolver.openInputStream(uri)?.use { rawIn ->
                        BufferedInputStream(rawIn, 64 * 1024).use { inp ->
                            var len: Int
                            while (inp.read(buf).also { len = it } > 0) {
                                digest.update(buf, 0, len)
                                total += len
                            }
                        }
                    } ?: throw IllegalStateException("Cannot open backup URI")
                    computed = digest.digest().joinToString("") { "%02x".format(it) }
                    sizeBytes = total
                } else {
                    val target = File(pathOrUri)
                    if (!target.exists()) {
                        val res = Arguments.createMap().apply {
                            putBoolean("exists", false)
                            putBoolean("valid", false)
                            putString("computedSha256", "")
                            putDouble("fileSize", 0.0)
                        }
                        promise.resolve(res)
                        return@execute
                    }

                    val fileToHash = if (target.isDirectory) File(target, "manifest.json") else target
                    if (!fileToHash.exists()) {
                        promise.reject("NO_MANIFEST", "manifest.json missing in backup folder")
                        return@execute
                    }
                    computed = CryptoEngine.sha256OfFile(fileToHash)
                    sizeBytes = if (target.isDirectory) {
                        target.walkTopDown().filter { it.isFile }.sumOf { it.length() }
                    } else {
                        target.length()
                    }
                }

                val isValid = expectedSha256.isBlank() || computed.equals(expectedSha256, ignoreCase = true)
                val res = Arguments.createMap().apply {
                    putBoolean("exists", true)
                    putBoolean("valid", isValid)
                    putString("computedSha256", computed)
                    putDouble("fileSize", sizeBytes.toDouble())
                }
                promise.resolve(res)
            } catch (e: Exception) {
                promise.reject("VERIFY_ERROR", e.message, e)
            }
        }
    }
}