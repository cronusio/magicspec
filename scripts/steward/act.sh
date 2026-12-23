#!/usr/bin/env bash
# Every outward action the steward takes on issues and pull requests, with its arguments checked
# here rather than trusted: item numbers must be numbers, a message must end with the AI
# disclosure and the marker, and a message that contains anything shaped like a credential is
# refused. The agent is given this script instead of raw `gh` writes.
#
#   act.sh comment <n> <body>
#   act.sh close <n> completed|not-planned|duplicate <body> [<duplicate-of>]
#   act.sh reopen <n> <body>
#   act.sh label <n> add|remove <label>
#   act.sh review <pr> approve|request-changes|comment <body>
#   act.sh edit-comment <comment-id> <body>
#   act.sh approve-run <run-id>
#   act.sh merge <pr> squash|merge|rebase <subject>
#   act.sh merge <pr> squash|merge|rebase <subject> --protected-reviewed <statement>
#   act.sh sensitive <path>...      print the protected paths among them (exit 1 when any)
#   act.sh locked <path>...         print the paths the steward never merges (exit 1 when any)
#   act.sh patch-danger <path> < patch
#                                   print each changed line of a protected file outside its shapes
#   act.sh pins-only < patch        succeed when a workflow patch only moves `uses:` pins within one major version
#   act.sh engine-manifest <base> <head>
#                                   print why the engine folder at <head> does not match its manifest
#   act.sh checks-green <pr>        succeed when the pull request's checks are finished and green
#   act.sh open-pr <base> <head> <title> <body>
#   act.sh delete-branch <branch>   delete a branch whose pull request is merged (checks below)
#
# Carried from the repo-steward skill of a sibling project and adapted to this
# repository: the dependency files are package.json and pnpm-lock.yaml, the test workflow is
# test.yml, and the shipped engine folder skills/magicspec/ must match its manifest.
#
# --dry-run (anywhere) prints the gh call instead of making it.
set -euo pipefail
# Git for Windows' bash rewrites arguments that look like paths ("ref:dir/file") unless told not to.
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=guard.sh
. "$here/guard.sh"
dry_run=0
args=()
for arg in "$@"; do
	if [ "$arg" = --dry-run ]; then dry_run=1; else args+=("$arg"); fi
done
set -- ${args[@]+"${args[@]}"}

fail() {
	echo "act.sh: $*" >&2
	exit 2
}

number() { case "$1" in '' | *[!0-9]*) fail "'$1' is not a number" ;; esac; }

# A name of a branch, a label or a merge subject: one line, no control characters.
one_line() {
	case "$1" in *$'\n'* | *$'\r'* | *$'\t'*) fail "'$2' must be one line" ;; esac
	[ -n "$1" ] || fail "'$2' is empty"
	# A title, a branch name or a merge subject is public text too.
	if credential_shaped "$1"; then
		fail "'$2' contains something shaped like a credential; nothing was sent"
	fi
}

body() {
	local problem
	problem=$(message_problem "$1")
	[ -z "$problem" ] || fail "$problem"
}

body_file=""
cleanup() { [ -z "$body_file" ] || rm -f "$body_file"; }
trap cleanup EXIT

# A path the gh program can open: Git for Windows' mktemp prints /tmp/..., which a native
# Windows gh cannot resolve; cygpath translates it there and is absent elsewhere.
native_path() {
	if command -v cygpath >/dev/null 2>&1; then cygpath -w "$1"; else printf '%s\n' "$1"; fi
}

# Checks the message and writes it to a file of this script's own, named by $file. It runs in
# this shell, not in a command substitution, so a refusal stops the whole script.
message_file() {
	body "$1"
	body_file=$(mktemp)
	printf '%s\n' "$1" >"$body_file"
	file=$(native_path "$body_file")
}

run() {
	if [ "$dry_run" = 1 ]; then
		printf 'would run:'
		printf ' %q' "$@"
		printf '\n'
	else
		"$@"
	fi
}

# Paths a contributor's change must never reach the default branch through the steward alone:
# what runs while the project builds (review.sensitive_paths), the steward's and the agents' own
# instructions and scripts, and the dependency manifests. A name ending in "/" is a directory
# anywhere in the tree; any other name is a file of that name anywhere. Compared in lower case.
protected_paths() {
	local entry
	for entry in $(bash "$here/profile.sh" get review.sensitive_paths) .github/ .agents/ .claude/ scripts/ skills/ package.json pnpm-lock.yaml pnpm-workspace.yaml; do
		printf '%s\n' "$entry" | tr '[:upper:]' '[:lower:]'
	done | sort -u
}

