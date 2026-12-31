package cv.punnukaran.app24x7

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import android.os.SystemClock
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URLEncoder
import java.net.URL

internal class ApiHttpException(val statusCode: Int, message: String) : Exception(message)

private const val BASE = "https://pdmozsdmcobmifjfrtkq.supabase.co"
internal val API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBkbW96c2RtY29ibWlmamZydGtxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MTY5NDYsImV4cCI6MjExMjk5Mjk0Nn0.YcOTnFdZr1aHyxVUxPZHAikaRYxMJU76-sU75es6wk0"

internal object Api {
    private suspend fun get(path: String, range: String? = null): String = withContext(Dispatchers.IO) {
        val c = URL(BASE + "/rest/v1/" + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = "GET"; c.connectTimeout = 12000; c.readTimeout = 18000
            c.setRequestProperty("apikey", API_KEY)
            c.setRequestProperty("Authorization", "Bearer " + API_KEY)
            c.setRequestProperty("Accept", "application/json")
            c.setRequestProperty("Cache-Control", "no-cache, no-store, max-age=0")
            c.setRequestProperty("Pragma", "no-cache")
            if (range != null) { c.setRequestProperty("Range-Unit", "items"); c.setRequestProperty("Range", range) }
            val code = c.responseCode
            val stream = if (code in 200..299) c.inputStream else c.errorStream
            val body = stream.bufferedReader().use { it.readText() }
            if (code !in 200..299) error("Supabase (" + code + "): " + body.take(280))
            body
        } finally { c.disconnect() }
    }
    suspend fun categories(): List<Cat> {
        val a = JSONArray(get("categories?select=id,parent_id,name,icon,kind,image_url,sort&hidden=eq.false&order=sort.asc,id.asc"))
        val all = (0 until a.length()).map { i ->
            val o = a.getJSONObject(i)
            Cat(o.getLong("id"), if (o.isNull("parent_id")) null else o.getLong("parent_id"),
                o.optString("name"), o.optString("icon", "📍"), o.optString("kind", "list"),
                o.optString("image_url").takeIf { it.startsWith("http") }, o.optInt("sort", 100))
        }
        val byId = all.associateBy { it.id }
        val excludedNames = setOf("നമ്മുടെ നാട്","പുന്നയൂരിന്റെ ചരിത്രം","പഴയകാല ചിത്രങ്ങളും ഓർമകളും")
        val excludedRoots = all.filter { it.parent == null && it.name.trim() in excludedNames }.map { it.id }.toSet()
        fun excluded(category:Cat):Boolean {
            var current:Cat? = category
            repeat(20) {
                val node=current ?: return false
                if(node.id in excludedRoots) return true
                if(node.parent != null && !byId.containsKey(node.parent)) return true
                current=node.parent?.let { byId[it] }
            }
            return false
        }
        return all.filterNot(::excluded)
    }
    suspend fun recentEntries(): List<Entry> {
        val fields = "id,category_id,title,subtitle,place,phone,whatsapp,body,fields,image_url,unconfirmed"
        val a = JSONArray(get("items?select=" + fields + "&status=eq.published&hidden=eq.false&order=created_at.desc&limit=100"))
        return uniqueEntries((0 until a.length()).map { parse(a.getJSONObject(it)) })
    }
    /** Fetch the complete currently published directory in bounded pages for offline use. */
    suspend fun allPublishedEntries(): List<Entry> {
        val fields = "id,category_id,title,subtitle,place,phone,whatsapp,body,fields,image_url,unconfirmed"
        val result = mutableListOf<Entry>()
        val seenIds = HashSet<Long>()
        var start = 0
        val pageSize = 500
        while (start < 100000) {
            val end = start + pageSize - 1
            val page = JSONArray(get(
                "items?select=" + fields + "&status=eq.published&hidden=eq.false&order=id.asc&limit=" + pageSize,
                "$start-$end"
            ))
            var added = 0
            for (i in 0 until page.length()) {
                val entry = parse(page.getJSONObject(i))
                if (seenIds.add(entry.id)) { result.add(entry); added++ }
            }
            // Stop safely if the backend ignores Range and repeats the same page.
            if (page.length() < pageSize || added == 0) break
            start += pageSize
        }
        return result
    }

