package cv.punnukaran.app24x7

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

/**
 * Single data-access boundary for the native app.
 * Uses Supabase as the source of truth and Room as a read-through offline cache.
 */
internal object DirectoryRepository {
    @Volatile private var database: OfflineDatabase? = null
    private val dao: OfflineDao
        get() = checkNotNull(database) { "Offline database is not initialized" }.offlineDao()

    fun initialize(context: Context) {
        database = OfflineDatabase.get(context.applicationContext)
    }

    suspend fun categories(): List<Cat> = withContext(Dispatchers.IO) {
        try {
            val rows = Api.categories()
            dao.saveCategories(rows.map { it.toCache() })
            rows
        } catch (error: Exception) {
            dao.categories().map { it.toModel() }.ifEmpty { throw error }
        }
    }

    suspend fun sliders(): List<String> = withContext(Dispatchers.IO) {
        try {
            val rows = Api.sliders()
            dao.saveValue(AppCache(KEY_SLIDES, JSONArray(rows).toString(), System.currentTimeMillis()))
            rows
        } catch (error: Exception) {
            dao.value(KEY_SLIDES)?.let { raw ->
                val json = JSONArray(raw)
                (0 until json.length()).map { json.optString(it) }.filter { it.startsWith("http") }
            } ?: throw error
        }
    }

    suspend fun recentEntries(): List<Entry> = withContext(Dispatchers.IO) {
        try {
            val rows = Api.recentEntries()
            saveEntries(rows)
            dao.saveValue(AppCache(KEY_RECENT_IDS, JSONArray(rows.map { it.id }).toString(), System.currentTimeMillis()))
            rows
        } catch (error: Exception) {
            val ids = dao.value(KEY_RECENT_IDS) ?: throw error
            val orderedIds = JSONArray(ids)
            val byId = dao.allEntries().associateBy { it.id }
            (0 until orderedIds.length()).mapNotNull { byId[orderedIds.optLong(it)] }
                .map { it.toModel() }
        }
    }

    suspend fun homeConfig(): HomeConfig = withContext(Dispatchers.IO) {
        try {
            val config = Api.homeConfig()
            dao.saveValue(AppCache(KEY_HOME_CONFIG, config.toJson().toString(), System.currentTimeMillis()))
            config
        } catch (error: Exception) {
            val raw = dao.value(KEY_HOME_CONFIG) ?: throw error
            HomeConfig.fromJson(JSONObject(raw))
        }
    }

    suspend fun entries(categoryId: Long): List<Entry> = withContext(Dispatchers.IO) {
        try {
            val rows = Api.entries(categoryId)
            saveEntries(rows)
            rows
        } catch (error: Exception) {
            dao.entriesForCategory(categoryId).map { it.toModel() }.ifEmpty { throw error }
        }
    }

    suspend fun search(term: String): List<Entry> = withContext(Dispatchers.IO) {
        try {
            val rows = Api.search(term)
            saveEntries(rows)
            rows
        } catch (error: Exception) {
            val variants = SearchLanguage.variants(term).map { it.lowercase() }.filter { it.isNotBlank() }
            if (variants.isEmpty()) throw error
            dao.allEntries().asSequence()
                .filter { row ->
                    val searchable = listOfNotNull(
                        row.title, row.subtitle, row.place, row.body, row.fields, row.phone, row.whatsapp
                    ).joinToString(" ").lowercase()
                    variants.any { searchable.contains(it) }
                }
                .distinctBy { it.id }
                .take(60)
                .map { it.toModel() }
                .toList()
                .ifEmpty { throw error }
        }
    }

    suspend fun sendMessage(name: String, phone: String?, message: String) =
        Api.sendMessage(name, phone, message)

    suspend fun submit(row: JSONObject) = Api.submit(row)

    /** Called by WorkManager only while a network connection is available. */
    suspend fun refreshHomeCache() = withContext(Dispatchers.IO) {
        val categories = Api.categories()
        val slides = Api.sliders()
        val recent = Api.recentEntries()
        val config = Api.homeConfig()
        dao.saveCategories(categories.map { it.toCache() })
        saveEntries(recent)
        dao.saveValue(AppCache(KEY_SLIDES, JSONArray(slides).toString(), System.currentTimeMillis()))
        dao.saveValue(AppCache(KEY_RECENT_IDS, JSONArray(recent.map { it.id }).toString(), System.currentTimeMillis()))
        dao.saveValue(AppCache(KEY_HOME_CONFIG, config.toJson().toString(), System.currentTimeMillis()))
    }

    private suspend fun saveEntries(rows: List<Entry>) {
        val now = System.currentTimeMillis()
        dao.saveEntries(rows.distinctBy { it.id }.map { it.toCache(now) })
    }

    private fun Cat.toCache() = CachedCategory(id, parent, name, icon, kind, image, sort)
    private fun CachedCategory.toModel() = Cat(id, parentId, name, icon, kind, image, sort)
    private fun Entry.toCache(now: Long = System.currentTimeMillis()) = CachedEntry(
        id, category, title, subtitle, place, phone, whatsapp, body, fields, image, unconfirmed, now
    )
    private fun CachedEntry.toModel() = Entry(
        id, categoryId, title, subtitle, place, phone, whatsapp, body, fields, image, unconfirmed
    )

    private fun HomeConfig.toJson() = JSONObject()
        .put("categoryHeading", categoryHeading)
        .put("comingSoon", comingSoon)
        .put("joinLine1", joinLine1)
        .put("joinLine2", joinLine2)
        .put("joinButton", joinButton)
        .put("todayTitle", todayTitle)
        .put("popularTitle", popularTitle)
        .put("latestTitle", latestTitle)
        .put("popularTerms", JSONArray(popularTerms))

    private fun HomeConfig.Companion.fromJson(json: JSONObject): HomeConfig {
        val terms = json.optJSONArray("popularTerms") ?: JSONArray()
        return HomeConfig(
            categoryHeading = json.optString("categoryHeading", "ആവശ്യമുള്ളത് തിരഞ്ഞെടുക്കൂ"),
            comingSoon = json.optString("comingSoon", "Coming Soon"),
            joinLine1 = json.optString("joinLine1", "നിങ്ങൾക്കും ചേരാം"),
            joinLine2 = json.optString("joinLine2", "നാടിന്റെ ഡയറക്ടറിയിൽ"),
            joinButton = json.optString("joinButton", "വിവരങ്ങൾ ചേർക്കുക"),
            todayTitle = json.optString("todayTitle", "ഇന്ന് ശ്രദ്ധിക്കപ്പെട്ടത്"),
            popularTitle = json.optString("popularTitle", "കൂടുതൽ വിവരങ്ങളുള്ള വിഭാഗങ്ങൾ"),
            latestTitle = json.optString("latestTitle", "പുതിയതായി ചേർത്തത്"),
            popularTerms = (0 until terms.length()).map { terms.optString(it) }
        )
    }

    private const val KEY_SLIDES = "home_slides"
    private const val KEY_RECENT_IDS = "recent_entry_ids"
    private const val KEY_HOME_CONFIG = "home_config"
}