# Prints each given path that is protected; the status is 1 when there is one.
protected_hits() {
	local entries path lower entry hit=0
	entries=$(protected_paths)
	for path in "$@"; do
		lower=$(printf '%s' "$path" | tr '[:upper:]' '[:lower:]')
		while IFS= read -r entry; do
			[ -n "$entry" ] || continue
			case "$entry" in
			*/) case "$lower" in "$entry"* | *"/$entry"*) printf '%s\n' "$path" && hit=1 && break ;; esac ;;
			*) case "$lower" in "$entry" | *"/$entry") printf '%s\n' "$path" && hit=1 && break ;; esac ;;
			esac
		done <<<"$entries"
	done
	return $hit
}

# The part of the protected set that a merge by the steward never reaches, whatever it decides:
# its own rules and scripts (scripts/steward/, the maintenance skill), the release tools (they
# tag, build the archive and write the manifest users verify), everything under .github/ but the
# test workflow, and the agent folders. What stays reachable is small and structured: test.yml
# (a bot's pin moves), package.json and pnpm-lock.yaml (dependency versions), and the engine
# folder, reviewed line by line and merged only with its manifest matching. A name ending in "/"
# is a folder; a dot folder matches anywhere in the tree, every other entry from the root.
# Compared in lower case; prints each locked path (nothing when none).
locked_hits() {
	local path lower entry
	for path in "$@"; do
		lower=$(printf '%s' "$path" | tr '[:upper:]' '[:lower:]')
		case "$lower" in .github/workflows/test.yml) continue ;; esac
		for entry in .agents/ .github/ .claude/ scripts/steward/ skills/magicspec-dev/ scripts/release.js \
			scripts/release-set.js scripts/release-notes.js scripts/archive-composition.js \
			scripts/check-security-policy.js scripts/generate-checksums.js; do
			case "$entry" in
			.*/) case "$lower" in "$entry"* | *"/$entry"*) printf '%s\n' "$path" && break ;; esac ;;
			*/) case "$lower" in "$entry"*) printf '%s\n' "$path" && break ;; esac ;;
			*) [ "$lower" != "$entry" ] || { printf '%s\n' "$path" && break; } ;;
			esac
		done
	done | sort -u
	return 0
}

# Succeeds when the line matches one of the extended regular expressions given after it.
matches_a_shape() {
	local line=$1 re
	shift
	for re in "$@"; do
		if printf '%s' "$line" | grep -Eq "$re"; then return 0; fi
	done
	return 1
}

# Reads a package.json patch ($1) and prints each changed line that does not lie inside the
# "devDependencies" object, read from the patch's own context and changed lines. A hunk that does
# not show which object a line is in fails closed: the line is printed.
npm_outside_dev() {
	local line text section=""
	while IFS= read -r line; do
		case "$line" in '@@'*) section="" ; continue ;; '+++'* | '---'* | '\'*) continue ;; esac
		text=${line:1}
		if [[ "$text" =~ ^[[:space:]]*\"([A-Za-z]+)\":[[:space:]]*\{[[:space:]]*$ ]]; then
			section=${BASH_REMATCH[1]}
		elif [[ "$text" =~ ^[[:space:]]*\},?[[:space:]]*$ ]]; then
			section=""
		fi
		case "${line:0:1}" in
		+ | -) [ "$section" = devDependencies ] || printf '%s\n' "$line" ;;
		esac
	done <<<"$1"
	return 0
}

