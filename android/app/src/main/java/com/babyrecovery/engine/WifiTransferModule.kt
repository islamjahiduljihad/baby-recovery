package com.babyrecovery.engine

import android.net.Uri
import android.os.Build
import android.os.Environment
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject
import java.io.*
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URL
import java.security.SecureRandom
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class WifiTransferModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val serverExecutor = Executors.newSingleThreadExecutor()
    private val clientExecutor = Executors.newSingleThreadExecutor()

    private var serverSocket: ServerSocket? = null
    private val hosting = AtomicBoolean(false)
    private val downloadCancelled = AtomicBoolean(false)

    override fun getName(): String = "WifiTransferModule"


    @ReactMethod
    fun startHosting(pathOrUri: String, promise: Promise) {
        stopServerInternal()
        try {
            val fileToServe = resolveFileToServe(pathOrUri)
                ?: throw FileNotFoundException("Backup file not found or is a folder")

            val ip = findLocalIpv4Address()
                ?: throw IOException("Connect both phones to the same Wi-Fi or Hotspot first")

            val token = generateToken(6)
            val socket = ServerSocket(0)
            val port = socket.localPort
            serverSocket = socket
            hosting.set(true)

            val deviceName = "${Build.MANUFACTURER} ${Build.MODEL}"
            val fileName = fileToServe.name
            val fileSize = fileToServe.length()

            serverExecutor.execute {
                while (hosting.get() && !socket.isClosed) {
                    try {
                        val client = socket.accept()
                        handleHttpClient(client, fileToServe, token, deviceName)
                    } catch (_: Exception) {
                        if (!hosting.get()) break
                    }
                }
            }

            val qrJson = JSONObject().apply {
                put("app", "BabyRecovery")
                put("ip", ip)
                put("port", port)
                put("token", token)
                put("fileName", fileName)
                put("fileSize", fileSize)
                put("device", deviceName)
            }.toString()

            val res = Arguments.createMap().apply {
                putString("ip", ip)
                putInt("port", port)
                putString("token", token)
                putString("fileName", fileName)
                putDouble("fileSize", fileSize.toDouble())
                putString("qrPayload", qrJson)
            }
            promise.resolve(res)
        } catch (e: Exception) {
            stopServerInternal()
            promise.reject("HOST_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopHosting(promise: Promise) {
        stopServerInternal()
        promise.resolve(true)
    }

    @ReactMethod
    fun cancelDownload() {
        downloadCancelled.set(true)
    }


    @ReactMethod
    fun downloadFromPeer(qrPayloadJson: String, promise: Promise) {
        downloadCancelled.set(false)
        clientExecutor.execute {
            BackupForegroundService.start(
                reactContext,
                "BabyRecovery Wi-Fi Transfer",
                "Connecting to sender..."
            )
            try {
                val obj = JSONObject(qrPayloadJson)
                val ip = obj.getString("ip")
                val port = obj.getInt("port")
                val token = obj.getString("token")
                val fileName = obj.optString("fileName", "BabyRecovery_${System.currentTimeMillis()}.zip")

                val url = URL("http://$ip:$port/download?token=$token")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 10_000
                    readTimeout = 30_000
                    requestMethod = "GET"
                }

                if (conn.responseCode != 200) {
                    throw IOException("Sender rejected connection (HTTP ${conn.responseCode})")
                }

                val totalBytes = conn.contentLengthLong.coerceAtLeast(obj.optLong("fileSize", 1L))
                val outDir = File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS),
                    "BabyRecovery"
                ).apply { mkdirs() }
                val outFile = File(outDir, "Received_$fileName")

                val buf = ByteArray(64 * 1024)
                var downloaded = 0L
                val startTime = System.currentTimeMillis()
                var lastEmit = 0L

                BufferedInputStream(conn.inputStream, 64 * 1024).use { inp ->
                    BufferedOutputStream(FileOutputStream(outFile), 64 * 1024).use { out ->
                        var len: Int
                        while (inp.read(buf).also { len = it } > 0) {
                            if (downloadCancelled.get()) {
                                outFile.delete()
                                promise.reject("CANCELLED", "Transfer cancelled")
                                return@execute
                            }
                            out.write(buf, 0, len)
                            downloaded += len

                            val now = System.currentTimeMillis()
                            if (now - lastEmit >= 150) {
                                lastEmit = now
                                emitTransferProgress("receive", downloaded, totalBytes, startTime, fileName, false)
                            }
                        }
                    }
                }
                conn.disconnect()

                emitTransferProgress("receive", totalBytes, totalBytes, startTime, fileName, true)
                val res = Arguments.createMap().apply {
                    putString("filePath", outFile.absolutePath)
                    putString("fileName", outFile.name)
                    putDouble("fileSize", outFile.length().toDouble())
                }
                promise.resolve(res)
            } catch (e: Exception) {
                promise.reject("DOWNLOAD_ERROR", e.message, e)
            } finally {
                BackupForegroundService.stop(reactContext)
            }
        }
    }

    private fun handleHttpClient(
        client: Socket,
        file: File,
        expectedToken: String,
        deviceName: String
    ) {
        client.use { sock ->
            val reader = BufferedReader(InputStreamReader(sock.getInputStream()))
            val requestLine = reader.readLine() ?: return
            val parts = requestLine.split(" ")
            if (parts.size < 2) return
            val path = parts[1]

            var line: String?
            while (reader.readLine().also { line = it } != null && line!!.isNotEmpty()) {
                // skip headers
            }

            val out = BufferedOutputStream(sock.getOutputStream(), 64 * 1024)
            if (!path.contains("token=$expectedToken")) {
                val body = "Unauthorized"
                out.write("HTTP/1.1 403 Forbidden\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n$body".toByteArray())
                out.flush()
                return
            }

            if (path.startsWith("/info")) {
                val info = JSONObject().apply {
                    put("device", deviceName)
                    put("fileName", file.name)
                    put("fileSize", file.length())
                }.toString()
                val bytes = info.toByteArray(Charsets.UTF_8)
                out.write(
                    ("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\n\r\n")
                        .toByteArray()
                )
                out.write(bytes)
                out.flush()
                return
            }

            if (path.startsWith("/download")) {
                val totalBytes = file.length()
                val header = "HTTP/1.1 200 OK\r\n" +
                    "Content-Type: application/octet-stream\r\n" +
                    "Content-Length: $totalBytes\r\n" +
                    "Content-Disposition: attachment; filename=\"${file.name}\"\r\n" +
                    "Connection: close\r\n\r\n"
                out.write(header.toByteArray())

                val buf = ByteArray(64 * 1024)
                var sent = 0L
                val startTime = System.currentTimeMillis()
                var lastEmit = 0L

                BufferedInputStream(FileInputStream(file), 64 * 1024).use { fis ->
                    var len: Int
                    while (fis.read(buf).also { len = it } > 0 && hosting.get()) {
                        out.write(buf, 0, len)
                        sent += len
                        val now = System.currentTimeMillis()
                        if (now - lastEmit >= 150) {
                            lastEmit = now
                            emitTransferProgress("send", sent, totalBytes, startTime, file.name, false)
                        }
                    }
                }
                out.flush()
                emitTransferProgress("send", totalBytes, totalBytes, startTime, file.name, true)
            }
        }
    }

    private fun resolveFileToServe(pathOrUri: String): File? {
        if (!pathOrUri.startsWith("content://")) {
            val f = File(pathOrUri)
            return if (f.exists() && f.isFile) f else null
        }
        val uri = Uri.parse(pathOrUri)
        val temp = File(reactContext.cacheDir, "wifi_share_${System.currentTimeMillis()}.zip")
        reactContext.contentResolver.openInputStream(uri)?.use { inp ->
            FileOutputStream(temp).use { out -> inp.copyTo(out, 64 * 1024) }
        }
        return if (temp.exists() && temp.length() > 0) temp else null
    }

    private fun findLocalIpv4Address(): String? {
        var fallback: String? = null
        val interfaces = NetworkInterface.getNetworkInterfaces() ?: return null
        while (interfaces.hasMoreElements()) {
            val iface = interfaces.nextElement()
            if (!iface.isUp || iface.isLoopback) continue
            val name = iface.name.lowercase()
            val addrs = iface.inetAddresses
            while (addrs.hasMoreElements()) {
                val addr = addrs.nextElement()
                if (addr is Inet4Address && !addr.isLoopbackAddress) {
                    val ip = addr.hostAddress ?: continue
                    if (name.contains("wlan") || name.contains("ap") || name.contains("swlan")) {
                        return ip
                    }
                    if (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172.")) {
                        fallback = ip
                    }
                }
            }
        }
        return fallback
    }

    private fun generateToken(length: Int): String {
        val chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        val rnd = SecureRandom()
        return (1..length).map { chars[rnd.nextInt(chars.length)] }.joinToString("")
    }

    private fun stopServerInternal() {
        hosting.set(false)
        try {
            serverSocket?.close()
        } catch (_: Exception) {
        }
        serverSocket = null
    }

    private fun emitTransferProgress(
        role: String,
        transferred: Long,
        total: Long,
        startTime: Long,
        fileName: String,
        done: Boolean
    ) {
        val elapsed = ((System.currentTimeMillis() - startTime) / 1000.0).coerceAtLeast(0.5)
        val speed = transferred / elapsed
        val percent = if (total > 0) ((transferred * 100) / total).toInt().coerceIn(0, 100) else 0

        val payload = Arguments.createMap().apply {
            putString("role", role)
            putInt("percent", percent)
            putDouble("transferredBytes", transferred.toDouble())
            putDouble("totalBytes", total.toDouble())
            putDouble("speedBytesPerSec", speed)
            putString("fileName", fileName)
            putBoolean("done", done)
        }
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("BabyRecoveryTransferProgress", payload)

        if (role == "receive") {
            BackupForegroundService.update(reactContext, "Wi-Fi Transfer", fileName, percent)
        }
    }

    override fun invalidate() {
        stopServerInternal()
        super.invalidate()
    }

    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Int) {}
}