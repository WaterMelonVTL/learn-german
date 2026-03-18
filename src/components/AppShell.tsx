import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import type { AuthUser } from "../types";

type AppShellProps = {
	children: ReactNode;
	user: AuthUser;
	onLogout: () => void;
	streak: number;
};

const navClass = ({ isActive }: { isActive: boolean }) =>
	isActive
		? "rounded-full bg-[var(--blue)] px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5"
		: "rounded-full border border-[var(--blue)]/20 bg-white/90 px-4 py-2 text-sm font-semibold text-[var(--blue-600)] shadow-sm transition hover:-translate-y-0.5";

const AppShell = ({ children, user, onLogout, streak }: AppShellProps) => (
	<div className="min-h-screen bg-grid">
		<div className="relative overflow-hidden">
			<div className="pointer-events-none absolute -left-24 top-20 h-56 w-56 rounded-full bg-[var(--yellow)]/40 blur-3xl" />
			<div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-[var(--green)]/30 blur-3xl" />
			<div className="pointer-events-none absolute right-24 top-48 h-40 w-40 rounded-full bg-[var(--pink)]/40 blur-2xl float-fast" />
		</div>
		<header className="relative z-10">
			<div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:flex-nowrap sm:gap-6 sm:px-6">
				<div className="flex items-center gap-3">
					<div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--green)] text-lg font-bold text-white shadow-lg">
						LG
					</div>
					<div>
						<p className="text-lg font-bold">Apprendre l'allemand</p>
						<p className="text-xs font-semibold text-[var(--muted)]">{user.username}</p>
					</div>
				</div>
				<div className="flex flex-wrap items-center gap-3">
					<div className="rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm">
						<span className="mr-2">🔥</span>
						{streak} jours d'affilee
					</div>
					<NavLink to="/practice" className={navClass}>
						Pratique
					</NavLink>
					<NavLink to="/stats" className={navClass}>
						Statistiques
					</NavLink>
					<NavLink to="/mots" className={navClass}>
						Mots
					</NavLink>
					<NavLink to="/debug" className={navClass}>
						Debug
					</NavLink>
					<button
						className="rounded-full border border-[var(--blue)]/20 bg-white/80 px-4 py-2 text-sm font-semibold text-[var(--blue-600)]"
						onClick={onLogout}
					>
						Deconnexion
					</button>
				</div>
			</div>
		</header>
		<main className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-16 sm:px-6">{children}</main>
	</div>
);

export default AppShell;
