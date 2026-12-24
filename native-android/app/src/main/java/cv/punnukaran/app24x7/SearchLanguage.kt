package cv.punnukaran.app24x7

import java.text.Normalizer
import java.util.Locale

/** Shared Malayalam/Manglish matching used by home autocomplete and full search. */
// Phrase expansion is deliberately longest-first to preserve mixed location queries.
internal object SearchLanguage {
    private val aliases = linkedMapOf(
        "tea shop" to "ചായക്കട", "tea" to "ചായക്കട", "chai" to "ചായക്കട", "chaya" to "ചായക്കട", "chaaya" to "ചായക്കട",
        "chayakkada" to "ചായക്കട", "chaya kada" to "ചായക്കട", "chaayakkada" to "ചായക്കട",
        "kappi" to "കാപ്പി", "kaapi" to "കാപ്പി", "coffee" to "കാപ്പി",
        "pazham" to "പഴം", "banana" to "പഴം", "vazhapazham" to "വാഴപ്പഴം",
        "ari" to "അരി", "rice" to "അരി", "choru" to "ചോറ്",
        "thenga" to "തേങ്ങ", "tenga" to "തേങ്ങ", "coconut" to "തേങ്ങ",
        "viraku" to "വിറക്", "virak" to "വിറക്", "wood" to "വിറക്",
        "bakery" to "ബേക്കറി", "bekari" to "ബേക്കറി", "hotel" to "ഹോട്ടൽ",
        "restaurant" to "ഹോട്ടൽ", "grocery" to "പലചരക്ക്", "palacharakku" to "പലചരക്ക്",
        "fancy" to "ഫാൻസി", "fancy shop" to "ഫാൻസി", "mobile" to "മൊബൈൽ",
        "marunnu kada" to "മെഡിക്കൽ ഷോപ്പ്", "marunnukada" to "മെഡിക്കൽ ഷോപ്പ്",
        "asupathri" to "ആശുപത്രി", "ambulance" to "ആംബുലൻസ്",
        "electrician" to "ഇലക്ട്രീഷ്യൻ", "plumber" to "പ്ലംബർ",
        "asari" to "ആശാരി", "mechanic" to "മെക്കാനിക്",
        "pickle" to "അച്ചാർ", "achar" to "അച്ചാർ", "cake" to "കേക്ക്",
        "masjid" to "പള്ളി", "mosque" to "പള്ളി", "temple" to "ക്ഷേത്രം",
        "church" to "ചർച്ച്", "auto" to "ഓട്ടോ", "taxi" to "ടാക്സി",
        "bus" to "ബസ്", "blood donor" to "രക്തദാതാവ്"
    )

