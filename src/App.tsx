/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import {
  FileText,
  UploadCloud,
  CheckCircle,
  AlertCircle,
  Sparkles,
  Copy,
  Download,
  Loader2,
  Trash2,
  User,
  Info,
  ChevronRight,
  FileSpreadsheet
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { downloadReportAsDocx } from "./utils/docxGenerator";

const LOADING_STEPS = [
  "📝 학생부 PDF 파일 데이터를 정밀하게 읽어오는 중...",
  "🔍 1학년~3학년 전 학년 교과 성적 및 창의적 체험활동 패턴 분석 중...",
  "🔬 세부능력 및 특기사항(세특)의 심화 학업 역량 및 프로그래밍/개념 키워드 탐색 중...",
  "🎯 학생의 역량에 매칭되는 최적의 추천 학과 및 SWOT 분석 리포트 설계 중...",
  "✍️ 원문 100%를 보존하며 핵심 구절을 볼드 처리한 맞춤형 리포트 작성 중...",
];

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);
  const [customPrompt, setCustomPrompt] = useState("");
  const [studentName, setStudentName] = useState("");
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rotate loading messages when analyzing
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isAnalyzing) {
      setLoadingStepIndex(0);
      interval = setInterval(() => {
        setLoadingStepIndex((prev) => (prev + 1) % LOADING_STEPS.length);
      }, 5000); // Change step every 5 seconds
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAnalyzing]);

  // Try to automatically extract student name from generated report
  useEffect(() => {
    if (report) {
      // Look for "- **성명**: 홍길동" or "- 성명: 홍길동" etc in markdown
      const nameMatch = report.match(/(?:성명|이름)\s*[:*]*\s*([가-힣\w\s]{2,10})/);
      if (nameMatch && nameMatch[1]) {
        const cleanedName = nameMatch[1].trim().replace(/\*/g, "");
        setStudentName(cleanedName);
      } else {
        setStudentName("분석대상");
      }
    }
  }, [report]);

  // Convert PDF file to base64
  const processFile = (selectedFile: File) => {
    if (selectedFile.type !== "application/pdf") {
      setError("학생부 파일은 PDF 파일만 업로드할 수 있습니다.");
      return;
    }
    setError(null);
    setFile(selectedFile);

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      setPdfBase64(base64);
    };
    reader.onerror = () => {
      setError("파일을 읽는 과정에서 오류가 발생했습니다.");
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const handleRemoveFile = () => {
    setFile(null);
    setPdfBase64(null);
    setReport(null);
    setStudentName("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAnalyze = async () => {
    if (!pdfBase64) return;

    setIsAnalyzing(true);
    setReport(null);
    setError(null);

    // 1. 3분(180,000ms) 타임아웃 컨트롤러 생성
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 180000);

    try {
      const response = await fetch("/api/analyze-pdf", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pdfBase64,
          customPrompt,
        }),
        signal: controller.signal, // 타임아웃 신호 전달
      });

      // 응답 수신 성공 시 타임아웃 타이머 해제
      clearTimeout(timeoutId);

      // 2. 504 에러 등 서버 오류 시 텍스트 응답 안전 처리
      if (!response.ok) {
        const errorText = await response.text();
        let parsedMessage = errorText;
        try {
          const parsedJson = JSON.parse(errorText);
          parsedMessage = parsedJson.error || parsedJson.message || errorText;
        } catch {
          // Keep raw errorText if not JSON
        }
        throw new Error(
          `서버 응답 오류 (${response.status}): ${parsedMessage || "시간이 초과되었거나 서버에 문제가 발생했습니다."}`
        );
      }

      const data = await response.json();
      
      // 기존 응답 처리 로직 (data 활용 부분)
      if (data.report) {
        setReport(data.report);
      } else if (data.error) {
        setError(data.error);
      }
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        setError(
          "PDF 분석 시간이 3분을 초과하여 요청이 취소되었습니다. 용량을 줄이거나 다시 시도해 주세요."
        );
      } else {
        setError(err.message || "분석 중 오류가 발생했습니다.");
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyText = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error("복사 실패:", err);
      setError("텍스트를 클립보드에 복사하지 못했습니다.");
    }
  };

  const handleDownloadDocx = () => {
    if (!report) return;
    downloadReportAsDocx(report, studentName || "학생");
  };

  return (
    <div id="app-container" className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
      {/* Premium Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-md shadow-indigo-100">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                학생부 학종 심층 상담 리포트 분석기
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                AI 입학사정관 및 진로진학 교사 통합 컨설팅 엔진
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs bg-slate-100 text-slate-600 px-3 py-1.5 rounded-full font-mono border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            <span>AI ENGINE CONNECTED</span>
          </div>
        </div>
      </header>

      {/* Main Content View */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Upload and Inputs */}
          <section className="lg:col-span-5 space-y-6">
            {/* Guide Info Banner */}
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-5 space-y-3 shadow-sm">
              <h3 className="text-sm font-semibold text-indigo-900 flex items-center gap-2">
                <Info className="w-4 h-4 text-indigo-600 shrink-0" />
                학종 심층 상담 리포트 가이드
              </h3>
              <ul className="text-xs text-indigo-800 space-y-2 list-disc pl-4 leading-relaxed font-medium">
                <li>학교에서 발급받은 <strong>학생부 PDF 파일</strong>을 업로드해 주세요.</li>
                <li><strong>100% 원본 보존 규칙</strong>에 의거하여 자율·동아리·진로 및 교과 세특, 행특 전체 원문을 그대로 불러옵니다.</li>
                <li>AI가 입학사정관 시선에서 <strong>중요 탐구 주제, 수학·과학 개념, 주도적 역량</strong>을 찾아 정밀하게 <strong>볼드(**)</strong> 처리합니다.</li>
                <li>심화 분석을 위해 하단에 추가적인 참고 희망 사항을 입력하실 수 있습니다.</li>
              </ul>
            </div>

            {/* Upload Zone Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-800 tracking-tight flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" />
                학생부 PDF 파일 등록
              </h2>

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all ${
                  isDragging
                    ? "border-indigo-600 bg-indigo-50/50 scale-[0.99]"
                    : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50/50"
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="application/pdf"
                  className="hidden"
                />

                {!file ? (
                  <>
                    <div className="p-4 bg-slate-100 text-slate-600 rounded-full">
                      <UploadCloud className="w-8 h-8 text-indigo-600" />
                    </div>
                    <div className="text-center space-y-1">
                      <p className="text-sm font-semibold text-slate-700">
                        클릭하거나 PDF 파일을 드래그하여 업로드
                      </p>
                      <p className="text-xs text-slate-500">
                        지원 파일 형식: PDF 전용 (최대 50MB)
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-4 bg-emerald-50 text-emerald-600 rounded-full">
                      <CheckCircle className="w-8 h-8 text-emerald-600" />
                    </div>
                    <div className="text-center space-y-1 max-w-xs overflow-hidden">
                      <p className="text-sm font-semibold text-slate-800 truncate">
                        {file.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        파일 크기: {(file.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>
                  </>
                )}
              </div>

              {file && (
                <div className="flex items-center justify-between bg-slate-50 border border-slate-200 p-3 rounded-xl">
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    <span className="text-xs font-semibold text-slate-700">등록 완료</span>
                  </div>
                  <button
                    onClick={handleRemoveFile}
                    className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                    title="파일 삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Custom Directions Input */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <label htmlFor="custom-prompt" className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <ChevronRight className="w-4 h-4 text-indigo-600 shrink-0" />
                분석 시 추가 고려사항 (선택)
              </label>
              <textarea
                id="custom-prompt"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="예: '공학 및 컴퓨터공학과 융합 주제를 중점적으로 발굴해 주세요', '인공지능 의료 분야 진학을 희망하고 있습니다', '성적 상승 추세에 맞춘 경쟁력을 강조해 주세요'"
                rows={4}
                className="w-full text-xs p-3.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-slate-50/50 leading-relaxed"
              />
            </div>

            {/* Action Buttons */}
            <button
              onClick={handleAnalyze}
              disabled={!file || isAnalyzing}
              className={`w-full py-4 px-6 rounded-2xl font-semibold text-sm shadow-md transition-all flex items-center justify-center gap-2 ${
                !file || isAnalyzing
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none"
                  : "bg-indigo-600 hover:bg-indigo-700 text-white hover:shadow-indigo-200 hover:-translate-y-[1px]"
              }`}
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>분석 진행 중...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  <span>학종 심층 상담 리포트 생성 시작</span>
                </>
              )}
            </button>

            {/* Error Message Section */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-100 rounded-2xl p-4 flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-red-800">에러 발생</h4>
                  <p className="text-xs text-red-700 leading-relaxed font-medium">{error}</p>
                </div>
              </motion.div>
            )}
          </section>

          {/* Right Column: Report Viewer */}
          <section className="lg:col-span-7">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm min-h-[500px] flex flex-col overflow-hidden">
              {/* Header Bar */}
              <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-indigo-500"></div>
                  <span className="text-sm font-bold text-slate-800">분석 리포트 결과</span>
                </div>

                {report && (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center bg-white border border-slate-200 rounded-lg px-2 py-1 gap-1">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="학생 이름"
                        title="다운로드 파일명에 반영됩니다."
                        className="text-xs font-semibold w-16 bg-transparent border-none focus:outline-none focus:ring-0 p-0 text-slate-700 text-center"
                      />
                      <span className="text-[10px] text-slate-400 select-none">학생</span>
                    </div>

                    <button
                      onClick={handleCopyText}
                      className="p-2 hover:bg-slate-100 active:bg-slate-200 text-slate-600 rounded-lg border border-slate-200 bg-white transition-all flex items-center gap-1.5"
                      title="클립보드에 결과 복사"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span className="text-xs font-semibold">{copySuccess ? "복사됨!" : "텍스트 복사"}</span>
                    </button>

                    <button
                      onClick={handleDownloadDocx}
                      className="p-2 hover:bg-slate-100 active:bg-slate-200 text-indigo-600 hover:text-indigo-700 rounded-lg border border-indigo-200 bg-white shadow-sm transition-all flex items-center gap-1.5"
                      title="워드(.docx) 파일로 다운로드"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-600" />
                      <span className="text-xs font-semibold">워드 다운로드</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Dynamic Content Display */}
              <div className="p-8 flex-1 flex flex-col justify-center">
                <AnimatePresence mode="wait">
                  {/* Empty State */}
                  {!isAnalyzing && !report && (
                    <motion.div
                      key="empty-state"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-center py-16 space-y-4 max-w-sm mx-auto"
                    >
                      <div className="w-16 h-16 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                        <FileSpreadsheet className="w-8 h-8 text-indigo-400" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-bold text-slate-800">분석 대기 중</h3>
                        <p className="text-xs text-slate-500 leading-relaxed font-medium">
                          왼쪽 창에 고등학교 학생부 PDF 파일을 업로드하고 '리포트 생성' 버튼을 클릭해 주세요. 
                          입학사정관 기준의 심층 상담 리포트가 이곳에 깔끔하게 컴파일됩니다.
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {/* Multi-Step Loading State */}
                  {isAnalyzing && (
                    <motion.div
                      key="loading-state"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-center py-16 space-y-6 max-w-md mx-auto"
                    >
                      <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                        <div className="absolute inset-0 border-4 border-indigo-100 rounded-full"></div>
                        <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
                        <Sparkles className="w-6 h-6 text-indigo-600 animate-pulse" />
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <h3 className="text-sm font-bold text-slate-800">학생부 심화 AI 분석 진행 중</h3>
                          <p className="text-xs text-slate-400 font-mono">
                            PROCESSED BY GEMINI 3.5 FLASH
                          </p>
                        </div>

                        {/* Animated Step Tracker */}
                        <div className="bg-slate-50 border border-slate-200/60 p-4 rounded-xl shadow-inner min-h-[56px] flex items-center justify-center">
                          <motion.p
                            key={loadingStepIndex}
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            className="text-xs font-semibold text-slate-700 leading-normal"
                          >
                            {LOADING_STEPS[loadingStepIndex]}
                          </motion.p>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <motion.div
                            initial={{ width: "0%" }}
                            animate={{ width: "100%" }}
                            transition={{ duration: 25, ease: "easeInOut" }}
                            className="bg-indigo-600 h-full"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Complete Report Document */}
                  {report && (
                    <motion.article
                      key="report-document"
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-6"
                    >
                      {/* Paper Document Layout */}
                      <div className="bg-white border border-slate-150 p-6 sm:p-8 rounded-2xl shadow-sm leading-relaxed text-slate-800">
                        {/* Custom Bolding highlight style with absolute visual polish */}
                        <div className="markdown-body prose prose-slate max-w-none text-slate-800 leading-relaxed
                          [&>h1]:text-2xl [&>h1]:font-extrabold [&>h1]:text-slate-900 [&>h1]:mt-8 [&>h1]:mb-4 [&>h1]:border-b [&>h1]:border-slate-200 [&>h1]:pb-2
                          [&>h2]:text-xl [&>h2]:font-bold [&>h2]:text-slate-900 [&>h2]:mt-6 [&>h2]:mb-3 [&>h2]:border-b [&>h2]:border-slate-100 [&>h2]:pb-1.5 [&>h2]:flex [&>h2]:items-center [&>h2]:gap-1.5
                          [&>h3]:text-base [&>h3]:font-bold [&>h3]:text-indigo-700 [&>h3]:mt-4 [&>h3]:mb-2 [&>h3]:bg-indigo-50 [&>h3]:px-3 [&>h3]:py-1 [&>h3]:rounded-lg [&>h3]:inline-block
                          [&>p]:mb-4 [&>p]:leading-relaxed [&>p]:text-sm
                          [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-4 [&>ul]:space-y-1.5 [&>ul]:text-sm
                          [&>ol]:list-decimal [&>ol]:pl-5 [&>ol]:mb-4 [&>ol]:space-y-1.5 [&>ol]:text-sm
                          [&>li]:mb-1 [&>li]:leading-relaxed
                          [&>hr]:my-6 [&>hr]:border-slate-200
                          [&_strong]:text-slate-950 [&_strong]:bg-yellow-50 [&_strong]:px-1.5 [&_strong]:py-0.5 [&_strong]:rounded [&_strong]:font-bold [&_strong]:border-b [&_strong]:border-yellow-200"
                        >
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{report}</ReactMarkdown>
                        </div>
                      </div>
                    </motion.article>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </section>

        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 mt-16 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-2">
          <p className="text-xs text-slate-500 font-medium">
            © 2026 학생부 학종 심층 상담 리포트 분석기. All rights reserved.
          </p>
          <p className="text-[10px] text-slate-400 font-medium">
            본 시스템은 업로드된 고등학교 학교생활기록부 PDF 데이터를 암호화하여 즉시 메모리상에서 분석 후 완전 소멸시키며, 서버에 별도로 보존하지 않습니다.
          </p>
        </div>
      </footer>
    </div>
  );
}
