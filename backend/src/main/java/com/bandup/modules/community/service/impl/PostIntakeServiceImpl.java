package com.bandup.modules.community.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.community.dto.request.SendPostRequest;
import com.bandup.modules.community.entity.Post;
import com.bandup.modules.community.entity.PostPublication;
import com.bandup.modules.community.entity.PostReview;
import com.bandup.modules.community.entity.Tag;
import com.bandup.modules.community.enumType.PostProblem;
import com.bandup.modules.community.enumType.PostReviewAction;
import com.bandup.modules.community.enumType.PostStatus;
import com.bandup.modules.community.exception.CommunityError;
import com.bandup.modules.community.policy.MarkdownPolicy;
import com.bandup.modules.community.policy.MarkdownPolicy.RefusedMarkdown;
import com.bandup.modules.community.repository.PostImageRepository;
import com.bandup.modules.community.repository.PostPublicationRepository;
import com.bandup.modules.community.repository.PostRepository;
import com.bandup.modules.community.repository.PostReviewRepository;
import com.bandup.modules.community.repository.TagRepository;
import com.bandup.modules.community.service.PostPictureService;
import com.bandup.modules.community.service.PostPictureService.Stored;
import com.bandup.modules.community.service.PostReviewService;
import com.bandup.modules.community.service.PostService;
import com.bandup.modules.intake.api.IntakeEditor;
import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.api.dto.IntakeUpload;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/** Articles at the gate, written in Markdown: the drafts and the review of the web. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PostIntakeServiceImpl implements IntakeEditor<SendPostRequest> {
    PostService service;
    PostReviewService reviews;
    PostPictureService pictures;
    PostRepository posts;
    PostImageRepository images;
    PostPublicationRepository publications;
    PostReviewRepository steps;
    TagRepository tags;

    @Override
    public String type() {
        return "POST";
    }

    @Override
    public Class<SendPostRequest> dataType() {
        return SendPostRequest.class;
    }

    @Override
    public SendPostRequest example() {
        return new SendPostRequest(
                "Ba cách luyện nghe mỗi ngày",
                """
                Luyện nghe không cần nhiều giờ. Mỗi ngày **hai mươi phút** đều đặn thường giúp bạn \
                nhiều hơn một buổi dài vào cuối tuần, vì tai cần gặp lại âm thanh thường xuyên.

                ## Nghe rồi chép lại

                1. Nghe một câu ngắn.
                2. Chép những gì bạn nghe được.
                3. So với lời gốc và nghe lại chỗ sai.

                ## Nghe và nhại theo

                Chọn một đoạn khoảng một phút rồi nói theo ngay sau người đọc. Để ý chỗ họ nối âm và \
                chỗ họ nghỉ.
                """,
                List.of("listening"),
                null);
    }

    @Override
    public String sendPermission() {
        return "blog:write";
    }

    @Override
    public String reviewPermission() {
        return "blog:review";
    }

    @Override
    public String publishPermission() {
        return "blog:review";
    }

    @Override
    public List<List<IntakeFinding>> check(IntakeCheck check, List<SendPostRequest> items) {
        var known = tags.findAll().stream().map(Tag::getSlug).collect(Collectors.toSet());
        var published = published(items.stream().map(SendPostRequest::title).toList());
        var before = new HashSet<String>();
        var own = pictureIds(check.itemIds());
        return items.stream()
                .map(item -> {
                    var findings = new ArrayList<IntakeFinding>();
                    for (var tag : item.tags())
                        if (!known.contains(tag))
                            findings.add(
                                    finding(
                                            true,
                                            "TAG_UNKNOWN",
                                            tag + " · " + String.join(", ", known),
                                            null));
                    try {
                        var content =
                                MarkdownPolicy.read(
                                        item.markdown(), address -> placeholder(address, own));
                        for (var problem : PostServiceImpl.problems(item.title(), content))
                            findings.add(finding(check.submit(), problem.name(), null, null));
                    } catch (RefusedMarkdown e) {
                        findings.add(
                                finding(
                                        true,
                                        CommunityError.CONTENT_REFUSED.name(),
                                        e.getMessage(),
                                        null));
                    }
                    if (item.cover() != null && placeholder(item.cover(), own) == null)
                        findings.add(
                                finding(
                                        true,
                                        CommunityError.CONTENT_REFUSED.name(),
                                        "cover: needs a key from prepare_upload",
                                        null));
                    if (item.tags().isEmpty())
                        findings.add(
                                finding(
                                        check.submit(),
                                        PostProblem.TAG_MISSING.name(),
                                        null,
                                        null));
                    var title = key(item.title());
                    var copy = published.get(title);
                    if (copy != null) findings.add(finding(copy));
                    if (!before.add(title))
                        findings.add(finding(false, "DUPLICATE_IN_PACKAGE", item.title(), null));
                    return (List<IntakeFinding>) findings;
                })
                .toList();
    }

    /** What the articles of these items show already. */
    private Set<String> pictureIds(Collection<UUID> itemIds) {
        var ids = posts.findByIntakeItemIdIn(itemIds).stream().map(Post::getId).toList();
        return images.findByPostIdIn(ids).stream()
                .map(image -> image.getId().toString())
                .collect(Collectors.toSet());
    }

    /** Some id for a picture that could be there: a check stores nothing. */
    private UUID placeholder(String address, Set<String> own) {
        return own.contains(address) || pictures.isUploadKey(address) ? UUID.randomUUID() : null;
    }

    private static String key(String title) {
        return title.toLowerCase(Locale.ROOT);
    }

    private Map<String, PostPublication> published(Collection<String> titles) {
        return publications
                .findByTitles(titles.stream().map(PostIntakeServiceImpl::key).toList())
                .stream()
                .collect(
                        Collectors.toMap(
                                live -> key(live.getTitle()), live -> live, (one, other) -> one));
    }

    private static IntakeFinding finding(PostPublication copy) {
        return finding(false, "DUPLICATE", copy.getTitle(), copy.getId());
    }

    private static IntakeFinding finding(
            boolean blocking, String code, String text, UUID contentId) {
        return new IntakeFinding(blocking, code, null, null, null, text, contentId);
    }

    @Override
    public void create(UUID senderId, boolean limited, UUID itemId, SendPostRequest data) {
        if (posts.existsByIntakeItemId(itemId)) return;
        withPictures(
                senderId,
                data,
                files -> service.createFromIntake(senderId, limited, itemId, data, files));
    }

    private boolean withPictures(
            UUID senderId, SendPostRequest data, Predicate<Map<String, Stored>> save) {
        Set<String> keys = new LinkedHashSet<>();
        if (data.cover() != null) keys.add(data.cover());
        try {
            MarkdownPolicy.read(
                    data.markdown(),
                    address -> {
                        keys.add(address);
                        return UUID.randomUUID();
                    });
        } catch (RefusedMarkdown e) {
            throw new ApiException(CommunityError.CONTENT_REFUSED, null);
        }
        keys.removeIf(address -> !pictures.isUploadKey(address));
        try {
            return pictures.store(senderId, keys, save);
        } catch (ApiException e) {
            // Storage answers these, and "not found" alone would tell the sender nothing.
            if (e.code() == CommonError.NOT_FOUND || e.code() == CommonError.FORBIDDEN)
                throw new ApiException(CommunityError.UPLOAD_MISSING, null);
            throw e;
        }
    }

    @Override
    public SendPostRequest read(UUID senderId, UUID itemId) {
        return service.toRequest(senderId, current(itemId).getId());
    }

    @Override
    public boolean replace(
            UUID senderId,
            boolean limited,
            UUID itemId,
            SendPostRequest before,
            SendPostRequest data) {
        var postId = current(itemId).getId();
        return withPictures(
                senderId,
                data,
                files -> service.replaceFromIntake(senderId, postId, before, data, files));
    }

    @Override
    public void delete(UUID senderId, UUID itemId) {
        service.delete(senderId, current(itemId).getId());
    }

    @Override
    public void submit(UUID senderId, boolean limited, UUID itemId) {
        service.submitFromIntake(senderId, limited, current(itemId).getId());
    }

    /** Its words only change between two submissions, so their number is the version. */
    @Override
    public Map<UUID, IntakeContent> contents(Collection<UUID> itemIds) {
        var found = posts.findByIntakeItemIdIn(itemIds);
        var ids = found.stream().map(Post::getId).toList();
        var live = publications.findPublic(ids);
        var sent =
                steps.findByPostIdInAndActionOrderById(ids, PostReviewAction.SUBMIT).stream()
                        .collect(Collectors.groupingBy(PostReview::getPostId));
        return found.stream()
                .collect(
                        Collectors.toMap(
                                Post::getIntakeItemId,
                                post -> {
                                    var submissions = sent.getOrDefault(post.getId(), List.of());
                                    String state =
                                            live.contains(post.getId())
                                                    ? "PUBLISHED"
                                                    : post.getStatus() == PostStatus.REMOVED
                                                            ? "ARCHIVED"
                                                            : post.getStatus().name();
                                    return new IntakeContent(
                                            post.getId(),
                                            post.getTitle(),
                                            state,
                                            state.equals("IN_REVIEW")
                                                    ? submissions.getLast().getId()
                                                    : null,
                                            submissions.size());
                                }));
    }

    @Override
    public List<IntakeFinding> recheck(UUID itemId) {
        return published(List.of(current(itemId).getTitle())).values().stream()
                .map(PostIntakeServiceImpl::finding)
                .toList();
    }

    @Override
    public void publish(IntakeActor actor, UUID packageId, UUID itemId, UUID revision) {
        reviews.publish(
                actor.id(), actor.ownAllowed(), current(itemId).getId(), revision, packageId);
    }

    @Override
    public void giveBack(
            IntakeActor actor, UUID packageId, UUID itemId, UUID revision, String note) {
        reviews.sendBack(
                actor.id(), actor.ownAllowed(), current(itemId).getId(), revision, note, packageId);
    }

    @Override
    public void retract(IntakeActor actor, UUID packageId, UUID itemId, String note) {
        reviews.remove(actor.id(), actor.ownAllowed(), current(itemId).getId(), note, packageId);
    }

    @Override
    public IntakeUpload upload(UUID senderId, boolean bulk, String kind, String contentType) {
        if (!kind.equals("IMAGE")) throw new ApiException(CommonError.INVALID_REQUEST, null);
        var form = pictures.createUpload(senderId, bulk, contentType);
        return new IntakeUpload(form.key(), form.url(), form.fields(), form.expiresAt());
    }

    private Post current(UUID itemId) {
        return posts.findByIntakeItemIdIn(List.of(itemId)).stream()
                .findFirst()
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
