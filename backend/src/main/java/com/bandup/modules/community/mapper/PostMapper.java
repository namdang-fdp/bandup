package com.bandup.modules.community.mapper;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.community.dto.response.MyPostResponse;
import com.bandup.modules.community.dto.response.PostAddressResponse;
import com.bandup.modules.community.dto.response.PostDraftResponse;
import com.bandup.modules.community.dto.response.PostPictureResponse;
import com.bandup.modules.community.dto.response.PostStepResponse;
import com.bandup.modules.community.dto.response.PostSummaryResponse;
import com.bandup.modules.community.dto.response.PostUploadResponse;
import com.bandup.modules.community.dto.response.RichNodeResponse;
import com.bandup.modules.community.dto.response.TagResponse;
import com.bandup.modules.community.entity.Post;
import com.bandup.modules.community.entity.PostImage;
import com.bandup.modules.community.entity.PostReview;
import com.bandup.modules.community.entity.PublishedPost;
import com.bandup.modules.community.entity.RichNode;
import com.bandup.modules.community.entity.Tag;
import com.bandup.modules.community.entity.TagUse;
import com.bandup.modules.community.enumType.PostProblem;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface PostMapper {
    RichNodeResponse toResponse(RichNode node);

    PostUploadResponse toResponse(ObjectStorage.Upload upload);

    PostPictureResponse toResponse(PostImage image, String url);

    TagResponse toResponse(TagUse tag);

    PostSummaryResponse.Tag toResponse(Tag tag);

    PostAddressResponse toAddress(PublishedPost post);

    PostStepResponse toResponse(PostReview step, String actorName);

    @Mapping(target = "id", source = "post.postId")
    @Mapping(target = "featured", expression = "java(post.featuredAt() != null)")
    PostSummaryResponse toSummary(
            PublishedPost post,
            PostPictureResponse cover,
            String authorName,
            List<PostSummaryResponse.Tag> tags,
            long reactionCount,
            long commentCount);

    @Mapping(target = "id", source = "post.id")
    @Mapping(target = "createdAt", source = "post.createdAt")
    @Mapping(target = "featured", expression = "java(post.getFeaturedAt() != null)")
    MyPostResponse toMine(
            Post post,
            boolean published,
            String authorName,
            PostStepResponse lastStep,
            long reactionCount,
            long commentCount);

    @Mapping(target = "featured", expression = "java(post.getFeaturedAt() != null)")
    PostDraftResponse toDraft(
            Post post,
            boolean published,
            String authorName,
            List<PostPictureResponse> pictures,
            List<PostProblem> problems,
            List<PostStepResponse> steps);
}
