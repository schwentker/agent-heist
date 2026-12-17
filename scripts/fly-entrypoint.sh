#!/bin/sh
set -eu
umask 022

mkdir -p "$DATA_DIR/voice" "$DATA_DIR/sfx" "$SANDBOX_DIR"
chown node:node "$DATA_DIR" "$DATA_DIR/voice" "$DATA_DIR/sfx" "$SANDBOX_DIR"

# Fly's MOCK setting selects the default registry profile. Docker callers can override OFFLINE.
export OFFLINE="${OFFLINE:-${MOCK:-0}}"
exec gosu node "$@"
