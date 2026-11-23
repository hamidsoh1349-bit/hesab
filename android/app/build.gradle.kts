plugins { id("com.android.application") }

/* رمزهای امضا دیگر در سورس نوشته نمی‌شوند؛ ترتیب خواندن:
   ۱) متغیر محیطی (KEYSTORE_PASSWORD / KEY_ALIAS / KEY_PASSWORD) — در CI از Secrets
   ۲) فایل محلی android/keystore.properties — هرگز کامیت نمی‌شود (در .gitignore است)
      ساختار فایل:
      KEYSTORE_PASSWORD=رمز
      KEY_ALIAS=hesabdar
      KEY_PASSWORD=رمز
   در نبودِ هر دو، بیلد با پیام روشن متوقف می‌شود */
val keystoreProps = java.util.Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

fun signingSecret(propKey: String, envKey: String): String =
    System.getenv(envKey)
        ?: keystoreProps.getProperty(propKey)?.trim()?.takeIf { it.isNotEmpty() }
        ?: throw GradleException(
            "رمز امضا در دسترس نیست: متغیر محیطی $envKey یا فایل android/keystore.properties (کلید $propKey) را تنظیم کنید — " +
            "این مقادیر به دلایل امنیتی دیگر در مخزن نگه‌داری نمی‌شوند"
        )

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
            // رمزها فقط از env یا keystore.properties محلی خوانده می‌شوند؛ دیگر در سورس نوشته نمی‌شوند
            storePassword = signingSecret("KEYSTORE_PASSWORD", "KEYSTORE_PASSWORD")
            keyAlias = System.getenv("KEY_ALIAS")
                ?: keystoreProps.getProperty("KEY_ALIAS")?.trim()?.takeIf { it.isNotEmpty() }
                ?: "hesabdar"   // نام مستعار secret نیست و می‌تواند پیش‌فرض بماند
            keyPassword = signingSecret("KEY_PASSWORD", "KEY_PASSWORD")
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