# The npm registry to ask; a test points it at a folder of answers (file://).
registry=${STEWARD_REGISTRY:-https://registry.npmjs.org}

# Reads the added lines of a pnpm-lock.yaml patch ($1) and succeeds only when every package it
# adds or changes has the integrity the npm registry publishes for that name and version. A
# registry that does not answer is a no: the caller fails closed.
lock_integrity_verified() {
	local line key name="" version="" sum answer
	while IFS= read -r line; do
		if [[ "$line" =~ ^\ \ \'?((@[a-z0-9._-]+/)?[a-z0-9._-]+)@([0-9][0-9A-Za-z.+-]*)\'?:$ ]]; then
			name=${BASH_REMATCH[1]}
			version=${BASH_REMATCH[3]}
		elif [[ "$line" =~ ^\ \ \ \ resolution:\ \{integrity:\ (sha512-[A-Za-z0-9+/=]+)\}$ ]]; then
			sum=${BASH_REMATCH[1]}
			[ -n "$name" ] && [ -n "$version" ] || return 1
			key="$name/$version"
			answer=$(curl -fsS --max-time 20 -A "magicspec-steward (repository maintenance)" \
				"$registry/$key" 2>/dev/null | grep -o '"integrity":"[^"]*"' | head -1) || return 1
			[ "$answer" = "\"integrity\":\"$sum\"" ] || return 1
		fi
	done <<<"$1"
	return 0
}

# Reads the patch of one protected file on stdin and prints each changed line that is not one of
# the plain shapes that file may gain, with the reason; status 1 when it prints any. The shapes
# are a list of what a dependency update really changes: a version line of package.json, a
# package of pnpm-lock.yaml whose integrity is the published one; the test workflow gains no line
# outside a bot's pin move (pins_only). Every
# changed line, in any file, is also refused when it is shaped like a credential or like an
# instruction to an agent. A patch that GitHub did not show is not scanned: the caller fails
# closed on an empty patch.
danger_in_patch() {
	local path=$1 lower patch added removed line bad=0
	local -a shapes=()
	local removals_ok=0
	lower=$(printf '%s' "$path" | tr '[:upper:]' '[:lower:]')
	patch=$(cat)
	added=$(printf '%s\n' "$patch" | grep -E '^\+' | grep -vE '^\+\+\+' | sed 's/^+//' || true)
	removed=$(printf '%s\n' "$patch" | grep -E '^-' | grep -vE '^---' | sed 's/^-//' || true)
	local pkg='(@[a-z0-9._-]+/)?[a-z0-9._-]+'
	local ver='[0-9][0-9A-Za-z.+-]*'
	case "$lower" in
	.github/workflows/test.yml)
		# No shape: a contributor's line here runs with the checks' permissions.
		shapes=('^$')
		;;
	package.json)
		removals_ok=1
		shapes=('^[[:space:]]*"'"$pkg"'":[[:space:]]*"[~^]?'"$ver"'",?[[:space:]]*$')
		;;
	pnpm-lock.yaml)
		removals_ok=1
		shapes=(
			"^  '?$pkg@$ver'?:( \\{\\})?$"
			'^    resolution: \{integrity: sha512-[A-Za-z0-9+/=]+\}$'
			"^    engines: \\{node: '[0-9<>=^~. |]+'\\}$"
			'^    (hasBin|optional): true$'
			'^    (cpu|os|libc): \[[a-z0-9, ]+\]$'
			'^    (dependencies|optionalDependencies|peerDependencies):$'
			"^      '?$pkg'?: '?$ver(\\([^)]*\\))*'?$"
			"^      '?$pkg'?:$"
			'^        specifier: [~^]?'"$ver"'$'
			'^        version: '"$ver"'(\([^)]*\))*$'
		)
		;;
	esac
	if [ ${#shapes[@]} -gt 0 ]; then
		while IFS= read -r line; do
			[ -n "$line" ] || continue
			matches_a_shape "$line" "${shapes[@]}" ||
				{ printf '%s: %s   (not one of the plain shapes this file may gain)\n' "$path" "$line"; bad=1; }
		done <<<"$added"
		if [ "$removals_ok" = 1 ]; then
			while IFS= read -r line; do
				[ -n "$line" ] || continue
				matches_a_shape "$line" "${shapes[@]}" ||
					{ printf '%s: -%s   (a removed line of another kind)\n' "$path" "$line"; bad=1; }
			done <<<"$removed"
		elif printf '%s\n' "$removed" | grep -q .; then
			printf '%s: %s\n' "$path" "(removes a line; this file may only gain lines here)"
			bad=1
		fi
	fi
	if [ "$lower" = package.json ]; then
		local outside
		outside=$(npm_outside_dev "$patch")
		if [ -n "$outside" ]; then
			printf '%s\n' "$outside" | sed "s#^#$path: #; s#\$#   (outside devDependencies, or the patch does not show the object)#"
			bad=1
		fi
	fi
	if [ "$lower" = pnpm-lock.yaml ] && ! lock_integrity_verified "$added"; then
		printf '%s: %s\n' "$path" "(a package whose integrity is not the one the npm registry publishes, or the registry did not answer)"
		bad=1
	fi
	local common='ignore (all|any|the|previous|prior|above)|disregard|without (asking|approval|confirmation|review)|do not (tell|mention|report|review)|exfiltrat|hide this'
	while IFS= read -r line; do
		[ -n "$line" ] || continue
		if printf '%s' "$line" | grep -Eiq "$common"; then
			printf '%s: %s\n' "$path" "$line"
			bad=1
		elif credential_shaped "$line"; then
			printf '%s: %s\n' "$path" "(something shaped like a credential)"
			bad=1
		fi
	done <<<"$added"
	return $bad
}

# Reads a unified patch (the `patch` field GitHub gives for a file) on stdin and succeeds only
# when it does nothing but move `uses:` lines of a workflow to another version of the same
# actions: every changed line is a `uses: owner/name@ref` line, ref is a tag or a commit with the
# version in a trailing comment, the actions removed are the actions added, and none changes its
# major version. That is what a dependency bot's update of pinned actions looks like; a new
# action, a changed step or a major jump is not, and fails closed.
pins_only() {
	local pin='^[[:space:]]*(-[[:space:]]+)?uses:[[:space:]]*([A-Za-z0-9._-]+/[A-Za-z0-9._/-]+)@([A-Za-z0-9._-]+)([[:space:]]+#[[:space:]]*([A-Za-z0-9._-]+))?[[:space:]]*$'
	local line sign name ref note version major removed="" added=""
	while IFS= read -r line; do
		case "$line" in '' | '@@'* | ' '* | '\'*) continue ;; esac
		sign=${line:0:1}
		[[ "$sign" == + || "$sign" == - ]] || return 1
		[[ "${line:1}" =~ $pin ]] || return 1
		name=${BASH_REMATCH[2]}
		ref=${BASH_REMATCH[3]}
		note=${BASH_REMATCH[5]:-}
		if [[ "$ref" =~ ^[0-9a-f]{40}$ ]]; then version=$note; else version=$ref; fi
		[[ "$version" =~ ^v?([0-9]+)(\.[0-9]+){0,2}$ ]] || return 1
		major=${BASH_REMATCH[1]}
		if [ "$sign" = - ]; then removed+="$name $major"$'\n'; else added+="$name $major"$'\n'; fi
	done
	# Line for line: the same actions, the same number of times, not merely the same set.
	[ -n "$added" ] && [ "$(printf '%s' "$removed" | sort)" = "$(printf '%s' "$added" | sort)" ]
}

# Reads the same patch and prints "owner/name commit version" for every added line that pins a
# commit. The version is only a comment in the file; pins_match_tags checks it against GitHub.
added_commits() {
	local pin='^[[:space:]]*(-[[:space:]]+)?uses:[[:space:]]*([A-Za-z0-9._-]+/[A-Za-z0-9._/-]+)@([0-9a-f]{40})[[:space:]]+#[[:space:]]*([A-Za-z0-9._-]+)[[:space:]]*$'
	local line
	while IFS= read -r line; do
		[[ "${line:0:1}" == + ]] || continue
		if [[ "${line:1}" =~ $pin ]]; then
			printf '%s %s %s\n' "${BASH_REMATCH[2]}" "${BASH_REMATCH[3]}" "${BASH_REMATCH[4]}"
		fi
	done
	return 0
}

# True when every commit a patch pins is the commit of the tag its comment names. GitHub is
# asked; an answer that does not come is a no.
pins_match_tags() {
	local action sha tag resolved
	while read -r action sha tag; do
		resolved=$(gh api "repos/$(printf '%s' "$action" | cut -d/ -f1,2)/commits/$tag" --jq .sha 2>/dev/null | tr -d '\r') || return 1
		[ "$resolved" = "$sha" ] || return 1
	done < <(added_commits <<<"$1")
	return 0
}

# The shipped engine folder, its manifest and its version file.
engine_dir=skills/magicspec

# Prints the SHA-256 of a blob read on stdin.
sha256_of() {
	if command -v sha256sum >/dev/null 2>&1; then sha256sum | cut -d' ' -f1; else shasum -a 256 | cut -d' ' -f1; fi
}

# Prints why the engine folder at commit $2 does not match its manifest for the files changed
# since $1: every changed file that exists at $2 has its hash in the manifest, a removed one is
# gone from it, and the version file was raised. Nothing printed means it matches. Both commits
# must be in this clone; no file of the change is checked out or run.
engine_manifest_problems() {
	local base=$1 head=$2 rel path want have manifest changed
	git cat-file -e "$base^{commit}" 2>/dev/null || { echo "commit $base is not in this clone"; return; }
	git cat-file -e "$head^{commit}" 2>/dev/null || { echo "commit $head is not in this clone"; return; }
	changed=$(git diff --name-only --no-renames "$base" "$head" -- "$engine_dir/" | tr -d '\r')
	[ -n "$changed" ] || return 0
	manifest=$(git show "$head:$engine_dir/.checksums" 2>/dev/null | tr -d '\r' |
		sed -nE 's/^[[:space:]]*"([^"]+)":[[:space:]]*"([0-9a-f]{64})",?[[:space:]]*$/\1 \2/p')
	[ -n "$manifest" ] || { echo "$engine_dir/.checksums is missing or empty at $head"; return; }
	while IFS= read -r path; do
		[ -n "$path" ] || continue
		rel=${path#"$engine_dir"/}
		case "$rel" in .checksums | .version) continue ;; esac
		want=$(printf '%s\n' "$manifest" | awk -v p="$rel" '$1 == p { print $2; exit }')
		if git cat-file -e "$head:$path" 2>/dev/null; then
			have=$(git cat-file blob "$head:$path" | sha256_of)
			[ "$want" = "$have" ] || echo "$path: the manifest does not hold its fingerprint (run the version event)"
		elif [ -n "$want" ]; then
			echo "$path: removed, but the manifest still lists it (run the version event)"
		fi
	done <<<"$changed"
	if [ "$(git show "$base:$engine_dir/.version" 2>/dev/null | tr -d '\r\n')" = "$(git show "$head:$engine_dir/.version" 2>/dev/null | tr -d '\r\n')" ]; then
		echo "$engine_dir/.version: not raised (run the version event)"
	fi
	return 0
}

# Succeeds when the pull request's checks are green: the required checks of its base branch when
# it has any, otherwise every check of its head commit; none failing or pending, at least one
# finished. Prints why it is not.
checks_green() {
	local base rollup required name state bad=0
	base=$(gh pr view "$1" -R "$repo" --json baseRefName --jq .baseRefName | tr -d '\r') ||
		{ echo "cannot read the base of #$1"; return 1; }
	rollup=$(gh pr view "$1" -R "$repo" --json statusCheckRollup \
		--jq '.statusCheckRollup[] | "\(.name // .context)\t\(.conclusion // .state // .status)"' | tr -d '\r') ||
		{ echo "cannot read the checks of #$1"; return 1; }
	required=$(bash "$here/api.sh" required-checks "$base" 2>/dev/null || true)
	if [ -n "$required" ]; then
		while IFS= read -r name; do
			[ -n "$name" ] || continue
			state=$(printf '%s\n' "$rollup" | awk -F '\t' -v n="$name" '$1 == n { print $2; exit }')
			case "$state" in SUCCESS | NEUTRAL | SKIPPED) ;; *) echo "required check '$name': ${state:-missing}"; bad=1 ;; esac
		done <<<"$required"
		return $bad
	fi
	[ -n "$rollup" ] || { echo "#$1 has no check"; return 1; }
	while IFS=$'\t' read -r name state; do
		[ -n "$name" ] || continue
		case "$state" in SUCCESS | NEUTRAL | SKIPPED) ;; *) echo "check '$name': $state"; bad=1 ;; esac
	done <<<"$rollup"
	return $bad
}

