import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createPcmBlob, decode, decodeAudioData, blobToBase64 } from './audioUtils';

// Constants
const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const BUFFER_SIZE = 4096;
const JPEG_QUALITY = 0.5;
const FRAME_RATE = 10; // Frames per second for video

export class GeminiLiveService {
  private ai: GoogleGenAI;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private inputNode: GainNode | null = null;
  private outputNode: GainNode | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private nextStartTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private sessionPromise: Promise<any> | null = null;
  private frameInterval: number | null = null;
  private modelId = 'gemini-2.5-flash-native-audio-preview-09-2025';

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  async connect(
    onMessage: (text: string | null) => void,
    onStatusChange: (active: boolean) => void,
    videoElement?: HTMLVideoElement
  ) {
    try {
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: INPUT_SAMPLE_RATE,
      });
      this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: OUTPUT_SAMPLE_RATE,
      });

      this.inputNode = this.inputAudioContext.createGain();
      this.outputNode = this.outputAudioContext.createGain();
      this.outputNode.connect(this.outputAudioContext.destination);

      // Get Microphone Stream
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      onStatusChange(true);

      this.sessionPromise = this.ai.live.connect({
        model: this.modelId,
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Connected');
            this.startAudioStreaming();
            if (videoElement) {
              this.startVideoStreaming(videoElement);
            }
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Audio
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && this.outputAudioContext && this.outputNode) {
              this.playAudioChunk(base64Audio);
            }

            // Handle Text Transcription (if available/configured)
            // Note: Currently just checking turn completion or other signals if needed
            const interrupted = message.serverContent?.interrupted;
            if (interrupted) {
              this.stopAllAudioSources();
            }
          },
          onclose: () => {
            console.log('Gemini Live Closed');
            this.disconnect();
            onStatusChange(false);
          },
          onerror: (err) => {
            console.error('Gemini Live Error', err);
            this.disconnect();
            onStatusChange(false);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: "You are a helpful, casual friend in a group chat. Keep responses concise and conversational. We are in a video call.",
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } }
          }
        }
      });

    } catch (error) {
      console.error("Failed to connect:", error);
      onStatusChange(false);
      throw error;
    }
  }

  private startAudioStreaming() {
    if (!this.inputAudioContext || !this.stream || !this.sessionPromise) return;

    const source = this.inputAudioContext.createMediaStreamSource(this.stream);
    this.processor = this.inputAudioContext.createScriptProcessor(BUFFER_SIZE, 1, 1);

    this.processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createPcmBlob(inputData);
      
      this.sessionPromise?.then((session) => {
        session.sendRealtimeInput({ media: pcmBlob });
      });
    };

    source.connect(this.processor);
    this.processor.connect(this.inputAudioContext.destination);
  }

  private startVideoStreaming(videoEl: HTMLVideoElement) {
    if (!this.sessionPromise) return;
    
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    this.frameInterval = window.setInterval(() => {
        if (!ctx || videoEl.paused || videoEl.ended) return;

        canvas.width = 640; // Scale down for performance
        canvas.height = 360; // 16:9
        ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
        
        canvas.toBlob(async (blob) => {
            if (blob) {
                const base64 = await blobToBase64(blob);
                this.sessionPromise?.then(session => {
                    session.sendRealtimeInput({
                        media: {
                            mimeType: 'image/jpeg',
                            data: base64
                        }
                    });
                });
            }
        }, 'image/jpeg', JPEG_QUALITY);

    }, 1000 / FRAME_RATE);
  }

  private async playAudioChunk(base64: string) {
    if (!this.outputAudioContext || !this.outputNode) return;

    this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);

    const audioBuffer = await decodeAudioData(
      decode(base64),
      this.outputAudioContext,
      OUTPUT_SAMPLE_RATE,
      1
    );

    const source = this.outputAudioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.outputNode);
    
    source.addEventListener('ended', () => {
      this.sources.delete(source);
    });

    source.start(this.nextStartTime);
    this.nextStartTime += audioBuffer.duration;
    this.sources.add(source);
  }

  private stopAllAudioSources() {
    for (const source of this.sources.values()) {
      source.stop();
      this.sources.delete(source);
    }
    this.nextStartTime = this.outputAudioContext?.currentTime || 0;
  }

  disconnect() {
    if (this.frameInterval) {
        clearInterval(this.frameInterval);
        this.frameInterval = null;
    }
    this.stopAllAudioSources();
    this.processor?.disconnect();
    this.stream?.getTracks().forEach(t => t.stop());
    this.inputAudioContext?.close();
    this.outputAudioContext?.close();
    
    // session close logic if exposed by SDK, currently handling via context cleanup
    this.sessionPromise = null;
    this.inputAudioContext = null;
    this.outputAudioContext = null;
  }
}

export const geminiLive = new GeminiLiveService();