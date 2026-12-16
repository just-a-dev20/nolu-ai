import type { ColorValue } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { withUniwind } from "uniwind";

const ThemedPath = withUniwind(Path);
const ThemedCircle = withUniwind(Circle);

/** The monochrome Nolu mark from `assets/brand/nolu-mark.svg`. */
export function NoluMark(props: {
  readonly height: number;
  readonly color?: ColorValue;
  readonly colorClassName?: string;
}) {
  return (
    <Svg accessibilityLabel="Nolu" height={props.height} width={props.height} viewBox="0 0 64 64">
      <ThemedPath
        d="M11.5 48.5V28.5a10 10 0 0 1 20 0v10a10 10 0 0 0 20 0V36.5"
        color={props.color}
        colorClassName={props.colorClassName}
        fill="none"
        stroke="currentColor"
        strokeWidth={13}
        strokeLinecap="round"
      />
      <ThemedCircle
        cx={51.5}
        cy={16.5}
        r={8}
        color={props.color}
        colorClassName={props.colorClassName}
        fill="currentColor"
      />
    </Svg>
  );
}
