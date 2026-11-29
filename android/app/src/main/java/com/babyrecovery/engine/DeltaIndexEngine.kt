package com.babyrecovery.engine

import android.content.Context
import org.json.JSONObject
import java.io.File

class DeltaIndexEngine(context: Context) {

    private val indexFile = File(context.filesDir, "babyrecovery_delta_index.json")
    private val map = mutableMapOf<String, String>()

    init {
        load()
    }

    private fun load() {
        if (!indexFile.exists()) return
        try {
            val obj = JSONObject(indexFile.readText())
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                map[k] = obj.optString(k)
            }
        } catch (_: Exception) {
        }
    }

    fun isUnchanged(uniqueKey: String, sizeBytes: Long, lastModifiedSec: Long): Boolean {
        val fingerprint = "$sizeBytes:$lastModifiedSec"
        return map[uniqueKey] == fingerprint
    }

    fun record(uniqueKey: String, sizeBytes: Long, lastModifiedSec: Long) {
        map[uniqueKey] = "$sizeBytes:$lastModifiedSec"
    }

    fun save() {
        try {
            val obj = JSONObject()
            for ((k, v) in map) {
                obj.put(k, v)
            }
            indexFile.writeText(obj.toString())
        } catch (_: Exception) {
        }
    }

    fun clear() {
        map.clear()
        if (indexFile.exists()) indexFile.delete()
    }

    fun trackedCount(): Int = map.size
}