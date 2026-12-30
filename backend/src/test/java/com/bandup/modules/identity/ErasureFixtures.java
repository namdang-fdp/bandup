package com.bandup.modules.identity;

import org.springframework.jdbc.core.JdbcTemplate;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;

/**
 * People with something in every table, from src/test/resources/erasure. Each file has what one
 * person owns, then what they do with the things of somebody else.
 *
 * <p>In a file {@code {me}} is the person and {@code {them}} the other one, {@code {id:x}} and
 * {@code {their:x}} the id of a thing they own, {@code {new:x}} one between both, {@code
 * {shared:x}} one of nobody, and {@code {key}} a word that only appears in what the person wrote.
 */
final class ErasureFixtures {
    record Person(String key, UUID id) {
        static Person of(String key) {
            return new Person(key, UUID.nameUUIDFromBytes(bytes("person " + key)));
        }

        UUID thing(String name) {
            return UUID.nameUUIDFromBytes(bytes(name + " of " + key));
        }
    }

    private static final Path FILES = Path.of("src/test/resources/erasure");
    private static final String OTHERS = "-- on the things of others\n";

    /** Whoever a file points at has to be there first. */
    private static final List<String> SCHEMAS =
            List.of(
                    "identity",
                    "content",
                    "practice",
                    "vocabulary",
                    "analytics",
                    "engagement",
                    "community",
                    "room",
                    "intake",
                    "billing",
                    "control",
                    "monitor",
                    "town");

    private static final Pattern THING = Pattern.compile("\\{(id|their|new|shared):([a-z-]+)}");

    private final JdbcTemplate jdbc;

    ErasureFixtures(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    void own(Person me) {
        for (String schema : SCHEMAS) run(part(schema, 0), me, me);
    }

    void meet(Person me, Person them) {
        for (String schema : SCHEMAS) run(part(schema, 1), me, them);
    }

    private static String part(String schema, int index) {
        try {
            var parts = Files.readString(FILES.resolve(schema + ".sql")).split(OTHERS);
            return index < parts.length ? parts[index] : "";
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private void run(String sql, Person me, Person them) {
        String filled = THING.matcher(sql).replaceAll(found -> thing(found, me, them).toString());
        filled =
                filled.replace("{me}", me.id().toString())
                        .replace("{them}", them.id().toString())
                        .replace("{key}", me.key())
                        .replace("{number}", Integer.toString(Math.abs(me.key().hashCode())));
        if (!filled.isBlank()) jdbc.execute(filled);
    }

    private static UUID thing(MatchResult found, Person me, Person them) {
        String name = found.group(2);
        return switch (found.group(1)) {
            case "id" -> me.thing(name);
            case "their" -> them.thing(name);
            case "new" -> me.thing(name + " with " + them.key());
            default -> UUID.nameUUIDFromBytes(bytes("shared " + name));
        };
    }

    /** Every row of every module as JSON, by table. */
    Map<String, List<String>> rows() {
        var rows = new TreeMap<String, List<String>>();
        for (String table : tables())
            rows.put(
                    table,
                    jdbc.queryForList(
                            "SELECT to_jsonb(t)::text FROM " + table + " t ORDER BY 1",
                            String.class));
        return rows;
    }

    List<String> tables() {
        return jdbc.queryForList(
                "SELECT table_schema || '.' || table_name FROM information_schema.tables"
                        + " WHERE table_type = 'BASE TABLE' AND table_name NOT LIKE 'flyway%'"
                        + " AND table_schema NOT IN ('pg_catalog', 'information_schema', 'public')"
                        + " AND table_name NOT LIKE 'jobrunr%' AND table_name <> 'event_publication'"
                        + " ORDER BY 1",
                String.class);
    }

    /** What {@code after} has and {@code before} does not. */
    static Map<String, List<String>> added(
            Map<String, List<String>> before, Map<String, List<String>> after) {
        var added = new TreeMap<String, List<String>>();
        after.forEach((table, rows) -> {
            var left = new ArrayList<>(rows);
            left.removeAll(before.getOrDefault(table, List.of()));
            if (!left.isEmpty()) added.put(table, left);
        });
        return added;
    }

    private static byte[] bytes(String text) {
        return text.getBytes(StandardCharsets.UTF_8);
    }
}
