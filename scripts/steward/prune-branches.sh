#!/usr/bin/env bash
# Deletes the branches of this repository whose work is finished: a pull request from the branch
# was merged and the branch still points at the last commit that pull request merged.
#
# Never deleted: the default branch, the maintained lines (profile release.lines) and every
# `v<major>...` release line, protected branches, a branch with an open pull request, a branch
# whose pull request was closed without a merge, a branch that has no pull request, and a branch
# that got new commits after its merge. Branches from forks are not touched: they are not in
# this repository.
#
# Needs the GitHub CLI and a token that may write contents; the repository is GITHUB_REPOSITORY,
# else the one the working copy belongs to. Set DRY_RUN=true to only print what would be deleted.
#
# Usage: scripts/steward/prune-branches.sh [branch]
#   without an argument: checks every branch; with one: checks only that branch
#
# Carried from the sibling project godot-mcp, where it lives under .github/scripts/.
set -euo pipefail
# Git for Windows' bash rewrites arguments that look like paths ("ref:dir/file") unless told not to.
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

here=$(cd "$(dirname "$0")" && pwd)
repo=${GITHUB_REPOSITORY:-$(bash "$here/context.sh" get repo)}
[ -n "$repo" ] || { echo "prune-branches.sh: cannot tell the repository; set GITHUB_REPOSITORY" >&2; exit 2; }
owner=${repo%%/*}
dry_run=${DRY_RUN:-false}
only=${1:-}
lines=$(bash "$here/profile.sh" get release.lines)
stderr=$(mktemp)
trap 'rm -f "$stderr"' EXIT

case "$only" in -* | *..* | *[!A-Za-z0-9._/-]*) echo "prune-branches.sh: '$only' is not a plain branch name" >&2; exit 2 ;; esac

default=$(gh api "repos/$repo" --jq .default_branch | tr -d '\r')
[ -n "$default" ] || { echo "prune-branches.sh: cannot read the default branch of $repo" >&2; exit 1; }

# Prints the reason a branch must stay, or nothing when it is finished. The maintained lines are
# decided before GitHub is asked about the branch.
keep_reason() {
	local name=$1 sha=$2 protected=$3 line

	[ "$name" != "$default" ] || { echo "default branch"; return; }
	for line in $lines; do
		[ "$name" != "$line" ] || { echo "maintained line"; return; }
	done
	case "$name" in v[0-9]*) echo "release line"; return ;; esac
	[ "$protected" != true ] || { echo "protected"; return; }

	local open
	open=$(gh api "repos/$repo/pulls?state=open&head=$owner:$name&per_page=1" --jq length | tr -d '\r')
	[ "$open" = 0 ] || { echo "has an open pull request"; return; }

	local merged
	merged=$(gh api "repos/$repo/pulls?state=closed&head=$owner:$name&per_page=100" \
		--jq "[.[] | select(.merged_at != null and .head.sha == \"$sha\")] | length" | tr -d '\r')
	[ "$merged" != 0 ] || echo "no merged pull request ends at $sha"
}

if [ -n "$only" ]; then
	# The repository setting "Automatically delete head branches" may have removed it already.
	if ! branches=$(gh api "repos/$repo/branches/$only" \
		--jq '[.name, .commit.sha, .protected] | @tsv' 2>"$stderr"); then
		if grep -q "Branch not found" "$stderr"; then
			echo "gone    $only (already deleted)"
			exit 0
		fi
		cat "$stderr" >&2
		exit 1
	fi
else
	branches=$(gh api --paginate "repos/$repo/branches?per_page=100" \
		--jq '.[] | [.name, .commit.sha, .protected] | @tsv')
fi

deleted=0
while IFS=$'\t' read -r name sha protected; do
	name=${name%$'\r'}
	protected=${protected%$'\r'}
	[ -n "$name" ] || continue
	reason=$(keep_reason "$name" "$sha" "$protected")
	if [ -n "$reason" ]; then
		echo "keep    $name ($reason)"
		continue
	fi
	if [ "$dry_run" = true ]; then
		echo "would delete $name"
	else
		gh api -X DELETE "repos/$repo/git/refs/heads/$name" >/dev/null
		echo "deleted $name"
	fi
	deleted=$((deleted + 1))
done <<<"$branches"

echo "finished branches: $deleted"
