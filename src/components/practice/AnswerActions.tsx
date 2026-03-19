import { CheckCircle2, XCircle } from "lucide-react";

type AnswerActionsProps = {
	beforeAnswer: boolean;
	isAccepted: boolean;
	answerTextColor: string;
	answer: string;
	onAnswerChange: (value: string) => void;
	onEnter: () => void;
	primaryLabel: string;
	onPrimaryClick: () => void;
	primaryDisabled: boolean;
	showSecondary: boolean;
	secondaryLabel: string;
	onSecondaryClick: () => void;
	secondaryDisabled: boolean;
	typoSuggestion?: string | null;
};

const AnswerActions = ({
	beforeAnswer,
	isAccepted,
	answerTextColor,
	answer,
	onAnswerChange,
	onEnter,
	primaryLabel,
	onPrimaryClick,
	primaryDisabled,
	showSecondary,
	secondaryLabel,
	onSecondaryClick,
	secondaryDisabled,
	typoSuggestion,
}: AnswerActionsProps) => {
	return (
		<div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start">
			<div className="w-full flex-1 space-y-2">
				<div
					className={`flex w-full items-center gap-2 rounded-2xl border border-(--blue)/20 bg-white px-4 py-3 text-sm font-semibold shadow-inner ${
						beforeAnswer ? "text-(--ink)" : answerTextColor
					}`}
				>
					{beforeAnswer ? null : isAccepted ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
					<input
						className={`w-full bg-transparent outline-none ${beforeAnswer ? "text-(--ink)" : answerTextColor}`}
						placeholder="Ecris la traduction"
						value={answer}
						onChange={(event) => onAnswerChange(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								onEnter();
							}
						}}
						readOnly={!beforeAnswer}
					/>
				</div>
				{typoSuggestion ? (
					<p className="pl-1 text-sm font-semibold text-orange-600">
						Tu voulais dire : {typoSuggestion}
					</p>
				) : null}
			</div>
			<div
				className={`grid w-full gap-2 sm:w-auto ${showSecondary ? "grid-cols-2" : "grid-cols-1"}`}
			>
				{showSecondary ? (
					<button
						className="w-full rounded-2xl border border-(--blue)/20 bg-white px-4 py-3 text-sm font-semibold text-(--blue-600)"
						onClick={onSecondaryClick}
						disabled={secondaryDisabled}
					>
						{secondaryLabel}
					</button>
				) : null}
				<button
					className={`w-full rounded-2xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 ${
						beforeAnswer ? "bg-(--green)" : "bg-(--blue)"
					}`}
					onClick={onPrimaryClick}
					disabled={primaryDisabled}
				>
					{primaryLabel}
				</button>
			</div>
		</div>
	);
};

export default AnswerActions;
