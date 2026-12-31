#!/usr/bin/env bash
# Puts a release on the side that does not serve, a or b, and moves the site to it.
#
#   deploy.sh                       what compose.prod.yaml runs. Exit 0: the release serves.
#   deploy.sh drain <project> <id>  stays behind until nobody talks in the rooms of an old
#                                   AI service, then removes that container.
#
# It can be killed at any moment. The next run looks at what is there and goes on from it:
# platform.deployment says who should serve, the file of nginx says who does.
# Never prints a value of the environment.
set -Eeuo pipefail

legacy=bandup-prod # The single stack from before there were sides.
nginx="${NGINX_CONTAINER:-core_nginx}"
state=/targets # A volume that nginx reads. targets.conf is its only file for nginx.
targets="$state/targets.conf"
apps=(auth backend frontend ai avatar)
# Longer than the longest speaking session and the minute to come back to it.
rooms_limit="${ROOMS_LIMIT:-2100}"
start_limit="${START_LIMIT:-420}"
keep_static=$((24 * 3600))
step="start"

log() { echo "$(date -u +%H:%M:%S) $*" >&2; }

# The step, for the log and for the message when it fails.
at() { # text
  step="$1"
  log "$1"
}

alert() { # text
  log "$1"
  [[ -n "${AI_ALERT_WEBHOOK_URL:-}" ]] || return 0
  jq -n --arg text "$1" '{content: $text, allowed_mentions: {parse: []}}' >/tmp/alert.json
  # The address is a secret, so it is not an argument that `ps` could show.
  curl -sS -o /dev/null --max-time 10 -H 'Content-Type: application/json' --data @/tmp/alert.json \
    -K - <<<"url = \"$AI_ALERT_WEBHOOK_URL\"" 2>/dev/null || log "Discord did not take the message"
}

die() { # text
  trap - ERR
  alert "Deploy failed at \"$step\": $1"
  exit 1
}
# A subshell only fails, and the shell around it tells.
trap '((BASH_SUBSHELL == 0)) || exit 1; die "a command failed on line $LINENO"' ERR

# --- What is there -------------------------------------------------------------------------------

sql() {
  local url="${BANDUP_DB_URL#jdbc:}"
  PGUSER="$BANDUP_DB_USER" PGPASSWORD="$BANDUP_DB_PASSWORD" PGCONNECT_TIMEOUT=5 \
    psql -XqAt -v ON_ERROR_STOP=1 -d "${url%%\?*}" -c "$1"
}

project() { [[ -n "$1" ]] && echo "bandup-$1" || echo "$legacy"; }
service() { [[ -n "$1" ]] && echo "bandup-$1-$2" || echo "bandup-$2"; }
name_of() { [[ -n "$1" ]] && echo "side $1" || echo "the single stack"; }

containers() { # side [app], also those that stopped
  local filter=(--filter "label=com.docker.compose.project=$(project "$1")")
  [[ -z "${2:-}" ]] || filter+=(--filter "label=com.docker.compose.service=$(service "$1" "$2")")
  # The tool itself is in the project of the single stack.
  docker ps -aq --no-trunc "${filter[@]}" | grep -v "^$(hostname)" || true
}

healthy() { # side
  local app ids id
  for app in "${apps[@]}"; do
    # The frontend has several containers.
    ids="$(containers "$1" "$app")"
    [[ -n "$ids" ]] || return 1
    for id in $ids; do
      [[ "$(docker inspect -f '{{.State.Health.Status}}' "$id")" == healthy ]] || return 1
    done
  done
}

# The image of the frontend. All its containers have the same one.
frontend_image() { # side
  local ids
  ids="$(containers "$1" frontend)"
  docker inspect -f '{{.Config.Image}}' "${ids%%$'\n'*}" 2>/dev/null || true
}

# Asks a service by its name on the shared network.
answers() { # side app port path
  curl -fsS -o /dev/null --max-time 10 "http://$(service "$1" "$2"):$3$4" 2>/dev/null
}

