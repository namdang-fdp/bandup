/** "today", "week" since Monday, else the month as "2026-12". On the clock of this browser. */
export function periodOf(moment: string, now = new Date()) {
    const at = new Date(moment);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    if (at >= today) return 'today';
    if (at >= monday) return 'week';
    return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}`;
}
