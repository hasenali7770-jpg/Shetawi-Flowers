final _idRe = RegExp(r'^[A-Za-z0-9_-]{11}$');
const _hosts = {
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be',
  'www.youtube-nocookie.com', 'youtube-nocookie.com',
};

class YoutubeRef {
  final String id;
  final int? startSec;
  const YoutubeRef(this.id, this.startSec);
}

int? _parseTime(String? t) {
  if (t == null || t.isEmpty) return null;
  final simple = RegExp(r'^(\d+)s?$').firstMatch(t);
  if (simple != null) return int.parse(simple[1]!);
  final m = RegExp(r'^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$').firstMatch(t);
  if (m == null || (m[1] == null && m[2] == null && m[3] == null)) return null;
  return int.parse(m[1] ?? '0') * 3600 + int.parse(m[2] ?? '0') * 60 + int.parse(m[3] ?? '0');
}

/// Port of packages/core/src/validators/youtube.ts.
YoutubeRef? parseYoutubeUrl(String raw) {
  var input = raw.trim();
  if (input.isEmpty) return null;
  if (!RegExp(r'^[a-z][a-z0-9+.-]*:', caseSensitive: false).hasMatch(input)) input = 'https://$input';
  final Uri url;
  try {
    url = Uri.parse(input);
  } catch (_) {
    return null;
  }
  if (url.scheme != 'https' && url.scheme != 'http') return null;
  final host = url.host.toLowerCase();
  if (!_hosts.contains(host)) return null;
  final parts = url.pathSegments.where((p) => p.isNotEmpty).toList();
  String? id;
  if (host == 'youtu.be') {
    id = parts.isNotEmpty ? parts[0] : null;
  } else if (parts.isNotEmpty && parts[0] == 'watch') {
    id = url.queryParameters['v'];
  } else if (parts.isNotEmpty && (parts[0] == 'shorts' || parts[0] == 'embed' || parts[0] == 'live')) {
    id = parts.length > 1 ? parts[1] : null;
  }
  if (id == null || !_idRe.hasMatch(id)) return null;
  return YoutubeRef(id, _parseTime(url.queryParameters['t'] ?? url.queryParameters['start']));
}
