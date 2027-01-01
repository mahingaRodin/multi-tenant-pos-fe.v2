FROM node:22.22.0-alpine@sha256:e4bf2a82ad0a4037d28035ae71529873c069b13eb0455466ae0bc13363826e34 AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_BASE_URL=
ARG VITE_REGISTER_DEMO=false
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL VITE_REGISTER_DEMO=$VITE_REGISTER_DEMO
RUN if [ "$VITE_REGISTER_DEMO" = true ] && [ -f public/demo-author.html ]; then export VITE_DEMO_AUTHOR=true; else rm -f public/demo-author.html; fi && npm run build && test -s .output/server/index.mjs

FROM node:22.22.0-alpine@sha256:e4bf2a82ad0a4037d28035ae71529873c069b13eb0455466ae0bc13363826e34 AS web
WORKDIR /app
COPY --from=builder /app/.output ./.output
USER node
ENV PORT=3000 HOST=0.0.0.0
CMD ["node",".output/server/index.mjs"]

FROM nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10 AS proxy
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Existing one-container deployments still listen on 80.
FROM proxy AS standalone
COPY --from=web /usr/local/bin/node /usr/local/bin/node
COPY --from=web /app/.output /app/.output
RUN sed -i 's/web:3000/127.0.0.1:3000/g' /etc/nginx/conf.d/default.conf
ENV PORT=3000 HOST=127.0.0.1
CMD ["sh","-c","node /app/.output/server/index.mjs & exec nginx -g 'daemon off;'"]
