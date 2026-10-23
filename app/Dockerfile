FROM node:20-alpine

# Local development image (docker-compose.yml); production runs on Vercel. openssl: Prisma.
RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .

RUN npx prisma generate

EXPOSE 3000

CMD ["npm", "run", "dev"]
