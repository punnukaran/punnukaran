package cv.punnukaran.app24x7

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.supervisorScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay

internal data class MainUiState(
    val categories: List<Cat> = emptyList(),
    val slides: List<String> = emptyList(),
    val dynamicHomeSlide: DynamicHomeSlide? = null,
    val recentEntries: List<Entry> = emptyList(),
    val homeConfig: HomeConfig = HomeConfig(),
    val appSettings: AppOnlySettings = AppOnlySettings(),
    val categoryEntries: List<Entry> = emptyList(),
    val searchResults: List<Entry> = emptyList(),
    val homeSuggestions: List<Entry> = emptyList(),
    val searchAliases: Map<Long, String> = emptyMap(),
    val approvedCategoryAliases: Map<Long,List<String>> = emptyMap(),
    val approvedItemAliases: Map<Long,List<String>> = emptyMap(),
    val isHomeLoading: Boolean = true,
    val isCategoryLoading: Boolean = false,
    val isSearchLoading: Boolean = false,
    val errorMessage: String? = null
) {
    val isBusy: Boolean
        get() = isCategoryLoading || isSearchLoading
}

internal class MainViewModel(
    private val repository: DirectoryRepository = DirectoryRepository
) : ViewModel() {
    private val _uiState = MutableStateFlow(MainUiState())
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    private var categoryJob: Job? = null
    private var searchJob: Job? = null
    private var homeSuggestionJob: Job? = null
    private var activeCategoryId: Long? = null

    init {
        DirectoryRealtime.start(viewModelScope)
        // Refresh the dynamic four-card home panel periodically even when no realtime event arrives.
        viewModelScope.launch {
            while (true) {
                delay(5 * 60 * 1000L)
                refreshDynamicHomeSlide()
            }
        }
        viewModelScope.launch {
            DirectoryRealtime.changes
                .debounce(750)
                .collect {
                    // One refresh for a burst of database events; render from Room instead of
                    // issuing a second set of identical home requests immediately afterwards.
                    try {
                        repository.refreshDirectoryCache()
                        loadHomeFromCache()
                        activeCategoryId?.let(::loadCategoryFromCache)
                        refreshDynamicHomeSlide()
                    } catch (cancelled: CancellationException) {
                        throw cancelled
                    } catch (_: Exception) {
                        // Keep the last known-good Room cache and periodic worker fallback.
                    }
                }
        }
    }

    /** User-initiated refresh entry point for swipe-to-refresh and retry UI. */
    fun refreshNow() {
        viewModelScope.launch {
            try {
                repository.refreshDirectoryCache()
                loadHome()
                activeCategoryId?.let(::loadCategory)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                _uiState.update { it.copy(errorMessage = error.message ?: "വിവരങ്ങൾ പുതുക്കാനായില്ല") }
            }
        }
    }

    fun refreshSlides() {
        viewModelScope.launch {
            try {
                val freshSlides = repository.sliders()
                _uiState.update { it.copy(slides = freshSlides) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Keep the last known-good slider list if a temporary request fails.
            }
        }
    }

    fun refreshAppSettings() {
        viewModelScope.launch {
            try {
                val freshSettings = Api.appOnlySettings()
                _uiState.update { it.copy(appSettings = freshSettings) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Keep the last known-good update policy if the network is temporarily unavailable.
            }
        }
    }

    fun refreshDynamicHomeSlide() {
        viewModelScope.launch {
            try {
                val fresh = repository.dynamicHomeSlide()
                _uiState.update { it.copy(dynamicHomeSlide = fresh) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Preserve the last good dynamic slide while the endpoint is unavailable.
            }
        }
    }

    fun loadHome() {
        viewModelScope.launch {
            val cachedHome = try { repository.cachedHomeSnapshot() } catch (_: Exception) { null }
            if (cachedHome != null && cachedHome.categories.isNotEmpty()) {
                _uiState.update {
                    it.copy(
                        categories = cachedHome.categories,
                        slides = cachedHome.slides,
                        recentEntries = cachedHome.recentEntries,
                        homeConfig = cachedHome.homeConfig,
                        isHomeLoading = false,
                        errorMessage = null
                    )
                }
            } else {
                _uiState.update { it.copy(isHomeLoading = true, errorMessage = null) }
            }
            // Search cache is populated on first search, not during initial screen loading.
            try {
                supervisorScope {
                    val categories = async { requestOrDefault(emptyList()) { repository.categories() } }
                    val slides = async { requestOrDefault(emptyList()) { repository.sliders() } }
                    val recent = async { requestOrDefault(emptyList()) { repository.recentEntries() } }
                    val config = async { requestOrDefault(HomeConfig()) { repository.homeConfig() } }
                    val appSettings = async { requestOrDefault(AppOnlySettings()) { Api.appOnlySettings() } }
                    val searchAliases = async { requestOrDefault(emptyMap<Long, String>()) { Api.searchAliasesCustom() } }
                    val approvedAliases = async { requestOrDefault(ApprovedSearchAliases()) { Api.approvedSearchAliases() } }
                    val loadedCategories = categories.await()
                    val loadedSlides = slides.await()
                    val loadedRecent = recent.await()
                    val loadedConfig = config.await()
                    val loadedAppSettings = appSettings.await()
                    val loadedSearchAliases = searchAliases.await()
                    val loadedApprovedAliases = approvedAliases.await()
                    val hasPartialData = loadedCategories.second || loadedSlides.second ||
                        loadedRecent.second || loadedConfig.second || loadedAppSettings.second || loadedSearchAliases.second || loadedApprovedAliases.second
                    _uiState.update {
                        it.copy(
                            categories = loadedCategories.first,
                            slides = loadedSlides.first,
                            recentEntries = loadedRecent.first,
                            homeConfig = loadedConfig.first,
                            appSettings = loadedAppSettings.first,
                            searchAliases = loadedSearchAliases.first,
                            approvedCategoryAliases = loadedApprovedAliases.first.categories,
                            approvedItemAliases = loadedApprovedAliases.first.items,
                            isHomeLoading = false,
                            errorMessage = if (hasPartialData) "ചില വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല" else null
                        )
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                _uiState.update {
                    it.copy(
                        isHomeLoading = false,
                        errorMessage = error.message ?: "വിവരങ്ങൾ ലഭ്യമല്ല"
                    )
                }
            }
            refreshDynamicHomeSlide()
        }
    }

    private fun loadHomeFromCache() {
        viewModelScope.launch {
            try {
                val cached = repository.cachedHomeSnapshot()
                _uiState.update {
                    it.copy(
                        categories = cached.categories,
                        slides = cached.slides,
                        recentEntries = cached.recentEntries,
                        homeConfig = cached.homeConfig,
                        isHomeLoading = false,
                        errorMessage = null
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Preserve the last displayed home state if cache reading fails.
            }
        }
    }

    private fun loadCategoryFromCache(categoryId: Long) {
        viewModelScope.launch {
            try {
                val entries = repository.cachedEntriesForCategory(categoryId)
                _uiState.update { it.copy(categoryEntries = entries, isCategoryLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Preserve the last displayed category if cache reading fails.
            }
        }
    }

    private suspend fun <T> requestOrDefault(default: T, request: suspend () -> T): Pair<T, Boolean> =
        try {
            request() to false
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            default to true
        }

    fun loadCategory(categoryId: Long) {
        activeCategoryId = categoryId
        categoryJob?.cancel()
        categoryJob = viewModelScope.launch {
            val cachedEntries = try {
                repository.cachedEntriesForCategory(categoryId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                emptyList()
            }
            if (activeCategoryId != categoryId) return@launch
            _uiState.update {
                it.copy(
                    isCategoryLoading = cachedEntries.isEmpty(),
                    errorMessage = null,
                    categoryEntries = cachedEntries
                )
            }
            try {
                val entries = repository.entries(categoryId)
                if (activeCategoryId != categoryId) return@launch
                _uiState.update { it.copy(categoryEntries = entries, isCategoryLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                if (activeCategoryId != categoryId) return@launch
                _uiState.update {
                    it.copy(
                        isCategoryLoading = false,
                        errorMessage = error.message ?: "വിവരങ്ങൾ ലഭ്യമല്ല"
                    )
                }
            }
        }
    }

    fun clearCategory() {
        activeCategoryId = null
        categoryJob?.cancel()
        categoryJob = null
        _uiState.update { it.copy(categoryEntries = emptyList(), isCategoryLoading = false) }
    }

    fun search(term: String) {
        searchJob?.cancel()
        searchJob = viewModelScope.launch {
            _uiState.update { it.copy(isSearchLoading = true, errorMessage = null) }
            try {
                val current=_uiState.value
                val results = repository.searchWithAliases(term, current.categories, current.searchAliases, current.approvedCategoryAliases, current.approvedItemAliases)
                _uiState.update { it.copy(searchResults = results, isSearchLoading = false) }
                // Analytics must never delay visible search results.
                viewModelScope.launch { repository.trackSearchCategories(results.map { it.category }) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                _uiState.update {
                    it.copy(
                        isSearchLoading = false,
                        errorMessage = error.message ?: "തിരയാൻ കഴിഞ്ഞില്ല"
                    )
                }
            }
        }
    }

    fun suggestHome(term: String) {
        homeSuggestionJob?.cancel()
        val normalized = term.trim()
        if (normalized.length < 1) {
            _uiState.update { it.copy(homeSuggestions = emptyList()) }
            return
        }
        homeSuggestionJob = viewModelScope.launch {
            try {
                val current = _uiState.value
                val suggestions = repository.searchWithAliases(normalized, current.categories, current.searchAliases, current.approvedCategoryAliases, current.approvedItemAliases).take(5)
                _uiState.update { it.copy(homeSuggestions = suggestions) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                _uiState.update { it.copy(homeSuggestions = emptyList()) }
            }
        }
    }

    fun clearHomeSuggestions() {
        homeSuggestionJob?.cancel()
        homeSuggestionJob = null
        _uiState.update { it.copy(homeSuggestions = emptyList()) }
    }

    fun trackItemView(itemId:Long) {
        viewModelScope.launch { repository.trackItemView(itemId) }
    }

    fun clearSearch() {
        searchJob?.cancel()
        searchJob = null
        _uiState.update { it.copy(searchResults = emptyList(), isSearchLoading = false) }
    }
}
