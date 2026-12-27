/*
 * فرم ساده و ملموس انتخاب امکانات سایت (۵ مرحله — ۱۶ سؤال کوتاه)
 * بدون هیچ اشاره به قیمت یا هزینه؛ فقط موارد «پایه» با برچسب ساده مشخص شده‌اند.
 */

window.BRIEF_CONFIG = {
  storageKey: 'web_project_brief_v3',
  schemaVersion: 3,
  // اگر بعداً خواستید پاسخ‌ها مستقیم به ایمیل/فرم‌ساز (مثل Formspree یا Web3Forms) ارسال شوند،
  // آدرس endpoint را اینجا قرار دهید.
  formEndpoint: ''
};

// فقط موارد پایه برچسب می‌گیرند؛ هیچ برچسب قیمت یا هزینه‌ای نمایش داده نمی‌شود.
window.IMPACT_META = {
  base: {
    label: 'پایه',
    className: 'impact-base',
    desc: 'این مورد به‌طور پیش‌فرض در نسخه اصلی سایت قرار دارد.'
  }
};

window.COLOR_PALETTES = [];
window.FONT_CHOICES = [];
window.CORNER_STYLES = [];

window.hasValue = (state, fieldId, target) => {
  const v = state[fieldId];
  if (Array.isArray(v)) return v.includes(target);
  return v === target;
};

