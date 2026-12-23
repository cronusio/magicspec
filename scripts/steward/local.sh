#!/usr/bin/env bash
# The work that lies in this working copy and has not reached GitHub: changes not committed and
# commits not pushed. A steward run settles it before it reads the tracker, so that no pull
# request is merged under it (references/steward/local.md).
#
#   local.sh                    fetch, then print the state as "key=value" lines:
#                               branch, default_branch, upstream, operation, changed, ahead,
#                               behind, main_ahead, tree, fetched, state
#   local.sh files [<commit>...]
#                               print the paths of the local work; the commits named, and those
#                               they hold, do not count
#   local.sh scan               name each file and commit message of the local work that holds a
#                               credential (exit 1 when any); a value is never printed
#   local.sh integrate          bring the current branch up to date with its upstream: moved
#                               forward, or its unpushed commits put on top; at a conflict the
#                               files are listed and the branch stays as it was (exit 1)
#   local.sh push               push the current branch to its upstream, never by force
#   local.sh aside <branch>     commit the local work to that new branch and return; the main
#                               line is set back to its upstream
#
# state is "blocked" (an unfinished merge, rebase, cherry-pick or revert, or no branch checked
# out), "carry" (there is local work), "behind" (only the upstream has new commits) or "clean".
# tree identifies everything the working copy holds, untracked files included: two readings that
# differ mean that something changed between them.
#
# Nothing here discards work or rewrites a pushed commit. STEWARD_OFFLINE=1 fetches nothing.
set -euo pipefail
# Git for Windows' bash rewrites arguments that look like paths ("ref:dir/file") unless told not to.
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'

here=$(cd "$(dirname "$0")" && pwd)
# shellcheck source=guard.sh
. "$here/guard.sh"

fail() {
	echo "local.sh: $*" >&2
	exit 2
}

top=$(git rev-parse --show-toplevel 2>/dev/null) || fail "this is not a git repository"
cd "$top"
git_dir=$(git rev-parse --git-dir)

# Git with paths printed as they are, not quoted.
plain_git() { git -c core.quotepath=off "$@"; }

current_branch() { git symbolic-ref --quiet --short HEAD || true; }

# The main line of the repository, asked once.
main_line=$(bash "$here/context.sh" get default_branch)

# The upstream of branch $1: the one it is set to follow, else the branch of its name on origin,
# else nothing.
upstream_of() {
	[ -n "$1" ] || return 0
	git rev-parse --abbrev-ref --symbolic-full-name "$1@{upstream}" 2>/dev/null && return 0
	if git rev-parse --verify --quiet "refs/remotes/origin/$1" >/dev/null; then printf 'origin/%s\n' "$1"; fi
}

# The operation git waits to finish, or "none".
operation() {
	if [ -d "$git_dir/rebase-merge" ] || [ -d "$git_dir/rebase-apply" ]; then
		echo rebase
	elif [ -f "$git_dir/MERGE_HEAD" ]; then
		echo merge
	elif [ -f "$git_dir/CHERRY_PICK_HEAD" ]; then
		echo cherry-pick
	elif [ -f "$git_dir/REVERT_HEAD" ]; then
		echo revert
	else
		echo none
	fi
}

uncommitted_files() {
	plain_git diff --name-only --no-renames HEAD
	untracked_files
}

untracked_files() { plain_git ls-files --others --exclude-standard; }

# The revisions whose commits lie only here: the current branch and the main line, without what a
# branch of origin or a commit given to this function holds.
unpushed_range() {
	local commit
	printf 'HEAD\n'
	if git rev-parse --verify --quiet "refs/heads/$main_line" >/dev/null; then printf 'refs/heads/%s\n' "$main_line"; fi
	printf '%s\n' --not --remotes=origin
	for commit in "$@"; do
		if git cat-file -e "$commit^{commit}" 2>/dev/null; then printf '%s\n' "$commit"; fi
	done
}