    /**
     * Build the home feature slide with native Supabase requests.
     * Selection rules mirror the website's refreshHomeFeatureSlides() data contract;
     * no website JavaScript, WebView, or remote HTML is loaded by the Android app.
     */
    suspend fun dynamicHomeSlide(): DynamicHomeSlide = withContext(Dispatchers.IO) {
        val categories = categories()
        val byId = categories.associateBy { it.id }

        fun rootId(categoryId: Long): Long {
            var current = byId[categoryId]
            var guard = 0
            while (current != null && guard++ < 24) {
                val parent = current.parent ?: return current.id
                current = byId[parent]
            }
            return 0L
        }

        val allowedRoots = setOf(5L, 98L, 220L, 164L)

        // Rotate the first three live information cards every 8 hours on India time:
        // 00:00, 08:00 and 16:00 IST. The fourth card (total count) remains live and unfiltered.
        val shifted = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Asia/Kolkata"))
        val hour = shifted.get(java.util.Calendar.HOUR_OF_DAY)
        val slotHour = (hour / 8) * 8
        val slot = String.format(
            java.util.Locale.US, "%04d-%02d-%02d-%02d",
            shifted.get(java.util.Calendar.YEAR),
            shifted.get(java.util.Calendar.MONTH) + 1,
            shifted.get(java.util.Calendar.DAY_OF_MONTH),
            slotHour
        )
        val random = kotlin.random.Random(slot.hashCode())

        val settingsRows = JSONArray(get(
            "settings?select=key,value&key=in.%28home_feature_titles%2Cwebsite_hidden_item_ids%29"
        ))
        var titles = JSONObject()
        val websiteHiddenIds = mutableSetOf<Long>()
        var websiteHiddenCount = 0
        for (i in 0 until settingsRows.length()) {
            val row = settingsRows.getJSONObject(i)
            when (row.optString("key")) {
                "home_feature_titles" -> {
                    val raw = row.opt("value")
                    titles = when (raw) {
                        is JSONObject -> raw
                        is String -> runCatching { JSONObject(raw) }.getOrDefault(JSONObject())
                        else -> JSONObject()
                    }
                }
                "website_hidden_item_ids" -> {
                    val raw = row.opt("value")
                    val hidden = when (raw) {
                        is JSONArray -> raw
                        is String -> runCatching { JSONArray(raw) }.getOrDefault(JSONArray())
                        else -> JSONArray()
                    }
                    websiteHiddenCount = hidden.length()
                    for (index in 0 until hidden.length()) {
                        hidden.optLong(index, -1L).takeIf { it > 0L }?.let(websiteHiddenIds::add)
                    }
                }
            }
        }

        fun selectedIds(key: String): Set<Long> {
            val filters = titles.optJSONObject("filters") ?: JSONObject()
            val raw = filters.optJSONArray(key)
            val ids = mutableSetOf<Long>()
            if (raw == null) {
                ids.addAll(if (key == "featured") setOf(5L) else allowedRoots)
            } else {
                for (index in 0 until raw.length()) {
                    val id = raw.optLong(index, -1L)
                    if (id > 0L) ids.add(id)
                }
            }
            var changed = true
            while (changed) {
                changed = false
                for (category in categories) {
                    if (category.parent != null && category.parent in ids && ids.add(category.id)) changed = true
                }
            }
            return ids
        }
        val featuredIds = selectedIds("featured")
        val latestIds = selectedIds("latest")
        val searchIds = selectedIds("search")
        // Query only selected categories. Keep the request bounded to 200 rows;
        // never expand this to a 1,000-row full-directory fetch for a home slide.
        val itemCategoryIds = (featuredIds + latestIds).sorted()
        val categoryFilter = itemCategoryIds.joinToString(",")
        val items = if (itemCategoryIds.isEmpty()) JSONArray() else JSONArray(get(
            "items?select=id,title,place,fields,subtitle,category_id,created_at" +
                "&status=eq.published&hidden=eq.false&category_id=in.(" + categoryFilter + ")" +
                "&order=created_at.desc&limit=200"
        ))
        val eligible = (0 until items.length()).map { items.getJSONObject(it) }
            .filter { it.optLong("id") !in websiteHiddenIds }

        fun categoryName(categoryId: Long): String = byId[categoryId]?.name.orEmpty()

        fun operation(row: JSONObject): String {
            val categoryId = row.optLong("category_id")
            val fieldRows = row.optString("fields").split('\n').map { it.trim() }.filter { it.isNotBlank() }
            val pairs = fieldRows.map { line ->
                val separator = line.indexOfAny(charArrayOf(':', '|'))
                if (separator < 0) "" to line else
                    line.substring(0, separator).trim() to line.substring(separator + 1).trim()
            }
            val rolePattern = Regex("സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി|തൊഴിൽ|തൊഴിൽ / സേവനം|സേവനം|പ്രൊഫഷൻ|സ്ഥാപനത്തിന്റെ തരം")
            val role = pairs.firstOrNull { rolePattern.containsMatchIn(it.first) && it.second.isNotBlank() }?.second
                .orEmpty()
            if (role.isNotBlank()) return role
            row.optString("subtitle").takeIf { it.isNotBlank() && it != "null" }?.let { return it }
            val names = generateSequence(byId[categoryId]) { current ->
                current.parent?.let { byId[it] }
            }.map { it.name }.joinToString(" ")
            val institution = rootId(categoryId) != 204L &&
                Regex("സ്ഥാപന|ഓഫീസ്|സംഘടന|ക്ലബ്ബ്|ക്ലബ്|സ്കൂൾ|കോളേജ്|ആശുപത്രി|മസ്ജിദ്|പള്ളി|ക്ഷേത്ര|ബാങ്ക്|പഞ്ചായത്ത്|സർക്കാർ|വകുപ്പ്")
                    .containsMatchIn(names)
            return (if (institution) "സ്ഥാപനം: " else "ജോലി: ") + categoryName(categoryId)
        }

        fun contextLine(row: JSONObject): String {
            val place = row.optString("place").takeIf { it.isNotBlank() && it != "null" }
            val role = operation(row)
            return listOfNotNull(place?.let { "📍 $it" }, role.takeIf { it.isNotBlank() }?.let { "🏢 $it" })
                .joinToString(" · ")
        }

        fun itemPlace(row: JSONObject): String {
            val subtitle = row.optString("subtitle").takeIf { it.isNotBlank() && it != "null" }
            val context = contextLine(row).takeIf { it.isNotBlank() }
            return listOfNotNull(subtitle, context).joinToString(" · ")
                .ifBlank { row.optString("place").ifBlank { "സ്ഥലം ചേർത്തിട്ടില്ല" } }
        }

        fun pick(rows: List<JSONObject>): JSONObject? =
            if (rows.isEmpty()) null else rows[random.nextInt(rows.size)]

        val featured = pick(eligible.filter { it.optLong("category_id") in featuredIds })
        val latestRows = eligible.filter { it.optLong("category_id") in latestIds }.take(3)

        val popularRows = try {
            val popular = JSONArray(post(
                "rpc/get_popular_search_categories",
                JSONObject().put("p_days", 30).put("p_limit", 50)
            ))
            (0 until popular.length()).mapNotNull { popular.optJSONObject(it) }
        } catch (_: Exception) { emptyList() }
        val popularRow = popularRows.firstOrNull { it.optLong("category_id", it.optLong("id")) in searchIds }
        val fallbackSearch = categories.filter { it.id in searchIds }
        val searchName = popularRow?.optString("name")?.takeIf { it.isNotBlank() }
            ?: fallbackSearch.takeIf { it.isNotEmpty() }?.let { it[random.nextInt(it.size)].name }.orEmpty()

        val totalCount = try {
            val connection = (URL(
                BASE + "/rest/v1/items?select=id&status=eq.published&hidden=eq.false"
            ).openConnection() as HttpURLConnection)
            try {
                connection.requestMethod = "HEAD"
                connection.connectTimeout = 12000
                connection.readTimeout = 18000
                connection.setRequestProperty("apikey", API_KEY)
                connection.setRequestProperty("Authorization", "Bearer " + API_KEY)
                connection.setRequestProperty("Prefer", "count=exact")
                val code = connection.responseCode
                if (code !in 200..299) throw ApiHttpException(code, "Published item count unavailable")
                connection.getHeaderField("Content-Range")?.substringAfterLast('/')?.toIntOrNull()
                    ?: throw IllegalStateException("Supabase did not return an exact item count")
            } finally { connection.disconnect() }
        } catch (_: Exception) {
            allPublishedEntries().size
        }.let { (it - websiteHiddenCount).coerceAtLeast(0) }

        val sharedMostSearched = try {
            val connection = (URL(BASE + "/functions/v1/dynamic-home-slide").openConnection() as HttpURLConnection)
            try {
                connection.requestMethod = "GET"
                connection.connectTimeout = 8000
                connection.readTimeout = 10000
                connection.setRequestProperty("apikey", API_KEY)
                connection.setRequestProperty("Authorization", "Bearer " + API_KEY)
                connection.setRequestProperty("Cache-Control", "no-cache, no-store")
                val code = connection.responseCode
                if (code !in 200..299) throw IllegalStateException("Dynamic slide snapshot unavailable")
                val payload = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
                payload.optString("mostSearched").takeIf { it.isNotBlank() && it != "null" }
            } finally { connection.disconnect() }
        } catch (_: Exception) { null }

        DynamicHomeSlide(
            headerTitle = titles.optString("header").ifBlank { "Punnukaran ആപ്പിലെ പുതിയ വിവരങ്ങൾ" },
            featuredLabel = titles.optString("today").ifBlank { "കൂടുതൽ ശ്രദ്ധിക്കപ്പെട്ടത്" },
            latestLabel = titles.optString("popular").ifBlank { "പുതിയതായി ചേർത്തവർ" },
            searchLabel = titles.optString("latest").ifBlank { "കൂടുതൽ തിരഞ്ഞത്" },
            totalLabel = titles.optString("total").ifBlank { "ലഭ്യമായ വിവരങ്ങൾ" },
            featuredName = featured?.optString("title").orEmpty(),
            featuredPlace = featured?.optString("place").orEmpty(),
            featuredOperation = featured?.let(::operation).orEmpty(),
            latest = latestRows.map { row ->
                DynamicListing(row.optString("title"), "")
            },
            mostSearched = sharedMostSearched ?: searchName,
            totalItems = totalCount,
            totalCategories = categories.size
        )
    }

