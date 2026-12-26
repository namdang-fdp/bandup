package com.bandup.modules.community.service;

import com.bandup.modules.community.entity.Post;

/** Keeps the public copy. Call it with a locked article, inside the transaction that holds it. */
public interface PostPublishingService {
    /** Copies the author's version to where everyone reads it. */
    void publish(Post post);

    /** Does nothing when the article is not public. */
    void retract(Post post);
}
