package com.bandup;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class NoLegacyReferenceTest {

    // Split so this file never matches itself.
    private static final List<String> FORBIDDEN = List.of("com.project." + "Band_Up", "backend-" + "legacy");

    static List<Path> offenders(Path root) throws IOException {
        try (Stream<Path> files = Stream.of(root.resolve("src"), root.resolve("pom.xml"), root.resolve("Dockerfile"))
                .filter(Files::exists)
                .flatMap(NoLegacyReferenceTest::walk)) {
            return files.filter(Files::isRegularFile).filter(NoLegacyReferenceTest::mentionsLegacy).toList();
        }
    }

    private static Stream<Path> walk(Path p) {
        try {
            return Files.walk(p);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static boolean mentionsLegacy(Path file) {
        try {
            String text = Files.readString(file);
            return FORBIDDEN.stream().anyMatch(text::contains);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Test
    void backendTree_hasNoLegacyReferences() throws IOException {
        assertThat(offenders(Path.of("."))).isEmpty();
    }

    @Test
    void offenders_findsPlantedReference(@TempDir Path root) throws IOException {
        Path planted = Files.createDirectories(root.resolve("src")).resolve("X.java");
        Files.writeString(planted, "import " + FORBIDDEN.get(0) + ".X;");
        assertThat(offenders(root)).containsExactly(planted);
    }
}