    suspend fun sliders(): List<String> {
        val a = JSONArray(get("settings?select=value&key=eq.home_slider_images"))
        if (a.length() == 0) return emptyList()
        return try {
            val raw = a.getJSONObject(0).opt("value")
            val v = when(raw) { is JSONArray -> raw; is String -> JSONArray(raw); else -> JSONArray() }
            (0 until v.length()).mapNotNull { i ->
                val item = v.opt(i)
                val url = when(item) { is JSONObject -> item.optString("url"); is String -> item; else -> "" }
                url.takeIf { it.startsWith("https://") || it.startsWith("http://") }
            }.take(5)
        } catch (error: Exception) {
            throw IllegalStateException("Home slider settings could not be parsed", error)
        }
    }
    private suspend fun post(path:String,payload:JSONObject,prefer:String="return=minimal",ignoreDuplicate:Boolean=false):String = withContext(Dispatchers.IO) {
        val c=URL(BASE+"/rest/v1/"+path).openConnection() as HttpURLConnection
        try {
            c.requestMethod="POST";c.connectTimeout=12000;c.readTimeout=18000;c.doOutput=true
            c.setRequestProperty("apikey",API_KEY);c.setRequestProperty("Authorization","Bearer "+API_KEY)
            c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Prefer",prefer)
            c.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val code=c.responseCode;val stream=if(code in 200..299)c.inputStream else c.errorStream
            val body=stream.bufferedReader().use { it.readText() }
            if(code==409&&ignoreDuplicate)return@withContext body
            if(code !in 200..299)throw ApiHttpException(code,"Supabase ("+code+"): "+body.take(240))
            body
        } finally { c.disconnect() }
    }
    suspend fun trackItemView(itemId:Long,visitorId:String) {
        // Insert-only avoids SELECT privileges required by PostgREST upsert; duplicate daily views are harmless.
        post("item_views",JSONObject().put("item_id",itemId).put("visitor_id",visitorId),"return=minimal",true)
    }
    suspend fun trackSearchCategory(categoryId:Long,visitorId:String) {
        // Keep analytics rows private; treat the unique daily duplicate as an already-recorded event.
        post("search_events",JSONObject().put("category_id",categoryId).put("visitor_id",visitorId),"return=minimal",true)
    }
    suspend fun activeDailyPoll(): PollSummary? = withContext(Dispatchers.IO) {
        val now = java.time.Instant.now().toString()
        val encodedNow = URLEncoder.encode(now, "UTF-8")
        val rows = JSONArray(get(
            "daily_polls?select=id,question,options,starts_at,ends_at,comments_enabled&status=eq.active&starts_at=lte.$encodedNow&ends_at=gt.$encodedNow&order=starts_at.desc&limit=1"
        ))
        if (rows.length() == 0) return@withContext null
        parseDailyPoll(rows.getJSONObject(0))
    }