local_files() {
	local range
	mapfile -t range < <(unpushed_range "$@")
	{
		uncommitted_files
		plain_git log -c --name-only --no-renames --format= "${range[@]}"
	} | sed '/^$/d' | LC_ALL=C sort -u
}

# Commits of $1 that $2 lacks; with no $2, those no branch of origin holds.
count_missing() {
	if [ -n "$2" ]; then git rev-list --count "$2..$1"; else git rev-list --count "$1" --not --remotes=origin; fi
}

# The tree of everything the working copy holds, written with an index of its own.
tree_id() {
	local index="$git_dir/steward-index.$$"
	cp "$git_dir/index" "$index" 2>/dev/null || true
	GIT_INDEX_FILE="$index" git add --all 2>/dev/null
	GIT_INDEX_FILE="$index" git write-tree
	rm -f "$index"
}

fetch() {
	[ "${STEWARD_OFFLINE:-0}" != 1 ] || return 1
	git fetch --quiet origin 2>/dev/null
}

state() {
	local fetched=no branch upstream op changed ahead=0 behind=0 main_ahead=0 verdict=clean
	if fetch; then fetched=yes; fi
	branch=$(current_branch)
	upstream=$(upstream_of "$branch")
	op=$(operation)
	changed=$(uncommitted_files | LC_ALL=C sort -u | grep -c . || true)
	ahead=$(count_missing HEAD "$upstream")
	if [ -n "$upstream" ]; then behind=$(count_missing "$upstream" HEAD); fi
	if git rev-parse --verify --quiet "refs/heads/$main_line" >/dev/null; then
		main_ahead=$(count_missing "refs/heads/$main_line" "$(upstream_of "$main_line")")
	fi
	if [ "$op" != none ] || [ -z "$branch" ]; then
		verdict=blocked
	elif [ $((changed + ahead + main_ahead)) -gt 0 ]; then
		verdict=carry
	elif [ "$behind" -gt 0 ]; then
		verdict=behind
	fi
	printf 'branch=%s\ndefault_branch=%s\nupstream=%s\noperation=%s\n' "$branch" "$main_line" "$upstream" "$op"
	printf 'changed=%s\nahead=%s\nbehind=%s\nmain_ahead=%s\n' "$changed" "$ahead" "$behind" "$main_ahead"
	printf 'tree=%s\nfetched=%s\nstate=%s\n' "$(tree_id)" "$fetched" "$verdict"
}

# The lines the local work adds to the path $1 (every path without one), and the whole text of an
# untracked file.
added_lines() {
	local range path
	mapfile -t range < <(unpushed_range)
	{
		git log -c -p --no-color --no-ext-diff --format= "${range[@]}" -- "$@"
		git diff --no-color --no-ext-diff HEAD -- "$@"
	} | grep -aE '^ *\+' || true
	while IFS= read -r path; do
		if [ $# -eq 0 ] || [ "$path" = "$1" ]; then tr -d '\000' <"$path"; fi
	done < <(untracked_files)
}

# A file that is a credential by its name.
credential_file() {
	case "${1##*/}" in
	.env.example | .env.sample | .env.template) return 1 ;;
	.env | .env.* | *.pem | *.p12 | *.pfx | id_rsa | id_ed25519 | id_ecdsa) return 0 ;;
	esac
	return 1
}

# Names every place of the local work that holds a credential, never its value.
scan() {
	local path commit range found=0 inside=0
	if credential_shaped "$(added_lines)"; then inside=1; fi
	while IFS= read -r path; do
		[ -n "$path" ] || continue
		if credential_file "$path"; then
			echo "$path: a file that holds credentials by its name"
			found=1
		elif [ "$inside" = 1 ] && credential_shaped "$(added_lines "$path")"; then
			echo "$path: something shaped like a credential"
			found=1
		fi
	done < <(local_files)
	mapfile -t range < <(unpushed_range)
	while IFS= read -r commit; do
		if credential_shaped "$(git log -1 --format=%B "$commit")"; then
			echo "the message of commit ${commit:0:12}: something shaped like a credential"
			found=1
		fi
	done < <(git rev-list "${range[@]}")
	return $found
}

