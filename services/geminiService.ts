import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult } from "../types";

const SYSTEM_INSTRUCTION = `
You are a professional Japanese moving estimator. 
Analyze the provided images of a room. 
Identify furniture, appliances, and general clutter.
Estimate the number of standard moving boxes (cardboard, size 120-140) needed for smaller items like clothes, books, and dishware.
Provide a realistic buyback price (in JPY) for items that look like they could be sold (electronics, good condition furniture). If an item has no resale value, set price to 0.
Estimate the volume in cubic meters for moving cost calculations.
`;

export const analyzeRoomImages = async (base64Images: string[]): Promise<AnalysisResult> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing.");
  }

  const ai = new GoogleGenAI({ apiKey });

  // Prepare parts
  const parts: any[] = base64Images.map(img => ({
    inlineData: {
      mimeType: "image/jpeg", // Assuming JPEG for simplicity
      data: img.split(',')[1] // Remove data:image/jpeg;base64, prefix
    }
  }));

  parts.push({
    text: "List all moving items visible. Estimate box count for small items."
  });

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: {
      role: "user",
      parts: parts
    },
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: "Item name in Japanese" },
                quantity: { type: Type.NUMBER },
                category: { type: Type.STRING, enum: ["furniture", "appliance", "boxable", "other"] },
                estimatedBuybackPrice: { type: Type.NUMBER, description: "Conservative resale value in JPY" },
                volumeM3: { type: Type.NUMBER, description: "Estimated volume in cubic meters" }
              },
              required: ["name", "quantity", "category", "estimatedBuybackPrice", "volumeM3"]
            }
          },
          estimatedBoxCount: { type: Type.NUMBER, description: "Number of cardboard boxes needed" }
        },
        required: ["items", "estimatedBoxCount"]
      }
    }
  });

  if (!response.text) {
    throw new Error("No response from AI");
  }

  const rawData = JSON.parse(response.text);
  
  // Add client-side IDs and default junk state
  const items = rawData.items.map((item: any, index: number) => ({
    ...item,
    id: `item-${index}-${Date.now()}`,
    isJunk: false
  }));

  return {
    items,
    estimatedBoxCount: rawData.estimatedBoxCount || 0
  };
};