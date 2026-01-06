import { GoogleGenAI, Type } from "@google/genai";

export const generateMeetingSummary = async (transcript: string[], screenshots: string[]) => {
  // Use process.env.API_KEY directly when initializing the client as per guidelines
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `
    Analyze the following meeting transcript and screenshots. 
    Create a comprehensive summary including:
    1. A concise overview of the conversation.
    2. A list of action items (tasks assigned).
    3. Any blocking points or challenges identified.
    4. Key ideas or innovations discussed.

    Return the result in JSON format.
    
    Transcript:
    ${transcript.join('\n')}
  `;

  // We use images and text to get the best summary
  const parts: any[] = [{ text: prompt }];
  
  // Add a couple of key screenshots for visual context if available
  screenshots.slice(0, 3).forEach(img => {
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: img.split(',')[1]
      }
    });
  });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            blockers: { type: Type.ARRAY, items: { type: Type.STRING } },
            ideas: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ["summary", "actions", "blockers", "ideas"]
        }
      }
    });

    // Directly access the .text property of GenerateContentResponse
    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Error generating summary:", error);
    return {
      summary: "Error generating summary.",
      actions: [],
      blockers: [],
      ideas: []
    };
  }
};