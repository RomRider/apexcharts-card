#!/usr/bin/env bash
# Build the card from the main checkout or from a git worktree, make the
# devcontainer's Home Assistant load that build, and rebuild it on every change.
#
# Usage:
#   scripts/test-worktree.sh                 the main checkout
#   scripts/test-worktree.sh <name>          .claude/worktrees/<name>
#   scripts/test-worktree.sh <branch>        the worktree that has this branch
#   scripts/test-worktree.sh <path>          any worktree inside the repository
#   scripts/test-worktree.sh --current       the build selected last (what HA loads)
#   scripts/test-worktree.sh --pick          choose from the list of worktrees
#   scripts/test-worktree.sh ... --no-watch  build once, don't watch
#   scripts/test-worktree.sh ... --serve     also serve the build on port 5000,
#                                            for a Home Assistant elsewhere
#   scripts/test-worktree.sh --status        show which build is loaded
#
# Then reload the dashboard after each rebuild. The browser console shows which
# build was loaded. The "yaml (worktree)" dashboard (/lovelace-worktree) shows
# the selected worktree's test/ui-lovelace.yaml; "yaml" always shows the main
# checkout's.
#
# In VS Code: the "test: select a worktree" task runs this script with --pick,
# and so does the "debug" launch, before it opens the browser.
#
# Home Assistant loads test/dev-loader.js, which imports the build named in
# test/dev-target.json. Switching builds needs no restart of Home Assistant.
# The worktree must be inside the repository: Home Assistant only serves the
# repository's folder (/local/workspace).

set -euo pipefail

common_dir=$(git -C "$(dirname "$0")" rev-parse --path-format=absolute --git-common-dir)
root=${common_dir%/.git}
target_file="$root/test/dev-target.json"
loader_url=/local/workspace/test/dev-loader.js
resources=/config/.storage/lovelace_resources

die() {
  echo "error: $*" >&2
  exit 1
}

watch=true
serve=false
current=false
pick=false
selector=
for arg in "$@"; do
  case $arg in
    --watch) watch=true ;; # the default, kept for older commands
    --no-watch) watch=false ;;
    --serve) serve=true ;;
    --current) current=true ;;
    --pick) pick=true ;;
    --status)
      if [[ -f $target_file ]]; then cat "$target_file"; else echo "main checkout (no target selected)"; fi
      exit 0
      ;;
    -h | --help)
      sed -n '2,/^$/p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    -*) die "unknown option $arg" ;;
    *) [[ -z $selector ]] || die "only one worktree at a time"; selector=$arg ;;
  esac
done

! $serve || $watch || die "--serve needs the watch: it can't go with --no-watch"
# Before anything changes: the build Home Assistant loads stays as it is.
if $serve && (: </dev/tcp/127.0.0.1/5000) 2>/dev/null; then
  die "port 5000 is busy. Stop the other watch first:
$(pgrep -af 'rollup -c --watch' || true)"
fi

# --current: the worktree of the build selected last, if it still exists.
if $current; then
  [[ -z $selector ]] || die "--current takes no worktree"
  if [[ -f $target_file ]]; then
    selected=$(sed -n 's/.*"path": "\(.*\)dist\/apexcharts-card\.js".*/\1/p' "$target_file")
    selected=${selected%/}
    if [[ -z $selected ]]; then
      selector=main
    elif [[ -d $root/$selected ]]; then
      selector=$root/$selected
    else
      echo "The selected worktree $selected is gone: using the main checkout."
    fi
  fi
fi

