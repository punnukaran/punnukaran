package cv.punnukaran.app24x7

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Maroon = Color(0xFF4A1028)
private val Gold = Color(0xFFD8B65B)
private val Navy = Color(0xFF172A46)
private val Paper = Color(0xFFFFFBF7)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.rgb(74, 16, 40)
        window.navigationBarColor = android.graphics.Color.rgb(74, 16, 40)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(
                primary = Gold,
                background = Maroon,
                surface = Maroon,
                onPrimary = Maroon,
                onBackground = Color.White,
                onSurface = Color.White
            )) {
                PunnukaranHome()
            }
        }
    }
}

@Composable
private fun PunnukaranHome() {
    Surface(modifier = Modifier.fillMaxSize(), color = Maroon) {
        Column(
            modifier = Modifier.fillMaxSize().padding(horizontal = 20.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            Text(
                text = "PUNNUKARAN 24x7",
                color = Color.White,
                fontSize = 23.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.sp
            )
            Text(
                text = "നമ്മുടെ നാട്ടിലെ വിവരങ്ങൾ എല്ലാം ഇനി ഒരിടത്ത്",
                color = Color.White,
                fontSize = 18.sp,
                lineHeight = 27.sp,
                fontWeight = FontWeight.SemiBold
            )
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = Navy)
            ) {
                Column(Modifier.padding(18.dp)) {
                    Text("Punnukaran 24x7", color = Gold, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "പുതിയ Native Android ആപ്പിന്റെ തുടക്ക പതിപ്പ്",
                        color = Color.White,
                        fontSize = 14.sp
                    )
                }
            }
            Text("പ്രധാന വിഭാഗങ്ങൾ", color = Gold, fontWeight = FontWeight.Bold, fontSize = 17.sp)
            NativeFeatureCard("കാറ്റഗറികൾ", "നാട്ടിലെ കടകൾ, സ്ഥാപനങ്ങൾ, സേവനങ്ങൾ")
            NativeFeatureCard("ബ്ലഡ് ബാങ്ക്", "രക്തദാതാക്കളെ കണ്ടെത്താനും രജിസ്റ്റർ ചെയ്യാനും")
            NativeFeatureCard("അടിയന്തര സഹായം", "പ്രധാനപ്പെട്ട സഹായ വിവരങ്ങൾ")
            Spacer(Modifier.weight(1f))
            Row(
                modifier = Modifier.fillMaxWidth().background(Navy, RoundedCornerShape(14.dp)).padding(14.dp),
                horizontalArrangement = Arrangement.SpaceAround,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("⌂  Home", color = Color.White, fontWeight = FontWeight.SemiBold)
                Text("⌕  തിരയുക", color = Color.White)
                Text("＋  വിവരം നൽകുക", color = Color.White)
            }
        }
    }
}

@Composable
private fun NativeFeatureCard(title: String, subtitle: String) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = Paper)
    ) {
        Column(Modifier.padding(16.dp)) {
            Text(title, color = Maroon, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            Spacer(Modifier.height(4.dp))
            Text(subtitle, color = Color(0xFF333333), fontSize = 13.sp)
        }
    }
}
