package com.bandup.modules.community.dto.response;

/** How many people chose each reaction. */
public record PostReactionsResponse(long like, long love, long insightful) {
    public long total() {
        return like + love + insightful;
    }
}
