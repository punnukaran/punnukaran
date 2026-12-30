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
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.security.MessageDigest

internal data class CelebrationEvent(val id:String,val title:String,val edition:String,val venue:String,val startsAt:String,val endsAt:String,val summary:String,val history:String,val backgroundUrl:String?,val themePrimary:String,val themeAccent:String,val themeSurface:String)
internal data class CelebrationNotice(val title:String,val body:String,val priority:String)
internal data class CelebrationProgram(val title:String,val details:String,val startsAt:String?,val venue:String)
internal data class CelebrationSight(val name:String,val origin:String,val description:String,val features:List<String>)
internal data class CelebrationPoll(val id:String,val question:String,val options:List<String>,val startsAt:String,val endsAt:String,val status:String,val resultsVisible:Boolean)
internal data class CelebrationPollResult(val optionIndex:Int,val votesCount:Long)
internal data class CelebrationDetails(val notices:List<CelebrationNotice>,val programs:List<CelebrationProgram>,val sights:List<CelebrationSight>,val polls:List<CelebrationPoll>)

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
    private suspend fun post(path:String,payload:JSONObject):String = withContext(Dispatchers.IO) {
        val c=URL(BASE+"/rest/v1/"+path).openConnection() as HttpURLConnection
        try {
            c.requestMethod="POST"; c.doOutput=true; c.connectTimeout=10000; c.readTimeout=14000
            c.setRequestProperty("apikey",API_KEY); c.setRequestProperty("Authorization","Bearer "+API_KEY)
            c.setRequestProperty("Content-Type","application/json"); c.setRequestProperty("Accept","application/json")
            c.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val code=c.responseCode; val stream=if(code in 200..299)c.inputStream else c.errorStream
            val body=stream.bufferedReader().use { it.readText() }
            if(code !in 200..299) throw ApiHttpException(code,"വോട്ട് രേഖപ്പെടുത്താനായില്ല")
            body
        } finally { c.disconnect() }
    }
    private fun deviceHash(deviceId:String):String = MessageDigest.getInstance("SHA-256")
        .digest(deviceId.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it.toInt() and 0xff) }
    suspend fun castVote(pollId:String,optionIndex:Int,deviceId:String):JSONObject =
        JSONObject(post("rpc/cast_event_poll_vote",JSONObject().put("p_poll_id",pollId).put("p_option_index",optionIndex).put("p_voter_hash",deviceHash(deviceId))))
    suspend fun pollResults(pollId:String):List<CelebrationPollResult> = withContext(Dispatchers.IO) {
        val rows=JSONArray(post("rpc/get_event_poll_results",JSONObject().put("p_poll_id",pollId)))
        (0 until rows.length()).map { i -> rows.getJSONObject(i).let { CelebrationPollResult(it.optInt("option_index"),it.optLong("votes_count")) } }
    }
    suspend fun activeEvents():List<CelebrationEvent> = withContext(Dispatchers.IO) {
        val now=URLEncoder.encode(Instant.now().toString(),"UTF-8")
        val rows=JSONArray(get("events?select=id,title,edition_label,venue,starts_at,ends_at,summary,history,background_url,theme&status=eq.published&show_on_home=eq.true&campaign_starts_at=lte."+now+"&campaign_ends_at=gte."+now+"&order=campaign_starts_at.asc&limit=5"))
        (0 until rows.length()).map { i -> rows.getJSONObject(i).let { r ->
            val t=r.optJSONObject("theme")?:JSONObject(); CelebrationEvent(r.optString("id"),r.optString("title"),r.optString("edition_label"),r.optString("venue"),r.optString("starts_at"),r.optString("ends_at"),r.optString("summary"),r.optString("history"),r.optString("background_url").takeIf { it.startsWith("http") },t.optString("primary","#5b1024"),t.optString("accent","#d8b65b"),t.optString("surface","#fff8e9"))
        } }
    }
    suspend fun details(id:String):CelebrationDetails = withContext(Dispatchers.IO) {
        val key=URLEncoder.encode(id,"UTF-8")
        val n=JSONArray(get("event_notices?select=title,body,priority&event_id=eq."+key+"&status=eq.published&order=created_at.desc&limit=20"))
        val p=JSONArray(get("event_programs?select=title,details,starts_at,venue&event_id=eq."+key+"&status=eq.published&order=sort_order.asc&limit=50"))
        val s=JSONArray(get("event_sights?select=name,origin,description,features&event_id=eq."+key+"&status=eq.published&order=sort_order.asc&limit=50"))
        val now=URLEncoder.encode(Instant.now().toString(),"UTF-8")
        val pollQuery="event_polls?select=id,question,options,starts_at,ends_at,status,results_visible&event_id=eq."+key+"&starts_at=lte."+now+"&order=created_at.desc&limit=20"
        val activePolls=JSONArray(get(pollQuery+"&status=eq.published&ends_at=gt."+now))
        val endedPolls=JSONArray(get(pollQuery+"&status=in.(published,closed)&ends_at=lte."+now+"&results_visible=eq.true"))
        val pollRows=(0 until activePolls.length()).map { activePolls.getJSONObject(it) } +
            (0 until endedPolls.length()).map { endedPolls.getJSONObject(it) }
        CelebrationDetails(
            (0 until n.length()).map { n.getJSONObject(it).let { r -> CelebrationNotice(r.optString("title"),r.optString("body"),r.optString("priority")) } },
            (0 until p.length()).map { p.getJSONObject(it).let { r -> CelebrationProgram(r.optString("title"),r.optString("details"),r.optString("starts_at").takeIf { it.isNotBlank() },r.optString("venue")) } },
            (0 until s.length()).map { s.getJSONObject(it).let { r -> val a=r.optJSONArray("features")?:JSONArray(); CelebrationSight(r.optString("name"),r.optString("origin"),r.optString("description"),(0 until a.length()).map { a.optString(it) }) } },
            pollRows.map { r -> val a=r.optJSONArray("options")?:JSONArray(); CelebrationPoll(r.optString("id"),r.optString("question"),(0 until a.length()).map { a.optString(it) },r.optString("starts_at"),r.optString("ends_at"),r.optString("status"),r.optBoolean("results_visible",true)) }
        )
    }
}

