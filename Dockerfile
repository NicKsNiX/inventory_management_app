FROM node:20-alpine AS builder
WORKDIR /app
ENV NODE_ENV=production

# Enable Corepack and ensure yarn is available
RUN corepack enable && corepack prepare yarn@stable --activate

# Copy package metadata first for better caching
COPY package.json yarn.lock* ./

# Copy rest of the sources
COPY . .

# Install deps and build
RUN yarn install --immutable --immutable-cache || yarn install
RUN yarn build

FROM nginx:alpine AS runner
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
