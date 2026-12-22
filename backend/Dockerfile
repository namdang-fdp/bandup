# syntax=docker/dockerfile:1

FROM eclipse-temurin:25-jdk-jammy AS build
WORKDIR /build
# Without unzip, mvnw downloads the .tar.gz, which fails the checksum pinned for the .zip.
RUN apt-get update && apt-get install -y --no-install-recommends unzip
# CI passes its mirror: Maven Central rate-limits shared runner IPs. Empty means Maven Central.
ARG MVNW_REPOURL=
RUN printf '<settings>%s</settings>' "${MVNW_REPOURL:+<mirrors><mirror><id>mirror</id><mirrorOf>central</mirrorOf><url>$MVNW_REPOURL</url></mirror></mirrors>}" > /settings.xml
COPY --chmod=0755 mvnw mvnw
COPY .mvn/ .mvn/
COPY pom.xml pom.xml
COPY config/ config/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -s /settings.xml dependency:go-offline
COPY src src/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -s /settings.xml package -DskipTests \
    && mv target/backend-*.jar target/app.jar

# Split the jar into layers so a code-only change re-pushes just the small application layer.
FROM eclipse-temurin:25-jdk-jammy AS extract
WORKDIR /extract
COPY --from=build /build/target/app.jar app.jar
RUN java -Djarmode=tools -jar app.jar extract --layers --launcher --destination extracted

FROM eclipse-temurin:25-jre-jammy AS final
WORKDIR /app
ARG UID=10001
RUN adduser --disabled-password --gecos "" --home "/nonexistent" --shell "/sbin/nologin" --no-create-home --uid "${UID}" appuser
COPY --from=extract /extract/extracted/dependencies/ ./
COPY --from=extract /extract/extracted/spring-boot-loader/ ./
COPY --from=extract /extract/extracted/snapshot-dependencies/ ./
COPY --from=extract /extract/extracted/application/ ./
USER appuser
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/8080 && printf 'GET /actuator/health HTTP/1.0\\r\\n\\r\\n' >&3 && grep -q '\"status\":\"UP\"' <&3"]
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
