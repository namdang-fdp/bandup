#!/usr/bin/env python3
"""Dựng file từ điển từ ba nguồn trong README.md. Cùng nguồn thì ra cùng file, từng byte."""
import argparse
import gzip
import json
import re
import unicodedata

MOST_SENSES = 8
LONGEST_SENSE = 200
LONGEST_TERM = 200

# What Wiktionary calls it, and what a card calls it. What is not here is no word: affixes,
# letters, symbols.
PARTS = {
    "noun": "noun", "name": "noun", "verb": "verb", "adj": "adjective", "adv": "adverb",
    "prep": "preposition", "conj": "conjunction", "pron": "pronoun", "det": "determiner",
    "article": "article", "num": "number", "intj": "interjection", "particle": "particle",
    "phrase": "phrase", "prep_phrase": "phrase", "proverb": "proverb", "abbrev": "abbreviation",
    "contraction": "contraction",
}  # fmt: skip

OLD_TAGS = {"obsolete", "archaic", "rare"}
OLD = re.compile(r"\b(?:từ|nghĩa|tiếng) cổ\b|\bhiếm\b|\bkhông còn dùng\b|\blỗi thời\b|\bcổ xưa\b|^\s*cổ\s*$", re.IGNORECASE)
LABEL = re.compile(r"^\s*\(([^)]*)\)")
FORM_OF = re.compile(
    r"^(?:(?:động từ|danh từ|tính từ) (?=chia|quá khứ|số nhiều))?(?:chia |dạng|số nhiều|quá khứ|(?:thì|thời) |phân từ|động tính từ|danh động từ|hiện tại|ngôi |"
    r"so sánh|cấp |lối )[^;,.:]* của (?:từ |động từ |danh từ |tính từ )?(?:to )?[\"“'‘]?"
    r"([a-z][a-z' -]*?)[\"”'’]?\s*\.?$",
    re.IGNORECASE,
)
# Only "see that word", which says nothing by itself.
SEE = re.compile(r"^\(?xem\)? ([a-z][a-z' -]*)$", re.IGNORECASE)
# The same, but Vietnamese words can follow too, so the other word has to be one of the source.
LIKE = re.compile(
    r"^(?:(?:giống )?như|(?:dạng|cách viết|dạng viết) (?:thay thế|khác) của|\(?viết tắt\)? của) ([a-z][a-z' -]*)$",
    re.IGNORECASE,
)
SHORTEST_LIKE = 5
# Sources of the translators, dates and what is left of markup.
MARKS = re.compile(r"\[[^\]]*\]+")
NOTHING = {"adj", "adv", "brit", "n", "v"}

# base: its forms. The Vietnamese Wiktionary has few of them.
IRREGULAR = """
arise: arose arisen; awake: awoke awoken; be: am is are was were been; bear: bore borne born;
beat: beaten; become: became; begin: began begun; bend: bent; bind: bound; bite: bit bitten;
bleed: bled; blow: blew blown; break: broke broken; breed: bred; bring: brought; build: built;
burn: burnt; buy: bought; catch: caught; choose: chose chosen; cling: clung; come: came;
creep: crept; deal: dealt; dig: dug; do: did done does; draw: drew drawn; dream: dreamt;
drink: drank drunk; drive: drove driven; dwell: dwelt; eat: ate eaten; fall: fell fallen;
feed: fed; feel: felt; fight: fought; find: found; flee: fled; fling: flung; fly: flew flown;
forbid: forbade forbidden; foresee: foresaw foreseen; forget: forgot forgotten;
forgive: forgave forgiven; freeze: froze frozen; get: got gotten; give: gave given;
go: went gone; grind: ground; grow: grew grown; hang: hung; have: had has; hear: heard;
hide: hid hidden; hold: held; keep: kept; kneel: knelt; know: knew known; lay: laid; lead: led;
lean: leant; leap: leapt; learn: learnt; leave: left; lend: lent; lie: lay lain; light: lit;
lose: lost; make: made; mean: meant; meet: met; mistake: mistook mistaken;
overcome: overcame; overtake: overtook overtaken; pay: paid; prove: proven; ride: rode ridden;
ring: rang rung; rise: rose risen; run: ran; say: said; see: saw seen; seek: sought; sell: sold;
send: sent; sew: sewn; shake: shook shaken; shine: shone; shoot: shot; show: shown;
shrink: shrank shrunk; sing: sang sung; sink: sank sunk; sit: sat; sleep: slept; slide: slid;
smell: smelt; sow: sown; speak: spoke spoken; speed: sped; spell: spelt; spend: spent;
spill: spilt; spin: spun; spoil: spoilt; spring: sprang sprung; stand: stood;
steal: stole stolen; stick: stuck; sting: stung; strike: struck stricken; strive: strove striven;
swear: swore sworn; sweep: swept; swell: swollen; swim: swam swum; swing: swung;
take: took taken; teach: taught; tear: tore torn; tell: told; think: thought; throw: threw thrown;
undergo: underwent undergone; understand: understood; undertake: undertook undertaken;
wake: woke woken; wear: wore worn; weave: wove woven; weep: wept; win: won; wind: wound;
withdraw: withdrew withdrawn; withstand: withstood; write: wrote written;
child: children; foot: feet; goose: geese; louse: lice; man: men; mouse: mice; ox: oxen;
person: people; tooth: teeth; woman: women; bacterium: bacteria; criterion: criteria;
medium: media; phenomenon: phenomena; datum: data; analysis: analyses; axis: axes; basis: bases;
crisis: crises; hypothesis: hypotheses; thesis: theses; fungus: fungi; nucleus: nuclei;
stimulus: stimuli; larva: larvae; index: indices; calf: calves; half: halves; knife: knives;
leaf: leaves; life: lives; loaf: loaves; scarf: scarves; shelf: shelves; thief: thieves;
wife: wives; wolf: wolves; good: better best; bad: worse worst; far: further furthest farther
farthest; little: less least; many: more most
"""
BASES = {
    form: base.strip()
    for line in IRREGULAR.replace("\n", " ").split(";")
    for base, forms in [line.split(":")]
    for form in forms.split()
}

