package cv.punnukaran.app24x7

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SearchLanguageTest {
    @Test
    fun expandsEnglishToMalayalamMeaning() {
        assertTrue(SearchLanguage.variants("tea shop").contains("ചായക്കട"))
        assertTrue(SearchLanguage.variants("coconut").contains("തേങ്ങ"))
        assertTrue(SearchLanguage.variants("cake").contains("കേക്ക്"))
    }

    @Test
    fun expandsMalayalamToEnglishMeaning() {
        assertTrue(SearchLanguage.variants("തേങ്ങ").contains("coconut"))
        assertTrue(SearchLanguage.variants("കേക്ക്").contains("cake"))
        assertTrue(SearchLanguage.variants("ആശുപത്രി").contains("hospital"))
    }

    @Test
    fun preservesOtherWordsWhenExpandingMeaning() {
        assertTrue(SearchLanguage.variants("tea shop chavakkad").contains("ചായക്കട chavakkad"))
    }

    @Test
    fun matchesRegisteredEnglishItemFromMalayalamQueryAndViceVersa() {
        assertTrue(SearchLanguage.matchesText("Coconut Store", "തേങ്ങ"))
        assertTrue(SearchLanguage.matchesText("തേങ്ങ കട", "coconut"))
        assertTrue(SearchLanguage.matchesText("Cake House", "കേക്ക്"))
        assertTrue(SearchLanguage.matchesText("കേക്ക് ഹൗസ്", "cake"))
    }

    @Test
    fun supportsCommonManglishSearchAndEnglishMeaningMatches() {
        assertTrue(SearchLanguage.variants("thenga").contains("തേങ്ങ"))
        assertTrue(SearchLanguage.variants("thenga").contains("coconut"))
        assertTrue(SearchLanguage.matchesText("തേങ്ങ കട", "thenga"))
        assertTrue(SearchLanguage.matchesText("Coconut Store", "thenga"))
        assertTrue(SearchLanguage.matchesText("ചായക്കട", "chayakkada"))
        assertTrue(SearchLanguage.matchesText("Tea Shop", "chayakkada"))
        assertTrue(SearchLanguage.matchesText("ആശുപത്രി", "asupathri"))
        assertTrue(SearchLanguage.matchesText("Hospital", "asupathri"))
    }

    @Test
    fun expandsManglishInsideMultiWordQueries() {
        assertTrue(SearchLanguage.variants("thenga kada chavakkad").contains("തേങ്ങ കട chavakkad"))
        assertTrue(SearchLanguage.matchesText("തേങ്ങ കട ചാവക്കാട്", "thenga kada chavakkad"))
    }

    @Test
    fun supportsNewDirectoryCategoriesInBothLanguages() {
        assertTrue(SearchLanguage.variants("tiles").contains("ടൈൽസ്"))
        assertTrue(SearchLanguage.variants("ടൈൽസ്").contains("tiles"))
        assertTrue(SearchLanguage.variants("blood bank").contains("ബ്ലഡ് ബാങ്ക്"))
        assertTrue(SearchLanguage.variants("അകലാട്").contains("akalad"))
        assertTrue(SearchLanguage.variants("digital marketing").contains("ഡിജിറ്റൽ മാർക്കറ്റിംഗ്"))
        assertTrue(SearchLanguage.variants("വീൽ ചെയർ").contains("wheel chair"))
    }

    @Test
    fun matchesNewCategoryAliasesForEnglishAndMalayalamSearch() {
        val tiles = Cat(38, 4, "ടൈൽസ് തൊഴിലാളികൾ", "🧱", "list", null, 1)
        val bloodBank = Cat(204, null, "ബ്ലഡ് ബാങ്ക്", "🩸", "list", null, 1)
        assertTrue(SearchLanguage.matchingCategories(listOf(tiles), "tile workers").contains(tiles))
        assertTrue(SearchLanguage.matchingCategories(listOf(bloodBank), "blood bank").contains(bloodBank))
    }

    @Test
    fun supportsEnglishVerbFormsAndMalayalamUpdateTerms() {
        assertEquals("update", SearchLanguage.variants("updated").first())
        assertEquals("update", SearchLanguage.variants("updating").first())
        assertTrue(SearchLanguage.variants("അപ്ഡേറ്റ് ചെയ്തു").contains("update"))
        assertTrue(SearchLanguage.matchesText("അപ്ഡേറ്റ് ചെയ്തു", "updated"))
        assertTrue(SearchLanguage.matchesText("Updated information", "അപ്ഡേറ്റ്"))
    }

    @Test
    fun normalizesCaseAndExtraWhitespace() {
        val variants = SearchLanguage.variants("  TEA   SHOP  ")
        assertTrue(variants.contains("tea shop"))
        assertTrue(variants.contains("ചായക്കട"))
    }

    @Test
    fun rejectsBlankAndOneCharacterQueries() {
        assertTrue(SearchLanguage.variants(" ").isEmpty())
        assertTrue(SearchLanguage.variants("a").isEmpty())
    }

    @Test
    fun matchesMalayalamCategoryFromEnglishQuery() {
        assertTrue(SearchLanguage.matchesCategory("ചായക്കടകൾ", "tea shop"))
        assertTrue(SearchLanguage.matchesCategory("മെഡിക്കൽ ഷോപ്പ്", "medical shop"))
    }

    @Test
    fun matchesEnglishCategoryAliasFromMalayalamQuery() {
        val coconut = Cat(166, 149, "പ്രാദേശിക ഉൽപ്പന്നങ്ങൾ", "🥥", "list", null, 1)
        assertTrue(SearchLanguage.matchingCategories(listOf(coconut), "തേങ്ങ", mapOf(166L to "coconut")).contains(coconut))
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
        assertTrue(SearchLanguage.variants("medical shop").size <= 16)
    }
}
