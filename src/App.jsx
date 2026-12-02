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
  HiEye,
} from "react-icons/hi";

const ANIMATED_TITLES = [
  "AI Multimodal Analyzer",
  "AI Smart Summarizer",
  "Vision & Document Reader",
  "Lecture & PDF Assistant",
  "Smart Passport & ID Scanner",
];

function App() {
  const [text, setText] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [scanStatus, setScanStatus] = useState("");
  const [fileData, setFileData] = useState(null); // { name, mimeType, base64, previewUrl }
  const [summaryMode, setSummaryMode] = useState("general"); // 'general' | 'lecture' | 'inspect'
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showTeamPage, setShowTeamPage] = useState(false);

  // Continuous Typewriter animation state for main title
  const [titleIndex, setTitleIndex] = useState(0);
  const [displayedTitle, setDisplayedTitle] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    const currentFullTitle = ANIMATED_TITLES[titleIndex];
    const typingSpeed = isDeleting ? 40 : 80;

    const timer = setTimeout(() => {
      if (!isDeleting && displayedTitle.length < currentFullTitle.length) {
        setDisplayedTitle(currentFullTitle.slice(0, displayedTitle.length + 1));
      } else if (!isDeleting && displayedTitle.length === currentFullTitle.length) {
        setTimeout(() => setIsDeleting(true), 1700);
      } else if (isDeleting && displayedTitle.length > 0) {
        setDisplayedTitle(currentFullTitle.slice(0, displayedTitle.length - 1));
      } else if (isDeleting && displayedTitle.length === 0) {
        setIsDeleting(false);
        setTitleIndex((prev) => (prev + 1) % ANIMATED_TITLES.length);
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [displayedTitle, isDeleting, titleIndex]);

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

  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        const base64Data = result.split(",")[1];
        resolve(base64Data);
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);

    const maxSizeBytes = 15 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setError("File is too large. Please upload a file smaller than 15 MB.");
      return;
    }

    try {
      const lowerName = file.name.toLowerCase();

      if (
        lowerName.endsWith(".txt") ||
        lowerName.endsWith(".md") ||
        lowerName.endsWith(".csv")
      ) {
        const content = await file.text();
        setText(content);
        setFileData(null);
        setSummaryMode("lecture");
      } else if (
        lowerName.endsWith(".pdf") ||
        file.type === "application/pdf"
      ) {
        const base64 = await fileToBase64(file);
        setFileData({
          name: file.name,
          mimeType: "application/pdf",
          base64,
          previewUrl: null,
        });
        setSummaryMode("lecture");
      } else if (
        file.type.startsWith("image/") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".webp")
      ) {
        const base64 = await fileToBase64(file);
        const previewUrl = URL.createObjectURL(file);
        setFileData({
          name: file.name,
          mimeType: file.type || "image/jpeg",
          base64,
          previewUrl,
        });
        setSummaryMode("inspect");
      } else {
        setError(
          "Unsupported file type. Please upload PDF, Image (JPG, PNG, WEBP), or TXT files."
        );
      }
    } catch (err) {
      console.error("File upload error:", err);
      setError("Failed to load file. Please try again.");
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const removeAttachedFile = () => {
    if (fileData?.previewUrl) {
      URL.revokeObjectURL(fileData.previewUrl);
    }
    setFileData(null);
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

  const cleanResponseText = (raw) => {
    return raw.replace(/\*\*/g, "").replace(/##+/g, "").trim();
  };

  const analyzeAndSummarize = async () => {
    if (!text.trim() && !fileData) {
      setError("Please enter text or upload an image / PDF document first.");
      return;
    }

    if (!fileData && text.trim().length < 50) {
      setError(
        "Text is too short to summarize. Please enter at least 50 characters or attach a file."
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
    setScanStatus(
      fileData
        ? "Inspecting visual & document details with Gemini AI..."
        : "Analyzing and summarizing your text..."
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

      const userHasArabic = isArabic(text);
      let systemInstruction = "";

      if (fileData && summaryMode === "inspect") {
        systemInstruction = userHasArabic
          ? "افحص هذا المستند أو الصورة بدقة عالية كما يفعل الخبير الذكي. استخرج جميع البيانات والنصوص والمعلومات المهمة (مثل بيانات جواز السفر، البطاقة، الشهادة، التواريخ، الأرقام، أو محتوى الصورة) ونظمها بوضوح تام، وبدون استخدام علامات النجمات (**) أو رموز الماركدون."
          : "Inspect and analyze this document or image thoroughly with high precision. Extract all key fields, text, personal/official details (such as passport details, IDs, certificates, dates, numbers, or visual content) in a clean, structured format. Do not use markdown asterisks (**) or hashtags.";
      } else if (summaryMode === "lecture") {
        systemInstruction = userHasArabic
          ? "اقرأ وافهم هذه المحاضرة أو الملف بالكامل، ثم لخّصها في نقاط رئيسية منظمة وواضحة مع إبراز أهم المفاهيم والمصطلحات، وبدون استخدام علامات النجمات (**) أو رموز الماركدون."
          : "Read and understand this lecture or document thoroughly, then summarize it into clear, well-structured key takeaways and core concepts without using markdown asterisks (**) or hashtags.";
      } else {
        systemInstruction = userHasArabic
          ? "لخّص المحتوى التالي بأسلوب واضح ومختصر ودقيق باللغة العربية بدون استخدام علامات النجمات (**) أو رموز الماركدون."
          : "Provide a concise, clear, and accurate summary of the following content without using markdown asterisks (**) or hashtags.";
      }

      if (text.trim() && fileData) {
        systemInstruction += userHasArabic
          ? `\n\nتعليمات إضافية من المستخدم حول الملف المرفق:\n${text.trim()}`
          : `\n\nSpecific user instructions/questions regarding the attached file:\n${text.trim()}`;
      }

      let contentsPayload;
      if (fileData) {
        contentsPayload = [
          {
            inlineData: {
              mimeType: fileData.mimeType,
              data: fileData.base64,
            },
          },
          systemInstruction,
        ];
      } else {
        contentsPayload = `${systemInstruction}\n\n${text.trim()}`;
      }

      for (const modelName of models) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: contentsPayload,
          });

          if (response && response.text) {
            setSummary(cleanResponseText(response.text));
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
      setScanStatus("");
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
    removeAttachedFile();
    setError(null);
    setCopied(false);
  };

  const customStyles = `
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
    @keyframes blinkCaret {
      0%, 100% { opacity: 1; }
      50% { opacity: 0; }
    }
    @keyframes floatSparkle {
      0%, 100% { transform: translateY(0) rotate(0deg); }
      50% { transform: translateY(-4px) rotate(8deg); }
    }
    @keyframes shimmerScan {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes rotateGlow {
      0% {
        transform: rotate(0deg);
      }
      100% {
        transform: rotate(360deg);
      }
    }
    @keyframes softAuraBreath {
      0%, 100% {
        box-shadow: 0 20px 50px -12px rgba(147, 51, 234, 0.25), 0 0 25px rgba(59, 130, 246, 0.18);
      }
      50% {
        box-shadow: 0 25px 60px -10px rgba(147, 51, 234, 0.4), 0 0 38px rgba(59, 130, 246, 0.3);
      }
    }
    .animate-fade-in-up {
      animation: fadeInUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .animate-caret {
      animation: blinkCaret 0.8s step-end infinite;
    }
    .animate-float {
      animation: floatSparkle 3s ease-in-out infinite;
    }
    .animate-shimmer {
      background: linear-gradient(90deg, rgba(147,51,234,0.08) 25%, rgba(59,130,246,0.22) 50%, rgba(147,51,234,0.08) 75%);
      background-size: 200% 100%;
      animation: shimmerScan 1.6s infinite linear;
    }
    .glowing-border-wrapper {
      position: relative;
      padding: 3px;
      border-radius: 1.25rem;
      overflow: hidden;
      animation: softAuraBreath 4s ease-in-out infinite;
    }
    .glowing-border-wrapper::before {
      content: "";
      position: absolute;
      inset: -50%;
      background: conic-gradient(
        from 0deg,
        #9333ea,
        #3b82f6,
        #ec4899,
        #8b5cf6,
        #06b6d4,
        #9333ea
      );
      animation: rotateGlow 5s linear infinite;
      z-index: 0;
    }
    .glowing-border-inner {
      position: relative;
      z-index: 1;
      border-radius: calc(1.25rem - 3px);
    }
  `;

  if (showTeamPage) {
    return (
      <div
        data-theme="light"
        className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100 flex items-center justify-center p-4"
      >
        <style>{customStyles}</style>
        <div className="glowing-border-wrapper max-w-3xl w-full animate-fade-in-up">
          <div className="card bg-base-100 glowing-border-inner w-full p-8">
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
                  <li>Multimodal AI & Document Intelligence</li>
                  <li>User Experience & Interface Design</li>
                </ul>
              </div>
            </div>

            <div className="space-y-4 my-8">
              <div className="p-5 bg-gradient-to-r from-purple-50 to-indigo-50 shadow-lg border-l-4 border-purple-600 rounded-r-xl border border-purple-300 transition-transform duration-300 hover:scale-[1.01]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-extrabold text-purple-700 text-lg">
                    MOHAMED HATEM MOHAMED
                  </h2>
                  <span className="badge badge-primary font-bold gap-1 py-3 px-3 shadow-sm">
                    <HiStar className="w-4 h-4 text-yellow-300" /> TEAM LEADER
                  </span>
                </div>
                <p className="text-sm font-semibold text-purple-900/80 mt-1">
                  Project Lead • Backend Architecture & AI Integration
                </p>
              </div>

              <div className="p-5 bg-base-100 shadow-md border-l-4 border-blue-600 rounded-r-xl border border-base-200 transition-transform duration-300 hover:scale-[1.01]">
                <h2 className="font-bold text-blue-600 text-lg">
                  EBRAHIM MOHAMED RASAD
                </h2>
                <p className="text-sm text-base-content/70 mt-1">
                  Frontend Developer & UI Implementation
                </p>
              </div>

              <div className="p-5 bg-base-100 shadow-md border-l-4 border-pink-600 rounded-r-xl border border-base-200 transition-transform duration-300 hover:scale-[1.01]">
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
      </div>
    );
  }

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100"
    >
      <style>{customStyles}</style>
      <div className="container mx-auto px-4 py-12">
        <div className="text-center mb-10 animate-fade-in-up">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold min-h-[3.5rem] sm:min-h-[4.5rem] bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3">
            <IoSparkles className="text-purple-600 shrink-0 animate-float" />
            <span>
              {displayedTitle}
              <span className="text-purple-600 font-light animate-caret ml-0.5">
                |
              </span>
            </span>
          </h1>
        </div>

        <div className="glowing-border-wrapper max-w-5xl mx-auto animate-fade-in-up">
          <div className="card bg-base-100 glowing-border-inner w-full">
            <div className="card-body p-6 md:p-8">
              <div className="mb-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                  <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                    <HiPencilAlt className="text-purple-600 w-5 h-5" /> Enter Text
                    or Upload Document / Image
                  </label>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      accept=".pdf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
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

                    {(text || fileData) && (
                      <button
                        onClick={clearAll}
                        className="btn btn-sm btn-outline btn-error gap-1 transition-transform active:scale-95"
                      >
                        <HiTrash className="w-4 h-4" /> Clear
                      </button>
                    )}
                  </div>
                </div>

                {fileData && (
                  <div className="mb-4 p-4 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm animate-fade-in-up">
                    <div className="flex items-center gap-3">
                      {fileData.previewUrl ? (
                        <img
                          src={fileData.previewUrl}
                          alt="Uploaded preview"
                          className="w-16 h-16 object-cover rounded-lg border border-purple-300 shadow-sm"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
                          <HiDocumentText className="w-7 h-7" />
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-sm text-purple-950 break-all">
                          {fileData.name}
                        </p>
                        <p className="text-xs text-purple-700 font-medium mt-0.5">
                          Ready for Gemini Multimodal Vision Inspection
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={removeAttachedFile}
                      className="btn btn-xs btn-ghost text-error hover:bg-error/10"
                    >
                      Remove File
                    </button>
                  </div>
                )}

                <textarea
                  className="textarea textarea-bordered w-full h-44 text-base focus:outline-none focus:border-purple-500 transition-colors"
                  placeholder={
                    fileData
                      ? "Optional: Type a specific question or instruction about the uploaded image/PDF (e.g., 'Extract passport details' or 'Summarize in Arabic')..."
                      : "Paste your text here, or upload any photo (passport, ID, handwritten notes) or PDF lecture above..."
                  }
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  dir="auto"
                ></textarea>

                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs text-base-content/60 mt-2 font-medium">
                  <span>
                    {countWords(text)}{" "}
                    {pluralize(countWords(text), "word", "words")} ·{" "}
                    {countSentences(text)}{" "}
                    {pluralize(countSentences(text), "sentence", "sentences")}
                  </span>

                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-base-content/70">
                      Analysis Mode:
                    </span>
                    <select
                      value={summaryMode}
                      onChange={(e) => setSummaryMode(e.target.value)}
                      className="select select-bordered select-xs font-semibold text-purple-700"
                    >
                      <option value="inspect">
                        Smart Scan & Extract (Images/Docs)
                      </option>
                      <option value="lecture">
                        Lecture Notes & Key Points
                      </option>
                      <option value="general">Concise Text Summary</option>
                    </select>
                  </div>

                  <span>{text.length} characters</span>
                </div>
              </div>

              {loading && scanStatus && (
                <div className="mb-4 px-4 py-3 animate-shimmer border border-purple-200 rounded-xl text-xs font-bold text-purple-900 flex items-center justify-center gap-2 animate-fade-in-up">
                  <span className="loading loading-dots loading-sm text-purple-600"></span>
                  <span>{scanStatus}</span>
                </div>
              )}

              {error && (
                <div className="alert alert-error mb-6 shadow-md animate-fade-in-up">
                  <HiExclamationCircle className="w-6 h-6 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                onClick={analyzeAndSummarize}
                disabled={loading || (!text.trim() && !fileData)}
                className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg transition-all duration-300 hover:shadow-purple-300/60"
              >
                {loading ? (
                  <>
                    <span className="loading loading-spinner loading-md"></span>
                    Analyzing...
                  </>
                ) : fileData ? (
                  <>
                    <HiEye className="w-5 h-5" /> Inspect & Analyze File
                  </>
                ) : (
                  <>
                    <IoSparkles className="w-5 h-5" /> Summarize Text
                  </>
                )}
              </button>

              {summary && (
                <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner animate-fade-in-up">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                    <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                      <IoSparkles className="text-purple-600 animate-pulse" />{" "}
                      {summaryMode === "inspect"
                        ? "Document & Visual Inspection Result"
                        : summaryMode === "lecture"
                        ? "Lecture Summary & Key Points"
                        : "AI Summary"}
                    </h2>
                    <div className="flex gap-2">
                      <button
                        onClick={handleSpeak}
                        className={`btn btn-sm ${
                          isSpeaking ? "btn-error" : "btn-secondary"
                        } gap-1 transition-transform active:scale-95`}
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
                        className="btn btn-sm btn-outline btn-primary gap-1 transition-transform active:scale-95"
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

              <div className="mt-10 pt-6 border-t border-base-200 flex flex-col items-center text-center">
                <button
                  onClick={() => setShowTeamPage(true)}
                  className="btn btn-outline btn-accent btn-sm gap-2 transition-transform hover:scale-105"
                >
                  <HiUsers className="w-4 h-4" /> View Project Team & Details
                </button>

                <p className="text-xs font-semibold text-purple-700/80 mt-3 flex items-center gap-1">
                  <IoSparkles className="w-3.5 h-3.5 text-purple-600" /> Powered by Google Gemini
                </p>

                <p className="text-xs text-base-content/50 mt-2">
                  All Rights Reserved ©The Ingenium Core Team 2026
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
