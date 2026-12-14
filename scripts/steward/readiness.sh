#!/usr/bin/env bash
# Release readiness: are the unreleased changes on the default branch enough for a release,
# which version would it be, and what has each maintained line gained since its own last tag?
#
#   readiness.sh [--default-branch <name>] [--publish]
#
# The first output line is "state=<now|due|accumulating|none> version=<x.y.z>"; the notice
# follows in Markdown. The version is the one the version file (profile release.version_file)
# holds on the default branch: every change to the engine raises it, so it already names the next
# release. Without that file it is computed from the commit types since the last tag.
# --publish keeps the repository's one open issue labelled release-readiness current: creates
# it, replaces its text, comments when the state rises, closes it once nothing is waiting. It
# never tags or publishes a release.
#
# Carried from the repo-steward skill of a sibling project; its release targets are
# replaced here by the maintained lines (profile release.lines).
#
# STEWARD_OFFLINE=1 makes no network call: no priority look-up and no publishing.
set -euo pipefail
# Git for Windows' bash rewrites arguments that look like paths ("ref:dir/file") unless told not to.
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

here=$(cd "$(dirname "$0")" && pwd)
offline=${STEWARD_OFFLINE:-0}
publish=0
branch=""
while [ $# -gt 0 ]; do
	case "$1" in
	--publish) publish=1 ;;
	--default-branch)
		branch=${2:?--default-branch needs a branch name}
		shift
		;;
	*)
		echo "usage: readiness.sh [--default-branch <name>] [--publish]" >&2
		exit 2
		;;
	esac
	shift
done

p() { bash "$here/profile.sh" get "$1"; }

# A branch name never starts with "-" and never holds "..": anything else could reach git as an
# option (git log --output=<file> writes a file).
plain_branch() {
	case "$1" in -* | *..* | *[!A-Za-z0-9._/-]*) return 1 ;; esac
	[ -n "$1" ]
}

[ -n "$branch" ] || branch=$(bash "$here/context.sh" get default_branch)
[ -n "$branch" ] || { echo "readiness.sh: cannot tell the default branch; pass --default-branch" >&2; exit 2; }
plain_branch "$branch" || { echo "readiness.sh: '$branch' is not a branch name" >&2; exit 2; }

# Ref of a branch: the remote one when it exists, else the local one, else nothing.
branch_ref() {
	if git rev-parse --verify --quiet "refs/remotes/origin/$1" >/dev/null; then
		printf 'origin/%s\n' "$1"
	elif git rev-parse --verify --quiet "refs/heads/$1" >/dev/null; then
		printf '%s\n' "$1"
	fi
}

ref=$(branch_ref "$branch")
[ -n "$ref" ] || {
	echo "readiness.sh: branch '$branch' not found; fetch it or pass --default-branch" >&2
	exit 2
}

tag_pattern=$(p release.tag_pattern)
skip_subjects=$(p release.skip_subjects)
ignore_paths=$(p release.ignore_paths)
[ -n "$ignore_paths" ] || ignore_paths=$(bash "$here/context.sh" get planning_paths)
version_file=$(p release.version_file)
lines=$(p release.lines)
[ -n "$lines" ] || lines=$branch
changes_threshold=$(p release.changes_threshold)
age_days=$(p release.age_days)
high_days=$(p release.high_days)
now=$(date +%s)

# The newest release tag a ref contains, in semantic version order.
newest_tag() {
	git tag -l --merged "$1" | tr -d '\r' | grep -E -- "$tag_pattern" |
		awk '{ v = $0; sub(/^[^0-9]*/, "", v); split(v, n, "."); printf "%09d%09d%09d\t%s\n", n[1], n[2], n[3], $0 }' |
		sort | tail -n 1 | cut -f 2 || true
}

# The version the version file holds at a ref, or nothing.
version_at() {
	[ -n "$version_file" ] || return 0
	git show "$1:$version_file" 2>/dev/null | tr -d '\r' | head -n 1 | sed 's/[[:space:]]*$//' || true
}

