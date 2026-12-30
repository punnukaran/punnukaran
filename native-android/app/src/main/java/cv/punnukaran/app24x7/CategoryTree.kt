package cv.punnukaran.app24x7

/**
 * Returns a category and every visible descendant, independent of the order
 * in which the API or Room cache returns category rows.
 */
internal fun descendantCategoryIds(categories: List<Cat>, rootId: Long): Set<Long> {
    val ids = mutableSetOf(rootId)
    var changed = true
    while (changed) {
        changed = false
        categories.forEach { category ->
            if (category.parent in ids && ids.add(category.id)) changed = true
        }
    }
    return ids
}