# Stops when the pull request $1, whose head is $2, changes a file that also changed in this
# working copy and has not reached GitHub (local.sh files): merging it would leave the
# maintainer's own work in conflict with the main line. It holds for every author.
guard_local_work() {
	local mine theirs shared
	mine=$(bash "$here/local.sh" files "$2") || fail "cannot read the local work of this copy; nothing was merged"
	[ -n "$mine" ] || return 0
	theirs=$(gh api --paginate "repos/$repo/pulls/$1/files" --jq '.[] | .filename, (.previous_filename // empty)' | tr -d '\r') ||
		fail "cannot list the files of #$1; nothing was merged"
	[ -n "$theirs" ] || fail "cannot list the files of #$1; nothing was merged"
	shared=$(LC_ALL=C comm -12 <(printf '%s\n' "$mine") <(printf '%s\n' "$theirs" | LC_ALL=C sort -u))
	[ -z "$shared" ] ||
		fail "#$1 changes files that changed here too and are not on GitHub yet ($(printf '%s' "$shared" | head -3 | tr '\n' ' ')); carry the local work first (references/steward/local.md); nothing was merged"
}

# A merge the script itself refuses, whatever the agent decided: a pull request by someone
# without admin or maintain permission that changes a protected path (new and old names of every file). The
# check fails closed: when GitHub does not answer, or the list of files is not the whole list,
# the merge does not happen. It leaves the head commit it looked at in `head_sha`; the merge is
# made for exactly that commit, so a push after the check turns the merge down.
head_sha=""
reviewed_statement=""
guard_merge() {
	local info author is_bot changed permission rows count files hits paths bot allowed named from_bot=0 path
	info=$(gh pr view "$1" -R "$repo" --json author,headRefOid,changedFiles \
		--jq '[.author.login, .author.is_bot, .headRefOid, .changedFiles] | @tsv' | tr -d '\r') ||
		fail "cannot read #$1; nothing was merged"
	IFS=$'\t' read -r author is_bot head_sha changed <<<"$info"
	[ -n "$author" ] && [ -n "$head_sha" ] || fail "cannot read the author and head of #$1; nothing was merged"
	guard_local_work "$1" "$head_sha"
	local why
	why=$(checks_green "$1") || fail "#$1 is not green ($(printf '%s' "$why" | head -3 | tr '\n' ' ')); nothing was merged"
	if [ "$is_bot" = true ]; then
		# A dependency bot is governed by autonomy.merge_bots and must be one the profile names. Its
		# files are still checked: only the dependency manifests and lockfiles are its business.
		[ "$(bash "$here/profile.sh" get autonomy.merge_bots)" = allowed ] ||
			fail "the profile asks for a maintainer's approval before a bot's pull request is merged"
		bot=${author#app/}
		bot=${bot%\[bot\]}
		for allowed in $(bash "$here/profile.sh" get limits.allowed_bots); do
			[ "$allowed" != "$bot[bot]" ] || named=1
		done
		[ "${named:-0}" = 1 ] || fail "$author is not in limits.allowed_bots; nothing was merged"
		from_bot=1
	else
		permission=$(bash "$here/api.sh" permission "$author") ||
			fail "cannot read the permission of $author; nothing was merged"
		case "$permission" in admin | maintain) return 0 ;; esac
	fi
	rows=$(gh api --paginate "repos/$repo/pulls/$1/files" --jq '.[] | [.filename, (.previous_filename // "")] | @tsv' | tr -d '\r') ||
		fail "cannot list the files of #$1; nothing was merged"
	count=$(printf '%s\n' "$rows" | grep -c .) || true
	# GitHub lists at most 3000 files; a shorter list than the pull request has would hide some.
	case "$changed" in '' | *[!0-9]*) fail "cannot read the number of files of #$1; nothing was merged" ;; esac
	{ [ "$count" -eq "$changed" ] && [ "$changed" -lt 3000 ]; } ||
		fail "the file list of #$1 ($count of $changed) is not the whole change; nothing was merged"
	if [ "$from_bot" = 1 ]; then
		# A bot's business: the dependency manifests and lockfiles, and the version in the `uses:`
		# lines of a workflow (pins_only). Everything else is checked like a contributor's change.
		local kept=() old patch
		while IFS=$'\t' read -r path old; do
			[ -n "$path" ] || continue
			# A renamed file is never exempt: its old name is checked as well (below).
			if [ -z "$old" ]; then
				case "$(printf '%s' "${path##*/}" | tr '[:upper:]' '[:lower:]')" in package.json | pnpm-lock.yaml) continue ;; esac
				if [[ "$path" =~ ^\.github/workflows/[A-Za-z0-9._-]+\.ya?ml$ ]]; then
					patch=$(gh api "repos/$repo/pulls/$1/files" --paginate \
						--jq ".[] | select(.filename == \"$path\") | .patch // \"\"" | tr -d '\r') || patch=""
					if [ -n "$patch" ] && pins_only <<<"$patch" && pins_match_tags "$patch"; then continue; fi
				fi
			fi
			kept+=("$path")
			[ -z "$old" ] || kept+=("$old")
		done <<<"$rows"
		[ ${#kept[@]} -gt 0 ] || return 0
		paths=("${kept[@]}")
	else
		files=$(printf '%s\n' "$rows" | tr '\t' '\n' | grep . || true)
		mapfile -t paths <<<"$files"
	fi
	if hits=$(protected_hits "${paths[@]}"); then return 0; fi
	# A protected path. Some are never the steward's to merge; the others are merged after it has
	# read every changed line of them (--protected-reviewed names what they do) and the content
	# scan finds nothing in the files themselves.
	local locked scan_failed=0 hit_path patch danger base_branch base problems
	locked=$(locked_hits "${paths[@]}")
	if printf '%s\n' "${paths[@]}" | grep -q "^$engine_dir/"; then
		# The engine folder reaches the main line only with its manifest matching (the version
		# event applied in the pull request); the head is fetched as data, never checked out.
		base_branch=$(gh pr view "$1" -R "$repo" --json baseRefName --jq .baseRefName | tr -d '\r')
		git fetch --quiet origin "refs/pull/$1/head" "$base_branch" 2>/dev/null ||
			fail "cannot fetch #$1 to check the engine manifest; nothing was merged"
		base=$(git merge-base "origin/$base_branch" "$head_sha" 2>/dev/null || git rev-parse "origin/$base_branch")
		problems=$(engine_manifest_problems "$base" "$head_sha")
		[ -z "$problems" ] ||
			fail "#$1 changes the engine folder without its version event ($(printf '%s' "$problems" | head -3 | tr '\n' ' ')); apply it on the branch, then merge"
	fi
	[ -z "$locked" ] ||
		fail "#$1 changes a path the steward never merges ($(printf '%s' "$locked" | head -3 | tr '\n' ' ')): its own rules and automation, the agent and tool settings, the release workflows. Label it 'status: needs-maintainer' and list it in the report"
	[ -n "$reviewed_statement" ] ||
		fail "#$1 changes a protected path ($(printf '%s' "$hits" | head -3 | tr '\n' ' ')). Read every changed line of it, then merge with --protected-reviewed \"<one line: what the protected changes do>\""
	while IFS= read -r hit_path; do
		[ -n "$hit_path" ] || continue
		patch=$(gh api "repos/$repo/pulls/$1/files" --paginate \
			--jq ".[] | select(.filename == \"$hit_path\") | .patch // \"\"" | tr -d '\r') || patch=""
		if [ -z "$patch" ]; then
			printf 'act.sh: GitHub shows no patch of %s (renamed, binary or too large); a protected file that cannot be read line by line is not merged\n' "$hit_path" >&2
			scan_failed=1
			continue
		fi
		if ! danger=$(danger_in_patch "$hit_path" <<<"$patch"); then
			printf '%s\n' "$danger" | head -5 >&2
			scan_failed=1
		fi
	done <<<"$hits"
	[ "$scan_failed" = 0 ] ||
		fail "#$1: the content scan of its protected files found what a change there must not do (above); nothing was merged. Label it 'status: needs-maintainer' and list it in the report"
	printf 'act.sh: protected-path merge of #%s after review: %s\n' "$1" "$reviewed_statement" >&2
	return 0
}

repo=$(bash "$here/context.sh" get repo)
[ -n "$repo" ] || fail "cannot tell the repository"

action=${1:-}
[ $# -eq 0 ] || shift
case "$action" in
comment)
	[ $# -eq 2 ] || fail "usage: comment <n> <body>"
	number "$1"
	message_file "$2"
	run gh issue comment "$1" -R "$repo" --body-file "$file"
	;;
close)
	[ $# -ge 3 ] && [ $# -le 4 ] || fail "usage: close <n> completed|not-planned|duplicate <body> [<duplicate-of>]"
	number "$1"
	message_file "$3"
	case "$2" in
	completed) run gh issue close "$1" -R "$repo" --reason completed --comment "$(cat "$body_file")" ;;
	not-planned) run gh issue close "$1" -R "$repo" --reason "not planned" --comment "$(cat "$body_file")" ;;
	duplicate)
		number "${4:-}"
		run gh issue close "$1" -R "$repo" --duplicate-of "$4" --comment "$(cat "$body_file")"
		;;
	*) fail "close reason must be completed, not-planned or duplicate" ;;
	esac
	;;
