package com.bandup.database;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.nio.charset.StandardCharsets;

/**
 * Fails when a Modulith upgrade changes its table, so the upgrade gets a deliberate migration
 * instead of a silent schema drift.
 */
class PlatformDriftTest {

    @Test
    void eventPublicationMatchesTheModulithSchema() throws Exception {
        String ours =
                read("db/platform/V1__event_publication.sql")
                        .lines()
                        .filter(line -> !line.startsWith("--"))
                        .reduce("", (a, b) -> a + b + "\n");
        String modulith =
                read("org/springframework/modulith/events/jdbc/schemas/v2/schema-postgresql.sql");
        assertThat(ours.strip()).isEqualTo(modulith.strip());
    }

    private static String read(String path) throws Exception {
        return new ClassPathResource(path).getContentAsString(StandardCharsets.UTF_8);
    }
}
