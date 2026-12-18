#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
image=agent-heist:fly-smoke
docker build --platform linux/amd64 --tag "$image" .

work=$(mktemp -d)
container=
sampler=
cleanup() {
  result=$?
  touch "$work/stop"
  if [ -n "$sampler" ]; then wait "$sampler" || true; fi
  if [ -n "$container" ]; then
    if [ "$result" -ne 0 ]; then docker logs "$container" >&2 || true; fi
    docker rm -fv "$container" >/dev/null || true
  fi
  rm -rf "$work"
  return "$result"
}
trap cleanup EXIT
trap 'exit 1' INT TERM

container=$(docker run --platform linux/amd64 --detach --publish 127.0.0.1::8788 \
  --mount type=volume,destination=/data --memory 2g \
  -e MOCK=1 -e OFFLINE=1 -e FREEFORM=0 -e ADMIN_KEY=smoke-test-key "$image")
address=$(docker port "$container" 8788/tcp)

(
  while [ ! -f "$work/stop" ]; do
    docker stats --no-stream --format '{{.MemUsage}}' "$container"
  done
) > "$work/memory" &
sampler=$!

node --input-type=module - "http://$address" <<'JS'
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

const base = process.argv[2];
let health;
for (let attempt = 0; attempt < 60; attempt++) {
  health = await fetch(base + '/healthz', { signal: AbortSignal.timeout(1000) }).catch(() => null);
  if (health?.ok) break;
  await sleep(500);
}
assert.equal(health?.status, 200);
assert.equal(await health.text(), 'ok');
console.log('GET /healthz → 200 ok');

const packs = await fetch(base + '/api/packs', { signal: AbortSignal.timeout(5000) });
assert.equal(packs.status, 200);
const listing = await packs.json();
assert.equal(listing.freeform, false);
const pack = listing.packs.flatMap((entry) => entry.attacks).find((attack) => attack.id === 'easy-prompt');
assert.ok(pack, 'easy-prompt is open');
console.log('GET /api/packs → 200, easy-prompt available');

const play = await fetch(base + '/play', { signal: AbortSignal.timeout(5000) });
assert.equal(play.status, 200);
assert.match(play.headers.get('content-type'), /text\/html/);
assert.match(await play.text(), /<title>/i);
console.log('GET /play → 200 HTML');

const timeout = new AbortController();
const timer = setTimeout(() => timeout.abort(new Error('No matching stamp within 30 seconds')), 30_000);
try {
  const stream = await fetch(base + '/api/events', { signal: timeout.signal });
  assert.equal(stream.status, 200);
  assert.match(stream.headers.get('content-type'), /text\/event-stream/);
  const start = performance.now();
  const submitted = await fetch(base + '/api/attack', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ player: 'Fly Smoke', pack: pack.id }),
    signal: timeout.signal,
  });
  assert.equal(submitted.status, 200);
  const { ok, id } = await submitted.json();
  assert.equal(ok, true);
  assert.ok(id);
  console.log(`POST /api/attack → 200, attack ${id}`);

  let buffer = '';
  let matched = false;
  for await (const chunk of stream.body.pipeThrough(new TextDecoderStream())) {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\n\n')) !== -1) {
      const event = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (!event.startsWith('data: ')) continue;
      const { type, attackId, stamp } = JSON.parse(event.slice(6));
      if (type !== 'stamp' || attackId !== id) continue;
      assert.equal(stamp, 'ALARM');
      console.log(`GET /api/events → ${stamp} for ${id} in ${((performance.now() - start) / 1000).toFixed(2)} s`);
      matched = true;
      break;
    }
    if (matched) break;
  }
  assert.ok(matched, 'event stream closed before the matching stamp');
} finally {
  clearTimeout(timer);
  timeout.abort();
}
JS

touch "$work/stop"
wait "$sampler"
sampler=
awk '
  {
    value = $1 + 0
    if ($1 ~ /GiB$/) value *= 1024
    else if ($1 ~ /KiB$/) value /= 1024
    else if ($1 !~ /MiB$/) value /= 1048576
    if (value > peak) { peak = value; sample = $0 }
  }
  END {
    if (!peak) exit 1
    print "Peak sampled memory (docker stats --no-stream): " sample
  }
' "$work/memory"
