package com.bandup.infrastructure.database;

import org.flywaydb.core.api.FlywayException;
import org.flywaydb.core.api.callback.Callback;
import org.flywaydb.core.api.callback.Context;
import org.flywaydb.core.api.callback.Event;

import java.sql.SQLException;

/**
 * The previous version still serves while a release migrates. A migration that cannot get its lock
 * soon gives up, because everybody who comes after it waits in the same queue.
 */
class LockTimeout implements Callback {

    @Override
    public boolean supports(Event event, Context context) {
        return event == Event.BEFORE_EACH_MIGRATE;
    }

    @Override
    public boolean canHandleInTransaction(Event event, Context context) {
        return true;
    }

    @Override
    public void handle(Event event, Context context) {
        try (var statement = context.getConnection().createStatement()) {
            statement.execute("SET LOCAL lock_timeout = '5s'");
        } catch (SQLException e) {
            throw new FlywayException("The lock timeout was not set", e);
        }
    }

    @Override
    public String getCallbackName() {
        return "lock timeout";
    }
}
