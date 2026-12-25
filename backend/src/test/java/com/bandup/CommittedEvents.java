package com.bandup;

import org.springframework.context.ApplicationEvent;
import org.springframework.context.ApplicationListener;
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
    private final ApplicationListener<ApplicationEvent> listener;

    public CommittedEvents(ConfigurableApplicationContext context, Class<T> type) {
        this.context = context;
        listener =
                new TransactionalApplicationListenerAdapter<>(event -> {
                    if (event instanceof PayloadApplicationEvent<?> payload
                            && type.isInstance(payload.getPayload()))
                        events.add(type.cast(payload.getPayload()));
                });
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
