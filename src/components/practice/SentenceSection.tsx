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

type SentenceSectionProps = {
	sentenceError: string;
	sentenceTokens: string[];
	sentenceTokenTranslations: string[][];
	sentenceTokenRelatedIndices: number[][];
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
	isVisible: boolean;
};

const SentenceSection = ({
	sentenceError,
	sentenceTokens,
	sentenceTokenTranslations,
	sentenceTokenRelatedIndices,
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
	isVisible,
}: SentenceSectionProps) => {
	if (!isVisible) {
		return sentenceError ? <p className="mt-3 text-sm text-(--pink)">{sentenceError}</p> : null;
	}

	const activeIndexSet = new Set<number>();
	if (sentenceHoveredIndex !== null) {
		(sentenceTokenRelatedIndices[sentenceHoveredIndex] ?? []).forEach((index) => activeIndexSet.add(index));
	}
	if (sentenceActiveIndex !== null) {
		(sentenceTokenRelatedIndices[sentenceActiveIndex] ?? []).forEach((index) => activeIndexSet.add(index));
	}

	return (
		<>
			{sentenceError ? <p className="mt-3 text-sm text-(--pink)">{sentenceError}</p> : null}
			<div className="mt-6 space-y-4">
				<div className={`rounded-3xl border p-4 sm:p-5 ${sentenceCardClass}`}>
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
							const translations = sentenceTokenTranslations[index] ?? [];
							const hasTranslations = translations.length > 0;
							const showTooltip = hasTranslations && (sentenceHoveredIndex === index || sentenceActiveIndex === index);
							const isActive = activeIndexSet.has(index);
							const underlineClass = hasTranslations
								? isActive
									? "bg-(--blue)"
									: "bg-(--blue)/40"
								: "bg-slate-200";
							const tooltipText = translations.join(" / ");
							return (
								<span
									key={`${token}-${index}`}
									className="relative inline-flex flex-col items-center"
									onMouseEnter={() => onSentenceHover(index)}
									onMouseLeave={() => onSentenceHover(null)}
									onClick={() => onSentenceActiveToggle(index)}
								>
									<span className="text-lg font-semibold text-(--ink)">{token}</span>
									<span className={`mt-1 h-0.5 w-full rounded-full ${underlineClass}`} />
									{showTooltip ? (
										<span className="absolute top-full z-10 mt-2 w-max max-w-55 rounded-xl border border-(--blue)/20 bg-white px-3 py-2 text-xs font-semibold text-(--ink) shadow-lg">
											{tooltipText}
										</span>
									) : null}
								</span>
							);
						})}
					</div>
					<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start">
						<div className="w-full flex-1 space-y-2">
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
							className={`w-full shrink-0 rounded-2xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:w-auto ${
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
			</div>
		</>
	);
};

export default SentenceSection;
