package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.response.PostPictureResponse;
import com.bandup.modules.community.dto.response.PostUploadResponse;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface PostPictureService {
    PostUploadResponse createUpload(UUID actorId, UUID postId);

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
