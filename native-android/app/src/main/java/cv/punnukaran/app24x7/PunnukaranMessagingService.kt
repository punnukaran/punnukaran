package cv.punnukaran.app24x7

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import java.net.HttpURLConnection
import java.net.URL

internal object PushRegistration {
    private const val SUPABASE_URL = "https://pdmozsdmcobmifjfrtkq.supabase.co"
    private const val ANON_JWT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBkbW96c2RtY29ibWlmamZydGtxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MTY5NDYsImV4cCI6MjExMjk5Mjk0Nn0.YcOTnFdZr1aHyxVUxPZHAikaRYxJMU76-sU75es6wk0"

    fun register(context: Context) {
        try {
            if (FirebaseApp.getApps(context).isEmpty()) FirebaseApp.initializeApp(context) ?: return
            com.google.firebase.messaging.FirebaseMessaging.getInstance().token
                .addOnSuccessListener { token -> registerToken(token) }
        } catch (_: Exception) {
            // A matching Firebase Android app config is required before token registration can run.
        }
    }

    fun registerToken(token: String) {
        Thread {
            try {
                val c = (URL(SUPABASE_URL + "/functions/v1/push-notifications").openConnection() as HttpURLConnection)
                try {
                    c.requestMethod = "POST"
                    c.connectTimeout = 10000
                    c.readTimeout = 10000
                    c.doOutput = true
                    c.setRequestProperty("Content-Type", "application/json")
                    c.setRequestProperty("apikey", ANON_JWT)
                    c.setRequestProperty("Authorization", "Bearer " + ANON_JWT)
                    c.outputStream.use { it.write(("{\"action\":\"register\",\"token\":\"" + token + "\",\"platform\":\"android\",\"package_id\":\"cv.punnukaran.app24x7\"}").toByteArray(Charsets.UTF_8)) }
                    c.responseCode
                } finally { c.disconnect() }
            } catch (_: Exception) { }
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
