package cv.punnukaran.app24x7

import java.text.Normalizer
import java.util.Locale

/**
 * Lightweight multilingual query expansion for the local directory.
 * Keep the user's original query and add Malayalam equivalents for common
 * English/Manglish terms. This runs locally and does not change stored data.
 */
internal object SearchLanguage {
    private val aliases = linkedMapOf(
        // Food, shops and daily needs
        "tea" to "ചായക്കട", "chai" to "ചായക്കട", "chaya" to "ചായക്കട", "chaaya" to "ചായക്കട",
        "chaya shop" to "ചായക്കട", "chaaya shop" to "ചായക്കട",
        "tea shop" to "ചായക്കട", "teashop" to "ചായക്കട", "tea stall" to "ചായക്കട",
        "chayakkada" to "ചായക്കട", "chaya kada" to "ചായക്കട", "chaayakkada" to "ചായക്കട",
        "chaaya kada" to "ചായക്കട", "chaya kadai" to "ചായക്കട", "chaaya kadai" to "ചായക്കട",
        "kappi" to "കാപ്പി", "kaapi" to "കാപ്പി", "coffee" to "കാപ്പി",
        "pazham" to "പഴം", "banana" to "പഴം", "vazhapazham" to "വാഴപ്പഴം",
        "ari" to "അരി", "rice" to "അരി", "choru" to "ചോറ്", "food" to "ഭക്ഷണം",
        "bakery" to "ബേക്കറി", "bekari" to "ബേക്കറി", "bake shop" to "ബേക്കറി",
        "hotel" to "ഹോട്ടൽ", "restaurant" to "ഹോട്ടൽ", "food" to "ഭക്ഷണം",
        "juice shop" to "ജ്യൂസ്", "cool bar" to "കൂൾബാർ", "coolbar" to "കൂൾബാർ",
        "grocery" to "പലചരക്ക്", "grocery shop" to "പലചരക്ക്",
        "provision store" to "പലചരക്ക്", "palacharakku" to "പലചരക്ക്",
        "supermarket" to "സൂപ്പർമാർക്കറ്റ്", "super market" to "സൂപ്പർമാർക്കറ്റ്",
        "vegetable shop" to "പച്ചക്കറി", "vegetables" to "പച്ചക്കറി",
        "fish shop" to "മത്സ്യം", "fish market" to "മത്സ്യം", "meat shop" to "ഇറച്ചി",
        "chicken shop" to "കോഴി", "fruit shop" to "പഴം",
        "fancy" to "ഫാൻസി", "fancy shop" to "ഫാൻസി", "textiles" to "ടെക്സ്റ്റൈൽസ്",
        "textile" to "ടെക്സ്റ്റൈൽസ്", "dress shop" to "വസ്ത്രം", "clothing" to "വസ്ത്രം",
        "mobile shop" to "മൊബൈൽ ഷോപ്പ്", "mobile" to "മൊബൈൽ",
        "electronics" to "ഇലക്ട്രോണിക്സ്", "hardware" to "ഹാർഡ്‌വെയർ",
        "stationery" to "സ്റ്റേഷനറി", "book shop" to "പുസ്തകശാല",
        "furniture" to "ഫർണിച്ചർ", "cement" to "സിമന്റ്", "paint shop" to "പെയിന്റ്",

        // Health and emergency
        "medical shop" to "മെഡിക്കൽ ഷോപ്പ്", "medical store" to "മെഡിക്കൽ ഷോപ്പ്",
        "pharmacy" to "മെഡിക്കൽ ഷോപ്പ്", "chemist" to "മെഡിക്കൽ ഷോപ്പ്",
        "marunnu kada" to "മെഡിക്കൽ ഷോപ്പ്", "marunnukada" to "മെഡിക്കൽ ഷോപ്പ്",
        "hospital" to "ആശുപത്രി", "asupathri" to "ആശുപത്രി",
        "clinic" to "ക്ലിനിക്ക്", "doctor" to "ഡോക്ടർ", "dentist" to "ദന്തഡോക്ടർ",
        "lab" to "ലാബ്", "laboratory" to "ലാബ്", "scan centre" to "സ്കാൻ സെന്റർ",
        "ambulance" to "ആംബുലൻസ്", "blood donor" to "രക്തദാതാവ്",
        "blood bank" to "രക്തദാതാവ്", "blood group" to "രക്തഗ്രൂപ്പ്",
        "raktham" to "രക്തം", "nurse" to "നഴ്സ്", "medical" to "മെഡിക്കൽ",
        "palliative" to "പാലിയേറ്റീവ്", "palliative care" to "പാലിയേറ്റീവ്",

        // Services and professionals
        "salon" to "സലൂൺ", "beauty parlour" to "ബ്യൂട്ടി പാർലർ",
        "beauty parlor" to "ബ്യൂട്ടി പാർലർ", "hair cutting" to "ബാർബർ",
        "barber" to "ബാർബർ", "tailor" to "ടെയിലർ", "tailoring" to "ടെയിലർ",
        "electrician" to "ഇലക്ട്രീഷ്യൻ", "plumber" to "പ്ലംബർ",
        "carpenter" to "ആശാരി", "asari" to "ആശാരി", "mechanic" to "മെക്കാനിക്",
        "workshop" to "വർക്ക്‌ഷോപ്പ്", "welding" to "വെൽഡിംഗ്",
        "ac service" to "എസി", "ac mechanic" to "എസി", "refrigerator" to "ഫ്രിഡ്ജ്",
        "washing machine" to "വാഷിംഗ് മെഷീൻ", "computer service" to "കമ്പ്യൂട്ടർ",
        "photography" to "ഫോട്ടോഗ്രാഫി", "photographer" to "ഫോട്ടോഗ്രാഫർ",
        "printing" to "പ്രിന്റിംഗ്", "flex printing" to "ഫ്ലെക്സ്",
        "internet" to "ഇന്റർനെറ്റ്", "cable tv" to "കേബിൾ",
        "catering" to "കാറ്ററിംഗ്", "event" to "ഇവന്റ്",

        // Transport, home and local services
        "auto" to "ഓട്ടോ", "autorickshaw" to "ഓട്ടോ",
        "auto rickshaw" to "ഓട്ടോ", "taxi" to "ടാക്സി", "cab" to "ടാക്സി",
        "bus" to "ബസ്", "travels" to "ട്രാവൽസ്", "travel" to "ട്രാവൽസ്",
        "rent a car" to "വാഹന വാടക", "car rental" to "വാഹന വാടക",
        "ambulance service" to "ആംബുലൻസ്", "water supply" to "വെള്ളം",
        "water tanker" to "വെള്ളം", "cleaning" to "ക്ലീനിംഗ്",
        "house cleaning" to "ക്ലീനിംഗ്", "pest control" to "പെസ്റ്റ് കൺട്രോൾ",
        "waste collection" to "മാലിന്യം", "building" to "കെട്ടിടം",
        "construction" to "നിർമ്മാണം", "architect" to "ആർക്കിടെക്റ്റ്",
        "interior" to "ഇന്റീരിയർ", "real estate" to "റിയൽ എസ്റ്റേറ്റ്",
        "property" to "സ്ഥലം", "rent" to "വാടക",

        // People, organisations and homemade products
        "club" to "ക്ലബ്", "arts club" to "ആർട്സ് ക്ലബ്",
        "library" to "ലൈബ്രറി", "masjid" to "പള്ളി", "mosque" to "പള്ളി",
        "temple" to "ക്ഷേത്രം", "church" to "ചർച്ച്",
        "association" to "അസോസിയേഷൻ", "charity" to "സന്നദ്ധ സംഘടന",
        "volunteer" to "സന്നദ്ധ പ്രവർത്തകർ", "homemade" to "വീട്ടിൽ ഉണ്ടാക്കിയത്",
        "home made" to "വീട്ടിൽ ഉണ്ടാക്കിയത്", "pickle" to "അച്ചാർ",
        "pickles" to "അച്ചാർ", "cake" to "കേക്ക്", "candle" to "മെഴുകുതിരി",
        "handmade" to "കൈത്തറി", "worker" to "തൊഴിലാളി",
        "job" to "ജോലി", "jobs" to "ജോലി", "tuition" to "ട്യൂഷൻ",
        "teacher" to "അധ്യാപകൻ", "computer class" to "കമ്പ്യൂട്ടർ ക്ലാസ്"
    )

