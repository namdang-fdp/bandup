package com.bandup.common.request;

import com.bandup.common.request.RequestObserver.Failure;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Describes exceptions without their messages: a database or a JSON parser quotes the value it did
 * not like, and that can be an answer or an address.
 */
public final class Failures {
    private static final int OURS = 6;
    private static final int FRAMES = 25;

    private Failures() {}

    public static Failure of(Throwable error) {
        var chain = chain(error);
        var root = chain.getLast();
        String place =
                chain.reversed().stream()
                        .flatMap(at -> Arrays.stream(at.getStackTrace()))
                        .filter(frame -> frame.getClassName().startsWith("com.bandup."))
                        .map(StackTraceElement::toString)
                        .distinct()
                        .limit(OURS)
                        .collect(Collectors.joining("\n"));
        return new Failure(root.getClass().getSimpleName(), place);
    }

    /** For the log: every cause with its first frames. */
    public static String trace(Throwable error) {
        return chain(error).stream()
                .map(at ->
                        at.getClass().getName()
                                + Arrays.stream(at.getStackTrace())
                                        .limit(FRAMES)
                                        .map(frame -> "\n\tat " + frame)
                                        .collect(Collectors.joining()))
                .collect(Collectors.joining("\nCaused by: "));
    }

    private static List<Throwable> chain(Throwable error) {
        var seen = Collections.newSetFromMap(new IdentityHashMap<Throwable, Boolean>());
        var chain = new ArrayList<Throwable>();
        for (var at = error; at != null && seen.add(at); at = at.getCause()) chain.add(at);
        return chain;
    }
}
