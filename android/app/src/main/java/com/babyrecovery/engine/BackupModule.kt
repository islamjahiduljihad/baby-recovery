package com.babyrecovery.engine

import android.content.ContentUris
import android.content.pm.ApplicationInfo
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.provider.CallLog
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Telephony
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONArray
import org.json.JSONObject
import java.io.*
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class BackupModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val executor = Executors.newSingleThreadExecutor()
    private val cancelled = AtomicBoolean(false)

    override fun getName(): String = "BackupModule"

    @ReactMethod
    fun cancelBackup() {
        cancelled.set(true)
    }

    @ReactMethod
    fun startBackup(options: ReadableMap, promise: Promise) {
        cancelled.set(false)
        executor.execute {
            BackupForegroundService.start(
                reactContext,
                "BabyRecovery Backup",
                "Preparing backup..."
            )
            val timestamp = System.currentTimeMillis()
            val backupName = "BabyRecovery_${Build.MODEL.replace(" ", "_")}_$timestamp"
            val stagingDir = File(reactContext.cacheDir, backupName).apply { mkdirs() }
            val tempZip = File(reactContext.cacheDir, "$backupName.zip")
            val tempEnc = File(reactContext.cacheDir, "$backupName.brbak")

            try {
                val categoriesArr = options.getArray("categories")
                val selected = mutableSetOf<String>()
                if (categoriesArr != null) {
                    for (i in 0 until categoriesArr.size()) {
                        categoriesArr.getString(i)?.let { selected.add(it) }
                    }
                }

                val mode = options.getString("mode") ?: "smart_zip"
                val target = options.getString("target") ?: "internal"
                val treeUriStr = if (options.hasKey("treeUri")) options.getString("treeUri") else null
                val password = if (options.hasKey("password")) options.getString("password") ?: "" else ""
                val incremental = if (options.hasKey("incremental")) options.getBoolean("incremental") else false
                val estimatedBytes = if (options.hasKey("estimatedBytes")) options.getDouble("estimatedBytes").toLong() else 0L
                val isEncrypted = password.isNotBlank()

                if (estimatedBytes > 0) {
                    val cacheFree = StatFs(reactContext.cacheDir.absolutePath).availableBytes
                    val needed = (estimatedBytes * 1.15).toLong()
                    if (cacheFree < needed) {
                        promise.reject(
                            "INSUFFICIENT_SPACE",
                            "Not enough free space on device. Need at least ${needed / (1024 * 1024)} MB."
                        )
                        return@execute
                    }
                }

                val deltaEngine = DeltaIndexEngine(reactContext)
                val catStats = JSONObject()
                val startTime = System.currentTimeMillis()
                var skippedDeltaFiles = 0
                var collectedBytes = 0L

                fun reportCollect(pct: Int, fileName: String) {
                    emitProgress(pct, fileName, startTime, collectedBytes, estimatedBytes.coerceAtLeast(collectedBytes.coerceAtLeast(1L)))
                }

                if (selected.contains("contacts") && !cancelled.get()) {
                    reportCollect(5, "contacts.json")
                    val (count, bytes) = exportContacts(File(stagingDir, "contacts.json"))
                    collectedBytes += bytes
                    catStats.put("contacts", JSONObject().put("count", count).put("sizeBytes", bytes))
                }

                if (selected.contains("sms") && !cancelled.get()) {
                    reportCollect(12, "sms.json")
                    val (count, bytes) = exportSms(File(stagingDir, "sms.json"))
                    collectedBytes += bytes
                    catStats.put("sms", JSONObject().put("count", count).put("sizeBytes", bytes))
                }

                if (selected.contains("calls") && !cancelled.get()) {
                    reportCollect(18, "calls.json")
                    val (count, bytes) = exportCallLogs(File(stagingDir, "calls.json"))
                    collectedBytes += bytes
                    catStats.put("calls", JSONObject().put("count", count).put("sizeBytes", bytes))
                }

                if (selected.contains("apps") && !cancelled.get()) {
                    reportCollect(25, "Extracting APKs & Split APKs...")
                    val (count, bytes) = exportApks(File(stagingDir, "apks")) { pkg, added ->
                        collectedBytes += added
                        reportCollect(32, "$pkg.apks")
                    }
                    catStats.put("apps", JSONObject().put("count", count).put("sizeBytes", bytes))
                }

                if (selected.contains("media") && !cancelled.get()) {
                    reportCollect(38, "Scanning media...")
                    val (count, bytes, skipped) = exportMedia(
                        File(stagingDir, "media"), incremental, deltaEngine
                    ) { name, added ->
                        collectedBytes += added
                        reportCollect(48, name)
                    }
                    skippedDeltaFiles += skipped
                    catStats.put("media", JSONObject().put("count", count).put("sizeBytes", bytes))
                }

                if (selected.contains("audio") && !cancelled.get()) {
                    reportCollect(52, "Exporting audio & call recordings...")
                    val (count, bytes, skipped) = exportAudioAndRecordings(
                        File(stagingDir, "audio"), incremental, deltaEngine
                    ) { name, added ->
                        collectedBytes += added
                        reportCollect(58, name)
                    }
                    skippedDeltaFiles += skipped
                    catStats.put("audio", JSONObject().put("count", count).put("sizeBytes", bytes))
                }

                if (selected.contains("docs") && !cancelled.get()) {
                    reportCollect(60, "Exporting documents...")
                    val (count, bytes, skipped) = exportDocs(
                        File(stagingDir, "docs"), incremental, deltaEngine
                    ) { name, added ->
                        collectedBytes += added
                        reportCollect(64, name)
                    }
                    skippedDeltaFiles += skipped
                    catStats.put("docs", JSONObject().put("count", count).put("sizeBytes", bytes))
                }

                if (cancelled.get()) {
                    promise.reject("CANCELLED", "Backup cancelled")
                    return@execute
                }

                val totalBytes = folderSize(stagingDir).coerceAtLeast(1L)
                val manifest = JSONObject().apply {
                    put("id", "br_$timestamp")
                    put("appVersion", "1.0.0")
                    put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}")
                    put("androidVersion", "Android ${Build.VERSION.RELEASE}")
                    put("createdAt", timestamp)
                    put("mode", mode)
                    put("target", target)
                    put("encrypted", isEncrypted)
                    put("incremental", incremental)
                    put("skippedFiles", skippedDeltaFiles)
                    put("totalSizeBytes", totalBytes)
                    put("categories", catStats)
                }

                val manifestFile = File(stagingDir, "manifest.json")
                manifestFile.writeText(manifest.toString(2))

                val finalPath: String
                val sha256: String

                if (mode == "raw" && !isEncrypted) {
                    if (!treeUriStr.isNullOrEmpty()) {
                        val uri = SplitArchiveEngine.copyRawFolderToSafTree(
                            reactContext,
                            Uri.parse(treeUriStr),
                            stagingDir,
                            backupName,
                            cancelled
                        ) { copied, total, name ->
                            val pct = 65 + ((copied * 33) / total).toInt().coerceIn(0, 33)
                            emitProgress(pct, name, startTime, copied, total)
                        }
                        sha256 = CryptoEngine.sha256OfFile(manifestFile)
                        finalPath = uri.toString()
                    } else {
                        val outRoot = File(
                            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
                            "BabyRecovery/$backupName"
                        ).apply { mkdirs() }
                        stagingDir.copyRecursively(outRoot, overwrite = true)
                        sha256 = CryptoEngine.sha256OfFile(File(outRoot, "manifest.json"))
                        finalPath = outRoot.absolutePath
                    }
                } else {
                    SplitArchiveEngine.zipFolderWithProgress(
                        stagingDir,
                        tempZip,
                        smartMode = (mode != "max_zip"),
                        cancelled = cancelled
                    ) { processed, total, name ->
                        val range = if (isEncrypted) 18 else 25
                        val pct = 65 + ((processed * range) / total).toInt().coerceIn(0, range)
                        emitProgress(pct, name, startTime, processed, total)
                    }

                    if (cancelled.get()) {
                        promise.reject("CANCELLED", "Backup cancelled")
                        return@execute
                    }

                    val archiveToWrite: File
                    val outFileName: String
                    val mimeType: String

                    if (isEncrypted) {
                        val zipLen = tempZip.length().coerceAtLeast(1L)
                        CryptoEngine.encryptFile(
                            tempZip,
                            tempEnc,
                            password,
                            manifest.toString()
                        ) { processed ->
                            val pct = 83 + ((processed * 10) / zipLen).toInt().coerceIn(0, 10)
                            emitProgress(pct, "AES-256 Encrypting...", startTime, processed, zipLen)
                        }
                        archiveToWrite = tempEnc
                        outFileName = "$backupName.brbak"
                        mimeType = "application/octet-stream"
                    } else {
                        archiveToWrite = tempZip
                        outFileName = "$backupName.zip"
                        mimeType = "application/zip"
                    }

                    sha256 = CryptoEngine.sha256OfFile(archiveToWrite)

                    if (!treeUriStr.isNullOrEmpty()) {
                        val uri = SplitArchiveEngine.writeMaybeSplitToSaf(
                            reactContext,
                            Uri.parse(treeUriStr),
                            archiveToWrite,
                            outFileName,
                            mimeType
                        ) { written, total, name ->
                            val pct = 93 + ((written * 6) / total.coerceAtLeast(1L)).toInt().coerceIn(0, 6)
                            emitProgress(pct, "Saving $name", startTime, written, total)
                        }
                        finalPath = uri.toString()
                    } else {
                        val outDir = File(
                            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
                            "BabyRecovery"
                        )
                        val writtenParts = SplitArchiveEngine.writeMaybeSplitLocal(
                            archiveToWrite,
                            outDir,
                            outFileName
                        ) { written, total, name ->
                            val pct = 93 + ((written * 6) / total.coerceAtLeast(1L)).toInt().coerceIn(0, 6)
                            emitProgress(pct, "Saving $name", startTime, written, total)
                        }
                        finalPath = writtenParts.first().absolutePath
                    }
                }

                deltaEngine.save()
                manifest.put("checksumSha256", sha256)
                manifest.put("filePath", finalPath)

                emitProgress(100, "Done", startTime, totalBytes, totalBytes, done = true)
                promise.resolve(manifest.toString())
            } catch (e: Exception) {
                promise.reject("BACKUP_ERROR", e.message, e)
            } finally {
                stagingDir.deleteRecursively()
                if (tempZip.exists()) tempZip.delete()
                if (tempEnc.exists()) tempEnc.delete()
                BackupForegroundService.stop(reactContext)
            }
        }
    }

    private fun exportContacts(outFile: File): Pair<Int, Long> {
        val arr = JSONArray()
        val cr = reactContext.contentResolver
        try {
            cr.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                arrayOf(
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                ),
                null, null, null
            )?.use { c ->
                while (c.moveToNext()) {
                    arr.put(
                        JSONObject().apply {
                            put("name", c.getString(0) ?: "")
                            put("number", c.getString(1) ?: "")
                        }
                    )
                }
            }
        } catch (_: SecurityException) {
        }
        outFile.writeText(arr.toString())
        return Pair(arr.length(), outFile.length())
    }

    private fun exportSms(outFile: File): Pair<Int, Long> {
        val arr = JSONArray()
        val cr = reactContext.contentResolver
        try {
            cr.query(
                Telephony.Sms.CONTENT_URI,
                arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE, Telephony.Sms.TYPE),
                null, null, null
            )?.use { c ->
                while (c.moveToNext()) {
                    arr.put(
                        JSONObject().apply {
                            put("address", c.getString(0) ?: "")
                            put("body", c.getString(1) ?: "")
                            put("date", c.getLong(2))
                            put("type", c.getInt(3))
                        }
                    )
                }
            }
        } catch (_: SecurityException) {
        }
        outFile.writeText(arr.toString())
        return Pair(arr.length(), outFile.length())
    }

    private fun exportCallLogs(outFile: File): Pair<Int, Long> {
        val arr = JSONArray()
        val cr = reactContext.contentResolver
        try {
            cr.query(
                CallLog.Calls.CONTENT_URI,
                arrayOf(
                    CallLog.Calls.NUMBER,
                    CallLog.Calls.CACHED_NAME,
                    CallLog.Calls.TYPE,
                    CallLog.Calls.DATE,
                    CallLog.Calls.DURATION
                ),
                null, null, null
            )?.use { c ->
                while (c.moveToNext()) {
                    arr.put(
                        JSONObject().apply {
                            put("number", c.getString(0) ?: "")
                            put("name", c.getString(1) ?: "")
                            put("type", c.getInt(2))
                            put("date", c.getLong(3))
                            put("duration", c.getLong(4))
                        }
                    )
                }
            }
        } catch (_: SecurityException) {
        }
        outFile.writeText(arr.toString())
        return Pair(arr.length(), outFile.length())
    }

    private fun exportApks(
        outDir: File,
        onItem: (pkg: String, bytes: Long) -> Unit
    ): Pair<Int, Long> {
        outDir.mkdirs()
        val pm = reactContext.packageManager
        val userApps = pm.getInstalledApplications(0).filter {
            (it.flags and ApplicationInfo.FLAG_SYSTEM) == 0
        }
        var count = 0
        var total = 0L
        for (app in userApps) {
            if (cancelled.get()) break
            try {
                val out = ApkInstallerEngine.extractApp(app, outDir)
                if (out != null && out.exists()) {
                    val len = out.length()
                    count++
                    total += len
                    onItem(app.packageName, len)
                }
            } catch (_: Exception) {
            }
        }
        return Pair(count, total)
    }

    private fun exportMedia(
        outDir: File,
        incremental: Boolean,
        delta: DeltaIndexEngine,
        onItem: (name: String, bytes: Long) -> Unit
    ): Triple<Int, Long, Int> {
        val imgDir = File(outDir, "images").apply { mkdirs() }
        val vidDir = File(outDir, "videos").apply { mkdirs() }
        val (ic, ib, isk) = copyMediaStore(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "img", imgDir, incremental, delta, onItem)
        val (vc, vb, vsk) = copyMediaStore(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, "vid", vidDir, incremental, delta, onItem)
        return Triple(ic + vc, ib + vb, isk + vsk)
    }

    private fun exportAudioAndRecordings(
        outDir: File,
        incremental: Boolean,
        delta: DeltaIndexEngine,
        onItem: (name: String, bytes: Long) -> Unit
    ): Triple<Int, Long, Int> {
        val musicDir = File(outDir, "music").apply { mkdirs() }
        val recOutDir = File(outDir, "recordings").apply { mkdirs() }

        var (count, total, skipped) = copyMediaStore(
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, "aud", musicDir, incremental, delta, onItem
        )

        val audioExts = setOf("mp3", "m4a", "aac", "amr", "wav", "ogg", "opus", "3gp")
        val recDirs = listOf(
            File(Environment.getExternalStorageDirectory(), "Recordings"),
            File(Environment.getExternalStorageDirectory(), "Record"),
            File(Environment.getExternalStorageDirectory(), "MIUI/sound_recorder/call_rec"),
            File(Environment.getExternalStorageDirectory(), "Call")
        )

        for (dir in recDirs) {
            if (!dir.exists()) continue
            dir.walkTopDown().maxDepth(3).filter {
                it.isFile && audioExts.contains(it.extension.lowercase())
            }.forEach { src ->
                if (cancelled.get()) return Triple(count, total, skipped)
                val key = "rec:${src.absolutePath}"
                val modSec = src.lastModified() / 1000L
                if (incremental && delta.isUnchanged(key, src.length(), modSec)) {
                    skipped++
                    return@forEach
                }
                val dst = File(recOutDir, src.name)
                try {
                    src.copyTo(dst, overwrite = true)
                    delta.record(key, src.length(), modSec)
                    count++
                    total += dst.length()
                    onItem(src.name, dst.length())
                } catch (_: Exception) {
                }
            }
        }
        return Triple(count, total, skipped)
    }

    private fun copyMediaStore(
        uri: Uri,
        prefix: String,
        targetDir: File,
        incremental: Boolean,
        delta: DeltaIndexEngine,
        onItem: (name: String, bytes: Long) -> Unit
    ): Triple<Int, Long, Int> {
        val cr = reactContext.contentResolver
        var count = 0
        var total = 0L
        var skipped = 0
        try {
            cr.query(
                uri,
                arrayOf(
                    MediaStore.MediaColumns._ID,
                    MediaStore.MediaColumns.DISPLAY_NAME,
                    MediaStore.MediaColumns.SIZE,
                    MediaStore.MediaColumns.DATE_MODIFIED
                ),
                null, null, null
            )?.use { c ->
                val idCol = c.getColumnIndexOrThrow(MediaStore.MediaColumns._ID)
                val nameCol = c.getColumnIndexOrThrow(MediaStore.MediaColumns.DISPLAY_NAME)
                val sizeCol = c.getColumnIndexOrThrow(MediaStore.MediaColumns.SIZE)
                val modCol = c.getColumnIndexOrThrow(MediaStore.MediaColumns.DATE_MODIFIED)

                while (c.moveToNext() && !cancelled.get()) {
                    val id = c.getLong(idCol)
                    val name = c.getString(nameCol) ?: "file_$id"
                    val size = c.getLong(sizeCol)
                    val mod = c.getLong(modCol)
                    val key = "$prefix:$id"

                    if (incremental && delta.isUnchanged(key, size, mod)) {
                        skipped++
                        continue
                    }

                    val itemUri = ContentUris.withAppendedId(uri, id)
                    val dst = File(targetDir, "${id}_$name")
                    try {
                        cr.openInputStream(itemUri)?.use { inp ->
                            FileOutputStream(dst).use { out -> inp.copyTo(out, 64 * 1024) }
                        }
                        delta.record(key, size, mod)
                        count++
                        total += dst.length()
                        onItem(name, dst.length())
                    } catch (_: Exception) {
                    }
                }
            }
        } catch (_: SecurityException) {
        }
        return Triple(count, total, skipped)
    }

    private fun exportDocs(
        outDir: File,
        incremental: Boolean,
        delta: DeltaIndexEngine,
        onItem: (name: String, bytes: Long) -> Unit
    ): Triple<Int, Long, Int> {
        outDir.mkdirs()
        val allowed = setOf("pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv")
        val dirs = listOf(
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        )
        var count = 0
        var total = 0L
        var skipped = 0
        for (dir in dirs) {
            if (!dir.exists()) continue
            dir.walkTopDown().maxDepth(3).filter {
                it.isFile && !it.absolutePath.contains("BabyRecovery") &&
                    allowed.contains(it.extension.lowercase())
            }.forEach { src ->
                if (cancelled.get()) return Triple(count, total, skipped)
                val key = "doc:${src.absolutePath}"
                val modSec = src.lastModified() / 1000L
                if (incremental && delta.isUnchanged(key, src.length(), modSec)) {
                    skipped++
                    return@forEach
                }
                val dst = File(outDir, src.name)
                try {
                    src.copyTo(dst, overwrite = true)
                    delta.record(key, src.length(), modSec)
                    count++
                    total += dst.length()
                    onItem(src.name, dst.length())
                } catch (_: Exception) {
                }
            }
        }
        return Triple(count, total, skipped)
    }

    private fun folderSize(dir: File): Long =
        dir.walkTopDown().filter { it.isFile }.sumOf { it.length() }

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
            putString("operation", "backup")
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

        BackupForegroundService.update(reactContext, "BabyRecovery Backup", currentFile, percent.coerceIn(0, 100))
    }

    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Int) {}
}