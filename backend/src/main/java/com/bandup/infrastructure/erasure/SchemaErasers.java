package com.bandup.infrastructure.erasure;

import com.bandup.infrastructure.database.ModuleMigrations;
import com.bandup.infrastructure.erasure.SchemaEraser.FileColumn;
import com.bandup.infrastructure.storage.ObjectStorage;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;

/** Gives each module an eraser for its own schema. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SchemaErasers {
    JdbcClient jdbc;
    ObjectStorage storage;
    TransactionTemplate transaction;

    /**
     * @param files every column of the schema that names an object, so a shared file is never
     *     deleted too early
     */
    public SchemaEraser of(String schema, FileColumn... files) {
        var others =
                ModuleMigrations.MODULES.stream().filter(name -> !name.equals(schema)).toList();
        return new SchemaEraser(schema, List.of(files), jdbc, storage, transaction, others);
    }
}
