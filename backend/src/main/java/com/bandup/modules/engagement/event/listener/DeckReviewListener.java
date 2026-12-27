package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.engagement.enumType.NotificationType;
import com.bandup.modules.engagement.service.NotificationService;
import com.bandup.modules.vocabulary.event.DeckArchivedEvent;
import com.bandup.modules.vocabulary.event.DeckPublishedEvent;
import com.bandup.modules.vocabulary.event.DeckReturnedEvent;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

/**
 * Tells owners what became of the decks they shared, unless they did it themselves. Decks decided
 * with their whole package are left to {@link PackageDecidedListener}.
 */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckReviewListener {
    NotificationService notifications;

    @ApplicationModuleListener
    void on(DeckPublishedEvent event) {
        if (event.byOwner() || event.packageId() != null) return;
        notifications.addDeck(
                event.id(),
                event.ownerId(),
                NotificationType.DECK_PUBLISHED,
                event.deckId(),
                event.title(),
                null,
                event.publishedAt());
    }

    @ApplicationModuleListener
    void on(DeckReturnedEvent event) {
        if (event.byOwner() || event.packageId() != null) return;
        notifications.addDeck(
                event.id(),
                event.ownerId(),
                NotificationType.DECK_RETURNED,
                event.deckId(),
                event.title(),
                event.note(),
                event.returnedAt());
    }

    @ApplicationModuleListener
    void on(DeckArchivedEvent event) {
        if (event.byOwner() || event.packageId() != null) return;
        notifications.addDeck(
                event.id(),
                event.ownerId(),
                NotificationType.DECK_ARCHIVED,
                event.deckId(),
                event.title(),
                event.note(),
                event.archivedAt());
    }
}
