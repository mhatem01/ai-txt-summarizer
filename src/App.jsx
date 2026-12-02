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
  const [analysisStep, setAnalysisStep] = useState("");
  const [uploadedFile, setUploadedFile] = useState(null);
  const [summaryMode, setSummaryMode] = useState("concise");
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
    const currentWord = ANIMATED_TITLES[titleIndex];
    const typingSpeed = isDeleting ? 45 : 85;

    const timer = setTimeout(() => {
      if (!isDeleting && displayedTitle.length < currentWord.length) {
        setDisplayedTitle(currentWord.slice(0, displayedTitle.length + 1));
      } else if (!isDeleting && displayedTitle.length === currentWord.length) {
        setTimeout(() => setIsDeleting(true), 1800);
      } else if (isDeleting && displayedTitle.length > 0) {
        setDisplayedTitle(currentWord.slice(0, displayedTitle.length - 1));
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

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    if (file.size > 15 * 1024 * 1024) {
      setError("File size exceeds 15MB limit. Please upload a smaller file.");
      return;
    }

    try {
      const lowerName = file.name.toLowerCase();
      let mimeType = file.type;

      if (!mimeType) {
        if (lowerName.endsWith(".pdf")) mimeType = "application/pdf";
        else if (lowerName.endsWith(".png")) mimeType = "image/png";
        else if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg"))
          mimeType = "image/jpeg";
        else if (lowerName.endsWith(".webp")) mimeType = "image/webp";
        else if (lowerName.endsWith(".txt") || lowerName.endsWith(".md"))
          mimeType = "text/plain";
      }

      if (mimeType === "text/plain" || lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
        const textContent = await file.text();
        setText(textContent);
        setUploadedFile(null);
        setSummaryMode("lecture");
        return;
      }

      const supportedTypes = [
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/heic",
        "image/heif",
      ];

      if (!supportedTypes.includes(mimeType)) {
        setError(
          "Unsupported format. Please upload PDF, Image (JPG, PNG, WEBP), or TXT files."
        );
        return;
      }

      const base64 = await fileToBase64(file);
      const previewUrl = mimeType.startsWith("image/")
        ? URL.createObjectURL(file)
        : null;

      setUploadedFile({
        name: file.name,
        mimeType,
        size: (file.size / 1024).toFixed(1) + " KB",
        base64,
        previewUrl,
      });

      if (mimeType.startsWith("image/")) {
        setSummaryMode("scan");
      } else {
        setSummaryMode("lecture");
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
    return rawText
      .replace(/\*\*/g, "")
      .replace(/##+/g, "")
      .trim();
  };

  const analyzeOrSummarize = async () => {
    if (!text.trim() && !uploadedFile) {
      setError("Please enter some text or upload a PDF / Image file first.");
      return;
    }

    if (!uploadedFile && text.trim().length < 30) {
      setError(
        "Text is too short to summarize. Please enter at least 30 characters or upload a document."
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
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-3.5-flash",
        "gemini-4-hydrogen",
      ];
      let success = false;
      let errorsList = [];

      const arabicPrefer = isArabic(text);
      let systemInstruction = "";

      if (summaryMode === "scan") {
        systemInstruction = arabicPrefer
          ? "افحص الصورة أو المستند المرفق بدقة فائقة واستخرج كافة البيانات والمعلومات المهمة بشكل منظم وواضح (مثل الأسماء، الأرقام، التواريخ، أو محتوى المستند)، وأجب على أي سؤال أو طلب كتبه المستخدم. لا تستخدم علامات النجمات (**) أو رموز الماركدون:"
          : "Carefully inspect and analyze the attached image or document. Extract all key fields, data, names, numbers, dates, and insights in a clean, structured format, and address any specific prompt provided by the user. Do not use markdown asterisks (**) or hashtags:";
      } else if (summaryMode === "lecture") {
        systemInstruction = arabicPrefer
          ? "حلّل ولخّص المحاضرة أو الملف المرفق في نقاط رئيسية منظمة مع إبراز أهم المفاهيم والمصطلحات الأساسية بأسلوب واضح ومباشر بدون استخدام علامات النجمات (**) أو رموز الماركدون:"
          : "Analyze and summarize the attached lecture or document into clear, structured bullet points highlighting key takeaways and core concepts. Do not use markdown asterisks (**) or hashtags:";
      } else {
        systemInstruction = arabicPrefer
          ? "قدّم ملخصاً واضحاً ومختصراً وشاملاً للمحتوى التالي بدون استخدام علامات النجمات (**) أو رموز الماركدون:"
          : "Provide a clear, concise, and accurate summary of the following content without using markdown asterisks (**) or hashtags:";
      }

      const contentParts = [];

      if (uploadedFile) {
        setAnalysisStep("Uploading visual & document data to Gemini AI...");
        contentParts.push({
          inlineData: {
            data: uploadedFile.base64,
            mimeType: uploadedFile.mimeType,
          },
        });
      } else {
        setAnalysisStep("Processing text with Gemini AI...");
      }

      const finalPrompt = text.trim()
        ? `${systemInstruction}\n\nUser Input / Instructions:\n${text.trim()}`
        : systemInstruction;

      contentParts.push(finalPrompt);

      for (const modelName of models) {
        try {
          setAnalysisStep(`Analyzing with ${modelName}...`);
          const response = await ai.models.generateContent({
            model: modelName,
            contents: contentParts,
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
      setAnalysisStep("");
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

  const customStyles = `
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
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes blinkCursor {
      0%, 100% { opacity: 1; }
      50% { opacity: 0; }
    }
    .animate-fade-in-up {
      animation: fadeInUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .animate-fade-in-up-delay {
      animation: fadeInUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.12s both;
    }
    .animate-cursor {
      animation: blinkCursor 0.85s infinite;
    }
    .scan-shimmer {
      background: linear-gradient(90deg, rgba(147,51,234,0.08) 25%, rgba(59,130,246,0.25) 50%, rgba(147,51,234,0.08) 75%);
      background-size: 200% 100%;
      animation: shimmerScan 1.6s infinite linear;
    }
  `;

  if (showTeamPage) {
    return (
      <div
        data-theme="light"
        className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100 flex items-center justify-center p-4"
      >
        <style>{customStyles}</style>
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
                <li>Multimodal AI & Vision Integration</li>
                <li>User Experience & Interface Design</li>
              </ul>
            </div>
          </div>

          <div className="space-y-4 my-8">
            <div className="p-5 bg-gradient-to-r from-purple-50 to-indigo-50 shadow-md border-l-4 border-purple-700 rounded-r-xl border border-purple-200">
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

            <div className="p-5 bg-base-100 shadow-md border-l-4 border-blue-600 rounded-r-xl border border-base-200">
              <h2 className="font-bold text-blue-600 text-lg">
                EBRAHIM MOHAMED RASAD
              </h2>
              <p className="text-sm text-base-content/70 mt-1">
                Frontend Developer & UI Implementation
              </p>
            </div>

            <div className="p-5 bg-base-100 shadow-md border-l-4 border-pink-600 rounded-r-xl border border-base-200">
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
      <style>{customStyles}</style>
      <div className="container mx-auto px-4 py-10 md:py-12">
        {/* Clean Hero Section without subtitle clutter */}
        <div className="text-center mb-10 animate-fade-in-up">
          <div className="min-h-[4rem] md:min-h-[4.5rem] flex items-center justify-center">
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3">
              <IoSparkles className="text-purple-600 shrink-0 animate-pulse" />
              <span>{displayedTitle}</span>
              <span className="inline-block w-1 h-9 md:h-12 bg-purple-600 rounded-full animate-cursor"></span>
            </h1>
          </div>
        </div>

        <div className="card bg-base-100 shadow-2xl max-w-5xl mx-auto animate-fade-in-up-delay">
          <div className="card-body p-6 md:p-8">
            <div className="mb-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                  <HiPencilAlt className="text-purple-600 w-5 h-5" /> Enter Text or Upload Document / Photo
                </label>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp,application/pdf,text/plain,image/*"
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-sm btn-secondary gap-1.5 shadow-sm hover:scale-[1.02] transition-transform"
                  >
                    <HiUpload className="w-4 h-4" /> Upload PDF / Image
                  </button>

                  <button
                    onClick={pasteText}
                    className="btn btn-sm btn-outline btn-primary gap-1"
                  >
                    <HiClipboard className="w-4 h-4" /> Paste Text
                  </button>

                  {(text || uploadedFile) && (
                    <button
                      onClick={clearAll}
                      className="btn btn-sm btn-outline btn-error gap-1"
                    >
                      <HiTrash className="w-4 h-4" /> Clear
                    </button>
                  )}
                </div>
              </div>

              {uploadedFile && (
                <div className="mb-4 p-3.5 bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-xl flex items-center justify-between gap-3 shadow-sm animate-fade-in-up">
                  <div className="flex items-center gap-3 overflow-hidden">
                    {uploadedFile.previewUrl ? (
                      <img
                        src={uploadedFile.previewUrl}
                        alt="Uploaded preview"
                        className="w-14 h-14 object-cover rounded-lg border border-purple-300 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
                        <HiDocumentText className="w-6 h-6" />
                      </div>
                    )}
                    <div className="overflow-hidden">
                      <p className="text-sm font-bold text-purple-900 truncate">
                        {uploadedFile.name}
                      </p>
                      <p className="text-xs text-purple-700/80 font-medium flex items-center gap-1 mt-0.5">
                        <HiEye className="w-3.5 h-3.5" /> Ready for Vision Analysis •{" "}
                        {uploadedFile.size}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={removeUploadedFile}
                    className="btn btn-ghost btn-xs btn-circle text-error"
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
                    ? "Optional: Add a specific question or instruction for the uploaded file (e.g., 'Extract all passport details' or 'Summarize this lecture in Arabic')..."
                    : "Paste your article here, or upload a photo (passport, ID, handwritten notes) or PDF lecture above..."
                }
                value={text}
                onChange={(e) => setText(e.target.value)}
                dir="auto"
              ></textarea>

              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs text-base-content/60 mt-2.5 font-medium">
                <span>
                  {countWords(text)} {pluralize(countWords(text), "word", "words")} ·{" "}
                  {countSentences(text)}{" "}
                  {pluralize(countSentences(text), "sentence", "sentences")}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-base-content/70 mr-1">Mode:</span>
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
                    className={`btn btn-xs ${
                      summaryMode === "scan" ? "btn-secondary" : "btn-ghost"
                    } gap-1`}
                  >
                    <HiPhotograph className="w-3.5 h-3.5" /> Smart Scan & Extract
                  </button>
                </div>

                <span>{text.length} characters</span>
              </div>
            </div>

            {loading && analysisStep && (
              <div className="mb-4 px-4 py-2.5 rounded-xl border border-purple-200 scan-shimmer text-xs font-bold text-purple-900 flex items-center justify-center gap-2 animate-fade-in-up">
                <span className="loading loading-dots loading-sm text-purple-600"></span>
                <span>{analysisStep}</span>
              </div>
            )}

            {error && (
              <div className="alert alert-error mb-6 shadow-md animate-fade-in-up">
                <HiExclamationCircle className="w-6 h-6 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={analyzeOrSummarize}
              disabled={loading || (!text.trim() && !uploadedFile)}
              className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg hover:shadow-xl transition-all"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-md"></span>
                  Analyzing with AI...
                </>
              ) : (
                <>
                  <IoSparkles className="w-5 h-5" />{" "}
                  {uploadedFile
                    ? "Analyze File & Extract Insights"
                    : summaryMode === "lecture"
                    ? "Summarize Lecture"
                    : "Summarize Text"}
                </>
              )}
            </button>

            {summary && (
              <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner animate-fade-in-up">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                    <IoSparkles className="text-purple-600" />{" "}
                    {summaryMode === "scan"
                      ? "Smart Document Analysis"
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

            {/* Footer with relocated Powered by badge */}
            <div className="mt-10 pt-6 border-t border-base-200 text-center space-y-3">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => setShowTeamPage(true)}
                  className="btn btn-outline btn-accent btn-sm gap-2"
                >
                  <HiUsers className="w-4 h-4" /> View Project Team & Details
                </button>

                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-100/80 border border-purple-200 text-xs font-semibold text-purple-800">
                  <IoSparkles className="text-purple-600 w-3.5 h-3.5" />
                  Powered by Google Gemini Multimodal Vision
                </span>
              </div>

              <p className="text-xs text-base-content/50">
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
