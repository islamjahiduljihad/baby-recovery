package com.babyrecovery.engine

import android.app.Activity
import android.content.ContentProviderOperation
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.CallLog
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import org.json.JSONObject
import java.io.*
import java.util.concurrent.Executors
import java.util.zip.ZipInputStream

class RestoreModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    private val executor = Executors.newSingleThreadExecutor()
    private var smsRolePromise: Promise? = null
    private var previousDefaultSmsPkg: String? = null

    companion object {
        private const val REQ_DEFAULT_SMS = 4301
    }

    init {
        reactContext.addActivityEventListener(this)
    }

    override fun getName(): String = "RestoreModule"

    @ReactMethod
    fun isDefaultSmsApp(promise: Promise) {
        promise.resolve(SmsRestoreHelper.isDefaultSmsApp(reactContext))
    }

    @ReactMethod
    fun requestDefaultSmsApp(promise: Promise) {
        if (SmsRestoreHelper.isDefaultSmsApp(reactContext)) {
            promise.resolve(true)
            return
        }
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "Activity not available")
            return
        }
        previousDefaultSmsPkg = SmsRestoreHelper.getCurrentDefaultSmsPackage(reactContext)
        val intent = SmsRestoreHelper.createRequestDefaultSmsIntent(reactContext)
        if (intent == null) {
            promise.reject("UNSUPPORTED", "Cannot request default SMS role on this device")
            return
        }
        smsRolePromise = promise
        activity.startActivityForResult(intent, REQ_DEFAULT_SMS)
    }

    @ReactMethod
    fun restorePreviousSmsApp(promise: Promise) {
        val prev = previousDefaultSmsPkg
        if (!prev.isNullOrBlank() && prev != reactContext.packageName) {
            try {
                val intent = SmsRestoreHelper.createRestorePreviousSmsIntent(prev).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
            } catch (_: Exception) {
            }
        }
        promise.resolve(true)
    }

    @ReactMethod
    fun inspectBackup(pathOrUri: String, promise: Promise) {
        executor.execute {
            try {
                val manifestText = readManifestText(pathOrUri)
                    ?: throw IOException("manifest.json not found in backup")
                val obj = JSONObject(manifestText)
                obj.put("filePath", pathOrUri)
                promise.resolve(obj.toString())
            } catch (e: Exception) {
                promise.reject("INSPECT_ERROR", e.message, e)
            }
        }
    }

    @ReactMethod
    fun startRestore(options: ReadableMap, promise: Promise) {
        executor.execute {
            BackupForegroundService.start(
                reactContext,
                "BabyRecovery Restore",
                "Preparing restore..."
            )
            val startTime = System.currentTimeMillis()
            val workDir = File(reactContext.cacheDir, "restore_$startTime").apply { mkdirs() }
            val tempSafCopy = File(reactContext.cacheDir, "saf_in_$startTime.tmp")
            val tempMerged = File(reactContext.cacheDir, "merged_$startTime.tmp")
            val tempDecrypted = File(reactContext.cacheDir, "decrypted_$startTime.zip")

            try {
                val pathOrUri = options.getString("filePath")
                    ?: throw IllegalArgumentException("filePath is required")
                val password = if (options.hasKey("password")) options.getString("password") ?: "" else ""
                val catArr = options.getArray("categories")
                val selected = mutableSetOf<String>()
                if (catArr != null) {
                    for (i in 0 until catArr.size()) {
                        catArr.getString(i)?.let { selected.add(it) }
                    }
                }

                File(reactContext.cacheDir, "restored_apks").deleteRecursively()
                emitProgress(8, "Loading backup archive...", startTime, 0, 100)

                val isRawLocalDir = !pathOrUri.startsWith("content://") && File(pathOrUri).isDirectory
                if (isRawLocalDir) {
                    File(pathOrUri).copyRecursively(workDir, overwrite = true)
                } else {
                    val localFile: File = if (pathOrUri.startsWith("content://")) {
                        reactContext.contentResolver.openInputStream(Uri.parse(pathOrUri))?.use { inp ->
                            FileOutputStream(tempSafCopy).use { out -> inp.copyTo(out, 64 * 1024) }
                        } ?: throw IOException("Cannot read backup URI")
                        tempSafCopy
                    } else {
                        SplitArchiveEngine.reassembleLocalPartsIfNeeded(File(pathOrUri), tempMerged)
                    }

                    val isEncrypted = isEncryptedBackupFile(localFile)
                    val zipToExtract: File = if (isEncrypted) {
                        if (password.isBlank()) {
                            throw SecurityException("PASSWORD_REQUIRED")
                        }
                        val encLen = localFile.length().coerceAtLeast(1L)
                        CryptoEngine.decryptFile(localFile, tempDecrypted, password) { processed ->
                            val pct = 10 + ((processed * 18) / encLen).toInt().coerceIn(0, 18)
                            emitProgress(pct, "Decrypting AES-256...", startTime, processed, encLen)
                        }
                        tempDecrypted
                    } else {
                        localFile
                    }

                    unzipWithProgress(zipToExtract, workDir, startTime)
                }

                if (selected.contains("contacts")) {
                    emitProgress(52, "Restoring contacts...", startTime, 52, 100)
                    val f = File(workDir, "contacts.json")
                    if (f.exists()) restoreContacts(f)
                }

                if (selected.contains("sms")) {
                    emitProgress(62, "Restoring SMS messages...", startTime, 62, 100)
                    val f = File(workDir, "sms.json")
                    if (f.exists() && SmsRestoreHelper.isDefaultSmsApp(reactContext)) {
                        SmsRestoreHelper.restoreSmsFromFile(reactContext, f)
                    }
                }

                if (selected.contains("calls")) {
                    emitProgress(70, "Restoring call logs...", startTime, 70, 100)
                    val f = File(workDir, "calls.json")
                    if (f.exists()) restoreCallLogs(f)
                }

                if (selected.contains("media")) {
                    emitProgress(78, "Restoring photos & videos...", startTime, 78, 100)
                    val mediaDir = File(workDir, "media")
                    if (mediaDir.exists()) restoreMedia(mediaDir)
                }

                if (selected.contains("audio")) {
                    emitProgress(85, "Restoring audio & recordings...", startTime, 85, 100)
                    val audioDir = File(workDir, "audio")
                    if (audioDir.exists()) restoreAudio(audioDir)
                }

                if (selected.contains("docs")) {
                    emitProgress(90, "Restoring documents...", startTime, 90, 100)
                    val docsDir = File(workDir, "docs")
                    if (docsDir.exists()) restoreDocs(docsDir)
                }

                if (selected.contains("apps")) {
                    emitProgress(95, "Preparing APK & Split APK installers...", startTime, 95, 100)
                    val apksDir = File(workDir, "apks")
                    if (apksDir.exists()) {
                        val targetDir = File(reactContext.cacheDir, "restored_apks").apply { mkdirs() }
                        apksDir.listFiles()
                            ?.filter {
                                it.isFile && (it.extension.equals("apk", true) || it.extension.equals("apks", true))
                            }
                            ?.forEach { apk ->
                                apk.copyTo(File(targetDir, apk.name), overwrite = true)
                            }
                    }
                }

                emitProgress(100, "Restore complete", startTime, 100, 100, done = true)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("RESTORE_ERROR", e.message, e)
            } finally {
                workDir.deleteRecursively()
                if (tempSafCopy.exists()) tempSafCopy.delete()
                if (tempMerged.exists()) tempMerged.delete()
                if (tempDecrypted.exists()) tempDecrypted.delete()
                BackupForegroundService.stop(reactContext)
            }
        }
    }

    @ReactMethod
    fun canInstallPackages(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            promise.resolve(reactContext.packageManager.canRequestPackageInstalls())
        } else {
            promise.resolve(true)
        }
    }

    @ReactMethod
    fun requestInstallPermission(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                data = Uri.parse("package:${reactContext.packageName}")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            reactContext.startActivity(intent)
        }
        promise.resolve(true)
    }

    @ReactMethod
    fun listRestoredApks(promise: Promise) {
        try {
            val dir = File(reactContext.cacheDir, "restored_apks")
            val arr = Arguments.createArray()
            dir.listFiles()
                ?.filter {
                    it.isFile && (it.extension.equals("apk", true) || it.extension.equals("apks", true))
                }
                ?.sortedBy { it.name }
                ?.forEach { file ->
                    val map = Arguments.createMap().apply {
                        putString("name", file.nameWithoutExtension)
                        putString("path", file.absolutePath)
                        putDouble("sizeBytes", file.length().toDouble())
                        putBoolean("isSplit", file.extension.equals("apks", true))
                    }
                    arr.pushMap(map)
                }
            promise.resolve(arr)
        } catch (e: Exception) {
            promise.reject("APK_LIST_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun installApk(apkPath: String, promise: Promise) {
        executor.execute {
            try {
                val file = File(apkPath)
                if (!file.exists()) {
                    promise.reject("NOT_FOUND", "APK file not found")
                    return@execute
                }
                ApkInstallerEngine.installApkOrBundle(reactContext, file)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("INSTALL_ERROR", e.message, e)
            }
        }
    }

    private fun isEncryptedBackupFile(file: File): Boolean {
        return try {
            FileInputStream(file).use { fis ->
                val magic = ByteArray(6)
                fis.read(magic) == 6 && String(magic, Charsets.UTF_8) == "BRENC1"
            }
        } catch (_: Exception) {
            false
        }
    }

    private fun readManifestText(pathOrUri: String): String? {
        if (!pathOrUri.startsWith("content://")) {
            val f = File(pathOrUri)
            if (f.isDirectory) {
                val m = File(f, "manifest.json")
                return if (m.exists()) m.readText() else null
            }
            FileInputStream(f).use { fis ->
                CryptoEngine.readEncryptedHeader(fis)?.let { return it }
            }
            ZipInputStream(BufferedInputStream(FileInputStream(f))).use { zis ->
                var entry = zis.nextEntry
                while (entry != null) {
                    if (entry.name == "manifest.json") return zis.bufferedReader().readText()
                    entry = zis.nextEntry
                }
            }
            return null
        }

        val uri = Uri.parse(pathOrUri)
        reactContext.contentResolver.openInputStream(uri)?.use { inp ->
            CryptoEngine.readEncryptedHeader(inp)?.let { return it }
        }
        reactContext.contentResolver.openInputStream(uri)?.use { inp ->
            ZipInputStream(BufferedInputStream(inp)).use { zis ->
                var entry = zis.nextEntry
                while (entry != null) {
                    if (entry.name == "manifest.json") return zis.bufferedReader().readText()
                    entry = zis.nextEntry
                }
            }
        }
        return null
    }

    private fun unzipWithProgress(zipFile: File, destDir: File, startTime: Long) {
        val totalSize = zipFile.length().coerceAtLeast(1L)
        val buf = ByteArray(64 * 1024)
        var readSoFar = 0L
        var lastEmit = 0L

        ZipInputStream(BufferedInputStream(FileInputStream(zipFile), 64 * 1024)).use { zis ->
            var entry = zis.nextEntry
            while (entry != null) {
                val outFile = File(destDir, entry.name)
                if (entry.isDirectory) {
                    outFile.mkdirs()
                } else {
                    outFile.parentFile?.mkdirs()
                    BufferedOutputStream(FileOutputStream(outFile), 64 * 1024).use { fos ->
                        var len: Int
                        while (zis.read(buf).also { len = it } > 0) {
                            fos.write(buf, 0, len)
                            readSoFar += len
                            val now = System.currentTimeMillis()
                            if (now - lastEmit >= 150) {
                                lastEmit = now
                                val pct = 28 + ((readSoFar * 20) / totalSize).toInt().coerceIn(0, 20)
                                emitProgress(pct, entry.name, startTime, readSoFar, totalSize)
                            }
                        }
                    }
                }
                entry = zis.nextEntry
            }
        }
    }

    private fun restoreContacts(file: File) {
        val cr = reactContext.contentResolver
        val existingNumbers = mutableSetOf<String>()
        cr.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(ContactsContract.CommonDataKinds.Phone.NUMBER),
            null, null, null
        )?.use { c ->
            while (c.moveToNext()) {
                existingNumbers.add((c.getString(0) ?: "").replace("\\s|-".toRegex(), ""))
            }
        }

        val arr = JSONArray(file.readText())
        for (i in 0 until arr.length()) {
            val item = arr.getJSONObject(i)
            val name = item.optString("name")
            val number = item.optString("number")
            val normalized = number.replace("\\s|-".toRegex(), "")
            if (normalized.isEmpty() || existingNumbers.contains(normalized)) continue

            val ops = ArrayList<ContentProviderOperation>()
            ops.add(
                ContentProviderOperation.newInsert(ContactsContract.RawContacts.CONTENT_URI)
                    .withValue(ContactsContract.RawContacts.ACCOUNT_TYPE, null)
                    .withValue(ContactsContract.RawContacts.ACCOUNT_NAME, null)
                    .build()
            )
            ops.add(
                ContentProviderOperation.newInsert(ContactsContract.Data.CONTENT_URI)
                    .withValueBackReference(ContactsContract.Data.RAW_CONTACT_ID, 0)
                    .withValue(
                        ContactsContract.Data.MIMETYPE,
                        ContactsContract.CommonDataKinds.StructuredName.CONTENT_ITEM_TYPE
                    )
                    .withValue(ContactsContract.CommonDataKinds.StructuredName.DISPLAY_NAME, name)
                    .build()
            )
            ops.add(
                ContentProviderOperation.newInsert(ContactsContract.Data.CONTENT_URI)
                    .withValueBackReference(ContactsContract.Data.RAW_CONTACT_ID, 0)
                    .withValue(
                        ContactsContract.Data.MIMETYPE,
                        ContactsContract.CommonDataKinds.Phone.CONTENT_ITEM_TYPE
                    )
                    .withValue(ContactsContract.CommonDataKinds.Phone.NUMBER, number)
                    .withValue(
                        ContactsContract.CommonDataKinds.Phone.TYPE,
                        ContactsContract.CommonDataKinds.Phone.TYPE_MOBILE
                    )
                    .build()
            )
            try {
                cr.applyBatch(ContactsContract.AUTHORITY, ops)
                existingNumbers.add(normalized)
            } catch (_: Exception) {
            }
        }
    }

    private fun restoreCallLogs(file: File) {
        val cr = reactContext.contentResolver
        val arr = JSONArray(file.readText())
        for (i in 0 until arr.length()) {
            val item = arr.getJSONObject(i)
            val values = ContentValues().apply {
                put(CallLog.Calls.NUMBER, item.optString("number"))
                put(CallLog.Calls.CACHED_NAME, item.optString("name"))
                put(CallLog.Calls.TYPE, item.optInt("type"))
                put(CallLog.Calls.DATE, item.optLong("date"))
                put(CallLog.Calls.DURATION, item.optLong("duration"))
            }
            try {
                cr.insert(CallLog.Calls.CONTENT_URI, values)
            } catch (_: Exception) {
            }
        }
    }

    private fun restoreMedia(mediaDir: File) {
        val cr = reactContext.contentResolver
        val imgDir = File(mediaDir, "images")
        if (imgDir.exists()) {
            imgDir.listFiles()?.filter { it.isFile }?.forEach { file ->
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, file.name)
                    put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/BabyRecovery")
                }
                val uri = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                if (uri != null) {
                    cr.openOutputStream(uri)?.use { out ->
                        FileInputStream(file).use { inp -> inp.copyTo(out, 64 * 1024) }
                    }
                }
            }
        }

        val vidDir = File(mediaDir, "videos")
        if (vidDir.exists()) {
            vidDir.listFiles()?.filter { it.isFile }?.forEach { file ->
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, file.name)
                    put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_MOVIES}/BabyRecovery")
                }
                val uri = cr.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
                if (uri != null) {
                    cr.openOutputStream(uri)?.use { out ->
                        FileInputStream(file).use { inp -> inp.copyTo(out, 64 * 1024) }
                    }
                }
            }
        }
    }

    private fun restoreAudio(audioDir: File) {
        val cr = reactContext.contentResolver
        audioDir.walkTopDown().filter { it.isFile }.forEach { file ->
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, file.name)
                put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_MUSIC}/BabyRecovery")
            }
            val uri = cr.insert(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, values)
            if (uri != null) {
                cr.openOutputStream(uri)?.use { out ->
                    FileInputStream(file).use { inp -> inp.copyTo(out, 64 * 1024) }
                }
            }
        }
    }

    private fun restoreDocs(docsDir: File) {
        val outDir = File(
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
            "BabyRecovery_Restored"
        ).apply { mkdirs() }
        docsDir.listFiles()?.filter { it.isFile }?.forEach { src ->
            try {
                src.copyTo(File(outDir, src.name), overwrite = true)
            } catch (_: Exception) {
            }
        }
    }

    private fun emitProgress(
        percent: Int,
        currentFile: String,
        startTime: Long,
        processedBytes: Long,
        totalBytes: Long,
        done: Boolean = false
    ) {
        val elapsedSec = ((System.currentTimeMillis() - startTime) / 1000.0).coerceAtLeast(0.5)
        val speed = processedBytes / elapsedSec
        val eta = if (speed > 0 && !done && totalBytes > processedBytes) {
            (totalBytes - processedBytes) / speed
        } else {
            0.0
        }

        val payload = Arguments.createMap().apply {
            putString("operation", "restore")
            putInt("percent", percent.coerceIn(0, 100))
            putString("currentFile", currentFile)
            putDouble("speedBytesPerSec", speed)
            putDouble("etaSeconds", eta)
            putDouble("processedBytes", processedBytes.toDouble())
            putDouble("totalBytes", totalBytes.toDouble())
            putBoolean("done", done)
        }
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("BabyRecoveryProgress", payload)

        BackupForegroundService.update(reactContext, "BabyRecovery Restore", currentFile, percent.coerceIn(0, 100))
    }

    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) {
        if (requestCode == REQ_DEFAULT_SMS) {
            val promise = smsRolePromise ?: return
            smsRolePromise = null
            promise.resolve(SmsRestoreHelper.isDefaultSmsApp(reactContext))
        }
    }

    override fun onNewIntent(intent: Intent) {}

    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Int) {}
}