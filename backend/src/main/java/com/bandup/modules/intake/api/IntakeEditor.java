package com.bandup.modules.intake.api;

import com.bandup.modules.intake.api.dto.IntakeContent;

import java.util.UUID;

/**
 * A type whose senders can read, change and delete what they sent. The gate asks only about content
 * of the sender, and calls {@link #replace} only for what nobody else can see yet.
 */
public interface IntakeEditor<T> extends IntakeHandler<T> {
    /**
     * What the content is now, edits on the web included, in the shape it was sent. Of published
     * content it is the {@link IntakeContent#newVersion}, if there is one. Null when the web made
     * something of it that this shape cannot say; then it can only be changed there.
     */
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

    /** Whether published content can be changed with {@link #revise}. */
    default boolean revisable() {
        return false;
    }

    /**
     * Gives published content a new version that waits for a review, or changes the one that is
     * there. What is published stays as it is. When this throws, everything is as before.
     *
     * @return as for {@link #replace}
     */
    default boolean revise(UUID senderId, boolean limited, UUID itemId, T before, T data) {
        throw new UnsupportedOperationException();
    }

    /** Deletes a draft for good, or the new version of published content while it is a draft. */
    void delete(UUID senderId, UUID itemId);
}
