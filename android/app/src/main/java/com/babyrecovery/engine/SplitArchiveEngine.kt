package com.babyrecovery.engine

import android.content.Context
import android.net.Uri
import android.provider.DocumentsContract
import java.io.*
import java.util.concurrent.atomic.AtomicBoolean
import java.util.zip.CRC32
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

object SplitArchiveEngine {

    const val FAT32_CHUNK_BYTES = 3_500_000_000L
    private const val BUFFER_SIZE = 64 * 1024

    private val PRE_COMPRESSED_EXT = setOf(
        "apk", "apks", "jpg", "jpeg", "png", "webp", "heic",
        "mp4", "mkv", "mov", "mp3", "m4a", "aac", "ogg", "zip", "pdf"
    )


    fun zipFolderWithProgress(
        srcDir: File,
        outZip: File,
        smartMode: Boolean,
        cancelled: AtomicBoolean,
        onProgress: (processedBytes: Long, totalBytes: Long, currentFile: String) -> Unit
    ) {
        val allFiles = srcDir.walkTopDown().filter { it.isFile }.toList()
        val totalBytes = allFiles.sumOf { it.length() }.coerceAtLeast(1L)
        var processedBytes = 0L
        var lastEmitMs = 0L
        val buffer = ByteArray(BUFFER_SIZE)

        ZipOutputStream(BufferedOutputStream(FileOutputStream(outZip), BUFFER_SIZE)).use { zos ->
            for (file in allFiles) {
                if (cancelled.get()) break
                val relPath = file.relativeTo(srcDir).path.replace("\\", "/")
                val entry = ZipEntry(relPath)

                val ext = file.extension.lowercase()
                if (smartMode && PRE_COMPRESSED_EXT.contains(ext)) {
                    entry.method = ZipEntry.STORED
                    entry.size = file.length()
                    entry.crc = computeCrc32(file)
                } else {
                    entry.method = ZipEntry.DEFLATED
                }

                zos.putNextEntry(entry)
                BufferedInputStream(FileInputStream(file), BUFFER_SIZE).use { fis ->
                    var len: Int
                    while (fis.read(buffer).also { len = it } > 0) {
                        if (cancelled.get()) break
                        zos.write(buffer, 0, len)
                        processedBytes += len

                        val now = System.currentTimeMillis()
                        if (now - lastEmitMs >= 150) {
                            lastEmitMs = now
                            onProgress(processedBytes, totalBytes, file.name)
                        }
                    }
                }
                zos.closeEntry()
            }
        }
        onProgress(totalBytes, totalBytes, outZip.name)
    }


    fun writeMaybeSplitLocal(
        srcFile: File,
        destDir: File,
        baseFileName: String,
        onProgress: ((Long, Long, String) -> Unit)? = null
    ): List<File> {
        destDir.mkdirs()
        val totalSize = srcFile.length()
        if (totalSize <= FAT32_CHUNK_BYTES) {
            val out = File(destDir, baseFileName)
            copyFileWithProgress(srcFile, out, totalSize, onProgress)
            return listOf(out)
        }

        val parts = mutableListOf<File>()
        val buf = ByteArray(BUFFER_SIZE)
        var totalWritten = 0L
        var partNum = 1

        BufferedInputStream(FileInputStream(srcFile), BUFFER_SIZE).use { inp ->
            while (totalWritten < totalSize) {
                val partName = "%s.part%03d".format(baseFileName, partNum)
                val partFile = File(destDir, partName)
                var partWritten = 0L

                BufferedOutputStream(FileOutputStream(partFile), BUFFER_SIZE).use { out ->
                    while (partWritten < FAT32_CHUNK_BYTES && totalWritten < totalSize) {
                        val toRead = minOf(buf.size.toLong(), FAT32_CHUNK_BYTES - partWritten).toInt()
                        val read = inp.read(buf, 0, toRead)
                        if (read <= 0) break
                        out.write(buf, 0, read)
                        partWritten += read
                        totalWritten += read
                        onProgress?.invoke(totalWritten, totalSize, partName)
                    }
                }
                parts.add(partFile)
                partNum++
            }
        }
        return parts
    }


