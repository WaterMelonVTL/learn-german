import { CheckCircle2, XCircle } from "lucide-react";

type SentenceFeedback = {
	status: "idle" | "correct" | "typo" | "wrong";
	closest?: string;
};

type SentenceMeta = {
	person: string;
	tense: string;
	form: string;
};

type ChatMessage = {
	role: "user" | "assistant";
	content: string;
};

type SentenceSectionProps = {
	sentenceError: string;
	sentenceTokens: string[];
	sentenceWordMap: Map<string, string>;
	sentenceMeta: SentenceMeta | null;
	sentenceTranslations: string[];
	sentenceHoveredIndex: number | null;
	sentenceActiveIndex: number | null;
	onSentenceHover: (index: number | null) => void;
	onSentenceActiveToggle: (index: number) => void;
	sentenceAnswer: string;
	onSentenceAnswerChange: (value: string) => void;
	onSentenceSubmit: () => void;
	sentenceFeedback: SentenceFeedback;
	sentenceAnswerColor: string;
	sentenceCardClass: string;
	sentenceExplainLoading: boolean;
	onExplainSentence: () => void;
	sentenceExplainError: string;
	sentenceExplanation: string | null;
	chatMessages: ChatMessage[];
	chatMessageHtml: string[];
	chatInput: string;
	onChatInputChange: (value: string) => void;
	onChatSubmit: () => void;
	chatLoading: boolean;
	chatError: string;
	isVisible: boolean;
};

