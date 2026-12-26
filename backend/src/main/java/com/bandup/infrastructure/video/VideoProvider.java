package com.bandup.infrastructure.video;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.OptionalLong;
import java.util.Set;

/**
 * Whoever forwards the media of a call. Study rooms know nothing else about them, so replacing
 * Cloudflare means a second implementation here and a second {@code CallConnection} in the browser
 * (ADR-014).
 *
 * <p>A line is one browser's connection to the provider. Its name stays on the server: whoever
 * knows it could be handed media of that line. Never call this inside a transaction.
 */
public interface VideoProvider {
    /** How sharp a camera arrives. A camera sends both, the viewer gets one of them. */
    enum Layer {
        HIGH,
        LOW
    }

    /** Where a browser finds a way through its network. The credentials end by themselves. */
    record IceServer(List<String> urls, String username, String credential) {}

    record Admission(String line, List<IceServer> iceServers) {}

    /** Something a browser sends. {@code mid} is its place in the SDP, {@code name} is ours. */
    record Outgoing(String mid, String name) {}

    /**
     * Something a browser wants to get.
     *
     * @param line the line of whoever sends it
     * @param layer null when it is sent in one quality only
     */
    record Incoming(String line, String name, Layer layer) {}

    /** Null when that one cannot be had right now. */
    record Place(String name, String mid) {}

    /**
     * @param offer what the browser has to answer, or null when nothing changed for it
     */
    record Delivery(String offer, List<Place> places) {}

    /** False without keys. Every other method then throws. */
    boolean available();

    Admission admit();

    /** Returns the answer to the browser's offer. */
    String publish(String line, String offer, List<Outgoing> tracks);

    Delivery subscribe(String line, List<Incoming> tracks);

    /** The browser's answer to the last {@link Delivery}. */
    void answer(String line, String sdp);

    /** Another quality on a place that is already there. */
    void prefer(String line, String mid, Incoming track);

    /** The browser gives these places back. Returns the answer to its offer. */
    String close(String line, String offer, Collection<String> mids);

    /** Ends them without asking the browser. Places that are gone already are fine. */
    void cut(String line, Set<String> mids);

    /** Bytes sent to browsers since then as the provider counted them, or empty if unknown. */
    OptionalLong measuredBytes(Instant since, Instant until);
}
