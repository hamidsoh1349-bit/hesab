plugins { id("com.android.application") }

android {
    namespace = "com.hesabdar.shop"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.hesabdar.shop"   // شناسهٔ یکتا — برای مارکت‌ها تغییر ندهید مگر اینکه مالک باشید
        minSdk = 24
        targetSdk = 34
        // در CI (GitHub Actions) از متغیرهای محیطی خوانده می‌شود؛ در build محلی مقدار پیش‌فرض
        versionCode = (System.getenv("VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("VERSION_NAME") ?: "1.0"
    }

    signingConfigs {
        create("release") {
            // در CI: فایل keystore از secret به RUNNER_TEMP منتقل و مسیرش داده می‌شود
            // در build محلی: فایل داخل مخزن (android/app/keystore/) استفاده می‌شود
            val ksPath = System.getenv("KEYSTORE_PATH")
                ?: File("keystore/hesabdar-release.jks").absolutePath
            storeFile = File(ksPath)
            storePassword = System.getenv("KEYSTORE_PASSWORD") ?: "Hesabdar-Shop-2026-Key!"
            keyAlias = System.getenv("KEY_ALIAS") ?: "hesabdar"
            keyPassword = System.getenv("KEY_PASSWORD") ?: "Hesabdar-Shop-2026-Key!"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // FileProvider برای باز کردن برگه‌های PDF چاپ در نسخهٔ نصبی
    implementation("androidx.core:core:1.13.1")
}
