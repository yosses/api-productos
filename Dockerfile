FROM node:22-slim
WORKDIR /code
COPY package*.json ./
RUN npm ci --omit=dev
COPY src src
CMD node src/server.js