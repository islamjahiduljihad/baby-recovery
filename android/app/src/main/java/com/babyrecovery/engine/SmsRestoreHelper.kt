package com.babyrecovery.engine

import android.app.Activity
import android.app.Service
import android.app.role.RoleManager
import android.content.BroadcastReceiver
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.provider.Telephony
import org.json.JSONArray
import java.io.File

object SmsRestoreHelper {

    fun isDefaultSmsApp(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val roleManager = context.getSystemService(RoleManager::class.java)
            roleManager?.isRoleHeld(RoleManager.ROLE_SMS) == true
        } else {
            Telephony.Sms.getDefaultSmsPackage(context) == context.packageName
        }
    }

    fun getCurrentDefaultSmsPackage(context: Context): String? {
        return Telephony.Sms.getDefaultSmsPackage(context)
    }

    fun createRequestDefaultSmsIntent(context: Context): Intent? {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val roleManager = context.getSystemService(RoleManager::class.java)
            if (roleManager != null && roleManager.isRoleAvailable(RoleManager.ROLE_SMS)) {
                roleManager.createRequestRoleIntent(RoleManager.ROLE_SMS)
            } else {
                null
            }
        } else {
            Intent(Telephony.Sms.Intents.ACTION_CHANGE_DEFAULT).apply {
                putExtra(Telephony.Sms.Intents.EXTRA_PACKAGE_NAME, context.packageName)
            }
        }
    }

    fun createRestorePreviousSmsIntent(previousPackage: String): Intent {
        return Intent(Telephony.Sms.Intents.ACTION_CHANGE_DEFAULT).apply {
            putExtra(Telephony.Sms.Intents.EXTRA_PACKAGE_NAME, previousPackage)
        }
    }


    fun restoreSmsFromFile(
        context: Context,
        file: File,
        onProgress: ((restored: Int, total: Int) -> Unit)? = null
    ): Int {
        if (!file.exists()) return 0
        val cr = context.contentResolver

        val existing = HashSet<String>()
        try {
            cr.query(
                Telephony.Sms.CONTENT_URI,
                arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.DATE, Telephony.Sms.TYPE),
                null, null, null
            )?.use { c ->
                while (c.moveToNext()) {
                    val key = "${c.getString(0) ?: ""}|${c.getLong(1)}|${c.getInt(2)}"
                    existing.add(key)
                }
            }
        } catch (_: Exception) {
        }

        val arr = JSONArray(file.readText())
        val total = arr.length()
        var inserted = 0

        for (i in 0 until total) {
            val item = arr.getJSONObject(i)
            val address = item.optString("address")
            val body = item.optString("body")
            val date = item.optLong("date")
            val type = item.optInt("type", Telephony.Sms.MESSAGE_TYPE_INBOX)

            val key = "$address|$date|$type"
            if (existing.contains(key)) continue

            val values = ContentValues().apply {
                put(Telephony.Sms.ADDRESS, address)
                put(Telephony.Sms.BODY, body)
                put(Telephony.Sms.DATE, date)
                put(Telephony.Sms.TYPE, type)
                put(Telephony.Sms.READ, 1)
                put(Telephony.Sms.SEEN, 1)
            }

            try {
                if (cr.insert(Telephony.Sms.CONTENT_URI, values) != null) {
                    existing.add(key)
                    inserted++
                }
            } catch (_: Exception) {
            }

            if (i % 25 == 0 || i == total - 1) {
                onProgress?.invoke(i + 1, total)
            }
        }

        return inserted
    }
}


class SmsDeliverReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // Temporary Reciever
    }
}

class MmsDeliverReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        // Temporary MMS Reciever
    }
}

class SmsComposeActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        finish()
    }
}

class HeadlessSmsSendService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null
}