package com.bandup.infrastructure.erasure;

import com.bandup.infrastructure.storage.ObjectStorage;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.regex.Pattern;

/**
 * Takes one person out of the tables of one schema, a thousand rows at a time. It cannot reach the
 * tables of another module: names have no schema, and only its own is searched.
 */
public final class SchemaEraser {
    /** A column of the schema that names an object in the storage. */
    public record FileColumn(String table, String column) {}

    /** Stands for whoever is gone where a column needs a value. Never the id of a person. */
    public static final UUID NOBODY = new UUID(0, 0);

    private static final int BATCH = 1000;
    private static final Pattern IDENTIFIER = Pattern.compile("[a-z_]+");

    private final String schema;
    private final List<FileColumn> files;
    private final JdbcClient jdbc;
    private final ObjectStorage storage;
    private final TransactionTemplate transaction;
    private final Pattern foreign;

    SchemaEraser(
            String schema,
            List<FileColumn> files,
            JdbcClient jdbc,
            ObjectStorage storage,
            TransactionTemplate transaction,
            List<String> otherSchemas) {
        if (!IDENTIFIER.matcher(schema).matches()) throw new IllegalArgumentException(schema);
        this.schema = schema;
        this.files = files;
        this.jdbc = jdbc;
        this.storage = storage;
        this.transaction = transaction;
        foreign = Pattern.compile("\\b(" + String.join("|", otherSchemas) + ")\\s*\\.");
    }

    public long count(String table, String condition, UUID userId) {
        return transaction.execute(status -> {
            enter();
            return jdbc.sql(own("SELECT count(*) FROM " + table + " WHERE " + condition))
                    .param("user", userId)
                    .query(Long.class)
                    .single();
        });
    }

    public void run(UUID userId, List<ErasureStep> steps) {
        for (var step : steps) {
            int changed;
            do changed = transaction.execute(status -> batch(userId, step));
            while (changed > 0);
        }
    }

    private int batch(UUID userId, ErasureStep step) {
        enter();
        String rows = " WHERE ctid = ANY (ARRAY(" + chosen(step, "ctid") + "))";
        if (step.change() != null)
            return jdbc.sql(own("UPDATE " + step.table() + " SET " + step.change() + rows))
                    .param("user", userId)
                    .param("nobody", NOBODY)
                    .update();
        String delete = "DELETE FROM " + step.table() + rows;
        if (step.files().isEmpty()) return jdbc.sql(own(delete)).param("user", userId).update();
        var gone =
                jdbc.sql(own(delete + " RETURNING " + String.join(", ", step.files())))
                        .param("user", userId)
                        .query()
                        .listOfRows();
        // In the same transaction, so a crash leaves either the row or the note.
        for (var row : gone)
            for (var key : row.values()) if (key != null) note(userId, key.toString());
        return gone.size();
    }

    /**
     * Deletes the matching rows by id, a few at a time, and hands the ids over in the transaction
     * that deletes them. For what other modules have to hear about.
     */
    public void delete(UUID userId, ErasureStep step, Consumer<List<UUID>> before) {
        while (Boolean.TRUE.equals(
                transaction.execute(status -> {
                    enter();
                    var ids =
                            jdbc.sql(own(chosen(step, "id")))
                                    .param("user", userId)
                                    .query(UUID.class)
                                    .list();
                    if (ids.isEmpty()) return false;
                    before.accept(ids);
                    // The event registry does its own work in between.
                    enter();
                    var gone =
                            jdbc.sql(
                                            own(
                                                    "DELETE FROM "
                                                            + step.table()
                                                            + " WHERE id = ANY (:ids)"
                                                            + returning(step)))
                                    .param("ids", ids.toArray(UUID[]::new))
                                    .query()
                                    .listOfRows();
                    for (var row : gone)
                        for (String column : step.files())
                            if (row.get(column) != null) note(userId, row.get(column).toString());
                    return true;
                }))) {
            // Until there is none left.
        }
    }

    private static String returning(ErasureStep step) {
        return " RETURNING id" + step.files().stream().map(", "::concat).reduce("", String::concat);
    }

    private static String chosen(ErasureStep step, String column) {
        return "SELECT "
                + column
                + " FROM "
                + step.table()
                + " WHERE "
                + step.condition()
                + " LIMIT "
                + BATCH
                + " FOR UPDATE";
    }

    private void note(UUID userId, String key) {
        jdbc.sql(
                        "INSERT INTO platform.erased_object (user_id, schema_name, object_key)"
                                + " VALUES (:user, :schema, :key) ON CONFLICT DO NOTHING")
                .param("user", userId)
                .param("schema", schema)
                .param("key", key)
                .update();
    }

    /**
     * Deletes the files whose rows went, also those of an earlier run that stopped. A file that
     * another row still names stays: tests and decks share theirs with their copies.
     */
    public void deleteFiles(UUID userId) {
        var keys =
                jdbc.sql(
                                "SELECT object_key FROM platform.erased_object"
                                        + " WHERE user_id = :user AND schema_name = :schema")
                        .param("user", userId)
                        .param("schema", schema)
                        .query(String.class)
                        .list();
        for (String key : keys) {
            if (!used(key)) storage.delete(key);
            jdbc.sql(
                            "DELETE FROM platform.erased_object WHERE user_id = :user"
                                    + " AND schema_name = :schema AND object_key = :key")
                    .param("user", userId)
                    .param("schema", schema)
                    .param("key", key)
                    .update();
        }
    }

    private boolean used(String key) {
        return Boolean.TRUE.equals(
                transaction.execute(status -> {
                    enter();
                    return files.stream()
                            .anyMatch(file ->
                                    jdbc.sql(
                                                    own(
                                                            "SELECT EXISTS (SELECT 1 FROM "
                                                                    + file.table()
                                                                    + " WHERE "
                                                                    + file.column()
                                                                    + " = :key)"))
                                            .param("key", key)
                                            .query(Boolean.class)
                                            .single());
                }));
    }

    /** From here to the end of the transaction a table without a schema is one of this module. */
    private void enter() {
        jdbc.sql("SELECT set_config('search_path', :schema, true)")
                .param("schema", schema)
                .query(String.class)
                .single();
    }

    private String own(String sql) {
        if (foreign.matcher(sql).find())
            throw new IllegalArgumentException("A module erases only its own schema: " + sql);
        return sql;
    }
}
