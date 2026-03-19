type ChatMessage = {
	role: "user" | "assistant";
	content: string;
};

type SentenceChatPanelProps = {
	explanation: string | null;
	chatMessages: ChatMessage[];
	chatMessageHtml: string[];
	chatInput: string;
	onChatInputChange: (value: string) => void;
	onChatSubmit: () => void;
	chatLoading: boolean;
	chatError: string;
};

const SentenceChatPanel = ({
	explanation,
	chatMessages,
	chatMessageHtml,
	chatInput,
	onChatInputChange,
	onChatSubmit,
	chatLoading,
	chatError,
}: SentenceChatPanelProps) => {
	if (!explanation) {
		return null;
	}

	return (
		<div className="fixed inset-0 z-40 overflow-y-auto bg-white px-5 pb-6 pt-24 md:static md:z-auto md:w-full md:rounded-3xl md:border md:border-(--blue)/20 md:p-5 md:shadow-sm">
			<div className="flex h-full flex-col">
				<p className="text-xs font-semibold text-(--muted)">Explication</p>
				<div className="mt-4 flex flex-1 flex-col gap-3 overflow-y-auto">
					{chatMessages.length > 0 ? (
						<div className="flex flex-1 flex-col gap-2 rounded-2xl p-3 text-sm">
							{chatMessages.map((message, index) => (
								<div
									key={`${message.role}-${index}`}
									className={`rounded-2xl px-3 py-2 text-sm ${
										message.role === "user"
											? "bg-(--blue)/10 text-(--ink) self-end max-w-[80%]"
											: "bg-slate-50 text-(--ink) self-start max-w-full"
									}`}
								>
									{message.role === "assistant" ? (
										<div className="markdown" dangerouslySetInnerHTML={{ __html: chatMessageHtml[index] }} />
									) : (
										message.content
									)}
								</div>
							))}
							{chatLoading ? (
								<div className="self-start rounded-2xl bg-slate-50 px-3 py-2 text-sm text-(--muted)">
									<span className="typing-dots" aria-label="L'IA reflechit">
										<span />
										<span />
										<span />
									</span>
								</div>
							) : null}
						</div>
					) : null}
				</div>
				<div className="mt-4">
					<p className="text-xs font-semibold text-(--muted)">Poser une question de suivi</p>
					<div className="mt-2 flex flex-col gap-2">
						<input
							className="w-full rounded-2xl border border-(--blue)/20 bg-white px-4 py-3 text-sm font-semibold text-(--ink) shadow-inner outline-none"
							placeholder="Pose ta question"
							value={chatInput}
							onChange={(event) => onChatInputChange(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === "Enter") {
									onChatSubmit();
								}
							}}
							disabled={chatLoading}
						/>
						<button
							className="w-full rounded-2xl bg-(--blue) px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
							onClick={onChatSubmit}
							disabled={chatLoading || chatInput.trim().length === 0}
						>
							{chatLoading ? "Envoi..." : "Envoyer"}
						</button>
					</div>
					{chatError ? <p className="mt-2 text-sm text-(--pink)">{chatError}</p> : null}
				</div>
			</div>
		</div>
	);
};

export default SentenceChatPanel;
