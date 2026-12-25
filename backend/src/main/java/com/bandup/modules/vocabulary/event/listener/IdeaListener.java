package com.bandup.modules.vocabulary.event.listener;

import com.bandup.modules.vocabulary.event.IdeaSubmittedEvent;
import com.bandup.modules.vocabulary.service.IdeaService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** May run twice for one event. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdeaListener {
    IdeaService ideas;

    @ApplicationModuleListener
    void on(IdeaSubmittedEvent event) {
        ideas.enqueue(event.exerciseId());
    }
}
