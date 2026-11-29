package com.babyrecovery.engine

import java.io.*
import java.nio.ByteBuffer
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

object CryptoEngine {

    private val MAGIC = "BRENC1".toByteArray(Charsets.UTF_8) // 6 bytes
    private const val SALT_LEN = 16
    private const val IV_LEN = 16
    private const val HMAC_LEN = 32
    private const val PBKDF2_ITERATIONS = 100_000
    private const val BUFFER_SIZE = 64 * 1024

    private fun deriveKeys(password: String, salt: ByteArray): Pair<SecretKeySpec, SecretKeySpec> {
        val spec = PBEKeySpec(password.toCharArray(), salt, PBKDF2_ITERATIONS, 512)
        val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val derived = factory.generateSecret(spec).encoded
        val encKey = SecretKeySpec(derived.copyOfRange(0, 32), "AES")
        val macKey = SecretKeySpec(derived.copyOfRange(32, 64), "HmacSHA256")
        return Pair(encKey, macKey)
    }


    fun encryptFile(
        inputFile: File,
        outputFile: File,
        password: String,
        headerManifestJson: String,
        onBytesProcessed: ((Long) -> Unit)? = null
    ) {
        val random = SecureRandom()
        val salt = ByteArray(SALT_LEN).apply { random.nextBytes(this) }
        val iv = ByteArray(IV_LEN).apply { random.nextBytes(this) }
        val (encKey, macKey) = deriveKeys(password, salt)

        val cipher = Cipher.getInstance("AES/CTR/NoPadding").apply {
            init(Cipher.ENCRYPT_MODE, encKey, IvParameterSpec(iv))
        }
        val mac = Mac.getInstance("HmacSHA256").apply {
            init(macKey)
        }

        val headerBytes = headerManifestJson.toByteArray(Charsets.UTF_8)
        val headerLenBytes = ByteBuffer.allocate(4).putInt(headerBytes.size).array()

        BufferedOutputStream(FileOutputStream(outputFile), BUFFER_SIZE).use { out ->
            fun writeAndMac(data: ByteArray, offset: Int = 0, len: Int = data.size) {
                out.write(data, offset, len)
                mac.update(data, offset, len)
            }

            writeAndMac(MAGIC)
            writeAndMac(salt)
            writeAndMac(iv)
            writeAndMac(headerLenBytes)
            writeAndMac(headerBytes)

            val buf = ByteArray(BUFFER_SIZE)
            var totalProcessed = 0L
            BufferedInputStream(FileInputStream(inputFile), BUFFER_SIZE).use { inp ->
                var read: Int
                while (inp.read(buf).also { read = it } > 0) {
                    val encrypted = cipher.update(buf, 0, read)
                    if (encrypted != null && encrypted.isNotEmpty()) {
                        writeAndMac(encrypted)
                    }
                    totalProcessed += read
                    onBytesProcessed?.invoke(totalProcessed)
                }
            }

            val finalBlock = cipher.doFinal()
            if (finalBlock != null && finalBlock.isNotEmpty()) {
                writeAndMac(finalBlock)
            }

            val tag = mac.doFinal()
            out.write(tag)
        }
    }


    fun readEncryptedHeader(inputStream: InputStream): String? {
        val dis = DataInputStream(BufferedInputStream(inputStream))
        val magic = ByteArray(MAGIC.size)
        if (dis.read(magic) != MAGIC.size || !magic.contentEquals(MAGIC)) {
            return null
        }
        val skipBytes = (SALT_LEN + IV_LEN).toLong()
        var skipped = 0L
        while (skipped < skipBytes) {
            val s = dis.skip(skipBytes - skipped)
            if (s <= 0) return null
            skipped += s
        }
        val headerLen = dis.readInt()
        if (headerLen <= 0 || headerLen > 5 * 1024 * 1024) return null
        val headerBytes = ByteArray(headerLen)
        dis.readFully(headerBytes)
        return String(headerBytes, Charsets.UTF_8)
    }


