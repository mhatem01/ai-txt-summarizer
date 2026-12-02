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
];

function App() {
  const [text, setText] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState("");
  const [uploadedFile, setUploadedFile] = useState(null); // { name, type, base64, previewUrl, size }
  const [analysisMode, setAnalysisMode] = useState("concise"); // 'concise' | 'lecture' | 'inspect'
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showTeamPage, setShowTeamPage] = useState(false);

  // Typewriter Animation States
  const [titleIndex, setTitleIndex] = useState(0);
  const [displayedTitle, setDisplayedTitle] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef(null);

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Typewriter Animation Loop for Main Title
  useEffect(() => {
    const currentFullTitle = ANIMATED_TITLES[titleIndex];
    const typingSpeed = isDeleting ? 45 : 85;

    const timer = setTimeout(() => {
      if (!isDeleting) {
        setDisplayedTitle(currentFullTitle.slice(0, displayedTitle.length + 1));
        if (displayedTitle.length + 1 === currentFullTitle.length) {
          setTimeout(() => setIsDeleting(true), 2200);
        }
      } else {
        setDisplayedTitle(currentFullTitle.slice(0, displayedTitle.length - 1));
        if (displayedTitle.length === 0) {
          setIsDeleting(false);
          setTitleIndex((prev) => (prev + 1) % ANIMATED_TITLES.length);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [displayedTitle, isDeleting, titleIndex]);

  const isArabic = (str) => /[؀-ۿ]/.test(str);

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

  const formatBytes = (bytes) => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const fileToBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        const base64Data = result.split(",")[1];
        resolve(base64Data);
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    if (file.size > 15 * 1024 * 1024) {
      setError("File size exceeds 15 MB. Please upload a smaller file.");
      if (fileInputRef.current) fileInputRef.current.value = "";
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
        if (!content.trim()) {
          setError("The uploaded text file is empty.");
        } else {
          setText(content.trim());
          setUploadedFile(null);
          setAnalysisMode("lecture");
        }
      } else if (
        mimeType === "application/pdf" ||
        lowerName.endsWith(".pdf") ||
        mimeType.startsWith("image/") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".webp")
      ) {
        const resolvedMime =
          mimeType ||
          (lowerName.endsWith(".pdf")
            ? "application/pdf"
            : lowerName.endsWith(".png")
            ? "image/png"
            : lowerName.endsWith(".webp")
            ? "image/webp"
            : "image/jpeg");

        const base64 = await fileToBase64(file);
        const previewUrl = resolvedMime.startsWith("image/")
          ? URL.createObjectURL(file)
          : null;

        setUploadedFile({
          name: file.name,
          type: resolvedMime,
          base64,
          previewUrl,
          size: formatBytes(file.size),
        });

        setAnalysisMode(
          resolvedMime.startsWith("image/") ? "inspect" : "lecture"
        );
      } else {
        setError(
          "Unsupported file format. Please upload PDF, Image (JPG, PNG, WEBP), or TXT files."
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

  const removeUploadedFile = () => {
    if (uploadedFile?.previewUrl) {
      URL.revokeObjectURL(uploadedFile.previewUrl);
    }
    setUploadedFile(null);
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

  const cleanOutput = (rawText) => {
    return rawText.replace(/\*\*/g, "").replace(/##+/g, "").trim();
  };

  const analyzeContent = async () => {
    if (!text.trim() && !uploadedFile) {
      setError("Please enter text or upload a PDF / Image file to analyze.");
      return;
    }

    if (!uploadedFile && text.trim().length < 50) {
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
    setLoadingStage(
      uploadedFile
        ? "Scanning visual & document layers..."
        : "Analyzing text with Gemini AI..."
    );
    setError(null);
    setSummary("");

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

      const arabicDetected = isArabic(text);
      let promptInstruction = "";

      if (uploadedFile) {
        if (text.trim()) {
          promptInstruction = arabicDetected
            ? `قم بفحص الملف المرفق بدقة ونفذ الطلب التالي باللغة العربية بوضوح وتنظيم وبدون استخدام علامات النجمات (**):\n${text.trim()}`
            : `Inspect the attached file carefully and fulfill the following request clearly without using markdown asterisks (**):\n${text.trim()}`;
        } else if (analysisMode === "inspect") {
          promptInstruction =
            "Inspect this image/document thoroughly. Identify what type of document or image it is, extract all key fields, names, numbers, dates, and important details in a clean, structured, easy-to-read format (use the same language as the document, or English/Arabic clearly). Do not use markdown asterisks (**).";
        } else if (analysisMode === "lecture") {
          promptInstruction =
            "Read and analyze this entire document/lecture. Provide a comprehensive, well-structured summary with key takeaways, core concepts, and important definitions in the same language as the document. Do not use markdown asterisks (**).";
        } else {
          promptInstruction =
            "Provide a clear, concise summary of all key information in the attached document/image in the same language as the content. Do not use markdown asterisks (**).";
        }
      } else {
        if (analysisMode === "lecture") {
          promptInstruction = arabicDetected
            ? "لخّص هذه المحاضرة أو المستند الدراسي في نقاط رئيسية واضحة ومنظمة مع إبراز أهم المفاهيم وبدون استخدام علامات النجمات (**):\n\n"
            : "Summarize this lecture or study material into clear bullet points highlighting key takeaways and core concepts without using markdown asterisks (**):\n\n";
        } else if (analysisMode === "inspect") {
          promptInstruction = arabicDetected
            ? "افحص النص التالي واستخرج منه أهم البيانات والمعلومات والحقائق الرئيسية في نقاط منظمة وبدون استخدام علامات النجمات (**):\n\n"
            : "Inspect the following text and extract all key facts, entities, dates, and structured details clearly without using markdown asterisks (**):\n\n";
        } else {
          promptInstruction = arabicDetected
            ? "لخّص النص التالي بأسلوب واضح ومختصر باللغة العربية وبدون استخدام علامات النجمات (**):\n\n"
            : "Provide a concise, clear summary of the following text without using markdown asterisks (**):\n\n";
        }
      }

      const contentsPayload = uploadedFile
        ? [
            {
              inlineData: {
                mimeType: uploadedFile.type,
                data: uploadedFile.base64,
              },
            },
            { text: promptInstruction },
          ]
        : promptInstruction + text;

      for (const modelName of models) {
        try {
          setLoadingStage(`Processing via ${modelName}...`);
          const response = await ai.models.generateContent({
            model: modelName,
            contents: contentsPayload,
          });

          if (response && response.text) {
            setSummary(cleanOutput(response.text));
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
      setLoadingStage("");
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
    removeUploadedFile();
    setText("");
    setSummary("");
    setError(null);
    setCopied(false);
  };

  // Custom CSS Keyframes for Glowing Border Light, Entrance & Scanning Animations
  const customAnimationStyles = `
    @property --border-angle {
      syntax: "<angle>";
      initial-value: 0deg;
      inherits: false;
    }
    @keyframes spinBorderGlow {
      0% {
        --border-angle: 0deg;
      }
      100% {
        --border-angle: 360deg;
      }
    }
    @keyframes softAuraBreath {
      0%, 100% {
        box-shadow: 0 0 28px rgba(147, 51, 234, 0.32), 0 0 55px rgba(37, 99, 235, 0.22);
      }
      50% {
        box-shadow: 0 0 42px rgba(147, 51, 234, 0.55), 0 0 80px rgba(236, 72, 153, 0.35);
      }
    }
    @keyframes cardEntranceGlow {
      0% {
        opacity: 0;
        transform: translateY(22px) scale(0.985);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }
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
    @keyframes pulseGlow {
      0%, 100% {
        transform: scale(1);
        filter: drop-shadow(0 0 6px rgba(147, 51, 234, 0.45));
      }
      50% {
        transform: scale(1.12);
        filter: drop-shadow(0 0 14px rgba(59, 130, 246, 0.75));
      }
    }
    @keyframes blinkCursor {
      0%, 100% { opacity: 1; }
      50% { opacity: 0; }
    }
    @keyframes shimmerScan {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    .glowing-border-wrapper {
      position: relative;
      padding: 3px;
      border-radius: 1.2rem;
      background: conic-gradient(
        from var(--border-angle),
        #9333ea 0%,
        #3b82f6 25%,
        #ec4899 50%,
        #6366f1 75%,
        #9333ea 100%
      );
      animation:
        spinBorderGlow 4s linear infinite,
        softAuraBreath 3.5s ease-in-out infinite,
        cardEntranceGlow 0.75s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .glowing-border-wrapper::before {
      content: "";
      position: absolute;
      inset: -4px;
      border-radius: 1.35rem;
      background: conic-gradient(
        from var(--border-angle),
        rgba(147, 51, 234, 0.45),
        rgba(59, 130, 246, 0.45),
        rgba(236, 72, 153, 0.45),
        rgba(147, 51, 234, 0.45)
      );
      filter: blur(14px);
      z-index: 0;
      animation: spinBorderGlow 4s linear infinite;
      pointer-events: none;
    }
    .glowing-card-inner {
      position: relative;
      z-index: 1;
      border-radius: 1.05rem;
      background-color: #ffffff;
    }
    .animate-fade-up {
      animation: fadeInUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .animate-fade-up-delay-1 {
      opacity: 0;
      animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.12s forwards;
    }
    .animate-sparkle-glow {
      animation: pulseGlow 2.4s ease-in-out infinite;
    }
    .typing-cursor {
      display: inline-block;
      width: 3px;
      height: 0.9em;
      background: linear-gradient(to bottom, #9333ea, #2563eb);
      margin-left: 4px;
      vertical-align: middle;
      animation: blinkCursor 0.85s infinite;
    }
    .scan-progress-bar {
      background: linear-gradient(90deg, #f3e8ff 0%, #dbeafe 50%, #f3e8ff 100%);
      background-size: 200% 100%;
      animation: shimmerScan 1.6s linear infinite;
    }
  `;

  if (showTeamPage) {
    return (
      <div
        data-theme="light"
        className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100 flex items-center justify-center p-4"
      >
        <style>{customAnimationStyles}</style>
        <div className="glowing-border-wrapper max-w-3xl w-full">
          <div className="glowing-card-inner p-8">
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
                  <li>Multimodal AI & Vision Integration</li>
                  <li>User Experience & Interface Design</li>
                </ul>
              </div>
            </div>

            <div className="space-y-4 my-8">
              <div className="p-5 bg-gradient-to-r from-purple-50 to-indigo-50 shadow-md border-l-4 border-purple-700 rounded-r-xl border border-purple-200 transition-transform duration-300 hover:scale-[1.01]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-bold text-purple-800 text-lg">
                    MOHAMED HATEM MOHAMED
                  </h2>
                  <span className="badge badge-primary gap-1 font-bold py-3 px-3">
                    <HiStar className="w-3.5 h-3.5" /> TEAM LEADER
                  </span>
                </div>
                <p className="text-sm text-purple-950/80 font-medium mt-1">
                  Project Lead, Backend Architecture & Multimodal AI Systems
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
      <style>{customAnimationStyles}</style>

      <div className="container mx-auto px-4 py-12">
        {/* Animated Typewriter Title Only */}
        <div className="text-center mb-10 animate-fade-up">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3 min-h-[3.5rem] sm:min-h-[4.2rem]">
            <IoSparkles className="text-purple-600 shrink-0 animate-sparkle-glow" />
            <span>
              {displayedTitle}
              <span className="typing-cursor"></span>
            </span>
          </h1>
        </div>

        {/* Main Card with Animated Glowing Theme Border */}
        <div className="glowing-border-wrapper max-w-5xl mx-auto">
          <div className="glowing-card-inner p-6 md:p-8">
            <div className="mb-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                  <HiPencilAlt className="text-purple-600 w-5 h-5" />
                  {uploadedFile
                    ? "Ask a Question or Choose Analysis Mode"
                    : "Enter Text or Upload Image / PDF"}
                </label>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept=".pdf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,image/*"
                    className="hidden"
                  />

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-sm btn-secondary gap-1 transition-transform duration-200 hover:scale-105"
                  >
                    <HiUpload className="w-4 h-4" /> Upload Image / PDF
                  </button>

                  <button
                    onClick={pasteText}
                    className="btn btn-sm btn-outline btn-primary gap-1 transition-transform duration-200 hover:scale-105"
                  >
                    <HiClipboard className="w-4 h-4" /> Paste Text
                  </button>

                  {(text || uploadedFile || summary) && (
                    <button
                      onClick={clearAll}
                      className="btn btn-sm btn-outline btn-error gap-1 transition-transform duration-200 hover:scale-105"
                    >
                      <HiTrash className="w-4 h-4" /> Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Uploaded File Preview Card */}
              {uploadedFile && (
                <div className="mb-4 p-4 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm animate-fade-up">
                  <div className="flex items-center gap-4 w-full sm:w-auto">
                    {uploadedFile.previewUrl ? (
                      <img
                        src={uploadedFile.previewUrl}
                        alt="Uploaded preview"
                        className="w-16 h-16 object-cover rounded-lg border border-purple-300 shadow-sm shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 bg-purple-100 rounded-lg border border-purple-300 flex items-center justify-center shrink-0">
                        <HiDocumentText className="w-8 h-8 text-purple-600" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-purple-900 truncate">
                        {uploadedFile.name}
                      </p>
                      <p className="text-xs text-purple-700/80 font-medium mt-0.5">
                        Ready for AI Vision Analysis • {uploadedFile.size}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={removeUploadedFile}
                    className="btn btn-xs btn-error btn-outline shrink-0"
                  >
                    Remove File
                  </button>
                </div>
              )}

              <textarea
                className="textarea textarea-bordered w-full h-44 text-base focus:outline-none focus:border-purple-500 transition-all duration-200"
                placeholder={
                  uploadedFile
                    ? "Optional: Type a specific instruction (e.g., 'Extract passport details', 'Summarize chapter 2 in Arabic') or click Analyze directly..."
                    : "Paste your article here, or upload any document photo (passport, ID, certificate), scanned PDF, or lecture file..."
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
                  <span className="font-semibold text-base-content/70 mr-1">
                    Mode:
                  </span>
                  <button
                    type="button"
                    onClick={() => setAnalysisMode("concise")}
                    className={`btn btn-xs transition-all ${
                      analysisMode === "concise" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Concise Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnalysisMode("lecture")}
                    className={`btn btn-xs transition-all ${
                      analysisMode === "lecture" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Lecture Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnalysisMode("inspect")}
                    className={`btn btn-xs transition-all ${
                      analysisMode === "inspect" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Smart Scan & Extract
                  </button>
                </div>

                <span>{text.length} characters</span>
              </div>
            </div>

            {error && (
              <div className="alert alert-error mb-6 shadow-md animate-fade-up">
                <HiExclamationCircle className="w-6 h-6 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Animated AI Scanning Progress Indicator */}
            {loading && loadingStage && (
              <div className="mb-4 px-4 py-2.5 rounded-xl border border-purple-200 scan-progress-bar text-xs font-bold text-purple-800 flex items-center justify-center gap-2 animate-fade-up">
                <span className="loading loading-dots loading-xs text-purple-600"></span>
                <span>{loadingStage}</span>
              </div>
            )}

            <button
              onClick={analyzeContent}
              disabled={loading || (!text.trim() && !uploadedFile)}
              className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg transition-all duration-300 hover:shadow-xl hover:scale-[1.005]"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-md"></span>
                  Analyzing...
                </>
              ) : uploadedFile ? (
                <>
                  <HiEye className="w-5 h-5" /> Inspect & Analyze File
                </>
              ) : (
                <>
                  <IoSparkles className="w-5 h-5" />
                  {analysisMode === "lecture"
                    ? "Summarize Lecture"
                    : analysisMode === "inspect"
                    ? "Extract Key Data"
                    : "Summarize Text"}
                </>
              )}
            </button>

            {summary && (
              <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner animate-fade-up">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                    <IoSparkles className="text-purple-600 animate-sparkle-glow" />
                    {analysisMode === "inspect"
                      ? "AI Vision Extraction & Analysis"
                      : analysisMode === "lecture"
                      ? "Lecture Key Takeaways"
                      : "AI Summary"}
                  </h2>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSpeak}
                      className={`btn btn-sm ${
                        isSpeaking ? "btn-error" : "btn-secondary"
                      } gap-1 transition-transform hover:scale-105`}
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
                      className="btn btn-sm btn-outline btn-primary gap-1 transition-transform hover:scale-105"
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

            {/* Clean Footer with Compact Google Credit Under Team Button */}
            <div className="mt-10 pt-6 border-t border-base-200 flex flex-col items-center text-center animate-fade-up-delay-1">
              <button
                onClick={() => setShowTeamPage(true)}
                className="btn btn-outline btn-accent btn-sm gap-2 transition-transform hover:scale-105"
              >
                <HiUsers className="w-4 h-4" /> View Project Team & Details
              </button>

              <p className="text-xs font-semibold text-purple-700/80 mt-3 flex items-center justify-center gap-1">
                <IoSparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>Powered by Google Gemini</span>
              </p>

              <p className="text-xs text-base-content/50 mt-2">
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
