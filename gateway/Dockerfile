FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev
COPY index.js ./
COPY auth.js ./
COPY users.js ./
COPY policy.js ./

EXPOSE 8080

CMD ["node", "index.js"]
