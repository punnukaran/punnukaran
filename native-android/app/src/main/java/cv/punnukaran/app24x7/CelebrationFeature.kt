package cv.punnukaran.app24x7
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Event
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

internal data class CelebrationEvent(val id:String,val title:String,val edition:String,val venue:String,val startsAt:String,val endsAt:String,val summary:String,val history:String,val backgroundUrl:String?)
internal data class CelebrationNotice(val title:String,val body:String,val priority:String)
internal data class CelebrationProgram(val title:String,val details:String,val startsAt:String?,val venue:String)
internal data class CelebrationSight(val name:String,val origin:String,val description:String,val features:List<String>)
internal data class CelebrationDetails(val notices:List<CelebrationNotice>,val programs:List<CelebrationProgram>,val sights:List<CelebrationSight>)

internal object CelebrationApi {
    private const val BASE="https://pdmozsdmcobmifjfrtkq.supabase.co"
    private suspend fun get(path:String):String = withContext(Dispatchers.IO) {
        val c=URL(BASE+"/rest/v1/"+path).openConnection() as HttpURLConnection
        try {
            c.requestMethod="GET"; c.connectTimeout=10000; c.readTimeout=14000
            c.setRequestProperty("apikey",API_KEY); c.setRequestProperty("Authorization","Bearer "+API_KEY)
            c.setRequestProperty("Accept","application/json"); c.setRequestProperty("Cache-Control","no-cache")
            val code=c.responseCode; val stream=if(code in 200..299)c.inputStream else c.errorStream
            val body=stream.bufferedReader().use { it.readText() }
            if(code !in 200..299) throw ApiHttpException(code,"ആഘോഷ വിവരങ്ങൾ ലഭ്യമല്ല")
            body
        } finally { c.disconnect() }
    }
    suspend fun activeEvents():List<CelebrationEvent> = withContext(Dispatchers.IO) {
        val now=URLEncoder.encode(Instant.now().toString(),"UTF-8")
        val rows=JSONArray(get("events?select=id,title,edition_label,venue,starts_at,ends_at,summary,history,background_url&status=eq.published&show_on_home=eq.true&campaign_starts_at=lte."+now+"&campaign_ends_at=gte."+now+"&order=campaign_starts_at.asc&limit=5"))
        (0 until rows.length()).map { i -> rows.getJSONObject(i).let { r ->
            CelebrationEvent(r.optString("id"),r.optString("title"),r.optString("edition_label"),r.optString("venue"),r.optString("starts_at"),r.optString("ends_at"),r.optString("summary"),r.optString("history"),r.optString("background_url").takeIf { it.startsWith("http") })
        } }
    }
    suspend fun details(id:String):CelebrationDetails = withContext(Dispatchers.IO) {
        val key=URLEncoder.encode(id,"UTF-8")
        val n=JSONArray(get("event_notices?select=title,body,priority&event_id=eq."+key+"&status=eq.published&order=created_at.desc&limit=20"))
        val p=JSONArray(get("event_programs?select=title,details,starts_at,venue&event_id=eq."+key+"&status=eq.published&order=sort_order.asc&limit=50"))
        val s=JSONArray(get("event_sights?select=name,origin,description,features&event_id=eq."+key+"&status=eq.published&order=sort_order.asc&limit=50"))
        CelebrationDetails(
            (0 until n.length()).map { n.getJSONObject(it).let { r -> CelebrationNotice(r.optString("title"),r.optString("body"),r.optString("priority")) } },
            (0 until p.length()).map { p.getJSONObject(it).let { r -> CelebrationProgram(r.optString("title"),r.optString("details"),r.optString("starts_at").takeIf { it.isNotBlank() },r.optString("venue")) } },
            (0 until s.length()).map { s.getJSONObject(it).let { r -> val a=r.optJSONArray("features")?:JSONArray(); CelebrationSight(r.optString("name"),r.optString("origin"),r.optString("description"),(0 until a.length()).map { a.optString(it) }) } }
        )
    }
}

