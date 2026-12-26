package com.bandup.modules.community.service;

import com.bandup.modules.community.dto.request.ListPostsRequest;
import com.bandup.modules.community.dto.response.PostAddressResponse;
import com.bandup.modules.community.dto.response.PostReactionsResponse;
import com.bandup.modules.community.dto.response.PostResponse;
import com.bandup.modules.community.dto.response.PostSummaryResponse;
import com.bandup.modules.community.dto.response.TagResponse;

import org.springframework.data.domain.Page;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** What everyone may read, signed in or not. */
public interface BlogService {
    Page<PostSummaryResponse> list(ListPostsRequest request);

    /** An old address finds the article too. NOT_FOUND unless it is public. */
    PostResponse get(String slug);

    /** In the order of the ids. Articles that are not public are left out. */
    List<PostSummaryResponse> summaries(List<UUID> postIds);

    List<TagResponse> tags();

    /** Articles without any reaction are left out. */
    Map<UUID, PostReactionsResponse> reactions(Collection<UUID> postIds);

    /** Comments everyone could see. Articles without any are left out. */
    Map<UUID, Long> commentCounts(Collection<UUID> postIds);

    /** The newest 5,000. */
    List<PostAddressResponse> addresses();
}
