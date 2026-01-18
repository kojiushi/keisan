
import { GoogleGenAI } from "@google/genai";
import { Cattle, DGResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getGrowthAnalysis = async (cattle: Cattle, dgResult: DGResult): Promise<string> => {
  const prompt = `
    以下の牛の成長データに基づき、プロの畜産アドバイザーとして簡潔な分析とアドバイス（150文字程度）を提供してください。
    
    牛の情報:
    - 個体識別番号/名前: ${cattle.tagId} / ${cattle.name}
    - 性別: ${cattle.sex}
    - 種類: ${cattle.breed}
    - 直近のデイリーゲイン(DG): ${dgResult.currentDG.toFixed(2)} kg/日
    - 目標DG: ${cattle.targetDG} kg/日
    - 今回の測定期間: ${dgResult.periodDays} 日間
    - 期間中の増体量: ${dgResult.weightGain.toFixed(1)} kg

    回答は日本語で、箇条書きを使わずに親しみやすくプロフェッショナルなトーンでお願いします。
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "分析データを生成できませんでした。";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "AIによる分析は現在利用できません。";
  }
};