    private val sortedAliases by lazy { aliases.entries.sortedByDescending { normalize(it.key).length } }

    private fun normalize(value: String): String {
        val compatible = Normalizer.normalize(value, Normalizer.Form.NFKC)
        return compatible.lowercase(Locale.ROOT)
            .replace(Regex("[^\\p{L}\\p{N}]+"), " ")
            .trim()
            .replace(Regex("\\s+"), " ")
    }

    fun variants(query: String): List<String> {
        val original = query.trim().replace(Regex("\\s+"), " ")
        val normalized = normalize(original)
        if (normalized.length < 2) return emptyList()

        val expanded = linkedSetOf<String>()
        expanded.add(original)
        if (normalized != original) expanded.add(normalized)

        // Replace matched phrases in-place first, preserving location and
        // other search terms (for example, "tea shop chavakkad" becomes
        // "ചായക്കട chavakkad" rather than losing "chavakkad").
        sortedAliases.forEach { (alias, malayalam) ->
                val phrase = normalize(alias)
                if (normalized == phrase) {
                    expanded.add(malayalam)
                    aliases.filterValues { it == malayalam }.keys.forEach(expanded::add)
                } else if (normalized.contains(phrase)) {
                    expanded.add(normalized.replace(phrase, malayalam))
                    expanded.add(malayalam)
                    aliases.filterValues { it == malayalam }.keys.forEach(expanded::add)
                }
            }

        return expanded.filter { normalize(it).length >= 2 }.take(8)
    }

    fun matchingCategories(categories: List<Cat>, query: String): List<Cat> {
        val normalizedQuery = normalize(query)
        if (normalizedQuery.length < 2) return emptyList()
        val needles = variants(query).map(::normalize).filter { it.length >= 2 }.distinct()
        return categories.filter { category ->
            val name = normalize(category.name)
            name.isNotBlank() && needles.any(name::contains)
        }.take(6)
    }

    fun matchesCategory(categoryName: String, query: String): Boolean {
        val category = normalize(categoryName)
        if (category.isBlank()) return false
        val normalizedQuery = normalize(query)
        if (normalizedQuery.length < 2) return false
        return variants(query).any { category.contains(normalize(it)) }
    }
}
