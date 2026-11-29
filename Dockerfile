FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    SARA_BIND=0.0.0.0 \
    PORT=3000
COPY package.json ./
COPY server.mjs index.html style.css app.mjs audio.mjs care.mjs \
     manifest.webmanifest sw.js icon.svg ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.mjs"]