    // Mirrors the category alias map used by the public website's app.js.
    private val categoryAliases = mapOf(
        12L to "emergency urgent help police fire ambulance forest snake catcher dog catcher",
        7L to "driver taxi car auto rickshaw traveller pickup tipper tourist bus",
        6L to "hospital healthcare health clinic dental dentist lab laboratory pharmacy medical doctor ambulance eye hospital home nurse physiotherapy",
        4L to "workers labour labourer jobs services electrician plumber carpenter mason painter welder mechanic construction tile worker ac technician helper photographer tent worker well worker fisherman slab wall cleaner tailor aluminium fabrication interlock worker",
        5L to "shops shop business store establishment supermarket grocery bakery hotel restaurant clothing textile mobile phone electronics workshop building materials medical shop vegetable shop optical eyewear fish meat barber salon tea shop thattukada car detailing akshaya online service fancy jewellery glass footwear shoe gift courier auditorium gas agency flex printing cycle tile iron scrap solar hardware cement pollution testing bank aluminium fabrication interlock car showroom bike showroom fast food juice flower shop religious items sports shop bag shop wood mill flour mill",
        98L to "homemade home made products pickle pickles cake baking clothes dress",
        8L to "bus time bus timing bus schedule timetable route",
        9L to "government office panchayat village office krishi bhavan post office electricity board water authority",
        10L to "education school anganwadi nursery lp up school high school higher secondary college madrasa tuition training centre",
        137L to "catering food service", 138L to "event management auditorium function hall convention centre",
        144L to "real estate property land house rent sale broker",
        149L to "cottage industry small scale industry local products milk curd papad chicken eggs coconut",
        164L to "tourism travel tourist places sightseeing", 3L to "local events festivals celebrations",
        11L to "places of worship temple church mosque masjid", 97L to "clubs voluntary organisations association ngo",
        25L to "festival utsavam temple festival", 26L to "church festival perunnal", 27L to "nercha",
        28L to "religious events", 29L to "public events programmes", 30L to "cultural programmes",
        31L to "electrician electrical wiring", 32L to "plumber plumbing", 33L to "carpenter woodwork",
        34L to "painter painting", 35L to "welder welding", 36L to "mechanic",
        37L to "construction workers building workers mason", 38L to "tile workers tiler",
        39L to "ac technician air conditioner ac repair", 135L to "helper workers",
        139L to "photographer photography", 142L to "tent workers pandal workers",
        143L to "well workers well digging", 145L to "fishermen fishing workers", 146L to "slab wall",
        41L to "cleaning workers cleaners", 42L to "other workers", 112L to "tailor tailoring",
        133L to "aluminium fabrication worker", 132L to "interlock workers paving",
        43L to "grocery groceries supermarket", 44L to "bakery bakeries", 45L to "hotel hotels",
        46L to "restaurant restaurants", 47L to "textile shop clothes shop garments",
        48L to "mobile shop phone shop", 49L to "electronics electronic shop", 50L to "workshop garage",
        51L to "building materials construction materials", 52L to "medical shop pharmacy",
        136L to "vegetables vegetable shop", 141L to "spectacles optical shop eyewear",
        147L to "fish shop seafood", 148L to "meat shop butcher", 53L to "other shops",
        96L to "barber shop salon hair cutting", 103L to "tea shop street food",
        108L to "car detailing car wash", 107L to "akshaya centre", 109L to "online service centre",
        113L to "fancy store accessories", 114L to "jewellery jewelry gold shop", 115L to "glass shop",
        116L to "shoe shop footwear", 117L to "gift shop gifts", 118L to "courier",
        119L to "auditorium hall", 120L to "gas agency", 121L to "flex printing printing shop",
        122L to "cycle shop bicycle", 123L to "tile shop", 124L to "iron shop steel",
        125L to "scrap shop", 126L to "solar dealer", 127L to "hardware cement shop",
        128L to "pollution testing vehicle emission test", 130L to "bank atm",
        134L to "aluminium fabrication shop", 131L to "interlock shop", 155L to "car showroom",
        157L to "bike showroom motorcycle showroom", 156L to "fast food", 159L to "juice shop",
        153L to "flower shop florist", 154L to "religious items shop", 158L to "sports shop",
        152L to "bag shop luggage", 160L to "wood mill timber mill saw mill",
        161L to "flour mill flower mill", 54L to "hospital", 55L to "clinic",
        56L to "dental clinic dentist", 57L to "lab laboratory", 58L to "pharmacy medical store",
        59L to "private doctor consultant", 60L to "ambulance service", 140L to "eye hospital ophthalmology",
        162L to "home nurse nursing", 163L to "physiotherapy physio", 61L to "car taxi",
        62L to "auto rickshaw tuk tuk", 63L to "traveller van", 64L to "tourist bus",
        67L to "pickup", 68L to "tipper lorry", 69L to "other vehicles",
        70L to "Edakkara", 71L to "Chavakkad", 72L to "Kunnamkulam", 73L to "Althara",
        95L to "Chemmannur", 74L to "panchayat local government", 75L to "village office",
        76L to "krishi bhavan agriculture office", 77L to "post office", 78L to "electricity board kseb",
        79L to "water authority", 80L to "other offices", 81L to "anganwadi nursery preschool",
        82L to "primary school elementary school", 83L to "high school higher secondary school",
        84L to "college", 85L to "madrasa", 86L to "tuition coaching training centre",
        87L to "temple", 88L to "church", 89L to "mosque masjid", 90L to "other worship places",
        91L to "police station", 92L to "fire force fire station", 93L to "ambulance",
        94L to "police control room", 104L to "forest department", 105L to "snake catcher snake rescuer",
        106L to "dog catcher", 111L to "bike workshop motorcycle repair",
        110L to "car workshop car repair garage", 129L to "bike puncture tyre repair",
        99L to "pickles achar", 100L to "cake making cakes", 101L to "clothes garments",
        102L to "others", 150L to "local milk curd", 151L to "papad pappadam",
        165L to "local chicken eggs poultry", 166L to "coconut"
    )

    private fun normalize(value: String): String =
        Normalizer.normalize(value, Normalizer.Form.NFKC).lowercase(Locale.ROOT)
            .replace(Regex("[^\\p{L}\\p{N}]+"), " ").trim().replace(Regex("\\s+"), " ")

