package cv.punnukaran.app24x7

import java.text.Normalizer
import java.util.Locale

/**
 * Malayalam ↔ English meaning-based search.
 * Supports Malayalam, English meaning equivalents, and common Manglish spellings.
 */
internal object SearchLanguage {
    // Common Manglish spellings used by local users.
    private val manglishPairs = listOf(
        "thengaa" to "തേങ്ങ", "thenga" to "തേങ്ങ",
        "chaayakkada" to "ചായക്കട", "chayakkada" to "ചായക്കട", "chayakada" to "ചായക്കട",
        "aashupathri" to "ആശുപത്രി", "aasupathri" to "ആശുപത്രി", "asupathri" to "ആശുപത്രി",
        "marunnukada" to "മരുന്നുകട", "marunnu" to "മരുന്ന്",
        "thattukada" to "തട്ടുകട", "kadakal" to "കടകൾ", "kada" to "കട",
        "pazham" to "പഴം", "ari" to "അരി", "veedu" to "വീട്",
        "palli" to "പള്ളി", "meen" to "മീൻ", "mutta" to "മുട്ട",
        "paal" to "പാൽ", "vellam" to "വെള്ളം", "irachi" to "ഇറച്ചി",
        "pachakkari" to "പച്ചക്കറി", "achaar" to "അച്ചാർ", "achar" to "അച്ചാർ",
        "vilakku" to "വിളക്ക്", "vandi" to "വണ്ടി", "thozhilali" to "തൊഴിലാളി",
        "thozhil" to "തൊഴിൽ", "doctor" to "ഡോക്ടർ",
        "chavakkad" to "ചാവക്കാട്", "edakkara" to "എടക്കര",
        "kunnamkulam" to "കുന്നംകുളം", "althara" to "അൽത്തറ",
        "chemmannur" to "ചെമ്മന്നൂർ",
        "akalad" to "അകലാട്", "edakkazhiyur" to "എടക്കഴിയൂർ",
        "aviyur" to "അവിയൂർ", "punnayur" to "പുന്നയൂർ",
        "guruvayur" to "ഗുരുവായൂർ", "kadavanadu" to "കടവനാട്",
        "athirthi" to "അതിർത്തി", "ponnani" to "പൊന്നാനി"
    )

    // Common Hindi / Devanagari terms used by local residents and visitors.
    private val hindiPairs = listOf(
        "नारियल" to "തേങ്ങ", "नारियल की दुकान" to "തേങ്ങ കട",
        "चाय" to "ചായ", "चाय की दुकान" to "ചായക്കട",
        "अस्पताल" to "ആശുപത്രി", "दवा की दुकान" to "മെഡിക്കൽ ഷോപ്പ്",
        "दुकान" to "കട", "होटल" to "ഹോട്ടൽ", "रेस्टोरेंट" to "ഹോട്ടൽ",
        "बेकरी" to "ബേക്കറി", "मछली" to "മീൻ", "मछली की दुकान" to "മീൻ കട",
        "मांस" to "ഇറച്ചി", "दूध" to "പാൽ", "अंडे" to "മുട്ട",
        "सब्जी" to "പച്ചക്കറി", "चावल" to "അരി", "फल" to "പഴം",
        "कपड़े" to "വസ്ത്രങ്ങൾ", "मोबाइल की दुकान" to "മൊബൈൽ കട",
        "बिजली मिस्त्री" to "ഇലക്ട്രീഷ്യൻ", "प्लंबर" to "പ്ലംബർ",
        "बढ़ई" to "ആശാരി", "डॉक्टर" to "ഡോക്ടർ", "एम्बुलेंस" to "ആംബുലൻസ്",
        "रक्तदाता" to "രക്തദാതാവ്", "रक्त बैंक" to "ബ്ലഡ് ബാങ്ക്",
        "मस्जिद" to "മസ്ജിദ്", "मंदिर" to "ക്ഷേത്രം", "चर्च" to "ചർച്ച്",
        "बस" to "ബസ്", "टैक्सी" to "ടാക്സി", "ऑटो" to "ഓട്ടോ",
        "चावक्काड" to "ചാവക്കാട്", "गुरुवायूर" to "ഗുരുവായൂർ",
        "एडक्काझियूर" to "എടക്കഴിയൂർ", "अकलाड" to "അകലാട്"
    )

