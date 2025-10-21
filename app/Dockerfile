FROM node:18
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm config set strict-ssl false && npm install
COPY . .
CMD ["node", "server.cjs"]
