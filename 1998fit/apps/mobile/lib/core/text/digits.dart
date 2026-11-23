const _arabicIndic = '٠١٢٣٤٥٦٧٨٩';
const _extArabicIndic = '۰۱۲۳۴۵۶۷۸۹';

String toWesternDigits(String s) => s.replaceAllMapped(RegExp('[٠-٩۰-۹]'), (m) {
      final c = m[0]!;
      final i = _arabicIndic.indexOf(c);
      return '${i >= 0 ? i : _extArabicIndic.indexOf(c)}';
    });

String toArabicIndicDigits(String s) => s.replaceAllMapped(RegExp('[0-9]'), (m) => _arabicIndic[int.parse(m[0]!)]);
