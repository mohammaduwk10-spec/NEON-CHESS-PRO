NEON CHESS — المرحلة الثانية

محتويات الحزمة:
- NEON_CHESS_STAGE2.html
- stockfish-19-single.js
- stockfish-19-single.wasm

طريقة الاستخدام:
1) ارفع الملفات الثلاثة إلى نفس المجلد على استضافة HTTPS أو ضمن التطبيق.
2) افتح NEON_CHESS_STAGE2.html من نفس الاستضافة.
3) حافظ على اسمي ملفي المحرك كما هما، وضعهما بجوار ملف HTML.
4) يجب أن تسمح بيئة التشغيل بتحميل Web Worker وWebAssembly.

ملاحظات:
- ملف WASM حجمه نحو 99 MB وقد يستغرق تنزيله أول مرة.
- فتح HTML مباشرة عبر file:// قد يمنع Worker في بعض متصفحات الهاتف؛ استخدم HTTPS أو بيئة تطبيق مناسبة.
- هذه نسخة Stockfish 19 Full Single-Threaded وليست Lite.
- الترخيص GPLv3؛ راجع شروط الترخيص الرسمية عند إعادة التوزيع.
