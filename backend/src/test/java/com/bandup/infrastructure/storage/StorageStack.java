package com.bandup.infrastructure.storage;

import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.Network;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.lifecycle.Startables;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;

import java.io.IOException;
import java.net.InetAddress;
import java.util.List;
import java.util.UUID;

import okhttp3.Dns;
import okhttp3.OkHttpClient;

/** One shared MinIO behind the repository's own Caddyfile for the whole test run. */
public final class StorageStack {
    public static final String BUCKET = "bandup-media";
    public static final String ACCESS_KEY = "bandup";
    public static final String SECRET_KEY = UUID.randomUUID().toString();

    private static final String IMAGE =
            "pgsty/minio@sha256:b6bfe7239bfc83fb90d31612d9704d86039dd714f7904b3f1ad68f211e602372";
    private static final String ROOT_USER = "bootstrap";
    private static final String ROOT_PASSWORD = UUID.randomUUID().toString();
    private static final Network NETWORK = Network.newNetwork();

    private static final GenericContainer<?> MINIO =
            new GenericContainer<>(DockerImageName.parse(IMAGE))
                    .withNetwork(NETWORK)
                    .withNetworkAliases("minio")
                    .withExposedPorts(9000)
                    .withEnv("MINIO_ROOT_USER", ROOT_USER)
                    .withEnv("MINIO_ROOT_PASSWORD", ROOT_PASSWORD)
                    .withEnv("MINIO_URL", "http://localhost:9000")
                    .withEnv("STORAGE_BUCKET", BUCKET)
                    .withEnv("STORAGE_ACCESS_KEY", ACCESS_KEY)
                    .withEnv("STORAGE_SECRET_KEY", SECRET_KEY)
                    .withCopyFileToContainer(MountableFile.forHostPath("storage"), "/storage")
                    .withCommand("server", "/data")
                    .waitingFor(Wait.forHttp("/minio/health/ready").forPort(9000));

    private static final GenericContainer<?> CADDY =
            new GenericContainer<>(DockerImageName.parse("caddy:2.10.2-alpine"))
                    .withNetwork(NETWORK)
                    .withExposedPorts(3000)
                    .withCopyFileToContainer(
                            MountableFile.forHostPath("../auth/Caddyfile"), "/etc/caddy/Caddyfile");

    static {
        Startables.deepStart(MINIO, CADDY).join();
        provision();
    }

    private StorageStack() {}

    /** Resolves media.localhost itself, so tests do not depend on the host's resolver. */
    public static OkHttpClient http() {
        Dns dns =
                host ->
                        host.equals("media.localhost")
                                ? List.of(InetAddress.getByName("127.0.0.1"))
                                : Dns.SYSTEM.lookup(host);
        return new OkHttpClient.Builder().dns(dns).build();
    }

    public static String endpoint() {
        return "http://" + MINIO.getHost() + ":" + MINIO.getMappedPort(9000);
    }

    public static String publicUrl() {
        return "http://media.localhost:" + CADDY.getMappedPort(3000);
    }

    public static String provision() {
        return run("sh", "/storage/provision.sh");
    }

    public static String run(String... command) {
        try {
            var result = MINIO.execInContainer(command);
            if (result.getExitCode() != 0) throw new IllegalStateException(result.getStderr());
            return result.getStdout();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
