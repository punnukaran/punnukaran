package cv.punnukaran.app24x7

import android.util.Log
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.realtime.Realtime
import io.github.jan.supabase.realtime.PostgresAction
import io.github.jan.supabase.realtime.channel
import io.github.jan.supabase.realtime.postgresChangeFlow
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.onEach
import kotlinx.coroutines.launch

/**
 * Foreground-only database change listener. A single channel watches the
 * directory tables and emits a lightweight invalidation signal; the repository
 * then performs a normal authenticated REST refresh and updates the Room cache.
 */
internal object DirectoryRealtime {
    private val client by lazy {
        createSupabaseClient(
            supabaseUrl = "https://pdmozsdmcobmifjfrtkq.supabase.co",
            supabaseKey = API_KEY
        ) {
            install(Realtime)
        }
    }

    private val _changes = MutableSharedFlow<Unit>(extraBufferCapacity = 1)
    val changes = _changes.asSharedFlow()
    private var listenerJob: Job? = null

    fun stop() {
        listenerJob?.cancel()
        listenerJob = null
    }

    fun start(scope: CoroutineScope) {
        if (listenerJob?.isActive == true) return
        listenerJob = scope.launch {
            try {
                val channel = client.channel("punnukaran-directory-live")
                val watchedTables = listOf("categories", "items", "settings")
                watchedTables.forEach { tableName ->
                    val events = channel.postgresChangeFlow<PostgresAction>(schema = "public") {
                        table = tableName
                    }
                    events.onEach {
                        Log.d("PunnukaranRealtime", "Directory change received")
                        _changes.tryEmit(Unit)
                    }.launchIn(this)
                }
                channel.subscribe()
            } catch (error: Exception) {
                Log.w("PunnukaranRealtime", "Realtime subscription unavailable; scheduled sync remains active", error)
            }
        }
    }
}
