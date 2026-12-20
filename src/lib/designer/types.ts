/**
 * Keychain designer: shared types.
 *
 * Every size is in millimetres. The model sits on the print bed: X is width,
 * Y is height (as seen from above), Z is up, and the base's bottom face is at
 * Z = 0, centred on the origin.
 */

export const DESIGN_SCHEMA_VERSION = 1;

export type BaseShapeType = "roundedRect" | "circle" | "oval" | "heart" | "star" | "tree" | "tag" | "bone" | "hexagon" | "house" | "cloud" | "shield" | "puzzle" | "dogtag" | "ghost" | "cat" | "dog" | "dino" | "astronaut" | "ninja" | "fox" | "paw" | "controller" | "rings" | "rakhi" | "lotus" | "diya" | "gradcap" | "books" | "dome" | "crescent" | "flower" | "pumpkin" | "gear" | "guitar" | "car" | "bike" | "mug" | "suitcase" | "bird" | "panda" | "koala" | "bunny" | "husky" | "elephant" | "owl" | "peacock" | "unicorn" | "cake" | "cupcake" | "balloons" | "gift" | "crown" | "partyhat" | "trident" | "ganesha" | "jersey" | "robot" | "strawhat" | "art" | "outline";
export type TextMode = "raised" | "recessed";

export interface Region {
  /** Centre of the safe area, from the base's centre. */
  x: number;
  y: number;
  /** Width and height of the safe area. Text is scaled to fit inside it. */
  w: number;
  h: number;
}

export interface TextFieldConfig {
  id: string;
  label: string;
  placeholder?: string;
  default: string;
  maxCharacters: number;
  required: boolean;
  region: Region;
  /** Smallest and largest letter height (cap height, mm) the text is scaled between. */
  minSize: number;
  maxSize: number;
  /** "date" shows a date helper; otherwise plain text. */
  kind?: "text" | "date";
}

export interface DecorationAnchor {
  id: string;
  label: string;
  x: number;
  y: number;
  /** Overall size of the decoration (mm). */
  size: number;
  rotation?: number;
  /** Decoration ids allowed here; empty means any decoration in the template's list. */
  allowed?: string[];
  /** Decoration shown by default, or null for none. */
  default: string | null;
}

export interface TemplateConfig {
  slug: string;
  name: string;
  occasion: string;
  description: string;
  /** Base body. */
  /** art: the picture file id (public/designer/art/<id>.json) when type is "art". */
  shape: { type: BaseShapeType; width: number; height: number; cornerRadius?: number; points?: number; art?: string };
  /** Colour slots of an "art" picture: raised layers a, b, c with a label and starting colour. */
  artSlots?: { slot: "a" | "b" | "c"; label: string; default: string }[];
  thickness: number;
  /** Raised rim around the edge, in the detail colour. */
  border: { enabled: boolean; width: number };
  /** diameter is the default; customers may choose between min and max (defaults 4 to 7 mm). */
  keyring: { diameter: number; x: number; y: number; wall: number; min?: number; max?: number };
  textFields: TextFieldConfig[];
  fonts: string[];
  defaultFont: string;
  textModes: TextMode[];
  /** Height of raised text, decorations and border above the base (mm). */
  raisedHeight: number;
  /** Depth of recessed text (mm). */
  recessDepth: number;
  decorations: DecorationAnchor[];
  /** Colour ids from the colour list. Empty means every available colour. */
  colours: string[];
  defaultBaseColour: string;
  defaultDetailColour: string;
  /** Optional starting colours for decorations and rim (3 or 4 colour designs). */
  defaultDecoColour?: string;
  defaultRimColour?: string;
  /** base price, and twoColour = the charge for each extra colour (2nd, 3rd, 4th). */
  pricing: { base: number; twoColour: number };
  /** Smallest printable stroke width (mm). */
  minFeature: number;
  /** Customer may scale the whole keychain within these limits (1 = as designed). */
  scale?: { min: number; max: number };
  exports: ("stl" | "3mf")[];
  /** Picture for the template picker (link or /path). */
  thumbnail?: string;
}

/** What the customer chose. Saved with the design and the order. */
export interface DesignConfig {
  v: number;
  template: string;
  templateVersion: number;
  texts: Record<string, string>;
  font: string;
  textMode: TextMode;
  decorations: Record<string, string | null>;
  baseColour: string;
  detailColour: string;
  /** Text, decorations and rim in a second colour. */
  twoColour: boolean;
  /** Optional own colours for raised decorations and rim (raised text only). Missing or null = the detail colour. */
  decoColour?: string | null;
  rimColour?: string | null;
  /** Colours of an "art" picture's raised layers, by slot (a, b, c). */
  artColours?: Record<string, string>;
  scale: number;
  /** Keyring hole diameter (mm). */
  holeDiameter?: number;
  /** Text size per field, as a share (0.4 to 1) of the largest size that fits. */
  textScale?: Record<string, number>;
}

export interface Occasion {
  slug: string;
  name: string;
  emoji: string;
  sort: number;
  active: boolean;
}

export interface DesignerColour {
  id: string;
  name: string;
  hex: string;
  available: boolean;
  sort: number;
}

export interface TemplateRecord {
  config: TemplateConfig;
  version: number;
  active: boolean;
  sort: number;
}

export interface DesignerCatalog {
  occasions: Occasion[];
  templates: TemplateRecord[];
  colours: DesignerColour[];
}

export type IssueLevel = "error" | "warning";
export interface Issue {
  level: IssueLevel;
  message: string;
  field?: string;
}
