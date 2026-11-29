package com.babyrecovery.engine

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.os.storage.StorageManager
import android.provider.CallLog
import android.provider.ContactsContract
import android.provider.MediaStore
import android.provider.Settings
import android.provider.Telephony
import com.facebook.react.bridge.*
import java.io.File

class StorageModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), ActivityEventListener {

    private var pickerPromise: Promise? = null

    companion object {
        private const val REQ_PICK_TREE = 4101
        private const val REQ_PICK_FILE = 4102
    }

    init {
        reactContext.addActivityEventListener(this)
    }

    override fun getName(): String = "StorageModule"

    @ReactMethod
    fun hasAllFilesAccess(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            promise.resolve(Environment.isExternalStorageManager())
        } else {
            promise.resolve(true)
        }
    }

    @ReactMethod
    fun requestAllFilesAccess(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
                    data = Uri.parse("package:${reactContext.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
                promise.resolve(true)
            } catch (_: Exception) {
                val intent = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
                promise.resolve(true)
            }
        } else {
            promise.resolve(true)
        }
    }

    @ReactMethod
    fun getConnectedVolumes(promise: Promise) {
        try {
            val result = Arguments.createArray()
            val sm = reactContext.getSystemService(Context.STORAGE_SERVICE) as StorageManager
            val volumes = sm.storageVolumes

            var usbIndex = 1
            var sdIndex = 1

            for (vol in volumes) {
                if (vol.state != Environment.MEDIA_MOUNTED) continue

                val dir: File? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    vol.directory
                } else {
                    try {
                        val method = vol.javaClass.getMethod("getPath")
                        val p = method.invoke(vol) as? String
                        if (p != null) File(p) else null
                    } catch (_: Exception) {
                        null
                    }
                }

                if (dir == null || !dir.exists()) continue

                val stat = try {
                    StatFs(dir.absolutePath)
                } catch (_: Exception) {
                    continue
                }

                val desc = vol.getDescription(reactContext) ?: dir.name
                val lower = "${desc.lowercase()} ${dir.absolutePath.lowercase()}"

                val type = when {
                    vol.isPrimary || !vol.isRemovable -> "internal"
                    lower.contains("usb") || lower.contains("otg") || lower.contains("disk") -> "usb"
                    else -> "sdcard"
                }

                val id = when (type) {
                    "internal" -> "internal_0"
                    "sdcard" -> "sdcard_${sdIndex++}"
                    else -> "usb_${usbIndex++}"
                }

                val defaultBackupPath = if (type == "internal") {
                    File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
                        "BabyRecovery"
                    ).absolutePath
                } else {
                    File(dir, "BabyRecovery").absolutePath
                }

                val map = Arguments.createMap().apply {
                    putString("id", id)
                    putString("name", desc)
                    putString("type", type)
                    putString("path", defaultBackupPath)
                    putDouble("freeBytes", stat.availableBytes.toDouble())
                    putDouble("totalBytes", stat.totalBytes.toDouble())
                    putString("fileSystem", if (type == "internal") "Internal" else "External")
                    putBoolean("isRemovable", vol.isRemovable)
                }
                result.pushMap(map)
            }

            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("STORAGE_ERROR", e.message, e)
        }
    }


    @ReactMethod
    fun checkFreeSpace(targetPath: String?, requiredBytes: Double, promise: Promise) {
        try {
            val dir = if (!targetPath.isNullOrBlank() && !targetPath.startsWith("content://")) {
                val f = File(targetPath)
                if (f.exists()) f else Environment.getExternalStorageDirectory()
            } else {
                Environment.getExternalStorageDirectory()
            }

            val stat = StatFs(dir.absolutePath)
            val available = stat.availableBytes
            val requiredWithBuffer = (requiredBytes * 1.15).toLong()

            val res = Arguments.createMap().apply {
                putDouble("availableBytes", available.toDouble())
                putDouble("requiredWithBuffer", requiredWithBuffer.toDouble())
                putBoolean("hasEnough", available >= requiredWithBuffer)
            }
            promise.resolve(res)
        } catch (e: Exception) {
            promise.reject("SPACE_CHECK_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun scanCategoryCounts(promise: Promise) {
        try {
            val cr = reactContext.contentResolver
            val map = Arguments.createMap()

            val contactsCount = queryCount(cr, ContactsContract.Contacts.CONTENT_URI)
            val smsCount = queryCount(cr, Telephony.Sms.CONTENT_URI)
            val callsCount = queryCount(cr, CallLog.Calls.CONTENT_URI)

            val pm = reactContext.packageManager
            val apps = pm.getInstalledApplications(0).filter {
                (it.flags and ApplicationInfo.FLAG_SYSTEM) == 0
            }
            var appsBytes = 0L
            for (app in apps) {
                val base = File(app.sourceDir)
                if (base.exists()) appsBytes += base.length()
                app.splitSourceDirs?.forEach { splitPath ->
                    val sf = File(splitPath)
                    if (sf.exists()) appsBytes += sf.length()
                }
            }

            val (imgCount, imgBytes) = queryMediaStat(cr, MediaStore.Images.Media.EXTERNAL_CONTENT_URI)
            val (vidCount, vidBytes) = queryMediaStat(cr, MediaStore.Video.Media.EXTERNAL_CONTENT_URI)
            val (audCount, audBytes) = scanAudioAndRecordingsStat(cr)
            val (docCount, docBytes) = scanDocsStat()

            map.putMap("contacts", statMap(contactsCount, contactsCount * 2048L))
            map.putMap("sms", statMap(smsCount, smsCount * 512L))
            map.putMap("calls", statMap(callsCount, callsCount * 256L))
            map.putMap("apps", statMap(apps.size, appsBytes))
            map.putMap("media", statMap(imgCount + vidCount, imgBytes + vidBytes))
            map.putMap("audio", statMap(audCount, audBytes))
            map.putMap("docs", statMap(docCount, docBytes))

            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("SCAN_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getDeltaIndexCount(promise: Promise) {
        try {
            val engine = DeltaIndexEngine(reactContext)
            promise.resolve(engine.trackedCount())
        } catch (e: Exception) {
            promise.reject("DELTA_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun clearDeltaIndex(promise: Promise) {
        try {
            val engine = DeltaIndexEngine(reactContext)
            engine.clear()
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("DELTA_ERROR", e.message, e)
        }
    }

    private fun queryCount(cr: android.content.ContentResolver, uri: Uri): Int {
        return try {
            cr.query(uri, arrayOf("_id"), null, null, null)?.use { it.count } ?: 0
        } catch (_: SecurityException) {
            0
        }
    }

    private fun queryMediaStat(cr: android.content.ContentResolver, uri: Uri): Pair<Int, Long> {
        var count = 0
        var total = 0L
        return try {
            cr.query(uri, arrayOf(MediaStore.MediaColumns.SIZE), null, null, null)?.use { c ->
                while (c.moveToNext()) {
                    count++
                    total += c.getLong(0)
                }
            }
            Pair(count, total)
        } catch (_: SecurityException) {
            Pair(0, 0L)
        }
    }

    private fun scanAudioAndRecordingsStat(cr: android.content.ContentResolver): Pair<Int, Long> {
        var (count, total) = queryMediaStat(cr, MediaStore.Audio.Media.EXTERNAL_CONTENT_URI)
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
            }.forEach { f ->
                count++
                total += f.length()
            }
        }
        return Pair(count, total)
    }

    private fun scanDocsStat(): Pair<Int, Long> {
        val allowed = setOf("pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv")
        val dirs = listOf(
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
            Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        )
        var count = 0
        var total = 0L
        for (dir in dirs) {
            if (!dir.exists()) continue
            dir.walkTopDown().maxDepth(3).filter {
                it.isFile && !it.absolutePath.contains("BabyRecovery") &&
                    allowed.contains(it.extension.lowercase())
            }.forEach { f ->
                count++
                total += f.length()
            }
        }
        return Pair(count, total)
    }

    private fun statMap(count: Int, bytes: Long): WritableMap = Arguments.createMap().apply {
        putInt("count", count)
        putDouble("sizeBytes", bytes.toDouble())
    }

    @ReactMethod
    fun pickDirectory(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "Activity not available")
            return
        }
        pickerPromise = promise
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
            )
        }
        activity.startActivityForResult(intent, REQ_PICK_TREE)
    }

    @ReactMethod
    fun pickBackupFile(promise: Promise) {
        val activity = reactContext.currentActivity
        if (activity == null) {
            promise.reject("NO_ACTIVITY", "Activity not available")
            return
        }
        pickerPromise = promise
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
        }
        activity.startActivityForResult(intent, REQ_PICK_FILE)
    }

    override fun onActivityResult(
        activity: Activity,
        requestCode: Int,
        resultCode: Int,
        data: Intent?
    ) {
        val promise = pickerPromise ?: return
        pickerPromise = null

        if (resultCode != Activity.RESULT_OK || data?.data == null) {
            promise.reject("CANCELLED", "User cancelled picker")
            return
        }

        val uri = data.data!!
        if (requestCode == REQ_PICK_TREE) {
            try {
                val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                reactContext.contentResolver.takePersistableUriPermission(uri, flags)
            } catch (_: Exception) {
            }
            promise.resolve(uri.toString())
        } else if (requestCode == REQ_PICK_FILE) {
            promise.resolve(uri.toString())
        }
    }

    override fun onNewIntent(intent: Intent) {}
}