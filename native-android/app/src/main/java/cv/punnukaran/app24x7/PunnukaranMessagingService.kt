package cv.punnukaran.app24x7

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

internal object PushRegistration {
    private const val TAG = "PunnukaranPush"
    private const val SUPABASE_URL = "https://pdmozsdmcobmifjfrtkq.supabase.co"
    private const val NATIVE_PACKAGE = "cv.punnukaran.app24x7"

    fun setEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences("punnukaran_app_controls", Context.MODE_PRIVATE)
            .edit().putBoolean("push_enabled", enabled).apply()
    }

    fun isEnabled(context: Context): Boolean =
        context.getSharedPreferences("punnukaran_app_controls", Context.MODE_PRIVATE)
            .getBoolean("push_enabled", true)

    fun register(context: Context) {
        try {
            if (!isEnabled(context)) return
            if (FirebaseApp.getApps(context).isEmpty() && FirebaseApp.initializeApp(context) == null) {
                Log.e(TAG, "Firebase initialization failed; verify google-services.json for $NATIVE_PACKAGE")
                return
            }
            FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                if (!task.isSuccessful) {
                    Log.e(TAG, "FCM token retrieval failed", task.exception)
                    return@addOnCompleteListener
                }
                val token = task.result
                if (token.isNullOrBlank()) {
                    Log.e(TAG, "FCM returned an empty registration token")
                } else {
                    Log.i(TAG, "FCM token received; registering native app device")
                    registerToken(context, token)
                }
            }
        } catch (error: Exception) {
            Log.e(TAG, "FCM registration startup failed", error)
        }
    }

    fun registerToken(context: Context, token: String) {
        Thread {
            var lastError = "No response"
            for (attempt in 1..3) {
                var connection: HttpURLConnection? = null
                try {
                    connection = URL("$SUPABASE_URL/functions/v1/push-notifications").openConnection() as HttpURLConnection
                    connection.requestMethod = "POST"
                    connection.connectTimeout = 15000
                    connection.readTimeout = 15000
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", "application/json")
                    val appInfo = context.packageManager.getPackageInfo(context.packageName, 0)
                    val payload = JSONObject()
                        .put("action", "register")
                        .put("token", token)
                        .put("platform", "android")
                        .put("package_id", NATIVE_PACKAGE)
                        .put("device_manufacturer", Build.MANUFACTURER.orEmpty())
                        .put("device_model", Build.MODEL.orEmpty())
                        .put("android_release", Build.VERSION.RELEASE.orEmpty())
                        .put("android_sdk", Build.VERSION.SDK_INT)
                        .put("app_version", appInfo.versionName.orEmpty())
                        .put("app_version_code", androidx.core.content.pm.PackageInfoCompat.getLongVersionCode(appInfo))
                        .put("first_install_time", java.time.Instant.ofEpochMilli(appInfo.firstInstallTime).toString())
                    connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }

                    val status = connection.responseCode
                    val responseStream = if (status in 200..299) connection.inputStream else connection.errorStream
                    val responseText = responseStream?.bufferedReader()?.use { it.readText() }.orEmpty()
                    if (status in 200..299) {
                        Log.i(TAG, "FCM device registration succeeded: HTTP $status $responseText")
                        return@Thread
                    }

                    lastError = "HTTP $status $responseText"
                    Log.e(TAG, "FCM device registration failed on attempt $attempt/3: $lastError")
                    if (status == 400 || status == 401 || status == 403 || status == 410) return@Thread
                } catch (error: Exception) {
                    lastError = error.message ?: error.javaClass.simpleName
                    Log.e(TAG, "FCM device registration network error on attempt $attempt/3", error)
                } finally {
                    connection?.disconnect()
                }
                if (attempt < 3) Thread.sleep(1000L * attempt * attempt)
            }
            Log.e(TAG, "FCM device registration stopped after retries: $lastError")
        }.start()
    }
}

class PunnukaranMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        Log.i("PunnukaranPush", "Firebase issued a refreshed device token")
        if (PushRegistration.isEnabled(this)) PushRegistration.registerToken(this, token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        if (!PushRegistration.isEnabled(this)) return
        val title = message.notification?.title ?: message.data["title"] ?: "പുന്നുകരൻ അപ്ഡേറ്റ്"
        val body = message.notification?.body ?: message.data["body"] ?: return
        val channelId = "punnukaran_updates_premium"
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(channelId, "Punnukaran Updates", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "പുന്നുകരൻ പുതിയ അപ്ഡേറ്റുകൾ"
                setSound(
                    Uri.parse("android.resource://$packageName/${R.raw.punnukaran_premium_rich_1s}"),
                    android.media.AudioAttributes.Builder()
                        .setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION)
                        .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                enableVibration(true)
                enableLights(true)
            }
            manager.createNotificationChannel(channel)
        }
        val pollId = message.data["poll_id"]?.takeIf { message.data["type"] == "daily_poll" && it.isNotBlank() }
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            if (pollId != null) putExtra("poll_id", pollId)
        }
        val pending = PendingIntent.getActivity(
            this, pollId?.hashCode() ?: (System.currentTimeMillis() % Int.MAX_VALUE).toInt(),
            intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(pending)
            .setAutoCancel(true)
            .build()
        NotificationManagerCompat.from(this).notify(
            (System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notification
        )
    }
}
