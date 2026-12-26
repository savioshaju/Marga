import type { Lang } from "@/components/words/languages";

type Line = "income" | "paper" | "college" | "last" | "fee";
export type SampleNotice = { lang: Lang; kind: string; title: string; lines: Record<Line, string> };

const malayalam: SampleNotice = {
  lang: "ml",
  kind: "അറിയിപ്പ്",
  title: "മാതൃകാ സ്കോളർഷിപ്പ് 2027",
  lines: {
    income: "വാർഷിക കുടുംബ വരുമാനം 2,50,000 രൂപയിൽ താഴെ",
    paper: "ആവശ്യമായ രേഖ: വരുമാന സർട്ടിഫിക്കറ്റ്",
    college: "കോളേജ് പരിശോധന 15/02/2027 വരെ",
    last: "അവസാന തീയതി 22/02/2027",
    fee: "ഫീസ് ഇല്ല",
  },
};

const hindi: SampleNotice = {
  lang: "hi",
  kind: "सूचना",
  title: "नमूना छात्रवृत्ति 2027",
  lines: {
    income: "वार्षिक पारिवारिक आय 2,50,000 रुपये से कम",
    paper: "ज़रूरी दस्तावेज़: आय प्रमाण पत्र",
    college: "कॉलेज सत्यापन 15/02/2027 तक",
    last: "अंतिम तिथि 22/02/2027",
    fee: "कोई शुल्क नहीं",
  },
};

/** The notice is invented. It is always in a language other than the reader's, because that is the problem we solve. */
export const noticeFor = (reader: Lang): SampleNotice => (reader === "ml" ? hindi : malayalam);
