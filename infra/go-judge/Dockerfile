# Sandbox cham bai cua CodeArena: go-judge + g++, OpenJDK 17, Python 3.
# Dung debian bookworm vi ban nay con goi openjdk-17.
FROM criyle/go-judge:v1.14.2 AS judge

FROM debian:bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends g++ openjdk-17-jdk-headless python3 curl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /opt
COPY --from=judge /opt/go-judge /opt/go-judge
COPY mount.yaml /opt/mount.yaml
EXPOSE 5050
ENTRYPOINT ["/opt/go-judge"]
