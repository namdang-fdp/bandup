package com.bandup.common.config;

/**
 * Marks a request body that may be longer than the JSON of other routes. The route must limit the
 * size by caller, as TokenFilter does.
 */
public interface LargeJson {}
