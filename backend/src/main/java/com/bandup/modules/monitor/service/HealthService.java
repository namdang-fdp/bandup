package com.bandup.modules.monitor.service;

import com.bandup.infrastructure.health.ServiceHealthAdapter.Check;

import java.util.List;
import java.util.Set;

/** Asks the other services every minute and remembers the answers. */
public interface HealthService {
    void check();

    List<Check> latest();

    /** Services that did not answer three times in a row. */
    Set<String> down();
}
