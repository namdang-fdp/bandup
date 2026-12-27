package com.bandup.modules.control.service.impl;

import com.bandup.modules.control.dto.response.AdminActionResponse;
import com.bandup.modules.control.entity.AdminAction;
import com.bandup.modules.control.repository.AdminActionRepository;
import com.bandup.modules.control.service.ActionService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ActionServiceImpl implements ActionService {
    AdminActionRepository actions;

    @Override
    @Transactional
    public void record(UUID actorId, String action, UUID targetId, String detail) {
        var row = new AdminAction();
        row.setActorId(actorId);
        row.setAction(action);
        row.setTargetId(targetId);
        row.setDetail(detail);
        actions.save(row);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AdminActionResponse> list(UUID targetId, int page, int size) {
        var newest = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        var found =
                targetId == null
                        ? actions.findAll(newest)
                        : actions.findByTargetId(targetId, newest);
        return found.map(row ->
                new AdminActionResponse(
                        row.getId(),
                        row.getActorId(),
                        row.getAction(),
                        row.getTargetId(),
                        row.getDetail(),
                        row.getCreatedAt()));
    }
}
