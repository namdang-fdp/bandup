/** "IELTS Speaking: Work and friends" is about "Work and friends". The exam stands next to it. */
export const topicOf = (title: string) => {
    const topic = title
        .replace(/^(?:(?:ielts|vstep|speaking|nói|thi|đề)\s*)+[:\-–·]\s*/i, '')
        .trim();
    return topic ? topic[0].toUpperCase() + topic.slice(1) : title;
};
