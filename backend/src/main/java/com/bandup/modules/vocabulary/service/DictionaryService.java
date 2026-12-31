package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.entity.WordEntry;

import java.util.Collection;
import java.util.Map;

/** Looks words up in the library and in the dictionary. Nothing leaves the server. */
public interface DictionaryService {
    /**
     * All at once, however many there are.
     *
     * @return an entry for each of the words, as they were given
     */
    Map<String, WordEntry> find(Collection<String> words);
}
