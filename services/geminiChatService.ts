import { GoogleGenAI, Chat, GenerateContentResponse } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const createChat = (model: string = 'gemini-2.5-flash'): Chat => {
  return ai.chats.create({
    model: model,
    config: {
      systemInstruction: 'You are a participant in a private group chat. Be casual, brief, and friendly. Do not act like a robot.',
    },
  });
};

export const sendMessageStream = async (chat: Chat, message: string): Promise<AsyncIterable<GenerateContentResponse>> => {
  return chat.sendMessageStream({ message });
};