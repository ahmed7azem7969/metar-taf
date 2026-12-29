# مفكّك METAR و TAF — احمد حازم

تطبيق ويب (PWA) بيفكّ تقارير الطقس METAR و TAF لمطارات العالم، ويحسب تصنيف الطيران
VFR / MVFR / IFR / LIFR، ويطلع تنبيهات بالرؤية والسقف والرياح، مع خريطة مطارات مصر.

- بيانات حيّة: METAR من شبكة VATSIM، و TAF من NOAA Aviation Weather Center.
- يتثبت على الموبايل واللابتوب (manifest + service worker).
- الإعدادات كلها على الجهاز: مطاراتك، حدود التنبيه، اللغة، الوحدات، الثيم، اسم العرض.

## التشغيل محلياً

```bash
python3 -m http.server 8080
# افتح http://localhost:8080
```