last_tag=$(newest_tag "$ref")
if [ -n "$last_tag" ]; then
	last_version=$(printf '%s\n' "$last_tag" | sed 's/^[^0-9]*//')
	range="$last_tag..$ref"
	last_date=$(git log -1 --format=%cs "$last_tag")
else
	last_version=0.0.0
	range=$ref
	last_date=1970-01-01
fi

skipped_subject() {
	local subject=$1 prefix
	for prefix in $skip_subjects; do
		case "$subject" in "$prefix"*) return 0 ;; esac
	done
	return 1
}

# True when every file the commit changes lies under one of the ignored paths.
only_ignored_paths() {
	local sha=$1 file path hit
	[ -n "$ignore_paths" ] || return 1
	git rev-parse --verify --quiet "$sha^1" >/dev/null || return 1
	while IFS= read -r file; do
		[ -n "$file" ] || continue
		hit=1
		for path in $ignore_paths; do
			path=${path%/}
			case "$file" in "$path" | "$path"/*) hit=0 ;; esac
		done
		[ "$hit" = 0 ] || return 1
	done <<EOF
$(git diff --name-only "$sha^1" "$sha" | tr -d '\r')
EOF
	return 0
}

# Prints "<kind>" for a commit: breaking, feat, fix, perf, internal or unclassified.
kind_of() {
	local sha=$1 subject=$2 type bang
	if ! printf '%s\n' "$subject" | grep -Eq '^[a-z]+(\([^)]*\))?!?: '; then
		echo unclassified
		return
	fi
	type=$(printf '%s\n' "$subject" | sed -E 's/^([a-z]+).*/\1/')
	bang=$(printf '%s\n' "$subject" | sed -E 's/^[a-z]+(\([^)]*\))?(!?):.*/\2/')
	if [ "$bang" = "!" ] || git log -1 --format=%B "$sha" | grep -q '^BREAKING[ -]CHANGE:'; then
		echo breaking
		return
	fi
	case "$type" in feat | fix | perf) echo "$type" ;; *) echo internal ;; esac
}

user_facing=""
user_count=0
feats=0
fixes=0
breaking=0
internal=0
unclassified=0
oldest=$now
while IFS="$(printf '\t')" read -r sha stamp subject; do
	[ -n "$sha" ] || continue
	skipped_subject "$subject" && continue
	only_ignored_paths "$sha" && continue
	kind=$(kind_of "$sha" "$subject")
	case "$kind" in
	internal) internal=$((internal + 1)) ;;
	unclassified) unclassified=$((unclassified + 1)) ;;
	*)
		user_count=$((user_count + 1))
		case "$kind" in feat) feats=$((feats + 1)) ;; breaking) breaking=$((breaking + 1)) ;; *) fixes=$((fixes + 1)) ;; esac
		[ "$stamp" -lt "$oldest" ] && oldest=$stamp
		user_facing="$user_facing- $subject (\`$(git rev-parse --short "$sha")\`)
"
		;;
	esac
done <<EOF
$(git log --first-parent --format='%H%x09%ct%x09%s' --end-of-options "$range" | tr -d '\r')
EOF

# Fixes for critical and high items: issues with that priority closed as completed since the
# last release. A high item counts towards "due" once it was closed at least high_days ago.
critical=0
high_aged=0
repo=""
if [ "$offline" != 1 ]; then
	repo=$(bash "$here/context.sh" get repo)
	critical=$(gh issue list -R "$repo" --state closed --label "priority: critical" \
		--search "closed:>=$last_date reason:completed" --json number --jq length 2>/dev/null | tr -d '\r') || critical=0
	high_aged=$(gh issue list -R "$repo" --state closed --label "priority: high" \
		--search "closed:>=$last_date reason:completed" --json closedAt \
		--jq "[.[] | select((now - (.closedAt | fromdateiso8601)) >= ($high_days * 86400))] | length" 2>/dev/null | tr -d '\r') || high_aged=0
fi

