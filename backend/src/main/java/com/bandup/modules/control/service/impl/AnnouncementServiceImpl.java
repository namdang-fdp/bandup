package com.bandup.modules.control.service.impl;

import com.bandup.modules.control.dto.request.AnnounceRequest;
import com.bandup.modules.control.dto.response.AnnouncementResponse;
import com.bandup.modules.control.entity.SiteAnnouncement;
import com.bandup.modules.control.repository.SiteAnnouncementRepository;
import com.bandup.modules.control.service.ActionService;
import com.bandup.modules.control.service.AnnouncementService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AnnouncementServiceImpl implements AnnouncementService {
    SiteAnnouncementRepository announcements;
    ActionService actions;

    @Override
    @Transactional(readOnly = true)
    public AnnouncementResponse current() {
        return announcements
                .findFirstByOrderByCreatedAtDesc()
                .filter(row -> row.getEndsAt() == null || row.getEndsAt().isAfter(Instant.now()))
                .map(AnnouncementServiceImpl::toView)
                .orElse(null);
    }

    @Override
    @Transactional
    public AnnouncementResponse announce(UUID actorId, AnnounceRequest request) {
        announcements.deleteAllInBatch();
        var row = new SiteAnnouncement();
        row.setText(request.text().strip());
        row.setTextEn(
                request.textEn() == null || request.textEn().isBlank()
                        ? null
                        : request.textEn().strip());
        row.setEndsAt(request.endsAt());
        row.setCreatedBy(actorId);
        announcements.save(row);
        actions.record(actorId, "ANNOUNCEMENT", null, row.getText());
        return toView(row);
    }

    @Override
    @Transactional
    public void withdraw(UUID actorId) {
        if (announcements.count() == 0) return;
        announcements.deleteAllInBatch();
        actions.record(actorId, "ANNOUNCEMENT_WITHDRAWN", null, null);
    }

    private static AnnouncementResponse toView(SiteAnnouncement row) {
        return new AnnouncementResponse(
                row.getId(), row.getText(), row.getTextEn(), row.getEndsAt());
    }
}
