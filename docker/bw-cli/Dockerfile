# Bitwarden CLI as a local API ("bw serve") for the dashboard's Password Vault. One container per admin.
# It shares the app container's network (network_mode: service:app) and listens on 127.0.0.1 only, so nothing but
# the dashboard can reach it: once unlocked, bw serve hands out secrets without authentication.
FROM node:20-alpine
RUN npm install -g @bitwarden/cli@2026.9.1 && npm cache clean --force
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
