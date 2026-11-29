package com.babyrecovery.engine

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInstaller
import android.os.Build
import java.io.*
import java.util.zip.CRC32
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream

object ApkInstallerEngine {

    private const val BUFFER_SIZE = 64 * 1024
    const val ACTION_INSTALL_STATUS = "com.babyrecovery.ACTION_INSTALL_STATUS"

    fun extractApp(app: ApplicationInfo, outDir: File): File? {
        outDir.mkdirs()
        val baseFile = File(app.sourceDir)
        if (!baseFile.exists()) return null

        val splits = app.splitSourceDirs
        if (splits.isNullOrEmpty()) {
            val dst = File(outDir, "${app.packageName}.apk")
            baseFile.copyTo(dst, overwrite = true)
            return dst
        }

        val bundleFile = File(outDir, "${app.packageName}.apks")
        val allApks = mutableListOf(baseFile)
        splits.forEach { path ->
            val f = File(path)
            if (f.exists()) allApks.add(f)
        }

        val buf = ByteArray(BUFFER_SIZE)
        ZipOutputStream(BufferedOutputStream(FileOutputStream(bundleFile), BUFFER_SIZE)).use { zos ->
            for (apk in allApks) {
                val entry = ZipEntry(apk.name).apply {
                    method = ZipEntry.STORED
                    size = apk.length()
                    crc = crc32(apk)
                }
                zos.putNextEntry(entry)
                BufferedInputStream(FileInputStream(apk), BUFFER_SIZE).use { inp ->
                    var len: Int
                    while (inp.read(buf).also { len = it } > 0) zos.write(buf, 0, len)
                }
                zos.closeEntry()
            }
        }
        return bundleFile
    }

    fun installApkOrBundle(context: Context, file: File) {
        val packageInstaller = context.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        val sessionId = packageInstaller.createSession(params)
        val session = packageInstaller.openSession(sessionId)

        try {
            val buf = ByteArray(BUFFER_SIZE)
            if (file.extension.equals("apks", ignoreCase = true)) {
                var idx = 0
                ZipInputStream(BufferedInputStream(FileInputStream(file), BUFFER_SIZE)).use { zis ->
                    var entry = zis.nextEntry
                    while (entry != null) {
                        if (!entry.isDirectory && entry.name.endsWith(".apk", true)) {
                            session.openWrite("split_${idx++}_${entry.name}", 0, -1).use { out ->
                                var len: Int
                                while (zis.read(buf).also { len = it } > 0) {
                                    out.write(buf, 0, len)
                                }
                                session.fsync(out)
                            }
                        }
                        entry = zis.nextEntry
                    }
                }
            } else {
                session.openWrite("base.apk", 0, file.length()).use { out ->
                    BufferedInputStream(FileInputStream(file), BUFFER_SIZE).use { inp ->
                        var len: Int
                        while (inp.read(buf).also { len = it } > 0) {
                            out.write(buf, 0, len)
                        }
                    }
                    session.fsync(out)
                }
            }

            val callbackIntent = Intent(context, ApkInstallReceiver::class.java).apply {
                action = ACTION_INSTALL_STATUS
            }
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE
            } else {
                PendingIntent.FLAG_UPDATE_CURRENT
            }
            val pendingIntent = PendingIntent.getBroadcast(context, sessionId, callbackIntent, flags)
            session.commit(pendingIntent.intentSender)
        } catch (e: Exception) {
            session.abandon()
            throw e
        } finally {
            session.close()
        }
    }

    private fun crc32(file: File): Long {
        val crc = CRC32()
        val buf = ByteArray(BUFFER_SIZE)
        BufferedInputStream(FileInputStream(file), BUFFER_SIZE).use { inp ->
            var len: Int
            while (inp.read(buf).also { len = it } > 0) crc.update(buf, 0, len)
        }
        return crc.value
    }
}

class ApkInstallReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, -1)
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            val confirmIntent: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
            } else {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(Intent.EXTRA_INTENT)
            }
            confirmIntent?.let {
                it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(it)
            }
        }
    }
}