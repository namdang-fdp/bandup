package com.bandup.infrastructure.side;

/**
 * This backend now runs the clocks and the jobs. Whatever a start has to change in the database
 * belongs in a listener of this and not in the start of a bean: a backend that waits for its turn
 * starts too, next to the one that serves.
 *
 * @param unfinished whoever did the work before went away without handing it over
 */
public record WorkStarted(boolean unfinished) {}
