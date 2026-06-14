FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# Build-time public envs (overridable at compose level too)
ENV NEXT_PUBLIC_GATEWAY_URL=http://localhost:8080
ENV NEXT_PUBLIC_SOCKET_URL=http://localhost:8080

RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start"]
