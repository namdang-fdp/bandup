package com.bandup;

import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.PayloadApplicationEvent;
import org.springframework.transaction.event.TransactionalApplicationListenerAdapter;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Collects events the way another module gets them: after commit. One published outside a
 * transaction never arrives here, as it never reaches an {@code @ApplicationModuleListener}.
 */
public final class CommittedEvents<T> implements AutoCloseable {
    private final List<T> events = Collections.synchronizedList(new ArrayList<>());
    private final ConfigurableApplicationContext context;
    private final TransactionalApplicationListenerAdapter<PayloadApplicationEvent<?>> listener;

    public CommittedEvents(ConfigurableApplicationContext context, Class<T> type) {
        this.context = context;
        // A subclass, so that Spring can read which events it takes. Taking all of them includes
        // the ones about a rollback, and Modulith fails when it has to store the first of those.
        listener =
                new TransactionalApplicationListenerAdapter<PayloadApplicationEvent<?>>(
                        event -> {
                            if (type.isInstance(event.getPayload()))
                                events.add(type.cast(event.getPayload()));
                        }) {};
        // Modulith records who listens when it first sees an event, and refuses a listener without
        // id.
        listener.setListenerId(CommittedEvents.class.getName());
        context.addApplicationListener(listener);
    }

    public List<T> all() {
        return List.copyOf(events);
    }

    @Override
    public void close() {
        context.removeApplicationListener(listener);
    }
}
