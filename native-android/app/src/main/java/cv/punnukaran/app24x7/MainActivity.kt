package cv.punnukaran.app24x7

import android.content.Intent
import android.net.Uri
import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import android.os.Bundle
import android.app.NotificationChannel
import android.app.NotificationManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.animation.AnimatedContent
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.ImageLoader
import coil.decode.SvgDecoder
import coil.compose.AsyncImage
import coil.request.ImageRequest
import coil.request.CachePolicy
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
    private val notificationPermission = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) PushRegistration.register(this)
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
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
}

private enum class Page { HOME, CATEGORY, SEARCH, ADD, CONTACT, DETAIL }

@Composable
private fun PunnukaranApp(call:(String)->Unit, wa:(String)->Unit, share:(Entry)->Unit, open:(String)->Unit, email:()->Unit, onExit:()->Unit) {
    val headerContext = LocalContext.current
    val viewModel: MainViewModel = viewModel()
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val cats = uiState.categories
    val slides = uiState.slides
    val recent = uiState.recentEntries
    val homeConfig = uiState.homeConfig
    val rows = uiState.categoryEntries
    val results = uiState.searchResults
    val loading = uiState.isHomeLoading
    val busy = uiState.isBusy
    val errorText = uiState.errorMessage

    var page by remember { mutableStateOf(Page.HOME) }
    var selected by remember { mutableStateOf<Cat?>(null) }
    var detail by remember { mutableStateOf<Entry?>(null) }
    var query by remember { mutableStateOf("") }
    var slideIndex by remember { mutableIntStateOf(0) }

    LaunchedEffect(Unit) { viewModel.loadHome() }
    LaunchedEffect(slides) { if (slides.size + 3 > 1) while (true) { delay(3000); slideIndex = (slideIndex + 1) % (slides.size + 3) } }
    LaunchedEffect(selected?.id) {
        val c = selected ?: return@LaunchedEffect
        if (cats.none { it.parent == c.id } && c.kind != "contact") {
            viewModel.loadCategory(c.id)
        } else viewModel.clearCategory()
    }
    LaunchedEffect(query, page) {
        if (page == Page.SEARCH && query.trim().length >= 2) {
            delay(350)
            viewModel.search(query)
        } else if (page == Page.SEARCH) viewModel.clearSearch()
    }
    val roots = cats.filter { it.parent == null && it.kind != "contact" }
        .sortedWith(compareBy<Cat> { it.name.contains("മറ്റുള്ളവ") || it.name.startsWith("മറ്റ്") || it.name.startsWith("മറ്റു") }.thenBy { it.sort }.thenBy { it.id })

    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(
                modifier = Modifier.width(64.dp),
                drawerShape = RoundedCornerShape(0.dp),
                drawerContainerColor = Color.Transparent,
                drawerContentColor = Gold,
                drawerTonalElevation = 0.dp,
                windowInsets = WindowInsets(0)
            ) {
                    Column(Modifier.fillMaxHeight().padding(horizontal = 8.dp, vertical = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Spacer(Modifier.height(10.dp))
                        DrawerIconTile(Icons.Default.Home, page == Page.HOME, "ഹോം") {
                            page=Page.HOME;selected=null;detail=null;scope.launch{drawerState.close()}
                        }
                        DrawerIconTile(Icons.Default.Search, page == Page.SEARCH, "തിരയുക") {
                            page=Page.SEARCH;selected=null;detail=null;scope.launch{drawerState.close()}
                        }
                        DrawerIconTile(Icons.Default.AddCircleOutline, page == Page.ADD, "വിവരം നൽകുക") {
                            page=Page.ADD;selected=null;detail=null;scope.launch{drawerState.close()}
                        }
                        DrawerIconTile(Icons.Default.ContactMail, page == Page.CONTACT, "Contact Us") {
                            page=Page.CONTACT;selected=null;detail=null;scope.launch{drawerState.close()}
                        }
                        DrawerIconTile(Icons.Default.ExitToApp, false, "പുറത്ത് കടക്കുക", exit = true, onClick = onExit)
                    }
            }
        }
    ) {
        Scaffold(containerColor=Cream) { pad ->
            val navigateBack: () -> Unit = {
                when(page) {
                    Page.DETAIL -> page = Page.CATEGORY
                    Page.CATEGORY -> {
                        val parentId = selected?.parent
                        selected = cats.firstOrNull { it.id == parentId }
                        if(selected == null) page = Page.HOME
                    }
                    Page.SEARCH, Page.ADD, Page.CONTACT -> page = Page.HOME
                    Page.HOME -> Unit
                }
            }
            BackHandler(enabled = page != Page.HOME) { navigateBack() }
            Box(Modifier.fillMaxSize().padding(pad)) {
                val pageContentModifier = if (page == Page.HOME) Modifier else Modifier.padding(top = 48.dp)
                Box(Modifier.fillMaxSize().then(pageContentModifier)) {
                    when(page) {
                        Page.HOME -> Home(roots,cats,slides,slideIndex,recent,homeConfig,loading,errorText,uiState.homeSuggestions,viewModel::suggestHome,{selected=it;page=Page.CATEGORY},{page=Page.SEARCH;query=it},{page=Page.ADD},{detail=it;page=Page.DETAIL},{page=Page.HOME;selected=null;detail=null})
                        Page.CATEGORY -> CategoryPage(selected,cats,rows,busy,errorText,{
                            val p=selected?.parent; selected=cats.firstOrNull { it.id==p }; if(selected==null) page=Page.HOME
                        },{selected=it},{detail=it;page=Page.DETAIL},call,wa,share)
                        Page.SEARCH -> SearchPage(query,{query=it},results,cats,busy,errorText,{selected=it;page=Page.CATEGORY},{detail=it;page=Page.DETAIL},call,wa,share)
                        Page.ADD -> SubmitPage(cats)
                        Page.CONTACT -> ContactPage({ open("https://wa.me/966574515746") }, email)
                        Page.DETAIL -> detail?.let { DetailPage(it,call,wa,share){page=Page.CATEGORY} }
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
                        modifier=Modifier.align(Alignment.TopCenter).fillMaxWidth(),
                        color=Color.White,
                        shadowElevation=1.dp
                    ) {
                        Row(
                            Modifier.fillMaxWidth().padding(horizontal=8.dp, vertical=3.dp).height(42.dp),
                            verticalAlignment=Alignment.CenterVertically,
                            horizontalArrangement=Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment=Alignment.CenterVertically,
                                horizontalArrangement=Arrangement.spacedBy(6.dp)
                            ) {
                                Surface(
                                    modifier=Modifier.size(34.dp),
                                    color=Navy, shape=RoundedCornerShape(11.dp),
                                    border=BorderStroke(1.dp,Gold),
                                    shadowElevation=1.dp
                                ) {
                                    IconButton(onClick={scope.launch{drawerState.open()}}, modifier=Modifier.size(34.dp)) {
                                        Icon(Icons.Default.Menu,contentDescription="നാവിഗേഷൻ തുറക്കുക",tint=Gold,modifier=Modifier.size(20.dp))
                                    }
                                }
                                Surface(
                                    modifier=Modifier.size(34.dp),
                                    color=Navy, shape=RoundedCornerShape(11.dp),
                                    border=BorderStroke(1.dp,Gold),
                                    shadowElevation=1.dp
                                ) {
                                    IconButton(onClick=navigateBack, modifier=Modifier.size(34.dp)) {
                                        Icon(Icons.Default.ArrowBack,contentDescription="തിരികെ",tint=Gold,modifier=Modifier.size(20.dp))
                                    }
                                }
                            }
                            Box(
                                modifier=Modifier.weight(1f).padding(horizontal=7.dp),
                                contentAlignment=Alignment.Center
                            ) {
                                Text(
                                    pageTitle,
                                    color=Navy,
                                    fontSize=12.sp,
                                    fontWeight=FontWeight.Bold,
                                    maxLines=1,
                                    overflow=TextOverflow.Ellipsis,
                                    textAlign=TextAlign.Center
                                )
                            }
                            Surface(
                                color=Navy,
                                shape=RoundedCornerShape(11.dp),
                                border=BorderStroke(1.4.dp,Gold),
                                shadowElevation=2.dp
                            ) {
                                Row(
                                    Modifier.padding(horizontal=7.dp, vertical=5.dp),
                                    verticalAlignment=Alignment.CenterVertically,
                                    horizontalArrangement=Arrangement.spacedBy(5.dp)
                                ) {
                                    AsyncImage(
                                        model="https://punnukaran.cv/punnukaran-logo.svg?v=1",
                                        contentDescription="Punnukaran logo",
                                        modifier=Modifier.size(25.dp).clip(RoundedCornerShape(50)).border(1.dp,Gold,RoundedCornerShape(50)).background(Color.White),
                                        imageLoader=remember(headerContext) { ImageLoader.Builder(headerContext).components { add(SvgDecoder.Factory()) }.build() },
                                        contentScale=ContentScale.Crop
                                    )
                                    Column(verticalArrangement=Arrangement.spacedBy((-2).dp)) {
                                        Text("Punnukaran",color=Color.White,fontSize=10.sp,fontWeight=FontWeight.ExtraBold,maxLines=1)
                                        Text("24x7",color=Gold,fontSize=11.sp,fontWeight=FontWeight.Black,letterSpacing=1.1.sp)
                                    }
                                }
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
    Surface(
        modifier = Modifier.size(42.dp).clickable(onClick = onClick),
        color = if (selected) Gold else Navy,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, Gold.copy(alpha=.75f)),
        shadowElevation = 0.dp
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(icon, contentDescription = description,
                tint = if (selected) Navy else Gold,
                modifier = Modifier.size(22.dp))
        }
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

@Composable private fun Home(roots:List<Cat>,allCategories:List<Cat>,slides:List<String>,index:Int,recent:List<Entry>,config:HomeConfig,loading:Boolean,error:String?,suggestions:List<Entry>,suggestHome:(String)->Unit,select:(Cat)->Unit,search:(String)->Unit,add:()->Unit,openEntry:(Entry)->Unit,goHome:()->Unit) {
    val context = LocalContext.current
    val slideImageLoader = remember(context) { ImageLoader.Builder(context).crossfade(180).build() }
    LaunchedEffect(slides) {
        slides.take(4).forEach { url ->
            slideImageLoader.enqueue(ImageRequest.Builder(context).data(url).memoryCachePolicy(CachePolicy.ENABLED).diskCachePolicy(CachePolicy.ENABLED).build())
        }
    }
    var input by remember { mutableStateOf("") }
    var categorySuggestions by remember { mutableStateOf(emptyList<Cat>()) }
    LaunchedEffect(input,allCategories) {
        val term=input.trim()
        if(term.isBlank()) {
            suggestHome("")
            categorySuggestions=emptyList()
        } else {
            categorySuggestions=SearchLanguage.matchingCategories(allCategories,term)
            if(term.isNotBlank()) {
                delay(120)
                suggestHome(term)
            } else suggestHome("")
        }
    }
    val blink = rememberInfiniteTransition(label="comingSoonBlink")
    val blinkAlpha by blink.animateFloat(initialValue=1f,targetValue=.35f,animationSpec=infiniteRepeatable(animation=tween(750),repeatMode=RepeatMode.Reverse),label="comingSoonAlpha")
    val todayEntry = recent.getOrNull(if(recent.isEmpty()) 0 else (java.time.LocalDate.now().toEpochDay().rem(recent.size)).toInt())
    val categoryCounts = recent.groupingBy { it.category }.eachCount().entries
        .sortedWith(compareByDescending<Map.Entry<Long,Int>> { it.value }.thenBy { it.key }).take(3)
    val popularSummary = categoryCounts.mapNotNull { count ->
        allCategories.firstOrNull { it.id == count.key }?.let { it.name + " · " + count.value + " വിവരങ്ങൾ" }
    }.joinToString("\\n").ifBlank { "പ്രസിദ്ധീകരിച്ച വിവരങ്ങൾ ഉടൻ ലഭ്യമാകും" }
    val latestSummary = recent.take(3).mapIndexed { i, entry ->
        "${i+1}. ${entry.title} · ${entry.place ?: "സ്ഥലം ചേർത്തിട്ടില്ല"}"
    }.joinToString("\\n").ifBlank { "പുതിയ വിവരങ്ങൾ ഉടൻ ലഭ്യമാകും" }
    val features = listOf(
        HomeSlide(title=config.todayTitle,icon="✨",text=todayEntry?.let { it.title + "\\n" + (it.place ?: "സ്ഥലം ചേർത്തിട്ടില്ല") } ?: "വിവരങ്ങൾ ഉടൻ ലഭ്യമാകും"),
        HomeSlide(title=config.popularTitle,icon="📊",text=popularSummary),
        HomeSlide(title=config.latestTitle,icon="🆕",text=latestSummary)
    )
    val slideModels = buildList {
        for (i in 0 until maxOf(features.size,slides.size)) {
            if (i < features.size) add(features[i])
            if (i < slides.size) add(HomeSlide(image=slides[i]))
        }
    }
    val currentSlide = slideModels.getOrNull(index % slideModels.size)
    BoxWithConstraints(Modifier.fillMaxSize()) {
    val columns = when { maxWidth >= 900.dp -> 4; maxWidth >= 600.dp -> 3; else -> 2 }
    val firstCategoryCount = columns * 3
    Column(Modifier.fillMaxSize()) {
        Spacer(Modifier.height(12.dp))
        if(currentSlide!=null) {
            AnimatedContent(
                targetState=currentSlide,
                modifier=Modifier.fillMaxWidth(),
                transitionSpec={ slideInHorizontally(initialOffsetX={it}) togetherWith slideOutHorizontally(targetOffsetX={-it}) },
                label="homeSlide"
            ) { slide ->
                if(slide.image!=null) {
                    AsyncImage(model=slide.image,contentDescription="Punnukaran banner",modifier=Modifier.fillMaxWidth().padding(horizontal=10.dp).padding(top=2.dp).aspectRatio(16f/9f).clip(RoundedCornerShape(12.dp)),contentScale=ContentScale.Fit,imageLoader=slideImageLoader)
                } else {
                    Surface(Modifier.fillMaxWidth().padding(horizontal=10.dp).padding(top=4.dp).aspectRatio(16f/9f),shape=RoundedCornerShape(16.dp),color=Navy,border=BorderStroke(1.dp,Gold.copy(alpha=.4f)),shadowElevation=2.dp) {
                        Column(Modifier.fillMaxSize().background(Brush.linearGradient(listOf(Color(0xFF0A1F44),Color(0xFF0D2850),Color(0xFF12305E)))).padding(horizontal=15.dp, vertical=12.dp),verticalArrangement=Arrangement.spacedBy(7.dp)) {
                            Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                                Box(Modifier.size(30.dp).clip(RoundedCornerShape(9.dp)).background(Color.White.copy(alpha=.12f)).border(1.dp,Gold.copy(alpha=.42f),RoundedCornerShape(9.dp)),contentAlignment=Alignment.Center){Text(slide.icon,color=Gold,fontSize=17.sp)}
                                Text(slide.title,color=Gold,fontSize=12.sp,fontWeight=FontWeight.ExtraBold)
                            }
                            when(slide.icon) {
                                "✨" -> {
                                    Text(slide.text.substringBefore("\\n"),color=Color.White,fontSize=17.sp,lineHeight=21.sp,fontWeight=FontWeight.Bold,maxLines=2,overflow=TextOverflow.Ellipsis)
                                    Text(slide.text.substringAfter("\\n",""),color=Color.White.copy(alpha=.78f),fontSize=12.sp,fontWeight=FontWeight.Medium,maxLines=1)
                                    Text("ഡയറക്ടറിയിൽ നിന്ന് തിരഞ്ഞെടുത്ത വിവരം",color=Gold.copy(alpha=.9f),fontSize=10.sp)
                                }
                                "📊" -> slide.text.split("\\n").take(3).forEachIndexed { i, line ->
                                    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(7.dp)) {
                                        Text("${i+1}",color=Gold,fontSize=11.sp,fontWeight=FontWeight.Bold)
                                        Text(line,color=Color.White,fontSize=12.sp,fontWeight=FontWeight.SemiBold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                    }
                                }
                                else -> slide.text.split("\\n").take(3).forEach { line ->
                                    Text(line,color=Color.White,fontSize=11.sp,lineHeight=14.sp,fontWeight=FontWeight.SemiBold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                }
                            }
                        }
                    }
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(horizontal=12.dp).padding(top=7.dp),verticalAlignment=Alignment.Top,horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            Surface(
                modifier=Modifier.weight(1.25f).height(52.dp),
                color=Navy,
                shape=RoundedCornerShape(13.dp),
                border=BorderStroke(1.5.dp,Gold), shadowElevation=3.dp
            ) {
                Row(
                    Modifier.fillMaxSize().padding(horizontal=7.dp,vertical=4.dp),
                    verticalAlignment=Alignment.CenterVertically,
                    horizontalArrangement=Arrangement.Center
                ) {
                    AsyncImage(
                        model="https://punnukaran.cv/punnukaran-logo.svg?v=1",
                        contentDescription="Punnukaran logo",
                        modifier=Modifier.size(36.dp).clip(RoundedCornerShape(50)).border(1.dp,Gold,RoundedCornerShape(50)).background(Color.White),
                        imageLoader=remember(context) { ImageLoader.Builder(context).components { add(SvgDecoder.Factory()) }.build() },
                        contentScale=ContentScale.Crop
                    )
                    Spacer(Modifier.width(5.dp))
                    Column(
                        modifier=Modifier.weight(1f, fill=false),
                        horizontalAlignment=Alignment.CenterHorizontally,
                        verticalArrangement=Arrangement.spacedBy((-2).dp)
                    ) {
                        Text("Punnukaran",color=Color.White,fontSize=11.sp,fontWeight=FontWeight.ExtraBold,maxLines=1,softWrap=false,overflow=TextOverflow.Clip,textAlign=TextAlign.Center)
                        Text("24x7",color=Gold,fontSize=12.sp,fontWeight=FontWeight.Black,letterSpacing=.8.sp,maxLines=1,softWrap=false,textAlign=TextAlign.Center)
                    }
                }
            }
            Column(Modifier.weight(2.75f),verticalArrangement=Arrangement.spacedBy(0.dp)) {
                Surface(Modifier.fillMaxWidth().border(1.dp,Gold.copy(alpha=.75f),RoundedCornerShape(16.dp)).padding(3.dp),shape=RoundedCornerShape(13.dp),color=Color.White,shadowElevation=2.dp) {
                    Row(Modifier.fillMaxWidth().height(46.dp).padding(2.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(3.dp)) {
                        Box(Modifier.weight(1f).fillMaxHeight().padding(horizontal=6.dp),contentAlignment=Alignment.CenterStart) {
                            if(input.isEmpty()) Text("തിരയേണ്ടത് ഇവിടെ കൊടുക്കുക",color=Muted,fontSize=11.sp,maxLines=1,overflow=TextOverflow.Ellipsis)
                            BasicTextField(input,{input=it},Modifier.fillMaxWidth(),singleLine=true,textStyle=TextStyle(color=Navy,fontSize=13.sp,fontWeight=FontWeight.Medium))
                        }
                        Button(onClick={search(input)},modifier=Modifier.fillMaxHeight(),shape=RoundedCornerShape(10.dp),contentPadding=PaddingValues(horizontal=8.dp),colors=ButtonDefaults.buttonColors(containerColor=Navy)) {
                            Icon(Icons.Default.Search,null,Modifier.size(18.dp),tint=Gold)
                            Text("തിരയുക",fontSize=10.sp,fontWeight=FontWeight.Bold,color=Color.White)
                        }
                    }
                }
                DropdownMenu(
                    expanded=input.isNotBlank() && (suggestions.isNotEmpty() || categorySuggestions.isNotEmpty()),
                    onDismissRequest={ input="" },
                    modifier=Modifier.fillMaxWidth(.72f).heightIn(max=176.dp),
                    offset=androidx.compose.ui.unit.DpOffset(0.dp,4.dp),
                    containerColor=Color.White,
                    shape=RoundedCornerShape(12.dp),
                    tonalElevation=0.dp,
                    shadowElevation=10.dp
                ) {
                    suggestions.forEachIndexed { i,e ->
                        DropdownMenuItem(
                            text={
                                Column(verticalArrangement=Arrangement.spacedBy(0.dp)) {
                                    Text(e.title,color=Navy,fontSize=11.sp,fontWeight=FontWeight.SemiBold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                    Text(allCategories.firstOrNull { it.id==e.category }?.name ?: "വിവരങ്ങൾ",color=Muted,fontSize=10.sp,maxLines=1,overflow=TextOverflow.Ellipsis)
                                }
                            },
                            onClick={search(e.title);input=""},
                            contentPadding=PaddingValues(horizontal=10.dp,vertical=4.dp)
                        )
                    }
                    categorySuggestions.forEach { c ->
                        DropdownMenuItem(
                            text={
                                Column(verticalArrangement=Arrangement.spacedBy(0.dp)) {
                                    Text(c.name,color=Navy,fontSize=11.sp,fontWeight=FontWeight.SemiBold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                    Text("വിഭാഗം",color=Muted,fontSize=10.sp)
                                }
                            },
                            onClick={select(c);input=""},
                            contentPadding=PaddingValues(horizontal=10.dp,vertical=4.dp)
                        )
                    }
                }
            }
        }
        LazyColumn(Modifier.weight(1f),contentPadding=PaddingValues(bottom=6.dp)) {
            item {
                Column(Modifier.fillMaxWidth().padding(horizontal=16.dp).padding(top=8.dp)) {
                    Box(
                        Modifier.fillMaxWidth().height(34.dp).clip(RoundedCornerShape(8.dp))
                            .background(Brush.horizontalGradient(listOf(Color(0xFF8E1018),Color(0xFFE32636),Color(0xFF9D101B))))
                            .alpha(blinkAlpha),
                        contentAlignment=Alignment.Center
                    ) {
                        androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
                            val step = 22.dp.toPx()
                            var x = -size.height
                            while (x < size.width) {
                                drawLine(
                                    color = Color.White.copy(alpha = 0.13f),
                                    start = androidx.compose.ui.geometry.Offset(x, size.height),
                                    end = androidx.compose.ui.geometry.Offset(x + size.height, 0f),
                                    strokeWidth = 5.dp.toPx()
                                )
                                x += step
                            }
                        }
                        Text("LAUNCHING SOON",color=Color.White,fontSize=11.sp,fontWeight=FontWeight.ExtraBold,letterSpacing=1.2.sp)
                    }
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
                        modifier=Modifier.fillMaxWidth().padding(horizontal=16.dp,vertical=7.dp).clickable(onClick=add),
                        color=Navy,
                        shape=RoundedCornerShape(12.dp),
                        border=BorderStroke(1.dp,Gold.copy(alpha=.85f)),
                        shadowElevation=1.dp
                    ) {
                        Row(
                            Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(Color(0xFF0A1F44),Color(0xFF12305E)))).padding(horizontal=11.dp,vertical=5.dp),
                            verticalAlignment=Alignment.CenterVertically,
                            horizontalArrangement=Arrangement.spacedBy(8.dp)
                        ) {
                            Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(1.dp)) {
                                Text("നിങ്ങൾക്കും ചേരാം",color=Color.White,fontSize=11.sp,lineHeight=13.sp,fontWeight=FontWeight.Bold,maxLines=1,overflow=TextOverflow.Ellipsis)
                                Text("നാടിന്റെ ഡയറക്ടറിയിൽ",color=Color.White,fontSize=11.sp,lineHeight=13.sp,fontWeight=FontWeight.Bold,maxLines=1,overflow=TextOverflow.Ellipsis)
                            }
                            Surface(
                                color=Color(0xFFEAC96F),
                                shape=RoundedCornerShape(9.dp),
                                border=BorderStroke(1.dp,Color(0xFFF7E2A5)),
                                modifier=Modifier.height(30.dp).clickable(onClick=add)
                            ) {
                                Row(Modifier.padding(horizontal=10.dp),horizontalArrangement=Arrangement.Center,verticalAlignment=Alignment.CenterVertically) {
                                    Text("വിവരങ്ങൾ ചേർക്കുക",color=Navy,fontSize=11.sp,fontWeight=FontWeight.Bold,maxLines=1)
                                    Spacer(Modifier.width(4.dp))
                                    Icon(Icons.Default.ArrowForward,null,tint=Navy,modifier=Modifier.size(15.dp))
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
    Surface(modifier.heightIn(min=62.dp).clickable(onClick=onClick),shape=RoundedCornerShape(14.dp),color=Color.White,border=BorderStroke(1.dp,Cream),shadowElevation=1.dp) {
        Row(Modifier.fillMaxWidth().heightIn(min=62.dp).padding(horizontal=8.dp,vertical=6.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)) {
            Box(Modifier.size(32.dp).clip(RoundedCornerShape(10.dp)).background(Color(0xFFEAF0F8)),contentAlignment=Alignment.Center){Text(c.icon.ifBlank{"📍"},fontSize=18.sp)}
            Text(c.name,Modifier.weight(1f),color=Navy,fontSize=12.sp,lineHeight=15.sp,fontWeight=FontWeight.Bold,maxLines=2,overflow=TextOverflow.Ellipsis)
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

@Composable private fun CategoryPage(c:Cat?,cats:List<Cat>,rows:List<Entry>,busy:Boolean,error:String?,back:()->Unit,select:(Cat)->Unit,detail:(Entry)->Unit,call:(String)->Unit,wa:(String)->Unit,share:(Entry)->Unit) {
    if(c==null)return
    val children=cats.filter{it.parent==c.id}.sortedWith(compareBy<Cat>{it.sort}.thenBy{it.id})
    // Keep each category's list at the top; do not reuse the previous category's scroll offset.
    val listState = remember(c.id) { LazyListState() }
    Column(Modifier.fillMaxSize()) {
        Surface(Modifier.fillMaxWidth(),color=Color.White,shadowElevation=1.dp) {
            Row(Modifier.fillMaxWidth().padding(horizontal=14.dp,vertical=10.dp),verticalAlignment=Alignment.CenterVertically) {
                Text(c.icon,fontSize=22.sp)
                Spacer(Modifier.width(8.dp))
                Text(c.name,color=Navy,fontSize=18.sp,fontWeight=FontWeight.Bold,maxLines=1,overflow=TextOverflow.Ellipsis)
            }
        }
        LazyColumn(state=listState,modifier=Modifier.weight(1f),contentPadding=PaddingValues(horizontal=12.dp,vertical=6.dp)) {
            if(children.isNotEmpty())items(children.chunked(2)){pair->Row(Modifier.fillMaxWidth().padding(bottom=6.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){pair.forEach{CompactCatTile(it,Modifier.weight(1f)){select(it)}};if(pair.size==1)Spacer(Modifier.weight(1f))}}
            if(busy)item{Loading()};if(error!=null)item{ErrorText(error)}
            if(children.isEmpty()&&!busy&&rows.isEmpty())item{EmptyText("ഇവിടെ പ്രസിദ്ധീകരിച്ച വിവരങ്ങൾ ലഭ്യമല്ല.")}
            items(rows,key={it.id}){entry -> EntryCard(entry,detail,call,wa,share,cats.firstOrNull { category -> category.id == entry.category }?.icon ?: "📋")}
        }
    }
}

@Composable private fun EntryCard(e:Entry,detail:(Entry)->Unit,call:(String)->Unit,wa:(String)->Unit,share:(Entry)->Unit,categoryIcon:String="📋") {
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
    Surface(Modifier.fillMaxWidth().padding(bottom=6.dp),shape=RoundedCornerShape(15.dp),color=Color.White,border=BorderStroke(1.dp,Line.copy(alpha=.45f)),shadowElevation=1.dp) {
        Column {
            Row(Modifier.fillMaxWidth().padding(9.dp),verticalAlignment=Alignment.CenterVertically) {
                if(e.image!=null)AsyncImage(e.image,null,Modifier.size(66.dp).clip(RoundedCornerShape(12.dp)),contentScale=ContentScale.Crop)
                else Box(Modifier.size(66.dp).clip(RoundedCornerShape(12.dp)).background(Cream),contentAlignment=Alignment.Center){Text(categoryIcon.ifBlank{"📋"},fontSize=27.sp)}
                Spacer(Modifier.width(11.dp))
                Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(2.dp)) {
                    Text(e.title,color=Navy,fontSize=14.sp,fontWeight=FontWeight.Bold,maxLines=2,overflow=TextOverflow.Ellipsis)
                    e.subtitle?.let{Text(it,color=Muted,fontSize=11.sp,maxLines=1,overflow=TextOverflow.Ellipsis)}
                    e.place?.let{Text("📍 "+it,color=Muted,fontSize=11.sp,maxLines=1,overflow=TextOverflow.Ellipsis)}
                    if(e.unconfirmed)Text("സ്ഥിരീകരിച്ചിട്ടില്ല",color=Color(0xFFB4550F),fontSize=10.sp)
                }
            }
            Row(Modifier.fillMaxWidth().padding(horizontal=7.dp),horizontalArrangement=Arrangement.spacedBy(3.dp,Alignment.End),verticalAlignment=Alignment.CenterVertically) {
                e.phone?.let{TextButton(onClick={call(it)},contentPadding=PaddingValues(horizontal=4.dp,vertical=0.dp),modifier=Modifier.defaultMinSize(minWidth=0.dp,minHeight=34.dp)){Icon(Icons.Default.Call,null,Modifier.size(16.dp));Text("വിളിക്കുക",fontSize=10.sp,maxLines=1,softWrap=false)}}
                (e.whatsapp?:e.phone)?.let{TextButton(onClick={wa(it)},contentPadding=PaddingValues(horizontal=4.dp,vertical=0.dp),modifier=Modifier.defaultMinSize(minWidth=0.dp,minHeight=34.dp)){Icon(Icons.Default.Chat,null,Modifier.size(16.dp));Text("മെസ്സേജ്",fontSize=10.sp,maxLines=1,softWrap=false)}}
                TextButton(onClick={share(e)},contentPadding=PaddingValues(horizontal=4.dp,vertical=0.dp),modifier=Modifier.defaultMinSize(minWidth=0.dp,minHeight=34.dp)){Icon(Icons.Default.Share,null,Modifier.size(16.dp));Text("ഷെയർ",fontSize=10.sp,maxLines=1,softWrap=false)}
                Box {
                    TextButton(onClick={reportMenu=true},contentPadding=PaddingValues(horizontal=4.dp,vertical=0.dp),modifier=Modifier.defaultMinSize(minWidth=0.dp,minHeight=34.dp)){Icon(Icons.Default.Flag,null,Modifier.size(16.dp));Text("റിപ്പോർട്ട്",fontSize=10.sp,maxLines=1,softWrap=false)}
                    DropdownMenu(expanded=reportMenu,onDismissRequest={reportMenu=false}) {
                        listOf("ഫോൺ നമ്പർ തെറ്റാണ്","വിലാസം / സ്ഥലം തെറ്റാണ്","സ്ഥാപനം പ്രവർത്തിക്കുന്നില്ല","വിവരങ്ങൾ പഴയതാണ്","മറ്റൊരു തെറ്റ്").forEach { reason ->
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

@Composable private fun SearchPage(q:String,change:(String)->Unit,rows:List<Entry>,cats:List<Cat>,busy:Boolean,error:String?,select:(Cat)->Unit,detail:(Entry)->Unit,call:(String)->Unit,wa:(String)->Unit,share:(Entry)->Unit) {
    val categorySuggestions = remember(q,cats) {
        if (q.trim().length < 2) emptyList()
        else SearchLanguage.matchingCategories(cats,q)
    }
    Column(Modifier.fillMaxSize().padding(horizontal=16.dp,vertical=14.dp)) {
        Text("തിരയുക",color=Navy,fontSize=21.sp,fontWeight=FontWeight.Bold)
        OutlinedTextField(
            q,change,Modifier.fillMaxWidth().padding(top=10.dp),
            placeholder={Text("പേര്, സ്ഥാപനം, സ്ഥലം...",color=Muted)},
            leadingIcon={Icon(Icons.Default.Search,null,tint=Navy2)},
            singleLine=true,shape=RoundedCornerShape(15.dp),
            colors=OutlinedTextFieldDefaults.colors(
                focusedTextColor=Ink,unfocusedTextColor=Ink,
                focusedContainerColor=Cream,unfocusedContainerColor=Paper,
                focusedBorderColor=Gold,unfocusedBorderColor=Line,
                focusedLeadingIconColor=Navy2,unfocusedLeadingIconColor=Navy2,
                focusedLabelColor=Navy,unfocusedLabelColor=Muted,
                cursorColor=Gold,focusedPlaceholderColor=Muted,unfocusedPlaceholderColor=Muted
            )
        )
        if(categorySuggestions.isNotEmpty()) {
            Surface(Modifier.fillMaxWidth().padding(top=7.dp),shape=RoundedCornerShape(14.dp),color=Color.White,border=BorderStroke(1.dp,Line.copy(alpha=.55f)),shadowElevation=2.dp) {
                Column {
                    categorySuggestions.forEachIndexed { index, category ->
                        Column(Modifier.fillMaxWidth().clickable { select(category) }.padding(horizontal=13.dp,vertical=9.dp)) {
                            Text(category.name,color=Navy,fontSize=13.sp,fontWeight=FontWeight.SemiBold,maxLines=1,overflow=TextOverflow.Ellipsis)
                            Text("വിഭാഗം",color=Muted,fontSize=10.sp)
                        }
                        if(index < categorySuggestions.lastIndex) Divider(color=Cream)
                    }
                }
            }
        }
        if(busy)Loading()
        if(error!=null)ErrorText(error)
        if(q.length>=2&&!busy&&rows.isEmpty()&&categorySuggestions.isEmpty())EmptyText("തിരച്ചിലിൽ വിവരങ്ങൾ കണ്ടെത്തിയില്ല.")
        LazyColumn { items(rows,key={it.id}){entry -> EntryCard(entry,detail,call,wa,share,cats.firstOrNull { category -> category.id == entry.category }?.icon ?: "📋")} }
    }
}

@Composable private fun DetailPage(e:Entry,call:(String)->Unit,wa:(String)->Unit,share:(Entry)->Unit,back:()->Unit) {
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
    LazyColumn(Modifier.fillMaxSize().padding(horizontal=16.dp),contentPadding=PaddingValues(vertical=12.dp)) {
        item {
            Row(verticalAlignment=Alignment.CenterVertically){Text("വിവരങ്ങൾ",color=Navy,fontSize=19.sp,fontWeight=FontWeight.Bold)}
            if(e.image!=null)AsyncImage(e.image,null,Modifier.fillMaxWidth().height(210.dp).clip(RoundedCornerShape(17.dp)),contentScale=ContentScale.Crop)
            Text(e.title,Modifier.padding(top=15.dp),color=Navy,fontSize=22.sp,fontWeight=FontWeight.Bold)
            e.subtitle?.let{Text(it,color=Muted)}
            e.place?.let{Text("📍 "+it,Modifier.padding(top=8.dp),color=Ink)}
            e.body?.let{Text(it,Modifier.padding(top=12.dp),color=Ink,fontSize=14.sp)}
            e.fields?.let{raw -> raw.split("\n").filter{it.isNotBlank()}.forEach{line->Text(line,Modifier.padding(top=5.dp),color=Ink,fontSize=13.sp)}}
            if(e.unconfirmed)Text("ഈ വിവരം ഇതുവരെ സ്ഥിരീകരിച്ചിട്ടില്ല",Modifier.padding(top=10.dp),color=Color(0xFFB4550F))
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

@Composable private fun SubmitPage(categories:List<Cat>) {
    val roots = categories.filter { it.parent == null && it.kind != "contact" }
        .sortedWith(compareBy<Cat> { it.name.contains("മറ്റുള്ളവ") || it.name.startsWith("മറ്റ്") || it.name.startsWith("മറ്റു") }.thenBy { it.sort }.thenBy { it.id })
    var mainId by remember { mutableStateOf<Long?>(null) }
    var subId by remember { mutableStateOf<Long?>(null) }
    var mainOpen by remember { mutableStateOf(false) }
    var subOpen by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf("") }
    var place by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var bloodGroup by remember { mutableStateOf("") }
    var bloodOpen by remember { mutableStateOf(false) }
    var country by remember { mutableStateOf("") }
    var operation by remember { mutableStateOf("") }
    var consent by remember { mutableStateOf(false) }
    var sending by remember { mutableStateOf(false) }
    var success by remember { mutableStateOf(false) }
    var queuedOffline by remember { mutableStateOf(false) }
    var failure by remember { mutableStateOf<String?>(null) }
    val children = categories.filter { it.parent == mainId }.sortedBy { it.sort }
    val finalId = subId ?: mainId
    val isBlood = finalId == 204L
    val scope = rememberCoroutineScope()

    LazyColumn(Modifier.fillMaxSize().padding(horizontal=16.dp),contentPadding=PaddingValues(vertical=14.dp)) {
        item {
            Text("വിവരം നൽകുക",color=Navy,fontSize=21.sp,fontWeight=FontWeight.Bold)
            Text("നിങ്ങളുടെ വിവരം അഡ്മിൻ പരിശോധിച്ച് അംഗീകരിച്ച ശേഷമേ ഡയറക്ടറിയിൽ പ്രസിദ്ധീകരിക്കൂ.",Modifier.padding(top=4.dp,bottom=13.dp),color=Muted,fontSize=12.sp)
            Text("പ്രധാന വിഭാഗം",color=Ink,fontSize=12.sp,fontWeight=FontWeight.SemiBold)
            Box {
                OutlinedButton(onClick={mainOpen=true},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(12.dp)) { Text(roots.firstOrNull{it.id==mainId}?.name ?: "പ്രധാന വിഭാഗം തിരഞ്ഞെടുക്കുക",Modifier.weight(1f)); Icon(Icons.Default.ArrowDropDown,null) }
                DropdownMenu(expanded=mainOpen,onDismissRequest={mainOpen=false},modifier=Modifier.heightIn(max=360.dp)) {
                    roots.forEach { c -> DropdownMenuItem(text={Text(c.icon+"  "+c.name)},onClick={mainId=c.id;subId=null;mainOpen=false}) }
                }
            }
            if(children.isNotEmpty()) {
                Text("ഉപവിഭാഗം (ഓപ്ഷണൽ)",Modifier.padding(top=9.dp),color=Ink,fontSize=12.sp,fontWeight=FontWeight.SemiBold)
                Box {
                    OutlinedButton(onClick={subOpen=true},modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(12.dp)) { Text(children.firstOrNull{it.id==subId}?.name ?: "ഉപവിഭാഗം തിരഞ്ഞെടുക്കുക",Modifier.weight(1f)); Icon(Icons.Default.ArrowDropDown,null) }
                    DropdownMenu(expanded=subOpen,onDismissRequest={subOpen=false},modifier=Modifier.heightIn(max=360.dp)) {
                        DropdownMenuItem(text={Text("പ്രധാന വിഭാഗം മാത്രം")},onClick={subId=null;subOpen=false})
                        children.forEach { c -> DropdownMenuItem(text={Text(c.icon+"  "+c.name)},onClick={subId=c.id;subOpen=false}) }
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(title,{title=it},Modifier.fillMaxWidth(),label={Text(if(isBlood)"വ്യക്തിയുടെ പേര്" else "പേര് / സ്ഥാപനത്തിന്റെ പേര്")},singleLine=true,shape=RoundedCornerShape(12.dp))
            OutlinedTextField(place,{place=it},Modifier.fillMaxWidth().padding(top=8.dp),label={Text("സ്ഥലം / പ്രദേശം")},singleLine=true,shape=RoundedCornerShape(12.dp))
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
                        Text("സമ്മതപത്രം വായിച്ച് അംഗീകരിക്കുന്നു",color=Ink,fontSize=11.sp)
                    }
                }
            }
            failure?.let { Text(it,Modifier.padding(top=8.dp),color=Color(0xFF9A352B),fontSize=12.sp) }
            if(success) Text(if(queuedOffline) "ഇന്റർനെറ്റ് ലഭ്യമല്ല. നിങ്ങളുടെ വിവരം ഫോണിൽ സുരക്ഷിതമായി സൂക്ഷിച്ചു; കണക്ഷൻ ലഭിക്കുമ്പോൾ സ്വയം അയക്കും." else "നന്ദി! നിങ്ങളുടെ വിവരം അഡ്മിന്റെ പരിശോധനയ്ക്ക് അയച്ചു. അംഗീകരിച്ച ശേഷം പ്രസിദ്ധീകരിക്കും.",Modifier.padding(top=12.dp),color=Color(0xFF26734D),fontWeight=FontWeight.SemiBold,fontSize=13.sp)
            Button(
                onClick={
                    if(mainId==null || title.isBlank() || place.isBlank() || phone.isBlank() || !consent || (isBlood && (bloodGroup.isBlank() || country.isBlank()))) {
                        failure="ദയവായി നിർബന്ധമായ വിവരങ്ങൾ പൂരിപ്പിച്ച് സമ്മതം നൽകുക."
                    } else {
                        sending=true;failure=null
                        scope.launch {
                            try {
                                val fields=mutableListOf<String>()
                                if(operation.isNotBlank())fields.add("സ്ഥാപനത്തിന്റെ / ജോലിയുടെ പ്രവർത്തന രീതി (ഓപ്ഷണൽ): "+operation.trim())
                                if(isBlood) {
                                    fields.add("നിലവിൽ താമസിക്കുന്ന രാജ്യം: "+country.trim())
                                }
                                val row=JSONObject()
                                row.put("category_id",finalId ?: mainId)
                                row.put("title",title.trim())
                                row.put("subtitle",if(isBlood)bloodGroup else JSONObject.NULL)
                                row.put("place",place.trim())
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

@Composable private fun ContactPage(whatsapp:()->Unit, email:()->Unit) {
    Column(Modifier.fillMaxSize().padding(horizontal=14.dp, vertical=8.dp), verticalArrangement=Arrangement.spacedBy(8.dp)) {
        Text("Contact Us", color=Navy, fontSize=18.sp, fontWeight=FontWeight.Bold)
        Surface(modifier=Modifier.fillMaxWidth(), color=Color.White, shape=RoundedCornerShape(12.dp), border=BorderStroke(1.dp, Line.copy(alpha=.65f))) {
            Row(Modifier.fillMaxWidth().clickable(onClick=whatsapp).padding(horizontal=10.dp, vertical=9.dp), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(9.dp)) {
                Surface(modifier=Modifier.size(32.dp), color=Color(0xFFEAF5EE), shape=RoundedCornerShape(9.dp)) {
                    Box(contentAlignment=Alignment.Center) { Icon(Icons.Default.Chat, contentDescription="WhatsApp", tint=Color(0xFF16834A), modifier=Modifier.size(20.dp)) }
                }
                Text("WhatsApp", color=Ink, fontSize=12.sp, fontWeight=FontWeight.SemiBold)
            }
        }
        Surface(modifier=Modifier.fillMaxWidth(), color=Color.White, shape=RoundedCornerShape(12.dp), border=BorderStroke(1.dp, Line.copy(alpha=.55f))) {
            Row(Modifier.fillMaxWidth().clickable(onClick=email).padding(horizontal=10.dp, vertical=9.dp), verticalAlignment=Alignment.CenterVertically, horizontalArrangement=Arrangement.spacedBy(9.dp)) {
                Surface(modifier=Modifier.size(32.dp), color=Cream, shape=RoundedCornerShape(9.dp)) {
                    Box(contentAlignment=Alignment.Center) { Icon(Icons.Default.Email, contentDescription="Email", tint=Navy, modifier=Modifier.size(20.dp)) }
                }
                Text("admin@punnukaran.cv", color=Ink, fontSize=12.sp, fontWeight=FontWeight.SemiBold)
            }
        }
        Surface(modifier=Modifier.fillMaxWidth(), color=Color.White, shape=RoundedCornerShape(12.dp), border=BorderStroke(1.dp, Line.copy(alpha=.55f))) {
            Column(Modifier.padding(horizontal=10.dp, vertical=10.dp), verticalArrangement=Arrangement.spacedBy(4.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)) {
                    Icon(Icons.Default.Android,contentDescription="App Build Details",tint=Navy,modifier=Modifier.size(21.dp))
                    Text("App Build Details",color=Navy,fontSize=13.sp,fontWeight=FontWeight.Bold)
                }
                AppInfoRow("Platform","Native Android")
                AppInfoRow("Version","1.2.0")
                AppInfoRow("Package ID","cv.punnukaran.app24x7")
            }
        }
        Surface(modifier=Modifier.fillMaxWidth(), color=Color.White, shape=RoundedCornerShape(12.dp), border=BorderStroke(1.dp, Line.copy(alpha=.55f))) {
            Column(Modifier.fillMaxWidth().padding(horizontal=10.dp, vertical=10.dp),verticalArrangement=Arrangement.spacedBy(5.dp)) {
                Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)) {
                    Icon(Icons.Default.CameraAlt,contentDescription="Instagram",tint=Color(0xFFB13C78),modifier=Modifier.size(21.dp))
                    Text("Punnukaran 24x7",color=Navy,fontSize=13.sp,fontWeight=FontWeight.Bold)
                }
                Text("App Developed by Punnukaran",color=Ink,fontSize=11.sp)
                Text("Instagram Page",color=Navy2,fontSize=11.sp,fontWeight=FontWeight.SemiBold)
            }
        }
    }
}

@Composable private fun AppInfoRow(label:String, value:String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.SpaceBetween, verticalAlignment=Alignment.Top) {
        Text(label, color=Muted, fontSize=12.sp, modifier=Modifier.weight(1f))
        Text(value, color=Ink, fontSize=12.sp, fontWeight=FontWeight.SemiBold,
            modifier=Modifier.weight(1.4f), textAlign=androidx.compose.ui.text.style.TextAlign.End)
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