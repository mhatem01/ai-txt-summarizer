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

function App() {
  const [text, setText] = useState("");
  const [uploadedFile, setUploadedFile] = useState(null); // { name, mimeType, base64Data, sizeKB, previewUrl }
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [summaryMode, setSummaryMode] = useState("standard"); // 'standard' | 'lecture' | 'document'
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
      setError(null);
    } catch (err) {
      console.error("Failed to paste: ", err);
      setError("Failed to paste text. Please paste it manually using Ctrl+V.");
    }
  };

  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        const base64 = result.split(",")[1];
        resolve({ base64, dataUrl: result });
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    const lowerName = file.name.toLowerCase();
    const maxSizeMB = 15;

    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed size is ${maxSizeMB} MB.`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      if (
        file.type === "text/plain" ||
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
          setSummaryMode("lecture");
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
        const mimeType =
          file.type ||
          (lowerName.endsWith(".pdf")
            ? "application/pdf"
            : lowerName.endsWith(".png")
            ? "image/png"
            : lowerName.endsWith(".webp")
            ? "image/webp"
            : "image/jpeg");

        const { base64, dataUrl } = await fileToBase64(file);
        const isImage = mimeType.startsWith("image/");

        setUploadedFile({
          name: file.name,
          mimeType,
          base64Data: base64,
          sizeKB: Math.round(file.size / 1024),
          previewUrl: isImage ? dataUrl : null,
        });

        // Automatically switch to smart document mode for images, or lecture mode for PDFs
        setSummaryMode(isImage ? "document" : "lecture");
      } else {
        setError("Unsupported format. Please upload PDF, Image (JPG, PNG, WEBP), or TXT files.");
      }
    } catch (err) {
      console.error("File upload error:", err);
      setError(`Failed to load file: ${err.message || "Unknown error"}`);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const removeUploadedFile = () => {
    setUploadedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const cleanMarkdown = (rawText) => {
    return rawText
      .replace(/\*\*/g, "")
      .replace(/##+/g, "")
      .trim();
  };

  const buildPrompt = () => {
    const userNote = text.trim();
    const arabicPreferred = userNote ? isArabic(userNote) : false;

    if (uploadedFile) {
      if (summaryMode === "document") {
        if (arabicPreferred) {
          return `افحص هذا المستند أو الصورة بدقة عالية (سواء كان جواز سفر، بطاقة هوية، شهادة، جدولاً، أو ورقة مكتوبة) واستخرج كافة البيانات والمعلومات المهمة منه بشكل منظم وواضح بدون استخدام رموز الماركدون أو النجمات. ${
            userNote ? `\nتعليمات إضافية من المستخدم: ${userNote}` : ""
          }`;
        }
        return `Examine this image or document carefully with high precision (whether it is a passport, ID card, certificate, table, or scanned page). Extract and organize all key fields, details, and insights clearly in plain text without markdown asterisks or hashtags. If the document is primarily in Arabic, respond in Arabic; otherwise respond in English.${
          userNote ? `\nAdditional user instructions: ${userNote}` : ""
        }`;
      }

      if (summaryMode === "lecture") {
        if (arabicPreferred) {
          return `اقرأ محتوى هذا الملف أو الصورة بالكامل ولخّصه كمحاضرة دراسية في نقاط رئيسية منظمة مع إبراز أهم المفاهيم والمصطلحات بدون استخدام رموز الماركدون أو النجمات. ${
            userNote ? `\nملاحظات إضافية: ${userNote}` : ""
          }`;
        }
        return `Read the entire attached file or image thoroughly and summarize it as study lecture notes into clear, well-structured key takeaways and core concepts without markdown asterisks or hashtags. Match the primary language of the document (Arabic or English).${
          userNote ? `\nAdditional instructions: ${userNote}` : ""
        }`;
      }

      // Standard summary for uploaded file
      if (arabicPreferred) {
        return `افحص الملف أو الصورة المرفقة وقدّم ملخصاً شاملاً وواضحاً لأهم ما ورد فيها بدون استخدام رموز الماركدون أو النجمات. ${
          userNote ? `\nملاحظات إضافية: ${userNote}` : ""
        }`;
      }
      return `Analyze the attached file or image and provide a clear, concise, and comprehensive summary of its content without markdown asterisks or hashtags. Respond in the same language as the document.${
        userNote ? `\nAdditional instructions: ${userNote}` : ""
      }`;
    }

    // Text-only mode
    if (summaryMode === "lecture") {
      return arabicPreferred
        ? `لخّص هذه المحاضرة أو المستند الدراسي في نقاط رئيسية واضحة ومنظمة مع إبراز أهم المفاهيم بدون استخدام رموز الماركدون أو النجمات:\n\n${userNote}`
        : `Summarize this lecture or study document into clear, well-organized key takeaways and core concepts without using markdown asterisks or hashtags:\n\n${userNote}`;
    }

    if (summaryMode === "document") {
      return arabicPreferred
        ? `حلّل النص التالي واستخرج منه كافة البيانات والمعلومات الأساسية بشكل منظم وواضح بدون استخدام رموز الماركدون أو النجمات:\n\n${userNote}`
        : `Analyze the following text and extract all structured data, key entities, and essential details clearly without markdown asterisks or hashtags:\n\n${userNote}`;
    }

    return arabicPreferred
      ? `لخّص النص التالي بأسلوب واضح ومختصر باللغة العربية بدون استخدام رموز الماركدون أو النجمات:\n\n${userNote}`
      : `Provide a concise, clear summary of the following text without using markdown asterisks or hashtags:\n\n${userNote}`;
  };

  const analyzeOrSummarize = async () => {
    if (!uploadedFile && !text.trim()) {
      setError("Please upload a file/image or enter text to analyze.");
      return;
    }

    if (!uploadedFile && text.trim().length < 50) {
      setError(
        "Text is too short to summarize. Please enter at least 50 characters or upload a file/image."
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

      const promptText = buildPrompt();
      const contentsPayload = uploadedFile
        ? [
            {
              inlineData: {
                mimeType: uploadedFile.mimeType,
                data: uploadedFile.base64Data,
              },
            },
            promptText,
          ]
        : promptText;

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
    setText("");
    setUploadedFile(null);
    setSummary("");
    setError(null);
    setCopied(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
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
                <li>Multimodal AI & Document Vision</li>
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
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4 bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent flex items-center justify-center gap-3">
            <IoSparkles className="text-purple-600 hidden sm:block" /> AI Multimodal Analyzer & Summarizer
          </h1>
          <p className="text-lg md:text-xl text-base-content/70 font-medium">
            Powered by Google Gemini Vision • Smart Analysis for Documents, Passports, PDFs & Text
          </p>
        </div>

        <div className="card bg-base-100 shadow-2xl max-w-5xl mx-auto">
          <div className="card-body p-6 md:p-8">
            <div className="mb-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                  <HiPencilAlt className="text-purple-600 w-5 h-5" /> Upload Document/Image or Enter Text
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
                    className="btn btn-sm btn-secondary gap-1"
                  >
                    <HiUpload className="w-4 h-4" /> Upload PDF / Photo / ID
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
                <div className="mb-4 p-4 bg-purple-50 border border-purple-200 rounded-xl flex items-center justify-between gap-4 shadow-sm">
                  <div className="flex items-center gap-3 overflow-hidden">
                    {uploadedFile.previewUrl ? (
                      <img
                        src={uploadedFile.previewUrl}
                        alt="Uploaded preview"
                        className="w-16 h-16 object-cover rounded-lg border border-purple-300 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 bg-purple-200 text-purple-800 rounded-lg flex items-center justify-center shrink-0">
                        <HiDocumentText className="w-8 h-8" />
                      </div>
                    )}
                    <div className="overflow-hidden">
                      <p className="font-bold text-purple-900 text-sm truncate">
                        {uploadedFile.name}
                      </p>
                      <p className="text-xs text-purple-700 mt-0.5 flex items-center gap-1">
                        <HiPhotograph className="w-3.5 h-3.5" /> Ready for Gemini Vision AI ({uploadedFile.sizeKB} KB)
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={removeUploadedFile}
                    className="btn btn-xs btn-circle btn-ghost text-error"
                    title="Remove file"
                  >
                    <HiX className="w-4 h-4" />
                  </button>
                </div>
              )}

              <textarea
                className="textarea textarea-bordered w-full h-40 text-base focus:outline-none focus:border-purple-500"
                placeholder={
                  uploadedFile
                    ? "Optional: Add specific instructions for the uploaded file (e.g., 'Extract passport details', 'Summarize in Arabic', 'Explain this diagram')..."
                    : "Paste your text here, or click 'Upload PDF / Photo / ID' above to analyze scanned documents, passports, or lectures..."
                }
                value={text}
                onChange={(e) => setText(e.target.value)}
                dir="auto"
              ></textarea>

              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 text-xs text-base-content/60 mt-3 font-medium">
                <span>
                  {countWords(text)} {pluralize(countWords(text), "word", "words")} ·{" "}
                  {countSentences(text)}{" "}
                  {pluralize(countSentences(text), "sentence", "sentences")}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-base-content/70 mr-1">Mode:</span>
                  <button
                    type="button"
                    onClick={() => setSummaryMode("standard")}
                    className={`btn btn-xs ${
                      summaryMode === "standard" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Summary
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
                    onClick={() => setSummaryMode("document")}
                    className={`btn btn-xs ${
                      summaryMode === "document" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Smart Scan & Extract
                  </button>
                </div>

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
              disabled={loading || (!text.trim() && !uploadedFile)}
              className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-md"></span>
                  Analyzing with Gemini Vision...
                </>
              ) : (
                <>
                  <IoSparkles className="w-5 h-5" />{" "}
                  {uploadedFile
                    ? "Analyze & Extract File"
                    : summaryMode === "lecture"
                    ? "Summarize Lecture"
                    : summaryMode === "document"
                    ? "Extract & Analyze"
                    : "Summarize Text"}
                </>
              )}
            </button>

            {summary && (
              <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                    <IoSparkles className="text-purple-600" />{" "}
                    {summaryMode === "document"
                      ? "Extracted Document Details"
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
