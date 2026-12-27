package cv.punnukaran.app24x7

import android.content.Context

/** Local per-device block list for directory contacts; no account or server identity is required. */
internal object BlockedContacts {
    private const val PREFS = "punnukaran_safety"
    private const val KEY_BLOCKED_NUMBERS = "blocked_contact_numbers"
    private const val KEY_BLOCKED_ITEMS = "blocked_content_items"

    private fun numbers(entry: Entry): Set<String> = listOfNotNull(entry.phone, entry.whatsapp)
        .map { value -> value.filter { it.isDigit() } }
        .filter { it.length >= 7 }
        .toSet()

    fun hasContact(entry: Entry): Boolean = numbers(entry).isNotEmpty()

    fun isBlocked(context: Context, entry: Entry): Boolean {
        val blocked = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getStringSet(KEY_BLOCKED_NUMBERS, emptySet()).orEmpty()
        return numbers(entry).any { it in blocked }
    }

    fun list(context: Context): Set<String> = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .getStringSet(KEY_BLOCKED_NUMBERS, emptySet()).orEmpty().toSet()

    /** Persistent, on-device block for an individual directory content item. */
    fun blockedItemIds(context: Context): Set<Long> = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .getStringSet(KEY_BLOCKED_ITEMS, emptySet()).orEmpty().mapNotNull { it.toLongOrNull() }.toSet()

    fun isItemBlocked(context: Context, entry: Entry): Boolean = entry.id in blockedItemIds(context)

    fun blockItem(context: Context, entry: Entry) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val blocked = prefs.getStringSet(KEY_BLOCKED_ITEMS, emptySet()).orEmpty().toMutableSet()
        blocked.add(entry.id.toString())
        prefs.edit().putStringSet(KEY_BLOCKED_ITEMS, blocked).apply()
    }

    fun unblockItem(context: Context, itemId: Long) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val blocked = prefs.getStringSet(KEY_BLOCKED_ITEMS, emptySet()).orEmpty().toMutableSet()
        blocked.remove(itemId.toString())
        prefs.edit().putStringSet(KEY_BLOCKED_ITEMS, blocked).apply()
    }

    fun unblockNumber(context: Context, number: String) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val blocked = prefs.getStringSet(KEY_BLOCKED_NUMBERS, emptySet()).orEmpty().toMutableSet()
        blocked.remove(number)
        prefs.edit().putStringSet(KEY_BLOCKED_NUMBERS, blocked).apply()
    }

    fun block(context: Context, entry: Entry) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val blocked = prefs.getStringSet(KEY_BLOCKED_NUMBERS, emptySet()).orEmpty().toMutableSet()
        blocked.addAll(numbers(entry))
        prefs.edit().putStringSet(KEY_BLOCKED_NUMBERS, blocked).apply()
    }

    fun unblock(context: Context, entry: Entry) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val blocked = prefs.getStringSet(KEY_BLOCKED_NUMBERS, emptySet()).orEmpty().toMutableSet()
        blocked.removeAll(numbers(entry))
        prefs.edit().putStringSet(KEY_BLOCKED_NUMBERS, blocked).apply()
    }
}
