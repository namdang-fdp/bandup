package com.bandup.modules.practice.service;

import java.util.UUID;

/** Test fixture standing in for a service that records pending work and publishes an event. */
public interface FixtureTaskService {

    /** Inserts a PENDING task and publishes the event in one transaction. */
    UUID request(String input);

    /** Same as {@link #request} but rolls the transaction back after publishing. */
    UUID requestThenFail(String input);
}