// ۵ مرحله کوتاه، ساده و کاملاً ملموس برای کسی که هیچ آشنایی با طراحی سایت ندارد
window.BRIEF_STEPS = [
  // =========================================================================
  // STEP 1: Content & Scale
  // =========================================================================
  {
    id: 'content_scale',
    shortTitle: 'محتوای سایت',
    title: 'چه چیزهایی قرار است داخل سایت باشد؟',
    subtitle: 'هر گزینه‌ای که در ذهن دارید را بزنید. رنگ و ظاهر سایت را بعداً با هم مشخص می‌کنیم.',
    groups: [
      {
        title: 'نوع محتوا و اندازه کار',
        fields: [
          {
            id: 'content_kinds',
            type: 'checkbox',
            label: 'چه چیزهایی می‌خواهید داخل سایت بگذارید؟ (هر چند تا لازم است بزنید)',
            options: [
              { value: 'video_courses', label: 'ویدیو و دوره‌های تصویری', impact: 'base' },
              { value: 'audio_music', label: 'آهنگ، موسیقی آرامش‌بخش یا فایل صوتی' },
              { value: 'books_pdf', label: 'کتاب، کتابچه یا جزوه (مثل فایل PDF)' },
              { value: 'podcasts_blog', label: 'پادکست یا نوشته‌ها و مقالات آموزشی' },
              { value: 'live_webinar', label: 'کلاس یا جلسه آنلاین زنده' },
              { value: 'consultation', label: 'گرفتن وقت مشاوره یک‌به‌یک (تقویم نوبت)' },
              { value: 'physical_products', label: 'فروش وسایل و محصولات فیزیکی (با ارسال پستی)' },
              { value: 'events', label: 'ثبت‌نام کارگاه یا برنامه حضوری' }
            ]
          },
          {
            id: 'video_size_group',
            type: 'radio',
            label: 'ویدیوهای شما روی هم تقریباً چقدر حجم دارند؟',
            help: 'اگر نمی‌دانید راحت گزینه آخر را بزنید. (مثلاً ۱۰ ساعت ویدیوی باکیفیت معمولی حدود ۱۰ تا ۲۵ گیگ است.)',
            showWhen: (s) => window.hasValue(s, 'content_kinds', 'video_courses'),
            options: [
              { value: 'lt50', label: 'کم (زیر ۵۰ گیگابایت)' },
              { value: '50_150', label: 'متوسط (۵۰ تا ۱۵۰ گیگابایت)' },
              { value: '150_300', label: 'زیاد (۱۵۰ تا ۳۰۰ گیگابایت)' },
              { value: 'gt300', label: 'خیلی زیاد (بالای ۳۰۰ گیگابایت)' },
              { value: 'unsure', label: 'الان نمی‌دانم / ویدیوها هنوز آماده نیست' }
            ]
          },
          {
            id: 'audio_features',
            type: 'checkbox',
            label: 'دوست دارید پخش آهنگ‌ها و فایل‌های صوتی چطور باشد؟',
            showWhen: (s) => window.hasValue(s, 'content_kinds', 'audio_music'),
            options: [
              { value: 'miniplayer', label: 'وقتی کاربر بین صفحات می‌رود آهنگ قطع نشود (پخش پایین صفحه)' },
              { value: 'playlists', label: 'کاربر بتواند آهنگ‌های دلخواهش را نشان کند یا لیست بسازد' },
              { value: 'sleep_timer', label: 'زمان‌سنج خواب داشته باشد (مثلاً بعد از ۳۰ دقیقه خودش خاموش شود)' },
              { value: 'sound_mixer', label: 'دو تا صدا هم‌زمان پخش شوند (مثلاً صدای باران روی موسیقی)' },
              { value: 'mp3_download', label: 'کاربر بتواند فایل صوتی را روی گوشی دانلود کند', impact: 'base' }
            ]
          },
          {
            id: 'book_features',
            type: 'checkbox',
            label: 'کتاب‌ها و جزوه‌ها چطور دست مشتری برسند؟',
            showWhen: (s) => window.hasValue(s, 'content_kinds', 'books_pdf'),
            options: [
              { value: 'pdf_download', label: 'فایل را دانلود کند و برای خودش نگه دارد', impact: 'base' },
              { value: 'online_reader', label: 'فقط داخل خود سایت باز کند و بخواند (بدون دانلود)' },
              { value: 'audiobook', label: 'به‌صورت کتاب صوتی فصل‌به‌فصل گوش بدهد' },
              { value: 'pdf_watermark', label: 'اسم یا شماره خریدار روی صفحات نوشته شود تا پخش نکند' }
            ]
          },
          {
            id: 'live_mode',
            type: 'radio',
            label: 'کلاس‌های آنلاین زنده چطور برگزار شوند؟',
            showWhen: (s) => window.hasValue(s, 'content_kinds', 'live_webinar'),
            options: [
              { value: 'external_link', label: 'مشتری روی لینک بزند و برود توی گوگل‌میت / زوم / اسکای‌روم' },
              { value: 'embedded_stream', label: 'پخش زنده دقیقاً داخل خود سایت انجام شود' },
              { value: 'suggest', label: 'نمی‌دانم / خودتان راهنمایی کنید' }
            ]
          },
          {
            id: 'expected_monthly_buyers',
            type: 'radio',
            label: 'حدس می‌زنید ماهی چند نفر از سایت خرید یا استفاده کنند؟',
            help: 'یک حدس تقریبی کاملاً کافی است.',
            options: [
              { value: 'lt50', label: 'کمتر از ۵۰ نفر در ماه' },
              { value: '50_200', label: '۵۰ تا ۲۰۰ نفر در ماه' },
              { value: '200_1000', label: '۲۰۰ تا ۱,۰۰۰ نفر در ماه' },
              { value: 'gt1000', label: 'بیشتر از ۱,۰۰۰ نفر در ماه' },
              { value: 'unsure', label: 'الان دقیق نمی‌دانم' }
            ]
          },
          {
            id: 'domain_extensions',
            type: 'radio',
            label: 'آدرس سایت (اسم اینترنتی سایت) چه پسوندی داشته باشد؟',
            options: [
              { value: 'ir', label: 'فقط ir. (مثل name.ir — مناسب کاربران داخل ایران)' },
              { value: 'both', label: 'هم ir. و هم com. (مثل name.com)' },
              { value: 'already_have', label: 'آدرس سایت را از قبل خریده‌ام' },
              { value: 'suggest', label: 'نمی‌دانم / خودتان پیشنهاد بدهید' }
            ]
          }
        ]
      }
    ]
  },

  // =========================================================================
  // STEP 2: Video Playback & Protection
  // =========================================================================
  {
    id: 'media_security',
    shortTitle: 'پخش و امنیت',
    title: 'نحوه پخش ویدیوها و جلوگیری از کپی',
    subtitle: 'فقط دو سؤال ساده تا بهترین تجربه پخش برای مخاطب‌هایتان مشخص شود.',
    groups: [
      {
        title: 'تجربه تماشا و محافظت از فایل‌ها',
        fields: [
          {
            id: 'video_streaming_mode',
            type: 'radio',
            label: 'ویدیوها چطور برای مخاطب پخش شوند؟',
            options: [
              {
                value: 'simple_mp4',
                label: 'پخش معمولی + امکان دانلود مستقیم',
                desc: 'روی اینترنت خوب عالی پخش می‌شود؛ اگر اینترنت بیننده ضعیف باشد ممکن است کمی مکث کند.'
              },
              {
                value: 'adaptive_vod',
                label: 'پخش خیلی روان مثل یوتیوب و نماوا',
                desc: 'وقتی اینترنت بیننده ضعیف می‌شود، کیفیت خودکار تغییر می‌کند تا ویدیو قطع نشود.'
              },
              {
                value: 'hybrid',
                label: 'هر دو حالت (هم پخش خیلی روان داخل سایت، هم دانلود فایل)'
              },
              {
                value: 'not_applicable',
                label: 'ویدیو ندارم'
              }
            ]
          },
          {
            id: 'protection_level',
            type: 'checkbox',
            label: 'چقدر دوست دارید جلوی کپی شدن یا دست‌به‌دست شدن فایل‌ها گرفته شود؟',
            help: 'می‌توانید چند گزینه را با هم بزنید.',
            options: [
              { value: 'signed_links', label: 'معمولی و راحت: فقط کسانی که خریده‌اند بتوانند فایل را باز کنند', impact: 'base' },
              { value: 'watermark', label: 'اسم یا شماره موبایل خریدار کمرنگ روی ویدیو بیفتد (تا کسی از صفحه فیلم نگیرد)' },
              { value: 'device_limit', label: 'هر کاربر فقط روی ۱ یا ۲ گوشی/کامپیوتر بتواند وارد حسابش شود' },
              { value: 'download_limit', label: 'هر فایل را فقط چند بار مشخص بتوان دانلود کرد' },
              { value: 'drm_advanced', label: 'قفل خیلی قوی که تقریباً نشود ویدیو را دانلود یا ضبط کرد' },
              { value: 'suggest', label: 'نمی‌دانم، خودتان حالت مناسب را بگذارید' }
            ]
          }
        ]
      }
    ]
  },

  // =========================================================================
  // STEP 3: Sections, Sales & Checkout
  // =========================================================================
  {
    id: 'sales_pages',
    shortTitle: 'بخش‌ها و فروش',
    title: 'بخش‌های سایت و روش خرید مشتری‌ها',
    subtitle: 'ساده مشخص کنید مخاطب چه صفحاتی ببیند و چطور بتواند خرید کند.',
    groups: [
      {
        title: 'بخش‌ها و خرید',
        fields: [
          {
            id: 'required_pages',
            type: 'checkbox',
            label: 'غیر از بخش‌های همیشگی سایت، کدام بخش‌های دیگر را لازم دارید؟',
            help: 'بخش‌های اصلی (صفحه اول، لیست و معرفی هر دوره، درباره ما، تماس با ما و قوانین) خودشان روی سایت هستند.',
            options: [
              { value: 'base_only', label: 'همین بخش‌های اصلی برایم کافی است', impact: 'base' },
              { value: 'blog_free', label: 'بخش نوشته، مقاله و مطالب رایگان' },
              { value: 'bundles', label: 'صفحه مخصوص بسته‌های پیشنهادی (چند دوره با هم)' },
              { value: 'vip_pricing', label: 'صفحه معرفی اشتراک ماهانه یا سالانه' },
              { value: 'landing_pages', label: 'صفحه مخصوص تبلیغات اینستاگرام (برای معرفی یک دوره یا کمپین خاص)' },
              { value: 'special_pages', label: 'بخش مخصوص کلاس زنده، مشاوره، رویداد یا فروشگاه وسایل' }
            ]
          },
          {
            id: 'sales_models',
            type: 'checkbox',
            label: 'مشتری‌ها چطور از سایت شما خرید کنند؟',
            help: 'اگر بیشتر از یک روش می‌خواهید، همه را تیک بزنید.',
            options: [
              { value: 'single_buy', label: 'هر دوره، کتاب یا آهنگ را جداگانه بخرند', impact: 'base' },
              { value: 'bundles', label: 'چند مورد را با هم به‌صورت بسته (پکیج) بخرند' },
              { value: 'chapter_buy', label: 'بتوانند فقط یک فصل یا یک فایل را بخرند' },
              { value: 'subscription', label: 'اشتراک ماهانه یا سالانه بخرند و به همه محتواها دسترسی داشته باشند (مثل فیلم‌نت/اسپاتیفای)' },
              { value: 'freemium', label: 'بعضی محتواها رایگان باشد و بعضی‌ها پولی' },
              { value: 'gift', label: 'بتوانند یک دوره یا اشتراک را برای دوستشان هدیه بخرند' }
            ]
          },
          {
            id: 'sales_features',
            type: 'checkbox',
            label: 'موقع خرید و تخفیف دادن، کدام امکانات را دوست دارید داشته باشید؟',
            options: [
              { value: 'cart_coupon', label: 'سبد خرید (خرید چند چیز با هم)، کد تخفیف و تایمر تخفیف', impact: 'base' },
              { value: 'upsell', label: 'موقع خرید یک دوره، چیز مرتبط دیگری را هم پیشنهاد بدهد' },
              { value: 'wallet_loyalty', label: 'کیف پول داخل سایت، اعتبار خرید بعدی یا امتیاز برای مشتری‌ها' },
              { value: 'affiliate', label: 'لینک معرفی دوستان (هر کسی مشتری بیاورد پورسانت یا تخفیف بگیرد)' },
              { value: 'invoice_pdf', label: 'صدور رسید یا فاکتور PDF برای خریدار' }
            ]
          }
        ]
      }
    ]
  },

  // =========================================================================
  // STEP 4: Login, Student Account & Admin Panel
  // =========================================================================
  {
    id: 'user_admin',
    shortTitle: 'ورود و پنل‌ها',
    title: 'ورود کاربران، حساب خریدار و مدیریت سایت',
    subtitle: 'مشخص کنید کاربر چطور وارد شود، بعد از خرید چه چیزهایی ببیند و خودتان چه کارهایی در سایت انجام بدهید.',
    groups: [
      {
        title: 'ورود و پنل‌ها',
        fields: [
          {
            id: 'auth_methods',
            type: 'checkbox',
            label: 'کاربر چطور وارد حساب خودش در سایت شود؟',
            options: [
              { value: 'sms_otp', label: 'با شماره موبایل و کد پیامکی (راحت‌ترین روش در ایران)' },
              { value: 'email_password', label: 'با ایمیل و رمز عبور', impact: 'base' },
              { value: 'email_otp', label: 'با ایمیل و کد یک‌بارمصرف (بدون نیاز به حفظ رمز)' },
              { value: 'google_login', label: 'ورود سریع با اکانت گوگل (جیمیل)' },
              { value: 'both_choice', label: 'مشتری خودش بین موبایل یا ایمیل انتخاب کند (خوب برای ایران و خارج)' }
            ]
          },
          {
            id: 'student_panel_features',
            type: 'checkbox',
            label: 'وقتی کسی دوره یا فایلی می‌خرد، داخل حساب کاربری خودش چه امکاناتی داشته باشد؟',
            options: [
              { value: 'progress_resume', label: 'نشان بدهد چقدر از دوره را دیده و از همان دقیقه قبلی ادامه بدهد' },
              { value: 'bookmarks_playlists', label: 'ذخیره علاقه‌مندی‌ها و ساخت لیست پخش دلخواه (برای آهنگ و فایل صوتی)' },
              { value: 'private_notes', label: 'جایی برای یادداشت نوشتن شخصی کنار هر جلسه یا کتاب' },
              { value: 'practice_streak', label: 'شمارش روزهای تمرین و یادآوری تمرین روزانه' },
              { value: 'quizzes_assignments', label: 'آزمون یا فرستادن تمرین برای شما و بررسی‌اش' },
              { value: 'certificate', label: 'صدور گواهی پایان دوره (PDF با اسم خریدار)' },
              { value: 'reviews_qa', label: 'نوشتن نظر، امتیاز ستاره‌ای و پرسیدن سؤال زیر هر جلسه' },
              { value: 'support_tickets', label: 'فرستادن پیام پشتیبانی داخل سایت (به‌جای دایرکت)' },
              { value: 'community_forum', label: 'محیط گفت‌وگو بین خود خریداران و اعضای دوره' }
            ]
          },
          {
            id: 'admin_features',
            type: 'checkbox',
            label: 'شما خودتان از داخل پنل مدیریت، چه کارهایی بخواهید انجام بدهید؟',
            options: [
              { value: 'core_admin', label: 'گذاشتن دوره و فایل، عوض کردن قیمت، ساخت کد تخفیف و دیدن خریدها', impact: 'base' },
              { value: 'home_builder', label: 'عوض کردن بنرها، عکس‌ها و چیدمان صفحه اول بدون نیاز به برنامه‌نویس' },
              { value: 'roles', label: 'تعریف چند مدیر با دسترسی متفاوت (مثلاً پشتیبان، مدرس، نویسنده)' },
              { value: 'broadcast', label: 'فرستادن پیام گروهی برای همه کسانی که یک دوره را خریده‌اند' },
              { value: 'analytics_excel', label: 'دیدن گزارش فروش و میزان تماشای جلسات + گرفتن فایل اکسل' }
            ]
          }
        ]
      }
    ]
  },

  // =========================================================================
  // STEP 5: Final Note & Send
  // =========================================================================
  {
    id: 'review',
    shortTitle: 'جمع‌بندی و ارسال',
    title: 'توضیح آخر و ارسال پاسخ‌ها',
    subtitle: 'اگر نکته دیگری در ذهن دارید بنویسید و در پایین خلاصه انتخاب‌هایتان را برایم بفرستید.',
    isReviewStep: true,
    groups: [
      {
        title: 'نکته پایانی',
        fields: [
          {
            id: 'final_notes',
            type: 'textarea',
            label: 'اگر سؤال، ایده یا امکان خاصی هست که در گزینه‌های بالا نبود اینجا بنویسید (اختیاری)',
            placeholder: 'آزادانه و خیلی کوتاه بنویسید...',
            rows: 3
          }
        ]
      }
    ]
  }
];
