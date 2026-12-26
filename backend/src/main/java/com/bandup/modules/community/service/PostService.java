package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.request.ListMyPostsRequest;
import com.bandup.modules.community.dto.request.SavePostRequest;
import com.bandup.modules.community.dto.response.MyPostResponse;
import com.bandup.modules.community.dto.response.PostDraftResponse;

import org.springframework.data.domain.Page;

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

    PostDraftResponse withdraw(UUID actorId, UUID postId);

    /** Back to what everyone reads. */
    PostDraftResponse discard(UUID actorId, UUID postId);
}
