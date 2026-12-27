package com.bandup.common.request;

import java.util.UUID;

/** Told about every answered call. Runs on the request's thread, so it only counts. */
public interface RequestObserver {
    /**
     * @param route a pattern such as /api/v1/tests/{id}, or {@link RequestLogFilter#UNKNOWN}
     * @param userId null without a session
     * @param failure null unless something unexpected happened
     */
    record Call(
            String requestId,
            String method,
            String route,
            int status,
            long ms,
            UUID userId,
            Failure failure) {}

    /** What broke and where, without the message, which could quote what somebody wrote. */
    record Failure(String kind, String place) {}

    void observe(Call call);
}
