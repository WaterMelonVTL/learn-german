import { HelpCircle, Info, Star, Tags, TextCursorInput } from "lucide-react";

type MetadataEntry = {
	key: string;
	label: string;
	value: string;
};

type WordCardProps = {
	prompt: string;
	beforeAnswer: boolean;
	isNewWord: boolean;
	cardFeedbackClass: string;
	pronoun: string | null;
	pronounBadgeClass: string;
	displayPrimaryWord: string;
	displaySecondaryWord: string;
	primaryWordIsGerman: boolean;
	secondaryWordIsGerman: boolean;
	hintTypeTagsUsed: boolean;
	hintLettersUsed: boolean;
	onHintTypeTags: () => void;
	onHintLetters: () => void;
	category?: string | null;
	tags: string[];
	hintPattern: string;
	metadataEntries: MetadataEntry[];
	showMoreInfo: boolean;
	onToggleMoreInfo: () => void;
	tagKeyPrefix: string;
};

const WordCard = ({
	prompt,
	beforeAnswer,
	isNewWord,
	cardFeedbackClass,
	pronoun,
	pronounBadgeClass,
	displayPrimaryWord,
	displaySecondaryWord,
	primaryWordIsGerman,
	secondaryWordIsGerman,
	hintTypeTagsUsed,
	hintLettersUsed,
	onHintTypeTags,
	onHintLetters,
	category,
	tags,
	hintPattern,
	metadataEntries,
	showMoreInfo,
	onToggleMoreInfo,
	tagKeyPrefix,
}: WordCardProps) => {
	const hasSecondaryWord = displaySecondaryWord.trim().length > 0;
	const hasMetadata = metadataEntries.length > 0;

	return (
		<div className={`rounded-3xl border p-4 sm:p-5 ${cardFeedbackClass}`}>
			<div className="flex items-start justify-between gap-3">
				<p className="text-xs font-semibold text-(--muted)">{prompt}</p>
				{beforeAnswer && isNewWord ? (
					<span className="inline-flex items-center gap-1 rounded-full bg-purple-500 px-3 py-1 text-xs font-semibold text-white">
						<Star size={12} />
						nouveau mot
					</span>
				) : null}
			</div>
			<div className="mt-3 flex flex-wrap items-center gap-2">
				{primaryWordIsGerman && pronoun ? (
					<span className={`rounded-full px-2 py-1 text-xs font-bold ${pronounBadgeClass}`}>
						{pronoun}
					</span>
				) : null}
				<p
					className={`font-bold text-(--ink) ${beforeAnswer ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl"}`}
				>
					{displayPrimaryWord}
				</p>
			</div>

			{beforeAnswer ? (
				<div className="mt-4 space-y-3">
					<div className="flex flex-wrap gap-2">
						<button
							type="button"
							className="inline-flex items-center gap-2 rounded-full border border-(--blue)/20 bg-white px-3 py-1.5 text-xs font-semibold text-(--blue-600)"
							onClick={onHintTypeTags}
						>
							<Tags size={14} />
							Hint 1
						</button>
						<button
							type="button"
							className="inline-flex items-center gap-2 rounded-full border border-(--blue)/20 bg-white px-3 py-1.5 text-xs font-semibold text-(--blue-600)"
							onClick={onHintLetters}
						>
							<TextCursorInput size={14} />
							Hint 2
						</button>
					</div>
					{hintTypeTagsUsed ? (
						<div className="rounded-2xl bg-(--blue)/10 p-3 text-sm">
							<p className="font-semibold text-(--blue-600)">Type et tags</p>
							<p className="mt-1 text-(--ink)">
								Type: {category?.trim() ? category : "non defini"}
							</p>
							<p className="mt-1 text-(--ink)">Tags: {tags.length > 0 ? tags.join(", ") : "aucun"}</p>
						</div>
					) : null}
					{hintLettersUsed && hintPattern ? (
						<div className="rounded-2xl bg-(--yellow)/35 p-3 text-sm">
							<p className="inline-flex items-center gap-2 font-semibold text-(--ink)">
								<HelpCircle size={14} />
								{hintPattern}
							</p>
						</div>
					) : null}
				</div>
			) : (
				<div className="mt-4 space-y-2 text-sm">
					{hasSecondaryWord ? (
						<div className="flex flex-wrap items-center gap-2">
							{secondaryWordIsGerman && pronoun ? (
								<span className={`rounded-full px-2 py-1 text-xs font-bold ${pronounBadgeClass}`}>
									{pronoun}
								</span>
							) : null}
							<p className="text-base text-(--muted)">{displaySecondaryWord}</p>
						</div>
					) : null}
					<div className="mt-1 flex flex-wrap gap-2">
						{tags.length > 0 ? (
							tags.map((tag) => (
								<span
									key={`${tagKeyPrefix}-${tag}`}
									className="rounded-full bg-(--green)/15 px-2 py-1 text-xs font-semibold text-(--ink)"
								>
									{tag}
								</span>
							))
						) : (
							<span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
								aucun tag
							</span>
						)}
					</div>
					{hasMetadata ? (
						<>
							<button
								type="button"
								className="mt-2 inline-flex items-center gap-2 rounded-full border border-(--blue)/20 bg-white px-3 py-1.5 text-xs font-semibold text-(--blue-600)"
								onClick={onToggleMoreInfo}
							>
								<Info size={14} />
								{showMoreInfo ? "Masquer les infos" : "Voir plus d'infos"}
							</button>
							{showMoreInfo ? (
								<div className="mt-2 rounded-2xl bg-(--blue)/10 p-3">
									{metadataEntries.map((entry) => (
										<p key={entry.key} className="text-(--ink)">
											<span className="font-semibold">{entry.label}:</span> {entry.value}
										</p>
									))}
								</div>
							) : null}
						</>
					) : null}
				</div>
			)}
		</div>
	);
};

export default WordCard;