    fun decryptFile(
        encryptedFile: File,
        outputZipFile: File,
        password: String,
        onBytesProcessed: ((Long) -> Unit)? = null
    ) {
        val totalLength = encryptedFile.length()
        val minSize = MAGIC.size + SALT_LEN + IV_LEN + 4 + HMAC_LEN
        if (totalLength < minSize) {
            throw IOException("Invalid or corrupted encrypted backup file")
        }

        val salt = ByteArray(SALT_LEN)
        val iv = ByteArray(IV_LEN)
        val headerLen: Int
        val payloadOffset: Long
        val payloadEnd = totalLength - HMAC_LEN

        DataInputStream(BufferedInputStream(FileInputStream(encryptedFile))).use { dis ->
            val magic = ByteArray(MAGIC.size)
            dis.readFully(magic)
            if (!magic.contentEquals(MAGIC)) {
                throw IOException("Not a BabyRecovery encrypted file")
            }
            dis.readFully(salt)
            dis.readFully(iv)
            headerLen = dis.readInt()
            payloadOffset = (MAGIC.size + SALT_LEN + IV_LEN + 4 + headerLen).toLong()
        }

        val (encKey, macKey) = deriveKeys(password, salt)

        val mac = Mac.getInstance("HmacSHA256").apply { init(macKey) }
        val expectedTag = ByteArray(HMAC_LEN)
        BufferedInputStream(FileInputStream(encryptedFile), BUFFER_SIZE).use { inp ->
            val buf = ByteArray(BUFFER_SIZE)
            var remaining = payloadEnd
            while (remaining > 0) {
                val toRead = minOf(buf.size.toLong(), remaining).toInt()
                val read = inp.read(buf, 0, toRead)
                if (read <= 0) throw EOFException("Unexpected end of file")
                mac.update(buf, 0, read)
                remaining -= read
            }
            var tagRead = 0
            while (tagRead < HMAC_LEN) {
                val r = inp.read(expectedTag, tagRead, HMAC_LEN - tagRead)
                if (r <= 0) throw EOFException("Missing authentication tag")
                tagRead += r
            }
        }

        val computedTag = mac.doFinal()
        if (!MessageDigest.isEqual(computedTag, expectedTag)) {
            throw SecurityException("WRONG_PASSWORD: Invalid password or corrupted backup file")
        }

        val cipher = Cipher.getInstance("AES/CTR/NoPadding").apply {
            init(Cipher.DECRYPT_MODE, encKey, IvParameterSpec(iv))
        }

        BufferedInputStream(FileInputStream(encryptedFile), BUFFER_SIZE).use { inp ->
            var skipped = 0L
            while (skipped < payloadOffset) {
                val s = inp.skip(payloadOffset - skipped)
                if (s <= 0) throw EOFException("Failed to seek payload")
                skipped += s
            }

            BufferedOutputStream(FileOutputStream(outputZipFile), BUFFER_SIZE).use { out ->
                val buf = ByteArray(BUFFER_SIZE)
                var remaining = payloadEnd - payloadOffset
                var totalProcessed = 0L
                while (remaining > 0) {
                    val toRead = minOf(buf.size.toLong(), remaining).toInt()
                    val read = inp.read(buf, 0, toRead)
                    if (read <= 0) break
                    val plain = cipher.update(buf, 0, read)
                    if (plain != null && plain.isNotEmpty()) {
                        out.write(plain)
                    }
                    remaining -= read
                    totalProcessed += read
                    onBytesProcessed?.invoke(totalProcessed)
                }
                val finalBlock = cipher.doFinal()
                if (finalBlock != null && finalBlock.isNotEmpty()) {
                    out.write(finalBlock)
                }
            }
        }
    }

    fun sha256OfFile(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val buf = ByteArray(BUFFER_SIZE)
        BufferedInputStream(FileInputStream(file), BUFFER_SIZE).use { inp ->
            var len: Int
            while (inp.read(buf).also { len = it } > 0) {
                digest.update(buf, 0, len)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }
}