package com.bandup.infrastructure.realtime;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * One open socket. Sending never waits for the client: frames queue here and one virtual thread
 * writes them in order, so a slow phone cannot hold up a request or anybody else.
 */
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
class RealtimeConnection {
    private static final int WAITING_FRAMES = 200;
    private static final int MOVES_A_MINUTE = 360;

    final WebSocketSession session;
    final UUID userId;

    /** Proves the session again at every recheck. Never logged. */
    final String cookie;

    final Instant openedAt = Instant.now();
    final Set<String> topics = ConcurrentHashMap.newKeySet();
    final LinkedBlockingQueue<TextMessage> waiting = new LinkedBlockingQueue<>(WAITING_FRAMES);
    final AtomicBoolean writing = new AtomicBoolean();
    final AtomicInteger moves = new AtomicInteger();
    volatile long minute;
    volatile Instant heardAt = Instant.now();
    volatile Instant checkedAt = Instant.now();

    WebSocketSession session() {
        return session;
    }

    UUID userId() {
        return userId;
    }

    String cookie() {
        return cookie;
    }

    Set<String> topics() {
        return topics;
    }

    Instant openedAt() {
        return openedAt;
    }

    Instant heardAt() {
        return heardAt;
    }

    void heard() {
        heardAt = Instant.now();
    }

    /** Counted here: at this rate Redis would have more to do than the sockets. */
    boolean mayMove() {
        long now = Instant.now().getEpochSecond() / 60;
        if (now != minute) {
            minute = now;
            moves.set(0);
        }
        return moves.incrementAndGet() <= MOVES_A_MINUTE;
    }

    Instant checkedAt() {
        return checkedAt;
    }

    void checked() {
        checkedAt = Instant.now();
    }

    void send(TextMessage frame) {
        if (!waiting.offer(frame)) {
            // Too far behind to catch up. The client opens a new socket and loads what it missed.
            close(CloseStatus.SESSION_NOT_RELIABLE);
            return;
        }
        if (writing.compareAndSet(false, true)) Thread.startVirtualThread(this::write);
    }

    private void write() {
        do {
            try {
                for (var next = waiting.poll(); next != null; next = waiting.poll())
                    if (session.isOpen()) session.sendMessage(next);
            } catch (IOException | IllegalStateException e) {
                waiting.clear();
                close(CloseStatus.SESSION_NOT_RELIABLE);
            } finally {
                writing.set(false);
            }
            // A frame may have come between the last poll and the line above.
        } while (!waiting.isEmpty() && writing.compareAndSet(false, true));
    }

    void close(CloseStatus status) {
        Thread.startVirtualThread(() -> {
            try {
                session.close(status);
            } catch (IOException e) {
                // Already gone, which is what we wanted.
            }
        });
    }
}
