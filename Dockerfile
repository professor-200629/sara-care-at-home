FROM node:22-alpine
WORKDIR /app
COPY server.mjs .
COPY index.html style.css app.mjs audio.mjs care.mjs ./
USER node
EXPOSE 3000
CMD ["node", "server.mjs"]
