import java.io.ByteArrayOutputStream
import kotlin.math.exp
import kotlin.math.sin

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.kapt")
}

if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

// Generate the selected one-second premium notification WAV as an Android raw resource.
val generatePremiumNotificationSound by tasks.registering {
    val outputDir = layout.buildDirectory.dir("generated/premiumNotificationRes/raw")
    outputs.dir(outputDir)
    doLast {
        val dir = outputDir.get().asFile
        dir.mkdirs()
        val sampleRate = 44100
        val sampleCount = sampleRate
        val pcm = ByteArrayOutputStream(sampleCount * 2)
        fun writeShortLE(value: Int) { pcm.write(value and 0xff); pcm.write((value shr 8) and 0xff) }
        for (i in 0 until sampleCount) {
            val t = i.toDouble() / sampleRate
            val fadeIn = minOf(1.0, t / 0.008)
            val fadeOut = minOf(1.0, (1.0 - t) / 0.12)
            val env1 = exp(-t / 0.34)
            val bell1 = sin(2.0 * Math.PI * 659.25 * t) +
                0.34 * sin(2.0 * Math.PI * 659.25 * 2.01 * t + 0.2) +
                0.13 * sin(2.0 * Math.PI * 659.25 * 3.98 * t + 0.5) +
                0.05 * sin(2.0 * Math.PI * 659.25 * 5.4 * t + 0.8)
            val env3 = exp(-t / 0.42)
            val bell3 = sin(2.0 * Math.PI * 329.63 * t) +
                0.34 * sin(2.0 * Math.PI * 329.63 * 2.01 * t + 0.2) +
                0.13 * sin(2.0 * Math.PI * 329.63 * 3.98 * t + 0.5)
            val dt = maxOf(0.0, t - 0.105)
            val env2 = if (t >= 0.105) exp(-dt / 0.31) else 0.0
            val note2 = sin(2.0 * Math.PI * 987.77 * dt) +
                0.28 * sin(2.0 * Math.PI * 1980.0 * dt + 0.25) +
                0.10 * sin(2.0 * Math.PI * 3950.0 * dt + 0.4)
            var value = (0.34 * env1 * bell1 + 0.25 * env2 * note2 + 0.12 * 0.22 * env3 * bell3) * fadeIn * fadeOut
            value /= 1.03
            writeShortLE((value.coerceIn(-1.0, 1.0) * 32767.0).toInt())
        }
        val data = pcm.toByteArray()
        val wav = ByteArrayOutputStream()
        fun ascii(s: String) { wav.write(s.toByteArray(Charsets.US_ASCII)) }
        fun intLE(v: Int) { wav.write(v and 0xff); wav.write((v shr 8) and 0xff); wav.write((v shr 16) and 0xff); wav.write((v shr 24) and 0xff) }
        fun shortLE(v: Int) { wav.write(v and 0xff); wav.write((v shr 8) and 0xff) }
        ascii("RIFF"); intLE(36 + data.size); ascii("WAVE"); ascii("fmt "); intLE(16)
        shortLE(1); shortLE(1); intLE(sampleRate); intLE(sampleRate * 2); shortLE(2); shortLE(16)
        ascii("data"); intLE(data.size); wav.write(data)
        dir.resolve("punnukaran_premium_rich_1s.wav").writeBytes(wav.toByteArray())
    }
}

android {
    val stableKeystorePath = System.getenv("ANDROID_KEYSTORE_FILE")
        ?: error("Stable Android signing keystore is required. Configure GitHub Actions secrets first.")
    signingConfigs {
        create("stable") {
            storeFile = file(stableKeystorePath)
            storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                ?: error("ANDROID_KEYSTORE_PASSWORD secret is missing.")
            keyAlias = System.getenv("ANDROID_KEY_ALIAS")
                ?: error("ANDROID_KEY_ALIAS secret is missing.")
            keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
                ?: error("ANDROID_KEY_PASSWORD secret is missing.")
        }
    }
    sourceSets.getByName("main").res.srcDir(layout.buildDirectory.dir("generated/premiumNotificationRes"))
    namespace = "cv.punnukaran.app24x7"
    compileSdk = 36
    defaultConfig {
        applicationId = "cv.punnukaran.app24x7"
        minSdk = 26
        targetSdk = 36
        versionCode = 350
        versionName = "1.0.0"
        buildConfigField("String", "CI_BUILD_NUMBER", "\"${System.getenv("CI_BUILD_NUMBER") ?: "0"}\"")
    }
    buildFeatures { compose = true; buildConfig = true }
    buildTypes {
        getByName("debug") {
            signingConfig = signingConfigs.getByName("stable")
        }
        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            signingConfig = signingConfigs.getByName("stable")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
tasks.named("preBuild").configure { dependsOn(generatePremiumNotificationSound) }
kapt { correctErrorTypes = true }
dependencies {
    testImplementation("junit:junit:4.13.2")
    val composeBom = platform("androidx.compose:compose-bom:2025.10.00")
    implementation(composeBom)
    androidTestImplementation(composeBom)
    implementation("androidx.activity:activity-compose:1.11.0")
    // Activity Result APIs in ComponentActivity require Fragment 1.3.0+ at lint time.
    implementation("androidx.fragment:fragment-ktx:1.8.8")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.9.4")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("io.coil-kt:coil-svg:2.7.0")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.room:room-runtime:2.7.2")
    implementation("androidx.room:room-ktx:2.7.2")
    kapt("androidx.room:room-compiler:2.7.2")
    implementation("androidx.work:work-runtime-ktx:2.10.2")
    implementation("io.github.jan-tennert.supabase:realtime-kt:3.2.6")
    implementation("io.ktor:ktor-client-android:3.1.3")
    implementation("com.google.firebase:firebase-messaging:24.1.2")
    implementation("com.google.android.play:app-update-ktx:2.1.0")
    implementation("com.google.android.play:review-ktx:2.0.2")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