@Composable internal fun CelebrationHomeCard(event:CelebrationEvent,onClick:()->Unit) {
    val primary=parseThemeColor(event.themePrimary,Color(0xFF5B1024)); val gold=parseThemeColor(event.themeAccent,Color(0xFFD8B65B))
    Surface(Modifier.fillMaxWidth().padding(horizontal=14.dp,vertical=5.dp).clickable(onClick=onClick),shape=RoundedCornerShape(16.dp),color=primary,border=BorderStroke(1.dp,gold),shadowElevation=3.dp) {
        Row(Modifier.background(Brush.linearGradient(listOf(primary,shade(primary,0.78f),shade(primary,0.56f)))).padding(12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)) {
            Text("☾",color=gold,fontSize=30.sp)
            Column(Modifier.weight(1f)) {
                Text("ആഘോഷ വിശേഷങ്ങൾ",color=gold,fontSize=10.sp,fontWeight=FontWeight.Bold)
                Text(listOf(event.edition,event.title,event.startsAt.take(4)).filter { it.isNotBlank() }.joinToString(" "),color=Color.White,fontSize=14.sp,fontWeight=FontWeight.ExtraBold,maxLines=2,overflow=TextOverflow.Ellipsis)
                Text("പരിപാടികൾ • അറിയിപ്പുകൾ • കാഴ്ചകൾ",color=Color(0xFFFFF0CC),fontSize=10.sp)
            }
            Text("കാണുക ›",color=gold,fontSize=11.sp,fontWeight=FontWeight.Bold)
        }
    }
}

