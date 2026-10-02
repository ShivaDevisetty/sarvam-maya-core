#!/bin/sh
# Runs on the Pi host (not in Docker) every 10 minutes from pi-host-stats.timer. Writes what the dashboard can't
# read from inside its container: SMART health and temperature of each disk, and which device the system boots
# from (SD card wear warning). Needs: smartmontools, jq, util-linux (findmnt, lsblk). See DATA_STORAGE.md.
#
#   OUT        folder the app mounts at /host-stats (HOST_STATS in .env)
#   DRIVE_A    mount point of Drive A (1 TB HDD), DRIVE_B the 2 TB portable
set -eu
OUT="${OUT:-/srv/pi-dashboard/host-stats}"
DRIVE_A="${DRIVE_A:-/mnt/drive-a}"
DRIVE_B="${DRIVE_B:-/mnt/drive-b}"
mkdir -p "$OUT"
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)

# Whole-disk device behind a mount point: /dev/sda1 -> /dev/sda, /dev/mmcblk0p2 -> /dev/mmcblk0
disk_of() { src=$(findmnt -no SOURCE "$1" 2>/dev/null) || return 1; parent=$(lsblk -no PKNAME "$src" 2>/dev/null | head -n1); echo "/dev/${parent:-$(basename "$src")}"; }

smart() { # id mountpoint
  dev=$(disk_of "$2") || { rm -f "$OUT/smart-$1.json"; return 0; }
  # USB enclosures usually need SAT pass-through; fall back to auto-detect.
  raw=$(smartctl -j -a -d sat "$dev" 2>/dev/null || smartctl -j -a "$dev" 2>/dev/null || true)
  [ -n "$raw" ] || return 0
  printf '%s' "$raw" | jq --arg at "$now" '{
    ok: (.smart_status.passed // false) and ([.ata_smart_attributes.table[]? | select((.id == 5 or .id == 187 or .id == 197 or .id == 198) and .raw.value > 0)] | length == 0),
    temperatureC: (.temperature.current // null),
    model: (.model_name // .model_family // null),
    errors: ([.ata_smart_attributes.table[]? | select((.id == 5 or .id == 187 or .id == 197 or .id == 198) and .raw.value > 0) | "\(.name): \(.raw.value)"]
             + (if (.smart_status.passed // true) then [] else ["SMART overall health check FAILED"] end)),
    checkedAt: $at
  }' > "$OUT/smart-$1.json.tmp" && mv "$OUT/smart-$1.json.tmp" "$OUT/smart-$1.json"
}

smart boot /
smart a "$DRIVE_A"
smart b "$DRIVE_B"

boot=$(disk_of /)
case "$boot" in /dev/mmcblk*) kind=sd ;; /dev/nvme*) kind=nvme ;; *) kind=other ;; esac
printf '{"bootDevice":"%s","bootKind":"%s","checkedAt":"%s"}\n' "$boot" "$kind" "$now" > "$OUT/system.json"
