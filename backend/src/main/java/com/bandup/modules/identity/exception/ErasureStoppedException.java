package com.bandup.modules.identity.exception;

/** One part of a deletion went wrong. Without the cause, whose message could quote a row. */
public class ErasureStoppedException extends RuntimeException {
    public ErasureStoppedException(String part, String type) {
        super(part + ": " + type);
    }
}
