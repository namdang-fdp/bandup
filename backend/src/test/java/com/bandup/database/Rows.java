package com.bandup.database;

import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Inserts one valid row into any table. Every NOT NULL column is filled from its type; foreign-key
 * parents are created recursively; a text column with an IN-list CHECK takes the first allowed value.
 * A test names only the column it is probing.
 */
final class Rows {

    /** Override value meaning "create a parent row and reference it". */
    static final Object PARENT = new Object();
    /** Override value meaning SQL NULL. */
    static final Object NULL = new Object();

    private static final Pattern FIRST_LITERAL = Pattern.compile("'([^']*)'::text");

    private final JdbcTemplate jdbc;

    Rows(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    Map<String, String> insert(String table, Map<String, Object> overrides) {
        var columns = jdbc.queryForList(
                "SELECT a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, a.attnotnull AS required"
                        + " FROM pg_attribute a WHERE a.attrelid = ?::regclass AND a.attnum > 0 AND NOT a.attisdropped"
                        + " ORDER BY a.attnum",
                table);
        Map<String, String> parents = new LinkedHashMap<>();
        jdbc.queryForList(
                        "SELECT a.attname AS col, c.confrelid::regclass::text AS parent FROM pg_constraint c"
                                + " JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]"
                                + " WHERE c.conrelid = ?::regclass AND c.contype = 'f' AND array_length(c.conkey, 1) = 1",
                        table)
                .forEach(r -> parents.put((String) r.get("col"), (String) r.get("parent")));
        Map<String, String> firstAllowed = new LinkedHashMap<>();
        jdbc.queryForList(
                        "SELECT a.attname AS col, pg_get_constraintdef(c.oid) AS def FROM pg_constraint c"
                                + " JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]"
                                + " WHERE c.conrelid = ?::regclass AND c.contype = 'c' AND array_length(c.conkey, 1) = 1",
                        table)
                .forEach(r -> {
                    var m = FIRST_LITERAL.matcher((String) r.get("def"));
                    if (m.find()) {
                        firstAllowed.putIfAbsent((String) r.get("col"), m.group(1));
                    }
                });

        List<String> names = new ArrayList<>();
        List<String> placeholders = new ArrayList<>();
        List<Object> params = new ArrayList<>();
        Map<String, String> inserted = new LinkedHashMap<>();
        for (var column : columns) {
            String name = (String) column.get("name");
            String type = (String) column.get("type");
            boolean required = (Boolean) column.get("required");
            String value;
            if (overrides.containsKey(name)) {
                Object o = overrides.get(name);
                value = o == NULL ? null : o == PARENT ? parentId(parents.get(name)) : o.toString();
            } else if (!required) {
                continue;
            } else if (parents.containsKey(name)) {
                value = parentId(parents.get(name));
            } else if (firstAllowed.containsKey(name)) {
                value = firstAllowed.get(name);
            } else {
                value = defaultFor(type);
            }
            names.add(name);
            placeholders.add("CAST(? AS " + type + ")");
            params.add(value);
            inserted.put(name, value);
        }
        jdbc.update(
                "INSERT INTO " + table + " (" + String.join(", ", names) + ") VALUES (" + String.join(", ", placeholders) + ")",
                params.toArray());
        return inserted;
    }

    Map<String, String> insert(String table) {
        return insert(table, Map.of());
    }

    private String parentId(String parentTable) {
        return insert(parentTable).get("id");
    }

    private static String defaultFor(String type) {
        return switch (type) {
            case "uuid" -> UUID.randomUUID().toString();
            case "text" -> "t-" + UUID.randomUUID();
            case "boolean" -> "false";
            case "date" -> "2026-01-01";
            case "timestamp with time zone" -> "2026-01-01 00:00:00+00";
            case "time without time zone" -> "00:00";
            case "jsonb" -> "{}";
            default -> {
                if (type.equals("bigint")) {
                    // random, so a UNIQUE bigint column (order_code) never collides between rows
                    yield Long.toString(java.util.concurrent.ThreadLocalRandom.current().nextLong(1, Long.MAX_VALUE));
                }
                if (type.equals("integer") || type.startsWith("numeric")) {
                    yield "1";
                }
                throw new IllegalArgumentException("No default for column type " + type);
            }
        };
    }

    /** The five-character SQLSTATE of the first {@link SQLException} in the cause chain, or null. */
    static String sqlState(Throwable t) {
        for (; t != null; t = t.getCause()) {
            if (t instanceof SQLException e) {
                return e.getSQLState();
            }
        }
        return null;
    }
}
