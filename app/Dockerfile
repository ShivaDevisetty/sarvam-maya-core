FROM node:20-alpine

# openssl: Prisma. Backups (Settings > Data & Storage): restic (encrypted snapshots), rclone (cloud copies),
# sqlite (Vaultwarden's safe .backup), postgresql16-client (pg_dump / pg_restore). All free, all in Alpine.
RUN apk add --no-cache openssl restic rclone sqlite postgresql16-client

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .

RUN npx prisma generate

EXPOSE 3000

CMD ["npm", "run", "dev"]