outside() {
  local path
  for path in / /privacy /api/v1/sign-up /api/auth/providers; do
    curl -fsS -o /dev/null --max-time 15 "${PUBLIC_URL:-$APP_URL}$path" 2>/dev/null || return 1
  done
}

# --- Speaking rooms ------------------------------------------------------------------------------

# How many people an AI service would cut off, "?" when it does not answer.
rooms() { # address
  curl -fsS --max-time 5 -K - "$1/internal/v1/rooms" 2>/dev/null \
    <<<"header = \"Authorization: Bearer $AI_SERVICE_KEY\"" | jq -er .data.rooms 2>/dev/null || echo '?'
}

# Waits until the AI service of a side has no room. Fails after the limit, and cuts nobody off.
wait_for_rooms() { # side container
  local where open live end=$((SECONDS + rooms_limit)) told=""
  where="http://$(service "$1" ai):8000"
  while [[ "$(docker inspect -f '{{.State.Running}}' "$2" 2>/dev/null)" == true ]]; do
    # An image from before sides does not know the question. Then only the database answers.
    open="$(rooms "$where")"
    [[ -n "$1" || "$open" != '?' ]] || open=0
    live="$(sql "SELECT count(*) FROM practice.speaking_session
      WHERE status = 'LIVE' AND side IS NOT DISTINCT FROM NULLIF('$1', '')")" || live='?'
    [[ "$open $live" != "0 0" ]] || return 0
    ((SECONDS < end)) || return 1
    [[ -n "$told" ]] || log "Somebody still talks on $(name_of "$1"): $open rooms, $live sessions"
    told=1
    sleep "${ROOMS_PAUSE:-5}"
  done
}

if [[ "${1:-}" == drain ]]; then
  step="waiting for the last speaking rooms"
  side="${2#bandup-}"
  wait_for_rooms "$side" "$3" || alert "The AI service of side $side still had rooms after $((rooms_limit / 60)) minutes and is stopped now."
  docker stop -t 40 "$3" >/dev/null && docker rm "$3" >/dev/null
  log "The AI service of side $side is gone"
  exit 0
fi

# --- Moving the site -----------------------------------------------------------------------------

nginx_side() { sed -nE 's/.*default bandup-([ab])-backend:8080;.*/\1/p' "$targets"; }

workers() {
  docker top "$nginx" -o pid,args | awk '/nginx: worker process/ && !/shutting down/ {print $1}' | sort
}

# Points nginx to a side. If it does not take the file, the one from before comes back.
point_nginx() { # side
  local before app port
  cp "$targets" "$state/before"
  {
    echo "# Written by deploy.sh"
    for app in frontend:3000 auth:3001 backend:8080 ai:8000; do
      port="${app#*:}" app="${app%:*}"
      echo "map \"\" \$bandup_$app { default $(service "$1" "$app"):$port; }"
    done
  } >"$state/next"
  chmod 644 "$state/next"
  mv "$state/next" "$targets"
  before="$(workers)"
  if docker exec "$nginx" nginx -t >/dev/null 2>&1 && docker exec "$nginx" nginx -s reload >/dev/null 2>&1; then
    for _ in {1..40}; do
      # A reload that fails leaves the old workers in place and says so only in the log.
      if [[ -n "$(workers)" && -z "$(comm -12 <(echo "$before") <(workers))" ]]; then return 0; fi
      sleep 0.25
    done
  fi
  mv "$state/before" "$targets"
  docker exec "$nginx" nginx -s reload >/dev/null 2>&1 || true
  return 1
}

serve() { # side, empty for the single stack
  sql "UPDATE platform.deployment SET serving = NULLIF('$1', ''), changed_at = now() WHERE id = 1"
}

# The clocks and jobs of a side run once the other one has let go of them.
works() { # side
  [[ -n "$1" ]] || return 0
  for _ in {1..60}; do
    [[ "$(sql "SELECT working FROM platform.deployment")" != "$1" ]] || return 0
    sleep 1
  done
  return 1
}

