export interface SavedAudioClip {
  key: string;
  lang: string;
  file: string;
  text: string;
}

export const SAVED_AUDIO_CLIPS: SavedAudioClip[] = [
  {
    key: "question.is_this_right",
    lang: "en",
    file: "/audio/en/question.is_this_right.wav",
    text: "Is this right? Please check the name, dates, and amounts before confirming.",
  },
  {
    key: "question.is_this_right",
    lang: "hi",
    file: "/audio/hi/question.is_this_right.wav",
    text: "क्या यह सही है? कृपया पुष्टि करने से पहले नाम, तारीख और राशि जांच लें।",
  },
  {
    key: "question.is_this_right",
    lang: "ml",
    file: "/audio/ml/question.is_this_right.wav",
    text: "ഇത് ശരിയാണോ? സ്ഥിരീകരിക്കുന്നതിന് മുമ്പ് പേര്, തീയതി, തുക എന്നിവ പരിശോധിക്കുക.",
  },
  {
    key: "question.is_this_right",
    lang: "ta",
    file: "/audio/ta/question.is_this_right.wav",
    text: "இது சரியா? உறுதிப்படுத்தும் முன் பெயர், தேதி மற்றும் தொகையைச் சரிபார்க்கவும்.",
  },
];

export function getSavedAudioClip(
  key: string,
  lang: string
): SavedAudioClip | null {
  return (
    SAVED_AUDIO_CLIPS.find((c) => c.key === key && c.lang === lang) ??
    SAVED_AUDIO_CLIPS.find((c) => c.key === key && c.lang === "en") ??
    null
  );
}
