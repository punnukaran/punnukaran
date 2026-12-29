package cv.punnukaran.app24x7

import android.content.Context
import java.util.UUID
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Message
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.HowToVote
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.repeatOnLifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val PollNavy = Color(0xFF0A1F44)
private val PollNavy2 = Color(0xFF12305E)
private val PollGold = Color(0xFFF2C96B)
private val PollCream = Color(0xFFFBF6EC)
private val PollPaper = Color(0xFFFFFDF8)
private val PollInk = Color(0xFF1B2638)
private val PollMuted = Color(0xFF687487)
private val PollLine = Color(0xFFD8C58E)

internal data class PollSummary(
    val id: String,
    val question: String,
    val options: List<String>,
    val startsAt: String,
    val endsAt: String,
    val commentsEnabled: Boolean
)
internal data class PollResult(val optionIndex: Int, val votes: Int)
internal data class PollComment(
    val id: String,
    val name: String,
    val place: String,
    val body: String,
    val createdAt: String
)

internal object PollDeviceIdentity {
    fun id(context: Context): String {
        val prefs = context.getSharedPreferences("punnukaran_poll_identity", Context.MODE_PRIVATE)
        val existing = prefs.getString("device_id", null)
        if (!existing.isNullOrBlank()) return existing
        val created = UUID.randomUUID().toString()
        prefs.edit().putString("device_id", created).apply()
        return created
    }
    fun profile(context: Context): Pair<String, String> {
        val p = context.getSharedPreferences("punnukaran_poll_identity", Context.MODE_PRIVATE)
        return (p.getString("display_name", "") ?: "") to (p.getString("display_place", "") ?: "")
    }
    fun saveProfile(context: Context, name: String, place: String) {
        context.getSharedPreferences("punnukaran_poll_identity", Context.MODE_PRIVATE)
            .edit().putString("display_name", name.trim()).putString("display_place", place.trim()).apply()
    }
}

