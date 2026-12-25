// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { GoalCard } from '@/features/identity/components/goal-card';
import { ProfileForm } from '@/features/identity/components/profile-form';
import { button, click, setup, text, write } from '../../render';

const update = vi.hoisted(() => vi.fn());
vi.mock('@/features/identity/api/identity', () => ({
    updateProfile: update,
    updatePublicPage: vi.fn(),
    updateVisibility: vi.fn(),
}));
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success() {}, error() {} },
}));

const { render } = setup();
const saved = {
    displayName: 'An',
    targetExam: 'VSTEP',
    targetLevel: 'B2',
    examDate: '2027-03-14',
    timezone: 'Asia/Ho_Chi_Minh',
    explanationLocale: 'vi',
};
beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 2, 4, 15) });
    update.mockReset().mockImplementation(async (values) => values);
});

it('shows the goal and asks before it can be changed', async () => {
    await render(<GoalCard />, { profile: saved });
    expect(text()).toContain('VSTEP B2');
    expect(text()).toContain('còn 10 ngày');
    expect(document.querySelector('[role=radio]')).toBeNull();
    await click('Đổi mục tiêu');
    expect(text()).not.toContain('Trang Luyện đề sẽ chọn sẵn');
    await click(button('IELTS')!);
    expect(text()).toContain('Trang Luyện đề sẽ chọn sẵn đề IELTS');
    await click('Lưu thay đổi');
    expect(update.mock.calls[0][0]).toEqual({
        ...saved,
        targetExam: 'IELTS',
        targetLevel: '6.5',
    });
    expect(document.querySelector('[role=dialog]')).toBeNull();
});

it('clears the goal and leaves the rest', async () => {
    await render(<GoalCard />, { profile: saved });
    await click('Đổi mục tiêu');
    await click('Bỏ mục tiêu');
    expect(update.mock.calls[0][0]).toEqual({
        ...saved,
        targetExam: null,
        targetLevel: null,
        examDate: null,
    });
});

it('saves a new name with the goal of now, not the one it opened with', async () => {
    await render(<ProfileForm />, { profile: saved });
    await render(<ProfileForm />, { profile: { ...saved, targetLevel: 'C1' } });
    await write(document.querySelector('input[name=name]')!, 'Bình');
    await click('Lưu thay đổi');
    expect(update.mock.calls[0][0]).toEqual({
        ...saved,
        displayName: 'Bình',
        targetLevel: 'C1',
    });
});

it('says so on the day of the exam', async () => {
    await render(<GoalCard />, {
        profile: { ...saved, examDate: '2027-03-04' },
    });
    expect(text()).toContain('· hôm nay');
});

it('counts no days for an exam that is over, and offers a first goal', async () => {
    await render(<GoalCard />, {
        profile: { ...saved, examDate: '2027-03-01' },
    });
    expect(text()).not.toMatch(/còn -?\d+ ngày/);
    await render(<GoalCard />, {
        profile: { ...saved, targetExam: null, targetLevel: null },
    });
    expect(button('Đặt mục tiêu')).toBeDefined();
});

it('leads from the settings back to the personal page', async () => {
    await render(<ProfileForm />, { profile: saved });
    expect(button('Trang cá nhân')!.getAttribute('href')).toBe('/account');
});
