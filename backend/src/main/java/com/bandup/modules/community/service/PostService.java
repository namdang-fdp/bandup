package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.request.ListMyPostsRequest;
import com.bandup.modules.community.dto.request.SavePostRequest;
import com.bandup.modules.community.dto.request.SendPostRequest;
import com.bandup.modules.community.dto.response.MyPostResponse;
import com.bandup.modules.community.dto.response.PostDraftResponse;
import com.bandup.modules.community.service.PostPictureService.Stored;

import org.springframework.data.domain.Page;

import java.util.Map;
import java.util.UUID;

/** The author's side of articles. Someone else's article looks like one that does not exist. */
public interface PostService {
    Page<MyPostResponse> listMine(UUID actorId, ListMyPostsRequest request);

    /** Articles that wait, are public or were taken down. For reviewers. */
    Page<MyPostResponse> listSubmitted(ListMyPostsRequest request);

    /** A new empty article, or the one the author opened before and never typed into. */
    PostDraftResponse create(UUID actorId);

    PostDraftResponse get(UUID actorId, UUID postId);

    /** As above for reviewers, with the names of who did what. NOT_FOUND for a draft. */
    PostDraftResponse getSubmitted(UUID postId);

    /** What everyone reads stays as it is, unless the article becomes private. */
    PostDraftResponse save(UUID actorId, UUID postId, int editVersion, SavePostRequest request);

    /** Takes the comments, reactions and pictures along. */
    void delete(UUID actorId, UUID postId);

    PostDraftResponse submit(UUID actorId, UUID postId);

    /**
     * The article of one item of a package. Does nothing when the item has one already.
     *
     * @param limited whether the limits of an ordinary person apply
     * @param pictures the files of the article by their upload key
     * @return whether it made one
     */
    boolean createFromIntake(
            UUID authorId,
            boolean limited,
            UUID itemId,
            SendPostRequest data,
            Map<String, Stored> pictures);

    /**
     * The article as it could be sent, or null when Markdown cannot say what the web made of it.
     */
    SendPostRequest toRequest(UUID authorId, UUID postId);

    /**
     * Replaces an article nobody reads yet. One that waits for a review waits again, as a new
     * submission.
     *
     * @return false when it is no longer {@code before}, or is public by now
     */
    boolean replaceFromIntake(
            UUID authorId,
            UUID postId,
            SendPostRequest before,
            SendPostRequest data,
            Map<String, Stored> pictures);

    /** Does nothing unless it is a draft. Packages have a limit of their own for how often. */
    void submitFromIntake(UUID authorId, boolean limited, UUID postId);

    PostDraftResponse withdraw(UUID actorId, UUID postId);

    /** Back to what everyone reads. */
    PostDraftResponse discard(UUID actorId, UUID postId);
}