remove() { # side [app...]: all of it without an app
  local side="$1" app id
  shift
  for app in "${@:-}"; do
    for id in $(containers "$side" "$app"); do
      # Another run or the drain container may have been faster.
      docker stop -t 60 "$id" >/dev/null 2>&1 || true
      docker rm -f "$id" >/dev/null 2>&1 || true
    done
  done
}

# Everything of the side that does not serve goes, but nobody is cut off in a speaking room.
retire() { # side
  local ai image
  step="stopping $(name_of "$1")"
  [[ -n "$(containers "$1")" ]] || return 0
  image="$(frontend_image "$1")"
  [[ -z "$image" ]] || echo "$(date +%s) $image" >>"$state/retired"
  # Connections that nginx had open before the reload may still bring a request.
  sleep "${GRACE:-7}"
  # First: it sends the study rooms and the alley over.
  remove "$1" backend
  remove "$1" frontend auth avatar
  ai="$(containers "$1" ai)"
  if [[ -z "$1" || -z "$ai" ]]; then
    remove "$1"
  elif [[ -z "$(docker ps -q --filter "name=^bandup-drain-$1\$")" ]]; then
    docker rm -f "bandup-drain-$1" >/dev/null 2>&1 || true
    # Names only: Docker takes the values from this environment.
    docker run -d --name "bandup-drain-$1" --user 0 --restart on-failure:5 --memory 128m \
      --network "$INFRA_NETWORK" -v /var/run/docker.sock:/var/run/docker.sock \
      -e BANDUP_DB_URL -e BANDUP_DB_USER -e BANDUP_DB_PASSWORD -e AI_SERVICE_KEY -e AI_ALERT_WEBHOOK_URL \
      -e ROOMS_LIMIT -e ROOMS_PAUSE \
      "$(docker inspect -f '{{.Config.Image}}' "$(hostname)")" drain "bandup-$1" "$ai" >/dev/null
    log "bandup-drain-$1 waits for the last speaking rooms of side $1"
  fi
}

# --- The new side --------------------------------------------------------------------------------

# Compose is chatty. Its last words are only worth reading when it fails.
compose() {
  docker compose --progress plain --project-name "$(project "$new")" -f /tmp/side.yaml "$@" >/tmp/compose.log 2>&1 && return
  tail -n 15 /tmp/compose.log >&2
  return 1
}

# Tabs that are open still load the files of the release they came from. Next.js lists its files
# when it starts, so they have to be there before that.
keep_old_static() {
  local since image from to
  since=$(($(date +%s) - keep_static))
  touch "$state/retired"
  awk -v since="$since" '$1 >= since' "$state/retired" >"$state/recent"
  mv "$state/recent" "$state/retired"
  # The one that serves is not retired yet.
  for image in $( (cut -d' ' -f2 "$state/retired"; frontend_image "$old") | sort -u); do
    [[ "$image" != "$FRONTEND_IMAGE" ]] || continue
    if from="$(docker create "$image" 2>/dev/null)"; then
      for to in $(containers "$new" frontend); do
        docker cp "$from:/app/.next/static" - | docker cp - "$to:/app/.next" || log "The files of an older page were not copied"
      done
      docker rm "$from" >/dev/null
    else
      log "An older frontend image is gone, so its open tabs have to load again"
    fi
  done
}