oldest_days=$(((now - oldest) / 86400))
if [ "${critical:-0}" -gt 0 ]; then
	state=now
elif [ "${high_aged:-0}" -gt 0 ] || [ "$user_count" -ge "$changes_threshold" ] ||
	{ [ "$user_count" -gt 0 ] && [ "$oldest_days" -ge "$age_days" ]; }; then
	state=due
elif [ "$user_count" -gt 0 ]; then
	state=accumulating
else
	state=none
fi

IFS=. read -r major minor patch <<EOF
$last_version
EOF
if [ "$breaking" -gt 0 ]; then
	if [ "$major" -eq 0 ]; then bump=minor; else bump=major; fi
elif [ "$feats" -gt 0 ]; then
	bump=minor
else
	bump=patch
fi
case "$bump" in
major) computed="$((major + 1)).0.0" ;;
minor) computed="$major.$((minor + 1)).0" ;;
patch) computed="$major.$minor.$((patch + 1))" ;;
esac
next=$(version_at "$ref")
version_note=""
if [ -z "$next" ]; then
	next=$computed
	version_note="computed from the commit types (a $bump release); the version file ${version_file:-} was not found"
elif [ "$next" = "$last_version" ]; then
	version_note="the version file still holds the released $last_version; the release raises it (the commit types call for a $bump release, $computed)"
fi
[ "$state" != none ] || next=""

plural() { if [ "$1" -eq 1 ]; then printf '%s %s' "$1" "$2"; else printf '%s %s' "$1" "$3"; fi; }

# One section per maintained line: its version, its newest tag and the counted commits since.
lines_section() {
	local line lref tag version list sha subject range_l
	printf '## Maintained lines\n\n'
	for line in $lines; do
		printf '### Line `%s`\n\n' "$line"
		if ! plain_branch "$line"; then
			printf '`%s` is not a branch name.\n\n' "$line"
			continue
		fi
		lref=$(branch_ref "$line")
		if [ -z "$lref" ]; then
			printf 'The branch was not found.\n\n'
			continue
		fi
		tag=$(newest_tag "$lref")
		version=$(version_at "$lref")
		printf 'Version file: `%s`. Newest tag: %s.\n\n' "${version:-—}" "${tag:-none}"
		if [ -n "$tag" ]; then range_l="$tag..$lref"; else range_l=$lref; fi
		list=""
		while IFS="$(printf '\t')" read -r sha subject; do
			[ -n "$sha" ] || continue
			skipped_subject "$subject" && continue
			only_ignored_paths "$sha" && continue
			list="$list- $subject (\`$(git rev-parse --short "$sha")\`)
"
		done <<EOF
$(git log --first-parent --format='%H%x09%s' --end-of-options "$range_l" | tr -d '\r')
EOF
		if [ -n "$list" ]; then
			printf 'Since %s:\n\n%s\n' "${tag:-the first commit}" "$list"
		else
			printf 'Nothing counted since %s.\n\n' "${tag:-the first commit}"
		fi
	done
}

