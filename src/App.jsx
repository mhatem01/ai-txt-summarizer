/* --------------------------------------------------------
             The Ingenium Core Team
 Created by: MOHAMED HATEM MOHAMED (Team Leader)
           & EBRAHIM MOHAMED RASAD
           & MALAK WALID ELMANSY
 * -------------------------------------------------------- */

import { GoogleGenAI } from "@google/genai";
import { useState, useEffect, useRef } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { IoSparkles } from "react-icons/io5";
import {
  HiClipboard,
  HiExclamationCircle,
  HiPencilAlt,
  HiCheck,
  HiVolumeUp,
  HiStop,
  HiUsers,
  HiArrowLeft,
  HiTrash,
  HiUpload,
  HiDocumentText,
  HiAcademicCap,
  HiStar,
} from "react-icons/hi";

// Configure PDF.js worker via CDN for client-side PDF lecture extraction
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

function App() {
  const [text, setText] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [extractingFile, setExtractingFile] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [summaryMode, setSummaryMode] = useState("article"); // "article" | "lecture"
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showTeamPage, setShowTeamPage] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const isArabic = (str) => /[\u0600-\u06FF]/.test(str);

  const countWords = (str) => {
    return str
      .trim()
      .split(/\s+/)
      .filter((word) => word.length > 0).length;
  };

  const countSentences = (str) => {
    return str
      .trim()
      .split(/[.!?؟]+/)
      .filter((sentence) => sentence.trim().length > 0).length;
  };

  const pluralize = (count, singular, plural) => {
    return count === 1 ? singular : plural;
  };

  const pasteText = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      setText(clipboardText);
      setUploadedFileName("");
      setError(null);
    } catch (err) {
      console.error("Failed to paste: ", err);
      setError("Failed to paste text. Please paste it manually using Ctrl+V.");
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setSummary("");
    setUploadedFileName(file.name);
    setExtractingFile(true);

    try {
      const fileType = file.type;
      const fileNameLower = file.name.toLowerCase();

      if (fileType === "text/plain" || fileNameLower.endsWith(".txt")) {
        const plainText = await file.text();
        if (!plainText.trim()) {
          throw new Error("The uploaded text file is empty.");
        }
        setText(plainText.trim());
        setSummaryMode("lecture");
      } else if (
        fileType === "application/pdf" ||
        fileNameLower.endsWith(".pdf")
      ) {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let fullText = "";

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map((item) => item.str)
            .join(" ");
          fullText += pageText + "\n\n";
        }

        if (!fullText.trim()) {
          throw new Error(
            "Could not extract readable text from this PDF (it might be a scanned image)."
          );
        }

        setText(fullText.trim());
        setSummaryMode("lecture");
      } else {
        throw new Error("Unsupported file format. Please upload a PDF or TXT file.");
      }
    } catch (err) {
      console.error("File extraction error:", err);
      setError(err.message || "Failed to read the uploaded file.");
      setUploadedFileName("");
    } finally {
      setExtractingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const summarizeText = async () => {
    if (!text.trim()) {
      setError("Please enter text or upload a lecture file to summarize.");
      return;
    }

    if (text.trim().length < 50) {
      setError(
        "Text is too short to summarize. Please enter at least 50 characters."
      );
      return;
    }

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY?.trim();
    if (!apiKey) {
      setError(
        "API Key is missing! Please add VITE_GEMINI_API_KEY in your environment variables."
      );
      return;
    }

    handleStopSpeech();
    setLoading(true);
    setError(null);
    setSummary("");

    try {
      const ai = new GoogleGenAI({ apiKey });
      const models = [
        "gemini-2.5-flash",
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-2.0-flash",
      ];
      let success = false;
      let errorsList = [];

      const arabicText = isArabic(text);
      let promptInstruction = "";

      if (summaryMode === "lecture") {
        promptInstruction = arabicText
          ? "أنت مساعد أكاديمي ذكي. لخّص محتوى المحاضرة التالية باللغة العربية في نقاط رئيسية منظمة، مع استخراج أهم المفاهيم والمصطلحات الأساسية بدون استخدام رموز ماركدون مثل النجمتين (**):\n\n"
          : "You are an academic study assistant. Summarize the following lecture content into clear, structured key points and highlight core concepts/definitions without using markdown asterisks (**):\n\n";
      } else {
        promptInstruction = arabicText
          ? "لخّص النص التالي بأسلوب واضح ومختصر ومباشر باللغة العربية بدون استخدام أي عناوين جانبية أو نجمات ماركدون:\n\n"
          : "Provide a concise, clear summary of the following text directly without adding any header titles or markdown asterisks:\n\n";
      }

      for (const modelName of models) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: promptInstruction + text,
          });

          if (response && response.text) {
            const cleanOutput = response.text.replace(/\*\*/g, "").trim();
            setSummary(cleanOutput);
            success = true;
            break;
          }
        } catch (err) {
          console.error(`Error with ${modelName}:`, err);
          errorsList.push(`${modelName}: ${err?.message || "Failed"}`);
        }
      }

      if (!success) {
        setError(`Google API Error -> ${errorsList[0] || "Unknown error"}`);
      }
    } catch (globalErr) {
      setError(`Connection Error: ${globalErr.message}`);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy: ", err);
      setError("Failed to copy to clipboard. Please try again.");
    }
  };

  const handleSpeak = () => {
    if (!summary || !("speechSynthesis" in window)) return;

    if (isSpeaking) {
      handleStopSpeech();
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(summary);
    utterance.lang = isArabic(summary) ? "ar-SA" : "en-US";

    utterance.onend = () => {
      setIsSpeaking(false);
    };

    utterance.onerror = (event) => {
      console.error("SpeechSynthesisUtterance error", event);
      setIsSpeaking(false);
    };

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleStopSpeech = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const clearAll = () => {
    handleStopSpeech();
    setText("");
    setSummary("");
    setUploadedFileName("");
    setError(null);
    setCopied(false);
  };

  if (showTeamPage) {
    return (
      <div
        data-theme="light"
        className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100 flex items-center justify-center p-4"
      >
        <div className="card bg-base-100 shadow-2xl max-w-3xl w-full p-8 rounded-2xl border border-purple-200">
          <div className="text-center mb-6">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent mb-4 flex items-center justify-center gap-2">
              <HiUsers className="text-purple-600" /> The Ingenium Core Team
            </h1>
            <div className="bg-purple-900 p-5 rounded-xl max-w-md mx-auto text-left border border-purple-950 shadow-inner">
              <div className="flex items-center gap-2 text-purple-200 font-bold mb-3">
                <span className="text-base">🚀</span> Core Capabilities & Focus:
              </div>
              <ul className="list-disc list-inside text-sm text-purple-100 font-semibold space-y-2 pl-2">
                <li>Web Application Development</li>
                <li>Generative AI & Document Processing</li>
                <li>User Experience & Interface Design</li>
              </ul>
            </div>
          </div>

          <div className="space-y-4 my-8">
            {/* Team Leader Card */}
            <div className="p-5 bg-gradient-to-r from-purple-50 to-indigo-50 shadow-lg border-l-4 border-purple-600 rounded-r-xl border border-purple-200 relative">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-extrabold text-purple-700 text-lg tracking-wide">
                  MOHAMED HATEM MOHAMED
                </h2>
                <span className="badge badge-primary gap-1 font-bold py-3 px-3 shadow-sm">
                  <HiStar className="w-3.5 h-3.5 text-yellow-300" /> TEAM LEADER
                </span>
              </div>
              <p className="text-sm text-base-content/80 font-medium mt-1">
                Project Lead, Backend Architecture & AI Integration
              </p>
            </div>

            {/* Member 2 */}
            <div className="p-5 bg-base-100 shadow-md border-l-4 border-blue-600 rounded-r-xl border border-base-200">
              <h2 className="font-bold text-blue-600 text-lg tracking-wide">
                EBRAHIM MOHAMED RASAD
              </h2>
              <p className="text-sm text-base-content/70 mt-1">
                Frontend Developer & UI Implementation
              </p>
            </div>

            {/* Member 3 */}
            <div className="p-5 bg-base-100 shadow-md border-l-4 border-pink-600 rounded-r-xl border border-base-200">
              <h2 className="font-bold text-pink-600 text-lg tracking-wide">
                MALAK WALID ELMANSY
              </h2>
              <p className="text-sm text-base-content/70 mt-1">
                UX Research, Content Quality & Testing Specialist
              </p>
            </div>
          </div>

          <div className="text-center mt-6">
            <button
              onClick={() => setShowTeamPage(false)}
              className="inline-flex items-center gap-2 text-sm font-semibold text-purple-600 hover:text-purple-800 transition-colors btn btn-ghost btn-sm"
            >
              <HiArrowLeft className="w-4 h-4" /> Back to Summarizer App
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100"
    >
      <div className="container mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-3 bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3">
            <IoSparkles className="text-purple-600 hidden sm:block" /> AI Text & Lecture Summarizer
          </h1>
          <p className="text-lg md:text-xl text-base-content/70 font-medium">
            Summarize Articles, Notes & Lecture PDFs Instantly with Google Gemini AI
          </p>
        </div>

        <div className="card bg-base-100 shadow-2xl max-w-5xl mx-auto">
          <div className="card-body p-6 md:p-8">
            {/* Mode Selector Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-base-200">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSummaryMode("article")}
                  className={`btn btn-sm gap-1.5 ${
                    summaryMode === "article"
                      ? "btn-primary"
                      : "btn-ghost bg-base-200/60"
                  }`}
                >
                  <HiDocumentText className="w-4 h-4" /> Article / General Text
                </button>
                <button
                  onClick={() => setSummaryMode("lecture")}
                  className={`btn btn-sm gap-1.5 ${
                    summaryMode === "lecture"
                      ? "btn-secondary"
                      : "btn-ghost bg-base-200/60"
                  }`}
                >
                  <HiAcademicCap className="w-4 h-4" /> Lecture & Study Notes
                </button>
              </div>

              {uploadedFileName && (
                <span className="badge badge-accent badge-outline gap-1.5 py-3 px-3 text-xs font-semibold">
                  <HiDocumentText className="w-4 h-4" /> {uploadedFileName}
                </span>
              )}
            </div>

            <div className="mb-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
                <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                  <HiPencilAlt className="text-purple-600 w-5 h-5" /> Enter Text or Upload Lecture (PDF / TXT)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".pdf,.txt,application/pdf,text/plain"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={extractingFile}
                    className="btn btn-sm btn-secondary gap-1"
                  >
                    {extractingFile ? (
                      <>
                        <span className="loading loading-spinner loading-xs"></span>
                        Reading File...
                      </>
                    ) : (
                      <>
                        <HiUpload className="w-4 h-4" /> Upload PDF / TXT
                      </>
                    )}
                  </button>

                  <button
                    onClick={pasteText}
                    className="btn btn-sm btn-outline btn-primary gap-1"
                  >
                    <HiClipboard className="w-4 h-4" /> Paste Text
                  </button>

                  {text && (
                    <button
                      onClick={clearAll}
                      className="btn btn-sm btn-outline btn-error gap-1"
                    >
                      <HiTrash className="w-4 h-4" /> Clear
                    </button>
                  )}
                </div>
              </div>

              <textarea
                className="textarea textarea-bordered w-full h-52 text-base focus:outline-none focus:border-purple-500"
                placeholder="Paste your article, lecture notes, or upload a PDF / TXT lecture file above (at least 50 characters)..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                dir="auto"
              ></textarea>

              <div className="flex justify-between text-xs text-base-content/60 mt-2 font-medium">
                <span>
                  {countWords(text)} {pluralize(countWords(text), "word", "words")} ·{" "}
                  {countSentences(text)}{" "}
                  {pluralize(countSentences(text), "sentence", "sentences")}
                </span>
                <span>{text.length} characters</span>
              </div>
            </div>

            {error && (
              <div className="alert alert-error mb-6 shadow-md">
                <HiExclamationCircle className="w-6 h-6 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={summarizeText}
              disabled={loading || extractingFile || !text.trim()}
              className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-md"></span>
                  {summaryMode === "lecture"
                    ? "Summarizing Lecture..."
                    : "Summarizing Text..."}
                </>
              ) : (
                <>
                  <IoSparkles className="w-5 h-5" />{" "}
                  {summaryMode === "lecture"
                    ? "Summarize Lecture & Extract Key Points"
                    : "Summarize Text"}
                </>
              )}
            </button>

            {summary && (
              <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                    <IoSparkles className="text-purple-600" />{" "}
                    {summaryMode === "lecture"
                      ? "Lecture Study Summary"
                      : "AI Summary"}
                  </h2>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSpeak}
                      className={`btn btn-sm ${
                        isSpeaking ? "btn-error" : "btn-secondary"
                      } gap-1`}
                    >
                      {isSpeaking ? (
                        <>
                          <HiStop className="w-4 h-4" /> Stop Audio
                        </>
                      ) : (
                        <>
                          <HiVolumeUp className="w-4 h-4" /> Listen
                        </>
                      )}
                    </button>

                    <button
                      onClick={copyToClipboard}
                      className="btn btn-sm btn-outline btn-primary gap-1"
                    >
                      {copied ? (
                        <>
                          <HiCheck className="w-4 h-4 text-success" /> Copied!
                        </>
                      ) : (
                        <>
                          <HiClipboard className="w-4 h-4" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <p
                  className="text-base-content text-lg leading-relaxed whitespace-pre-line"
                  dir="auto"
                >
                  {summary}
                </p>
              </div>
            )}

            <div className="mt-10 pt-6 border-t border-base-200 text-center">
              <button
                onClick={() => setShowTeamPage(true)}
                className="btn btn-outline btn-accent btn-sm gap-2"
              >
                <HiUsers className="w-4 h-4" /> View Project Team & Details
              </button>
              <p className="text-xs text-base-content/50 mt-3">
                All Rights Reserved ©The Ingenium Core Team 2026
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
