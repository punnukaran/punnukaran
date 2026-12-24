package cv.punnukaran.app24x7

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

@Entity(tableName = "cached_categories")
internal data class CachedCategory(
    @PrimaryKey val id: Long,
    val parentId: Long?,
    val name: String,
    val icon: String,
    val kind: String,
    val image: String?,
    val sort: Int
)

@Entity(tableName = "cached_entries")
internal data class CachedEntry(
    @PrimaryKey val id: Long,
    val categoryId: Long,
    val title: String,
    val subtitle: String?,
    val place: String?,
    val phone: String?,
    val whatsapp: String?,
    val body: String?,
    val fields: String?,
    val image: String?,
    val unconfirmed: Boolean,
    val cachedAt: Long
)

@Entity(tableName = "app_cache")
internal data class AppCache(
    @PrimaryKey val cacheKey: String,
    val value: String,
    val cachedAt: Long
)

@Entity(tableName = "pending_submissions")
internal data class PendingSubmission(
    @PrimaryKey val id: String,
    val payload: String,
    val createdAt: Long,
    val attempts: Int = 0,
    val lastError: String? = null
)

@Dao
internal interface OfflineDao {
    @Query("SELECT * FROM cached_categories ORDER BY sort ASC, id ASC")
    suspend fun categories(): List<CachedCategory>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveCategories(rows: List<CachedCategory>)

    @Query("SELECT * FROM cached_entries ORDER BY cachedAt DESC")
    suspend fun allEntries(): List<CachedEntry>

    @Query("SELECT * FROM cached_entries WHERE categoryId = :categoryId ORDER BY cachedAt DESC")
    suspend fun entriesForCategory(categoryId: Long): List<CachedEntry>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveEntries(rows: List<CachedEntry>)

    @Transaction
    suspend fun replaceEntries(rows: List<CachedEntry>) {
        clearEntries()
        saveEntries(rows)
    }

    @Query("DELETE FROM cached_categories")
    suspend fun clearCategories()

    @Query("DELETE FROM cached_entries")
    suspend fun clearEntries()

    @Transaction
    suspend fun replaceDirectory(categories: List<CachedCategory>, entries: List<CachedEntry>) {
        clearCategories()
        clearEntries()
        saveCategories(categories)
        saveEntries(entries)
    }

    @Query("SELECT value FROM app_cache WHERE cacheKey = :key LIMIT 1")
    suspend fun value(key: String): String?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveValue(row: AppCache)

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun enqueueSubmission(row: PendingSubmission)

    @Query("SELECT * FROM pending_submissions ORDER BY createdAt ASC")
    suspend fun pendingSubmissions(): List<PendingSubmission>

    @Query("DELETE FROM pending_submissions WHERE id = :id")
    suspend fun removePendingSubmission(id: String)

    @Query("UPDATE pending_submissions SET attempts = attempts + 1, lastError = :error WHERE id = :id")
    suspend fun markSubmissionAttempt(id: String, error: String)
}

@Database(
    entities = [CachedCategory::class, CachedEntry::class, AppCache::class, PendingSubmission::class],
    version = 2,
    exportSchema = false
)
internal abstract class OfflineDatabase : RoomDatabase() {
    abstract fun offlineDao(): OfflineDao

    companion object {
        @Volatile private var INSTANCE: OfflineDatabase? = null

        private val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("CREATE TABLE IF NOT EXISTS pending_submissions (id TEXT NOT NULL, payload TEXT NOT NULL, createdAt INTEGER NOT NULL, attempts INTEGER NOT NULL, lastError TEXT, PRIMARY KEY(id))")
            }
        }

        fun get(context: Context): OfflineDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    OfflineDatabase::class.java,
                    "punnukaran-offline.db"
                ).addMigrations(MIGRATION_1_2).build().also { INSTANCE = it }
            }
    }
}
