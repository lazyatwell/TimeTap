import { reduceMotion, Text } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import type { ThemePreference } from "../store";

const options: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "浅色" }, { value: "dark", label: "深色" }, { value: "system", label: "跟随系统" },
];

export function ThemePicker(props: { value: ThemePreference; onChange: (value: ThemePreference) => void }) {
  return <RadioGroup axis="horizontal" accessibilityLabel="主题" class="flex-row gap-1 rounded-(--radius) bg-muted p-1">
    <Each of={options} key={option => option.value}>{option => (
      <Radio checked={props.value === option().value} accessibilityLabel={option().label} onChange={() => props.onChange(option().value)}
        class={`flex-1 h-11 items-center justify-center rounded-lg active:opacity-75 focus-visible:ring-2 focus-visible:ring-ring ${reduceMotion() ? "" : "transition-colors duration-150"} ${props.value === option().value ? "bg-primary" : "hover:bg-card"}`}>
        <Text class={`text-sm font-semibold ${props.value === option().value ? "text-primary-foreground" : "text-muted-foreground"}`}>{option().label}</Text>
      </Radio>
    )}</Each>
  </RadioGroup>;
}