# Undoes everything up to the switch. Learners have not seen the new side.
give_up() { # text
  local id
  trap - ERR
  for id in $(containers "$new"); do
    [[ "$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$id")" == healthy ]] && continue
    log "$(docker inspect -f '{{.Name}}' "$id") says:"
    docker logs --tail 15 "$id" 2>&1 | cut -c1-300 >&2 || true
  done
  remove "$new"
  die "$1 $(name_of "$old") goes on."
}

# The switch did not work out. Somebody may already talk on the new side, so it is not just removed.
go_back() { # text
  local failed="$step"
  trap - ERR
  serve "$old" || log "The database did not take $(name_of "$old") back"
  [[ "$(nginx_side)" == "$old" ]] || point_nginx "$old" || log "nginx did not take $(name_of "$old") back"
  works "$old" || log "$(name_of "$old") does not run its clocks and jobs again"
  retire "$new"
  step="$failed"
  die "$1 $(name_of "$old") serves again."
}

# --- The run -------------------------------------------------------------------------------------

at "taking the lock"
exec 9>"$state/lock"
flock -w 3000 9 || die "another deploy did not finish"

at "looking at what runs"
docker exec "$nginx" nginx -t >/dev/null 2>&1 || die "nginx refuses its configuration as it is now"
[[ "$(docker exec "$nginx" nginx -T 2>/dev/null | grep -c 'map "" $bandup_')" -ge 4 ]] ||
  die "nginx does not read $targets, see deploy/README.md"
old="$(sql "SELECT serving FROM platform.deployment")"
shown="$(nginx_side)"
if [[ "$old" != "$shown" ]]; then
  # The last run was killed in the middle of the switch.
  log "The database says $(name_of "$old") and nginx says $(name_of "$shown")"
  if healthy "$old" && works "$old"; then
    point_nginx "$old" || die "nginx did not take the new target"
  elif healthy "$shown"; then
    serve "$shown"
    old="$shown"
  else
    log "Neither side is healthy"
  fi
fi
[[ "$old" == a ]] && new=b || new=a

sed "s/__SIDE__/$new/g" /deployer/compose.side.yaml >/tmp/side.yaml
# Every setting counts, so a changed secret is a release too. The side does not.
RELEASE="$(RELEASE='' docker compose -f /deployer/compose.side.yaml --profile '*' config | sha256sum | cut -d' ' -f1)"
export RELEASE

if [[ -n "$old" ]] && healthy "$old" &&
  [[ "$(docker inspect -f '{{index .Config.Labels "bandup.release"}}' "$(containers "$old" backend)")" == "$RELEASE" ]]; then
  works "$old" || die "$(name_of "$old") does not run its clocks and jobs"
  # The last run may have been killed before it cleaned up.
  retire "$new"
  [[ -z "$(containers "")" ]] || retire ""
  log "$(name_of "$old") serves this release already"
  exit 0
fi

at "waiting for the speaking rooms of side $new"
if ai="$(containers "$new" ai)" && [[ -n "$ai" ]]; then
  wait_for_rooms "$new" "$ai" || die "somebody still talks there after $((rooms_limit / 60)) minutes. Nothing was changed, try again later."
fi
docker rm -f "bandup-drain-$new" >/dev/null 2>&1 || true
remove "$new"

at "pulling the images"
compose --profile '*' pull --policy missing || die "an image could not be pulled. Nothing was changed."

at "migrating"
for app in migrate ai-migrate; do
  compose run --rm -T "$(service "$new" "$app")" || give_up "$app failed."
done

at "starting side $new"
compose create || give_up "the containers could not be made."
keep_old_static || give_up "the files of the old pages could not be copied."
compose up -d --wait --wait-timeout "$start_limit" || give_up "it did not become healthy."

at "trying side $new"
for try in "auth 3001 /readyz" "backend 8080 /api/v1/sign-up" "ai 8000 /readyz" "frontend 3000 /" "frontend 3000 /privacy"; do
  # shellcheck disable=SC2086 # Three words on purpose.
  answers "$new" $try || give_up "$try did not answer."
done
outside && seen=1 || seen=""
[[ -n "$seen" ]] || log "The site does not answer from here now, so it is not asked after the switch either"

if [[ -z "$old" ]]; then
  at "waiting for the speaking rooms of the single stack"
  # Its AI service only knows its own backend, so nobody may be inside when that goes.
  if ai="$(containers "" ai)" && [[ -n "$ai" ]]; then
    wait_for_rooms "" "$ai" || give_up "somebody still talks."
  fi
fi

at "switching to side $new"
serve "$new" || go_back "the database did not take it."
works "$new" || go_back "side $new did not take over the clocks and jobs."
point_nginx "$new" || go_back "nginx did not take the new target."
log "Side $new serves"

at "trying the site after the switch"
if [[ -n "$seen" ]]; then
  # Three tries: the way there is the internet.
  outside || { sleep 3; outside; } || { sleep 5; outside; } || go_back "the site did not answer."
fi

retire "$old"
log "Done"
