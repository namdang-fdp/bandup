package com.bandup.modules.practice.event.listener;

import com.bandup.modules.content.event.PartUpdatedEvent;
import com.bandup.modules.practice.listening.service.ClipService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** A clip is named and filed like the part it comes from. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PartUpdatedListener {
    ClipService clips;

    @ApplicationModuleListener
    void on(PartUpdatedEvent event) {
        clips.reread(event.testId());
    }
}
