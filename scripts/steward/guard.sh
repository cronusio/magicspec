#!/usr/bin/env bash
# The one definition of what may leave the steward for GitHub: a message carries the AI
# disclosure and ends with the steward's marker, and no text holds anything shaped like a
# credential. act.sh and board.sh source this file; run on its own it checks a text:
#
#   guard.sh message < text   exit 0 when the text may be posted as a message, else 2 and why
#   guard.sh text < text      exit 0 when a one-line text (a title, a subject, a board field)
#                             holds no credential, else 2 and why

# The line every message carries, and the start of the marker it ends with.
STEWARD_DISCLOSURE='Written by an AI assistant'
STEWARD_MARKER_PATTERN='^<!-- repo-steward:v1 kind=[a-z-]+ '
STEWARD_MESSAGE_LIMIT=6000

# Succeeds when $1 contains something shaped like a credential.
credential_shaped() {
	printf '%s' "$1" | grep -Eq 'gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-ant-[A-Za-z0-9_-]{10,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|xox[abpr]-[A-Za-z0-9-]{10,}|npm_[A-Za-z0-9]{30,}'
}

# Prints why $1 may not be posted as a message, or nothing when it may.
message_problem() {
	local text=$1
	if [ "${#text}" -gt "$STEWARD_MESSAGE_LIMIT" ]; then
		echo "the message is longer than $STEWARD_MESSAGE_LIMIT characters"
	elif ! printf '%s' "$text" | grep -q "$STEWARD_DISCLOSURE"; then
		echo "the message lacks the AI disclosure line (references/steward/replies.md)"
	elif ! printf '%s' "$text" | awk -v pattern="$STEWARD_MARKER_PATTERN" 'NF { last = $0 } END { exit !(last ~ pattern) }'; then
		echo "the message must end with the steward's marker (references/steward/replies.md)"
	elif credential_shaped "$text"; then
		echo "the message contains something shaped like a credential; it was not posted"
	fi
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
	set -euo pipefail
	input=$(cat)
	case "${1:-}" in
	message) problem=$(message_problem "$input") ;;
	text)
		problem=""
		credential_shaped "$input" && problem="the text contains something shaped like a credential; nothing was sent"
		;;
	*)
		echo "usage: guard.sh message|text < text" >&2
		exit 2
		;;
	esac
	if [ -n "$problem" ]; then
		echo "guard.sh: $problem" >&2
		exit 2
	fi
fi
