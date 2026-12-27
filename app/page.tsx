"use client";

import { useEffect, useRef, useState } from "react";
import { askAi } from "@/lib/ai";
import { hidePrivate } from "@/lib/privacy";
import { prepareDocumentContent } from "@/lib/reading/prepare";
import { isImageBlurry, maskSensitiveImage } from "@/lib/reading/mask-image";
import { parseReadingFromText } from "@/lib/reading/parser";
import { checkDocument, shrinkFile } from "@/lib/documents";
import { getSavedAudioClip } from "@/lib/documents/audio";
import type { DocType, Reading } from "@/lib/reading/types";
import type { ExtractedDocumentJson } from "@/app/api/read-document/route";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  imageUrl?: string;
  meta?: string;
  kind?:
    | "masked_confirm"
    | "extracted_confirm"
    | "ask_person"
    | "shrink_download";
  maskedDataUrl?: string;
  maskedImages?: string[];
  ocrText?: string;
  extracted?: ExtractedDocumentJson;
  downloadUrl?: string;
  downloadName?: string;
  resolved?: boolean;
}

function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "local-visitor";
  const key = "marga.visitorId";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const fresh = `visitor-${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem(key, fresh);
  return fresh;
}

function extractedToReading(
  ext: ExtractedDocumentJson,
  ocrText: string
): Reading {
  const docType = (ext.type ?? "unknown") as DocType;
  const details: Reading["details"] = [];

  if (ext.name !== null) {
    details.push({
      name: docType === "scholarship_notice" ? "title" : "holder_name",
      value: ext.name,
      original: ext.name,
      lang: "en",
      sure: "high",
      confirmed: true,
    });
  }
  if (ext.expiry !== null) {
    details.push({
      name: "expiry_date",
      value: ext.expiry,
      original: ext.expiry,
      lang: "en",
      sure: "high",
      confirmed: true,
    });
  }
  if (ext.deadline !== null) {
    details.push({
      name: "last_date",
      value: ext.deadline,
      original: ext.deadline,
      lang: "en",
      sure: "high",
      confirmed: true,
    });
  }

  return {
    docType,
    docLang: "en",
    pages: 1,
    readable: ext.readable,
    readBy: "gemma",
    noticeId: null,
    details,
    text: hidePrivate(ocrText).text,
    isSample: false,
  };
}

export default function HomePage() {
  const [question, setQuestion] = useState("");
  const [inputError, setInputError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("Reading…");
  const [listening, setListening] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(
    null
  );

  // Inline edit state for extracted details
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editExpiry, setEditExpiry] = useState("");
  const [editDeadline, setEditDeadline] = useState("");

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const shrinkInputRef = useRef<HTMLInputElement | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hello! I'm Marga. Ask a question or tap + to upload a document or shrink a file (100 KB/page).",
    },
  ]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function clearPendingFile(revoke = true) {
    if (revoke && pendingPreviewUrl) {
      URL.revokeObjectURL(pendingPreviewUrl);
    }
    setPendingFile(null);
    setPendingPreviewUrl(null);
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    setMenuOpen(false);
    if (!file) return;

    setInputError("");
    if (pendingPreviewUrl) {
      URL.revokeObjectURL(pendingPreviewUrl);
    }
    setPendingFile(file);
    if (file.type.startsWith("image/")) {
      setPendingPreviewUrl(URL.createObjectURL(file));
    } else {
      setPendingPreviewUrl(null);
    }
  }

  async function handleShrinkSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    setMenuOpen(false);
    if (!file || loading) return;

    setInputError("");
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: `Shrink file: ${file.name}` },
    ]);
    setLoadingText("Shrinking file to 100 KB/page limit…");
    setLoading(true);

    try {
      const { result, blob } = await shrinkFile(file);
      const url = URL.createObjectURL(blob);
      const downloadName =
        file.type === "application/pdf" ? "marga-shrunk.pdf" : "marga-shrunk.jpg";

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          imageUrl: file.type.startsWith("image/") ? url : undefined,
          text: [
            `Pages: ${result.pages} (max 10)`,
            `Size per page: ${result.kbPerPage.join(", ")} KB (max 100 KB/page)`,
            `Fits e-District limit: ${result.fits ? "Yes" : "No"}`,
          ].join("\n"),
          kind: "shrink_download",
          downloadUrl: url,
          downloadName,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text:
            err instanceof Error ? err.message : "Could not shrink that file.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function markMessageResolved(id: string) {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, resolved: true } : m))
    );
  }

  async function handleConfirmMaskedAndSend(msg: ChatMessage) {
    const imagesToSend =
      msg.maskedImages && msg.maskedImages.length > 0
        ? msg.maskedImages
        : msg.maskedDataUrl
        ? [msg.maskedDataUrl]
        : [];
    if ((imagesToSend.length === 0 && !msg.ocrText) || loading) return;
    markMessageResolved(msg.id);
    setLoadingText("Reading masked document…");
    setLoading(true);

    try {
      const res = await fetch("/api/read-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maskedImages: imagesToSend,
          maskedText: msg.ocrText ?? "",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (msg.ocrText && msg.ocrText.trim().length >= 15) {
          const local = parseReadingFromText(msg.ocrText, "phone", 1, true);
          const getVal = (k: string) =>
            local.details.find((d) => d.name === k)?.value ?? null;
          const fallbackExt: ExtractedDocumentJson = {
            type: local.docType,
            name: (getVal("holder_name") ?? getVal("title")) as string | null,
            birthDate: getVal("birth_date") as string | null,
            expiry: getVal("expiry_date") as string | null,
            deadline: getVal("last_date") as string | null,
            fee: getVal("fee_rupees") as number | null,
            documents: Array.isArray(getVal("papers"))
              ? (getVal("papers") as string[])
              : [],
            formStatus: null,
            filledFields: [],
            missingFields: [],
            readable: local.readable,
          };
          postExtractedBubble(fallbackExt, msg.ocrText);
          return;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: data.error ?? "Could not read document.",
          },
        ]);
        return;
      }

      postExtractedBubble(data as ExtractedDocumentJson, msg.ocrText ?? "");
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "Network error while reading the masked image.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function buildActionSummary(
    ext: ExtractedDocumentJson,
    ocrText: string
  ): string[] {
    const today = new Date().toISOString().slice(0, 10);
    const paper = (ext.type ?? "unknown") as DocType;
    const actions: string[] = [];

    if (ext.expiry) {
      if (ext.expiry < today) {
        actions.push(`• Expired on ${ext.expiry} (as of today, ${today}).`);
      } else {
        actions.push(
          `• Valid until ${ext.expiry} (not expired as of today, ${today}).`
        );
      }
    }
    if (ext.deadline) {
      if (ext.deadline < today) {
        actions.push(
          `• Deadline passed on ${ext.deadline} (as of today, ${today}).`
        );
      } else {
        actions.push(
          `• Deadline: ${ext.deadline} (still open as of today, ${today}).`
        );
      }
    }

    if (paper === "old_licence") {
      if (ext.expiry) {
        const exp = new Date(`${ext.expiry}T00:00:00Z`);
        const now = new Date(`${today}T00:00:00Z`);
        const monthsPast =
          (now.getUTCFullYear() - exp.getUTCFullYear()) * 12 +
          (now.getUTCMonth() - exp.getUTCMonth());
        if (monthsPast > 12) {
          actions.push(
            "• Licence expired over 1 year ago: a driving test is needed again."
          );
        } else if (monthsPast >= -12) {
          actions.push("• Eligible for renewal without a driving test.");
        }
      }
      const dobSource =
        ext.birthDate ??
        ocrText.match(
          /(?:dob|birth|born)[^\d]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[a-z]+\s+\d{4})/i
        )?.[1] ??
        null;
      let ageNote = "• Papers needed: Form 2, Form 1, photo, and fee.";
      if (dobSource) {
        const yearMatch = dobSource.match(/\d{4}/);
        if (yearMatch) {
          const age = Number(today.slice(0, 4)) - Number(yearMatch[0]);
          if (age > 40) {
            ageNote =
              "• Age is over 40: Form 1A (medical certificate) is also required with Form 2, Form 1, photo, and fee.";
          }
        }
      }
      actions.push(ageNote);
    } else if (paper === "scholarship_notice") {
      if (ext.documents.length > 0) {
        actions.push(`• Required papers: ${ext.documents.join(", ")}`);
      }
    } else if (ext.missingFields.length > 0) {
      actions.push(
        `• Next step: fill in ${ext.missingFields.join(", ")} before submitting.`
      );
    }

    return actions;
  }

  function postExtractedBubble(ext: ExtractedDocumentJson, ocrText: string) {
    if (!ext.readable) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "This image is too blurry to read clearly. Please upload a sharper photo.",
        },
      ]);
      return;
    }

    const isForm =
      ext.type === "form_1" ||
      ext.type === "form_1a" ||
      ext.type === "form_2" ||
      ext.type === "other_form";

    const actionLines = buildActionSummary(ext, ocrText);

    const lines = isForm
      ? [
          `Document type: ${(ext.type ?? "other_form").replace(/_/g, " ")}`,
          ...(ext.name ? [`Form: ${ext.name}`] : []),
          ...(ext.formStatus
            ? [`Form status: ${ext.formStatus.replace(/_/g, " ")}`]
            : []),
          ...(ext.filledFields.length > 0
            ? ["Filled:", ...ext.filledFields.map((f) => `• ${f}`)]
            : []),
          ...(ext.missingFields.length > 0
            ? ["To be filled:", ...ext.missingFields.map((f) => `• ${f}`)]
            : []),
          ...(ext.deadline
            ? [`Last date / Submission date: ${ext.deadline}`]
            : []),
          ...(ext.expiry ? [`Valid till / Expiry date: ${ext.expiry}`] : []),
          ...(ext.fee !== null ? [`Fee: Rs ${ext.fee}`] : []),
          ...(ext.documents.length > 0
            ? [`Required documents: ${ext.documents.join(", ")}`]
            : []),
          ...(actionLines.length > 0 ? ["", ...actionLines] : []),
          "",
          "Is this right?",
        ]
      : [
          `Document type: ${(ext.type ?? "unknown").replace(/_/g, " ")}`,
          `Name: ${ext.name ?? "Not found"}`,
          ...(ext.birthDate ? [`Birth date: ${ext.birthDate}`] : []),
          `Expiry date: ${ext.expiry ?? "Not found"}`,
          ...(ext.deadline ? [`Deadline: ${ext.deadline}`] : []),
          ...(ext.fee !== null ? [`Fee: Rs ${ext.fee}`] : []),
          ...(ext.documents.length > 0
            ? [`Required documents: ${ext.documents.join(", ")}`]
            : []),
          ...(actionLines.length > 0 ? ["", ...actionLines] : []),
          "",
          "Is this right?",
        ];

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: lines.join("\n"),
        kind: "extracted_confirm",
        extracted: ext,
        ocrText,
      },
    ]);
  }

  function runPlainDocumentCheck(
    ext: ExtractedDocumentJson,
    ocrText: string,
    personSaid: boolean | null = null
  ) {
    const reading = extractedToReading(ext, ocrText);
    const paper =
      reading.docType === "unknown" ? "other_form" : reading.docType;
    const today = new Date().toISOString().slice(0, 10);
    const check = checkDocument(
      paper,
      reading,
      {
        facts: {
          holderName: ext.name,
          submitOn: today,
          collegeDate: ext.deadline,
          lastDate: ext.deadline,
          certificateFrom: null,
        },
      },
      12
    );

    if (personSaid !== null && check.nameMatch) {
      check.nameMatch.personSaid = personSaid;
      if (personSaid === false) {
        check.result = "fix";
        if (!check.reasons.includes("name_differs")) {
          check.reasons.push("name_differs");
        }
      } else if (check.reasons.length === 0) {
        check.result = "ready";
      }
    }

    if (check.result === "ask_person") {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "Are these the same person?",
          kind: "ask_person",
          extracted: ext,
          ocrText,
        },
      ]);
      return;
    }

    const baseStatus =
      check.result === "ready"
        ? "Ready — this document passed the check."
        : check.reasons.includes("expired")
        ? `Fix: this certificate has expired${check.expiresOn ? ` (valid until ${check.expiresOn})` : ""}.`
        : `Fix: ${check.reasons.join(", ")}`;

    const actions: string[] = [];
    if (ext.expiry) {
      if (ext.expiry < today) {
        actions.push(`• Expired on ${ext.expiry} (as of today, ${today}).`);
      } else {
        actions.push(
          `• Valid until ${ext.expiry} (not expired as of today, ${today}).`
        );
      }
    }
    if (ext.deadline) {
      if (ext.deadline < today) {
        actions.push(
          `• Deadline passed on ${ext.deadline} (as of today, ${today}).`
        );
      } else {
        actions.push(
          `• Deadline: ${ext.deadline} (still open as of today, ${today}).`
        );
      }
    }

    if (paper === "old_licence") {
      if (ext.expiry) {
        const exp = new Date(`${ext.expiry}T00:00:00Z`);
        const now = new Date(`${today}T00:00:00Z`);
        const monthsPast =
          (now.getUTCFullYear() - exp.getUTCFullYear()) * 12 +
          (now.getUTCMonth() - exp.getUTCMonth());
        if (monthsPast > 12) {
          actions.push(
            "• Licence expired over 1 year ago: a driving test is needed again."
          );
        } else if (monthsPast >= -12) {
          actions.push("• Eligible for renewal without a driving test.");
        }
      }
      const dobSource =
        ext.birthDate ??
        ocrText.match(
          /(?:dob|birth|born)[^\d]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[a-z]+\s+\d{4})/i
        )?.[1] ??
        null;
      let ageNote = "• Papers needed: Form 2, Form 1, photo, and fee.";
      if (dobSource) {
        const yearMatch = dobSource.match(/\d{4}/);
        if (yearMatch) {
          const age = Number(today.slice(0, 4)) - Number(yearMatch[0]);
          if (age > 40) {
            ageNote =
              "• Age is over 40: Form 1A (medical certificate) is also required with Form 2, Form 1, photo, and fee.";
          }
        }
      }
      actions.push(ageNote);
    } else if (paper === "income_certificate" && check.reasons.includes("expired")) {
      actions.push(
        "• Apply for a new income certificate (takes 6 working days in Kerala)."
      );
    } else if (paper === "scholarship_notice") {
      if (ext.deadline) {
        actions.push(`• Submit before: ${ext.deadline}`);
      }
      if (ext.documents.length > 0) {
        actions.push(`• Required papers: ${ext.documents.join(", ")}`);
      }
    } else if (ext.missingFields.length > 0) {
      actions.push(
        `• Next step: fill in ${ext.missingFields.join(", ")} before submitting.`
      );
    }

    const statusText =
      actions.length > 0 ? `${baseStatus}\n${actions.join("\n")}` : baseStatus;

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: statusText,
      },
    ]);
  }

  function handleConfirmExtracted(msg: ChatMessage, isRight: boolean) {
    markMessageResolved(msg.id);
    setEditingMsgId(null);

    if (!isRight) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "Please upload a clearer photo or tap + to try again.",
        },
      ]);
      return;
    }

    if (!msg.extracted) return;
    runPlainDocumentCheck(msg.extracted, msg.ocrText ?? "");
  }

  function handleSaveEditsAndConfirm(msg: ChatMessage) {
    if (!msg.extracted) return;
    const updated: ExtractedDocumentJson = {
      ...msg.extracted,
      name: editName.trim() || null,
      expiry: editExpiry.trim() || null,
      deadline: editDeadline.trim() || null,
    };
    markMessageResolved(msg.id);
    setEditingMsgId(null);
    runPlainDocumentCheck(updated, msg.ocrText ?? "");
  }

  function handlePlayIsThisRightAudio() {
    const clip = getSavedAudioClip("question.is_this_right", "en");
    if (!clip) return;
    const audio = new Audio(clip.file);
    void audio.play().catch(() => {});
  }

  async function submitQuestion() {
    if (loading) return;

    const trimmed = question.trim();
    const fileToSend = pendingFile;
    const previewToKeep = pendingPreviewUrl;

    if (!trimmed && !fileToSend) {
      setInputError("Enter a message or attach a document.");
      return;
    }

    setInputError("");
    const masked = trimmed ? hidePrivate(trimmed) : { text: "", hidden: [] };
    const userText =
      masked.text || (fileToSend ? `Uploaded: ${fileToSend.name}` : "");

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: "user",
        text: userText,
        imageUrl: previewToKeep ?? undefined,
        meta:
          masked.hidden.length > 0
            ? `Privacy shield hid: ${masked.hidden.join(", ")}`
            : undefined,
      },
    ]);
    setQuestion("");
    clearPendingFile(false);
    setLoading(true);

    try {
      if (fileToSend) {
        setLoadingText("Checking document & extracting text…");
        const preparedDoc = await prepareDocumentContent(fileToSend, 5);

        const allMaskedItems = new Set<string>();
        const maskedImages: string[] = [];
        const pageTextChunks: string[] = [];
        const methodSummary: string[] = [];
        let blurryCount = 0;

        for (const page of preparedDoc.pages) {
          if (page.method === "pdf_text" && page.text) {
            page.maskedItems?.forEach((item) => allMaskedItems.add(item));
            pageTextChunks.push(`[Page ${page.pageNumber}]\n${page.text}`);
            methodSummary.push(`p.${page.pageNumber}: PDF text`);
          } else if (page.method === "ocr" && page.image) {
            setLoadingText(`Checking clarity & masking page ${page.pageNumber}…`);
            const blurryFirst = await isImageBlurry(page.image.dataUrl);
            if (blurryFirst) {
              blurryCount++;
              continue;
            }
            const maskedImg = await maskSensitiveImage(page.image.dataUrl);
            if (maskedImg.isBlurry) {
              blurryCount++;
              continue;
            }
            maskedImg.maskedItems.forEach((item) => allMaskedItems.add(item));
            maskedImages.push(maskedImg.maskedDataUrl);
            if (maskedImg.ocrText.trim()) {
              pageTextChunks.push(
                `[Page ${page.pageNumber}]\n${hidePrivate(maskedImg.ocrText).text}`
              );
            }
            methodSummary.push(`p.${page.pageNumber}: OCR`);
          }
        }

        if (pageTextChunks.length === 0 && maskedImages.length === 0 && blurryCount > 0) {
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant",
              text: "This image is too blurry to read. Please upload a clearer photo.",
            },
          ]);
          return;
        }

        const combinedMaskedText = pageTextChunks.join("\n\n");
        const localOcr = parseReadingFromText(
          combinedMaskedText,
          "phone",
          preparedDoc.totalPages,
          combinedMaskedText.trim().length >= 15
        );
        const ocrFields = localOcr.details
          .filter((d) => d.value !== null)
          .map(
            (d) =>
              `• ${d.name.replace(/_/g, " ")}: ${
                Array.isArray(d.value) ? d.value.join(", ") : String(d.value)
              }`
          );

        const parts: string[] = [];
        if (preparedDoc.totalPages > 1 || methodSummary.length > 0) {
          parts.push(
            `Pages (${preparedDoc.totalPages}): ${methodSummary.join(", ")}`
          );
        }
        if (allMaskedItems.size > 0) {
          parts.push(`Masked: ${Array.from(allMaskedItems).join(", ")}`);
        }
        if (ocrFields.length > 0) {
          parts.push(...ocrFields);
        }
        parts.push("Please confirm nothing private is visible before sending.");

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            imageUrl: maskedImages[0],
            text: parts.join("\n"),
            kind: "masked_confirm",
            maskedDataUrl: maskedImages[0],
            maskedImages,
            ocrText: combinedMaskedText,
          },
        ]);
      } else {
        setLoadingText("Thinking…");
        const answer = await askAi({
          job: "write",
          lang: "en",
          text: masked.text,
          options: [],
          rules: [],
          image: null,
          visitorId: getOrCreateVisitorId(),
        });

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: answer.text ?? "I could not generate an answer right now.",
          },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text:
            err instanceof Error && fileToSend
              ? err.message
              : "AI keys are currently offline or at daily limit.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSpeakNow() {
    setInputError("");
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setInputError("Voice input is not supported in this browser.");
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setListening(false);
      setInputError("Microphone access denied or unavailable.");
    };
    rec.onend = () => setListening(false);
    rec.start();
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    void submitQuestion();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitQuestion();
    }
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        overflow: "hidden",
      }}
    >
      <header
        className="shell"
        style={{
          width: "100%",
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          paddingTop: "0.9rem",
          paddingBottom: "0.9rem",
          borderBottom: "1px solid var(--line)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="22" r="12" fill="#F58B00" />
            <path d="M4 28h32v4H4z" fill="#00584F" />
          </svg>
          <strong style={{ fontSize: "1.4rem", letterSpacing: "-0.02em" }}>
            Marga
          </strong>
        </div>
      </header>

      <main
        className="shell"
        style={{
          width: "100%",
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          paddingTop: "1rem",
          paddingBottom: "1rem",
        }}
      >
        <section
          className="task"
          style={{
            width: "100%",
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            background: "var(--white)",
            border: "1px solid var(--line)",
            borderRadius: 20,
            padding: "1.25rem",
          }}
        >
          <h1
            style={{
              margin: "0 0 0.75rem 0",
              fontSize: "1.5rem",
              flexShrink: 0,
            }}
          >
            Chat with Marga
          </h1>

          {/* Scrollable messages area */}
          <div
            aria-live="polite"
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
              paddingRight: "0.25rem",
              marginBottom: "1rem",
            }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                  maxWidth: "85%",
                  padding: "0.8rem 1.05rem",
                  borderRadius: 16,
                  background: m.role === "user" ? "var(--sky)" : "var(--paper)",
                  border: "1px solid var(--line)",
                  whiteSpace: "pre-line",
                }}
              >
                {m.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.imageUrl}
                    alt="Document preview"
                    style={{
                      display: "block",
                      maxWidth: 260,
                      maxHeight: 180,
                      borderRadius: 10,
                      marginBottom: m.text ? "0.5rem" : 0,
                      border: "1px solid var(--line)",
                    }}
                  />
                )}
                {m.text && <p style={{ margin: 0 }}>{m.text}</p>}

                {m.kind === "masked_confirm" && !m.resolved && (
                  <div className="row actions" style={{ marginTop: "0.75rem" }}>
                    <button
                      type="button"
                      className="btn primary"
                      disabled={loading}
                      onClick={() => void handleConfirmMaskedAndSend(m)}
                    >
                      Nothing private visible — Send
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      disabled={loading}
                      onClick={() => {
                        markMessageResolved(m.id);
                        setMessages((prev) => [
                          ...prev,
                          {
                            id: `a-${Date.now()}`,
                            role: "assistant",
                            text: "Cancelled. Nothing was sent to the server.",
                          },
                        ]);
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {m.kind === "extracted_confirm" && !m.resolved && (
                  <div style={{ marginTop: "0.75rem" }}>
                    {editingMsgId === m.id ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "0.5rem",
                          marginBottom: "0.75rem",
                        }}
                      >
                        <input
                          type="text"
                          aria-label="Edit name"
                          placeholder="Name"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          style={{ padding: "0.5rem", borderRadius: 8, border: "1px solid var(--edge)" }}
                        />
                        <input
                          type="text"
                          aria-label="Edit expiry date"
                          placeholder="Expiry (YYYY-MM-DD)"
                          value={editExpiry}
                          onChange={(e) => setEditExpiry(e.target.value)}
                          style={{ padding: "0.5rem", borderRadius: 8, border: "1px solid var(--edge)" }}
                        />
                        <input
                          type="text"
                          aria-label="Edit deadline"
                          placeholder="Deadline (YYYY-MM-DD)"
                          value={editDeadline}
                          onChange={(e) => setEditDeadline(e.target.value)}
                          style={{ padding: "0.5rem", borderRadius: 8, border: "1px solid var(--edge)" }}
                        />
                        <div className="row actions">
                          <button
                            type="button"
                            className="btn primary"
                            onClick={() => handleSaveEditsAndConfirm(m)}
                          >
                            Save &amp; confirm
                          </button>
                          <button
                            type="button"
                            className="btn secondary"
                            onClick={() => setEditingMsgId(null)}
                          >
                            Cancel edit
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="row actions">
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => handleConfirmExtracted(m, true)}
                        >
                          Yes, this is right
                        </button>
                        <button
                          type="button"
                          className="btn secondary"
                          onClick={() => {
                            setEditingMsgId(m.id);
                            setEditName(m.extracted?.name ?? "");
                            setEditExpiry(m.extracted?.expiry ?? "");
                            setEditDeadline(m.extracted?.deadline ?? "");
                          }}
                        >
                          Edit details
                        </button>
                        <button
                          type="button"
                          className="btn secondary"
                          onClick={handlePlayIsThisRightAudio}
                        >
                          Listen
                        </button>
                        <button
                          type="button"
                          className="btn secondary"
                          onClick={() => handleConfirmExtracted(m, false)}
                        >
                          No, retake
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {m.kind === "ask_person" && !m.resolved && (
                  <div className="row actions" style={{ marginTop: "0.75rem" }}>
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => {
                        markMessageResolved(m.id);
                        if (m.extracted) {
                          runPlainDocumentCheck(m.extracted, m.ocrText ?? "", true);
                        }
                      }}
                    >
                      Yes, same person
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => {
                        markMessageResolved(m.id);
                        if (m.extracted) {
                          runPlainDocumentCheck(m.extracted, m.ocrText ?? "", false);
                        }
                      }}
                    >
                      No, different person
                    </button>
                  </div>
                )}

                {m.kind === "shrink_download" && m.downloadUrl && (
                  <div className="row actions" style={{ marginTop: "0.75rem" }}>
                    <a
                      href={m.downloadUrl}
                      download={m.downloadName ?? "marga-shrunk.jpg"}
                      className="btn primary"
                    >
                      Download ({m.downloadName})
                    </a>
                  </div>
                )}

                {m.meta && (
                  <p
                    style={{
                      margin: "0.35rem 0 0 0",
                      fontSize: "0.85rem",
                      color: "var(--edge)",
                    }}
                  >
                    {m.meta}
                  </p>
                )}
              </div>
            ))}
            {loading && (
              <p role="status" style={{ margin: 0, fontWeight: 700 }}>
                {loadingText}
              </p>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Pinned composer box */}
          <form onSubmit={handleSend} style={{ flexShrink: 0, position: "relative" }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileSelect}
              style={{ display: "none" }}
            />
            <input
              ref={shrinkInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => void handleShrinkSelect(e)}
              style={{ display: "none" }}
            />

            {/* + Action Menu */}
            {menuOpen && (
              <div
                style={{
                  position: "absolute",
                  bottom: "100%",
                  left: 0,
                  marginBottom: "0.5rem",
                  background: "var(--white)",
                  border: "2px solid var(--edge)",
                  borderRadius: 16,
                  padding: "0.4rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.25rem",
                  zIndex: 10,
                  boxShadow: "0 6px 20px rgba(0,0,0,0.12)",
                }}
              >
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={menuItemStyle}
                >
                  Upload document (JPG, PNG, PDF)
                </button>
                <button
                  type="button"
                  onClick={() => shrinkInputRef.current?.click()}
                  style={menuItemStyle}
                >
                  Shrink file (100 KB/page, max 10 pages)
                </button>
              </div>
            )}

            {inputError && (
              <p
                id="chat-error"
                role="alert"
                style={{
                  color: "var(--error)",
                  fontWeight: 700,
                  margin: "0 0 0.5rem 0",
                  fontSize: "1rem",
                }}
              >
                {inputError}
              </p>
            )}

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.5rem",
                padding: "0.75rem",
                borderRadius: 20,
                border: "2px solid var(--edge)",
                background: "var(--paper)",
              }}
            >
              {pendingFile && (
                <div
                  style={{
                    position: "relative",
                    display: "inline-flex",
                    alignItems: "center",
                    alignSelf: "flex-start",
                    borderRadius: 12,
                    border: "1px solid var(--line)",
                    background: "var(--white)",
                    padding: pendingPreviewUrl
                      ? 0
                      : "0.5rem 2.25rem 0.5rem 0.75rem",
                    overflow: "hidden",
                  }}
                >
                  {pendingPreviewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pendingPreviewUrl}
                      alt={pendingFile.name}
                      style={{
                        display: "block",
                        width: 140,
                        height: 96,
                        objectFit: "cover",
                      }}
                    />
                  ) : (
                    <span style={{ fontSize: "0.95rem", fontWeight: 700 }}>
                      {pendingFile.name}
                    </span>
                  )}

                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() => clearPendingFile(true)}
                    style={{
                      position: "absolute",
                      top: 4,
                      right: 4,
                      width: 26,
                      height: 26,
                      borderRadius: "9999px",
                      border: "none",
                      background: "var(--ink)",
                      color: "var(--white)",
                      fontSize: "0.9rem",
                      fontWeight: 700,
                      lineHeight: 1,
                      cursor: "pointer",
                    }}
                  >
                    ×
                  </button>
                </div>
              )}

              <textarea
                id="chat-question"
                aria-label="Your question"
                aria-describedby={inputError ? "chat-error" : undefined}
                rows={1}
                value={question}
                placeholder="Write a message..."
                onKeyDown={handleKeyDown}
                onChange={(e) => {
                  setQuestion(e.target.value);
                  if (inputError) setInputError("");
                }}
                style={{
                  width: "100%",
                  border: "none",
                  background: "transparent",
                  color: "var(--ink)",
                  fontSize: "1.125rem",
                  lineHeight: 1.4,
                  padding: "0.25rem",
                  resize: "none",
                  outline: "none",
                }}
              />

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <button
                  type="button"
                  aria-label="More options"
                  title="Upload, shrink file, or try a sample"
                  disabled={loading}
                  onClick={() => setMenuOpen((o) => !o)}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "9999px",
                    border: "none",
                    background: menuOpen ? "var(--sand)" : "transparent",
                    color: "var(--ink)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </button>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.4rem",
                  }}
                >
                  <button
                    type="button"
                    aria-label={listening ? "Listening" : "Speak now"}
                    title="Speak now"
                    disabled={loading || listening}
                    onClick={handleSpeakNow}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "9999px",
                      border: "none",
                      background: listening ? "var(--sand)" : "transparent",
                      color: listening ? "var(--teal)" : "var(--ink)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="9" y="2" width="6" height="11" rx="3" />
                      <path d="M5 10a7 7 0 0 0 14 0" />
                      <line x1="12" y1="17" x2="12" y2="22" />
                    </svg>
                  </button>

                  <button
                    type="submit"
                    aria-label="Send question"
                    title="Send question"
                    disabled={loading}
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: "9999px",
                      border: "none",
                      background: "var(--teal)",
                      color: "var(--white)",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M5 12h14" />
                      <path d="m12 5 7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

const menuItemStyle: React.CSSProperties = {
  textAlign: "left",
  padding: "0.65rem 1rem",
  borderRadius: 10,
  border: "none",
  background: "transparent",
  color: "var(--ink)",
  fontSize: "1rem",
  fontWeight: 700,
  cursor: "pointer",
};
