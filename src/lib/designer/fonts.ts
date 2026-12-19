/** Fonts customers can pick. All are SIL Open Font License (see public/designer/fonts/LICENSES.txt). */
export interface DesignerFont {
  id: string;
  name: string;
  file: string;
  /** CSS family used to show the font name in its own style. */
  style: string;
  licence: string;
}

export const DESIGNER_FONTS: DesignerFont[] = [
  { id: "rounded-bold", name: "Rounded bold", file: "fredoka-bold.woff", style: "Fredoka", licence: "OFL-1.1" },
  { id: "playful", name: "Playful", file: "baloo2-extrabold.woff", style: "Baloo 2", licence: "OFL-1.1" },
  { id: "modern", name: "Modern", file: "poppins-extrabold.woff", style: "Poppins", licence: "OFL-1.1" },
  { id: "retro", name: "Retro", file: "righteous.woff", style: "Righteous", licence: "OFL-1.1" },
  { id: "tall-caps", name: "Tall capitals", file: "bebas-neue.woff", style: "Bebas Neue", licence: "OFL-1.1" },
  { id: "script", name: "Script", file: "pacifico.woff", style: "Pacifico", licence: "OFL-1.1" },
  { id: "classic-script", name: "Classic script", file: "lobster.woff", style: "Lobster", licence: "OFL-1.1" },
];

export const fontById = new Map(DESIGNER_FONTS.map((f) => [f.id, f]));
export const fontUrl = (f: DesignerFont) => `/designer/fonts/${f.file}`;