    suspend fun activeDailyPollById(pollId: String): PollSummary? = withContext(Dispatchers.IO) {
        if (!pollId.matches(Regex("[0-9a-fA-F-]{36}"))) return@withContext null
        val rows = JSONArray(get(
            "daily_polls?select=id,question,options,starts_at,ends_at,comments_enabled&id=eq.${URLEncoder.encode(pollId, "UTF-8")}&status=eq.active&limit=1"
        ))
        if (rows.length() == 0) null else parseDailyPoll(rows.getJSONObject(0))
    }

    private fun parseDailyPoll(row: JSONObject): PollSummary {
        val rawOptions = row.optJSONArray("options") ?: JSONArray()
        val options = (0 until rawOptions.length()).map { rawOptions.optString(it).trim() }.filter { it.isNotBlank() }
        return PollSummary(
            id = row.optString("id"),
            question = row.optString("question"),
            options = options,
            startsAt = row.optString("starts_at"),
            endsAt = row.optString("ends_at"),
            commentsEnabled = row.optBoolean("comments_enabled", true)
        )
    }

    suspend fun castDailyPollVote(pollId: String, optionIndex: Int, deviceId: String): Boolean {
        val response = JSONObject(post(
            "rpc/cast_daily_poll_vote",
            JSONObject().put("p_poll_id", pollId).put("p_option_index", optionIndex).put("p_voter_id", deviceId),
            "return=representation"
        ))
        return response.optBoolean("accepted", false)
    }

