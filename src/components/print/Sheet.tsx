import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import classes from "./Sheet.module.css";

export { classes as sheetClasses };

/** A strict sheet of paper. It shows only in print. */
export function Sheet({ children }: { children: ReactNode }) {
  return <div className={classes.sheet}>{children}</div>;
}

/** The centered title of a sheet with smaller lines under it. */
export function SheetTitle({ title, subtitles = [] }: { title: string; subtitles?: string[] }) {
  return (
    <div className={classes.sheetTitle}>
      <b>{title}</b>
      {subtitles.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </div>
  );
}

/** One signature line for each text. */
export function SheetSigns({ signers }: { signers: string[] }) {
  const t = useTranslations("print");

  return (
    <div className={classes.signs}>
      {signers.map((signer) => (
        <div key={signer} className={classes.sign}>
          <span>{signer}</span>
          <div className={classes.signLine} />
          <span className={classes.signHint}>{t("signature")}</span>
        </div>
      ))}
    </div>
  );
}
