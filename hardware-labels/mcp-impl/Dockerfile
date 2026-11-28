# Hardware icons MCP server (stdio).
# Build from the hardware-labels folder so the image can include the catalog:
#   docker build -f mcp-impl/Dockerfile -t hardware-icons-mcp .
# Run with -i (never -t) so stdin and stdout stay a clean MCP channel:
#   docker run -i --rm --network none --read-only --cap-drop ALL hardware-icons-mcp

FROM node:26-slim AS deps
WORKDIR /app/hardware-labels/mcp-impl
COPY mcp-impl/package.json mcp-impl/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

FROM node:26-slim
ENV NODE_ENV=production
# The image mirrors the repository layout, because the server imports ../../catalog.mjs.
WORKDIR /app/hardware-labels
COPY hardware.json catalog.mjs ./
COPY icons ./icons
WORKDIR /app/hardware-labels/mcp-impl
COPY --from=deps /app/hardware-labels/mcp-impl/node_modules ./node_modules
COPY mcp-impl/package.json ./
COPY mcp-impl/src ./src
USER node
CMD ["node", "src/main.ts"]
