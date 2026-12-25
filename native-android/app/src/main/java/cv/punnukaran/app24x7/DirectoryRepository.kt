package cv.punnukaran.app24x7

import android.content.Context
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.IOException
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

/**
 * Single data-access boundary for the native app.
 * Uses Supabase as the source of truth and Room as a read-through offline cache.
 */
internal data class CachedHomeSnapshot(
    val categories: List<Cat>,
    val slides: List<String>,
    val recentEntries: List<Entry>,
    val homeConfig: HomeConfig
)

internal object DirectoryRepository {
    @Volatile private var database: OfflineDatabase? = null
    @Volatile private var appContext: Context? = null
    private val searchCacheMutex = Mutex()
    private val dao: OfflineDao
        get() = checkNotNull(database) { "Offline database is not initialized" }.offlineDao()

    fun initialize(context: Context) {
        appContext = context.applicationContext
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
            homeConfigFromJson(JSONObject(raw))
        }
    }

    private fun engagementVisitorId(): String {
        val prefs=appContext?.getSharedPreferences("punnukaran_engagement",Context.MODE_PRIVATE)
        val existing=prefs?.getString("visitor_id",null)
        if(!existing.isNullOrBlank())return existing
        val created=UUID.randomUUID().toString()
        prefs?.edit()?.putString("visitor_id",created)?.apply()
        return created
    }

    private fun allowedHomeCategoryIds(categories:List<Cat>):Set<Long> {
        fun norm(value:String)=value.lowercase().replace(Regex("[\\s\\p{Punct}/·]+"),"").trim()
        val roots=categories.filter { it.parent==null }.filter { cat ->
            val n=norm(cat.name)
            n.startsWith(norm("സ്ഥാപനങ്ങൾ")) ||
            n.startsWith(norm("ഹോം മെയ്ഡ്")) || n.startsWith(norm("കുടിൽ വ്യവസായം")) ||
            n.startsWith(norm("ട്രാവൽസ്")) || n.startsWith(norm("ടൂറിസം പ്ലാനർ")) ||
            n.startsWith(norm("കാറ്ററിങ്")) || n.startsWith(norm("ഇവന്റ് മാനേജ്മെന്റ്"))
        }.map { it.id }.toMutableSet()
        val allowed=roots.toMutableSet()
        var changed=true
        while(changed) {
            val before=allowed.size
            categories.filter { it.parent in allowed }.forEach { allowed.add(it.id) }
            changed=allowed.size!=before
        }
        return allowed
    }

    suspend fun dailyEngagement(recent:List<Entry>,categories:List<Cat>): DailyEngagement = withContext(Dispatchers.IO) {
        val allowedIds=allowedHomeCategoryIds(categories)
        val eligible=runCatching {
            ensureSearchCache()
            dao.allEntries().map { it.toModel() }.filter { it.category in allowedIds && !it.unconfirmed }
        }.getOrDefault(recent.filter { it.category in allowedIds && !it.unconfirmed })
        val latest=eligible.sortedByDescending { it.id }.take(3)
        val popular=runCatching { Api.popularSearchCategories(100) }.getOrDefault(emptyList())
            .filter { it.id in allowedIds }.take(3)
        val poll=runCatching { Api.activeDailyPoll() }.getOrNull()
        val bucket=System.currentTimeMillis()/(8L*60L*60L*1000L)
        val featured=eligible.sortedBy { it.id }.takeIf { it.isNotEmpty() }?.let { rows ->
            rows[kotlin.random.Random(bucket).nextInt(rows.size)]
        }
        DailyEngagement(latest=latest,popular=popular,poll=poll,featuredProduct=featured)
    }

    suspend fun trackItemView(itemId:Long) = withContext(Dispatchers.IO) {
        runCatching { Api.trackItemView(itemId,engagementVisitorId()) }
    }

    suspend fun trackSearchCategories(categoryIds:List<Long>) = withContext(Dispatchers.IO) {
        categoryIds.distinct().take(8).forEach { id ->
            runCatching { Api.trackSearchCategory(id,engagementVisitorId()) }
        }
    }

    suspend fun voteDailyPoll(pollId:String,optionIndex:Int):Boolean = withContext(Dispatchers.IO) {
        Api.voteDailyPoll(pollId,optionIndex,engagementVisitorId())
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

    private suspend fun ensureSearchCache() = searchCacheMutex.withLock {
        val now = System.currentTimeMillis()
        val cachedRows = dao.allEntries()
        val cachedAt = dao.value(KEY_SEARCH_CACHE_AT)?.toLongOrNull() ?: 0L
        if (cachedRows.isNotEmpty() && now - cachedAt < SEARCH_CACHE_TTL_MS) return@withLock
        try {
            val rows = Api.allPublishedEntries()
            dao.replaceEntries(rows.distinctBy { it.id }.map { it.toCache(now) })
            dao.saveValue(AppCache(KEY_SEARCH_CACHE_AT, now.toString(), now))
        } catch (error: Exception) {
            if (cachedRows.isEmpty()) throw error
        }
    }

    /** Warm the local directory before the user starts typing. */
    suspend fun prepareSearchCache() = withContext(Dispatchers.IO) {
        ensureSearchCache()
    }

    suspend fun search(term: String): List<Entry> = withContext(Dispatchers.IO) {
        ensureSearchCache()
        val query = term.trim()
        if (query.length < 2) return@withContext emptyList()
        dao.allEntries().asSequence()
            .filter { row ->
                val searchable = listOfNotNull(row.title, row.subtitle, row.place, row.body, row.fields, row.phone, row.whatsapp).joinToString(" ")
                SearchLanguage.matchesText(searchable, query)
            }
            .take(60)
            .map { it.toModel() }
            .toList()
    }

    suspend fun searchWithAliases(term: String, categories: List<Cat>, customAliases: Map<Long, String>, approvedCategoryAliases: Map<Long,List<String>> = emptyMap(), approvedItemAliases: Map<Long,List<String>> = emptyMap()): List<Entry> = withContext(Dispatchers.IO) {
        val query = term.trim()
        if (query.length < 2) return@withContext emptyList()
        ensureSearchCache()
        val queryVariants = SearchLanguage.variants(query)
        val matchedCategoryIds = SearchLanguage.matchingCategories(
            categories, query, customAliases, approvedCategoryAliases, queryVariants
        ).map { it.id }.toMutableSet()
        // Expand matching parent categories to all descendants, and include
        // the parent path when a nested category is the direct match.
        var expanded = true
        while (expanded) {
            val before = matchedCategoryIds.size
            categories.forEach { category ->
                if (category.parent?.let { it in matchedCategoryIds } == true) matchedCategoryIds.add(category.id)
                if (category.id in matchedCategoryIds && category.parent != null) matchedCategoryIds.add(category.parent)
            }
            expanded = matchedCategoryIds.size != before
        }
        dao.allEntries().asSequence()
            .filter { row ->
                val searchable = listOfNotNull(row.title, row.subtitle, row.place, row.body, row.fields, row.phone, row.whatsapp).joinToString(" ")
                row.categoryId in matchedCategoryIds ||
                    SearchLanguage.matchesText(searchable, queryVariants) ||
                    approvedItemAliases[row.id].orEmpty().any { SearchLanguage.matchesText(it, queryVariants) }
            }
            .take(60)
            .map { it.toModel() }
            .toList()
    }

    suspend fun sendMessage(name: String, phone: String?, message: String) =
        Api.sendMessage(name, phone, message)

    /**
     * Returns true when the submission was safely stored locally for later upload.
     * HTTP validation failures are returned to the user; only transport failures are queued.
     */
    suspend fun submit(row: JSONObject): Boolean = withContext(Dispatchers.IO) {
        try {
            Api.submit(row)
            false
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (httpError: ApiHttpException) {
            if (httpError.statusCode !in listOf(429, 500, 502, 503, 504)) throw httpError
            dao.enqueueSubmission(
                PendingSubmission(
                    id = UUID.randomUUID().toString(),
                    payload = row.toString(),
                    createdAt = System.currentTimeMillis(),
                    lastError = httpError.message
                )
            )
            appContext?.let { DirectorySyncWorker.scheduleNow(it) }
            true
        } catch (networkError: IOException) {
            dao.enqueueSubmission(
                PendingSubmission(
                    id = UUID.randomUUID().toString(),
                    payload = row.toString(),
                    createdAt = System.currentTimeMillis()
                )
            )
            appContext?.let { DirectorySyncWorker.scheduleNow(it) }
            true
        }
    }

    /** Retry durable submissions in creation order. Successful rows are removed only after server acceptance. */
    suspend fun syncPendingSubmissions() = withContext(Dispatchers.IO) {
        for (pending in dao.pendingSubmissions()) {
            try {
                Api.submit(JSONObject(pending.payload))
                dao.removePendingSubmission(pending.id)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (httpError: ApiHttpException) {
                dao.markSubmissionAttempt(pending.id, httpError.message ?: "Server rejected submission")
                if (httpError.statusCode in 400..499 && httpError.statusCode != 429) {
                    // Keep the rejected row for diagnosis, but allow the loop to proceed to the next queued record.
                } else {
                    throw httpError
                }
            } catch (error: Exception) {
                dao.markSubmissionAttempt(pending.id, error.message ?: "Sync failed")
                throw error
            }
        }
    }

    /** Read the just-refreshed home data from Room without repeating the same network requests. */
    suspend fun cachedHomeSnapshot(): CachedHomeSnapshot = withContext(Dispatchers.IO) {
        val categories = dao.categories().map { it.toModel() }
        val slides = dao.value(KEY_SLIDES)?.let { raw ->
            val json = JSONArray(raw)
            (0 until json.length()).map { json.optString(it) }.filter { it.startsWith("http") }
        }.orEmpty()
        val allEntries = dao.allEntries().associateBy { it.id }
        val recentEntries = dao.value(KEY_RECENT_IDS)?.let { raw ->
            val ids = JSONArray(raw)
            (0 until ids.length()).mapNotNull { allEntries[ids.optLong(it)] }.map { it.toModel() }
        }.orEmpty()
        val config = dao.value(KEY_HOME_CONFIG)?.let { homeConfigFromJson(JSONObject(it)) } ?: HomeConfig()
        CachedHomeSnapshot(categories, slides, recentEntries, config)
    }

    suspend fun cachedEntriesForCategory(categoryId: Long): List<Entry> = withContext(Dispatchers.IO) {
        dao.entriesForCategory(categoryId).map { it.toModel() }
    }

    /** Refresh all published directory entries atomically, so a failed download never clears the last good cache. */
    suspend fun refreshDirectoryCache() = withContext(Dispatchers.IO) {
        val categories = Api.categories()
        val entries = Api.allPublishedEntries()
        val slides = Api.sliders()
        val recent = Api.recentEntries()
        val config = Api.homeConfig()
        dao.replaceDirectory(
            categories.map { it.toCache() },
            entries.map { it.toCache() }
        )
        dao.saveValue(AppCache(KEY_SEARCH_CACHE_AT, System.currentTimeMillis().toString(), System.currentTimeMillis()))
        dao.saveValue(AppCache(KEY_SLIDES, JSONArray(slides).toString(), System.currentTimeMillis()))
        dao.saveValue(AppCache(KEY_RECENT_IDS, JSONArray(recent.map { it.id }).toString(), System.currentTimeMillis()))
        dao.saveValue(AppCache(KEY_HOME_CONFIG, config.toJson().toString(), System.currentTimeMillis()))
    }

    /** Kept as a compatibility entry point for existing callers. */
    suspend fun refreshHomeCache() = refreshDirectoryCache()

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

    private fun homeConfigFromJson(json: JSONObject): HomeConfig {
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
    private const val KEY_SEARCH_CACHE_AT = "search_cache_fetched_at"
    private const val SEARCH_CACHE_TTL_MS = 5 * 60 * 1000L
}