# --pick: list the worktrees Home Assistant can serve, and ask for one.
if $pick; then
  [[ -z $selector ]] && ! $current || die "--pick takes no worktree"
  [[ -t 0 ]] || die "--pick needs a terminal to ask in"
  root_real=$(cd "$root" && pwd -P)
  loaded=$(sed -n 's/.*"path": "\(.*\)dist\/apexcharts-card\.js".*/\1/p' "$target_file" 2>/dev/null || true)
  loaded=${loaded%/}
  dirs=()
  echo "Worktrees:"
  while IFS=$'\t' read -r wt br; do
    wt=$(cd "$wt" 2>/dev/null && pwd -P) || continue
    case $wt/ in "$root_real"/*) ;; *) continue ;; esac
    rel=${wt#"$root_real"} rel=${rel#/}
    dirs+=("$wt")
    mark=
    [[ $rel == "$loaded" ]] && mark="  <- loaded"
    printf '  %2d) %-40s %s%s\n' "${#dirs[@]}" "$br" "${rel:-(main checkout)}" "$mark"
  done < <(git -C "$root" worktree list --porcelain | awk '
    /^worktree / { wt = substr($0, 10) }
    /^branch / { print wt "\t" substr($0, 19) }
    /^detached/ { print wt "\t(detached)" }')
  read -rp "Worktree to test [1-${#dirs[@]}]: " n
  [[ $n =~ ^[0-9]+$ ]] && ((n >= 1 && n <= ${#dirs[@]})) || die "no worktree $n"
  selector=${dirs[n - 1]}
fi

# Find the worktree.
dir=
if [[ -z $selector || $selector == main ]]; then
  dir=$root
elif [[ -d $selector ]]; then
  dir=$(cd "$selector" && pwd -P)
elif [[ -d $root/.claude/worktrees/$selector ]]; then
  dir=$root/.claude/worktrees/$selector
else
  # A branch name: the worktree that has it checked out.
  dir=$(git -C "$root" worktree list --porcelain |
    awk -v ref="refs/heads/$selector" '/^worktree /{wt=substr($0,10)} $0=="branch " ref {print wt}')
  [[ -n $dir ]] || die "no worktree named or checking out '$selector'. Worktrees:
$(git -C "$root" worktree list)"
fi
dir=$(cd "$dir" && pwd -P)
root_real=$(cd "$root" && pwd -P)
[[ -f $dir/rollup.config.mjs ]] || die "$dir is not a checkout of apexcharts-card"
case $dir/ in
  "$root_real"/*) rel=${dir#"$root_real"} rel=${rel#/} ;;
  *) die "$dir is outside $root_real: Home Assistant cannot serve it. Create worktrees in .claude/worktrees" ;;
esac

branch=$(git -C "$dir" branch --show-current)
name=${branch:-$(git -C "$dir" rev-parse --short HEAD)}
[[ $dir == "$root_real" ]] && name="main checkout ($name)"
path=${rel:+$rel/}dist/apexcharts-card.js

# A new worktree has no node_modules: share the main checkout's.
if [[ ! -e $dir/node_modules ]]; then
  [[ -d $root/node_modules ]] || die "run npm ci in $root first"
  ln -s "$root/node_modules" "$dir/node_modules"
fi

# Make Home Assistant load the dev loader (once). It reads its resources at
# startup only, and `container start` rewrites them from LOVELACE_LOCAL_FILES.
if [[ -f $resources ]] && ! grep -q "\"$loader_url\"" "$resources"; then
  cat >"$resources" <<EOF
{
    "data": {
        "items": [
            {
                "id": "1",
                "type": "module",
                "url": "$loader_url"
            }
        ]
    },
    "key": "lovelace_resources",
    "version": 1
}
EOF
  echo "Home Assistant now loads $loader_url: restart it once for this to apply,"
  echo "with the 'devcontainer: Start HA' task, or: LOVELACE_LOCAL_FILES=test/dev-loader.js container"
  echo
fi

printf '{ "name": "%s", "path": "%s" }\n' "$name" "$path" >"$target_file"
echo "Selected $name: /local/workspace/$path"

# The "yaml (worktree)" dashboard reads test/dev-dashboard/ui-lovelace.yaml: point it
# at this worktree's test dashboard, and views/ next to it, since Home Assistant
# resolves !include from the symlink's folder. Relative, so they resolve the same in
# Home Assistant (/config/www/workspace/test) and here.
rm -f "$root/test/dev-dashboard.yaml" # the single symlink of older versions
mkdir -p "$root/test/dev-dashboard"
ln -sfn "../../${rel:+$rel/}test/ui-lovelace.yaml" "$root/test/dev-dashboard/ui-lovelace.yaml"
ln -sfn "../../${rel:+$rel/}test/views" "$root/test/dev-dashboard/views"
echo "Dashboard: http://localhost:8123/lovelace-worktree (${rel:+$rel/}test/ui-lovelace.yaml)"

cd "$dir"
npm run --silent build:types-check
if $watch; then
  echo "Watching. Reload the dashboard after each rebuild."
  if $serve; then
    echo "Serving the build: http://localhost:5000/apexcharts-card.js"
    exec npx rollup -c --watch
  fi
  # No dev server on port 5000: Home Assistant serves the build, and a second
  # watch would stop on the busy port. Branches older than NO_SERVE still
  # start it: stop early, rollup would quit silently.
  if ! grep -q NO_SERVE rollup.config.mjs && (: </dev/tcp/127.0.0.1/5000) 2>/dev/null; then
    die "port 5000 is busy, and this branch's rollup config can't do without it.
Stop the other watch first, or rebase this branch on dev:
$(pgrep -af 'rollup -c --watch' || true)"
  fi
  exec npx rollup -c --watch --environment NO_SERVE
fi
npx rollup -c
echo
echo "Built. Reload the dashboard: http://localhost:8123/lovelace-worktree"
