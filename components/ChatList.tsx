import React from 'react';
import { Contact } from '../types';

interface ChatListProps {
  contacts: Contact[];
  activeChatId: string;
  onSelectChat: (id: string) => void;
  className?: string;
}

const ChatList: React.FC<ChatListProps> = ({ contacts, activeChatId, onSelectChat, className }) => {
  return (
    <div className={`bg-chat-sidebar flex flex-col h-full border-r border-slate-700 ${className}`}>
      <div className="p-4 bg-slate-800 flex items-center justify-between border-b border-slate-700">
        <div className="flex items-center gap-3">
            <img src="https://picsum.photos/40/40" alt="Me" className="w-10 h-10 rounded-full" />
            <h2 className="font-semibold text-slate-200">My Status</h2>
        </div>
        <div className="flex gap-4 text-slate-400">
            <button className="hover:text-white"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></button>
            <button className="hover:text-white"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></button>
            <button className="hover:text-white"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg></button>
        </div>
      </div>
      
      <div className="p-2">
         <div className="relative">
            <input type="text" placeholder="Search or start new chat" className="w-full bg-slate-800 text-sm text-slate-300 rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:ring-1 focus:ring-chat-accent" />
            <span className="absolute left-3 top-2.5 text-slate-500">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </span>
         </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        {contacts.map((contact) => (
          <div
            key={contact.id}
            onClick={() => onSelectChat(contact.id)}
            className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-slate-700 transition-colors ${
              activeChatId === contact.id ? 'bg-slate-700' : ''
            }`}
          >
            <img src={contact.avatar} alt={contact.name} className="w-12 h-12 rounded-full object-cover" />
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-baseline">
                <h3 className="font-medium text-slate-100 truncate">{contact.name}</h3>
                <span className="text-xs text-slate-400">{contact.time}</span>
              </div>
              <p className="text-sm text-slate-400 truncate">{contact.lastMessage}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ChatList;