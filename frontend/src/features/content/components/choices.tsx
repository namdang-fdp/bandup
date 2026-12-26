import { useId } from 'react';
import { chip } from '@/components/exam/exam-labels';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/** One of a few, all in sight. */
export function Choices<Code extends string>({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: Code;
    options: Record<Code, string>;
    onChange: (code: Code) => void;
}) {
    const id = useId();
    return (
        <div className="grid gap-2">
            <Label id={id}>{label}</Label>
            <ToggleGroup
                type="single"
                aria-labelledby={id}
                value={value}
                onValueChange={(next) => next && onChange(next as Code)}
                className="flex-wrap gap-2"
            >
                {(Object.keys(options) as Code[]).map((code) => (
                    <ToggleGroupItem key={code} value={code} className={chip}>
                        {options[code]}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
        </div>
    );
}