    suspend fun dailyPollResults(pollId: String, deviceId: String): List<PollResult> {
        val rows = JSONArray(post(
            "rpc/get_daily_poll_results",
            JSONObject().put("p_poll_id", pollId).put("p_voter_id", deviceId),
            "return=representation"
        ))
        return (0 until rows.length()).map { index ->
            val row = rows.getJSONObject(index)
            PollResult(row.optInt("option_index"), row.optInt("votes_count"))
        }
    }

    suspend fun dailyPollComments(pollId: String): List<PollComment> {
        val rows = JSONArray(get(
            "daily_poll_comments?select=id,display_name,place,body,created_at&poll_id=eq.${URLEncoder.encode(pollId, "UTF-8")}&status=eq.published&order=created_at.desc&limit=20"
        ))
        return (0 until rows.length()).map { index ->
            val row = rows.getJSONObject(index)
            PollComment(row.optString("id"), row.optString("display_name"), row.optString("place"), row.optString("body"), row.optString("created_at"))
        }
    }

    suspend fun addDailyPollComment(pollId: String, name: String, place: String, body: String, deviceId: String) {
        post(
            "daily_poll_comments",
            JSONObject().put("poll_id", pollId).put("display_name", name.trim())
                .put("place", place.trim()).put("body", body.trim()).put("device_id", deviceId),
            "return=minimal"
        )
    }