@Composable internal fun CelebrationDialog(event:CelebrationEvent,deviceId:String,onDismiss:()->Unit) {
    var data by remember(event.id) { mutableStateOf<CelebrationDetails?>(null) }
    var failed by remember(event.id) { mutableStateOf(false) }
    LaunchedEffect(event.id) { try { data=CelebrationApi.details(event.id) } catch (_:Exception) { failed=true } }
    val maroon=parseThemeColor(event.themePrimary,Color(0xFF075C3B)); val gold=parseThemeColor(event.themeAccent,Color(0xFFD8B45A)); val surface=parseThemeColor(event.themeSurface,Color(0xFFFFF8E9))
    Dialog(onDismissRequest=onDismiss,properties=DialogProperties(usePlatformDefaultWidth=false)) {
        Surface(Modifier.fillMaxSize(),color=surface,shape=RoundedCornerShape(0.dp)) {
            Column(Modifier.fillMaxSize()) {
                Box(Modifier.fillMaxWidth().height(205.dp).background(Brush.verticalGradient(listOf(maroon,shade(maroon,0.78f),shade(maroon,0.56f))))) {
                    if(event.backgroundUrl!=null) AsyncImage(model=event.backgroundUrl,contentDescription=null,modifier=Modifier.fillMaxSize(),contentScale=androidx.compose.ui.layout.ContentScale.Crop)
                    Column(Modifier.fillMaxSize().padding(14.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center) {
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.End) { IconButton(onClick=onDismiss) { Icon(Icons.Default.Close,"അടയ്ക്കുക",tint=Color.White) } }
                        Text("☾",color=gold,fontSize=32.sp)
                        Text(listOf(event.edition,event.title,event.startsAt.take(4)).filter { it.isNotBlank() }.joinToString(" "),color=Color.White,fontSize=21.sp,fontWeight=FontWeight.ExtraBold,textAlign=TextAlign.Center)
                        Text(event.venue,color=Color(0xFFFFE9C1),fontSize=12.sp)
                    }
                }
                Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(15.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
                    if(event.summary.isNotBlank()) EventInfo("ആഘോഷത്തെക്കുറിച്ച്",event.summary,maroon)
                    EventInfo("നേർച്ചാ ദിവസങ്ങൾ",eventDate(event.startsAt)+" – "+eventDate(event.endsAt),maroon)
                    if(event.history.isNotBlank()) EventInfo("ചരിത്രം",event.history,maroon)
                    when { data==null && !failed -> CircularProgressIndicator(Modifier.align(Alignment.CenterHorizontally),color=maroon); failed -> Text("കൂടുതൽ വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല.",color=maroon); else -> {
                        data!!.notices.forEach { EventInfo(if(it.priority=="urgent") "പ്രധാന അറിയിപ്പ്" else it.title,it.body,maroon) }
                        if(data!!.programs.isNotEmpty()) { EventSection("പരിപാടികൾ",Icons.Default.Event,gold,maroon); data!!.programs.forEach { EventInfo(it.title,listOf(it.details,it.startsAt?.let(::eventDate).orEmpty(),it.venue).filter { v -> v.isNotBlank() }.joinToString(" • "),maroon) } }
                        if(data!!.sights.isNotEmpty()) { EventSection("കാഴ്ചകൾ",Icons.Default.Groups,gold,maroon); data!!.sights.forEach { EventInfo(it.name,listOf(it.origin,it.description,it.features.joinToString(" • ")).filter { v -> v.isNotBlank() }.joinToString("\n"),maroon) } }
                        if(data!!.polls.isNotEmpty()) { EventSection("ആഘോഷ Poll",Icons.Default.Event,gold,maroon); data!!.polls.forEach { EventPollCard(it,deviceId,maroon,gold) } }
                        if(data!!.notices.isEmpty() && data!!.programs.isEmpty() && data!!.sights.isEmpty() && data!!.polls.isEmpty()) Text("അറിയിപ്പുകളും പരിപാടികളും ഉടൻ ചേർക്കുന്നതാണ്.",color=Color(0xFF725A50),fontSize=12.sp)
                    } }
                }
            }
        }
    }
}


