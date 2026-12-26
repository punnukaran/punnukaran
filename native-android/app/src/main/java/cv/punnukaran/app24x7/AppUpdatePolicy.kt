package cv.punnukaran.app24x7

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

internal data class AppUpdatePolicy(
    val latestVersionCode: Long = 0L,
    val minimumSupportedVersionCode: Long = 0L,
    val forceUpdate: Boolean = false,
    val updateMessage: String = ""
)

internal object AppUpdatePolicyRepository {
    private const val SETTINGS_URL =
        "https://pdmozsdmcobmifjfrtkq.supabase.co/rest/v1/settings?select=value&key=eq.app_only_settings"

    suspend fun load(): AppUpdatePolicy = withContext(Dispatchers.IO) {
        val connection = URL(SETTINGS_URL).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "GET"
            connection.connectTimeout = 10000
            connection.readTimeout = 12000
            connection.setRequestProperty("apikey", API_KEY)
            connection.setRequestProperty("Authorization", "Bearer $API_KEY")
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("Cache-Control", "no-cache, no-store")
            val code = connection.responseCode
            if (code !in 200..299) throw IllegalStateException("Update policy request failed ($code)")
            val rows = JSONArray(connection.inputStream.bufferedReader().use { it.readText() })
            if (rows.length() == 0) return@withContext AppUpdatePolicy()
            val raw = rows.getJSONObject(0).opt("value")
            val value = when (raw) {
                is JSONObject -> raw
                is String -> runCatching { JSONObject(raw) }.getOrDefault(JSONObject())
                else -> JSONObject()
            }
            AppUpdatePolicy(
                latestVersionCode = value.optLong("latestVersionCode", 0L).coerceAtLeast(0L),
                minimumSupportedVersionCode = value.optLong("minimumSupportedVersionCode", 0L).coerceAtLeast(0L),
                forceUpdate = value.optBoolean("forceUpdate", false),
                updateMessage = value.optString("updateMessage").take(500)
            )
        } finally {
            connection.disconnect()
        }
    }
}
