package com.bandup.common.response;

/** Goes into ApiResponse.meta next to a page of data. The first page is 0. */
public record PageResponse(int page, int size, long total) {}
