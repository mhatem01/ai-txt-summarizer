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
  HiX,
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
  const [fileLoading, setFileLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null); // { name, type, size, base64, previewUrl }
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
    const typingSpeed = isDeleting ? 40 : 85;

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

  const formatBytes = (bytes) => {
    if (!bytes) return "0 KB";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        const base64String = result.split(",")[1];
        resolve(base64String);
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setFileLoading(true);

    try {
      const lowerName = file.name.toLowerCase();
      const mimeType = file.type;

      // 20 MB limit check for inline multimodal data
      if (file.size > 20 * 1024 * 1024) {
        setError("File size exceeds 20MB limit. Please upload a smaller file.");
        setFileLoading(false);
        return;
      }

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
          size: file.size,
          base64,
          previewUrl,
        });
      } else {
        setError(
          "Unsupported format. Please upload PDF, Image (JPG/PNG/WEBP), or TXT files."
        );
      }
    } catch (err) {
      console.error("File upload error:", err);
      setError(`Failed to load file: ${err.message || "Please try again."}`);
    } finally {
      setFileLoading(false);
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
    return rawText.replace(/\*\*/g, "").replace(/##+/g, "").trim();
  };

  const analyzeAndSummarize = async () => {
    if (!text.trim() && !uploadedFile) {
      setError("Please enter text or upload an image/PDF file first.");
      return;
    }

    if (!uploadedFile && text.trim().length < 50) {
      setError(
        "Text is too short to summarize. Please enter at least 50 characters or upload a document/image."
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

      const arabicInput = isArabic(text);
      let promptInstruction = "";

      if (uploadedFile) {
        if (text.trim()) {
          promptInstruction = arabicInput
            ? `نفّذ الطلب التالي بدقة بناءً على المستند أو الصورة المرفقة، وبدون استخدام علامات النجمات (**) أو رموز الماركدون:\n${text.trim()}`
            : `Fulfill the following instruction accurately based on the attached image or document, without using markdown asterisks (**) or hashtags:\n${text.trim()}`;
        } else {
          promptInstruction =
            "Inspect and analyze the attached image or document thoroughly. If it is an official document (such as a passport, ID, certificate, or form), extract all key fields and details clearly in a structured list. If it is a lecture, article, or study material, summarize its core concepts and key points clearly in the same language as the document (Arabic or English). Do not use markdown asterisks (**) or hashtags.";
        }
      } else {
        promptInstruction = arabicInput
          ? "لخّص النص التالي بأسلوب واضح ومختصر باللغة العربية وبدون استخدام علامات النجمات (**) أو رموز الماركدون:\n\n" +
            text
          : "Provide a concise, clear summary of the following text without using markdown asterisks (**) or hashtags:\n\n" +
            text;
      }

      const contentsPayload = uploadedFile
        ? [
            {
              inlineData: {
                mimeType: uploadedFile.type,
                data: uploadedFile.base64,
              },
            },
            promptInstruction,
          ]
        : promptInstruction;

      for (const modelName of models) {
        try {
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
    @property --border-angle {
      syntax: "<angle>";
      inherits: true;
      initial-value: 0deg;
    }

    @keyframes borderSpin {
      0% {
        --border-angle: 0deg;
      }
      100% {
        --border-angle: 360deg;
      }
    }

    @keyframes softAuraBreath {
      0%, 100% {
        box-shadow: 0 0 24px -4px rgba(147, 51, 234, 0.35), 0 0 48px -8px rgba(59, 130, 246, 0.25);
      }
      50% {
        box-shadow: 0 0 36px 0px rgba(147, 51, 234, 0.5), 0 0 64px -4px rgba(236, 72, 153, 0.35);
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

    @keyframes scanShimmer {
      0% {
        background-position: -200% 0;
      }
      100% {
        background-position: 200% 0;
      }
    }

    .glowing-border-wrapper {
      position: relative;
      border-radius: 1.25rem;
      padding: 3px;
      background: conic-gradient(
        from var(--border-angle),
        #9333ea 0%,
        #3b82f6 25%,
        #ec4899 50%,
        #6366f1 75%,
        #9333ea 100%
      );
      animation: borderSpin 4.5s linear infinite, softAuraBreath 4s ease-in-out infinite;
    }

    .animate-fade-in-up {
      animation: fadeInUp 0.55s ease-out forwards;
    }

    .animate-scan-bar {
      background: linear-gradient(90deg, #9333ea, #3b82f6, #ec4899, #9333ea);
      background-size: 200% 100%;
      animation: scanShimmer 1.8s linear infinite;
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
          <div className="card bg-base-100 w-full p-8 rounded-[1.1rem]">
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
                  <li>Multimodal Generative AI & Vision Integration</li>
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
        <div className="text-center mb-10">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3 min-h-[3.5rem] md:min-h-[4.5rem]">
            <IoSparkles className="text-purple-600 shrink-0 animate-pulse" />
            <span>
              {displayedTitle}
              <span className="inline-block w-1 h-8 md:h-12 bg-purple-600 ml-1 align-middle animate-ping"></span>
            </span>
          </h1>
        </div>

        <div className="glowing-border-wrapper max-w-5xl mx-auto animate-fade-in-up">
          <div className="card bg-base-100 w-full rounded-[1.1rem]">
            <div className="card-body p-6 md:p-8">
              <div className="mb-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                  <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                    <HiPencilAlt className="text-purple-600 w-5 h-5" />{" "}
                    {uploadedFile
                      ? "Custom Instruction (Optional)"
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
                      disabled={fileLoading}
                      className="btn btn-sm btn-secondary gap-1"
                    >
                      {fileLoading ? (
                        <>
                          <span className="loading loading-spinner loading-xs"></span>
                          Loading...
                        </>
                      ) : (
                        <>
                          <HiUpload className="w-4 h-4" /> Upload Image / PDF / TXT
                        </>
                      )}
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
                          className="w-16 h-16 object-cover rounded-lg border border-purple-300 shrink-0 shadow-sm"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                          <HiDocumentText className="w-8 h-8" />
                        </div>
                      )}
                      <div className="overflow-hidden">
                        <p className="font-bold text-purple-950 truncate">
                          {uploadedFile.name}
                        </p>
                        <p className="text-xs text-purple-700 font-medium mt-0.5">
                          Ready for Smart AI Vision Analysis •{" "}
                          {formatBytes(uploadedFile.size)}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={removeUploadedFile}
                      className="btn btn-sm btn-circle btn-ghost text-error hover:bg-error/10 shrink-0"
                      title="Remove file"
                    >
                      <HiX className="w-5 h-5" />
                    </button>
                  </div>
                )}

                <textarea
                  className="textarea textarea-bordered w-full h-44 text-base focus:outline-none focus:border-purple-500"
                  placeholder={
                    uploadedFile
                      ? "Optional: Write a specific question or instruction (e.g., 'Extract passport details', 'Summarize this lecture in Arabic') — or leave blank for automatic smart analysis..."
                      : "Paste your article here, or upload an image (passport, ID, handwritten notes) or PDF lecture..."
                  }
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  dir="auto"
                ></textarea>

                <div className="flex justify-between items-center text-xs text-base-content/60 mt-2 font-medium">
                  <span>
                    {countWords(text)}{" "}
                    {pluralize(countWords(text), "word", "words")} ·{" "}
                    {countSentences(text)}{" "}
                    {pluralize(countSentences(text), "sentence", "sentences")}
                  </span>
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
                onClick={analyzeAndSummarize}
                disabled={loading || fileLoading || (!text.trim() && !uploadedFile)}
                className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg"
              >
                {loading ? (
                  <>
                    <span className="loading loading-spinner loading-md"></span>
                    {uploadedFile
                      ? "Inspecting & Analyzing File..."
                      : "Summarizing..."}
                  </>
                ) : (
                  <>
                    <IoSparkles className="w-5 h-5" />{" "}
                    {uploadedFile
                      ? "Inspect & Analyze File"
                      : "Summarize Text"}
                  </>
                )}
              </button>

              {loading && (
                <div className="mt-4 w-full h-1.5 rounded-full overflow-hidden bg-purple-100">
                  <div className="w-full h-full animate-scan-bar"></div>
                </div>
              )}

              {summary && (
                <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner animate-fade-in-up">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                    <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                      <IoSparkles className="text-purple-600" /> AI Analysis &
                      Summary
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

              <div className="mt-10 pt-6 border-t border-base-200 text-center flex flex-col items-center">
                <button
                  onClick={() => setShowTeamPage(true)}
                  className="btn btn-outline btn-accent btn-sm gap-2"
                >
                  <HiUsers className="w-4 h-4" /> View Project Team & Details
                </button>
                <p className="text-xs font-semibold text-purple-700/80 mt-2.5 flex items-center justify-center gap-1">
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
