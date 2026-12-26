package com.bandup.modules.community.service.impl;

import com.bandup.modules.community.entity.Post;
import com.bandup.modules.community.entity.PostPublication;
import com.bandup.modules.community.entity.PostTag;
import com.bandup.modules.community.entity.Tag;
import com.bandup.modules.community.enumType.PostStatus;
import com.bandup.modules.community.policy.RichTextPolicy;
import com.bandup.modules.community.policy.SearchTextPolicy;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostSlugRepository;
import com.bandup.modules.community.repository.PostTagRepository;
import com.bandup.modules.community.repository.TagRepository;
import com.bandup.modules.community.service.PostPictureService;
import com.bandup.modules.community.service.PostPublishingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostPublishingServiceImpl implements PostPublishingService {
    /** For titles without a Latin letter or digit. */
    private static final String NAMELESS = "bai-viet";

    private static final int MAX_NUMBER = 50;

    PostPublicationRepository publications;
    PostSlugRepository slugs;
    PostTagRepository postTags;
    TagRepository tags;
    PostPictureService pictures;

    @Override
    @Transactional
    public void publish(Post post) {
        var now = Instant.now();
        if (post.getFirstPublishedAt() == null) post.setFirstPublishedAt(now);
        post.setSlug(address(post, now));
        post.setStatus(PostStatus.PUBLISHED);
        post.changed();

        var chosen = tags.findAllById(post.getTagIds());
        var images = RichTextPolicy.imageIds(post.getContent());
        if (post.getCoverImageId() != null) images.add(post.getCoverImageId());
        var live = publications.findById(post.getId()).orElseGet(() -> new PostPublication(post));
        live.setTitle(post.getTitle());
        live.setExcerpt(RichTextPolicy.excerpt(post.getContent()));
        live.setContent(post.getContent());
        live.setImageIds(List.copyOf(images));
        live.setCoverImageId(post.getCoverImageId());
        live.setReadingMinutes(RichTextPolicy.readingMinutes(post.getContent()));
        live.setSearchText(searchText(post, chosen));
        live.setUpdatedAt(now);
        publications.saveAndFlush(live);

        tags.clear(post.getId());
        postTags.saveAll(
                chosen.stream().map(tag -> new PostTag(post.getId(), tag.getId())).toList());
        pictures.deleteAllBut(post.getId(), images);
    }

    @Override
    @Transactional
    public void retract(Post post) {
        publications.deleteById(post.getId());
        publications.flush();
        post.setFeaturedAt(null);
    }

    private static String searchText(Post post, List<Tag> chosen) {
        String names = chosen.stream().map(Tag::getName).collect(Collectors.joining(" "));
        return SearchTextPolicy.fold(
                post.getTitle() + " " + names + " " + RichTextPolicy.text(post.getContent()));
    }

    /** The address it has when the title still leads to it, otherwise a free one. */
    private String address(Post post, Instant now) {
        String wanted = SearchTextPolicy.slug(post.getTitle(), NAMELESS);
        if (post.getSlug() != null && post.getSlug().matches(wanted + "(-\\d{1,2})?"))
            return post.getSlug();
        for (int number = 1; number <= MAX_NUMBER; number++) {
            String slug = number == 1 ? wanted : wanted + "-" + number;
            if (take(slug, post.getId(), now)) return slug;
        }
        String unique = wanted + "-" + post.getId();
        take(unique, post.getId(), now);
        return unique;
    }

    /** An address the article had before is still its own. */
    private boolean take(String slug, UUID postId, Instant now) {
        return slugs.insertIfAbsent(slug, postId, now) == 1
                || slugs.existsBySlugAndPostId(slug, postId);
    }
}
