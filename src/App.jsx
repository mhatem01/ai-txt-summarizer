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
  const [uploadedFile, setUploadedFile] = useState(null); // { name, mimeType, base64, previewUrl, size }
  const [summaryMode, setSummaryMode] = useState("concise"); // 'concise' | 'lecture' | 'scan'
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showTeamPage, setShowTeamPage] = useState(false);

  // Typewriter Animation States
  const [titleIndex, setTitleIndex] = useState(0);
  const [displayedTitle, setDisplayedTitle] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    const currentFullTitle = ANIMATED_TITLES[titleIndex];
    const typingSpeed = isDeleting ? 45 : 85;

    const timer = setTimeout(() => {
      if (!isDeleting && displayedTitle.length < currentFullTitle.length) {
        setDisplayedTitle(currentFullTitle.slice(0, displayedTitle.length + 1));
      } else if (!isDeleting && displayedTitle.length === currentFullTitle.length) {
        setTimeout(() => setIsDeleting(true), 1800);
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

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const readFileAsBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        const base64Data = result.split(",")[1];
        resolve(base64Data);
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
      setError("File size exceeds 15 MB limit. Please upload a smaller file.");
      return;
    }

    try {
      const lowerName = file.name.toLowerCase();

      if (
        file.type === "text/plain" ||
        lowerName.endsWith(".txt") ||
        lowerName.endsWith(".md") ||
        lowerName.endsWith(".csv")
      ) {
        const content = await file.text();
        setText(content);
        setUploadedFile(null);
        setSummaryMode("lecture");
        return;
      }

      const supportedMimeTypes = [
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
      ];

      if (
        supportedMimeTypes.includes(file.type) ||
        lowerName.endsWith(".pdf") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".webp")
      ) {
        const mimeType =
          file.type ||
          (lowerName.endsWith(".pdf") ? "application/pdf" : "image/jpeg");
        const base64 = await readFileAsBase64(file);
        const previewUrl = mimeType.startsWith("image/")
          ? URL.createObjectURL(file)
          : null;

        if (uploadedFile?.previewUrl) {
          URL.revokeObjectURL(uploadedFile.previewUrl);
        }

        setUploadedFile({
          name: file.name,
          mimeType,
          base64,
          previewUrl,
          size: formatFileSize(file.size),
        });

        setSummaryMode(mimeType.startsWith("image/") ? "scan" : "lecture");
      } else {
        setError(
          "Unsupported file format. Please upload PDF, Image (JPG/PNG/WEBP), or TXT."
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

  const cleanMarkdown = (rawText) => {
    return rawText
      .replace(/\*\*/g, "")
      .replace(/##+/g, "")
      .trim();
  };

  const buildPromptInstruction = () => {
    const userPrompt = text.trim();
    const arabicDetected = isArabic(userPrompt);

    if (uploadedFile) {
      if (userPrompt) {
        return arabicDetected
          ? `قم بتحليل الملف أو الصورة المرفقة بدقة، ونفذ الطلب التالي باللغة العربية بوضوح وتنظيم بدون استخدام رموز النجمات (**) أو الهاشتاج (##):\n${userPrompt}`
          : `Analyze the attached document or image thoroughly and fulfill the following request clearly without using markdown asterisks (**) or hashtags (##):\n${userPrompt}`;
      }

      if (summaryMode === "scan") {
        return "قم بفحص هذه الصورة أو المستند بدقة واستخرج جميع البيانات والمعلومات المهمة المكتوبة بداخلها بشكل منظم وواضح (بنفس لغة المستند أو باللغة العربية والإنجليزية)، بدون استخدام رموز النجمات (**) أو الهاشتاج (##).";
      }

      if (summaryMode === "lecture") {
        return "اقرأ محتوى هذا الملف أو المحاضرة بالكامل، ولخص أهم الأفكار والمفاهيم الأساسية في نقاط منظمة وواضحة بنفس لغة المستند، بدون استخدام رموز النجمات (**) أو الهاشتاج (##).";
      }

      return "اقرأ وحلل هذا الملف المرفق وقدم ملخصاً شاملاً وواضحاً لأهم ما ورد فيه بنفس لغة المستند، بدون استخدام رموز النجمات (**) أو الهاشتاج (##).";
    }

    if (summaryMode === "lecture") {
      return arabicDetected
        ? "لخّص المحاضرة أو النص الدراسي التالي في نقاط رئيسية واضحة ومنظمة مع استخراج أهم المفاهيم بدون استخدام رموز النجمات (**) أو الهاشتاج (##):\n\n"
        : "Summarize the following lecture or study notes into clear, organized key takeaways and core concepts without using markdown asterisks (**) or hashtags (##):\n\n";
    }

    if (summaryMode === "scan") {
      return arabicDetected
        ? "حلل النص التالي واستخرج أهم البيانات والحقائق والأرقام الواردة فيه بشكل منظم بدون استخدام رموز النجمات (**) أو الهاشتاج (##):\n\n"
        : "Analyze the following text and extract all key facts, figures, and structured information cleanly without using markdown asterisks (**) or hashtags (##):\n\n";
    }

    return arabicDetected
      ? "لخّص النص التالي بأسلوب واضح ومختصر باللغة العربية بدون استخدام رموز النجمات (**) أو الهاشتاج (##):\n\n"
      : "Provide a concise, clear summary of the following text without using markdown asterisks (**) or hashtags (##):\n\n";
  };

  const analyzeContent = async () => {
    if (!uploadedFile && !text.trim()) {
      setError("Please enter text or upload a PDF / Image file first.");
      return;
    }

    if (!uploadedFile && text.trim().length < 50) {
      setError(
        "Text is too short to summarize. Please enter at least 50 characters or upload a file."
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
    setScanStage(
      uploadedFile
        ? "Scanning document & analyzing visual details..."
        : "Processing text & generating insights..."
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

      const instruction = buildPromptInstruction();
      const contentsPayload = uploadedFile
        ? [
            {
              inlineData: {
                mimeType: uploadedFile.mimeType,
                data: uploadedFile.base64,
              },
            },
            { text: instruction },
          ]
        : instruction + text;

      for (const modelName of models) {
        try {
          setScanStage(`Running multimodal analysis (${modelName})...`);
          const response = await ai.models.generateContent({
            model: modelName,
            contents: contentsPayload,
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
    setScanStage("");
    setError(null);
    setCopied(false);
  };

  const customAnimationStyles = `
    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(18px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    @keyframes shimmerScan {
      0% {
        transform: translateX(-100%);
      }
      100% {
        transform: translateX(200%);
      }
    }
    @keyframes blinkCursor {
      0%, 100% { opacity: 1; }
      50% { opacity: 0; }
    }
    .animate-fade-in-up {
      animation: fadeInUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .animate-delay-1 {
      animation-delay: 0.1s;
    }
    .animate-delay-2 {
      animation-delay: 0.2s;
    }
    .animate-cursor {
      animation: blinkCursor 0.85s infinite;
    }
    .animate-scan-bar {
      animation: shimmerScan 1.6s infinite linear;
    }
  `;

  if (showTeamPage) {
    return (
      <div
        data-theme="light"
        className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100 flex items-center justify-center p-4"
      >
        <style>{customAnimationStyles}</style>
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
                <li>Multimodal AI & Vision Document Analysis</li>
                <li>Full-Stack Web Application Development</li>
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
                Project Lead, Backend Architecture & Multimodal AI Integration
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
    );
  }

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100"
    >
      <style>{customAnimationStyles}</style>

      <div className="container mx-auto px-4 py-12">
        <div className="text-center mb-10 animate-fade-in-up">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/80 backdrop-blur-sm border border-purple-200 shadow-sm text-xs font-bold text-purple-700 mb-4">
            <IoSparkles className="text-purple-600 animate-pulse" />
            <span>Powered by Google Gemini Multimodal Vision</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold mb-3 bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3 min-h-[3.5rem] sm:min-h-[4.5rem]">
            <IoSparkles className="text-purple-600 hidden sm:block shrink-0 animate-bounce" />
            <span>
              {displayedTitle}
              <span className="inline-block w-1 h-8 sm:h-11 bg-purple-600 ml-1 align-middle animate-cursor"></span>
            </span>
          </h1>

          <p className="text-base md:text-xl text-base-content/70 font-medium max-w-2xl mx-auto">
            Smart Vision & Text Intelligence — Inspect Passports, Documents, PDFs & Lectures Instantly
          </p>
        </div>

        <div className="card bg-base-100 shadow-2xl max-w-5xl mx-auto border border-purple-100 animate-fade-in-up animate-delay-1">
          <div className="card-body p-6 md:p-8">
            <div className="mb-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                  <HiPencilAlt className="text-purple-600 w-5 h-5" />
                  {uploadedFile
                    ? "Ask Anything About Your File (Optional)"
                    : "Enter Text or Upload Document / Image"}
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
                    className="btn btn-sm btn-secondary gap-1.5 shadow-sm transition-transform active:scale-95"
                  >
                    <HiUpload className="w-4 h-4" /> Upload Image / PDF
                  </button>

                  <button
                    onClick={pasteText}
                    className="btn btn-sm btn-outline btn-primary gap-1 transition-transform active:scale-95"
                  >
                    <HiClipboard className="w-4 h-4" /> Paste Text
                  </button>

                  {(text || uploadedFile || summary) && (
                    <button
                      onClick={clearAll}
                      className="btn btn-sm btn-outline btn-error gap-1 transition-transform active:scale-95"
                    >
                      <HiTrash className="w-4 h-4" /> Clear All
                    </button>
                  )}
                </div>
              </div>

              {uploadedFile && (
                <div className="mb-4 p-4 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-xl flex items-center justify-between gap-4 shadow-sm animate-fade-in-up">
                  <div className="flex items-center gap-3 overflow-hidden">
                    {uploadedFile.previewUrl ? (
                      <img
                        src={uploadedFile.previewUrl}
                        alt="Uploaded preview"
                        className="w-16 h-16 object-cover rounded-lg border border-purple-300 shadow-sm shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-purple-600/10 border border-purple-300 flex items-center justify-center shrink-0">
                        <HiDocumentText className="w-8 h-8 text-purple-600" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-purple-950 truncate">
                        {uploadedFile.name}
                      </p>
                      <p className="text-xs text-purple-700 font-medium mt-0.5">
                        {uploadedFile.mimeType.includes("pdf")
                          ? "PDF Document • Ready for Multimodal Vision"
                          : "Image File • Ready for Smart Visual Inspection"}{" "}
                        ({uploadedFile.size})
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={removeUploadedFile}
                    className="btn btn-circle btn-xs btn-ghost text-error hover:bg-error/10"
                    title="Remove file"
                  >
                    <HiX className="w-4 h-4" />
                  </button>
                </div>
              )}

              <textarea
                className="textarea textarea-bordered w-full h-44 text-base focus:outline-none focus:border-purple-500 transition-colors"
                placeholder={
                  uploadedFile
                    ? "Optional: Type a specific instruction (e.g., 'Extract passport details', 'Translate to Arabic', or leave empty for full automatic analysis)..."
                    : "Paste your article here, or upload a Passport photo, ID, Scanned PDF, or Lecture file..."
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

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-base-content/70 mr-1">
                    Mode:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSummaryMode("concise")}
                    className={`btn btn-xs ${
                      summaryMode === "concise" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Concise Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => setSummaryMode("lecture")}
                    className={`btn btn-xs ${
                      summaryMode === "lecture" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Lecture Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setSummaryMode("scan")}
                    className={`btn btn-xs gap-1 ${
                      summaryMode === "scan" ? "btn-secondary" : "btn-ghost"
                    }`}
                  >
                    <HiEye className="w-3.5 h-3.5" /> Smart Scan & Extract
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
              disabled={loading || (!text.trim() && !uploadedFile)}
              className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg transition-all duration-300 hover:shadow-xl"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-md"></span>
                  Analyzing...
                </>
              ) : (
                <>
                  <IoSparkles className="w-5 h-5" />
                  {uploadedFile
                    ? "Analyze File with Gemini Vision"
                    : summaryMode === "lecture"
                    ? "Summarize Lecture"
                    : summaryMode === "scan"
                    ? "Extract & Analyze Data"
                    : "Summarize Text"}
                </>
              )}
            </button>

            {loading && scanStage && (
              <div className="mt-4 p-4 rounded-xl bg-blue-50/80 border border-blue-200 overflow-hidden relative animate-fade-in-up">
                <div className="flex items-center gap-2 text-xs font-bold text-blue-800 mb-2">
                  <span className="loading loading-dots loading-xs text-blue-600"></span>
                  <span>{scanStage}</span>
                </div>
                <div className="w-full h-1.5 bg-blue-200 rounded-full overflow-hidden">
                  <div className="w-1/2 h-full bg-gradient-to-r from-purple-600 to-blue-600 rounded-full animate-scan-bar"></div>
                </div>
              </div>
            )}

            {summary && (
              <div className="mt-8 p-6 bg-purple-50/90 rounded-xl border border-purple-200 shadow-inner animate-fade-in-up">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                    <IoSparkles className="text-purple-600 animate-pulse" />
                    {summaryMode === "scan"
                      ? "Smart Visual & Document Extraction"
                      : summaryMode === "lecture"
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

            <div className="mt-10 pt-6 border-t border-base-200 text-center">
              <button
                onClick={() => setShowTeamPage(true)}
                className="btn btn-outline btn-accent btn-sm gap-2 transition-transform hover:scale-105"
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
