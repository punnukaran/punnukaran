package cv.punnukaran.app24x7

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SearchLanguageTest {
    @Test
    fun keepsOriginalQueryAndAddsMalayalamEquivalent() {
        val variants = SearchLanguage.variants("tea shop")
        assertEquals("tea shop", variants.first())
        assertTrue(variants.contains("ചായക്കട"))
    }

    @Test
    fun preservesLocationWhenExpandingMixedEnglishQuery() {
        val variants = SearchLanguage.variants("tea shop chavakkad")
        assertTrue(variants.contains("ചായക്കട chavakkad"))
    }

    @Test
    fun preservesOtherWordsWhenExpandingMixedManglishQuery() {
        val variants = SearchLanguage.variants("marunnu kada punnayur")
        assertTrue(variants.contains("മെഡിക്കൽ ഷോപ്പ് punnayur"))
    }

    @Test
    fun expandsManglishTerms() {
        assertTrue(SearchLanguage.variants("chayakkada").contains("ചായക്കട"))
        assertTrue(SearchLanguage.variants("marunnu kada").contains("മെഡിക്കൽ ഷോപ്പ്"))
        assertTrue(SearchLanguage.variants("asupathri").contains("ആശുപത്രി"))
    }

    @Test
    fun expandsEnglishTermsAcrossDirectoryCategories() {
        assertTrue(SearchLanguage.variants("ambulance").contains("ആംബുലൻസ്"))
        assertTrue(SearchLanguage.variants("electrician").contains("ഇലക്ട്രീഷ്യൻ"))
        assertTrue(SearchLanguage.variants("pickle").contains("അച്ചാർ"))
    }

    @Test
    fun normalizesCaseAndExtraWhitespace() {
        val variants = SearchLanguage.variants("  TEA   SHOP  ")
        assertEquals("TEA SHOP", variants.first())
        assertTrue(variants.contains("ചായക്കട"))
    }

    @Test
    fun rejectsTooShortQueries() {
        assertTrue(SearchLanguage.variants(" ").isEmpty())
        assertTrue(SearchLanguage.variants("a").isEmpty())
    }

    @Test
    fun matchesMalayalamCategoryFromEnglishOrManglish() {
        assertTrue(SearchLanguage.matchesCategory("ചായക്കടകൾ", "tea shop"))
        assertTrue(SearchLanguage.matchesCategory("മെഡിക്കൽ ഷോപ്പ്", "marunnu kada"))
    }

    @Test
    fun matchesDirectMalayalamCategoryQuery() {
        assertTrue(SearchLanguage.matchesCategory("ചായക്കടകൾ", "ചായക്കട"))
    }

    @Test
    fun doesNotMatchUnrelatedCategory() {
        assertFalse(SearchLanguage.matchesCategory("വസ്ത്രവ്യാപാരം", "ambulance"))
    }

    @Test
    fun matchesManglishMalayalamCategoryFromFirstCharacter() {
        val coconut = Cat(166, 149, "തേങ്ങ", "🥥", "list", null, 1)
        assertTrue(SearchLanguage.matchingCategories(listOf(coconut), "t").contains(coconut))
        assertTrue(SearchLanguage.matchingCategories(listOf(coconut), "thenga").contains(coconut))
    }

    @Test
    fun expandsThengaToMalayalamForSupabaseItemSearch() {
        assertTrue(SearchLanguage.variants("thenga").contains("തേങ്ങ"))
        assertTrue(SearchLanguage.variants("coconut").contains("തേങ്ങ"))
    }

    @Test
    fun matchesCustomSupabaseManglishAliases() {
        val coconut = Cat(166, 149, "പ്രാദേശിക ഉൽപ്പന്നങ്ങൾ", "🥥", "list", null, 1)
        assertTrue(SearchLanguage.matchingCategories(listOf(coconut), "thenga", mapOf(166L to "thenga coconut")).contains(coconut))
    }

    @Test
    fun removesDuplicateRowsByDatabaseIdAndKeepsDistinctRows() {
        val first = Entry(1, 10, "ചായക്കട", null, "ചാവക്കാട്", null, null, null, null, null, false)
        val duplicate = first.copy(title = "ചായക്കട (duplicate text)")
        val second = first.copy(id = 2, title = "മറ്റൊരു കട")
        val result = uniqueEntries(listOf(first, duplicate, second))
        assertEquals(listOf(1L, 2L), result.map { it.id })
        assertEquals("ചായക്കട", result.first().title)
    }

    @Test
    fun capsExpansionCount() {
        assertTrue(SearchLanguage.variants("medical shop").size <= 8)
    }
}
