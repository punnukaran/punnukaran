package cv.punnukaran.app24x7

import org.junit.Assert.assertEquals
import org.junit.Test

class CategoryTreeTest {
    @Test
    fun includesAllNestedLevelsEvenWhenRowsAreOutOfOrder() {
        val categories = listOf(
            Cat(215, 214, "വാർഡ് മെമ്പർമാർ", "📋", "list", null, 1),
            Cat(300, null, "മറ്റൊരു വിഭാഗം", "📁", "list", null, 2),
            Cat(214, 211, "പുന്നയൂർ", "📁", "list", null, 1),
            Cat(212, 210, "മുനിസിപ്പാലിറ്റി", "📁", "list", null, 2),
            Cat(210, null, "ജനപ്രതിനിധികൾ", "📁", "list", null, 1),
            Cat(211, 210, "ഗ്രാമ പഞ്ചായത്ത്", "📁", "list", null, 1),
            Cat(216, 214, "സർക്കാർ സ്ഥാപനങ്ങൾ", "📋", "list", null, 2)
        )

        assertEquals(setOf(210L, 211L, 212L, 214L, 215L, 216L), descendantCategoryIds(categories, 210L))
    }

    @Test
    fun returnsOnlyTheRequestedBranch() {
        val categories = listOf(
            Cat(1, null, "Root A", "", "list", null, 1),
            Cat(2, 1, "Child A", "", "list", null, 1),
            Cat(3, null, "Root B", "", "list", null, 2),
            Cat(4, 3, "Child B", "", "list", null, 1)
        )

        assertEquals(setOf(3L, 4L), descendantCategoryIds(categories, 3L))
    }

    @Test
    fun safelyHandlesCyclesAndOrphanRows() {
        val categories = listOf(
            Cat(2, 1, "Child", "", "list", null, 1),
            Cat(1, 2, "Cycle", "", "list", null, 1),
            Cat(3, 999, "Orphan", "", "list", null, 1)
        )

        assertEquals(setOf(1L, 2L), descendantCategoryIds(categories, 1L))
    }
}
