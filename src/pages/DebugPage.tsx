import { useEffect, useMemo, useState } from "react";
import api from "../api";

type WordRow = {
	id: number;
	german: string;
	french: string;
	accuracy: number;
	memoryScore: number;
	lastAttemptAt: number | null;
};

type StatsWordsResponse = {
	words: WordRow[];
};

const DebugPage = () => {
	const [words, setWords] = useState<WordRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [nowTs] = useState(() => Date.now());

	useEffect(() => {
		api
			.get<StatsWordsResponse>("/stats/words")
			.then((data: StatsWordsResponse) => {
				setWords((data.words ?? []) as WordRow[]);
				setError("");
			})
			.catch((err: Error) => setError(err.message))
			.finally(() => setLoading(false));
	}, []);

	const scored = useMemo(() => {
		const rows = words.map((word) => {
			const accuracy = Number.isFinite(word.accuracy) ? word.accuracy : 0.5;
			const daysSince = word.lastAttemptAt
				? Math.max(0, (nowTs - word.lastAttemptAt) / 86_400_000)
				: null;
			const recencyBonus = daysSince === null ? 0 : Math.min(250, 50 * daysSince);
			const memoryBonus = word.memoryScore ?? 0;
			const score = Math.max(1 + (1 - accuracy) * 3 + recencyBonus + memoryBonus, 0.1);
			return {
				...word,
				recencyBonus,
				score,
			};
		});
		const total = rows.reduce((sum, row) => sum + row.score, 0);
		return rows
			.map((row) => ({
				...row,
				chance: total > 0 ? (row.score / total) * 100 : 0,
			}))
			.sort((a, b) => b.chance - a.chance);
	}, [words, nowTs]);

	if (loading) {
		return <p className="text-sm text-(--muted)">Chargement debug...</p>;
	}

	if (error) {
		return <p className="text-sm text-(--pink)">{error}</p>;
	}

	return (
		<div className="space-y-4">
			<div className="rounded-[28px] bg-white/90 p-5 shadow-lg">
				<h2 className="text-2xl font-bold">Debug selection</h2>
				<p className="mt-1 text-sm text-(--muted)">
					Score debug: 1 + (1 - precision) * 3 + min(250, 50 * jours depuis vu) + memory_score.
				</p>
				<p className="mt-1 text-xs text-(--muted)">
					Si jamais vu: bonus anciennete = 0.
				</p>
			</div>
			<div className="overflow-x-auto rounded-[28px] bg-white/90 p-3 shadow-lg">
				<table className="min-w-full text-left text-sm">
					<thead>
						<tr className="text-(--muted)">
							<th className="px-3 py-2">Mot</th>
							<th className="px-3 py-2">Precision</th>
							<th className="px-3 py-2">Memory</th>
							<th className="px-3 py-2">Score</th>
							<th className="px-3 py-2">Chance</th>
						</tr>
					</thead>
					<tbody>
						{scored.map((row) => (
							<tr key={row.id} className="border-t border-(--blue)/10">
								<td className="px-3 py-2 font-semibold">{row.german}</td>
								<td className="px-3 py-2">{Math.round(row.accuracy * 100)}%</td>
								<td className="px-3 py-2">{row.memoryScore ?? 0}</td>
								<td className="px-3 py-2">{row.score.toFixed(2)}</td>
								<td className="px-3 py-2">{row.chance.toFixed(2)}%</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
};

export default DebugPage;
