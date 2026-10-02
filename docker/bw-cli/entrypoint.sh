#!/bin/sh
# Point the CLI at Vaultwarden (only possible while logged out; harmless otherwise), wait for the one-time login
# (bw serve refuses to start without one; see VAULT.md), then serve on loopback. Unlocking happens later, from the
# dashboard, with the master password.
node /forward.mjs &  # attachment links on the public Vaultwarden address (see forward.mjs)
bw config server "${BW_SERVER:-https://vault.internal}" >/dev/null 2>&1 || true
while bw status 2>/dev/null | grep -q '"status":"unauthenticated"'; do
  echo "Waiting for the one-time login: docker exec -it $(hostname) bw login" >&2
  sleep 15
done
exec bw serve --hostname 127.0.0.1 --port "${BW_PORT:-8087}"
