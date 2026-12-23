package cv.punnukaran.app24x7

import org.json.JSONObject

/**
 * Single data-access boundary for the native app.
 * Keeps Supabase transport details out of UI and ViewModel code.
 */
internal object DirectoryRepository {
    suspend fun categories() = Api.categories()
    suspend fun sliders() = Api.sliders()
    suspend fun recentEntries() = Api.recentEntries()
    suspend fun homeConfig() = Api.homeConfig()
    suspend fun entries(categoryId: Long) = Api.entries(categoryId)
    suspend fun search(term: String) = Api.search(term)
    suspend fun sendMessage(name: String, phone: String?, message: String) =
        Api.sendMessage(name, phone, message)
    suspend fun submit(row: JSONObject) = Api.submit(row)
}
