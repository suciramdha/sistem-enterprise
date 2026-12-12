FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

# Salin seluruh file JavaScript Gateway
COPY *.js ./
COPY .env ./

# Salin folder tools jika tersedia
COPY tools/ ./tools/

EXPOSE 8080

CMD ["node", "--env-file=.env", "index.js"]
