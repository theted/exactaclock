# The site is static files, so the image holds a small web server and nothing else: no Node, no
# npm packages, no tests. For working on the code, `npm start` or the compose file is handier.
FROM nginxinc/nginx-unprivileged:1.30-alpine AS build
WORKDIR /tmp/site
COPY . .
# The same script the deploy uses, so the image publishes exactly what the site does.
RUN sh scripts/build.sh dist

FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY --from=build /tmp/site/dist /usr/share/nginx/html
# Runs as the unprivileged "nginx" user, on a port that needs no privileges.
EXPOSE 8080
