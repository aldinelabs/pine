/**
 * Replaces the installed Pine.app once Pine has quit. Arguments: the downloaded
 * .dmg or an unpacked Pine.app, Pine's process ID, the installed app, and
 * "open" to start it afterwards.
 *
 * The new app is copied beside the installed one and checked there, then the
 * two trade places in one step, so stopping at any moment leaves a complete
 * app. When it fails, for example because the password prompt was cancelled,
 * the installed version opens again and the download stays for another try.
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
set -eu
SOURCE_APP="$1"
TARGET_APP="$2"
FOLDER=$(/usr/bin/dirname "$TARGET_APP")
NEW_APP="$FOLDER/.Pine.update-new.app"
BACKUP_APP="$FOLDER/.Pine.update-backup.app"
if [ "$(/usr/bin/basename "$TARGET_APP")" != Pine.app ] || [ ! -d "$SOURCE_APP" ] || [ ! -d "$TARGET_APP" ]; then
  exit 1
fi
/bin/rm -rf "$NEW_APP"
if ! /usr/bin/ditto "$SOURCE_APP" "$NEW_APP" || ! /usr/bin/codesign --verify --deep --strict "$NEW_APP"; then
  /bin/rm -rf "$NEW_APP"
  exit 1
fi
/usr/bin/xattr -dr com.apple.quarantine "$NEW_APP" >/dev/null 2>&1 || true
# RENAME_SWAP: both apps trade places at once.
if /usr/bin/osascript -l JavaScript - "$NEW_APP" "$TARGET_APP" >/dev/null 2>&1 <<'SWAP'
function run(argv) {
  ObjC.bindFunction("renamex_np", ["int", ["char *", "char *", "unsigned int"]]);
  if ($.renamex_np(argv[0], argv[1], 2) !== 0) throw new Error("swap failed");
}
SWAP
then
  /bin/rm -rf "$NEW_APP"
  exit 0
fi
# A volume that cannot swap: two renames, undone when the second fails.
/bin/rm -rf "$BACKUP_APP"
/bin/mv "$TARGET_APP" "$BACKUP_APP"
if ! /bin/mv "$NEW_APP" "$TARGET_APP"; then
  /bin/mv "$BACKUP_APP" "$TARGET_APP"
  exit 1
fi
/bin/rm -rf "$BACKUP_APP"
INSTALLSCRIPT
/bin/chmod 700 "$INSTALL_SCRIPT"

if [ "$(/usr/bin/dirname "$TARGET_APP")" = /Applications ]; then
  /bin/cat > "$APPLE_SCRIPT" <<'APPLESCRIPT'
on run argv
  set installScript to item 1 of argv
  set sourceApp to item 2 of argv
  set targetApp to item 3 of argv
  set installCommand to "/bin/sh " & quoted form of installScript & " " & quoted form of sourceApp & " " & quoted form of targetApp
  do shell script installCommand with administrator privileges
end run
APPLESCRIPT
  /usr/bin/osascript "$APPLE_SCRIPT" "$INSTALL_SCRIPT" "$STAGED_APP" "$TARGET_APP"
else
  /bin/sh "$INSTALL_SCRIPT" "$STAGED_APP" "$TARGET_APP"
fi
INSTALLED=yes
`;
