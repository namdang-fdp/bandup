/**
 * Words that are spelled one way in Britain and another in America, British first. A list and not a
 * rule about endings, which would also take "exercize". Left out are pairs of which one is another
 * everyday word in Britain, such as cheque and check, tyre and tire, or practice and practise.
 */
export const spellings = `
armour armor|behaviour behavior|colour color|colourful colorful|endeavour endeavor|favour favor
favourable favorable|favourite favorite|flavour flavor|harbour harbor|honour honor|humour humor
labour labor|neighbour neighbor|neighbourhood neighborhood|odour odor|rumour rumor|vapour vapor
calibre caliber|centimetre centimeter|centre center|fibre fiber|kilometre kilometer|litre liter
metre meter|millimetre millimeter|theatre theater
analyse analyze|apologise apologize|authorise authorize|capitalise capitalize|categorise categorize
characterise characterize|civilisation civilization|criticise criticize|customise customize
emphasise emphasize|fertiliser fertilizer|finalise finalize|generalise generalize
globalisation globalization|memorise memorize|minimise minimize|maximise maximize
modernise modernize|optimise optimize|organisation organization|organise organize
organised organized|organiser organizer|paralyse paralyze|prioritise prioritize|realise realize
recognise recognize|socialise socialize|specialise specialize|specialised specialized
stabilise stabilize|standardise standardize|sterilise sterilize|summarise summarize
symbolise symbolize|urbanisation urbanization|utilise utilize|visualise visualize
cancelled canceled|cancelling canceling|counsellor counselor|enrol enroll|enrolment enrollment
fuelled fueled|fulfil fulfill|fulfilment fulfillment|instalment installment|jewellery jewelry
labelled labeled|labelling labeling|marvellous marvelous|modelling modeling|skilful skillful
travelled traveled|traveller traveler|travelling traveling|woollen woolen
defence defense|offence offense|pretence pretense
analogue analog|catalogue catalog|dialogue dialog|programme program
anaemia anemia|anaesthetic anesthetic|archaeology archeology|encyclopaedia encyclopedia
foetus fetus|haemorrhage hemorrhage|leukaemia leukemia|manoeuvre maneuver
orthopaedic orthopedic|paediatrician pediatrician
acknowledgement acknowledgment|ageing aging|artefact artifact|axe ax|cosy cozy|doughnut donut
grey gray|judgement judgment|mould mold|moustache mustache|omelette omelet|plough plow
pyjamas pajamas|sceptical skeptical|sulphur sulfur|yoghurt yogurt`
    .trim()
    .split(/[|\n]/)
    .map((pair) => pair.split(' '));

const toAmerican = new Map(spellings.map(([uk, us]) => [uk, us]));
const toBritish = new Map(spellings.map(([uk, us]) => [us, uk]));
const swap = (text: string, words: Map<string, string>) =>
    text.replace(/\p{L}+/gu, (word) => words.get(word) ?? word);

/** Lower case text with every word of the list spelled as in America. */
export const american = (text: string) => swap(text, toAmerican);
/** Lower case text with every word of the list spelled as in Britain. */
export const british = (text: string) => swap(text, toBritish);
