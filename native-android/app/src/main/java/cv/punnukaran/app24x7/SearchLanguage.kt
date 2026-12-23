package cv.punnukaran.app24x7

/**
 * Lightweight query expansion for common English and Manglish directory terms.
 * The original query is always retained; aliases only add extra candidates.
 */
internal object SearchLanguage {
    private val aliases = linkedMapOf(
        "tea shop" to "ചായക്കട", "teashop" to "ചായക്കട",
        "chayakkada" to "ചായക്കട", "chaya kada" to "ചായക്കട",
        "chaayakkada" to "ചായക്കട", "chaaya kada" to "ചായക്കട",
        "bakery" to "ബേക്കറി", "bekari" to "ബേക്കറി",
        "medical shop" to "മെഡിക്കൽ ഷോപ്പ്", "medical store" to "മെഡിക്കൽ ഷോപ്പ്",
        "marunnu kada" to "മെഡിക്കൽ ഷോപ്പ്", "marunnukada" to "മെഡിക്കൽ ഷോപ്പ്",
        "grocery" to "പലചരക്ക്", "grocery shop" to "പലചരക്ക്",
        "provision store" to "പലചരക്ക്", "palacharakku" to "പലചരക്ക്",
        "hotel" to "ഹോട്ടൽ", "restaurant" to "ഹോട്ടൽ",
        "salon" to "സലൂൺ", "beauty parlour" to "ബ്യൂട്ടി പാർലർ",
        "beauty parlor" to "ബ്യൂട്ടി പാർലർ",
        "tailor" to "ടെയിലർ", "tailoring" to "ടെയിലർ",
        "electrician" to "ഇലക്ട്രീഷ്യൻ", "plumber" to "പ്ലംബർ",
        "carpenter" to "ആശാരി",
        "auto" to "ഓട്ടോ", "autorickshaw" to "ഓട്ടോ",
        "auto rickshaw" to "ഓട്ടോ", "taxi" to "ടാക്സി", "cab" to "ടാക്സി",
        "ambulance" to "ആംബുലൻസ്",
        "blood donor" to "രക്തദാതാവ്", "blood bank" to "രക്തദാതാവ്",
        "hospital" to "ആശുപത്രി", "clinic" to "ക്ലിനിക്ക്",
        "mobile shop" to "മൊബൈൽ ഷോപ്പ്", "fancy" to "ഫാൻസി",
        "hardware" to "ഹാർഡ്‌വെയർ"
    )

    fun variants(query: String): List<String> {
        val original = query.trim().replace(Regex("\\s+"), " ")
        if (original.length < 2) return emptyList()
        val normalized = original.lowercase()
        val expanded = linkedSetOf(original)
        aliases[normalized]?.let(expanded::add)
        aliases.forEach { (alias, malayalam) ->
            if (normalized == alias || normalized.contains(alias)) expanded.add(malayalam)
        }
        return expanded.filter { it.length >= 2 }.take(4)
    }

    fun matchesCategory(categoryName: String, query: String): Boolean {
        if (categoryName.contains(query.trim(), ignoreCase = true)) return true
        return variants(query).drop(1).any { categoryName.contains(it, ignoreCase = true) }
    }
}
