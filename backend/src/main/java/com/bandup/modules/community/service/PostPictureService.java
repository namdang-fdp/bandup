package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.response.PostPictureResponse;
import com.bandup.modules.community.dto.response.PostUploadResponse;
import com.bandup.modules.community.entity.PostImage;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;

public interface PostPictureService {
    PostUploadResponse createUpload(UUID actorId, UUID postId);

    /**
     * A place for a picture of an article that comes in a package, and has no id yet.
     *
     * @param bulk whether the sender may send large amounts
     */
    PostUploadResponse createUpload(UUID actorId, boolean bulk, String contentType);

    /** Whether this can be the key of an upload. Says nothing about whose it is. */
    boolean isUploadKey(String address);

    /**
     * Stores uploads as {@link #add} does and hands them to {@code save}, which runs outside a
     * transaction. The files go again when it throws or answers false.
     */
    boolean store(UUID actorId, Collection<String> uploadKeys, Predicate<Map<String, Stored>> save);

    record Stored(String objectKey, int width, int height, long sizeBytes) {
        public PostImage of(UUID postId) {
            return new PostImage(postId, objectKey, width, height, sizeBytes);
        }
    }

    /** Stores the picture without what the camera wrote into it. */
    PostPictureResponse add(UUID actorId, UUID postId, String uploadKey);

    /** All pictures of an article with links for the author and reviewers. */
    List<PostPictureResponse> list(UUID postId);

    /** Pictures with their lasting public address. Unknown ids are left out. */
    List<PostPictureResponse> listPublic(Collection<UUID> imageIds);

    /** A link to the file. NOT_FOUND unless a public article shows it. */
    String publicLink(UUID imageId);

    /** Files go once the surrounding transaction is through. */
    void deleteAllBut(UUID postId, Set<UUID> used);
}
