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

    suspend fun dynamicHomeSlide(): DynamicHomeSlide = withContext(Dispatchers.IO) {
        val c = (URL(BASE + "/functions/v1/dynamic-home-slide").openConnection() as HttpURLConnection)
        try {
            c.requestMethod = "GET"
            c.connectTimeout = 12000
            c.readTimeout = 18000
            c.setRequestProperty("apikey", API_KEY)
            c.setRequestProperty("Authorization", "Bearer " + API_KEY)
            c.setRequestProperty("Accept", "application/json")
            val code = c.responseCode
            val stream = if (code in 200..299) c.inputStream else c.errorStream
            val body = stream.bufferedReader().use { it.readText() }
            if (code !in 200..299) throw ApiHttpException(code, "Dynamic slide: " + body.take(200))
            val root = JSONObject(body)
            val featured = root.optJSONObject("featured") ?: JSONObject()
            val latestJson = root.optJSONArray("latest") ?: JSONArray()
            val latest = (0 until latestJson.length()).mapNotNull { i ->
                val row = latestJson.optJSONObject(i) ?: return@mapNotNull null
                val title = row.optString("title").trim()
                if (title.isBlank()) null else DynamicListing(title, row.optString("place"))
            }
            val totals = root.optJSONObject("totals") ?: JSONObject()
            val titles = root.optJSONObject("titles") ?: JSONObject()
            // The same Admin Panel settings used by the website override slide labels in the app.
            val adminTitles = try {
                val settings = JSONArray(get("settings?select=value&key=eq.home_feature_titles"))
                if (settings.length() == 0) JSONObject() else {
                    val raw = settings.getJSONObject(0).opt("value")
                    when (raw) {
                        is JSONObject -> raw
                        is String -> JSONObject(raw)
                        else -> JSONObject()
                    }
                }
            } catch (_: Exception) { JSONObject() }
            DynamicHomeSlide(
                headerTitle = adminTitles.optString("header").ifBlank { "Punnukaran ആപ്പിലെ പുതിയ വിവരങ്ങൾ" },
                featuredLabel = adminTitles.optString("today").ifBlank { titles.optString("featured").ifBlank { "കൂടുതൽ ശ്രദ്ധിക്കപ്പെട്ടത്" } },
                latestLabel = adminTitles.optString("popular").ifBlank { titles.optString("latest").ifBlank { "പുതിയതായി ചേർത്തവർ" } },
                searchLabel = adminTitles.optString("latest").ifBlank { titles.optString("search").ifBlank { "കൂടുതൽ തിരഞ്ഞത്" } },
                totalLabel = adminTitles.optString("total").ifBlank { titles.optString("total").ifBlank { "ലഭ്യമായ വിവരങ്ങൾ" } },
                featuredName = featured.optString("title"),
                featuredPlace = featured.optString("place"),
                featuredOperation = featured.optString("operation"),
                latest = latest,
                mostSearched = root.optString("mostSearched"),
                totalItems = totals.optInt("items"),
                totalCategories = totals.optInt("categories")
            )
        } finally { c.disconnect() }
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
            }.take(9)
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

