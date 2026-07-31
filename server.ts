import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Set up JSON body parser with a large limit (50MB) to handle base64 encoded PDF uploads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Healthy check route
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// PDF Analysis endpoint using Gemini 2.5/3.5
app.post("/api/analyze-pdf", async (req, res) => {
  const { pdfBase64, customPrompt } = req.body;

  if (!pdfBase64) {
    return res.status(400).json({ error: "PDF 파일 데이터가 누락되었습니다." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY 환경 변수가 설정되지 않았습니다. AI Studio 설정에서 API 키를 입력해 주세요.",
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const pdfPart = {
      inlineData: {
        data: pdfBase64,
        mimeType: "application/pdf",
      },
    };

    const promptText = `
너는 대한민국 최고의 고등학교 진로진학상담교사이자 대학 입학사정관이다. 업로드된 학생부 파일의 내용을 바탕으로, 학생부 종합전형(학종) 심층 상담을 위한 '학종 심층 상담 리포트'를 작성하라.

[핵심 작성 원칙]
1. [텍스트 원본 100% 보존]: 창의적 체험활동(자율, 동아리, 진로), 교과 세특, 행동특성 및 종합의견 항목은 절대 내용을 요약하거나 임의로 문장을 생략하지 말고, "선생님이 작성해주신 원문 그대로" 전체를 출력해야 한다.
2. [시각적 가독성 극대화]: 긴 원문 텍스트 중에서 입학사정관이 주목해야 할 [핵심 탐구 주제, 사용한 프로그래밍 언어/도구, 수학·과학적 개념, 주도적 역량 및 인성적 강점] 부위에만 정확하게 굵은 글씨(**)로 볼드 처리를 하라.
3. [정보 누락 방지]: 1학년부터 3학년까지 기록된 모든 학년의 데이터를 단 하나도 누락하지 말고 반영하라. 

[출력 양식]
# 📋 학종 심층 상담 리포트

## 1. 👤 학생 기본 정보
* (학생부에서 추출하거나 분석된 정보를 기반으로 작성해 주세요.)
- **성명**: [학생 성명]
- **학교 유형**: [일반고/자사고/특목고 등 분석/추정 결과]
- **이수 계열/성향**: [인문계열/자연계열/공학계열/의학계열 등]
- **주요 교과 내신 성적**: [분석된 내신 추이 및 특징 요약]

---

## 2. 📈 종합 학업 역량 분석
- **학업 성취도 평가**: [학년별 성적 상승/하락 추이 분석 및 교과 이수 현황에 대한 정성적 평가]
- **지적 호기심 및 탐구 의지**: [교과 수업이나 활동 중 나타난 자기주도적 학업 태도 분석]
- **심화 이수 과목 분석**: [고급 과목, 공동교육과정, 진로선택과정 등 학생의 도전적 과목 선택에 대한 분석]

---

## 3. 🎨 창의적 체험활동 분석 및 원문
*(아래의 각 항목은 요약이나 생략 없이, 원래 학생부에 작성된 선생님의 평가 문장 전체를 100% 그대로 출력해야 합니다. 대신, 핵심 탐구 주제나 주도적 역량이 돋보이는 부분에만 정확히 **굵은 글씨** 처리를 하여 시각적 가독성을 높여 주세요.)*

### 1) 자율활동
- **[1학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]
- **[2학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]
- **[3학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]

### 2) 동아리활동
- **[1학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]
- **[2학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]
- **[3학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]

### 3) 진로활동
- **[1학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]
- **[2학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]
- **[3학년]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]

---

## 4. 📚 교과 학습 발달 상황 및 세부능력 및 특기사항 (세특) 분석 및 원문
*(아래의 각 항목은 요약이나 생략 없이, 원래 학생부에 작성된 선생님의 평가 문장 전체를 100% 그대로 출력해야 합니다. 대신, 핵심 탐구 주제나 주도적 역량이 돋보이는 부분에만 정확히 **굵은 글씨** 처리를 하여 시각적 가독성을 높여 주세요.)*

- **[국어 교과군]**
  - [과목명 및 원문 100% 보존 및 중요 단어 볼드 처리]
- **[수학 교과군]**
  - [과목명 및 원문 100% 보존 및 중요 단어 볼드 처리]
- **[영어 교과군]**
  - [과목명 및 원문 100% 보존 및 중요 단어 볼드 처리]
- **[사회/과학/기술가정/정보 교과군]**
  - [과목명 및 원문 100% 보존 및 중요 단어 볼드 처리]
- **[기타 교과군 및 예체능]**
  - [과목명 및 원문 100% 보존 및 중요 단어 볼드 처리]

---

## 5. 🤝 행동특성 및 종합의견 분석 및 원문
*(아래의 각 항목은 요약이나 생략 없이, 원래 학생부에 작성된 선생님의 평가 문장 전체를 100% 그대로 출력해야 합니다. 대신, 핵심 탐구 주제나 주도적 역량이 돋보이는 부분에만 정확히 **굵은 글씨** 처리를 하여 시각적 가독성을 높여 주세요.)*

- **[1학년 행동특성 및 종합의견]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]
- **[2학년 행동특성 및 종합의견]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]
- **[3학년 행동특성 및 종합의견]**
  - [원문 100% 보존 및 중요 단어 볼드 처리]

---

## 6. 🎯 학종 역량 기반 추천 학과 3선
* (학생의 강점, 세특의 탐구 주제 및 이수 과목을 종합하여 학생에게 가장 적합한 추천 대학 학과 3가지를 선정하고 정밀한 추천 근거를 작성해 주세요.)

### 1) [추천 학과 1]
- **추천 이유**: [해당 학과를 추천하는 종합적인 이유]
- **학생부 연계 핵심 역량**: [학생부의 어떤 탐구 주제나 강점이 이 학과와 직결되는지 구체적 기술]

### 2) [추천 학과 2]
- **추천 이유**: [해당 학과를 추천하는 종합적인 이유]
- **학생부 연계 핵심 역량**: [학생부의 어떤 탐구 주제나 강점이 이 학과와 직결되는지 구체적 기술]

### 3) [추천 학과 3]
- **추천 이유**: [해당 학과를 추천하는 종합적인 이유]
- **학생부 연계 핵심 역량**: [학생부의 어떤 탐구 주제나 강점이 이 학과와 직결되는지 구체적 기술]

---

## 7. 💡 학종 핵심 경쟁력 진단 (SWOT 분석)
- **💪 강점 (Strength)**: [학생부 기록상 전공적합성이나 학업 역량면에서 가장 독보적인 경쟁력]
- **⚠️ 약점 (Weakness)**: [교과 성적 추이나 탐구 활동의 깊이, 이수 과목 구성에서 드러나는 아쉬운 점]
- **✨ 기회 (Opportunity)**: [대학 선발 경향, 특정 학과 인재상과의 높은 부합도 등 지원 시 긍정적 요소]
- **🔥 위협 (Threat)**: [경쟁자 대비 부족할 수 있는 활동의 범용성이나 성적 변동성 등 리스크 요인]

---

## 8. 🚀 향후 학생부 보완 및 면접 대비 전략
- **🔎 서류 기반 예상 면접 질문 3가지 & 답변 방향 가이드**:
  1. **질문 1**: [학생부 원문 중 구체적인 심화 탐구 활동이나 도구 사용 경험에 근거한 날카로운 면접 질문]
     - *답변 가이드*: [이 질문에 대응하기 위해 강조해야 할 학업적 주도성과 배운 점 기술]
  2. **질문 2**: [또 다른 탐구 주제나 동아리 활동에 기반한 면접 질문]
     - *답변 가이드*: [답변 시 포함해야 할 탐구 과정 및 논리적 전개 방향 안내]
  3. **질문 3**: [인성, 협업 경험 또는 독서/세특에 기반한 면접 질문]
     - *답변 가이드*: [협업 태도 및 문제 해결 능력을 돋보이게 하는 답변 팁 제공]
- **📝 서류 보완 방안 및 최종 조언**: [현재 상황에서 추가적인 보고서 작성, 독서 연계, 또는 남은 학기(있을 경우) 세특 보완을 위한 맞춤형 원포인트 조언]

---

추가적인 참고 요구사항이 있다면 함께 반영해 주세요:
${customPrompt || "없음"}
`;

    let responseText = "";
    let lastError: any = null;

    // Try standard available models with fallback to prevent model deprecation errors
    const candidateModels = ["gemini-2.5-flash", "gemini-3.6-flash", "gemini-2.0-flash"];

    for (const modelName of candidateModels) {
      try {
        const res = await ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [pdfPart, { text: promptText }],
          },
        });
        if (res && res.text) {
          responseText = res.text;
          break;
        }
      } catch (err: any) {
        console.warn(`[Gemini API] 모델 '${modelName}' 호출 실패, 다음 모델로 시도 중:`, err?.message || err);
        lastError = err;
      }
    }

    if (!responseText) {
      throw lastError || new Error("Gemini API에서 응답을 생성하지 못했습니다.");
    }

    res.json({ report: responseText });
  } catch (error: any) {
    console.error("AI 분석 중 에러 발생:", error);
    res.status(500).json({
      error: `학생부 분석 중 오류가 발생했습니다: ${error.message || error}`,
    });
  }
});

// Serve assets and static index.html in production, setup Vite in development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