# Said in different ways for different meanings. Longer lists would only leave more words without
# a pronunciation; a stress that moves is also seen in the sources.
SAID_BY_MEANING = set(
    "abstract abuse advocate alternate appropriate approximate articulate associate attribute "
    "august bass bow buffet close combat combine compact compound compress conduct conflict "
    "conscript console contest content contract contrast converse convert convict coordinate "
    "decrease defect delegate deliberate desert diffuse digest discharge discount dove duplicate "
    "elaborate entrance escort estimate excuse exploit export extract graduate house import "
    "imprint incense incline increase insert insult intimate invalid lead live minute misuse "
    "moderate object overlap perfect permit polish present produce progress project protest read "
    "rebel record refill refund refuse reject resume row separate sewer sow subject suspect tear "
    "transfer transplant transport upset use used wind wound".split()
)

VOWELS = "aɪ aʊ eɪ əʊ ɔɪ ɪə eə ɛə ʊə iː uː ɑː ɔː ɜː æ ɒ ʌ ɐ ɛ e ə ɪ i ʊ u a".split()
CONSONANTS = "tʃ dʒ p b t d k ɡ g f v θ ð s z ʃ ʒ h m n ŋ l r ɹ j w".split()
SOUND = re.compile("|".join(sorted([*VOWELS, *CONSONANTS, "ˈ", "ˌ"], key=len, reverse=True)))
LIKE_CARDS = {"ɹ": "r", "g": "ɡ", "ɛ": "e", "ɛə": "eə"}
# Consonants that can begin a syllable together. The stress mark goes before them.
ONSETS = set(
    "pr pl br bl tr dr kr kl ɡr ɡl fr fl θr ʃr tw dw kw ɡw θw sp st sk sm sn sl sw sf pj bj tj dj "
    "kj mj fj vj hj nj spr spl str skr skw skj spj stj".split()
)


def key(word):
    """How a word is stored and looked for."""
    return " ".join(unicodedata.normalize("NFC", word).replace("’", "'").lower().split())


def gloss(sense):
    """What the source says, on one line and without the marks of its editors."""
    text = unicodedata.normalize("NFC", (sense.get("glosses") or [""])[-1])
    text = " ".join(MARKS.sub(" ", text).split()).replace("... )", "...)")
    if text.endswith(".") and not text.endswith(".."):
        text = text[:-1]
    return text.rstrip()


def meaning(sense):
    """The gloss of a sense, None when it does not help a learner."""
    text = gloss(sense)
    label = LABEL.match(text)
    labels = [*(sense.get("raw_tags") or []), *([label[1]] if label else [])]
    old = OLD_TAGS.intersection(sense.get("tags") or []) or any(map(OLD.search, labels))
    useless = not text or text.lower() in NOTHING or SEE.match(text)
    return None if old or useless or len(text) > LONGEST_SENSE else text


def form_of(sense, terms):
    """The word that this sense is only a form of, or only points to."""
    for one in sense.get("form_of") or []:
        if one.get("word"):
            return key(one["word"])
    text = gloss(sense)
    found = FORM_OF.match(text) or SEE.match(text)
    if found:
        return key(found[1])
    found = LIKE.match(text)
    # "Như than" is about coal: a short word is too often a Vietnamese one.
    return key(found[1]) if found and len(found[1]) >= SHORTEST_LIKE and key(found[1]) in terms else None


def shared(senses):
    """At most MOST_SENSES in their order. The parts of speech take turns, so that none is lost to a long one."""
    turns, taken = [], {}
    for place, sense in enumerate(senses):
        part = sense["partOfSpeech"]
        taken[part] = taken.get(part, 0) + 1
        turns.append((taken[part], place))
    return [senses[place] for place in sorted(place for _, place in sorted(turns)[:MOST_SENSES])]


