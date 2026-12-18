#!/usr/bin/env bash
# Start two fresh, loopback-only test nodes. Never point this at a production installation.
set -eu
: "${ES_HOME:?Set ES_HOME to an extracted, disposable Elasticsearch 9.6.0 installation}"
root=$(mktemp -d "${TMPDIR:-/tmp}/mb011.XXXXXXXX")
echo "Logs and data: $root"
pids=()
cleanup() {
  for pid in "${pids[@]}"; do kill -TERM "$pid" 2>/dev/null || true; done
  wait || true
}
trap cleanup EXIT
trap 'exit 0' INT TERM
for tier in basic trial; do
  if [ "$tier" = basic ]; then port=19271; else port=19272; fi
  ES_JAVA_OPTS="-Xms1g -Xmx1g" "$ES_HOME/bin/elasticsearch" \
    -Ediscovery.type=single-node -Ehttp.port="$port" -Etransport.port="$((port+100))" \
    -Enetwork.host=127.0.0.1 -Expack.security.enabled=false -Expack.ml.enabled=false \
    -Expack.license.self_generated.type="$tier" -Eingest.geoip.downloader.enabled=false \
    -Epath.data="$root/$tier" -Epath.logs="$root/logs-$tier" -Ecluster.name=mb-native-local \
    >"$root/$tier.log" 2>&1 &
  pids+=("$!")
done
for tier in basic trial; do
  if [ "$tier" = basic ]; then port=19271; else port=19272; fi
  for i in {1..90}; do
    if curl -fsS "http://127.0.0.1:$port/_license" 2>/dev/null | grep -q "$tier"; then break; fi
    sleep 1
  done
  curl -fsS "http://127.0.0.1:$port/_license" | grep -q "$tier"
  echo "Ready: $tier on port $port"
done
for i in {1..2700}; do
  if [ -e "$root/stop" ]; then exit 0; fi
  sleep 1
done
