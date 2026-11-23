// Section 11.5 — timers are computed from timestamps, never counted (epoch ms).

int sessionElapsedMs(int startedAt, int pausedMs, int now, [int? pausedAt]) {
  final v = (pausedAt ?? now) - startedAt - pausedMs;
  return v < 0 ? 0 : v;
}

class RestTimer {
  final int endsAt;
  final int? notifyAt;
  const RestTimer(this.endsAt, this.notifyAt);
}

RestTimer startRest(int completedAt, int restSec) {
  final e = completedAt + restSec * 1000;
  return RestTimer(e, e);
}

RestTimer adjustRest(RestTimer t, String adj, int now) {
  if (adj == 'skip') return RestTimer(now, null);
  final delta = adj == '+30' ? 30000 : -15000;
  final candidate = t.endsAt + delta;
  final e = candidate > now ? candidate : now;
  return RestTimer(e, e > now ? e : null);
}

int restRemainingMs(RestTimer t, int now) => t.endsAt - now > 0 ? t.endsAt - now : 0;
bool restFinished(RestTimer t, int now) => restRemainingMs(t, now) == 0;
