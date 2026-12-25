#!/usr/bin/env bash
# Removes old Pine installers from R2; GitHub Releases keeps every version.
# Keeps the newest KEEP_RELEASES folders under releases/ (always including the
# version in latest/update.json), with the installers and the patches to that
# version, and under latest/win32-x64/ the packages of those versions and what
# latest/win32-x64/RELEASES lists: a slow download of the version before may
# still be running. Deletes nothing when either file is
# missing or unreadable, or when EXPECTED_VERSION is set and differs.
#
# Env: R2_ACCOUNT_ID, R2_BUCKET, R2_PREFIX (empty or ending in "/"),
# AWS credentials, KEEP_RELEASES (default 3), DRY_RUN (default true),
# EXPECTED_VERSION (optional).
set -euo pipefail

: "${R2_ACCOUNT_ID:?R2_ACCOUNT_ID is required}"
: "${R2_BUCKET:?R2_BUCKET is required}"
R2_PREFIX="${R2_PREFIX:-}"
KEEP_RELEASES="${KEEP_RELEASES:-3}"
DRY_RUN="${DRY_RUN:-true}"
ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
ROOT="s3://${R2_BUCKET}/${R2_PREFIX}"

if ! [[ "$KEEP_RELEASES" =~ ^[1-9][0-9]*$ ]]; then
  echo "KEEP_RELEASES must be a positive integer" >&2
  exit 1
fi
DRY_FLAG=()
if [ "$DRY_RUN" != "false" ]; then
  DRY_FLAG=(--dryrun)
  echo "Dry run: listing what would be removed, deleting nothing."
fi

fail() {
  echo "$1; nothing removed" >&2
  exit 1
}

CURRENT=$(aws s3 cp "${ROOT}latest/update.json" - --endpoint-url "$ENDPOINT" \
  | jq -er '.version') || fail "Cannot read version from latest/update.json"
if [ -n "${EXPECTED_VERSION:-}" ] && [ "$CURRENT" != "$EXPECTED_VERSION" ]; then
  fail "latest/update.json is ${CURRENT}, expected ${EXPECTED_VERSION}"
fi

# RELEASES lines are "<sha1> <file> <size>"; the first may carry a BOM.
PACKAGES=$(aws s3 cp "${ROOT}latest/win32-x64/RELEASES" - --endpoint-url "$ENDPOINT" \
  | tr -d '\r' | awk '$2 ~ /\.nupkg$/ { print $2 }') \
  || fail "Cannot read latest/win32-x64/RELEASES"
[ -n "$PACKAGES" ] || fail "latest/win32-x64/RELEASES lists no package"

list() {
  aws s3api list-objects-v2 --endpoint-url "$ENDPOINT" --bucket "$R2_BUCKET" \
    --prefix "$1" "${@:2}" --output text | tr '\t' '\n' | grep -v '^None$' || true
}

VERSIONS=$(list "${R2_PREFIX}releases/v" --delimiter / --query 'CommonPrefixes[].Prefix' \
  | sed -n "s|^${R2_PREFIX}releases/v\(.*\)/\$|\1|p" | sort -V)
printf '%s\n' "$VERSIONS" | grep -Fxq "$CURRENT" \
  || fail "releases/v${CURRENT}/ not found on R2"

NUPKGS=$(list "${R2_PREFIX}latest/win32-x64/" --query 'Contents[].Key' \
  | sed -n "s|^${R2_PREFIX}latest/win32-x64/\([^/]*\.nupkg\)\$|\1|p")
for PACKAGE in $PACKAGES; do
  printf '%s\n' "$NUPKGS" | grep -Fxq "$PACKAGE" \
    || fail "latest/win32-x64/${PACKAGE} listed in RELEASES but not on R2"
done

KEEP=$(printf '%s\n' "$VERSIONS" | tail -n "$KEEP_RELEASES"; echo "$CURRENT")
# Squirrel names its packages without the dots of a prerelease: 1.0.0-rc.1 is
# Pine-1.0.0-rc1-full.nupkg.
KEEP_PACKAGES=$(
  printf '%s\n' "$PACKAGES"
  for VERSION in $KEEP; do
    CORE="${VERSION%%-*}"
    PRERELEASE="${VERSION#"$CORE"}"
    echo "Pine-${CORE}${PRERELEASE//./}-full.nupkg"
  done
)
echo "Current version ${CURRENT}; keeping releases:" $(printf '%s\n' "$KEEP" | sort -Vu)
echo "Keeping Windows packages:" $(printf '%s\n' "$KEEP_PACKAGES" | sort -Vu)

for OLD in $(printf '%s\n' "$VERSIONS" | grep -Fxv -f <(printf '%s\n' "$KEEP") || true); do
  aws s3 rm "${ROOT}releases/v${OLD}/" --endpoint-url "$ENDPOINT" \
    --recursive ${DRY_FLAG[@]+"${DRY_FLAG[@]}"}
done
for OLD in $(printf '%s\n' "$NUPKGS" | grep -Fxv -f <(printf '%s\n' "$KEEP_PACKAGES") || true); do
  aws s3 rm "${ROOT}latest/win32-x64/${OLD}" --endpoint-url "$ENDPOINT" ${DRY_FLAG[@]+"${DRY_FLAG[@]}"}
done