def read_wiktionary(lines):
    """The senses of each word, and the base of each word that is a form."""
    entries = []
    for line in lines:
        one = json.loads(line)
        if one.get("lang_code") == "en" and one.get("pos") in PARTS and one.get("word"):
            entries.append(one)
    # "polish" before "Polish". Sorting keeps the order of the source otherwise.
    entries.sort(key=lambda one: one["word"] != one["word"].lower())
    terms = {key(one["word"]) for one in entries}
    senses, bases = {}, {}
    for one in entries:
        term = key(one["word"])
        for sense in one.get("senses") or []:
            base = form_of(sense, terms)
            if base:
                if base != term:
                    bases.setdefault(term, base)
                continue
            text = meaning(sense)
            mine = senses.setdefault(term, [])
            if text and text.lower() not in (known["meaningVi"].lower() for known in mine):
                mine.append({"partOfSpeech": PARTS[one["pos"]], "meaningVi": text})
    return {term: shared(found) for term, found in senses.items() if found}, bases


def sounds(written):
    """The sounds and stress marks one by one, None when there is an unknown one."""
    # Close to one another in one source only: it writes near as nˈiə.
    written = re.sub(r"\s|\u200d", "", written).replace("ˈiə", "ˈɪə")
    found = SOUND.findall(written)
    return found if found and "".join(found) == written else None


def stressed(found):
    """Which vowel, counted from the front, has the main stress."""
    before = found[: found.index("ˈ")] if "ˈ" in found else []
    return sum(sound in VOWELS for sound in before)


def ipa(found, schwa):
    """As on the cards. ɐ is the vowel of but in one source, and the end of better in the other."""
    like_cards = {**LIKE_CARDS, "ɐ": schwa}
    vowels = sum(sound in VOWELS for sound in found)
    out, syllable, done = [], 0, False
    for sound in found:
        if sound in "ˈˌ":
            # A second stress matters only before the first.
            if vowels > 1 and not (sound == "ˌ" and done):
                start = len(out)
                while start > syllable and (
                    syllable == 0
                    or "".join(out[start - 1 :]) in ONSETS
                    or (start == len(out) and out[start - 1] != "ŋ")
                ):
                    start -= 1
                out.insert(start, sound)
            done = done or sound == "ˈ"
            continue
        out.append(like_cards.get(sound, sound))
        if sound in VOWELS:
            syllable = len(out)
    return "/" + "".join(out) + "/"


def read_pronunciations(ipa_dict, britfone):
    """Each word as it is said in Britain, without those where the meaning decides."""
    said = {}
    for line in ipa_dict:
        word, _, written = line.rstrip("\n").partition("\t")
        for one in re.findall(r"/([^/]+)/", written):
            said.setdefault(key(word), []).append((sounds(one), "ə"))
    for line in britfone:
        word, _, written = line.rstrip("\n").partition(", ")
        if written:
            word = re.sub(r"\(\d+\)$", "", word)
            said.setdefault(key(word), []).append((sounds(written), "ʌ"))
    found = {}
    for word, ways in said.items():
        ways = [way for way in ways if way[0]]
        by_meaning = {word, word.removesuffix("s"), word.removesuffix("es")} & SAID_BY_MEANING
        if ways and not by_meaning and len({stressed(way) for way, _ in ways}) == 1:
            found[word] = ipa(*ways[0])
    return found


def build(wiktionary, ipa_dict, britfone):
    """The rows of vocabulary.dictionary_word, by term."""
    senses, forms = read_wiktionary(wiktionary)
    said = read_pronunciations(ipa_dict, britfone)
    bases = {**forms, **BASES}

    def base_of(term):
        seen = {term}
        while (term := bases.get(term)) and term not in seen:
            if term in senses:
                return term
            seen.add(term)
        return None

    rows = []
    for term in sorted({*senses, *bases, *said}):
        row = {"term": term, "ipa": said.get(term), "base": base_of(term), "senses": senses.get(term, [])}
        if len(term) <= LONGEST_TERM and (row["ipa"] or row["base"] or row["senses"]):
            rows.append(row)
    return rows


def read(path):
    opened = gzip.open if str(path).endswith(".gz") else open
    with opened(path, "rt", encoding="utf-8") as file:
        yield from file


def main(args=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wiktionary", required=True, help="bản trích JSONL của kaikki.org, có thể nén gzip")
    parser.add_argument("--ipa-dict", required=True, help="en_UK.txt")
    parser.add_argument("--britfone", required=True, help="britfone.main.3.0.1.csv")
    parser.add_argument("--out", required=True, help="file .jsonl.gz sẽ ghi")
    options = parser.parse_args(args)
    rows = build(read(options.wiktionary), read(options.ipa_dict), read(options.britfone))
    # Without a name and a time in the header, so that the same rows are the same bytes.
    with open(options.out, "wb") as out, gzip.GzipFile("", "wb", mtime=0, fileobj=out) as file:
        for row in rows:
            file.write((json.dumps(row, ensure_ascii=False) + "\n").encode())
    print(f"{len(rows)} từ, {sum(bool(row['senses']) for row in rows)} có nghĩa, "
          f"{sum(bool(row['base']) for row in rows)} có từ gốc, {sum(bool(row['ipa']) for row in rows)} có phiên âm")


if __name__ == "__main__":
    main()
