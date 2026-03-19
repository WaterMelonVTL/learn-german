import { createContext, useContext } from "react";

type ChatLayoutContextValue = {
	isChatOpen: boolean;
	setChatOpen: (value: boolean) => void;
	toggleChat: () => void;
};

const ChatLayoutContext = createContext<ChatLayoutContextValue | null>(null);

const useChatLayout = () => {
	const context = useContext(ChatLayoutContext);
	if (!context) {
		throw new Error("useChatLayout must be used within ChatLayoutContext.Provider");
	}
	return context;
};

export { ChatLayoutContext, useChatLayout };
