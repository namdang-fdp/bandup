package com.bandup.infrastructure.erasure;

import java.util.List;

/**
 * One statement that takes a person out of one table. {@code :user} is the person and {@code
 * :nobody} the id that stands for nobody. The condition must no longer match a row once the step
 * was done for it.
 *
 * @param change what to set, or null to delete the rows
 * @param files columns of the deleted rows that name an object in the storage
 */
public record ErasureStep(String table, String change, String condition, List<String> files) {
    public static ErasureStep delete(String table, String condition, String... files) {
        return new ErasureStep(table, null, condition, List.of(files));
    }

    public static ErasureStep update(String table, String change, String condition) {
        return new ErasureStep(table, change, condition, List.of());
    }

    /** The row stays without saying who it was. For columns that need a value. */
    public static ErasureStep anonymise(String table, String column) {
        return update(table, column + " = :nobody", column + " = :user");
    }

    /** As {@link #anonymise}, for columns that may be empty. */
    public static ErasureStep forget(String table, String column) {
        return update(table, column + " = NULL", column + " = :user");
    }
}
