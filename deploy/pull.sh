#!/bin/sh
# Deploys the `live` branch on the home server. Installed there by hand: it is never updated from the repository,
# so that a push can only ever change what runs inside the containers.
set -eu

STACK_DIR=${STACK_DIR:-$(cd "$(dirname "$0")" && pwd)}
BACKUP_DIR=${BACKUP_DIR:-$HOME/backups/small-bang}
REPO_URL=${REPO_URL:-https://github.com/triyap-studio/small-bang.git}
INVENTORY=${INVENTORY:-$HOME/stacks/INVENTORY.md}
SERVICE=bang
KEEP_RELEASES=5
KEEP_BACKUPS=10
# Triyap's privacy page promises that a deleted account leaves the copies within 30 days.
KEEP_BACKUP_DAYS=30

log() { echo "$(date '+%F %T') $*"; }

# First, and on every run: nothing below may keep an old copy alive.
if [ -d "$BACKUP_DIR" ]; then
  find "$BACKUP_DIR" -maxdepth 1 -type f -name 'pull-*.tar.gz' -mtime +$((KEEP_BACKUP_DAYS - 1)) -exec rm -f {} +
fi

cd "$STACK_DIR"
[ -d repo.git ] || git clone -q --bare "$REPO_URL" repo.git
git -C repo.git fetch -q "$REPO_URL" +refs/heads/live:refs/heads/live

sha=$(git -C repo.git rev-parse refs/heads/live)
old=$(sed -n 's/^IMAGE_TAG=//p' .env)
[ -n "$old" ] || { log "no IMAGE_TAG in .env"; exit 1; }
[ "$sha" != "$old" ] || exit 0
[ "$(cat failed 2>/dev/null || true)" != "$sha" ] || exit 0

give_up() {
  echo "$sha" > failed
  log "$1 failed for $sha, still running $old; delete the file 'failed' to retry"
  exit 1
}

# A Docker that is down says nothing about the commit.
docker info >/dev/null 2>&1 || { log "docker is unavailable"; exit 1; }

log "deploying $sha"
rm -rf "src-$sha"
mkdir "src-$sha"
git -C repo.git archive "$sha" | tar xf - -C "src-$sha"
docker build -q --build-arg GIT_SHA="$sha" -t "small-bang:$sha" "src-$sha" || { rm -rf "src-$sha"; give_up build; }

# Everything that needs disk space or could fail is settled before the game is stopped.
mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR" || { log "cannot use $BACKUP_DIR, $sha not deployed"; exit 1; }
need=$(($(du -sk data | cut -f1) + 102400))
free=$(df -Pk "$BACKUP_DIR" | awk 'NR == 2 { print $4 }')
[ "$free" -ge "$need" ] || { log "not enough disk space (${free}k free), $sha not deployed"; exit 1; }
(umask 077 && sed "s/^IMAGE_TAG=.*/IMAGE_TAG=$sha/" .env > .env.next)
echo "$sha" > failed.next

# The game is stopped while its database is copied.
stopping=$(date -u '+%FT%TZ')
docker compose stop "$SERVICE" || { docker compose start "$SERVICE"; exit 1; }
# Its container is about to be replaced, and its log with it: its last words are kept here.
code=$(docker inspect -f '{{.State.ExitCode}}' "$(docker compose ps -aq "$SERVICE")" || true)
if [ "$code" != 0 ]; then
  log "the game stopped with code ${code:-unknown}; its last words:"
  docker compose logs --no-log-prefix --since "$stopping" --tail 20 "$SERVICE" 2>&1 || true
fi
backup="$BACKUP_DIR/pull-$(date +%Y%m%d-%H%M%S)-$old.tar.gz"
if ! tar czf "$backup" data; then
  rm -f "$backup"
  docker compose start "$SERVICE"
  mv failed.next failed
  log "backup failed, $sha not deployed; delete the file 'failed' to retry"
  exit 1
fi

# The new tag is written only once it is healthy: a run cut short is simply started again.
if ! IMAGE_TAG=$sha docker compose up -d --wait --wait-timeout 90 "$SERVICE"; then
  mv failed.next failed
  if docker compose up -d --wait --wait-timeout 90 "$SERVICE"; then
    log "$sha did not start, back on $old; delete the file 'failed' to retry"
  else
    log "ROLLBACK FAILED, the game is down; the database copy is $backup"
  fi
  exit 1
fi
mv .env.next .env
rm -f failed.next
rm -f failed
log "live: $sha"

# Only what this script made is ever removed.
touch releases
{ grep -vx "$sha" releases || true; echo "$sha"; } > releases.next
extra=$(($(wc -l < releases.next) - KEEP_RELEASES))
if [ "$extra" -gt 0 ]; then
  head -n "$extra" releases.next | while read -r gone; do
    docker image rm "small-bang:$gone" || true
    rm -rf "src-$gone"
  done
fi
tail -n "$KEEP_RELEASES" releases.next > releases
rm releases.next
ls "$BACKUP_DIR"/pull-*.tar.gz | sort -r | tail -n +$((KEEP_BACKUPS + 1)) | while read -r gone; do rm -f "$gone"; done

# Keeps the port column, whatever it says.
if [ -f "$INVENTORY" ]; then
  awk -F'|' -v OFS='|' -v service=" small-bang " -v image=" small-bang:$sha " -v day=" $(date +%F) " \
    '$2 == service { $4 = image; $7 = day } { print }' "$INVENTORY" > "$INVENTORY.next"
  mv "$INVENTORY.next" "$INVENTORY"
fi