notice() {
	local repo_name=${repo:-project} procedure since
	since=${last_tag:-the first commit}
	printf '## Recommendation\n\n'
	case "$state" in
	now) printf '**Release now: v%s** (%s). An unreleased fix resolves a critical item.\n\n' "$next" "$bump" ;;
	due) printf '**A release is due: v%s** (%s).\n\n' "$next" "$bump" ;;
	accumulating) printf 'Changes are accumulating for v%s (%s); no release is needed yet.\n\n' "$next" "$bump" ;;
	none) printf 'Nothing user-facing has changed on `%s` since %s.\n\n' "$branch" "$since" ;;
	esac
	if [ "$state" != none ]; then
		[ -z "$version_note" ] || printf 'Version: %s.\n\n' "$version_note"
		printf 'Since %s: %s, %s, %s. The oldest change is %s old.' "$since" \
			"$(plural "$feats" feature features)" "$(plural "$fixes" fix fixes)" "$(plural "$breaking" "breaking change" "breaking changes")" \
			"$(plural "$oldest_days" day days)"
		[ "$offline" = 1 ] || printf ' Fixed critical items: %s; high items fixed at least %s days ago: %s.' "$critical" "$high_days" "$high_aged"
		printf '\n\n## User-facing changes\n\n%s\n' "$user_facing"
	fi
	lines_section
	if [ "$state" != none ]; then
		procedure=$(p release.procedure)
		printf '## How to release\n\n'
		if [ -n "$procedure" ]; then
			printf 'Ask your agent to release v%s, following %s. A person approves every tag before it is pushed.\n\n' "$next" "$procedure"
		else
			printf 'Release v%s with the project'"'"'s release procedure. A person approves every tag before it is pushed.\n\n' "$next"
		fi
	fi
	printf '## Not counted\n\n%s (documentation, tests, automation, refactoring) and %s without a Conventional Commit type; commits that touch only %s, and release commits.\n\n' \
		"$(plural "$internal" "internal commit" "internal commits")" "$(plural "$unclassified" commit commits)" "${ignore_paths:-no ignored path}"
	printf '_Kept current by the repo steward, an AI assistant working for the %s maintainers. It never publishes a release._\n' "$repo_name"
	printf '<!-- repo-steward:v1 kind=readiness state=%s version=%s -->\n' "$state" "${next:-none}"
}

body=$(notice)
printf 'state=%s version=%s\n%s\n' "$state" "$next" "$body"

[ "$publish" = 1 ] || exit 0
if [ "$offline" = 1 ]; then
	echo "readiness.sh: --publish needs the network; STEWARD_OFFLINE=1 is set" >&2
	exit 2
fi

rank() { case "$1" in now) echo 3 ;; due) echo 2 ;; accumulating) echo 1 ;; *) echo 0 ;; esac; }
label=release-readiness
gh label create "$label" -R "$repo" --color 0e8a16 \
	--description "Release readiness notice kept current by the steward" >/dev/null 2>&1 || true
open=$(gh issue list -R "$repo" --label "$label" --state open --limit 1 --json number --jq '.[0].number // empty' | tr -d '\r')
title="Release readiness: v$next ($state)"
body_file=$(mktemp)
trap 'rm -f "$body_file"' EXIT
printf '%s\n' "$body" >"$body_file"
# Git for Windows' mktemp prints /tmp/..., which a native Windows gh cannot open.
gh_body_file=$body_file
if command -v cygpath >/dev/null 2>&1; then gh_body_file=$(cygpath -w "$body_file"); fi

if [ "$state" = none ]; then
	if [ -n "$open" ]; then
		gh issue close "$open" -R "$repo" --reason completed --comment \
			"Nothing user-facing is waiting since ${last_tag:-the first commit}; closing this notice.

_Kept current by the repo steward, an AI assistant working for the $repo maintainers._
<!-- repo-steward:v1 kind=readiness state=none -->" >/dev/null
		echo "closed the readiness notice #$open"
	fi
	exit 0
fi

if [ -z "$open" ]; then
	url=$(gh issue create -R "$repo" --title "$title" --label "$label" --body-file "$gh_body_file" | tr -d '\r')
	echo "opened the readiness notice $url"
	exit 0
fi

previous=$(gh issue view "$open" -R "$repo" --json body --jq .body | tr -d '\r' |
	sed -n 's/.*kind=readiness state=\([a-z]*\).*/\1/p' | tail -n 1)
gh issue edit "$open" -R "$repo" --title "$title" --body-file "$gh_body_file" >/dev/null
echo "updated the readiness notice #$open"
if [ "$(rank "$state")" -gt "$(rank "${previous:-none}")" ]; then
	gh issue comment "$open" -R "$repo" --body "Release readiness rose to **$state**: v$next.

_Kept current by the repo steward, an AI assistant working for the $repo maintainers._
<!-- repo-steward:v1 kind=readiness state=$state -->" >/dev/null
	echo "commented: state rose from ${previous:-none} to $state"
fi
