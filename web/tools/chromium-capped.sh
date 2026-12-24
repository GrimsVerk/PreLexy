#!/usr/bin/env bash
# Chromium for tests, all of them together inside one CPU and memory budget, so parallel test runs
# can't slow down the rest of the machine. Without systemd it is plain Chromium.
browser=${CHROMIUM:-/usr/bin/chromium}
command -v systemd-run >/dev/null || exec "$browser" "$@"
systemctl --user set-property --runtime prelexy.slice CPUQuota="${PRELEXY_CPU:-1000%}" MemoryMax="${PRELEXY_MEM:-8G}" 2>/dev/null
# Chromium asks systemd over D-Bus for a scope of its own, which would take it out of the budget;
# a bus address that leads nowhere keeps it inside.
exec systemd-run --user --scope --quiet --collect --slice=prelexy.slice --nice=10 -- \
  env DBUS_SESSION_BUS_ADDRESS=unix:path=/nonexistent "$browser" "$@"
