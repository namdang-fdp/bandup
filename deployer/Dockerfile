# The deploy tool: starts the side that does not serve, moves nginx to it and lets the old one
# finish. See deploy/README.md.
FROM docker:29-cli
RUN apk add --no-cache bash curl jq postgresql18-client flock
WORKDIR /deployer
COPY compose.side.yaml deploy.sh ./
# compose.prod.yaml runs it as root, because the Docker socket belongs to root.
USER nobody
HEALTHCHECK NONE
ENTRYPOINT ["bash", "/deployer/deploy.sh"]
