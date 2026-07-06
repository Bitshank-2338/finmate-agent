# FinMate Agent — production container
# Build:  docker build -t finmate-agent .
# Run:    docker run -p 3000:3000 -e GEMINI_API_KEY=your_key finmate-agent
#         (omit GEMINI_API_KEY to run in the deterministic local-agent demo mode)

# ---- build stage: compile the Vite SPA and bundle the Express server ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- runtime stage: only the built artifacts and production deps ----
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
# The server bundle (dist/server.cjs) externalizes node_modules, so prod deps are needed.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist

EXPOSE 3000
# PORT is respected by server.ts (defaults to 3000); Cloud Run sets it automatically.
CMD ["node", "dist/server.cjs"]
