package com.bandup.modules.monitor.service;

import com.bandup.modules.monitor.entity.RouteTally;

import java.util.Map;

/** Counts calls in memory and writes them down every minute. */
public interface CallCounterService {
    /** A crash loses at most what came after the last call of this. */
    void flush();

    /** The last ten minutes by route, as "GET /api/v1/tests". */
    Map<String, RouteTally> recent();
}
