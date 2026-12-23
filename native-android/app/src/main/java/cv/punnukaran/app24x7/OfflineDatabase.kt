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

    @Query("SELECT value FROM app_cache WHERE cacheKey = :key LIMIT 1")
    suspend fun value(key: String): String?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveValue(row: AppCache)
}

@Database(
    entities = [CachedCategory::class, CachedEntry::class, AppCache::class],
    version = 1,
    exportSchema = false
)
internal abstract class OfflineDatabase : RoomDatabase() {
    abstract fun offlineDao(): OfflineDao

    companion object {
        @Volatile private var INSTANCE: OfflineDatabase? = null

        fun get(context: Context): OfflineDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    OfflineDatabase::class.java,
                    "punnukaran-offline.db"
                ).build().also { INSTANCE = it }
            }
    }
}
