import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";

type AttemptsSummary = {
	attempts: number;
	correct: number;
	accuracy: number;
};

type SummaryResponse = {
	attempts: {
		today: AttemptsSummary;
		week: AttemptsSummary;
		month: AttemptsSummary;
		allTime: AttemptsSummary;
	};
	streak: {
		streakCurrent: number;
		streakBest: number;
		lastPracticeDate: string | null;
	};
};

type TodayWord = {
	id: number;
	german: string;
	french: string;
	attempts: number;
	correct: number;
};

type TodayWordsResponse = {
	words: TodayWord[];
};

const StatsPage = () => {
	const [summary, setSummary] = useState<SummaryResponse | null>(null);
	const [todayWords, setTodayWords] = useState<TodayWord[]>([]);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		Promise.all([api.get<SummaryResponse>("/stats/summary"), api.get<TodayWordsResponse>("/stats/today-words")])
			.then(([summaryData, todayData]) => {
				setSummary(summaryData);
				setTodayWords(todayData.words ?? []);
				setError("");
			})
			.catch((err: Error) => setError(err.message))
			.finally(() => setLoading(false));
	}, []);

	if (loading) {
		return <p className="text-sm text-[var(--muted)]">Chargement des statistiques...</p>;
	}

	if (error) {
		return <p className="text-sm text-[var(--pink)]">{error}</p>;
	}

	const today = summary?.attempts?.today;
	const week = summary?.attempts?.week;
	const month = summary?.attempts?.month;
	const allTime = summary?.attempts?.allTime;
	const streak = summary?.streak?.streakCurrent ?? 0;

	return (
		<div className="space-y-6">
			<div className="grid gap-4 sm:grid-cols-2">
				{[
					{ label: "Aujourd'hui", value: today ? `${today.correct}/${today.attempts}` : "0/0" },
					{ label: "Cette semaine", value: week ? `${week.correct}/${week.attempts}` : "0/0" },
					{ label: "Ce mois", value: month ? `${month.correct}/${month.attempts}` : "0/0" },
					{ label: "Total", value: allTime ? `${allTime.correct}/${allTime.attempts}` : "0/0" },
				].map((item) => (
					<div key={item.label} className="rounded-3xl bg-white/90 p-5 shadow-sm">
						<p className="text-xs font-semibold text-[var(--muted)]">{item.label}</p>
						<p className="text-xl font-bold">{item.value}</p>
					</div>
				))}
			</div>
			<div className="rounded-[28px] bg-white/90 p-6 shadow-lg">
				<p className="text-sm font-semibold text-[var(--muted)]">Serie en cours</p>
				<p className="mt-2 text-3xl font-bold">{streak} jours</p>
			</div>
			<div className="rounded-[28px] bg-white/90 p-6 shadow-lg">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<p className="text-sm font-semibold text-[var(--muted)]">Mots pratiques aujourd'hui</p>
						<p className="text-xl font-bold">{todayWords.length} mot(s)</p>
					</div>
					<Link
						to="/mots"
						className="rounded-full border border-[var(--blue)]/20 bg-white/90 px-4 py-2 text-sm font-semibold text-[var(--blue-600)] shadow-sm"
					>
						Voir tous les mots
					</Link>
				</div>
				<div className="mt-4 space-y-2">
					{todayWords.slice(0, 5).map((word) => (
						<div key={word.id} className="flex items-center justify-between rounded-2xl bg-[var(--bg)] px-3 py-2">
							<p className="font-semibold">{word.german}</p>
							<p className="text-sm text-[var(--muted)]">
								{word.correct}/{word.attempts}
							</p>
						</div>
					))}
					{todayWords.length === 0 ? (
						<p className="text-sm text-[var(--muted)]">Aucun mot pratique aujourd'hui.</p>
					) : null}
				</div>
			</div>
		</div>
	);
};

export default StatsPage;
