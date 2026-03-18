import { useEffect, useMemo, useState } from "react";
import api from "../api";

type WordRow = {
	id: number;
	german: string;
	french: string;
	category: string | null;
	gender: string | null;
	tags: string | null;
	attempts: number;
	correct: number;
	accuracy: number;
	known: boolean;
};

type StatsWordsResponse = {
	words: WordRow[];
};

const parseTags = (raw: string | null): string[] => {
	if (!raw) {
		return [];
	}
	try {
		const parsed = JSON.parse(raw);
		if (Array.isArray(parsed)) {
			return parsed.filter((tag) => typeof tag === "string");
		}
	} catch {
		return raw
			.split(",")
			.map((tag) => tag.trim())
			.filter((tag) => tag.length > 0);
	}
	return [];
};

const MotsPage = () => {
	const [words, setWords] = useState<WordRow[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [typeFilter, setTypeFilter] = useState("all");
	const [tagFilter, setTagFilter] = useState("all");
	const [precisionOrder, setPrecisionOrder] = useState<"desc" | "asc">("desc");

	useEffect(() => {
		api
			.get<StatsWordsResponse>("/stats/words")
			.then((data) => {
				setWords((data.words ?? []) as WordRow[]);
				setError("");
			})
			.catch((err: Error) => setError(err.message))
			.finally(() => setLoading(false));
	}, []);

	const categories = useMemo(() => {
		return Array.from(
			new Set(words.map((word) => word.category).filter((value): value is string => Boolean(value)))
		).sort((a, b) => a.localeCompare(b));
	}, [words]);

	const tags = useMemo(() => {
		const set = new Set<string>();
		for (const word of words) {
			for (const tag of parseTags(word.tags)) {
				set.add(tag);
			}
		}
		return Array.from(set).sort((a, b) => a.localeCompare(b));
	}, [words]);

	const filteredWords = useMemo(() => {
		let next = words.filter((word) => {
			const byType = typeFilter === "all" || (word.category ?? "") === typeFilter;
			const wordTags = parseTags(word.tags);
			const byTag = tagFilter === "all" || wordTags.includes(tagFilter);
			return byType && byTag;
		});

		next = [...next].sort((a, b) => {
			const diff = a.accuracy - b.accuracy;
			return precisionOrder === "asc" ? diff : -diff;
		});
		return next;
	}, [words, typeFilter, tagFilter, precisionOrder]);

	if (loading) {
		return <p className="text-sm text-[var(--muted)]">Chargement des mots...</p>;
	}

	if (error) {
		return <p className="text-sm text-[var(--pink)]">{error}</p>;
	}

	return (
		<div className="space-y-6">
			<div className="rounded-[28px] bg-white/90 p-5 shadow-lg">
				<h2 className="text-2xl font-bold">Mes mots</h2>
				<p className="mt-1 text-sm text-[var(--muted)]">Filtre par type, tags et trie par precision.</p>
				<div className="mt-4 grid gap-3 sm:grid-cols-3">
					<select
						className="rounded-2xl border border-[var(--blue)]/20 bg-white px-3 py-2 text-sm font-semibold"
						value={typeFilter}
						onChange={(event) => setTypeFilter(event.target.value)}
					>
						<option value="all">Tous les types</option>
						{categories.map((category) => (
							<option key={category} value={category}>
								{category}
							</option>
						))}
					</select>
					<select
						className="rounded-2xl border border-[var(--blue)]/20 bg-white px-3 py-2 text-sm font-semibold"
						value={tagFilter}
						onChange={(event) => setTagFilter(event.target.value)}
					>
						<option value="all">Tous les tags</option>
						{tags.map((tag) => (
							<option key={tag} value={tag}>
								{tag}
							</option>
						))}
					</select>
					<select
						className="rounded-2xl border border-[var(--blue)]/20 bg-white px-3 py-2 text-sm font-semibold"
						value={precisionOrder}
						onChange={(event) => setPrecisionOrder(event.target.value as "asc" | "desc")}
					>
						<option value="desc">Precision decroissante</option>
						<option value="asc">Precision croissante</option>
					</select>
				</div>
			</div>

			<div className="space-y-3">
				{filteredWords.map((word) => (
					<div key={word.id} className="rounded-2xl bg-white/90 p-4 shadow-sm">
						<div className="flex flex-wrap items-center justify-between gap-3">
							<div>
								<p className="text-lg font-bold">{word.german}</p>
								<p className="text-sm text-[var(--muted)]">{word.french}</p>
							</div>
							<div className="text-right">
								<p className="text-xs font-semibold text-[var(--muted)]">Precision</p>
								<p className="text-lg font-bold">{Math.round(word.accuracy * 100)}%</p>
							</div>
						</div>
						<div className="mt-2 flex flex-wrap gap-2 text-xs">
							<span className="rounded-full bg-[var(--blue)]/15 px-2 py-1 font-semibold">{word.category ?? "-"}</span>
							<span className="rounded-full bg-[var(--yellow)]/30 px-2 py-1 font-semibold">{word.gender ?? "-"}</span>
							{parseTags(word.tags).map((tag) => (
								<span key={`${word.id}-${tag}`} className="rounded-full bg-[var(--green)]/15 px-2 py-1 font-semibold">
									{tag}
								</span>
							))}
						</div>
					</div>
				))}
				{filteredWords.length === 0 ? (
					<div className="rounded-2xl bg-white/90 p-4 text-sm text-[var(--muted)] shadow-sm">
						Aucun mot pour ces filtres.
					</div>
				) : null}
			</div>
		</div>
	);
};

export default MotsPage;