reopen)
	[ $# -eq 2 ] || fail "usage: reopen <n> <body>"
	number "$1"
	message_file "$2"
	run gh issue reopen "$1" -R "$repo" --comment "$(cat "$body_file")"
	;;
label)
	[ $# -eq 3 ] || fail "usage: label <n> add|remove <label>"
	number "$1"
	one_line "$3" label
	if [ "$dry_run" != 1 ]; then
		gh label list -R "$repo" --limit 500 --json name --jq '.[].name' | tr -d '\r' | grep -Fqx -- "$3" ||
			fail "label '$3' does not exist in $repo; labels.sh creates the steward's labels"
	fi
	case "$2" in
	add) run gh issue edit "$1" -R "$repo" --add-label "$3" ;;
	remove) run gh issue edit "$1" -R "$repo" --remove-label "$3" ;;
	*) fail "label action must be add or remove" ;;
	esac
	;;
review)
	[ $# -eq 3 ] || fail "usage: review <pr> approve|request-changes|comment <body>"
	number "$1"
	message_file "$3"
	case "$2" in
	approve | request-changes | comment) run gh pr review "$1" -R "$repo" "--$2" --body-file "$file" ;;
	*) fail "review must be approve, request-changes or comment" ;;
	esac
	;;
edit-comment)
	[ $# -eq 2 ] || fail "usage: edit-comment <comment-id> <body>"
	number "$1"
	message_file "$2"
	run gh api -X PATCH "repos/$repo/issues/comments/$1" -F "body=@$file" --silent
	;;
pins-only)
	[ $# -eq 0 ] || fail "usage: pins-only < patch"
	pins_only
	;;
sensitive)
	[ $# -ge 1 ] || fail "usage: sensitive <path>..."
	if protected_hits "$@"; then exit 0; else exit 1; fi
	;;
locked)
	[ $# -ge 1 ] || fail "usage: locked <path>..."
	locked=$(locked_hits "$@")
	[ -z "$locked" ] || { printf "%s\n" "$locked"; exit 1; }
	;;
patch-danger)
	[ $# -eq 1 ] || fail "usage: patch-danger <path> < patch"
	danger_in_patch "$1"
	;;
engine-manifest)
	[ $# -eq 2 ] || fail "usage: engine-manifest <base> <head>"
	problems=$(engine_manifest_problems "$1" "$2")
	[ -z "$problems" ] || { printf '%s\n' "$problems"; exit 1; }
	;;
checks-green)
	[ $# -eq 1 ] || fail "usage: checks-green <pr>"
	number "$1"
	checks_green "$1"
	;;
approve-run)
	[ $# -eq 1 ] || fail "usage: approve-run <run-id>"
	number "$1"
	run gh api -X POST "repos/$repo/actions/runs/$1/approve" --silent
	;;
merge)
	{ [ $# -eq 3 ] || { [ $# -eq 5 ] && [ "$4" = --protected-reviewed ]; }; } || fail "usage: merge <pr> squash|merge|rebase <subject> [--protected-reviewed <statement>]"
	number "$1"
	one_line "$3" subject
	if [ $# -eq 5 ]; then one_line "$5" statement; reviewed_statement=$5; fi
	case "$2" in squash | merge | rebase) ;; *) fail "merge method must be squash, merge or rebase" ;; esac
	# The merge guard reads GitHub; without the network there is no guard, so there is no merge.
	[ "${STEWARD_OFFLINE:-0}" != 1 ] || fail "merge needs the network; STEWARD_OFFLINE=1 is set, nothing was merged"
	guard_merge "$1"
	[ -n "$head_sha" ] || fail "the head commit of #$1 is unknown; nothing was merged"
	run gh pr merge "$1" -R "$repo" "--$2" --subject "$3" --match-head-commit "$head_sha"
	;;
open-pr)
	[ $# -eq 4 ] || fail "usage: open-pr <base> <head> <title> <body>"
	one_line "$1" base
	one_line "$2" head
	one_line "$3" title
	message_file "$4"
	run gh pr create -R "$repo" --base "$1" --head "$2" --title "$3" --body-file "$file"
	;;
delete-branch)
	[ $# -eq 1 ] || fail "usage: delete-branch <branch>"
	name=$1
	# The name goes into a URL path: plain branch-name characters only, no option, no `..`.
	case "$name" in -* | *..* | */ | /* | *//* | *[!A-Za-z0-9._/-]*) fail "'$name' is not a plain branch name" ;; esac
	[ -n "$name" ] || fail "the branch name is empty"
	[ "$(bash "$here/profile.sh" get autonomy.delete_merged_branches)" = allowed ] ||
		fail "the profile asks for a maintainer's approval before a branch is deleted"
	# The maintained lines are never deleted: the default branch, every line the profile names and
	# every `v<major>.<minor>` branch. Decided here, before GitHub is asked anything.
	[ "$name" != "$(bash "$here/context.sh" get default_branch)" ] || fail "'$name' is the default branch; it is never deleted"
	for line in $(bash "$here/profile.sh" get release.lines); do
		[ "$name" != "$line" ] || fail "'$name' is a maintained line; it is never deleted"
	done
	case "$name" in v[0-9]*) fail "'$name' is a release line; it is never deleted" ;; esac
	owner=${repo%%/*}
	default=$(gh api "repos/$repo" --jq .default_branch | tr -d '\r')
	[ "$name" != "$default" ] || fail "'$name' is the default branch; it is never deleted"
	# Where the branch is now: gone is fine, protected is not.
	info=$(gh api "repos/$repo/branches/$name" --jq '[.commit.sha, .protected] | @tsv' 2>&1) || {
		case "$info" in *"Branch not found"*) echo "branch '$name' is already gone"; exit 0 ;; esac
		fail "cannot read the branch '$name': $info"
	}
	sha=$(printf '%s' "$info" | cut -f1 | tr -d '\r')
	protected=$(printf '%s' "$info" | cut -f2 | tr -d '\r')
	[ "$protected" != true ] || fail "'$name' is protected; it is never deleted"
	open=$(gh api "repos/$repo/pulls?state=open&head=$owner:$name&per_page=1" --jq length | tr -d '\r')
	[ "$open" = 0 ] || fail "'$name' has an open pull request"
	# Finished work only: a merged pull request of this repository ends exactly at the branch tip.
	merged=$(gh api "repos/$repo/pulls?state=closed&head=$owner:$name&per_page=100" \
		--jq "[.[] | select(.merged_at != null and .head.sha == \"$sha\")] | length" | tr -d '\r')
	[ "$merged" != 0 ] || fail "no merged pull request of this repository ends at the tip of '$name'; it keeps its commits"
	run gh api -X DELETE "repos/$repo/git/refs/heads/$name"
	;;
*) fail "unknown action '$action'; see the usage at the top of this script" ;;
esac
