type PracticeHeaderProps = {
	direction: "de->fr" | "fr->de";
};

const PracticeHeader = ({ direction }: PracticeHeaderProps) => {
	return (
		<div className="flex flex-wrap items-center justify-between gap-4">
			<div>
				<p className="text-xs font-semibold text-(--muted)">Session d'entrainement</p>
				<h2 className="text-2xl font-bold">Rappel hybride</h2>
			</div>
			<span className="rounded-full bg-(--blue)/20 px-3 py-1 text-xs font-semibold text-(--blue-600)">
				{direction === "de->fr" ? "de vers fr" : "fr vers de"}
			</span>
		</div>
	);
};

export default PracticeHeader;
