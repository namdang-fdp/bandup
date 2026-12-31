package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DictionaryWord;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

import java.util.Collection;
import java.util.List;

public interface DictionaryWordRepository extends Repository<DictionaryWord, String> {
    /** These words, and those they are irregular forms of. Give the terms in lower case. */
    @Query(
            """
            SELECT w FROM DictionaryWord w
            WHERE w.term IN :terms
               OR w.term IN (SELECT form.base FROM DictionaryWord form WHERE form.term IN :terms)
            """)
    List<DictionaryWord> findWithBases(Collection<String> terms);
}
