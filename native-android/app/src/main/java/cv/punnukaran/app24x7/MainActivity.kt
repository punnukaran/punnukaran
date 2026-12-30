package cv.punnukaran.app24x7

import android.content.Intent
import android.net.Uri
import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.result.contract.ActivityResultContracts
import com.google.android.play.core.appupdate.AppUpdateManager
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import androidx.core.content.ContextCompat
import android.os.Bundle
import android.app.NotificationChannel
import android.app.NotificationManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.repeatOnLifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.zIndex
import androidx.compose.foundation.border
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.unit.sp
import coil.ImageLoader
import coil.decode.SvgDecoder
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.async
import kotlinx.coroutines.supervisorScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URLEncoder
import java.net.URL

private val Navy = Color(0xFF0A1F44)
private val Navy2 = Color(0xFF12305E)
private val Gold = Color(0xFFF2C96B)
private val Cream = Color(0xFFFBF6EC)
private val Paper = Color(0xFFFFFDF8)
private val Ink = Color(0xFF1B2638)
private val Muted = Color(0xFF687487)
private val Line = Color(0xFFD8C58E)
class MainActivity : ComponentActivity() {
    private lateinit var appUpdateManager: AppUpdateManager
    private var updateFlowStarted = false
    private val updateLauncher = registerForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) { _ ->
        // A dismissed update flow can be offered again on the next app launch.
    }
    private val installStateListener = InstallStateUpdatedListener { state ->
        if (state.installStatus() == InstallStatus.DOWNLOADED) {
            appUpdateManager.completeUpdate()
        }
    }
    private val notificationPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) PushRegistration.register(this)
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        savePendingPollIntent(intent)
        appUpdateManager = AppUpdateManagerFactory.create(this)
        appUpdateManager.registerListener(installStateListener)
        DirectoryRepository.initialize(this)
        DirectorySyncWorker.schedule(this)
        window.statusBarColor = android.graphics.Color.rgb(10, 31, 68)
        window.navigationBarColor = android.graphics.Color.rgb(251, 246, 236)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) window.decorView.systemUiVisibility = window.decorView.systemUiVisibility or android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) window.isNavigationBarContrastEnforced = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel("punnukaran_updates_premium", "Punnukaran Updates", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "പുന്നുകരൻ പുതിയ അപ്ഡേറ്റുകൾ"
                setSound(Uri.parse("android.resource://$packageName/${R.raw.punnukaran_premium_rich_1s}"), android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION).setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                enableVibration(true)
                enableLights(true)
            }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
        setContent { MaterialTheme(colorScheme = lightColorScheme(primary=Navy, secondary=Navy2, tertiary=Gold, background=Cream, surface=Paper, onPrimary=Color.White, onBackground=Ink, onSurface=Ink)) {
            PunnukaranApp(::call, ::whatsapp, ::share, ::open, ::email, ::finish)
        } }
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            PushRegistration.register(this)
        }
    }
    private fun call(n: String) { startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + n.filter { it.isDigit() || it == '+' }))) }
    private fun whatsapp(n: String) {
        val d = n.filter { it.isDigit() }.let { if (it.length == 10) "91" + it else it }
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + d)))
    }
    private fun share(e: Entry) {
        val text = buildString {
            append(e.title); e.subtitle?.let { append("\n" + it) }; e.place?.let { append("\nസ്ഥലം: " + it) }
            e.phone?.let { append("\nഫോൺ: " + it) }; e.body?.let { append("\n" + it) }; e.fields?.let { append("\n" + it) }; append("\nhttps://punnukaran.cv/")
        }
        startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "പങ്കുവെക്കുക"))
    }
    private fun open(u: String) { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u))) }
    private fun email() { startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:admin@punnukaran.cv"))) }

    private fun savePendingPollIntent(source: Intent?) {
        val pollId = source?.getStringExtra("poll_id")?.trim().orEmpty()
        if (pollId.isNotBlank()) {
            getSharedPreferences("punnukaran_poll_identity", MODE_PRIVATE)
                .edit().putString("pending_poll_id", pollId).apply()
            PendingPollNavigation.request(pollId)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        savePendingPollIntent(intent)
    }


    override fun onResume() {
        super.onResume()
        if (Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
            PushRegistration.register(this)
        }
        if (!::appUpdateManager.isInitialized) return
        appUpdateManager.appUpdateInfo
            .addOnSuccessListener { info ->
                when {
                    info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS -> {
                        if (info.isUpdateTypeAllowed(AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build())) {
                            updateFlowStarted = true
                            appUpdateManager.startUpdateFlowForResult(
                                info, updateLauncher, AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build()
                            )
                        }
                    }
                    info.installStatus() == InstallStatus.DOWNLOADED -> appUpdateManager.completeUpdate()
                    info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE && !updateFlowStarted -> {
                        val immediate = AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build()
                        val flexible = AppUpdateOptions.newBuilder(AppUpdateType.FLEXIBLE).build()
                        val options = when {
                            info.updatePriority() >= 4 && info.isUpdateTypeAllowed(immediate) -> immediate
                            info.isUpdateTypeAllowed(flexible) -> flexible
                            info.isUpdateTypeAllowed(immediate) -> immediate
                            else -> null
                        }
                        if (options != null) {
                            updateFlowStarted = true
                            appUpdateManager.startUpdateFlowForResult(info, updateLauncher, options)
                        }
                    }
                }
            }
    }

    override fun onDestroy() {
        if (::appUpdateManager.isInitialized) appUpdateManager.unregisterListener(installStateListener)
        super.onDestroy()
    }
}

private enum class Page { HOME, CATEGORY, SEARCH, ADD, CONTACT, DETAIL }

private fun displayFieldValues(raw: String?): String? {
    if (raw.isNullOrBlank()) return null
    val values = raw.lineSequence().map { line -> line.substringAfter(':', line).trim() }
        .filter { it.isNotBlank() && !it.equals("null", ignoreCase = true) }
    return values.joinToString(" · ").takeIf { it.isNotBlank() }
}

@Composable
private fun PunnukaranApp(call:(String)->Unit, wa:(String)->Unit, share:(Entry)->Unit, open:(String)->Unit, email:()->Unit, onExit:()->Unit) {
    val headerContext = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    var activePoll by remember { mutableStateOf<PollSummary?>(null) }
    var showPoll by remember { mutableStateOf(false) }
    var activeCelebration by remember { mutableStateOf<CelebrationEvent?>(null) }
    var selectedCelebration by remember { mutableStateOf<CelebrationEvent?>(null) }
    val pollDeviceId = remember(headerContext) { PollDeviceIdentity.id(headerContext) }
    val pendingPollId by PendingPollNavigation.pollId.collectAsStateWithLifecycle()
    val viewModel: MainViewModel = viewModel()
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val cats = uiState.categories
    val slides = uiState.slides
    var blockedContactsRevision by remember { mutableIntStateOf(0) }
    val recent = remember(headerContext, uiState.recentEntries, blockedContactsRevision) {
        uiState.recentEntries.filterNot { BlockedContacts.isBlocked(headerContext, it) || BlockedContacts.isItemBlocked(headerContext, it) }
    }
    val homeSuggestions = remember(headerContext, uiState.homeSuggestions, blockedContactsRevision) {
        uiState.homeSuggestions.filterNot { BlockedContacts.isBlocked(headerContext, it) || BlockedContacts.isItemBlocked(headerContext, it) }
    }
    val homeConfig = uiState.homeConfig
    val rows = remember(headerContext, uiState.categoryEntries, blockedContactsRevision) {
        uiState.categoryEntries.filterNot { BlockedContacts.isBlocked(headerContext, it) || BlockedContacts.isItemBlocked(headerContext, it) }
    }
    val results = remember(headerContext, uiState.searchResults, blockedContactsRevision) {
        uiState.searchResults.filterNot { BlockedContacts.isBlocked(headerContext, it) || BlockedContacts.isItemBlocked(headerContext, it) }
    }
    val loading = uiState.isHomeLoading
    val busy = uiState.isBusy
    val errorText = uiState.errorMessage

    var page by remember { mutableStateOf(Page.HOME) }
    var selected by remember { mutableStateOf<Cat?>(null) }
    var categoryPath by remember { mutableStateOf<List<Cat>>(emptyList()) }
    fun openCategory(category: Cat) {
        categoryPath = listOf(category)
        selected = category
        page = Page.CATEGORY
    }
    fun selectChildCategory(category: Cat) {
        categoryPath = categoryPath + category
        selected = category
    }
    fun backCategory() {
        if (categoryPath.size > 1) {
            categoryPath = categoryPath.dropLast(1)
            selected = categoryPath.last()
        } else {
            categoryPath = emptyList()
            selected = null
            page = Page.HOME
        }
    }
    var detail by remember { mutableStateOf<Entry?>(null) }
    var query by remember { mutableStateOf("") }
    var searchTrigger by remember { mutableIntStateOf(0) }
    var slideIndex by remember { mutableIntStateOf(0) }
    var updatePromptDismissed by remember { mutableStateOf(false) }
    val installedVersionCode = remember(headerContext) {
        @Suppress("DEPRECATION")
        headerContext.packageManager.getPackageInfo(headerContext.packageName, 0).versionCode
    }
    val updateAvailable = uiState.appSettings.latestVersionCode > installedVersionCode
    val forceUpdateRequired =
        uiState.appSettings.forceUpdate &&
        uiState.appSettings.minimumSupportedVersionCode > installedVersionCode

    LaunchedEffect(Unit) { viewModel.loadHome() }
    // Event discovery is deliberately low-frequency and independent of first Home rendering.
    // A slow/offline celebration endpoint must never delay directory navigation.
    LaunchedEffect(lifecycleOwner) {
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                try {
                    val event = withContext(Dispatchers.IO) { CelebrationApi.activeEvents().firstOrNull() }
                    activeCelebration = event
                } catch (_: Exception) {
                    // Keep the last successful event card on transient network failures.
                }
                delay(10 * 60 * 1000L)
            }
        }
    }
    // Poll discovery is asynchronous and only runs while the app is in the foreground.
    LaunchedEffect(lifecycleOwner) {
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                try {
                    val fresh = withContext(Dispatchers.IO) { Api.activeDailyPoll() }
                    activePoll = fresh
                    if (fresh == null) showPoll = false
                } catch (_: Exception) { /* Keep the last known poll without blocking app navigation. */ }
                delay(120000)
            }
        }
    }
    LaunchedEffect(pendingPollId) {
        val stored = headerContext.getSharedPreferences("punnukaran_poll_identity", android.content.Context.MODE_PRIVATE)
            .getString("pending_poll_id", null)
        val id = pendingPollId ?: stored ?: return@LaunchedEffect
        try {
            val target = withContext(Dispatchers.IO) { Api.activeDailyPollById(id) }
            if (target != null) {
                activePoll = target
                showPoll = true
            }
        } catch (_: Exception) { }
        headerContext.getSharedPreferences("punnukaran_poll_identity", android.content.Context.MODE_PRIVATE)
            .edit().remove("pending_poll_id").apply()
        PendingPollNavigation.clear()
    }
    LaunchedEffect(Unit) {
        while (true) {
            delay(120000)
            viewModel.refreshSlides()
            viewModel.refreshAppSettings()
        }
    }
    LaunchedEffect(uiState.appSettings.pushNotifications) { PushRegistration.setEnabled(headerContext, uiState.appSettings.pushNotifications) }
    LaunchedEffect(slides, uiState.appSettings.homeSlider, uiState.appSettings.dynamicCards) { val imageCount = if (uiState.appSettings.homeSlider) slides.count { it.startsWith("https://") || it.startsWith("http://") }.coerceAtMost(9) else 0; val slideCount = imageCount + if (uiState.appSettings.dynamicCards) 1 else 0; slideIndex = 0; while (slideCount > 1) { delay(4000); slideIndex = (slideIndex + 1) % slideCount } }
    LaunchedEffect(selected?.id) {
        val c = selected ?: return@LaunchedEffect
        if (c.kind != "contact") viewModel.loadCategory(c.id)
        else viewModel.clearCategory()
    }
    LaunchedEffect(searchTrigger, page) {
        if (page == Page.SEARCH && searchTrigger > 0 && query.trim().length >= 2) {
            viewModel.search(query)
        } else if (page == Page.SEARCH && searchTrigger == 0) viewModel.clearSearch()
    }
    val roots = cats.filter { it.parent == null && it.kind != "contact" }
        .sortedWith(compareBy<Cat> { it.name.contains("മറ്റുള്ളവ") || it.name.startsWith("മറ്റ്") || it.name.startsWith("മറ്റു") }.thenBy { it.sort }.thenBy { it.id })

    var navOpen by remember { mutableStateOf(false) }
    var navItemsVisible by remember { mutableIntStateOf(0) }
    LaunchedEffect(navOpen) {
        if (navOpen) { navItemsVisible = 0; for (i in 1..5) { delay(85); navItemsVisible = i } }
        else navItemsVisible = 0
    }
    val scope = rememberCoroutineScope()
        if (forceUpdateRequired) {
            Dialog(
                onDismissRequest = {},
                properties = DialogProperties(usePlatformDefaultWidth = false)
            ) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = Cream,
                    shape = RoundedCornerShape(0.dp)
                ) {
                    Column(
                        modifier = Modifier.fillMaxSize().padding(horizontal = 28.dp, vertical = 32.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text("PUNNUKARAN 24×7", color = Navy, fontSize = 25.sp, fontWeight = FontWeight.ExtraBold)
                        Spacer(Modifier.height(28.dp))
                        Icon(Icons.Default.SystemUpdate, contentDescription = null, tint = Navy, modifier = Modifier.size(64.dp))
                        Spacer(Modifier.height(20.dp))
                        Text("നിർബന്ധിത അപ്ഡേറ്റ്", color = Navy, fontSize = 23.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                        Spacer(Modifier.height(12.dp))
                        Text(
                            uiState.appSettings.updateMessage.ifBlank { "ആപ്പ് തുടർന്നുപയോഗിക്കാൻ പുതിയ പതിപ്പ് ഇൻസ്റ്റാൾ ചെയ്യുക." },
                            color = Ink, fontSize = 16.sp, textAlign = TextAlign.Center
                        )
                        Spacer(Modifier.height(28.dp))
                        Button(
                            onClick = { open("https://play.google.com/store/apps/details?id=cv.punnukaran.app24x7") },
                            modifier = Modifier.fillMaxWidth().height(54.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = Navy, contentColor = Color.White)
                        ) {
                            Text("Play Store-ൽ അപ്ഡേറ്റ് ചെയ്യുക", fontWeight = FontWeight.Bold)
                        }
                        Spacer(Modifier.height(12.dp))
                        Text("അപ്ഡേറ്റ് പൂർത്തിയാകുന്നതുവരെ ആപ്പ് ഉപയോഗിക്കാൻ കഴിയില്ല.", color = Muted, fontSize = 13.sp, textAlign = TextAlign.Center)
                    }
                }
            }
        } else if (updateAvailable && !updatePromptDismissed) {
            AlertDialog(
                onDismissRequest = { updatePromptDismissed = true },
                title = { Text("പുതിയ അപ്ഡേറ്റ് ലഭ്യമാണ്", color = Navy, fontWeight = FontWeight.Bold) },
                text = { Text(uiState.appSettings.updateMessage.ifBlank { "പുതിയ പതിപ്പ് ഇൻസ്റ്റാൾ ചെയ്യുക." }, color = Ink) },
                confirmButton = {
                    TextButton(onClick = { open("https://play.google.com/store/apps/details?id=cv.punnukaran.app24x7") }) {
                        Text("അപ്ഡേറ്റ് ചെയ്യുക")
                    }
                },
                dismissButton = {
                    TextButton(onClick = { updatePromptDismissed = true }) { Text("പിന്നീട്") }
                }
            )
        }
        Scaffold(
            containerColor = Cream,
            bottomBar = {
                if (page != Page.HOME) {
                    Box(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 7.dp)
                            .clip(RoundedCornerShape(32.dp))
                            .background(
                                Brush.verticalGradient(
                                    listOf(Color(0xE83A5272), Color(0xD9162D4D), Color(0xE6091B34))
                                )
                            )
                            .border(
                                BorderStroke(1.dp, Brush.verticalGradient(listOf(Color(0x99FFFFFF), Gold.copy(alpha = 0.62f), Color(0x55FFFFFF)))),
                                RoundedCornerShape(32.dp)
                            )
                    ) {
                        Box(Modifier.fillMaxWidth().height(1.dp).background(Color.White.copy(alpha = 0.28f)).align(Alignment.TopCenter))
                        Row(
                            Modifier.fillMaxWidth().height(54.dp).padding(horizontal = 7.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            val navItems = listOf(
                                Triple("ഹോം", Icons.Default.Home, Page.HOME),
                                Triple("തിരയുക", Icons.Default.Search, Page.SEARCH),
                                Triple("വിവരം നൽകുക", Icons.Default.AddCircleOutline, Page.ADD),
                                Triple("ബന്ധപ്പെടുക", Icons.Default.Call, Page.CONTACT)
                            )
                            navItems.forEach { (label, icon, target) ->
                                val active = page == target
                                Box(
                                    modifier = Modifier.weight(1f).fillMaxHeight()
                                        .clip(RoundedCornerShape(24.dp))
                                        .then(
                                            if (active) Modifier
                                                .background(Brush.verticalGradient(listOf(Color(0x55F2C96B), Color(0x22F2C96B))))
                                                .border(1.dp, Color(0x88F2C96B), RoundedCornerShape(24.dp))
                                            else Modifier
                                        )
                                        .clickable {
                                            page = target
                                            selected = null
                                            detail = null
                                            categoryPath = emptyList()
                                            navOpen = false
                                        },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        icon,
                                        contentDescription = label,
                                        tint = if (active) Color(0xFFFFE3A0) else Color.White.copy(alpha = 0.90f),
                                        modifier = Modifier.size(if (active) 23.dp else 21.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        ) { pad ->
            val navigateBack: () -> Unit = {
                when(page) {
                    Page.DETAIL -> page = Page.CATEGORY
                    Page.CATEGORY -> backCategory()
                    Page.SEARCH, Page.ADD, Page.CONTACT -> page = Page.HOME
                    Page.HOME -> Unit
                }
            }
            BackHandler(enabled = page != Page.HOME) { navigateBack() }
            Box(Modifier.fillMaxSize().padding(pad)) {
                val pageContentModifier = when (page) { Page.HOME -> Modifier; Page.CATEGORY -> Modifier.padding(top = 62.dp); else -> Modifier.padding(top = 56.dp) }
                Box(Modifier.fillMaxSize().then(pageContentModifier)) {
                    when(page) {
                        Page.HOME -> Home(roots,cats,slides,slideIndex,recent,homeConfig,uiState.appSettings,uiState.dynamicHomeSlide,loading,errorText,homeSuggestions,uiState.searchAliases,viewModel::suggestHome,viewModel::refreshDynamicHomeSlide,{openCategory(it)},{page=Page.SEARCH;query=it;searchTrigger++},{page=Page.ADD},{detail=it;page=Page.DETAIL;viewModel.trackItemView(it.id)},{page=Page.HOME;selected=null;detail=null},activePoll,{showPoll=true},activeCelebration,{selectedCelebration=activeCelebration})
                        Page.CATEGORY -> CategoryPage(selected,cats,rows,busy,errorText,::backCategory,::selectChildCategory,{detail=it;page=Page.DETAIL;viewModel.trackItemView(it.id)},call,wa,share)
                        Page.SEARCH -> SearchPage(query,{query=it},results,cats,uiState.searchAliases,busy,errorText,{searchTrigger++},{openCategory(it)},{detail=it;page=Page.DETAIL},call,wa,share)
                        Page.ADD -> SubmitPage(cats, open)
                        Page.CONTACT -> ContactPage({ open("https://wa.me/966574515746") }, email, open, { blockedContactsRevision++ })
                        Page.DETAIL -> detail?.let { DetailPage(it,cats,call,wa,share,back={page=Page.CATEGORY}) }
                    }
                }
                selectedCelebration?.let { event -> CelebrationDialog(event=event,deviceId=pollDeviceId,onDismiss={ selectedCelebration=null }) }
                if (showPoll && activePoll != null) {
                    PollDialog(poll = activePoll!!, deviceId = pollDeviceId, onDismiss = { showPoll = false })
                }
                if (uiState.appSettings.maintenance) {
                    Surface(
                        Modifier.fillMaxSize().zIndex(20f),
                        color=Cream
                    ) {
                        Column(
                            Modifier.fillMaxSize().padding(28.dp),
                            horizontalAlignment=Alignment.CenterHorizontally,
                            verticalArrangement=Arrangement.Center
                        ) {
                            Text("PUNNUKARAN 24×7",color=Navy,fontSize=21.sp,fontWeight=FontWeight.Black)
                            Spacer(Modifier.height(18.dp))
                            Text("താൽക്കാലിക പരിപാലനം",color=Navy,fontSize=19.sp,fontWeight=FontWeight.Bold)
                            Spacer(Modifier.height(8.dp))
                            Text(uiState.appSettings.maintenanceMessage,color=Muted,fontSize=14.sp,textAlign=TextAlign.Center)
                        }
                    }
                }
                if (page != Page.HOME) {
                    val pageTitle = when(page) {
                        Page.CATEGORY -> selected?.name ?: "വിഭാഗങ്ങൾ"
                        Page.SEARCH -> "തിരയുക"
                        Page.ADD -> "വിവരം നൽകുക"
                        Page.CONTACT -> "ബന്ധപ്പെടുക"
                        Page.DETAIL -> detail?.title ?: "വിവരങ്ങൾ"
                        Page.HOME -> ""
                    }
                    Surface(
                        modifier=Modifier.align(Alignment.TopCenter).fillMaxWidth().padding(horizontal=8.dp, vertical=if (page == Page.CATEGORY) 12.dp else 6.dp),
                        color=Color.Transparent,
                        shadowElevation=0.dp
                    ) {
                        Row(
                            Modifier.fillMaxWidth().height(42.dp),
                            verticalAlignment=Alignment.CenterVertically,
                            horizontalArrangement=Arrangement.spacedBy(7.dp)
                        ) {
                            if (false) Surface( // Legacy popup disabled; the bottom navigation bar is used instead.
                                modifier=Modifier.size(38.dp),
                                color=Navy, shape=RoundedCornerShape(10.dp),
                                border=BorderStroke(0.8.dp,Gold.copy(alpha=.85f))
                            ) {
                                Box {
                                    IconButton(onClick={navOpen=true}, modifier=Modifier.size(38.dp)) {
                                        Icon(Icons.Default.Menu,contentDescription="നാവിഗേഷൻ തുറക്കുക",tint=Color.White,modifier=Modifier.size(19.dp))
                                    }
                                    Popup(
                                        alignment=Alignment.TopStart,
                                        offset=IntOffset(0,42),
                                        onDismissRequest={navOpen=false},
                                        properties=PopupProperties(focusable=true)
                                    ) {
                                        Column(verticalArrangement=Arrangement.spacedBy(7.dp),horizontalAlignment=Alignment.CenterHorizontally) {
                                            AnimatedVisibility(visible=navItemsVisible>=1,enter=fadeIn(tween(140))+slideInVertically(initialOffsetY={-it/2})) { DrawerIconTile(Icons.Default.Home,page==Page.HOME,"ഹോം") { page=Page.HOME;selected=null;detail=null;navOpen=false } }
                                            AnimatedVisibility(visible=navItemsVisible>=2,enter=fadeIn(tween(140))+slideInVertically(initialOffsetY={-it/2})) { DrawerIconTile(Icons.Default.Search,page==Page.SEARCH,"തിരയുക") { page=Page.SEARCH;selected=null;detail=null;navOpen=false } }
                                            AnimatedVisibility(visible=navItemsVisible>=3,enter=fadeIn(tween(140))+slideInVertically(initialOffsetY={-it/2})) { DrawerIconTile(Icons.Default.AddCircleOutline,page==Page.ADD,"വിവരം നൽകുക") { page=Page.ADD;selected=null;detail=null;navOpen=false } }
                                            AnimatedVisibility(visible=navItemsVisible>=4,enter=fadeIn(tween(140))+slideInVertically(initialOffsetY={-it/2})) { DrawerIconTile(Icons.Default.Info,page==Page.CONTACT,"ബന്ധപ്പെടുക") { page=Page.CONTACT;selected=null;detail=null;navOpen=false } }
                                            AnimatedVisibility(visible=navItemsVisible>=5,enter=fadeIn(tween(140))+slideInVertically(initialOffsetY={-it/2})) { DrawerIconTile(Icons.Default.ExitToApp,false,"പുറത്ത് കടക്കുക",exit=true) { navOpen=false;onExit() } }
                                        }
                                    }
                                }
                            }
                            Surface(
                                modifier=Modifier.size(38.dp),
                                color=Navy, shape=RoundedCornerShape(10.dp),
                                border=BorderStroke(0.8.dp,Gold.copy(alpha=.85f))
                            ) {
                                IconButton(onClick=navigateBack, modifier=Modifier.size(38.dp)) {
                                    Icon(Icons.Default.ArrowBack,contentDescription="തിരികെ",tint=Color.White,modifier=Modifier.size(19.dp))
                                }
                            }
                            Surface(
                                modifier=Modifier.weight(1f).height(38.dp),
                                color=Color.White,
                                shape=RoundedCornerShape(10.dp),
                                border=BorderStroke(0.6.dp,Color(0xFFE1E5EC)),
                                shadowElevation=1.dp
                            ) {
                                Row(Modifier.fillMaxSize().padding(horizontal=12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                                    if (page == Page.CATEGORY) Text(selected?.icon?.takeIf { it.isNotBlank() } ?: "📂",fontSize=17.sp)
                                    Text(pageTitle,color=Navy,fontSize=14.sp,fontWeight=FontWeight.Bold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                }
                            }
                        }
                    }
                }
            }
        }
}

@Composable private fun DrawerIconTile(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    selected: Boolean,
    description: String,
    exit: Boolean = false,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier.size(42.dp).clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            icon,
            contentDescription = description,
            tint = if (selected) Gold else Navy,
            modifier = Modifier.size(24.dp)
        )
    }
}

@Composable private fun TopBar(onHome:()->Unit) {
    val context = LocalContext.current
    val imageLoader = remember { ImageLoader.Builder(context).components { add(SvgDecoder.Factory()) }.build() }
    Row(Modifier.fillMaxWidth().height(60.dp).background(Navy).clickable(onClick=onHome).padding(horizontal=14.dp,vertical=7.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
        AsyncImage(model="https://punnukaran.cv/punnukaran-logo.svg?v=1",contentDescription="Punnukaran logo",modifier=Modifier.size(44.dp).clip(RoundedCornerShape(50)).border(2.dp,Color.White,RoundedCornerShape(50)).background(Color.White),imageLoader=imageLoader,contentScale=ContentScale.Crop)
        Column(verticalArrangement=Arrangement.spacedBy((-2).dp)) {
            Text("PUNNUKARAN",color=Color.White,fontWeight=FontWeight.ExtraBold,fontSize=17.sp,letterSpacing=.2.sp)
            Text("നമ്മുടെ നാട് • നമ്മുടെ വിവരങ്ങൾ",color=Cream,fontSize=10.sp)
        }
    }
}


@Composable private fun NativeNavItem(label:String,icon:androidx.compose.ui.graphics.vector.ImageVector,selected:Boolean,modifier:Modifier=Modifier,onClick:()->Unit) {
    Column(modifier.fillMaxHeight().clickable(onClick=onClick),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center) {
        Icon(icon,null,tint=if(selected)Navy else Navy2,modifier=Modifier.size(20.dp))
        Text(label,color=if(selected)Navy else Navy2,fontSize=10.sp,fontWeight=if(selected)FontWeight.Bold else FontWeight.Medium,maxLines=1)
    }
}

@Composable
private fun DynamicHomeSlidePanel(data: DynamicHomeSlide, categories: List<Cat>) {
    val subcategories = categories.filter { it.parent != null }.sortedBy { it.id }
    val indiaClock = remember { java.util.TimeZone.getTimeZone("Asia/Kolkata") }
    val indiaCalendar = java.util.Calendar.getInstance(indiaClock).apply { timeInMillis = System.currentTimeMillis() }
    val eightHourWindow = "${indiaCalendar.get(java.util.Calendar.YEAR)}-${indiaCalendar.get(java.util.Calendar.DAY_OF_YEAR)}-${indiaCalendar.get(java.util.Calendar.HOUR_OF_DAY) / 8}".hashCode().toLong()
    val rotatingSubcategory = subcategories.takeIf { it.isNotEmpty() }?.get(
        kotlin.random.Random(eightHourWindow.hashCode()).nextInt(subcategories.size)
    )?.name ?: "ഉപവിഭാഗങ്ങൾ ഉടൻ ലഭ്യമാകും"
    val latestLines = data.latest.take(2).map { row ->
        listOf(row.title, row.place).filter { it.isNotBlank() }.joinToString(" · ")
    }
    val featuredTitle = listOf(data.featuredName, data.featuredPlace)
        .filter { it.isNotBlank() }.joinToString(" · ")
    val featuredLines = listOf(
        featuredTitle.ifBlank { "ഇന്ന് ശ്രദ്ധിക്കപ്പെട്ട സ്ഥാപനം ഉടൻ" },
        data.featuredOperation.ifBlank { "പ്രവർത്തന വിവരം ലഭ്യമല്ല" }
    )
    Column(Modifier.fillMaxWidth().fillMaxHeight(), verticalArrangement=Arrangement.spacedBy(5.dp)) {
        Text(data.headerTitle,color=Color(0xFFFFD45F),fontSize=13.sp,fontWeight=FontWeight.ExtraBold,maxLines=1,overflow=TextOverflow.Ellipsis)
        Row(Modifier.weight(1f), horizontalArrangement=Arrangement.spacedBy(7.dp)) {
            DynamicInfoTile(data.featuredLabel,
                featuredLines,
                Modifier.weight(1f))
            DynamicInfoTile(data.latestLabel,
                latestLines.ifEmpty { listOf("പുതിയ വിവരങ്ങൾ ഉടൻ ലഭ്യമാകും") },
                Modifier.weight(1f))
        }
        Row(Modifier.weight(1f), horizontalArrangement=Arrangement.spacedBy(7.dp)) {
            // "കൂടുതൽ തിരഞ്ഞത്": show one randomly selected subcategory per 8-hour window.
            DynamicInfoTile(data.searchLabel,
                listOf(rotatingSubcategory),
                Modifier.weight(1f))
            DynamicInfoTile(data.totalLabel,
                listOf(data.totalItems.toString()),
                Modifier.weight(1f), countStyle=true)
        }
    }
}

@Composable
private fun DynamicInfoTile(title: String, lines: List<String>, modifier: Modifier = Modifier, countStyle:Boolean=false) {
    Surface(
        modifier = modifier.fillMaxHeight(),
        color = Color(0xFF102B55).copy(alpha=.82f),
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.15.dp, Color(0xFFFFD477)),
        shadowElevation = 5.dp
    ) {
        BoxWithConstraints(
            Modifier.fillMaxSize().background(
                Brush.linearGradient(listOf(Color(0xFF173765).copy(alpha=.82f),Color(0xFF071A38).copy(alpha=.94f)))
            ).padding(horizontal=8.dp, vertical=6.dp)
        ) {
            val compact = maxHeight < 100.dp || maxWidth < 132.dp
            val widthFactor = (maxWidth.value / 150f).coerceIn(.72f, 1.12f)
            val titleSize = ((11f - ((title.length - 14).coerceAtLeast(0) * .12f)).coerceIn(8f,11f) * widthFactor).coerceIn(7f,11f)
            Column(Modifier.fillMaxWidth(), horizontalAlignment=Alignment.Start,
                verticalArrangement=Arrangement.spacedBy(if(compact) 3.dp else 4.dp)) {
                Text(title, color=Color(0xFFFFD45F), fontSize=titleSize.sp,
                    fontWeight=FontWeight.ExtraBold, maxLines=1, overflow=TextOverflow.Ellipsis)
                lines.take(if(countStyle) 1 else 2).forEachIndexed { index, line ->
                    if (index > 0) Spacer(Modifier.height(if(compact) 5.dp else 8.dp))
                    val fittedSize = ((12f - ((line.length - 18).coerceAtLeast(0) * .13f)).coerceIn(8f,12f) * widthFactor).coerceIn(7f,12f)
                    val countSize = ((27f - (line.length.coerceAtLeast(3) * 1.1f)).coerceIn(17f,27f) * widthFactor).coerceIn(14f,27f)
                    Text(line, color=Color.White,
                        fontSize=if(countStyle) countSize.sp else fittedSize.sp,
                        lineHeight=if(countStyle) (countSize * 1.12f).sp else (fittedSize * 1.18f).sp,
                        fontWeight=if(countStyle) FontWeight.Black else FontWeight.SemiBold,
                        maxLines=if(countStyle || compact) 1 else 2, overflow=TextOverflow.Ellipsis)
                }
            }
        }
    }
}

@Composable private fun Home(roots:List<Cat>,allCategories:List<Cat>,slides:List<String>,index:Int,recent:List<Entry>,config:HomeConfig,appSettings:AppOnlySettings,dynamicSlide:DynamicHomeSlide?,loading:Boolean,error:String?,suggestions:List<Entry>,searchAliases:Map<Long,String>,suggestHome:(String)->Unit,refreshDynamicSlide:()->Unit,select:(Cat)->Unit,search:(String)->Unit,add:()->Unit,openEntry:(Entry)->Unit,goHome:()->Unit,activePoll:PollSummary?,openPoll:()->Unit,activeCelebration:CelebrationEvent?,openCelebration:()->Unit) {
    val context = LocalContext.current
    val slideImageLoader = remember(context) { ImageLoader.Builder(context).crossfade(180).build() }
    val logoImageLoader = remember(context) { ImageLoader.Builder(context).components { add(SvgDecoder.Factory()) }.build() }
    var input by remember { mutableStateOf("") }
    var failedSlideUrls by remember { mutableStateOf(emptySet<String>()) }
    var categorySuggestions by remember { mutableStateOf(emptyList<Cat>()) }
    LaunchedEffect(input,allCategories,searchAliases) {
        val term=input.trim()
        if(term.isBlank()) {
            suggestHome("")
            categorySuggestions=emptyList()
        } else {
            categorySuggestions=SearchLanguage.matchingCategories(allCategories,term,searchAliases)
            delay(180)
            suggestHome(term)
        }
    }
    val blink = rememberInfiniteTransition(label="comingSoonBlink")
    val blinkAlpha by blink.animateFloat(initialValue=1f,targetValue=.35f,animationSpec=infiniteRepeatable(animation=tween(750),repeatMode=RepeatMode.Reverse),label="comingSoonAlpha")
    val uploadedSlides = if(appSettings.homeSlider) slides.filter { it.startsWith("https://") || it.startsWith("http://") }.take(5) else emptyList()
    val dynamicSlideEnabled = appSettings.dynamicCards
    val currentSlide = when {
        index in uploadedSlides.indices -> HomeSlide(image=uploadedSlides[index])
        dynamicSlideEnabled && index == uploadedSlides.size -> HomeSlide(title="തത്സമയ വിവരങ്ങൾ", icon="↻", dynamic=dynamicSlide ?: DynamicHomeSlide())
        else -> null
    }
    BoxWithConstraints(Modifier.fillMaxSize()) {
    val columns = when { maxWidth >= 900.dp -> 4; maxWidth >= 600.dp -> 3; else -> 2 }
    val firstCategoryCount = columns * 3
    Column(Modifier.fillMaxSize()) {
        Row(
            Modifier.fillMaxWidth().height(52.dp).padding(horizontal=11.dp, vertical=3.dp),
            verticalAlignment=Alignment.CenterVertically,
            horizontalArrangement=Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment=Alignment.CenterVertically,
                horizontalArrangement=Arrangement.spacedBy(7.dp),
                modifier=Modifier.weight(1f)
            ) {
                AsyncImage(
                    model="https://punnukaran.cv/punnukaran-logo.svg?v=1",
                    contentDescription="Punnukaran logo",
                    modifier=Modifier.size(36.dp).clip(RoundedCornerShape(50)).background(Color.White),
                    imageLoader=logoImageLoader,
                    contentScale=ContentScale.Crop
                )
                Column(
                    verticalArrangement=Arrangement.spacedBy(0.dp),
                    horizontalAlignment=Alignment.Start
                ) {
                    Text(
                        "PUNNUKARAN",
                        color=Color.Black,
                        fontSize=13.sp,
                        fontWeight=FontWeight.Black,
                        letterSpacing=.2.sp,
                        maxLines=1,
                        softWrap=false
                    )
                    Box(Modifier.width(98.dp).height(2.dp).background(Gold))
                    Text(
                        "24x7",
                        color=Color.Black,
                        fontSize=12.sp,
                        fontWeight=FontWeight.ExtraBold,
                        letterSpacing=1.sp,
                        lineHeight=13.sp
                    )
                }
            }
            if (activePoll != null) PollEntryChip(onClick = openPoll)
            if (appSettings.launchingSoonEnabled && appSettings.launchingSoonText.isNotBlank()) {
                Text(
                    appSettings.launchingSoonText,
                    color=Gold,
                    fontSize=10.sp,
                    fontWeight=FontWeight.ExtraBold,
                    letterSpacing=.3.sp,
                    modifier=Modifier.alpha(blinkAlpha).padding(start=5.dp),
                    maxLines=1,
                    softWrap=false
                )
                if (appSettings.launchingSoonInfo.isNotBlank()) {
                    Text(
                        appSettings.launchingSoonInfo,
                        color=Color.White,
                        fontSize=9.sp,
                        fontWeight=FontWeight.Medium,
                        modifier=Modifier.padding(start=5.dp, top=2.dp),
                        maxLines=2
                    )
                }
            }
        }
        if(appSettings.versionNotice.isNotBlank()) {
            Surface(Modifier.fillMaxWidth().padding(horizontal=10.dp,vertical=3.dp),color=Color(0xFFFFF0D1),shape=RoundedCornerShape(8.dp),border=BorderStroke(1.dp,Gold)) {
                Text(appSettings.versionNotice,Modifier.padding(horizontal=10.dp,vertical=6.dp),color=Navy,fontSize=11.sp,fontWeight=FontWeight.Bold)
            }
        }
        if(currentSlide!=null) {
            AnimatedContent(
                targetState=currentSlide,
                modifier=Modifier.fillMaxWidth(),
                transitionSpec={ slideInHorizontally(initialOffsetX={it}) togetherWith slideOutHorizontally(targetOffsetX={-it}) },
                label="homeSlide"
            ) { slide ->
                if(slide.image!=null) {
                    val imageUrl = slide.image
                    Box(Modifier.fillMaxWidth().padding(horizontal=12.dp).padding(top=4.dp).aspectRatio(16f/9f).clip(RoundedCornerShape(18.dp)).background(Paper).border(1.dp,Gold.copy(alpha=.65f),RoundedCornerShape(18.dp))) {
                        AsyncImage(model=imageUrl,contentDescription="Punnukaran banner",modifier=Modifier.fillMaxSize(),contentScale=ContentScale.Crop,imageLoader=slideImageLoader,onError={ failedSlideUrls = failedSlideUrls + imageUrl })
                        if(imageUrl in failedSlideUrls) {
                            Surface(Modifier.fillMaxSize(),color=Color(0xFF5E0C18),shape=RoundedCornerShape(12.dp),border=BorderStroke(1.dp,Gold)) {
                                Column(Modifier.fillMaxSize().padding(16.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center) {
                                    Text("ബാനർ ചിത്രം ലഭ്യമല്ല",color=Color.White,fontSize=16.sp,fontWeight=FontWeight.Bold)
                                    Text("ചിത്രം ഇപ്പോൾ ലഭ്യമല്ല. ദയവായി കുറച്ച് സമയത്തിന് ശേഷം വീണ്ടും ശ്രമിക്കുക.",color=Color(0xFFFFE7B0),fontSize=11.sp,textAlign=TextAlign.Center)
                                }
                            }
                        }
                    }
                } else {
                    val lines = slide.text.split("\\n", "\n").filter { it.isNotBlank() }
                    val isFeatured = slide.icon == "✨"
                    val isPopular = slide.icon == "📊"
                    val isDynamic = slide.dynamic != null
                    Surface(
                        Modifier.fillMaxWidth().padding(horizontal=10.dp).padding(top=4.dp).aspectRatio(16f/9f),
                        shape=RoundedCornerShape(18.dp),
                        color=Color(0xFF0A1F44),
                        border=BorderStroke(1.4.dp,Color(0xFFFFD477)),
                        shadowElevation=8.dp
                    ) {
                        Box(
                            Modifier.fillMaxSize().background(
                                Brush.linearGradient(listOf(Color(0xFF102D59),Color(0xFF071A38),Color(0xFF0A1F44)))
                            ).padding(10.dp),
                            contentAlignment=Alignment.Center
                        ) {
                            if (isDynamic) {
                                DynamicHomeSlidePanel(slide.dynamic!!, allCategories)
                            } else {
                                Column(Modifier.fillMaxSize(),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center) {
                                    Text(slide.title,color=Color(0xFFFFD45F),fontSize=16.sp,fontWeight=FontWeight.ExtraBold)
                                    Text(lines.firstOrNull() ?: "വിവരങ്ങൾ ഉടൻ ലഭ്യമാകും",color=Color.White,fontSize=15.sp,fontWeight=FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            }
        }
        if(appSettings.search) {
            Spacer(Modifier.height(7.dp))
            Box(Modifier.fillMaxWidth().height(46.dp).padding(horizontal=10.dp)) {
                Surface(
                    modifier=Modifier.fillMaxWidth().height(44.dp),
                    color=Color.White,
                    shape=RoundedCornerShape(12.dp),
                    border=BorderStroke(1.5.dp,Navy2.copy(alpha=.9f)),
                    shadowElevation=3.dp
                ) {
                    Row(Modifier.fillMaxSize().padding(horizontal=10.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Default.Search,null,tint=Navy2,modifier=Modifier.size(19.dp))
                        Box(Modifier.weight(1f),contentAlignment=Alignment.CenterStart) {
                            if(input.isEmpty()) Text("തിരയേണ്ടത് ഇവിടെ കൊടുക്കുക",color=Muted,fontSize=11.sp,maxLines=1,overflow=TextOverflow.Ellipsis)
                            BasicTextField(input,{input=it},Modifier.fillMaxWidth(),singleLine=true,textStyle=TextStyle(color=Ink,fontSize=12.sp,fontWeight=FontWeight.Medium))
                        }
                        Surface(onClick={search(input)},color=Color.Transparent,shape=RoundedCornerShape(9.dp),border=BorderStroke(1.dp,Color(0xFFE9C66C)),shadowElevation=2.dp) {
                            Box(Modifier.background(Brush.linearGradient(listOf(Color(0xFFFFE9A8),Color(0xFFD6A63F),Color(0xFFFFD978)))).padding(horizontal=13.dp,vertical=7.dp)) {
                                Text("തിരയുക",color=Color(0xFF34230A),fontSize=10.sp,fontWeight=FontWeight.ExtraBold)
                            }
                        }
                    }
                }
            }
            if(input.trim().length >= 2 && (suggestions.isNotEmpty() || categorySuggestions.isNotEmpty())) {
                Surface(
                    Modifier.fillMaxWidth(0.94f).padding(horizontal=10.dp).padding(top=4.dp,bottom=2.dp),
                    color=Paper,
                    shape=RoundedCornerShape(12.dp),
                    border=BorderStroke(1.dp,Color(0xFFD6B65F)),
                    shadowElevation=2.dp
                ) {
                    Column {
                        suggestions.distinctBy { it.id }.take(5).forEach { entry ->
                            Row(
                                Modifier.fillMaxWidth().clickable { search(entry.title); input="" }
                                    .padding(horizontal=9.dp,vertical=4.dp),
                                verticalAlignment=Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(1.dp)) {
                                    Text(entry.title,color=Ink,fontSize=11.sp,fontWeight=FontWeight.SemiBold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                    val categoryName = allCategories.firstOrNull { it.id==entry.category }?.name ?: "വിവരങ്ങൾ"
                                    val workDetail = listOfNotNull(entry.subtitle, displayFieldValues(entry.fields)?.take(90))
                                        .firstOrNull { it.isNotBlank() }
                                    Text(listOfNotNull(categoryName, entry.place, workDetail).joinToString(" · "),color=Muted,fontSize=9.sp,maxLines=1,overflow=TextOverflow.Ellipsis)
                                }
                                Icon(Icons.Default.ChevronRight,null,tint=Muted,modifier=Modifier.size(16.dp))
                            }
                        }
                        categorySuggestions.take((5 - suggestions.distinctBy { it.id }.take(5).size).coerceAtLeast(0)).forEach { category ->
                            Row(
                                Modifier.fillMaxWidth().clickable { select(category);input="" }
                                    .padding(horizontal=12.dp,vertical=6.dp),
                                verticalAlignment=Alignment.CenterVertically
                            ) {
                                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(1.dp)) {
                                    Text(category.name,color=Ink,fontSize=11.sp,fontWeight=FontWeight.SemiBold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                    Text("വിഭാഗം",color=Muted,fontSize=9.sp)
                                }
                                Icon(Icons.Default.ChevronRight,null,tint=Muted,modifier=Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }
        }
        LazyColumn(Modifier.weight(1f),contentPadding=PaddingValues(bottom=6.dp)) {
            if (activeCelebration != null) {
                item(key="active_celebration") { CelebrationHomeCard(activeCelebration,onClick=openCelebration) }
            }
            item {
                Column(Modifier.fillMaxWidth().padding(horizontal=16.dp).padding(top=8.dp)) {
                    Text(config.categoryHeading,Modifier.padding(top=6.dp,bottom=4.dp),color=Navy,fontSize=16.sp,fontWeight=FontWeight.Bold)
                }
            }
            if(loading)item{Loading()}
            if(error!=null)item{ErrorText(error)}
            if(!loading) {
                items(roots.take(firstCategoryCount).chunked(columns)){pair->
                    Row(Modifier.fillMaxWidth().padding(horizontal=16.dp,vertical=2.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        pair.forEach{CompactCatTile(it,Modifier.weight(1f)){select(it)}}
                        if(pair.size==1)Spacer(Modifier.weight(1f))
                    }
                }
                item {
                    Surface(
                        modifier=Modifier.fillMaxWidth().padding(horizontal=16.dp,vertical=4.dp).clickable(onClick=add),
                        color=Navy,
                        shape=RoundedCornerShape(11.dp),
                        border=BorderStroke(1.dp,Gold.copy(alpha=.85f)),
                        shadowElevation=1.dp
                    ) {
                        Row(
                            Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(Color(0xFF0A1F44),Color(0xFF12305E)))).padding(horizontal=9.dp,vertical=3.dp),
                            verticalAlignment=Alignment.CenterVertically,
                            horizontalArrangement=Arrangement.spacedBy(6.dp)
                        ) {
                            Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(0.dp)) {
                                Text("നിങ്ങൾക്കും ചേരാം",color=Color.White,fontSize=10.5.sp,lineHeight=12.sp,fontWeight=FontWeight.Bold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                Text("നാടിന്റെ ഡയറക്ടറിയിൽ",color=Color.White,fontSize=10.5.sp,lineHeight=12.sp,fontWeight=FontWeight.Bold,maxLines=1,overflow=TextOverflow.Ellipsis)
                            }
                            Surface(
                                color=Color(0xFFEAC96F),
                                shape=RoundedCornerShape(8.dp),
                                border=BorderStroke(1.dp,Color(0xFFF7E2A5)),
                                modifier=Modifier.height(26.dp).clickable(onClick=add)
                            ) {
                                Row(Modifier.padding(horizontal=8.dp),horizontalArrangement=Arrangement.Center,verticalAlignment=Alignment.CenterVertically) {
                                    Text("വിവരങ്ങൾ ചേർക്കുക",color=Navy,fontSize=10.sp,fontWeight=FontWeight.Bold,maxLines=1)
                                    Spacer(Modifier.width(3.dp))
                                    Icon(Icons.Default.ArrowForward,null,tint=Navy,modifier=Modifier.size(13.dp))
                                }
                            }
                        }
                    }
                }
                items(roots.drop(firstCategoryCount).chunked(columns)){pair->
                    Row(Modifier.fillMaxWidth().padding(horizontal=16.dp,vertical=4.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){
                        pair.forEach{CompactCatTile(it,Modifier.weight(1f)){select(it)}}
                        if(pair.size==1)Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
}
}

@Composable private fun CompactCatTile(c:Cat,modifier:Modifier=Modifier,onClick:()->Unit) {
    Surface(modifier.heightIn(min=70.dp).clickable(onClick=onClick),shape=RoundedCornerShape(15.dp),color=Color.White,border=BorderStroke(1.dp,Cream),shadowElevation=1.dp) {
        Row(Modifier.fillMaxWidth().heightIn(min=70.dp).padding(horizontal=9.dp,vertical=7.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)) {
            Box(Modifier.size(38.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFFEAF0F8)),contentAlignment=Alignment.Center){Text(c.icon.ifBlank{"📍"},fontSize=21.sp)}
            Text(c.name,Modifier.weight(1f),color=Navy,fontSize=12.sp,lineHeight=15.sp,fontWeight=FontWeight.Bold,maxLines=3,overflow=TextOverflow.Clip)
        }
    }
}

@Composable private fun CatTile(c:Cat,modifier:Modifier=Modifier,onClick:()->Unit) {
    Surface(modifier.heightIn(min=108.dp).clickable(onClick=onClick),shape=RoundedCornerShape(19.dp),color=Color.White,border=BorderStroke(1.dp,Line.copy(alpha=.55f)),shadowElevation=2.dp) {
        Column(Modifier.padding(13.dp),verticalArrangement=Arrangement.Bottom) {
            Text(c.icon.ifBlank{"📍"},fontSize=27.sp); Spacer(Modifier.height(8.dp))
            Text(c.name,color=Navy,fontSize=13.sp,lineHeight=18.sp,fontWeight=FontWeight.SemiBold,maxLines=3,overflow=TextOverflow.Ellipsis)
        }
    }
}

private fun normalizeBloodGroup(value:String?):String = value.orEmpty().trim().uppercase().replace('−','-').replace('–','-').replace('‑','-')

private fun isBloodBankEntry(entry:Entry,categories:List<Cat>):Boolean {
    val bloodBankTerms=listOf("blood bank","ബ്ലഡ് ബാങ്ക്")
    if(bloodBankTerms.any { entry.title.contains(it,ignoreCase=true) }) return true
    var category=categories.firstOrNull { it.id==entry.category }
    val visited=mutableSetOf<Long>()
    while(category!=null) {
        val current=category
        if(!visited.add(current.id)) break
        if(bloodBankTerms.any { current.name.contains(it,ignoreCase=true) }) return true
        val parentId=current.parent ?: break
        category=categories.firstOrNull { it.id==parentId }
    }
    return false
}

@Composable private fun CategoryPage(c:Cat?,cats:List<Cat>,rows:List<Entry>,busy:Boolean,error:String?,back:()->Unit,select:(Cat)->Unit,detail:(Entry)->Unit,call:(String)->Unit,wa:(String)->Unit,share:(Entry)->Unit) {
    if(c==null)return
    val children=cats.filter{it.parent==c.id}.sortedWith(compareBy<Cat>{it.sort}.thenBy{it.id})
    val bloodBank=c.id==204L || c.name.contains("ബ്ലഡ് ബാങ്ക്",ignoreCase=true)
    var selectedGroup by remember(c.id) { mutableStateOf("") }
    var selectedLocation by remember(c.id) { mutableStateOf("") }
    var groupMenu by remember { mutableStateOf(false) }
    var locationMenu by remember { mutableStateOf(false) }
    val bloodGroups=listOf("A+","A−","B+","B−","O+","O−","AB+","AB−")
    val categoryRows=rows.filter { it.category==c.id }
    val donorRows=rows.filter { isBloodBankEntry(it,cats) }
    val availableGroups=bloodGroups.filter { group -> donorRows.any { normalizeBloodGroup(it.subtitle)==normalizeBloodGroup(group) } }
    val locationOptions=donorRows.filter { selectedGroup.isNotBlank() && normalizeBloodGroup(it.subtitle)==normalizeBloodGroup(selectedGroup) }
        .mapNotNull { it.place?.trim()?.takeIf(String::isNotBlank) }.distinct().sorted()
    val hasBloodFilter=selectedGroup.isNotBlank() && selectedLocation.isNotBlank()
    val filteredRows=if(!bloodBank || !hasBloodFilter) emptyList() else donorRows.filter {
        normalizeBloodGroup(it.subtitle)==normalizeBloodGroup(selectedGroup) &&
        it.place?.trim().equals(selectedLocation,ignoreCase=true)
    }
    val listState = remember(c.id) { LazyListState() }
    Column(Modifier.fillMaxSize()) {
        LazyColumn(state=listState,modifier=Modifier.weight(1f),contentPadding=PaddingValues(horizontal=12.dp,vertical=4.dp)) {
            if(bloodBank) item {
                Surface(
                    modifier=Modifier.fillMaxWidth().padding(bottom=8.dp),
                    color=Color(0xFFFFF8E8),
                    shape=RoundedCornerShape(10.dp),
                    border=BorderStroke(0.8.dp,Gold.copy(alpha=.75f))
                ) {
                    Column(Modifier.padding(horizontal=10.dp,vertical=7.dp),verticalArrangement=Arrangement.spacedBy(2.dp)) {
                        Text("ശ്രദ്ധിക്കുക",color=Navy,fontSize=11.sp,fontWeight=FontWeight.Bold)
                        Text("പട്ടികയിലുള്ള ദാതാക്കൾ വിദേശത്തോ മറ്റു സ്ഥലങ്ങളിലോ ആയിരിക്കാം. അതിനാൽ 3–4 ദാതാക്കളെ ഒരുമിച്ച് ബന്ധപ്പെട്ട് രക്തം നൽകാനുള്ള അവരുടെ ലഭ്യത ഉറപ്പാക്കുക.",color=Ink,fontSize=10.sp,lineHeight=14.sp)
                    }
                }
            }
            if(bloodBank) item {
                Surface(
                    modifier=Modifier.fillMaxWidth().padding(bottom=8.dp),
                    color=Color(0xFFF7F9FC),
                    shape=RoundedCornerShape(14.dp),
                    border=BorderStroke(1.dp,Navy.copy(alpha=.35f))
                ) {
                    Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                        Text("1. ബ്ലഡ് ഗ്രൂപ്പ് തിരഞ്ഞെടുക്കുക",color=Navy,fontSize=12.sp,fontWeight=FontWeight.Bold)
                        Box {
                            OutlinedButton(onClick={groupMenu=true},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(10.dp)) {
                                Text(selectedGroup.ifBlank { "ബ്ലഡ് ഗ്രൂപ്പ് തിരഞ്ഞെടുക്കുക" },Modifier.weight(1f),textAlign=TextAlign.Start)
                                Icon(Icons.Default.ArrowDropDown,null)
                            }
                            DropdownMenu(expanded=groupMenu,onDismissRequest={groupMenu=false},modifier=Modifier.heightIn(max=320.dp)) {
                                availableGroups.forEach { group ->
                                    DropdownMenuItem(text={Text(group)},onClick={selectedGroup=group;selectedLocation="";groupMenu=false;locationMenu=false})
                                }
                            }
                        }
                    }
                }
            }
            if(bloodBank && selectedGroup.isNotBlank()) item {
                Surface(
                    modifier=Modifier.fillMaxWidth().padding(bottom=9.dp),
                    color=Color(0xFFFFF8E8),
                    shape=RoundedCornerShape(14.dp),
                    border=BorderStroke(1.dp,Gold.copy(alpha=.9f))
                ) {
                    Column(Modifier.padding(12.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                        Text("2. സ്ഥലം തിരഞ്ഞെടുക്കുക",color=Navy,fontSize=12.sp,fontWeight=FontWeight.Bold)
                        Box {
                            OutlinedButton(onClick={locationMenu=true},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(10.dp)) {
                                Text(selectedLocation.ifBlank { "സ്ഥലം തിരഞ്ഞെടുക്കുക" },Modifier.weight(1f),textAlign=TextAlign.Start)
                                Icon(Icons.Default.ArrowDropDown,null)
                            }
                            DropdownMenu(expanded=locationMenu,onDismissRequest={locationMenu=false},modifier=Modifier.heightIn(max=320.dp)) {
                                locationOptions.forEach { location ->
                                    DropdownMenuItem(text={Text(location)},onClick={selectedLocation=location;locationMenu=false})
                                }
                            }
                        }
                        Text("തിരഞ്ഞെടുത്ത ഗ്രൂപ്പ്: $selectedGroup",color=Muted,fontSize=10.sp)
                        Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                            TextButton(onClick={selectedLocation="";locationMenu=false}) { Text("സ്ഥലം മാറ്റുക") }
                            TextButton(onClick={selectedGroup="";selectedLocation="";groupMenu=false;locationMenu=false}) { Text("ഗ്രൂപ്പ് മാറ്റുക") }
                        }
                    }
                }
            }
            if(bloodBank && hasBloodFilter) item {
                Text("${filteredRows.size} ദാതാക്കൾ",color=Muted,fontSize=11.sp,modifier=Modifier.padding(bottom=7.dp))
            }
            if(bloodBank && donorRows.isEmpty() && !busy) item {
                EmptyText("നിലവിൽ രക്തദാതാക്കൾ രജിസ്റ്റർ ചെയ്തിട്ടില്ല.")
            }
            if(bloodBank && donorRows.isNotEmpty() && !hasBloodFilter) item {
                EmptyText(if(selectedGroup.isBlank()) "ദാതാക്കളെ കാണാൻ ആദ്യം ബ്ലഡ് ഗ്രൂപ്പ് തിരഞ്ഞെടുക്കുക." else "ഈ ബ്ലഡ് ഗ്രൂപ്പിൽ ലഭ്യമായ സ്ഥലം തിരഞ്ഞെടുക്കുക.")
            }
            if(!bloodBank && children.isNotEmpty())items(children.chunked(2)){pair->Row(Modifier.fillMaxWidth().padding(bottom=6.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){pair.forEach{CompactCatTile(it,Modifier.weight(1f)){select(it)}};if(pair.size==1)Spacer(Modifier.weight(1f))}}
            if(busy)item{Loading()};if(error!=null)item{ErrorText(error)}
            if(!bloodBank && children.isEmpty()&&!busy&&categoryRows.isEmpty())item{EmptyText("വിവരങ്ങൾ ലഭ്യമല്ല.")}
            if(bloodBank && hasBloodFilter && !busy && filteredRows.isEmpty())item{EmptyText("തിരഞ്ഞെടുത്ത ഫിൽറ്ററിന് അനുയോജ്യമായ ദാതാക്കളില്ല.")}
            items(if(bloodBank) filteredRows else categoryRows,key={it.id}){entry -> EntryCard(entry,detail,call,wa,share,cats.firstOrNull { category -> category.id == entry.category }?.icon ?: "📋",hideUnconfirmed=isBloodBankEntry(entry,cats))}
        }
    }
}

@Composable private fun EntryCard(e:Entry,detail:(Entry)->Unit,call:(String)->Unit,wa:(String)->Unit,share:(Entry)->Unit,categoryIcon:String="📋",showSearchDetails:Boolean=false,categoryName:String?=null,hideUnconfirmed:Boolean=false) {
    var reportMenu by remember { mutableStateOf(false) }
    var moreMenu by remember { mutableStateOf(false) }
    var editDialog by remember { mutableStateOf(false) }
    var deleteDialog by remember { mutableStateOf(false) }
    var reportStatus by remember { mutableStateOf<String?>(null) }
    var newTitle by remember { mutableStateOf(e.title) }
    var newSubtitle by remember { mutableStateOf(e.subtitle ?: "") }
    var newPlace by remember { mutableStateOf(e.place ?: "") }
    var newPhone by remember { mutableStateOf(e.phone ?: "") }
    var newWhatsapp by remember { mutableStateOf(e.whatsapp ?: "") }
    var newBody by remember { mutableStateOf(e.body ?: "") }
    var newFields by remember { mutableStateOf(e.fields ?: "") }
    var selectedFields by remember { mutableStateOf(setOf<String>()) }
    var sender by remember { mutableStateOf("") }
    var senderPhone by remember { mutableStateOf("") }
    var deleteReason by remember { mutableStateOf("") }
    val scope=rememberCoroutineScope()
    Surface(Modifier.fillMaxWidth().padding(bottom=7.dp),shape=RoundedCornerShape(13.dp),color=Color(0xFFFFFFFF),border=BorderStroke(1.dp,Color(0xFFD5DDE8)),shadowElevation=2.dp) {
        Column {
            Row(Modifier.fillMaxWidth().clickable { detail(e) }.padding(horizontal=7.dp, vertical=6.dp),verticalAlignment=Alignment.CenterVertically) {
                if(e.image!=null)AsyncImage(e.image,null,Modifier.size(58.dp).clip(RoundedCornerShape(11.dp)),contentScale=ContentScale.Crop)
                else Box(Modifier.size(58.dp).clip(RoundedCornerShape(11.dp)).background(Cream),contentAlignment=Alignment.Center){Text(categoryIcon.ifBlank{"📋"},fontSize=25.sp)}
                Spacer(Modifier.width(8.dp))
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(1.dp)) {
                    Text(e.title,color=Navy,fontSize=14.sp,fontWeight=FontWeight.Bold,maxLines=2,overflow=TextOverflow.Ellipsis)
                    e.subtitle?.let{Text(it,color=Muted,fontSize=11.sp,lineHeight=14.sp,maxLines=2,overflow=TextOverflow.Clip)}
                    e.place?.let{Text("📍 "+it,color=Muted,fontSize=11.sp,lineHeight=14.sp,maxLines=2,overflow=TextOverflow.Clip)}
                    if(e.category==203L) TrainTimetableList(e.fields,compact=true)
                    if(showSearchDetails) {
                        categoryName?.let { Text(it,color=Muted,fontSize=10.sp,maxLines=1,overflow=TextOverflow.Ellipsis) }
                        displayFieldValues(e.fields)?.let { Text(it,color=Muted,fontSize=10.sp,maxLines=2,overflow=TextOverflow.Ellipsis) }
                    }
                    if(e.unconfirmed && !hideUnconfirmed)Text("സ്ഥിരീകരിച്ചിട്ടില്ല",color=Color(0xFFB4550F),fontSize=10.sp)
                }
            }
            Row(Modifier.fillMaxWidth().padding(horizontal=5.dp),horizontalArrangement=Arrangement.spacedBy(2.dp,Alignment.End),verticalAlignment=Alignment.CenterVertically) {
                e.phone?.let{TextButton(onClick={call(it)},contentPadding=PaddingValues(horizontal=4.dp,vertical=0.dp),modifier=Modifier.defaultMinSize(minWidth=0.dp,minHeight=29.dp)){Icon(Icons.Default.Call,null,Modifier.size(16.dp));Text("വിളിക്കുക",fontSize=10.sp,maxLines=1,softWrap=false)}}
                (e.whatsapp?:e.phone)?.let{TextButton(onClick={wa(it)},contentPadding=PaddingValues(horizontal=4.dp,vertical=0.dp),modifier=Modifier.defaultMinSize(minWidth=0.dp,minHeight=29.dp)){Icon(Icons.Default.Chat,null,Modifier.size(16.dp));Text("മെസ്സേജ്",fontSize=10.sp,maxLines=1,softWrap=false)}}
                TextButton(onClick={share(e)},contentPadding=PaddingValues(horizontal=4.dp,vertical=0.dp),modifier=Modifier.defaultMinSize(minWidth=0.dp,minHeight=29.dp)){Icon(Icons.Default.Share,null,Modifier.size(16.dp));Text("ഷെയർ",fontSize=10.sp,maxLines=1,softWrap=false)}
                Box {
                    TextButton(onClick={reportMenu=true},contentPadding=PaddingValues(horizontal=4.dp,vertical=0.dp),modifier=Modifier.defaultMinSize(minWidth=0.dp,minHeight=29.dp)){Icon(Icons.Default.Flag,null,Modifier.size(16.dp));Text("റിപ്പോർട്ട്",fontSize=10.sp,maxLines=1,softWrap=false)}
                    DropdownMenu(expanded=reportMenu,onDismissRequest={reportMenu=false}) {
                        listOf("ഫോൺ നമ്പർ തെറ്റാണ്","വിലാസം / സ്ഥലം തെറ്റാണ്","സ്ഥാപനം പ്രവർത്തിക്കുന്നില്ല","വിവരങ്ങൾ പഴയതാണ്","സ്പാം / വ്യാജ വിവരം","അനുചിതമായ ഉള്ളടക്കം / പെരുമാറ്റം","സ്വകാര്യതാ ലംഘനം","മറ്റൊരു തെറ്റ്").forEach { reason ->
                            DropdownMenuItem(text={Text(reason)},onClick={
                                reportMenu=false
                                scope.launch {
                                    try {
                                        DirectoryRepository.sendMessage("സന്ദർശകൻ",null,"വെബ്സൈറ്റ് വിവരത്തെക്കുറിച്ചുള്ള റിപ്പോർട്ട്\nവിവരം: "+e.title+" (#"+e.id+")\nകാരണം: "+reason)
                                        reportStatus="റിപ്പോർട്ട് അയച്ചു"
                                    } catch (_:Exception) { reportStatus="റിപ്പോർട്ട് അയയ്ക്കാനായില്ല" }
                                }
                            })
                        }
                    }
                }
                Box {
                    TextButton(onClick={moreMenu=true}){Icon(Icons.Default.MoreVert,null,Modifier.size(18.dp))}
                    DropdownMenu(expanded=moreMenu,onDismissRequest={moreMenu=false}) {
                        DropdownMenuItem(text={Text("വിവരങ്ങൾ തിരുത്താൻ നിർദ്ദേശിക്കുക")},onClick={moreMenu=false;editDialog=true})
                        DropdownMenuItem(text={Text("വിവരം നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കുക")},onClick={moreMenu=false;deleteDialog=true})
                    }
                }
            }
            reportStatus?.let{Text(it,Modifier.align(Alignment.End).padding(end=13.dp,bottom=7.dp),color=if(it.contains("അയച്ചു"))Color(0xFF26734D) else Color(0xFF9A352B),fontSize=10.sp)}
        }
    }
    if(editDialog) AlertDialog(
        onDismissRequest={editDialog=false},
        title={Text("തിരുത്തൽ നിർദ്ദേശിക്കുക")},
        text={
            Column(Modifier.heightIn(max=440.dp).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(5.dp)) {
                Text("തിരുത്തേണ്ട ഫീൽഡുകൾ മാത്രം തിരഞ്ഞെടുക്കുക. അഡ്മിൻ അംഗീകരിച്ചാൽ മാത്രമേ മാറ്റം വരൂ.",fontSize=12.sp,color=Muted)
                val options=listOf("title" to "പേര് / തലക്കെട്ട","subtitle" to "ചെറു വിവരണം","place" to "സ്ഥലം","phone" to "ഫോൺ നമ്പർ","whatsapp" to "WhatsApp നമ്പർ","body" to "കൂടുതൽ വിവരം","fields" to "മറ്റ് വിശദാംശങ്ങൾ")
                options.forEach { (key,label) ->
                    Row(verticalAlignment=Alignment.CenterVertically) {
                        Checkbox(checked=key in selectedFields,onCheckedChange={checked->selectedFields=if(checked)selectedFields+key else selectedFields-key})
                        Text(label,color=Navy,fontSize=12.sp,fontWeight=FontWeight.SemiBold)
                    }
                    if(key in selectedFields) when(key) {
                        "title" -> OutlinedTextField(newTitle,{newTitle=it},label={Text(label)},singleLine=true)
                        "subtitle" -> OutlinedTextField(newSubtitle,{newSubtitle=it},label={Text(label)},singleLine=true)
                        "place" -> OutlinedTextField(newPlace,{newPlace=it},label={Text(label)},singleLine=true)
                        "phone" -> OutlinedTextField(newPhone,{newPhone=it},label={Text(label)},singleLine=true)
                        "whatsapp" -> OutlinedTextField(newWhatsapp,{newWhatsapp=it},label={Text(label)},singleLine=true)
                        "body" -> OutlinedTextField(newBody,{newBody=it},label={Text(label)},minLines=2,maxLines=3)
                        "fields" -> OutlinedTextField(newFields,{newFields=it},label={Text(label)},minLines=2,maxLines=4)
                    }
                }
                OutlinedTextField(sender,{sender=it},label={Text("നിങ്ങളുടെ പേര്")},singleLine=true)
                OutlinedTextField(senderPhone,{senderPhone=it},label={Text("നിങ്ങളുടെ ഫോൺ നമ്പർ")},singleLine=true)
            }
        },
        confirmButton={TextButton(onClick={
            if(selectedFields.isEmpty()||sender.isBlank()||senderPhone.isBlank()) reportStatus="ഫീൽഡ്, പേര്, ഫോൺ നമ്പർ എന്നിവ നൽകണം."
            else if("title" in selectedFields&&newTitle.isBlank()) reportStatus="പേര് ശൂന്യമാകരുത്."
            else {
                editDialog=false
                scope.launch {
                    try {
                        val changes=JSONObject()
                        selectedFields.forEach { key -> when(key) {
                            "title" -> changes.put(key,newTitle.trim())
                            "subtitle" -> changes.put(key,newSubtitle.trim())
                            "place" -> changes.put(key,newPlace.trim())
                            "phone" -> changes.put(key,newPhone.trim())
                            "whatsapp" -> changes.put(key,newWhatsapp.trim())
                            "body" -> changes.put(key,newBody.trim())
                            "fields" -> changes.put(key,newFields.trim())
                        } }
                        val snapshot=JSONObject().put("title",e.title).put("subtitle",e.subtitle).put("place",e.place).put("phone",e.phone).put("whatsapp",e.whatsapp).put("body",e.body).put("fields",e.fields).put("category_id",e.category)
                        val payload=JSONObject().put("type","update").put("item_id",e.id).put("changes",changes).put("selected_fields",JSONArray(selectedFields.toList())).put("item_snapshot",snapshot).put("sender",sender.trim()).put("sender_phone",senderPhone.trim())
                        DirectoryRepository.sendMessage(sender.trim(),senderPhone.trim(),"PK_CONTRIBUTION:"+payload.toString())
                        reportStatus="തിരുത്തൽ അഭ്യർത്ഥന അഡ്മിന് അയച്ചു"
                    } catch (_:Exception) { reportStatus="തിരുത്തൽ അഭ്യർത്ഥന അയയ്ക്കാനായില്ല" }
                }
            }
        }){Text("അയയ്ക്കുക")}},
        dismissButton={TextButton(onClick={editDialog=false}){Text("റദ്ദാക്കുക")}}
    )
    if(deleteDialog) AlertDialog(
        onDismissRequest={deleteDialog=false},
        title={Text("നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കണോ?")},
        text={
            Column(verticalArrangement=Arrangement.spacedBy(7.dp)) {
                Text("അഡ്മിൻ പരിശോധിച്ച് അംഗീകരിച്ചാൽ മാത്രമേ രേഖ നീക്കം ചെയ്യൂ.",fontSize=12.sp,color=Muted)
                OutlinedTextField(sender,{sender=it},label={Text("നിങ്ങളുടെ പേര്")},singleLine=true)
                OutlinedTextField(senderPhone,{senderPhone=it},label={Text("നിങ്ങളുടെ ഫോൺ നമ്പർ")},singleLine=true)
                OutlinedTextField(deleteReason,{deleteReason=it},label={Text("നീക്കം ചെയ്യാനുള്ള കാരണം")},minLines=2,maxLines=4)
            }
        },
        confirmButton={TextButton(onClick={
            if(sender.isBlank()||senderPhone.isBlank()||deleteReason.isBlank()) reportStatus="പേര്, ഫോൺ നമ്പർ, കാരണം എന്നിവ നൽകണം."
            else {
                deleteDialog=false
                scope.launch {
                    try {
                        val snapshot=JSONObject().put("title",e.title).put("subtitle",e.subtitle).put("place",e.place).put("phone",e.phone).put("whatsapp",e.whatsapp).put("body",e.body).put("fields",e.fields).put("category_id",e.category)
                        val payload=JSONObject().put("type","delete").put("item_id",e.id).put("sender",sender.trim()).put("sender_phone",senderPhone.trim()).put("reason",deleteReason.trim()).put("item_snapshot",snapshot)
                        DirectoryRepository.sendMessage(sender.trim(),senderPhone.trim(),"PK_CONTRIBUTION:"+payload.toString())
                        reportStatus="നീക്കം ചെയ്യൽ അപേക്ഷ അയച്ചു"
                    } catch (_:Exception) { reportStatus="നീക്കം ചെയ്യൽ അപേക്ഷ അയയ്ക്കാനായില്ല" }
                }
            }
        }){Text("അപേക്ഷ അയയ്ക്കുക")}},
        dismissButton={TextButton(onClick={deleteDialog=false}){Text("റദ്ദാക്കുക")}}
    )
}

@Composable
private fun SearchPage(
    q: String,
    change: (String) -> Unit,
    rows: List<Entry>,
    cats: List<Cat>,
    searchAliases: Map<Long, String>,
    busy: Boolean,
    error: String?,
    runSearch: () -> Unit,
    select: (Cat) -> Unit,
    detail: (Entry) -> Unit,
    call: (String) -> Unit,
    wa: (String) -> Unit,
    share: (Entry) -> Unit
) {
    val categorySuggestions = remember(q, cats) {
        if (q.trim().isBlank()) emptyList()
        else SearchLanguage.matchingCategories(cats, q, searchAliases).take(3)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 14.dp)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            shape = RoundedCornerShape(13.dp),
            color = Color.White,
            border = BorderStroke(1.5.dp, Navy2.copy(alpha = 0.92f)),
            shadowElevation = 3.dp
        ) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 11.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Icon(Icons.Default.Search, contentDescription = null, tint = Navy2, modifier = Modifier.size(20.dp))
                Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                    if (q.isEmpty()) {
                        Text(
                            "തിരയേണ്ടത് ഇവിടെ കൊടുക്കുക",
                            color = Muted,
                            fontSize = 11.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    BasicTextField(
                        value = q,
                        onValueChange = change,
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        textStyle = TextStyle(color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                    )
                }
                Surface(
                    onClick = runSearch,
                    color = Color.Transparent,
                    shape = RoundedCornerShape(9.dp),
                    border = BorderStroke(1.dp, Color(0xFFE9C66C)),
                    shadowElevation = 2.dp
                ) {
                    Box(
                        modifier = Modifier
                            .background(Brush.linearGradient(listOf(Color(0xFFFFE9A8), Color(0xFFD6A63F), Color(0xFFFFD978))))
                            .padding(horizontal = 12.dp, vertical = 7.dp)
                    ) {
                        Text("തിരയുക", color = Color(0xFF34230A), fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }

        if (categorySuggestions.isNotEmpty()) {
            Surface(
                modifier = Modifier
                    .fillMaxWidth(0.94f)
                    .padding(top = 5.dp, bottom = 5.dp),
                color = Paper,
                shape = RoundedCornerShape(12.dp),
                border = BorderStroke(1.dp, Color(0xFFD6B65F)),
                shadowElevation = 1.dp
            ) {
                Column {
                    categorySuggestions.forEach { category ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { select(category) }
                                .padding(horizontal = 9.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    category.name,
                                    color = Navy,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text("വിഭാഗം", color = Muted, fontSize = 9.sp)
                            }
                            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = Muted, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }

        if (busy) Loading()
        if (error != null) ErrorText(error)
        if (q.length >= 2 && !busy && rows.isEmpty() && categorySuggestions.isEmpty()) {
            EmptyText("തിരച്ചിലിൽ വിവരങ്ങൾ കണ്ടെത്തിയില്ല.")
        }

        LazyColumn {
            items(
                items = rows,
                key = { entry -> entry.id }
            ) { entry ->
                val category = cats.firstOrNull { item -> item.id == entry.category }
                val categoryIcon = category?.icon ?: "📋"
                EntryCard(entry, detail, call, wa, share, categoryIcon, showSearchDetails = true, categoryName = category?.name, hideUnconfirmed = isBloodBankEntry(entry,cats))
            }
        }
    }
}

private data class TrainTrip(val departure:String,val arrival:String,val name:String)
private data class TrainDirection(val title:String,val trips:List<TrainTrip>)

private fun parseTrainTimetable(raw:String?):List<TrainDirection> {
    if(raw.isNullOrBlank()) return emptyList()
    val trips=raw.lineSequence().map { it.trim() }.mapNotNull { line ->
        if(line.isBlank()) return@mapNotNull null
        val pipeParts=line.split("|",limit=2)
        if(pipeParts.size==2) {
            val times=pipeParts[0].trim().split(Regex("""\s*(?:–|—|−|->|>|→)\s*"""),limit=2)
            if(times.size==2 && times.all { it.isNotBlank() } && pipeParts[1].isNotBlank())
                TrainTrip(times[0].trim(),times[1].trim(),pipeParts[1].trim())
            else null
        } else if(line.contains("—") && line.contains("→")) {
            val parts=line.split("—",limit=2)
            val times=parts[0].split("→",limit=2)
            if(times.size==2 && parts.size==2)
                TrainTrip(times[0].trim(),times[1].trim(),parts[1].trim())
            else null
        } else null
    }.toList()
    if(trips.isEmpty()) return emptyList()
    // The supplied timetable has 14 entries: preserve their original order and times,
    // grouping the first seven in the outward direction and the next seven on the return.
    return trips.chunked(7).mapIndexed { index, group ->
        val title=if(index==0) "ഗുരുവായൂരിൽ നിന്ന് തൃശ്ശൂരിലേക്ക്" else "തൃശ്ശൂരിൽ നിന്ന് ഗുരുവായൂരിലേക്ക്"
        TrainDirection(title,group)
    }
}

@Composable private fun TrainTimetableList(raw:String?, compact:Boolean=false) {
    if(raw.isNullOrBlank()) return
    val directions=parseTrainTimetable(raw)
    if(directions.isEmpty()) {
        Text(raw.trim(),Modifier.fillMaxWidth().padding(top=7.dp),color=Ink,fontSize=if(compact)12.sp else 14.sp,lineHeight=if(compact)18.sp else 21.sp)
        return
    }
    Column(Modifier.fillMaxWidth().padding(top=7.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        directions.forEach { direction ->
            Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(5.dp)) {
                if(direction.title.isNotBlank()) {
                    Text(direction.title,color=Navy,fontSize=if(compact)12.sp else 14.sp,fontWeight=FontWeight.Bold)
                }
                direction.trips.forEachIndexed { index, trip ->
                    Text(
                        "${index+1}. ${trip.departure} – ${trip.arrival} | ${trip.name}",
                        Modifier.fillMaxWidth().padding(start=2.dp,top=2.dp,bottom=2.dp),
                        color=Ink,
                        fontSize=if(compact)12.sp else 14.sp,
                        lineHeight=if(compact)18.sp else 21.sp
                    )
                }
            }
        }
    }
}

@Composable private fun DetailPage(e:Entry,cats:List<Cat>,call:(String)->Unit,wa:(String)->Unit,share:(Entry)->Unit,back:()->Unit) {
    val context = LocalContext.current
    var editOpen by remember { mutableStateOf(false) }
    var reportOpen by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf(e.title) }
    var subtitle by remember { mutableStateOf(e.subtitle ?: "") }
    var place by remember { mutableStateOf(e.place ?: "") }
    var phone by remember { mutableStateOf(e.phone ?: "") }
    var body by remember { mutableStateOf(e.body ?: "") }
    var sender by remember { mutableStateOf("") }
    var senderPhone by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }
    var deleteReason by remember { mutableStateOf("") }
    var deleteOpen by remember { mutableStateOf(false) }
    var selectedFields by remember { mutableStateOf(setOf<String>()) }
    var newWhatsapp by remember { mutableStateOf(e.whatsapp ?: "") }
    var newFields by remember { mutableStateOf(e.fields ?: "") }
    var reasonOpen by remember { mutableStateOf(false) }
    var reportDetails by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var feedback by remember { mutableStateOf<String?>(null) }
    val scope= rememberCoroutineScope()
    LazyColumn(Modifier.fillMaxSize().background(Color(0xFFF3F5F8)).padding(horizontal=16.dp),contentPadding=PaddingValues(vertical=12.dp)) {
        item {
            if(e.image!=null)AsyncImage(e.image,null,Modifier.fillMaxWidth().height(210.dp).clip(RoundedCornerShape(17.dp)),contentScale=ContentScale.Crop)
            Text(e.title,Modifier.padding(top=15.dp),color=Navy,fontSize=22.sp,fontWeight=FontWeight.Bold)
            e.subtitle?.let{Text(it,color=Muted)}
            e.place?.let{Text("📍 "+it,Modifier.padding(top=8.dp),color=Ink)}
            e.body?.let{Text(it,Modifier.padding(top=12.dp),color=Ink,fontSize=14.sp)}
            if(e.category==203L) TrainTimetableList(e.fields) else displayFieldValues(e.fields)?.let{Text(it,Modifier.padding(top=5.dp),color=Ink,fontSize=13.sp)}
            if(e.unconfirmed && !isBloodBankEntry(e,cats))Text("ഈ വിവരം ഇതുവരെ സ്ഥിരീകരിച്ചിട്ടില്ല",Modifier.padding(top=10.dp),color=Color(0xFFB4550F))
            Row(Modifier.padding(top=14.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                e.phone?.let{Button(onClick={call(it)}){Icon(Icons.Default.Call,null);Text("വിളിക്കുക")}}
                (e.whatsapp?:e.phone)?.let{Button(onClick={wa(it)}){Icon(Icons.Default.Chat,null);Text("മെസ്സേജ്")}}
                OutlinedButton(onClick={share(e)}){Icon(Icons.Default.Share,null);Text("ഷെയർ")}
            }
            Divider(Modifier.padding(vertical=14.dp),color=Line)
            Text("ഈ വിവരം മെച്ചപ്പെടുത്താൻ സഹായിക്കൂ",color=Navy,fontWeight=FontWeight.Bold,fontSize=15.sp)
            Text("നിങ്ങളുടെ നിർദ്ദേശം അഡ്മിൻ പരിശോധിച്ച ശേഷമേ മാറ്റം വരൂ.",Modifier.padding(top=4.dp,bottom=8.dp),color=Muted,fontSize=12.sp)
            OutlinedButton(onClick={editOpen=!editOpen},modifier=Modifier.fillMaxWidth()) { Icon(Icons.Default.Edit,null);Text("വിവരങ്ങൾ തിരുത്താൻ നിർദ്ദേശിക്കുക") }
            if(editOpen) {
                Text("തിരുത്തേണ്ട ഫീൽഡുകൾ മാത്രം തിരഞ്ഞെടുക്കുക. ബാക്കി വിവരങ്ങൾ മാറ്റമില്ലാതെ തുടരും.",color=Muted,fontSize=11.sp,modifier=Modifier.padding(top=6.dp))
                val fields = listOf(
                    Triple("title","പേര് / തലക്കെട്ട",title), Triple("subtitle","ചെറു വിവരണം",subtitle),
                    Triple("place","സ്ഥലം",place), Triple("phone","ഫോൺ നമ്പർ",phone),
                    Triple("whatsapp","WhatsApp നമ്പർ",newWhatsapp), Triple("body","കൂടുതൽ വിവരങ്ങൾ",body),
                    Triple("fields","മറ്റ് വിശദാംശങ്ങൾ",newFields)
                )
                fields.forEach { (key,label,value) ->
                    Row(verticalAlignment=Alignment.CenterVertically) {
                        Checkbox(checked=key in selectedFields,onCheckedChange={checked->selectedFields=if(checked)selectedFields+key else selectedFields-key})
                        Text(label,color=Navy,fontSize=12.sp,fontWeight=FontWeight.SemiBold)
                    }
                    if(key in selectedFields) {
                        when(key) {
                            "title" -> OutlinedTextField(title,{title=it},Modifier.fillMaxWidth(),label={Text(label)},singleLine=true)
                            "subtitle" -> OutlinedTextField(subtitle,{subtitle=it},Modifier.fillMaxWidth(),label={Text(label)},singleLine=true)
                            "place" -> OutlinedTextField(place,{place=it},Modifier.fillMaxWidth(),label={Text(label)},singleLine=true)
                            "phone" -> OutlinedTextField(phone,{phone=it},Modifier.fillMaxWidth(),label={Text(label)},singleLine=true)
                            "whatsapp" -> OutlinedTextField(newWhatsapp,{newWhatsapp=it},Modifier.fillMaxWidth(),label={Text(label)},singleLine=true)
                            "body" -> OutlinedTextField(body,{body=it},Modifier.fillMaxWidth(),label={Text(label)},minLines=2,maxLines=4)
                            "fields" -> OutlinedTextField(newFields,{newFields=it},Modifier.fillMaxWidth(),label={Text(label)},minLines=2,maxLines=5)
                        }
                    }
                }
                OutlinedTextField(sender,{sender=it},Modifier.fillMaxWidth().padding(top=6.dp),label={Text("നിങ്ങളുടെ പേര്")},singleLine=true)
                OutlinedTextField(senderPhone,{senderPhone=it},Modifier.fillMaxWidth().padding(top=6.dp),label={Text("നിങ്ങളുടെ ഫോൺ നമ്പർ")},singleLine=true)
                Button(onClick={
                    if(selectedFields.isEmpty()) feedback="തിരുത്തേണ്ട ഫീൽഡുകൾ തിരഞ്ഞെടുക്കുക."
                    else if(sender.isBlank()||senderPhone.isBlank()) feedback="പേരും ഫോൺ നമ്പറും നൽകണം."
                    else if("title" in selectedFields && title.isBlank()) feedback="പേര് ശൂന്യമാകരുത്."
                    else {
                        sending=true;feedback=null
                        scope.launch {
                            try {
                                val changes=JSONObject()
                                selectedFields.forEach { key -> when(key) {
                                    "title" -> changes.put(key,title.trim())
                                    "subtitle" -> changes.put(key,subtitle.trim())
                                    "place" -> changes.put(key,place.trim())
                                    "phone" -> changes.put(key,phone.trim())
                                    "whatsapp" -> changes.put(key,newWhatsapp.trim())
                                    "body" -> changes.put(key,body.trim())
                                    "fields" -> changes.put(key,newFields.trim())
                                } }
                                val snapshot=JSONObject().put("title",e.title).put("subtitle",e.subtitle).put("place",e.place).put("phone",e.phone).put("whatsapp",e.whatsapp).put("body",e.body).put("fields",e.fields).put("category_id",e.category)
                                val payload=JSONObject().put("type","update").put("item_id",e.id).put("changes",changes).put("selected_fields",JSONArray(selectedFields.toList())).put("item_snapshot",snapshot).put("sender",sender.trim()).put("sender_phone",senderPhone.trim())
                                DirectoryRepository.sendMessage(sender.trim(),senderPhone.trim(),"PK_CONTRIBUTION:"+payload.toString())
                                feedback="തിരുത്തൽ അഭ്യർത്ഥന അഡ്മിന് അയച്ചു.";editOpen=false
                            } catch(err:Exception) { feedback=err.message ?: "അയക്കാനായില്ല" }
                            sending=false
                        }
                    }
                },enabled=!sending,modifier=Modifier.fillMaxWidth().padding(top=7.dp),colors=ButtonDefaults.buttonColors(containerColor=Navy)){Text("തിരുത്തൽ അഭ്യർത്ഥന അയയ്ക്കുക")}
            }
            OutlinedButton(onClick={deleteOpen=!deleteOpen},enabled=!sending,modifier=Modifier.fillMaxWidth().padding(top=7.dp)) { Icon(Icons.Default.DeleteOutline,null);Text("ഈ വിവരം നീക്കം ചെയ്യാൻ അഭ്യർത്ഥിക്കുക") }
            if(deleteOpen) {
                OutlinedTextField(sender,{sender=it},Modifier.fillMaxWidth().padding(top=6.dp),label={Text("നിങ്ങളുടെ പേര്")},singleLine=true)
                OutlinedTextField(senderPhone,{senderPhone=it},Modifier.fillMaxWidth().padding(top=6.dp),label={Text("നിങ്ങളുടെ ഫോൺ നമ്പർ")},singleLine=true)
                OutlinedTextField(deleteReason,{deleteReason=it},Modifier.fillMaxWidth().padding(top=6.dp),label={Text("നീക്കം ചെയ്യാനുള്ള കാരണം")},minLines=2,maxLines=4)
                Button(onClick={
                    if(sender.isBlank()||senderPhone.isBlank()||deleteReason.isBlank()) feedback="പേര്, ഫോൺ നമ്പർ, കാരണം എന്നിവ നൽകണം."
                    else {
                        sending=true;feedback=null
                        scope.launch {
                            try {
                                val snapshot=JSONObject().put("title",e.title).put("subtitle",e.subtitle).put("place",e.place).put("phone",e.phone).put("whatsapp",e.whatsapp).put("body",e.body).put("fields",e.fields).put("category_id",e.category)
                                val payload=JSONObject().put("type","delete").put("item_id",e.id).put("sender",sender.trim()).put("sender_phone",senderPhone.trim()).put("reason",deleteReason.trim()).put("item_snapshot",snapshot)
                                DirectoryRepository.sendMessage(sender.trim(),senderPhone.trim(),"PK_CONTRIBUTION:"+payload.toString())
                                feedback="നീക്കം ചെയ്യൽ അപേക്ഷ അയച്ചു. അംഗീകരിക്കുന്നതുവരെ വിവരം തുടരും.";deleteOpen=false
                            } catch(err:Exception) { feedback=err.message ?: "അയക്കാനായില്ല" }
                            sending=false
                        }
                    }
                },enabled=!sending,modifier=Modifier.fillMaxWidth().padding(top=7.dp),colors=ButtonDefaults.buttonColors(containerColor=Navy)){Text("നീക്കം ചെയ്യൽ അപേക്ഷ അയയ്ക്കുക")}
            }
            OutlinedButton(onClick={reportOpen=!reportOpen},modifier=Modifier.fillMaxWidth().padding(top=7.dp)) { Icon(Icons.Default.Flag,null);Text("തെറ്റായ വിവരം അറിയിക്കുക") }
            if(reportOpen) {
                Box {
                    OutlinedButton(onClick={reasonOpen=true},modifier=Modifier.fillMaxWidth()) { Text(reason.ifBlank{"തെറ്റിന്റെ കാരണം തിരഞ്ഞെടുക്കുക"},Modifier.weight(1f));Icon(Icons.Default.ArrowDropDown,null) }
                    DropdownMenu(expanded=reasonOpen,onDismissRequest={reasonOpen=false}) {
                        listOf("ഫോൺ നമ്പർ തെറ്റാണ്","വിലാസം / സ്ഥലം തെറ്റാണ്","സ്ഥാപനം പ്രവർത്തിക്കുന്നില്ല","വിവരങ്ങൾ പഴയതാണ്","മറ്റൊരു തെറ്റ്").forEach { v->DropdownMenuItem(text={Text(v)},onClick={reason=v;reasonOpen=false}) }
                    }
                }
                OutlinedTextField(reportDetails,{reportDetails=it},Modifier.fillMaxWidth().padding(top=6.dp),label={Text("കൂടുതൽ വിശദീകരണം (ഓപ്ഷണൽ)")},minLines=2,maxLines=4)
                Button(onClick={
                    if(reason.isBlank())feedback="തെറ്റിന്റെ കാരണം തിരഞ്ഞെടുക്കുക."
                    else {
                        sending=true;feedback=null
                        scope.launch {
                            try {
                                val message="വെബ്സൈറ്റ് വിവരത്തെക്കുറിച്ചുള്ള റിപ്പോർട്ട്\nവിവരം: "+e.title+" (#"+e.id+")\nകാരണം: "+reason+"\nവിശദീകരണം: "+reportDetails
                                DirectoryRepository.sendMessage("സന്ദർശകൻ",null,message)
                                feedback="റിപ്പോർട്ട് അഡ്മിന് അയച്ചു. നന്ദി."
                                reportOpen=false
                            } catch(err:Exception) { feedback=err.message ?: "അയക്കാനായില്ല" }
                            sending=false
                        }
                    }
                },enabled=!sending,modifier=Modifier.fillMaxWidth().padding(top=7.dp),colors=ButtonDefaults.buttonColors(containerColor=Navy)){Text("റിപ്പോർട്ട് അയയ്ക്കുക")}
            }
            feedback?.let{Text(it,Modifier.padding(top=10.dp),color=if(it.contains("അയച്ചു"))Color(0xFF26734D) else Color(0xFF9A352B),fontSize=12.sp)}
        }
    }
}

@Composable private fun SubmitPage(categories:List<Cat>, open:(String)->Unit) {
    val roots = categories.filter { it.parent == null && it.kind != "contact" }
        .sortedWith(compareBy<Cat> { it.name.contains("മറ്റുള്ളവ") || it.name.startsWith("മറ്റ്") || it.name.startsWith("മറ്റു") }.thenBy { it.sort }.thenBy { it.id })
    var mainId by remember { mutableStateOf<Long?>(null) }
    var subId by remember { mutableStateOf<Long?>(null) }
    var mainOpen by remember { mutableStateOf(false) }
    var subOpen by remember { mutableStateOf(false) }
    var customBloodLocation by remember { mutableStateOf(false) }
    var customBloodLocationName by remember { mutableStateOf("") }
    var title by remember { mutableStateOf("") }
    var place by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var bloodGroup by remember { mutableStateOf("") }
    var bloodOpen by remember { mutableStateOf(false) }
    var country by remember { mutableStateOf("") }
    var donatedLast6 by remember { mutableStateOf("") }
    var donatedOpen by remember { mutableStateOf(false) }
    var club by remember { mutableStateOf("") }
    var operation by remember { mutableStateOf("") }
    var consent by remember { mutableStateOf(false) }
    var sending by remember { mutableStateOf(false) }
    var success by remember { mutableStateOf(false) }
    var queuedOffline by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    val isBlood = mainId == 204L
    val children = categories.filter { it.parent == mainId }.sortedBy { it.sort }
    val locationChildren = if (isBlood) children.filterNot { it.name.contains("മറ്റു സ്ഥലങ്ങൾ", ignoreCase = true) } else children
    val finalId = subId ?: mainId
    val scope = rememberCoroutineScope()

    LazyColumn(Modifier.fillMaxSize().padding(horizontal=16.dp),contentPadding=PaddingValues(vertical=14.dp)) {
        item {
            Text("നിങ്ങളുടെ വിവരം അഡ്മിൻ പരിശോധിച്ച് അംഗീകരിച്ച ശേഷമേ ഡയറക്ടറിയിൽ പ്രസിദ്ധീകരിക്കൂ.",Modifier.padding(top=4.dp,bottom=13.dp),color=Muted,fontSize=12.sp)
            Text("പ്രധാന വിഭാഗം",color=Ink,fontSize=12.sp,fontWeight=FontWeight.SemiBold)
            Box {
                OutlinedButton(onClick={mainOpen=true},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(12.dp)) { Text(roots.firstOrNull{it.id==mainId}?.name ?: "പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക",Modifier.weight(1f)); Icon(Icons.Default.ArrowDropDown,null) }
                DropdownMenu(expanded=mainOpen,onDismissRequest={mainOpen=false},modifier=Modifier.heightIn(max=360.dp)) {
                    roots.forEach { c -> DropdownMenuItem(text={Text(c.icon+"  "+c.name)},onClick={mainId=c.id;subId=null;place="";mainOpen=false}) }
                }
            }
            if(children.isNotEmpty()) {
                Text(if(isBlood) "സ്ഥലം / പ്രദേശം തിരഞ്ഞെടുക്കുക" else "ഉപവിഭാഗം (ഓപ്ഷണൽ)",Modifier.padding(top=9.dp),color=Ink,fontSize=12.sp,fontWeight=FontWeight.SemiBold)
                Box {
                    OutlinedButton(onClick={subOpen=true},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(12.dp)) { Text(if(isBlood && customBloodLocation) "ബ്ലഡ് ബാങ്കിൽ പുതിയ സ്ഥലം ചേർക്കുക" else locationChildren.firstOrNull{it.id==subId}?.name ?: "ഉപവിഭാഗം തിരഞ്ഞെടുക്കുക",Modifier.weight(1f)); Icon(Icons.Default.ArrowDropDown,null) }
                    DropdownMenu(expanded=subOpen,onDismissRequest={subOpen=false},modifier=Modifier.heightIn(max=360.dp)) {
                        if(!isBlood) DropdownMenuItem(text={Text("പ്രധാന വിഭാഗം മാത്രം")},onClick={subId=null;place="";subOpen=false})
                        locationChildren.forEach { c -> DropdownMenuItem(text={Text(c.icon+"  "+c.name)},onClick={subId=c.id;place=c.name;customBloodLocation=false;customBloodLocationName="";subOpen=false}) }
                        if(isBlood) DropdownMenuItem(text={Text("ബ്ലഡ് ബാങ്കിൽ പുതിയ സ്ഥലം ചേർക്കുക")},onClick={subId=null;place="";customBloodLocation=true;customBloodLocationName="";subOpen=false})
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(title,{title=it},Modifier.fillMaxWidth(),label={Text(if(isBlood)"വ്യക്തിയുടെ പേര്" else "പേര് / സ്ഥാപനത്തിന്റെ പേര്")},singleLine=true,shape=RoundedCornerShape(12.dp))
            if(!isBlood) OutlinedTextField(place,{place=it},Modifier.fillMaxWidth().padding(top=8.dp),label={Text("സ്ഥലം / പ്രദേശം")},singleLine=true,shape=RoundedCornerShape(12.dp)) else if(customBloodLocation) OutlinedTextField(customBloodLocationName,{customBloodLocationName=it},Modifier.fillMaxWidth().padding(top=8.dp),label={Text("നിങ്ങളുടെ സ്ഥലം നൽകുക")},singleLine=true,shape=RoundedCornerShape(12.dp)) else Text("തിരഞ്ഞെടുത്ത സ്ഥലം: "+(locationChildren.firstOrNull{it.id==subId}?.name ?: "സ്ഥലം തിരഞ്ഞെടുക്കുക"),Modifier.padding(top=8.dp),color=Muted,fontSize=12.sp)
            OutlinedTextField(phone,{phone=it},Modifier.fillMaxWidth().padding(top=8.dp),label={Text("ഫോൺ നമ്പർ")},singleLine=true,shape=RoundedCornerShape(12.dp))
            if(isBlood) {
                Text("ബ്ലഡ് ഗ്രൂപ്പ്",Modifier.padding(top=10.dp),color=Ink,fontSize=12.sp,fontWeight=FontWeight.SemiBold)
                Box {
                    OutlinedButton(onClick={bloodOpen=true},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(12.dp)) { Text(bloodGroup.ifBlank{"ബ്ലഡ് ഗ്രൂപ്പ് തിരഞ്ഞെടുക്കുക"},Modifier.weight(1f));Icon(Icons.Default.ArrowDropDown,null) }
                    DropdownMenu(expanded=bloodOpen,onDismissRequest={bloodOpen=false}) {
                        listOf("A+","A−","B+","B−","O+","O−","AB+","AB−").forEach { g -> DropdownMenuItem(text={Text(g)},onClick={bloodGroup=g;bloodOpen=false}) }
                    }
                }
                OutlinedTextField(country,{country=it},Modifier.fillMaxWidth().padding(top=8.dp),label={Text("നിലവിൽ താമസിക്കുന്ന രാജ്യം")},singleLine=true,shape=RoundedCornerShape(12.dp))
                Text("കഴിഞ്ഞ 6 മാസത്തിനുള്ളിൽ രക്തദാനം ചെയ്തിട്ടുണ്ടോ?",Modifier.padding(top=9.dp),color=Ink,fontSize=12.sp,fontWeight=FontWeight.SemiBold)
                Box {
                    OutlinedButton(onClick={donatedOpen=true},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(12.dp)) { Text(donatedLast6.ifBlank{"തിരഞ്ഞെടുക്കുക"},Modifier.weight(1f));Icon(Icons.Default.ArrowDropDown,null) }
                    DropdownMenu(expanded=donatedOpen,onDismissRequest={donatedOpen=false}) {
                        listOf("അതെ","ഇല്ല").forEach { v -> DropdownMenuItem(text={Text(v)},onClick={donatedLast6=v;donatedOpen=false}) }
                    }
                }
                OutlinedTextField(club,{club=it},Modifier.fillMaxWidth().padding(top=8.dp),label={Text("ക്ലബ് / സംഘടന (ഓപ്ഷണൽ)")},singleLine=true,shape=RoundedCornerShape(12.dp))
            }
            if(!isBlood) OutlinedTextField(operation,{operation=it},Modifier.fillMaxWidth().padding(top=8.dp),label={Text("സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി (ഓപ്ഷണൽ)")},singleLine=true,shape=RoundedCornerShape(12.dp))
            OutlinedTextField(body,{body=it},Modifier.fillMaxWidth().padding(top=8.dp),label={Text("കൂടുതൽ വിവരങ്ങൾ (ഓപ്ഷണൽ)")},minLines=3,maxLines=5,shape=RoundedCornerShape(12.dp))
            Spacer(Modifier.height(12.dp))
            Surface(color=Color.White,shape=RoundedCornerShape(13.dp),border=BorderStroke(1.dp,Line.copy(alpha=.5f))) {
                Column(Modifier.padding(12.dp)) {
                    Text("സമ്മതപത്രം",color=Navy,fontWeight=FontWeight.Bold,fontSize=13.sp)
                    Text(if(isBlood) "എന്റെ പേര്, സ്ഥലം, ഫോൺ നമ്പർ, ബ്ലഡ് ഗ്രൂപ്പ്, നിലവിൽ താമസിക്കുന്ന രാജ്യം എന്നിവ ബ്ലഡ് ഡോണർ ഡയറക്ടറിയിൽ പ്രസിദ്ധീകരിക്കാനും ആവശ്യക്കാർക്ക് എന്നെ ബന്ധപ്പെടാനും ഞാൻ സമ്മതിക്കുന്നു." else "ഈ വിവരങ്ങൾ ഡയറക്ടറിയിൽ പ്രസിദ്ധീകരിക്കുന്നതിനും എന്റെ ഫോൺ നമ്പറിലേക്ക് പൊതുജനങ്ങളിൽ നിന്ന് അന്വേഷണങ്ങൾ ലഭിക്കുന്നതിനും ഞാൻ സമ്മതിക്കുന്നു. ഞാൻ നൽകിയ വിവരങ്ങൾ ശരിയാണെന്ന് സ്ഥിരീകരിക്കുന്നു.",Modifier.padding(top=5.dp),color=Ink,fontSize=11.sp,lineHeight=17.sp)
                    Row(verticalAlignment=Alignment.CenterVertically) {
                        Checkbox(consent,{consent=it})
                        Text("സമ്മതപത്രവും ഉപയോഗ നിബന്ധനകളും വായിച്ച് അംഗീകരിക്കുന്നു",color=Ink,fontSize=11.sp)
                    }
                    Row(horizontalArrangement=Arrangement.spacedBy(14.dp)) {
                        Text("Privacy Policy",color=Navy2,fontSize=11.sp,modifier=Modifier.clickable { open("https://punnukaran.cv/privacy-policy.html") })
                        Text("Terms of Use",color=Navy2,fontSize=11.sp,modifier=Modifier.clickable { open("https://punnukaran.cv/terms.html") })
                    }
                }
            }
            failure?.let { Text(it,Modifier.padding(top=8.dp),color=Color(0xFF9A352B),fontSize=12.sp) }
            if(success) Text(if(queuedOffline) "ഇന്റർനെറ്റ് ലഭ്യമല്ല. നിങ്ങളുടെ വിവരം ഫോണിൽ സുരക്ഷിതമായി സൂക്ഷിച്ചു; കണക്ഷൻ ലഭിക്കുമ്പോൾ സ്വയം അയക്കും." else "നന്ദി! നിങ്ങളുടെ വിവരം അഡ്മിന്റെ പരിശോധനയ്ക്ക് അയച്ചു. അംഗീകരിച്ച ശേഷം പ്രസിദ്ധീകരിക്കും."+(if(isBlood) " സ്ഥലം: "+(children.firstOrNull{it.id==subId}?.name ?: "") else ""),Modifier.padding(top=12.dp),color=Color(0xFF26734D),fontWeight=FontWeight.SemiBold,fontSize=13.sp)
            Button(
                onClick={
                    if(mainId==null || title.isBlank() || (!isBlood && place.isBlank()) || (isBlood && (subId==null && (!customBloodLocation || customBloodLocationName.isBlank()))) || phone.isBlank() || !consent || (isBlood && (bloodGroup.isBlank() || country.isBlank() || donatedLast6.isBlank()))) {
                        failure="ദയവായി നിർബന്ധമായ വിവരങ്ങൾ പൂരിപ്പിച്ച് സമ്മതം നൽകുക."
                    } else {
                        sending=true;failure=null
                        scope.launch {
                            try {
                                val fields=mutableListOf<String>()
                                if(operation.isNotBlank())fields.add("സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി (ഓപ്ഷണൽ): "+operation.trim())
                                if(isBlood) {
                                    fields.add("കഴിഞ്ഞ 6 മാസത്തിനുള്ളിൽ രക്തദാനം ചെയ്തിട്ടുണ്ടോ?: "+donatedLast6)
                                    fields.add("നിലവിൽ താമസിക്കുന്ന രാജ്യം: "+country.trim())
                                    if(club.isNotBlank()) fields.add("ക്ലബ് / സംഘടന: "+club.trim())
                                }
                                val row=JSONObject()
                                row.put("category_id",if(isBlood && customBloodLocation) mainId else finalId ?: mainId)
                                row.put("title",title.trim())
                                row.put("subtitle",if(isBlood)bloodGroup else JSONObject.NULL)
                                row.put("place",if(isBlood) if(customBloodLocation) customBloodLocationName.trim() else children.firstOrNull{it.id==subId}?.name ?: "" else place.trim())
                                row.put("phone",phone.trim())
                                row.put("body",body.trim())
                                row.put("fields",fields.joinToString("\n"))
                                row.put("image_url",JSONObject.NULL)
                                row.put("status","pending")
                                row.put("hidden",false)
                                queuedOffline = DirectoryRepository.submit(row)
                                success=true
                            } catch(e:Exception) { failure=e.message ?: "അയക്കാനായില്ല" }
                            sending=false
                        }
                    }
                },
                enabled=!sending && !success,
                modifier=Modifier.fillMaxWidth().padding(top=12.dp).heightIn(min=48.dp),
                colors=ButtonDefaults.buttonColors(containerColor=Navy),
                shape=RoundedCornerShape(13.dp)
            ) { if(sending) CircularProgressIndicator(Modifier.size(18.dp),color=Color.White,strokeWidth=2.dp) else Text("വിവരം സമർപ്പിക്കുക") }
        }
    }
}

@Composable private fun ContactPage(whatsapp:()->Unit, email:()->Unit, open:(String)->Unit, onBlocksChanged:()->Unit) {
    val context = LocalContext.current
    var blockedNumbers by remember { mutableStateOf(BlockedContacts.list(context)) }
    var blockedItemIds by remember { mutableStateOf(BlockedContacts.blockedItemIds(context)) }
    var aboutExpanded by remember { mutableStateOf(false) }
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal=16.dp, vertical=12.dp),
        verticalArrangement=Arrangement.spacedBy(12.dp)
    ) {
        Text("Contact Us", color=Navy, fontSize=18.sp, fontWeight=FontWeight.Bold)
        Text("Get in touch with the PUNNUKARAN 24×7 team using any of the options below.", color=Muted, fontSize=12.sp, lineHeight=18.sp)
        Row(horizontalArrangement=Arrangement.spacedBy(14.dp)) {
            Text("Privacy Policy",color=Navy2,fontSize=12.sp,modifier=Modifier.clickable { open("https://punnukaran.cv/privacy-policy.html") })
            Text("Terms of Use",color=Navy2,fontSize=12.sp,modifier=Modifier.clickable { open("https://punnukaran.cv/terms.html") })
            Text("Community Guidelines",color=Navy2,fontSize=12.sp,modifier=Modifier.clickable { open("https://punnukaran.cv/community-guidelines.html") })
        }
        Surface(modifier=Modifier.fillMaxWidth(), color=Color.White, shape=RoundedCornerShape(16.dp), border=BorderStroke(1.dp, Gold.copy(alpha=.75f))) {
            Column(Modifier.padding(16.dp), verticalArrangement=Arrangement.spacedBy(14.dp)) {
                Row(Modifier.fillMaxWidth().clickable(onClick=whatsapp), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(12.dp)) {
                    Surface(modifier=Modifier.size(42.dp), color=Color(0xFFE8F6ED), shape=RoundedCornerShape(12.dp)) {
                        Box(contentAlignment=Alignment.Center) { Icon(Icons.Default.Chat, contentDescription="WhatsApp", tint=Color(0xFF16834A), modifier=Modifier.size(22.dp)) }
                    }
                    Column(Modifier.weight(1f), verticalArrangement=Arrangement.spacedBy(2.dp)) {
                        Text("WhatsApp", color=Navy, fontSize=14.sp, fontWeight=FontWeight.Bold)
                        Text("+966 57 451 5746", color=Muted, fontSize=12.sp)
                    }
                    Icon(Icons.Default.OpenInNew, contentDescription=null, tint=Muted, modifier=Modifier.size(17.dp))
                }
                Divider(color=Color(0xFFE9ECF1))
                Row(Modifier.fillMaxWidth().clickable(onClick=email), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(12.dp)) {
                    Surface(modifier=Modifier.size(42.dp), color=Cream, shape=RoundedCornerShape(12.dp)) {
                        Box(contentAlignment=Alignment.Center) { Icon(Icons.Default.Email, contentDescription="Email", tint=Navy, modifier=Modifier.size(22.dp)) }
                    }
                    Column(Modifier.weight(1f), verticalArrangement=Arrangement.spacedBy(2.dp)) {
                        Text("Email", color=Navy, fontSize=14.sp, fontWeight=FontWeight.Bold)
                        Text("admin@punnukaran.cv", color=Muted, fontSize=12.sp)
                    }
                    Icon(Icons.Default.OpenInNew, contentDescription=null, tint=Muted, modifier=Modifier.size(17.dp))
                }
            }
        }
        Surface(modifier=Modifier.fillMaxWidth(), color=Color.White, shape=RoundedCornerShape(16.dp), border=BorderStroke(1.dp, Color(0xFFE4E8EF))) {
            Row(Modifier.fillMaxWidth().padding(15.dp), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(12.dp)) {
                Surface(modifier=Modifier.size(44.dp), color=Cream, shape=RoundedCornerShape(13.dp), border=BorderStroke(1.dp, Gold.copy(alpha=.7f))) {
                    Box(contentAlignment=Alignment.Center) { Icon(Icons.Default.Code, contentDescription="Developer", tint=Navy, modifier=Modifier.size(24.dp)) }
                }
                Column(verticalArrangement=Arrangement.spacedBy(3.dp)) {
                    Text("APPLICATION DEVELOPER", color=Muted, fontSize=9.sp, fontWeight=FontWeight.Bold, letterSpacing=1.1.sp)
                    Text("App Built by Punnukaran", color=Navy, fontSize=15.sp, fontWeight=FontWeight.Bold)
                    Text("@punnu_karan", color=Muted, fontSize=12.sp, modifier=Modifier.clickable { open("https://www.instagram.com/punnu_karan?dmpr=cXl5czMzeWVnejJv&utm_source=qr") })
                    Text("Instagram Page", color=Navy2, fontSize=11.sp, fontWeight=FontWeight.SemiBold, modifier=Modifier.clickable { open("https://www.instagram.com/punnu_karan?dmpr=cXl5czMzeWVnejJv&utm_source=qr") })
                }
            }
        }
        if (blockedItemIds.isNotEmpty()) {
            Surface(modifier=Modifier.fillMaxWidth(),color=Color.White,shape=RoundedCornerShape(14.dp),border=BorderStroke(1.dp,Color(0xFFE4E8EF))) {
                Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                    Text("Blocked Listings",color=Navy,fontSize=13.sp,fontWeight=FontWeight.Bold)
                    blockedItemIds.sorted().forEach { itemId ->
                        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.SpaceBetween) {
                            Text("Directory listing #$itemId",color=Ink,fontSize=12.sp,modifier=Modifier.weight(1f))
                            TextButton(onClick={
                                BlockedContacts.unblockItem(context,itemId)
                                blockedItemIds=BlockedContacts.blockedItemIds(context)
                                onBlocksChanged()
                            }) { Text("Unblock") }
                        }
                    }
                }
            }
        }
        if (blockedNumbers.isNotEmpty()) {
            Surface(modifier=Modifier.fillMaxWidth(),color=Color.White,shape=RoundedCornerShape(14.dp),border=BorderStroke(1.dp,Color(0xFFE4E8EF))) {
                Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(8.dp)) {
                    Text("Blocked Contacts",color=Navy,fontSize=13.sp,fontWeight=FontWeight.Bold)
                    blockedNumbers.sorted().forEach { number ->
                        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.SpaceBetween) {
                            Text(number,color=Ink,fontSize=12.sp)
                            TextButton(onClick={
                                BlockedContacts.unblockNumber(context,number)
                                blockedNumbers=BlockedContacts.list(context)
                                onBlocksChanged()
                            }) { Text("Unblock") }
                        }
                    }
                }
            }
        }
        Surface(
            modifier=Modifier.fillMaxWidth().clickable { aboutExpanded = !aboutExpanded },
            color=Color.White, shape=RoundedCornerShape(14.dp),
            border=BorderStroke(1.dp, Color(0xFFE4E8EF))
        ) {
            Column(Modifier.padding(14.dp), verticalArrangement=Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth(), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(9.dp)) {
                    Icon(Icons.Default.Info, contentDescription=null, tint=Navy, modifier=Modifier.size(19.dp))
                    Text("About the App", Modifier.weight(1f), color=Navy, fontSize=13.sp, fontWeight=FontWeight.Bold)
                    Icon(if (aboutExpanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore, contentDescription=if (aboutExpanded) "Close app information" else "Show app information", tint=Muted)
                }
                AnimatedVisibility(visible=aboutExpanded) {
                    Column(verticalArrangement=Arrangement.spacedBy(10.dp)) {
                        Text(
                            "PUNNUKARAN 24×7 is a local digital directory that helps people discover and share information about nearby businesses, services, professionals, workers, and other community resources.",
                            color=Ink, fontSize=12.sp, lineHeight=18.sp
                        )
                        AppBuildDetails()
                        Text("© PUNNUKARAN 24×7. All rights reserved.", color=Muted, fontSize=10.sp)
                    }
                }
            }
        }
    }
}

@Composable private fun AppBuildDetails() {
    val context = LocalContext.current
    val packageInfo = remember { context.packageManager.getPackageInfo(context.packageName, 0) }
    val appInfo = context.applicationInfo
    val appName = context.packageManager.getApplicationLabel(appInfo).toString()
    val buildType = if (BuildConfig.BUILD_TYPE == "release") "Google Play Store" else "Debug"
    val updatedAt = android.text.format.DateFormat.format("dd MMM yyyy", packageInfo.lastUpdateTime).toString()
    val minSdk = if (Build.VERSION.SDK_INT >= 24) appInfo.minSdkVersion.toString() else "—"
    val targetSdk = appInfo.targetSdkVersion.toString()
    Surface(modifier=Modifier.fillMaxWidth(), color=Color.White, shape=RoundedCornerShape(16.dp), border=BorderStroke(1.dp, Color(0xFFE4E8EF))) {
        Column(Modifier.padding(16.dp), verticalArrangement=Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(9.dp)) {
                Icon(Icons.Default.Info, contentDescription="App information", tint=Navy, modifier=Modifier.size(20.dp))
                Text("App information", color=Navy, fontSize=14.sp, fontWeight=FontWeight.Bold)
            }
            Divider(color=Color(0xFFE9ECF1))
            AppInfoRow("Application name", appName)
            AppInfoRow("App version", packageInfo.versionName ?: "—")
            AppInfoRow("Version Code", packageInfo.longVersionCode.toString())
            AppInfoRow("Build Number", BuildConfig.CI_BUILD_NUMBER.takeIf { it.isNotBlank() && it != "0" } ?: "—")
            AppInfoRow("Build type", buildType)
            AppInfoRow("Package name / Application ID", context.packageName)
            Divider(color=Color(0xFFE9ECF1))
            Text("Android compatibility", color=Navy, fontSize=12.sp, fontWeight=FontWeight.Bold)
            AppInfoRow("Android version", Build.VERSION.RELEASE ?: "—")
            AppInfoRow("Android API level", Build.VERSION.SDK_INT.toString())
            AppInfoRow("Minimum Android API", minSdk)
            AppInfoRow("Target Android API", targetSdk)
            Divider(color=Color(0xFFE9ECF1))
            Text("App publisher", color=Navy, fontSize=12.sp, fontWeight=FontWeight.Bold)
            AppInfoRow("Developer", "Punnukaran")
            AppInfoRow("Installed / updated", updatedAt)
        }
    }
}

@Composable private fun AppInfoRow(label:String, value:String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.SpaceBetween, verticalAlignment=Alignment.CenterVertically) {
        Text(label, color=Muted, fontSize=12.sp, modifier=Modifier.weight(1f))
        Text(value, color=Ink, fontSize=12.sp, fontWeight=FontWeight.SemiBold, modifier=Modifier.weight(1.5f), textAlign=TextAlign.End)
    }
}

@Composable private fun SimplePage(title:String,message:String,button:String,action:()->Unit) {
    Column(Modifier.fillMaxSize().padding(20.dp),verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Text(title,color=Navy,fontSize=22.sp,fontWeight=FontWeight.Bold);Text(message,color=Ink,fontSize=14.sp)
        Button(onClick=action,colors=ButtonDefaults.buttonColors(containerColor=Navy)){Text(button)}
    }
}
@Composable private fun Loading(){Box(Modifier.fillMaxWidth().padding(20.dp),contentAlignment=Alignment.Center){CircularProgressIndicator(color=Navy,strokeWidth=2.dp)}}
@Composable private fun ErrorText(s:String){Text("വിവരങ്ങൾ ലഭ്യമല്ല: "+s,Modifier.fillMaxWidth().padding(14.dp),color=Color(0xFF9A352B),fontSize=12.sp)}
@Composable private fun EmptyText(s:String){Surface(Modifier.fillMaxWidth().padding(vertical=8.dp),color=Cream,shape=RoundedCornerShape(14.dp)){Text(s,Modifier.padding(16.dp),color=Muted,fontSize=13.sp)}}