@Composable internal fun CelebrationHomeCard(event:CelebrationEvent,onClick:()->Unit) {
    Surface(Modifier.fillMaxWidth().padding(horizontal=14.dp,vertical=5.dp).clickable(onClick=onClick),shape=RoundedCornerShape(16.dp),color=Color(0xFF5B1024),border=BorderStroke(1.dp,Color(0xFFD8B65B)),shadowElevation=3.dp) {
        Row(Modifier.background(Brush.linearGradient(listOf(Color(0xFF761A31),Color(0xFF5B1024),Color(0xFF35101D)))).padding(12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
            Text("☾",color=Color(0xFFD8B65B),fontSize=30.sp)
            Column(Modifier.weight(1f)) {
                Text("ആഘോഷ വിശേഷങ്ങൾ",color=Color(0xFFD8B65B),fontSize=10.sp,fontWeight=FontWeight.Bold)
                Text(event.title,color=Color.White,fontSize=14.sp,fontWeight=FontWeight.ExtraBold,maxLines=2,overflow=TextOverflow.Ellipsis)
                Text("പരിപാടികൾ • അറിയിപ്പുകൾ • കാഴ്ചകൾ",color=Color(0xFFFFE9C1),fontSize=10.sp)
            }
            Text("കാണുക ›",color=Color(0xFFD8B65B),fontSize=11.sp,fontWeight=FontWeight.Bold)
        }
    }
}

@Composable internal fun CelebrationDialog(event:CelebrationEvent,onDismiss:()->Unit) {
    var data by remember(event.id) { mutableStateOf<CelebrationDetails?>(null) }
    var failed by remember(event.id) { mutableStateOf(false) }
    LaunchedEffect(event.id) { try { data=CelebrationApi.details(event.id) } catch (_:Exception) { failed=true } }
    val maroon=Color(0xFF5B1024); val gold=Color(0xFFD8B65B)
    Dialog(onDismissRequest=onDismiss,properties=DialogProperties(usePlatformDefaultWidth=false)) {
        Surface(Modifier.fillMaxSize(),color=Color(0xFFFFF8E9),shape=RoundedCornerShape(0.dp)) {
            Column(Modifier.fillMaxSize()) {
                Box(Modifier.fillMaxWidth().height(205.dp).background(Brush.verticalGradient(listOf(Color(0xFF7A1C35),maroon,Color(0xFF310C19))))) {
                    if(event.backgroundUrl!=null) AsyncImage(model=event.backgroundUrl,contentDescription=null,modifier=Modifier.fillMaxSize(),contentScale=androidx.compose.ui.layout.ContentScale.Crop)
                    Column(Modifier.fillMaxSize().padding(14.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center) {
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.End) { IconButton(onClick=onDismiss) { Icon(Icons.Default.Close,"അടയ്ക്കുക",tint=Color.White) } }
                        Text("☾",color=gold,fontSize=32.sp)
                        Text(event.title,color=Color.White,fontSize=21.sp,fontWeight=FontWeight.ExtraBold,textAlign=TextAlign.Center)
                        if(event.edition.isNotBlank()) Text(event.edition,color=gold,fontSize=12.sp,fontWeight=FontWeight.Bold)
                        Text(event.venue,color=Color(0xFFFFE9C1),fontSize=12.sp)
                    }
                }
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(15.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
                    if(event.summary.isNotBlank()) EventInfo("ആഘോഷത്തെക്കുറിച്ച്",event.summary)
                    EventInfo("നേർച്ചാ ദിവസങ്ങൾ",eventDate(event.startsAt)+" – "+eventDate(event.endsAt))
                    if(event.history.isNotBlank()) EventInfo("ചരിത്രം",event.history)
                    when { data==null && !failed -> CircularProgressIndicator(Modifier.align(Alignment.CenterHorizontally),color=maroon); failed -> Text("കൂടുതൽ വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല.",color=maroon); else -> {
                        data!!.notices.forEach { EventInfo(if(it.priority=="urgent") "പ്രധാന അറിയിപ്പ്" else it.title,it.body) }
                        if(data!!.programs.isNotEmpty()) { EventSection("പരിപാടികൾ",Icons.Default.Event,gold); data!!.programs.forEach { EventInfo(it.title,listOf(it.details,it.startsAt?.let(::eventDate).orEmpty(),it.venue).filter { v -> v.isNotBlank() }.joinToString(" • ")) } }
                        if(data!!.sights.isNotEmpty()) { EventSection("കാഴ്ചകൾ",Icons.Default.Groups,gold); data!!.sights.forEach { EventInfo(it.name,listOf(it.origin,it.description,it.features.joinToString(" • ")).filter { v -> v.isNotBlank() }.joinToString("\n")) } }
                        if(data!!.notices.isEmpty() && data!!.programs.isEmpty() && data!!.sights.isEmpty()) Text("അറിയിപ്പുകളും പരിപാടികളും ഉടൻ ചേർക്കുന്നതാണ്.",color=Color(0xFF725A50),fontSize=12.sp)
                    } }
                }
            }
        }
    }
}

@Composable private fun EventSection(title:String,icon:androidx.compose.ui.graphics.vector.ImageVector,accent:Color) {
    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(7.dp)) { Icon(icon,null,tint=Color(0xFF5B1024),modifier=Modifier.size(19.dp)); Text(title,color=Color(0xFF5B1024),fontSize=15.sp,fontWeight=FontWeight.ExtraBold); Spacer(Modifier.weight(1f)); Box(Modifier.width(40.dp).height(2.dp).background(accent)) }
}
@Composable private fun EventInfo(title:String,body:String) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color.White).padding(12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)) { Text(title,color=Color(0xFF5B1024),fontSize=13.sp,fontWeight=FontWeight.Bold); Text(body,color=Color(0xFF382A2B),fontSize=12.sp,lineHeight=18.sp) }
}
private fun eventDate(raw:String):String = runCatching { Instant.parse(raw).atZone(ZoneId.of("Asia/Kolkata")).format(DateTimeFormatter.ofPattern("d MMM yyyy",Locale("ml","IN"))) }.getOrDefault(raw.take(10))