const SentenceSection = ({
	sentenceError,
	sentenceTokens,
	sentenceWordMap,
	sentenceMeta,
	sentenceTranslations,
	sentenceHoveredIndex,
	sentenceActiveIndex,
	onSentenceHover,
	onSentenceActiveToggle,
	sentenceAnswer,
	onSentenceAnswerChange,
	onSentenceSubmit,
	sentenceFeedback,
	sentenceAnswerColor,
	sentenceCardClass,
	sentenceExplainLoading,
	onExplainSentence,
	sentenceExplainError,
	sentenceExplanation,
	chatMessages,
	chatMessageHtml,
	chatInput,
	onChatInputChange,
	onChatSubmit,
	chatLoading,
	chatError,
	isVisible,
}: SentenceSectionProps) => {
	if (!isVisible) {
		return sentenceError ? <p className="mt-3 text-sm text-(--pink)">{sentenceError}</p> : null;
	}

	return (
		<>
			{sentenceError ? <p className="mt-3 text-sm text-(--pink)">{sentenceError}</p> : null}
			<div className="mt-6 space-y-4">
				<div className={`rounded-3xl border p-5 ${sentenceCardClass}`}>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<p className="text-xs font-semibold text-(--muted)">Phrase a traduire</p>
						{sentenceMeta ? (
							<span className="rounded-full bg-(--blue)/15 px-3 py-1 text-xs font-semibold text-(--blue-600)">
								{sentenceMeta.person} · {sentenceMeta.tense} · {sentenceMeta.form}
							</span>
						) : null}
					</div>
					<div className="mt-4 flex flex-wrap gap-3">
						{sentenceTokens.map((token, index) => {
							const key = token.toLowerCase().replace(/^[^\p{L}\p{N}]+/gu, "").replace(/[^\p{L}\p{N}]+$/gu, "");
							const translation = key ? sentenceWordMap.get(key) : undefined;
							const showTooltip = translation && (sentenceHoveredIndex === index || sentenceActiveIndex === index);
							return (
								<span
									key={`${token}-${index}`}
									className="relative inline-flex flex-col items-center"
									onMouseEnter={() => onSentenceHover(index)}
									onMouseLeave={() => onSentenceHover(null)}
									onClick={() => onSentenceActiveToggle(index)}
								>
									<span className="text-lg font-semibold text-(--ink)">{token}</span>
									<span className={`mt-1 h-0.5 w-full rounded-full ${translation ? "bg-(--blue)/40" : "bg-slate-200"}`} />
									{showTooltip ? (
										<span className="absolute top-full z-10 mt-2 w-max max-w-55 rounded-xl border border-(--blue)/20 bg-white px-3 py-2 text-xs font-semibold text-(--ink) shadow-lg">
											{translation}
										</span>
									) : null}
								</span>
							);
						})}
					</div>
					<div className="mt-4 flex items-start gap-3">
						<div className="flex-1 space-y-2">
							<div
								className={`flex w-full items-center gap-2 rounded-2xl border border-(--blue)/20 bg-white px-4 py-3 text-sm font-semibold shadow-inner ${sentenceAnswerColor}`}
							>
								{sentenceFeedback.status === "idle" ? null : sentenceFeedback.status === "correct" || sentenceFeedback.status === "typo" ? (
									<CheckCircle2 size={16} />
								) : (
									<XCircle size={16} />
								)}
								<input
									className={`w-full bg-transparent outline-none ${sentenceAnswerColor}`}
									placeholder="Ecris la traduction"
									value={sentenceAnswer}
									onChange={(event) => onSentenceAnswerChange(event.target.value)}
									onKeyDown={(event) => {
										if (event.key === "Enter") {
											onSentenceSubmit();
										}
									}}
									readOnly={sentenceFeedback.status !== "idle"}
								/>
							</div>
							{sentenceFeedback.status !== "idle" && sentenceFeedback.closest ? (
								<p className="pl-1 text-sm font-semibold text-(--muted)">
									Tu voulais dire : {sentenceFeedback.closest}
								</p>
							) : null}
							{sentenceFeedback.status !== "idle" && sentenceTranslations.length > 1 ? (
								<details className="pl-1 text-sm text-(--muted)">
									<summary className="cursor-pointer font-semibold text-(--blue-600)">Autres reponses acceptees</summary>
									<ul className="mt-2 list-disc pl-5 text-(--ink)">
										{sentenceTranslations
											.filter((item) => item !== sentenceFeedback.closest)
											.map((item) => (
												<li key={item}>{item}</li>
											))}
									</ul>
								</details>
							) : null}
						</div>
						<button
							className={`shrink-0 rounded-2xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 ${
								sentenceFeedback.status === "idle" ? "bg-(--green)" : "bg-(--blue)"
							}`}
							onClick={onSentenceSubmit}
							disabled={sentenceFeedback.status !== "idle" || sentenceAnswer.trim().length === 0}
						>
							Valider
						</button>
					</div>
					{sentenceFeedback.status === "wrong" ? (
						<div className="mt-3">
							<button
								className="rounded-2xl border border-(--blue)/20 bg-white px-4 py-2 text-sm font-semibold text-(--blue-600)"
								onClick={onExplainSentence}
								disabled={sentenceExplainLoading}
							>
								{sentenceExplainLoading ? "Analyse..." : "Expliquer mon erreur"}
							</button>
							{sentenceExplainError ? <p className="mt-2 text-sm text-(--pink)">{sentenceExplainError}</p> : null}
						</div>
					) : null}
				</div>
				{sentenceExplanation ? (
					<div className="rounded-3xl border border-(--blue)/20 bg-white p-5">
						<p className="text-xs font-semibold text-(--muted)">Explication</p>

						<div className="mt-4 space-y-3">
							{chatMessages.length > 0 ? (
								<div className="space-y-2 flex flex-col overflow-y-auto rounded-2xl p-3 text-sm">
									{chatMessages.map((message, index) => (
										<div
											key={`${message.role}-${index}`}
											className={`rounded-2xl px-3 py-2 text-sm ${
												message.role === "user"
													? "bg-(--blue)/10 text-(--ink) self-end max-w-[80%] "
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
								</div>
							) : null}
							<p className="text-xs font-semibold text-(--muted)">Poser une question de suivi</p>

							<div className="flex items-start gap-2">
								<input
									className="flex-1 rounded-2xl border border-(--blue)/20 bg-white px-4 py-3 text-sm font-semibold text-(--ink) shadow-inner outline-none"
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
									className="rounded-2xl bg-(--blue) px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
									onClick={onChatSubmit}
									disabled={chatLoading || chatInput.trim().length === 0}
								>
									{chatLoading ? "Envoi..." : "Envoyer"}
								</button>
							</div>
							{chatError ? <p className="text-sm text-(--pink)">{chatError}</p> : null}
						</div>
					</div>
				) : null}
			</div>
		</>
	);
};

export default SentenceSection;
