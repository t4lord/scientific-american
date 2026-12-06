# قارئ المجلات العلمية التاريخية بالعربية

تطبيق ويب ثابت (PWA) لقراءة وتصفّح الأعداد الأولى التاريخية من ثلاث مجلات علمية رائدة مع عرض الصفحات المصوّرة والترجمة العربية:

- **Scientific American** ([index.html](index.html)) — مختارات مصوّرة من العدد الأول (28 أغسطس 1845) مع تكبير مواضع النص والخريطة المصغّرة.
- **Journal des Sçavans** ([french.html](french.html)) — العدد الأول (5 يناير 1665).
- **Philosophical Transactions** ([british.html](british.html)) — العدد الأول (6 مارس 1665).
- **تصفّح أعداد Scientific American** ([issues.html](issues.html)) — قارئ مباشر يجلب الأعداد من Wikisource مع دعم الترجمة بالذكاء الاصطناعي والأسئلة عبر OpenRouter والبحث عن صور تاريخية من Wikimedia Commons وحفظ تقدم القراءة.

## البنية

- `index.html` / `french.html` / `british.html`: صفحات القارئ المصوّر.
- `reader-v2.js` و`reader.css`: منطق وتصميم القارئ المصوّر (التكبير، الخريطة المصغّرة، التنقل بعجلة الفأرة ولوحة المفاتيح والسحب).
- `issues.html` و`issues.js` و`issues.css`: قارئ أعداد Scientific American الكامل.
- `archive/`: ملفات JSON والصور المحلية للأعداد.
- `sw.js` و`manifest.json`: دعم التثبيت والعمل دون اتصال (PWA).

## التشغيل المحلي

```bash
python3 -m http.server 8000
```

ثم افتح `http://localhost:8000` في المتصفح.
