FROM node:22-slim AS build
RUN corepack enable && corepack prepare pnpm@11.1.3 --activate
WORKDIR /repo
COPY pnpm-workspace.yaml package.json ./
COPY packages ./packages
COPY apps/spectator ./apps/spectator
RUN pnpm install --frozen-lockfile=false
RUN pnpm --filter @crowdmix/spectator build

FROM nginx:alpine
COPY --from=build /repo/apps/spectator/dist /usr/share/nginx/html
COPY --from=build /repo/apps/spectator/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 4174
CMD ["nginx", "-g", "daemon off;"]
