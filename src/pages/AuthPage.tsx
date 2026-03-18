import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import type { AuthUser } from "../types";

type AuthPageProps = {
	onAuth: (user: AuthUser) => void;
};

const AuthPage = ({ onAuth }: AuthPageProps) => {
	const navigate = useNavigate();
	const [mode, setMode] = useState<"login" | "register">("login");
	const [email, setEmail] = useState("");
	const [username, setUsername] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(false);

	const submit = async () => {
		setError("");
		setLoading(true);
		try {
			const payload =
				mode === "login"
					? await api.post<{ token: string; user: AuthUser }>("/login", { identifier: email, password })
					: await api.post<{ token: string; user: AuthUser }>("/register", { email, username, password });
			api.setToken(payload.token);
			api.setUser(payload.user);
			onAuth(payload.user);
			navigate("/practice", { replace: true });
		} catch (err) {
			setError((err as Error).message);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="min-h-screen bg-grid">
			<div className="relative mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-16 lg:flex-row">
				<div className="flex-1 space-y-6">
					<h1 className="text-4xl font-bold sm:text-5xl">Salut ! Pret a progresser en allemand ?</h1>
					<p className="text-base text-[var(--muted)]">
						Connecte-toi pour suivre ta progression, enrichir ton vocabulaire, et t'entrainer avec
						l'algorithme hybride.
					</p>
					<div className="grid gap-3 sm:grid-cols-2">
						<div className="rounded-3xl bg-white/90 p-5 shadow-sm">
							<p className="text-xs font-semibold text-[var(--muted)]">Objectif du jour</p>
							<p className="text-2xl font-bold">10 cartes</p>
						</div>
						<div className="rounded-3xl bg-white/90 p-5 shadow-sm">
							<p className="text-xs font-semibold text-[var(--muted)]">Priorite</p>
							<p className="text-2xl font-bold">Faible precision</p>
						</div>
					</div>
				</div>
				<div className="w-full max-w-md rounded-[32px] bg-white/95 p-7 shadow-xl">
					<div className="flex items-center justify-between">
						<h2 className="text-2xl font-bold">{mode === "login" ? "Connexion" : "Creer un compte"}</h2>
						<button
							onClick={() => {
								setMode(mode === "login" ? "register" : "login");
								setError("");
							}}
							className="text-xs font-semibold text-[var(--blue-600)]"
						>
							{mode === "login" ? "Besoin d'un compte ?" : "Deja inscrit ?"}
						</button>
					</div>
					<div className="mt-5 space-y-3">
						<input
							className="w-full rounded-2xl border border-[var(--blue)]/20 bg-white px-4 py-3 text-sm font-semibold"
							placeholder="Email"
							value={email}
							onChange={(event) => setEmail(event.target.value)}
						/>
						{mode === "register" ? (
							<input
								className="w-full rounded-2xl border border-[var(--blue)]/20 bg-white px-4 py-3 text-sm font-semibold"
								placeholder="Nom d'utilisateur"
								value={username}
								onChange={(event) => setUsername(event.target.value)}
							/>
						) : null}
						<input
							type="password"
							className="w-full rounded-2xl border border-[var(--blue)]/20 bg-white px-4 py-3 text-sm font-semibold"
							placeholder="Mot de passe"
							value={password}
							onChange={(event) => setPassword(event.target.value)}
						/>
						{error ? <p className="text-sm font-semibold text-[var(--pink)]">{error}</p> : null}
						<button
							className="w-full rounded-2xl bg-[var(--green)] px-4 py-3 text-sm font-semibold text-white shadow-md disabled:opacity-60"
							onClick={submit}
							disabled={loading}
						>
							{loading ? "Chargement..." : mode === "login" ? "Se connecter" : "Creer un compte"}
						</button>
					</div>
				</div>
			</div>
		</div>
	);
};

export default AuthPage;
