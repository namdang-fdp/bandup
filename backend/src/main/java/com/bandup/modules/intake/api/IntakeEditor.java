package com.bandup.modules.intake.api;

import java.util.UUID;

/**
 * A type whose senders can read, change and delete what they sent. The gate asks only about content
 * of the sender, and calls {@link #replace} and {@link #delete} only for what nobody else can see
 * yet.
 */
public interface IntakeEditor<T> extends IntakeHandler<T> {
    /** What the content is now, edits on the web included, in the shape it was sent. */
    T read(UUID senderId, UUID itemId);

    /**
     * Replaces the content. When it was waiting for a review it waits again, as a new submission,
     * so nobody approves what they have not seen.
     *
     * @param limited as for {@link #create}
     * @param before what {@link #read} gave when the change was made
     * @return false when the content is no longer {@code before}; nothing was changed then
     */
    boolean replace(UUID senderId, boolean limited, UUID itemId, T before, T data);

    /** Deletes a draft for good. */
    void delete(UUID senderId, UUID itemId);
}
