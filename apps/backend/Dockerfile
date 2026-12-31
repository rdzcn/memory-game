FROM node:22-alpine

# Required by the Prisma engines
RUN apk add --no-cache openssl

WORKDIR /app

COPY apps/backend/dist ./apps/backend/dist
COPY apps/backend/package.json ./apps/backend/

# Copy database package files
COPY packages/database/dist ./packages/database/dist
COPY packages/database/package.json ./packages/database/
COPY packages/database/app/prisma ./packages/database/app/prisma
COPY packages/common/dist ./packages/common/dist
COPY packages/common/package.json ./packages/common/

# Copy workspace configuration files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Uses the pnpm version from "packageManager" in package.json
RUN npm install -g "$(node -p "require('./package.json').packageManager")"

# Install only production deps
RUN pnpm install --prod

# Generate the Prisma client with the CLI version from the lockfile
RUN pnpm --filter @memory-game/database db:generate

EXPOSE 4040
CMD ["node", "apps/backend/dist/index.js"]
