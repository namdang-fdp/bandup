package com.bandup.modules.intake.service;

import com.bandup.common.security.TokenAuthenticator.Token;
import com.bandup.modules.intake.dto.request.UpdateItemRequest;
import com.bandup.modules.intake.dto.response.ItemDetailResponse;

import java.util.UUID;

/** One item, for its sender. An item of someone else answers NOT_FOUND. */
public interface ItemService {
    ItemDetailResponse get(UUID senderId, UUID itemId);

    /**
     * Replaces a draft, or what is waiting for a review, which then waits again. Refuses with
     * ITEM_REFUSED and the findings when the new data would not be accepted.
     */
    ItemDetailResponse update(UUID senderId, Token token, UUID itemId, UpdateItemRequest request);

    /** Only a draft. */
    void delete(UUID senderId, Token token, UUID itemId);
}
