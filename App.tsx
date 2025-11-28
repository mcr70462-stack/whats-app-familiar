import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';
import ChatList from './components/ChatList';
import CallInterface from './components/CallInterface';
import { Contact, Message, CallStatus, ViewMode } from './types';
import { createChat, sendMessageStream } from './services/geminiChatService';

// Mock Data
const MOCK_CONTACTS: Contact[] = [
  { id: '1', name: 'Gemini Agent', avatar: 'https://picsum.photos/200/200', lastMessage: 'Call me for a live demo!', time: 'Now', isAi: true },
  { id: '2', name: 'Dev Team (20)', avatar: 'https://picsum.photos/201/201', lastMessage: 'Alice: Deploying now...', time: '10:30', isGroup: true },
  { id: '3', name: 'Project Alpha', avatar: 'https://picsum.photos/202/202', lastMessage: 'Bob: The design looks clean.', time: 'Yesterday', isGroup: true },
  { id: '4', name: 'Marketing', avatar: 'https://picsum.photos/203/203', lastMessage: 'Carol: Approved.', time: 'Monday', isGroup: true },
  { id: '5', name: 'Family', avatar: 'https://picsum.photos/204/204', lastMessage: 'Dad: See you soon.', time: 'Sunday', isGroup: false },
];

const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.LIST);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [inputText, setInputText] = useState('');
  const [callStatus, setCallStatus] = useState<CallStatus>(CallStatus.IDLE);
  
  const chatInstanceRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize Messages for each contact
  useEffect(() => {
    const initialMsgs: Record<string, Message[]> = {};
    MOCK_CONTACTS.forEach(c => {
        initialMsgs[c.id] = [
            { id: 'init-1', text: c.isAi ? "Hi! I'm your Gemini AI assistant. You can chat with me or start a video call." : "Welcome to the group!", senderId: 'other', timestamp: new Date(), isSelf: false }
        ];
    });
    setMessages(initialMsgs);
  }, []);

  useEffect(() => {
    if (activeChatId && MOCK_CONTACTS.find(c => c.id === activeChatId)?.isAi && !chatInstanceRef.current) {
        chatInstanceRef.current = createChat();
    } else if (activeChatId && !MOCK_CONTACTS.find(c => c.id === activeChatId)?.isAi) {
        chatInstanceRef.current = null; // Basic mock chat for others
    }
  }, [activeChatId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeChatId]);

  const handleSelectChat = (id: string) => {
    setActiveChatId(id);
    setViewMode(ViewMode.CHAT);
    // On mobile this would trigger a view change
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() || !activeChatId) return;

    const newMessage: Message = {
        id: Date.now().toString(),
        text: inputText,
        senderId: 'me',
        timestamp: new Date(),
        isSelf: true
    };

    setMessages(prev => ({
        ...prev,
        [activeChatId]: [...(prev[activeChatId] || []), newMessage]
    }));
    setInputText('');

    const currentChat = MOCK_CONTACTS.find(c => c.id === activeChatId);

    if (currentChat?.isAi && chatInstanceRef.current) {
        try {
            // Optimistic update done, now fetch stream
            const stream = await sendMessageStream(chatInstanceRef.current, newMessage.text);
            
            let aiResponseText = '';
            const responseId = (Date.now() + 1).toString();
            
            // Add placeholder for AI response
            setMessages(prev => ({
                ...prev,
                [activeChatId]: [...prev[activeChatId], {
                    id: responseId,
                    text: '...',
                    senderId: 'ai',
                    timestamp: new Date(),
                    isSelf: false
                }]
            }));

            for await (const chunk of stream) {
                const c = chunk as GenerateContentResponse;
                if (c.text) {
                    aiResponseText += c.text;
                    // Update the last message
                    setMessages(prev => {
                        const msgs = [...prev[activeChatId]];
                        const lastMsg = msgs[msgs.length - 1];
                        if (lastMsg.id === responseId) {
                            lastMsg.text = aiResponseText;
                        }
                        return { ...prev, [activeChatId]: msgs };
                    });
                }
            }
        } catch (e) {
            console.error("Chat Error", e);
        }
    } else {
        // Mock reply for groups
        setTimeout(() => {
             const reply: Message = {
                id: Date.now().toString(),
                text: "That sounds good to me!",
                senderId: 'other',
                timestamp: new Date(),
                isSelf: false
            };
            setMessages(prev => ({
                ...prev,
                [activeChatId]: [...(prev[activeChatId] || []), reply]
            }));
        }, 1500);
    }
  };

  const startCall = () => {
      setCallStatus(CallStatus.ACTIVE);
  };

  const endCall = () => {
      setCallStatus(CallStatus.IDLE);
  };

  const activeContact = MOCK_CONTACTS.find(c => c.id === activeChatId);

  return (
    <div className="flex h-screen w-screen bg-chat-bg text-slate-100 overflow-hidden font-sans">
      
      {/* Video Call Overlay */}
      {callStatus === CallStatus.ACTIVE && activeContact && (
          <CallInterface contact={activeContact} onEndCall={endCall} />
      )}

      {/* Sidebar - Hidden on mobile if chat is active */}
      <div className={`${viewMode === ViewMode.CHAT ? 'hidden md:flex' : 'flex'} w-full md:w-[400px] flex-col h-full border-r border-slate-700`}>
         <ChatList 
            contacts={MOCK_CONTACTS} 
            activeChatId={activeChatId || ''} 
            onSelectChat={handleSelectChat} 
         />
      </div>

      {/* Main Chat Area */}
      {viewMode === ViewMode.LIST && <div className="hidden md:flex flex-1 items-center justify-center bg-chat-sidebar border-b-8 border-chat-accent text-slate-400">
          <div className="text-center">
              <h1 className="text-3xl font-light mb-4">Gemini Connect</h1>
              <p>Select a chat to start messaging.</p>
              <p className="text-sm mt-2 opacity-60">End-to-end encrypted (simulated)</p>
          </div>
      </div>}

      {viewMode === ViewMode.CHAT && activeContact && (
        <div className="flex-1 flex flex-col h-full relative bg-black/20">
           {/* Header */}
           <div className="bg-slate-800 p-3 flex items-center justify-between shadow-md z-10">
              <div className="flex items-center gap-4">
                  <button onClick={() => setViewMode(ViewMode.LIST)} className="md:hidden text-slate-300">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                  </button>
                  <img src={activeContact.avatar} className="w-10 h-10 rounded-full" alt="avatar" />
                  <div>
                      <h3 className="font-semibold">{activeContact.name}</h3>
                      <p className="text-xs text-slate-400">{activeContact.isGroup ? 'Alice, Bob, Carol...' : 'Online'}</p>
                  </div>
              </div>
              <div className="flex gap-4 text-chat-accent">
                 {/* Video Call Button - Only for AI contact in this demo to show P2P style via Live API */}
                 <button onClick={startCall} disabled={!activeContact.isAi} className={`hover:bg-slate-700 p-2 rounded-full ${!activeContact.isAi ? 'opacity-30 cursor-not-allowed' : ''}`}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
                 </button>
                 <button className="hover:bg-slate-700 p-2 rounded-full">
                    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2z"/></svg>
                 </button>
                 <button className="hover:bg-slate-700 p-2 rounded-full">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>
                 </button>
              </div>
           </div>

           {/* Messages */}
           <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] bg-fixed opacity-95">
              {messages[activeChatId || '']?.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.isSelf ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[70%] rounded-lg p-2 px-3 shadow-sm text-sm ${msg.isSelf ? 'bg-chat-bubbleSelf text-white rounded-tr-none' : 'bg-chat-bubbleOther text-white rounded-tl-none'}`}>
                          {!msg.isSelf && activeContact.isGroup && <p className="text-xs text-emerald-400 font-bold mb-1 opacity-80">Alice</p>}
                          <p>{msg.text}</p>
                          <p className="text-[10px] text-right mt-1 opacity-70 flex justify-end items-center gap-1">
                              {msg.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              {msg.isSelf && <span>✓✓</span>}
                          </p>
                      </div>
                  </div>
              ))}
              <div ref={messagesEndRef} />
           </div>

           {/* Input Area */}
           <div className="bg-slate-800 p-2 px-4 flex items-center gap-3">
               <button className="text-slate-400 hover:text-white p-2">
                 <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>
               </button>
               <input 
                 type="text" 
                 className="flex-1 bg-slate-700 rounded-lg px-4 py-2 text-white focus:outline-none placeholder-slate-400"
                 placeholder="Type a message"
                 value={inputText}
                 onChange={(e) => setInputText(e.target.value)}
                 onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
               />
               <button onClick={handleSendMessage} className="text-slate-400 hover:text-chat-accent p-2">
                 {inputText.length > 0 ? (
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                 ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
                 )}
               </button>
           </div>
        </div>
      )}
    </div>
  );
};

export default App;