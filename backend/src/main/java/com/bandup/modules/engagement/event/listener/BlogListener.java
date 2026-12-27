package com.bandup.modules.engagement.event.listener;

import com.bandup.modules.community.event.CommentAddedEvent;
import com.bandup.modules.community.event.PostPublishedEvent;
import com.bandup.modules.community.event.PostRemovedEvent;
import com.bandup.modules.community.event.PostReturnedEvent;
import com.bandup.modules.engagement.enumType.NotificationType;
import com.bandup.modules.engagement.service.NotificationService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Tells authors what became of their articles, and learners who wrote back to them. */
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BlogListener {
    NotificationService notifications;

    @ApplicationModuleListener
    void on(PostPublishedEvent event) {
        if (event.byAuthor() || event.packageId() != null) return;
        notifications.addPost(
                event.id(),
                event.authorId(),
                NotificationType.POST_PUBLISHED,
                event.postId(),
                event.slug(),
                event.title(),
                null,
                event.publishedAt());
    }

    @ApplicationModuleListener
    void on(PostReturnedEvent event) {
        if (event.byAuthor() || event.packageId() != null) return;
        notifications.addPost(
                event.id(),
                event.authorId(),
                NotificationType.POST_RETURNED,
                event.postId(),
                null,
                event.title(),
                event.note(),
                event.returnedAt());
    }

    @ApplicationModuleListener
    void on(PostRemovedEvent event) {
        if (event.byAuthor() || event.packageId() != null) return;
        notifications.addPost(
                event.id(),
                event.authorId(),
                NotificationType.POST_REMOVED,
                event.postId(),
                null,
                event.title(),
                event.note(),
                event.removedAt());
    }

    @ApplicationModuleListener
    void on(CommentAddedEvent event) {
        var writer = event.authorId();
        var answered = event.answeredId();
        var postAuthor = event.postAuthorId();
        if (answered != null && !answered.equals(writer))
            add(answered, NotificationType.COMMENT_ANSWERED, event);
        // One comment is news once: whoever was answered does not hear of it twice.
        if (postAuthor != null && !postAuthor.equals(writer) && !postAuthor.equals(answered))
            add(postAuthor, NotificationType.POST_COMMENTED, event);
    }

    private void add(UUID userId, NotificationType type, CommentAddedEvent event) {
        notifications.addComment(
                event.id(),
                userId,
                type,
                event.postId(),
                event.postSlug(),
                event.testId(),
                event.title(),
                event.createdAt());
    }
}
