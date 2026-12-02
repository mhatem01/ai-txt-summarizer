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
];

function App() {
  const [text, setText] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [fileLoading, setFileLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showTeamPage, setShowTeamPage] = useState(false);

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
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const readFileAsBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result || "";
        const base64Data = result.includes(",") ? result.split(",")[1] : result;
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
    setFileLoading(true);

    try {
      const lowerName = file.name.toLowerCase();

      if (
        file.type === "text/plain" ||
        lowerName.endsWith(".txt") ||
        lowerName.endsWith(".md")
      ) {
        const content = await file.text();
        if (!content.trim()) {
          setError("The uploaded text file is empty.");
        } else {
          setText(content.trim());
          setUploadedFile(null);
        }
      } else if (
        file.type === "application/pdf" ||
        lowerName.endsWith(".pdf") ||
        file.type.startsWith("image/") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".webp")
      ) {
        if (file.size > 20 * 1024 * 1024) {
          setError("File size exceeds 20 MB. Please upload a smaller file.");
          return;
        }

        const base64 = await readFileAsBase64(file);
        const mimeType =
          file.type ||
          (lowerName.endsWith(".pdf") ? "application/pdf" : "image/jpeg");
        const previewUrl = mimeType.startsWith("image/")
          ? URL.createObjectURL(file)
          : null;

        setUploadedFile({
          name: file.name,
          size: formatFileSize(file.size),
          mimeType,
          base64,
          previewUrl,
        });
      } else {
        setError(
          "Unsupported format. Please upload a PDF, Image (JPG/PNG/WEBP), or TXT file."
        );
      }
    } catch (err) {
      console.error("File upload error:", err);
      setError("Failed to load the selected file. Please try again.");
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
    return rawText
      .replace(/\*\*/g, "")
      .replace(/##+/g, "")
      .trim();
  };

  const analyzeOrSummarize = async () => {
    const trimmedText = text.trim();

    if (!uploadedFile && !trimmedText) {
      setError("Please enter text or upload an image/PDF file first.");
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

      let contentsPayload;

      if (uploadedFile) {
        const parts = [
          {
            inlineData: {
              data: uploadedFile.base64,
              mimeType: uploadedFile.mimeType,
            },
          },
        ];

        if (trimmedText) {
          parts.push({ text: trimmedText });
        } else {
          parts.push({ text: "Analyze and summarize this file." });
        }

        contentsPayload = [{ role: "user", parts }];
      } else {
        contentsPayload = trimmedText;
      }

      let success = false;
      let errorsList = [];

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
    removeUploadedFile();
    setText("");
    setSummary("");
    setError(null);
    setCopied(false);
  };

  const customStyles = (
    <style>{`
      @keyframes spinGlow {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      @keyframes auraPulse {
        0%, 100% { box-shadow: 0 0 25px rgba(147, 51, 234, 0.25), 0 0 45px rgba(59, 130, 246, 0.2); }
        50% { box-shadow: 0 0 38px rgba(236, 72, 153, 0.35), 0 0 60px rgba(147, 51, 234, 0.3); }
      }
      .glowing-border-wrapper {
        position: relative;
        padding: 3px;
        border-radius: 1.25rem;
        overflow: hidden;
        animation: auraPulse 4s ease-in-out infinite;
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
          #9333ea
        );
        animation: spinGlow 5s linear infinite;
        z-index: 0;
      }
      .glowing-inner-card {
        position: relative;
        z-index: 1;
        border-radius: 1.1rem;
      }
    `}</style>
  );

  if (showTeamPage) {
    return (
      <div
        data-theme="light"
        className="min-h-screen bg-gradient-to-br from-purple-100 via-blue-100 to-pink-100 flex items-center justify-center p-4"
      >
        {customStyles}
        <div className="glowing-border-wrapper max-w-3xl w-full">
          <div className="card bg-base-100 shadow-2xl w-full p-8 glowing-inner-card">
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
                  Project Lead, Backend Architecture & AI Systems Integration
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
      {customStyles}
      <div className="container mx-auto px-4 py-12">
        <div className="text-center mb-10">
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3 min-h-[4rem]">
            <IoSparkles className="text-purple-600 shrink-0" />
            <span>
              {displayedTitle}
              <span className="animate-pulse text-purple-500">|</span>
            </span>
          </h1>
        </div>

        <div className="glowing-border-wrapper max-w-5xl mx-auto">
          <div className="card bg-base-100 shadow-2xl w-full glowing-inner-card">
            <div className="card-body p-6 md:p-8">
              <div className="mb-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                  <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                    <HiPencilAlt className="text-purple-600 w-5 h-5" />
                    {uploadedFile
                      ? "Custom Instruction (Optional)"
                      : "Enter Text or Upload Document"}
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
                  <div className="mb-4 p-3 bg-purple-50 border border-purple-200 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 overflow-hidden">
                      {uploadedFile.previewUrl ? (
                        <img
                          src={uploadedFile.previewUrl}
                          alt="Preview"
                          className="w-12 h-12 object-cover rounded-lg border border-purple-300 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
                          <HiDocumentText className="w-6 h-6" />
                        </div>
                      )}
                      <div className="overflow-hidden">
                        <p className="font-bold text-purple-900 text-sm truncate">
                          {uploadedFile.name}
                        </p>
                        <p className="text-xs text-purple-600 font-medium">
                          Ready for Smart AI Vision Analysis • {uploadedFile.size}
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
                  className="textarea textarea-bordered w-full h-44 text-base focus:outline-none focus:border-purple-500"
                  placeholder={
                    uploadedFile
                      ? "Optional: Type your request about the uploaded file..."
                      : "Paste your text here, or upload a PDF, image, or TXT file..."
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
                <div className="alert alert-error mb-6 shadow-md">
                  <HiExclamationCircle className="w-6 h-6 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                onClick={analyzeOrSummarize}
                disabled={loading || fileLoading || (!text.trim() && !uploadedFile)}
                className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg"
              >
                {loading ? (
                  <>
                    <span className="loading loading-spinner loading-md"></span>
                    Analyzing...
                  </>
                ) : (
                  <>
                    <IoSparkles className="w-5 h-5" />{" "}
                    {uploadedFile ? "Inspect & Analyze File" : "Summarize Text"}
                  </>
                )}
              </button>

              {summary && (
                <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                    <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                      <IoSparkles className="text-purple-600" /> AI Analysis & Summary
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

              <div className="mt-10 pt-6 border-t border-base-200 text-center space-y-2">
                <button
                  onClick={() => setShowTeamPage(true)}
                  className="btn btn-outline btn-accent btn-sm gap-2"
                >
                  <HiUsers className="w-4 h-4" /> View Project Team & Details
                </button>
                <p className="text-xs font-semibold text-purple-700/80">
                  ✨ Powered by Google Gemini
                </p>
                <p className="text-xs text-base-content/50">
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
