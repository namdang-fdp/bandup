package com.bandup.modules.vocabulary.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;

/** An English word from open dictionaries. Only tools/dictionary writes them. */
@Entity
@Immutable
@Table(schema = "vocabulary", name = "dictionary_word")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class DictionaryWord {
    /** In lower case. */
    @Id private String term;

    /** As said in Britain. Null when unknown, or when it depends on the meaning. */
    private String ipa;

    /** The word this is a form of, such as come for came. */
    private String base;

    /** The usual one first. Empty for a word that is only a form. */
    @JdbcTypeCode(SqlTypes.JSON)
    private List<Sense> senses;

    /**
     * @param partOfSpeech may be null
     */
    public record Sense(String partOfSpeech, String meaningVi) {}
}
