FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git gosu ripgrep && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV NODE_ENV=production HOME=/home/node DATA_DIR=/data SANDBOX_DIR=/data/sandbox
COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund

COPY src/ src/
COPY public/ public/
COPY walkthrough/ walkthrough/
COPY data/cards.json data/packs.json data/jingle.json data/missions.json data/agent-deck.json data/frontier-deck.json data/arena-sample.json data/
RUN chmod -R a+rX /app/src /app/public /app/data /app/walkthrough
COPY --chmod=755 scripts/fly-entrypoint.sh /usr/local/bin/fly-entrypoint

# tsx starts esbuild, whose linker can hit concurrent map writes on amd64.
ENV GOMAXPROCS=1
EXPOSE 8788
ENTRYPOINT ["/usr/local/bin/fly-entrypoint"]
CMD ["node", "--import", "tsx", "src/server.ts"]
