package cv.punnukaran.app24x7

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import org.json.JSONObject
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import java.net.HttpURLConnection
import java.net.URL

internal object PushRegistration {
    private const val SUPABASE_URL = "https://pdmozsdmcobmifjfrtkq.supabase.co"
    private const val ANON_JWT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBkbW96c2RtY29ibWlmamZydGtxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MTY5NDYsImV4cCI6MjExMjk5Mjk    private const val TAG = "PunnukaranPush"

    fun register(context: Context) {
        try {
            if (FirebaseApp.getApps(context).isEmpty() && FirebaseApp.initializeApp(context) == null) {
                Log.e(TAG, "Firebase initialization failed: google-services.json may not match this app")
                return
            }
            com.google.firebase.messaging.FirebaseMessaging.getInstance().token
                .addOnCompleteListener { task ->
                    if (!task.isSuccessful) {
                        Log.e(TAG, "FCM token retrieval failed", task.exception)
                        return@addOnCompleteListener
                    }
                    val token = task.result
                    if (token.isNullOrBlank()) {
                        Log.e(TAG, "FCM returned an empty registration token")
                    } else {
                        Log.i(TAG, "FCM token obtained; registering native app")
                        registerToken(token)
                    }
                }
        } catch (error: Exception) {
            Log.e(TAG, "FCM registration startup failed", error)
        }
    }

    fun registerToken(token: String) {
        Thread {
            var lastError = "No response"
            for (attempt in 1..3) {
                var connection: HttpURLConnection? = null
                try {
                    connection = URL(SUPABASE_URL + "/functions/v1/push-notifications").openConnection() as HttpURLConnection
                    connection.requestMethod = "POST"
                    connection.connectTimeout = 15000
                    connection.readTimeout = 15000
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", "application/json")
                    val payload = JSONObject()
                        .put("action", "register")
                        .put("token", token)
                        .put("platform", "android")
                        .put("package_id", "cv.punnukaran.app24x7")
                    connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
                    val status = connection.responseCode
                    val stream = if (status in 200..299) connection.inputStream else connection.errorStream
                    val responseText = stream?.bufferedReader()?.use { it.readText() }.orEmpty()
                    if (status in 200..299) {
                        Log.i(TAG, "Device token registration succeeded: HTTP $status $responseText")
                        return@Thread
                    }
                    lastError = "HTTP $status $responseText"
                    Log.e(TAG, "Device token registration failed (attempt $attempt/3): $lastError")
                    if (status == 400 || status == 401 || status == 403 || status == 410) return@Thread
                } catch (error: Exception) {
                    lastError = error.message ?: error.javaClass.simpleName
                    Log.e(TAG, "Device token registration network error (attempt $attempt/3)", error)
                } finally {
                    connection?.disconnect()
                }
                if (attempt < 3) Thread.sleep(1000L * attempt * attempt)
            }
            Log.e(TAG, "Device token registration gave up after retries: $lastError")
        }.start()
    } } catch (_: Exception) { }
        }.start()
    }
}

class PunnukaranMessagingService : FirebaseMessagingService() {
    override fun onNewToken(token: String) { PushRegistration.registerToken(token) }

    override fun onMessageReceived(message: RemoteMessage) {
        val title = message.notification?.title ?: message.data["title"] ?: "പുന്നുകരൻ അപ്ഡേറ്റ്"
        val body = message.notification?.body ?: message.data["body"] ?: return
        val channelId = "punnukaran_updates_premium"
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(channelId, "Punnukaran Updates", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "പുന്നുകരൻ പുതിയ അപ്ഡേറ്റുകൾ"
                setSound(android.net.Uri.parse("android.resource://$packageName/${R.raw.punnukaran_premium_rich_1s}"), android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                enableVibration(true)
                enableLights(true)
            }
            manager.createNotificationChannel(channel)
        }
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val pending = PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(pending)
            .setAutoCancel(true)
            .build()
        NotificationManagerCompat.from(this).notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notification)
    }
}
