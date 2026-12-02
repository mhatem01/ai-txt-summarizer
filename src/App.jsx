/* --------------------------------------------------------
             The Ingenium Core Team
 Created by: MOHAMED HATEM MOHAMED (TEAM LEADER)
           & EBRAHIM MOHAMED RASAD
           & MALAK WALID ELMANSY
 * -------------------------------------------------------- */

import { GoogleGenAI } from "@google/genai";
import { useState, useEffect, useRef } from "react";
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
  HiStar,
  HiPhotograph,
  HiX,
} from "react-icons/hi";

const ANIMATED_TITLES = [
  "AI Multimodal Analyzer",
  "AI Smart Summarizer",
  "Vision & Document Reader",
  "Lecture & PDF Assistant",
];

function App() {
  const [text, setText] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [scanStage, setScanStage] = useState("");
  const [attachedFile, setAttachedFile] = useState(null); // { name, mimeType, base64Data, previewUrl, isPdf }
  const [analysisMode, setAnalysisMode] = useState("concise"); // 'concise' | 'lecture' | 'scan'
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showTeamPage, setShowTeamPage] = useState(false);

  // Typewriter animation state
  const [titleIndex, setTitleIndex] = useState(0);
  const [displayedTitle, setDisplayedTitle] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    const currentFullTitle = ANIMATED_TITLES[titleIndex];
    let timeout;

    if (!isDeleting && displayedTitle.length < currentFullTitle.length) {
      timeout = setTimeout(() => {
        setDisplayedTitle(currentFullTitle.slice(0, displayedTitle.length + 1));
      }, 65);
    } else if (!isDeleting && displayedTitle.length === currentFullTitle.length) {
      timeout = setTimeout(() => {
        setIsDeleting(true);
      }, 2200);
    } else if (isDeleting && displayedTitle.length > 0) {
      timeout = setTimeout(() => {
        setDisplayedTitle(currentFullTitle.slice(0, displayedTitle.length - 1));
      }, 35);
    } else if (isDeleting && displayedTitle.length === 0) {
      setIsDeleting(false);
      setTitleIndex((prev) => (prev + 1) % ANIMATED_TITLES.length);
    }

    return () => clearTimeout(timeout);
  }, [displayedTitle, isDeleting, titleIndex]);

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (attachedFile?.previewUrl) {
        URL.revokeObjectURL(attachedFile.previewUrl);
      }
    };
  }, [attachedFile]);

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

  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        const base64 = result.split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    if (file.size > 15 * 1024 * 1024) {
      setError("File size exceeds 15MB. Please upload a smaller image or PDF.");
      return;
    }

    const lowerName = file.name.toLowerCase();
    const mimeType = file.type;

    try {
      if (
        mimeType === "text/plain" ||
        lowerName.endsWith(".txt") ||
        lowerName.endsWith(".md") ||
        lowerName.endsWith(".csv")
      ) {
        const content = await file.text();
        setText(content);
        removeAttachment();
        setAnalysisMode("lecture");
      } else if (
        mimeType === "application/pdf" ||
        lowerName.endsWith(".pdf")
      ) {
        const base64Data = await fileToBase64(file);
        if (attachedFile?.previewUrl) URL.revokeObjectURL(attachedFile.previewUrl);
        setAttachedFile({
          name: file.name,
          mimeType: "application/pdf",
          base64Data,
          previewUrl: null,
          isPdf: true,
        });
        setAnalysisMode("lecture");
      } else if (
        mimeType.startsWith("image/") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".webp")
      ) {
        const base64Data = await fileToBase64(file);
        if (attachedFile?.previewUrl) URL.revokeObjectURL(attachedFile.previewUrl);
        const previewUrl = URL.createObjectURL(file);
        setAttachedFile({
          name: file.name,
          mimeType: mimeType || "image/jpeg",
          base64Data,
          previewUrl,
          isPdf: false,
        });
        setAnalysisMode("scan");
      } else {
        setError("Unsupported format. Please upload an Image (JPG/PNG/WEBP), PDF, or TXT file.");
      }
    } catch (err) {
      console.error("File error:", err);
      setError("Failed to attach file. Please try again.");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const removeAttachment = () => {
    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }
    setAttachedFile(null);
  };

  const pasteText = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      setText(clipboardText);
      setError(null);
    } catch (err) {
      console.error("Failed to paste: ", err);
      setError("Failed to paste text. Please paste it manually using Ctrl+V.");
    }
  };

  const cleanMarkdown = (rawText) => {
    return rawText
      .replace(/\*\*/g, "")
      .replace(/##+/g, "")
      .trim();
  };

  const buildPromptInstruction = () => {
    const userPrompt = text.trim();
    const arabicUser = isArabic(userPrompt);

    if (attachedFile) {
      if (userPrompt.length > 0) {
        return arabicUser
          ? `قم بتحليل الملف المرفق بدقة وإجابة طلب المستخدم التالي بوضوح وتنظيم وبدون استخدام رموز الماركدون أو النجمات:\n${userPrompt}`
          : `Analyze the attached file carefully and fulfill the user's request clearly and accurately without using markdown asterisks or hashtags:\n${userPrompt}`;
      }

      if (analysisMode === "scan") {
        return "Inspect this document or image intelligently. Identify the document type (such as Passport, ID, Certificate, Form, or Handwritten Note), extract all key fields and data clearly in structured lines, and summarize its content accurately without using markdown asterisks or hashtags.";
      }

      if (analysisMode === "lecture") {
        return "Analyze and summarize this lecture or PDF document into clear, well-organized key takeaways, main concepts, and important details. Respond in the same language as the document without using markdown asterisks or hashtags.";
      }

      return "Provide a clear, intelligent summary and analysis of the attached file in the same language as its content without using markdown asterisks or hashtags.";
    }

    if (analysisMode === "lecture") {
      return arabicUser
        ? `لخّص المحاضرة أو النص الدراسي التالي في نقاط رئيسية واضحة ومنظمة مع إبراز أهم المفاهيم بدون استخدام رموز الماركدون أو النجمات:\n\n${userPrompt}`
        : `Summarize the following lecture or study text into clear, structured key points and core concepts without using markdown asterisks or hashtags:\n\n${userPrompt}`;
    }

    return arabicUser
      ? `لخّص النص التالي بأسلوب واضح ومختصر باللغة العربية بدون استخدام رموز الماركدون أو النجمات:\n\n${userPrompt}`
      : `Provide a concise, clear summary of the following text without using markdown asterisks or hashtags:\n\n${userPrompt}`;
  };

  const analyzeContent = async () => {
    if (!attachedFile && !text.trim()) {
      setError("Please enter text or upload an image / PDF document first.");
      return;
    }

    if (!attachedFile && text.trim().length < 50) {
      setError("Text is too short. Please enter at least 50 characters or attach a file.");
      return;
    }

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY?.trim();
    if (!apiKey) {
      setError("API Key is missing! Please add VITE_GEMINI_API_KEY in your environment variables.");
      return;
    }

    handleStopSpeech();
    setLoading(true);
    setError(null);
    setSummary("");
    setScanStage(
      attachedFile
        ? "Analyzing visual & document structure with Gemini Vision..."
        : "Processing and summarizing text..."
    );

    try {
      const ai = new GoogleGenAI({ apiKey });
      const models = [
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-3.5-flash",
        "gemini-4-hydrogen",
      ];

      let success = false;
      let errorsList = [];
      const promptText = buildPromptInstruction();

      const requestContents = attachedFile
        ? [
            {
              inlineData: {
                mimeType: attachedFile.mimeType,
                data: attachedFile.base64Data,
              },
            },
            promptText,
          ]
        : promptText;

      for (const modelName of models) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: requestContents,
          });

          if (response && response.text) {
            setSummary(cleanMarkdown(response.text));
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
      setScanStage("");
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

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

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
    removeAttachment();
    setError(null);
    setCopied(false);
  };

  const animationStyles = `
    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(16px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    @keyframes shimmerScan {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes pulseGlow {
      0%, 100% { transform: scale(1); filter: drop-shadow(0 0 6px rgba(147, 51, 234, 0.35)); }
      50% { transform: scale(1.08); filter: drop-shadow(0 0 14px rgba(59, 130, 246, 0.65)); }
    }
    .animate-fade-in-up {
      animation: fadeInUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .animate-scan-bar {
      background: linear-gradient(90deg, #9333ea 0%, #3b82f6 50%, #9333ea 100%);
      background-size: 200% 100%;
      animation: shimmerScan 1.8s linear infinite;
    }
    .animate-sparkle-glow {
      animation: pulseGlow 2.8s ease-in-out infinite;
    }
  `;

  if (showTeamPage) {
    return (
      <div
        data-theme="light"
        className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100 flex items-center justify-center p-4"
      >
        <style>{animationStyles}</style>
        <div className="card bg-base-100 shadow-2xl max-w-3xl w-full p-8 rounded-2xl border border-purple-200 animate-fade-in-up">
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
                <li>Multimodal AI & Document Vision</li>
                <li>User Experience & Interface Design</li>
              </ul>
            </div>
          </div>

          <div className="space-y-4 my-8">
            <div className="p-5 bg-gradient-to-r from-purple-50 to-indigo-50 shadow-md border-l-4 border-purple-700 rounded-r-xl border border-purple-200 transition-transform duration-300 hover:-translate-y-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-purple-800 text-lg">
                  MOHAMED HATEM MOHAMED
                </h2>
                <span className="badge badge-primary gap-1 font-bold py-3 px-3">
                  <HiStar className="w-3.5 h-3.5" /> TEAM LEADER
                </span>
              </div>
              <p className="text-sm text-purple-950/80 font-medium mt-1">
                Project Lead, Backend Architecture & AI Systems Integration
              </p>
            </div>

            <div className="p-5 bg-base-100 shadow-md border-l-4 border-blue-600 rounded-r-xl border border-base-200 transition-transform duration-300 hover:-translate-y-0.5">
              <h2 className="font-bold text-blue-600 text-lg">
                EBRAHIM MOHAMED RASAD
              </h2>
              <p className="text-sm text-base-content/70 mt-1">
                Frontend Developer & UI Implementation
              </p>
            </div>

            <div className="p-5 bg-base-100 shadow-md border-l-4 border-pink-600 rounded-r-xl border border-base-200 transition-transform duration-300 hover:-translate-y-0.5">
              <h2 className="font-bold text-pink-600 text-lg">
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
              <HiArrowLeft className="w-4 h-4" /> Back to Analyzer App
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
      <style>{animationStyles}</style>
      <div className="container mx-auto px-4 py-12">
        <div className="text-center mb-10 animate-fade-in-up">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold min-h-[3.5rem] sm:min-h-[4.5rem] bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3">
            <IoSparkles className="text-purple-600 hidden sm:block animate-sparkle-glow shrink-0" />
            <span>
              {displayedTitle}
              <span className="inline-block w-1 h-8 sm:h-11 bg-purple-600 ml-1 align-middle animate-pulse"></span>
            </span>
          </h1>
        </div>

        <div className="card bg-base-100 shadow-2xl max-w-5xl mx-auto animate-fade-in-up">
          <div className="card-body p-6 md:p-8">
            <div className="mb-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                  <HiPencilAlt className="text-purple-600 w-5 h-5" />{" "}
                  {attachedFile
                    ? "Optional Instructions or Question"
                    : "Enter Text or Upload Document"}
                </label>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/*,.pdf,.txt,.md,.csv,application/pdf,text/plain"
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-sm btn-secondary gap-1 transition-transform active:scale-95"
                  >
                    <HiUpload className="w-4 h-4" /> Upload Image / PDF
                  </button>

                  <button
                    onClick={pasteText}
                    className="btn btn-sm btn-outline btn-primary gap-1 transition-transform active:scale-95"
                  >
                    <HiClipboard className="w-4 h-4" /> Paste Text
                  </button>

                  {(text || attachedFile) && (
                    <button
                      onClick={clearAll}
                      className="btn btn-sm btn-outline btn-error gap-1 transition-transform active:scale-95"
                    >
                      <HiTrash className="w-4 h-4" /> Clear
                    </button>
                  )}
                </div>
              </div>

              {attachedFile && (
                <div className="mb-4 p-3 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-xl flex items-center justify-between gap-3 shadow-sm animate-fade-in-up">
                  <div className="flex items-center gap-3 overflow-hidden">
                    {attachedFile.previewUrl ? (
                      <img
                        src={attachedFile.previewUrl}
                        alt="Preview"
                        className="w-14 h-14 object-cover rounded-lg border border-purple-300 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 bg-purple-600 text-white rounded-lg flex items-center justify-center shrink-0">
                        <HiDocumentText className="w-8 h-8" />
                      </div>
                    )}
                    <div className="overflow-hidden">
                      <p className="font-bold text-sm text-purple-900 truncate">
                        {attachedFile.name}
                      </p>
                      <p className="text-xs text-purple-700 flex items-center gap-1 mt-0.5">
                        <HiPhotograph className="w-3.5 h-3.5" /> Ready for AI Vision Inspection
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={removeAttachment}
                    className="btn btn-ghost btn-xs btn-circle text-error"
                    title="Remove file"
                  >
                    <HiX className="w-5 h-5" />
                  </button>
                </div>
              )}

              <textarea
                className="textarea textarea-bordered w-full h-44 text-base focus:outline-none focus:border-purple-500 transition-colors"
                placeholder={
                  attachedFile
                    ? "Optional: Type a specific question (e.g., 'Extract all passport details' or 'Summarize this lecture in Arabic')..."
                    : "Paste your text here, or upload a Passport photo, ID, Scanned PDF, or Lecture file..."
                }
                value={text}
                onChange={(e) => setText(e.target.value)}
                dir="auto"
              ></textarea>

              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs text-base-content/60 mt-2 font-medium">
                <span>
                  {countWords(text)} {pluralize(countWords(text), "word", "words")} ·{" "}
                  {countSentences(text)}{" "}
                  {pluralize(countSentences(text), "sentence", "sentences")}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-base-content/70 mr-1">Mode:</span>
                  <button
                    type="button"
                    onClick={() => setAnalysisMode("concise")}
                    className={`btn btn-xs ${
                      analysisMode === "concise" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Concise Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnalysisMode("lecture")}
                    className={`btn btn-xs ${
                      analysisMode === "lecture" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Lecture Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnalysisMode("scan")}
                    className={`btn btn-xs ${
                      analysisMode === "scan" ? "btn-secondary" : "btn-ghost"
                    }`}
                  >
                    Smart Scan & Extract
                  </button>
                </div>

                <span>{text.length} characters</span>
              </div>
            </div>

            {error && (
              <div className="alert alert-error mb-6 shadow-md animate-fade-in-up">
                <HiExclamationCircle className="w-6 h-6 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={analyzeContent}
              disabled={loading || (!text.trim() && !attachedFile)}
              className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg transition-all active:scale-[0.99]"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-md"></span>
                  {attachedFile ? "Inspecting & Analyzing..." : "Summarizing..."}
                </>
              ) : (
                <>
                  <IoSparkles className="w-5 h-5" />{" "}
                  {attachedFile
                    ? "Inspect & Analyze File"
                    : analysisMode === "lecture"
                    ? "Summarize Lecture"
                    : "Summarize Text"}
                </>
              )}
            </button>

            {loading && scanStage && (
              <div className="mt-4 animate-fade-in-up">
                <div className="w-full h-1.5 rounded-full overflow-hidden bg-purple-100">
                  <div className="h-full w-full animate-scan-bar"></div>
                </div>
                <p className="text-center text-xs font-semibold text-purple-700 mt-2">
                  {scanStage}
                </p>
              </div>
            )}

            {summary && (
              <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner animate-fade-in-up">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                    <IoSparkles className="text-purple-600" />{" "}
                    {attachedFile || analysisMode === "scan"
                      ? "AI Vision & Document Analysis"
                      : analysisMode === "lecture"
                      ? "Lecture Key Takeaways"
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

            <div className="mt-10 pt-6 border-t border-base-200 flex flex-col items-center justify-center gap-2 text-center">
              <button
                onClick={() => setShowTeamPage(true)}
                className="btn btn-outline btn-accent btn-sm gap-2"
              >
                <HiUsers className="w-4 h-4" /> View Project Team & Details
              </button>

              <p className="text-xs font-medium text-base-content/60 flex items-center justify-center gap-1 mt-1">
                <IoSparkles className="text-purple-500 w-3.5 h-3.5" />
                <span>Powered by Google Gemini</span>
              </p>

              <p className="text-xs text-base-content/50 mt-1">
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
