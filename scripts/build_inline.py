#!/usr/bin/env python3
"""درون‌ریزی فایل‌های src (app.core.js / app.features.js / app.features.css) در index.html.

معماری برنامه تک‌فایلی است: پوستهٔ اندروید فقط index.html را در assets دارد و
بستهٔ PWA هم همان را بسته‌بندی می‌کند. پس این اسکریپت محتوای سه فایل source را
به‌جای تگ‌های <link>/<script src> در index.html می‌نویسد.

توسعه: منطق را در app.core.js و رابط را در app.features.js ویرایش کنید، سپس:
    python3 scripts/build_inline.py
تست‌ها مستقیماً app.core.js را بار می‌کنند و به index.html وابسته نیستند.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


def main() -> int:
    html_path = ROOT / 'index.html'
    html = html_path.read_text(encoding='utf-8')
    core = (ROOT / 'app.core.js').read_text(encoding='utf-8').rstrip()
    feats = (ROOT / 'app.features.js').read_text(encoding='utf-8').rstrip()
    css = (ROOT / 'app.features.css').read_text(encoding='utf-8').rstrip()
    for name, blob in (('app.core.js', core), ('app.features.js', feats), ('app.features.css', css)):
        if '</script' in blob:
            print(f'خطا: {name} شامل </script است و نمی‌تواند inline شود')
            return 1

    css_tag = '  <link rel="stylesheet" href="app.features.css">'
    core_tag = '  <script src="app.core.js"></script>'
    feats_tag = '<script src="app.features.js"></script>'

    if css_tag not in html and '<style id="x-inline-css">' not in html:
        print('هیچ نشانگر inline در index.html نیست — ابتدا تگ‌ها را اضافه کنید')
        return 1

    # جایگزینی: هر بار از نو (idempotent) — تگ src یا بلوک inline قبلی را با نسخهٔ تازه عوض می‌کند
    # (repl با lambda تا backslashهای داخل کد به‌عنوان escape تفسیر نشوند)
    html = re.sub(r'  <link rel="stylesheet" href="app\.features\.css">',
                  lambda m: '  <style id="x-inline-css">\n' + css + '\n  </style>', html, count=1)
    html = re.sub(r'  <style id="x-inline-css">.*?\n  </style>',
                  lambda m: '  <style id="x-inline-css">\n' + css + '\n  </style>', html, count=1, flags=re.S)

    html = re.sub(r'  <script src="app\.core\.js"></script>',
                  lambda m: '  <script id="x-inline-core">\n' + core + '\n  </script>', html, count=1)
    html = re.sub(r'  <script id="x-inline-core">.*?\n  </script>',
                  lambda m: '  <script id="x-inline-core">\n' + core + '\n  </script>', html, count=1, flags=re.S)

    html = re.sub(r'<script src="app\.features\.js"></script>',
                  lambda m: '<script id="x-inline-features">\n' + feats + '\n</script>', html, count=1)
    html = re.sub(r'<script id="x-inline-features">.*?\n</script>',
                  lambda m: '<script id="x-inline-features">\n' + feats + '\n</script>', html, count=1, flags=re.S)

    html_path.write_text(html, encoding='utf-8')
    size = html_path.stat().st_size
    print(f'index.html درون‌ریزی شد — {size} بایت')
    ok = ('app.core.js"' not in html and 'app.features.js"' not in html
          and 'app.features.css"' not in html
          and 'x-inline-core' in html and 'x-inline-features' in html and 'x-inline-css' in html)
    print('بررسی نهایی:', 'موفق' if ok else 'ناموفق — تگ src باقی مانده')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
