import { Image, token } from "nsh";
import clock from "../../assets/icons/clock.svg";
import calendar from "../../assets/icons/calendar.svg";
import chart from "../../assets/icons/chart.svg";
import settings from "../../assets/icons/settings.svg";
import chevron from "../../assets/icons/chevron.svg";
import previous from "../../assets/icons/previous.svg";
import next from "../../assets/icons/next.svg";
import enter from "../../assets/icons/enter.svg";
import exit from "../../assets/icons/exit.svg";
import records from "../../assets/icons/records.svg";

const images = { clock, calendar, chart, settings, chevron, previous, next, enter, exit, records };
export type IconName = keyof typeof images;
type Ink = "foreground" | "muted-foreground" | "primary" | "primary-foreground" | "dial-ink" | "dial-muted" | "dial-paper-ink" | "dial-paper-muted";

export function Icon(props: { name: IconName; size?: number; ink?: Ink }) {
  return <Image src={images[props.name]} accessible={false} accessibilityElementsHidden
    style={{ width: props.size ?? 20, height: props.size ?? 20, tintColor: token(props.ink ?? "foreground") }} />;
}
