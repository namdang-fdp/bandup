package com.bandup.database;

import org.springframework.jdbc.core.JdbcTemplate;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Pattern;

/** What docs/architecture/personal-data.md says about each column, table and kind of file. */
public final class PersonalDataInventory {
    public static final Path DOCUMENT = Path.of("../docs/architecture/personal-data.md");

    public enum Fate {
        DELETE("xoá"),
        CLEAR("bỏ mã"),
        KEEP("giữ"),
        EXPIRE("hết hạn"),
        NOBODY("không phải người");

        private final String word;

        Fate(String word) {
            this.word = word;
        }

        static Fate of(String word) {
            for (var fate : values()) if (fate.word.equals(word)) return fate;
            throw new IllegalArgumentException("Unknown fate: " + word);
        }
    }

    private static final Pattern ROW =
            Pattern.compile("^\\| `([^`]+)` \\| ([^|]+) \\| ([^|]+) \\|$", Pattern.MULTILINE);

    /**
     * Columns that could tell who somebody is: ids without a foreign key to something else, and
     * texts whose name sounds like a person, an address or a file.
     */
    private static final String CANDIDATES =
            """
            SELECT n.nspname || '.' || c.relname || '.' || a.attname
            FROM pg_attribute a
            JOIN pg_class c ON c.oid = a.attrelid AND c.relkind = 'r' AND c.relname NOT LIKE 'flyway%'
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE a.attnum > 0 AND NOT a.attisdropped
              AND n.nspname NOT IN ('pg_catalog', 'information_schema')
              AND (c.relname IN ('app_user', 'user') OR a.attname <> 'id')
              AND (format_type(a.atttypid, NULL) IN ('uuid', 'uuid[]', 'inet')
                OR format_type(a.atttypid, NULL) IN ('text', 'character varying')
                  AND a.attname ~* '(^|_)(id|user|owner|author|actor|sender|person|viewer|subject|email|agent|identifier|value|by|key|display|event)(_|$)|Id$|Agent$|Address$'
                OR c.relname = 'user' AND a.attname IN ('name', 'image'))
              AND NOT EXISTS (
                SELECT 1 FROM pg_constraint f
                WHERE f.contype = 'f' AND f.conrelid = a.attrelid AND a.attnum = ANY (f.conkey)
                  AND f.confrelid::regclass::text NOT IN ('identity.app_user', 'auth."user"'))
            """;

    private PersonalDataInventory() {}

    public static Map<String, Fate> read() {
        try {
            var fates = new TreeMap<String, Fate>();
            var rows = ROW.matcher(Files.readString(DOCUMENT));
            while (rows.find())
                if (fates.put(rows.group(1), Fate.of(rows.group(2).strip())) != null)
                    throw new IllegalStateException("Declared twice: " + rows.group(1));
            return fates;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Both services that keep tables next to ours have plain SQL migrations. */
    static void migrateNeighbours(JdbcTemplate jdbc) {
        for (var place :
                Map.of("auth", "../auth/migrations", "ai_cost", "../ai-service/migrations")
                        .entrySet()) {
            jdbc.execute("CREATE SCHEMA " + place.getKey());
            for (var file : files(Path.of(place.getValue()), ".sql")) {
                String sql = "SET search_path TO " + place.getKey() + ";\n" + text(file);
                jdbc.execute(sql + "\n;SET search_path TO DEFAULT");
            }
        }
    }

    static List<String> candidates(JdbcTemplate jdbc) {
        return jdbc.queryForList(CANDIDATES, String.class);
    }

    static List<String> tables(JdbcTemplate jdbc) {
        return jdbc.queryForList(
                "SELECT table_schema || '.' || table_name FROM information_schema.tables"
                        + " WHERE table_type = 'BASE TABLE' AND table_name NOT LIKE 'flyway%'"
                        + " AND table_schema NOT IN ('pg_catalog', 'information_schema')",
                String.class);
    }

    /** Every place in the bucket that some code writes to. */
    static Set<String> prefixes() {
        var purposes = new TreeSet<String>();
        var written =
                Pattern.compile("(?:new UploadPolicy|ObjectStorage\\.(?:newKey|keyOf))\\(([^,)]+)");
        var root = Path.of("src/main/java/com/bandup/modules");
        for (var file : files(root, ".java")) {
            String code = text(file);
            var found = written.matcher(code);
            while (found.find()) {
                String purpose = found.group(1).strip();
                if (purpose.startsWith("\"")) purposes.add(purpose.replace("\"", ""));
                else purposes.addAll(argumentsOf(code, file));
            }
        }
        var prefixes = new TreeSet<String>(Set.of("tmp/", "erasures/"));
        purposes.forEach(purpose -> prefixes.add("media/" + purpose + "/"));
        return prefixes;
    }

    /** A purpose that arrives as a parameter, as in {@code picture("avatar")}. */
    private static Set<String> argumentsOf(String code, Path file) {
        var purposes = new TreeSet<String>();
        var given = Pattern.compile("new Picture\\(\\s*\"([a-z-]+)\"").matcher(code);
        while (given.find()) purposes.add(given.group(1));
        if (purposes.isEmpty()) throw new IllegalStateException("Unknown purpose in " + file);
        return purposes;
    }

    private static List<Path> files(Path root, String suffix) {
        try (var walk = Files.walk(root)) {
            return walk.filter(file -> file.toString().endsWith(suffix)).sorted().toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String text(Path file) {
        try {
            return Files.readString(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
