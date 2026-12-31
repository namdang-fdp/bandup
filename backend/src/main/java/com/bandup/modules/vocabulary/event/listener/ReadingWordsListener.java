package com.bandup.modules.vocabulary.event.listener;

import com.bandup.modules.practice.event.AttemptSubmittedEvent;
import com.bandup.modules.vocabulary.service.ReadingWordsService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/** Runs after the attempt is stored, so nothing here can keep anyone from handing in. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ReadingWordsListener {
    ReadingWordsService words;

    @ApplicationModuleListener
    void on(AttemptSubmittedEvent event) {
        words.enqueue(event.attemptId());
    }
}