    fun writeMaybeSplitToSaf(
        context: Context,
        treeUri: Uri,
        srcFile: File,
        baseFileName: String,
        mimeType: String,
        onProgress: ((Long, Long, String) -> Unit)? = null
    ): Uri {
        val cr = context.contentResolver
        val docId = DocumentsContract.getTreeDocumentId(treeUri)
        val parentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
        val totalSize = srcFile.length()
        val buf = ByteArray(BUFFER_SIZE)

        if (totalSize <= FAT32_CHUNK_BYTES) {
            val created = DocumentsContract.createDocument(cr, parentUri, mimeType, baseFileName)
                ?: throw IOException("Failed to create file on external drive")
            var written = 0L
            cr.openOutputStream(created)?.use { out ->
                BufferedInputStream(FileInputStream(srcFile), BUFFER_SIZE).use { inp ->
                    var len: Int
                    while (inp.read(buf).also { len = it } > 0) {
                        out.write(buf, 0, len)
                        written += len
                        onProgress?.invoke(written, totalSize, baseFileName)
                    }
                }
            }
            return created
        }

        var firstPartUri: Uri? = null
        var totalWritten = 0L
        var partNum = 1

        BufferedInputStream(FileInputStream(srcFile), BUFFER_SIZE).use { inp ->
            while (totalWritten < totalSize) {
                val partName = "%s.part%03d".format(baseFileName, partNum)
                val partUri = DocumentsContract.createDocument(
                    cr, parentUri, "application/octet-stream", partName
                ) ?: throw IOException("Failed to create split part $partName")
                if (firstPartUri == null) firstPartUri = partUri

                var partWritten = 0L
                cr.openOutputStream(partUri)?.use { out ->
                    while (partWritten < FAT32_CHUNK_BYTES && totalWritten < totalSize) {
                        val toRead = minOf(buf.size.toLong(), FAT32_CHUNK_BYTES - partWritten).toInt()
                        val read = inp.read(buf, 0, toRead)
                        if (read <= 0) break
                        out.write(buf, 0, read)
                        partWritten += read
                        totalWritten += read
                        onProgress?.invoke(totalWritten, totalSize, partName)
                    }
                }
                partNum++
            }
        }
        return firstPartUri ?: throw IOException("No split parts written")
    }


    fun reassembleLocalPartsIfNeeded(firstFile: File, tempMerged: File): File {
        val name = firstFile.name
        if (!name.matches(Regex(".*\\.part\\d{3}$"))) {
            return firstFile
        }
        val basePrefix = name.substringBeforeLast(".part")
        val parent = firstFile.parentFile ?: return firstFile
        val partFiles = parent.listFiles()
            ?.filter { it.isFile && it.name.startsWith("$basePrefix.part") }
            ?.sortedBy { it.name }
            ?: return firstFile

        val buf = ByteArray(BUFFER_SIZE)
        BufferedOutputStream(FileOutputStream(tempMerged), BUFFER_SIZE).use { out ->
            for (part in partFiles) {
                BufferedInputStream(FileInputStream(part), BUFFER_SIZE).use { inp ->
                    var len: Int
                    while (inp.read(buf).also { len = it } > 0) {
                        out.write(buf, 0, len)
                    }
                }
            }
        }
        return tempMerged
    }


    fun copyRawFolderToSafTree(
        context: Context,
        treeUri: Uri,
        srcDir: File,
        folderName: String,
        cancelled: AtomicBoolean,
        onProgress: (Long, Long, String) -> Unit
    ): Uri {
        val cr = context.contentResolver
        val rootDocId = DocumentsContract.getTreeDocumentId(treeUri)
        val rootParentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, rootDocId)

        val backupFolderUri = DocumentsContract.createDocument(
            cr, rootParentUri, DocumentsContract.Document.MIME_TYPE_DIR, folderName
        ) ?: throw IOException("Cannot create Raw folder on external drive")

        val totalBytes = srcDir.walkTopDown().filter { it.isFile }.sumOf { it.length() }.coerceAtLeast(1L)
        var copiedBytes = 0L
        val buf = ByteArray(BUFFER_SIZE)

        fun copyDir(localDir: File, remoteDirUri: Uri) {
            localDir.listFiles()?.forEach { child ->
                if (cancelled.get()) return
                if (child.isDirectory) {
                    val subUri = DocumentsContract.createDocument(
                        cr, remoteDirUri, DocumentsContract.Document.MIME_TYPE_DIR, child.name
                    ) ?: return@forEach
                    copyDir(child, subUri)
                } else {
                    val fileUri = DocumentsContract.createDocument(
                        cr, remoteDirUri, "application/octet-stream", child.name
                    ) ?: return@forEach
                    cr.openOutputStream(fileUri)?.use { out ->
                        BufferedInputStream(FileInputStream(child), BUFFER_SIZE).use { inp ->
                            var len: Int
                            while (inp.read(buf).also { len = it } > 0) {
                                if (cancelled.get()) return
                                out.write(buf, 0, len)
                                copiedBytes += len
                                onProgress(copiedBytes, totalBytes, child.name)
                            }
                        }
                    }
                }
            }
        }

        copyDir(srcDir, backupFolderUri)
        return backupFolderUri
    }

    private fun copyFileWithProgress(
        src: File,
        dst: File,
        totalSize: Long,
        onProgress: ((Long, Long, String) -> Unit)?
    ) {
        val buf = ByteArray(BUFFER_SIZE)
        var written = 0L
        BufferedInputStream(FileInputStream(src), BUFFER_SIZE).use { inp ->
            BufferedOutputStream(FileOutputStream(dst), BUFFER_SIZE).use { out ->
                var len: Int
                while (inp.read(buf).also { len = it } > 0) {
                    out.write(buf, 0, len)
                    written += len
                    onProgress?.invoke(written, totalSize, dst.name)
                }
            }
        }
    }

    private fun computeCrc32(file: File): Long {
        val crc = CRC32()
        val buf = ByteArray(BUFFER_SIZE)
        BufferedInputStream(FileInputStream(file), BUFFER_SIZE).use { fis ->
            var len: Int
            while (fis.read(buf).also { len = it } > 0) crc.update(buf, 0, len)
        }
        return crc.value
    }
}