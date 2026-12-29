package cv.punnukaran.app24x7

internal data class Cat(val id: Long, val parent: Long?, val name: String, val icon: String, val kind: String, val image: String?, val sort: Int)
internal data class Entry(val id: Long, val category: Long, val title: String, val subtitle: String?, val place: String?, val phone: String?, val whatsapp: String?, val body: String?, val fields: String?, val image: String?, val unconfirmed: Boolean)
internal data class HomeSlide(val image: String? = null, val title: String = "", val icon: String = "", val text: String = "", val dynamic: DynamicHomeSlide? = null)
internal data class HomeConfig(
    val categoryHeading:String="ആവശ്യമുള്ളത് തിരഞ്ഞെടുക്കൂ",
    val comingSoon:String="Coming Soon",
    val joinLine1:String="നിങ്ങൾക്കും ചേരാം",
    val joinLine2:String="നാടിന്റെ ഡയറക്ടറിയിൽ",
    val joinButton:String="വിവരങ്ങൾ ചേർക്കുക",
    val todayTitle:String="ഇന്ന് ശ്രദ്ധിക്കപ്പെട്ടത്",
    val popularTitle:String="കൂടുതൽ വിവരങ്ങളുള്ള വിഭാഗങ്ങൾ",
    val latestTitle:String="പുതിയതായി ചേർത്തത്",
    val popularTerms:List<String> = emptyList()
)

internal data class AppOnlySettings(
    val homeSlider: Boolean = true,
    val dynamicCards: Boolean = true,
    val search: Boolean = true,
    val bottomNav: Boolean = true,
    val pushNotifications: Boolean = true,
    val launchingSoonEnabled: Boolean = true,
    val launchingSoonText: String = "LAUNCHING SOON",
    val launchingSoonInfo: String = "",
    val maintenance: Boolean = false,
    val maintenanceMessage: String = "ആപ്പ് താൽക്കാലികമായി പരിപാലനത്തിലാണ്.",
    val versionNotice: String = "",
    val latestVersionCode: Int = 0,
    val minimumSupportedVersionCode: Int = 0,
    val forceUpdate: Boolean = false,
    val updateMessage: String = ""
)

/** Keep one directory row per stable database ID, even if a backend query overlaps. */
internal fun uniqueEntries(entries: List<Entry>): List<Entry> = entries.distinctBy { it.id }

internal data class ApprovedSearchAliases(val categories:Map<Long,List<String>> = emptyMap(),val items:Map<Long,List<String>> = emptyMap())


internal data class DynamicListing(val title:String,val place:String)
internal data class DynamicHomeSlide(
    val headerTitle:String = "Punnukaran ആപ്പിലെ പുതിയ വിവരങ്ങൾ",
    val featuredLabel:String = "കൂടുതൽ ശ്രദ്ധിക്കപ്പെട്ടത്",
    val latestLabel:String = "പുതിയതായി ചേർത്തവർ",
    val searchLabel:String = "കൂടുതൽ തിരഞ്ഞത്",
    val totalLabel:String = "ലഭ്യമായ വിവരങ്ങൾ",
    val featuredName:String = "",
    val featuredPlace:String = "",
    val featuredOperation:String = "",
    val latest:List<DynamicListing> = emptyList(),
    val mostSearched:String = "",
    val totalItems:Int = 0,
    val totalCategories:Int = 0
)