@Composable
internal fun PollEntryChip(onClick: () -> Unit) {
    Surface(
        modifier = Modifier.clickable(onClick = onClick),
        color = PollNavy,
        shape = RoundedCornerShape(24.dp),
        border = BorderStroke(1.dp, PollGold),
        shadowElevation = 4.dp
    ) {
        Row(
            Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Icon(Icons.Default.HowToVote, contentDescription = null, tint = PollGold, modifier = Modifier.size(15.dp))
            Text("ഇന്നത്തെ Poll", color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            Box(Modifier.size(6.dp).clip(RoundedCornerShape(50)).background(Color(0xFF69C58A)))
        }
    }
}

@Composable
internal fun PollDialog(
    poll: PollSummary,
    deviceId: String,
    onDismiss: () -> Unit
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    var selected by remember(poll.id) { mutableIntStateOf(-1) }
    var voted by remember(poll.id) { mutableStateOf(false) }
    var results by remember(poll.id) { mutableStateOf(emptyList<PollResult>()) }
    var comments by remember(poll.id) { mutableStateOf(emptyList<PollComment>()) }
    var loading by remember(poll.id) { mutableStateOf(true) }
    var submitting by remember { mutableStateOf(false) }
    var commentSending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var name by remember { mutableStateOf(PollDeviceIdentity.profile(context).first) }
    var place by remember { mutableStateOf(PollDeviceIdentity.profile(context).second) }
    var commentText by remember { mutableStateOf("") }

    suspend fun refreshResults() {
        val fresh = Api.dailyPollResults(poll.id, deviceId)
        results = fresh
        voted = fresh.isNotEmpty()
    }
    suspend fun refreshComments() {
        if (poll.commentsEnabled) comments = Api.dailyPollComments(poll.id)
    }
    LaunchedEffect(poll.id) {
        loading = true
        try {
            refreshResults()
            refreshComments()
        } catch (e: Exception) {
            error = "വിവരങ്ങൾ ഇപ്പോൾ ലഭ്യമല്ല. വീണ്ടും ശ്രമിക്കൂ."
        } finally {
            loading = false
        }
    }
    LaunchedEffect(poll.id, voted, lifecycleOwner) {
        if (!voted) return@LaunchedEffect
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                delay(15000)
                try { refreshResults() } catch (_: Exception) { }
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = true)
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(.94f).widthIn(max = 560.dp).heightIn(min = 240.dp, max = 760.dp),
            color = PollCream,
            shape = RoundedCornerShape(26.dp),
            border = BorderStroke(1.2.dp, PollGold),
            shadowElevation = 20.dp
        ) {
            Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState())) {
                Box(
                    Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(PollNavy, PollNavy2))).padding(horizontal = 18.dp, vertical = 16.dp)
                ) {
                    Column(Modifier.fillMaxWidth().padding(end = 34.dp), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                            Icon(Icons.Default.EmojiEvents, null, tint = PollGold, modifier = Modifier.size(18.dp))
                            Text("PUNNUKARAN POLL", color = PollGold, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 1.sp)
                            Spacer(Modifier.weight(1f))
                            Surface(color = Color(0xFF245B4B), shape = RoundedCornerShape(20.dp)) {
                                Text("LIVE", Modifier.padding(horizontal = 9.dp, vertical = 3.dp), color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        Text(poll.question, color = Color.White, fontSize = 19.sp, lineHeight = 25.sp, fontWeight = FontWeight.ExtraBold)
                        Text("നിങ്ങളുടെ അഭിപ്രായം രേഖപ്പെടുത്തൂ 😄", color = Color(0xFFE8EAF0), fontSize = 11.sp)
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.align(Alignment.TopEnd).size(30.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Close Poll", tint = Color.White)
                    }
                }
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(11.dp)) {
                    if (loading) {
                        LinearProgressIndicator(Modifier.fillMaxWidth(), color = PollGold, trackColor = Color(0xFFE8DFC8))
                        Text("Poll വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു…", color = PollMuted, fontSize = 12.sp)
                    } else if (voted) {
                        Text("നിങ്ങളുടെ വോട്ട് രേഖപ്പെടുത്തി ✓", color = Color(0xFF246B4B), fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        val total = results.sumOf { it.votes }
                        poll.options.forEachIndexed { index, option ->
                            val count = results.firstOrNull { it.optionIndex == index }?.votes ?: 0
                            val percent = if (total > 0) count.toFloat() / total else 0f
                            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(option, Modifier.weight(1f), color = PollNavy, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                    Text("${(percent * 100).toInt()}%  ·  $count", color = PollNavy, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                                }
                                LinearProgressIndicator(
                                    progress = { percent },
                                    modifier = Modifier.fillMaxWidth().height(9.dp).clip(RoundedCornerShape(8.dp)),
                                    color = PollGold,
                                    trackColor = Color(0xFFE4DDCD)
                                )
                            }
                        }
                        Text("ആകെ $total വോട്ടുകൾ · ഫലം തത്സമയം പുതുക്കുന്നു", color = PollMuted, fontSize = 10.sp)
                    } else {
                        Text("ഒരു ഓപ്ഷൻ തിരഞ്ഞെടുക്കൂ", color = PollNavy, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        poll.options.forEachIndexed { index, option ->
                            val chosen = selected == index
                            Surface(
                                modifier = Modifier.fillMaxWidth().clickable { selected = index },
                                color = if (chosen) Color(0xFFFFF4D8) else PollPaper,
                                shape = RoundedCornerShape(13.dp),
                                border = BorderStroke(if (chosen) 1.5.dp else 1.dp, if (chosen) PollGold else PollLine)
                            ) {
                                Row(Modifier.padding(horizontal = 12.dp, vertical = 11.dp), verticalAlignment = Alignment.CenterVertically) {
                                    RadioButton(selected = chosen, onClick = { selected = index }, colors = RadioButtonDefaults.colors(selectedColor = PollNavy, unselectedColor = PollMuted))
                                    Spacer(Modifier.width(5.dp))
                                    Text(option, color = PollNavy, fontSize = 13.sp, fontWeight = if (chosen) FontWeight.Bold else FontWeight.Medium)
                                }
                            }
                        }
                        Button(
                            onClick = {
                                if (selected >= 0 && !submitting) scope.launch {
                                    submitting = true; error = null
                                    try {
                                        val accepted = Api.castDailyPollVote(poll.id, selected, deviceId)
                                        if (!accepted) error = "ഈ ഡിവൈസിൽ നിന്ന് ഇതിനകം വോട്ട് ചെയ്തിട്ടുണ്ട്."
                                        refreshResults()
                                    } catch (e: Exception) {
                                        error = e.message?.take(120) ?: "വോട്ട് രേഖപ്പെടുത്താനായില്ല."
                                    } finally { submitting = false }
                                }
                            },
                            enabled = selected >= 0 && !submitting,
                            modifier = Modifier.fillMaxWidth().height(48.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = PollNavy, contentColor = Color.White, disabledContainerColor = PollNavy.copy(alpha = .35f)),
                            shape = RoundedCornerShape(13.dp)
                        ) {
                            if (submitting) CircularProgressIndicator(Modifier.size(18.dp), color = PollGold, strokeWidth = 2.dp)
                            else { Icon(Icons.Default.HowToVote, null, tint = PollGold); Spacer(Modifier.width(8.dp)); Text("വോട്ട് ചെയ്യുക", fontWeight = FontWeight.Bold) }
                        }
                        Text("വോട്ട് ചെയ്യാതെ Close ചെയ്ത് ആപ്പ് തുടരാം.", color = PollMuted, fontSize = 10.sp)
                    }
                    error?.let { Text(it, color = Color(0xFF9A352B), fontSize = 11.sp) }
                    if (poll.commentsEnabled) {
                        HorizontalDivider(color = PollLine)
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                            Icon(Icons.Default.Message, null, tint = PollNavy, modifier = Modifier.size(17.dp))
                            Text("നാട്ടുകാരുടെ അഭിപ്രായങ്ങൾ", color = PollNavy, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Spacer(Modifier.weight(1f))
                            Text("${comments.size}", color = PollMuted, fontSize = 10.sp)
                        }
                        comments.take(12).forEach { item ->
                            Column(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text("${item.name}  ·  ${item.place}", color = PollNavy, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                                Text(item.body, color = PollInk, fontSize = 12.sp, lineHeight = 17.sp)
                            }
                            HorizontalDivider(color = Color(0xFFE9E0D0))
                        }
                        OutlinedTextField(name, { name = it.take(60) }, Modifier.fillMaxWidth(), label = { Text("പേര്") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                        OutlinedTextField(place, { place = it.take(100) }, Modifier.fillMaxWidth(), label = { Text("സ്ഥലം / പഞ്ചായത്ത്") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                        OutlinedTextField(commentText, { commentText = it.take(800) }, Modifier.fillMaxWidth(), label = { Text("നിങ്ങളുടെ അഭിപ്രായം") }, minLines = 2, maxLines = 4, shape = RoundedCornerShape(12.dp))
                        Button(
                            onClick = {
                                if (!commentSending) scope.launch {
                                    commentSending = true; error = null
                                    try {
                                        PollDeviceIdentity.saveProfile(context, name, place)
                                        Api.addDailyPollComment(poll.id, name, place, commentText, deviceId)
                                        commentText = ""
                                        refreshComments()
                                    } catch (e: Exception) {
                                        error = e.message?.take(140) ?: "കമന്റ് അയയ്ക്കാനായില്ല."
                                    } finally { commentSending = false }
                                }
                            },
                            enabled = name.trim().length >= 2 && place.trim().length >= 2 && commentText.trim().length >= 2 && !commentSending,
                            modifier = Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.buttonColors(containerColor = PollNavy2, contentColor = Color.White),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(Icons.Default.Send, null, tint = PollGold, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(7.dp))
                            Text(if (commentSending) "അയക്കുന്നു…" else "കമന്റ് അയക്കുക")
                        }
                    }
                    TextButton(onClick = onDismiss, modifier = Modifier.align(Alignment.End)) { Text("Close", color = PollNavy) }
                }
            }
        }
    }
}

internal object PendingPollNavigation {
    private val requested = kotlinx.coroutines.flow.MutableStateFlow<String?>(null)
    val pollId: kotlinx.coroutines.flow.StateFlow<String?> = requested
    fun request(id: String) { if (id.isNotBlank()) requested.value = id }
    fun clear() { requested.value = null }
}