# Stops unless a branch is checked out and git waits for nothing; prints the branch.
settled_branch() {
	local branch op
	op=$(operation)
	[ "$op" = none ] || fail "a $op is not finished; nothing was done"
	branch=$(current_branch)
	[ -n "$branch" ] || fail "no branch is checked out; nothing was done"
	printf '%s\n' "$branch"
}

integrate() {
	local branch upstream conflicts
	branch=$(settled_branch)
	[ -z "$(uncommitted_files)" ] || fail "changes are not committed; commit them or set them aside first"
	fetch || [ "${STEWARD_OFFLINE:-0}" = 1 ] || fail "cannot fetch from origin; nothing was done"
	upstream=$(upstream_of "$branch")
	if [ -z "$upstream" ] || [ "$(count_missing "$upstream" HEAD)" = 0 ]; then
		echo "$branch is up to date"
	elif [ "$(count_missing HEAD "$upstream")" = 0 ]; then
		git merge --quiet --ff-only "$upstream"
		echo "$branch moved forward to $upstream"
	elif GIT_EDITOR=true git rebase --quiet --rebase-merges "$upstream" >/dev/null 2>&1; then
		echo "the unpushed commits of $branch are on top of $upstream"
	else
		conflicts=$(plain_git diff --name-only --diff-filter=U)
		git rebase --abort >/dev/null 2>&1 || true
		echo "the unpushed commits of $branch conflict with $upstream; the branch is as it was:"
		printf '%s\n' "${conflicts:-the rebase stopped for another reason than a conflict}"
		return 1
	fi
}

push() {
	local branch found remote merge
	branch=$(settled_branch)
	[ -z "$(uncommitted_files)" ] || fail "changes are not committed; nothing was pushed"
	found=$(scan) || fail "nothing was pushed: $found"
	remote=$(git config "branch.$branch.remote" || true)
	merge=$(git config "branch.$branch.merge" || true)
	# No tag goes along, whatever the configuration says: a pushed release tag starts a release.
	if [ -n "$remote" ] && [ -n "$merge" ]; then
		git push --quiet --no-follow-tags "$remote" "HEAD:$merge"
	else
		git push --quiet --no-follow-tags --set-upstream origin "HEAD:refs/heads/$branch"
	fi
	echo "$branch is pushed"
}

aside() {
	local name=$1 branch upstream ahead changed
	branch=$(settled_branch)
	git check-ref-format --branch "$name" >/dev/null 2>&1 || fail "'$name' is not a branch name"
	! git rev-parse --verify --quiet "refs/heads/$name" >/dev/null || fail "the branch '$name' exists already"
	upstream=$(upstream_of "$branch")
	ahead=$(count_missing HEAD "$upstream")
	changed=$(uncommitted_files)
	[ -n "$changed" ] || [ "$ahead" != 0 ] || fail "there is no local work to set aside"
	git switch --quiet --create "$name"
	if [ -n "$changed" ]; then
		git add --all
		if ! git commit --quiet -m "wip: local work set aside" >&2; then
			# A hook refused it: the changes go back to where they were, uncommitted.
			git switch --quiet "$branch"
			git reset --quiet
			git branch --quiet -D "$name"
			fail "the commit was refused; the work is where it was, uncommitted"
		fi
	fi
	# The commits are on the new branch now, so the main line can return to its upstream.
	if [ "$branch" = "$main_line" ] && [ -n "$upstream" ]; then
		git branch --quiet --force "$branch" "$upstream"
	fi
	git switch --quiet "$branch"
	echo "the local work of $branch is on the branch $name"
}

action=${1:-}
[ $# -eq 0 ] || shift
case "$action" in
"") state ;;
files) local_files "$@" ;;
scan | integrate | push)
	[ $# -eq 0 ] || fail "usage: $action"
	"$action"
	;;
aside)
	[ $# -eq 1 ] || fail "usage: aside <branch>"
	aside "$1"
	;;
*) fail "unknown action '$action'; see the usage at the top of this script" ;;
esac
