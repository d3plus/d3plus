import type {DataPoint} from "@d3plus/data";

/**
    The marks a hover stands for when its predicate lights more of them (a
    Matrix cell lights its whole row and column): while `hover` is the
    current hover, `hoverMatch` labels follow `rows` instead of every matched
    mark.
*/
export interface HoverFocus {
  hover: (d: DataPoint, i: number) => boolean;
  rows: DataPoint[];
}
