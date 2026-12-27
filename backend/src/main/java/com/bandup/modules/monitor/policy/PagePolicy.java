package com.bandup.modules.monitor.policy;

import java.util.Arrays;
import java.util.stream.Collectors;

/** The web sends patterns. This is the second look, so that no id and no name is ever stored. */
public final class PagePolicy {
    private static final int LONG = 24;

    private PagePolicy() {}

    public static String clean(String page) {
        return Arrays.stream(page.split("/", -1))
                .map(part -> part.length() > LONG || part.matches(".*\\d.*") ? "[id]" : part)
                .collect(Collectors.joining("/"));
    }
}