    // Each pair is a meaning-level synonym. Matching works in both directions.
    private val bilingualPairs = listOf(
        "tea shop" to "ചായക്കട", "tea" to "ചായ",
        "coffee" to "കാപ്പി", "banana" to "പഴം", "rice" to "അരി",
        "cooked rice" to "ചോറ്", "coconut" to "തേങ്ങ", "wood" to "വിറക്",
        "firewood" to "വിറക്", "bakery" to "ബേക്കറി", "hotel" to "ഹോട്ടൽ",
        "restaurant" to "ഹോട്ടൽ", "grocery" to "പലചരക്ക്",
        "fancy shop" to "ഫാൻസി കട", "mobile phone" to "മൊബൈൽ ഫോൺ",
        "medical shop" to "മെഡിക്കൽ ഷോപ്പ്", "pharmacy" to "ഫാർമസി",
        "hospital" to "ആശുപത്രി", "ambulance" to "ആംബുലൻസ്",
        "electrician" to "ഇലക്ട്രീഷ്യൻ", "plumber" to "പ്ലംബർ",
        "carpenter" to "ആശാരി", "mechanic" to "മെക്കാനിക്",
        "pickle" to "അച്ചാർ", "cake" to "കേക്ക്", "mosque" to "മസ്ജിദ്",
        "temple" to "ക്ഷേത്രം", "church" to "ചർച്ച്",
        "auto" to "ഓട്ടോ", "taxi" to "ടാക്സി", "bus" to "ബസ്",
        "blood donor" to "രക്തദാതാവ്", "school" to "സ്കൂൾ",
        "college" to "കോളേജ്", "clinic" to "ക്ലിനിക്ക്",
        "dentist" to "ദന്തഡോക്ടർ", "doctor" to "ഡോക്ടർ",
        "tailor" to "തയ്യൽക്കാരൻ", "photographer" to "ഫോട്ടോഗ്രാഫർ",
        "car wash" to "കാർ വാഷ്", "car rental" to "വാടക കാർ",
        "rent a car" to "വാടക കാർ", "catering" to "കാറ്ററിംഗ്",
        "event management" to "ഇവന്റ് മാനേജ്മെന്റ്",
        "auditorium" to "ഓഡിറ്റോറിയം", "tourism" to "വിനോദസഞ്ചാരം",
        "hotel room" to "ഹോട്ടൽ മുറി", "vegetables" to "പച്ചക്കറി",
        "fish" to "മീൻ", "meat" to "മാംസം", "milk" to "പാൽ",
        "eggs" to "മുട്ട", "clothing" to "വസ്ത്രങ്ങൾ",
        "jewellery" to "ആഭരണങ്ങൾ", "hardware" to "ഹാർഡ്‌വെയർ",
        "mobile shop" to "മൊബൈൽ കട", "carpentry" to "മരപ്പണി",
        "plumbing" to "പ്ലംബിംഗ്", "plumber" to "പ്ലംബിംഗ്",
        "electrical work" to "വൈദ്യുതിപ്പണി", "electrician" to "ഇലക്ട്രീഷ്യൻ",
        "electrician" to "വൈദ്യുതി പണി", "carpenter" to "മരപ്പണിക്കാരൻ",
        "mason" to "കൽപ്പണിക്കാരൻ", "painter" to "പെയിന്റിംഗ്",
        "welder" to "വെൽഡിംഗ്", "mechanic" to "മെക്കാനിക്",
        "tailor" to "തയ്യൽ", "driver" to "ഡ്രൈവർ",
        "beautician" to "ബ്യൂട്ടീഷ്യൻ", "barber" to "ബാർബർ",
        "photography" to "ഫോട്ടോഗ്രഫി", "home nurse" to "ഹോം നഴ്സ്",
        "computer service" to "കമ്പ്യൂട്ടർ സർവീസ്", "mobile repair" to "മൊബൈൽ റിപ്പയർ",
        "air conditioning" to "എസി റിപ്പയർ", "ac repair" to "എസി റിപ്പയർ",
        "interior design" to "ഇന്റീരിയർ ഡിസൈൻ", "cleaning service" to "ക്ലീനിംഗ്",
        "catering service" to "കാറ്ററിംഗ്", "travel agency" to "ട്രാവൽസ്",
        "supermarket" to "സൂപ്പർമാർക്കറ്റ്", "grocery shop" to "പലചരക്ക് കട",
        "fish shop" to "മീൻ കട", "meat shop" to "ഇറച്ചി കട",
        "vegetable shop" to "പച്ചക്കറി കട", "clothes shop" to "തുണിക്കട",
        "stationery" to "സ്റ്റേഷനറി", "printing" to "പ്രിന്റിംഗ്",
        "ഇലക്ട്രീഷ്യൻ" to "electrician", "വൈദ്യുതി പണി" to "electrician",
        "പ്ലംബർ" to "plumber", "മരപ്പണിക്കാരൻ" to "carpenter",
        "കൽപ്പണിക്കാരൻ" to "mason", "തയ്യൽക്കാരൻ" to "tailor",
        "ഡ്രൈവർ" to "driver", "ഫോട്ടോഗ്രാഫർ" to "photographer",
        "ബേക്കറി" to "bakery", "പലചരക്ക് കട" to "grocery shop",
        "മീൻ കട" to "fish shop", "തുണിക്കട" to "clothes shop",
        "tile" to "ടൈൽസ്", "tiles" to "ടൈൽസ്", "tile worker" to "ടൈൽസ് തൊഴിലാളി", "tile workers" to "ടൈൽസ് തൊഴിലാളികൾ",
        "sanitary" to "സാനിറ്ററി", "sanitories" to "സാനിറ്ററീസ്", "building materials" to "ബിൽഡിംഗ് മെറ്റീരിയൽസ്",
        "cctv" to "സിസിടിവി", "cctv technician" to "സിസിടിവി ടെക്നീഷ്യൻ", "technician" to "ടെക്നീഷ്യൻ",
        "security camera" to "സുരക്ഷാ ക്യാമറ", "welding" to "വെൽഡിംഗ്", "fabrication" to "ഫാബ്രിക്കേഷൻ",
        "aluminium fabrication" to "അലുമിനിയം ഫാബ്രിക്കേഷൻ", "jcb" to "ജെസിബി", "crane" to "ക്രെയിൻ",
        "rental" to "വാടക", "rental vehicles" to "വാടക വാഹനങ്ങൾ", "rental goods" to "വാടക സാധനങ്ങൾ",
        "bridal rental" to "ബ്രൈഡൽ റെന്റൽ", "groom dress" to "ഗ്രൂം ഡ്രസ്സ്", "makeup artist" to "മേക്കപ്പ് ആർട്ടിസ്റ്റ്",
        "beauty parlour" to "ബ്യൂട്ടി പാർലർ", "beauty salon" to "ബ്യൂട്ടി സലൂൺ",
        "septic tank cleaning" to "സെപ്റ്റിക് ടാങ്ക് ക്ലീനിംഗ്", "fridge repair" to "ഫ്രിഡ്ജ് റിപ്പയർ",
        "tv repair" to "ടിവി റിപ്പയർ", "fan repair" to "ഫാൻ റിപ്പയർ", "mixer repair" to "മിക്സി റിപ്പയർ",
        "appliance repair" to "ഉപകരണങ്ങളുടെ റിപ്പയർ", "furniture" to "ഫർണിച്ചർ", "furniture shop" to "ഫർണിച്ചർ കട",
        "flour mill" to "ഫ്ലവർ മിൽ", "home delivery" to "ഹോം ഡെലിവറി", "wholesale" to "മൊത്തവ്യാപാരം",
        "retail" to "ചില്ലറ വിൽപ്പന", "stage decoration" to "സ്റ്റേജ് ഡെക്കറേഷൻ", "fish market" to "മീൻ മാർക്കറ്റ്",
        "fish markets" to "മീൻ മാർക്കറ്റുകൾ", "blood bank" to "ബ്ലഡ് ബാങ്ക്", "blood donor" to "രക്തദാതാവ്",
        "palliative care" to "പാലിയേറ്റീവ് കെയർ", "charity" to "കാരുണ്യം", "medical bed" to "മെഡിക്കൽ ബെഡ്",
        "oxygen cylinder" to "ഓക്സിജൻ സിലിണ്ടർ", "wheelchair" to "വീൽചെയർ", "wheel chair" to "വീൽ ചെയർ",
        "building contractor" to "ബിൽഡിംഗ് കോൺട്രാക്ടർ", "factory" to "ഫാക്ടറി", "factories" to "ഫാക്ടറികൾ",
        "company" to "കമ്പനി", "companies" to "കമ്പനികൾ", "travel planner" to "ട്രാവൽ പ്ലാനർ",
        "tour planner" to "ടൂർ പ്ലാനർ", "digital marketing" to "ഡിജിറ്റൽ മാർക്കറ്റിംഗ്",
        "online tuition" to "ഓൺലൈൻ ട്യൂഷൻ", "graphic design" to "ഗ്രാഫിക് ഡിസൈൻ",
        "accountant" to "അക്കൗണ്ടന്റ്", "accounting" to "അക്കൗണ്ടിംഗ്",
        "chartered accountant" to "ചാർട്ടേർഡ് അക്കൗണ്ടന്റ്", "ward member" to "വാർഡ് മെമ്പർ",
        "mla" to "എംഎൽഎ", "mp" to "എംപി", "grama panchayat" to "ഗ്രാമ പഞ്ചായത്ത്",
        "municipality" to "മുനിസിപ്പാലിറ്റി", "firewood" to "വിറക്", "copra" to "കൊപ്ര",
        "coconut husk" to "ചകിരി", "bird shop" to "പക്ഷി കട", "pet birds" to "വളർത്തുപക്ഷികൾ",
        "new vehicle" to "പുതിയ വാഹനം", "used vehicle" to "ഉപയോഗിച്ച വാഹനം",
        "police control room" to "പോലീസ് കണ്ട്രോൾ റൂം", "bus timing" to "ബസ് സമയം", "train timing" to "ട്രെയിൻ സമയം"
    )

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
        165L to "local chicken eggs poultry", 166L to "coconut",
        168L to "cctv technician security camera installation", 169L to "welding iron aluminium fabrication steel work",
        171L to "rental goods rent vehicles car rental tools equipment", 172L to "construction tools garden cleaning equipment rental",
        173L to "bridal rental groom dress wedding dress rental", 175L to "beauty parlour makeup materials cosmetics",
        176L to "makeup artist beautician beauty services", 179L to "septic tank cleaning waste cleaning",
        181L to "bird shop pet birds", 182L to "rental vehicles rent a car",
        184L to "fridge tv fan mixer stabilizer appliance repair", 185L to "travel agency tourism tour planner travel planner",
        187L to "furniture shop furniture", 193L to "firewood wood fuel", 194L to "copra oil cake oil mill",
        195L to "coconut coir husk shell", 196L to "freelance freelancer independent professional",
        197L to "digital marketing social media marketing", 198L to "online tuition online classes",
        199L to "designing graphic design designer", 200L to "accountant accounting",
        201L to "chartered accountant ca", 202L to "chartered accountant accounting services",
        204L to "blood bank blood donor blood donation", 205L to "palliative care charity care service",
        206L to "ambulance emergency ambulance", 207L to "medical bed oxygen cylinder wheelchair medical equipment",
        208L to "building contractor construction contractor", 209L to "table chair tent newspaper rental",
        210L to "public representatives government offices", 211L to "grama panchayat village panchayat",
        212L to "municipality municipal office", 213L to "mla mp elected representatives",
        214L to "punnayur punnayoor", 215L to "ward member ward members",
        216L to "government institutions authorities", 217L to "factory factories company companies industries",
        218L to "jcb crane earthmover", 220L to "travel tourism planner tour operator",
        221L to "punnayur blood bank", 222L to "edakkazhiyur blood bank", 223L to "akalad blood bank"
    )


    private fun normalize(value: String): String =
        Normalizer.normalize(value, Normalizer.Form.NFKC).lowercase(Locale.ROOT)
            .replace(Regex("[^\\p{L}\\p{M}\\p{N}]+"), " ").trim().replace(Regex("\\s+"), " ")

    private fun containsPhrase(text: String, phrase: String): Boolean {
        if (phrase.isBlank()) return false
        val paddedText = " $text "
        return paddedText.contains(" $phrase ")
    }

    private fun replaceWholePhrase(text: String, phrase: String, replacement: String): String? {
        if (!containsPhrase(text, phrase)) return null
        return (" $text ").replace(" $phrase ", " $replacement ").trim()
    }

    /** Expands Malayalam, English, Hindi / Devanagari meaning equivalents, and Manglish spellings. */
    fun variants(query: String): List<String> {
        val normalized = normalize(query)
        if (normalized.isBlank()) return emptyList()

        val found = linkedSetOf(normalized)
        // Process pairs in order, allowing each replacement to combine with later words.
        (manglishPairs + hindiPairs + bilingualPairs).forEach { (first, second) ->
            val left = normalize(first)
            val right = normalize(second)
            if (left.isNotBlank() && right.isNotBlank()) {
                found.toList().forEach { candidate ->
                    replaceWholePhrase(candidate, left, right)?.let(found::add)
                    replaceWholePhrase(candidate, right, left)?.let(found::add)
                }
            }
        }
        return found.filter { it.length >= 2 }.take(64)
    }

    fun matchesText(haystack: String, query: String): Boolean =
        matchesText(haystack, variants(query))

    /** Reuses one expanded query across many cached rows to keep typing responsive. */
    fun matchesText(haystack: String, queryVariants: List<String>): Boolean {
        val normalizedHaystack = normalize(haystack)
        if (normalizedHaystack.isBlank() || queryVariants.isEmpty()) return false
        return queryVariants.any { candidate ->
            normalizedHaystack.contains(candidate) ||
                candidate.split(" ").filter { it.isNotBlank() }.all { word -> normalizedHaystack.contains(word) }
        }
    }

    fun matchingCategories(
        categories: List<Cat>,
        query: String,
        customAliases: Map<Long, String> = emptyMap(),
        approvedAliases: Map<Long, List<String>> = emptyMap(),
        queryVariants: List<String> = variants(query)
    ): List<Cat> {
        val normalized = normalize(query)
        if (normalized.isBlank()) return emptyList()
        return categories.filter { category ->
            val aliasText = listOf(categoryAliases[category.id].orEmpty(), customAliases[category.id].orEmpty()).joinToString(" ")
            matchesText(category.name + " " + aliasText, queryVariants) ||
                approvedAliases[category.id].orEmpty().any { matchesText(it, queryVariants) }
        }.take(8)
    }

    fun matchesCategory(categoryName: String, query: String): Boolean =
        matchesText(categoryName, query)
}
