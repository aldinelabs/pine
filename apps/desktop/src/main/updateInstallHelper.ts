/**
 * Replaces the installed Pine.app once Pine has quit. Arguments: the downloaded
 * .dmg or an unpacked Pine.app, Pine's process ID, the installed app, and
 * "open" to start it afterwards or "quiet" for an installation nobody asked
 * for: it never asks for a password, and leaves everything as it is when Pine
 * was opened again meanwhile.
 *
 * The new app is copied beside the installed one and checked there, then the
 * two trade places in one step, so stopping at any moment leaves a complete
 * app. That happens as the user first. Only when the user may not change the
 * installed app or its folder does macOS ask for an administrator's password;
 * a password would not help with any other failure. When it fails, for example
 * because the password prompt was cancelled, the installed version opens again
 * and the download stays for another try.
 */
export const INSTALL_HELPER = `#!/bin/sh
set -eu

SOURCE="$1"
PARENT_PID="$2"
TARGET_APP="$3"
OPEN_APP="$4"
HELPER_PATH="$0"
WORK_DIR=$(/usr/bin/mktemp -d "/tmp/pine-update.XXXXXX")
MOUNT_POINT="$WORK_DIR/mount"
STAGED_APP="$SOURCE"
APPLE_SCRIPT="$WORK_DIR/install.applescript"
INSTALL_SCRIPT="$WORK_DIR/install.sh"
INSTALLED=no

cleanup() {
  /usr/bin/hdiutil detach "$MOUNT_POINT" -quiet >/dev/null 2>&1 || true
  /bin/rm -rf "$WORK_DIR"
  if [ "$INSTALLED" = yes ]; then
    /bin/rm -rf "$SOURCE"
  fi
  /bin/rm -f "$HELPER_PATH"
  if [ "$OPEN_APP" = open ]; then
    while /bin/kill -0 "$PARENT_PID" >/dev/null 2>&1; do
      /bin/sleep 1
    done
    /usr/bin/open "$TARGET_APP"
  fi
}
trap cleanup EXIT

if [ ! -d "$SOURCE" ]; then
  STAGED_APP="$WORK_DIR/Pine.app"
  /bin/mkdir "$MOUNT_POINT"
  /usr/bin/hdiutil attach "$SOURCE" -nobrowse -readonly -mountpoint "$MOUNT_POINT" -quiet
  if [ ! -d "$MOUNT_POINT/Pine.app" ]; then
    exit 1
  fi
  /usr/bin/ditto "$MOUNT_POINT/Pine.app" "$STAGED_APP"
  /usr/bin/hdiutil detach "$MOUNT_POINT" -quiet
fi

while /bin/kill -0 "$PARENT_PID" >/dev/null 2>&1; do
  /bin/sleep 1
done

/bin/cat > "$INSTALL_SCRIPT" <<'INSTALLSCRIPT'
#!/bin/sh
# Exits with 77 when only the permission is missing.
set -eu
export LC_ALL=C
SOURCE_APP="$1"
TARGET_APP="$2"
ERRORS="$3"
MODE="$4"
FOLDER=$(/usr/bin/dirname "$TARGET_APP")
USER_ID=$(/usr/bin/id -u)
if [ "$(/usr/bin/basename "$TARGET_APP")" != Pine.app ] || [ ! -d "$SOURCE_APP" ] || [ ! -d "$TARGET_APP" ]; then
  exit 1
fi
# The old app can only be removed by whoever owns its folders.
if [ "$USER_ID" != 0 ]; then
  if [ ! -w "$FOLDER" ] || [ ! -w "$TARGET_APP" ] ||
    [ -n "$(/usr/bin/find "$TARGET_APP" -type d ! -user "$USER_ID" -print -quit)" ]; then
    exit 77
  fi
fi
fail() {
  if [ "$USER_ID" != 0 ] && /usr/bin/grep -Eq 'Permission denied|Operation not permitted' "$ERRORS"; then
    exit 77
  fi
  exit 1
}
# Leftovers of an installation that was stopped.
/bin/rm -rf "$FOLDER"/.Pine.update-new* "$FOLDER/.Pine.update-backup.app" 2>/dev/null || true
: > "$ERRORS"
NEW_FOLDER=$(/usr/bin/mktemp -d "$FOLDER/.Pine.update-new.XXXXXX" 2>"$ERRORS") || fail
trap '/bin/rm -rf "$NEW_FOLDER" 2>/dev/null || true' EXIT
NEW_APP="$NEW_FOLDER/Pine.app"
/usr/bin/ditto "$SOURCE_APP" "$NEW_APP" 2>"$ERRORS" || fail
/usr/bin/codesign --verify --deep --strict "$NEW_APP" || exit 1
/usr/bin/xattr -dr com.apple.quarantine "$NEW_APP" >/dev/null 2>&1 || true
# A running Pine must keep the files it was started from.
if [ "$MODE" = quiet ] && /usr/bin/pgrep -f "^$TARGET_APP/Contents/MacOS/" >/dev/null; then
  exit 1
fi
# RENAME_SWAP: both apps trade places at once.
if /usr/bin/osascript -l JavaScript - "$NEW_APP" "$TARGET_APP" >/dev/null 2>&1 <<'SWAP'
function run(argv) {
  ObjC.bindFunction("renamex_np", ["int", ["char *", "char *", "unsigned int"]]);
  if ($.renamex_np(argv[0], argv[1], 2) !== 0) throw new Error("swap failed");
}
SWAP
then
  exit 0
fi
# A volume that cannot swap: two renames, undone when the second fails.
BACKUP_APP="$FOLDER/.Pine.update-backup.app"
/bin/mv "$TARGET_APP" "$BACKUP_APP" 2>"$ERRORS" || fail
if ! /bin/mv "$NEW_APP" "$TARGET_APP" 2>"$ERRORS"; then
  /bin/mv "$BACKUP_APP" "$TARGET_APP"
  fail
fi
/bin/rm -rf "$BACKUP_APP" 2>/dev/null || true
INSTALLSCRIPT
/bin/chmod 700 "$INSTALL_SCRIPT"

STATUS=0
/bin/sh "$INSTALL_SCRIPT" "$STAGED_APP" "$TARGET_APP" "$WORK_DIR/errors" "$OPEN_APP" || STATUS=$?
if [ "$STATUS" = 77 ] && [ "$OPEN_APP" != quiet ]; then
  /bin/cat > "$APPLE_SCRIPT" <<'APPLESCRIPT'
on run argv
  set installCommand to "/bin/sh"
  repeat with argument in argv
    set installCommand to installCommand & " " & quoted form of argument
  end repeat
  do shell script installCommand with administrator privileges
end run
APPLESCRIPT
  /usr/bin/osascript "$APPLE_SCRIPT" "$INSTALL_SCRIPT" "$STAGED_APP" "$TARGET_APP" "$WORK_DIR/admin-errors" "$OPEN_APP"
elif [ "$STATUS" != 0 ]; then
  exit "$STATUS"
fi
INSTALLED=yes
`;