    private fun romanizeMalayalam(value: String): String {
        val independent = mapOf('അ' to "a", 'ആ' to "aa", 'ഇ' to "i", 'ഈ' to "ee", 'ഉ' to "u", 'ഊ' to "oo", 'ഋ' to "ri", 'എ' to "e", 'ഏ' to "e", 'ഐ' to "ai", 'ഒ' to "o", 'ഓ' to "o", 'ഔ' to "au")
        val consonants = mapOf('ക' to "k", 'ഖ' to "kh", 'ഗ' to "g", 'ഘ' to "gh", 'ങ' to "ng", 'ച' to "ch", 'ഛ' to "chh", 'ജ' to "j", 'ഝ' to "jh", 'ഞ' to "nj", 'ട' to "t", 'ഠ' to "th", 'ഡ' to "d", 'ഢ' to "dh", 'ണ' to "n", 'ത' to "th", 'ഥ' to "th", 'ദ' to "d", 'ധ' to "dh", 'ന' to "n", 'പ' to "p", 'ഫ' to "ph", 'ബ' to "b", 'ഭ' to "bh", 'മ' to "m", 'യ' to "y", 'ര' to "r", 'റ' to "r", 'ല' to "l", 'ള' to "l", 'ഴ' to "zh", 'വ' to "v", 'ശ' to "sh", 'ഷ' to "sh", 'സ' to "s", 'ഹ' to "h")
        val signs = mapOf('ാ' to "aa", 'ി' to "i", 'ീ' to "ee", 'ു' to "u", 'ൂ' to "oo", 'ൃ' to "ri", 'െ' to "e", 'േ' to "e", 'ൈ' to "ai", 'ൊ' to "o", 'ോ' to "o", 'ൌ' to "au")
        val chillus = mapOf('ൺ' to "n", 'ൻ' to "n", 'ർ' to "r", 'ൽ' to "l", 'ൾ' to "l", 'ൿ' to "k")
        val chars = value.lowercase(Locale.ROOT).toList()
        val out = StringBuilder()
        chars.forEachIndexed { index, ch ->
            when {
                chillus.containsKey(ch) -> out.append(chillus[ch])
                independent.containsKey(ch) -> out.append(independent[ch])
                consonants.containsKey(ch) -> {
                    out.append(consonants[ch])
                    if (chars.getOrNull(index + 1) != '്') out.append('a')
                }
                signs.containsKey(ch) -> {
                    if (out.endsWith("a")) out.setLength(out.length - 1)
                    out.append(signs[ch])
                }
                ch == '്' -> if (out.endsWith("a")) out.setLength(out.length - 1)
                ch in 'a'..'z' || ch in '0'..'9' -> out.append(ch)
                ch.isWhitespace() -> out.append(' ')
            }
        }
        return out.toString().replace(Regex("\\s+"), " ").trim()
    }

    private fun phoneticKey(value: String): String =
        value.replace("thh", "t").replace("th", "t").replace('d', 't')
            .replace('b', 'p').replace('g', 'k')
            .replace(Regex("[aeiou]+$"), "")

    fun matchesText(haystack: String, query: String): Boolean {
        val h = haystack.lowercase(Locale.ROOT)
        val q = query.lowercase(Locale.ROOT).trim()
        if (q.isBlank()) return false
        val words = q.split(Regex("\\s+")).filter { it.isNotBlank() }
        if (h.contains(q) || words.all(h::contains)) return true
        // Expand complete Manglish/English phrases before matching Malayalam category names.
        val expandedQueries = variants(query).map(::normalize).filter { it.isNotBlank() }
        if (expandedQueries.any { candidate ->
                h.contains(candidate) || candidate.split(Regex("\\s+")).all(h::contains)
            }) return true
        val roman = romanizeMalayalam(haystack)
        val romanQuery = romanizeMalayalam(query)
        val key = phoneticKey(roman)
        val queryKey = phoneticKey(romanQuery)
        return roman.contains(romanQuery) || (queryKey.length >= 1 && key.contains(queryKey))
    }

    fun variants(query: String): List<String> {
        val original = query.trim().replace(Regex("\\s+"), " ")
        val normalized = normalize(original)
        if (normalized.isBlank()) return emptyList()
        val expanded = linkedSetOf(original)
        if (normalized != original) expanded.add(normalized)
        // Replace longer phrases first so "tea shop" is not partially expanded as "tea".
        aliases.entries.sortedByDescending { normalize(it.key).length }.forEach { (alias, malayalam) ->
            val normalizedAlias = normalize(alias)
            if (normalized.contains(normalizedAlias)) {
                expanded.add(normalized.replace(normalizedAlias, malayalam))
                if (normalized == normalizedAlias) expanded.add(malayalam)
            }
        }
        return expanded.filter { normalize(it).length >= 2 }.take(8)
    }

    fun matchingCategories(categories: List<Cat>, query: String, customAliases: Map<Long, String> = emptyMap(), approvedAliases: Map<Long,List<String>> = emptyMap()): List<Cat> {
        val normalized = normalize(query)
        if (normalized.isBlank()) return emptyList()
        return categories.filter { category ->
            val aliasText = listOf(categoryAliases[category.id].orEmpty(), customAliases[category.id].orEmpty()).joinToString(" ")
            matchesText(category.name + " " + aliasText, query) || approvedAliases[category.id].orEmpty().any { matchesText(it,query) }
        }.take(8)
    }

    fun matchesCategory(categoryName: String, query: String): Boolean =
        matchesText(categoryName, query)
}
