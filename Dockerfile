FROM node:24.24.0-slim AS build
WORKDIR /app
RUN npm i -g pnpm@12.21.0
COPY . .
# The commit, for the link to the source that the licence asks for.
ARG GIT_SHA
RUN test -n "$GIT_SHA" && export GIT_SHA && pnpm install --frozen-lockfile && pnpm build && rm -rf node_modules && pnpm install --frozen-lockfile --prod

FROM node:24.24.0-slim
WORKDIR /app
ENV NODE_ENV=production DB_PATH=/data/bang.db
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/server ./src/server
COPY --from=build /app/src/shared ./src/shared
RUN mkdir /data && chown node:node /data
USER node
CMD ["node", "src/server/index.ts"]