    suspend fun appOnlySettings(): AppOnlySettings {
        val a = JSONArray(get("settings?select=value&key=eq.app_only_settings"))
        if (a.length() == 0) return AppOnlySettings()
        val raw = a.getJSONObject(0).opt("value")
        val o = when (raw) {
            is JSONObject -> raw
            is String -> try { JSONObject(raw) } catch (_: Exception) { JSONObject() }
            else -> JSONObject()
        }
        return AppOnlySettings(
            homeSlider = o.optBoolean("homeSlider", true),
            dynamicCards = o.optBoolean("dynamicCards", true),
            search = o.optBoolean("search", true),
            bottomNav = o.optBoolean("bottomNav", true),
            pushNotifications = o.optBoolean("pushNotifications", true),
            launchingSoonEnabled = o.optBoolean("launchingSoonEnabled", true),
            launchingSoonText = o.optString("launchingSoonText", "LAUNCHING SOON"),
            launchingSoonInfo = o.optString("launchingSoonInfo", ""),
            maintenance = o.optBoolean("maintenance", false),
            maintenanceMessage = o.optString("maintenanceMessage").takeIf { it.isNotBlank() } ?: "ആപ്പ് താൽക്കാലികമായി പരിപാലനത്തിലാണ്.",
            versionNotice = o.optString("versionNotice"),
            latestVersionCode = o.optInt("latestVersionCode", 0),
            minimumSupportedVersionCode = o.optInt("minimumSupportedVersionCode", 0),
            forceUpdate = o.optBoolean("forceUpdate", false),
            updateMessage = o.optString("updateMessage")
        )
    }
    suspend fun approvedSearchAliases(): ApprovedSearchAliases {
        val rows=JSONArray(get("search_aliases?select=target_type,target_id,alias&status=eq.approved"))
        val categories=mutableMapOf<Long,MutableList<String>>()
        val items=mutableMapOf<Long,MutableList<String>>()
        for(i in 0 until rows.length()) {
            val row=rows.getJSONObject(i)
            val id=row.optLong("target_id",-1L)
            val alias=row.optString("alias").trim()
            if(id<=0L||alias.isBlank()) continue
            when(row.optString("target_type")) {
                "category" -> categories.getOrPut(id){ mutableListOf() }.add(alias)
                "item" -> items.getOrPut(id){ mutableListOf() }.add(alias)
            }
        }
        return ApprovedSearchAliases(categories.mapValues{it.value.distinct()},items.mapValues{it.value.distinct()})
    }
    suspend fun searchAliasesCustom(): Map<Long, String> {
        val rows = JSONArray(get("settings?select=value&key=eq.search_aliases_custom"))
        if (rows.length() == 0) return emptyMap()
        val raw = rows.getJSONObject(0).opt("value")
        val json = when (raw) {
            is JSONObject -> raw
            is String -> try { JSONObject(raw) } catch (_: Exception) { JSONObject() }
            else -> JSONObject()
        }
        return buildMap {
            val keys = json.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                val id = key.toLongOrNull() ?: continue
                val value = json.optString(key).trim()
                if (value.isNotBlank()) put(id, value)
            }
        }
    }
    suspend fun homeConfig(): HomeConfig {
        val a = JSONArray(get("settings?select=key,value&key=in.%28home_page_copy%2Chome_feature_titles%2Chome_popular_terms%29"))
        var copy=JSONObject(); var titles=JSONObject(); var terms=emptyList<String>()
        for(i in 0 until a.length()) {
            val row=a.getJSONObject(i); val key=row.optString("key"); val raw=row.opt("value")
            val obj=when(raw) { is JSONObject -> raw; is String -> try { JSONObject(raw) } catch (_:Exception) { JSONObject() }; else -> JSONObject() }
            when(key) {
                "home_page_copy" -> copy=obj
                "home_feature_titles" -> titles=obj
                "home_popular_terms" -> {
                    terms=when(raw) {
                        is JSONArray -> (0 until raw.length()).map { raw.optString(it).trim() }.filter { it.isNotBlank() }.take(30)
                        is String -> raw.split(Regex("[\n,;]+")).map { it.trim() }.filter { it.isNotBlank() }.take(30)
                        else -> terms
                    }
                }
            }
        }
        return HomeConfig(
            copy.optString("categoryHeading").takeIf{it.isNotBlank()} ?: "ആവശ്യമുള്ളത് തിരഞ്ഞെടുക്കൂ",
            copy.optString("comingSoon").takeIf{it.isNotBlank()} ?: "Coming Soon",
            copy.optString("joinLine1").takeIf{it.isNotBlank()} ?: "നിങ്ങൾക്കും ചേരാം",
            copy.optString("joinLine2").takeIf{it.isNotBlank()} ?: "നാടിന്റെ ഡയറക്ടറിയിൽ",
            copy.optString("joinButton").takeIf{it.isNotBlank()} ?: "വിവരങ്ങൾ ചേർക്കുക",
            titles.optString("today").takeIf{it.isNotBlank()} ?: "ഇന്ന് ശ്രദ്ധിക്കപ്പെട്ടത്",
            titles.optString("popular").takeIf{it.isNotBlank()} ?: "കൂടുതൽ വിവരങ്ങളുള്ള വിഭാഗങ്ങൾ",
            titles.optString("latest").takeIf{it.isNotBlank()} ?: "പുതിയതായി ചേർത്തത്",
            terms
        )
    }
    private fun parse(o: JSONObject) = Entry(o.getLong("id"), o.optLong("category_id"), o.optString("title"),
        o.optString("subtitle").takeIf { it.isNotBlank() && it != "null" },
        o.optString("place").takeIf { it.isNotBlank() && it != "null" },
        o.optString("phone").takeIf { it.isNotBlank() && it != "null" },
        o.optString("whatsapp").takeIf { it.isNotBlank() && it != "null" },
        o.optString("body").takeIf { it.isNotBlank() && it != "null" },
        o.optString("fields").takeIf { it.isNotBlank() && it != "null" },
        o.optString("image_url").takeIf { it.startsWith("http") }, o.optBoolean("unconfirmed"))
    suspend fun entriesForCategories(ids: Collection<Long>): List<Entry> {
        val categoryIds = ids.distinct().filter { it > 0L }
        if (categoryIds.isEmpty()) return emptyList()
        val f = "id,category_id,title,subtitle,place,phone,whatsapp,body,fields,image_url,unconfirmed"
        val filter = categoryIds.joinToString(",")
        val a = JSONArray(get("items?select=" + f + "&category_id=in.(" + filter + ")&status=eq.published&hidden=eq.false&order=updated_at.desc&limit=1000"))
        return (0 until a.length()).map { parse(a.getJSONObject(it)) }.distinctBy { it.id }
    }
    suspend fun entries(id: Long): List<Entry> {
        val f = "id,category_id,title,subtitle,place,phone,whatsapp,body,fields,image_url,unconfirmed"
        val a = JSONArray(get("items?select=" + f + "&category_id=eq." + id + "&status=eq.published&hidden=eq.false&order=updated_at.desc&limit=1000"))
        return (0 until a.length()).map { parse(a.getJSONObject(it)) }
    }
    suspend fun sendMessage(name: String, phone: String?, message: String) = withContext(Dispatchers.IO) {
        val c = (URL(BASE + "/rest/v1/messages").openConnection() as HttpURLConnection)
        try {
            c.requestMethod = "POST"; c.connectTimeout = 12000; c.readTimeout = 18000; c.doOutput = true
            c.setRequestProperty("apikey", API_KEY)
            c.setRequestProperty("Authorization", "Bearer " + API_KEY)
            c.setRequestProperty("Content-Type", "application/json")
            c.setRequestProperty("Prefer", "return=minimal")
            val row = JSONObject().put("name",name).put("phone",phone ?: JSONObject.NULL).put("message",message)
            c.outputStream.use { it.write(row.toString().toByteArray(Charsets.UTF_8)) }
            val code=c.responseCode
            if(code !in 200..299) error("അഭ്യർത്ഥന അയക്കാനായില്ല.")
        } finally { c.disconnect() }
    }
    suspend fun submit(row: JSONObject) = withContext(Dispatchers.IO) {
        val c = (URL(BASE + "/rest/v1/items").openConnection() as HttpURLConnection)
        try {
            c.requestMethod = "POST"; c.connectTimeout = 12000; c.readTimeout = 18000; c.doOutput = true
            c.setRequestProperty("apikey", API_KEY)
            c.setRequestProperty("Authorization", "Bearer " + API_KEY)
            c.setRequestProperty("Content-Type", "application/json")
            c.setRequestProperty("Prefer", "return=minimal")
            c.outputStream.use { it.write(row.toString().toByteArray(Charsets.UTF_8)) }
            val code = c.responseCode
            if (code !in 200..299) {
                val message = c.errorStream?.bufferedReader()?.use { it.readText() } ?: "Submission failed"
                throw ApiHttpException(code, "അയക്കാനായില്ല: " + message.take(240))
            }
        } finally { c.disconnect() }
    }
    suspend fun search(term: String): List<Entry> {
        val cleaned = term.trim().replace("*", " ").replace(",", " ").replace("(", " ").replace(")", " ")
        val terms = SearchLanguage.variants(cleaned)
        if (terms.isEmpty()) return emptyList()
        val fields = listOf("title", "subtitle", "place", "body", "fields", "phone", "whatsapp")
        val conditions = terms.flatMap { value ->
            val safe = value.replace("*", " ").replace(",", " ").replace("(", " ").replace(")", " ").trim()
            fields.map { "$it.ilike.*$safe*" }
        }
        val filter = URLEncoder.encode("(" + conditions.joinToString(",") + ")", "UTF-8")
        val select = "id,category_id,title,subtitle,place,phone,whatsapp,body,fields,image_url,unconfirmed"
        val startedAt = SystemClock.elapsedRealtime()
        val a = JSONArray(get("items?select=" + select + "&status=eq.published&hidden=eq.false&or=" + filter + "&order=updated_at.desc&limit=60"))
        val results = uniqueEntries((0 until a.length()).map { parse(a.getJSONObject(it)) })
        // Record duration and count only; never log the user's search text or personal data.
        Log.d("PunnukaranSearch", "Completed in ${SystemClock.elapsedRealtime() - startedAt} ms; results=${results.size}; variants=${terms.size}")
        return results
    }
}

