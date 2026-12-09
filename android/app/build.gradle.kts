plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

// The web app's version: the Android app ships the same feature level, so it
// carries the same version name (see android/PARITY.md).
val webVersion: String = run {
    val pkg = rootDir.resolve("../front/package.json")
    if (pkg.exists()) Regex("\"version\"\\s*:\\s*\"([^\"]+)\"").find(pkg.readText())?.groupValues?.get(1) ?: "0.0.0" else "0.0.0"
}

android {
    namespace = "de.gwdg.chatai"
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }

    defaultConfig {
        applicationId = "de.gwdg.chatai"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = webVersion
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Signed with the debug key so a local release build installs too.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    packaging {
        resources.excludes += setOf("/META-INF/{AL2.0,LGPL2.1}", "/META-INF/versions/9/OSGI-INF/MANIFEST.MF")
    }
}

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.compose.material3)
    implementation(libs.compose.material.icons)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.okhttp)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.androidx.security.crypto)
    implementation(libs.markdown.m3)
    implementation(libs.markdown.code)

    testImplementation(libs.junit)
    testImplementation(libs.okhttp.mockwebserver)
}