@Composable private fun EventPollCard(poll:CelebrationPoll,deviceId:String,primary:Color,accent:Color) {
    var selected by remember(poll.id) { mutableStateOf<Int?>(null) }
    var message by remember(poll.id) { mutableStateOf("") }
    var busy by remember(poll.id) { mutableStateOf(false) }
    var results by remember(poll.id) { mutableStateOf<List<CelebrationPollResult>?>(null) }
    val scope=rememberCoroutineScope()
    val ended=runCatching { Instant.parse(poll.endsAt).isBefore(Instant.now()) || poll.status=="closed" }.getOrDefault(poll.status=="closed")
    LaunchedEffect(poll.id) { if(ended && poll.resultsVisible) runCatching { results=CelebrationApi.pollResults(poll.id) } }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color.White).padding(12.dp),verticalArrangement=Arrangement.spacedBy(7.dp)) {
        Text(poll.question,color=primary,fontSize=14.sp,fontWeight=FontWeight.Bold)
        if(!ended) {
            poll.options.forEachIndexed { index,option ->
                Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).clickable(enabled=!busy) { selected=index }.padding(vertical=3.dp),verticalAlignment=Alignment.CenterVertically) {
                    RadioButton(selected=selected==index,onClick={selected=index},enabled=!busy)
                    Text(option,color=Color(0xFF382A2B),fontSize=12.sp)
                }
            }
            Button(onClick={
                val choice=selected ?: return@Button
                busy=true
                scope.launch {
                    try {
                        val response=CelebrationApi.castVote(poll.id,choice,deviceId)
                        message=if(response.optBoolean("success")) "നിങ്ങളുടെ വോട്ട് രേഖപ്പെടുത്തി." else when(response.optString("reason")) {
                            "already_voted" -> "ഈ ഉപകരണത്തിൽ നിന്ന് ഇതിനകം വോട്ട് രേഖപ്പെടുത്തിയിട്ടുണ്ട്."
                            "poll_closed" -> "വോട്ടിംഗ് അവസാനിച്ചു."
                            else -> "വോട്ട് രേഖപ്പെടുത്താനായില്ല. വീണ്ടും ശ്രമിക്കുക."
                        }
                        if(response.optBoolean("success")) selected=null
                    } catch (_:Exception) { message="ഇപ്പോൾ വോട്ട് രേഖപ്പെടുത്താനായില്ല. ഇന്റർനെറ്റ് പരിശോധിക്കുക." }
                    finally { busy=false }
                }
            },enabled=selected!=null && !busy,modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=primary)) {
                if(busy) CircularProgressIndicator(Modifier.size(16.dp),strokeWidth=2.dp,color=Color.White) else Text("വോട്ട് രേഖപ്പെടുത്തുക")
            }
            Text("പങ്കെടുക്കുന്നത് ഐച്ഛികമാണ്. ഡിവൈസ് ഡാറ്റ മാറ്റിയാൽ ഒരു വോട്ട് നിയന്ത്രണം മറികടക്കാം.",color=Color(0xFF725A50),fontSize=10.sp)
        } else {
            Text("വോട്ടിംഗ് അവസാനിച്ചു",color=Color(0xFF725A50),fontSize=11.sp,fontWeight=FontWeight.Bold)
            if(poll.resultsVisible && results!=null) {
                val total=results!!.sumOf { it.votesCount }.coerceAtLeast(1L)
                poll.options.forEachIndexed { index,option ->
                    val count=results!!.firstOrNull { it.optionIndex==index }?.votesCount ?: 0L
                    val fraction=count.toFloat()/total.toFloat()
                    Column(verticalArrangement=Arrangement.spacedBy(3.dp)) {
                        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.SpaceBetween) {
                            Text(option,color=Color(0xFF382A2B),fontSize=11.sp)
                            Text(count.toString()+" · "+(fraction*100).toInt()+"%",color=primary,fontSize=11.sp,fontWeight=FontWeight.Bold)
                        }
                        Box(Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(8.dp)).background(Color(0xFFE8E0D2))) {
                            Box(Modifier.fillMaxWidth(fraction).height(7.dp).background(accent))
                        }
                    }
                }
            } else if(poll.resultsVisible) Text("ഫലങ്ങൾ ലഭ്യമല്ല.",color=Color(0xFF725A50),fontSize=11.sp)
        }
        if(message.isNotBlank()) Text(message,color=primary,fontSize=11.sp,fontWeight=FontWeight.Bold)
    }
}

@Composable private fun EventSection(title:String,icon:androidx.compose.ui.graphics.vector.ImageVector,accent:Color,primary:Color) {
    Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(7.dp)) { Icon(icon,null,tint=primary,modifier=Modifier.size(19.dp)); Text(title,color=primary,fontSize=15.sp,fontWeight=FontWeight.ExtraBold); Spacer(Modifier.weight(1f)); Box(Modifier.width(40.dp).height(2.dp).background(accent)) }
}
@Composable private fun EventInfo(title:String,body:String,primary:Color) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color.White).padding(12.dp),verticalArrangement=Arrangement.spacedBy(4.dp)) { Text(title,color=primary,fontSize=13.sp,fontWeight=FontWeight.Bold); Text(body,color=Color(0xFF382A2B),fontSize=12.sp,lineHeight=18.sp) }
}
private fun parseThemeColor(value:String,fallback:Color):Color = runCatching { Color(android.graphics.Color.parseColor(value)) }.getOrDefault(fallback)
private fun shade(color:Color,factor:Float):Color = Color(color.red*factor,color.green*factor,color.blue*factor,color.alpha)
private fun eventDate(raw:String):String = runCatching { Instant.parse(raw).atZone(ZoneId.of("Asia/Kolkata")).format(DateTimeFormatter.ofPattern("d MMM yyyy",Locale("ml","IN"))) }.getOrDefault(raw.take(10))