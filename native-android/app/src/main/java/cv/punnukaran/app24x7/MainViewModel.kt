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

internal data class MainUiState(
    val categories: List<Cat> = emptyList(),
    val slides: List<String> = emptyList(),
    val recentEntries: List<Entry> = emptyList(),
    val dailyEngagement: DailyEngagement = DailyEngagement(),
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

    fun loadHome() {
        viewModelScope.launch {
            // Paint the last successful Room snapshot first. Network refresh happens afterwards,
            // so a returning user does not wait for several API requests before seeing Home.
            var hasCachedHome = false
            try {
                val cached = repository.cachedHomeSnapshot()
                hasCachedHome = cached.categories.isNotEmpty() ||
                    cached.slides.isNotEmpty() || cached.recentEntries.isNotEmpty()
                if (hasCachedHome) {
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
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // A first install may not have a Room snapshot yet; continue with network loading.
            }

            if (!hasCachedHome) {
                _uiState.update { it.copy(isHomeLoading = true, errorMessage = null) }
            }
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
                    val loadedEngagement = requestOrDefault(DailyEngagement(latest=loadedRecent.first.take(3))) { repository.dailyEngagement(loadedRecent.first) }
                    val loadedConfig = config.await()
                    val loadedAppSettings = appSettings.await()
                    val loadedSearchAliases = searchAliases.await()
                    val loadedApprovedAliases = approvedAliases.await()
                    val hasPartialData = loadedCategories.second || loadedSlides.second ||
                        loadedRecent.second || loadedEngagement.second || loadedConfig.second || loadedAppSettings.second || loadedSearchAliases.second || loadedApprovedAliases.second
                    _uiState.update {
                        it.copy(
                            categories = loadedCategories.first.ifEmpty { it.categories },
                            slides = loadedSlides.first.ifEmpty { it.slides },
                            recentEntries = loadedRecent.first.ifEmpty { it.recentEntries },
                            dailyEngagement = loadedEngagement.first,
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
                        errorMessage = if (hasCachedHome) null else (error.message ?: "വിവരങ്ങൾ ലഭ്യമല്ല")
                    )
                }
            }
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
            // Keep cached listings visible while the latest server copy is fetched.
            var hasCachedEntries = false
            try {
                val cached = repository.cachedEntriesForCategory(categoryId)
                if (cached.isNotEmpty()) {
                    hasCachedEntries = true
                    _uiState.update {
                        it.copy(
                            categoryEntries = cached,
                            isCategoryLoading = false,
                            errorMessage = null
                        )
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Continue to the network request if the cache is unavailable.
            }
            if (!hasCachedEntries) {
                _uiState.update {
                    it.copy(isCategoryLoading = true, errorMessage = null, categoryEntries = emptyList())
                }
            }
            try {
                val entries = repository.entries(categoryId)
                _uiState.update { it.copy(categoryEntries = entries, isCategoryLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                _uiState.update {
                    it.copy(
                        isCategoryLoading = false,
                        errorMessage = if (hasCachedEntries) null else (error.message ?: "വിവരങ്ങൾ ലഭ്യമല്ല")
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
                val suggestions = repository.searchWithAliases(normalized, current.categories, current.searchAliases, current.approvedCategoryAliases, current.approvedItemAliases).take(6)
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

    fun refreshDailyEngagement() {
        viewModelScope.launch {
            try {
                val updated=repository.dailyEngagement(_uiState.value.recentEntries)
                _uiState.update { it.copy(dailyEngagement=updated) }
            } catch(cancelled:CancellationException) {
                throw cancelled
            } catch(_ : Exception) {
                // Keep the last successful daily card while offline.
            }
        }
    }

    fun trackItemView(itemId:Long) {
        viewModelScope.launch { repository.trackItemView(itemId) }
    }

    fun voteDailyPoll(pollId:String,optionIndex:Int) {
        viewModelScope.launch {
            try {
                val accepted=repository.voteDailyPoll(pollId,optionIndex)
                if(accepted) {
                    val updated=repository.dailyEngagement(_uiState.value.recentEntries)
                    _uiState.update { it.copy(dailyEngagement=updated,errorMessage=null) }
                } else {
                    _uiState.update { it.copy(errorMessage="ഈ പോളിൽ നിങ്ങൾ ഇതിനകം വോട്ട് ചെയ്തിരിക്കാം.") }
                }
            } catch(cancelled:CancellationException) {
                throw cancelled
            } catch(error:Exception) {
                _uiState.update { it.copy(errorMessage=error.message ?: "വോട്ട് രേഖപ്പെടുത്താനായില്ല") }
            }
        }
    }

    fun clearSearch() {
        searchJob?.cancel()
        searchJob = null
        _uiState.update { it.copy(searchResults = emptyList(), isSearchLoading = false) }
    }
}
