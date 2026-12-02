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
} from "react-icons/hi";

function App() {
  const [text, setText] = useState("");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [fileLoading, setFileLoading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState("");
  const [fileName, setFileName] = useState("");
  const [summaryMode, setSummaryMode] = useState("standard"); // 'standard' | 'lecture'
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
      setFileName("");
      setError(null);
    } catch (err) {
      console.error("Failed to paste: ", err);
      setError("Failed to paste text. Please paste it manually using Ctrl+V.");
    }
  };

  const loadScript = (src, globalName) => {
    return new Promise((resolve, reject) => {
      if (window[globalName]) {
        resolve(window[globalName]);
        return;
      }
      const existingScript = document.querySelector(`script[src="${src}"]`);
      if (existingScript) {
        existingScript.addEventListener("load", () => resolve(window[globalName]));
        existingScript.addEventListener("error", reject);
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve(window[globalName]);
      script.onerror = reject;
      document.head.appendChild(script);
    });
  };

  const loadPdfJsFromCdn = async () => {
    const pdfjsLib = await loadScript(
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
      "pdfjsLib"
    );
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    return pdfjsLib;
  };

  const loadTesseractFromCdn = async () => {
    return await loadScript(
      "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",
      "Tesseract"
    );
  };

  const runOcrOnImageSource = async (imageSource, pageLabel = "") => {
    const Tesseract = await loadTesseractFromCdn();
    const result = await Tesseract.recognize(imageSource, "ara+eng", {
      logger: (m) => {
        if (m.status === "recognizing text") {
          const pct = Math.round((m.progress || 0) * 100);
          setOcrProgress(
            pageLabel
              ? `Reading scanned text (${pageLabel}): ${pct}%`
              : `Reading scanned image: ${pct}%`
          );
        }
      },
    });
    return result?.data?.text || "";
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setFileLoading(true);
    setOcrProgress("");
    setFileName(file.name);

    try {
      const fileType = file.type;
      const lowerName = file.name.toLowerCase();

      if (fileType === "text/plain" || lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
        const content = await file.text();
        if (!content.trim()) {
          setError("The uploaded text file is empty.");
        } else {
          setText(content.trim());
          setSummaryMode("lecture");
        }
      } else if (fileType === "application/pdf" || lowerName.endsWith(".pdf")) {
        setOcrProgress("Analyzing PDF pages...");
        const pdfjsLib = await loadPdfJsFromCdn();
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

        let extractedText = "";
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item) => item.str).join(" ");
          extractedText += pageText + "\n\n";
        }

        if (extractedText.trim().length < 30) {
          setOcrProgress("Scanned PDF detected! Starting OCR engine (Arabic & English)...");
          let ocrCombinedText = "";
          const maxPagesToOcr = Math.min(pdf.numPages, 10);

          for (let i = 1; i <= maxPagesToOcr; i++) {
            setOcrProgress(`Rendering page ${i} of ${maxPagesToOcr} for OCR...`);
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 2.0 });
            const canvas = document.createElement("canvas");
            const context = canvas.getContext("2d");
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            await page.render({ canvasContext: context, viewport }).promise;
            const pageOcrText = await runOcrOnImageSource(
              canvas,
              `Page ${i}/${maxPagesToOcr}`
            );
            ocrCombinedText += pageOcrText + "\n\n";
          }

          if (!ocrCombinedText.trim()) {
            setError("Could not extract readable text even after OCR scanning.");
            setFileName("");
          } else {
            setText(ocrCombinedText.trim());
            setSummaryMode("lecture");
          }
        } else {
          setText(extractedText.trim());
          setSummaryMode("lecture");
        }
      } else if (
        fileType.startsWith("image/") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".webp")
      ) {
        setOcrProgress("Scanning image text (Arabic & English)...");
        const imageText = await runOcrOnImageSource(file);
        if (!imageText.trim()) {
          setError("No readable text detected in this image.");
          setFileName("");
        } else {
          setText(imageText.trim());
          setSummaryMode("lecture");
        }
      } else {
        setError("Unsupported file format. Please upload a PDF, TXT, or Image (PNG/JPG) file.");
        setFileName("");
      }
    } catch (err) {
      console.error("File reading error:", err);
      setError(`Failed to read file: ${err.message || "Please try another file."}`);
      setFileName("");
    } finally {
      setFileLoading(false);
      setOcrProgress("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const cleanMarkdown = (rawText) => {
    return rawText
      .replace(/\*\*/g, "")
      .replace(/##+/g, "")
      .trim();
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
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
        "gemini-3.5-flash",
        "gemini-4-hydrogen",
      ];
      let success = false;
      let errorsList = [];

      const arabicInput = isArabic(text);
      let promptInstruction = "";

      if (summaryMode === "lecture") {
        promptInstruction = arabicInput
          ? "لخّص هذه المحاضرة أو المستند الدراسي في نقاط رئيسية واضحة ومنظمة مع إبراز أهم المفاهيم بدون استخدام رموز الماركدون أو النجمات:\n\n"
          : "Summarize this lecture or study document into clear, well-organized key takeaways and core concepts without using markdown asterisks or hashtags:\n\n";
      } else {
        promptInstruction = arabicInput
          ? "لخّص النص التالي بأسلوب واضح ومختصر باللغة العربية بدون استخدام رموز الماركدون أو النجمات:\n\n"
          : "Provide a concise, clear summary of the following text without using markdown asterisks or hashtags:\n\n";
      }

      for (const modelName of models) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: promptInstruction + text,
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
    setSummary("");
    setFileName("");
    setOcrProgress("");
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
                <li>Generative AI & OCR Integration</li>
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
            <IoSparkles className="text-purple-600 hidden sm:block" /> AI Text & Lecture Summarizer
          </h1>
          <p className="text-xl text-base-content/70 font-medium">
            Powered by Google Gemini AI • Supports Text, PDF & Scanned Images (OCR)
          </p>
        </div>

        <div className="card bg-base-100 shadow-2xl max-w-5xl mx-auto">
          <div className="card-body p-6 md:p-8">
            <div className="mb-6">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mb-3">
                <label className="text-lg font-bold flex items-center gap-2 text-base-content">
                  <HiPencilAlt className="text-purple-600 w-5 h-5" /> Enter Text or Upload Lecture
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
                        Reading...
                      </>
                    ) : (
                      <>
                        <HiUpload className="w-4 h-4" /> Upload PDF / Image / TXT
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

              {ocrProgress && (
                <div className="mb-3 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-xs font-semibold text-blue-700 flex items-center gap-2">
                  <span className="loading loading-spinner loading-xs"></span>
                  <span>{ocrProgress}</span>
                </div>
              )}

              {fileName && !ocrProgress && (
                <div className="mb-3 px-3 py-1.5 bg-purple-50 border border-purple-200 rounded-lg text-xs font-semibold text-purple-700 flex items-center gap-2">
                  <HiDocumentText className="w-4 h-4 shrink-0" />
                  <span>Loaded file: {fileName}</span>
                </div>
              )}

              <textarea
                className="textarea textarea-bordered w-full h-48 text-base focus:outline-none focus:border-purple-500"
                placeholder="Paste your article here, or upload a PDF lecture, scanned document, or image (at least 50 characters)..."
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

                <div className="flex items-center gap-2">
                  <span className="font-semibold text-base-content/70">Mode:</span>
                  <button
                    type="button"
                    onClick={() => setSummaryMode("standard")}
                    className={`btn btn-xs ${
                      summaryMode === "standard" ? "btn-primary" : "btn-ghost"
                    }`}
                  >
                    Standard Summary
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
              onClick={summarizeText}
              disabled={loading || fileLoading || !text.trim()}
              className="btn btn-primary w-full text-lg bg-gradient-to-r from-purple-600 to-blue-600 border-none hover:from-purple-700 hover:to-blue-700 text-white shadow-lg"
            >
              {loading ? (
                <>
                  <span className="loading loading-spinner loading-md"></span>
                  Summarizing...
                </>
              ) : (
                <>
                  <IoSparkles className="w-5 h-5" />{" "}
                  {summaryMode === "lecture" ? "Summarize Lecture" : "Summarize Text"}
                </>
              )}
            </button>

            {summary && (
              <div className="mt-8 p-6 bg-purple-50 rounded-xl border border-purple-200 shadow-inner">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-purple-900 flex items-center gap-2">
                    <IoSparkles className="text-purple-600" />{" "}
                    {summaryMode === "lecture" ? "Lecture Key Takeaways" : "AI Summary"}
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
